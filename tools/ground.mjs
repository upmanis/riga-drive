// The ground and the colliders of a few tiles, read as if they were one piece. Asking beyond the tiles that were loaded is an error, not a guess.
import { NX, NZ, RES, TILE, WX, WZ, X0, Z0, has, heights, onMap, ownerOf } from './shared.mjs';
export const ROAD = 0, WATER = 1, BUILDING = 2, /** the road under a bridge */ LOW_ROAD = 3;
export const tileAt = ownerOf;
/** tiles: Map of 'i,j' → the part `ground` of step tile */
export function groundOf(tiles) {
  const grid = Array.from({ length: NX * NZ }), S = TILE * 2, Q = TILE * RES, at = (a, b) => { const t = grid[b * NX + a]; if (!t) throw new Error(`the ground of tile ${a},${b} was not loaded`); return t; }; for (const [k, t] of tiles) { const [i, j] = k.split(',').map(Number); grid[j * NX + i] = t; }
  /** half-metre cell u, v of the map */ const cell = (n, u, v) => { let a = u / S | 0, b = v / S | 0; if (!has(a, b)) { const p = onMap(X0 + (u + .5) / 2, Z0 + (v + .5) / 2, .25); u = (p[0] - X0) * 2 | 0; v = (p[1] - Z0) * 2 | 0; a = u / S | 0; b = v / S | 0; } const t = at(a, b); return !t.exact[n] ? -46 : t.exact[n][(v - b * S) * t.core[2] * 2 + u - a * S]; };
  const samp = (n, x, z) => { const u = Math.min(WX * 2 - 1.001, Math.max(0, (x - X0) * 2 - .5)), v = Math.min(WZ * 2 - 1.001, Math.max(0, (z - Z0) * 2 - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j; return (cell(n, i, j) * (1 - a) + cell(n, i + 1, j) * a) * (1 - b) + (cell(n, i, j + 1) * (1 - a) + cell(n, i + 1, j + 1) * a) * b; };
  /** is there a building */ const built = (x, z) => { const u = (x - X0) * RES | 0, v = (z - Z0) * RES | 0; if (u < 0 || v < 0 || u >= WX * RES || v >= WZ * RES) return 0; const a = u / Q | 0, b = v / Q | 0; if (!has(a, b)) return 0; const t = at(a, b); return t.mBld[(v - b * Q) * t.core[2] * RES + u - a * Q]; };
  /** as the game sees it, metres inside: 0 road, 1 grass, 2 water, 3 cobbles; 4: is there a building */ const field = (c, x, z) => { const u = Math.floor((x - X0) * 2), v = Math.floor((z - Z0) * 2); if (u < 0 || v < 0 || u >= WX * 2 || v >= WZ * 2) return -4; const a = u / S | 0, b = v / S | 0; if (!has(a, b)) return -4; const t = at(a, b); return t.fields[((v - b * S) * t.core[2] * 2 + u - a * S) * 5 + c] * 4 / 127; };
  return { samp, built, field, ...heights(samp, ROAD) };
}
/** Walls and posts, without those that only count under a bridge, or with low without those that only count on it. tiles: Map of 'i,j' → the part `near` of step solid. near(x, z): what is within 4 m, [x0, z0, x1, z1] or [x, z, radius]. */
export function solidsOf(tiles, low = false) {
  const skip = low ? 1 : 2;
  const C = 4, grids = new Map(), key = (x, z) => Math.floor(x / C) * 65536 + Math.floor(z / C);
  const gridOf = k => { let g = grids.get(k); if (g) return g; const t = tiles.get(k); if (!t) throw new Error(`the colliders of tile ${k} were not loaded`); grids.set(k, g = new Map()); const add = (q, s) => { const l = g.get(q); if (l) l.push(s); else g.set(q, [s]); };
    for (let i = 0; i < t.segs.length; i += 4) { if (t.segL?.[i / 4] === skip) continue; const s = t.segs.subarray(i, i + 4), dx = s[2] - s[0], dz = s[3] - s[1], L = Math.hypot(dx, dz), seen = new Set([key(s[2], s[3])]); for (let q = 0; q <= L; q++) seen.add(key(s[0] + dx * q / (L || 1), s[1] + dz * q / (L || 1))); for (const q of seen) add(q, s); }
    for (let i = 0; i < t.circles.length; i += 3) { if (t.cirL?.[i / 3] === skip) continue; const s = t.circles.subarray(i, i + 3), [x, z, r] = s; for (let a = Math.floor((x - r) / C); a <= (x + r) / C; a++) for (let b = Math.floor((z - r) / C); b <= (z + r) / C; b++) add(a * 65536 + b, s); } return g; };
  function* near(x, z) { const g = gridOf(tileAt(x, z).join()); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) yield* g.get(key(x + a * C, z + b * C)) ?? []; }
  const toWall = (s, x, z) => { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(s[0] + dx * t - x, s[1] + dz * t - z); };
  return { /** distance to the nearest wall, up to 3 m */ wall: (x, z) => { let d = 3; for (const s of near(x, z)) if (s.length === 4) d = Math.min(d, toWall(s, x, z)); return d; },
    /** is anything solid closer than r metres, at most 3 */ touches: (x, z, r) => { for (const s of near(x, z)) if ((s.length === 4 ? toWall(s, x, z) : Math.hypot(x - s[0], z - s[1]) - s[2]) < r) return true; return false; } };
}
