'use strict';
/* Beast — entrenamiento activo: series, sustituciones, descanso, récords y cierre. */

// ---------- construir ----------
function makeEx(cfg, b = curBlock(), gym = '') {
  const k = kindOf(cfg, b), name = exName(cfg, b), sg = suggest(cfg, b, gym);
  return { uid: uid(), key: keyOf(name), name, cfg: { ...cfg, name }, sug: sg, bw: isBWkind(k), ...pickKind(k),
    sets: sg.reps.map(r => ({ w: sg.w ?? '', r, rir: cfg.failure ? 0 : null, done: false })) };
}
const pickKind = k => ({ res: k.res, unit: k.unit, side: !!k.side, hand: !!k.hand, equip: k.equip, primary: k.primary || null, secondary: k.secondary || [] });
const kOf = e => ({ res: e.res || (e.bw ? 'bodyweight' : 'external'), unit: e.unit || 'reps', side: e.side, hand: e.hand, equip: e.equip || classify(e.name).equip, primary: e.primary, secondary: e.secondary });
function startWorkout(dayId, o = {}) {
  const d = S.days.find(x => x.id === dayId); if (!d) return;
  const gym = o.gym || '';
  S.active = { id: uid(), dayId, dayName: d.name, start: Date.now(), restEnd: null, restTotal: 0, lastEx: 0, gym, exercises: d.exercises.map(c => makeEx(c, curBlock(), gym)) };
  for (const [i, name] of Object.entries(o.swaps || {})) swapCore(+i, name);
  finished = null; save(); requestWake(); goTab('hoy', true); scrollTo(0, 0);
}
const setsDone = a => sum(a.exercises.map(e => e.sets.filter(s => s.done).length));
const setsAll = a => sum(a.exercises.map(e => e.sets.length));
function nextPending(a) { // la siguiente serie pendiente, empezando por el ejercicio que estás haciendo
  const n = a.exercises.length, st = Math.min(a.lastEx ?? 0, Math.max(0, n - 1));
  for (let k = 0; k < n; k++) { const i = (st + k) % n, j = a.exercises[i].sets.findIndex(s => !s.done); if (j >= 0) return { e: i, s: j }; }
  return null;
}
/* una serie solo se puede marcar o guardar si tiene datos válidos */
function setProblem(e, s) {
  const k = kOf(e), r = String(s.r).trim(), max = k.unit === 'seconds' ? 7200 : k.unit === 'distance' ? 100000 : 999;
  if (!/^\d+$/.test(r) || +r < 1 || +r > max) return `Escribe ${k.unit === 'reps' ? 'las repeticiones' : 'los ' + unitLong(k)} de la serie.`;
  if ((k.res === 'external' || k.res === 'assisted') && !has(s.w)) return k.res === 'assisted' ? 'Elige las libras de asistencia.' : 'Elige las libras de la serie (0 si es sin peso).';
  return '';
}

