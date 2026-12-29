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

// names: [bloque 1, bloque 2, bloque 3] — un solo nombre si no rota
// ejercicios de peso corporal (calistenia) que se reconocen por nombre
const BW_RE = /^(pull-?ups?|chin-?ups?|push-?ups?|flexiones|dominadas|hanging leg raise|ab wheel|side plank|plank|plancha|dead bug|dips|crunch|sit-?ups?|burpees?|mountain climbers?|air squats?|lunges? \(bodyweight\))/i;
function ex(names, sets, repMin, repMax, o = {}) {
  names = [].concat(names);
  return { id: uid(), names, name: names[0], sets, repMin, repMax, inc: o.inc ?? 5, rest: o.rest ?? 90,
    notes: o.notes ?? '', startW: o.startW ?? null, bw: o.bw ?? names.map(n => BW_RE.test(n)), failure: !!o.failure };
}
const BASIC = { rest: 150, basic: true }; // básicos: 2–3 min
function cardio(name, weekday, desc, mins, options, daily = false) {
  return { id: uid(), name, weekday, daily, kind: 'cardio', exercises: [], cardio: { desc, mins, options } };
}
function defaultState() {
  return {
    version: 2,
    settings: { rest: 90, bar: 45 },
    program: { name: 'Rutina de cut (183 → 175 lb)', start: '2026-11-30', blockWeeks: 3, blocks: 3, totalWeeks: 10 },
    days: [
      { id: uid(), name: 'Torso A — fuerza', weekday: 1, kind: 'weights', exercises: [
        ex('Barbell Bench Press', 4, 5, 7, { ...BASIC, startW: 140, notes: '1–3 RIR. Cuello neutro, exhala al subir.' }),
        ex(['Chest-Supported T-Bar Row', 'Single-Arm Dumbbell Row', 'Hammer Strength Row'], 4, 6, 8),
        ex(['Seated Dumbbell Shoulder Press', 'Machine Shoulder Press', 'Landmine Press'], 3, 8, 10, { notes: 'Cuello neutro, sin empujar la cabeza hacia adelante.' }),
        ex(['Wide-Grip Lat Pulldown', 'Pull-Ups (assisted if needed)', 'Neutral-Grip Lat Pulldown'], 3, 8, 10),
        ex(['EZ-Bar Curl', 'Hammer Curl', 'Preacher Curl'], 2, 8, 12),
        ex(['EZ-Bar Skull Crusher', 'Assisted Dips', 'Overhead Cable Triceps Extension'], 2, 8, 12)] },
      { id: uid(), name: 'Pierna A — fuerza', weekday: 2, kind: 'weights', exercises: [
        ex('Barbell Back Squat', 4, 5, 7, { ...BASIC, inc: 10, startW: 115, notes: '1–3 RIR.' }),
        ex('Barbell Romanian Deadlift', 3, 6, 8, { ...BASIC, inc: 10, startW: 95, notes: 'Espalda neutra, cadera hacia atrás, barra pegada a las piernas.' }),
        ex(['Lying Leg Curl', 'Seated Leg Curl', 'Single-Leg Lying Leg Curl'], 3, 8, 12),
        ex(['Standing Calf Raise (machine)', 'Leg Press Calf Raise', 'Smith Machine Calf Raise'], 3, 8, 12, { inc: 10 }),
        ex(['Cable Crunch', 'Hanging Leg Raise', 'Ab Wheel Rollout'], 3, 10, 15, { notes: 'Si es sin peso, pon 0 lb.' })] },
      cardio('Cardio 1 — HIIT', 3, 'Calienta · 5 min suaves\n8–10 rondas · 30 s fuertes (9/10) + 90 s suaves\nTermina · 5 min suaves\nNunca el día antes de pierna.', 25,
        ['Stationary Bike', 'Rowing Machine', 'Air Bike or Sled Push']),
      { id: uid(), name: 'Torso B — volumen', weekday: 4, kind: 'weights', exercises: [
        ex(['Incline Dumbbell Press (30°)', 'Incline Machine Press', 'Incline Smith Machine Press'], 3, 8, 12),
        ex(['Seated Cable Row (V-grip)', 'Wide-Grip Machine Row', 'Single-Arm Cable Row'], 3, 10, 12),
        ex(['Pec Deck Fly', 'Cable Crossover', 'Dumbbell Fly'], 2, 12, 15),
        ex(['Straight-Arm Cable Pulldown', 'Dumbbell Pullover', 'Machine Pullover'], 2, 12, 15),
        ex(['Dumbbell Lateral Raise', 'Single-Arm Cable Lateral Raise', 'Machine Lateral Raise'], 3, 12, 20, { inc: 2.5 }),
        ex(['Reverse Pec Deck', 'Face Pull', 'Dumbbell Rear Delt Fly'], 2, 15, 20, { inc: 2.5 }),
        ex(['Incline Dumbbell Curl', 'Bayesian Cable Curl', 'Spider Curl'], 2, 10, 15, { rest: 30, notes: 'Superserie: pasa directo al siguiente ejercicio.' }),
        ex(['Rope Triceps Pushdown', 'Overhead Cable Extension', 'Cable Triceps Kickback'], 2, 10, 15, { notes: 'Superserie con el curl anterior.' })] },
      { id: uid(), name: 'Pierna B — volumen', weekday: 5, kind: 'weights', exercises: [
        ex(['45° Leg Press', 'Hack Squat', 'Pendulum Squat or Belt Squat'], 3, 10, 12, { inc: 10 }),
        ex(['Barbell Hip Thrust', 'Machine Hip Thrust', 'B-Stance Hip Thrust'], 3, 8, 12, { inc: 10 }),
        ex(['Bulgarian Split Squat', 'Reverse Lunge', 'Dumbbell Step-Up'], 2, 8, 12, { notes: 'Reps por pierna. Peso = mancuerna de cada mano.' }),
        ex(['Leg Extension', 'Leg Extension', 'Single-Leg Extension'], 2, 12, 15),
        ex(['Seated Leg Curl', 'Lying Leg Curl', 'Seated Leg Curl'], 2, 10, 15),
        ex('Seated Calf Raise', 3, 12, 20, { inc: 10 }),
        ex(['Side Plank', 'Pallof Press', 'Dead Bug'], 3, 30, 45, { notes: 'Plancha: “reps” = segundos por lado. Si es sin peso, pon 0 lb.' })] },
      cardio('Cardio 2 — Zona 2', 6, '40–50 min a un ritmo en el que puedes hablar en frases cortas. Buen momento para un podcast.', 45,
        ['Incline Treadmill Walk (10–12%, 3–3.5 mph)', 'StairMaster', 'Elliptical or Outdoor Bike']),
      cardio('Cardio 3 — Libre', 0, '40–60 min de algo que disfrutes; cambia cada semana.', 50,
        ['Padel / Basketball', 'Swimming / Spinning', 'Boxing / Hiking']),
    ],
    sessions: [],
    active: null,
  };
}

let S;
function load() {
  let raw = null; try { raw = localStorage.getItem(STORE); } catch {}
  try { S = JSON.parse(raw); } catch { S = null; }
  // Teléfono sin ningún dato de Beast → configuración inicial (nunca aparece si ya hay datos guardados)
  if (!S || !Array.isArray(S.days)) { S = defaultState(); if (raw == null) S.needsSetup = true; }
  // Versión 1 (rutina de ejemplo en español) → reemplaza la rutina y conserva el historial
  if (!S.program && !(S.version >= 2)) { const d = defaultState(); S.days = d.days; S.program = d.program; S.version = d.version; S.active = null; save(); }
  S.settings = Object.assign({ rest: 90, bar: 45 }, S.settings);
  S.sessions ||= [];
  normalizeDays(S.days);
}
function normalizeDays(days) {
  for (const d of days) {
    d.kind ||= 'weights';
    if (d.cardio && d.cardio.desc === '5 min suave → 8–10 rondas de 30 s fuerte (9/10) + 90 s suave → 5 min suave. Nunca el día antes de pierna.') d.cardio.desc = 'Calienta · 5 min suaves\n8–10 rondas · 30 s fuertes (9/10) + 90 s suaves\nTermina · 5 min suaves\nNunca el día antes de pierna.';
    for (const c of d.exercises) { c.names ||= [c.name]; c.basic ??= c.rest >= 150; c.bw ??= c.names.map(n => BW_RE.test(n)); if (c.notes) c.notes = c.notes.replace('2 series de aproximación antes. ', ''); }
  }
}

