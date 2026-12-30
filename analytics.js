'use strict';
/* Beast — cálculos: historial, progresión, récords, consistencia, tendencia de peso, estadísticas e hitos.
   Todo sale de datos registrados; si no alcanzan, la función devuelve null o "insuficiente". */

// ---------- historial por ejercicio ----------
/* más reciente primero. gym: nombre del gimnasio si no era el habitual */
function historyFor(key, sessions = S.sessions) {
  const out = [];
  for (let i = sessions.length - 1; i >= 0; i--) {
    const s = sessions[i];
    for (const e of s.exercises) if (e.key === key && e.sets.length) out.push({ date: s.end || s.start, sid: s.id, sets: e.sets, kind: kindOfEntry(e), gym: s.gym || '', bw: !!e.bw, name: e.name });
  }
  return out.sort((a, b) => b.date - a.date);
}
const MACHINELIKE = ['machine', 'cable', 'smith'];
/* solo registros equivalentes: mismo tipo de resistencia y unidad; en máquinas y poleas, además, el mismo gimnasio */
function comparable(key, k, gym = '', sessions) {
  const mach = MACHINELIKE.includes(k.equip);
  return historyFor(key, sessions).filter(h => sameKind(h.kind, k) && (!mach || h.gym === gym));
}
const topWeight = sets => Math.max(0, ...sets.map(s => num(s.w)));
/* carga de trabajo: la más alta; en asistidos, la de menor asistencia */
const workLoad = (sets, k) => k.res === 'assisted' ? Math.min(...sets.map(s => num(s.w))) : topWeight(sets);
function setScore(s, k) {
  const w = num(s.w), r = num(s.r);
  if (k.res === 'assisted') return 1000 - w + r * 0.01;
  if (isBWkind(k)) return k.unit === 'reps' ? e1rm((typeof B === 'function' && B().start || 180) + w, r) : w * 10 + r;
  if (k.res === 'none') return r;
  return k.unit === 'reps' ? e1rm(w, r) : w * 1000 + r;
}
function bestSet(sets, k) {
  if (typeof k !== 'object') k = { res: k ? 'bodyweight' : 'external', unit: 'reps' };
  let b = null; for (const s of sets) if (!b || setScore(s, k) > setScore(b, k)) b = s;
  return b;
}

