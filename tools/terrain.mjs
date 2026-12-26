// The real height of the ground, in metres above sea level (LAS-2000.5). Data: tools/fetch-terrain.mjs. Every height in the game is measured from sea level.
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
const H = JSON.parse(readFileSync(new URL('../data/terrain.json', import.meta.url), 'utf8'));
const raw = inflateRawSync(readFileSync(new URL('../data/terrain.bin', import.meta.url)));
export const UNIT = H.unit; /** in the sheets: nothing here */ export const NONE = -32768;
/** heights are stored as differences to what the three neighbours before suggest */
const read = (at, w, h) => {
  const d = new Int16Array(raw.buffer.slice(raw.byteOffset + at, raw.byteOffset + at + w * h * 2)), o = new Int16Array(w * h);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) o[k] = d[k] + (i && j ? o[k - 1] + o[k - w] - o[k - w - 1] : i ? o[k - 1] : j ? o[k - w] : 0);
  return o;
};
const later = f => { let v; return () => (v ??= f()); };
let next = 0;
const sheet = g => { const at = next; next += g.w * g.h * 2; return later(() => read(at, g.w, g.h)); };
// One sheet of heights for each box of tools/places.mjs, a point per metre and 32 m more on every side; the first box is in `near`, the others in `more`.
// Each is unpacked when it is first needed: a tile seldom needs more than one or two.
const near = { ...H.near, ground: sheet(H.near) };
/** the same beyond the end of the map, one height per 16 m */ const wide = { ...H.far, ground: sheet(H.far) };
near.low = sheet(H.near);
near.over = sheet(H.near);
const SHEETS = [near, ...(H.more ?? []).map(g => ({ ...g, ground: sheet(g), low: sheet(g), over: sheet(g) }))];
const PAD = 32, gap = (g, x, z) => Math.max(g.x + PAD - x, x - g.x - g.w + 1 + PAD, g.z + PAD - z, z - g.z - g.h + 1 + PAD);
let last = near;
/** the sheet of the box with this point in it, or the nearest one; on a line between two boxes the first */
function at(x, z) {
  if (SHEETS.length === 1) return near;
  if (gap(last, x, z) < 0) return last;
  let d = 1e9;
  for (const g of SHEETS) { const q = Math.max(0, gap(g, x, z)); if (q < d) { d = q; last = g; } }
  return last;
}
const smooth = (g, o, x, z) => {
  const u = Math.min(g.w - 1.001, Math.max(0, (x - g.x) / g.step)), v = Math.min(g.h - 1.001, Math.max(0, (z - g.z) / g.step));
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * g.w + i;
  return ((o[k] * (1 - a) + o[k + 1] * a) * (1 - b) + (o[k + g.w] * (1 - a) + o[k + g.w + 1] * a) * b) / UNIT;
};
/** One height per metre for the map and 32 m around it. This is the road surface; everything beside a road lies a kerb higher. */
/** @type {(x: number, z: number) => number} */ export const groundT = (x, z) => { const g = at(x, z); return smooth(g, g.ground(), x, z); };
/** @type {(x: number, z: number) => number} */ export const farT = (x, z) => smooth(wide, wide.ground(), x, z);
const one = what => (x, z) => { const g = at(x, z); return g[what]()[Math.min(g.h - 1, z - g.z) * g.w + Math.min(g.w - 1, x - g.x)]; };
/** For the files of the game, at whole metres: the numbers as they are stored, UNIT to a metre. */ export const rawT = one('ground'), rawLow = one('low');
const some = what => (x, z) => {
  const g = at(x, z), o = g[what](), u = Math.min(g.w - 1.001, Math.max(0, x - g.x)), v = Math.min(g.h - 1.001, Math.max(0, z - g.z));
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * g.w + i;
  let s = 0, w = 0;
  for (const [q, f] of [[k, (1 - a) * (1 - b)], [k + 1, a * (1 - b)], [k + g.w, (1 - a) * b], [k + g.w + 1, a * b]]) if (o[q] !== NONE) { s += o[q] * f; w += f; }
  return w > .001 ? s / w / UNIT : undefined;
};
/** Bridges of data/bridges.json. lowT: the ground or river bed under and up to 3 m beside a road bridge, whose deck is groundT; elsewhere undefined. overT: the deck of a railway bridge, whose groundT is the street below. */
export const lowT = some('low'), overT = some('over');
/** Is this under the deck of a road bridge, or on it: the deck lies well above the ground? */ export const spans = (x, z) => { const l = lowT(x, z); return l !== undefined && groundT(x, z) - l > 1.5; };
/** Level of the canal and the ponds, by the key of their outline in readOsm. */ export const waterLevel = key => H.water[key] ?? 0;
/** the sheet of the city, the first in the file */ export const CITY = near;
/** What belongs in data/terrain.bin, unpacked, if the heights in CITY are changed to these metres and all else stays; for tools/mend-ground.mjs. */
export function repack(metres) {
  const { w, h } = H.near,
    o = Int16Array.from(metres, v => Math.round(v * H.unit)),
    d = new Int16Array(w * h);
  for (let j = 0, k = 0; j < h; j++)
    for (let i = 0; i < w; i++, k++) d[k] = o[k] - (i && j ? o[k - 1] + o[k - w] - o[k - w - 1] : i ? o[k - 1] : j ? o[k - w] : 0);
  return Buffer.concat([Buffer.from(d.buffer), raw.subarray(d.byteLength)]);
}
