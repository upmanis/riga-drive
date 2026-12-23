// The paths people walk on, from the OpenStreetMap extract, checked against the walls and kerbs of the city: a step of joinCity in build-city.mjs. tools/streets.mjs cuts the result by tile.
// Coordinates are decimetres in the game's own axes (x east, z south).
import { readFileSync } from 'node:fs';
import { PLACE as P } from './places.mjs'; import { inPoly } from './geom.mjs';
/** F: the ground, four classes at two points per metre, FW x FH points. segs: every wall as x0, z0, x1, z1. Returns the points, and the stretches between them as [from, to, half width, 1 = crosses a road + 2 x how busy] */
export function walkPaths({ F, FW, FH, segs, log }) {
/** metres inside a ground class: 0 road, 1 grass, 2 water */
const field = (c, x, z) => { const i = Math.floor((x - P.x0) * 2), j = Math.floor((z - P.z0) * 2); return i < 0 || j < 0 || i >= FW || j >= FH ? -4 : F[(j * FW + i) * 4 + c] * 4 / 127; };
const CELL = 4, key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL), grid = new Map();
for (let i = 0; i < segs.length / 4; i++) { const [a, c, d, e] = segs.slice(i * 4, i * 4 + 4), L = Math.hypot(d - a, e - c), seen = new Set(); for (let s = 0; s <= L; s += 1) seen.add(key(a + (d - a) * s / (L || 1), c + (e - c) * s / (L || 1))); seen.add(key(d, e)); for (const k of seen) { let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i); } }
/** distance to the nearest wall, up to 3 m */
const wall = (x, z) => { let best = 9; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (const i of grid.get(key(x + a * CELL, z + c * CELL)) ?? []) { const o = i * 4, dx = segs[o + 2] - segs[o], dz = segs[o + 3] - segs[o + 1], t = Math.max(0, Math.min(1, ((x - segs[o]) * dx + (z - segs[o + 1]) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(segs[o] + dx * t - x, segs[o + 1] + dz * t - z)); } return Math.min(best, 3); };

const KX = 111320 * Math.cos(P.lat * Math.PI / 180), KZ = 111132, N = new Map(), W = new Map(), R = [];
for (const e of JSON.parse(readFileSync(new URL('../data/' + P.osm, import.meta.url))).elements) if (e.type === 'node') N.set(e.id, [(e.lon - P.lon) * KX, -(e.lat - P.lat) * KZ]); else if (e.type === 'way') W.set(e.id, { tags: e.tags || W.get(e.id)?.tags || {}, nodes: e.nodes }); else R.push(e);
const pts = w => w.nodes.map(i => N.get(i)).filter(Boolean), closed = w => w.nodes.length > 3 && w.nodes[0] === w.nodes.at(-1);
const solid = t => t.building && !['roof', 'no'].includes(t.building), houses = []; for (const w of W.values()) if (closed(w) && solid(w.tags)) houses.push(pts(w)); for (const r of R) if (solid(r.tags || {})) for (const m of r.members) if (m.role === 'outer' && W.has(m.ref) && closed(W.get(m.ref))) houses.push(pts(W.get(m.ref)));
const hg = new Map(); for (const h of houses) { const xs = h.map(p => p[0]), zs = h.map(p => p[1]); for (let i = Math.floor(Math.min(...xs) / 32); i <= Math.max(...xs) / 32; i++) for (let j = Math.floor(Math.min(...zs) / 32); j <= Math.max(...zs) / 32; j++) { const k = i * 4096 + j; if (!hg.has(k)) hg.set(k, []); hg.get(k).push(h); } }
const indoors = (x, z) => (hg.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32)) ?? []).some(h => inPoly(h, x, z));