// ---------- programa por bloques ----------
const DAYS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
function programPos() {
  const p = S.program; if (!p) return null;
  const start = new Date(p.start + 'T00:00:00'), now = new Date(); now.setHours(0, 0, 0, 0);
  const week = Math.floor((now - start) / 864e5 / 7) + 1;
  const block = Math.min(p.blocks - 1, Math.max(0, Math.floor((week - 1) / p.blockWeeks)));
  return { week, block, before: week < 1, done: week > p.totalWeeks, test: week === p.totalWeeks };
}
const curBlock = () => programPos()?.block ?? 0;
function isBW(c, b = curBlock()) { const v = c && c.bw; return Array.isArray(v) ? !!(v[b] ?? v[0]) : !!v; }
const fmtSet = (s, bw) => bw ? (num(s.w) ? `+${fmtW(num(s.w))}×${num(s.r)}` : `${num(s.r)}`) : `${fmtW(num(s.w))}×${num(s.r)}`;
const repTxt = c => c.repMin === c.repMax ? `${c.repMin}` : `${c.repMin}–${c.repMax}`;
const exName = (c, b = curBlock()) => (c.names && (c.names[b] || c.names[0])) || c.name;
function programLabel() {
  const p = programPos(); if (!p) return '';
  if (p.before) return `El programa arranca el ${fmtDate(new Date(S.program.start + 'T00:00:00'))}`;
  if (p.done) return `Programa de ${S.program.totalWeeks} semanas completado 🎉`;
  if (p.test) return `Semana ${p.week} de ${S.program.totalWeeks} · <b>Semana de prueba</b>: banca y sentadilla con el peso de la semana 1, al máximo de reps.`;
  return `Bloque ${p.block + 1} · Semana ${p.week} de ${S.program.totalWeeks}`;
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
    for (const e of s.exercises) if (e.key === key && e.sets.length) out.push({ date: s.end || s.start, sets: e.sets, bw: !!e.bw });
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
  const n = cfg.sets, h = historyFor(keyOf(exName(cfg)));
  const base = Array.from({ length: n }, () => cfg.repMin);
  const rule = `Completa las ${n} series con ${cfg.repMax} reps para subir ${fmtW(cfg.inc)} lb la próxima sesión.`;
  if (!h.length && isBW(cfg)) return { w: 0, reps: base, type: 'new',
    msg: `Peso corporal: haz ${cfg.repMin}–${cfg.repMax} reps con buena técnica. Cuando completes las ${n} series con ${cfg.repMax}, la app te dirá cómo progresar.` };
  if (!h.length) return cfg.startW != null
    ? { w: cfg.startW, reps: base, type: 'new', msg: `Carga de arranque: ${fmtW(cfg.startW)} lb. ${rule}` }
    : { w: null, reps: base, type: 'new', msg: cfg.failure
      ? `Primera vez: elige un peso con el que llegues al fallo ${cfg.repMin === cfg.repMax ? `en ${cfg.repMin} reps` : `entre ${cfg.repMin} y ${cfg.repMax} reps`}. ${rule}`
      : `Primera vez: elige un peso con el que hagas ${cfg.repMin}–${cfg.repMax} reps dejando 1–2 en reserva. ${rule}` };
  const top = topWeight(h[0].sets);
  const atTop = h[0].sets.filter(s => num(s.w) === top);
  const reps = atTop.map(s => num(s.r)), list = reps.join('/');
  if (isBW(cfg)) { // calistenia: progresión por repeticiones; al dominar el rango, lastre o variante más difícil
    const extra = top ? ` con +${fmtW(top)} lb` : '';
    if (atTop.length >= n && reps.every(r => r >= cfg.repMax)) return { w: top, reps: Array(n).fill(cfg.repMax), type: 'up',
      msg: `¡Lo dominaste! Hiciste ${list}${extra}. Siguiente paso: agrega ${fmtW(cfg.inc)} lb de lastre (toca PC en la serie) o cambia a una variante más difícil.` };
    if (reps.some(r => r < cfg.repMin)) return { w: top, reps: base, type: 'hold', msg: `La última vez hiciste ${list}${extra}. Meta: ${cfg.repMin}+ reps en todas las series.` };
    return { w: top, reps: Array.from({ length: n }, (_, i) => Math.min(cfg.repMax, (reps[i] ?? reps[reps.length - 1]) + 1)), type: 'reps',
      msg: `La última vez hiciste ${list}${extra}. Busca +1 rep por serie hasta llegar a ${cfg.repMax} en todas.` };
  }
  if (atTop.length >= n && reps.every(r => r >= cfg.repMax)) {
    const rir = atTop[atTop.length - 1].rir;
    const jump = rir != null && rir >= 3 ? cfg.inc * 2 : cfg.inc;
    return { w: top + jump, reps: base, type: 'up',
      msg: `Sube a ${fmtW(top + jump)} lb: la última vez completaste las ${n} series con ${cfg.repMax} reps (${list}). Vuelve a ${cfg.repMin} reps.` };
  }
  if (reps.some(r => r < cfg.repMin)) {
    const prev = h[1];
    if (prev && topWeight(prev.sets) === top &&
        prev.sets.filter(s => num(s.w) === top).some(s => num(s.r) < cfg.repMin)) {
      const w = Math.max(cfg.inc, roundTo(top * 0.9, cfg.inc));
      return { w, reps: base, type: 'down',
        msg: `Dos sesiones sin llegar a ${cfg.repMin} reps. Baja a ${fmtW(w)} lb (≈−10%) y vuelve a construir.` };
    }
    return { w: top, reps: base, type: 'hold', msg: `Mismo peso (${fmtW(top)} lb): la última vez hiciste ${list} y alguna serie quedó por debajo de ${cfg.repMin}. Meta: ${cfg.repMin}+ reps en todas.` };
  }
  const target = Array.from({ length: n }, (_, i) => Math.min(cfg.repMax, (reps[i] ?? reps[reps.length - 1]) + 1));
  return { w: top, reps: target, type: 'reps', msg: `Mismo peso (${fmtW(top)} lb): la última vez hiciste ${list}${atTop.length < n ? ` en ${atTop.length} de ${n} series` : ''}; falta llegar a ${cfg.repMax} en todas. Busca +1 rep por serie. ${rule}` };
}
function lastSummary(key) {
  const h = historyFor(key);
  if (!h.length) return '';
  return `Última vez (${fmtDate(h[0].date)}): ` + h[0].sets.map(s => fmtSet(s, h[0].bw)).join(', ') + (h[0].bw ? ' reps' : '');
}
function nextDayIndex() { // si hoy no tiene día asignado: el siguiente día de pesas en rotación
  if (!S.days.length) return -1;
  const w = S.days.map((d, i) => i).filter(i => S.days[i].kind !== 'cardio');
  if (!w.length) return 0;
  const last = [...S.sessions].reverse().find(s => s.kind !== 'cardio');
  const k = last ? w.findIndex(i => S.days[i].id === last.dayId) : -1;
  return w[(k + 1) % w.length];
}
const isToday = t => new Date(t).toDateString() === new Date().toDateString();
const doneToday = d => S.sessions.some(s => s.dayId === d.id && isToday(s.start));
function sessionStats(s) {
  let sets = 0, vol = 0;
  for (const e of s.exercises) for (const x of e.sets) { sets++; vol += num(x.w) * num(x.r); }
  return { sets, vol, mins: s.mins ?? Math.round(((s.end || Date.now()) - s.start) / 60000) };
}
const sessionLine = (s, st) => s.kind === 'cardio' ? `${esc(s.activity || 'Cardio')} · ${st.mins} min` : `${st.sets} series · ${st.mins} min`;

// ---------- estado de la vista ----------
let tab = 'hoy', progKey = null, progMetric = 'e1rm';