// ---------- vista ----------
let openEx = new Set(), closedEx = new Set(), openOpts = new Set(); // por uid; solo visual
function viewWorkout() {
  const a = S.active; a.exercises.forEach(e => e.uid ||= uid());
  return `<div class="row between wtitle"><h1>Entreno</h1><button class="btn" data-a="finish">Finalizar</button></div>
    <div class="whead" id="whead">${wheadHTML()}</div>
    ${a.gym ? `<p class="small muted gymtag">${ico('gym')} ${esc(a.gym)}: los pesos de máquinas y poleas se guardan aparte.</p>` : ''}
    <div id="exs">${a.exercises.map((e, i) => exHTML(i)).join('')}</div>
    <div class="row between wfoot"><button class="link" data-a="addex">${ico('mas')} Agregar ejercicio</button><button class="link" data-a="peek">Ir al inicio</button><button class="link" data-a="showAll">${S.settings.showAll ? 'Ver solo el actual' : 'Ver todos abiertos'}</button></div>
    <button class="btn primary big" data-a="finish">FINALIZAR ENTRENAMIENTO</button>
    <div class="center"><button class="link danger" data-a="cancel">Descartar entreno</button></div>`;
}
function wheadHTML() {
  const a = S.active, d = setsDone(a), t = setsAll(a), nx = nextPending(a);
  return `${pbar(t ? d / t * 100 : 0)}<div class="row between small"><span><b>${d}</b> de ${t} series</span>${nx
    ? `<button class="jump" data-a="jump">Ejercicio ${nx.e + 1} de ${a.exercises.length} ${ico('abajo')}</button>` : '<span class="good">Todo completo</span>'}</div>`;
}
function paintHead() {
  const a = S.active, h = $('whead'); if (!h) return; const bar = h.querySelector('.pbar i'), w0 = bar.style.width;
  h.innerHTML = wheadHTML(); const b = h.querySelector('.pbar i'), w1 = b.style.width;
  if (w0 !== w1 && motionOK()) { b.style.width = w0; b.getBoundingClientRect(); b.style.width = w1; }
}
function exHTML(i) {
  const a = S.active, e = a.exercises[i], k = kOf(e), nx = nextPending(a), isCur = nx && nx.e === i, all = e.sets.every(s => s.done), dn = e.sets.filter(s => s.done).length;
  const open = openEx.has(e.uid) || !closedEx.has(e.uid) && (isCur || S.settings.showAll && !all);
  const range = `${repTxt(e.cfg)} ${unitShort(k)}${sideTxt(k)}`;
  if (!open) return `<button class="exrow ${all ? 'ok' : ''}" id="ex-${e.uid}" data-a="exopen" data-e="${i}" aria-expanded="false"><span class="st">${all ? ico('check') : `${dn}/${e.sets.length}`}</span>
      <span class="grow"><b>${esc(e.name)}</b><small>${all ? e.sets.map(s => esc(fmtSet(s, k))).join(' · ') : `${e.sets.length} × ${range}${e.sug.w ? ` · ${fmtLoad(e.sug.w, k)}` : ''}`}</small></span>${ico('abajo')}</button>`;
  const last = lastSummary(e.key, k, a.gym || ''), opt = openOpts.has(e.uid), head = isCur ? `SIGUE · SERIE ${nx.s + 1} DE ${e.sets.length}` : all ? 'COMPLETADO' : `EJERCICIO ${i + 1}`;
  const uh = { reps: 'REPS', seconds: 'SEG', minutes: 'MIN', distance: 'METROS' }[k.unit] + (k.side ? '/LADO' : '');
  return `<section class="card ex ${isCur ? 'cur' : ''}" id="ex-${e.uid}" aria-label="${esc(e.name)}">
    <div class="row between"><span class="kick ${isCur ? 'acc' : ''}">${head}${e.cfg.failure ? ' · AL FALLO' : ''}</span>${all ? `<button class="link" data-a="exclose" data-e="${i}">Plegar ${ico('arriba')}</button>` : `<button class="link acc" data-a="swap" data-e="${i}">Cambiar ${ico('cambiar')}</button>`}</div>
    <h3>${B().challenge?.key === e.key ? ico('meta', 'acc') : ''}${esc(e.name)}</h3>
    <p class="sub">${range}${last ? ` <i>·</i> ${esc(last)}` : ''}</p>
    ${e.origin ? `<p class="small muted swapped">En lugar de ${esc(e.origin.name)}</p>` : ''}
    <button class="target ${e.sug.type}" data-a="exopts" data-e="${i}"><span>${esc(e.sug.short || 'Objetivo')}</span>${ico('info')}</button>
    <div class="sets" role="group" aria-label="Series"><div class="srow hd"><span>#</span><span>${loadHead(k)}</span><span>${uh}</span><span>${e.cfg.failure ? 'FALLO' : 'RIR'}</span><span>${ico('check')}</span></div>
      ${e.sets.map((s, j) => rowHTML(i, j, nx)).join('')}</div>
    <div class="row between exfoot"><button class="link strong" data-a="addset" data-e="${i}">${ico('mas')} Serie</button>
      <button class="link mut" data-a="exopts" data-e="${i}" aria-expanded="${opt}">${e.cfg.notes ? ico('nota', 'acc') : ''} Notas y opciones ${ico('puntos')}</button></div>
    ${opt ? optsHTML(e, i, k) : ''}</section>`;
}
function rowHTML(i, j, nx) {
  const a = S.active, e = a.exercises[i], s = e.sets[j], k = kOf(e), isN = nx && nx.e === i && nx.s === j, L = `serie ${j + 1} de ${esc(e.name)}`;
  const w = k.res === 'none' ? '—' : isBWkind(k) ? (num(s.w) ? '+' + fmtW(num(s.w)) : 'PC') : has(s.w) ? fmtW(num(s.w)) : '<em>lb</em>';
  const rir = s.rir == null ? '–' : e.cfg.failure && s.rir === 0 ? 'F' : s.rir >= 3 ? '3+' : s.rir;
  return `<div class="srow ${s.done ? 'done' : ''} ${isN ? 'next' : ''}" data-row="${i}-${j}"><span class="n">${j + 1}</span>
    <button class="cell" data-a="wpick" data-e="${i}" data-s="${j}" ${k.res === 'none' ? 'disabled' : ''} aria-label="Cambiar ${loadHead(k) === 'ASIST.' ? 'asistencia' : 'peso'}, ${L}: ${has(s.w) || isBWkind(k) ? esc(fmtLoad(s.w, k)) : 'sin elegir'}">${w}</button>
    <input class="cell" inputmode="numeric" pattern="[0-9]*" maxlength="5" data-in="r" data-e="${i}" data-s="${j}" value="${esc(s.r)}" aria-label="${unitLong(k)}, ${L}">
    <button class="cell rir ${s.rir != null ? 'set' : ''} ${rir === 'F' ? 'f' : ''}" data-a="rir" data-e="${i}" data-s="${j}" aria-label="Reps en reserva, ${L}: ${rir === 'F' ? 'al fallo' : rir === '–' ? 'sin marcar' : rir}">${rir}</button>
    <button class="cell chk" data-a="done" data-e="${i}" data-s="${j}" aria-pressed="${s.done}" aria-label="${s.done ? 'Desmarcar' : 'Marcar'} ${L}">${s.done || isN ? ico('check') : '<i class="dotc"></i>'}</button></div>`;
}
function optsHTML(e, i, k) {
  const tip = catalogOf(e.name)?.tip;
  return `<div class="opts"><p class="small">${esc(e.sug.msg)}</p>
    ${e.cfg.failure ? '<p class="small muted"><b>Hasta el fallo:</b> haz reps hasta que no puedas otra con buena técnica. F = llegaste al fallo; tócala para cambiar a 1, 2 o 3+ en reserva.</p>' : '<p class="small muted">RIR = repeticiones que te quedaban en reserva. Es opcional.</p>'}
    ${warmupHTML(e, k)}${e.cfg.notes ? `<p class="small noteline">${ico('nota', 'acc')}<span>${esc(e.cfg.notes)}</span></p>` : ''}${tip ? `<p class="small muted">${esc(tip)}</p>` : ''}
    <div class="row wrap"><button class="btn sm" data-a="delset" data-e="${i}">Quitar serie</button>${k.equip === 'barbell' && k.res === 'external' ? `<button class="btn sm" data-a="plates" data-e="${i}">Discos</button>` : ''}
      <button class="btn sm" data-a="restcfg" data-e="${i}">Descanso ${mmss(e.cfg.rest)}</button><button class="btn sm" data-a="postpone" data-e="${i}">Posponer</button><button class="btn sm" data-a="exkind" data-e="${i}">Tipo de registro</button></div></div>`;
}
function warmupHTML(e, k) { // solo con barra: la calculadora supone el peso de tu barra
  if (!e.cfg.basic || k.equip !== 'barbell' || k.res !== 'external' || !num(e.sets[0]?.w)) return '';
  const w = num(e.sets[0].w), bar = S.settings.bar, r = x => Math.max(bar, Math.round(x / 5) * 5);
  return `<p class="small muted"><b>Calentamiento:</b> barra vacía × 10, ${fmtW(r(w * 0.5))} lb × 5 y ${fmtW(r(w * 0.75))} lb × 3.</p>`;
}
/* actualiza solo las tarjetas (no toda la pantalla) y conserva la posición */
function paintEx(i) { const e = S.active.exercises[i], el = $('ex-' + e.uid); if (el) el.outerHTML = exHTML(i); }
function paintAll(anchor) {
  const box = $('exs'); if (!box) return render();
  const y0 = anchor && $(anchor)?.getBoundingClientRect().top;
  box.innerHTML = S.active.exercises.map((e, i) => exHTML(i)).join(''); paintHead();
  if (y0 != null) { const el = $(anchor); if (el) scrollBy(0, el.getBoundingClientRect().top - y0); }
}
/* la siguiente serie nunca queda tapada por el temporizador */
function showRow() {
  const r = document.querySelector('.srow.next')?.getBoundingClientRect(), t = $('timer'); if (!r || t.classList.contains('hidden')) return;
  const d = r.bottom + 12 - (innerHeight - t.offsetHeight - ($('nav').offsetHeight || 0) - 8); if (d > 0) scrollBy({ top: d, behavior: motionOK() ? 'smooth' : 'auto' });
}
const headH = () => ($('top')?.offsetHeight || 0) + ($('whead')?.offsetHeight || 0) + 10;
function jumpNext(smooth = true) {
  const nx = nextPending(S.active); if (!nx) return;
  const e = S.active.exercises[nx.e]; if (closedEx.delete(e.uid)) paintAll();
  const el = $('ex-' + e.uid); if (!el) return;
  scrollTo({ top: el.getBoundingClientRect().top + scrollY - headH(), behavior: smooth && motionOK() ? 'smooth' : 'auto' });
  const row = document.querySelector('.srow.next'); if (row) { row.classList.remove('flash'); row.offsetWidth; row.classList.add('flash'); }
}

