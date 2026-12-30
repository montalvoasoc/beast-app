'use strict';
/* Beast — rutina base, Hoy, Ajustes, navegación y eventos. Se carga al final. */
const VERSION = 'v4.0';

function ex(names, sets, repMin, repMax, o = {}) {
  names = [].concat(names);
  return { id: uid(), names, name: names[0], sets, repMin, repMax, inc: o.inc ?? 5, rest: o.rest ?? 90,
    notes: o.notes ?? '', startW: o.startW ?? null, bw: o.bw ?? names.map(n => BW_RE.test(n)), failure: !!o.failure, basic: !!o.basic };
}
const BASIC = { rest: 150, basic: true }; // básicos: 2–3 min
function cardio(name, weekday, desc, mins, options, daily = false) {
  return { id: uid(), name, weekday, daily, kind: 'cardio', exercises: [], cardio: { desc, mins, options } };
}
function defaultState() {
  return {
    version: 2,
    settings: { rest: 90, bar: 45 },
    program: { name: 'Rutina de cut (183 → 175 lb)', start: '2026-11-30', blockWeeks: 3, blocks: 3, totalWeeks: 10 },
    days: [
      { id: uid(), name: 'Torso A — fuerza', weekday: 1, kind: 'weights', exercises: [
        ex('Barbell Bench Press', 4, 5, 7, { ...BASIC, startW: 140, notes: '1–3 RIR. Cuello neutro, exhala al subir.' }),
        ex(['Chest-Supported T-Bar Row', 'Single-Arm Dumbbell Row', 'Hammer Strength Row'], 4, 6, 8),
        ex(['Seated Dumbbell Shoulder Press', 'Machine Shoulder Press', 'Landmine Press'], 3, 8, 10, { notes: 'Cuello neutro, sin empujar la cabeza hacia adelante.' }),
        ex(['Wide-Grip Lat Pulldown', 'Pull-Ups (assisted if needed)', 'Neutral-Grip Lat Pulldown'], 3, 8, 10),
        ex(['EZ-Bar Curl', 'Hammer Curl', 'Preacher Curl'], 2, 8, 12),
        ex(['EZ-Bar Skull Crusher', 'Assisted Dips', 'Overhead Cable Triceps Extension'], 2, 8, 12)] },
      { id: uid(), name: 'Pierna A — fuerza', weekday: 2, kind: 'weights', exercises: [
        ex('Barbell Back Squat', 4, 5, 7, { ...BASIC, inc: 10, startW: 115, notes: '1–3 RIR.' }),
        ex('Barbell Romanian Deadlift', 3, 6, 8, { ...BASIC, inc: 10, startW: 95, notes: 'Espalda neutra, cadera hacia atrás, barra pegada a las piernas.' }),
        ex(['Lying Leg Curl', 'Seated Leg Curl', 'Single-Leg Lying Leg Curl'], 3, 8, 12),
        ex(['Standing Calf Raise (machine)', 'Leg Press Calf Raise', 'Smith Machine Calf Raise'], 3, 8, 12, { inc: 10 }),
        ex(['Cable Crunch', 'Hanging Leg Raise', 'Ab Wheel Rollout'], 3, 10, 15, { notes: 'Si es sin peso, pon 0 lb.' })] },
      cardio('Cardio 1 — HIIT', 3, 'Calienta · 5 min suaves\n8–10 rondas · 30 s fuertes (9/10) + 90 s suaves\nTermina · 5 min suaves\nNunca el día antes de pierna.', 25,
        ['Stationary Bike', 'Rowing Machine', 'Air Bike or Sled Push']),
      { id: uid(), name: 'Torso B — volumen', weekday: 4, kind: 'weights', exercises: [
        ex(['Incline Dumbbell Press (30°)', 'Incline Machine Press', 'Incline Smith Machine Press'], 3, 8, 12),
        ex(['Seated Cable Row (V-grip)', 'Wide-Grip Machine Row', 'Single-Arm Cable Row'], 3, 10, 12),
        ex(['Pec Deck Fly', 'Cable Crossover', 'Dumbbell Fly'], 2, 12, 15),
        ex(['Straight-Arm Cable Pulldown', 'Dumbbell Pullover', 'Machine Pullover'], 2, 12, 15),
        ex(['Dumbbell Lateral Raise', 'Single-Arm Cable Lateral Raise', 'Machine Lateral Raise'], 3, 12, 20, { inc: 2.5 }),
        ex(['Reverse Pec Deck', 'Face Pull', 'Dumbbell Rear Delt Fly'], 2, 15, 20, { inc: 2.5 }),
        ex(['Incline Dumbbell Curl', 'Bayesian Cable Curl', 'Spider Curl'], 2, 10, 15, { rest: 30, notes: 'Superserie: pasa directo al siguiente ejercicio.' }),
        ex(['Rope Triceps Pushdown', 'Overhead Cable Extension', 'Cable Triceps Kickback'], 2, 10, 15, { notes: 'Superserie con el curl anterior.' })] },
      { id: uid(), name: 'Pierna B — volumen', weekday: 5, kind: 'weights', exercises: [
        ex(['45° Leg Press', 'Hack Squat', 'Pendulum Squat or Belt Squat'], 3, 10, 12, { inc: 10 }),
        ex(['Barbell Hip Thrust', 'Machine Hip Thrust', 'B-Stance Hip Thrust'], 3, 8, 12, { inc: 10 }),
        ex(['Bulgarian Split Squat', 'Reverse Lunge', 'Dumbbell Step-Up'], 2, 8, 12, { notes: 'Reps por pierna. Peso = mancuerna de cada mano.' }),
        ex(['Leg Extension', 'Leg Extension', 'Single-Leg Extension'], 2, 12, 15),
        ex(['Seated Leg Curl', 'Lying Leg Curl', 'Seated Leg Curl'], 2, 10, 15),
        ex('Seated Calf Raise', 3, 12, 20, { inc: 10 }),
        ex(['Side Plank', 'Pallof Press', 'Dead Bug'], 3, 30, 45, { notes: 'Plancha: “reps” = segundos por lado. Si es sin peso, pon 0 lb.' })] },
      cardio('Cardio 2 — Zona 2', 6, '40–50 min a un ritmo en el que puedes hablar en frases cortas. Buen momento para un podcast.', 45,
        ['Incline Treadmill Walk (10–12%, 3–3.5 mph)', 'StairMaster', 'Elliptical or Outdoor Bike']),
      cardio('Cardio 3 — Libre', 0, '40–60 min de algo que disfrutes; cambia cada semana.', 50,
        ['Padel / Basketball', 'Swimming / Spinning', 'Boxing / Hiking']),
    ],
    sessions: [],
    active: null,
  };
}


