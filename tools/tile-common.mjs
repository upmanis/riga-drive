// What the three steps that build a tile have in common (steps/base.mjs, steps/houses.mjs, steps/tile.mjs): reading the job, and collecting what they build. Everything here
// concerns all three: a change in this file builds the ground and the houses of every tile again.
import { Mesh, inPoly } from './geom.mjs'; import { BRIDGES, bridgeOf } from './bridges.mjs'; import { readOsm } from './osm.mjs'; import { RES, WX, WZ, X0, Z0, ownerOf, sampler, ss } from './shared.mjs'; import { farT, groundT, spans, waterLevel } from './terrain.mjs';
/** Height of the land beyond the edge: the fine heights at the edge itself, the coarse ones from 30 m on. */
export const rimT = (x, z) => { const d = Math.max(X0 - x, x - X0 - WX, Z0 - z, z - Z0 - WZ), t = ss(6, 30, d); return groundT(x, z) * (1 - t) + farT(x, z) * t; };
/** job: { tile: [i, j] or null for the rim around the map, win: raster window [x, z, w, h] in cells, core: [x, z, w, h] in metres, osm } */
export function readJob(job) {
const { N, Wy, areas, roads, pts } = readOsm(job.osm);
const own = p => { if (!job.tile) return false; const [i, j] = ownerOf(p[0], p[1]); return i === job.tile[0] && j === job.tile[1]; }, midOf = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const [IX, IZ, GW, GH] = job.win, gx = x => (x - X0) * RES, gz = z => (z - Z0) * RES, FW = GW / 2, FH = GH / 2; // stored fields: 0.5 m, positive inside
const samp = sampler(IX, IZ, FW, FH);
const maskAt = (m, x, z) => { const i = (gx(x) | 0) - IX, j = (gz(z) | 0) - IZ; return i >= 0 && j >= 0 && i < GW && j < GH ? m[j * GW + i] : 0; };
const decks = areas.filter(a => bridgeOf(a.key) && !BRIDGES[bridgeOf(a.key)].rail).map(a => a.rings[0]), onDeck = t => t.bridge && t.bridge !== 'no';
/** Does this way of the map pass under a bridge here? What belongs to it is then on the lower level. */ const under = (w, x, z) => decks.length > 0 && !onDeck(w.tags) && spans(x, z);
const waters = areas.filter(a => a.tags.natural === 'water');
const waterAt = (x, z) => { let y; for (const a of waters) if (inPoly(a.rings[0], x, z) && !a.rings.slice(1).some(r => inPoly(r, x, z))) y = Math.max(y ?? -99, waterLevel(a.key)); return y; };
return { N, Wy, areas, roads, pts, own, midOf, IX, IZ, GW, GH, gx, gz, FW, FH, samp, maskAt, decks, onDeck, under, waters, waterAt };
}
/** What a step builds: geometry, placed models, colliders. from: the results of the steps before it, which come first. */
export function collect(...from) {
const mesh = new Mesh(), farMesh = new Mesh(); // world geometry, and what is added to its simple version
const insts = {}; let lift = 0; const put = (kind, x, y, z, yaw, s = [1, 1, 1], tint = [1, 1, 1], seed = 0) => (insts[kind] ||= []).push({ x, y: y + lift, z, yaw, s, tint, seed });
/** Everything fn builds, with heights measured from its own floor, ends up at height y. */
const raise = (y, fn) => { const parts = [mesh, farMesh].map(m => [m, m.v.length]), was = lift; lift = y; const out = fn(); for (const [m, n0] of parts) for (let i = n0 + 1; i < m.v.length; i += 14) m.v[i] += y; lift = was; return out; };
const segs = [], circles = [], segK = [], cirK = []; const kind = (l, k) => l === segs ? segK[segs.length / 4 - 1] = k : cirK[circles.length / 3 - 1] = k; // colliders, and what they are made of for the collision sounds: 0 stone, 1 metal, 2 wood, 3 hedge
const addSeg = (a, b) => segs.push(a[0], a[1], b[0], b[1]);
for (const o of from) {
  for (const [to, m] of [[mesh, o.mesh], [farMesh, o.far]]) if (m) { const n = to.n; for (const x of m.v) to.v.push(x); for (const i of m.i) to.i.push(n + i); }
  for (const [k, l] of Object.entries(o.insts ?? {})) (insts[k] ||= []).push(...l);
  const s = segs.length / 4, c = circles.length / 3; for (const x of o.segs ?? []) segs.push(x); for (const x of o.circles ?? []) circles.push(x); o.segK?.forEach((k, i) => { if (k !== null) segK[s + i] = k; }); o.cirK?.forEach((k, i) => { if (k !== null) cirK[c + i] = k; });
}
return { mesh, farMesh, insts, put, raise, segs, circles, segK, cirK, kind, addSeg };
}
/** geometry as plain numbers, for the cache; not rounded, so that it makes no difference in which step something was built */
export const plainMesh = m => ({ v: new Float64Array(m.v), i: new Uint32Array(m.i) });
/** The triangles of the ground near a tile by square, so that markings can be laid exactly on it: lay, and layLow for those under bridges. ground: { tris, how } from tools/tile-ground.mjs. */
export function layOf({ tris, how }) {
  const lay = new Map(), layLow = new Map(), add = (to, q, P) => { let l = to.get(q); if (!l) to.set(q, l = []); l.push(P); };
  for (let t = 0; t < how.length; t++) { const o = t * 9, P = [0, 3, 6].map(k => [tris[o + k], tris[o + k + 1], tris[o + k + 2]]), xs = P.map(p => p[0]), zs = P.map(p => p[2]);
    if (how[t]) add(how[t] === 2 ? layLow : lay, Math.floor((xs[0] + xs[1] + xs[2]) / 24) * 4096 + Math.floor((zs[0] + zs[1] + zs[2]) / 24), P); // small ones, by their middle
    else for (let i = Math.floor(Math.min(...xs) / 8); i <= Math.floor(Math.max(...xs) / 8); i++) for (let j = Math.floor(Math.min(...zs) / 8); j <= Math.floor(Math.max(...zs) / 8); j++) add(lay, i * 4096 + j, P); }
  return { lay, layLow };
}
