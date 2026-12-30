'use strict';
/* Beast — almacenamiento. Regla única: nunca perder datos.
   · localStorage 'beast.v1'  → estado S (la misma clave de siempre)
   · IndexedDB 'beast'        → fotos (sin cambios de esquema)
   · IndexedDB 'beast-safe'   → copias internas del estado (previa a 4.0, diaria y previa a una restauración) */

const STORE = 'beast.v1', SCHEMA = 4;
let S = null;
let loadError = null;   // {kind:'read'|'corrupt'|'migrate', raw}
let saveFailed = false;

// ---------- guardar ----------
/* devuelve true solo si el navegador aceptó el dato */
function save() {
  if (!S || loadError) return false; // sin estado válido no se escribe nada
  try { trackPlan(); } catch {}
  let ok = false;
  try { localStorage.setItem(STORE, JSON.stringify(S)); ok = true; } catch { ok = false; }
  if (ok === saveFailed) { saveFailed = !ok; paintSaveState(); }
  return ok;
}
/* para momentos críticos (terminar un entreno, restaurar): relee y compara */
function saveVerified() {
  if (!save()) return false;
  try { return localStorage.getItem(STORE) === JSON.stringify(S); } catch { return false; }
}
function paintSaveState() {
  const el = $('saveBad'); if (!el) return;
  el.classList.toggle('hidden', !saveFailed);
  if (saveFailed) el.innerHTML = `<span><b>No se está guardando.</b> El teléfono rechazó el guardado. No cierres la app y exporta un respaldo.</span><button class="btn sm" data-a="export">Exportar</button><button class="btn sm" data-a="retrySave">Reintentar</button>`;
}

// ---------- cargar ----------
function load() {
  loadError = null;
  let raw;
  try { raw = localStorage.getItem(STORE); } catch { S = null; loadError = { kind: 'read' }; return false; }
  if (raw == null) { S = defaultState(); S.needsSetup = true; S.schema = SCHEMA; prepare(S); return true; } // teléfono sin datos de Beast
  let d = null;
  try { d = JSON.parse(raw); } catch {}
  if (!d || typeof d !== 'object' || !Array.isArray(d.days)) { S = null; loadError = { kind: 'corrupt', raw }; return false; } // no se toca lo guardado
  try {
    if (!(d.schema >= SCHEMA)) { // copia intacta antes de la primera migración: una inmediata y otra en IndexedDB
      try { if (raw.length < 1.5e6 && localStorage.getItem(STORE + '.pre4') == null) localStorage.setItem(STORE + '.pre4', raw); } catch {}
      keepSafe('pre4', raw);
    }
    S = migrate(d);
    return true;
  } catch (e) { console.error(e); S = null; loadError = { kind: 'migrate', raw }; return false; }
}
/* migraciones aditivas e idempotentes: solo agregan campos que faltan */
function migrate(d) {
  // v1 (rutina de ejemplo en español): reemplaza la rutina y conserva el historial (igual que en 3.x)
  if (!d.program && !(d.version >= 2)) { const n = defaultState(); d.days = n.days; d.program = n.program; d.version = n.version; d.active = null; }
  prepare(d);
  d.schema = Math.max(SCHEMA, num(d.schema));
  return d;
}
const SETTINGS = { rest: 90, bar: 45, sound: true, keepAwake: true, splash: true, motion: 'auto', weeklyGoal: null, favs: [], showAll: false };
function prepare(d) {
  d.settings = Object.assign({}, SETTINGS, d.settings);
  if (!Array.isArray(d.settings.favs)) d.settings.favs = [];
  if (!Array.isArray(d.sessions)) d.sessions = [];
  for (const s of d.sessions) if (!Array.isArray(s.exercises)) s.exercises = [];
  if (!Array.isArray(d.routines)) d.routines = [];   // rutinas guardadas que no están activas
  if (!Array.isArray(d.plans)) d.plans = [];         // qué plan estaba activo desde cada fecha
  if (!Array.isArray(d.gyms)) d.gyms = [];
  normalizeDays(d.days, num(d.schema) >= SCHEMA);
  if (d.active && Array.isArray(d.active.exercises)) for (const e of d.active.exercises) if (!e.res) { // entreno en curso de una versión anterior
    const k = kindOf(e.cfg || { name: e.name });
    if (e.sets.some(s => s.done)) Object.assign(e, { res: e.bw ? 'bodyweight' : 'external', unit: 'reps', side: k.side, hand: k.hand });
    else Object.assign(e, { res: k.res, unit: k.unit, side: k.side, hand: k.hand, bw: isBWkind(k) });
  }
}
function normalizeDays(days, modern) {
  for (const d of days) {
    d.kind ||= 'weights';
    if (!Array.isArray(d.exercises)) d.exercises = [];
    if (d.cardio && d.cardio.desc === '5 min suave → 8–10 rondas de 30 s fuerte (9/10) + 90 s suave → 5 min suave. Nunca el día antes de pierna.') d.cardio.desc = 'Calienta · 5 min suaves\n8–10 rondas · 30 s fuertes (9/10) + 90 s suaves\nTermina · 5 min suaves\nNunca el día antes de pierna.';
    for (const c of d.exercises) {
      c.names ||= [c.name]; c.name ||= c.names[0];
      // antes, un descanso ≥ 2:30 convertía el ejercicio en básico; se respeta en rutinas viejas y ya no se aplica a las nuevas
      c.basic ??= modern ? false : c.rest >= 150;
      c.bw ??= c.names.map(n => BW_RE.test(n));
      if (c.notes) c.notes = c.notes.replace('2 series de aproximación antes. ', '');
    }
  }
}