/*
  Doble progresión con rango (ej. 8–12): con el mismo peso buscas +1 rep por serie; cuando todas llegan al tope, sube la carga
  y vuelves al mínimo; dos sesiones por debajo del mínimo, baja ~10%. Asistidos: "subir" es quitar asistencia.
  Peso corporal: progresa en reps y luego en lastre. Por tiempo: progresa en segundos.
*/
function suggest(cfg, b = curBlock(), gym = S.active?.gym || '') {
  const k = kindOf(cfg, b), n = cfg.sets, lo = cfg.repMin, hi = cfg.repMax, inc = cfg.inc || 5, U = unitLong(k) + sideTxt(k), one = k.unit === 'seconds' ? 5 : 1;
  const h = comparable(keyOf(exName(cfg, b)), k, gym), base = Array(n).fill(lo), F = !!cfg.failure, range = lo === hi ? `${lo}` : `${lo}–${hi}`;
  const goal = k.res === 'assisted' ? `quitar ${fmtW(inc)} lb de asistencia` : isBWkind(k) ? 'progresar' : k.res === 'none' ? 'hacerlo más difícil' : `subir ${fmtW(inc)} lb`;
  const rule = `Completa las ${n} series con ${hi} ${U} para ${goal} la próxima sesión.`;
  const mk = (w, reps, type, short, msg) => ({ w, reps, type, short, msg });
  if (!h.length) {
    if (isBWkind(k) && k.res !== 'weighted_bodyweight' || k.res === 'none') return mk(0, base, 'new', `Haz ${range} ${U}`, `Primera vez: haz ${range} ${U} con buena técnica${F ? ', hasta el fallo' : ''}. ${rule}`);
    if (cfg.startW != null && k.res === 'external') return mk(cfg.startW, base, 'new', `Arranca con ${fmtW(cfg.startW)} lb`, `Carga de arranque: ${fmtW(cfg.startW)} lb. ${rule}`);
    const what = k.res === 'assisted' ? 'una asistencia' : k.res === 'weighted_bodyweight' ? 'un lastre' : 'un peso';
    return mk(null, base, 'new', `Elige ${what}`, `Primera vez${gym ? ' en este gimnasio' : ''}: elige ${what} con ${k.res === 'assisted' ? 'la' : 'el'} que ${F ? `llegues al fallo ${lo === hi ? `en ${lo}` : `entre ${lo} y ${hi}`} ${U}` : `hagas ${range} ${U} dejando 1–2 en reserva`}. ${rule}`);
  }
  const top = workLoad(h[0].sets, k), at = h[0].sets.filter(s => num(s.w) === top), reps = at.map(s => num(s.r)), list = reps.join('/'), L = fmtLoad(top, k);
  if (at.length >= n && reps.every(r => r >= hi)) {
    const rir = at[at.length - 1].rir, jump = rir != null && rir >= 3 ? inc * 2 : inc;
    if (k.res === 'assisted') { const w = Math.max(0, top - jump);
      return mk(w, base, 'up', top ? `Baja la asistencia a ${fmtW(w)} lb` : 'Prueba sin asistencia', top ? `Completaste ${list} con ${fmtW(top)} lb de asistencia. Quita ayuda: ${fmtW(w)} lb.` : `Completaste ${list} sin asistencia. Ya puedes hacer la versión libre.`); }
    if (k.res === 'external') return mk(top + jump, base, 'up', `Sube a ${fmtW(top + jump)} lb`, `La última vez completaste las ${n} series con ${hi} ${U} (${list}). Sube a ${fmtW(top + jump)} lb y vuelve a ${lo}.`);
    if (k.unit === 'seconds' || k.res === 'none') return mk(top, Array(n).fill(hi + one), 'up', `Supera ${hi} ${U}`, `Completaste ${list}. Aguanta más o usa una variante más difícil.`);
    return mk(top, Array(n).fill(hi), 'up', 'Agrega lastre o dificultad', `¡Lo dominaste! Hiciste ${list} (${L}). Agrega ${fmtW(inc)} lb de lastre o usa una variante más difícil.`);
  }
  if (reps.some(r => r < lo)) {
    const p = h[1];
    if (p && k.res !== 'none' && !isBWkind(k) && workLoad(p.sets, k) === top && p.sets.some(s => num(s.w) === top && num(s.r) < lo)) {
      const w = k.res === 'assisted' ? top + inc : Math.max(inc, roundTo(top * 0.9, inc));
      return mk(w, base, 'down', k.res === 'assisted' ? `Sube la asistencia a ${fmtW(w)} lb` : `Baja a ${fmtW(w)} lb`, `Dos sesiones sin llegar a ${lo} ${U}. Usa ${fmtLoad(w, k)} y vuelve a construir.`);
    }
    return mk(top, base, 'hold', `Llega a ${lo}+ ${U} en todas`, `Mismo nivel (${L}): la última vez hiciste ${list} y alguna serie quedó por debajo de ${lo}.`);
  }
  const target = Array.from({ length: n }, (_, i) => Math.min(hi, (reps[i] ?? reps[reps.length - 1]) + one));
  return mk(top, target, 'reps', `Busca +${one} ${k.unit === 'seconds' ? 's' : 'rep'} por serie`, `Mismo nivel (${L}): la última vez hiciste ${list}${at.length < n ? ` en ${at.length} de ${n} series` : ''}. ${rule}`);
}
function lastSummary(key, k, gym = '') {
  const c = comparable(key, k, gym), h = c[0] || historyFor(key)[0]; if (!h) return '';
  const hk = h.kind, same = h.sets.every(s => num(s.w) === num(h.sets[0].w)), u = hk.unit === 'reps' ? '' : ' ' + unitShort(hk);
  const load = isBWkind(hk) ? (num(h.sets[0].w) ? `+${fmtW(num(h.sets[0].w))} lb × ` : '') : hk.res === 'none' ? '' : `${fmtW(num(h.sets[0].w))} lb${hk.res === 'assisted' ? ' asist.' : ''} × `;
  return `Última vez ${same ? load + h.sets.map(s => num(s.r)).join(', ') + u : h.sets.map(s => fmtSet(s, hk)).join(', ')}${c[0] ? '' : ' (otro registro)'}`;
}

