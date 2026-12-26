// What the steps of the city build have in common: the size of the map, which tile owns a point, the height of the ground, and packing geometry.
import { area, packV, M } from './geom.mjs'; import { PLACE as PL } from './places.mjs'; import { groundT } from './terrain.mjs';
export const X0 = PL.x0, Z0 = PL.z0, WX = PL.w, WZ = PL.h; // world window in metres; x east, z south
export const TILE = 256, RES = 4, NX = Math.ceil(WX / TILE), NZ = Math.ceil(WZ / TILE); // metres per tile, raster cells per metre, tiles east and south
export const KERB = .12;
export const clean = r => { let o = r.filter((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .15; }); return area(o) < 0 ? o.reverse() : o; };
const THERE = new Uint8Array(NX * NZ);
for (const [x, z, w, h] of PL.boxes) {
  if ([x - X0, z - Z0].some(v => v % TILE)) throw new Error('a box of the map in tools/places.mjs is not on the grid of tiles');
  for (let j = (z - Z0) / TILE; j < Math.ceil((z + h - Z0) / TILE); j++) for (let i = (x - X0) / TILE; i < Math.ceil((x + w - X0) / TILE); i++) THERE[j * NX + i] = 1;
}
/** Is this tile part of the map? The map need not be a rectangle, see tools/places.mjs. */
export const has = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && THERE[j * NX + i] === 1;
/** the map fills its whole window */ const FULL = THERE.every(v => v);
/** all tiles, row by row */
export const TILES = Array.from({ length: NX * NZ }, (_, k) => [k % NX, Math.floor(k / NX)]).filter(([i, j]) => has(i, j));
/** Does this tile touch the end of the map? */
export const atEnd = (i, j) => [-1, 0, 1].some(b => [-1, 0, 1].some(a => !has(i + a, j + b)));
const cellOf = (x, z) => [Math.floor((x - X0) / TILE), Math.floor((z - Z0) / TILE)];
/** Is a point on the map, at least m metres from its end? With m below zero: on it, or not further than that beside it. */
export const inside = (p, m = 0) => {
  if (!(p[0] > X0 + m && p[0] < X0 + WX - m && p[1] > Z0 + m && p[1] < Z0 + WZ - m)) return false;
  if (FULL) return true;
  const r = Math.abs(m), [i0, j0] = cellOf(p[0] - r, p[1] - r), [i1, j1] = cellOf(p[0] + r, p[1] + r);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (has(i, j) === m < 0) return m < 0;
  return m >= 0;
};
/** Reads a 0.5 m field between its cells. IX, IZ: where the field starts, in raster cells. Outside it the answer means nothing: a tile only asks near what it owns. */
export const sampler = (IX, IZ, FW, FH) => (f, x, z) => { const u = Math.min(WX * 2 - 1.001, Math.max(0, (x - X0) * 2 - .5)), v = Math.min(WZ * 2 - 1.001, Math.max(0, (z - Z0) * 2 - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = Math.min(FH - 2, Math.max(0, j - IZ / 2)) * FW + Math.min(FW - 2, Math.max(0, i - IX / 2)); return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + FW] * (1 - a) + f[k + FW + 1] * a) * b; };
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Height of the ground above sea level without and with the kerb; must match groundH in src/world.ts. */
export const heights = (samp, sRoad) => ({ smoothH: groundT, groundH: (x, z) => groundT(x, z) + (samp(sRoad, x, z) > 0 ? 0 : KERB) });
/** The tile that owns a point. Everything is built by exactly one tile; what lies outside the map belongs to the nearest one. */
export const ownerOf = (x, z) => {
  const [i, j] = cellOf(Math.min(X0 + WX - .01, Math.max(X0, x)), Math.min(Z0 + WZ - .01, Math.max(Z0, z)));
  return has(i, j) ? [i, j] : nearest(x, z);
};
/** metres from a point to the square of a tile */
export const toTile = (i, j, x, z) => Math.hypot(Math.max(X0 + i * TILE - x, 0, x - X0 - (i + 1) * TILE), Math.max(Z0 + j * TILE - z, 0, z - Z0 - (j + 1) * TILE));
function nearest(x, z) {
  let best = TILES[0], d = 1e9;
  for (const t of TILES) { const q = toTile(...t, x, z); if (q < d) { d = q; best = t; } }
  return best;
}
/** The point itself, or the nearest one on the map; e: how far inside. */
export const onMap = (x, z, e = .01) => {
  const [i, j] = ownerOf(x, z), ox = X0 + i * TILE, oz = Z0 + j * TILE;
  return [Math.min(Math.min(ox + TILE, X0 + WX) - e, Math.max(ox, x)), Math.min(Math.min(oz + TILE, Z0 + WZ) - e, Math.max(oz, z))];
};
/** metres from a point beside the map to its end, 0 on it */
export const beyond = (x, z) => { const [i, j] = ownerOf(x, z); return toTile(i, j, x, z); };
/** A number that depends only on what it is made from, so that a choice "by chance" is the same whichever tile asks. */
export const hash = (...a) => { let h = 2166136261; for (const c of a.join('/')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ h >>> 15) >>> 0; };
/** Moves a piece of geometry to its tile's own corner, groups the triangles by cells of T metres, the unit the game draws or skips, and packs the vertices. */
export function packWorld(mesh, [ox, oz], T) {
  const tiles = new Map(), v = mesh.v; for (let k = 0; k < v.length; k += 14) { v[k] -= ox; v[k + 2] -= oz; } for (let k = 0; k < mesh.i.length; k += 3) { const a = mesh.i[k] * 14, b = mesh.i[k + 1] * 14, c = mesh.i[k + 2] * 14; const x = (v[a] + v[b] + v[c]) / 3, z = (v[a + 2] + v[b + 2] + v[c + 2]) / 3, key = Math.floor(x / T) + ',' + Math.floor(z / T); let t = tiles.get(key); if (!t) tiles.set(key, t = []); t.push(mesh.i[k], mesh.i[k + 1], mesh.i[k + 2]); }
  const idx = new Uint32Array(mesh.i.length), out = []; let o = 0; for (const [key, t] of tiles) { let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const i of t) for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], v[i * 14 + j]); mx[j] = Math.max(mx[j], v[i * 14 + j]); } idx.set(t, o); out.push({ key, o, n: t.length, mn, mx }); o += t.length; }
  // positions to a millimetre: much smaller once packed
  const r = mesh.v; for (let k = 0; k < r.length; k += 14) { for (let j = 0; j < 3; j++) r[k + j] = Math.round(r[k + j] * 1024) / 1024; const q = r[k + 11] === M.SIGNTEX ? 4096 : 256; for (const j of [6, 7]) r[k + j] = Math.round(r[k + j] * q) / q; }
  return { v: packV(mesh), nv: mesh.n, i: idx, cells: out };
}
/** Shelf packing into a picture W wide, returns its height; every tile keeps a border of its own colour so that small mipmaps do not mix neighbours. */
export function shelve(tiles, W = 1024, pad = 4) { let x = 0, y = 0, h = 0; for (const t of [...tiles].sort((a, b) => b.h - a.h || b.w - a.w)) { if (x + t.w + 2 * pad > W) { x = 0; y += h; h = 0; } t.x = x + pad; t.y = y + pad; x += t.w + 2 * pad; h = Math.max(h, t.h + 2 * pad); } return y + h; }