function render() {
  document.body.classList.toggle('setup', !!S.needsSetup);
  if (S.needsSetup) { $('view').innerHTML = viewSetup(); $('topRight').innerHTML = ''; renderTimer(); return; }
  const views = { hoy: S.active ? (S.active.kind === 'cardio' ? viewCardioLive : viewWorkout) : viewToday, rutina: viewRoutine, cuerpo: viewBody, progreso: viewProgress, ajustes: viewSettings };
  $('view').innerHTML = views[tab]();
  if (tab === 'cuerpo') fillPhotos();
  document.querySelectorAll('.tabs button').forEach(b => {
    b.classList.toggle('on', b.dataset.tab === tab);
    b.classList.toggle('live', b.dataset.tab === 'hoy' && !!S.active);
  });
  $('topRight').innerHTML = S.active && tab !== 'hoy'
    ? `<button class="btn sm primary" data-a="tab" data-tab="hoy">Volver al entreno</button>` : '';
  renderTimer();
}

// ---------- HOY ----------
function dayChip(x) {
  const wd = x.weekday != null ? DAYS_ES[x.weekday].slice(0, 3) + ' · ' : '';
  return `<button class="btn sm" data-a="${x.kind === 'cardio' ? 'cardio' : 'start'}" data-id="${x.id}">${wd}${esc(x.name)}</button>`;
}
function viewToday() {
  if (!S.days.length) return `<h1>Bienvenido 💪</h1><div class="card"><p>Aún no tienes rutina. Ve a <b>Rutina</b> para crear tus días.</p>
    <button class="btn primary" data-a="tab" data-tab="rutina">Crear rutina</button></div>`;
  let i = S.days.findIndex(d => !d.daily && d.weekday === new Date().getDay());
  const scheduled = i >= 0; if (!scheduled) i = nextDayIndex();
  const d = S.days[i], done = doneToday(d), b = curBlock(), lbl = programLabel();
  const doneNote = done ? `<p class="small" style="color:var(--good);margin:10px 0 0">✅ Ya completaste esta sesión hoy.</p>` : '';
  let card;
  if (d.kind === 'cardio') {
    card = `<div class="card hero"><h3>${esc(d.name)}</h3>
      <p style="margin:10px 0 2px;font-size:18px"><b>${esc(d.cardio.options[b] || d.cardio.options[0] || '')}</b></p>
      <p class="small" style="margin:0 0 8px;color:var(--accent2)">Duración prevista: ~${d.cardio.mins} min</p>
      <p class="small muted lines" style="margin:0">${esc(d.cardio.desc)}</p>${doneNote}
      <div style="margin-top:12px"><button class="btn primary big" data-a="cardioStart" data-id="${d.id}">▶ EMPEZAR CARDIO</button></div>
      <div style="text-align:center;margin-top:8px"><button class="link small" data-a="cardio" data-id="${d.id}">Ya lo hice: registrar sin cronómetro</button></div></div>`;
  } else {
    const items = d.exercises.map(c => {
      const sg = suggest(c);
      const w = isBW(c) ? `<b>${sg.w ? `PC +${fmtW(sg.w)} lb` : 'peso corporal'}</b>` : sg.w == null ? '<span class="muted">elige peso</span>' : `<b>${fmtW(sg.w)} lb</b>`;
      const arrow = { up: ' ⬆️', down: ' ⬇️' }[sg.type] || '';
      return `<li><span>${esc(exName(c))}${c.failure ? ' 🔥' : ''}</span><span class="muted small" style="white-space:nowrap">${c.sets} × ${repTxt(c)} · ${w}${arrow}</span></li>`;
    }).join('');
    card = `<div class="card hero"><h3>${esc(d.name)}</h3><ul class="exlist">${items || '<li class="muted">Este día no tiene ejercicios.</li>'}</ul>${doneNote}
      <div style="margin-top:12px"><button class="btn primary big" data-a="start" data-id="${d.id}">▶ EMPEZAR ENTRENAMIENTO</button></div></div>`;
  }
  const others = S.days.filter((x, j) => j !== i && !x.daily).map(dayChip).join('');
  const daily = S.days.filter((x, j) => j !== i && x.daily && x.kind === 'cardio').map(x => `<div class="card" style="margin-top:10px">
      <div class="row between"><span>🚶 <b>${esc(x.name)}</b><br><span class="small muted">${esc(x.cardio.options[b] || x.cardio.options[0] || '')} · ${x.cardio.mins} min</span></span>
      ${doneToday(x) ? '<span class="small" style="color:var(--good)">✅ Hecho hoy</span>' : `<button class="btn sm primary" data-a="cardioStart" data-id="${x.id}">▶ Empezar</button>`}</div></div>`).join('');
  const recent = S.sessions.slice(-5).reverse().map(s => {
    const st = sessionStats(s);
    return `<li><span>${esc(s.dayName)}<br><span class="muted small">${fmtDate(s.start)}</span></span>
      <span class="muted small" style="text-align:right">${sessionLine(s, st)}${s.kind === 'cardio' ? '' : `<br>${fmtW(st.vol)} lb`}</span></li>`;
  }).join('');
  return `<p class="muted small" style="margin:4px 0 0">${new Date().toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    ${lbl ? `<p class="small" style="margin:2px 0 0;color:var(--accent2)">${lbl}</p>` : ''}
    <h1>${scheduled ? 'Hoy toca' : 'Siguiente sesión'}</h1>
    ${card}
    ${daily}
    ${todayExtras()}
    ${challengeCard()}
    ${others ? `<p class="muted small">¿Otra sesión?</p><div class="chips">${others}</div>` : ''}
    ${recent ? `<h2>Últimos entrenos</h2><div class="card"><ul class="exlist">${recent}</ul></div>` : ''}`;
}
function cardioSheet(dayId) {
  const d = S.days.find(x => x.id === dayId); if (!d) return;
  const b = curBlock(), opts = d.cardio.options.filter(Boolean);
  openSheet(`<h2 style="margin-top:0">${esc(d.name)}</h2>
    <p class="small muted lines">${esc(d.cardio.desc)}</p>
    <label class="field"><span>¿Qué hiciste?</span><input id="cAct" list="cOpts" value="${esc(d.cardio.options[b] || opts[0] || '')}">
      <datalist id="cOpts">${opts.map(o => `<option value="${esc(o)}">`).join('')}</datalist></label>
    <label class="field"><span>Minutos realizados (previstos: ~${d.cardio.mins})</span><input id="cMin" inputmode="numeric" value="" placeholder="${d.cardio.mins}"></label>
    <div class="row"><button class="btn primary grow" id="cOk">Guardar</button><button class="btn" data-a="close">Cancelar</button></div>`);
  $('cOk').onclick = () => {
    const mins = Math.max(1, Math.round(num($('cMin').value)) || d.cardio.mins), end = Date.now();
    S.sessions.push({ id: uid(), dayId: d.id, dayName: d.name, kind: 'cardio', activity: $('cAct').value.trim(), mins,
      start: end - mins * 60000, end, exercises: [] });
    save(); closeSheet(); toast(`🔥 Cardio guardado · ${mins} min`); render();
  };
}

function startWorkout(dayId) {
  const d = S.days.find(x => x.id === dayId);
  if (!d) return;
  S.active = {
    id: uid(), dayId, dayName: d.name, start: Date.now(), restEnd: null, restTotal: 0,
    exercises: d.exercises.map(c => {
      const sg = suggest(c);
      const name = exName(c);
      return { key: keyOf(name), name, cfg: { ...c, name }, sug: sg, bw: isBW(c),
        sets: sg.reps.map(r => ({ w: sg.w ?? '', r, rir: c.failure ? 0 : null, done: false })) };
    }),
  };
  save(); requestWake(); tab = 'hoy'; render(); scrollTo(0, 0);
}