// ---------- récords ----------
/* compara una serie con el historial equivalente anterior. Devuelve qué mejoró exactamente, o null */
function recordOf(set, k, prev) {
  if (!prev.length) return null;
  const w = num(set.w), r = num(set.r), all = prev.flatMap(h => h.sets), U = unitLong(k);
  if (!r) return null;
  if (k.res !== 'none' && !(isBWkind(k) && !w)) {
    if (k.res === 'assisted') { const best = Math.min(...all.map(s => num(s.w)));
      if (w < best) return { type: 'w', from: best, to: w, unit: 'lb', label: 'Menor asistencia', delta: `${fmtW(best - w)} lb menos de asistencia` }; }
    else { const best = Math.max(...all.map(s => num(s.w)));
      if (w > best && (best > 0 || isBWkind(k))) return { type: 'w', from: best, to: w, unit: 'lb', label: isBWkind(k) ? 'Mayor lastre' : 'Peso más alto', delta: `+${fmtW(w - best)} lb desde tu mejor marca anterior` }; }
  }
  const same = all.filter(s => num(s.w) === w); if (!same.length) return null;
  const at = all.filter(s => k.res === 'assisted' ? num(s.w) <= w : num(s.w) >= w), best = Math.max(...at.map(s => num(s.r)));
  if (r > best) return { type: 'r', from: best, to: r, unit: U, label: k.res === 'none' || isBWkind(k) && !w ? `Más ${U}` : `Más ${U} con ${fmtLoad(w, k)}`, delta: `+${r - best} ${r - best === 1 && U === 'reps' ? 'rep' : U} al mismo nivel` };
  return null;
}
/* récords de una sesión contra todo lo anterior a ella (uno por ejercicio: el más importante) */
let recCache = new Map(), recN = -1;
function sessionRecords(s) {
  const sig = S.sessions.length + ':' + (S.sessions[S.sessions.length - 1]?.id || '');
  if (sig !== recN) { recCache = new Map(); recN = sig; }
  if (recCache.has(s.id)) return recCache.get(s.id);
  const out = [], before = S.sessions.filter(x => x.id !== s.id && (x.end || x.start) < (s.end || s.start));
  for (const e of s.exercises) {
    const k = { ...kindOfEntry(e), equip: e.equip || classify(e.name).equip }, prev = comparable(e.key, k, s.gym || '', before);
    let best = null;
    for (const st of e.sets) { const r = recordOf(st, k, prev); if (r && (!best || best.type === 'r' && r.type === 'w' || r.type === best.type && Math.abs(r.to - r.from) > Math.abs(best.to - best.from))) best = { ...r, name: e.name, key: e.key, set: st, kind: k }; }
    if (best) out.push(best);
  }
  recCache.set(s.id, out); return out;
}
function sessionStats(s) {
  let sets = 0, vol = 0;
  for (const e of s.exercises) { const k = kindOfEntry(e); sets += e.sets.length;
    if (k.res === 'external' && k.unit === 'reps') for (const x of e.sets) vol += num(x.w) * num(x.r); } // solo carga externa
  return { sets, vol, mins: s.mins ?? Math.round(((s.end || Date.now()) - s.start) / 60000) };
}

// ---------- períodos ----------
const PERIODS = { d7: '7 días', w4: '4 sem', w12: '12 sem', year: 'año', m12: '12 meses', all: 'Todo', custom: 'Rango' };
let period = 'w4', customR = null;
function firstData() {
  const a = S.sessions.map(s => s.start), l = Object.keys(B().logs).sort()[0]; if (l) a.push(+parseDay(l));
  return a.length ? Math.min(...a) : Date.now();
}
function periodRange(p = period) {
  const now = new Date(), end = new Date(now); end.setHours(23, 59, 59, 999); const t = startOfDay(now);
  if (p === 'custom' && customR) { const e = parseDay(customR[1]); e.setHours(23, 59, 59, 999); return { from: parseDay(customR[0]), to: e, label: `${fmtShort(customR[0] + 'T00:00:00')} – ${fmtShort(customR[1] + 'T00:00:00')}` }; }
  if (p === 'd7') return { from: addDays(t, -6), to: end, label: 'en 7 días' };
  if (p === 'w12') return { from: addDays(t, -83), to: end, label: 'en 12 semanas' };
  if (p === 'year') return { from: new Date(now.getFullYear(), 0, 1), to: end, label: 'desde enero' };
  if (p === 'm12') { const f = new Date(t); f.setFullYear(f.getFullYear() - 1); f.setDate(f.getDate() + 1); return { from: f, to: end, label: 'en 12 meses' }; }
  if (p === 'all') return { from: startOfDay(firstData()), to: end, label: 'desde el inicio' };
  return { from: addDays(t, -27), to: end, label: 'en 4 semanas' };
}
const inR = (t, r) => t >= +r.from && t <= +r.to;
const sesIn = r => S.sessions.filter(s => inR(s.start, r));
function prevRange(r) { const n = daysBetween(r.from, r.to) + 1; const to = new Date(+startOfDay(r.from) - 1); return { from: addDays(startOfDay(r.from), -n), to }; }