// ---------- registro del plan activo ----------
/* guarda desde cuándo rige cada plan; así el cumplimiento nunca se inventa hacia atrás */
function planNow() {
  const act = S.days.filter(d => !d.daily), uniq = a => [...new Set(a)].sort();
  const wd = uniq(act.filter(d => d.kind !== 'cardio' && d.weekday != null).map(d => d.weekday));
  const cd = uniq(act.filter(d => d.kind === 'cardio' && d.weekday != null).map(d => d.weekday));
  const fixed = uniq([...wd, ...cd]), free = act.filter(d => d.kind !== 'cardio').length;
  const goal = S.settings.weeklyGoal || (fixed.length ? fixed.length : Math.min(7, free)) || null;
  return { wd, cd, goal, start: S.program?.start || null };
}
function trackPlan() {
  if (S.needsSetup || !Array.isArray(S.plans)) return;
  const p = planNow(), today = dayKey(), last = S.plans[S.plans.length - 1], sig = x => JSON.stringify([x.wd, x.cd, x.goal, x.start]);
  if (last && sig(last) === sig(p)) return;
  if (last && last.from === today) S.plans[S.plans.length - 1] = { from: today, ...p }; else S.plans.push({ from: today, ...p });
}

// ---------- copias internas ----------
let _safe;
function safeDB() {
  return _safe ||= new Promise((res, rej) => {
    let r; try { r = indexedDB.open('beast-safe', 1); } catch (e) { return rej(e); }
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result); r.onerror = () => { _safe = null; rej(r.error); };
  });
}
async function safeTx(mode, fn) {
  const db = await safeDB();
  return new Promise((res, rej) => { const t = db.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error); });
}
const safeRead = k => safeTx('readonly', s => s.get(k));
/* si IndexedDB falla, la copia previa a 4.0 también existe en localStorage */
async function safeGet(k) {
  let v = null, err = null; try { v = await safeRead(k); } catch (e) { err = e; }
  if (!v && k === 'pre4') { let raw = null; try { raw = localStorage.getItem(STORE + '.pre4'); } catch {} if (raw) { let at = Date.now(); try { const s = JSON.parse(raw).sessions; at = Math.max(...s.map(x => x.end || x.start)); if (!isFinite(at)) at = Date.now(); } catch {} return { at, raw }; } }
  if (err) throw err; return v;
}
const safePut = (k, v) => safeTx('readwrite', s => s.put(v, k));
/* 'pre4' se escribe una sola vez: es el original de antes de actualizar */
async function keepSafe(k, raw) { try { if (!(await safeRead(k))) await safePut(k, { at: Date.now(), raw }); } catch {} }
/* copia rotativa: una por día, conserva las dos últimas */
async function rotateSafe() {
  if (!S || S.needsSetup || !S.sessions.length && !Object.keys(S.body?.logs || {}).length) return;
  try {
    const a = await safeGet('last'), v = { at: Date.now(), raw: JSON.stringify(S) };
    if (a && dayKey(a.at) !== dayKey()) await safePut('prev', a);
    await safePut('last', v);
  } catch {}
}
async function safeList() {
  const out = [];
  for (const [k, label] of [['last', 'Copia automática más reciente'], ['prev', 'Copia automática anterior'], ['preimport', 'Antes de la última restauración'], ['prereset', 'Antes de borrar todo'], ['pre4', 'Antes de actualizar a 4.0']])
    try { const v = await safeGet(k); if (v) { let n = 0; try { n = JSON.parse(v.raw).sessions.length; } catch {} out.push({ k, label, at: v.at, n }); } } catch {}
  return out;
}