function viewWorkout() {
  const a = S.active;
  const nx = nextPending(a);
  const cards = a.exercises.map((e, i) => {
    const rows = e.sets.map((s, j) => {
      const lbl = `serie ${j + 1} de ${e.name}`, isNext = nx && nx.e === i && nx.s === j;
      const wTxt = e.bw ? (num(s.w) ? `lastre ${fmtW(num(s.w))} libras` : 'peso corporal') : s.w === '' ? 'sin peso' : `${fmtW(num(s.w))} libras`, rirTxt = s.rir == null ? 'sin marcar' : s.rir >= 3 ? '3 o más' : s.rir;
      return `${isNext ? `<tr class="nextlbl"><td></td><td colspan="4">Siguiente ↓</td></tr>` : ''}
      <tr class="${s.done ? 'done' : ''}${isNext ? ' next' : ''}" data-row="${i}-${j}">
        <td class="n">${j + 1}</td>
        <td><button class="wbtn" data-a="wpick" data-e="${i}" data-s="${j}" aria-label="${e.bw ? 'Cambiar lastre' : 'Cambiar peso'}, ${wTxt}, ${esc(lbl)}">${e.bw ? (num(s.w) ? '+' + fmtW(num(s.w)) : '<span class="pc">PC</span>') : s.w === '' ? '<span class="muted">lb</span>' : fmtW(num(s.w))}</button></td>
        <td><input inputmode="numeric" data-in="r" data-e="${i}" data-s="${j}" value="${esc(s.r)}" placeholder="reps" aria-label="Repeticiones, ${esc(lbl)}"></td>
        <td><button class="rir ${s.rir != null ? 'set' : ''}${e.cfg.failure && s.rir === 0 ? ' fail' : ''}" data-a="rir" data-e="${i}" data-s="${j}" aria-label="${e.cfg.failure ? 'Al fallo' : 'Reps en reserva'}, ${esc(lbl)}: ${e.cfg.failure && s.rir === 0 ? 'llegó al fallo' : rirTxt}">${s.rir == null ? 'RIR' : e.cfg.failure && s.rir === 0 ? 'F' : s.rir >= 3 ? '3+' : s.rir}</button></td>
        <td><button class="chk" data-a="done" data-e="${i}" data-s="${j}" aria-pressed="${s.done}" aria-label="${s.done ? 'Desmarcar' : 'Marcar'} ${esc(lbl)}">✓</button></td></tr>`;
    }).join('');
    const last = lastSummary(e.key);
    return `<div class="card ex-card">
      <div class="row between"><h3>${B().challenge?.key === e.key ? '🎯 ' : ''}${esc(e.name)}</h3><span class="pill">${repTxt(e.cfg)} · ⏱ ${mmss(e.cfg.rest)}</span></div>
      ${e.cfg.failure ? '<div class="small failnote">🔥 <b>Hasta el fallo:</b> haz reps hasta que no puedas hacer una más con buena técnica. <b>F</b> = llegaste al fallo; toca para cambiarlo a 1, 2 o 3+ reps en reserva.</div>' : ''}
      <div class="sug ${e.sug.type}">${esc(e.sug.msg)}</div>
      ${last ? `<div class="muted small">${esc(last)}</div>` : ''}
      ${warmupHTML(e)}
      ${e.cfg.notes ? `<div class="small" style="margin-top:4px">📝 ${esc(e.cfg.notes)}</div>` : ''}
      ${e.bw ? '<div class="small muted" style="margin-top:4px">💪 Peso corporal: PC = sin peso extra. Toca PC si agregas lastre.</div>' : ''}
      <table class="sets"><tr><th>#</th><th>${e.bw ? 'Lastre' : 'Libras'}</th><th>Reps</th><th title="${e.cfg.failure ? 'F = al fallo' : 'Reps en reserva'}">${e.cfg.failure ? 'Fallo' : 'RIR'}</th><th></th></tr>${rows}</table>
      <div class="row wrap" style="margin-top:8px">
        <button class="btn sm" data-a="addset" data-e="${i}">+ Serie</button>
        <button class="btn sm" data-a="delset" data-e="${i}">− Serie</button>
        ${e.bw ? '' : `<button class="btn sm" data-a="plates" data-e="${i}">Discos</button>`}
        <button class="btn sm" data-a="restcfg" data-e="${i}">Descanso</button>
        ${e.cfg.basic ? '' : `<button class="btn sm" data-a="swap" data-e="${i}">Cambiar</button>`}
      </div></div>`;
  }).join('');
  const done = a.exercises.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
  const total = a.exercises.reduce((n, e) => n + e.sets.length, 0);
  return `<div class="livebar"><div class="grow"><div class="small muted">${esc(a.dayName)} · ${done}/${total} series</div>
      <div class="t" id="elapsed">${hms(Date.now() - a.start)}</div></div>
      <button class="btn" data-a="finish">Finalizar</button></div>
    <div class="muted small" style="margin-top:6px">Empezaste a las ${new Date(a.start).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' })}</div>
    <p class="muted small">Toca ✓ al terminar cada serie y el descanso arranca solo. RIR = cuántas reps te quedaban en reserva (opcional).</p>
    ${cards}
    <button class="btn" style="width:100%;margin-bottom:12px" data-a="addex">+ Agregar ejercicio</button>
    <button class="btn primary big" data-a="finish">🏁 FINALIZAR ENTRENAMIENTO</button>
    <div style="text-align:center;margin:14px 0"><button class="link" style="color:var(--bad)" data-a="cancel">Descartar entreno</button></div>`;
}

