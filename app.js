'use strict';
/* Beast — app de gimnasio personal. Todo se guarda en el teléfono (localStorage). */

const STORE = 'beast.v1';
const PLATES = [45, 35, 25, 10, 5, 2.5];

// ---------- utilidades ----------
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const keyOf = n => String(n).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
const fmtW = w => (Math.round(w * 10) / 10).toLocaleString('en-US');
const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const fmtDate = t => new Date(t).toLocaleDateString('es-DO', { weekday: 'short', day: 'numeric', month: 'short' });
const roundTo = (x, step) => Math.round(x / step) * step;
const e1rm = (w, r) => r <= 0 ? 0 : r === 1 ? w : w * (1 + r / 30); // fórmula de Epley
const $ = id => document.getElementById(id);

function ex(name, sets, repMin, repMax, inc = 5, rest = 90) {
  return { id: uid(), name, sets, repMin, repMax, inc, rest, notes: '' };
}
function defaultState() {
  return {
    version: 1,
    settings: { rest: 90, bar: 45 },
    days: [
      { id: uid(), name: 'Push (Pecho, hombro, tríceps)', exercises: [
        ex('Press de banca', 3, 6, 10), ex('Press inclinado con mancuernas', 3, 8, 12),
        ex('Press militar en máquina', 3, 8, 12), ex('Elevaciones laterales', 3, 12, 15, 2.5),
        ex('Extensión de tríceps en polea', 3, 10, 15)] },
      { id: uid(), name: 'Pull (Espalda, bíceps)', exercises: [
        ex('Jalón al pecho', 3, 8, 12), ex('Remo con barra', 3, 6, 10),
        ex('Remo sentado en máquina', 3, 8, 12), ex('Face pull', 3, 12, 15, 2.5),
        ex('Curl con mancuernas', 3, 8, 12)] },
      { id: uid(), name: 'Legs (Piernas)', exercises: [
        ex('Sentadilla', 3, 6, 10, 10), ex('Prensa de piernas', 3, 10, 15, 10),
        ex('Peso muerto rumano', 3, 8, 12), ex('Curl femoral', 3, 10, 15),
        ex('Pantorrillas de pie', 3, 12, 20)] },
    ],
    sessions: [],
    active: null,
  };
}

let S;
function load() {
  try { S = JSON.parse(localStorage.getItem(STORE)); } catch { S = null; }
  if (!S || !Array.isArray(S.days)) S = defaultState();
  S.settings = Object.assign({ rest: 90, bar: 45 }, S.settings);
  S.sessions ||= [];
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(S)); }
  catch { toast('⚠️ No se pudo guardar. Exporta un respaldo.', true); }
}

// ---------- historial y progresión ----------
function historyFor(key) { // más reciente primero
  const out = [];
  for (let i = S.sessions.length - 1; i >= 0; i--) {
    const s = S.sessions[i];
    for (const e of s.exercises) if (e.key === key && e.sets.length) out.push({ date: s.end || s.start, sets: e.sets });
  }
  return out;
}
const topWeight = sets => Math.max(0, ...sets.map(s => num(s.w)));

/*
  Doble progresión con rango de repeticiones (ej. 8–12):
  1) Mismo peso hasta completar el máximo del rango en TODAS las series.
  2) Al lograrlo: sube el incremento y vuelve al mínimo del rango
     (si la última serie se sintió muy fácil, RIR ≥ 3, sube el doble).
  3) Mientras tanto, busca +1 rep por serie cada sesión.
  4) Si dos sesiones seguidas no llegas al mínimo: baja ~10% y reconstruye.
*/
function suggest(cfg) {
  const n = cfg.sets, h = historyFor(keyOf(cfg.name));
  const base = Array.from({ length: n }, () => cfg.repMin);
  if (!h.length) return { w: null, reps: base, type: 'new',
    msg: `Primera vez: elige un peso con el que hagas ${cfg.repMin}–${cfg.repMax} reps dejando 1–2 en reserva.` };
  const top = topWeight(h[0].sets);
  const atTop = h[0].sets.filter(s => num(s.w) === top);
  const reps = atTop.map(s => num(s.r));
  if (atTop.length >= n && reps.every(r => r >= cfg.repMax)) {
    const rir = atTop[atTop.length - 1].rir;
    const jump = rir != null && rir >= 3 ? cfg.inc * 2 : cfg.inc;
    return { w: top + jump, reps: base, type: 'up',
      msg: `¡Sube peso! Completaste ${cfg.repMax} reps en todas las series. +${fmtW(jump)} lb y vuelve a ${cfg.repMin} reps.` };
  }
  if (reps.some(r => r < cfg.repMin)) {
    const prev = h[1];
    if (prev && topWeight(prev.sets) === top &&
        prev.sets.filter(s => num(s.w) === top).some(s => num(s.r) < cfg.repMin)) {
      const w = Math.max(cfg.inc, roundTo(top * 0.9, cfg.inc));
      return { w, reps: base, type: 'down',
        msg: `Dos sesiones sin llegar a ${cfg.repMin} reps. Baja a ${fmtW(w)} lb (≈−10%) y vuelve a construir.` };
    }
    return { w: top, reps: base, type: 'hold', msg: `Mismo peso. Meta: llegar a ${cfg.repMin} reps en todas las series.` };
  }
  const target = Array.from({ length: n }, (_, i) => Math.min(cfg.repMax, (reps[i] ?? reps[reps.length - 1]) + 1));
  return { w: top, reps: target, type: 'reps', msg: `Mismo peso, +1 rep por serie hasta llegar a ${cfg.repMax}.` };
}
function lastSummary(key) {
  const h = historyFor(key);
  if (!h.length) return '';
  return `Última vez (${fmtDate(h[0].date)}): ` + h[0].sets.map(s => `${fmtW(num(s.w))}×${num(s.r)}`).join(', ');
}
function nextDayIndex() {
  if (!S.days.length) return -1;
  const last = S.sessions[S.sessions.length - 1];
  if (!last) return 0;
  const i = S.days.findIndex(d => d.id === last.dayId);
  return i < 0 ? 0 : (i + 1) % S.days.length;
}
function sessionStats(s) {
  let sets = 0, vol = 0;
  for (const e of s.exercises) for (const x of e.sets) { sets++; vol += num(x.w) * num(x.r); }
  return { sets, vol, mins: Math.round(((s.end || Date.now()) - s.start) / 60000) };
}

