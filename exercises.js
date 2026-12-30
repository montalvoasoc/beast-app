'use strict';
/* Beast — catálogo local de ejercicios y clasificación (resistencia, unidad, músculos, equipo).
   La clasificación manual del usuario (cfg.kinds) siempre gana a la automática. */

const MUSCLES = { chest: 'Pecho', back: 'Espalda', shoulders: 'Hombros', biceps: 'Bíceps', triceps: 'Tríceps', abs: 'Abdomen',
  glutes: 'Glúteos', quads: 'Cuádriceps', hams: 'Isquiotibiales', calves: 'Pantorrillas' };
const EQUIP = { machine: 'Machines', cable: 'Cables', dumbbell: 'Dumbbells', barbell: 'Barbells', bodyweight: 'Bodyweight', smith: 'Smith Machine', other: 'Otro' };
const PATTERNS = { hpress: 'Empuje horizontal', ipress: 'Empuje inclinado', vpress: 'Empuje vertical', dip: 'Fondos', fly: 'Apertura', row: 'Remo', vpull: 'Jalón vertical',
  pullover: 'Jalón con brazos rectos', lateral: 'Elevación lateral', rear: 'Hombro posterior', curl: 'Curl', hammer: 'Curl neutro', push: 'Extensión de tríceps abajo',
  over: 'Extensión sobre la cabeza', squat: 'Sentadilla / prensa', lunge: 'Zancada', hinge: 'Bisagra de cadera', thrust: 'Empuje de cadera', legcurl: 'Flexión de rodilla',
  legext: 'Extensión de rodilla', calf: 'Pantorrilla de pie', calfseat: 'Pantorrilla sentado', crunch: 'Flexión de tronco', plank: 'Estabilidad anti-extensión', side: 'Estabilidad lateral / anti-rotación' };
const RES = { external: 'Carga externa', bodyweight: 'Peso corporal', weighted_bodyweight: 'Peso corporal con lastre', assisted: 'Asistido', none: 'Sin carga' };
const UNITS = { reps: 'Repeticiones', seconds: 'Segundos', minutes: 'Minutos', distance: 'Distancia (m)' };

