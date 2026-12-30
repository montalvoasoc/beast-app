'use strict';
/* Beast — utilidades, iconos SVG, hojas, avisos y movimiento. Se carga primero. */

// ---------- utilidades ----------
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const keyOf = n => String(n).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
const has = v => v !== '' && v != null; // distingue 0 de "sin dato"
const fmtW = w => (Math.round(w * 10) / 10).toLocaleString('en-US');
const fmtInt = n => Math.round(n).toLocaleString('en-US');
const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const roundTo = (x, step) => Math.round(x / step) * step;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const e1rm = (w, r) => r <= 0 ? 0 : r === 1 ? w : w * (1 + r / 30); // fórmula de Epley
const $ = id => document.getElementById(id);
const plural = (n, one, many) => `${fmtInt(n)} ${n === 1 ? one : many}`;
const sum = a => a.reduce((x, y) => x + y, 0);

// ---------- fechas ----------
const DAY = 864e5;
const DAYS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const dayKey = (t = new Date()) => { const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const parseDay = k => new Date(k + 'T00:00:00');
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d; };
const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d; };
const daysBetween = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / DAY);
function mondayOf(t) { const d = startOfDay(t); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
const fmtDate = t => new Date(t).toLocaleDateString('es-DO', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtShort = t => { const d = new Date(t); return `${d.getDate()} ${MONTHS_ES[d.getMonth()].slice(0, 3)}`; };
const fmtDay = t => { const d = new Date(t); return `${fmtShort(d)} ${d.getFullYear()}`; };
const fmtTime = t => new Date(t).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' });
function hms(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s % 60).padStart(2, '0');
}

// ---------- iconos propios (trazo de 24×24) ----------
const ICONS = {
  hoy: '<path d="M4 11 12 4l8 7v8.5a.5.5 0 0 1-.5.5H15v-6H9v6H4.5a.5.5 0 0 1-.5-.5z"/>',
  rutina: '<path d="M5 5.5h14V20H5zM8.5 3v4M15.5 3v4M8.5 11.5h7M8.5 15.5h4.5"/>',
  cuerpo: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20.5c0-4.5 2.800-7 7-7s7 2.5 7 7"/>',
  progreso: '<path d="M5 20v-5M12 20V10M19 20V4"/>',
  ajustes: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9M15 5.5v5M9 13.5v5"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5M12 2.5V6"/>',
  trofeo: '<path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0zM7.5 5.5H4.200c0 3 1.300 4.700 3.700 5M16.5 5.5h3.300c0 3-1.300 4.700-3.700 5M12 14v3.5M8 20.5h8M9.5 20.5c0-2 1-3 2.5-3s2.5 1 2.5 3"/>',
  peso: '<path d="M4.5 5h15v15h-15z"/><path d="M8 11.5a4.5 4.5 0 0 1 8 0zM12 11.5l1.5-2.5"/>',
  camara: '<path d="M3.5 7.5H8L9.5 5h5L16 7.5h4.5V19h-17z"/><circle cx="12" cy="13" r="3.5"/>',
  calendario: '<path d="M4 5.5h16V20H4zM4 10h16M8.5 3v4.5M15.5 3v4.5"/>',
  cambiar: '<path d="M4 8.5h14l-3.5-3.5M20 15.5H6l3.5 3.5"/>',
  descanso: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  editar: '<path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM13.5 7l3.5 3.5"/>',
  stats: '<path d="M4 20h16M4 15l5-5 4 3 7-8M15.5 5H20v4.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  mas: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>',
  der: '<path d="M9 5l7 7-7 7"/>', izq: '<path d="M15 5l-7 7 7 7"/>', abajo: '<path d="M5 9l7 7 7-7"/>', arriba: '<path d="M5 15l7-7 7 7"/>',
  cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
  fuego: '<path d="M12 3c.5 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2.5 1.200-3.700 2-5 .7 1.5 1.300 2 2 2.300C10 8.5 10.5 5.5 12 3z"/>',
  comida: '<path d="M7 3v7.5M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 10.5V21M17 21v-7.5M17 13.5c-2 0-2.5-2-2.5-5S15.5 3 17 3z"/>',
  proteina: '<path d="M5 19l3-3M4 17.5l2.5 2.5M8 16c-1.5-5 2-11 7.5-11 3.5 0 5 2.5 4 5.5-1.5 4.5-7 7-11.5 5.5z"/>',
  pasos: '<path d="M7.5 4c2 0 2.5 2.5 2.5 4.5S9.300 12 7.5 12 5 10.5 5 8.5 5.5 4 7.5 4zM5.5 14.5h4c0 2-.5 3-2 3s-2-1-2-3zM16.5 7c2 0 2.5 2.5 2.5 4.5S18.300 15 16.5 15 14 13.5 14 11.5 14.5 7 16.5 7zM14.5 17.5h4c0 2-.5 3-2 3s-2-1-2-3z"/>',
  regla: '<path d="M3 8.5h18v7H3zM7 8.5v3M11 8.5v4M15 8.5v3M19 8.5v3"/>',
  compartir: '<path d="M12 15V3.5M8 7l4-3.5L16 7M6 11H4.5v9.5h15V11H18"/>',
  bajar: '<path d="M12 4v11.5M8 12l4 3.5 4-3.5M4.5 20h15"/>', subir: '<path d="M12 16V4.5M8 8l4-3.5L16 8M4.5 20h15"/>',
  buscar: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  puntos: '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3"/>',
  play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
  bandera: '<path d="M6 21V4h12l-2.5 4L18 12H6"/>',
  rayo: '<path d="M13 3L5 13.5h6L10 21l9-11h-6.5z"/>',
  estrella: '<path d="M12 4l2.5 5.200 5.5.8-4 4 1 5.700-5-2.700-5 2.700 1-5.700-4-4 5.5-.8z"/>',
  agarre: '<path d="M8 7h8M8 12h8M8 17h8"/>',
  copiar: '<path d="M8.5 8.5H20V20H8.5zM15.5 8.5V4H4v11.5h4.5"/>',
  borrar: '<path d="M5 7h14M9.5 7V4.5h5V7M7 7l1 13h8l1-13M10.5 11v5.5M13.5 11v5.5"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
  sonido: '<path d="M4.5 9.5H8L12.5 6v12L8 14.5H4.5zM15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>',
  gym: '<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>',
  cardio: '<path d="M3 12.5h4l2-5 4 10 2.5-7 1.5 2h4"/>',
  escudo: '<path d="M12 3.5l7.5 3v5c0 4.5-3 7.700-7.5 9-4.5-1.300-7.5-4.5-7.5-9v-5z"/>',
  nota: '<path d="M5 4h14v11l-5 5H5zM14 20v-5h5M8.5 8.5h7M8.5 12h4"/>',
  meta: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12h.01" stroke-width="3"/>',
  expandir: '<path d="M4.5 9.5v-5h5M19.5 14.5v5h-5M4.5 4.5l6 6M19.5 19.5l-6-6"/>',
};
const ico = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

// Marca BEAST: letras de bloque dibujadas a mano, inclinadas y con un corte de velocidad
const MARK_PATHS = [
  'M0 0H46L58 11V28L51 36 58 44V61L46 72H0ZM18 15V28.5H40V15ZM18 43.5V57H40V43.5Z',
  'M67 0H119L115 16H85V28H111V44H85V56H119V72H67Z',
  'M145 0H171L190 72H170.5L167.5 59H148.5L145.5 72H126ZM152 44H164L158 19Z',
  'M209 0H251L247 16H215V28H239L251 39V61L239 72H197V56H233V44H209L197 33V11Z',
  'M257 0H315L311 16H295V72H277V16H257Z'];
const wordmark = (cls = '') => `<svg class="mark ${cls}" viewBox="-2 -2 334 76" role="img" aria-label="BEAST">
  <defs><mask id="cut${cls}"><rect x="-20" y="-10" width="380" height="100" fill="#fff"/><path d="M-10 53 340 25" stroke="#000" stroke-width="3.5"/></mask></defs>
  <g transform="translate(14 0) skewX(-11)" mask="url(#cut${cls})" fill="currentColor" fill-rule="evenodd">${MARK_PATHS.map(d => `<path d="${d}"/>`).join('')}</g></svg>`;

// ---------- movimiento ----------
const sysReduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const motionOK = () => !sysReduce.matches && !(typeof S !== 'undefined' && S && S.settings && S.settings.motion === 'reduce');
const syncMotion = () => document.body.classList.toggle('nomotion', !motionOK());
const EASE = 'cubic-bezier(.2,.8,.2,1)';
let running = [];
function anim(el, frames, o) {
  if (!el || !el.animate || !motionOK()) return null;
  const a = el.animate(frames, { easing: EASE, fill: 'backwards', ...o });
  running.push(a); a.onfinish = a.oncancel = () => { running = running.filter(x => x !== a); };
  return a;
}
function stopAnims() { running.forEach(a => { try { a.cancel(); } catch {} }); running = []; counters.forEach(c => c.stop()); counters.clear(); }
const counters = new Set();
/* contador que sube suave; el texto final ya está en el DOM, así que nunca se pierde el dato */
function countUp(el, from, to, fmt, ms = 650) {
  if (!motionOK() || !isFinite(from) || !isFinite(to) || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now(); let raf;
  const c = { stop() { cancelAnimationFrame(raf); el.textContent = fmt(to); } };
  const step = t => { const p = clamp((t - t0) / ms, 0, 1), k = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(from + (to - from) * k);
    if (p < 1) raf = requestAnimationFrame(step); else counters.delete(c); };
  counters.add(c); raf = requestAnimationFrame(step);
}
const FMT = { w: v => v.toFixed(1), i: fmtInt, p: v => Math.round(v) + '%' };
const seenFx = new Set();
/* anima una vista solo la primera vez que se ve en la sesión (no en cada reconstrucción) */
function enterFx(root, key) {
  if (seenFx.has(key)) return;
  seenFx.add(key);
  if (!motionOK()) return;
  root.querySelectorAll('[data-count]').forEach(el => countUp(el, num(el.dataset.from || 0), num(el.dataset.count), FMT[el.dataset.fmt || 'i']));
  [...root.children].slice(0, 9).forEach((c, i) => anim(c, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: i * 35 }));
  drawFx(root);
}
function drawFx(root) {
  root.querySelectorAll('path.draw').forEach(p => { let L = 0; try { L = p.getTotalLength(); } catch {} if (!L) return;
    anim(p, [{ strokeDasharray: `${L}`, strokeDashoffset: L }, { strokeDasharray: `${L}`, strokeDashoffset: 0 }], { duration: 700 }); });
  root.querySelectorAll('.growy').forEach((r, i) => anim(r, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 420, delay: Math.min(i, 14) * 25 }));
  root.querySelectorAll('.growx').forEach(r => anim(r, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 520 }));
  root.querySelectorAll('.ring .val').forEach(r => { const L = num(r.getAttribute('stroke-dasharray'));
    anim(r, [{ strokeDashoffset: r.dataset.full }, { strokeDashoffset: r.getAttribute('stroke-dashoffset') }], { duration: 800 }); });
}
const pbar = (pct, cls = '') => `<div class="pbar ${cls}"><i class="growx" style="width:${clamp(pct || 0, 0, 100).toFixed(1)}%"></i></div>`;
function ring(pct, size = 120, inner = '') {
  const r = 52, C = 2 * Math.PI * r, off = C * (1 - clamp(pct, 0, 100) / 100);
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 120 120"><circle class="trk" cx="60" cy="60" r="${r}"/>
    <circle class="val" cx="60" cy="60" r="${r}" stroke-dasharray="${C.toFixed(1)}" data-full="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg><div>${inner}</div></div>`;
}