// ---------- estado de la vista ----------
let tab = 'hoy', progKey = null, progMetric = 'e1rm';

function render() {
  const views = { hoy: S.active ? viewWorkout : viewToday, rutina: viewRoutine, progreso: viewProgress, ajustes: viewSettings };
  $('view').innerHTML = views[tab]();
  document.querySelectorAll('.tabs button').forEach(b => {
    b.classList.toggle('on', b.dataset.tab === tab);
    b.classList.toggle('live', b.dataset.tab === 'hoy' && !!S.active);
  });
  $('topRight').innerHTML = S.active && tab !== 'hoy'
    ? `<button class="btn sm primary" data-a="tab" data-tab="hoy">Volver al entreno</button>` : '';
  renderTimer();
}

// ---------- HOY ----------
function viewToday() {
  if (!S.days.length) return `<h1>Bienvenido 💪</h1><div class="card"><p>Aún no tienes rutina. Ve a <b>Rutina</b> para crear tus días.</p>
    <button class="btn primary" data-a="tab" data-tab="rutina">Crear rutina</button></div>`;
  const i = nextDayIndex(), d = S.days[i];
  const items = d.exercises.map(c => {
    const sg = suggest(c);
    const w = sg.w == null ? '<span class="muted">elige peso</span>' : `<b>${fmtW(sg.w)} lb</b>`;
    const arrow = { up: ' ⬆️', down: ' ⬇️' }[sg.type] || '';
    return `<li><span>${esc(c.name)}</span><span class="muted small">${c.sets}×${sg.reps[0]}${sg.reps.some(r => r !== sg.reps[0]) ? '+' : ''} · ${w}${arrow}</span></li>`;
  }).join('');
  const others = S.days.map((x, j) => j === i ? '' :
    `<button class="btn sm" data-a="start" data-id="${x.id}">${esc(x.name)}</button>`).join('');
  const recent = S.sessions.slice(-5).reverse().map(s => {
    const st = sessionStats(s);
    return `<li><span>${esc(s.dayName)}<br><span class="muted small">${fmtDate(s.start)}</span></span>
      <span class="muted small" style="text-align:right">${st.sets} series · ${st.mins} min<br>${fmtW(st.vol)} lb</span></li>`;
  }).join('');
  return `<p class="muted small" style="margin:4px 0 0">${new Date().toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <h1>Hoy toca</h1>
    <div class="card hero"><h3>${esc(d.name)}</h3><ul class="exlist">${items || '<li class="muted">Este día no tiene ejercicios.</li>'}</ul>
      <div style="margin-top:12px"><button class="btn primary big" data-a="start" data-id="${d.id}">Empezar entreno</button></div></div>
    ${others ? `<p class="muted small">¿Otro día?</p><div class="chips">${others}</div>` : ''}
    ${recent ? `<h2>Últimos entrenos</h2><div class="card"><ul class="exlist">${recent}</ul></div>` : ''}`;
}

function startWorkout(dayId) {
  const d = S.days.find(x => x.id === dayId);
  if (!d) return;
  S.active = {
    id: uid(), dayId, dayName: d.name, start: Date.now(), restEnd: null, restTotal: 0,
    exercises: d.exercises.map(c => {
      const sg = suggest(c);
      return { key: keyOf(c.name), name: c.name, cfg: { ...c }, sug: sg,
        sets: sg.reps.map(r => ({ w: sg.w ?? '', r, rir: null, done: false })) };
    }),
  };
  save(); requestWake(); tab = 'hoy'; render(); scrollTo(0, 0);
}