function finishSheet() {
  const a = S.active;
  const done = a.exercises.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
  const total = a.exercises.reduce((n, e) => n + e.sets.length, 0);
  const vol = a.exercises.reduce((v, e) => v + e.sets.filter(s => s.done).reduce((x, s) => x + num(s.w) * num(s.r), 0), 0);
  const st = (v, l) => `<div class="stat"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  const stats = `<div class="stats">${st(hms(Date.now() - a.start), 'Duración')}${st(`${done}/${total}`, 'Series hechas')}${st(fmtW(vol) + ' lb', 'Volumen')}${st(esc(a.dayName.split(' — ')[0]), 'Sesión')}</div>`;
  if (!done) return openSheet(`<h2 style="margin-top:0">Aún no marcaste ninguna serie</h2>${stats}
    <button class="btn primary big" data-a="close">Seguir entrenando</button>
    <button class="btn danger" style="width:100%;margin-top:8px" data-a="cancel">Descartar entreno</button>`);
  openSheet(done < total
    ? `<h2 style="margin-top:0">¿Guardar entrenamiento parcial?</h2>${stats}
      <p class="small" style="color:var(--warn)">Te faltan ${total - done} series. Solo se guardan las que marcaste con ✓.</p>
      <button class="btn primary big" data-a="close">Seguir entrenando</button>
      <button class="btn" style="width:100%;margin-top:8px" data-a="finishOk">Guardar ${done === 1 ? 'la serie hecha' : `las ${done} series hechas`}</button>`
    : `<h2 style="margin-top:0">¡Completaste todas las series! 💪</h2>${stats}
      <button class="btn primary big" data-a="finishOk">🏁 Finalizar y guardar</button>
      <button class="btn" style="width:100%;margin-top:8px" data-a="close">Seguir entrenando</button>`);
}
function finishWorkout() {
  const a = S.active;
  const exercises = a.exercises.map(e => ({ key: e.key, name: e.name, bw: !!e.bw,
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

function viewCardioLive() {
  const a = S.active, d = S.days.find(x => x.id === a.dayId), opts = d ? d.cardio.options.filter(Boolean) : [];
  return `<div class="card hero" style="text-align:center;margin-top:8px">
      <div class="small muted">${esc(a.dayName)}</div>
      <div id="elapsed" style="font-size:64px;font-weight:800;font-variant-numeric:tabular-nums;margin:10px 0">${hms(Date.now() - a.start)}</div>
      <label class="field" style="text-align:left"><span>Actividad</span><input id="cAct2" list="cOpts2" value="${esc(a.activity)}">
        <datalist id="cOpts2">${opts.map(o => `<option value="${esc(o)}">`).join('')}</datalist></label>
      ${d ? `<p class="small muted lines" style="text-align:left;margin:0 0 12px">${esc(d.cardio.desc)}</p>` : ''}
      <button class="btn primary big" data-a="cardioEnd">🏁 FINALIZAR CARDIO</button></div>
    <div style="text-align:center;margin:14px 0"><button class="link" style="color:var(--bad)" data-a="cancel">Descartar</button></div>`;
}
function hms(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s % 60).padStart(2, '0');
}
setInterval(() => { const el = $('elapsed'); if (el && S.active) el.textContent = hms(Date.now() - S.active.start); }, 1000);

// ---------- siguiente serie y ruedita de libras ----------
function nextPending(a) {
  const n = a.exercises.length, start = a.lastEx ?? 0;
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n, j = a.exercises[i].sets.findIndex(s => !s.done);
    if (j >= 0) return { e: i, s: j };
  }
  return null;
}
let pickOrigin = null;
const WHEEL_H = 44;
function lastWeightFor(e, j) {
  for (let k = j - 1; k >= 0; k--) if (e.sets[k].w !== '') return num(e.sets[k].w);
  for (const s of e.sets) if (s.w !== '') return num(s.w);
  const h = historyFor(e.key);
  return h.length ? topWeight(h[0].sets) : (e.cfg.basic ? S.settings.bar : 20);
}
function weightPicker(ei, j) {
  const e = S.active.exercises[ei], s = e.sets[j];
  const cur = s.w === '' ? (e.bw ? 0 : lastWeightFor(e, j)) : num(s.w);
  const max = Math.max(500, Math.ceil((cur + 150) / 10) * 10), vals = [];
  for (let v = 0; v <= max; v += 0.5) vals.push(v);
  if (!vals.includes(cur)) { vals.push(cur); vals.sort((x, y) => x - y); } // conserva precisiones distintas
  pickOrigin = { ei, j };
  openSheet(`<h2 style="margin:0">${e.bw ? 'Lastre extra (lb)' : 'Peso en libras'}</h2><p class="small muted" style="margin:2px 0 12px">${esc(e.name)} · serie ${j + 1}${e.bw ? ' · 0 = solo peso corporal' : ''}</p>
    <div class="wheelwrap"><div class="wheelband"></div>
      <div class="wheel" id="wheel" tabindex="0" role="slider" aria-label="Peso en libras, ${esc(e.name)}, serie ${j + 1}" aria-valuemin="0" aria-valuemax="${max}">
      ${vals.map(v => `<div class="wi${v % 5 ? ' minor' : ''}">${fmtW(v)}</div>`).join('')}</div></div>
    <div class="row" style="margin:12px 0"><button class="btn grow" data-a="wstep" data-v="-5">−5 lb</button><button class="btn grow" data-a="wstep" data-v="5">+5 lb</button></div>
    <div class="row"><button class="btn grow" data-a="wcancel">Cancelar</button><button class="btn primary grow" data-a="wapply">Aplicar</button></div>`);
  const wh = $('wheel'); wh._vals = vals;
  const mark = i => {
    if (wh._i === i) return;
    wh.children[wh._i]?.classList.remove('on'); wh._i = i; wh.children[i].classList.add('on');
    wh.setAttribute('aria-valuenow', vals[i]); wh.setAttribute('aria-valuetext', `${fmtW(vals[i])} libras`);
  };
  wh._set = (i, smooth) => { i = clamp(i, 0, vals.length - 1); wh.scrollTo({ top: i * WHEEL_H, behavior: smooth ? 'smooth' : 'auto' }); mark(i); };
  wh.addEventListener('scroll', () => mark(clamp(Math.round(wh.scrollTop / WHEEL_H), 0, vals.length - 1)));
  wh.addEventListener('keydown', ev => {
    const d = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 }[ev.key];
    if (d) { ev.preventDefault(); wh._set(wh._i + d, true); }
  });
  wh.addEventListener('click', ev => { const it = ev.target.closest('.wi'); if (it) wh._set([...wh.children].indexOf(it), true); });
  wh._i = -1; wh._set(vals.indexOf(cur), false);
  requestAnimationFrame(() => wh._set(vals.indexOf(cur), false));
}
function stepWheel(d) {
  const wh = $('wheel'); if (!wh) return;
  const target = wh._vals[wh._i] + d;
  let best = 0; wh._vals.forEach((v, k) => { if (Math.abs(v - target) < Math.abs(wh._vals[best] - target)) best = k; });
  wh._set(best, true);
}
function focusOrigin() {
  if (!pickOrigin) return;
  setTimeout(() => document.querySelector(`[data-a="wpick"][data-e="${pickOrigin.ei}"][data-s="${pickOrigin.j}"]`)?.focus({ preventScroll: true }), 50);
}
function applyWeight(ei, j, v) {
  const sets = S.active.exercises[ei].sets, old = sets[j].w;
  sets[j].w = v; sets[j].edited = true;
  const prev = [];
  for (let k = j + 1; k < sets.length; k++) {
    const s = sets[k];
    if (!s.done && !s.edited && String(s.w) === String(old)) { prev.push([k, s.w]); s.w = v; }
  }
  save(); closeSheet(); render(); focusOrigin();
  if (!prev.length) return;
  prev.forEach(([k]) => document.querySelector(`[data-row="${ei}-${k}"]`)?.classList.add('flash'));
  const ks = prev.map(([k]) => k + 1);
  const which = ks.length === 1 ? `la serie ${ks[0]}` : `las series ${ks[0]}–${ks[ks.length - 1]}`;
  toastAction(`${fmtW(v)} lb aplicado también a ${which}`, 'Deshacer', () => {
    if (!S.active || S.active.exercises[ei]?.sets !== sets) return;
    prev.forEach(([k, w]) => { if (!sets[k].done) sets[k].w = w; }); save(); render();
  });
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
  if (!a || !a.restEnd) { el.classList.add('hidden'); document.body.style.setProperty('--timerH', '0px'); clearInterval(tickH); tickH = null; return; }
  el.classList.remove('hidden');
  requestAnimationFrame(() => document.body.style.setProperty('--timerH', el.offsetHeight + 12 + 'px'));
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
  const b = curBlock(), lbl = programLabel();
  const days = S.days.map((d, i) => {
    const wd = d.daily ? '<span class="pill">Todos los días</span>' : d.weekday != null ? `<span class="pill">${DAYS_ES[d.weekday]}</span>` : '';
    const inner = d.kind === 'cardio'
      ? `<p class="small lines" style="margin:8px 0 4px">${esc(d.cardio.desc)}</p><p class="small muted" style="margin:0 0 4px">Duración prevista: ~${d.cardio.mins} min</p>
         <p class="small muted" style="margin:0">${d.cardio.options.map((o, k) => k === b ? `<b style="color:var(--text)">B${k + 1}: ${esc(o)}</b>` : `B${k + 1}: ${esc(o)}`).join(' · ')}</p>`
      : `<ul class="exlist">${d.exercises.map((c, j) => `<li class="tap" data-a="exedit" data-i="${i}" data-j="${j}">
          <span>${esc(exName(c, b))}${c.failure ? ' 🔥' : ''}${new Set(c.names.filter(Boolean)).size > 1 ? ' <span title="Cambia cada bloque">🔄</span>' : ''}</span>
          <span class="muted small" style="white-space:nowrap">${c.sets} × ${repTxt(c)} · ${isBW(c, b) ? 'PC' : '+' + fmtW(c.inc)} · ⏱${mmss(c.rest)}</span></li>`).join('')
          || '<li class="muted small">Sin ejercicios todavía.</li>'}</ul>
        <button class="link" data-a="exadd" data-i="${i}">+ Agregar ejercicio</button>`;
    return `<div class="card"><div class="row between">${wd}<h3 class="grow">${esc(d.name)}</h3>
        <button class="btn sm" data-a="dayup" data-i="${i}" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="btn sm" data-a="dayedit" data-i="${i}">Editar</button></div>${inner}</div>`;
  }).join('');
  return `<h1>Mi rutina</h1>
    ${S.program ? `<p style="margin:0"><b>${esc(S.program.name)}</b></p>` : ''}
    ${lbl ? `<p class="small" style="margin:2px 0 8px;color:var(--accent2)">${lbl}</p>` : ''}
    <p class="muted small">${S.days.some(d => d.weekday != null) ? `Cada sesión tiene su día de la semana. Los ejercicios con 🔄 cambian cada bloque de ${S.program?.blockWeeks || 3} semanas.` : 'Sin días fijos: en Hoy la app te propone el siguiente día en orden.'}
      ${S.days.some(d => d.exercises.some(c => c.failure)) ? ' 🔥 = series hasta el fallo.' : ''} Toca un ejercicio para editarlo.</p>
    ${S.routineNotes ? `<div class="card"><div class="row between"><h3>📝 Notas de la rutina</h3><button class="link" data-a="notesEdit">Editar</button></div>
      <p class="small muted lines" style="margin:6px 0 0">${esc(S.routineNotes)}</p></div>` : ''}
    ${days || '<div class="card"><p class="muted" style="margin:0">Aún no tienes días. Toca <b>+ Agregar día</b> para crear el primero (por ejemplo, “Pecho y tríceps” el lunes).</p></div>'}
    <button class="btn" style="width:100%" data-a="dayadd">+ Agregar día</button>
    <div class="card" style="margin-top:16px"><h3>Compartir rutina</h3>
      <p class="small muted">Manda tu rutina a un amigo que use Beast, o carga la que te mandaron. Solo viajan los días y ejercicios: nada de tu historial, peso ni fotos.</p>
      <div class="row wrap"><button class="btn" data-a="shareRoutine">📤 Compartir mi rutina</button>
      <label class="btn">📥 Cargar rutina<input type="file" id="routineIn" accept="application/json,.json" hidden></label>
      <button class="btn" data-a="tplPick">📚 Plantillas</button></div>
      ${S.routineNotes ? '' : '<button class="link small" data-a="notesEdit" style="margin-top:8px">+ Agregar notas a la rutina</button>'}</div>
    <div class="card" style="margin-top:16px"><h3>¿Cómo sube el peso?</h3><p class="small muted" style="margin-bottom:0">
    <b>Doble progresión.</b> Con el mismo peso buscas +1 rep por serie cada sesión. Cuando completas el tope del rango en <b>todas</b> las series,
    la app sube el peso (+5 lb torso, +10 lb pierna) y vuelves al mínimo. Si dos sesiones seguidas no llegas al mínimo, baja ~10%.
    Básicos: descanso 2:30 y 1–3 reps en reserva. Accesorios: 1:30 y 0–2 en reserva. En déficit, mantener la fuerza ya es ganar.</p></div>
    <div class="card"><h3>Reglas contra el aburrimiento</h3><ul class="small muted" style="padding-left:18px;margin:6px 0 0">
      <li><b>Menú libre:</b> en el entreno, toca <b>Cambiar</b> para usar otro accesorio de la misma fila. Los básicos no se tocan.</li>
      <li><b>Reto de la semana:</b> en Hoy, supera tu mejor marca de un ejercicio (1 rep más o 5 lb más).</li>
      <li><b>Superseries</b> en accesorios cuando tengas poco tiempo.</li>
      <li>Cardio el mismo día que pesas: siempre <b>después</b>. Nunca HIIT el día antes de pierna.</li></ul></div>
    <div class="card" style="border-color:#5a2a2a"><h3>⚠️ Hombro y dolor de cabeza</h3><p class="small muted" style="margin:6px 0 0">
      En los presses: cuello neutro, sin empujar la cabeza hacia adelante, y no aguantes la respiración mucho rato; exhala al subir.
      Si el dolor en la parte de atrás de la cabeza aparece de golpe, es fuerte o se repite cada vez que haces fuerza, para esa sesión
      y consúltalo con un médico antes de seguir subiendo cargas.</p></div>`;
}

function restOptions(sel) {
  let o = '';
  for (let s = 30; s <= 300; s += 15) o += `<option value="${s}" ${s === sel ? 'selected' : ''}>${mmss(s)}</option>`;
  return o;
}
function exerciseSheet(c, { title, onSave, onDelete, onMove }) {
  const nm = c.names || [c.name];
  openSheet(`<h2 style="margin-top:0">${title}</h2>
    <label class="field"><span>Ejercicio (bloque 1, o siempre)</span><input id="fN0" value="${esc(nm[0] || '')}" placeholder="Ej. Barbell Bench Press"></label>
    <label class="row small chkl"><input type="checkbox" id="fB0" ${isBW(c, 0) ? 'checked' : ''}> Sin peso (calistenia: push-ups, pull-ups, crunches…)</label>
    <div class="grid2">
      <label class="field"><span>Bloque 2 (opcional)</span><input id="fN1" value="${esc(nm[1] && nm[1] !== nm[0] ? nm[1] : '')}" placeholder="igual"></label>
      <label class="field"><span>Bloque 3 (opcional)</span><input id="fN2" value="${esc(nm[2] && nm[2] !== nm[0] ? nm[2] : '')}" placeholder="igual"></label>
      <label class="row small chkl"><input type="checkbox" id="fB1" ${isBW(c, 1) ? 'checked' : ''}> Sin peso</label>
      <label class="row small chkl"><input type="checkbox" id="fB2" ${isBW(c, 2) ? 'checked' : ''}> Sin peso</label>
    </div>
    <div class="grid3">
      <label class="field"><span>Series</span><input id="fSets" inputmode="numeric" value="${c.sets}"></label>
      <label class="field"><span>Reps mín.</span><input id="fMin" inputmode="numeric" value="${c.repMin}"></label>
      <label class="field"><span>Reps máx.</span><input id="fMax" inputmode="numeric" value="${c.repMax}"></label>
    </div>
    <div class="grid3">
      <label class="field"><span>Subir de a (lb)</span><input id="fInc" inputmode="decimal" value="${c.inc}"></label>
      <label class="field"><span>Descanso</span><select id="fRest">${restOptions(c.rest)}</select></label>
      <label class="field"><span>Peso inicial</span><input id="fStart" inputmode="decimal" value="${c.startW ?? ''}" placeholder="opcional"></label>
    </div>
    <label class="row small chkl"><input type="checkbox" id="fFail" ${c.failure ? 'checked' : ''}> 🔥 Hasta el fallo (todas las series)</label>
    <label class="field"><span>Notas (ajuste de máquina, técnica…)</span><textarea id="fNotes" rows="2">${esc(c.notes)}</textarea></label>
    <div class="row wrap">
      <button class="btn primary grow" id="fSave">Guardar</button>
      ${onMove ? `<button class="btn" id="fUp">↑</button><button class="btn" id="fDown">↓</button>` : ''}
      ${onDelete ? `<button class="btn danger" id="fDel">Eliminar</button>` : ''}
      <button class="btn" data-a="close">Cancelar</button>
    </div>`);
  $('fSave').onclick = () => {
    const n0 = $('fN0').value.trim();
    if (!n0) return $('fN0').focus();
    const names = [n0, $('fN1').value.trim() || n0, $('fN2').value.trim() || n0];
    const b0 = $('fB0').checked, bw = [b0, $('fN1').value.trim() ? $('fB1').checked : b0, $('fN2').value.trim() ? $('fB2').checked : b0];
    const repMin = Math.max(1, Math.round(num($('fMin').value)) || 1);
    onSave({ ...c, names, name: n0, bw, sets: Math.max(1, Math.min(10, Math.round(num($('fSets').value)) || 3)), repMin,
      repMax: Math.max(repMin, Math.round(num($('fMax').value)) || repMin), inc: num($('fInc').value) || 5,
      rest: +$('fRest').value, startW: $('fStart').value.trim() === '' ? null : num($('fStart').value), notes: $('fNotes').value.trim(), failure: $('fFail').checked });
    closeSheet();
  };
  if (onDelete) $('fDel').onclick = () => { if (confirm('¿Eliminar este ejercicio de la rutina? Su historial se conserva.')) { onDelete(); closeSheet(); } };
  if (onMove) { $('fUp').onclick = () => { onMove(-1); closeSheet(); }; $('fDown').onclick = () => { onMove(1); closeSheet(); }; }
}
function daySheet(i) {
  const d = i == null ? { name: '', weekday: null, kind: 'weights' } : S.days[i];
  const wdOpts = `<option value="">Sin día fijo</option><option value="daily" ${d.daily ? 'selected' : ''}>Todos los días</option>` + [1, 2, 3, 4, 5, 6, 0].map(k => `<option value="${k}" ${!d.daily && d.weekday === k ? 'selected' : ''}>${DAYS_ES[k]}</option>`).join('');
  const c = d.cardio || { desc: '', mins: 30, options: ['', '', ''] };
  openSheet(`<h2 style="margin-top:0">${i == null ? 'Nueva sesión' : 'Editar sesión'}</h2>
    <label class="field"><span>Nombre</span><input id="dName" value="${esc(d.name)}" placeholder="Ej. Torso A, Pierna, HIIT…"></label>
    <div class="grid2">
      <label class="field"><span>Día de la semana</span><select id="dWd">${wdOpts}</select></label>
      <label class="field"><span>Tipo</span><select id="dKind" ${i != null ? 'disabled' : ''}>
        <option value="weights" ${d.kind !== 'cardio' ? 'selected' : ''}>Pesas</option><option value="cardio" ${d.kind === 'cardio' ? 'selected' : ''}>Cardio</option></select></label>
    </div>
    <div id="dCardio" class="${d.kind === 'cardio' ? '' : 'hidden'}">
      <label class="field"><span>Qué hacer</span><textarea id="dDesc" rows="2">${esc(c.desc)}</textarea></label>
      <label class="field"><span>Minutos</span><input id="dMins" inputmode="numeric" value="${c.mins}"></label>
      <div class="grid3">${[0, 1, 2].map(k => `<label class="field"><span>Bloque ${k + 1}</span><input id="dOpt${k}" value="${esc(c.options[k] || '')}"></label>`).join('')}</div>
    </div>
    <div class="row wrap"><button class="btn primary grow" id="dSave">Guardar</button>
    ${i != null ? `<button class="btn danger" id="dDel">Eliminar</button>` : ''}<button class="btn" data-a="close">Cancelar</button></div>`);
  $('dKind').onchange = () => $('dCardio').classList.toggle('hidden', $('dKind').value !== 'cardio');
  $('dSave').onclick = () => {
    const name = $('dName').value.trim(); if (!name) return $('dName').focus();
    const v = $('dWd').value, daily = v === 'daily', weekday = v === '' || daily ? null : +v, kind = $('dKind').value;
    const t = i == null ? { id: uid(), exercises: [] } : S.days[i];
    Object.assign(t, { name, weekday, daily, kind });
    if (kind === 'cardio') t.cardio = { desc: $('dDesc').value.trim(), mins: Math.round(num($('dMins').value)) || 30,
      options: [0, 1, 2].map(k => $('dOpt' + k).value.trim()) };
    if (i == null) S.days.push(t);
    save(); closeSheet(); render();
  };
  if (i != null) $('dDel').onclick = () => {
    if (confirm(`¿Eliminar "${d.name}"? El historial se conserva.`)) { S.days.splice(i, 1); save(); closeSheet(); render(); }
  };
}

// ---------- PROGRESO ----------
function allExerciseKeys() {
  const m = new Map();
  for (const s of S.sessions) for (const e of s.exercises) m.set(e.key, e.name);
  return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], 'es'));
}
function lineChart(pts, unit, emptyMsg = 'Necesitas al menos 2 sesiones de este ejercicio para ver la gráfica.') {
  if (pts.length < 2) return `<p class="muted small">${emptyMsg}</p>`;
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
  const keys = allExerciseKeys();
  if (!keys.length) return `<h1>Progreso</h1><div class="card"><p class="muted">Termina tu primer entreno de pesas y aquí verás tus gráficas, récords y volumen.</p></div>`;
  if (!progKey || !keys.some(k => k[0] === progKey)) progKey = keys[0][0];
  const h = historyFor(progKey).reverse(); // antiguo → reciente
  if (h.some(x => x.bw)) return viewProgressBW(h, keys);
  const perSes = h.map(x => ({ x: x.date, e: Math.max(...x.sets.map(s => e1rm(num(s.w), num(s.r)))), w: topWeight(x.sets),
    v: x.sets.reduce((a, s) => a + num(s.w) * num(s.r), 0) }));
  let best = null;
  for (const x of h) for (const s of x.sets) if (!best || e1rm(num(s.w), num(s.r)) > e1rm(num(best.w), num(best.r))) best = { ...s, date: x.date };
  const pts = perSes.map(p => ({ x: p.x, y: progMetric === 'e1rm' ? p.e : progMetric === 'w' ? p.w : p.v }));
  const opts = keys.map(([k, n]) => `<option value="${esc(k)}" ${k === progKey ? 'selected' : ''}>${esc(n)}</option>`).join('');
  const hist = h.slice().reverse().slice(0, 8).map(x => `<li><span class="muted small">${fmtDate(x.date)}</span>
      <span class="small">${x.sets.map(s => fmtSet(s, false)).join(' · ')}</span></li>`).join('');
  if (!['e1rm', 'w', 'v'].includes(progMetric)) progMetric = 'e1rm';
  const sessions = S.sessions.slice().reverse().slice(0, 30).map(s => { const st = sessionStats(s);
    return `<li><span>${esc(s.dayName)}<br><span class="muted small">${fmtDate(s.start)}</span></span>
      <span class="row"><span class="muted small">${sessionLine(s, st)}</span><button class="btn sm danger" data-a="delses" data-id="${s.id}">🗑</button></span></li>`; }).join('');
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
    ${basicsCompare()}
    <h2>Volumen semanal total</h2><div class="card">${weeklyVolume()}<p class="muted small" style="margin:6px 0 0">Libras × reps de todas tus series por semana.</p></div>
    <h2>Entrenos</h2><div class="card"><ul class="exlist">${sessions}</ul></div>`;
}

