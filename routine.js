'use strict';
/* Beast — Rutina: días, ejercicios, biblioteca y rutinas guardadas. */

let openDays = null, libUI = null; // openDays: ids desplegados (al inicio, el día que toca)
const routineName = () => S.routineName || S.program?.name || 'Mi rutina';
const countDays = days => { const w = days.filter(d => d.kind !== 'cardio').length, c = days.length - w; return [w ? plural(w, 'día de pesas', 'días de pesas') : '', c ? `${c} de cardio` : ''].filter(Boolean).join(' + '); };
function dayMuscles(d) { // músculos principales, del que más series tiene al que menos
  const m = new Map(), b = curBlock(); for (const c of d.exercises) { const p = kindOf(c, b).primary; if (p) m.set(p, (m.get(p) || 0) + c.sets); }
  return [...m.entries()].sort((a, z) => z[1] - a[1]).map(x => MUSCLES[x[0]]);
}
function viewRoutine() {
  const b = curBlock(), lbl = programLabel(); openDays ||= new Set([S.days[todayIndex().i]?.id]);
  const days = S.days.map((d, i) => { const op = openDays.has(d.id), wd = d.daily ? 'TODOS LOS DÍAS' : d.weekday != null ? DAYS_ES[d.weekday].toUpperCase() : 'SIN DÍA FIJO';
    const inner = d.kind === 'cardio' ? `<p class="small lines">${esc(d.cardio.desc)}</p><p class="small muted">~${d.cardio.mins} min${d.cardio.options.some(Boolean) ? ` · ${[...new Set(d.cardio.options.filter(Boolean))].map(esc).join(' / ')}` : ''}</p>`
      : `<ul class="exlist drag" data-day="${i}">${d.exercises.map((c, j) => { const k = kindOf(c, b), rot = new Set(c.names.filter(Boolean).map(keyOf)).size > 1; return `<li data-j="${j}"><button class="handle" data-drag="ex" aria-label="Arrastrar ${esc(exName(c, b))}">${ico('agarre')}</button><button class="rowbtn" data-a="exedit" data-i="${i}" data-j="${j}"><span>${esc(exName(c, b))}${rot ? `<br><small class="muted">Cambia cada bloque</small>` : ''}</span><span class="muted small right num">${c.sets} × ${repTxt(c)}${k.unit === 'reps' ? '' : ' ' + unitShort(k)}<br>${mmss(c.rest)}${c.failure ? ' · fallo' : ''}</span></button></li>`; }).join('') || '<li class="muted small">Sin ejercicios todavía.</li>'}</ul><button class="link" data-a="exadd" data-i="${i}">${ico('mas')} Agregar ejercicio</button>`;
    return `<section class="card day" data-i="${i}"><div class="row between"><button class="handle" data-drag="day" aria-label="Arrastrar ${esc(d.name)}">${ico('agarre')}</button><button class="dayh" data-a="daytog" data-id="${esc(d.id)}" aria-expanded="${op}"><span class="kick">${wd}</span><b>${esc(d.name)}</b><small class="muted">${d.kind === 'cardio' ? `Cardio · ${d.cardio.mins} min` : `${plural(d.exercises.length, 'ejercicio', 'ejercicios')} · ${plural(sum(d.exercises.map(c => c.sets)), 'serie', 'series')}`}</small></button><button class="ibtn" data-a="daymenu" data-i="${i}" aria-label="Opciones de ${esc(d.name)}">${ico('puntos')}</button></div>${op ? `<div class="dayb">${inner}</div>` : ''}</section>`; }).join('');
  return `<h1>Rutina</h1><div class="card"><span class="kick acc">ACTIVA</span><h3>${esc(routineName())}</h3><p class="sub">${countDays(S.days) || 'Sin días todavía'}${lbl ? `<br>${lbl}` : ''}</p>
      <div class="grid2"><button class="btn" data-a="routines">${ico('rutina')} Mis rutinas</button><button class="btn" data-a="lib">${ico('buscar')} Biblioteca</button></div></div>
    ${S.routineNotes ? `<details class="card"><summary>${ico('nota', 'acc')}<span>Notas de la rutina</span>${ico('abajo', 'mut')}</summary><p class="small muted lines">${esc(S.routineNotes)}</p><button class="link" data-a="notesEdit">Editar notas</button></details>` : ''}
    <div id="days">${days || `<div class="card"><div class="empty">${ico('rutina')}<p>Crea tu primer día, por ejemplo “Pecho y tríceps”, o carga una plantilla.</p></div></div>`}</div>
    <button class="btn wide" data-a="dayadd">${ico('mas')} Agregar día</button>${S.routineNotes ? '' : '<button class="btn wide" data-a="notesEdit">Agregar notas a la rutina</button>'}
    <details class="card"><summary>${ico('info', 'acc')}<span>Cómo sube el peso</span>${ico('abajo', 'mut')}</summary><p class="small muted"><b>Doble progresión.</b> Con el mismo peso buscas +1 rep por serie. Cuando completas el tope del rango en todas las series, la app sube la carga y vuelves al mínimo. Si dos sesiones seguidas no llegas al mínimo, baja ~10%. En asistidos, mejorar es quitar asistencia; por tiempo, aguantar más.</p></details>
    <details class="card"><summary>${ico('escudo', 'acc')}<span>Hombro y dolor de cabeza</span>${ico('abajo', 'mut')}</summary><p class="small muted">En los presses: cuello neutro, sin empujar la cabeza hacia adelante, y exhala al subir. Si el dolor en la parte de atrás de la cabeza aparece de golpe, es fuerte o se repite cada vez que haces fuerza, para esa sesión y consúltalo con un médico antes de seguir subiendo cargas.</p></details>`;
}