function viewWorkout() {
  const a = S.active;
  const cards = a.exercises.map((e, i) => {
    const rows = e.sets.map((s, j) => `<tr class="${s.done ? 'done' : ''}">
        <td class="n">${j + 1}</td>
        <td><input inputmode="decimal" data-in="w" data-e="${i}" data-s="${j}" value="${esc(s.w)}" placeholder="lb"></td>
        <td><input inputmode="numeric" data-in="r" data-e="${i}" data-s="${j}" value="${esc(s.r)}" placeholder="reps"></td>
        <td><button class="rir ${s.rir != null ? 'set' : ''}" data-a="rir" data-e="${i}" data-s="${j}">${s.rir == null ? 'RIR' : s.rir >= 3 ? '3+' : s.rir}</button></td>
        <td><button class="chk" data-a="done" data-e="${i}" data-s="${j}">✓</button></td></tr>`).join('');
    const last = lastSummary(e.key);
    return `<div class="card ex-card">
      <div class="row between"><h3>${esc(e.name)}</h3><span class="pill">${e.cfg.repMin}–${e.cfg.repMax} · ⏱ ${mmss(e.cfg.rest)}</span></div>
      <div class="sug ${e.sug.type}">${esc(e.sug.msg)}</div>
      ${last ? `<div class="muted small">${esc(last)}</div>` : ''}
      ${e.cfg.notes ? `<div class="small" style="margin-top:4px">📝 ${esc(e.cfg.notes)}</div>` : ''}
      <table class="sets"><tr><th>#</th><th>Libras</th><th>Reps</th><th title="Reps en reserva">RIR</th><th></th></tr>${rows}</table>
      <div class="row wrap" style="margin-top:8px">
        <button class="btn sm" data-a="addset" data-e="${i}">+ Serie</button>
        <button class="btn sm" data-a="delset" data-e="${i}">− Serie</button>
        <button class="btn sm" data-a="plates" data-e="${i}">Discos</button>
        <button class="btn sm" data-a="restcfg" data-e="${i}">Descanso</button>
      </div></div>`;
  }).join('');
  const done = a.exercises.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
  const total = a.exercises.reduce((n, e) => n + e.sets.length, 0);
  return `<div class="row between"><div><h1 style="margin-bottom:0">${esc(a.dayName)}</h1>
      <div class="muted small">Empezaste ${new Date(a.start).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' })} · ${done}/${total} series</div></div></div>
    <p class="muted small">Toca ✓ al terminar cada serie y el descanso arranca solo. RIR = cuántas reps te quedaban en reserva (opcional).</p>
    ${cards}
    <button class="btn" style="width:100%;margin-bottom:12px" data-a="addex">+ Agregar ejercicio</button>
    <button class="btn primary big" data-a="finish">Terminar entreno</button>
    <div style="text-align:center;margin:14px 0"><button class="link" style="color:var(--bad)" data-a="cancel">Descartar entreno</button></div>`;
}

function finishWorkout() {
  const a = S.active;
  const exercises = a.exercises.map(e => ({ key: e.key, name: e.name,
    sets: e.sets.filter(s => s.done).map(s => ({ w: num(s.w), r: num(s.r), rir: s.rir })) })).filter(e => e.sets.length);
  if (!exercises.length) {
    if (confirm('No marcaste ninguna serie. ¿Descartar el entreno?')) { S.active = null; stopRest(); save(); render(); }
    return;
  }
  // Récords: mejor 1RM estimado vs. historial anterior
  let prs = 0;
  for (const e of exercises) {
    const prevBest = Math.max(0, ...historyFor(e.key).flatMap(h => h.sets.map(s => e1rm(num(s.w), num(s.r)))));
    const best = Math.max(...e.sets.map(s => e1rm(s.w, s.r)));
    if (prevBest > 0 && best > prevBest + 0.01) prs++;
  }
  const s = { id: a.id, dayId: a.dayId, dayName: a.dayName, start: a.start, end: Date.now(), exercises };
  S.sessions.push(s); S.active = null; stopRest(); save(); releaseWake();
  const st = sessionStats(s);
  toast(`💪 Entreno guardado · ${st.sets} series · ${fmtW(st.vol)} lb${prs ? ` · 🏆 ${prs} récord${prs > 1 ? 's' : ''}` : ''}`);
  render(); scrollTo(0, 0);
}

