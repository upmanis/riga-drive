// Puts the cars in traffic into a finished public/world/base.pack again, in seconds: npm run cars, after changing a file in tools/traffic/. The streets stay as they were.
import { readFileSync, writeFileSync } from 'node:fs'; import { gunzipSync, gzipSync } from 'node:zlib';
import { packV } from '../geom.mjs'; import { CARS } from './index.mjs'; import { parkedCar } from '../street-models.mjs';
const file = new URL('../../public/world/base.pack', import.meta.url), raw = gunzipSync(readFileSync(file)), n = raw.readUInt32LE(4), head = JSON.parse(raw.subarray(8, 8 + n)); if (!head.traffic) throw new Error('This city is older than the traffic: run npm run cities first.');
let size = head.carsAt ?? raw.length - 8 - n; const parts = [raw.subarray(8 + n, 8 + n + size)], add = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4, o = size; parts.push(b, Buffer.alloc(pad)); size += b.length + pad; return o; }; head.carsAt = size;
for (const k of Object.keys(head.meshes)) if (/^trw?_/.test(k)) delete head.meshes[k];
for (const c of CARS) for (const [k, m] of [['tr_', c.body()], ['trw_', c.wheel()]]) head.meshes[k + c.SPEC.id] = [{ v: add(packV(m)), nv: m.n, i: add(new Uint32Array(m.i)), ni: m.i.length }];
for (const c of CARS) { const k = 'pk_' + c.SPEC.id; if (head.meshes[k]) head.meshes[k] = parkedCar(c).map(m => ({ v: add(packV(m)), nv: m.n, i: add(new Int32Array(m.i.map((v, i) => v - (i > 2 ? m.i[i - 3] : 0)))), ni: m.i.length, d: 1 })); } // the same cars, parked
head.traffic.cars = CARS.map(c => c.SPEC);
const j = Buffer.from(JSON.stringify(head)), pad = (4 - j.length % 4) % 4, pre = Buffer.alloc(8); raw.copy(pre, 0, 0, 4); pre.writeUInt32LE(j.length + pad, 4); writeFileSync(file, gzipSync(Buffer.concat([pre, j, Buffer.alloc(pad, 32), ...parts]), { level: 1 })); console.log('cars replaced:', CARS.map(c => c.SPEC.name).join(', '));