// ---------- reordenar arrastrando ----------
document.addEventListener('pointerdown', e => {
  const h = e.target.closest?.('[data-drag]'); if (!h) return; const kind = h.dataset.drag, it = h.closest(kind === 'day' ? '.day' : 'li'), box = it.parentNode, sel = kind === 'day' ? '.day' : 'li', from = [...box.children].indexOf(it); if (box.children.length < 2) return; e.preventDefault();
  let y0 = e.clientY; h.setPointerCapture(e.pointerId); it.classList.add('dragging');
  const mv = ev => { it.style.transform = `translateY(${ev.clientY - y0}px)`; for (const o of box.querySelectorAll(`:scope > ${sel}`)) { if (o === it) continue; const r = o.getBoundingClientRect(), before = o.compareDocumentPosition(it) & Node.DOCUMENT_POSITION_PRECEDING, mid = r.top + r.height / 2; // al cruzar la mitad, cambia de lugar
      if (before && ev.clientY > mid || !before && ev.clientY < mid) { const t = it.getBoundingClientRect().top; before ? o.after(it) : o.before(it); it.style.transform = ''; const n = it.getBoundingClientRect().top; y0 = ev.clientY - (t - n); it.style.transform = `translateY(${ev.clientY - y0}px)`; break; } } };
  const up = ev => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); it.classList.remove('dragging'); it.style.transform = ''; const to = [...box.children].indexOf(it);
    if (ev.type === 'pointerup' && to !== from) { const l = kind === 'day' ? S.days : S.days[+box.dataset.day].exercises; l.splice(to, 0, l.splice(from, 1)[0]); save(); } render(); };
  h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
});