// ---------- temporizador de descanso ----------
let audioCtx = null, tickH = null, dinged = false;
function unlockAudio() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { /* sin audio */ }
}
function beep() {
  if (!audioCtx) return;
  [0, 0.25, 0.5].forEach((t, i) => {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = i === 2 ? 1320 : 880; o.type = 'square';
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime + t);
    g.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + t + 0.18);
    o.connect(g).connect(audioCtx.destination); o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.2);
  });
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}
function startRest(sec) {
  S.active.restEnd = Date.now() + sec * 1000; S.active.restTotal = sec; dinged = false; save(); renderTimer();
}
function stopRest() { if (S.active) { S.active.restEnd = null; save(); } dinged = false; renderTimer(); }
function renderTimer() {
  const el = $('timer');
  const a = S.active;
  if (!a || !a.restEnd) { el.classList.add('hidden'); clearInterval(tickH); tickH = null; return; }
  el.classList.remove('hidden');
  if (!el.dataset.built) {
    el.innerHTML = `<div class="row between"><div><div class="small" id="tLbl">Descanso</div><div class="t" id="tVal"></div></div>
      <div class="row"><button class="btn sm" data-a="rest+" data-v="-15">−15</button><button class="btn sm" data-a="rest+" data-v="15">+15</button>
      <button class="btn sm primary" data-a="restskip">Listo</button></div></div><div class="bar"><div id="tBar"></div></div>`;
    el.dataset.built = '1';
  }
  const tick = () => {
    if (!S.active || !S.active.restEnd) return renderTimer();
    const left = (S.active.restEnd - Date.now()) / 1000;
    $('tVal').textContent = left > 0 ? mmss(left) : '¡A darle!';
    $('tLbl').textContent = left > 0 ? 'Descanso' : 'Siguiente serie';
    $('tBar').style.width = Math.max(0, Math.min(100, (left / S.active.restTotal) * 100)) + '%';
    el.classList.toggle('ding', left <= 0);
    if (left <= 0 && !dinged) { dinged = true; beep(); setTimeout(() => { if (S.active && S.active.restEnd && S.active.restEnd <= Date.now()) stopRest(); }, 6000); }
  };
  tick();
  if (!tickH) tickH = setInterval(tick, 250);
}

// ---------- pantalla encendida ----------
let wake = null;
async function requestWake() {
  try { if (S.active && 'wakeLock' in navigator && document.visibilityState === 'visible') wake = await navigator.wakeLock.request('screen'); } catch { /* no soportado */ }
}
function releaseWake() { try { wake && wake.release(); } catch {} wake = null; }

// ---------- RUTINA ----------
function viewRoutine() {
  const days = S.days.map((d, i) => `<div class="card">
      <div class="row between"><h3 class="grow">${esc(d.name)}</h3>
        <button class="btn sm" data-a="dayup" data-i="${i}" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="btn sm" data-a="dayedit" data-i="${i}">Editar</button></div>
      <ul class="exlist">${d.exercises.map((c, j) => `<li class="tap" data-a="exedit" data-i="${i}" data-j="${j}">
        <span>${esc(c.name)}</span><span class="muted small">${c.sets} × ${c.repMin}–${c.repMax} · +${fmtW(c.inc)} · ⏱${mmss(c.rest)}</span></li>`).join('')
        || '<li class="muted small">Sin ejercicios todavía.</li>'}</ul>
      <button class="link" data-a="exadd" data-i="${i}">+ Agregar ejercicio</button></div>`).join('');
  return `<h1>Mi rutina</h1>
    <p class="muted small">Los días se rotan en orden: al terminar uno, la app te sugiere el siguiente. Toca un ejercicio para editarlo.</p>
    ${days}
    <button class="btn" style="width:100%" data-a="dayadd">+ Agregar día</button>
    <div class="card" style="margin-top:16px"><h3>¿Cómo sube el peso?</h3><p class="small muted" style="margin-bottom:0">
    <b>Doble progresión.</b> Cada ejercicio tiene un rango (ej. 8–12). Con el mismo peso buscas +1 rep por serie cada sesión.
    Cuando completas el máximo en todas las series, la app sube el peso (el incremento que definas) y vuelves al mínimo.
    Si dos sesiones seguidas no llegas al mínimo, baja ~10% para recuperar. Trabaja cerca del fallo: 1–3 reps en reserva.</p></div>`;
}

