'use strict';
/* Beast — Cuerpo: peso, medidas, comidas, pasos, metas, ajustes del plan, reto semanal y fotos.
   logs[día] = {w, steps, kcal, prot, waist, chest, arm, thigh, hip, neck, bf, meals:[{id,name,kcal,prot}]}
   kcal y prot siguen siendo el total del día (igual que en 3.x); las comidas solo explican ese total. */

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
const FIELDS = { // etiqueta, unidad, icono, mínimo, máximo, teclado
  w: ['Peso', 'lb', 'peso', 40, 1000, 'decimal'], kcal: ['Calorías', 'kcal', 'fuego', 0, 20000, 'numeric'], prot: ['Proteína', 'g', 'proteina', 0, 1000, 'numeric'], steps: ['Pasos', '', 'pasos', 0, 200000, 'numeric'],
  waist: ['Cintura', '″', 'regla', 10, 100, 'decimal'], chest: ['Pecho', '″', 'regla', 10, 100, 'decimal'], arm: ['Brazo', '″', 'regla', 4, 40, 'decimal'], thigh: ['Muslo', '″', 'regla', 8, 60, 'decimal'],
  hip: ['Cadera', '″', 'regla', 10, 100, 'decimal'], neck: ['Cuello', '″', 'regla', 5, 40, 'decimal'], bf: ['Grasa corporal', '%', 'stats', 2, 70, 'decimal'] };
const fmtF = (f, v) => `${f === 'steps' || f === 'kcal' ? fmtInt(num(v)) : fmtW(num(v))}${FIELDS[f][1] === '″' || FIELDS[f][1] === '%' ? FIELDS[f][1] : FIELDS[f][1] ? ' ' + FIELDS[f][1] : ''}`;

// ---------- guardar registros ----------
/* '' borra el dato; 0 es un valor real en calorías, proteína y pasos. Devuelve un mensaje si algo no es válido */
function saveLog(k, fields) {
  if (!/^\d{4}-\d\d-\d\d$/.test(k) || k > dayKey()) return 'Elige una fecha válida.';
  const b = B(), lg = { ...b.logs[k] };
  for (const [f, raw] of Object.entries(fields)) {
    const t = String(raw ?? '').trim().replace(',', '.'); if (t === '') { if ((f === 'kcal' || f === 'prot') && mealSum(lg, f)) return `${FIELDS[f][0]}: ese total viene de tus comidas. Bórralas para quitarlo.`; delete lg[f]; continue; }
    const v = Number(t), [l, u, , lo, hi] = FIELDS[f]; if (!isFinite(v) || v < lo || v > hi) return `${l}: escribe un valor entre ${fmtInt(lo)} y ${fmtInt(hi)}${u ? ' ' + u : ''}.`;
    if ((f === 'kcal' || f === 'prot') && v < mealSum(lg, f)) return `${l}: el total no puede ser menor que la suma de tus comidas (${fmtInt(mealSum(lg, f))}).`;
    lg[f] = v;
  }
  const old = b.logs[k]; if (Object.keys(lg).length) b.logs[k] = lg; else delete b.logs[k];
  if (!b.goalHit && 'w' in fields && projection().state === 'Meta alcanzada') b.goalHit = dayKey();
  if (!save()) { if (old) b.logs[k] = old; else delete b.logs[k]; return 'El teléfono no aceptó el guardado. Exporta un respaldo.'; }
  return '';
}
const mealSum = (lg, f) => sum(((lg && lg.meals) || []).map(m => num(m[f])));
/* agrega, edita o borra una comida ajustando el total solo por la diferencia */
function putMeal(k, meal, remove) {
  const b = B(), lg = { ...b.logs[k] }, meals = [...(lg.meals || [])], i = meals.findIndex(m => m.id === meal.id), old = i >= 0 ? meals[i] : null;
  if (remove) { if (i < 0) return true; meals.splice(i, 1); } else if (old) meals[i] = meal; else meals.push(meal);
  for (const f of ['kcal', 'prot']) {
    const d = (remove ? 0 : num(meal[f])) - num(old && old[f]), any = meals.some(m => has(m[f]));
    if (!d && !(any && !has(lg[f]))) continue;
    const t = Math.max(0, num(lg[f]) + d); if (t === 0 && !any) delete lg[f]; else lg[f] = t;
    const dr = drafts[k]; if (dr && has(dr[f])) { dr[f] = String(Math.max(0, num(dr[f]) + d)); keepDrafts(); } // lo escrito sin guardar también se ajusta
  }
  if (meals.length) lg.meals = meals; else delete lg.meals;
  const prev = b.logs[k]; if (Object.keys(lg).length) b.logs[k] = lg; else delete b.logs[k];
  if (!save()) { if (prev) b.logs[k] = prev; else delete b.logs[k]; toast('El teléfono no aceptó el guardado.', true); return false; }
  return true;
}
// borradores: lo escrito sin guardar sobrevive a cambios de pestaña, de fecha y a una recarga
let drafts = {}; try { drafts = JSON.parse(sessionStorage.getItem('beast.drafts')) || {}; } catch {}
const keepDrafts = () => { try { sessionStorage.setItem('beast.drafts', JSON.stringify(drafts)); } catch {} };
const hasDrafts = () => Object.values(drafts).some(d => Object.keys(d).length);

