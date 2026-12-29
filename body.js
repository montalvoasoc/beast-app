'use strict';
/* Beast — Cuerpo: peso, cintura, fotos, nutrición, pasos, ajustes del plan y reto semanal.
   Se carga antes de app.js; usa sus funciones solo cuando se llaman. */

const dayKey = (t = new Date()) => { const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const parseDay = k => new Date(k + 'T00:00:00');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtInt = n => Math.round(n).toLocaleString('en-US');
function mondayOf(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }

function bodyDefaults() {
  return { start: 183, goal: 175, kcal: 2300, protein: 170, fat: 65, stepsBase: 6000, stepsMax: 10000, stepsExtra: 0,
    logs: {}, lastAdjust: null, lastPhoto: null, challenge: null };
}
function B() { S.body = Object.assign(bodyDefaults(), S.body || {}); S.body.logs ||= {}; return S.body; }
const carbsFor = b => Math.max(0, Math.round((b.kcal - b.protein * 4 - b.fat * 9) / 4));
function stepsTarget() {
  const b = B(), p = programPos(), wk = p ? clamp(p.week, 1, 99) : 1;
  return Math.min(b.stepsMax, b.stepsBase + 1000 * wk) + b.stepsExtra;
}
function weeklyWeights() { // ascendente: [{mon, avg, n}]
  const m = new Map();
  for (const [k, v] of Object.entries(B().logs)) if (v.w) {
    const mon = +mondayOf(parseDay(k)), e = m.get(mon) || { mon, sum: 0, n: 0 };
    e.sum += v.w; e.n++; m.set(mon, e);
  }
  return [...m.values()].sort((a, b) => a.mon - b.mon).map(e => ({ mon: e.mon, avg: e.sum / e.n, n: e.n }));
}
function basicKeys() {
  const s = new Map();
  for (const d of S.days) for (const c of d.exercises) if (c.basic) s.set(keyOf(exName(c)), exName(c));
  return [...s.entries()];
}
function bestSet(sets, bw) { // en calistenia se suma el peso corporal para comparar reps y lastre
  const base = bw ? (B().start || 180) : 0, score = s => e1rm(base + num(s.w), num(s.r));
  let best = null;
  for (const s of sets) if (!best || score(s) > score(best)) best = s;
  return best;
}
function strengthDrop() {
  const out = [];
  for (const [k, name] of basicKeys()) {
    const wk = new Map();
    for (const h of historyFor(k)) { const mon = +mondayOf(h.date), v = Math.max(...h.sets.map(s => e1rm(num(s.w), num(s.r))));
      wk.set(mon, Math.max(wk.get(mon) || 0, v)); }
    const v = [...wk.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
    if (v.length >= 3 && v[v.length - 3] > v[v.length - 2] && v[v.length - 2] > v[v.length - 1]) out.push(name);
  }
  return out;
}

// Reglas de la sección 7 del plan
function bodyAdvice() {
  const out = [], b = B(), ww = weeklyWeights(), thisMon = +mondayOf(new Date());
  const closed = ww.filter(w => w.mon < thisMon);
  const latest = ww.length ? ww[ww.length - 1].avg : null;
  if (b.goal > b.start) return gainAdvice(out, b, ww, thisMon);
  if (latest != null && latest <= b.goal) {
    out.push({ type: 'up', msg: `🏁 ¡Llegaste a ${b.goal} lb! Ahora sube 150–200 kcal por semana hasta encontrar tu nuevo mantenimiento.`,
      acts: b.lastAdjust === thisMon ? [] : [['kcal', 175, '+175 kcal esta semana']] });
  } else if (closed.length >= 3) { // se ignora la 1ª semana (agua)
    const n = closed.length, l1 = closed[n - 2].avg - closed[n - 1].avg, l0 = closed[n - 3].avg - closed[n - 2].avg;
    if (b.lastAdjust === thisMon) out.push({ type: 'reps', msg: '✔ Ya aplicaste un ajuste esta semana. Dale 2 semanas para ver el efecto.' });
    else if (l1 > 1.8) out.push({ type: 'down', msg: `Bajaste ${l1.toFixed(1)} lb la semana pasada: vas demasiado rápido y arriesgas músculo.`, acts: [['kcal', 150, '+150 kcal']] });
    else if (l1 < 0.5 && l0 < 0.5) out.push({ type: 'hold', msg: `Dos semanas seguidas bajando menos de 0.5 lb (${l0.toFixed(1)} y ${l1.toFixed(1)}). Haz uno de estos ajustes:`,
      acts: [['kcal', -150, '−150 kcal'], ['steps', 2000, '+2,000 pasos']] });
  }
  const drop = strengthDrop();
  if (drop.length) out.push({ type: 'down', msg: `La fuerza en ${drop.join(' y ')} bajó dos semanas seguidas. Revisa sueño y proteína, y suma ~100 kcal de carbohidratos los días de pierna.` });
  return out;
}
function gainAdvice(out, b, ww, thisMon) { // meta de subir de peso (volumen)
  const closed = ww.filter(w => w.mon < thisMon), latest = ww.length ? ww[ww.length - 1].avg : null;
  if (latest != null && latest >= b.goal) out.push({ type: 'up', msg: `🏁 ¡Llegaste a ${b.goal} lb! Mantén las calorías estables o define una meta nueva.` });
  else if (closed.length >= 3) {
    const n = closed.length, g1 = closed[n - 1].avg - closed[n - 2].avg, g0 = closed[n - 2].avg - closed[n - 3].avg;
    if (b.lastAdjust === thisMon) out.push({ type: 'reps', msg: '✔ Ya aplicaste un ajuste esta semana. Dale 2 semanas para ver el efecto.' });
    else if (g1 > 1) out.push({ type: 'down', msg: `Subiste ${g1.toFixed(1)} lb la semana pasada: más de lo ideal, sería sobre todo grasa.`, acts: [['kcal', -150, '−150 kcal']] });
    else if (g1 < 0.2 && g0 < 0.2) out.push({ type: 'hold', msg: `Dos semanas casi sin subir (${g0.toFixed(1)} y ${g1.toFixed(1)} lb). Come un poco más:`, acts: [['kcal', 150, '+150 kcal']] });
  }
  const drop = strengthDrop();
  if (drop.length) out.push({ type: 'down', msg: `La fuerza en ${drop.join(' y ')} bajó dos semanas seguidas. Revisa sueño, proteína y calorías.` });
  return out;
}
function adviceHTML(list) {
  return list.map(a => `<div class="sug ${a.type}" style="margin:0 0 10px">${esc(a.msg)}
    ${a.acts && a.acts.length ? `<div class="row wrap" style="margin-top:8px">${a.acts.map(([k, v, l]) =>
      `<button class="btn sm" data-a="adv" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>` : ''}</div>`).join('');
}

// ---------- Hoy: check-in rápido + reto ----------
function todayExtras() {
  const b = B(), lg = b.logs[dayKey()] || {}, ww = weeklyWeights(), cur = ww.find(w => w.mon === +mondayOf(new Date()));
  const wl = lg.w
    ? `<div class="row between"><span>⚖️ Hoy: <b>${fmtW(lg.w)} lb</b></span><span class="muted small">${cur ? `Prom. semana ${cur.avg.toFixed(1)} · ${cur.n} pesaje${cur.n > 1 ? 's' : ''}` : ''}</span></div>`
    : `<div class="row"><span class="grow">⚖️ Peso en ayunas</span><input id="quickW" class="qin" inputmode="decimal" placeholder="lb">
       <button class="btn sm primary" data-a="quickW">Guardar</button></div>`;
  return `<div class="card" style="margin-top:10px">${wl}
      <p class="small muted" style="margin:8px 0 0">🔥 ${fmtInt(b.kcal)} kcal · 🍗 ${b.protein} g proteína · 👟 ${fmtInt(stepsTarget())} pasos
      <button class="link small" data-a="tab" data-tab="cuerpo">Registrar día →</button></p></div>
    ${adviceHTML(bodyAdvice())}`;
}
function challengeCard() {
  const keys = allExerciseKeys(); if (!keys.length) return '';
  const b = B(), wk = +mondayOf(new Date());
  if (!b.challenge || b.challenge.week !== wk || !keys.some(k => k[0] === b.challenge.key)) {
    b.challenge = { week: wk, key: keys[Math.floor(wk / 6048e5) % keys.length][0] }; save();
  }
  const key = b.challenge.key, name = keys.find(k => k[0] === key)[1];
  const hh = historyFor(key), bw = hh.some(x => x.bw), best = bestSet(hh.flatMap(h => h.sets), bw);
  const opts = keys.map(([k, n]) => `<option value="${esc(k)}" ${k === key ? 'selected' : ''}>${esc(n)}</option>`).join('');
  return `<div class="card"><div class="row between"><h3>🎯 Reto de la semana</h3></div>
    <select id="challengeSel" class="qin" style="width:100%;text-align:left;margin:8px 0">${opts}</select>
    <p class="small" style="margin:0">${bw
      ? `Mejor marca: <b>${fmtSet(best, true)}${num(best.w) ? '' : ' reps'}</b>. Supérala con <b>${num(best.r) + 1} reps</b>${num(best.w) ? ` con +${fmtW(num(best.w))} lb` : ''} o con <b>+${fmtW(num(best.w) + 5)} lb de lastre</b>.`
      : `Mejor marca: <b>${fmtW(num(best.w))} × ${num(best.r)}</b>. Supérala con
      <b>${fmtW(num(best.w))} × ${num(best.r) + 1}</b> o <b>${fmtW(num(best.w) + 5)} × ${num(best.r)}</b>.`}</p></div>`;
}

// ---------- Entreno: aproximación y cambio de accesorio ----------
function warmupHTML(e) {
  if (!e.cfg.basic || !num(e.sets[0]?.w)) return '';
  const w = num(e.sets[0].w), bar = S.settings.bar, r = x => Math.max(bar, Math.round(x / 5) * 5);
  return `<div class="small" style="margin-top:4px">🔥 Barra vacía × 10. Después, 2 aproximaciones: ${fmtW(r(w * 0.5))} lb × 5 y ${fmtW(r(w * 0.75))} lb × 3.</div>`;
}
function swapSheet(ei) {
  const e = S.active.exercises[ei];
  const opts = [...new Set((e.cfg.names || []).filter(n => n && keyOf(n) !== e.key))];
  openSheet(`<h2 style="margin-top:0">Cambiar ${esc(e.name)}</h2>
    <p class="small muted">Menú libre: usa otro ejercicio del mismo músculo con las mismas reps (${e.cfg.repMin}–${e.cfg.repMax}). Solo cambia por hoy.</p>
    ${opts.map(o => `<button class="btn" style="width:100%;margin-bottom:8px;text-align:left" data-a="swapTo" data-e="${ei}" data-n="${esc(o)}">${esc(o)}</button>`).join('')}
    <label class="field"><span>Otro</span><input id="swapIn" placeholder="Nombre del ejercicio"></label>
    <div class="row"><button class="btn primary grow" data-a="swapTo" data-e="${ei}">Usar este</button><button class="btn" data-a="close">Cancelar</button></div>`);
}
function swapTo(ei, name) {
  name = (name || '').trim(); if (!name) return;
  const e = S.active.exercises[ei], k = (e.cfg.names || []).indexOf(name), bw = k >= 0 ? isBW(e.cfg, k) : BW_RE.test(name);
  e.name = name; e.key = keyOf(name); e.bw = bw; e.cfg = { ...e.cfg, name, names: [name], startW: null, bw: [bw] };
  e.sug = suggest(e.cfg);
  if (!e.sets.some(s => s.done)) e.sets = e.sug.reps.map(r => ({ w: e.sug.w ?? '', r, rir: null, done: false }));
  save(); closeSheet(); render();
}

// ---------- Progreso: básicos semana 1 vs ahora ----------
function basicsCompare() {
  const rows = basicKeys().map(([k, name]) => {
    const h = historyFor(k); if (!h.length) return '';
    const f = bestSet(h[h.length - 1].sets), l = bestSet(h[0].sets);
    const pct = (e1rm(num(l.w), num(l.r)) / e1rm(num(f.w), num(f.r)) - 1) * 100;
    return `<li><span>${esc(name)}</span><span class="small" style="text-align:right">${fmtW(num(f.w))}×${num(f.r)} → <b>${fmtW(num(l.w))}×${num(l.r)}</b><br>
      <span style="color:${pct >= 0 ? 'var(--good)' : 'var(--bad)'}">${pct >= 0 ? '+' : ''}${pct.toFixed(1)}% 1RM est.</span></span></li>`;
  }).join('');
  if (!rows) return '';
  return `<h2>Básicos: inicio vs. ahora</h2><div class="card"><ul class="exlist">${rows}</ul>
    <p class="small muted" style="margin:6px 0 0">Semana 10: banca y sentadilla con el peso de la semana 1, al máximo de reps con buena técnica, y compara aquí.</p></div>`;
}

// ---------- CUERPO ----------
let ciDay = null;
function viewBody() {
  const b = B(), k = ciDay || dayKey(), lg = b.logs[k] || {};
  const ww = weeklyWeights(), thisMon = +mondayOf(new Date());
  const cur = ww.length ? ww[ww.length - 1].avg : null;
  const dir = b.goal > b.start ? -1 : 1; // 1 = bajar de peso, −1 = subir
  const lost = cur != null ? (b.start - cur) * dir : 0, pct = b.goal === b.start ? 100 : clamp(lost / Math.abs(b.start - b.goal) * 100, 0, 100);
  const closed = ww.filter(w => w.mon < thisMon);
  const rate = closed.length >= 2 ? (closed[closed.length - 2].avg - closed[closed.length - 1].avg) * dir : null;
  const left = ((cur ?? b.start) - b.goal) * dir;
  const weekLogs = Object.entries(b.logs).filter(([d]) => +mondayOf(parseDay(d)) === thisMon).map(e => e[1]);
  const avgOf = f => { const v = weekLogs.map(x => x[f]).filter(Boolean); return v.length ? v.reduce((a, c) => a + c, 0) / v.length : null; };
  const st = (v, l) => `<div class="stat"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  const tgt = (val, goal, unit, up = true) => val == null ? '<span class="muted">—</span>'
    : `<b style="color:${(up ? val >= goal * 0.95 : val <= goal * 1.05) ? 'var(--good)' : 'var(--warn)'}">${fmtInt(val)}</b><span class="muted"> / ${fmtInt(goal)}${unit}</span>`;
  const waist = Object.entries(b.logs).filter(e => e[1].waist).sort();
  const nextDue = (last, days) => { if (!last) return '<b style="color:var(--warn)">Pendiente</b>';
    const d = parseDay(last); d.setDate(d.getDate() + days); return d <= new Date() ? '<b style="color:var(--warn)">Toca hoy</b>' : `próxima: ${fmtDate(d)}`; };
  const dailyW = Object.entries(b.logs).filter(e => e[1].w).sort().slice(-60).map(([d, v]) => ({ x: parseDay(d), y: v.w }));
  const logRows = Object.entries(b.logs).sort().reverse().slice(0, 14).map(([d, v]) => `<li class="tap" data-a="ciEdit" data-d="${d}">
      <span class="small">${fmtDate(parseDay(d))}</span><span class="small muted" style="text-align:right">${[v.w && `${fmtW(v.w)} lb`, v.steps && `${fmtInt(v.steps)} pasos`,
      v.kcal && `${fmtInt(v.kcal)} kcal`, v.prot && `${v.prot} g`, v.waist && `cintura ${v.waist}"`].filter(Boolean).join(' · ')}</span></li>`).join('');
  return `<h1>Cuerpo</h1>
    <div class="card hero"><div class="row between"><h3>${fmtW(b.start)} → ${fmtW(b.goal)} lb</h3><button class="link" data-a="goalEdit">Editar metas</button></div>
      <div class="bar" style="height:10px;background:var(--card2);border-radius:6px;overflow:hidden;margin:10px 0 6px"><div style="height:100%;width:${pct}%;background:var(--accent)"></div></div>
      <div class="row between small">${cur != null
        ? `<span>Promedio actual <b>${cur.toFixed(1)} lb</b></span><span class="muted">${lost > 0 ? `${dir > 0 ? '−' : '+'}${lost.toFixed(1)} lb · ` : ''}${left > 0 ? `Faltan ${left.toFixed(1)} lb` : '¡Meta alcanzada!'}</span>`
        : `<span>Meta: <b>${fmtW(b.goal)} lb</b> · Registra tu primer peso</span>`}</div>
      ${rate != null ? `<p class="small muted" style="margin:6px 0 0">Semana pasada: ${(rate >= 0) === (dir > 0) ? '−' : '+'}${Math.abs(rate).toFixed(1)} lb · ritmo ideal ${dir > 0 ? '~1 lb/semana (0.9–1.8)' : '~0.25–0.5 lb/semana'}${rate > 0.2 && left > 0 ? ` · al ritmo actual llegas en ~${Math.ceil(left / rate)} semanas` : ''}</p>` : ''}
    </div>
    ${adviceHTML(bodyAdvice())}

    <h2>Registro del día</h2>
    <div class="card">
      <label class="field"><span>Fecha</span><input type="date" id="ciDate" value="${k}" max="${dayKey()}"></label>
      <div class="grid2">
        <label class="field"><span>Peso en ayunas (lb)</span><input id="ciW" inputmode="decimal" value="${lg.w ?? ''}"></label>
        <label class="field"><span>Pasos (meta ${fmtInt(stepsTarget())})</span><input id="ciSteps" inputmode="numeric" value="${lg.steps ?? ''}"></label>
        <label class="field"><span>Calorías (meta ${fmtInt(b.kcal)})</span><input id="ciKcal" inputmode="numeric" value="${lg.kcal ?? ''}"></label>
        <label class="field"><span>Proteína g (meta ${b.protein})</span><input id="ciProt" inputmode="numeric" value="${lg.prot ?? ''}"></label>
      </div>
      <label class="field"><span>Cintura en el ombligo, en ayunas (pulgadas) · cada 2 semanas</span><input id="ciWaist" inputmode="decimal" value="${lg.waist ?? ''}"></label>
      <button class="btn primary" style="width:100%" data-a="ci">Guardar día</button>
      <p class="small muted" style="margin:8px 0 0">Pésate 3–4 mañanas por semana; lo que cuenta es el <b>promedio semanal</b>, no el número de un día.</p>
    </div>

    <h2>Esta semana</h2>
    <div class="stats">
      ${st(weekLogs.filter(x => x.w).length + ' / 3–4', 'Pesajes')}
      ${st(tgt(avgOf('steps'), stepsTarget(), ''), 'Pasos promedio')}
      ${st(tgt(avgOf('kcal'), b.kcal, '', false), 'Calorías promedio')}
      ${st(tgt(avgOf('prot'), b.protein, ' g'), 'Proteína promedio')}
    </div>

    <h2>Peso</h2>
    <div class="card"><p class="small muted" style="margin:0 0 6px">Promedio semanal</p>
      ${lineChart(ww.map(w => ({ x: w.mon, y: w.avg })), 'lb', ww.length
        ? `Aquí verás tu peso promedio por semana. La tendencia aparece cuando tengas pesajes en 2 semanas distintas (llevas 1; la próxima empieza el lunes).`
        : 'Aquí verás tu peso promedio por semana. Registra tu peso 3–4 mañanas por semana; la tendencia aparece desde la segunda semana.')}
      ${dailyW.length >= 2 ? `<p class="small muted" style="margin:12px 0 6px">Pesajes diarios</p>${lineChart(dailyW, 'lb')}` : ''}</div>

    <div class="card"><div class="row between"><h3>Cintura</h3><span class="small muted">${nextDue(waist.length ? waist[waist.length - 1][0] : null, 14)}</span></div>
      ${waist.length >= 2 ? lineChart(waist.map(([d, v]) => ({ x: parseDay(d), y: v.waist })), 'pulg') : `<p class="small muted" style="margin:6px 0 0">${waist.length ? `Última: ${waist[0][1].waist}"` : 'Mídela en el registro del día.'}</p>`}</div>

    <div class="card"><div class="row between"><h3>Fotos</h3><span class="small muted">${nextDue(b.lastPhoto, 14)}</span></div>
      <p class="small muted" style="margin:6px 0 10px">Frente, lado y espalda cada 2 semanas, con la misma luz. Se guardan solo en tu teléfono.</p>
      <div class="row wrap">${['Frente', 'Lado', 'Espalda'].map(p => `<label class="btn sm">📷 ${p}<input type="file" accept="image/*" data-photo="${p}" hidden></label>`).join('')}</div>
      <div id="photoBox" class="small muted" style="margin-top:10px">Cargando…</div></div>

    <h2>Nutrición</h2>
    <div class="card"><div class="row between"><h3>Metas diarias</h3><button class="link" data-a="goalEdit">Editar</button></div>
      <div class="stats" style="margin:10px 0 0">
        ${st(fmtInt(b.kcal), 'Calorías')}${st(b.protein + ' g', 'Proteína')}${st(b.fat + ' g', 'Grasa')}${st(carbsFor(b) + ' g', 'Carbohidratos')}</div>
      <ul class="small muted" style="padding-left:18px;margin:4px 0 0">
        <li>Reparte la proteína en 4 comidas de ~40 g: una cerca del entreno y otra antes de dormir.</li>
        <li>Más carbohidratos alrededor del entreno.</li>
        <li>Alcohol y salsas cuentan: son la fuga típica de calorías.</li>
        <li>Pasos: subes 1,000 por semana desde ${fmtInt(b.stepsBase)} hasta ${fmtInt(b.stepsMax)}${b.stepsExtra ? ` (+${fmtInt(b.stepsExtra)} por ajuste)` : ''}.</li></ul></div>

    ${logRows ? `<h2>Últimos días</h2><div class="card"><ul class="exlist">${logRows}</ul></div>` : ''}`;
}
function goalSheet() {
  const b = B(), f = (id, l, v) => `<label class="field"><span>${l}</span><input id="${id}" inputmode="decimal" value="${v}"></label>`;
  openSheet(`<h2 style="margin-top:0">Metas</h2>
    <div class="grid2">${f('gStart', 'Peso inicial (lb)', b.start)}${f('gGoal', 'Meta (lb)', b.goal)}
      ${f('gKcal', 'Calorías / día', b.kcal)}${f('gProt', 'Proteína g', b.protein)}${f('gFat', 'Grasa g', b.fat)}
      ${f('gSteps', 'Pasos al inicio', b.stepsBase)}${f('gStepsMax', 'Pasos máximo', b.stepsMax)}${f('gExtra', 'Pasos extra (ajuste)', b.stepsExtra)}</div>
    <p class="small muted">Los carbohidratos se calculan solos con lo que sobra de calorías.</p>
    <div class="row"><button class="btn primary grow" id="gOk">Guardar</button><button class="btn" data-a="close">Cancelar</button></div>`);
  $('gOk').onclick = () => {
    const v = id => num($(id).value);
    Object.assign(b, { start: v('gStart') || b.start, goal: v('gGoal') || b.goal, kcal: v('gKcal') || b.kcal, protein: v('gProt') || b.protein,
      fat: v('gFat') || b.fat, stepsBase: v('gSteps') || b.stepsBase, stepsMax: v('gStepsMax') || b.stepsMax, stepsExtra: v('gExtra') });
    save(); closeSheet(); render();
  };
}

// ---------- fotos (IndexedDB) ----------
let _db;
function idb() {
  return _db ||= new Promise((res, rej) => {
    const r = indexedDB.open('beast', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function photoTx(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => { const t = db.transaction('photos', mode), q = fn(t.objectStore('photos'));
    t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); });
}
const photoAll = () => photoTx('readonly', s => s.getAll());
const photoPut = p => photoTx('readwrite', s => s.put(p));
const photoDel = id => photoTx('readwrite', s => s.delete(id));
function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { const k = Math.min(1, 1000 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', 0.82)); };
    img.onerror = rej; img.src = URL.createObjectURL(file);
  });
}
async function addPhoto(file, pose) {
  try {
    const data = await shrink(file), date = dayKey();
    await photoPut({ id: uid(), date, pose, data });
    B().lastPhoto = date; save(); toast(`📷 Foto de ${pose.toLowerCase()} guardada`); render();
  } catch { toast('No se pudo guardar la foto.', true); }
}
async function fillPhotos() {
  const box = $('photoBox'); if (!box) return;
  let all = [];
  try { all = (await photoAll()).sort((a, b) => a.date.localeCompare(b.date)); } catch { box.textContent = 'Las fotos no están disponibles en este navegador.'; return; }
  if (!all.length) { box.textContent = 'Aún no hay fotos.'; return; }
  const dates = [...new Set(all.map(p => p.date))], first = dates[0], last = dates[dates.length - 1];
  const img = p => `<div style="flex:1;min-width:0"><img src="${p.data}" alt="${esc(p.pose)}" style="width:100%;border-radius:10px;display:block" data-a="photoView" data-id="${p.id}">
    <div class="small muted" style="text-align:center">${esc(p.pose)}</div></div>`;
  const set = d => `<p class="small" style="margin:8px 0 4px"><b>${fmtDate(parseDay(d))}</b></p><div class="row" style="align-items:flex-start">${all.filter(p => p.date === d).map(img).join('')}</div>`;
  box.innerHTML = (first === last ? set(last) : `<p class="small muted" style="margin:0">Antes y ahora</p>${set(first)}${set(last)}`)
    + (dates.length > 2 ? `<p class="small muted" style="margin:8px 0 0">${dates.length} sesiones de fotos guardadas.</p>` : '');
}
async function photoView(id) {
  const p = (await photoAll()).find(x => x.id === id); if (!p) return;
  openSheet(`<img src="${p.data}" style="width:100%;border-radius:12px"><p class="small muted">${esc(p.pose)} · ${fmtDate(parseDay(p.date))}</p>
    <div class="row"><button class="btn danger" id="phDel">Borrar foto</button><button class="btn grow" data-a="close">Cerrar</button></div>`);
  $('phDel').onclick = async () => { if (confirm('¿Borrar esta foto?')) { await photoDel(id); closeSheet(); render(); } };
}

// ---------- eventos de este módulo ----------
function saveLog(k, fields) {
  const b = B(), lg = Object.assign({}, b.logs[k]);
  for (const [f, v] of Object.entries(fields)) { if (v === '' || v == null || !num(v)) delete lg[f]; else lg[f] = num(v); }
  if (Object.keys(lg).length) b.logs[k] = lg; else delete b.logs[k];
  save();
}
function bodyClick(A, el) {
  const b = B();
  switch (A) {
    case 'quickW': { const v = num($('quickW').value); if (!v) return; saveLog(dayKey(), { w: v }); toast(`⚖️ ${fmtW(v)} lb guardado`); render(); break; }
    case 'ci': {
      const k = $('ciDate').value || dayKey();
      saveLog(k, { w: $('ciW').value, steps: $('ciSteps').value, kcal: $('ciKcal').value, prot: $('ciProt').value, waist: $('ciWaist').value });
      toast('Día guardado ✔'); ciDay = null; render(); break;
    }
    case 'ciEdit': ciDay = el.dataset.d; render(); scrollTo(0, $('ciDate').getBoundingClientRect().top + scrollY - 80); break;
    case 'goalEdit': goalSheet(); break;
    case 'adv': {
      const v = num(el.dataset.v);
      if (el.dataset.k === 'kcal') b.kcal += v; else b.stepsExtra += v;
      b.lastAdjust = +mondayOf(new Date()); save();
      toast(el.dataset.k === 'kcal' ? `Calorías: ${fmtInt(b.kcal)} / día` : `Pasos: +${fmtInt(v)} sobre la meta`); render(); break;
    }
    case 'swap': swapSheet(+el.dataset.e); break;
    case 'swapTo': swapTo(+el.dataset.e, el.dataset.n ?? $('swapIn').value); break;
    case 'photoView': photoView(el.dataset.id); break;
  }
}
function bodyChange(t) {
  if (t.id === 'ciDate') { ciDay = t.value || null; render(); return true; }
  if (t.id === 'challengeSel') { B().challenge = { week: +mondayOf(new Date()), key: t.value }; save(); render(); return true; }
  if (t.dataset && t.dataset.photo && t.files[0]) { addPhoto(t.files[0], t.dataset.photo); return true; }
  return false;
}
