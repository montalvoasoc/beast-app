'use strict';
/* Beast — plantillas y configuración inicial.
   La configuración SOLO aparece cuando el teléfono no tiene ningún dato de Beast guardado
   (o después de "Borrar todos los datos"). Nunca toca datos existentes. */

let setupPick = 'template', setupRoutine = null;

// ---------- plantillas ----------
const F = (names, sets, a, b, o = {}) => ex(names, sets, a, b, { failure: true, ...o });
function manunisRoutine() {
  return {
    name: 'Manunis Routine',
    program: null,
    notes: '5-day split sin días fijos. Todos los sets son al fallo.\n' +
      '• No hagas seguidos el Día 1 y el 4, ni el Día 2 y el 5: repiten músculos. (Siguiendo el orden de la app nunca pasa.)\n' +
      '• Al pasar del rango de reps, sube el peso la próxima vez.\n' +
      '• Si estás empezando, deja 1–2 reps sin hacer en cada set durante las primeras semanas.\n' +
      '• Cardio: 30 min caminando inclinado, todos los días.',
    days: [
      { id: uid(), name: 'Día 1 — Pecho y tríceps (A)', weekday: null, kind: 'weights', exercises: [
        F('Incline Dumbbell Press', 2, 12, 12, { notes: 'Ten a alguien cuidándote o para una rep antes del fallo.' }),
        F('Machine Fly', 3, 10, 15),
        F('Cable Triceps Pushdown', 2, 10, 15),
        F('Overhead Dumbbell Extension', 3, 10, 15)] },
      { id: uid(), name: 'Día 2 — Espalda y bíceps (A)', weekday: null, kind: 'weights', exercises: [
        F('Lat Pulldown', 3, 8, 12),
        F('Row Machine', 2, 8, 12),
        F('Standing Lat Pulldown', 2, 12, 15, { notes: 'Brazos rectos.' }),
        F('Dumbbell Curl', 3, 8, 12),
        F('Dumbbell Hammer Curl', 2, 8, 12)] },
      { id: uid(), name: 'Día 3 — Pierna y hombro', weekday: null, kind: 'weights', exercises: [
        F('Leg Press', 3, 10, 12, { inc: 10, notes: 'Cuádriceps.' }),
        F('Seated Leg Curl', 3, 10, 15, { notes: 'Femorales.' }),
        F('Hip Thrust Machine', 2, 10, 12, { inc: 10, notes: 'Glúteos.' }),
        F('Standing Calf Raise', 3, 12, 15, { inc: 10, notes: 'Pantorrilla.' }),
        F('Lateral Raise', 3, 12, 15, { inc: 2.5, notes: 'Hombro.' })] },
      { id: uid(), name: 'Día 4 — Pecho y tríceps (B)', weekday: null, kind: 'weights', exercises: [
        F('Incline Machine Press', 2, 8, 12),
        F('Cable Crossover', 3, 12, 15),
        F('Single-Arm Cable Pushdown', 2, 10, 15, { notes: 'Reps por brazo.' }),
        F('Overhead Cable Extension', 3, 10, 15)] },
      { id: uid(), name: 'Día 5 — Espalda y bíceps (B)', weekday: null, kind: 'weights', exercises: [
        F('Neutral-Grip Lat Pulldown', 3, 8, 12),
        F('Chest-Supported Row', 2, 8, 12),
        F('Rope Straight-Arm Pulldown', 2, 12, 15),
        F('Preacher Curl Machine', 3, 8, 12),
        F('Rope Hammer Curl', 2, 10, 12)] },
      cardio('Cardio diario — Caminata inclinada', null, '30 min caminando en caminadora inclinada, todos los días.', 30,
        ['Incline Treadmill Walk', 'Incline Treadmill Walk', 'Incline Treadmill Walk'], true),
    ],
  };
}
function beastTemplate() { const d = defaultState(); return { name: 'Plantilla Beast (10 semanas)', program: d.program, days: d.days, notes: '' }; }
const TEMPLATES = { // la cantidad de días se cuenta en la propia plantilla
  template: { title: 'Plantilla Beast', desc: () => { const t = beastTemplate(); return `${countDays(t.days)} por ${t.program.totalWeeks} semanas, con días fijos. Los accesorios rotan cada ${t.program.blockWeeks} semanas.`; }, make: beastTemplate },
  manunis: { title: 'Manunis Routine', desc: () => '5-day split sin días fijos, todos los sets al fallo + 30 min de caminata inclinada diaria.', make: manunisRoutine },
};
const round5 = x => Math.round(x / 5) * 5, round50 = x => Math.round(x / 50) * 50;
function nextMonday() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + (8 - d.getDay()) % 7); return dayKey(d); }