// Nombre | músculo | secundarios | patrón | equipo | banderas | alias (;) | técnica
// banderas: b=peso corporal w=con lastre a=asistido s=segundos u=por lado h=peso por mano
const RAW = `
Barbell Bench Press|chest|triceps,shoulders|hpress|barbell||bench press;flat bench press;press banca|Banco plano, barra al pecho bajo
Dumbbell Bench Press|chest|triceps,shoulders|hpress|dumbbell|h|flat dumbbell press|Más recorrido; el peso es por mancuerna
Machine Chest Press|chest|triceps,shoulders|hpress|machine||chest press machine;chest press|Trayectoria guiada, buena para ir cerca del fallo
Smith Machine Bench Press|chest|triceps,shoulders|hpress|smith|||Barra guiada: el peso no equivale al de barra libre
Cable Chest Press|chest|triceps,shoulders|hpress|cable|||Tensión constante; cuida la postura
Push-Up|chest|triceps,shoulders|hpress|bodyweight|b|push-ups;push ups;pushups;flexiones|Cuerpo recto; frena la bajada
Incline Dumbbell Press|chest|shoulders,triceps|ipress|dumbbell|h|incline dumbbell press (30°);incline db press|Banco a 30°; el peso es por mancuerna
Incline Machine Press|chest|shoulders,triceps|ipress|machine||incline chest press machine;hammer strength incline press|Trayectoria guiada
Incline Smith Machine Press|chest|shoulders,triceps|ipress|smith||incline smith press|Barra guiada, banco a 30°
Incline Barbell Bench Press|chest|shoulders,triceps|ipress|barbell||incline bench press|Barra a la parte alta del pecho
Low-to-High Cable Press|chest|shoulders,triceps|ipress|cable|||Empuja de abajo hacia arriba
Decline Push-Up|chest|shoulders,triceps|ipress|bodyweight|b|feet-elevated push-up|Pies elevados para cargar la parte alta
Pec Deck Fly|chest||fly|machine||machine fly;pec deck;chest fly machine|Codos fijos, junta los brazos
Cable Crossover|chest||fly|cable||cable fly;standing cable fly|Tensión constante en todo el recorrido
Dumbbell Fly|chest||fly|dumbbell|h|flat dumbbell fly|Codos semiflexionados; carga ligera
Incline Dumbbell Fly|chest|shoulders|fly|dumbbell|h||Banco a 30°
Dips|chest|triceps,shoulders|dip|bodyweight|b|chest dips;parallel bar dips;fondos|Torso inclinado para más pecho
Weighted Dips|chest|triceps,shoulders|dip|bodyweight|w||Registra solo el lastre
Assisted Dips|triceps|chest,shoulders|dip|machine|a|assisted dip machine;machine assisted dips|Registra las libras de asistencia: menos es mejor
Bench Dips|triceps|chest,shoulders|dip|bodyweight|b||Manos en el banco; no bajes de más
Seated Dumbbell Shoulder Press|shoulders|triceps|vpress|dumbbell|h|dumbbell shoulder press;seated dumbbell press|El peso es por mancuerna
Machine Shoulder Press|shoulders|triceps|vpress|machine||shoulder press machine;shoulder press|Espalda apoyada
Landmine Press|shoulders|chest,triceps|vpress|barbell|u|single-arm landmine press|Empuje en diagonal, amable con el hombro
Barbell Overhead Press|shoulders|triceps|vpress|barbell||overhead press;military press;ohp|De pie, abdomen firme
Smith Machine Shoulder Press|shoulders|triceps|vpress|smith|||Barra guiada
Arnold Press|shoulders|triceps|vpress|dumbbell|h||Gira las palmas al subir
Cable Shoulder Press|shoulders|triceps|vpress|cable|||Poleas bajas
Pike Push-Up|shoulders|triceps|vpress|bodyweight|b|pike push-ups|Cadera alta, cabeza hacia el piso
Dumbbell Lateral Raise|shoulders||lateral|dumbbell|h|lateral raise;side lateral raise|Sube hasta la altura del hombro
Single-Arm Cable Lateral Raise|shoulders||lateral|cable|u|cable lateral raise|Polea abajo, tensión constante
Machine Lateral Raise|shoulders||lateral|machine||lateral raise machine|Empuja con los codos
Reverse Pec Deck|shoulders|back|rear|machine||reverse fly machine;rear delt machine|Abre los brazos sin encoger hombros
Face Pull|shoulders|back|rear|cable||cable face pull|Tira hacia la cara, codos altos
Dumbbell Rear Delt Fly|shoulders|back|rear|dumbbell|h|bent-over rear delt fly|Torso inclinado
Cable Rear Delt Fly|shoulders|back|rear|cable|||Poleas cruzadas
Prone Y Raise|shoulders|back|rear|bodyweight|b||Boca abajo, brazos en Y
Chest-Supported T-Bar Row|back|biceps,shoulders|row|machine||t-bar row|Pecho apoyado: no cargas la espalda baja
Chest-Supported Row|back|biceps,shoulders|row|machine||chest supported row machine|Pecho apoyado
Hammer Strength Row|back|biceps,shoulders|row|machine||plate-loaded row;iso-lateral row|Palancas con discos
Row Machine|back|biceps,shoulders|row|machine||machine row;seated row machine|Trayectoria guiada
Wide-Grip Machine Row|back|biceps,shoulders|row|machine|||Codos abiertos: más espalda alta
Seated Cable Row|back|biceps,shoulders|row|cable||seated cable row (v-grip);cable row;low row|Agarre en V, torso quieto
Single-Arm Cable Row|back|biceps,shoulders|row|cable|u||Un brazo a la vez
Single-Arm Dumbbell Row|back|biceps,shoulders|row|dumbbell|uh|dumbbell row;one-arm dumbbell row|Un brazo a la vez, apoyo en banco
Chest-Supported Dumbbell Row|back|biceps,shoulders|row|dumbbell|h|incline dumbbell row|Boca abajo en banco inclinado
Barbell Row|back|biceps,shoulders,hams|row|barbell||bent-over barbell row;bent over row|Bisagra de cadera; exige espalda baja
Smith Machine Row|back|biceps,shoulders|row|smith|||Barra guiada
Inverted Row|back|biceps,shoulders|row|bodyweight|b|bodyweight row;australian pull-up|Cuerpo recto bajo una barra
Wide-Grip Lat Pulldown|back|biceps|vpull|cable||lat pulldown;pulldown|Barra a la parte alta del pecho
Neutral-Grip Lat Pulldown|back|biceps|vpull|cable||close-grip lat pulldown|Palmas enfrentadas
Machine Pulldown|back|biceps|vpull|machine||hammer strength pulldown|Palancas con discos o placas
Pull-Up|back|biceps|vpull|bodyweight|b|pull-ups;pull ups;pull-ups (assisted if needed);dominadas|Cuelga completo y sube el pecho
Chin-Up|back|biceps|vpull|bodyweight|b|chin-ups;chin ups|Palmas hacia ti: más bíceps
Weighted Pull-Up|back|biceps|vpull|bodyweight|w|weighted pull-ups;weighted chin-up|Registra solo el lastre
Assisted Pull-Up|back|biceps|vpull|machine|a|assisted pull-ups;machine assisted pull-up|Registra las libras de asistencia: menos es mejor
Straight-Arm Cable Pulldown|back||pullover|cable||rope straight-arm pulldown;standing lat pulldown;straight-arm pulldown|Brazos rectos, lleva la barra a los muslos
Dumbbell Pullover|back|chest|pullover|dumbbell||db pullover|Una mancuerna con las dos manos
Machine Pullover|back||pullover|machine||pullover machine|Empuja con los codos
EZ-Bar Curl|biceps||curl|barbell||barbell curl;ez bar curl|Codos pegados
Dumbbell Curl|biceps||curl|dumbbell|h|db curl;standing dumbbell curl|El peso es por mancuerna
Incline Dumbbell Curl|biceps||curl|dumbbell|h||Banco inclinado, brazos atrás
Preacher Curl|biceps||curl|barbell||ez-bar preacher curl|Brazo apoyado en el banco Scott
Preacher Curl Machine|biceps||curl|machine||machine preacher curl;machine curl|Trayectoria guiada
Spider Curl|biceps||curl|dumbbell|h||Boca abajo en banco inclinado
Bayesian Cable Curl|biceps||curl|cable|u|behind-the-back cable curl|De espaldas a la polea
Cable Curl|biceps||curl|cable||standing cable curl|Tensión constante
Hammer Curl|biceps||hammer|dumbbell|h|dumbbell hammer curl;db hammer curl|Agarre neutro
Rope Hammer Curl|biceps||hammer|cable||cable hammer curl;rope cable curl|Cuerda en polea baja
EZ-Bar Skull Crusher|triceps||over|barbell||skull crusher;lying triceps extension|Baja la barra detrás de la cabeza
Overhead Cable Triceps Extension|triceps||over|cable||overhead cable extension;overhead rope extension|Codos altos y quietos
Overhead Dumbbell Extension|triceps||over|dumbbell||overhead dumbbell triceps extension;db overhead extension|Una mancuerna con las dos manos
Machine Overhead Triceps Extension|triceps||over|machine|||Trayectoria guiada
Bodyweight Skull Crusher|triceps|abs|over|bodyweight|b||Manos en barra baja; más alta = más fácil
Cable Triceps Pushdown|triceps||push|cable||rope triceps pushdown;triceps pushdown;rope pushdown|Codos pegados al cuerpo
Single-Arm Cable Pushdown|triceps||push|cable|u|single-arm triceps pushdown|Un brazo a la vez
Cable Triceps Kickback|triceps||push|cable|u|triceps kickback|Torso inclinado, extiende atrás
Dumbbell Triceps Kickback|triceps||push|dumbbell|uh|db kickback|Torso inclinado, carga ligera
Machine Triceps Extension|triceps||push|machine||triceps extension machine|Trayectoria guiada
Diamond Push-Up|triceps|chest,shoulders|push|bodyweight|b|close-grip push-up;diamond push-ups|Manos juntas; también trabaja pecho
Barbell Back Squat|quads|glutes,hams|squat|barbell||back squat;squat;sentadilla|Baja hasta donde mantengas la espalda firme
Barbell Front Squat|quads|glutes,abs|squat|barbell||front squat|Barra al frente, torso vertical
45° Leg Press|quads|glutes|squat|machine||leg press;45 degree leg press|No despegues la cadera del respaldo
Hack Squat|quads|glutes|squat|machine||hack squat machine|Espalda apoyada
Pendulum Squat|quads|glutes|squat|machine||pendulum squat or belt squat;belt squat|Mucho recorrido con poca carga en la espalda
Smith Machine Squat|quads|glutes|squat|smith|||Barra guiada
Goblet Squat|quads|glutes,abs|squat|dumbbell||dumbbell goblet squat|Una mancuerna al pecho
Air Squat|quads|glutes|squat|bodyweight|b|air squats;bodyweight squat|Sin carga: sube las repeticiones
Bulgarian Split Squat|quads|glutes,hams|lunge|dumbbell|uh|rear-foot-elevated split squat|Pie trasero en banco; reps por pierna
Reverse Lunge|quads|glutes,hams|lunge|dumbbell|uh|dumbbell reverse lunge|Paso atrás; amable con la rodilla
Dumbbell Step-Up|quads|glutes,hams|lunge|dumbbell|uh|step-up|Sube sin impulsarte con la pierna de abajo
Walking Lunge|quads|glutes,hams|lunge|dumbbell|uh|dumbbell walking lunge|Reps por pierna
Smith Machine Split Squat|quads|glutes,hams|lunge|smith|u|smith machine lunge|Barra guiada, reps por pierna
Bodyweight Split Squat|quads|glutes,hams|lunge|bodyweight|bu|lunge (bodyweight);lunges (bodyweight)|Reps por pierna
Barbell Romanian Deadlift|hams|glutes,back|hinge|barbell||romanian deadlift;rdl|Cadera atrás, barra pegada a las piernas
Dumbbell Romanian Deadlift|hams|glutes,back|hinge|dumbbell|h|db rdl|Mancuernas pegadas a las piernas
Smith Machine Romanian Deadlift|hams|glutes,back|hinge|smith|||Barra guiada
Cable Pull-Through|hams|glutes|hinge|cable||cable romanian deadlift|De espaldas a la polea baja
Back Extension|hams|glutes,back|hinge|bodyweight|b|45° back extension;hyperextension|Sube con glúteo e isquios
Single-Leg Romanian Deadlift|hams|glutes|hinge|bodyweight|bu|single-leg rdl|Sin carga o con mancuerna; reps por pierna
Conventional Deadlift|back|hams,glutes,quads|hinge|barbell||deadlift;peso muerto|Exige más espalda y piernas que el rumano
Barbell Hip Thrust|glutes|hams|thrust|barbell||hip thrust|Barbilla abajo, bloquea arriba
Machine Hip Thrust|glutes|hams|thrust|machine||hip thrust machine;glute drive|Ajusta el respaldo a la escápula
B-Stance Hip Thrust|glutes|hams|thrust|barbell|u||Una pierna hace casi todo el trabajo
Smith Machine Hip Thrust|glutes|hams|thrust|smith|||Barra guiada
Dumbbell Hip Thrust|glutes|hams|thrust|dumbbell||dumbbell glute bridge|Una mancuerna sobre la cadera
Cable Glute Kickback|glutes|hams|thrust|cable|u|glute kickback|Aislado de glúteo; reps por pierna
Single-Leg Hip Thrust|glutes|hams|thrust|bodyweight|bu|single-leg glute bridge|Reps por pierna
Lying Leg Curl|hams||legcurl|machine||leg curl|Cadera pegada al banco
Seated Leg Curl|hams||legcurl|machine||seated hamstring curl|Isquios más estirados
Single-Leg Lying Leg Curl|hams||legcurl|machine|u|single-leg curl|Una pierna a la vez
Cable Leg Curl|hams||legcurl|cable|u|standing cable leg curl|Tobillera en polea baja
Dumbbell Leg Curl|hams||legcurl|dumbbell|||Mancuerna entre los pies, boca abajo
Nordic Curl|hams||legcurl|bodyweight|b|nordic hamstring curl|Muy exigente: frena la bajada
Leg Extension|quads||legext|machine||leg extension machine|Pausa arriba
Single-Leg Extension|quads||legext|machine|u|single-leg leg extension|Una pierna a la vez
Cable Leg Extension|quads||legext|cable|u||Tobillera en polea baja
Sissy Squat|quads||legext|bodyweight|b||Rodillas adelante; exige rodilla sana
Standing Calf Raise|calves||calf|machine||standing calf raise (machine);standing calf raise machine;calf raise|Estira abajo, pausa arriba
Leg Press Calf Raise|calves||calf|machine||calf press|Rodillas casi rectas
Smith Machine Calf Raise|calves||calf|smith|||Punta del pie en un disco o escalón
Dumbbell Calf Raise|calves||calf|dumbbell|h|standing dumbbell calf raise|Punta del pie en un escalón
Single-Leg Calf Raise|calves||calf|bodyweight|bu|bodyweight calf raise|Reps por pierna, en un escalón
Seated Calf Raise|calves||calfseat|machine||seated calf raise machine|Rodilla a 90°: más sóleo
Seated Dumbbell Calf Raise|calves||calfseat|dumbbell|h||Mancuernas sobre las rodillas
Cable Crunch|abs||crunch|cable||kneeling cable crunch|Enrolla la columna, no la cadera
Machine Crunch|abs||crunch|machine||ab crunch machine|Trayectoria guiada
Hanging Leg Raise|abs||crunch|bodyweight|b|hanging leg raises;hanging knee raise|Sin balanceo; rodillas dobladas = más fácil
Crunch|abs||crunch|bodyweight|b|crunches;cruches|Sube solo los hombros
Sit-Up|abs||crunch|bodyweight|b|sit-ups;situps|Recorrido completo
Dumbbell Crunch|abs||crunch|dumbbell||weighted crunch|Mancuerna en el pecho
Ab Wheel Rollout|abs|back|plank|other|b|ab wheel|No arquees la espalda baja
Plank|abs||plank|bodyweight|bs|front plank;plancha|Se mide en segundos
Dead Bug|abs||plank|bodyweight|bu|dead bugs|Reps por lado, espalda pegada al piso
Mountain Climber|abs||plank|bodyweight|bu|mountain climbers|Reps por lado
Side Plank|abs|glutes|side|bodyweight|bsu|side planks|Segundos por lado
Pallof Press|abs||side|cable|u|cable pallof press|Evita que la polea te gire
Dumbbell Side Bend|abs||side|dumbbell|uh|side bend|Una mancuerna; reps por lado
Burpee|quads|chest,shoulders,abs|squat|bodyweight|b|burpees|Cuerpo completo; sobre todo cardio`;