// ---------- marcar series ----------
let lastTap = { k: '', t: 0 };
function toggleSet(ei, si) {
  const a = S.active, e = a.exercises[ei], s = e?.sets[si]; if (!s) return;
  const tk = e.uid + si, now = Date.now(); if (lastTap.k === tk && now - lastTap.t < 350) return; // evita doble registro
  if (!s.done) {
    if (isBWkind(kOf(e)) && !has(s.w)) s.w = 0;
    const p = setProblem(e, s); if (p) { toast(p, true); const c = document.querySelector(`[data-row="${ei}-${si}"]`); anim(c, [{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 180 }); return; }
  }
  lastTap = { k: tk, t: now }; s.done = !s.done; a.lastEx = ei; if (s.done) s.at = now; else delete s.at;
  const nx = nextPending(a);
  if (s.done) { if (nx) { a.restEnd = now + e.cfg.rest * 1000; a.restTotal = e.cfg.rest; a.dinged = false; } else { a.restEnd = null; } }
  const ok = save();                                   // primero se guarda; la animación va después
  const moved = nx && nx.e !== ei;
  if (moved && s.done && e.sets.every(x => x.done)) openEx.delete(e.uid);
  paintAll('ex-' + e.uid); renderTimer(true);
  if (s.done) {
    if (!moved && nx) showRow();
    const row = document.querySelector(`[data-row="${ei}-${si}"]`); if (row) { row.classList.add('justdone'); setTimeout(() => row.classList.remove('justdone'), 400); }
    if (moved || !nx) setTimeout(() => S.active === a && (nx ? jumpNext() : $('whead')?.scrollIntoView({ block: 'end' })), 120);
    if (ok) celebrate(e, s);
  }
}
function celebrate(e, s) {
  const a = S.active, k = kOf(e), r = recordOf(s, k, comparable(e.key, k, a.gym || '')); a.prSeen ||= {};
  if (!r || a.prSeen[e.key]) return;
  a.prSeen[e.key] = r.type; save(); showRecord(e.name, r);
}
let prH;
function showRecord(name, r) {
  const el = $('pr'), u = r.unit === 'lb' ? ' lb' : ' ' + r.unit;
  el.innerHTML = `<div class="prcard" role="status">${ico('trofeo', 'tro')}<div class="grow"><span class="kick gold">NUEVO RÉCORD</span><b>${esc(name)}</b><span class="prnum"><span id="prN">${fmtW(r.to)}</span>${u}</span><small>${esc(r.label)} · ${esc(r.delta)}</small></div><div class="sparks" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--a:${i * 26 + 8}deg;--d:${46 + i * 17 % 40}px;--t:${i % 4 * 40}ms"></i>`).join('')}</div></div>`;
  el.classList.remove('hidden');
  anim(el.firstChild, [{ transform: 'translateY(-24px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260 });
  countUp($('prN'), r.from, r.to, fmtW, 700);
  clearTimeout(prH); prH = setTimeout(() => el.classList.add('hidden'), 4500);
}
function removeSet(ei) {
  const e = S.active.exercises[ei], j = e.sets.findLastIndex(s => !s.done);
  if (j < 0) return toast('Todas las series están completadas. Desmarca una si quieres quitarla.', true);
  if (e.sets.length === 1) return toast('Es la única serie. Usa Posponer o Cambiar.', true);
  const [s] = e.sets.splice(j, 1); if (!nextPending(S.active)) S.active.restEnd = null; save(); paintAll('ex-' + e.uid); renderTimer();
  toastAction(`Serie ${j + 1} quitada`, 'Deshacer', () => { if (S.active?.exercises.includes(e)) { e.sets.splice(j, 0, s); save(); paintAll('ex-' + e.uid); } });
}

// ---------- ruedita de peso ----------
let pickOrigin = null;
const WHEEL_H = 44;
function lastWeightFor(e, j) {
  for (let k = j - 1; k >= 0; k--) if (has(e.sets[k].w)) return num(e.sets[k].w);
  for (const s of e.sets) if (has(s.w)) return num(s.w);
  const k = kOf(e), h = comparable(e.key, k, S.active.gym || '');
  return h.length ? workLoad(h[0].sets, k) : k.equip === 'barbell' ? S.settings.bar : k.res === 'assisted' ? 50 : 20;
}
function weightPicker(ei, j) {
  const e = S.active.exercises[ei], s = e.sets[j], k = kOf(e), bw = isBWkind(k);
  const cur = has(s.w) ? num(s.w) : bw ? 0 : lastWeightFor(e, j), max = Math.max(500, Math.ceil((cur + 150) / 10) * 10), vals = [];
  for (let v = 0; v <= max; v += 0.5) vals.push(v);
  if (!vals.includes(cur)) { vals.push(cur); vals.sort((x, y) => x - y); }
  pickOrigin = { ei, j };
  const t = k.res === 'assisted' ? 'Libras de asistencia' : bw ? 'Lastre (lb)' : 'Peso (lb)', h = k.res === 'assisted' ? 'menos es mejor' : bw ? '0 = solo tu cuerpo' : k.hand ? 'por mano' : '';
  openSheet(`<h2>${t}</h2><p class="small muted">${esc(e.name)} · serie ${j + 1}${h ? ' · ' + h : ''}</p>
    <div class="wheelwrap"><div class="wheelband"></div><div class="wheel" id="wheel" tabindex="0" role="slider" aria-label="${t}" aria-valuemin="0" aria-valuemax="${max}">${vals.map(v => `<div class="wi${v % 5 ? ' minor' : ''}">${fmtW(v)}</div>`).join('')}</div></div>
    <div class="grid4"><button class="btn" data-a="wstep" data-v="-5">−5</button><button class="btn" data-a="wstep" data-v="-2.5">−2.5</button><button class="btn" data-a="wstep" data-v="2.5">+2.5</button><button class="btn" data-a="wstep" data-v="5">+5</button></div>
    <button class="btn primary big" data-a="wapply">Aplicar</button>`);
  const wh = $('wheel'); wh._vals = vals;
  const mark = i => { if (wh._i === i) return; wh.children[wh._i]?.classList.remove('on'); wh._i = i; wh.children[i].classList.add('on'); wh.setAttribute('aria-valuenow', vals[i]); wh.setAttribute('aria-valuetext', `${fmtW(vals[i])} libras`); };
  wh._set = (i, sm) => { i = clamp(i, 0, vals.length - 1); wh.scrollTo({ top: i * WHEEL_H, behavior: sm && motionOK() ? 'smooth' : 'auto' }); if (!sm || !motionOK()) mark(i); wh._want = i; };
  wh.addEventListener('scroll', () => mark(clamp(Math.round(wh.scrollTop / WHEEL_H), 0, vals.length - 1)), { passive: true });
  wh.addEventListener('pointerdown', () => { wh._want = null; });
  wh.addEventListener('keydown', ev => { const d = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 }[ev.key]; if (d) { ev.preventDefault(); wh._set((wh._want ?? wh._i) + d); } });
  wh.addEventListener('click', ev => { const it = ev.target.closest('.wi'); if (it) wh._set([...wh.children].indexOf(it), true); });
  wh._i = -1; wh._set(vals.indexOf(cur)); requestAnimationFrame(() => wh.isConnected && wh._set(vals.indexOf(cur)));
}
function stepWheel(d) {
  const wh = $('wheel'); if (!wh) return; const t = wh._vals[wh._want ?? wh._i] + d; let b = 0;
  wh._vals.forEach((v, k) => { if (Math.abs(v - t) < Math.abs(wh._vals[b] - t)) b = k; }); wh._set(b, true);
}
function applyWeight() {
  const wh = $('wheel'); if (!wh || !pickOrigin) return; const v = wh._vals[wh._want ?? wh._i], { ei, j } = pickOrigin, e = S.active.exercises[ei], sets = e.sets, old = sets[j].w;
  sets[j].w = v; sets[j].edited = true; const prev = [];
  for (let k = j + 1; k < sets.length; k++) { const s = sets[k]; if (!s.done && !s.edited && String(s.w) === String(old)) { prev.push([s, s.w]); s.w = v; } }
  save(); closeSheet(); paintAll('ex-' + e.uid);
  document.querySelector(`[data-row="${ei}-${j}"] .cell`)?.focus({ preventScroll: true });
  if (!prev.length) return;
  prev.forEach(([s]) => document.querySelector(`[data-row="${ei}-${sets.indexOf(s)}"]`)?.classList.add('flash'));
  toastAction(`${fmtW(v)} lb también en ${prev.length === 1 ? 'la serie siguiente' : `las ${prev.length} series siguientes`}`, 'Deshacer', () => { if (!S.active?.exercises.includes(e)) return; prev.forEach(([s, w]) => { if (!s.done) s.w = w; }); save(); paintAll('ex-' + e.uid); });
}

// ---------- cambiar ejercicio ----------
/* Lo completado se queda en su ejercicio; lo pendiente pasa al nuevo con su propio historial y su propio peso */
function swapCore(ei, name, kind) {
  const a = S.active, e = a.exercises[ei]; name = (name || '').trim(); if (!name) return null;
  const pend = e.sets.filter(s => !s.done).length; if (!pend) return null;
  const org = e.origin || { key: e.key, name: e.name, cfg: e.cfg }, back = keyOf(name) === org.key && !kind;
  let cfg;
  if (back) cfg = { ...org.cfg };
  else {
    const vi = (org.cfg.names || []).findIndex(n => keyOf(n) === keyOf(name)), k = kind || (vi >= 0 ? pickKind(kindOf(org.cfg, vi)) : null);
    cfg = { ...org.cfg, name, names: [name], startW: null, basic: false, bw: undefined, kinds: k ? [k] : undefined };
    const ku = kindOf(cfg).unit, ou = kindOf(org.cfg, 0).unit; // otra unidad: el rango en reps no sirve para segundos
    if (ku !== ou && kOf(e).unit !== ku) [cfg.repMin, cfg.repMax] = ku === 'seconds' ? [20, 45] : ku === 'reps' ? [8, 15] : [cfg.repMin, cfg.repMax];
  }
  if (back) { name = org.name; const vi = Math.max(0, (org.cfg.names || []).findIndex(n => keyOf(n) === org.key)); cfg.kinds = [pickKind(kindOf(org.cfg, vi))]; }
  const nu = makeEx({ ...cfg, names: [name], sets: pend }, 0, a.gym || '');
  if (back) nu.cfg = { ...org.cfg, name }; else { nu.cfg = { ...nu.cfg, sets: cfg.sets }; nu.origin = org; }
  if (e.sets.length === pend) { a.exercises[ei] = nu; }
  else {
    e.sets = e.sets.filter(s => s.done); // quedan solo las hechas
    const pr = a.exercises[ei - 1];
    if (back && !e.sets.length) a.exercises[ei] = nu; else a.exercises.splice(ei + 1, 0, nu);
  }
  // al volver al original se reúne con las series que ya tenía hechas
  const same = a.exercises.find(x => x !== nu && x.key === nu.key && x.sets.every(s => s.done) && sigOf(kOf(x)) === sigOf(kOf(nu)));
  if (same) { const w = same.sets[same.sets.length - 1].w; nu.sets.forEach(s => { s.w = w; }); same.sets.push(...nu.sets); same.cfg = { ...same.cfg }; a.exercises.splice(a.exercises.indexOf(nu), 1); a.lastEx = a.exercises.indexOf(same); return same; }
  a.lastEx = a.exercises.indexOf(nu); return nu;
}
function swapTo(ei, name, kind) {
  const old = S.active.exercises[ei], dn = old.sets.filter(s => s.done).length, nu = swapCore(ei, name, kind);
  if (!nu) return toast('Este ejercicio ya está completo.', true);
  save(); closeSheet(); paintAll(); setTimeout(() => jumpNext(), 60); renderTimer();
  toast(dn && nu.key !== old.key ? `${nu.name}. Tus ${plural(dn, 'serie', 'series')} de ${old.name} se conservan.` : `${nu.name}. Solo por hoy.`);
}
function postpone(ei) {
  const a = S.active, e = a.exercises[ei]; if (a.exercises.length < 2 || !e.sets.some(s => !s.done)) return toast('No hay otro ejercicio pendiente al que pasar.', true);
  const from = ei; a.exercises.splice(ei, 1); a.exercises.push(e); a.lastEx = Math.min(from, a.exercises.length - 1); openEx.delete(e.uid); save(); closeSheet(); paintAll(); jumpNext(); renderTimer();
  toastAction(`${e.name} pasa al final`, 'Deshacer', () => { if (S.active !== a) return; a.exercises.splice(a.exercises.indexOf(e), 1); a.exercises.splice(from, 0, e); a.lastEx = from; save(); paintAll(); });
}
let swapUI = null;
function swapSheet(ei) {
  const e = S.active.exercises[ei]; if (!e.sets.some(s => !s.done)) return toast('Este ejercicio ya está completo.', true);
  swapUI = { ei, q: '', equip: '' }; const k = kOf(e), dn = e.sets.filter(s => s.done).length;
  openSheet(`<h2>Cambiar ejercicio</h2><p class="muted small">${esc(e.name)}${e.primary ? ` · ${MUSCLES[e.primary]}` : ''}. Solo por hoy; tu rutina no cambia.${dn ? ` Tus ${plural(dn, 'serie hecha', 'series hechas')} se conservan.` : ''}</p>
    <div class="row wrap">${e.origin ? `<button class="btn sm" data-a="swapTo" data-e="${ei}" data-n="${esc(e.origin.name)}">Volver a ${esc(e.origin.name)}</button>` : ''}<button class="btn sm" data-a="postpone" data-e="${ei}">Posponer para el final</button></div>
    <label class="search">${ico('buscar')}<input id="swQ" placeholder="Buscar ejercicio o músculo" autocomplete="off" aria-label="Buscar ejercicio"></label>
    <div class="chips scroll" id="swF">${equipChips('', 'swEquip')}</div><div id="swL">${swapList()}</div>
    <button class="btn wide" data-a="customNew" data-e="${ei}">${ico('mas')} Crear alternativa personalizada</button>`, { cls: 'tall' });
}
const equipChips = (on, act) => [['', 'Todo'], ...Object.entries(EQUIP).filter(e => e[0] !== 'other')].map(([v, l]) => `<button class="chip ${on === v ? 'on' : ''}" data-a="${act}" data-v="${v}" aria-pressed="${on === v}">${l}</button>`).join('');
function swapItem(name, note = '') {
  const u = swapUI, k = classify(name), h = comparable(keyOf(name), k, S.active.gym || '')[0], c = catalogOf(name);
  return `<button class="alt" data-a="swapTo" data-e="${u.ei}" data-n="${esc(name)}"><span class="grow"><b>${esc(name)}</b><small>${[EQUIP[k.equip] && k.equip !== 'other' ? EQUIP[k.equip] : '', c?.tip, note].filter(Boolean).map(esc).join(' · ')}</small></span>
    <span class="lastw">${h ? esc(k.res === 'none' || isBWkind(k) && !topWeight(h.sets) ? `${bestSet(h.sets, k).r} ${unitShort(k)}` : fmtW(workLoad(h.sets, k)) + ' lb') : '<em>sin registro</em>'}</span></button>`;
}
function swapList() {
  const u = swapUI, e = S.active.exercises[u.ei], used = new Set([e.key]);
  if (u.q || u.equip && u.q) { const own = (S.customEx || []).filter(x => keyOf(x.name).includes(keyOf(u.q))).map(x => ({ name: x.name })), r = [...own, ...searchCatalog(u.q, { equip: u.equip })].filter(c => !used.has(keyOf(c.name))).slice(0, 40);
    return r.length ? r.map(c => swapItem(c.name, c.primary && c.primary !== e.primary ? `trabaja ${MUSCLES[c.primary].toLowerCase()}` : '')).join('') : `<p class="muted small">Sin resultados. Puedes crear “${esc(u.q)}” abajo.</p>`; }
  const alt = alternativesFor(e.name, { ...e.cfg, names: [e.name], kinds: [pickKind(kOf(e))] }), f = c => !used.has(keyOf(c.name)) && (!u.equip || c.equip === u.equip);
  let html = ''; const mine = [...new Set(((e.origin || e).cfg.names || []))].filter(n => n && !used.has(keyOf(n)) && (!u.equip || classify(n).equip === u.equip));
  if (mine.length) { html += `<h4>De tu rutina</h4>${mine.map(n => swapItem(n)).join('')}`; mine.forEach(n => used.add(keyOf(catalogOf(n)?.name || n))); }
  if (u.equip) { const l = alt.list.filter(f), n = (alt.near || []).filter(f);
    html += l.length ? `<h4>Recomendadas</h4>${l.map(c => swapItem(c.name)).join('')}` : `<p class="muted small">No hay una alternativa equivalente con ${EQUIP[u.equip]}.</p>`;
    if (!l.length && n.length) html += `<h4>Mismo músculo, otro movimiento</h4>${n.slice(0, 8).map(c => swapItem(c.name, PATTERNS[c.pattern].toLowerCase())).join('')}`;
    return html; }
  if (!alt.kind.primary) return html + '<p class="muted small">No conozco este ejercicio: usa el buscador para elegir otro.</p>';
  for (const g of alt.groups) { const l = g.items.filter(f).slice(0, 5); html += `<h4>${g.label}</h4>` + (l.length ? l.map(c => swapItem(c.name)).join('') : '<p class="muted small">Sin alternativa equivalente en esta categoría.</p>'); }
  if (!alt.list.length && alt.near?.length) html += `<h4>Mismo músculo, otro movimiento</h4>${alt.near.filter(f).slice(0, 6).map(c => swapItem(c.name, PATTERNS[c.pattern].toLowerCase())).join('')}`;
  return html;
}
/* selector de tipo de registro, compartido por alternativas propias y por la rutina */
function kindFields(id, k) {
  const sel = (n, map, v, none) => `<select id="${id}${n}">${none ? `<option value="">${none}</option>` : ''}${Object.entries(map).map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('')}</select>`;
  return `<div class="grid2"><label class="field"><span>Resistencia</span>${sel('Res', RES, k.res)}</label><label class="field"><span>Se mide en</span>${sel('Unit', UNITS, k.unit)}</label>
    <label class="field"><span>Músculo principal</span>${sel('Mus', MUSCLES, k.primary, 'Sin definir')}</label><label class="field"><span>Equipo</span>${sel('Eq', EQUIP, k.equip)}</label></div>
    <label class="chkl"><input type="checkbox" id="${id}Side" ${k.side ? 'checked' : ''}> Se registra por lado</label><label class="chkl"><input type="checkbox" id="${id}Hand" ${k.hand ? 'checked' : ''}> El peso es por mano</label>`;
}
const readKind = id => ({ res: $(id + 'Res').value, unit: $(id + 'Unit').value, primary: $(id + 'Mus').value || null, equip: $(id + 'Eq').value, side: $(id + 'Side').checked, hand: $(id + 'Hand').checked });
function customSheet(ei) {
  const e = S.active.exercises[ei], q = swapUI?.q || '';
  openSheet(`<h2>Alternativa personalizada</h2><label class="field"><span>Nombre (en inglés)</span><input id="cuN" value="${esc(q)}" placeholder="Ej. Kettlebell Row"></label>${kindFields('cu', { ...kOf(e), equip: 'other' })}
    <button class="btn primary big" id="cuOk">Usar hoy</button>`);
  $('cuOk').onclick = () => { const n = $('cuN').value.trim(); if (!n) { $('cuN').focus(); return toast('Escribe el nombre.', true); }
    const k = readKind('cu'); if (!catalogOf(n)) { S.customEx = (S.customEx || []).filter(x => keyOf(x.name) !== keyOf(n)); S.customEx.push({ name: n, kind: { ...k, pattern: classify(e.name).pattern } }); } swapTo(ei, n, k); };
}
function activeKindSheet(ei) {
  const e = S.active.exercises[ei];
  if (e.sets.some(s => s.done)) return toast('Ya hay series hechas con este tipo. Desmárcalas para cambiarlo.', true);
  openSheet(`<h2>Tipo de registro</h2><p class="muted small">${esc(e.name)}. Tu corrección manda sobre la automática.</p>${kindFields('ak', kOf(e))}<label class="chkl"><input type="checkbox" id="akKeep" checked> Guardarlo también en la rutina</label><button class="btn primary big" id="akOk">Guardar</button>`);
  $('akOk').onclick = () => {
    const k = readKind('ak'), a = S.active;
    if ($('akKeep').checked) for (const d of S.days) for (const c of d.exercises) (c.names || [c.name]).forEach((n, b) => { if (keyOf(n) === e.key) setKind(c, b, k); });
    const nu = makeEx({ ...e.cfg, names: [e.name], kinds: [k] }, 0, a.gym || ''); a.exercises[ei] = { ...nu, uid: e.uid, origin: e.origin, sets: nu.sets.length === e.sets.length ? nu.sets : e.sets }; save(); closeSheet(); paintAll('ex-' + e.uid);
  };
}
function setKind(c, b, k) { c.kinds = Array.from({ length: Math.max(3, c.names?.length || 1) }, (_, i) => c.kinds?.[i] || null); c.kinds[b] = k; if (Array.isArray(c.bw)) c.bw[b] = isBWkind(k); }

// ---------- otro gimnasio ----------
let gymUI = null;
function gymSheet(dayId) {
  const d = S.days.find(x => x.id === dayId); if (!d) return; const last = S.gyms[S.gyms.length - 1];
  gymUI = { dayId, eq: new Set(last ? last.equip : ['machine', 'cable', 'dumbbell', 'barbell', 'smith', 'bodyweight']), no: {}, pick: {} };
  openSheet(`<h2>Entrenar en otro gimnasio</h2><p class="muted small">Solo para esta sesión. Tu rutina no cambia y los pesos de máquinas y poleas se guardan aparte, porque no son comparables.</p>
    <label class="field"><span>Nombre del gimnasio</span><input id="gyN" list="gyL" value="${esc(last?.name || '')}" placeholder="Ej. Hotel, Gym de Santiago"><datalist id="gyL">${S.gyms.map(g => `<option value="${esc(g.name)}">`).join('')}</datalist></label>
    <h4>¿Qué equipo hay?</h4><div class="chips" id="gyE"></div><h4>Ejercicios</h4><div id="gyX"></div><button class="btn primary big" data-a="gymGo">Empezar aquí</button>`, { cls: 'tall' });
  paintGym();
}
function paintGym() {
  const u = gymUI, d = S.days.find(x => x.id === u.dayId);
  $('gyE').innerHTML = Object.entries(EQUIP).filter(e => e[0] !== 'other').map(([v, l]) => `<button class="chip ${u.eq.has(v) ? 'on' : ''}" data-a="gymEq" data-v="${v}" aria-pressed="${u.eq.has(v)}">${l}</button>`).join('');
  $('gyX').innerHTML = d.exercises.map((c, i) => { const n = exName(c), k = kindOf(c, curBlock()), ok = k.equip === 'other' || u.eq.has(k.equip); if (ok) { delete u.pick[i]; return `<div class="alt flat"><span class="grow"><b>${esc(n)}</b><small>Disponible</small></span>${ico('check', 'good')}</div>`; }
    const l = alternativesFor(n, c, curBlock()).list.filter(x => u.eq.has(x.equip) || x.equip === 'other'); if (u.pick[i] === undefined || u.pick[i] && !l.some(x => x.name === u.pick[i])) u.pick[i] = '';
    return `<div class="alt flat col"><span><b>${esc(n)}</b><small class="warn">Requiere ${EQUIP[k.equip]}</small></span><select data-gym="${i}" aria-label="Alternativa para ${esc(n)}"><option value="">${l.length ? 'Elige una alternativa o déjalo igual' : 'Sin alternativa equivalente: se deja igual'}</option>${l.map(x => `<option ${x.name === u.pick[i] ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>`; }).join('');
}
function gymGo() {
  const u = gymUI, n = $('gyN').value.trim(); if (!n) { $('gyN').focus(); return toast('Ponle un nombre al gimnasio.', true); }
  S.gyms = S.gyms.filter(g => keyOf(g.name) !== keyOf(n)); S.gyms.push({ name: n, equip: [...u.eq] });
  closeSheet(); startWorkout(u.dayId, { gym: n, swaps: Object.fromEntries(Object.entries(u.pick).filter(e => e[1])) });
}

