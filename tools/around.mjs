// The land around the map, coarser and coarser, so the horizon is never empty. It follows the end of the map whatever shape that has.
import { TILE, TILES, WX, WZ, X0, Z0, atEnd, beyond, has, toTile } from './shared.mjs';

const ROOT = 1024 /* the largest squares */,
  REACH = 7168; /* metres of land around the window of the map */
/** how large a square may be this far from the end of the map */
const largest = d => (d < 16 ? 4 : d < 48 ? 8 : d < 336 ? 16 : d < 600 ? 64 : d < 1500 ? 256 : ROOT);
const EDGE = TILES.filter(t => atEnd(...t)).map(([i, j]) => [X0 + i * TILE, Z0 + j * TILE]);
const on = (x, z) => has(Math.floor((x - X0) / TILE), Math.floor((z - Z0) / TILE));

/** metres from a square to the map, 0 where they overlap */
function away(x, z, s) {
  let d = 1e9;
  for (const [a, b] of EDGE) d = Math.min(d, Math.hypot(Math.max(a - x - s, 0, x - a - TILE), Math.max(b - z - s, 0, z - b - TILE)));
  return d;
}

/** The squares [x, z, size] around the map: small ones along its end, large ones far out. */
export function squares() {
  const out = [];
  const cut = (x, z, s) => {
    if (s <= TILE && on(x + s / 2, z + s / 2)) return;
    if (s <= Math.max(4, largest(away(x, z, s)))) {
      out.push([x, z, s]);
      return;
    }
    const h = s / 2;
    for (const [a, b] of [[0, 0], [h, 0], [0, h], [h, h]]) cut(x + a, z + b, h);
  };
  for (let z = Z0 - REACH; z < Z0 + WZ + REACH; z += ROOT) for (let x = X0 - REACH; x < X0 + WX + REACH; x += ROOT) cut(x, z, ROOT);
  return out;
}

/** The end of the map in pieces of one tile: { a, b: its corners, n: the direction out }. */
export function ends() {
  const out = [];
  for (const [i, j] of TILES) {
    const x = X0 + i * TILE, z = Z0 + j * TILE, X = Math.min(x + TILE, X0 + WX), Z = Math.min(z + TILE, Z0 + WZ);
    if (!has(i, j - 1)) out.push({ a: [x, z], b: [X, z], n: [0, -1] });
    if (!has(i, j + 1)) out.push({ a: [x, Z], b: [X, Z], n: [0, 1] });
    if (!has(i - 1, j)) out.push({ a: [x, z], b: [x, Z], n: [-1, 0] });
    if (!has(i + 1, j)) out.push({ a: [X, z], b: [X, Z], n: [1, 0] });
  }
  return out;
}

/** Builds the land. vert(x, z) → number of a vertex on the ground, tri(a, b, c), water(points, middle): a sheet over a square, if there is water, wall(a, b): closes the gap below the end of the map. */
export function landAround({ vert, tri, water, wall }) {
  const all = squares(), ids = new Map(), corners = new Set(), key = (x, z) => x * 65536 + z;
  for (const [x, z, s] of all) for (const [a, b] of [[0, 0], [s, 0], [s, s], [0, s]]) corners.add(key(x + a, z + b));
  const at = ([x, z]) => {
    const k = key(x, z);
    let v = ids.get(k);
    if (v === undefined) ids.set(k, (v = vert(x, z)));
    return v;
  };
  /** the points on one side: also the corners of smaller squares next door, so that no gap opens */
  const side = (p, q, out) => {
    const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 4 && corners.has(key(...m))) {
      side(p, m, out);
      side(m, q, out);
    } else out.push(p);
    return out;
  };
  for (const [x, z, s] of all) {
    const c = [[x, z], [x + s, z], [x + s, z + s], [x, z + s]], mid = [x + s / 2, z + s / 2], ring = [];
    c.forEach((p, k) => side(p, c[(k + 1) % 4], ring));
    if (ring.length === 4) {
      const [a, b, d, e] = c.map(at);
      tri(a, d, b);
      tri(a, e, d);
    } else ring.forEach((p, k) => tri(at(mid), at(ring[(k + 1) % ring.length]), at(p)));
    water(c, mid);
  }
  for (const { a, b } of ends()) wall(a, b);
}

/** Is this at least m metres outside the map? */
export const clearOf = (x, z, m) => beyond(x, z) >= m && !TILES.some(t => toTile(...t, x, z) < m);
