// Puts the cars in traffic into a finished public/world/ again: npm run cars, after changing a file in tools/traffic/ or tools/car.mjs. The streets stay as they were.
import { readFileSync, writeFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { availableParallelism } from 'node:os'; import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { cornersOf, openCity } from '../planes.mjs';
import { packV } from '../geom.mjs'; import * as e36 from '../car.mjs'; import { CARS, MOVING, doorsOf, hung, isDoor, partsOf } from './index.mjs'; import { parkedCar } from '../street-models.mjs'; import { tramInfo, tramParts } from './tram.mjs';
const JOBS = [...MOVING.map((c, n) => ['drive', n]), ...CARS.map((c, n) => ['park', n]), ['e36', 0], ['tram', 0]], diff = a => Int32Array.from(a, (v, i) => v - (i > 2 ? a[i - 3] : 0));
/** the models of one job: [name, [{ v, i, nv, d }]] */
function work([what, n]) {
  const plain = m => ({ v: packV(m), nv: m.n, i: diff(m.i), d: 1 });
  if (what === 'park') return [['pk_' + CARS[n].SPEC.id, parkedCar(CARS[n]).map(plain)]]; return (what === 'e36' ? doorsOf('e36', e36) : what === 'tram' ? tramParts() : partsOf(MOVING[n])).map(([k, m]) => [k, [plain(m)]]);
}
if (!isMainThread) parentPort.on('message', k => parentPort.postMessage([k, work(JOBS[k])]));
else {
  const { Pack, World, packed } = await import('../world-files.mjs'), file = new URL('../../public/world/base.pack', import.meta.url), { head, data } = openCity(gunzipSync(readFileSync(file))); if (!head.traffic) throw new Error('This city is older than the traffic: run npm run cities first.');
  const done = []; await new Promise((ok, no) => { let next = 0, left = JOBS.length; for (let k = 0; k < Math.min(6, availableParallelism() - 1 || 1, JOBS.length); k++) { const w = new Worker(new URL(import.meta.url)), go = () => next < JOBS.length ? w.postMessage(next++) : w.terminate(); w.on('error', no); w.on('message', ([j, l]) => { done[j] = l; go(); if (!--left) ok(); }); go(); } });
  const base = new Pack(), late = new Pack(); head.carsAt ??= data.length; base.add(data.subarray(0, head.carsAt)); for (const k of Object.keys(head.meshes)) if (/^tr[a-z]?_/.test(k)) delete head.meshes[k]; head.late = { meshes: {} };
  for (const [k, l] of done.flat()) { if (k.startsWith('pk_') && !head.meshes[k]) continue; const P = isDoor(k) ? late : base; (isDoor(k) ? head.late : head).meshes[k] = l.map(m => ({ v: P.add(m.v), nv: m.nv, i: P.add(m.i), ni: m.i.length, d: 1 })); }
  head.traffic.cars = MOVING.map(c => c.SPEC); head.traffic.tram = tramInfo(); head.traffic.doors = hung([['e36', e36], ...MOVING.map(c => [c.SPEC.id, c])]); const W = new World(); head.late.v = W.put('doors', 'doors.pack', packed({}, late.bufs)); writeFileSync(file, packed(head, base.bufs, cornersOf(head.meshes))); console.log('cars replaced:', MOVING.map(c => c.SPEC.name).join(', '), '· doors.pack MB', (W.sizes.doors / 1e6).toFixed(1));
}
