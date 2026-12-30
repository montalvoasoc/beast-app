const { test, ok, eq, run, base, history, activeFrom, key, DAY } = require('./lib'), fs = require('fs'), os = require('os'), path = require('path');
const tmp = (n, o) => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'beast-')), n); fs.writeFileSync(f, typeof o === 'string' ? o : JSON.stringify(o)); return f; };
const PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const putPhotos = (p, l) => p.evaluate(l => photoTx('readwrite', s => { l.forEach(x => s.put(x)); }), l);
/* compara todo lo que existía en 3.6: 4.0 solo puede agregar */
function superset(a, b, at = '') { if (Array.isArray(a)) { ok(Array.isArray(b) && b.length === a.length, `${at}: cambió la cantidad`); a.forEach((x, i) => superset(x, b[i], `${at}[${i}]`)); } else if (a && typeof a === 'object') for (const k of Object.keys(a)) superset(a[k], b?.[k], `${at}.${k}`); else ok(a === b, `${at}: ${a} → ${b}`); }
for (const [n, o] of [['Plantilla Beast con 26 semanas', {}], ['Manunis Routine', { base: 'v36-manunis', weeks: 12 }]]) test(`actualizar desde 3.6 conserva todo: ${n}`, async open => {
  const d = history(o), p = await open({ data: d }), s = await p.state(); d.body.challenge = s.body.challenge; superset(d, s); eq(s.schema, 4);
  eq(await p.evaluate(() => localStorage.getItem('beast.v1.pre4').length > 1000), true); await p.waitForTimeout(150);
  const raw = await p.evaluate(async () => (await safeRead('pre4')).raw); d.body.challenge = null; eq(JSON.parse(raw).sessions, d.sessions); ok(!('schema' in JSON.parse(raw)), 'la copia previa debe ser el original');
});
test('migrar dos veces da lo mismo (idempotente)', async open => {
  const p = await open({ data: history({ weeks: 8 }) }), a = await p.state(); await p.reload(); const b = await p.state(); eq(b, a);
});
test('rutina personalizada con básicos por descanso y bw manual', async open => {
  const d = base('v36-beast'); delete d.needsSetup; d.program = null; d.days = [{ id: 'x1', name: 'Mi día', weekday: 1, kind: 'weights', exercises: [{ id: 'e1', name: 'Barbell Bench Press', names: ['Barbell Bench Press'], sets: 3, repMin: 5, repMax: 5, inc: 5, rest: 180, notes: 'agarre medio', startW: 95 }, { id: 'e2', name: 'Lat Pulldown', names: ['Lat Pulldown'], bw: [true], sets: 3, repMin: 8, repMax: 12, inc: 5, rest: 90, notes: '' }] }];
  const p = await open({ data: d }), s = await p.state(); superset(d.days, s.days); eq(s.days[0].exercises[0].basic, true); eq(s.days[0].exercises[1].basic, false);
  eq(await p.evaluate(() => kindOf(S.days[0].exercises[1], 0).res), 'bodyweight', 'el ajuste manual antiguo manda');
});
test('entreno activo de 3.6 se recupera y se puede terminar', async open => {
  const d = history({ weeks: 6 }); d.active = activeFrom(d); const n = d.sessions.length, p = await open({ data: d });
  ok(await p.locator('.srow.done').count() >= 2, 'series hechas visibles'); await p.act('finish'); await p.act('finishOk'); const s = await p.state();
  eq([s.active, s.sessions.length, s.sessions.at(-1).partial, s.sessions.at(-1).exercises[0].sets.length], [null, n + 1, true, 2]);
});
test('volver a 3.6 con datos de 4.0 no rompe el estado', async open => {
  if (!process.env.OLD) throw new Error('OMITIR');
  const p = await open({ data: history({ weeks: 6 }) }), a = await p.state(); p.st.root = process.env.OLD; await p.reload(); await p.waitForTimeout(200); const b = await p.state(); eq(b.sessions, a.sessions); eq(b.days.length, a.days.length);
  p.st.root = require('./lib').APP; await p.reload(); const c = await p.state(); eq(c.sessions, a.sessions); eq(c.body.logs, a.body.logs);
});
test('actualizar en el mismo teléfono: 3.6 real → 4.0, con fotos', async open => {
  if (!process.env.OLD) throw new Error('OMITIR');
  const d = history({ weeks: 6 }), p = await open({ root: process.env.OLD, data: d }); await putPhotos(p, [{ id: 'f1', date: '2026-01-02', pose: 'Frente', data: PX }]); const before = await p.state();
  p.st.root = require('./lib').APP; await p.reload(); await p.waitForTimeout(200); superset(before, await p.state()); eq(await p.evaluate(async () => (await photoAll()).map(x => x.id)), ['f1']);
});
test('respaldo antiguo: se restaura, con vista previa y copia para deshacer', async open => {
  const old = { ...history({ weeks: 5 }), photos: [{ id: 'ph1', date: '2026-02-03', pose: 'Lado', data: PX }] }, cur = history({ weeks: 2, dir: 1 }), p = await open({ data: cur });
  await p.tab('ajustes'); await p.click('[data-sec="r"] > summary'); await p.setInputFiles('#importIn', tmp('b.json', old)); await p.waitForSelector('[data-a="impOk"]'); eq((await p.state()).sessions.length, cur.sessions.length, 'nada cambia antes de confirmar');
  await p.act('impOk'); await p.waitForTimeout(200); let s = await p.state(); eq(s.sessions.length, old.sessions.length); superset(old.body.logs, s.body.logs); eq(await p.evaluate(async () => (await photoAll()).length), 1);
  await p.evaluate(() => { restoreSafe('preimport'); }); await p.click('#askOk'); await p.waitForTimeout(150); s = await p.state(); eq(s.sessions.length, cur.sessions.length, 'deshacer');
});
test('restaurar con entreno en curso lo conserva', async open => {
  const d = history({ weeks: 2 }); d.active = activeFrom(d); const p = await open({ data: d }); await p.tab('ajustes'); await p.click('[data-sec="r"] > summary'); await p.setInputFiles('#importIn', tmp('b.json', history({ weeks: 3 }))); await p.act('impOk'); await p.waitForTimeout(200); eq((await p.state()).active.id, 'act1');
});
test('archivos inválidos se rechazan sin tocar nada', async open => {
  const p = await open({ data: history({ weeks: 2 }) }), a = await p.state(); await p.tab('ajustes'); await p.click('[data-sec="r"] > summary');
  for (const f of ['no es json', '{}', '{"days":[],"sessions":"x"}', { days: [{ name: 'a' }], sessions: [{ start: 1, exercises: null }] }, { beastRoutine: 1, days: [] }]) { await p.setInputFiles('#importIn', tmp('x.json', f)); await p.waitForSelector('#toast.bad:not(.hidden)'); await p.waitForTimeout(30); }
  eq((await p.state()).sessions, a.sessions);
});
test('exportar y volver a importar da los mismos datos y fotos', async open => {
  const p = await open({ data: history({ weeks: 4 }) }); await putPhotos(p, [{ id: 'q1', date: '2026-03-01', pose: 'Frente', data: PX }]); await p.evaluate(() => { navigator.canShare = () => false; }); const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => { exportData(); })]); const f = JSON.parse(fs.readFileSync(await dl.path())); eq(f.photos.length, 1); await p.waitForTimeout(100); const a = await p.state(); ok(a.lastBackup > 0);
  const q = await open({ data: history({ weeks: 1 }) }); await q.tab('ajustes'); await q.click('[data-sec="r"] > summary'); await q.setInputFiles('#importIn', tmp('b.json', f)); await q.act('impOk'); await q.waitForTimeout(200); const b = await q.state(); eq(b.sessions, a.sessions); eq(b.days, a.days); eq(await q.evaluate(async () => (await photoAll()).length), 1);
});
test('datos dañados: pantalla de recuperación, el original no se toca', async open => {
  const p = await open({ data: '{"days":[1,2' }); ok(await p.locator('text=Tus datos no se pudieron abrir').count()); await p.waitForTimeout(50); eq(await p.evaluate(() => localStorage.getItem('beast.v1')), '{"days":[1,2');
  eq(await p.locator('.tabs:visible').count(), 0); await p.act('startFresh'); await p.click('#askOk'); await p.waitForTimeout(100); eq(await p.evaluate(() => Object.keys(localStorage).some(k => k.includes('dañado') && localStorage[k] === '{"days":[1,2')), true);
});
test('localStorage lleno: avisa, no miente y no pierde el entreno', async open => {
  const p = await open({ data: history({ weeks: 2 }) }); await p.evaluate(() => { startWorkout(S.days.find(d => d.kind !== 'cardio').id); }); await p.locator('.next .cell').first().click(); await p.act('wapply'); await p.locator('.next .chk').click();
  await p.evaluate(() => { Storage.prototype._s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'beast.v1') throw new DOMException('q', 'QuotaExceededError'); return this._s(k, v); }; });
  await p.act('finish'); await p.act('finishOk'); await p.waitForTimeout(100); ok(await p.locator('#saveBad:visible').count(), 'aviso visible'); eq(await p.evaluate(() => [!!S.active, S.sessions.at(-1).id === S.active.id]), [true, false]);
  await p.evaluate(() => { Storage.prototype.setItem = Storage.prototype._s; }); await p.act('retrySave'); ok(!(await p.locator('#saveBad:visible').count())); await p.act('finish'); await p.act('finishOk'); eq((await p.state()).active, null);
});
test('IndexedDB no disponible: la app funciona y lo dice', async open => {
  const p = await open({ data: history({ weeks: 2 }), init: () => { IDBFactory.prototype.open = () => { throw new Error('idb'); }; } }); await p.tab('cuerpo'); await p.waitForSelector('text=No se pudieron leer tus fotos'); await p.tab('progreso'); await p.tab('ajustes'); await p.click('[data-sec="r"] > summary'); await p.waitForSelector('text=Antes de actualizar a 4.0'); eq((await p.state()).schema, 4);
});
test('otra pestaña abierta no pisa los cambios', async open => {
  const p = await open({ data: history({ weeks: 2 }) }), q = await p.context().newPage(); await q.addInitScript(() => sessionStorage.setItem('t.seed', '1')); await q.goto('http://beast.test/'); await q.evaluate(() => { saveLog(dayKey(), { w: 171.5 }); }); await p.waitForTimeout(150); eq(await p.evaluate(() => B().logs[dayKey()].w), 171.5);
});
test('borrar todo pide dos confirmaciones y deja copia', async open => {
  const p = await open({ data: history({ weeks: 2 }) }); await p.waitForTimeout(100); await p.tab('ajustes'); await p.click('[data-sec="s"] > summary'); await p.act('reset'); await p.click('#askOk'); await p.waitForSelector('text=Última confirmación'); await p.click('#askOk'); await p.waitForSelector('text=Bienvenido a Beast'); await p.waitForSelector('text=Antes de borrar todo');
  await p.act('safeBack', '[data-k="prereset"]'); await p.click('#askOk'); await p.waitForTimeout(100); ok((await p.state()).sessions.length > 5);
});
run();