// ---------- día ----------
function dayMenu(i) {
  const d = S.days[i], b = (a, ic, l, x = '') => `<button class="btn wide menu ${x}" data-a="${a}" data-i="${i}">${ico(ic)} ${l}</button>`;
  openSheet(`<h2>${esc(d.name)}</h2>${b('dayedit', 'editar', 'Editar nombre y día')}${b('daydup', 'copiar', 'Duplicar')}${i ? b('dayup', 'arriba', 'Subir') : ''}${i < S.days.length - 1 ? b('daydown', 'abajo', 'Bajar') : ''}${b('daydel', 'borrar', 'Eliminar', 'danger')}`);
}
function daySheet(i) {
  const d = i == null ? { name: '', weekday: null, kind: 'weights' } : S.days[i], c = d.cardio || { desc: '', mins: 30, options: ['', '', ''] };
  openSheet(`<h2>${i == null ? 'Nuevo día' : 'Editar día'}</h2><label class="field"><span>Nombre</span><input id="dName" value="${esc(d.name)}" placeholder="Ej. Torso A, Pierna, HIIT"></label>
    <div class="grid2"><label class="field"><span>Día de la semana</span><select id="dWd"><option value="">Sin día fijo</option><option value="daily" ${d.daily ? 'selected' : ''}>Todos los días</option>${[1, 2, 3, 4, 5, 6, 0].map(k => `<option value="${k}" ${!d.daily && d.weekday === k ? 'selected' : ''}>${DAYS_ES[k]}</option>`).join('')}</select></label>
      <label class="field"><span>Tipo</span><select id="dKind" ${i != null ? 'disabled' : ''}><option value="weights">Pesas</option><option value="cardio" ${d.kind === 'cardio' ? 'selected' : ''}>Cardio</option></select></label></div>
    <div id="dCardio" class="${d.kind === 'cardio' ? '' : 'hidden'}"><label class="field"><span>Qué hacer</span><textarea id="dDesc" rows="3">${esc(c.desc)}</textarea></label><label class="field"><span>Minutos</span><input id="dMins" inputmode="numeric" value="${c.mins}"></label>
      ${[0, 1, 2].map(k => `<label class="field"><span>Actividad, bloque ${k + 1}</span><input id="dOpt${k}" value="${esc(c.options[k] || '')}"></label>`).join('')}</div><button class="btn primary big" id="dSave">Guardar</button>`);
  $('dKind').onchange = () => $('dCardio').classList.toggle('hidden', $('dKind').value !== 'cardio');
  $('dSave').onclick = () => { const name = $('dName').value.trim(); if (!name) { $('dName').focus(); return toast('Ponle un nombre al día.', true); }
    const v = $('dWd').value, daily = v === 'daily', kind = $('dKind').value, t = i == null ? { id: uid(), exercises: [] } : S.days[i]; Object.assign(t, { name, weekday: v === '' || daily ? null : +v, daily, kind });
    if (kind === 'cardio') t.cardio = { ...t.cardio, desc: $('dDesc').value.trim(), mins: Math.round(num($('dMins').value)) || 30, options: [0, 1, 2].map(k => $('dOpt' + k).value.trim()) };
    if (i == null) { S.days.push(t); (openDays ||= new Set()).add(t.id); } save(); closeSheet(); render(); };
}
const cloneDay = d => { const n = JSON.parse(JSON.stringify(d)); n.id = uid(); n.exercises.forEach(c => { c.id = uid(); }); n.name += ' (copia)'; return n; };