function progressTail() {
  const sessions = S.sessions.slice().reverse().slice(0, 30).map(s => { const st = sessionStats(s);
    return `<li><span>${esc(s.dayName)}<br><span class="muted small">${fmtDate(s.start)}</span></span>
      <span class="row"><span class="muted small">${sessionLine(s, st)}</span><button class="btn sm danger" data-a="delses" data-id="${s.id}">🗑</button></span></li>`; }).join('');
  return `${basicsCompare()}
    <h2>Volumen semanal total</h2><div class="card">${weeklyVolume()}<p class="muted small" style="margin:6px 0 0">Libras × reps de todas tus series por semana.</p></div>
    <h2>Entrenos</h2><div class="card"><ul class="exlist">${sessions}</ul></div>`;
}
function viewProgressBW(h, keys) { // ejercicios de peso corporal: progreso en repeticiones
  if (!['br', 'tr'].includes(progMetric)) progMetric = 'br';
  const per = h.map(x => ({ x: x.date, br: Math.max(...x.sets.map(s => num(s.r))), tr: x.sets.reduce((a, s) => a + num(s.r), 0), w: topWeight(x.sets) }));
  const best = bestSet(h.flatMap(x => x.sets), true);
  const opts = keys.map(([k, n]) => `<option value="${esc(k)}" ${k === progKey ? 'selected' : ''}>${esc(n)}</option>`).join('');
  const hist = h.slice().reverse().slice(0, 8).map(x => `<li><span class="muted small">${fmtDate(x.date)}</span>
      <span class="small">${x.sets.map(s => fmtSet(s, true)).join(' · ')} reps</span></li>`).join('');
  const st = (v, l) => `<div class="stat"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  const maxW = Math.max(...per.map(p => p.w));
  return `<h1>Progreso</h1>
    <label class="field"><select id="progSel">${opts}</select></label>
    <div class="stats">
      ${st(fmtSet(best, true) + (num(best.w) ? '' : ' reps'), 'Mejor serie')}
      ${st(per[per.length - 1].tr, 'Reps totales (última)')}
      ${st(maxW ? `+${fmtW(maxW)} lb` : 'PC', 'Lastre máximo')}
      ${st(h.length, 'Sesiones')}
    </div>
    <div class="card"><div class="seg" style="margin-bottom:10px">
      <button class="${progMetric === 'br' ? 'on' : ''}" data-a="metric" data-v="br">Mejor serie</button>
      <button class="${progMetric === 'tr' ? 'on' : ''}" data-a="metric" data-v="tr">Reps totales</button></div>
      ${lineChart(per.map(p => ({ x: p.x, y: p[progMetric] })), 'reps')}</div>
    <div class="card"><h3>Historial</h3><ul class="exlist">${hist}</ul></div>
    ${progressTail()}`;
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
    ${S.program ? `<div class="card"><h3>Programa</h3><p class="small" style="margin:6px 0 10px;color:var(--accent2)">${programLabel()}</p>
      <label class="field"><span>Fecha de inicio (lunes de la semana 1)</span><input type="date" id="progStart" value="${S.program.start}"></label>
      <p class="small muted" style="margin:0">Los ejercicios que rotan cambian solos cada ${S.program.blockWeeks} semanas según esta fecha.</p></div>` : ''}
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
    <p class="muted small" style="text-align:center">Beast v3.6</p>`;
}
async function exportData() {
  let photos = []; try { photos = await photoAll(); } catch {}
  const blob = new Blob([JSON.stringify({ ...S, photos })], { type: 'application/json' });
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
      const photos = d.photos || []; delete d.photos;
      for (const p of photos) photoPut(p).catch(() => {});
      delete d.needsSetup; S = d; S.settings = Object.assign({ rest: 90, bar: 45 }, S.settings); S.active = null;
      save(); toast('Respaldo importado ✔'); render();
    } catch { toast('Ese archivo no es un respaldo válido de Beast.', true); }
  };
  rd.readAsText(file);
}

