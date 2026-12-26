// Puts the heights of all boxes of tools/places.mjs together in data/terrain.bin: those of the city stay as they are, the others come from BOX=n node tools/fetch-terrain.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { PLACE as PL } from './places.mjs';

const DATA = new URL('../data/', import.meta.url), PARTS = new URL('../node_modules/.cache/terrain/', import.meta.url);
const head = JSON.parse(readFileSync(new URL('terrain.json', DATA), 'utf8')), raw = inflateRawSync(readFileSync(new URL('terrain.bin', DATA)));
const cut = (b, at, n) => b.buffer.slice(b.byteOffset + at, b.byteOffset + at + n);
/** heights as differences to what the three neighbours before suggest, and back */
const undo = (d, w) => { const o = new Int16Array(d.length); for (let k = 0; k < d.length; k++) { const i = k % w, j = k >= w; o[k] = d[k] + (i && j ? o[k - 1] + o[k - w] - o[k - w - 1] : i ? o[k - 1] : j ? o[k - w] : 0); } return o; };
const pack = (q, w) => { const o = new Int16Array(q.length); for (let k = 0; k < q.length; k++) { const i = k % w, j = k >= w; o[k] = q[k] - (i && j ? q[k - 1] + q[k - w] - q[k - w - 1] : i ? q[k - 1] : j ? q[k - w] : 0); } return Buffer.from(o.buffer); };

const size = g => g.w * g.h * 2, city = head.near, was = head.far;
const [ground, low, over] = [0, size(city) + size(was), 2 * size(city) + size(was)].map(at => raw.subarray(at, at + size(city)));
const old = undo(new Int16Array(cut(raw, size(city), size(was))), was.w);
const R = 340, F = { x: PL.x0 - R, z: PL.z0 - R, step: 16, w: Math.ceil((PL.w + 2 * R) / 16) + 1, h: Math.ceil((PL.h + 2 * R) / 16) + 1 };
const sum = new Float64Array(F.w * F.h), count = new Float64Array(F.w * F.h), more = [], sheets = [], water = { ...head.water }, seen = new Set(Object.keys(head.water));
for (let n = 1; n < PL.boxes.length; n++) {
  const g = JSON.parse(readFileSync(new URL(`${n}.json`, PARTS), 'utf8')), b = readFileSync(new URL(`${n}.bin`, PARTS)), s = size(g.near), N = F.w * F.h;
  if (JSON.stringify([g.box, g.far]) !== JSON.stringify([PL.boxes[n], F])) throw new Error(`the heights of box ${n} are of another map: BOX=${n} node tools/fetch-terrain.mjs`);
  more.push(g.near);
  for (let k = 0; k < 3; k++) sheets.push(pack(new Int16Array(cut(b, k * s, s)), g.near.w));
  const fs = new Float64Array(cut(b, 3 * s, N * 8)), fc = new Float32Array(cut(b, 3 * s + N * 8, N * 4));
  for (let k = 0; k < N; k++) { sum[k] += fs[k]; count[k] += fc[k]; }
  for (const [key, y] of Object.entries(g.water)) if (y !== null && !seen.has(key)) { water[key] = y; seen.add(key); } // seen by the scan
  for (const [key, y] of Object.entries(g.joined)) if (y !== null) water[key] ??= y;
}
const far = new Float64Array(F.w * F.h), ok = new Uint8Array(F.w * F.h);
for (let k = 0; k < far.length; k++) {
  const i = k % F.w + (F.x - was.x) / 16, j = Math.floor(k / F.w) + (F.z - was.z) / 16;
  if (i >= 0 && j >= 0 && i < was.w && j < was.h) far[k] = old[j * was.w + i] / head.unit;
  else if (count[k] > 20) far[k] = sum[k] / count[k];
  else continue;
  ok[k] = 1;
}
// land that no file covers takes its height from around it
{
  const near = ok.slice();
  let edge = [...far.keys()].filter(k => ok[k]);
  while (edge.length) {
    const next = new Set();
    for (const k of edge) for (const [a, d] of [[k % F.w > 0, -1], [k % F.w < F.w - 1, 1], [k >= F.w, -F.w], [k < far.length - F.w, F.w]]) if (a && !near[k + d]) next.add(k + d);
    for (const k of next) { let s = 0, n = 0; for (const [a, d] of [[k % F.w > 0, -1], [k % F.w < F.w - 1, 1], [k >= F.w, -F.w], [k < far.length - F.w, F.w]]) if (a && near[k + d]) { s += far[k + d]; n++; } far[k] = s / n; }
    for (const k of next) near[k] = 1;
    edge = [...next];
  }
  for (let n = 0; n < 200; n++) for (let j = 1; j < F.h - 1; j++) for (let i = 1; i < F.w - 1; i++) { const k = j * F.w + i; if (!ok[k]) far[k] = (far[k - 1] + far[k + 1] + far[k - F.w] + far[k + F.w]) / 4; }
}
const bin = deflateRawSync(Buffer.concat([ground, pack(Int16Array.from(far, v => Math.round(v * head.unit)), F.w), low, over, ...sheets]), { level: 9 });
writeFileSync(new URL('terrain.bin', DATA), bin);
writeFileSync(new URL('terrain.json', DATA), JSON.stringify({ ...head, far: F, more, water }, null, 1) + '\n');
console.log(PL.boxes.length, 'boxes', (bin.length / 1e6).toFixed(2), 'MB, levels of', Object.keys(water).length, 'waters');