// ---------- fotos (IndexedDB) ----------
let _db;
function idb() {
  return _db ||= new Promise((res, rej) => {
    let r; try { r = indexedDB.open('beast', 1); } catch (e) { _db = null; return rej(e); }
    r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
    r.onsuccess = () => res(r.result); r.onerror = () => { _db = null; rej(r.error); };
  });
}
async function photoTx(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => { const t = db.transaction('photos', mode), q = fn(t.objectStore('photos'));
    t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error || new Error('photos')); });
}
const photoAll = () => photoTx('readonly', s => s.getAll());
const photoGet = id => photoTx('readonly', s => s.get(id));
let photoMetaCache = null;
const photoPut = p => { photoMetaCache = null; return photoTx('readwrite', s => s.put(p)); };
const photoDel = id => { photoMetaCache = null; return photoTx('readwrite', s => s.delete(id)); };
/* solo fecha y pose, recorriendo una por una: no carga todas las imágenes en memoria */
async function photoMeta() {
  if (photoMetaCache) return photoMetaCache;
  const out = [];
  await photoTx('readonly', s => { const q = s.openCursor(); q.onsuccess = () => { const c = q.result; if (c) { out.push({ id: c.value.id, date: c.value.date, pose: c.value.pose }); c.continue(); } }; });
  return photoMetaCache = out.sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- respaldo ----------
async function exportData() {
  if (!S && !loadError?.raw) return toast('No hay datos que exportar.', true);
  let photos = [], missing = false;
  try { photos = await photoAll(); }
  catch {
    if (!(await ask('No se pudieron leer tus fotos', 'Puedes exportar el respaldo sin fotos. El archivo quedará marcado como incompleto.', 'Exportar sin fotos'))) return;
    missing = true;
  }
  const body = S ? JSON.stringify({ ...S, photos, ...(missing ? { photosMissing: true } : {}) }) : loadError.raw;
  const file = new File([body], `beast-respaldo-${dayKey()}${missing ? '-SIN-FOTOS' : ''}.json`, { type: 'application/json' });
  const r = await shareFile(file, 'Respaldo Beast');
  if (r === 'cancelled') return toast('Exportación cancelada.');
  if (S) { S.lastBackup = Date.now(); if (!saveFailed) save(); render(); }
  toast(r === 'shared' ? 'Respaldo entregado. Confirma que quedó guardado donde lo enviaste.' : 'Respaldo descargado. Confirma que el archivo está en Descargas.', false, 5000);
}
const okId = v => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : uid();
/* valida un respaldo completo y corrige solo lo que podría romper la app. No borra campos desconocidos */
function checkBackup(d) {
  const err = [];
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { err: ['El archivo no contiene datos de Beast.'] };
  if (d.beastRoutine) return { err: ['Este archivo es una rutina compartida, no un respaldo. Cárgalo desde Rutina.'] };
  if (!Array.isArray(d.days)) err.push('Falta la rutina.');
  if (!Array.isArray(d.sessions)) err.push('Falta el historial.');
  if (err.length) return { err };
  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  if (!d.days.every(x => isObj(x) && typeof x.name === 'string')) err.push('La rutina está dañada.');
  if (!d.sessions.every(s => isObj(s) && num(s.start) > 0 && Array.isArray(s.exercises) && s.exercises.every(e => isObj(e) && Array.isArray(e.sets) && e.sets.every(isObj)))) err.push('El historial está dañado.');
  if (d.body != null && !isObj(d.body)) err.push('Los datos corporales están dañados.');
  if (d.photos != null && !(Array.isArray(d.photos) && d.photos.every(p => isObj(p) && typeof p.data === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]*$/.test(p.data) && /^\d{4}-\d\d-\d\d$/.test(p.date)))) err.push('Las fotos del archivo están dañadas.');
  if (err.length) return { err };
  const photos = (d.photos || []).map(p => ({ ...p, id: okId(p.id), pose: ['Frente', 'Lado', 'Espalda'].includes(p.pose) ? p.pose : 'Frente' }));
  const st = { ...d }; delete st.photos; delete st.needsSetup; const missing = !!st.photosMissing; delete st.photosMissing;
  for (const x of st.days) { x.id = okId(x.id); if (!Array.isArray(x.exercises)) x.exercises = [];
    if (x.kind === 'cardio') { x.cardio = isObj(x.cardio) ? x.cardio : {}; x.cardio = { ...x.cardio, desc: String(x.cardio.desc ?? ''), mins: num(x.cardio.mins) || 30, options: Array.isArray(x.cardio.options) ? x.cardio.options.map(o => String(o ?? '')) : [''] }; }
    x.exercises = x.exercises.filter(c => isObj(c) && (c.name || c.names?.[0])).map(cleanCfg); x.weekday = [0, 1, 2, 3, 4, 5, 6].includes(x.weekday) ? x.weekday : null; }
  for (const s of st.sessions) { s.id = okId(s.id); s.start = num(s.start); if (s.end != null) s.end = num(s.end); for (const e of s.exercises) { e.name = String(e.name ?? e.key ?? 'Ejercicio'); e.key = String(e.key ?? keyOf(e.name)); } }
  if (st.body?.logs) { const L = {}; for (const [k, v] of Object.entries(st.body.logs)) if (/^\d{4}-\d\d-\d\d$/.test(k) && isObj(v)) { L[k] = v; for (const f of LOG_NUM) if (has(v[f])) v[f] = num(v[f]); } st.body.logs = L; }
  if (st.body) for (const f of Object.keys(bodyDefaults())) if (typeof bodyDefaults()[f] === 'number' && has(st.body[f])) st.body[f] = num(st.body[f]);
  if (st.settings) { st.settings.rest = num(st.settings.rest) || 90; st.settings.bar = num(st.settings.bar) || 45; }
  if (st.program && !/^\d{4}-\d\d-\d\d$/.test(st.program.start)) st.program.start = dayKey(mondayOf(Date.now()));
  if (st.active && !(isObj(st.active) && Array.isArray(st.active.exercises))) st.active = null;
  return { err: [], state: st, photos, missing };
}
/* números y opciones válidas en un ejercicio que llega de un archivo */
function cleanCfg(c) {
  const names = (Array.isArray(c.names) && c.names.length ? c.names : [c.name]).slice(0, 3).map(n => String(n || c.name || ''));
  const o = { ...c, id: okId(c.id), names, name: String(c.name || names[0]), sets: clamp(Math.round(num(c.sets)) || 3, 1, 20), repMin: Math.max(1, Math.round(num(c.repMin)) || 8), inc: num(c.inc) || 5, rest: num(c.rest) || 90, notes: String(c.notes ?? '') };
  o.repMax = Math.max(o.repMin, Math.round(num(c.repMax)) || o.repMin);
  if (has(c.startW)) o.startW = num(c.startW);
  if (Array.isArray(c.kinds)) o.kinds = c.kinds.slice(0, 3).map(cleanKind); else delete o.kinds;
  return o;
}
function cleanKind(k) {
  if (!k || typeof k !== 'object') return null;
  const o = {};
  if (RES[k.res]) o.res = k.res; if (UNITS[k.unit]) o.unit = k.unit; if (MUSCLES[k.primary]) o.primary = k.primary; if (EQUIP[k.equip]) o.equip = k.equip;
  if (typeof k.side === 'boolean') o.side = k.side; if (typeof k.hand === 'boolean') o.hand = k.hand;
  return Object.keys(o).length ? o : null;
}
const LOG_NUM = ['w', 'steps', 'kcal', 'prot', 'waist', 'chest', 'arm', 'thigh', 'hip', 'neck', 'bf'];
let staged = null; // restauración en espera de confirmación
async function importData(file) {
  const c = checkBackup(await readJSON(file));
  if (c.err.length) return toast(c.err.length > 1 ? 'Respaldo no válido: ' + c.err.join(' ') : c.err[0], true);
  try { c.state = migrate(c.state); } catch { return toast('Ese respaldo no se pudo leer. Tus datos no cambiaron.', true); }
  staged = c;
  const ses = c.state.sessions, last = ses.length ? Math.max(...ses.map(s => s.end || s.start)) : null, act = S && S.active;
  const li = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`;
  openSheet(`<h2>Restaurar respaldo</h2><p class="muted small">Revisa el contenido. Nada cambia hasta que confirmes.</p>
    <ul class="exlist">${li('Entrenos', fmtInt(ses.length))}${last ? li('Último entreno', fmtDay(last)) : ''}${li('Días de rutina', c.state.days.length)}${li('Días con datos corporales', fmtInt(Object.keys(c.state.body?.logs || {}).length))}${li('Fotos', fmtInt(c.photos.length))}</ul>
    ${c.missing ? '<p class="note warn">Este respaldo se exportó sin fotos. Las fotos que ya tienes en el teléfono se conservan.</p>' : ''}
    ${S && !S.needsSetup ? `<p class="note">Reemplaza tus datos actuales (${plural(S.sessions.length, 'entreno', 'entrenos')}). Antes se guarda una copia interna para poder deshacerlo.</p>` : ''}
    ${act ? `<fieldset class="choice"><legend>Tienes un entreno en curso</legend><label><input type="radio" name="impAct" value="keep" checked> Conservarlo y seguir después de restaurar</label><label><input type="radio" name="impAct" value="drop"> Descartarlo</label></fieldset>` : ''}
    <button class="btn primary big" data-a="impOk">Restaurar</button><button class="btn wide" data-a="close">Cancelar</button>`);
}
async function applyImport() {
  const c = staged; if (!c) return;
  const keep = S && S.active && document.querySelector('[name=impAct]:checked')?.value !== 'drop' ? S.active : null;
  const btn = document.querySelector('[data-a=impOk]'); if (btn) { btn.disabled = true; btn.textContent = 'Restaurando…'; }
  const before = S, hadErr = loadError;
  const fail = async (msg, newIds) => { S = before; loadError = hadErr; if (S) save(); for (const id of newIds || []) try { await photoDel(id); } catch {} staged = null; closeSheet(); toast(msg, true); render(); };
  // 1. copia del estado actual  2. fotos, en una sola operación  3. estado, verificado
  if (before && !before.needsSetup) try { await safePut('preimport', { at: Date.now(), raw: JSON.stringify(before) }); }
  catch { if (!(await ask('No se pudo crear la copia interna', 'Si continúas no podrás deshacer la restauración.', 'Continuar', true))) return fail('Restauración cancelada. Tus datos no cambiaron.'); }
  let added = [];
  if (c.photos.length) try {
    const have = new Set((await photoMeta()).map(p => p.id));
    added = c.photos.filter(p => !have.has(p.id)).map(p => p.id);
    photoMetaCache = null;
    await photoTx('readwrite', s => { for (const p of c.photos) if (!have.has(p.id)) s.put(p); });
  } catch { return fail('No se pudieron guardar las fotos (¿poco espacio?). Tus datos no cambiaron.', added); }
  loadError = null; S = c.state; S.active = keep || c.state.active || null;
  if (!saveVerified()) return fail('El teléfono no aceptó el guardado. Tus datos anteriores siguen intactos.', added);
  staged = null; closeSheet(); syncMotion(); render(); scrollTo(0, 0);
  toast(`Respaldo restaurado · ${plural(S.sessions.length, 'entreno', 'entrenos')}${c.photos.length ? ` · ${plural(c.photos.length, 'foto', 'fotos')}` : ''}`);
}
async function restoreSafe(k) {
  let v = null; try { v = await safeGet(k); } catch {}
  if (!v) return toast('No se pudo leer esa copia.', true);
  let d; try { d = migrate(JSON.parse(v.raw)); } catch { return toast('Esa copia está dañada.', true); }
  if (!(await ask('¿Volver a esta copia?', `${fmtDay(v.at)} · ${plural(d.sessions.length, 'entreno', 'entrenos')}. Tu estado actual se guarda antes, así que puedes deshacerlo. Las fotos no cambian.`, 'Volver a esta copia'))) return;
  const before = S, he = loadError, act = S && S.active;
  if (before && !before.needsSetup) try { await safePut('preimport', { at: Date.now(), raw: JSON.stringify(before) }); } catch { return toast('No se pudo crear la copia de seguridad. No se cambió nada.', true); }
  loadError = null; S = d; if (act) S.active = act;
  if (!saveVerified()) { S = before; loadError = he; if (S) save(); return toast('El teléfono no aceptó el guardado. Tus datos siguen intactos.', true); }
  closeSheet(); render(); toast('Copia recuperada');
}

// ---------- pantalla de recuperación ----------
function viewRecovery() {
  const t = { read: ['No se pudo leer el almacenamiento', 'El teléfono no dejó abrir tus datos. Suele ser temporal: cierra la app y vuelve a abrirla.'],
    corrupt: ['Tus datos no se pudieron abrir', 'El archivo guardado está dañado. Beast no lo modificó ni lo reemplazó.'],
    migrate: ['La actualización no se completó', 'Hubo un error al preparar tus datos para esta versión. El original sigue guardado, sin cambios.'] }[loadError.kind];
  setTimeout(fillSafe, 0);
  return `<h1>${t[0]}</h1><p class="muted">${t[1]}</p>
    <button class="btn primary big" data-a="retryLoad">Reintentar</button>
    <div class="card"><h3>Copias internas</h3><ul class="exlist" id="recList"><li class="muted small">Buscando…</li></ul></div>
    <div class="card"><h3>Otras opciones</h3><div class="stack">
      ${loadError.raw ? '<button class="btn wide" data-a="export">Exportar los datos tal como están</button>' : ''}
      <label class="btn wide">Restaurar un respaldo<input type="file" id="importIn" accept="application/json,.json" hidden></label>
      ${loadError.raw ? '<button class="btn wide danger" data-a="startFresh">Empezar de cero</button>' : ''}</div></div>`;
}
async function fillSafe() { const l = await safeList(), el = $('recList'); if (el) el.innerHTML = l.length ? l.map(safeRow).join('') : '<li class="muted small">Todavía no hay copias internas en este teléfono.</li>'; return l.length; }
const safeRow = c => `<li><span>${c.label}<br><span class="muted small">${fmtDay(c.at)} · ${plural(c.n, 'entreno', 'entrenos')}</span></span><button class="btn sm" data-a="safeBack" data-k="${c.k}">Recuperar</button></li>`;
async function startFresh() {
  if (!(await ask('¿Empezar de cero?', 'Los datos dañados se conservan aparte en este teléfono, pero la app abrirá vacía.', 'Empezar de cero', true))) return;
  try { localStorage.setItem(`${STORE}.dañado-${dayKey()}`, loadError.raw); }
  catch { try { await safePut('damaged-' + Date.now(), { at: Date.now(), raw: loadError.raw }); } catch { return toast('No se pudo apartar la copia dañada. No se cambió nada.', true); } }
  loadError = null; S = defaultState(); S.needsSetup = true; S.schema = SCHEMA; prepare(S); render();
}
async function resetAll() {
  if (!(await ask('¿Borrar todos tus datos?', 'Rutinas, historial, peso y metas. Exporta un respaldo antes si lo quieres conservar.', 'Continuar', true))) return;
  let n = 0; try { n = (await photoMeta()).length; } catch {}
  if (!(await ask('Última confirmación', 'La app volverá al inicio. Queda una copia interna en este teléfono por si te arrepientes.', 'Borrar todo', true))) return;
  try { await safePut('prereset', { at: Date.now(), raw: JSON.stringify(S) }); } catch { if (!(await ask('No se pudo crear la copia interna', 'Si continúas, no habrá forma de recuperar los datos.', 'Borrar de todos modos', true))) return; }
  if (n && await ask(`¿Borrar también tus ${plural(n, 'foto', 'fotos')}?`, 'Las fotos no tienen copia interna.', 'Borrar fotos', true, 'Conservar fotos')) try { photoMetaCache = null; await photoTx('readwrite', s => s.clear()); } catch { toast('No se pudieron borrar las fotos.', true); }
  const old = S; S = defaultState(); S.needsSetup = true; S.schema = SCHEMA; prepare(S); if (!save()) { S = old; return toast('No se pudo completar. No se borró nada.', true); }
  drafts = {}; keepDrafts(); closeSheet(); goTab('hoy', true); scrollTo(0, 0);
}