// ---------- finalizar ----------
let finished = null; // sesión recién guardada que se muestra en la pantalla de cierre
function finishSheet() {
  const a = S.active, bad = a.exercises.findIndex(e => e.sets.some(s => s.done && setProblem(e, s)));
  if (bad >= 0) { openEx.add(a.exercises[bad].uid); paintAll(); $('ex-' + a.exercises[bad].uid)?.scrollIntoView({ block: 'center' }); return toast(`Revisa ${a.exercises[bad].name}: hay una serie marcada sin datos válidos.`, true); }
  const d = setsDone(a), t = setsAll(a);
  if (!d) return openSheet(`<h2>Aún no marcaste ninguna serie</h2><button class="btn primary big" data-a="close">Seguir entrenando</button><button class="btn wide danger" data-a="cancel">Descartar entreno</button>`);
  if (d < t) return openSheet(`<h2>¿Guardar como parcial?</h2><p class="muted">Hiciste ${d} de ${t} series en ${hms(Date.now() - a.start)}. Se guardan solo las marcadas.</p>
    <button class="btn primary big" data-a="close">Seguir entrenando</button><button class="btn wide" data-a="finishOk">Guardar ${d === 1 ? 'la serie hecha' : `las ${d} series hechas`}</button>`);
  finishWorkout();
}
function finishWorkout() {
  const a = S.active, total = setsAll(a), ex = [];
  for (const e of a.exercises) {
    const sets = e.sets.filter(s => s.done && !setProblem(e, s)).map(s => ({ w: num(s.w), r: Math.round(num(s.r)), rir: s.rir })); if (!sets.length) continue;
    const k = kOf(e), same = ex.find(x => x.key === e.key && x.res === k.res && x.unit === k.unit); if (same) { same.sets.push(...sets); continue; }
    const m = k.primary ? k : musclesOf({ name: e.name }); ex.push({ key: e.key, name: e.name, bw: isBWkind(k), res: k.res, unit: k.unit, side: !!k.side, hand: !!k.hand, equip: k.equip, primary: m.primary || null, secondary: m.secondary || [], sets });
  }
  if (!ex.length) return;
  const d = sum(ex.map(e => e.sets.length)), before = +mondayOf(new Date()), wasMet = weekInfo(before).met;
  const s = { id: a.id, dayId: a.dayId, dayName: a.dayName, start: a.start, end: Date.now(), exercises: ex, planned: total }; if (d < total) s.partial = true; if (a.gym) s.gym = a.gym;
  s.exDone = a.exercises.filter(e => e.sets.every(x => x.done)).length; s.exAll = a.exercises.length;
  if (!commitSession(s)) return;
  finished = { id: s.id, weekMet: !wasMet && weekInfo(before).met }; seenFx.delete('fin'); openEx.clear(); closedEx.clear(); openOpts.clear();
  goTab('hoy', true); scrollTo(0, 0);
}
/* guarda y verifica; si el teléfono no lo acepta, el entreno sigue abierto y no se pierde nada */
function commitSession(s) {
  const act = S.active; S.sessions.push(s); S.active = null;
  if (!saveVerified()) { S.sessions.pop(); S.active = act; save(); closeSheet(); toast('No se pudo guardar. Tu entreno sigue abierto: libera espacio o exporta un respaldo.', true); return false; }
  closeSheet(); renderTimer(); releaseWake(); rotateSafe(); return true;
}
function viewFinish() {
  const s = S.sessions.find(x => x.id === finished.id); if (!s) { finished = null; return viewToday(); }
  const st = sessionStats(s), cardio = isCardio(s), recs = cardio ? [] : sessionRecords(s), pct = s.planned ? st.sets / s.planned * 100 : 100, w = weekInfo(s.start);
  const prev = cardio ? null : [...S.sessions].filter(x => x.dayId === s.dayId && x.id !== s.id && x.start < s.start).sort((a, b) => b.start - a.start)[0], ps = prev && sessionStats(prev);
  const cmp = (a, b, u) => a === b ? 'igual' : `${a > b ? '+' : '−'}${fmtInt(Math.abs(a - b))}${u}`;
  const cell = (v, l, f = '') => `<div class="stat"><b ${typeof v === 'number' ? `data-count="${v}"` : ''}>${typeof v === 'number' ? fmtInt(v) : v}</b>${f}<span>${l}</span></div>`;
  return `<div class="fin"><span class="kick acc">${s.partial ? 'ENTRENO PARCIAL GUARDADO' : cardio ? 'CARDIO GUARDADO' : 'ENTRENO COMPLETO'}</span><h1>${esc(s.dayName)}</h1>
    ${cardio ? '' : ring(pct, 168, `<b data-count="${Math.round(pct)}" data-fmt="p">${Math.round(pct)}%</b><span>del plan</span>`)}</div>
    <div class="stats">${cell(st.mins, 'minutos')}${cardio ? cell(esc(s.activity || 'Cardio'), 'actividad') : cell(`${st.sets}${s.planned ? `<small>/${s.planned}</small>` : ''}`, 'series') + cell(`${s.exDone ?? s.exercises.length}<small>/${s.exAll ?? s.exercises.length}</small>`, 'ejercicios') + cell(Math.round(st.vol), 'lb de volumen externo')}</div>
    ${recs.length ? `<div class="card gold"><span class="kick gold">${ico('trofeo')} ${plural(recs.length, 'RÉCORD PERSONAL', 'RÉCORDS PERSONALES')}</span><ul class="exlist">${recs.map(r => `<li><span><b>${esc(r.name)}</b><br><small class="muted">${esc(r.label)}</small></span><span class="gold num">${esc(r.delta)}</span></li>`).join('')}</ul></div>` : ''}
    ${ps ? `<div class="card"><span class="kick">CONTRA LA SESIÓN ANTERIOR · ${fmtShort(prev.start).toUpperCase()}</span><ul class="exlist"><li><span>Series</span><b>${cmp(st.sets, ps.sets, '')}</b></li><li><span>Volumen externo</span><b>${cmp(Math.round(st.vol), Math.round(ps.vol), ' lb')}</b></li><li><span>Duración</span><b>${cmp(st.mins, ps.mins, ' min')}</b></li></ul></div>` : ''}
    <div class="card" id="finWeek">${weekStrip(+mondayOf(s.start), dayKey(s.start))}${finished.weekMet ? `<p class="weekmet">${ico('check')} Meta semanal cumplida</p>` : ''}</div>
    <button class="btn primary big" data-a="finClose">LISTO</button><button class="btn wide" data-a="finShare" data-id="${s.id}">${ico('compartir')} Compartir resumen</button>`;
}