// ---------- peso corporal ----------
const weighIns = () => Object.entries(B().logs).filter(e => num(e[1].w) > 0).sort((a, b) => a[0].localeCompare(b[0])).map(([d, v]) => ({ d, t: +parseDay(d), w: num(v.w) }));
/* media móvil: pesajes de los 7 días que terminan en t */
function avg7(t, all = weighIns()) {
  const b = +startOfDay(t), a = +addDays(b, -6), v = all.filter(x => x.t >= a && x.t <= b);
  return v.length ? { avg: sum(v.map(x => x.w)) / v.length, n: v.length } : null;
}
function weeklyWeights() { // ascendente: [{mon, avg, n}]
  const m = new Map();
  for (const x of weighIns()) { const mon = +mondayOf(x.t), e = m.get(mon) || { mon, sum: 0, n: 0 }; e.sum += x.w; e.n++; m.set(mon, e); }
  return [...m.values()].sort((a, b) => a.mon - b.mon).map(e => ({ mon: e.mon, avg: e.sum / e.n, n: e.n }));
}
function linreg(p) {
  const n = p.length, mx = sum(p.map(q => q.x)) / n, my = sum(p.map(q => q.y)) / n, d = sum(p.map(q => (q.x - mx) ** 2));
  const m = d ? sum(p.map(q => (q.x - mx) * (q.y - my))) / d : 0; return { m, at: x => my + m * (x - mx) };
}
const goalMode = b => Math.abs(b.goal - b.start) < 0.05 ? 'keep' : b.goal < b.start ? 'lose' : 'gain';
/* tendencia: 4 semanas completas y consecutivas, con ≥3 pesajes cada una, y la última recién cerrada */
function weightTrend(now = Date.now()) {
  const mon = mondayOf(now), ww = new Map(weeklyWeights().map(w => [w.mon, w])), pts = [];
  let end = addDays(mon, -7); // última semana cerrada (se admite que falte la más reciente)
  if (!(ww.get(+end)?.n >= 3)) end = addDays(end, -7);
  for (let i = 3; i >= 0; i--) { const m = +addDays(end, -7 * i), w = ww.get(m); if (!w || w.n < 3) return { ok: false, have: [...ww.values()].filter(x => x.n >= 3 && x.mon < +mon).length }; pts.push({ x: m, y: w.avg }); }
  const r = linreg(pts.map((p, i) => ({ x: i, y: p.y })));
  return { ok: true, perWeek: r.m, pts, line: pts.map((p, i) => ({ x: +addDays(p.x, 3), y: r.at(i) })), last: pts[3].y };
}
function projection(now = Date.now()) {
  const b = B(), mode = goalMode(b), a = avg7(now) || null, ww = weeklyWeights(), cur = a ? a.avg : ww.length ? ww[ww.length - 1].avg : null;
  const out = { mode, cur, rate: null, need: null, eta: null, diff: null, target: b.targetDate || null };
  const st = (state, tone, why) => ({ ...out, state, tone, why });
  if (cur == null) return st('Datos insuficientes', 'mute', 'Registra tu peso para ver tu avance.');
  const dir = mode === 'gain' ? 1 : -1, left = (b.goal - cur) * dir; // libras que faltan en la dirección de la meta
  if (out.target && mode !== 'keep' && left > 0) { const wk = (parseDay(out.target) - startOfDay(now)) / DAY / 7; if (wk > 0) out.need = left / wk * dir; }
  const tr = weightTrend(now); if (tr.ok) { out.rate = tr.perWeek; out.trend = tr; }
  if (mode !== 'keep' && left <= 0 && a && a.n >= 3) return st('Meta alcanzada', 'good', `Tu media de 7 días ya está en ${fmtW(b.goal)} lb o mejor.`);
  if (!tr.ok) return st('Datos insuficientes', 'mute', `La proyección necesita 4 semanas seguidas con 3 o más pesajes. Tienes ${plural(tr.have, 'semana válida', 'semanas válidas')}.`);
  if (mode === 'keep') return Math.abs(tr.perWeek) <= 0.35 ? st('Manteniendo', 'good', 'Tu peso se mantiene estable.') : st('Fuera de mantenimiento', 'warn', `Tu peso cambia ${tr.perWeek > 0 ? '+' : '−'}${Math.abs(tr.perWeek).toFixed(1)} lb por semana.`);
  if (b.goalSet && daysBetween(parseDay(b.goalSet), now) < 14) return st('Datos insuficientes', 'mute', 'Cambiaste tu meta hace menos de dos semanas.');
  if (tr.perWeek * dir < 0.1) return st('Ritmo insuficiente', 'warn', tr.perWeek * dir < -0.1 ? 'Tu tendencia va en dirección contraria a la meta.' : 'Tu peso está casi estable; con este ritmo no hay una fecha estimada.');
  const weeks = left / (tr.perWeek * dir); if (weeks > 104) return st('Ritmo insuficiente', 'warn', 'Con este ritmo tomaría más de dos años.');
  out.eta = +addDays(startOfDay(now), Math.round(weeks * 7));
  if (!out.target) return st('En camino', 'good', 'Estimación con tus últimas 4 semanas. Agrega una fecha objetivo para compararla.');
  out.diff = daysBetween(out.eta, parseDay(out.target)); // días de ventaja (+) o atraso (−)
  if (out.diff > 10) return st('Por delante del objetivo', 'good', `Llegarías unos ${out.diff} días antes.`);
  if (out.diff >= -4) return st('En camino', 'good', out.diff >= 0 ? 'Llegarías a tiempo.' : 'Llegarías casi a tiempo.');
  return st('Ritmo insuficiente', 'warn', `Llegarías unos ${-out.diff} días después de tu fecha.`);
}