// ---------- programa por bloques ----------
function programPos() {
  const p = S.program; if (!p) return null;
  const week = Math.floor(daysBetween(parseDay(p.start), new Date()) / 7) + 1, block = Math.min(p.blocks - 1, Math.max(0, Math.floor((week - 1) / p.blockWeeks)));
  return { week, block, before: week < 1, done: week > p.totalWeeks, test: week === p.totalWeeks };
}
const curBlock = () => programPos()?.block ?? 0;
const repTxt = c => c.repMin === c.repMax ? `${c.repMin}` : `${c.repMin}–${c.repMax}`;
const exName = (c, b = curBlock()) => (c.names && (c.names[b] || c.names[0])) || c.name;
function programLabel() {
  const p = programPos(); if (!p) return '';
  if (p.before) return `El programa arranca el ${fmtDate(parseDay(S.program.start))}`;
  if (p.done) return `Programa de ${S.program.totalWeeks} semanas completado`;
  if (p.test) return `Semana ${p.week} de ${S.program.totalWeeks} · Semana de prueba: banca y sentadilla con el peso de la semana 1, al máximo de reps`;
  return `Bloque ${p.block + 1} · Semana ${p.week} de ${S.program.totalWeeks}`;
}
function nextDayIndex() { // si hoy no tiene día asignado: el siguiente día de pesas en rotación
  if (!S.days.length) return -1; const w = S.days.map((d, i) => i).filter(i => S.days[i].kind !== 'cardio'); if (!w.length) return 0;
  const last = [...S.sessions].reverse().find(s => s.kind !== 'cardio'), k = last ? w.findIndex(i => S.days[i].id === last.dayId) : -1; return w[(k + 1) % w.length];
}
const isToday = t => dayKey(t) === dayKey(), doneToday = d => [...S.sessions].reverse().find(s => s.dayId === d.id && isToday(s.start));
function todayIndex() {
  const wd = new Date().getDay(), i = S.days.findIndex(d => !d.daily && d.weekday === wd); if (i >= 0) return { i, fixed: true };
  const h = [...S.sessions].reverse().find(s => isToday(s.start) && !isCardio(s) && S.days.some(d => d.id === s.dayId)); // sin días fijos: lo ya hecho hoy se queda a la vista
  return { i: h ? S.days.findIndex(d => d.id === h.dayId) : nextDayIndex(), fixed: false };
}