// ---------- cardio ----------
function viewCardioLive() {
  const a = S.active, d = S.days.find(x => x.id === a.dayId), opts = d ? d.cardio.options.filter(Boolean) : [];
  return `<h1>Cardio</h1><div class="card hero center"><span class="kick">${esc(a.dayName)}</span><div class="bigtime" id="elapsed2">${hms(Date.now() - a.start)}</div>
      <label class="field left"><span>Actividad</span><input id="cAct2" list="cOpts2" value="${esc(a.activity)}"><datalist id="cOpts2">${opts.map(o => `<option value="${esc(o)}">`).join('')}</datalist></label>
      ${d ? `<p class="small muted lines left">${esc(d.cardio.desc)}</p>` : ''}<button class="btn primary big" data-a="cardioEnd">FINALIZAR CARDIO</button></div>
    <div class="center"><button class="link danger" data-a="cancel">Descartar</button></div>`;
}
function startCardio(id) {
  const d = S.days.find(x => x.id === id); if (!d) return;
  S.active = { kind: 'cardio', id: uid(), dayId: d.id, dayName: d.name, start: Date.now(), exercises: [], activity: d.cardio.options[curBlock()] || d.cardio.options[0] || '', daily: !!d.daily };
  finished = null; save(); requestWake(); goTab('hoy', true); scrollTo(0, 0);
}
function saveCardio(o) {
  const wk = +mondayOf(new Date()), was = weekInfo(wk).met; if (!commitSession({ kind: 'cardio', exercises: [], ...o })) return;
  finished = { id: o.id, weekMet: !was && weekInfo(wk).met }; seenFx.delete('fin'); goTab('hoy', true); scrollTo(0, 0);
}
function cardioSheet(id) {
  const d = S.days.find(x => x.id === id); if (!d) return; const b = curBlock(), opts = d.cardio.options.filter(Boolean);
  openSheet(`<h2>${esc(d.name)}</h2><label class="field"><span>Actividad</span><input id="cAct" list="cOpts" value="${esc(d.cardio.options[b] || opts[0] || '')}"><datalist id="cOpts">${opts.map(o => `<option value="${esc(o)}">`).join('')}</datalist></label>
    <label class="field"><span>Minutos realizados</span><input id="cMin" inputmode="numeric" value="${d.cardio.mins}"></label><button class="btn primary big" id="cOk">Guardar cardio</button>`);
  $('cOk').onclick = () => { const mins = Math.round(num($('cMin').value)); if (mins < 1 || mins > 1440) return toast('Escribe los minutos.', true); const end = Date.now(), act = S.active;
    if (act) { S.sessions.push({ id: uid(), kind: 'cardio', dayId: d.id, dayName: d.name, activity: $('cAct').value.trim(), mins, start: end - mins * 6e4, end, exercises: [], ...(d.daily ? { daily: true } : {}) }); if (save()) { closeSheet(); toast('Cardio guardado'); render(); } else S.sessions.pop(); return; }
    saveCardio({ id: uid(), dayId: d.id, dayName: d.name, activity: $('cAct').value.trim(), mins, start: end - mins * 6e4, end, ...(d.daily ? { daily: true } : {}) }); };
}