// ---------- ejercicio ----------
function restOptions(sel) { const v = new Set([sel]); for (let s = 30; s <= 300; s += 15) v.add(s); return [...v].sort((a, b) => a - b).map(s => `<option value="${s}" ${s === sel ? 'selected' : ''}>${mmss(s)}</option>`).join(''); }
const kindTxt = k => `${RES[k.res]} · ${UNITS[k.unit].toLowerCase()}${k.side ? ' por lado' : ''}${k.primary ? ' · ' + MUSCLES[k.primary] : ''}`;
function exerciseSheet(c, { title, onSave, onDelete, onMove, onDup }) {
  const nm = c.names || [c.name], val = i => i && keyOf(nm[i] || '') === keyOf(nm[0] || '') ? '' : nm[i] || '', man = [0, 1, 2].map(i => nm[i] || nm[0] ? (k => k.manual ? pickKind(k) : null)(kindOf(c, i)) : null); let kb = 0;
  openSheet(`<h2>${title}</h2><label class="field"><span>Ejercicio</span><input id="fN0" list="fL" value="${esc(val(0))}" placeholder="Ej. Barbell Bench Press" autocomplete="off"></label><datalist id="fL">${CATALOG.map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>
    <div class="grid3"><label class="field"><span>Series</span><input id="fSets" inputmode="numeric" value="${c.sets}"></label><label class="field"><span>Mínimo</span><input id="fMin" inputmode="numeric" value="${c.repMin}"></label><label class="field"><span>Máximo</span><input id="fMax" inputmode="numeric" value="${c.repMax}"></label></div>
    <div class="grid3"><label class="field"><span>Subir (lb)</span><input id="fInc" inputmode="decimal" value="${c.inc}"></label><label class="field"><span>Descanso</span><select id="fRest">${restOptions(c.rest)}</select></label><label class="field"><span>Peso inicial</span><input id="fStart" inputmode="decimal" value="${c.startW ?? ''}" placeholder="—"></label></div>
    <label class="chkl"><input type="checkbox" id="fFail" ${c.failure ? 'checked' : ''}> Hasta el fallo en todas las series</label><label class="chkl"><input type="checkbox" id="fBasic" ${c.basic ? 'checked' : ''}> Ejercicio básico (seguimiento de fuerza y calentamiento con barra)</label>
    <details id="fKD"><summary>${ico('gym', 'acc')}<span>Tipo de registro<br><small class="muted" id="fKT"></small></span>${ico('abajo', 'mut')}</summary><div id="fK"></div></details>
    <details ${val(1) || val(2) ? 'open' : ''}><summary>${ico('cambiar', 'acc')}<span>Variantes por bloque</span>${ico('abajo', 'mut')}</summary><label class="field"><span>Bloque 2 (vacío = igual)</span><input id="fN1" list="fL" value="${esc(val(1))}" autocomplete="off"></label><label class="field"><span>Bloque 3 (vacío = igual)</span><input id="fN2" list="fL" value="${esc(val(2))}" autocomplete="off"></label></details>
    <label class="field"><span>Notas</span><textarea id="fNotes" rows="2">${esc(c.notes)}</textarea></label><button class="btn primary big" id="fSave">Guardar</button>
    <div class="row wrap">${onMove ? '<button class="btn sm" id="fUp">Subir</button><button class="btn sm" id="fDown">Bajar</button>' : ''}${onDup ? '<button class="btn sm" id="fDup">Duplicar</button>' : ''}${onDelete ? '<button class="btn sm danger" id="fDel">Eliminar</button>' : ''}</div>`, { cls: 'tall' });
  const names = () => { const a = $('fN0').value.trim(); return [a, $('fN1').value.trim() || a, $('fN2').value.trim() || a]; }, rng = () => ({ repMin: num($('fMin').value), repMax: num($('fMax').value) }), kAt = i => man[i] || classify(names()[i] || '', rng());
  const paint = () => { const n = names(), vs = [0, 1, 2].filter(i => i === 0 || keyOf(n[i]) !== keyOf(n[0])); if (!vs.includes(kb)) kb = 0; $('fKT').textContent = n[0] ? kindTxt(kAt(0)) + (man[0] ? ' · corregido por ti' : ' · automático') : 'Escribe el nombre primero';
    $('fK').innerHTML = `${vs.length > 1 ? `<div class="chips">${vs.map(i => `<button class="chip ${i === kb ? 'on' : ''}" data-kb="${i}">${esc(n[i] || 'Bloque ' + (i + 1))}</button>`).join('')}</div>` : ''}${kindFields('fk', kAt(kb))}${man[kb] ? '<button class="link" data-kauto="1">Volver a la clasificación automática</button>' : ''}`; };
  paint(); $('fK').addEventListener('change', () => { const k = readKind('fk'); man[kb] = k; const n = names(); if (kb === 0) [1, 2].forEach(i => { if (keyOf(n[i]) === keyOf(n[0])) man[i] = k; }); paint(); });
  $('fK').addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; if (t.dataset.kb) kb = +t.dataset.kb; else if (t.dataset.kauto) { const n = names(); [0, 1, 2].forEach(i => { if (keyOf(n[i]) === keyOf(n[kb])) man[i] = null; }); } paint(); });
  [0, 1, 2].forEach(i => { $('fN' + i).addEventListener('change', () => { man[i] = null; if (i === 0) [1, 2].forEach(j => { if (!$('fN' + j).value.trim()) man[j] = null; }); else if (!$('fN' + i).value.trim()) man[i] = man[0]; paint(); }); });
  $('fSave').onclick = () => {
    const n = names(); if (!n[0]) { $('fN0').focus(); return toast('Escribe el nombre del ejercicio.', true); } const sets = Math.round(num($('fSets').value)), lo = Math.round(num($('fMin').value)), hi = Math.round(num($('fMax').value));
    if (sets < 1 || sets > 20) return toast('Las series van de 1 a 20.', true); if (lo < 1 || hi < lo) return toast('Revisa el mínimo y el máximo.', true);
    const o = { ...c, names: n, name: n[0], sets, repMin: lo, repMax: hi, inc: num($('fInc').value) || 5, rest: +$('fRest').value, startW: $('fStart').value.trim() === '' ? null : num($('fStart').value), notes: $('fNotes').value.trim(), failure: $('fFail').checked, basic: $('fBasic').checked };
    if (man.some(Boolean)) o.kinds = man.map(k => k || null); else delete o.kinds; o.bw = n.map((x, i) => { const k = man[i] || classify(x, o); return man[i] ? isBWkind(k) : BW_RE.test(x); }); // bw se mantiene para poder volver a versiones anteriores
    onSave(o); closeSheet(); };
  if (onDelete) $('fDel').onclick = () => { onDelete(); closeSheet(); }; if (onDup) $('fDup').onclick = () => { onDup(); closeSheet(); };
  if (onMove) { $('fUp').onclick = () => { onMove(-1); closeSheet(); }; $('fDown').onclick = () => { onMove(1); closeSheet(); }; }
}
const blankEx = n => { const k = n ? classify(n) : null, sec = k && k.unit === 'seconds'; return { id: uid(), name: n || '', names: n ? [n] : [''], sets: 3, repMin: sec ? 20 : 8, repMax: sec ? 45 : 12, inc: 5, rest: S.settings.rest, notes: '', basic: false }; };
function editExercise(i, j) {
  const l = S.days[i].exercises, c = l[j];
  exerciseSheet(c, { title: 'Editar ejercicio', onSave: n => { l[j] = n; save(); render(); }, onMove: d => { const k = j + d; if (k >= 0 && k < l.length) { [l[j], l[k]] = [l[k], l[j]]; save(); render(); } }, onDup: () => { const n = JSON.parse(JSON.stringify(c)); n.id = uid(); l.splice(j + 1, 0, n); save(); render(); toast('Ejercicio duplicado'); },
    onDelete: () => { l.splice(j, 1); save(); render(); toastAction('Ejercicio eliminado de la rutina', 'Deshacer', () => { l.splice(j, 0, c); save(); render(); }); } });
}

