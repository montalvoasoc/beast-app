'use strict';
/* Beast — gráficas SVG propias: eje de fechas reales, consulta táctil, mapa de calor y mapa muscular. */

const CHARTS = new Map(); // id → datos para consultar con el dedo
let chartN = 0;
/* pts: [{x: fecha, y, note?}] en orden. o: {unit, fmt, trend:[{x,y}], goal, dots, h, area, empty} */
function lineChart(pts, unit = 'lb', o = {}) {
  if (typeof o === 'string') o = { empty: o };
  pts = pts.map(p => ({ ...p, x: +new Date(p.x) })).sort((a, b) => a.x - b.x);
  if (pts.length < 2) return `<div class="empty">${ico('stats')}<p>${o.empty || 'Necesitas al menos 2 registros para ver la gráfica.'}</p></div>`;
  const W = 340, H = o.h || 170, L = 34, R = 12, T = 12, B = 24, fmt = o.fmt || (v => fmtW(v));
  const ys = pts.map(p => p.y).concat((o.trend || []).map(p => p.y));
  let lo = Math.min(...ys), hi = Math.max(...ys);
  const span0 = hi - lo, showGoal = has(o.goal) && o.goal >= lo - span0 * 1.2 - 4 && o.goal <= hi + span0 * 1.2 + 4;
  if (showGoal) { lo = Math.min(lo, o.goal); hi = Math.max(hi, o.goal); }
  const pad = (hi - lo) * 0.14 || Math.max(1, Math.abs(hi) * 0.03); lo -= pad; hi += pad;
  const x0 = pts[0].x, x1 = pts[pts.length - 1].x, X = t => L + (x1 === x0 ? 0.5 : (t - x0) / (x1 - x0)) * (W - L - R), Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const step = hi - lo < 6 ? 1 : 0;
  const grid = [0.08, 0.5, 0.92].map(f => { const v = lo + f * (hi - lo);
    return `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="lbl" x="${L - 6}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="end">${v >= 10000 ? Math.round(v / 1000) + 'k' : v.toFixed(step)}</text>`; }).join('');
  const P = a => a.map((p, i) => `${i ? 'L' : 'M'}${X(+p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('');
  const d = P(pts), last = pts[pts.length - 1], id = 'ch' + (++chartN), gid = 'g' + id;
  if (CHARTS.size > 40) for (const k of [...CHARTS.keys()].slice(0, 20)) CHARTS.delete(k);
  CHARTS.set(id, { W, H, T, B, L, R, unit, fmt, pts: pts.map(p => ({ px: X(p.x), py: Y(p.y), x: p.x, y: p.y, note: p.note })) });
  return `<div class="chartbox"><svg class="chart" id="${id}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfica de ${fmt(pts[0].y)} a ${fmt(last.y)} ${unit}, del ${fmtDay(x0)} al ${fmtDay(x1)}">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff672c" stop-opacity=".34"/><stop offset="1" stop-color="#ff672c" stop-opacity="0"/></linearGradient></defs>
    ${grid}${showGoal ? `<line class="goal" x1="${L}" x2="${W - R}" y1="${Y(o.goal).toFixed(1)}" y2="${Y(o.goal).toFixed(1)}"/><text class="lbl goalt" x="${W - R}" y="${(Y(o.goal) - 4).toFixed(1)}" text-anchor="end">Meta ${fmtW(o.goal)}</text>` : ''}
    <path d="${d}L${X(x1).toFixed(1)} ${H - B}L${X(x0).toFixed(1)} ${H - B}Z" fill="url(#${gid})"/>
    ${o.trend && o.trend.length > 1 ? `<path class="trend" d="${P(o.trend)}"/>` : ''}<path class="ln draw" d="${d}"/>
    ${pts.length <= (o.dots ?? 16) ? pts.map(p => `<circle class="dot" cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="2.6"/>`).join('') : ''}
    <circle class="dot" cx="${X(x1).toFixed(1)}" cy="${Y(last.y).toFixed(1)}" r="4.5"/>${dateTicks(x0, x1, X, H)}
    <g class="cur" visibility="hidden"><line y1="${T}" y2="${H - B}"/><circle r="6"/></g></svg><div class="tip hidden" aria-live="polite"></div></div>`;
}
/* marcas del eje: días o meses reales, sin encimarse */
function dateTicks(x0, x1, X, H) {
  const days = (x1 - x0) / DAY, out = [];
  if (days < 1) return `<text class="lbl" x="${X(x0)}" y="${H - 7}" text-anchor="middle">${fmtShort(x0)}</text>`;
  if (days > 75) {
    const d = startOfDay(x0); d.setDate(1); d.setMonth(d.getMonth() + 1);
    for (; +d <= x1; d.setMonth(d.getMonth() + 1)) out.push([+d, MONTHS_ES[d.getMonth()].slice(0, 3).toUpperCase() + (d.getMonth() === 0 ? ` ${String(d.getFullYear()).slice(2)}` : '')]);
  } else { const n = Math.min(4, Math.max(1, Math.floor(days))); for (let i = 0; i <= n; i++) out.push([x0 + (x1 - x0) * i / n, fmtShort(x0 + (x1 - x0) * i / n).toUpperCase()]); }
  const res = []; let prev = -99;
  for (const [t, s] of out) { const px = X(t); if (px - prev < 46) continue; prev = px;
    const a = px < 50 ? 'start' : px > 312 ? 'end' : 'middle'; res.push(`<text class="lbl" x="${px.toFixed(1)}" y="${H - 7}" text-anchor="${a}">${s}</text>`); }
  return res.join('');
}
function chartPoint(svg, clientX) {
  const c = CHARTS.get(svg.id); if (!c) return;
  const r = svg.getBoundingClientRect(), px = (clientX - r.left) / r.width * c.W;
  let b = c.pts[0]; for (const p of c.pts) if (Math.abs(p.px - px) < Math.abs(b.px - px)) b = p;
  const g = svg.querySelector('.cur'), tip = svg.parentNode.querySelector('.tip');
  g.setAttribute('visibility', 'visible'); g.querySelector('line').setAttribute('x1', b.px); g.querySelector('line').setAttribute('x2', b.px);
  g.querySelector('circle').setAttribute('cx', b.px); g.querySelector('circle').setAttribute('cy', b.py);
  tip.classList.remove('hidden'); tip.innerHTML = `<b>${esc(c.fmt(b.y))} ${esc(c.unit)}</b> <span>${fmtDay(b.x)}${b.note ? ' · ' + esc(b.note) : ''}</span>`;
  const f = b.px / c.W * r.width, w = tip.offsetWidth; tip.style.left = clamp(f - w / 2, 0, r.width - w) + 'px';
}
document.addEventListener('pointerdown', e => { const s = e.target.closest?.('svg.chart'); if (s) chartPoint(s, e.clientX); });
document.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) return; const s = e.target.closest?.('svg.chart'); if (s) chartPoint(s, e.clientX); });

/* barras: [{label, v, title, on}] */
function barChart(items, o = {}) {
  const W = 340, H = o.h || 140, B = 22, T = 18, max = Math.max(1, ...items.map(i => i.v)), bw = W / items.length, sh = v => v >= 1000 ? (v / 1000).toFixed(v >= 9950 ? 0 : 1) + 'k' : String(Math.round(v));
  const every = Math.ceil(items.length / 8);
  return `<svg class="bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || 'Barras')}">${items.map((it, i) => { const h = it.v / max * (H - B - T);
    return `<rect class="${it.on ? 'on' : ''} growy" x="${(i * bw + bw * 0.16).toFixed(1)}" y="${(H - B - h).toFixed(1)}" width="${(bw * 0.68).toFixed(1)}" height="${Math.max(it.v ? 2 : 0, h).toFixed(1)}" rx="3"><title>${esc(it.title || it.label)}</title></rect>
    ${i % every === (items.length - 1) % every ? `<text class="lbl" x="${(i * bw + bw / 2).toFixed(1)}" y="${H - 7}" text-anchor="middle">${esc(it.label)}</text>` : ''}
    ${it.v && items.length <= 13 ? `<text class="lbl v" x="${(i * bw + bw / 2).toFixed(1)}" y="${(H - B - h - 5).toFixed(1)}" text-anchor="middle">${sh(it.v)}</text>` : ''}`; }).join('')}</svg>`;
}

/* mapa de calor de actividad: columnas = semanas (lunes arriba) */
function heatmap(from, to) {
  const m0 = mondayOf(from), n = Math.floor(daysBetween(m0, mondayOf(to)) / 7) + 1, C = 15, G = 3, top = 16;
  let cells = '', months = '', prevM = -1, lastX = -99;
  for (let w = 0; w < n; w++) {
    const mon = addDays(m0, w * 7), x = w * (C + G);
    if (mon.getMonth() !== prevM) { if (x - lastX > 26) { months += `<text class="lbl" x="${x}" y="10">${MONTHS_ES[mon.getMonth()].slice(0, 3)}</text>`; lastX = x; } prevM = mon.getMonth(); }
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i); if (d < startOfDay(from) || d > to) continue;
      const di = dayInfo(dayKey(d)), cls = di.str && di.car ? 'both' : di.str ? (di.partial ? 'part' : 'str') : di.car ? 'car' : di.missed ? 'miss' : di.rest ? 'rest' : '';
      cells += `<rect class="h ${cls}" x="${x}" y="${top + i * (C + G)}" width="${C}" height="${C}" rx="4" ${di.sessions.length ? `data-a="dayView" data-d="${di.key}"` : ''}><title>${fmtDay(d)}: ${di.sessions.length ? di.sessions.map(s => esc(s.dayName)).join(', ') : di.missed ? 'planificado, sin registro' : di.rest ? 'descanso' : 'sin registro'}</title></rect>`;
    }
  }
  const W = Math.max(n * (C + G), 120);
  return `<div class="heat"><svg width="${W}" height="${top + 7 * (C + G)}" viewBox="0 0 ${W} ${top + 7 * (C + G)}" role="img" aria-label="Calendario de actividad">${months}${cells}</svg></div>
    <div class="legend"><span><i class="h str"></i>Fuerza</span><span><i class="h part"></i>Parcial</span><span><i class="h car"></i>Cardio</span><span><i class="h both"></i>Ambos</span><span><i class="h miss"></i>Sin registro</span></div>`;
}

// ---------- mapa muscular (figura propia, mitad izquierda reflejada) ----------
const FIG = 'M60 6c-7 0-11 5-11 12 0 6 3 11 6 13v5c-6 4-17 5-23 9-6 4-8 11-9 19l-4 24c-1 7-4 17-5 25-1 4 0 8 3 9s5-2 6-6l8-26 5-22 2-8c1 10 3 18 3 27-1 9-5 15-6 26-1 14 2 27 4 40 0 9-2 18-1 28 1 12 4 22 5 33 0 5-4 8-5 11 0 3 4 3 8 3s7-1 7-5l1-14c1-12 3-22 2-33 0-9 1-20 2-30l2-23';
const MUSCLE_FRONT = {
  shoulders: ['M33 46c-6 3-9 9-9 17 4 0 8-3 10-8 1-4 1-7-1-9z'],
  chest: ['M58 46c-8-2-17-2-22 1 0 7 1 14 6 17 6 3 12 1 16-2z'],
  biceps: ['M24 66c-3 6-4 13-4 19 3 2 7 1 8-2 3-6 5-12 5-19-3 2-6 3-9 2z'],
  abs: ['M58 66c-5 2-10 3-14 1 1 9 1 17 0 26 4 7 9 10 14 11z'],
  quads: ['M42 104c-4 11-4 24-1 38 2 7 5 10 9 9 5-4 7-20 7-36-5-2-11-6-15-11z'],
  calves: ['M42 166c-2 9 0 20 4 29 4-6 6-18 5-28-3 2-6 2-9-1z'],
};
const MUSCLE_BACK = {
  shoulders: ['M33 46c-6 3-9 9-9 16 5 0 10-3 13-9 0-3-1-6-4-7z'],
  back: ['M58 38c-6 4-13 6-20 8 1 5 0 9-2 13 2 12 6 21 9 27 5 1 9 1 13 0z'],
  triceps: ['M23 65c-3 6-4 13-4 20 3 2 7 1 8-2 3-6 6-12 6-19-3 2-7 2-10 1z'],
  glutes: ['M58 94c-6-3-13-2-16 4-2 7-1 14 3 17 5 2 10 0 13-4z'],
  hams: ['M42 119c-2 10-1 20 2 29 4 3 8 2 10-2 2-8 3-18 3-29-5 4-10 5-15 2z'],
  calves: ['M43 156c-4 9-3 19 1 28 4 2 7 0 8-4 2-8 2-17 0-25-3 2-6 3-9 1z'],
};
function muscleMap(counts) { // counts: {musculo: {d, s}}
  const max = Math.max(1, ...Object.keys(MUSCLES).map(m => counts[m] ? counts[m].d + counts[m].s * 0.25 : 0));
  const side = (M, label) => `<svg viewBox="0 0 120 242" role="group" aria-label="Vista ${label}">
    <g class="fig"><path d="${FIG}"/><path d="${FIG}" transform="matrix(-1 0 0 1 120 0)"/></g>
    ${Object.entries(M).map(([m, ps]) => { const c = counts[m] || { d: 0, s: 0 }, v = (c.d + c.s * 0.25) / max, on = c.d + c.s > 0;
      const st = on ? `style="fill:#ff672c;fill-opacity:${(0.16 + v ** 1.5 * 0.84).toFixed(2)}"` : '';
      return `<g class="mus" data-a="muscle" data-m="${m}" role="button" tabindex="0" aria-label="${MUSCLES[m]}: ${c.d} series directas" ${st}>${ps.map(p => `<path d="${p}"/><path d="${p}" transform="matrix(-1 0 0 1 120 0)"/>`).join('')}</g>`; }).join('')}
    <text class="lbl" x="60" y="239" text-anchor="middle">${label === 'frontal' ? 'Frente' : 'Espalda'}</text></svg>`;
  return `<div class="musmap">${side(MUSCLE_FRONT, 'frontal')}${side(MUSCLE_BACK, 'posterior')}</div>`;
}