const nodes = [], close = new Map(), spot = (x, z) => Math.floor(x / 16) * 4096 + Math.floor(z / 16), ids = new Map(), edges = new Map(); const node = (p, id) => { if (id !== undefined && ids.has(id)) return ids.get(id); const n = nodes.push(p) - 1, k = spot(...p); let l = close.get(k); if (!l) close.set(k, l = []); l.push(n); if (id !== undefined) ids.set(id, n); return n; };
const M = 7, within = p => p[0] > P.x0 + M && p[0] < P.x0 + P.w - M && p[1] > P.z0 + M && p[1] < P.z0 + P.h - M, stats = { blocked: 0, crossing: 0, length: 0 };
/** Joins two points if people can walk between them. busy: 0 park path, 1 pavement, 2 shopping street or square. */
function join(a, c, busy, onRoad = false) {
  if (a === c) return false; const p = nodes[a], q = nodes[c], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < .05 || !within(p) || !within(q)) return false; let half = 2.5, road = 0, n = 0, deep = 0;
  for (let s = 0; s <= L; s += .4) { const x = p[0] + (q[0] - p[0]) * s / L, z = p[1] + (q[1] - p[1]) * s / L, r = field(0, x, z), w = wall(x, z); n++; if (w < .3 || field(2, x, z) > -.4 || indoors(x, z)) { stats.blocked += L; return false; } if (r > .1) { road++; deep = Math.max(deep, r); } else half = Math.min(half, Math.max(.1, -r - .15)); half = Math.min(half, Math.max(.1, w - .45)); }
  const cross = !onRoad && road / n > .12 && deep > .4; if (cross) { stats.crossing += L; half = Math.max(half, 1.2); } stats.length += L; const k = a < c ? a * 2 ** 25 + c : c * 2 ** 25 + a; if (!edges.has(k)) edges.set(k, [a, c, Math.round(half * 10), (cross ? 1 : 0) + busy * 2]); return true;
}
/** the nearest point within r metres, at most 16 */
const near = (p, r, not = new Set()) => { let best = -1, d = r; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const i of close.get(spot(p[0] + a * 16, p[1] + b * 16)) ?? []) { const q = nodes[i], e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d && !not.has(i)) { d = e; best = i; } } return best; };
const areas = [], lanes = [];
for (const w of W.values()) { const t = w.tags, h = t.highway; if (!h || t.tunnel || t.indoor || t.access === 'private' || t.level && +t.level < 0) continue;
  if (closed(w) && (t.area === 'yes' || h === 'pedestrian')) { areas.push(w); continue; }
  if (['footway', 'pedestrian', 'path', 'living_street', 'steps'].includes(h)) { const busy = h === 'pedestrian' || h === 'living_street' ? 2 : t.footway === 'sidewalk' || t.footway === 'crossing' ? 1 : 0; for (let i = 0; i + 1 < w.nodes.length; i++) if (N.has(w.nodes[i]) && N.has(w.nodes[i + 1])) join(node(N.get(w.nodes[i]), w.nodes[i]), node(N.get(w.nodes[i + 1]), w.nodes[i + 1]), busy); }
  else if (['residential', 'tertiary', 'unclassified'].includes(h) && !['separate', 'no', 'none'].includes(t.sidewalk ?? t['sidewalk:both'] ?? '')) lanes.push(w); }
// squares: a web of points inside, because the map only draws their outline
for (const w of areas) { const o = pts(w).slice(0, -1), xs = o.map(p => p[0]), zs = o.map(p => p[1]), S = 5, at = new Map(); for (let x = Math.ceil(Math.min(...xs) / S) * S; x < Math.max(...xs); x += S) for (let z = Math.ceil(Math.min(...zs) / S) * S; z < Math.max(...zs); z += S) if (within([x, z]) && inPoly(o, x, z) && wall(x, z) > 1 && !indoors(x, z) && field(0, x, z) < -.4) at.set(x + ',' + z, node([x, z]));
  for (const [k, a] of at) { const [x, z] = k.split(',').map(Number); for (const [i, j] of [[S, 0], [0, S], [S, S], [S, -S]]) { const c = at.get((x + i) + ',' + (z + j)); if (c !== undefined) join(a, c, 2); } }
  for (const id of w.nodes) if (ids.has(id)) { const p = N.get(id); for (const [, a] of [...at].map(([, a]) => [Math.hypot(nodes[a][0] - p[0], nodes[a][1] - p[1]), a]).sort((q, r) => q[0] - r[0]).slice(0, 4)) if (join(ids.get(id), a, 2)) break; } }
// streets whose pavements are not drawn on the map: follow the kerb on both sides, then tie the ends to what is near
for (const w of lanes) { const l = pts(w); for (const side of [-1, 1]) { const chain = []; let prev = -1; for (let i = 0; i + 1 < l.length; i++) { const [p, q] = [l[i], l[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / L * side, nz = (q[0] - p[0]) / L * side; for (let s = 2; s < L; s += 4) { const x = p[0] + (q[0] - p[0]) * s / L, z = p[1] + (q[1] - p[1]) * s / L; let d = 1; while (d < 13 && field(0, x + nx * d, z + nz * d) > -.9) d += .2; const c = [x + nx * d, z + nz * d]; if (d >= 13 || !within(c) || wall(...c) < .4 || indoors(...c)) { prev = -1; continue; } const k = node(c); if (prev >= 0 && Math.hypot(nodes[prev][0] - c[0], nodes[prev][1] - c[1]) < 9) join(prev, k, 1); chain.push(k); prev = k; } }
  if (chain.length > 1) for (const e of [chain[0], chain.at(-1)]) { const o = near(nodes[e], 16, new Set(chain)); if (o >= 0) join(e, o, 1); } } }
// keep what hangs together
const up = nodes.map((_, i) => i), root = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }; for (const [a, c] of edges.values()) up[root(a)] = root(c); const size = new Map(), len = ([a, c]) => Math.hypot(nodes[a][0] - nodes[c][0], nodes[a][1] - nodes[c][1]); for (const e of edges.values()) size.set(root(e[0]), (size.get(root(e[0])) ?? 0) + len(e));
const keep = [...edges.values()].filter(e => size.get(root(e[0])) > 150), index = new Map(), out = { p: [], e: [] }, num = a => { if (!index.has(a)) { index.set(a, index.size); out.p.push(Math.round(nodes[a][0] * 10), Math.round(nodes[a][1] * 10)); } return index.get(a); }; for (const [a, c, half, f] of keep) out.e.push(num(a), num(c), half, f);
log('paths for people', index.size, 'points', keep.length, 'stretches', Math.round(keep.reduce((q, e) => q + len(e), 0)), 'm; crossings', Math.round(stats.crossing), 'm; left out behind walls', Math.round(stats.blocked), 'm; parts', [...size.values()].filter(v => v > 150).map(Math.round).sort((a, c) => c - a).join(' '));
return out;
}
