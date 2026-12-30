'use strict';
/* Beast — Progreso: resumen, análisis detallado, semana, hitos, insights y resumen del año. */

let progLevel = 'sum', progSec = 'str', progKey = null, progMetric = 'e1rm', histAll = false;

// ---------- indicador semanal ----------
function weekStrip(mon, pop = '') {
  const w = weekInfo(mon), a = new Date(w.mon), z = addDays(a, 6), n = w.done, more = w.days.some(d => d.str && !d.counts);
  const label = w.current ? 'Esta semana' : `${fmtShort(a)} – ${fmtShort(z)}`;
  const st = d => d.sessions.length ? ['done' + (d.car && !d.str ? ' car' : ''), d.str && d.car ? 'fuerza y cardio' : d.car ? 'cardio hecho' : d.partial ? 'entreno parcial' : 'entreno hecho'] : d.today ? ['now', 'hoy, pendiente'] : d.future ? ['fut', d.planned ? 'próximo' : 'futuro'] : d.missed ? ['miss', 'planificado, sin registro'] : d.rest ? ['rest', 'descanso'] : ['none', 'sin registro'];
  return `<div class="week" data-mon="${w.mon}"><div class="row between"><b>${label}</b><span class="row"><button class="ibtn s" data-a="week" data-v="-7" aria-label="Semana anterior">${ico('izq')}</button><button class="ibtn s" data-a="week" data-v="7" ${w.current ? 'disabled' : ''} aria-label="Semana siguiente">${ico('der')}</button></span></div>
    <div class="days">${w.days.map(d => { const [c, t] = st(d), dt = parseDay(d.key), on = d.sessions.length, tag = on ? 'button' : 'div';
      return `<${tag} class="wd ${c} ${pop === d.key ? 'pop' : ''}" ${on ? `data-a="dayView" data-d="${d.key}"` : 'role="img"'} aria-label="${DAYS_ES[dt.getDay()]} ${dt.getDate()}: ${t}"><small>${'DLMMJVS'[dt.getDay()]}</small><i>${on ? ico(d.car && !d.str ? 'cardio' : 'check') : c === 'rest' ? '<u></u>' : ''}</i><span>${dt.getDate()}</span></${tag}>`; }).join('')}</div>
    ${w.goal ? pbar(w.pct) : ''}<div class="row between small"><span>${w.goal ? `<b>${n} de ${w.goal}</b> entrenamientos completados · ${Math.round(w.pct)}%` : `<b>${plural(n, 'día', 'días')}</b> con entrenamiento`}</span>${w.met ? `<span class="good row">${ico('check')} Meta cumplida</span>` : w.current ? '<button class="link" data-a="weekGoal">Meta</button>' : ''}</div></div>`;
}
function moveWeek(el, d) {
  const m = mondayOf(addDays(new Date(+el.dataset.mon), d)); if (m > new Date()) return; const t = document.createElement('div'); t.innerHTML = weekStrip(+m); const n = t.firstChild; el.replaceWith(n);
  anim(n.querySelector('.days'), [{ transform: `translateX(${d > 0 ? 28 : -28}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 190 });
}
let swX = null; // deslizar para ver semanas anteriores
document.addEventListener('touchstart', e => { const w = e.target.closest?.('.week'); swX = w ? { w, x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
document.addEventListener('touchend', e => { if (!swX) return; const dx = e.changedTouches[0].clientX - swX.x, dy = e.changedTouches[0].clientY - swX.y; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5 && swX.w.isConnected) moveWeek(swX.w, dx > 0 ? -7 : 7); swX = null; }, { passive: true });
function weekGoalSheet() {
  const g = S.settings.weeklyGoal, old = S.settings.weeklyGoal; S.settings.weeklyGoal = null; const auto = planNow().goal; S.settings.weeklyGoal = old;
  openSheet(`<h2>Meta semanal</h2><p class="small muted">Días con entrenamiento por semana. Dos sesiones el mismo día cuentan como uno y el cardio diario no suma.</p><div class="chips">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button class="chip num ${g === n ? 'on' : ''}" data-a="wgSet" data-v="${n}">${n}</button>`).join('')}</div>
    <button class="btn wide ${g ? '' : 'sel'}" data-a="wgSet" data-v="0">Según mi rutina${auto ? ` (${auto})` : ''}</button>`);
}

// ---------- detalle de sesiones ----------
function sessionRow(s) {
  const st = sessionStats(s), n = isCardio(s) ? 0 : sessionRecords(s).length;
  return `<li><button class="rowbtn" data-a="sesView" data-id="${esc(s.id)}"><span><b>${esc(s.dayName)}</b><br><small class="muted">${fmtDate(s.start)}${s.partial ? ' · parcial' : ''}${s.gym ? ' · ' + esc(s.gym) : ''}</small></span><span class="right small muted">${isCardio(s) ? `${esc(s.activity || 'Cardio')} · ${st.mins} min` : `${st.sets} series · ${st.mins} min${n ? `<br><span class="gold">${plural(n, 'récord', 'récords')}</span>` : ''}`}</span></button></li>`;
}
function sessionHTML(s) {
  const st = sessionStats(s), rec = isCardio(s) ? [] : sessionRecords(s);
  return `<h3>${esc(s.dayName)}</h3><p class="small muted">${fmtDate(s.start)}, ${fmtTime(s.start)} · ${st.mins} min${isCardio(s) ? ` · ${esc(s.activity || 'Cardio')}` : ` · ${st.sets} series${st.vol ? ` · ${fmtInt(st.vol)} lb de volumen externo` : ''}`}${s.partial ? ' · parcial' : ''}</p>
    ${s.exercises.length ? `<ul class="exlist">${s.exercises.map(e => { const k = kindOfEntry(e), r = rec.find(x => x.key === e.key); return `<li><span>${esc(e.name)}${r ? `<br><small class="gold">${esc(r.label)}: ${esc(r.delta)}</small>` : ''}</span><span class="right small num">${e.sets.map(x => esc(fmtSet(x, k))).join(' · ')}${k.unit === 'reps' && isBWkind(k) ? ' reps' : ''}</span></li>`; }).join('')}</ul>` : ''}`;
}
function sessionSheet(id) {
  const s = S.sessions.find(x => x.id === id); if (!s) return;
  openSheet(`${sessionHTML(s)}<button class="btn wide" data-a="finShare" data-id="${esc(id)}">${ico('compartir')} Compartir resumen</button><button class="btn wide danger" data-a="delses" data-id="${esc(id)}">Eliminar del historial</button>`);
}
function daySheetView(k) { const ss = dayInfo(k).sessions; if (ss.length) openSheet(ss.map(sessionHTML).join('<hr>')); }
async function deleteSession(id) {
  const i = S.sessions.findIndex(s => s.id === id); if (i < 0 || !(await ask('¿Eliminar este entreno?', 'Sale de tu historial, récords y estadísticas.', 'Eliminar', true))) return;
  const [s] = S.sessions.splice(i, 1); if (!save()) { S.sessions.splice(i, 0, s); return; } closeSheet(); render(); toastAction('Entreno eliminado', 'Deshacer', () => { S.sessions.splice(i, 0, s); save(); render(); });
}

// ---------- vista ----------
const periodName = p => p === 'year' ? String(new Date().getFullYear()) : PERIODS[p];
function viewProgress() {
  const r = periodRange();
  return `<h1>Progreso</h1><div class="chips scroll" id="periods" role="group" aria-label="Período">${Object.keys(PERIODS).map(p => `<button class="chip ${period === p ? 'on' : ''}" data-a="period" data-v="${p}" aria-pressed="${period === p}">${p === 'custom' && customR ? r.label : periodName(p)}</button>`).join('')}</div>
    <div class="seg lvl">${[['sum', 'Resumen'], ['det', 'Análisis']].map(([v, l]) => `<button class="${progLevel === v ? 'on' : ''}" data-a="lvl" data-v="${v}">${l}</button>`).join('')}</div>
    ${progLevel === 'sum' ? progSummary(r) : progDetail(r)}`;
}
function weightCard(r) {
  const b = B(), all = weighIns(), pr = projection(), mode = pr.mode;
  if (!all.length) return `<div class="card"><span class="kick">PESO</span><div class="empty">${ico('peso')}<p>Registra tu primer peso y aquí verás tu evolución hacia ${fmtW(b.goal)} lb.</p><button class="btn primary" data-a="quick" data-f="w">Registrar peso</button></div></div>`;
  const inP = all.filter(x => inR(x.t, r)), last = all[all.length - 1], now7 = avg7(Date.now(), all), cur = now7 ? now7.avg : avg7(last.t, all).avg, pts = inP.map(x => ({ x: x.t, y: period === 'd7' ? x.w : avg7(x.t, all).avg, note: period === 'd7' ? '' : 'media 7 días' }));
  // el inicio del período usa la media de sus primeros 7 días, no un pesaje aislado
  const f0 = inP.length && inP[inP.length - 1].t - inP[0].t >= 7 * DAY ? inP.filter(x => x.t < inP[0].t + 7 * DAY) : null, ini = f0 ? sum(f0.map(x => x.w)) / f0.length : inP.length > 1 ? inP[0].w : null, ch = ini == null ? null : cur - ini;
  const dir = mode === 'gain' ? 1 : -1, left = (b.goal - cur) * dir, pct = mode === 'keep' ? null : clamp((cur - b.start) / (b.goal - b.start) * 100, 0, 100), good = ch == null || mode === 'keep' ? '' : ch * dir > 0.05 ? 'good' : ch * dir < -0.05 ? 'warn' : '';
  let trend = null; if (pts.length >= 6 && pts[pts.length - 1].x - pts[0].x >= 14 * DAY) { const l = linreg(pts.map(p => ({ x: p.x / DAY, y: p.y }))); trend = [pts[0].x, pts[pts.length - 1].x].map(x => ({ x, y: l.at(x / DAY) })); }
  const rate = pr.rate != null ? `${pr.rate > 0 ? '+' : '−'}${Math.abs(pr.rate).toFixed(1)} lb/sem en las últimas 4 semanas` : '';
  return `<div class="card wcard"><div class="row between"><span class="kick">PESO · MEDIA 7 DÍAS</span>${ch != null ? `<span class="small ${good}">${ch < -0.05 ? '↓' : ch > 0.05 ? '↑' : '='} ${Math.abs(ch).toFixed(1)} lb ${r.label}</span>` : ''}</div>
    <div class="hero-n"><b data-count="${cur.toFixed(1)}" data-from="${(ini ?? cur).toFixed(1)}" data-fmt="w">${cur.toFixed(1)}</b><small>lb</small></div>${now7 ? '' : `<p class="small warn">Último pesaje: ${fmtDay(last.t)}</p>`}
    ${lineChart(pts, 'lb', { goal: mode === 'keep' ? null : b.goal, trend, fmt: v => v.toFixed(1), empty: 'Registra tu peso al menos 2 días en este período para ver la gráfica.' })}
    <div class="row between"><b>Meta de ${fmtW(b.goal)} lb</b><button class="state ${pr.tone}" data-a="projInfo">${pr.state}</button></div>${pct != null ? pbar(pct) : ''}
    <p class="sub">${mode === 'keep' ? 'Meta: mantener tu peso' : left > 0.05 ? `Faltan ${left.toFixed(1)} lb · ${Math.round(pct)}% completado` : 'Meta de peso alcanzada'}${rate ? `<br>${rate}` : ''}${pr.eta ? `<br>Llegada estimada · ${fmtShort(pr.eta)}${new Date(pr.eta).getFullYear() !== new Date().getFullYear() ? ' ' + new Date(pr.eta).getFullYear() : ''}` : ''}${pr.target ? `${pr.eta ? ' / ' : '<br>'}Fecha objetivo · ${fmtShort(parseDay(pr.target))}` : ''}</p>
    <p class="small muted">Inicio ${fmtW(b.start)} lb · ${plural(inP.length, 'medición', 'mediciones')} en el período</p></div>`;
}
function projSheet() {
  const p = projection(), b = B(), li = (a, c) => `<li><span>${a}</span><b>${c}</b></li>`, rt = v => `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(2)} lb/sem`;
  openSheet(`<h2>${p.state}</h2><p class="muted">${p.why}</p><ul class="exlist">${li('Media actual', p.cur != null ? p.cur.toFixed(1) + ' lb' : '—')}${li('Meta', fmtW(b.goal) + ' lb')}${li('Ritmo actual', p.rate != null ? rt(p.rate) : 'Sin datos suficientes')}${li('Ritmo necesario', p.need != null ? rt(p.need) : p.target ? '—' : 'Sin fecha objetivo')}${li('Llegada estimada', p.eta ? fmtDay(p.eta) : '—')}${li('Fecha objetivo', p.target ? fmtDay(parseDay(p.target)) : 'Sin definir')}${p.diff != null ? li('Diferencia', p.diff === 0 ? 'Justo a tiempo' : `${plural(Math.abs(p.diff), 'día', 'días')} ${p.diff > 0 ? 'antes' : 'después'}`) : ''}</ul>
    <p class="small muted">Cálculo: recta sobre los promedios de 4 semanas cerradas y consecutivas, cada una con 3 o más pesajes. Es una estimación, no una promesa.</p><button class="btn wide" data-a="goalEdit">Editar meta y fecha</button>`);
}
const measSeries = f => Object.entries(B().logs).filter(e => num(e[1][f]) > 0).sort((a, b) => a[0].localeCompare(b[0])).map(([d, v]) => ({ x: +parseDay(d), y: num(v[f]) }));
function sameLoadCard(r) {
  const l = [...new Set([...favKeys(), ...allExerciseKeys(sesIn(r)).map(x => x[0])])].map(k => sameLoad(k, r)).filter(x => x && x.d > 0 && daysBetween(x.a.date, x.z.date) >= 5), f = l.filter(x => favKeys().includes(x.key)), x = (f.length ? f : l).sort((a, b) => b.d - a.d)[0]; if (!x) return '';
  const u = unitShort(x.k), g = v => `${fmtSet({ w: x.w, r: v.r }, x.k).replace('×', ' lb × ')}${isBWkind(x.k) && !x.w || x.k.unit !== 'reps' ? ' ' + (x.k.unit === 'reps' ? u : '') : ''}`;
  return `<div class="card"><span class="kick">FUERZA · MISMO PESO</span><div class="row between"><b>${esc(historyFor(x.key)[0].name)}</b><span class="good">+${x.d} ${x.d === 1 && u === 'reps' ? 'rep' : u}</span></div><p class="sub">${g(x.a)} (${fmtShort(x.a.date)}) → ${g(x.z)} (${fmtShort(x.z.date)})${x.harder ? '<br><small>Con más esfuerzo que antes (menos reps en reserva).</small>' : ''}</p></div>`;
}
const improveList = l => `<ul class="exlist">${l.map(x => `<li><span><b>${esc(x.name)}</b><br><small class="muted">${esc(x.a)} → ${esc(x.b)}</small></span><span class="good num right">${esc(x.txt)}</span></li>`).join('')}</ul>`;
function progSummary(r) {
  const b = B(), wa = measSeries('waist'), wp = wa.filter(x => inR(x.x, r)), wl = wa[wa.length - 1], c = consistency(r), top = topImprovements(r, 3), ins = insights(), M = new Date(), cm = consistency({ from: new Date(M.getFullYear(), M.getMonth(), 1), to: M });
  const dw = wp.length > 1 ? wp[wp.length - 1].y - wp[0].y : null;
  return `<div class="card">${weekStrip(+mondayOf(new Date()))}</div>${weightCard(r)}
    <div class="grid2 cards"><button class="card" data-a="sec" data-v="body"><span class="kick">CINTURA</span><div class="hero-n s"><b>${wl ? fmtW(wl.y) + '″' : '—'}</b></div><span class="sub">${dw != null ? `${dw > 0 ? '+' : dw < 0 ? '−' : ''}${fmtW(Math.abs(dw))}″ ${r.label}` : wl ? `Medida ${fmtShort(wl.x)}` : 'Sin medir todavía'}</span></button>
      <button class="card" data-a="sec" data-v="con"><span class="kick">SESIONES · ${esc(period === 'year' ? String(M.getFullYear()) : periodName(period)).toUpperCase()}</span><div class="hero-n s"><b data-count="${c.n}">${c.n}</b></div><span class="sub">${c.pct != null ? `${Math.round(c.pct)}% de tu meta semanal` : `${c.str} fuerza · ${c.car} cardio`}</span></button></div>
    ${sameLoadCard(r)}
    ${top.length ? `<div class="card"><div class="row between"><span class="kick">MIS MAYORES MEJORAS</span><button class="link" data-a="sec" data-v="str">Ver más</button></div>${improveList(top)}</div>` : S.sessions.length ? '' : `<div class="card"><div class="empty">${ico('gym')}<p>Termina tu primer entreno y aquí verás récords, mejoras y tu mapa muscular.</p></div></div>`}
    ${ins.length ? `<div class="sechead"><h2>Beast Insights</h2>${ins.length > 2 ? '<button class="link" data-a="insAll">Ver todos</button>' : ''}</div>${ins.slice(0, 2).map(insHTML).join('')}` : ''}
    <button class="card linkcard" data-a="yearOpen"><span>${ico('estrella')} <b>Tu ${new Date().getFullYear()} en Beast</b></span>${ico('der')}</button>
    <button class="card linkcard" data-a="miles"><span>${ico('trofeo')} Hitos personales</span><span class="muted">${milestones().filter(m => m.at).length} ${ico('der')}</span></button>
    <button class="card linkcard" data-a="cmp"><span>${ico('camara')} Comparar fotos por fecha</span>${ico('der')}</button>`;
}
const insHTML = i => `<details class="card ins"><summary>${ico(i.icon, 'acc')}<span>${esc(i.text)}</span>${ico('info', 'mut')}</summary><p class="small muted"><b>Cómo se calculó.</b> ${esc(i.how)}</p></details>`;
const SECS = [['str', 'Fuerza'], ['con', 'Consistencia'], ['mus', 'Músculos'], ['body', 'Cuerpo'], ['log', 'Historial']];
function progDetail(r) {
  return `<div class="chips scroll tabs2" role="group" aria-label="Análisis">${SECS.map(([v, l]) => `<button class="chip ${progSec === v ? 'on' : ''}" data-a="sec" data-v="${v}">${l}</button>`).join('')}</div>${{ str: secStrength, con: secConsistency, mus: secMuscle, body: secBody, log: secLog }[progSec](r)}`;
}
function metricsFor(k) {
  const best = x => Math.max(...x.sets.map(s => num(s.r))), tot = x => sum(x.sets.map(s => num(s.r))), u = unitShort(k), any = k.res === 'external' && k.unit === 'reps';
  if (any) return [['e1rm', '1RM est.', 'lb', x => Math.max(...x.sets.map(s => e1rm(num(s.w), num(s.r))))], ['w', 'Peso máx.', 'lb', x => topWeight(x.sets)], ['v', 'Volumen', 'lb', x => sum(x.sets.map(s => num(s.w) * num(s.r)))]];
  const m = [['br', k.unit === 'reps' ? 'Mejor serie' : 'Mejor marca', u, best], ['tr', 'Total', u, tot]];
  if (k.res === 'assisted') m.unshift(['as', 'Asistencia', 'lb', x => workLoad(x.sets, k)]); else if (k.res !== 'none') m.push(['lw', isBWkind(k) ? 'Lastre' : 'Peso', 'lb', x => topWeight(x.sets)]); return m;
}
function secStrength(r) {
  const keys = allExerciseKeys(); if (!keys.length) return `<div class="card"><div class="empty">${ico('gym')}<p>Aún no hay entrenos de fuerza registrados.</p></div></div>`;
  if (!progKey || !keys.some(k => k[0] === progKey)) progKey = favKeys()[0] || keys[0][0];
  const k = kindForKey(progKey), all = historyFor(progKey), cm = cmpHist(progKey, k), h = cm.filter(x => inR(x.date, r)), ms = metricsFor(k); if (!ms.some(m => m[0] === progMetric)) progMetric = ms[0][0]; // la métrica se valida antes de usarla
  const m = ms.find(x => x[0] === progMetric), pts = h.map(x => ({ x: x.date, y: m[3](x) })), best = bestSet(cm.flatMap(x => x.sets), k), imp = improvement(progKey, r), sl = sameLoad(progKey, r), fav = S.settings.favs.includes(progKey), n = new Date();
  const mo = (a, z) => { const s = cm.filter(x => x.date >= +a && x.date < +z).flatMap(x => x.sets); return s.length ? bestSet(s, k) : null; }, tm = mo(new Date(n.getFullYear(), n.getMonth(), 1), 1e15), lm = mo(new Date(n.getFullYear(), n.getMonth() - 1, 1), new Date(n.getFullYear(), n.getMonth(), 1));
  const ext = k.res === 'external' && k.unit === 'reps', cells = ext ? [stat(fmtInt(Math.max(...cm.flatMap(x => x.sets).map(s => e1rm(num(s.w), num(s.r))))) + '<small> lb</small>', '1RM estimado'), stat(fmtW(Math.max(...cm.map(x => topWeight(x.sets)))) + '<small> lb</small>', 'Peso máximo')]
    : [stat(Math.max(...cm.flatMap(x => x.sets).map(s => num(s.r))) + `<small> ${unitShort(k)}</small>`, 'Mejor marca'), stat(k.res === 'assisted' ? fmtW(Math.min(...cm.map(x => workLoad(x.sets, k)))) + '<small> lb</small>' : Math.max(...cm.map(x => topWeight(x.sets))) ? '+' + fmtW(Math.max(...cm.map(x => topWeight(x.sets)))) + '<small> lb</small>' : 'PC', k.res === 'assisted' ? 'Menor asistencia' : 'Lastre máximo')];
  const top = topImprovements(r, 6);
  return `<div class="row"><select id="progSel" class="grow" aria-label="Ejercicio">${keys.map(([q, nm]) => `<option value="${esc(q)}" ${q === progKey ? 'selected' : ''}>${esc(nm)}</option>`).join('')}</select><button class="ibtn ${fav ? 'acc fill' : ''}" data-a="fav" data-k="${esc(progKey)}" aria-pressed="${fav}" aria-label="Favorito">${ico('estrella')}</button></div>
    <div class="stats">${cells.join('')}${stat(esc(fmtSet(best, k)), 'Mejor serie')}${stat(cm.length, 'Sesiones comparables')}</div>
    <div class="card"><div class="seg">${ms.map(x => `<button class="${x[0] === progMetric ? 'on' : ''}" data-a="metric" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>${lineChart(pts, m[2], 'Necesitas 2 sesiones comparables en este período para ver la gráfica.')}
      <ul class="exlist"><li><span>Cambio en el período</span><b class="${imp ? imp.up ? 'good' : 'warn' : ''}">${imp ? esc(imp.txt) : '—'}</b></li><li><span>Misma carga</span><b>${sl ? `${sl.d > 0 ? '+' : sl.d < 0 ? '−' : ''}${Math.abs(sl.d)} ${Math.abs(sl.d) === 1 && k.unit === 'reps' ? 'rep' : unitShort(k)}${isBWkind(k) && !sl.w || k.res === 'none' ? '' : ` con ${fmtW(sl.w)} lb`}` : '—'}</b></li><li><span>Este mes / mes pasado</span><b>${tm ? esc(fmtSet(tm, k)) : '—'} / ${lm ? esc(fmtSet(lm, k)) : '—'}</b></li></ul>${sl && sl.harder ? '<p class="small muted">A igual carga registraste más esfuerzo (menos reps en reserva) que al inicio.</p>' : ''}${k.gym ? `<p class="small muted">Solo compara registros de ${esc(k.gym)}.</p>` : ''}</div>
    ${top.length ? `<div class="card"><span class="kick">MIS MAYORES MEJORAS</span>${improveList(top)}</div>` : ''}${basicsCompare()}
    <div class="card"><h3>Registros</h3><ul class="exlist">${all.slice(0, histAll ? 200 : 6).map(x => `<li><span class="muted small">${fmtDate(x.date)}${x.gym ? ' · ' + esc(x.gym) : ''}</span><span class="small num right">${x.sets.map(s => esc(fmtSet(s, x.kind))).join(' · ')}${sameKind(x.kind, k) ? '' : '<br><small class="muted">otro tipo de registro</small>'}</span></li>`).join('')}</ul>${all.length > 6 && !histAll ? `<button class="link" data-a="histAll">Ver los ${all.length}</button>` : ''}</div>
    <div class="card"><h3>Volumen externo semanal</h3>${weeklyVolume()}<p class="small muted">Libras × reps con carga externa. No suma peso corporal, asistencia ni segundos.</p></div>`;
}
function weeklyVolume() {
  const m0 = mondayOf(new Date()), w = Array.from({ length: 8 }, (_, i) => { const s = addDays(m0, -7 * (7 - i)); return { s: +s, e: +addDays(s, 7), v: 0 }; });
  for (const s of S.sessions) { const x = w.find(q => s.start >= q.s && s.start < q.e); if (x) x.v += sessionStats(s).vol; }
  return barChart(w.map((x, i) => ({ label: `${new Date(x.s).getDate()}/${new Date(x.s).getMonth() + 1}`, v: x.v, on: i === 7, title: `${fmtInt(x.v)} lb` })), { label: 'Volumen externo de 8 semanas' });
}
function basicsCompare() {
  const rows = basicKeys().map(([q, name]) => { const k = kindForKey(q); if (!k) return ''; const h = cmpHist(q, k); if (h.length < 2) return ''; const i = improvement(q, { from: 0, to: 1e15 });
    return `<li><span>${esc(name)}<br><small class="muted">${esc(fmtSet(bestSet(h[h.length - 1].sets, k), k))} → ${esc(fmtSet(bestSet(h[0].sets, k), k))}</small></span><b class="${i ? i.up ? 'good' : 'warn' : ''}">${i ? esc(i.txt) : 'igual'}</b></li>`; }).join('');
  return rows ? `<div class="card"><h3>Básicos: inicio y ahora</h3><ul class="exlist">${rows}</ul></div>` : '';
}
function secConsistency(r) {
  const c = consistency(r), st = streaks(), n = new Date(), mon = consistency({ from: new Date(n.getFullYear(), n.getMonth(), 1), to: n }), yr = consistency({ from: new Date(n.getFullYear(), 0, 1), to: n });
  const hf = r.to - r.from < 84 * DAY ? addDays(startOfDay(n), -111) : r.from, fr = +hf < +addDays(n, -371) ? addDays(startOfDay(n), -371) : hf, wk = []; let lim = mondayOf(n); for (let i = 7; i >= 0; i--) wk.push(weekInfo(addDays(lim, -7 * i)));
  return `<div class="card">${weekStrip(+mondayOf(n))}</div><div class="card"><h3>Actividad</h3>${heatmap(fr, n)}</div>
    <div class="stats">${stat(`${st.cur}<small> sem</small>`, 'Racha actual')}${stat(`${st.best}<small> sem</small>`, 'Mejor racha')}${stat(c.pct == null ? '—' : Math.round(c.pct) + '%', 'Cumplimiento')}${stat(c.perWeek.toFixed(1), 'Sesiones por semana')}${stat(mon.n, 'Sesiones este mes')}${stat(yr.n, `Sesiones en ${n.getFullYear()}`)}${stat((c.mins / 60).toFixed(1) + '<small> h</small>', 'Tiempo en el período')}${stat(`${c.str}<small> / ${c.car}</small>`, `Fuerza / cardio${c.part ? ` · ${plural(c.part, 'parcial', 'parciales')}` : ''}`)}</div>
    <div class="card"><h3>Días por semana</h3>${barChart(wk.map((w, i) => ({ label: `${new Date(w.mon).getDate()}/${new Date(w.mon).getMonth() + 1}`, v: w.done, on: w.met || i === 7 })), { label: 'Días entrenados por semana', h: 120 })}<button class="link" data-a="weekGoal">Cambiar meta semanal</button></div>
    <p class="small muted">El cumplimiento y las rachas cuentan desde ${S.plans.length ? fmtDay(parseDay(S.plans[0].from)) : 'hoy'}, cuando Beast empezó a guardar tu plan. Antes de esa fecha solo se muestra lo que entrenaste.</p>`;
}
function secMuscle(r) {
  const m = muscleCounts(r), l = Object.keys(MUSCLES).sort((a, b) => m[b].d - m[a].d), mx = Math.max(1, ...l.map(x => m[x].d));
  return `<div class="card"><span class="kick">SERIES POR MÚSCULO · ${esc(period === 'year' ? periodName('year') : periodName(period)).toUpperCase()}</span>${muscleMap(m)}<p class="small muted center">Toca un músculo para ver el detalle.</p></div>
    <div class="card"><ul class="exlist bars2">${l.map(x => `<li><button class="rowbtn" data-a="muscle" data-m="${x}"><span>${MUSCLES[x]}</span>${pbar(m[x].d / mx * 100)}<span class="num right">${m[x].d}<small class="muted"> +${m[x].s}</small></span></button></li>`).join('')}</ul><p class="small muted">Series directas + participación secundaria.${m.unknown ? ` ${plural(m.unknown, 'serie', 'series')} sin músculo asignado: defínelo al editar el ejercicio.` : ''}</p></div>`;
}
function muscleSheet(id) {
  const r = periodRange(), m = muscleCounts(r)[id], p = muscleCounts(prevRange(r))[id], wks = Math.max(1, (daysBetween(r.from, r.to) + 1) / 7), d = m.d - p.d;
  openSheet(`<h2>${MUSCLES[id]}</h2><p class="small muted">${r.label.charAt(0).toUpperCase() + r.label.slice(1)}</p><div class="stats">${stat(m.d, 'Series directas')}${stat(m.s, 'Series secundarias')}${stat((m.days.size / wks).toFixed(1), 'Días por semana')}${stat(period === 'all' ? '—' : `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}`, 'Contra el período anterior')}</div>
    ${m.ex.size ? `<ul class="exlist">${[...m.ex.entries()].sort((a, b) => b[1].d + b[1].s - a[1].d - a[1].s).map(([n, c]) => `<li><span>${esc(n)}</span><span class="muted small">${c.d ? plural(c.d, 'serie', 'series') : `${c.s} (secundario)`}</span></li>`).join('')}</ul>` : '<p class="muted">Sin series registradas en este período.</p>'}`);
}
function secBody(r) {
  const cards = ['waist', 'chest', 'arm', 'thigh', 'hip', 'neck', 'bf'].map(f => { const a = measSeries(f); if (!a.length) return ''; const p = a.filter(x => inR(x.x, r)), l = a[a.length - 1], d = p.length > 1 ? p[p.length - 1].y - p[0].y : null, u = FIELDS[f][1];
    return `<div class="card"><div class="row between"><span class="kick">${FIELDS[f][0].toUpperCase()}</span>${d != null ? `<span class="small">${d > 0 ? '+' : d < 0 ? '−' : ''}${fmtW(Math.abs(d))}${u} (${d >= 0 ? '+' : '−'}${Math.abs(d / p[0].y * 100).toFixed(1)}%)</span>` : ''}</div><div class="hero-n s"><b>${fmtW(l.y)}${u}</b></div>${p.length > 1 ? lineChart(p, u, { h: 130 }) : `<p class="small muted">Última medida: ${fmtDay(l.x)}</p>`}</div>`; }).join(''), w = weeklyWeights().filter(x => inR(+addDays(x.mon, 6), { from: r.from, to: addDays(r.to, 7) }));
  return `${weightCard(r)}${w.length > 1 ? `<div class="card"><h3>Promedio por semana</h3><ul class="exlist">${w.slice(-8).reverse().map((x, i, a) => { const p = a[i + 1], d = p && daysBetween(p.mon, x.mon) === 7 ? x.avg - p.avg : null; return `<li><span>${fmtShort(x.mon)}<br><small class="${x.n < 3 ? 'warn' : 'muted'}">${plural(x.n, 'pesaje', 'pesajes')}</small></span><span class="right"><b>${x.avg.toFixed(1)}</b><br><small class="muted">${d == null ? '—' : `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}`}</small></span></li>`; }).join('')}</ul></div>` : ''}
    ${cards || `<div class="card"><div class="empty">${ico('regla')}<p>Registra cintura u otras medidas en Cuerpo para ver su evolución.</p></div></div>`}<button class="card linkcard" data-a="cmp"><span>${ico('camara')} Comparar fotos por fecha</span>${ico('der')}</button>`;
}
let logN = 25;
function secLog(r) { const l = sesIn(r).sort((a, b) => b.start - a.start); return l.length ? `<div class="card"><ul class="exlist">${l.slice(0, logN).map(sessionRow).join('')}</ul>${l.length > logN ? '<button class="link" data-a="logMore">Ver más</button>' : ''}</div>` : `<div class="card"><div class="empty">${ico('calendario')}<p>Sin entrenos en este período.</p></div></div>`; }
function rangeSheet() {
  const r = periodRange(); openSheet(`<h2>Rango personalizado</h2><div class="grid2"><label class="field"><span>Desde</span><input type="date" id="rgA" value="${dayKey(r.from)}" max="${dayKey()}"></label><label class="field"><span>Hasta</span><input type="date" id="rgB" value="${dayKey(r.to)}" max="${dayKey()}"></label></div><button class="btn primary big" id="rgOk">Aplicar</button>`);
  $('rgOk').onclick = () => { const a = $('rgA').value, b = $('rgB').value; if (!a || !b || a > b) return toast('La primera fecha debe ir antes que la segunda.', true); customR = [a, b]; period = 'custom'; closeSheet(); render(); };
}

// ---------- hitos ----------
function milesSheet() {
  openSheet(`<h2>Hitos personales</h2><div class="badges">${milestones().map(m => `<div class="badge ${m.at ? 'on' : ''}"><div class="hex"><svg viewBox="0 0 100 110" aria-hidden="true"><path d="M50 4 94 29v52L50 106 6 81V29z"/></svg>${m.icon ? ico(m.icon) : `<b>${m.big}</b>`}</div><span>${m.name}</span><small>${m.at ? fmtDay(m.at) : m.of ? `${m.now}/${m.of}` : 'Pendiente'}</small></div>`).join('')}</div><p class="small muted">Salen solo de tus registros. Las semanas cumplidas cuentan desde que Beast guarda tu plan.</p>`, { cls: 'tall' });
}

// ---------- tu año ----------
let yr = null;
function yearOpen(y = new Date().getFullYear()) {
  const d = yearStats(y); yr = { y, d, w: false, waist: false, photo: false };
  if (!d) return openSheet(`<h2>Tu ${y}</h2>${yearPick(y)}<div class="empty">${ico('calendario')}<p>Sin registros en ${y} todavía.</p></div>`);
  const c = (k, n, l, x = '') => `<section class="yc"><span class="kick acc">${k}</span><b class="yn">${n}</b><p>${l}</p>${x}</section>`, H = Math.max(...d.months, 1);
  openSheet(`<h2>Tu ${y} en Beast</h2>${yearPick(y)}<div class="ycards" id="ycards" tabindex="0" aria-label="Resumen del año, desliza">
    ${c('ENTRENAMIENTOS', fmtInt(d.n), `${d.str} de fuerza y ${d.car} de cardio en ${plural(d.days, 'día distinto', 'días distintos')}`)}${c('TIEMPO', d.hours.toFixed(1) + ' h', `${fmtInt(d.sets)} series completadas`)}
    ${d.bestMonth != null ? c('MES MÁS CONSISTENTE', MONTHS_ES[d.bestMonth], plural(d.bmDays, 'día entrenado', 'días entrenados'), `<div class="ym">${d.months.map((v, i) => `<i class="growy ${i === d.bestMonth ? 'on' : ''}" style="height:${(v / H * 100).toFixed(0)}%"><em>${MONTHS_ES[i][0].toUpperCase()}</em></i>`).join('')}</div>`) : ''}
    ${c('RÉCORDS PERSONALES', d.prs, d.freq ? `Tu ejercicio más frecuente: ${esc(d.freq[1])} (${plural(d.freq[2], 'sesión', 'sesiones')})` : '')}${d.streak ? c('MEJOR RACHA', plural(d.streak, 'semana', 'semanas'), 'cumpliendo tu meta semanal') : ''}
    ${d.top.length ? c('PRINCIPALES LOGROS', '', '', improveList(d.top)) : ''}${d.weight ? c('PESO', `${d.weight[1] - d.weight[0] > 0 ? '+' : '−'}${Math.abs(d.weight[1] - d.weight[0]).toFixed(1)} lb`, `${d.weight[0].toFixed(1)} → ${d.weight[1].toFixed(1)} lb`) : ''}${d.waist ? c('CINTURA', `${d.waist[1] - d.waist[0] > 0 ? '+' : d.waist[1] < d.waist[0] ? '−' : ''}${fmtW(Math.abs(d.waist[1] - d.waist[0]))}″`, `${fmtW(d.waist[0])}″ → ${fmtW(d.waist[1])}″`) : ''}</div>
    <h3>Compartir como imagen</h3><p class="small muted">Tu información corporal no se incluye salvo que la marques.</p>${d.weight ? '<label class="chkl"><input type="checkbox" id="yW"> Incluir cambio de peso</label>' : ''}${d.waist ? '<label class="chkl"><input type="checkbox" id="yWa"> Incluir cambio de cintura</label>' : ''}<label class="chkl hidden" id="yPl"><input type="checkbox" id="yP"> Incluir mis fotos (primera y última del año)</label><button class="btn primary big" data-a="yearPng">${ico('compartir')} Crear imagen</button>`, { cls: 'tall' });
  drawFx($('ycards')); yearPhotos().then(p => { if (p && $('yPl')) $('yPl').classList.remove('hidden'); });
}
const yearPick = y => { const l = dataYears(); return l.length > 1 ? `<div class="chips">${l.map(v => `<button class="chip ${v === y ? 'on' : ''}" data-a="yearOpen" data-v="${v}">${v}</button>`).join('')}</div>` : ''; };
async function yearPhotos() { try { const a = (await photoMeta()).filter(p => p.date.startsWith(yr.y + '-')); for (const s of POSES) { const l = a.filter(p => p.pose === s); if (l.length > 1 && l[0].date !== l[l.length - 1].date) return [l[0], l[l.length - 1]]; } } catch {} return null; }
/* cartel vertical 1080×1920 dibujado en Canvas, sin recursos externos */
async function poster({ kick, title, big, bigL, rows, photos, foot }) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), F = (s, w = 600) => { x.font = `${w} ${s}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`; };
  const fit = (t, s, w, max) => { do F(s, w); while (x.measureText(t).width > max && (s -= 4) > 24); };
  x.fillStyle = '#090B0D'; x.fillRect(0, 0, W, H); x.fillStyle = '#FF672C'; x.fillRect(0, 0, 14, H);
  x.save(); x.translate(110, 120); x.scale(1.15, 1.15); x.transform(1, 0, Math.tan(-11 * Math.PI / 180), 1, 14, 0); MARK_PATHS.forEach(d => x.fill(new Path2D(d), 'evenodd')); x.restore();
  x.fillStyle = '#A6AFBA'; F(34, 700); x.fillText(kick, 100, 330); x.fillStyle = '#F5F5F5'; fit(title, 84, 800, 880); x.fillText(title, 100, 430);
  let y = 700; if (photos) { const im = await Promise.all(photos.map(p => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = p.data; }))); im.forEach((i, n) => { const bx = 100 + n * 450, bw = 430, bh = 560, k = Math.max(bw / i.width, bh / i.height); x.save(); x.beginPath(); x.rect(bx, 500, bw, bh); x.clip(); x.drawImage(i, bx + (bw - i.width * k) / 2, 500 + (bh - i.height * k) / 2, i.width * k, i.height * k); x.restore(); x.fillStyle = '#A6AFBA'; F(30); x.fillText(fmtDay(parseDay(photos[n].date)), bx, 1105); }); y = 1290; }
  x.fillStyle = '#FF672C'; fit(big, photos ? 150 : 260, 800, 880); x.fillText(big, 94, y); x.fillStyle = '#F5F5F5'; F(44); x.fillText(bigL, 100, y + 70); y += 170; const st = Math.min(120, (1770 - y) / Math.max(1, rows.length));
  for (const [a, b] of rows) { x.fillStyle = '#2B3036'; x.fillRect(100, y - 20, 880, 2); x.fillStyle = '#F5F5F5'; fit(b, 44, 700, 470); const bw = x.measureText(b).width; x.textAlign = 'right'; x.fillText(b, 980, y + st * 0.5); x.textAlign = 'left'; x.fillStyle = '#A6AFBA'; fit(a, 38, 500, 850 - bw); x.fillText(a, 100, y + st * 0.5); y += st; }
  x.fillStyle = '#A6AFBA'; F(30); x.fillText(foot, 100, 1850); return new Promise((r, j) => c.toBlob(b => b ? r(b) : j(), 'image/png'));
}
async function sharePoster(o, name) { try { const b = await poster(o), r = await shareFile(new File([b], name, { type: 'image/png' }), 'Beast'); if (r === 'downloaded') toast('Imagen descargada'); } catch (e) { console.warn(e); toast('No se pudo crear la imagen.', true); } }
async function yearPng() {
  const { d, y } = yr, rows = [['Horas entrenadas', d.hours.toFixed(1)], ['Series completadas', fmtInt(d.sets)], ['Récords personales', String(d.prs)]]; if (d.freq) rows.push(['Ejercicio más frecuente', d.freq[1]]); if (d.bestMonth != null) rows.push(['Mes más consistente', MONTHS_ES[d.bestMonth]]); if (d.streak) rows.push(['Mejor racha', plural(d.streak, 'semana', 'semanas')]); if (d.top[0]) rows.push([d.top[0].name, d.top[0].txt]);
  if ($('yW')?.checked) rows.push(['Peso', `${d.weight[0].toFixed(1)} → ${d.weight[1].toFixed(1)} lb`]); if ($('yWa')?.checked) rows.push(['Cintura', `${fmtW(d.waist[0])}″ → ${fmtW(d.waist[1])}″`]);
  let photos = null; if ($('yP')?.checked) { const p = await yearPhotos(); try { photos = await Promise.all(p.map(q => photoGet(q.id))); } catch { return toast('No se pudieron leer las fotos.', true); } }
  sharePoster({ kick: 'MI AÑO EN EL GYM', title: String(y), big: fmtInt(d.n), bigL: 'entrenamientos', rows, photos, foot: 'Beast · datos registrados por mí' }, `beast-${y}.png`);
}
function sharePng(id) {
  const s = S.sessions.find(x => x.id === id); if (!s) return; const st = sessionStats(s), rec = isCardio(s) ? [] : sessionRecords(s), rows = isCardio(s) ? [['Actividad', s.activity || 'Cardio']] : [['Series', String(st.sets)], ['Ejercicios', String(s.exercises.length)], ['Volumen externo', `${fmtInt(st.vol)} lb`], ...rec.slice(0, 4).map(r => [r.name, r.delta.split(' desde')[0].split(' al mismo')[0]])];
  sharePoster({ kick: fmtDay(s.start).toUpperCase(), title: s.dayName, big: String(st.mins), bigL: 'minutos', rows, foot: rec.length ? plural(rec.length, 'récord personal', 'récords personales') : 'Beast' }, `beast-entreno-${dayKey(s.start)}.png`);
}
function progClick(A, el) {
  const d = el.dataset;
  switch (A) {
    case 'week': moveWeek(el.closest('.week'), +d.v); return true;
    case 'weekGoal': weekGoalSheet(); return true;
    case 'wgSet': S.settings.weeklyGoal = +d.v || null; if (save()) { closeSheet(); toast('Meta semanal guardada'); render(); } return true;
    case 'dayView': daySheetView(d.d); return true;
    case 'sesView': sessionSheet(d.id); return true;
    case 'delses': deleteSession(d.id); return true;
    case 'period': if (d.v === 'custom') rangeSheet(); else { period = d.v; render(); } return true;
    case 'lvl': progLevel = d.v; render(); return true;
    case 'sec': { const up = progLevel === 'sum'; progLevel = 'det'; progSec = d.v; render(); if (up) scrollTo(0, 0); return true; }
    case 'metric': progMetric = d.v; render(); return true;
    case 'histAll': histAll = true; render(); return true;
    case 'logMore': logN += 50; render(); return true;
    case 'fav': { const f = S.settings.favs, i = f.indexOf(d.k); if (i >= 0) f.splice(i, 1); else f.push(d.k); save(); render(); return true; }
    case 'muscle': muscleSheet(d.m); return true;
    case 'projInfo': projSheet(); return true;
    case 'insAll': openSheet(`<h2>Beast Insights</h2>${insights().map(insHTML).join('')}`, { cls: 'tall' }); return true;
    case 'miles': milesSheet(); return true;
    case 'yearOpen': yearOpen(+d.v || undefined); return true;
    case 'yearPng': yearPng(); return true;
    case 'finShare': sharePng(d.id); return true;
  }
  return false;
}
