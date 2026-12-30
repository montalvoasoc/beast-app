/* Ayudas de prueba. Todos los datos son ficticios y viven solo en el navegador de prueba. */
const path = require('path'), fs = require('fs'), { chromium } = require('playwright');
const APP = path.join(__dirname, '..'), URL0 = 'http://beast.test/', DAY = 864e5;
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/manifest+json', json: 'application/json' };
const base = name => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', name + '.json'), 'utf8'));
const key = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const keyOf = n => n.trim().toLowerCase();
const PC = /pull-?up|chin-?up|push-?up|dip|plank|leg raise|crunch|back extension/i;
/* historial al formato exacto de 3.6 (sin campos de 4.0) */
function history(o = {}) {
  const s = base(o.base || 'v36-beast'), weeks = o.weeks ?? 26, now = o.now || Date.now(), dir = o.dir ?? -1; s.sessions = []; let n = 0;
  const w = s.days.filter(d => d.kind !== 'cardio'), c = s.days.filter(d => d.kind === 'cardio' && !d.daily);
  for (let wk = weeks; wk >= 0; wk--) for (let i = 0; i < 5; i++) {
    const t = now - wk * 7 * DAY - (6 - i) * DAY - 3 * 36e5; if ((wk * 5 + i) % 11 === 0) continue; const id = 's' + (++n);
    if (i === 4 && c.length) { s.sessions.push({ id, kind: 'cardio', dayId: c[0].id, dayName: c[0].name, activity: 'Stairmaster', mins: 28, start: t, end: t + 28 * 6e4, exercises: [] }); continue; }
    const d = w[i % w.length];
    s.sessions.push({ id, dayId: d.id, dayName: d.name, start: t, end: t + (55 + i * 3) * 6e4, exercises: d.exercises.map((e, j) => { const bw = PC.test(e.names[0]), step = Math.floor((weeks - wk) / 4); return { key: keyOf(e.names[0]), name: e.names[0], bw, sets: Array.from({ length: e.sets }, (_, q) => ({ w: bw ? 0 : 60 + j * 15 + step * 5, r: Math.min(e.repMax, e.repMin + ((weeks - wk) % 4) - (q > 2 ? 1 : 0)) || e.repMin, rir: q % 2 ? 2 : null })) }; }) });
  }
  s.body.start = dir < 0 ? 188 : dir > 0 ? 160 : 175; s.body.goal = dir < 0 ? 175 : dir > 0 ? 172 : 175; s.body.logs = {};
  for (let d = weeks * 7; d >= 0; d--) if (d % 2 === 0) s.body.logs[key(now - d * DAY)] = { w: +(s.body.start + dir * (weeks * 7 - d) * (o.rate ?? 0.045) + Math.sin(d) * 0.7).toFixed(1), kcal: 2200 + d % 5 * 40, prot: 160 + d % 7 * 3, steps: 8000 + d % 9 * 300, ...(d % 14 === 0 ? { waist: +(36 + dir * (weeks * 7 - d) * 0.01).toFixed(1) } : {}) };
  delete s.needsSetup; s.active = null; return s;
}
const activeFrom = (s, i = 0) => { const d = s.days.filter(x => x.kind !== 'cardio')[i]; return { id: 'act1', dayId: d.id, dayName: d.name, start: Date.now() - 20 * 6e4, restEnd: null, restTotal: 0, lastEx: 0, exercises: d.exercises.map((e, j) => ({ key: keyOf(e.names[0]), name: e.names[0], cfg: { ...e, name: e.names[0] }, sug: { w: 100, reps: Array(e.sets).fill(e.repMin), type: 'reps', msg: 'x' }, bw: PC.test(e.names[0]), sets: Array.from({ length: e.sets }, (_, q) => ({ w: PC.test(e.names[0]) ? 0 : 100, r: e.repMin, rir: null, done: j === 0 && q < 2 })) })) }; };
let browser;
async function open(o = {}) {
  browser ||= await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: o.dpr || 1, isMobile: true, hasTouch: true, locale: 'es-DO', timezoneId: 'America/Santo_Domingo', serviceWorkers: 'block', reducedMotion: o.motion ? 'no-preference' : 'reduce', acceptDownloads: true });
  const st = { root: o.root || APP }, errors = [];
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.host !== 'beast.test') return r.abort(); const f = path.join(st.root, u.pathname === '/' ? 'index.html' : u.pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(f), contentType: MIME[f.split('.').pop()] || 'text/plain' }); });
  const p = await ctx.newPage(); p.setDefaultTimeout(3000); p.on('pageerror', e => errors.push(String(e.stack || e))); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text()); });
  if (o.init) await p.addInitScript(o.init); if (o.now) await p.clock.install({ time: o.now });
  if (o.data !== undefined) { await p.addInitScript(d => { if (!sessionStorage.getItem('t.seed')) { sessionStorage.setItem('t.seed', '1'); localStorage.setItem('beast.v1', d); } }, typeof o.data === 'string' ? o.data : JSON.stringify(o.data)); }
  await p.goto(URL0); p.errors = errors; p.state = () => p.evaluate(() => JSON.parse(localStorage.getItem('beast.v1'))); p.st = st;
  p.tab = async t => { await p.click(`.tabs [data-tab="${t}"]`); }; p.act = (a, x = '') => p.locator(`[data-a="${a}"]${x}:visible`).first().click();
  return p;
}
const T = [], test = (n, f) => T.push([n, f]);
function ok(c, m) { if (!c) throw new Error(m || 'condición falsa'); }
function eq(a, b, m = '') { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error(`${m} esperado ${y?.slice(0, 300)}, obtenido ${x?.slice(0, 300)}`); }
async function run() {
  const only = process.argv[2]; let bad = 0, n = 0, sk = 0;
  for (const [name, f] of T) { if (only && !name.includes(only)) continue; n++; const pages = [], op = async o => { const p = await open(o); pages.push(p); return p; };
    try { await f(op); const e = pages.flatMap(p => p.errors); if (e.length) throw new Error('errores de consola: ' + e.join(' | ').slice(0, 600)); console.log('✓ ' + name); } catch (e) { if (e.message === 'OMITIR') { sk++; n--; console.log('– omitida (define OLD): ' + name); } else { bad++; console.log('✗ ' + name + '\n    ' + String(e.message).slice(0, 900)); } }
    for (const p of pages) await p.context().close(); }
  await browser?.close(); console.log(`\n${n - bad}/${n} pruebas pasaron${sk ? `, ${sk} omitidas` : ''}`); process.exit(bad ? 1 : 0);
}
module.exports = { open, test, ok, eq, run, base, history, activeFrom, key, DAY, APP, URL0, close: () => browser?.close() };