// ---------- consistencia ----------
let dayIdx = null, dayIdxSig = '';
function sessionsByDay() {
  const sig = S.sessions.length + ':' + S.sessions[S.sessions.length - 1]?.id + ':' + S.sessions[0]?.id;
  if (dayIdx && sig === dayIdxSig) return dayIdx;
  dayIdx = new Map(); dayIdxSig = sig;
  for (const s of S.sessions) { const k = dayKey(s.start); (dayIdx.get(k) || dayIdx.set(k, []).get(k)).push(s); }
  return dayIdx;
}
const planAt = k => { let p = null; for (const x of S.plans) if (x.from <= k) p = x; else break; return p; };
const isCardio = s => s.kind === 'cardio';
function dayInfo(k) {
  const ss = sessionsByDay().get(k) || [], p = planAt(k), wd = parseDay(k).getDay(), today = dayKey();
  const str = ss.some(s => !isCardio(s)), car = ss.some(isCardio), fixed = p && (p.wd.length || p.cd.length), started = p && (!p.start || p.start <= k);
  const planned = !fixed ? null : started && (p.wd.includes(wd) ? 'str' : p.cd.includes(wd) ? 'car' : false);
  return { key: k, sessions: ss, str, car, partial: ss.some(s => s.partial) && !ss.some(s => !isCardio(s) && !s.partial), counts: ss.some(s => !s.daily), planned,
    today: k === today, future: k > today, rest: fixed && started && planned === false && !ss.length, missed: !!planned && k < today && !ss.length };
}
/* semana de lunes a domingo; un día con dos entrenos cuenta una vez */
function weekInfo(mon) {
  mon = mondayOf(mon); const days = Array.from({ length: 7 }, (_, i) => dayInfo(dayKey(addDays(mon, i)))), endK = days[6].key;
  const firstPlan = S.plans[0], known = !!firstPlan && firstPlan.from <= endK, p = known ? planAt(endK) || firstPlan : null;
  const done = days.filter(d => d.counts).length, goal = p && p.goal || null;
  return { mon: +mon, days, done, goal, known, met: !!goal && done >= goal, pct: goal ? Math.min(100, done / goal * 100) : null, current: +mon === +mondayOf(new Date()),
    whole: known && firstPlan.from <= days[0].key };
}
function streaks() {
  const out = { cur: 0, best: 0, bestEnd: null }; if (!S.plans.length) return out;
  let run = 0; const cm = +mondayOf(new Date());
  for (let m = mondayOf(parseDay(S.plans[0].from)); +m <= cm; m = addDays(m, 7)) { const w = weekInfo(m);
    if (w.met) { run++; if (run > out.best) { out.best = run; out.bestEnd = +m; } } else if (+m < cm) run = 0; // la semana en curso aún no rompe la racha
    out.cur = run; }
  return out;
}
function consistency(r) {
  const ss = sesIn(r), days = new Set(ss.map(s => dayKey(s.start))), n = daysBetween(r.from, r.to) + 1;
  const from = Math.max(+startOfDay(r.from), S.sessions.length ? +startOfDay(Math.min(...S.sessions.map(s => s.start))) : +r.from), wks = Math.max(1, (daysBetween(from, r.to) + 1) / 7);
  let done = 0, goal = 0, weeks = 0;
  for (let m = mondayOf(r.from); m <= r.to; m = addDays(m, 7)) { if (m < startOfDay(r.from) && n > 7) continue; const w = weekInfo(m); if (!w.goal || !w.whole || w.current && !w.met) continue; done += Math.min(w.done, w.goal); goal += w.goal; weeks++; }
  return { n: ss.length, str: ss.filter(s => !isCardio(s)).length, car: ss.filter(isCardio).length, part: ss.filter(s => s.partial).length, days: days.size,
    mins: sum(ss.map(s => sessionStats(s).mins)), perWeek: ss.filter(s => !s.daily).length / wks, pct: goal ? done / goal * 100 : null, done, goal, weeks };
}

