'use strict';
/* Beast — configuración inicial y compartir rutina.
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
const TEMPLATES = {
  template: { title: 'Plantilla Beast', desc: '5 días de pesas + 3 de cardio por 10 semanas, con días fijos. Los accesorios rotan cada 3 semanas.', make: beastTemplate },
  manunis: { title: 'Manunis Routine', desc: '5-day split sin días fijos, todos los sets al fallo + 30 min de caminata inclinada diaria.', make: manunisRoutine },
};
// aplica una plantilla: solo cambia rutina y notas; historial, peso, fotos y metas no se tocan
function applyTemplate(t, start) {
  S.days = t.days; S.routineNotes = t.notes || '';
  S.program = t.program ? { ...t.program, name: t.name, start: start || S.program?.start || nextMonday() } : null;
}
function tplSheet() {
  openSheet(`<h2 style="margin-top:0">Plantillas</h2>
    <p class="small muted">Cambia tu rutina por una plantilla. Tu historial, peso, fotos y metas <b>no</b> se borran.</p>
    ${Object.entries(TEMPLATES).map(([k, t]) => `<button class="opt" data-a="tplApply" data-v="${k}"><b>${t.title}</b><span class="small muted">${t.desc}</span></button>`).join('')}
    <div class="row" style="margin-top:12px"><button class="btn grow" data-a="close">Cancelar</button></div>`);
}
function notesSheet() {
  openSheet(`<h2 style="margin-top:0">Notas de la rutina</h2>
    <label class="field"><span>Reglas, recordatorios, indicaciones…</span><textarea id="rnTxt" rows="7">${esc(S.routineNotes || '')}</textarea></label>
    <div class="row"><button class="btn primary grow" id="rnOk">Guardar</button><button class="btn" data-a="close">Cancelar</button></div>`);
  $('rnOk').onclick = () => { S.routineNotes = $('rnTxt').value.trim(); save(); closeSheet(); render(); };
}
const round5 = x => Math.round(x / 5) * 5, round50 = x => Math.round(x / 50) * 50;
function nextMonday() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + (8 - d.getDay()) % 7); return dayKey(d); }

// sugerencias según peso actual y meta (se pueden cambiar)
function setupCalc(w, g) {
  g = g || w;
  const kcal = round50(w * (g < w ? 12 : g > w ? 16 : 14.5));
  return { kcal, protein: round5(Math.max(g, w * 0.85) * 0.9), fat: round5(w * 0.3) };
}
function setupHints() {
  const w = num($('suW')?.value), g = num($('suGoal')?.value);
  const c = w ? setupCalc(w, g) : null;
  for (const [id, k] of [['suKcal', 'kcal'], ['suProt', 'protein'], ['suFat', 'fat']]) if ($(id)) $(id).placeholder = c ? String(c[k]) : '—';
  if ($('suHint')) $('suHint').textContent = !w ? 'Escribe tu peso y tu meta: te sugerimos calorías y macros. Puedes cambiarlos.'
    : !g || g === w ? 'Meta: mantener tu peso y ganar fuerza.' : g < w ? `Meta: bajar ${fmtW(w - g)} lb (~1 lb por semana).` : `Meta: subir ${fmtW(g - w)} lb (~0.25–0.5 lb por semana).`;
}

function viewSetup() {
  const opt = (v, t, d) => `<button class="opt ${setupPick === v ? 'on' : ''}" data-a="setupPick" data-v="${v}"><b>${t}</b><span class="small muted">${d}</span></button>`;
  const f = (id, l, ph = '') => `<label class="field"><span>${l}</span><input id="${id}" inputmode="decimal" placeholder="${ph}"></label>`;
  setTimeout(setupHints, 0);
  return `<h1>Bienvenido a Beast 💪</h1>
    <p class="muted">Configura tu app en un minuto. Todo se guarda solo en este teléfono: nadie más ve tus datos.</p>
    <div class="card"><h3>1. Tu rutina</h3>
      ${Object.entries(TEMPLATES).map(([k, t]) => opt(k, t.title, t.desc + ' Puedes editarla después.')).join('')}
      ${opt('empty', 'Empezar vacía', 'Creas tus propios días y ejercicios en la pestaña Rutina.')}
      ${opt('file', 'Rutina de un amigo', 'Carga el archivo que alguien te compartió desde Beast.')}
      <div id="suFileBox" style="margin-top:10px;${setupPick === 'file' ? '' : 'display:none'}">
        <label class="btn" style="width:100%">📥 Elegir archivo de rutina<input type="file" id="suFile" accept="application/json,.json" hidden></label>
        <p class="small" id="suFileMsg" style="margin:8px 0 0;color:var(--good)">${setupRoutine ? `✔ ${esc(setupRoutine.name)} · ${setupRoutine.days.length} días` : ''}</p></div></div>
    <div class="card"><h3>2. Tu cuerpo y tus metas</h3>
      <div class="grid2" style="margin-top:10px">${f('suW', 'Peso actual (lb)', 'Ej. 180')}${f('suGoal', 'Meta (lb)', 'Ej. 172')}
        ${f('suKcal', 'Calorías / día')}${f('suProt', 'Proteína (g)')}${f('suFat', 'Grasa (g)')}</div>
      <p class="small muted" id="suHint" style="margin:0"></p></div>
    <div class="card" id="suStartBox" style="${pickHasStart() ? '' : 'display:none'}"><h3>3. ¿Cuándo empiezas?</h3>
      <label class="field" style="margin-top:10px"><span>Lunes de la semana 1</span><input type="date" id="suStart" value="${nextMonday()}"></label>
      <p class="small muted" style="margin:0">Con esta fecha la app sabe en qué semana y bloque vas.</p></div>
    <button class="btn primary big" style="width:100%" data-a="setupDone">EMPEZAR A USAR BEAST</button>
    <div class="card" style="margin-top:18px"><h3>¿Ya usabas Beast en otro teléfono?</h3>
      <p class="small muted">Carga tu respaldo y recuperas todo: rutina, historial, peso y fotos.</p>
      <label class="btn">Restaurar respaldo<input type="file" id="importIn" accept="application/json,.json" hidden></label></div>`;
}

const pickHasStart = () => setupPick === 'template' || (setupPick === 'file' && !!setupRoutine?.program);
function readJSON(file, cb) {
  const rd = new FileReader();
  rd.onload = () => { let d = null; try { d = JSON.parse(rd.result); } catch {} cb(d); };
  rd.readAsText(file);
}
// valida y limpia una rutina compartida (o un respaldo completo: usa solo sus días)
function cleanRoutine(d) {
  if (!d || !Array.isArray(d.days) || !d.days.length) return null;
  const days = JSON.parse(JSON.stringify(d.days)).filter(x => x && typeof x.name === 'string');
  if (!days.length) return null;
  for (const x of days) {
    x.id = uid(); x.exercises = Array.isArray(x.exercises) ? x.exercises.filter(c => c && (c.name || c.names)) : [];
    if (x.kind === 'cardio' && !x.cardio) x.kind = 'weights';
    for (const c of x.exercises) { c.id = uid(); c.name ||= c.names[0]; c.sets = num(c.sets) || 3; c.repMin = num(c.repMin) || 8; c.repMax = num(c.repMax) || 12;
      c.inc = num(c.inc) || 5; c.rest = num(c.rest) || 90; }
  }
  normalizeDays(days);
  const p = d.program && d.program.blocks ? { name: d.program.name || 'Rutina', blockWeeks: d.program.blockWeeks || 3, blocks: d.program.blocks, totalWeeks: d.program.totalWeeks || 10 } : null;
  return { name: d.name || p?.name || 'Rutina compartida', days, program: p, notes: typeof d.notes === 'string' ? d.notes : '' };
}

function setupClick(A, el) {
  switch (A) {
    case 'setupPick':
      setupPick = el.dataset.v;
      document.querySelectorAll('.opt').forEach(b => b.classList.toggle('on', b === el));
      $('suFileBox').style.display = setupPick === 'file' ? '' : 'none';
      $('suStartBox').style.display = pickHasStart() ? '' : 'none';
      return true;
    case 'setupDone': {
      const w = num($('suW').value), g = num($('suGoal').value) || w;
      if (!w) { toast('Escribe tu peso actual.', true); $('suW').focus(); return true; }
      if (setupPick === 'file' && !setupRoutine) { toast('Elige el archivo de la rutina de tu amigo.', true); return true; }
      const c = setupCalc(w, g), start = $('suStart').value || nextMonday();
      if (setupPick === 'empty') { S.days = []; S.program = null; S.routineNotes = ''; }
      else applyTemplate(setupPick === 'file' ? setupRoutine : TEMPLATES[setupPick].make(), start);
      S.body = Object.assign(bodyDefaults(), { start: w, goal: g, kcal: num($('suKcal').value) || c.kcal,
        protein: num($('suProt').value) || c.protein, fat: num($('suFat').value) || c.fat });
      S.sessions = []; S.active = null; delete S.needsSetup;
      save(); tab = setupPick === 'empty' ? 'rutina' : 'hoy'; render(); scrollTo(0, 0);
      toast(setupPick === 'empty' ? '¡Listo! Ahora crea tu primer día 💪' : '¡Listo! Ya puedes entrenar 💪');
      return true;
    }
    case 'shareRoutine': shareRoutine(); return true;
    case 'tplPick': tplSheet(); return true;
    case 'notesEdit': notesSheet(); return true;
    case 'tplApply': {
      const t = TEMPLATES[el.dataset.v]; if (!t) return true;
      if (S.active) { toast('Termina o descarta el entreno en curso primero.', true); return true; }
      if (!confirm(`¿Cambiar tu rutina por “${t.title}”?\n\nTu historial de entrenos, peso, fotos y metas NO se borran.`)) return true;
      applyTemplate(t.make()); save(); closeSheet(); render(); scrollTo(0, 0); toast(`${t.title} cargada ✔`); return true;
    }
  }
  return false;
}
function setupChange(t) {
  if (t.id === 'suFile' && t.files[0]) {
    readJSON(t.files[0], d => {
      setupRoutine = cleanRoutine(d);
      $('suFileMsg').style.color = setupRoutine ? 'var(--good)' : 'var(--bad, #ff5a5a)';
      $('suFileMsg').textContent = setupRoutine ? `✔ ${setupRoutine.name} · ${setupRoutine.days.length} días` : 'Ese archivo no es una rutina de Beast.';
    });
    return true;
  }
  if (t.id === 'routineIn' && t.files[0]) {
    readJSON(t.files[0], d => {
      const r = cleanRoutine(d); t.value = '';
      if (!r) { toast('Ese archivo no es una rutina de Beast.', true); return; }
      if (!confirm(`¿Cambiar tu rutina por “${r.name}” (${r.days.length} días)?\n\nTu historial de entrenos, peso, fotos y metas NO se borran.`)) return;
      if (S.active) { toast('Termina o descarta el entreno en curso primero.', true); return; }
      applyTemplate(r); save(); render(); toast('Rutina cargada ✔');
    });
    return true;
  }
  return false;
}

async function shareRoutine() {
  if (!S.days.length) { toast('Aún no tienes días en tu rutina.', true); return; }
  const days = JSON.parse(JSON.stringify(S.days)).map(d => { for (const c of d.exercises) delete c.startW; return d; }); // el peso inicial es personal
  const p = S.program ? { name: S.program.name, blockWeeks: S.program.blockWeeks, blocks: S.program.blocks, totalWeeks: S.program.totalWeeks } : null;
  const data = { beastRoutine: 1, name: p?.name || 'Mi rutina', program: p, days, notes: S.routineNotes || '' };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const name = `beast-rutina-${new Date().toISOString().slice(0, 10)}.json`, file = new File([blob], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Rutina Beast' }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