const CATALOG = RAW.trim().split('\n').map(l => {
  const [name, primary, sec, pattern, equip, fl, al, tip] = l.split('|');
  const f = c => fl.includes(c);
  return { id: keyOf(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name, primary, secondary: sec ? sec.split(',') : [], pattern, equip,
    res: f('a') ? 'assisted' : f('w') ? 'weighted_bodyweight' : f('b') ? 'bodyweight' : 'external', unit: f('s') ? 'seconds' : 'reps',
    side: f('u'), hand: f('h'), aliases: al ? al.split(';') : [], tip: tip || '' };
});
const CAT_INDEX = new Map();
for (const c of CATALOG) { CAT_INDEX.set(keyOf(c.name), c); for (const a of c.aliases) if (!CAT_INDEX.has(keyOf(a))) CAT_INDEX.set(keyOf(a), c); }
const catalogOf = name => CAT_INDEX.get(keyOf(name)) || null;

// expresión de versiones anteriores: sirve para saber si el usuario marcó "Sin peso" a mano
const BW_RE = /^(pull-?ups?|chin-?ups?|push-?ups?|flexiones|dominadas|hanging leg raise|ab wheel|side plank|plank|plancha|dead bug|dips|crunch|sit-?ups?|burpees?|mountain climbers?|air squats?|lunges? \(bodyweight\))/i;

const customOf = name => typeof S !== 'undefined' && S && Array.isArray(S.customEx) && S.customEx.find(x => keyOf(x.name) === keyOf(name)) || null; // ejercicios creados por el usuario
/* clasificación automática por nombre: primero el catálogo, luego palabras clave */
function classify(name, cfg) {
  const own = customOf(name), c = own ? null : catalogOf(name);
  let k;
  if (own) k = { id: 'c-' + keyOf(name).replace(/[^a-z0-9]+/g, '-'), res: 'external', unit: 'reps', side: false, hand: false, primary: null, secondary: [], pattern: null, equip: 'other', ...own.kind };
  else if (c) k = { id: c.id, res: c.res, unit: c.unit, side: c.side, hand: c.hand, primary: c.primary, secondary: c.secondary, pattern: c.pattern, equip: c.equip };
  else {
    const n = keyOf(name), t = re => re.test(n);
    const res = t(/assist|asistid/) ? 'assisted' : t(/weighted (pull|chin|dip|push)/) ? 'weighted_bodyweight' : BW_RE.test(name) || t(/bodyweight|peso corporal/) ? 'bodyweight' : 'external';
    k = { id: 'x-' + n.replace(/[^a-z0-9]+/g, '-'), res, unit: t(/plank|plancha|\bhold\b|dead hang|wall sit|isometric/) ? 'seconds' : 'reps',
      side: t(/single-?(arm|leg)|one-?(arm|leg)|unilateral|per side|side plank/), hand: t(/dumbbell|\bdb\b|mancuerna/), primary: null, secondary: [], pattern: null,
      equip: t(/smith/) ? 'smith' : t(/dumbbell|\bdb\b|mancuerna/) ? 'dumbbell' : t(/cable|rope|pulley|polea/) ? 'cable' : t(/barbell|ez-?bar|barra/) ? 'barbell'
        : t(/machine|maquina|press deck|hammer strength/) ? 'machine' : res === 'external' ? 'other' : 'bodyweight' };
  }
  // Pallof: la prescripción decide (30–45 = segundos sostenidos)
  if (k.id === 'pallof-press' && cfg && num(cfg.repMin) >= 25) k.unit = 'seconds';
  return k;
}
/* tipo efectivo de un ejercicio de la rutina (b = bloque). Orden: corrección manual → casilla "Sin peso" antigua → automática */
function kindOf(cfg, b = 0) {
  const name = (cfg.names && (cfg.names[b] || cfg.names[0])) || cfg.name || '';
  const k = classify(name, cfg), man = cfg.kinds && (cfg.kinds[b] || null);
  if (man) return { ...k, ...man, manual: true };
  const old = Array.isArray(cfg.bw) ? cfg.bw[b] ?? cfg.bw[0] : cfg.bw;
  if (old != null && !!old !== BW_RE.test(name)) { // el usuario lo cambió a mano en una versión anterior
    if (old && k.res === 'external') return { ...k, res: 'bodyweight', manual: true };
    if (!old && (k.res === 'bodyweight' || k.res === 'weighted_bodyweight')) return { ...k, res: 'external', manual: true };
  }
  return k;
}
const isBWkind = k => k.res === 'bodyweight' || k.res === 'weighted_bodyweight';
/* tipo de un registro del historial. Los registros sin tipo (versiones anteriores) no se reinterpretan: solo se sabe si eran con o sin peso */
function kindOfEntry(e) {
  if (e.res) return { res: e.res, unit: e.unit || 'reps', side: !!e.side, hand: !!e.hand };
  return { res: e.bw ? 'bodyweight' : 'external', unit: 'reps', side: false, hand: false, legacy: true };
}
const group = r => r === 'bodyweight' || r === 'weighted_bodyweight' ? 'bw' : r;
const sigOf = k => group(k.res) + ':' + k.unit;
/* ¿un registro se puede comparar con el tipo actual? Los antiguos son ambiguos si hoy el ejercicio es asistido o por tiempo */
const sameKind = (entryKind, k) => sigOf(entryKind) === sigOf(k);

const unitShort = k => ({ reps: 'reps', seconds: 's', minutes: 'min', distance: 'm' })[k.unit] || 'reps';
const unitLong = k => ({ reps: 'reps', seconds: 'segundos', minutes: 'minutos', distance: 'metros' })[k.unit] || 'reps';
const sideTxt = k => k.side ? ' por lado' : '';
const loadHead = k => k.res === 'assisted' ? 'ASIST.' : isBWkind(k) ? 'LASTRE' : k.res === 'none' ? 'CARGA' : k.hand ? 'LB/MANO' : 'LB';
const fmtLoad = (w, k) => k.res === 'assisted' ? `${fmtW(num(w))} lb de asistencia` : isBWkind(k) ? (num(w) ? `PC +${fmtW(num(w))} lb` : 'peso corporal') : k.res === 'none' ? 'sin carga' : `${fmtW(num(w))} lb${k.hand ? ' por mano' : ''}`;
function fmtSet(s, k) {
  if (typeof k !== 'object') k = { res: k ? 'bodyweight' : 'external', unit: 'reps' };
  const u = k.unit === 'reps' ? '' : ' ' + unitShort(k), r = num(s.r) + u;
  if (k.res === 'none') return r;
  if (isBWkind(k)) return num(s.w) ? `+${fmtW(num(s.w))}×${r}` : r;
  return k.res === 'assisted' ? `−${fmtW(num(s.w))}×${r}` : `${fmtW(num(s.w))}×${r}`;
}
const musclesOf = e => { const c = e.primary ? e : classify(e.name || '', e); return { primary: c.primary || null, secondary: c.secondary || [] }; };

/* alternativas: mismo patrón y músculo principal. Si una categoría no tiene equivalente, se dice */
const CATEGORIES = [['machine', 'Máquina o cable', ['machine', 'cable']], ['free', 'Mancuernas o barra', ['dumbbell', 'barbell', 'smith']], ['body', 'Peso corporal', ['bodyweight', 'other']]];
function alternativesFor(name, cfg, b = 0) {
  const k = cfg ? kindOf(cfg, b) : classify(name), me = catalogOf(name), key = keyOf(name);
  if (!k.primary && !k.pattern) return { kind: k, list: [], groups: CATEGORIES.map(([id, label]) => ({ id, label, items: [] })) };
  const score = c => (c.primary === k.primary ? 2 : 0) + (c.res === k.res ? 3 : 0) + (c.side === k.side ? 1 : 0) + (c.equip === k.equip ? 1 : 0) + (c.res === 'assisted' || c.res === 'weighted_bodyweight' ? -1 : 0);
  const list = CATALOG.filter(c => c !== me && keyOf(c.name) !== key && c.pattern === k.pattern && (c.primary === k.primary || c.secondary.includes(k.primary))).sort((x, y) => score(y) - score(x));
  // sin alternativas en el patrón: mismo músculo, avisando que cambia el movimiento
  const near = CATALOG.filter(c => c !== me && c.primary === k.primary && c.pattern !== k.pattern).sort((x, y) => score(y) - score(x));
  return { kind: k, list, near, groups: CATEGORIES.map(([id, label, eq]) => ({ id, label, items: list.filter(c => eq.includes(c.equip)) })) };
}
function searchCatalog(q, f = {}) {
  const n = keyOf(q || '');
  return CATALOG.filter(c => (!f.equip || c.equip === f.equip) && (!f.muscle || c.primary === f.muscle)
    && (!n || keyOf(c.name).includes(n) || c.aliases.some(a => keyOf(a).includes(n)) || keyOf(MUSCLES[c.primary]).includes(n)));
}