// ---------- fuerza ----------
function allExerciseKeys(sessions = S.sessions) {
  const m = new Map();
  for (const s of sessions) for (const e of s.exercises) if (e.sets.length) m.set(e.key, { name: e.name, n: (m.get(e.key)?.n || 0) + 1 });
  return [...m.entries()].map(([k, v]) => [k, v.name, v.n]).sort((a, b) => a[1].localeCompare(b[1], 'es'));
}
/* tipo dominante de un ejercicio: el de su registro más reciente */
function kindForKey(key) { const h = historyFor(key)[0]; return h ? { ...classify(h.name), ...h.kind, gym: h.gym } : null; }
const cmpHist = (key, k) => comparable(key, k, k.gym || '');
/* misma carga, más repeticiones: primera vez con esa carga en el período contra la más reciente */
function sameLoad(key, r) {
  const k = kindForKey(key); if (!k || k.unit === 'distance') return null;
  const h = cmpHist(key, k).filter(x => inR(x.date, r)).reverse(); let best = null;
  const loads = new Set(h.flatMap(x => x.sets.map(s => num(s.w))));
  for (const w of loads) {
    const at = h.map(x => { const s = x.sets.filter(q => num(q.w) === w).sort((a, b) => num(b.r) - num(a.r))[0]; return s && { date: x.date, r: num(s.r), rir: s.rir }; }).filter(Boolean);
    if (at.length < 2) continue; const a = at[0], z = at[at.length - 1], d = z.r - a.r;
    const harder = a.rir != null && z.rir != null && z.rir < a.rir; // más esfuerzo que antes: se avisa
    if (!best || d > best.d || d === best.d && w > best.w) best = { key, w, a, z, d, k, harder };
  }
  return best;
}
/* cambio entre la primera y la última sesión equivalente del período */
function improvement(key, r) {
  const k = kindForKey(key); if (!k) return null;
  const h = cmpHist(key, k).filter(x => inR(x.date, r)); if (h.length < 2) return null;
  const f = bestSet(h[h.length - 1].sets, k), l = bestSet(h[0].sets, k), fw = num(f.w), lw = num(l.w), fr = num(f.r), lr = num(l.r), U = unitLong(k);
  const o = { key, name: h[0].name, k, from: h[h.length - 1].date, to: h[0].date };
  if (k.res === 'assisted') { if (fw !== lw) { const g = fw - lw; return { ...o, a: `${fmtW(fw)} lb de asistencia`, b: `${fmtW(lw)} lb`, txt: `${fmtW(Math.abs(g))} lb ${g > 0 ? 'menos' : 'más'} de asistencia`, score: g / Math.max(fw, 1), up: g > 0 }; } }
  else if (k.res === 'external' && k.unit === 'reps') {
    const p = (e1rm(lw, lr) / Math.max(1, e1rm(fw, fr)) - 1) * 100;
    if (fw === lw) return lr === fr ? null : { ...o, a: `${fmtW(fw)} lb × ${fr}`, b: `${fmtW(lw)} lb × ${lr}`, txt: `${lr > fr ? '+' : '−'}${Math.abs(lr - fr)} reps`, score: p / 100, up: lr > fr };
    const same = lr >= fr, wp = (lw / Math.max(1, fw) - 1) * 100; // solo se habla de % de peso si las reps no bajaron
    return { ...o, a: `${fmtW(fw)} lb × ${fr}`, b: `${fmtW(lw)} lb × ${lr}`, txt: same && wp > 0 ? `+${wp.toFixed(1)}%` : `${p >= 0 ? '+' : '−'}${Math.abs(p).toFixed(1)}% 1RM est.`, score: (same && wp > 0 ? wp : p) / 100, up: p > 0 };
  } else if (isBWkind(k) && fw !== lw) return { ...o, a: fmtSet(f, k), b: fmtSet(l, k), txt: `${lw > fw ? '+' : '−'}${fmtW(Math.abs(lw - fw))} lb de lastre`, score: (lw - fw) / 100, up: lw > fw };
  if (lr === fr) return null;
  return { ...o, a: `${fr} ${U}`, b: `${lr} ${U}`, txt: `${lr > fr ? '+' : '−'}${Math.abs(lr - fr)} ${U}`, score: (lr - fr) / Math.max(1, fr) * 0.5, up: lr > fr };
}
const topImprovements = (r, n = 5) => allExerciseKeys(sesIn(r)).map(([k]) => improvement(k, r)).filter(x => x && x.up && x.score > 0.004).sort((a, b) => b.score - a.score).slice(0, n);
function basicKeys() {
  const s = new Map();
  for (const d of S.days) for (const c of d.exercises) if (c.basic) s.set(keyOf(exName(c)), exName(c));
  return [...s.entries()];
}
function favKeys() { // favoritos → básicos → más frecuentes
  const have = new Map(allExerciseKeys().map(([k, n, c]) => [k, c])), f = S.settings.favs.filter(k => have.has(k));
  if (f.length) return f;
  const b = basicKeys().map(x => x[0]).filter(k => have.has(k));
  return b.length ? b.slice(0, 3) : [...have.entries()].sort((a, b2) => b2[1] - a[1]).slice(0, 3).map(x => x[0]);
}