// ---------- biblioteca ----------
function libSheet(o = {}) {
  libUI = { q: '', equip: '', muscle: '', ...o };
  openSheet(`<h2>${o.title || 'Biblioteca'}</h2><label class="search">${ico('buscar')}<input id="lbQ" placeholder="Buscar ejercicio o músculo" autocomplete="off" aria-label="Buscar ejercicio"></label><div class="chips scroll" id="lbM"></div><div class="chips scroll" id="lbE"></div>${o.pick ? `<button class="btn wide" data-a="libNew">${ico('mas')} Crear uno nuevo</button>` : ''}<div id="lbL"></div>`, { cls: 'tall' }); paintLib();
}
function paintLib() {
  const u = libUI, own = (S.customEx || []).map(x => ({ ...classify(x.name), name: x.name, aliases: [], tip: 'Creado por ti' })).filter(c => (!u.equip || c.equip === u.equip) && (!u.muscle || c.primary === u.muscle) && (!u.q || keyOf(c.name).includes(keyOf(u.q)))), l = [...own, ...searchCatalog(u.q, u)];
  $('lbM').innerHTML = [['', 'Todos'], ...Object.entries(MUSCLES)].map(([v, t]) => `<button class="chip ${u.muscle === v ? 'on' : ''}" data-a="libM" data-v="${v}">${t}</button>`).join(''); $('lbE').innerHTML = equipChips(u.equip, 'libE'); paintLibList(l);
}
function paintLibList(l) { $('lbL').innerHTML = l.length ? l.map(c => `<button class="alt" data-a="libPick" data-n="${esc(c.name)}"><span class="grow"><b>${esc(c.name)}</b><small>${[c.primary ? MUSCLES[c.primary] : '', EQUIP[c.equip], c.tip].filter(Boolean).map(esc).join(' · ')}</small></span>${ico(libUI.pick ? 'mas' : 'der')}</button>`).join('') : '<p class="muted small">Sin resultados.</p>'; }
function exInfo(name) {
  const k = classify(name), c = catalogOf(name), a = alternativesFor(name);
  openSheet(`<h2>${esc(name)}</h2><p class="muted small">${kindTxt(k)} · ${EQUIP[k.equip]}</p>${c?.tip ? `<p>${esc(c.tip)}</p>` : ''}${k.secondary.length ? `<p class="small muted">También trabaja: ${k.secondary.map(m => MUSCLES[m].toLowerCase()).join(', ')}.</p>` : ''}
    <h4>Agregar a mi rutina</h4>${S.days.some(d => d.kind !== 'cardio') ? `<div class="chips">${S.days.map((d, i) => d.kind === 'cardio' ? '' : `<button class="chip" data-a="libAdd" data-i="${i}" data-n="${esc(name)}">${esc(d.name)}</button>`).join('')}</div>` : '<p class="small muted">Primero crea un día de pesas.</p>'}
    ${a.groups.map(g => `<h4>${g.label}</h4>${g.items.length ? g.items.slice(0, 4).map(x => `<p class="small">${esc(x.name)}</p>`).join('') : '<p class="small muted">Sin alternativa equivalente.</p>'}`).join('')}<button class="btn wide" data-a="lib">Volver a la biblioteca</button>`, { cls: 'tall' });
}

