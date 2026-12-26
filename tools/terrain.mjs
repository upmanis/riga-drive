// The real height of the ground, in metres above sea level (LAS-2000.5). Data: tools/fetch-terrain.mjs. Every height in the game is measured from sea level.
import { readFileSync } from 'node:fs'; import { inflateRawSync } from 'node:zlib';
const H = JSON.parse(readFileSync(new URL('../data/terrain.json', import.meta.url), 'utf8')), raw = inflateRawSync(readFileSync(new URL('../data/terrain.bin', import.meta.url)));
/** heights are stored as differences to what the three neighbours before suggest */
const read = (at, w, h) => { const d = new Int16Array(raw.buffer.slice(raw.byteOffset + at, raw.byteOffset + at + w * h * 2)), o = new Int16Array(w * h); for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) o[k] = d[k] + (i && j ? o[k - 1] + o[k - w] - o[k - w - 1] : i ? o[k - 1] : j ? o[k - w] : 0); return o; };
const at = (g, o) => (x, z) => { const u = Math.min(g.w - 1.001, Math.max(0, (x - g.x) / g.step)), v = Math.min(g.h - 1.001, Math.max(0, (z - g.z) / g.step)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * g.w + i; return ((o[k] * (1 - a) + o[k + 1] * a) * (1 - b) + (o[k + g.w] * (1 - a) + o[k + g.w + 1] * a) * b) / H.unit; };
const near = read(0, H.near.w, H.near.h), far = read(H.near.w * H.near.h * 2, H.far.w, H.far.h), sheet = k => read((H.near.w * H.near.h * (1 + k) + H.far.w * H.far.h) * 2, H.near.w, H.near.h), low = sheet(0), over = sheet(1), NONE = -32768;
/** One height per metre for the map and 32 m around it. This is the road surface; everything beside a road lies a kerb higher. */
export const NEAR = { ...H.near, data: near, unit: H.unit };
/** @type {(x: number, z: number) => number} */ export const groundT = at(H.near, near);
/** The same beyond the edge of the map, one height per 16 m. */ export const farT = at(H.far, far), FAR = H.far;
const some = o => (x, z) => { const g = H.near, u = Math.min(g.w - 1.001, Math.max(0, x - g.x)), v = Math.min(g.h - 1.001, Math.max(0, z - g.z)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * g.w + i; let s = 0, w = 0; for (const [q, f] of [[k, (1 - a) * (1 - b)], [k + 1, a * (1 - b)], [k + g.w, (1 - a) * b], [k + g.w + 1, a * b]]) if (o[q] !== NONE) { s += o[q] * f; w += f; } return w > .001 ? s / w / H.unit : undefined; };
/** Bridges of data/bridges.json. lowT: the ground or river bed under and up to 3 m beside a road bridge, whose deck is groundT; elsewhere undefined. overT: the deck of a railway bridge, whose groundT is the street below. */
export const lowT = some(low), overT = some(over); /** the same as numbers for the game, NONE where there is nothing */ export const LOW = { ...H.near, data: low, unit: H.unit, NONE };
/** Is this under the deck of a road bridge, or on it: the deck lies well above the ground? */ export const spans = (x, z) => { const l = lowT(x, z); return l !== undefined && groundT(x, z) - l > 1.5; };
/** Level of the canal and the ponds, by the key of their outline in readOsm. */ export const waterLevel = key => H.water[key] ?? 0;
/** What belongs in data/terrain.bin, unpacked, if the heights in NEAR are changed to these metres and all else stays; for tools/mend-ground.mjs. */
export function repack(metres) {
  const { w, h } = H.near,
    o = Int16Array.from(metres, v => Math.round(v * H.unit)),
    d = new Int16Array(w * h);
  for (let j = 0, k = 0; j < h; j++)
    for (let i = 0; i < w; i++, k++) d[k] = o[k] - (i && j ? o[k - 1] + o[k - w] - o[k - w - 1] : i ? o[k - 1] : j ? o[k - w] : 0);
  return Buffer.concat([Buffer.from(d.buffer), raw.subarray(d.byteLength)]);
}