// ---------- músculos ----------
function muscleCounts(r) {
  const out = {}; for (const m of Object.keys(MUSCLES)) out[m] = { d: 0, s: 0, days: new Set(), ex: new Map() };
  out.unknown = 0;
  for (const s of sesIn(r)) for (const e of s.exercises) {
    const m = musclesOf(e), n = e.sets.length; if (!m.primary) { out.unknown += n; continue; }
    const add = (id, f) => { const o = out[id]; if (!o) return; o[f] += n; o.days.add(dayKey(s.start)); const q = o.ex.get(e.name) || { d: 0, s: 0 }; q[f] += n; o.ex.set(e.name, q); };
    add(m.primary, 'd'); m.secondary.forEach(x => add(x, 's'));
  }
  return out;
}

// ---------- Beast Insights: reglas fijas sobre datos reales; cada una explica su cálculo ----------
function insights() {
  const out = [], add = (icon, text, how) => out.push({ icon, text, how }), now = new Date(), y = now.getFullYear(), m = now.getMonth(), day = now.getDate();
  const cur = { from: new Date(y, m, 1), to: now }, lastDay = new Date(y, m, 0).getDate(), pe = new Date(y, m - 1, Math.min(day, lastDay), 23, 59, 59), prev = { from: new Date(y, m - 1, 1), to: pe };
  const nc = sesIn(cur).filter(s => !s.daily).length, np = sesIn(prev).filter(s => !s.daily).length, first = S.sessions.length ? Math.min(...S.sessions.map(s => s.start)) : Date.now();
  if (day >= 5 && first <= +prev.from + 3 * DAY && np && nc !== np) add('calendario', nc > np ? `Llevas ${plural(nc - np, 'entreno', 'entrenos')} más que el mes pasado a esta altura.` : `Llevas ${plural(np - nc, 'entreno', 'entrenos')} menos que el mes pasado a esta altura.`,
    `Del 1 al ${day} de ${MONTHS_ES[m]}: ${nc}. Del 1 al ${Math.min(day, lastDay)} de ${MONTHS_ES[(m + 11) % 12]}: ${np}. No cuenta el cardio diario.`);
  const c = consistency({ from: addDays(startOfDay(now), -55), to: now });
  if (c.pct != null && c.weeks >= 3) add('meta', `Cumpliste el ${Math.round(c.pct)}% de tu meta semanal en ${c.weeks} semanas.`, `${c.done} días de asistencia sobre ${c.goal} planificados, solo en semanas en las que Beast conoce tu plan.`);
  const recs = sesIn(cur).flatMap(s => sessionRecords(s));
  if (recs.length) add('trofeo', `${plural(recs.length, 'récord personal', 'récords personales')} en ${MONTHS_ES[m]}.`, recs.slice(0, 6).map(r => `${r.name}: ${r.label.toLowerCase()}, ${r.delta}`).join('. ') + '.');
  const st = streaks(); if (st.cur >= 2) add('fuego', `${st.cur} semanas seguidas cumpliendo tu meta.`, `Semanas de lunes a domingo con al menos tu meta de días. Mejor racha: ${st.best}.`);
  const R = { from: addDays(startOfDay(now), -41), to: now }, sl = favKeys().map(k => sameLoad(k, R)).filter(x => x && x.d >= 1 && !x.harder && daysBetween(x.a.date, x.z.date) >= 14).sort((a, b) => b.d - a.d)[0];
  if (sl) add('stats', `+${sl.d} ${unitLong(sl.k)} con ${fmtLoad(sl.w, sl.k)} en ${historyFor(sl.key)[0].name}.`, `${fmtDay(sl.a.date)}: ${sl.a.r}. ${fmtDay(sl.z.date)}: ${sl.z.r}. Mejor serie de cada día con la misma carga.`);
  const best = topImprovements({ from: new Date(y, m, 1), to: now }, 1)[0];
  if (best) add('rayo', `Tu mayor mejora del mes: ${best.name}, ${best.txt}.`, `${best.a} (${fmtDay(best.from)}) → ${best.b} (${fmtDay(best.to)}). Primera y última sesión del mes.`);
  const tr = weightTrend(); // fuerza estable mientras baja el peso
  if (tr.ok && tr.perWeek <= -0.3) { const rg = { from: addDays(startOfDay(now), -34), to: now }, bs = basicKeys().map(([k, n]) => { const kd = kindForKey(k); if (!kd || kd.res !== 'external') return null; const h = cmpHist(k, kd).filter(x => inR(x.date, rg)); if (h.length < 3) return null;
      const f = x => Math.max(...x.sets.map(s => e1rm(num(s.w), num(s.r)))); return { n, p: (f(h[0]) / f(h[h.length - 1]) - 1) * 100 }; }).filter(Boolean);
    if (bs.length && bs.every(b => b.p >= -1.5)) add('escudo', 'Mantienes tu fuerza mientras baja tu peso.', `Tendencia de peso: ${tr.perWeek.toFixed(1)} lb por semana (4 semanas). 1RM estimado: ${bs.map(b => `${b.n} ${b.p >= 0 ? '+' : ''}${b.p.toFixed(1)}%`).join(', ')}.`); }
  const w4 = { from: addDays(startOfDay(now), -27), to: now }, tm = sum(sesIn(w4).map(s => sessionStats(s).mins)), mc = sesIn(w4).length;
  if (mc >= 6) add('timer', `${(tm / 60).toFixed(1)} horas entrenando en 4 semanas.`, `${mc} sesiones de fuerza y cardio, ${Math.round(tm / mc)} minutos en promedio.`);
  return out;
}