// ---------- reglas de ajuste del plan ----------
function strengthDrop() {
  const out = [];
  for (const [k, name] of basicKeys()) {
    const wk = new Map(), kd = kindForKey(k); if (!kd || kd.res !== 'external' || kd.unit !== 'reps') continue;
    for (const h of cmpHist(k, kd)) { const mon = +mondayOf(h.date), v = Math.max(...h.sets.map(s => e1rm(num(s.w), num(s.r)))); wk.set(mon, Math.max(wk.get(mon) || 0, v)); }
    const v = [...wk.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
    if (v.length >= 3 && v[v.length - 3] > v[v.length - 2] && v[v.length - 2] > v[v.length - 1]) out.push(name);
  }
  return out;
}
/* las últimas tres semanas cerradas, solo si son consecutivas */
function lastThree(ww, thisMon) {
  const c = ww.filter(w => w.mon < thisMon).slice(-3);
  return c.length === 3 && daysBetween(c[0].mon, c[1].mon) === 7 && daysBetween(c[1].mon, c[2].mon) === 7 && daysBetween(c[2].mon, thisMon) === 7 ? c : null;
}
function bodyAdvice() {
  const out = [], b = B(), ww = weeklyWeights(), thisMon = +mondayOf(new Date()), latest = ww.length ? ww[ww.length - 1].avg : null, c = lastThree(ww, thisMon), mode = goalMode(b);
  const reached = latest != null && (mode === 'lose' ? latest <= b.goal : mode === 'gain' ? latest >= b.goal : false);
  if (reached) out.push({ type: 'up', msg: mode === 'lose' ? `Llegaste a ${fmtW(b.goal)} lb. Ahora sube 150–200 kcal por semana hasta encontrar tu mantenimiento.` : `Llegaste a ${fmtW(b.goal)} lb. Mantén las calorías estables o define una meta nueva.`,
    acts: mode === 'gain' || b.lastAdjust === thisMon ? [] : [['kcal', 175, '+175 kcal esta semana']] });
  else if (c && mode !== 'keep') {
    const s = mode === 'lose' ? 1 : -1, l1 = (c[1].avg - c[2].avg) * s, l0 = (c[0].avg - c[1].avg) * s;
    if (b.lastAdjust === thisMon) out.push({ type: 'reps', msg: 'Ya aplicaste un ajuste esta semana. Dale 2 semanas para ver el efecto.' });
    else if (mode === 'lose' && l1 > 1.8) out.push({ type: 'down', msg: `Bajaste ${l1.toFixed(1)} lb la semana pasada: vas demasiado rápido y arriesgas músculo.`, acts: [['kcal', 150, '+150 kcal']] });
    else if (mode === 'lose' && l1 < 0.5 && l0 < 0.5) out.push({ type: 'hold', msg: 'Dos semanas seguidas bajando menos de 0.5 lb. Haz uno de estos ajustes:', acts: [['kcal', -150, '−150 kcal'], ['steps', 2000, '+2,000 pasos']] });
    else if (mode === 'gain' && l1 > 1) out.push({ type: 'down', msg: `Subiste ${l1.toFixed(1)} lb la semana pasada: más de lo ideal.`, acts: [['kcal', -150, '−150 kcal']] });
    else if (mode === 'gain' && l1 < 0.2 && l0 < 0.2) out.push({ type: 'hold', msg: 'Dos semanas casi sin subir. Come un poco más:', acts: [['kcal', 150, '+150 kcal']] });
  }
  const drop = strengthDrop();
  if (drop.length) out.push({ type: 'down', msg: `La fuerza en ${drop.join(' y ')} bajó dos semanas seguidas. Revisa sueño, proteína y calorías.` });
  return out;
}
const adviceHTML = list => list.map(a => `<div class="note ${a.type}"><span>${esc(a.msg)}</span>${a.acts && a.acts.length ? `<div class="row wrap">${a.acts.map(([k, v, l]) => `<button class="btn sm" data-a="adv" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>` : ''}</div>`).join('');

// ---------- Hoy: registro rápido y reto ----------
function quickLog() {
  const b = B(), lg = b.logs[dayKey()] || {}, goal = { kcal: b.kcal, prot: b.protein, steps: stepsTarget() };
  return `<div class="sechead"><h2>Tu día</h2><button class="link" data-a="tab" data-tab="cuerpo">Ver todo ${ico('der')}</button></div>
    <div class="quick">${['w', 'kcal', 'prot', 'steps'].map(f => { const [l, u, ic] = FIELDS[f], v = lg[f], on = has(v);
      return `<button class="qtile ${on ? 'on' : ''}" data-a="quick" data-f="${f}" aria-label="${l}: ${on ? fmtF(f, v) : 'sin registrar'}">${ico(ic)}<b>${on ? (f === 'w' ? fmtW(v) : fmtInt(v)) : '—'}</b><small>${on && goal[f] ? `de ${fmtInt(goal[f])}` : `${l}`}</small>${goal[f] ? pbar(on ? v / goal[f] * 100 : 0) : ''}</button>`; }).join('')}</div>${adviceHTML(bodyAdvice())}`;
}
function quickSheet(f) {
  const lg = B().logs[dayKey()] || {}, [l, u, , , , mode] = FIELDS[f], food = f === 'kcal' || f === 'prot';
  openSheet(`<h2>${l} de hoy</h2><label class="field big1"><span>${food ? 'Total del día' : f === 'w' ? 'En ayunas' : 'Total'}${u ? ` (${u})` : ''}</span><input id="qkV" inputmode="${mode}" value="${esc(lg[f] ?? '')}" autocomplete="off"></label>
    <button class="btn primary big" id="qkOk">Guardar</button>${food ? `<button class="btn wide" data-a="meal" data-d="${dayKey()}">${ico('mas')} Registrar comida</button>` : ''}`);
  const i = $('qkV'); i.focus(); i.select(); const go = () => { const e = saveLog(dayKey(), { [f]: i.value }); if (e) return toast(e, true); closeSheet(); toast(`${l} ${has(i.value) ? 'guardado' : 'borrado'}`); render(); };
  $('qkOk').onclick = go; i.onkeydown = e => { if (e.key === 'Enter') go(); };
}
function challengeCard() {
  const keys = allExerciseKeys(); if (!keys.length) return '';
  const b = B(), wk = +mondayOf(new Date());
  if (!b.challenge || b.challenge.week !== wk || !keys.some(k => k[0] === b.challenge.key)) { b.challenge = { week: wk, key: keys[Math.floor(wk / 6048e5) % keys.length][0] }; save(); }
  const key = b.challenge.key, k = kindForKey(key), hist = cmpHist(key, k), best = bestSet(hist.flatMap(h => h.sets), k), beat = hist.some(h => h.date >= wk) && hist.some(h => h.date < wk)
    && hist.filter(h => h.date >= wk).some(h => h.sets.some(s => recordOf(s, k, hist.filter(x => x.date < wk))));
  const w = num(best.w), r = num(best.r), U = unitLong(k), one = k.unit === 'seconds' ? 5 : 1, more = `<b>${r + one} ${U}</b>`;
  const txt = k.res === 'assisted' ? `Haz ${more} con ${fmtW(w)} lb de asistencia${w > 0 ? `, o ${r} con <b>${fmtW(Math.max(0, w - 5))} lb</b>` : ''}.` : k.res === 'none' || isBWkind(k) ? `Haz ${more}${w ? ` con +${fmtW(w)} lb` : ''}${k.res !== 'none' && k.unit === 'reps' ? ` o agrega <b>${fmtW(w + 5)} lb</b> de lastre` : ''}.` : `Haz <b>${fmtW(w)} × ${r + one}</b> o <b>${fmtW(w + 5)} × ${r}</b>.`;
  return `<div class="card chal"><div class="row between"><span class="kick acc">${ico('meta')} RETO DE LA SEMANA</span>${beat ? `<span class="good small row">${ico('check')} Superado</span>` : ''}</div>
    <select id="challengeSel" class="plain" aria-label="Ejercicio del reto">${keys.map(([q, n]) => `<option value="${esc(q)}" ${q === key ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    <p class="sub">Tu mejor marca: ${esc(fmtSet(best, k))}${k.unit === 'reps' && (k.res === 'none' || isBWkind(k) && !w) ? ' reps' : ''}. ${beat ? 'Ya la mejoraste esta semana.' : txt}</p></div>`;
}

// ---------- CUERPO ----------
let ciDay = null, moreMeas = false;
const ciK = () => ciDay || dayKey();
function viewBody() {
  const b = B(), k = ciK(), lg = b.logs[k] || {}, dr = drafts[k] || {}, val = f => dr[f] ?? lg[f] ?? '', goals = { kcal: b.kcal, prot: b.protein, steps: stepsTarget() };
  const inp = f => { const [l, u, , , , mode] = FIELDS[f]; return `<label class="field"><span>${l}${u ? ` (${u === '″' ? 'pulg' : u})` : ''}</span><input data-ci="${f}" inputmode="${mode}" value="${esc(val(f))}" placeholder="Sin registrar" autocomplete="off"></label>`; };
  const meals = lg.meals || [], weekLogs = Object.entries(b.logs).filter(([d]) => +mondayOf(parseDay(d)) === +mondayOf(new Date())).map(e => e[1]);
  const avg = f => { const v = weekLogs.filter(x => has(x[f])).map(x => num(x[f])); return v.length ? sum(v) / v.length : null; };
  const bar = f => { const v = lg[f], on = has(v), g = goals[f]; return `<div class="goalbar"><div class="row between"><span>${ico(FIELDS[f][2])} ${FIELDS[f][0]}</span><span>${on ? `<b>${fmtInt(v)}</b> / ${fmtInt(g)}${FIELDS[f][1] ? ' ' + FIELDS[f][1] : ''}` : '<span class="muted">Sin registrar</span>'}</span></div>${pbar(on ? num(v) / g * 100 : 0, f === 'kcal' && num(v) > g * 1.05 ? 'over' : '')}</div>`; };
  const meas = ['chest', 'arm', 'thigh', 'hip', 'neck', 'bf'], showM = moreMeas || meas.some(f => has(val(f))), due = waistDue();
  const rows = Object.entries(b.logs).sort((a, c) => c[0].localeCompare(a[0])).slice(0, 14).map(([d, v]) => `<li><button class="rowbtn" data-a="ciEdit" data-d="${d}"><span>${fmtDate(parseDay(d))}</span><span class="muted small">${Object.keys(FIELDS).filter(f => has(v[f])).slice(0, 4).map(f => f === 'waist' ? `cintura ${fmtF(f, v[f])}` : f === 'steps' ? `${fmtInt(v[f])} pasos` : fmtF(f, v[f])).join(' · ')}</span></button></li>`).join('');
  const w7 = avg7(Date.now());
  return `<h1>Cuerpo</h1>
    <div class="daynav"><button class="ibtn" data-a="ciMove" data-v="-1" aria-label="Día anterior">${ico('izq')}</button><label class="daypick"><b>${k === dayKey() ? 'Hoy' : fmtDate(parseDay(k))}</b><input type="date" id="ciDate" value="${k}" max="${dayKey()}" aria-label="Fecha del registro"></label><button class="ibtn" data-a="ciMove" data-v="1" ${k >= dayKey() ? 'disabled' : ''} aria-label="Día siguiente">${ico('der')}</button></div>
    <div class="card">${bar('prot')}${bar('kcal')}${bar('steps')}<button class="btn wide" data-a="meal" data-d="${k}">${ico('mas')} Registrar comida</button>
      ${meals.length ? `<ul class="exlist">${meals.map(m => `<li><button class="rowbtn" data-a="mealEdit" data-d="${k}" data-id="${esc(m.id)}"><span>${esc(m.name || 'Comida')}</span><span class="muted small">${[has(m.kcal) ? fmtInt(m.kcal) + ' kcal' : '', has(m.prot) ? fmtInt(m.prot) + ' g' : ''].filter(Boolean).join(' · ')}</span></button></li>`).join('')}</ul>` : ''}</div>
    <div class="card"><h3>Registro del día</h3><div class="grid2">${['w', 'steps', 'kcal', 'prot', 'waist'].map(inp).join('')}${showM ? meas.map(inp).join('') : ''}</div>
      ${showM ? '' : '<button class="link" data-a="moreMeas">Más medidas (pecho, brazo, muslo…)</button>'}
      <button class="btn primary big" data-a="ci">Guardar día</button><p class="small muted" id="ciNote">${Object.keys(dr).length ? 'Tienes cambios sin guardar en este día.' : meals.length ? 'Calorías y proteína son el total del día e incluyen tus comidas.' : 'Pésate 3–4 mañanas por semana: cuenta el promedio, no un solo día.'}</p></div>
    ${adviceHTML(bodyAdvice())}
    <h2>Esta semana</h2><div class="stats">${stat(w7 ? w7.avg.toFixed(1) + '<small> lb</small>' : '—', `Peso medio${w7 ? ` · ${plural(w7.n, 'pesaje', 'pesajes')}` : ''}`)}${stat(avg('prot') == null ? '—' : fmtInt(avg('prot')) + '<small> g</small>', 'Proteína media')}${stat(avg('kcal') == null ? '—' : fmtInt(avg('kcal')), 'Calorías medias')}${stat(avg('steps') == null ? '—' : fmtInt(avg('steps')), 'Pasos medios')}</div>
    <button class="card linkcard" data-a="tab" data-tab="progreso"><span>${ico('progreso')} Ver tendencia y proyección</span>${ico('der')}</button>
    <div class="sechead"><h2>Fotos</h2><span class="small ${due.photo ? 'warn' : 'muted'}">${due.photoTxt}</span></div>
    <div class="card" id="photoCard"><p class="small muted">Solo se guardan en este teléfono. Misma luz y misma distancia ayudan a comparar.</p>
      <div class="row wrap"><label class="btn">${ico('camara')} Agregar foto<input type="file" accept="image/*" id="photoIn" class="vh"></label><button class="btn" data-a="cmp" id="cmpBtn" disabled>Comparar fechas</button></div><div id="photoBox" class="tl"></div></div>
    <div class="sechead"><h2>Metas diarias</h2><button class="link" data-a="goalEdit">Editar</button></div>
    <div class="card"><div class="stats flat">${stat(fmtInt(b.kcal), 'Calorías')}${stat(fmtInt(b.protein) + ' g', 'Proteína')}${stat(fmtInt(b.fat) + ' g', 'Grasa')}${stat(fmtInt(carbsFor(b)) + ' g', 'Carbohidratos')}</div>
      <details><summary>Consejos del plan</summary><ul class="small muted tips"><li>Reparte la proteína en 4 comidas de ~40 g.</li><li>Más carbohidratos alrededor del entreno.</li><li>Alcohol y salsas también cuentan.</li><li>Pasos: subes 1,000 por semana desde ${fmtInt(b.stepsBase)} hasta ${fmtInt(b.stepsMax)}${b.stepsExtra ? ` (+${fmtInt(b.stepsExtra)} por ajuste)` : ''}.</li><li>Cintura: a la altura del ombligo, en ayunas, cada 2 semanas (${due.waistTxt.toLowerCase()}).</li></ul></details></div>
    ${rows ? `<h2>Últimos días</h2><div class="card"><ul class="exlist">${rows}</ul></div>` : ''}`;
}
const stat = (v, l, cls = '') => `<div class="stat ${cls}"><b>${v}</b><span>${l}</span></div>`;
function waistDue() {
  const b = B(), lw = Object.keys(b.logs).filter(d => num(b.logs[d].waist)).sort().pop(), f = l => { if (!l) return [true, 'Pendiente']; const d = addDays(parseDay(l), 14); return d <= new Date() ? [true, 'Toca hoy'] : [false, `Próxima: ${fmtShort(d)}`]; };
  const [w, wt] = f(lw), [p, pt] = f(b.lastPhoto); return { waist: w, waistTxt: wt, photo: p, photoTxt: pt };
}
function mealSheet(k, id) {
  const m = (B().logs[k]?.meals || []).find(x => x.id === id), names = [...new Map(Object.values(B().logs).flatMap(l => l.meals || []).filter(x => x.name).map(x => [keyOf(x.name), x])).values()].slice(-40);
  openSheet(`<h2>${m ? 'Editar comida' : 'Registrar comida'}</h2><p class="small muted">Se suma al total de ${k === dayKey() ? 'hoy' : fmtDate(parseDay(k))}.</p>
    <label class="field"><span>Nombre (opcional)</span><input id="mN" list="mL" value="${esc(m?.name || '')}" placeholder="Ej. Almuerzo" autocomplete="off"><datalist id="mL">${names.map(x => `<option value="${esc(x.name)}">`).join('')}</datalist></label>
    <div class="grid2"><label class="field"><span>Calorías</span><input id="mK" inputmode="numeric" value="${esc(m?.kcal ?? '')}"></label><label class="field"><span>Proteína (g)</span><input id="mP" inputmode="numeric" value="${esc(m?.prot ?? '')}"></label></div>
    <button class="btn primary big" id="mOk">Guardar comida</button>${m ? '<button class="btn wide danger" id="mDel">Eliminar comida</button>' : ''}`);
  $('mN').addEventListener('change', () => { const p = names.find(x => keyOf(x.name) === keyOf($('mN').value)); if (p && !$('mK').value && !$('mP').value) { $('mK').value = p.kcal ?? ''; $('mP').value = p.prot ?? ''; } }); // comida ya usada: rellena sus valores
  $('mOk').onclick = () => { const kc = $('mK').value.trim(), pr = $('mP').value.trim(), bad = (v, hi) => v !== '' && !(Number(v.replace(',', '.')) >= 0 && Number(v.replace(',', '.')) <= hi);
    if (kc === '' && pr === '') return toast('Escribe calorías o proteína.', true); if (bad(kc, 20000) || bad(pr, 1000)) return toast('Revisa los números.', true);
    const o = { id: m?.id || uid(), name: $('mN').value.trim() }; if (kc !== '') o.kcal = num(kc); if (pr !== '') o.prot = num(pr);
    if (putMeal(k, o)) { closeSheet(); toast(m ? 'Comida actualizada' : 'Comida sumada al día'); render(); } };
  if (m) $('mDel').onclick = () => { if (putMeal(k, m, true)) { closeSheet(); render(); toastAction('Comida eliminada', 'Deshacer', () => { putMeal(k, m); render(); }); } };
}
function goalSheet() {
  const b = B(), f = (id, l, v, m = 'numeric') => `<label class="field"><span>${l}</span><input id="${id}" inputmode="${m}" value="${v}"></label>`;
  openSheet(`<h2>Perfil y metas</h2><div class="grid2">${f('gStart', 'Peso inicial (lb)', b.start, 'decimal')}${f('gGoal', 'Peso meta (lb)', b.goal, 'decimal')}</div>
    <label class="field"><span>Fecha objetivo (opcional)</span><input type="date" id="gDate" value="${b.targetDate || ''}" min="${dayKey(addDays(new Date(), 1))}"></label><p class="small muted">Para mantener tu peso, usa el mismo número en inicial y meta.</p>
    <div class="grid2">${f('gKcal', 'Calorías / día', b.kcal)}${f('gProt', 'Proteína (g)', b.protein)}${f('gFat', 'Grasa (g)', b.fat)}${f('gSteps', 'Pasos al inicio', b.stepsBase)}${f('gStepsMax', 'Pasos máximo', b.stepsMax)}${f('gExtra', 'Pasos extra', b.stepsExtra)}</div>
    <button class="btn primary big" id="gOk">Guardar metas</button>`);
  $('gOk').onclick = () => {
    const v = id => num($(id).value), st = v('gStart') || b.start, go = v('gGoal') || b.goal; if (st < 40 || go < 40 || st > 1000 || go > 1000) return toast('Revisa el peso inicial y la meta.', true);
    if (go !== b.goal || st !== b.start) { b.goalSet = dayKey(); delete b.goalHit; }
    Object.assign(b, { start: st, goal: go, kcal: v('gKcal') || b.kcal, protein: v('gProt') || b.protein, fat: v('gFat') || b.fat, stepsBase: v('gSteps') || b.stepsBase, stepsMax: v('gStepsMax') || b.stepsMax, stepsExtra: v('gExtra'), targetDate: $('gDate').value || null });
    if (save()) { closeSheet(); toast('Metas guardadas'); render(); }
  };
}

// ---------- fotos ----------
const POSES = ['Frente', 'Lado', 'Espalda'];
function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { const k = Math.min(1, 1000 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', 0.82)); };
    img.onerror = rej; img.src = URL.createObjectURL(file);
  });
}
async function addPhotoSheet(file) {
  let data; try { data = await shrink(file); } catch { return toast('No se pudo abrir esa imagen.', true); }
  const guess = file.lastModified && file.lastModified < Date.now() ? dayKey(file.lastModified) : dayKey(); let pose = 'Frente';
  openSheet(`<h2>Nueva foto</h2><img class="prev" src="${data}" alt="Vista previa"><div class="seg" id="phPose">${POSES.map(p => `<button class="${p === pose ? 'on' : ''}" data-p="${p}">${p}</button>`).join('')}</div>
    <label class="field"><span>Fecha de la foto</span><input type="date" id="phDate" value="${guess}" max="${dayKey()}"></label><button class="btn primary big" id="phOk">Guardar foto</button>`);
  sheetDirty = true;
  $('phPose').onclick = e => { const x = e.target.closest('button'); if (!x) return; pose = x.dataset.p; [...$('phPose').children].forEach(c => c.classList.toggle('on', c === x)); };
  $('phOk').onclick = async () => { const date = $('phDate').value; if (!date || date > dayKey()) return toast('Elige la fecha de la foto.', true); $('phOk').disabled = true;
    try { await photoPut({ id: uid(), date, pose, data }); } catch { $('phOk').disabled = false; return toast('No se pudo guardar la foto. Revisa el espacio del teléfono.', true); }
    const b = B(); if (!b.lastPhoto || date > b.lastPhoto) b.lastPhoto = date; save(); closeSheet(); toast(`Foto de ${pose.toLowerCase()} guardada`); render(); };
}
let photoObs = null;
async function fillPhotos() {
  const box = $('photoBox'); if (!box) return; let all; try { all = await photoMeta(); } catch { box.innerHTML = '<p class="small warn">No se pudieron leer tus fotos ahora. No se borraron: cierra y vuelve a abrir la app.</p>'; return; }
  if (!box.isConnected) return; if (!all.length) { box.innerHTML = `<div class="empty">${ico('camara')}<p>Aún no hay fotos. La primera será tu punto de partida.</p></div>`; return; }
  $('cmpBtn').disabled = new Set(all.map(p => p.date)).size < 2; const dates = [...new Set(all.map(p => p.date))].reverse(); let mo = '';
  box.innerHTML = dates.map(d => { const m = d.slice(0, 7), h = m !== mo ? `<h4>${MONTHS_ES[+m.slice(5) - 1]} ${m.slice(0, 4)}</h4>` : ''; mo = m;
    return `${h}<div class="tlrow"><span class="small muted">${fmtShort(parseDay(d))}</span><div class="thumbs">${all.filter(p => p.date === d).map(p => `<button data-a="photoView" data-id="${esc(p.id)}" aria-label="${esc(p.pose)}, ${fmtDay(parseDay(d))}"><img data-pid="${esc(p.id)}" alt=""><small>${esc(p.pose)}</small></button>`).join('')}</div></div>`; }).join('');
  photoObs?.disconnect(); photoObs = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; photoObs.unobserve(e.target); await loadPhoto(e.target); }), { rootMargin: '200px' });
  box.querySelectorAll('img[data-pid]').forEach(i => photoObs.observe(i)); // cada imagen se lee solo cuando va a verse
}
async function loadPhoto(img) { try { const p = await photoGet(img.dataset.pid); if (p && img.isConnected) img.src = p.data; } catch {} }
async function photoView(id) {
  let p; try { p = await photoGet(id); } catch {} if (!p) return toast('No se pudo leer esa foto.', true);
  openSheet(`<div class="zoom" id="zoom"><img src="${p.data}" alt="${esc(p.pose)}"></div><p class="small muted">${esc(p.pose)} · ${fmtDay(parseDay(p.date))}. Toca la foto para ampliar.</p>
    <label class="field"><span>Fecha de la foto</span><input type="date" id="pvDate" value="${p.date}" max="${dayKey()}"></label><button class="btn wide danger" id="phDel">Eliminar foto</button>`, { cls: 'tall' });
  $('zoom').onclick = () => $('zoom').classList.toggle('in');
  $('pvDate').onchange = async e => { if (!e.target.value) return; try { await photoPut({ ...p, date: e.target.value }); sheetDirty = false; toast('Fecha actualizada'); fillPhotos(); } catch { toast('No se pudo cambiar la fecha.', true); } };
  $('phDel').onclick = async () => { if (!(await ask('¿Eliminar esta foto?', 'Se borra de este teléfono y no se puede recuperar.', 'Eliminar', true))) return; try { await photoDel(id); closeSheet(); render(); } catch { toast('No se pudo eliminar.', true); } };
}
let cmp = null;
async function compareSheet() {
  let all; try { all = await photoMeta(); } catch { return toast('No se pudieron leer tus fotos.', true); }
  const dates = [...new Set(all.map(p => p.date))]; if (dates.length < 2) return toast('Necesitas fotos de dos fechas distintas. Agrégalas en Cuerpo.', true);
  const pose = POSES.find(p => new Set(all.filter(x => x.pose === p).map(x => x.date)).size > 1) || all[all.length - 1].pose;
  cmp = { all, pose, mode: 'side', a: null, b: null }; cmpDates('first');
  openSheet(`<h2>Comparar fotos</h2><div id="cmpBody"></div>`, { cls: 'tall' }); paintCmp();
}
const cmpOpts = () => [...new Set(cmp.all.filter(p => p.pose === cmp.pose).map(p => p.date))];
function cmpDates(how) {
  const d = cmpOpts(); if (!d.length) { cmp.a = cmp.b = null; return; } cmp.b = d[d.length - 1];
  if (how === 'month') { const t = parseDay(cmp.b); t.setMonth(t.getMonth() - 1); const c = d.filter(x => x !== cmp.b); cmp.a = c.length ? c.reduce((m, x) => Math.abs(parseDay(x) - t) < Math.abs(parseDay(m) - t) ? x : m) : cmp.b; } else cmp.a = d[0];
}
async function paintCmp() {
  const el = $('cmpBody'); if (!el) return; const d = cmpOpts(), sel = (id, v) => `<select id="${id}" aria-label="${id === 'cmpA' ? 'Primera fecha' : 'Segunda fecha'}">${d.map(x => `<option value="${x}" ${x === v ? 'selected' : ''}>${fmtDay(parseDay(x))}</option>`).join('')}</select>`;
  const id = x => cmp.all.filter(p => p.pose === cmp.pose && p.date === x).pop()?.id; let A, Bb; try { [A, Bb] = await Promise.all([photoGet(id(cmp.a)), photoGet(id(cmp.b))]); } catch {}
  const seg = (o, on, k) => `<div class="seg">${o.map(([v, l]) => `<button class="${v === on ? 'on' : ''}" data-a="cmpSet" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`, days = cmp.a ? daysBetween(parseDay(cmp.a), parseDay(cmp.b)) : 0;
  el.innerHTML = seg(POSES.map(p => [p, p]), cmp.pose, 'pose') + (d.length < 2 ? `<div class="empty">${ico('camara')}<p>Solo hay ${d.length ? 'una fecha' : 'cero fechas'} con foto de ${cmp.pose.toLowerCase()}.</p></div>` : `
    <div class="row wrap"><button class="btn sm" data-a="cmpSet" data-k="how" data-v="first">Primera y última</button><button class="btn sm" data-a="cmpSet" data-k="how" data-v="month">Un mes antes</button></div>
    <div class="grid2">${sel('cmpA', cmp.a)}${sel('cmpB', cmp.b)}</div>
    ${!A || !Bb ? '<p class="warn small">No se pudieron leer las fotos.</p>' : cmp.mode === 'side' ? `<div class="grid2 side"><figure><img src="${A.data}" alt="Antes"><figcaption>${fmtShort(parseDay(cmp.a))}</figcaption></figure><figure><img src="${Bb.data}" alt="Después"><figcaption>${fmtShort(parseDay(cmp.b))}</figcaption></figure></div>`
      : `<div class="ba" id="ba" style="--x:50%"><img src="${Bb.data}" alt="Después"><img class="top1" src="${A.data}" alt="Antes"><i></i><input type="range" min="0" max="100" value="50" id="baR" aria-label="Deslizador antes y después"></div>`}
    <p class="small muted center">${plural(Math.abs(days), 'día', 'días')} de diferencia</p>${seg([['side', 'Lado a lado'], ['slide', 'Deslizador']], cmp.mode, 'mode')}`);
}

// ---------- eventos ----------
function bodyClick(A, el) {
  const b = B(), d = el.dataset;
  switch (A) {
    case 'quick': quickSheet(d.f); return true;
    case 'meal': mealSheet(d.d); return true;
    case 'mealEdit': mealSheet(d.d, d.id); return true;
    case 'moreMeas': moreMeas = true; render(); return true;
    case 'ci': {
      const k = ciK(), f = {}; document.querySelectorAll('[data-ci]').forEach(i => { f[i.dataset.ci] = i.value; });
      const e = saveLog(k, f); if (e) { toast(e, true); return true; } delete drafts[k]; keepDrafts(); toast('Día guardado'); render(); return true; }
    case 'ciEdit': ciDay = d.d; render(); scrollTo({ top: 0, behavior: motionOK() ? 'smooth' : 'auto' }); return true;
    case 'ciMove': { const n = dayKey(addDays(parseDay(ciK()), +d.v)); if (n <= dayKey()) { ciDay = n === dayKey() ? null : n; render(); } return true; }
    case 'goalEdit': goalSheet(); return true;
    case 'adv': { const v = num(d.v), o = [b.kcal, b.stepsExtra, b.lastAdjust]; if (d.k === 'kcal') b.kcal += v; else b.stepsExtra += v; b.lastAdjust = +mondayOf(new Date()); if (!save()) return true; render();
      toastAction(d.k === 'kcal' ? `Meta: ${fmtInt(b.kcal)} kcal al día` : `+${fmtInt(v)} pasos sobre la meta`, 'Deshacer', () => { [b.kcal, b.stepsExtra, b.lastAdjust] = o; save(); render(); }); return true; }
    case 'photoView': photoView(d.id); return true;
    case 'cmp': compareSheet(); return true;
    case 'cmpSet': if (d.k === 'how') cmpDates(d.v); else { cmp[d.k] = d.v; if (d.k === 'pose') cmpDates('first'); } paintCmp(); return true;
  }
  return false;
}
function bodyChange(t) {
  if (t.id === 'ciDate') { const v = t.value; ciDay = v && v < dayKey() ? v : null; render(); return true; }
  if (t.id === 'challengeSel') { B().challenge = { week: +mondayOf(new Date()), key: t.value }; save(); render(); return true; }
  if (t.id === 'photoIn' && t.files[0]) { addPhotoSheet(t.files[0]); t.value = ''; return true; }
  if (t.id === 'cmpA' || t.id === 'cmpB') { cmp[t.id === 'cmpA' ? 'a' : 'b'] = t.value; paintCmp(); return true; }
  return false;
}
function bodyInput(t) {
  if (t.dataset.ci) { const k = ciK(), d = drafts[k] ||= {}, cur = String((B().logs[k] || {})[t.dataset.ci] ?? ''); if (t.value === cur) delete d[t.dataset.ci]; else d[t.dataset.ci] = t.value; if (!Object.keys(d).length) delete drafts[k]; keepDrafts(); const n = $('ciNote'); if (n && drafts[k]) n.textContent = 'Tienes cambios sin guardar en este día.'; return true; }
  if (t.id === 'baR') { $('ba').style.setProperty('--x', t.value + '%'); return true; }
  return false;
}