// ---------- hoja inferior ----------
let sheetDirty = false, sheetFocus = null, sheetOnClose = null;
function openSheet(html, o = {}) {
  const sh = $('sheet'); if (sh.classList.contains('hidden')) sheetFocus = document.activeElement;
  $('pr').classList.add('hidden'); sheetDirty = false; sheetOnClose = o.onClose || null;
  const swap = !sh.classList.contains('hidden');
  sh.innerHTML = `<div class="panel ${o.cls || ''}" role="dialog" aria-modal="true" tabindex="-1"><div class="grab"></div>
    <button class="xbtn" data-a="close" aria-label="Cerrar">${ico('cerrar')}</button>${html}</div>`;
  sh.classList.remove('hidden'); document.body.classList.add('locked');
  const p = sh.firstChild; p.focus({ preventScroll: true });
  if (!swap) { anim(p, [{ transform: 'translateY(60px)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 220 }); anim(sh, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); }
}
function closeSheet() {
  const sh = $('sheet'); if (sh.classList.contains('hidden')) return;
  sh.classList.add('hidden'); sh.innerHTML = ''; sheetDirty = false; document.body.classList.remove('locked');
  const f = sheetOnClose; sheetOnClose = null; if (f) f();
  if (sheetFocus && document.contains(sheetFocus)) sheetFocus.focus({ preventScroll: true });
}
async function tryCloseSheet() { // toque fuera o Escape: no perder lo escrito
  if (sheetDirty && !(await ask('¿Salir sin guardar?', 'Lo que escribiste en esta ventana se perderá.', 'Salir sin guardar', true))) return;
  closeSheet();
}
/* pregunta propia; devuelve true/false. Va por encima de cualquier hoja abierta */
function ask(title, text, okLabel = 'Aceptar', danger = false, cancelLabel = 'Cancelar') {
  return new Promise(res => {
    const el = $('ask'), prev = document.activeElement;
    el.innerHTML = `<div class="askbox" role="alertdialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${text ? `<p class="muted lines">${esc(text)}</p>` : ''}
      <button class="btn ${danger ? 'danger solid' : 'primary'} wide" id="askOk">${esc(okLabel)}</button><button class="btn wide" id="askNo">${esc(cancelLabel)}</button></div>`;
    el.classList.remove('hidden'); $('askNo').focus();
    anim(el.firstChild, [{ transform: 'scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160 });
    const done = v => { el.classList.add('hidden'); el.innerHTML = ''; prev?.focus?.({ preventScroll: true }); res(v); };
    $('askOk').onclick = () => done(true); $('askNo').onclick = () => done(false);
    el.onclick = e => { if (e.target === el) done(false); };
  });
}

// ---------- avisos ----------
let toastH;
function toast(msg, bad, ms = 3200) {
  const t = $('toast'); t.innerHTML = `<span>${esc(msg)}</span>`; t.className = 'toast' + (bad ? ' bad' : '');
  anim(t, [{ opacity: 0, transform: 'translateY(-12px)' }, { opacity: 1, transform: 'none' }], { duration: 180 });
  clearTimeout(toastH); toastH = setTimeout(() => t.classList.add('hidden'), bad ? 5000 : ms);
}
function toastAction(msg, label, fn) {
  toast(msg, false, 6500);
  const b = document.createElement('button'); b.className = 'tbtn'; b.textContent = label;
  b.onclick = () => { $('toast').classList.add('hidden'); fn(); }; $('toast').append(b);
}

// ---------- archivos ----------
async function shareFile(file, title) { // 'shared' | 'downloaded' | 'cancelled'
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title }); return 'shared'; }
  } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'downloaded';
}
const readText = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsText(file); });
async function readJSON(file) { try { return JSON.parse(await readText(file)); } catch { return null; } }

// ---------- marco fijo: logo y navegación ----------
$('brand').innerHTML = wordmark();
{ const sp = $('splash'); if (sp) sp.querySelector('.spm').innerHTML = wordmark('sp'); }
$('nav').insertAdjacentHTML('beforeend', [['hoy', 'Hoy'], ['rutina', 'Rutina'], ['cuerpo', 'Cuerpo'], ['progreso', 'Progreso'], ['ajustes', 'Ajustes']].map(([t, l]) => `<button data-a="tab" data-tab="${t}">${ico(t)}<span>${l}</span></button>`).join(''));