function restOptions(sel) {
  let o = '';
  for (let s = 30; s <= 300; s += 15) o += `<option value="${s}" ${s === sel ? 'selected' : ''}>${mmss(s)}</option>`;
  return o;
}
function exerciseSheet(c, { title, onSave, onDelete, onMove }) {
  openSheet(`<h2 style="margin-top:0">${title}</h2>
    <label class="field"><span>Nombre</span><input id="fName" value="${esc(c.name)}" placeholder="Ej. Press de banca"></label>
    <div class="grid3">
      <label class="field"><span>Series</span><input id="fSets" inputmode="numeric" value="${c.sets}"></label>
      <label class="field"><span>Reps mín.</span><input id="fMin" inputmode="numeric" value="${c.repMin}"></label>
      <label class="field"><span>Reps máx.</span><input id="fMax" inputmode="numeric" value="${c.repMax}"></label>
    </div>
    <div class="grid2">
      <label class="field"><span>Subir de a (lb)</span><input id="fInc" inputmode="decimal" value="${c.inc}"></label>
      <label class="field"><span>Descanso</span><select id="fRest">${restOptions(c.rest)}</select></label>
    </div>
    <label class="field"><span>Notas (ajuste de máquina, técnica…)</span><textarea id="fNotes" rows="2">${esc(c.notes)}</textarea></label>
    <p class="small muted">Sugerencia: compuestos pesados 6–10 reps, +5 a +10 lb · accesorios 10–15 reps, +2.5 a +5 lb.</p>
    <div class="row wrap">
      <button class="btn primary grow" id="fSave">Guardar</button>
      ${onMove ? `<button class="btn" id="fUp">↑</button><button class="btn" id="fDown">↓</button>` : ''}
      ${onDelete ? `<button class="btn danger" id="fDel">Eliminar</button>` : ''}
      <button class="btn" data-a="close">Cancelar</button>
    </div>`);
  $('fSave').onclick = () => {
    const name = $('fName').value.trim();
    if (!name) return $('fName').focus();
    const repMin = Math.max(1, Math.round(num($('fMin').value)) || 1);
    onSave({ ...c, name, sets: Math.max(1, Math.min(10, Math.round(num($('fSets').value)) || 3)), repMin,
      repMax: Math.max(repMin, Math.round(num($('fMax').value)) || repMin), inc: num($('fInc').value) || 5,
      rest: +$('fRest').value, notes: $('fNotes').value.trim() });
    closeSheet();
  };
  if (onDelete) $('fDel').onclick = () => { if (confirm('¿Eliminar este ejercicio de la rutina? Su historial se conserva.')) { onDelete(); closeSheet(); } };
  if (onMove) { $('fUp').onclick = () => { onMove(-1); closeSheet(); }; $('fDown').onclick = () => { onMove(1); closeSheet(); }; }
}
function daySheet(i) {
  const d = i == null ? { name: '' } : S.days[i];
  openSheet(`<h2 style="margin-top:0">${i == null ? 'Nuevo día' : 'Editar día'}</h2>
    <label class="field"><span>Nombre del día</span><input id="dName" value="${esc(d.name)}" placeholder="Ej. Push, Pierna, Torso…"></label>
    <div class="row wrap"><button class="btn primary grow" id="dSave">Guardar</button>
    ${i != null ? `<button class="btn danger" id="dDel">Eliminar día</button>` : ''}<button class="btn" data-a="close">Cancelar</button></div>`);
  $('dSave').onclick = () => {
    const name = $('dName').value.trim(); if (!name) return $('dName').focus();
    if (i == null) S.days.push({ id: uid(), name, exercises: [] }); else S.days[i].name = name;
    save(); closeSheet(); render();
  };
  if (i != null) $('dDel').onclick = () => {
    if (confirm(`¿Eliminar "${d.name}" y sus ejercicios? El historial se conserva.`)) { S.days.splice(i, 1); save(); closeSheet(); render(); }
  };
}