// ---------- hoja / aviso ----------
function openSheet(html) { $('sheet').innerHTML = `<div class="panel">${html}</div>`; $('sheet').classList.remove('hidden'); }
function closeSheet() { $('sheet').classList.add('hidden'); $('sheet').innerHTML = ''; }
let toastH;
function toastAction(msg, label, fn) {
  const t = $('toast'); t.innerHTML = `<span>${esc(msg)}</span><button class="tbtn">${esc(label)}</button>`;
  t.style.background = ''; t.classList.remove('hidden');
  t.querySelector('button').onclick = () => { fn(); t.classList.add('hidden'); };
  clearTimeout(toastH); toastH = setTimeout(() => t.classList.add('hidden'), 6000);
}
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
    case 'cardio': cardioSheet(el.dataset.id); break;
    case 'start':
      if (a && !confirm('Ya tienes un entreno en curso. ¿Descartarlo y empezar otro?')) break;
      unlockAudio(); startWorkout(el.dataset.id); break;
    case 'done': {
      unlockAudio();
      const s = a.exercises[ei].sets[si];
      s.done = !s.done; a.lastEx = ei;
      if (s.done) {
        if (a.exercises[ei].bw && s.w === '') s.w = 0;
        if (s.w === '' || s.r === '') { s.done = false; toast(s.r === '' ? 'Pon las reps primero.' : 'Pon las libras primero.', true); break; }
        const lastSet = ei === a.exercises.length - 1 && a.exercises[ei].sets.every(x => x.done);
        if (!lastSet) startRest(a.exercises[ei].cfg.rest); else stopRest();
      }
      save(); render(); break;
    }
    case 'rir': { const s = a.exercises[ei].sets[si], f = a.exercises[ei].cfg.failure;
      s.rir = s.rir == null ? 0 : s.rir >= 3 ? (f ? 0 : null) : s.rir + 1; save(); render(); break; }
    case 'addset': { const sets = a.exercises[ei].sets, l = sets[sets.length - 1] || { w: '', r: a.exercises[ei].cfg.repMin };
      sets.push({ w: l.w, r: l.r, rir: a.exercises[ei].cfg.failure ? 0 : null, done: false }); save(); render(); break; }
    case 'delset': { const sets = a.exercises[ei].sets; if (sets.length > 1) sets.pop(); save(); render(); break; }
    case 'plates': { const w = a.exercises[ei].sets.find(s => !s.done)?.w ?? a.exercises[ei].sets[0].w;
      openSheet(`<h2 style="margin-top:0">Discos · ${fmtW(num(w))} lb</h2>${platesHTML(w)}<div style="margin-top:14px"><button class="btn" data-a="close">Cerrar</button></div>`); break; }
    case 'restcfg': { const e2 = a.exercises[ei];
      openSheet(`<h2 style="margin-top:0">Descanso · ${esc(e2.name)}</h2><label class="field"><select id="rSel">${restOptions(e2.cfg.rest)}</select></label>
        <label class="row small" style="margin-bottom:12px"><input type="checkbox" id="rKeep" checked> Guardarlo también en la rutina</label>
        <div class="row"><button class="btn primary grow" id="rOk">Guardar</button><button class="btn" data-a="close">Cancelar</button></div>`);
      $('rOk').onclick = () => { const v = +$('rSel').value; e2.cfg.rest = v;
        if ($('rKeep').checked) for (const d of S.days) for (const c of d.exercises) if (keyOf(exName(c)) === e2.key) c.rest = v;
        save(); closeSheet(); render(); };
      break; }
    case 'rest+': S.active.restEnd += num(el.dataset.v) * 1000; S.active.restTotal = Math.max(S.active.restTotal, (S.active.restEnd - Date.now()) / 1000); dinged = false; save(); renderTimer(); break;
    case 'restskip': stopRest(); break;
    case 'addex': exerciseSheet({ name: '', names: [''], sets: 3, repMin: 8, repMax: 12, inc: 5, rest: S.settings.rest, notes: '' }, {
      title: 'Agregar ejercicio a este entreno', onSave: c => { const sg = suggest(c);
        const nm = exName(c); a.exercises.push({ key: keyOf(nm), name: nm, cfg: { ...c, name: nm }, sug: sg, bw: isBW(c), sets: sg.reps.map(r => ({ w: sg.w ?? '', r, rir: c.failure ? 0 : null, done: false })) }); save(); render(); } }); break;
    case 'finish': finishSheet(); break;
    case 'finishOk': closeSheet(); finishWorkout(); break;
    case 'wpick': weightPicker(ei, si); break;
    case 'wstep': stepWheel(num(el.dataset.v)); break;
    case 'wapply': { const wh = $('wheel'); if (wh) applyWeight(pickOrigin.ei, pickOrigin.j, wh._vals[wh._i]); break; }
    case 'wcancel': closeSheet(); focusOrigin(); break;
    case 'cardioStart': {
      if (a && !confirm('Ya tienes un entreno en curso. ¿Descartarlo y empezar el cardio?')) break;
      const d = S.days.find(x => x.id === el.dataset.id); if (!d) break;
      S.active = { kind: 'cardio', id: uid(), dayId: d.id, dayName: d.name, start: Date.now(), exercises: [],
        activity: d.cardio.options[curBlock()] || d.cardio.options[0] || '' };
      save(); requestWake(); tab = 'hoy'; render(); scrollTo(0, 0); break;
    }
    case 'cardioEnd': {
      const mins = Math.max(1, Math.round((Date.now() - a.start) / 60000));
      S.sessions.push({ id: a.id, dayId: a.dayId, dayName: a.dayName, kind: 'cardio', activity: ($('cAct2')?.value || a.activity).trim(),
        mins, start: a.start, end: Date.now(), exercises: [] });
      S.active = null; save(); releaseWake(); toast(`🔥 Cardio guardado · ${mins} min`); render(); scrollTo(0, 0); break;
    }
    case 'cancel': closeSheet(); if (confirm('¿Descartar este entreno? No se guardará nada.')) { S.active = null; stopRest(); releaseWake(); save(); render(); } break;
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
    default: if (!setupClick(A, el)) bodyClick(A, el); break;
    case 'reset': if (confirm('¿Borrar TODO (rutina e historial)? Exporta un respaldo antes si lo quieres conservar.') && confirm('¿Seguro? Esto no se puede deshacer.')) {
      S = defaultState(); S.needsSetup = true; tab = 'hoy'; save(); render(); scrollTo(0, 0); } break;
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.in && S.active) {
    const sets = S.active.exercises[+t.dataset.e].sets, j = +t.dataset.s, f = t.dataset.in, old = sets[j][f];
    sets[j][f] = t.value;
    save();
  } else if (t.id === 'plateIn') $('plateOut').innerHTML = platesHTML(t.value);
  else if (t.id === 'suW' || t.id === 'suGoal') setupHints();
  else if (t.id === 'setBar') { S.settings.bar = num(t.value) || 45; save(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (bodyChange(t) || setupChange(t)) return;
  if (t.id === 'progSel') { progKey = t.value; render(); }
  else if (t.id === 'setRest') { S.settings.rest = +t.value; save(); }
  else if (t.id === 'progStart' && t.value) { S.program.start = t.value; save(); render(); }
  else if (t.id === 'importIn' && t.files[0]) importData(t.files[0]);
});
document.addEventListener('focusin', e => { if (e.target.dataset && e.target.dataset.in) setTimeout(() => e.target.select(), 0); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { requestWake(); renderTimer(); } });

// ---------- sin zoom (pellizco ni doble toque en iPhone) ----------
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
// el doble toque lo bloquea `touch-action: manipulation` en styles.css (no frena toques rápidos)

// ---------- arranque ----------
load();
render();
if (S.active) requestWake();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadSW = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
  // cuando llega una versión nueva, recarga una vez para usarla
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW && !S.active) location.reload(); });
}