// sugerencias según peso actual y meta (se pueden cambiar)
function setupCalc(w, g) {
  g = g || w;
  const kcal = round50(w * (g < w ? 12 : g > w ? 16 : 14.5));
  return { kcal, protein: round5(Math.max(g, w * 0.85) * 0.9), fat: round5(w * 0.3) };
}
function setupHints() {
  const w = num($('suW')?.value), g = num($('suGoal')?.value), c = w ? setupCalc(w, g) : null;
  for (const [id, k] of [['suKcal', 'kcal'], ['suProt', 'protein'], ['suFat', 'fat']]) if ($(id)) $(id).placeholder = c ? String(c[k]) : '—';
  if ($('suHint')) $('suHint').textContent = !w ? 'Escribe tu peso y tu meta: te sugerimos calorías y macros. Puedes cambiarlos.' : !g || g === w ? 'Meta: mantener tu peso y ganar fuerza.' : g < w ? `Meta: bajar ${fmtW(w - g)} lb (~1 lb por semana).` : `Meta: subir ${fmtW(g - w)} lb (~0.25–0.5 lb por semana).`;
}
function viewSetup() {
  const opt = (v, t, d) => `<button class="opt ${setupPick === v ? 'on' : ''}" data-a="setupPick" data-v="${v}" aria-pressed="${setupPick === v}"><b>${t}</b><small>${d}</small></button>`, f = (id, l, ph = '', m = 'numeric') => `<label class="field"><span>${l}</span><input id="${id}" inputmode="${m}" placeholder="${ph}" autocomplete="off"></label>`;
  setTimeout(async () => { setupHints(); const l = await safeList(), el = $('suSafe'); if (el && l.some(x => x.n)) { el.classList.remove('hidden'); el.innerHTML = `<h3>Encontramos copias de tus datos</h3><ul class="exlist">${l.map(safeRow).join('')}</ul>`; } }, 0);
  return `<h1>Bienvenido a Beast</h1><p class="muted">Configúrala en un minuto. Todo se guarda solo en este teléfono.</p><div class="card hidden" id="suSafe"></div>
    <div class="card"><span class="kick acc">1 · TU RUTINA</span>${Object.entries(TEMPLATES).map(([k, t]) => opt(k, t.title, t.desc())).join('')}${opt('empty', 'Empezar vacía', 'Creas tus propios días y ejercicios.')}${opt('file', 'Rutina de un amigo', 'Carga el archivo que te compartieron desde Beast.')}
      <div id="suFileBox" class="${setupPick === 'file' ? '' : 'hidden'}"><label class="btn wide">${ico('subir')} Elegir archivo<input type="file" id="suFile" accept="application/json,.json" class="vh"></label><p class="small good" id="suFileMsg">${setupRoutine ? `${esc(setupRoutine.name)} · ${countDays(setupRoutine.days)}` : ''}</p></div></div>
    <div class="card"><span class="kick acc">2 · TU CUERPO Y TU META</span><div class="grid2">${f('suW', 'Peso actual (lb)', 'Ej. 180', 'decimal')}${f('suGoal', 'Meta (lb)', 'Ej. 172', 'decimal')}${f('suKcal', 'Calorías / día')}${f('suProt', 'Proteína (g)')}${f('suFat', 'Grasa (g)')}</div><p class="small muted" id="suHint"></p></div>
    <div class="card ${pickHasStart() ? '' : 'hidden'}" id="suStartBox"><span class="kick acc">3 · CUÁNDO EMPIEZAS</span><label class="field"><span>Lunes de la semana 1</span><input type="date" id="suStart" value="${nextMonday()}"></label></div>
    <button class="btn primary big" data-a="setupDone">EMPEZAR A USAR BEAST</button>
    <div class="card"><h3>¿Ya usabas Beast en otro teléfono?</h3><p class="small muted">Tu respaldo trae rutina, historial, peso y fotos.</p><label class="btn wide">Restaurar respaldo<input type="file" id="importIn" accept="application/json,.json" class="vh"></label></div>`;
}
const pickHasStart = () => setupPick === 'template' || (setupPick === 'file' && !!setupRoutine?.program);
// valida y limpia una rutina compartida (o un respaldo completo: usa solo sus días)
function cleanRoutine(d) {
  if (!d || !Array.isArray(d.days) || !d.days.length) return null;
  const days = JSON.parse(JSON.stringify(d.days)).filter(x => x && typeof x.name === 'string');
  if (!days.length) return null;
  for (const x of days) {
    x.id = uid(); x.exercises = Array.isArray(x.exercises) ? x.exercises.filter(c => c && (c.name || c.names)) : [];
    if (x.kind === 'cardio' && !x.cardio) x.kind = 'weights';
    for (const c of x.exercises) { c.id = uid(); Object.assign(c, cleanCfg(c), { id: uid() }); }
    x.weekday = [0, 1, 2, 3, 4, 5, 6].includes(x.weekday) ? x.weekday : null; if (x.cardio) x.cardio = { desc: String(x.cardio.desc ?? ''), mins: num(x.cardio.mins) || 30, options: Array.isArray(x.cardio.options) ? x.cardio.options.slice(0, 3).map(o => String(o ?? '')) : [''] };
  }
  normalizeDays(days);
  const p = d.program && d.program.blocks ? { name: d.program.name || 'Rutina', blockWeeks: d.program.blockWeeks || 3, blocks: d.program.blocks, totalWeeks: d.program.totalWeeks || 10 } : null;
  return { name: d.name || p?.name || 'Rutina compartida', days, program: p, notes: typeof d.notes === 'string' ? d.notes : '' };
}