// ---------- descanso ----------
let audioCtx = null, tickH = null;
function unlockAudio() { try { audioCtx ||= new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch {} }
function beep() {
  if (!audioCtx) return;
  [0, 0.22, 0.44].forEach((t, i) => { const o = audioCtx.createOscillator(), g = audioCtx.createGain(), n = audioCtx.currentTime + t; o.frequency.value = i === 2 ? 1175 : 784; o.type = 'triangle';
    g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(0.45, n + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, n + 0.2); o.connect(g).connect(audioCtx.destination); o.start(n); o.stop(n + 0.22); });
}
function stopRest() { if (S.active) { S.active.restEnd = null; save(); } restBig(false); renderTimer(); }
function addRest(d) {
  const a = S.active; if (!a?.restEnd) return; const now = Date.now(), left = a.restEnd - now;
  if (left <= 0) { if (d < 0) return; a.restEnd = now + d * 1000; a.restTotal = d; a.dinged = false; }
  else { a.restEnd = Math.max(now, a.restEnd + d * 1000); a.restTotal = Math.max(a.restTotal, (a.restEnd - now) / 1000); }
  save(); renderTimer();
}
function nextText() {
  const a = S.active, nx = a && !a.kind && nextPending(a); if (!nx) return null;
  const e = a.exercises[nx.e], s = e.sets[nx.s], k = kOf(e), l = has(s.w) && !(isBWkind(k) && !num(s.w)) && k.res !== 'none' ? `${fmtLoad(s.w, k)} × ` : '';
  return { name: e.name, set: `Serie ${nx.s + 1}/${e.sets.length} · ${l}${s.r || repTxt(e.cfg)} ${unitShort(k)}${sideTxt(k)}` };
}
function timerHTML(big) {
  const n = nextText();
  return `<div class="row between"><span class="kick" data-t="lbl"></span>${big ? `<button class="xbtn" data-a="restBig" data-v="0" aria-label="Reducir">${ico('cerrar')}</button>` : `<button class="mini" data-a="restBig" data-v="1" aria-label="Ampliar descanso">${ico('expandir')}</button>`}</div>
    <div class="row between trow"><div class="t" data-t="val" role="timer"></div><div class="row tbtns"><button class="btn" data-a="rest+" data-v="-15" data-t="minus">−15</button><button class="btn" data-a="rest+" data-v="15">+15</button><button class="btn primary" data-a="restskip">Listo</button></div></div>
    <div class="pbar"><i data-t="bar"></i></div>${n ? `<div class="tnext"><span>${big ? '<small>Siguiente</small>' : ''}<b>${esc(n.name)}</b></span><span>${esc(n.set)}</span></div>` : ''}${big ? '<p class="small muted">Con el teléfono bloqueado la app no puede sonar. Si lo necesitas, usa el temporizador del iPhone.</p>' : ''}`;
}
let timerSig = '';
function renderTimer(enter) {
  const el = $('timer'), a = S && S.active, big = $('restFull');
  if (!a || !a.restEnd) { el.classList.add('hidden'); restBig(false); timerSig = ''; document.body.style.setProperty('--timerH', '0px'); clearInterval(tickH); tickH = null; return; }
  const was = el.classList.contains('hidden'), n = nextText(), sig = JSON.stringify(n); el.classList.remove('hidden');
  if (sig !== timerSig || was) { el.innerHTML = timerHTML(false); if (!big.classList.contains('hidden')) big.firstChild.innerHTML = timerHTML(true); timerSig = sig; }
  if (was && enter) anim(el, [{ transform: 'translateY(110%)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 240 });
  document.body.style.setProperty('--timerH', el.offsetHeight + 12 + 'px');
  tick(); if (!tickH) tickH = setInterval(tick, 250);
}
/* todo sale de la hora absoluta de fin: al desbloquear el teléfono el dato es correcto de inmediato */
function tick() {
  const a = S && S.active; if (!a || !a.restEnd) return renderTimer();
  const left = (a.restEnd - Date.now()) / 1000, over = left <= 0;
  for (const root of [$('timer'), $('restFull')]) { if (root.classList.contains('hidden')) continue; const q = t => root.querySelector(`[data-t=${t}]`), put = (x, v) => { if (x && x.textContent !== v) x.textContent = v; };
    put(q('val'), over ? '+' + mmss(Math.floor(-left)).padStart(5, '0') : mmss(Math.ceil(left))); put(q('lbl'), over ? 'DESCANSO COMPLETADO' : `DESCANSO · TERMINA A LAS ${fmtTime(a.restEnd).replace(/[^\d:].*$/, '')}`);
    const b = q('bar'); if (b) b.style.transform = `scaleX(${over ? 1 : clamp(left / a.restTotal, 0, 1)})`; const m = q('minus'); if (m) m.disabled = over; root.classList.toggle('over', over); }
  if (over && !a.dinged) { a.dinged = true; save(); if (left > -3 && document.visibilityState === 'visible' && S.settings.sound) beep(); } // si terminó con el teléfono bloqueado, no suena tarde
}
function restBig(on) {
  const el = $('restFull'); if (!on) { if (!el.classList.contains('hidden')) { el.classList.add('hidden'); el.innerHTML = ''; } return; }
  $('pr').classList.add('hidden'); el.innerHTML = `<div class="rf">${timerHTML(true)}</div>`; el.classList.remove('hidden', 'over'); tick();
}
setInterval(() => { const a = S && S.active; if (!a) return; const t = hms(Date.now() - a.start); for (const id of ['elapsed', 'elapsed2']) { const el = $(id); if (el) el.textContent = t; } }, 1000);

// ---------- pantalla encendida ----------
let wake = null;
async function requestWake() { try { if (S?.active && S.settings.keepAwake && 'wakeLock' in navigator && document.visibilityState === 'visible' && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); if (!S?.active) releaseWake(); } } catch { wake = null; } }
function releaseWake() { try { wake?.release(); } catch {} wake = null; }