// ---------- PROGRESO ----------
function allExerciseKeys() {
  const m = new Map();
  for (const s of S.sessions) for (const e of s.exercises) m.set(e.key, e.name);
  return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], 'es'));
}
function lineChart(pts, unit) {
  if (pts.length < 2) return `<p class="muted small">Necesitas al menos 2 sesiones de este ejercicio para ver la gráfica.</p>`;
  const W = 320, H = 160, L = 36, R = 10, T = 10, B = 22;
  const ys = pts.map(p => p.y), lo = Math.min(...ys), hi = Math.max(...ys), pad = (hi - lo) * 0.15 || 5;
  const y0 = lo - pad, y1 = hi + pad;
  const X = i => L + (i / (pts.length - 1)) * (W - L - R), Y = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const grid = [0, 0.5, 1].map(f => { const v = y0 + f * (y1 - y0);
    return `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="lbl" x="${L - 4}" y="${Y(v) + 3}" text-anchor="end">${Math.round(v)}</text>`; }).join('');
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  const dots = pts.map((p, i) => `<circle class="dot" cx="${X(i)}" cy="${Y(p.y)}" r="3"><title>${fmtDate(p.x)}: ${fmtW(p.y)} ${unit}</title></circle>`).join('');
  const lbls = `<text class="lbl" x="${L}" y="${H - 6}">${fmtDate(pts[0].x)}</text><text class="lbl" x="${W - R}" y="${H - 6}" text-anchor="end">${fmtDate(pts[pts.length - 1].x)}</text>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${grid}<path class="ln" d="${path}"/>${dots}${lbls}</svg>`;
}
function weeklyVolume() {
  const weeks = [], now = new Date(); now.setHours(0, 0, 0, 0);
  const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  for (let k = 7; k >= 0; k--) { const s = new Date(monday); s.setDate(monday.getDate() - 7 * k); weeks.push({ s: +s, v: 0 }); }
  for (const ses of S.sessions) {
    const wk = weeks.findLast(w => ses.start >= w.s);
    if (wk) wk.v += sessionStats(ses).vol;
  }
  const W = 320, H = 140, B = 20, max = Math.max(1, ...weeks.map(w => w.v)), bw = (W - 8) / weeks.length;
  const bars = weeks.map((w, i) => { const h = (w.v / max) * (H - B - 18);
    return `<rect class="barr" x="${4 + i * bw + 4}" y="${H - B - h}" width="${bw - 8}" height="${h}" rx="4"><title>${fmtW(w.v)} lb</title></rect>
      <text class="lbl" x="${4 + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${new Date(w.s).getDate()}/${new Date(w.s).getMonth() + 1}</text>
      ${w.v ? `<text class="lbl" x="${4 + i * bw + bw / 2}" y="${H - B - h - 4}" text-anchor="middle">${w.v >= 1000 ? Math.round(w.v / 1000) + 'k' : Math.round(w.v)}</text>` : ''}`; }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${bars}</svg>`;
}
function viewProgress() {
  if (!S.sessions.length) return `<h1>Progreso</h1><div class="card"><p class="muted">Termina tu primer entreno y aquí verás tus gráficas, récords y volumen.</p></div>`;
  const keys = allExerciseKeys();
  if (!progKey || !keys.some(k => k[0] === progKey)) progKey = keys[0][0];
  const h = historyFor(progKey).reverse(); // antiguo → reciente
  const perSes = h.map(x => ({ x: x.date, e: Math.max(...x.sets.map(s => e1rm(num(s.w), num(s.r)))), w: topWeight(x.sets),
    v: x.sets.reduce((a, s) => a + num(s.w) * num(s.r), 0) }));
  let best = null;
  for (const x of h) for (const s of x.sets) if (!best || e1rm(num(s.w), num(s.r)) > e1rm(num(best.w), num(best.r))) best = { ...s, date: x.date };
  const pts = perSes.map(p => ({ x: p.x, y: progMetric === 'e1rm' ? p.e : progMetric === 'w' ? p.w : p.v }));
  const opts = keys.map(([k, n]) => `<option value="${esc(k)}" ${k === progKey ? 'selected' : ''}>${esc(n)}</option>`).join('');
  const hist = h.slice().reverse().slice(0, 8).map(x => `<li><span class="muted small">${fmtDate(x.date)}</span>
      <span class="small">${x.sets.map(s => `${fmtW(num(s.w))}×${num(s.r)}`).join(' · ')}</span></li>`).join('');
  const sessions = S.sessions.slice().reverse().slice(0, 30).map(s => { const st = sessionStats(s);
    return `<li><span>${esc(s.dayName)}<br><span class="muted small">${fmtDate(s.start)} · ${st.mins} min</span></span>
      <span class="row"><span class="muted small">${st.sets} series</span><button class="btn sm danger" data-a="delses" data-id="${s.id}">🗑</button></span></li>`; }).join('');
  const st = (v, l) => `<div class="stat"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  return `<h1>Progreso</h1>
    <label class="field"><select id="progSel">${opts}</select></label>
    <div class="stats">
      ${st(fmtW(Math.round(Math.max(...perSes.map(p => p.e)))) + ' lb', '1RM estimado (récord)')}
      ${st(fmtW(Math.max(...perSes.map(p => p.w))) + ' lb', 'Peso más alto')}
      ${st(best ? `${fmtW(num(best.w))}×${num(best.r)}` : '–', 'Mejor serie')}
      ${st(h.length, 'Sesiones')}
    </div>
    <div class="card"><div class="seg" style="margin-bottom:10px">
      <button class="${progMetric === 'e1rm' ? 'on' : ''}" data-a="metric" data-v="e1rm">1RM est.</button>
      <button class="${progMetric === 'w' ? 'on' : ''}" data-a="metric" data-v="w">Peso máx.</button>
      <button class="${progMetric === 'v' ? 'on' : ''}" data-a="metric" data-v="v">Volumen</button></div>
      ${lineChart(pts, 'lb')}</div>
    <div class="card"><h3>Historial</h3><ul class="exlist">${hist}</ul></div>
    <h2>Volumen semanal total</h2><div class="card">${weeklyVolume()}<p class="muted small" style="margin:6px 0 0">Libras × reps de todas tus series por semana.</p></div>
    <h2>Entrenos</h2><div class="card"><ul class="exlist">${sessions}</ul></div>`;
}

// ---------- AJUSTES ----------
function platesFor(target, bar) {
  let side = (target - bar) / 2; const out = [];
  if (side < 0) return null;
  for (const p of PLATES) while (side >= p - 1e-9) { out.push(p); side -= p; }
  return { out, rest: side };
}
function platesHTML(target) {
  const r = platesFor(num(target), S.settings.bar);
  if (!num(target)) return '';
  if (!r) return `<p class="small muted">El peso es menor que la barra (${S.settings.bar} lb).</p>`;
  return `<p class="small muted" style="margin:8px 0 0">Por lado (barra de ${S.settings.bar} lb):</p>
    <div class="plates">${r.out.length ? r.out.map(p => `<span class="plate">${p}</span>`).join('') : '<span class="muted small">Solo la barra</span>'}</div>
    ${r.rest > 0.01 ? `<p class="small" style="color:var(--warn)">Sobran ${fmtW(r.rest * 2)} lb que no se pueden armar exacto.</p>` : ''}`;
}
function viewSettings() {
  return `<h1>Ajustes</h1>
    <div class="card"><h3>Valores por defecto</h3><div class="grid2" style="margin-top:10px">
      <label class="field"><span>Descanso para ejercicios nuevos</span><select id="setRest">${restOptions(S.settings.rest)}</select></label>
      <label class="field"><span>Peso de la barra (lb)</span><input id="setBar" inputmode="decimal" value="${S.settings.bar}"></label></div>
      <button class="btn sm" data-a="restall">Aplicar este descanso a todos los ejercicios</button></div>
    <div class="card"><h3>Calculadora de discos</h3>
      <label class="field" style="margin-top:10px"><span>Peso total (lb)</span><input id="plateIn" inputmode="decimal" placeholder="Ej. 225"></label>
      <div id="plateOut"></div></div>
    <div class="card"><h3>Respaldo de tus datos</h3>
      <p class="small muted">Todo se guarda en este teléfono. Exporta un respaldo de vez en cuando (por ejemplo, a Archivos o iCloud Drive) para no perder tu historial si cambias de iPhone.</p>
      <div class="row wrap"><button class="btn primary" data-a="export">Exportar respaldo</button>
      <label class="btn">Importar respaldo<input type="file" id="importIn" accept="application/json,.json" hidden></label></div>
      <p class="small muted" style="margin-bottom:0">${S.sessions.length} entrenos guardados.</p></div>
    <div class="card"><h3>Instalar en tu iPhone</h3><p class="small muted" style="margin-bottom:0">
      Abre esta página en <b>Safari</b> → botón <b>Compartir</b> → <b>Agregar a pantalla de inicio</b>. Se abrirá como una app, a pantalla completa y sin internet.<br><br>
      Tip: pon el teléfono fuera de modo silencio para oír el aviso del descanso. Para tus anillos, abre en el reloj la app Entrenamiento → <b>Fuerza tradicional</b>.</p></div>
    <div class="card"><button class="btn danger" data-a="reset">Borrar todos los datos</button></div>
    <p class="muted small" style="text-align:center">Beast v1</p>`;
}
async function exportData() {
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
  const name = `beast-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Respaldo Beast' }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function importData(file) {
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result);
      if (!Array.isArray(d.days) || !Array.isArray(d.sessions)) throw 0;
      if (!confirm(`Esto reemplaza tus datos actuales con el respaldo (${d.sessions.length} entrenos). ¿Continuar?`)) return;
      S = d; S.settings = Object.assign({ rest: 90, bar: 45 }, S.settings); S.active = null;
      save(); toast('Respaldo importado ✔'); render();
    } catch { toast('Ese archivo no es un respaldo válido de Beast.', true); }
  };
  rd.readAsText(file);
}

// ---------- hoja / aviso ----------
function openSheet(html) { $('sheet').innerHTML = `<div class="panel">${html}</div>`; $('sheet').classList.remove('hidden'); }
function closeSheet() { $('sheet').classList.add('hidden'); $('sheet').innerHTML = ''; }
let toastH;
function toast(msg, bad) {
  const t = $('toast'); t.textContent = msg; t.style.background = bad ? 'var(--bad)' : ''; t.classList.remove('hidden');
  clearTimeout(toastH); toastH = setTimeout(() => t.classList.add('hidden'), 3500);
}

// ---------- eventos ----------
document.addEventListener('click', e => {
  if (e.target.id === 'sheet') return closeSheet();
  const el = e.target.closest('[data-a]'); if (!el) return;
  const A = el.dataset.a, i = +el.dataset.i, j = +el.dataset.j, ei = +el.dataset.e, si = +el.dataset.s;
  const a = S.active;
  switch (A) {
    case 'tab': tab = el.dataset.tab; render(); scrollTo(0, 0); break;
    case 'close': closeSheet(); break;
    case 'start':
      if (a && !confirm('Ya tienes un entreno en curso. ¿Descartarlo y empezar otro?')) break;
      unlockAudio(); startWorkout(el.dataset.id); break;
    case 'done': {
      unlockAudio();
      const s = a.exercises[ei].sets[si];
      s.done = !s.done;
      if (s.done) {
        if (s.w === '' || s.r === '') { s.done = false; toast('Pon las libras y las reps primero.', true); break; }
        const lastSet = ei === a.exercises.length - 1 && a.exercises[ei].sets.every(x => x.done);
        if (!lastSet) startRest(a.exercises[ei].cfg.rest); else stopRest();
      }
      save(); render(); break;
    }
    case 'rir': { const s = a.exercises[ei].sets[si]; s.rir = s.rir == null ? 0 : s.rir >= 3 ? null : s.rir + 1; save(); render(); break; }
    case 'addset': { const sets = a.exercises[ei].sets, l = sets[sets.length - 1] || { w: '', r: a.exercises[ei].cfg.repMin };
      sets.push({ w: l.w, r: l.r, rir: null, done: false }); save(); render(); break; }
    case 'delset': { const sets = a.exercises[ei].sets; if (sets.length > 1) sets.pop(); save(); render(); break; }
    case 'plates': { const w = a.exercises[ei].sets.find(s => !s.done)?.w ?? a.exercises[ei].sets[0].w;
      openSheet(`<h2 style="margin-top:0">Discos · ${fmtW(num(w))} lb</h2>${platesHTML(w)}<div style="margin-top:14px"><button class="btn" data-a="close">Cerrar</button></div>`); break; }
    case 'restcfg': { const e2 = a.exercises[ei];
      openSheet(`<h2 style="margin-top:0">Descanso · ${esc(e2.name)}</h2><label class="field"><select id="rSel">${restOptions(e2.cfg.rest)}</select></label>
        <label class="row small" style="margin-bottom:12px"><input type="checkbox" id="rKeep" checked> Guardarlo también en la rutina</label>
        <div class="row"><button class="btn primary grow" id="rOk">Guardar</button><button class="btn" data-a="close">Cancelar</button></div>`);
      $('rOk').onclick = () => { const v = +$('rSel').value; e2.cfg.rest = v;
        if ($('rKeep').checked) for (const d of S.days) for (const c of d.exercises) if (keyOf(c.name) === e2.key) c.rest = v;
        save(); closeSheet(); render(); };
      break; }
    case 'rest+': S.active.restEnd += num(el.dataset.v) * 1000; S.active.restTotal = Math.max(S.active.restTotal, (S.active.restEnd - Date.now()) / 1000); dinged = false; save(); renderTimer(); break;
    case 'restskip': stopRest(); break;
    case 'addex': exerciseSheet({ name: '', sets: 3, repMin: 8, repMax: 12, inc: 5, rest: S.settings.rest, notes: '' }, {
      title: 'Agregar ejercicio a este entreno', onSave: c => { const sg = suggest(c);
        a.exercises.push({ key: keyOf(c.name), name: c.name, cfg: c, sug: sg, sets: sg.reps.map(r => ({ w: sg.w ?? '', r, rir: null, done: false })) }); save(); render(); } }); break;
    case 'finish': finishWorkout(); break;
    case 'cancel': if (confirm('¿Descartar este entreno? No se guardará nada.')) { S.active = null; stopRest(); releaseWake(); save(); render(); } break;
    case 'dayadd': daySheet(null); break;
    case 'dayedit': daySheet(i); break;
    case 'dayup': if (i > 0) { [S.days[i - 1], S.days[i]] = [S.days[i], S.days[i - 1]]; save(); render(); } break;
    case 'exadd': exerciseSheet({ id: uid(), name: '', sets: 3, repMin: 8, repMax: 12, inc: 5, rest: S.settings.rest, notes: '' }, {
      title: 'Nuevo ejercicio', onSave: c => { S.days[i].exercises.push(c); save(); render(); } }); break;
    case 'exedit': { const list = S.days[i].exercises;
      exerciseSheet(list[j], { title: 'Editar ejercicio',
        onSave: c => { list[j] = c; save(); render(); },
        onDelete: () => { list.splice(j, 1); save(); render(); },
        onMove: d => { const k = j + d; if (k >= 0 && k < list.length) { [list[j], list[k]] = [list[k], list[j]]; save(); render(); } } }); break; }
    case 'metric': progMetric = el.dataset.v; render(); break;
    case 'delses': if (confirm('¿Borrar este entreno del historial?')) { S.sessions = S.sessions.filter(s => s.id !== el.dataset.id); save(); render(); } break;
    case 'restall': if (confirm(`¿Poner ${mmss(S.settings.rest)} de descanso en todos los ejercicios?`)) {
      for (const d of S.days) for (const c of d.exercises) c.rest = S.settings.rest; save(); toast('Descanso actualizado ✔'); } break;
    case 'export': exportData(); break;
    case 'reset': if (confirm('¿Borrar TODO (rutina e historial)? Exporta un respaldo antes si lo quieres conservar.') && confirm('¿Seguro? Esto no se puede deshacer.')) {
      S = defaultState(); save(); render(); } break;
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.in && S.active) {
    const sets = S.active.exercises[+t.dataset.e].sets, j = +t.dataset.s, f = t.dataset.in, old = sets[j][f];
    sets[j][f] = t.value;
    if (f === 'w') // arrastra el peso a las series siguientes que tenían el mismo valor
      for (let k = j + 1; k < sets.length; k++) if (!sets[k].done && String(sets[k].w) === String(old)) {
        sets[k].w = t.value; const inp = document.querySelector(`[data-in="w"][data-e="${t.dataset.e}"][data-s="${k}"]`); if (inp) inp.value = t.value; }
    save();
  } else if (t.id === 'plateIn') $('plateOut').innerHTML = platesHTML(t.value);
  else if (t.id === 'setBar') { S.settings.bar = num(t.value) || 45; save(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'progSel') { progKey = t.value; render(); }
  else if (t.id === 'setRest') { S.settings.rest = +t.value; save(); }
  else if (t.id === 'importIn' && t.files[0]) importData(t.files[0]);
});
document.addEventListener('focusin', e => { if (e.target.dataset && e.target.dataset.in) setTimeout(() => e.target.select(), 0); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { requestWake(); renderTimer(); } });

// ---------- arranque ----------
load();
render();
if (S.active) requestWake();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