function setupClick(A, el) {
  if (A === 'setupPick') { setupPick = el.dataset.v; document.querySelectorAll('.opt').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }); $('suFileBox').classList.toggle('hidden', setupPick !== 'file'); $('suStartBox').classList.toggle('hidden', !pickHasStart()); return true; }
  if (A !== 'setupDone') return false; if (!S.needsSetup) return true; // nunca se ejecuta sobre datos existentes
  const w = num($('suW').value), g = num($('suGoal').value) || w; if (w < 40 || w > 1000 || g < 40 || g > 1000) { toast('Escribe tu peso actual en libras.', true); $('suW').focus(); return true; }
  if (setupPick === 'file' && !setupRoutine) { toast('Elige el archivo de la rutina.', true); return true; }
  const c = setupCalc(w, g), prev = S, n = defaultState(); n.schema = SCHEMA; S = n; prepare(S);
  if (setupPick === 'empty') { S.days = []; S.program = null; S.routineNotes = ''; S.routineName = 'Mi rutina'; }
  else { const t = setupPick === 'file' ? setupRoutine : TEMPLATES[setupPick].make(); normalizeDays(t.days); S.days = t.days; S.routineNotes = t.notes || ''; S.routineName = t.name; S.program = t.program ? { ...t.program, name: t.name, start: $('suStart').value || nextMonday() } : null; }
  S.body = Object.assign(bodyDefaults(), { start: w, goal: g, kcal: num($('suKcal').value) || c.kcal, protein: num($('suProt').value) || c.protein, fat: num($('suFat').value) || c.fat });
  if (!saveVerified()) { S = prev; toast('El teléfono no aceptó el guardado. Libera espacio e intenta otra vez.', true); return true; }
  goTab(setupPick === 'empty' ? 'rutina' : 'hoy', true); scrollTo(0, 0); toast(setupPick === 'empty' ? 'Listo. Crea tu primer día.' : 'Listo. Ya puedes entrenar.'); return true;
}
function setupChange(t) {
  if (t.id === 'suFile' && t.files[0]) { readJSON(t.files[0]).then(d => { setupRoutine = cleanRoutine(d); const m = $('suFileMsg'); if (!m) return; m.className = 'small ' + (setupRoutine ? 'good' : 'warn'); m.textContent = setupRoutine ? `${setupRoutine.name} · ${countDays(setupRoutine.days)}` : 'Ese archivo no es una rutina de Beast.'; $('suStartBox').classList.toggle('hidden', !pickHasStart()); }); return true; }
  if (t.id === 'routineIn' && t.files[0]) { loadRoutineFile(t.files[0]); t.value = ''; return true; }
  return false;
}