// ---------- rutinas guardadas ----------
const snapRoutine = () => ({ id: uid(), name: routineName(), program: S.program, days: S.days, notes: S.routineNotes || '', at: Date.now() });
function routinesSheet() {
  const row = (r, act) => `<div class="card rt"><b>${esc(r.name)}</b><p class="small muted">${countDays(r.days) || 'Vacía'}${act ? ' · activa' : ` · guardada el ${fmtShort(r.at)}`}</p><div class="row wrap">${act ? '<button class="btn sm" data-a="rtRen">Renombrar</button><button class="btn sm" data-a="rtCopy">Guardar una copia</button>' : `<button class="btn sm primary" data-a="rtPrev" data-id="${esc(r.id)}">Ver y activar</button>`}<button class="btn sm" data-a="shareRoutine" data-id="${act ? '' : esc(r.id)}">Exportar</button>${act ? '' : `<button class="btn sm danger" data-a="rtDel" data-id="${esc(r.id)}">Eliminar</button>`}</div></div>`;
  openSheet(`<h2>Mis rutinas</h2>${row({ name: routineName(), days: S.days }, true)}${S.routines.slice().sort((a, b) => b.at - a.at).map(r => row(r)).join('')}<h4>Cargar otra</h4>${Object.entries(TEMPLATES).map(([k, t]) => `<button class="alt" data-a="tplPrev" data-v="${k}"><span class="grow"><b>${t.title}</b><small>${t.desc()}</small></span>${ico('der')}</button>`).join('')}
    <label class="btn wide">${ico('subir')} Archivo de un amigo<input type="file" id="routineIn" accept="application/json,.json" class="vh"></label><button class="btn wide" data-a="rtEmpty">Empezar una vacía</button><p class="small muted">Al activar otra, la actual se guarda aquí. Tu historial, peso y fotos no cambian.</p>`, { cls: 'tall' });
}
let pendR = null; // rutina en vista previa
function previewRoutine(r, from) {
  pendR = { r, from };
  openSheet(`<h2>${esc(r.name)}</h2><p class="muted small">${countDays(r.days)}${r.program ? ` · ${r.program.totalWeeks} semanas` : ''}</p>${r.days.map(d => `<details class="pv"><summary><span><b>${esc(d.name)}</b><br><small class="muted">${d.daily ? 'Todos los días' : d.weekday != null ? DAYS_ES[d.weekday] : 'Sin día fijo'}</small></span>${ico('abajo', 'mut')}</summary>${d.kind === 'cardio' ? `<p class="small muted lines">${esc(d.cardio.desc)}</p>` : `<ul class="exlist">${d.exercises.map(c => `<li><span class="small">${esc(c.names.filter((n, i, a) => n && a.findIndex(x => keyOf(x) === keyOf(n)) === i).join(' / '))}</span><span class="muted small num">${c.sets} × ${repTxt(c)}</span></li>`).join('')}</ul>`}</details>`).join('')}
    ${r.program ? `<label class="field"><span>Lunes de la semana 1</span><input type="date" id="pvStart" value="${from === 'saved' && r.program.start || nextMonday()}"></label>` : ''}<p class="note">Reemplaza tu rutina activa, “${esc(routineName())}”, que se guarda en Mis rutinas.</p><button class="btn primary big" data-a="rtApply">Activar esta rutina</button>`, { cls: 'tall' });
}
/* solo cambia rutina y notas; historial, peso, fotos y metas no se tocan */
function applyRoutine(r, start, o = {}) {
  if (S.active) { toast('Termina o descarta el entreno en curso primero.', true); return false; }
  const old = { days: S.days, program: S.program, routineNotes: S.routineNotes, routineName: S.routineName, routines: S.routines };
  if (!o.fresh && S.days.length) S.routines = [...S.routines.filter(x => x.id !== r.id), snapRoutine()]; else S.routines = S.routines.filter(x => x.id !== r.id);
  S.days = r.days; S.routineNotes = r.notes || ''; S.routineName = r.name; S.program = r.program ? { ...r.program, start: start || r.program.start || nextMonday() } : null; openDays = null;
  if (!save()) { Object.assign(S, old); return false; } return true;
}
function notesSheet() {
  openSheet(`<h2>Notas de la rutina</h2><label class="field"><span>Reglas, recordatorios, indicaciones</span><textarea id="rnTxt" rows="8">${esc(S.routineNotes || '')}</textarea></label><button class="btn primary big" id="rnOk">Guardar</button>`);
  $('rnOk').onclick = () => { S.routineNotes = $('rnTxt').value.trim(); if (save()) { closeSheet(); render(); } };
}
async function shareRoutine(id) {
  const r = id ? S.routines.find(x => x.id === id) : snapRoutine(); if (!r || !r.days.length) return toast('Esa rutina no tiene días.', true);
  const days = JSON.parse(JSON.stringify(r.days)).map(d => { for (const c of d.exercises) delete c.startW; return d; }); // el peso inicial es personal
  const p = r.program ? { name: r.program.name, blockWeeks: r.program.blockWeeks, blocks: r.program.blocks, totalWeeks: r.program.totalWeeks } : null;
  const x = await shareFile(new File([JSON.stringify({ beastRoutine: 1, name: r.name, program: p, days, notes: r.notes || '' })], `beast-rutina-${dayKey()}.json`, { type: 'application/json' }), 'Rutina Beast'); if (x === 'downloaded') toast('Rutina descargada');
}
async function loadRoutineFile(f) { const r = cleanRoutine(await readJSON(f)); if (!r) return toast('Ese archivo no es una rutina de Beast.', true); previewRoutine(r, 'file'); }