// ---------- navegación ----------
const TABS = ['hoy', 'rutina', 'cuerpo', 'progreso', 'ajustes'], scrolls = {};
let tab = 'hoy', peek = false; // peek: ver el inicio con un entreno abierto
const viewKey = () => tab === 'hoy' ? S?.needsSetup ? 'setup' : finished ? 'fin' : S?.active && !peek ? 'live' : 'home' : tab;
function goTab(t, force) {
  const k0 = viewKey(), i0 = TABS.indexOf(tab); scrolls[k0] = scrollY; if (force) peek = false; else if (t === 'hoy' && tab === 'hoy' && S.active) peek = !peek; else if (t === 'hoy') peek = false;
  if (t !== tab && finished && t !== 'hoy') finished = null; const same = t === tab; tab = t; stopAnims(); render(); const k1 = viewKey(); if (same && k1 === k0 && !force) return scrollTo({ top: 0, behavior: motionOK() ? 'smooth' : 'auto' });
  scrollTo(0, scrolls[k1] || 0); const d = Math.sign(TABS.indexOf(t) - i0); if (d && seenFx.has(fxKey(1))) anim($('view'), [{ transform: `translateX(${d * 24}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 190 });
}
const fxKey = () => viewKey() + (tab === 'progreso' ? period + progLevel + (progLevel === 'det' ? progSec + (progSec === 'str' ? progKey + progMetric : '') : '') : '');
function render() {
  const v = $('view'); document.body.classList.toggle('setup', !S || !!S.needsSetup);
  if (loadError) { v.innerHTML = viewRecovery(); $('topRight').innerHTML = ''; return; }
  const k = viewKey(), home = { setup: viewSetup, fin: viewFinish, live: () => S.active.kind === 'cardio' ? viewCardioLive() : viewWorkout(), home: viewToday };
  v.innerHTML = tab === 'hoy' || k === 'setup' ? home[k]() : { rutina: viewRoutine, cuerpo: viewBody, progreso: viewProgress, ajustes: viewSettings }[tab]();
  v.dataset.v = k; if (tab === 'cuerpo') fillPhotos(); if (tab === 'ajustes') fillSettings(); if (tab === 'progreso') $('periods')?.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  document.querySelectorAll('.tabs button').forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.classList.toggle('live', b.dataset.tab === 'hoy' && !!S.active); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  $('navInd').style.transform = `translateX(${TABS.indexOf(tab) * 100}%)`; paintTop(); renderTimer(); paintSaveState(); if (k !== 'live') enterFx(v, fxKey());
}
function paintTop() {
  const el = $('topRight'), a = S.active, live = viewKey() === 'live';
  el.innerHTML = S.needsSetup ? '' : live ? `<span class="tr"><span class="nm">${esc(a.dayName.split(' — ')[0])}</span> / <span id="elapsed">${hms(Date.now() - a.start)}</span></span>` : a ? `<button class="btn sm primary" data-a="resume">Continuar · <span id="elapsed">${hms(Date.now() - a.start)}</span></button>` : `<span class="tr">${fmtDay(new Date()).toUpperCase()}</span>`;
}

// ---------- HOY ----------
function estMins(d) { // solo con al menos 2 sesiones completas de este día
  const l = S.sessions.filter(s => s.dayId === d.id && !s.partial && s.end).slice(-4).map(s => sessionStats(s).mins).filter(m => m > 4 && m < 240); return l.length >= 2 ? Math.round(sum(l) / l.length / 5) * 5 : null;
}
function heroCard(d, fixed) {
  const a = S.active, b = curBlock();
  if (a) return `<section class="card hero"><span class="kick acc">EN CURSO</span><h2>${esc(a.dayName)}</h2><p class="sub">${a.kind === 'cardio' ? esc(a.activity || 'Cardio') : `${setsDone(a)} de ${setsAll(a)} series`}</p>${a.kind === 'cardio' ? '' : pbar(setsDone(a) / Math.max(1, setsAll(a)) * 100)}<button class="btn primary big" data-a="resume">CONTINUAR ENTRENAMIENTO</button></section>`;
  const dn = doneToday(d);
  if (dn) { const st = sessionStats(dn), rc = isCardio(dn) ? 0 : sessionRecords(dn).length; return `<section class="card hero done"><span class="kick good">${ico('check')} ${dn.partial ? 'PARCIAL GUARDADO HOY' : 'COMPLETADO HOY'}</span><h2>${esc(d.name)}</h2><p class="sub">${isCardio(dn) ? esc(dn.activity || 'Cardio') + ' · ' : plural(st.sets, 'serie', 'series') + ' · '}${st.mins} min${rc ? ` · ${plural(rc, 'récord', 'récords')}` : ''}</p><button class="btn big" data-a="sesView" data-id="${esc(dn.id)}">Ver resumen</button><div class="center"><button class="link mut" data-a="again" data-id="${esc(d.id)}">Repetir esta sesión</button></div></section>`; }
  const last = [...S.sessions].reverse().find(s => s.dayId === d.id), lt = last ? `Última vez ${fmtDate(last.start)}` : 'Primera vez', kick = `<span class="kick acc">${fixed ? 'HOY TOCA' : 'SIGUIENTE SESIÓN'}</span>`;
  if (d.kind === 'cardio') return `<section class="card hero">${kick}<h2>${esc(d.name)}</h2><p class="sub"><b>${esc(d.cardio.options[b] || d.cardio.options[0] || '')}</b><br>~${d.cardio.mins} min · ${lt}</p><details class="plainD"><summary><span>Qué hacer</span>${ico('abajo', 'mut')}</summary><p class="small muted lines">${esc(d.cardio.desc)}</p></details><button class="btn primary big" data-a="cardioStart" data-id="${esc(d.id)}">EMPEZAR CARDIO</button><div class="center"><button class="link mut" data-a="cardio" data-id="${esc(d.id)}">Registrar sin cronómetro</button></div></section>`;
  const em = estMins(d), ms = dayMuscles(d), n = sum(d.exercises.map(c => c.sets));
  return `<section class="card hero">${kick}<h2>${esc(d.name)}</h2>${ms.length ? `<p class="mus1">${ms.slice(0, 4).join(' · ')}</p>` : ''}<div class="facts"><span><b>${d.exercises.length}</b> ejercicios</span><span><b>${n}</b> series</span>${em ? `<span><b>~${em}</b> min</span>` : ''}</div><p class="sub">${lt}</p>
    <button class="btn primary big" data-a="start" data-id="${esc(d.id)}" ${d.exercises.length ? '' : 'disabled'}>EMPEZAR ENTRENAMIENTO</button>
    <details class="plainD"><summary><span>Ver ejercicios</span>${ico('abajo', 'mut')}</summary><ul class="exlist">${d.exercises.map(c => { const k = kindOf(c, b), sg = suggest(c, b, ''); return `<li><span>${esc(exName(c, b))}</span><span class="small right num"><span class="muted">${c.sets} × ${repTxt(c)}${k.unit === 'reps' ? '' : ' ' + unitShort(k)}</span><br>${sg.w == null ? '<span class="muted">elige peso</span>' : `<b class="${sg.type === 'up' ? 'good' : ''}">${fmtLoad(sg.w, k)}</b>`}</span></li>`; }).join('')}</ul></details>
    ${d.exercises.length ? `<div class="center"><button class="link mut" data-a="gym" data-id="${esc(d.id)}">${ico('gym')} Entreno en otro gimnasio</button></div>` : ''}</section>`;
}
function backupNote() { // recordatorio discreto: con datos que cuidar y más de 30 días sin pedir respaldo
  const l = S.lastBackup || 0, z = S.settings.backupSnooze || 0; if (S.sessions.length < 5 || Date.now() - l < 30 * DAY || Date.now() < z) return '';
  return `<div class="note row between"><span class="small">${l ? `Tu último respaldo fue el ${fmtDay(l)}.` : 'Aún no has exportado un respaldo.'}</span><span class="row"><button class="link" data-a="export">Exportar</button><button class="ibtn s" data-a="snooze" aria-label="Ocultar por 14 días">${ico('cerrar')}</button></span></div>`;
}
function viewToday() {
  const date = new Date().toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' }), lbl = programLabel(), hd = `<div class="hoyh"><h1>${date.charAt(0).toUpperCase() + date.slice(1)}</h1>${lbl ? `<p class="sub">${lbl}</p>` : ''}</div>`;
  if (!S.days.length) return `${hd}<div class="card"><div class="empty">${ico('rutina')}<p>Aún no tienes rutina.</p><button class="btn primary" data-a="tab" data-tab="rutina">Crear o cargar una</button></div></div><div class="card">${weekStrip(+mondayOf(new Date()))}</div>${quickLog()}`;
  const { i, fixed } = todayIndex(), d = S.days[i], b = curBlock();
  const daily = S.days.filter((x, j) => j !== i && x.daily && x.kind === 'cardio').map(x => `<div class="card row between"><span>${ico('cardio', 'acc')} <b>${esc(x.name)}</b><br><small class="muted">${esc(x.cardio.options[b] || x.cardio.options[0] || '')} · ${x.cardio.mins} min</small></span>${doneToday(x) ? `<span class="good small row">${ico('check')} Hecho</span>` : `<button class="btn sm" data-a="cardioStart" data-id="${esc(x.id)}">Empezar</button>`}</div>`).join('');
  const other = S.days.filter((x, j) => j !== i && !x.daily), rec = [...S.sessions].sort((p, q) => q.start - p.start).slice(0, 4);
  return `${hd}${heroCard(d, fixed)}${daily}<div class="card">${weekStrip(+mondayOf(new Date()))}</div>${quickLog()}${challengeCard()}
    ${other.length ? `<details class="card"><summary>${ico('calendario', 'acc')}<span>Hacer otra sesión</span>${ico('abajo', 'mut')}</summary><div class="stack">${other.map(x => `<button class="btn wide between" data-a="${x.kind === 'cardio' ? 'cardioStart' : 'start'}" data-id="${esc(x.id)}"><span>${esc(x.name)}</span><small class="muted">${x.weekday != null ? DAYS_ES[x.weekday].slice(0, 3) : ''}</small></button>`).join('')}</div></details>` : ''}
    ${rec.length ? `<div class="sechead"><h2>Recientes</h2><button class="link" data-a="allLog">Ver todos</button></div><div class="card"><ul class="exlist">${rec.map(sessionRow).join('')}</ul></div>` : ''}${backupNote()}`;
}

// ---------- AJUSTES ----------
const PLATES = [45, 35, 25, 10, 5, 2.5];
function platesFor(target, bar) { let side = (target - bar) / 2; const out = []; if (side < 0) return null; for (const p of PLATES) while (side >= p - 1e-9) { out.push(p); side -= p; } return { out, rest: side }; }
function platesHTML(target) {
  if (!num(target)) return ''; const r = platesFor(num(target), S.settings.bar); if (!r) return `<p class="small muted">El peso es menor que la barra (${fmtW(S.settings.bar)} lb).</p>`;
  return `<p class="small muted">Por lado, con barra de ${fmtW(S.settings.bar)} lb:</p><div class="plates">${r.out.length ? r.out.map(p => `<span class="plate p${String(p).replace('.', '_')}">${p}</span>`).join('') : '<span class="muted small">Solo la barra</span>'}</div>${r.rest > 0.01 ? `<p class="small warn">Sobran ${fmtW(r.rest * 2)} lb que no se pueden armar exacto.</p>` : ''}`;
}
const tog = (k, l, sub = '', on = !!S.settings[k]) => `<label class="tog"><span>${l}${sub ? `<br><small class="muted">${sub}</small>` : ''}</span><input type="checkbox" role="switch" data-set="${k}" ${on ? 'checked' : ''}><i></i></label>`;
let openSec = new Set();
function viewSettings() {
  const s = S.settings, b = B(), sec = (id, ic, t, h) => `<details class="card sec" data-sec="${id}" ${openSec.has(id) ? 'open' : ''}><summary>${ico(ic, 'acc')}<span>${t}</span>${ico('abajo', 'mut')}</summary><div class="stack">${h}</div></details>`, keys = allExerciseKeys();
  return `<h1>Ajustes</h1>
    ${sec('p', 'cuerpo', 'Perfil y objetivos', `<p class="sub">${fmtW(b.start)} → ${fmtW(b.goal)} lb${b.targetDate ? ` · para el ${fmtDay(parseDay(b.targetDate))}` : ''}<br>${fmtInt(b.kcal)} kcal · ${fmtInt(b.protein)} g de proteína</p><button class="btn wide" data-a="goalEdit">Editar metas y fecha objetivo</button><button class="btn wide" data-a="weekGoal">Meta semanal: ${planNow().goal ? plural(planNow().goal, 'día', 'días') : 'sin definir'}</button>`)}
    ${sec('t', 'gym', 'Entrenamiento', `${S.program ? `<label class="field"><span>Inicio del programa (lunes de la semana 1)</span><input type="date" id="progStart" value="${S.program.start}"></label>` : ''}<label class="field"><span>Peso de la barra (lb)</span><input id="setBar" inputmode="decimal" value="${s.bar}"></label>${tog('showAll', 'Ver todos los ejercicios abiertos', 'Si está apagado, se abre solo el que sigue')}
      <div><h4>Ejercicios favoritos</h4>${keys.length ? `<p class="small muted">Aparecen primero en Progreso.</p><div class="chips">${keys.map(([k, n]) => `<button class="chip ${s.favs.includes(k) ? 'on' : ''}" data-a="fav" data-k="${esc(k)}" aria-pressed="${s.favs.includes(k)}">${esc(n)}</button>`).join('')}</div>` : '<p class="small muted">Podrás elegirlos después de tu primer entreno.</p>'}</div>
      <div><h4>Calculadora de discos</h4><label class="field"><span>Peso total (lb)</span><input id="plateIn" inputmode="decimal" placeholder="Ej. 225"></label><div id="plateOut"></div></div>`)}
    ${sec('d', 'timer', 'Descanso y sonido', `<label class="field"><span>Descanso para ejercicios nuevos</span><select id="setRest">${restOptions(s.rest)}</select></label><button class="btn wide" data-a="restall">Aplicarlo a toda la rutina activa</button>${tog('sound', 'Sonido al terminar el descanso')}<button class="btn wide" data-a="beep">${ico('sonido')} Probar sonido</button>${tog('keepAwake', 'Mantener la pantalla encendida', 'Durante el entreno, si el iPhone lo permite')}<p class="small muted">Con el teléfono bloqueado, iOS no deja que una web app suene. La cuenta sigue bien y la verás exacta al volver.</p>`)}
    ${sec('a', 'rayo', 'Apariencia y animaciones', `${tog('splash', 'Animación de inicio')}${tog('reduce', 'Reducir movimiento', sysReduce.matches ? 'Tu iPhone ya lo tiene activado' : 'Quita transiciones y contadores', s.motion === 'reduce')}`)}
    ${sec('r', 'bajar', 'Respaldo y restauración', `<p class="sub">Último respaldo solicitado: <b>${S.lastBackup ? fmtDay(S.lastBackup) : 'ninguno'}</b></p><p class="small muted">Beast no puede comprobar dónde quedó el archivo. Guárdalo en Archivos o iCloud Drive y revisa que esté ahí.</p><button class="btn primary wide" data-a="export">Exportar respaldo</button><label class="btn wide">Restaurar un respaldo<input type="file" id="importIn" accept="application/json,.json" class="vh"></label><h4>Copias internas</h4><p class="small muted">Viven solo en este teléfono y no incluyen fotos.</p><ul class="exlist" id="recList"></ul>`)}
    ${sec('s', 'escudo', 'Datos y privacidad', `<ul class="exlist" id="storeBox"></ul><p class="small muted">Todo se queda en este teléfono. Beast no tiene servidor ni cuentas.</p><button class="btn wide danger" data-a="reset">Borrar todos los datos</button>`)}
    ${sec('i', 'info', 'Información', `<p class="small muted"><b>Instalar:</b> en Safari, Compartir → Agregar a pantalla de inicio.</p><p class="small muted"><b>Anillos:</b> en el reloj, Entrenamiento → Fuerza tradicional.</p><p class="small muted">Beast ${VERSION}</p>`)}`;
}
async function fillSettings() {
  fillSafe(); let ph = 'no se pudieron leer', per = 'no disponible', use = ''; try { ph = fmtInt((await photoMeta()).length); } catch {}
  try { per = await navigator.storage.persisted() ? 'protegido' : 'estándar'; const e = await navigator.storage.estimate(); use = ` · ${(e.usage / 1048576).toFixed(1)} MB usados`; } catch {}
  const el = $('storeBox'), li = (a, c) => `<li><span>${a}</span><b>${c}</b></li>`; if (el) el.innerHTML = li('Guardado', saveFailed ? '<span class="warn">con error</span>' : 'funcionando') + li('Almacenamiento', per + use) + li('Sesiones', fmtInt(S.sessions.length)) + li('Días con datos corporales', fmtInt(Object.keys(B().logs).length)) + li('Fotos', ph);
}

// ---------- eventos ----------
async function confirmReplace() { return !S.active || ask('Ya tienes un entreno en curso', 'Si empiezas otro, el actual se descarta con sus series.', 'Descartar y empezar', true); }
const HANDLERS = [progClick, bodyClick, routineClick, setupClick];
document.addEventListener('click', async e => {
  if (e.target.id === 'sheet') return tryCloseSheet();
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const A = el.dataset.a, d = el.dataset, ei = +d.e, si = +d.s, a = S && S.active, ex1 = a && a.exercises[ei];
  if (loadError && !['retryLoad', 'export', 'safeBack', 'startFresh', 'impOk', 'close'].includes(A)) return;
  switch (A) {
    case 'tab': goTab(d.tab); break;
    case 'resume': goTab('hoy', true); break;
    case 'peek': peek = true; render(); scrollTo(0, 0); break;
    case 'close': el.classList.contains('xbtn') ? tryCloseSheet() : closeSheet(); break;
    case 'allLog': progLevel = 'det'; progSec = 'log'; goTab('progreso'); break;
    // entreno
    case 'start': unlockAudio(); if (await confirmReplace()) startWorkout(d.id); break;
    case 'again': { const x = S.days.find(q => q.id === d.id); if (x && await ask('¿Repetir esta sesión hoy?', 'Se guardará como un entreno aparte. En la semana cuenta como un solo día.', 'Repetir') && await confirmReplace()) x.kind === 'cardio' ? startCardio(x.id) : startWorkout(x.id); break; }
    case 'gym': unlockAudio(); if (await confirmReplace()) gymSheet(d.id); break;
    case 'gymEq': gymUI.eq.has(d.v) ? gymUI.eq.delete(d.v) : gymUI.eq.add(d.v); paintGym(); break;
    case 'gymGo': gymGo(); break;
    case 'cardio': cardioSheet(d.id); break;
    case 'cardioStart': unlockAudio(); if (await confirmReplace()) startCardio(d.id); break;
    case 'cardioEnd': saveCardio({ id: a.id, dayId: a.dayId, dayName: a.dayName, activity: ($('cAct2')?.value || a.activity).trim(), mins: Math.max(1, Math.round((Date.now() - a.start) / 6e4)), start: a.start, end: Date.now(), ...(a.daily ? { daily: true } : {}) }); break;
    case 'done': unlockAudio(); toggleSet(ei, si); break;
    case 'rir': { const s = ex1.sets[si], f = ex1.cfg.failure; s.rir = s.rir == null ? 0 : s.rir >= 3 ? (f ? 0 : null) : s.rir + 1; save(); const r = document.querySelector(`[data-row="${ei}-${si}"]`); if (r) { r.outerHTML = rowHTML(ei, si, nextPending(a)); document.querySelector(`[data-row="${ei}-${si}"] .rir`)?.focus({ preventScroll: true }); } break; }
    case 'addset': { const l = ex1.sets[ex1.sets.length - 1] || { w: '', r: ex1.cfg.repMin }; ex1.sets.push({ w: l.w, r: l.r, rir: ex1.cfg.failure ? 0 : null, done: false }); closedEx.delete(ex1.uid); openEx.add(ex1.uid); save(); paintAll('ex-' + ex1.uid); renderTimer(); break; }
    case 'delset': removeSet(ei); break;
    case 'exopen': openEx.add(ex1.uid); closedEx.delete(ex1.uid); paintEx(ei); break;
    case 'exclose': openEx.delete(ex1.uid); closedEx.add(ex1.uid); paintEx(ei); break;
    case 'exopts': openOpts.has(ex1.uid) ? openOpts.delete(ex1.uid) : openOpts.add(ex1.uid); paintEx(ei); break;
    case 'showAll': S.settings.showAll = !S.settings.showAll; closedEx.clear(); save(); render(); break;
    case 'jump': jumpNext(); break;
    case 'plates': { const w = ex1.sets.find(s => !s.done)?.w ?? ex1.sets[0].w; openSheet(`<h2>Discos · ${has(w) ? fmtW(num(w)) + ' lb' : 'elige el peso'}</h2>${platesHTML(w)}`); break; }
    case 'restcfg': openSheet(`<h2>Descanso</h2><p class="small muted">${esc(ex1.name)}</p><label class="field"><span>Tiempo</span><select id="rSel">${restOptions(ex1.cfg.rest)}</select></label><label class="chkl"><input type="checkbox" id="rKeep" checked> Guardarlo también en la rutina</label><button class="btn primary big" id="rOk">Guardar</button>`);
      $('rOk').onclick = () => { const v = +$('rSel').value; ex1.cfg.rest = v; if ($('rKeep').checked) for (const x of S.days) for (const c of x.exercises) if (keyOf(exName(c)) === ex1.key) c.rest = v; save(); closeSheet(); paintEx(ei); }; break;
    case 'rest+': addRest(num(d.v)); break;
    case 'restskip': stopRest(); break;
    case 'restBig': restBig(d.v === '1'); break;
    case 'wpick': weightPicker(ei, si); break;
    case 'wstep': stepWheel(num(d.v)); break;
    case 'wapply': applyWeight(); break;
    case 'swap': swapSheet(ei); break;
    case 'swapTo': swapTo(ei, d.n); break;
    case 'swEquip': swapUI.equip = d.v; $('swF').innerHTML = equipChips(d.v, 'swEquip'); $('swL').innerHTML = swapList(); break;
    case 'customNew': customSheet(ei); break;
    case 'postpone': postpone(ei); break;
    case 'exkind': activeKindSheet(ei); break;
    case 'addex': libSheet({ title: 'Agregar a este entreno', pick: n => exerciseSheet(blankEx(n), { title: 'Agregar a este entreno', onSave: c => { S.active.exercises.push(makeEx(c, 0, S.active.gym || '')); save(); render(); toast('Agregado al final'); } }) }); break;
    case 'finish': finishSheet(); break;
    case 'finishOk': finishWorkout(); break;
    case 'finClose': finished = null; render(); scrollTo(0, 0); maybeReload(); break;
    case 'cancel': closeSheet(); if (await ask('¿Descartar este entreno?', 'No se guardará nada de esta sesión.', 'Descartar', true)) { const o = S.active; S.active = null; peek = false; if (!save()) { S.active = o; break; } releaseWake(); render(); scrollTo(0, 0); maybeReload(); } break;
    // ajustes y datos
    case 'restall': if (await ask(`¿Poner ${mmss(S.settings.rest)} en todos los ejercicios?`, 'Cambia el descanso de toda tu rutina activa.', 'Aplicar')) { for (const x of S.days) for (const c of x.exercises) c.rest = S.settings.rest; if (save()) toast('Descanso actualizado'); } break;
    case 'beep': unlockAudio(); setTimeout(beep, 60); break;
    case 'snooze': S.settings.backupSnooze = Date.now() + 14 * DAY; save(); render(); break;
    case 'export': exportData(); break;
    case 'impOk': applyImport(); break;
    case 'safeBack': restoreSafe(d.k); break;
    case 'retrySave': if (save()) toast('Guardado de nuevo'); else toast('Sigue sin poder guardar.', true); break;
    case 'retryLoad': load(); render(); if (loadError) toast('Sigue sin abrir.', true); break;
    case 'startFresh': startFresh(); break;
    case 'reset': resetAll(); break;
    case 'update': location.reload(); break;
    default: for (const h of HANDLERS) if (h(A, el)) break;
  }
});
document.addEventListener('input', e => {
  const t = e.target; if (t.closest('#sheet') && !['swQ', 'lbQ', 'baR'].includes(t.id)) sheetDirty = true; if (!S || bodyInput(t)) return;
  if (t.dataset.in && S.active) { S.active.exercises[+t.dataset.e].sets[+t.dataset.s][t.dataset.in] = t.value.trim(); save(); if (S.active.restEnd) renderTimer(); }
  else if (t.id === 'swQ') { swapUI.q = t.value; $('swL').innerHTML = swapList(); }
  else if (t.id === 'lbQ') { libUI.q = t.value; paintLib(); }
  else if (t.id === 'plateIn') $('plateOut').innerHTML = platesHTML(t.value);
  else if (t.id === 'suW' || t.id === 'suGoal') setupHints();
  else if (t.id === 'cAct2' && S.active) { S.active.activity = t.value; save(); }
});
document.addEventListener('change', e => {
  const t = e.target; if (t.id === 'importIn' && t.files[0]) { importData(t.files[0]); t.value = ''; return; }
  if (!S || bodyChange(t) || setupChange(t)) return;
  if (t.dataset.in && S.active) { const x = S.active.exercises[+t.dataset.e], s = x.sets[+t.dataset.s], p = s.done && setProblem(x, s); if (p) { s.done = false; save(); paintAll('ex-' + x.uid); toast(p + ' La serie quedó sin marcar.', true); } }
  else if (t.dataset.gym) gymUI.pick[t.dataset.gym] = t.value;
  else if (t.dataset.set) { const k = t.dataset.set; if (k === 'reduce') { S.settings.motion = t.checked ? 'reduce' : 'auto'; syncMotion(); if (!motionOK()) stopAnims(); } else S.settings[k] = t.checked; if (!save()) t.checked = !t.checked; if (k === 'keepAwake') t.checked ? requestWake() : releaseWake(); try { localStorage.setItem('beast.nosplash', S.settings.splash && S.settings.motion !== 'reduce' ? '' : '1'); } catch {} }
  else if (t.id === 'progSel') { progKey = t.value; histAll = false; render(); }
  else if (t.id === 'setRest') { S.settings.rest = +t.value; save(); }
  else if (t.id === 'setBar') { const v = num(t.value); if (v < 1 || v > 200) { t.value = S.settings.bar; toast('Escribe el peso de la barra en libras.', true); } else { S.settings.bar = v; save(); } }
  else if (t.id === 'progStart' && t.value) { S.program.start = t.value; save(); toast('Fecha actualizada'); }
});
document.addEventListener('toggle', e => { const s = e.target.dataset?.sec; if (s) e.target.open ? openSec.add(s) : openSec.delete(s); }, true);
document.addEventListener('focusin', e => { if (e.target.dataset && (e.target.dataset.in || e.target.dataset.ci)) { const v = e.target.value; setTimeout(() => { try { if (e.target.value === v) e.target.select(); } catch {} }, 0); } }); // selecciona al entrar, nunca a mitad de escritura
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('ask').classList.contains('hidden')) $('askNo').click(); else if (!$('restFull').classList.contains('hidden')) restBig(false); else if (!$('sheet').classList.contains('hidden')) tryCloseSheet(); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g.mus')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  if (e.key === 'Enter' && e.target.dataset?.in) e.target.blur();
  if (e.key === 'Tab') { const box = !$('ask').classList.contains('hidden') ? $('ask') : !$('sheet').classList.contains('hidden') ? $('sheet') : null; if (!box) return; // el foco no sale de la ventana abierta
    const f = [...box.querySelectorAll('button,input,select,textarea,summary,[tabindex="0"]')].filter(x => !x.disabled && x.offsetParent); if (!f.length) return; const a = document.activeElement; if (e.shiftKey && (a === f[0] || !box.contains(a))) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (a === f[f.length - 1] || !box.contains(a))) { e.preventDefault(); f[0].focus(); } }
});
// el teclado no tapa los campos: la hoja sube y se ocultan la barra y el temporizador
if (window.visualViewport) { const vv = visualViewport, f = () => { const h = vv.scale > 1.05 ? 0 : Math.max(0, innerHeight - vv.height - vv.offsetTop); document.body.style.setProperty('--kb', h + 'px'); document.body.classList.toggle('kb', h > 120); }; vv.addEventListener('resize', f); vv.addEventListener('scroll', f); }

// ---------- ciclo de vida ----------
let dayShown = dayKey(), updateReady = false, swReg = null, swChecked = 0;
const idle = () => S && !S.active && !hasDrafts() && $('sheet').classList.contains('hidden') && $('ask').classList.contains('hidden') && !S.needsSetup && !finished && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
function maybeReload() { if (updateReady && idle()) location.reload(); } // nunca con un entreno, una ventana o un formulario abiertos
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { try { localStorage.setItem('beast.hid', Date.now()); } catch {} return; }
  requestWake(); if (S?.active) { tick(); } if (dayShown !== dayKey()) { dayShown = dayKey(); if (S && !loadError && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) render(); }
  if (swReg && Date.now() - swChecked > 36e5) { swChecked = Date.now(); swReg.update().catch(() => {}); } maybeReload();
});
addEventListener('storage', e => { if (e.key === STORE && e.newValue && !loadError) { const o = S; if (load()) render(); else S = o; } }); // otra pestaña guardó cambios
load(); if (S) { syncMotion(); if (!S.needsSetup) { save(); setTimeout(rotateSafe, 1500); } } render(); // guardar antes de pintar deja fijado el plan de hoy
if (S?.active) requestWake();
if (S) try { localStorage.setItem('beast.nosplash', S.settings.splash && S.settings.motion !== 'reduce' ? '' : '1'); } catch {}
sysReduce.addEventListener?.('change', syncMotion);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && /^http/.test(location.protocol)) {
  const had = !!navigator.serviceWorker.controller; swChecked = Date.now(); navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { swReg = r; }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) return; updateReady = true; if (idle()) location.reload(); else toast('Actualización lista. Se aplicará cuando termines.'); });
}