// ---------- hitos ----------
function milestones() {
  const ss = [...S.sessions].sort((a, b) => a.start - b.start), out = [];
  for (const n of [1, 10, 25, 50, 100, 250, 500]) out.push({ id: 's' + n, big: n === 1 ? '1º' : String(n), name: n === 1 ? 'Primer entreno' : `${n} entrenos`, at: ss[n - 1] ? ss[n - 1].start : null, now: Math.min(ss.length, n), of: n });
  let pr = null; for (const s of ss) if (sessionRecords(s).length) { pr = s.start; break; }
  out.push({ id: 'pr', icon: 'trofeo', name: 'Primer récord', at: pr });
  const st = streaks(); for (const n of [4, 12, 26]) { let at = null, run = 0; if (st.best >= n) for (let m = mondayOf(parseDay(S.plans[0].from)); m <= new Date(); m = addDays(m, 7)) { run = weekInfo(m).met ? run + 1 : 0; if (run === n) { at = +addDays(m, 6) > Date.now() ? Date.now() : +addDays(m, 6); break; } }
    out.push({ id: 'w' + n, big: n + 's', name: `${n} semanas cumplidas`, at, now: Math.min(st.best, n), of: n }); }
  out.push({ id: 'goal', icon: 'meta', name: 'Meta de peso', at: B().goalHit ? +parseDay(B().goalHit) : null });
  return out;
}

// ---------- resumen del año ----------
function yearStats(y) {
  const r = { from: new Date(y, 0, 1), to: new Date(y, 11, 31, 23, 59, 59) }, ss = sesIn(r); if (!ss.length && !weighIns().some(x => inR(x.t, r))) return null;
  const months = Array(12).fill(0), md = Array.from({ length: 12 }, () => new Set()); for (const s of ss) { const d = new Date(s.start); months[d.getMonth()]++; md[d.getMonth()].add(dayKey(d)); }
  const freq = allExerciseKeys(ss).sort((a, b) => b[2] - a[2])[0], bm = md.reduce((b, x, i) => x.size > md[b].size ? i : b, 0);
  const wi = weighIns().filter(x => inR(x.t, r)), wa = wi.length ? avg7(addDays(wi[0].t, 6), wi) : null, wz = wi.length ? avg7(wi[wi.length - 1].t, wi) : null;
  const waist = Object.entries(B().logs).filter(([d, v]) => num(v.waist) > 0 && inR(+parseDay(d), r)).sort((a, b) => a[0].localeCompare(b[0])).map(e => num(e[1].waist));
  let run = 0, best = 0; for (let m = mondayOf(r.from); m <= r.to && m <= new Date(); m = addDays(m, 7)) { const w = weekInfo(m); if (w.met) best = Math.max(best, ++run); else if (!w.current) run = 0; }
  return { y, n: ss.length, str: ss.filter(s => !isCardio(s)).length, car: ss.filter(isCardio).length, hours: sum(ss.map(s => sessionStats(s).mins)) / 60, sets: sum(ss.map(s => sessionStats(s).sets)), days: new Set(ss.map(s => dayKey(s.start))).size,
    prs: sum(ss.map(s => sessionRecords(s).length)), freq, months, bestMonth: ss.length ? bm : null, bmDays: md[bm].size, streak: best, weight: wa && wz && wi.length > 1 ? [wa.avg, wz.avg] : null, waist: waist.length > 1 ? [waist[0], waist[waist.length - 1]] : null, top: topImprovements(r, 3) };
}
const dataYears = () => [...new Set([...S.sessions.map(s => new Date(s.start).getFullYear()), ...weighIns().map(x => new Date(x.t).getFullYear()), new Date().getFullYear()])].sort((a, b) => b - a);