function routineClick(A, el) {
  const d = el.dataset, i = +d.i, j = +d.j;
  switch (A) {
    case 'daytog': openDays.has(d.id) ? openDays.delete(d.id) : openDays.add(d.id); render(); return true;
    case 'daymenu': dayMenu(i); return true;
    case 'dayadd': daySheet(null); return true;
    case 'dayedit': daySheet(i); return true;
    case 'daydup': { const n = cloneDay(S.days[i]); S.days.splice(i + 1, 0, n); save(); closeSheet(); render(); toast('Día duplicado'); return true; }
    case 'dayup': case 'daydown': { const k = i + (A === 'dayup' ? -1 : 1); if (S.days[k]) { [S.days[i], S.days[k]] = [S.days[k], S.days[i]]; save(); closeSheet(); render(); } return true; }
    case 'daydel': { const [x] = S.days.splice(i, 1); save(); closeSheet(); render(); toastAction(`${x.name} eliminado. Su historial se conserva.`, 'Deshacer', () => { S.days.splice(i, 0, x); save(); render(); }); return true; }
    case 'exadd': libSheet({ title: 'Agregar ejercicio', pick: n => exerciseSheet(blankEx(n), { title: 'Nuevo ejercicio', onSave: c => { S.days[i].exercises.push(c); save(); render(); } }) }); return true;
    case 'exedit': editExercise(i, j); return true;
    case 'lib': libSheet(); return true;
    case 'libM': libUI.muscle = d.v; paintLib(); return true;
    case 'libE': libUI.equip = d.v; paintLib(); return true;
    case 'libNew': libUI.pick(libUI.q); return true;
    case 'libPick': libUI.pick ? libUI.pick(d.n) : exInfo(d.n); return true;
    case 'libAdd': exerciseSheet(blankEx(d.n), { title: `Agregar a ${esc(S.days[i].name)}`, onSave: c => { S.days[i].exercises.push(c); save(); render(); toast('Ejercicio agregado'); } }); return true;
    case 'routines': routinesSheet(); return true;
    case 'rtPrev': { const r = S.routines.find(x => x.id === d.id); if (r) previewRoutine(r, 'saved'); return true; }
    case 'tplPrev': previewRoutine(TEMPLATES[d.v].make(), 'tpl'); return true;
    case 'rtApply': if (pendR && applyRoutine(pendR.r, $('pvStart')?.value)) { closeSheet(); render(); scrollTo(0, 0); toast(`${pendR.r.name} está activa`); pendR = null; } return true;
    case 'rtEmpty': ask('¿Empezar una rutina vacía?', 'La actual se guarda en Mis rutinas.', 'Empezar vacía').then(y => { if (y && applyRoutine({ name: 'Mi rutina', days: [], program: null, notes: '' })) { closeSheet(); render(); } }); return true;
    case 'rtCopy': { const r = JSON.parse(JSON.stringify(snapRoutine())); r.name += ' (copia)'; r.days = r.days.map(x => ({ ...cloneDay(x), name: x.name })); S.routines.push(r); if (save()) { routinesSheet(); toast('Copia guardada'); } return true; }
    case 'rtRen': openSheet(`<h2>Renombrar rutina</h2><label class="field"><span>Nombre</span><input id="rtN" value="${esc(routineName())}"></label><button class="btn primary big" id="rtOk">Guardar</button>`); $('rtOk').onclick = () => { const n = $('rtN').value.trim(); if (n) { S.routineName = n; save(); closeSheet(); render(); } }; return true;
    case 'rtDel': { const r = S.routines.find(x => x.id === d.id); if (r) ask(`¿Eliminar “${r.name}”?`, 'Solo se borra esta rutina guardada. El historial no cambia.', 'Eliminar', true).then(y => { if (y) { S.routines = S.routines.filter(x => x !== r); save(); routinesSheet(); } }); return true; }
    case 'shareRoutine': shareRoutine(d.id); return true;
    case 'notesEdit': notesSheet(); return true;
  }
  return false;
}
