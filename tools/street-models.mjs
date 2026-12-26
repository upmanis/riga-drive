// Models of the small things in the street and of parked cars. Where they stand: tools/street-objects.mjs.
import { signsLike } from './drawn.mjs'; import { createHash } from 'node:crypto'; import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'; import { deserialize, serialize } from 'node:v8';
import { Mesh, M, add, cross } from './geom.mjs'; import { Soup } from './traffic/kit.mjs'; import { CARS } from './traffic/index.mjs';
import { placed, standing } from './traffic/axles.mjs';
const STEEL = [.33, .34, .35], DARK = [.03, .032, .034], RUBBER = [.02, .02, .021];
/** litter bin on a foot, open under a small roof */
export function binMesh(lod = 0) { const m = new Mesh(), n = lod ? 8 : 18, C = [.045, .06, .052];
  m.lathe([0, 0, 0], [[.13, 0], [.13, .03], [.04, .05], [.04, .16]], n, DARK, M.METAL); m.lathe([0, 0, 0], [[0, .16], [.19, .16], [.215, .2], [.225, .78], [.24, .79], [.24, .82], [.205, .82], [.2, .62], [0, .62]], n, C, M.METAL);
  m.lathe([0, 0, 0], [[.236, 1.0], [.243, 1.02], [.2, 1.07], [0, 1.1]], n, C, M.METAL); m.lathe([0, 0, 0], [[0, 1.0], [.236, 1.0]], n, DARK, M.METAL); for (let k = 0; k < 3; k++) { const a = k * 2.094, x = Math.cos(a) * .215, z = Math.sin(a) * .215; m.tube([x, .8, z], [x, 1.01, z], .012, .012, lod ? 3 : 6, C, M.METAL); }
  if (!lod) for (const y of [.3, .7]) m.lathe([0, 0, 0], [[.226, y], [.232, y + .008], [.226, y + .016]], n, STEEL, M.METAL); return m; }
/** round steel stand that two bicycles lean on; it runs along z */
export function standMesh(lod = 0) { const m = new Mesh(), n = lod ? 4 : 8, r = .024, P = [[-.36, 0], [-.36, .62], [-.33, .72], [-.25, .79], [.25, .79], [.33, .72], [.36, .62], [.36, 0]]; for (let k = 0; k + 1 < P.length; k++) m.tube([0, P[k][1], P[k][0]], [0, P[k + 1][1], P[k + 1][0]], r, r, n, STEEL, M.METAL); if (!lod) for (const z of [-.36, .36]) m.lathe([0, 0, z], [[.055, 0], [.055, .008], [.025, .01]], 10, STEEL, M.METAL); return m; }
export function bollardMesh(lod = 0) { const m = new Mesh(), n = lod ? 6 : 14; m.lathe([0, 0, 0], [[.075, 0], [.075, .06], [.055, .08], [.052, .78], [.066, .8], [.066, .83], [.05, .86], [.045, .92], [.02, .955], [0, .96]], n, [.028, .03, .032], M.METAL); if (!lod) m.lathe([0, 0, 0], [[.0535, .66], [.0545, .665], [.0545, .72], [.0535, .725]], n, [.62, .62, .6], M.METAL); return m; }
export { bikeMesh } from './traffic/bicycles.mjs';

// ---------- parked cars: the cars in traffic with their wheels on, much lighter ----------
/** A mesh with at most `goal` triangles: edges collapse, the ones that change the shape least first (quadric error). Borders between colours are held by planes of their own, so lamps, windows and panels keep their outline. Textured plates pass through unchanged. */
function lighter(m, goal, deg) {
  const out = new Mesh(), S = new Soup(), at = new Map(), P = [], T = [], of = [], kinds = new Map(), mats = [];
  for (let k = 0; k < m.i.length; k += 3) { const o = m.i[k] * 14; if (m.v[o + 11] === M.SIGNTEX) { out.tri(...[0, 1, 2].map(j => { const q = m.i[k + j] * 14; for (let a = 0; a < 14; a++) out.v.push(m.v[q + a]); return out.n - 1; })); continue; }
    const t = [0, 1, 2].map(j => { const q = m.i[k + j] * 14, id = [0, 1, 2].map(a => Math.round(m.v[q + a] * 1000)).join(); let i = at.get(id); if (i === undefined) { at.set(id, i = P.length / 3); P.push(m.v[q], m.v[q + 1], m.v[q + 2]); } return i; }); if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
    const key = m.v.slice(o + 8, o + 14).map(q => q.toFixed(3)).join(); let g = kinds.get(key); if (g === undefined) { kinds.set(key, g = mats.length); mats.push([m.v[o + 11], m.v.slice(o + 8, o + 11), m.v.slice(o + 12, o + 14)]); } T.push(...t); of.push(g); }
  const n = P.length / 3, nt = of.length, Q = new Float64Array(n * 10), dead = new Uint8Array(nt), gone = new Int32Array(n).fill(-1), near = Array.from({ length: n }, () => []), edges = new Map();
  const nor = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  const plane = (v, x, y, z, w) => { const l = Math.hypot(x, y, z); if (l < 1e-12) return; x /= l; y /= l; z /= l; const o = v[0] * 3, d = -(x * P[o] + y * P[o + 1] + z * P[o + 2]), q = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d]; for (const i of v) for (let k = 0; k < 10; k++) Q[i * 10 + k] += q[k] * w; };
  for (let t = 0; t < nt; t++) { const v = T.slice(t * 3, t * 3 + 3), N = nor(...v); plane(v, ...N, Math.hypot(...N) / 2 + 1e-7); v.forEach((a, j) => { near[a].push(t); const b = v[(j + 1) % 3], k = Math.min(a, b) * n + Math.max(a, b), e = edges.get(k); if (e) e.push(t); else edges.set(k, [t]); }); }
  for (const [k, l] of edges) if (l.length !== 2 || of[l[0]] !== of[l[1]]) { const a = Math.floor(k / n), b = k % n, e = [0, 1, 2].map(j => P[b * 3 + j] - P[a * 3 + j]), L = e[0] ** 2 + e[1] ** 2 + e[2] ** 2; for (const t of l.slice(0, 2)) plane([a, b], ...cross(e, nor(...T.slice(t * 3, t * 3 + 3))), L * 2); }
  const cost = (a, b, x, y, z) => { let s = 0; for (const o of [a * 10, b * 10]) s += Q[o] * x * x + 2 * Q[o + 1] * x * y + 2 * Q[o + 2] * x * z + 2 * Q[o + 3] * x + Q[o + 4] * y * y + 2 * Q[o + 5] * y * z + 2 * Q[o + 6] * y + Q[o + 7] * z * z + 2 * Q[o + 8] * z + Q[o + 9]; return Math.abs(s); };
  const best = (a, b) => { let c = 1e9, w = null; for (const h of [0, 1, .5]) { const p = [0, 1, 2].map(j => P[a * 3 + j] + (P[b * 3 + j] - P[a * 3 + j]) * h), q = cost(a, b, ...p); if (q < c * .95) { c = q; w = p; } } return [c + 1e-9 * Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]), w]; };
  const heap = [], stamp = new Int32Array(n), up = e => { let i = heap.push(e) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; }, pop = () => { const r = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return r; };
  const ask = (a, b) => { const [c, w] = best(a, b); up([c, a, b, stamp[a], stamp[b], w]); }; for (const k of edges.keys()) ask(Math.floor(k / n), k % n);
  const turns = (v, w, p) => { for (const t of near[v]) { if (dead[t]) continue; const i = T.slice(t * 3, t * 3 + 3); if (i.includes(w)) continue; const a = nor(...i), o = P.slice(v * 3, v * 3 + 3); P[v * 3] = p[0]; P[v * 3 + 1] = p[1]; P[v * 3 + 2] = p[2]; const b = nor(...i); P[v * 3] = o[0]; P[v * 3 + 1] = o[1]; P[v * 3 + 2] = o[2]; if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < .2 * Math.hypot(...a) * Math.hypot(...b)) return true; } return false; };
  let left = nt; while (left > goal && heap.length) { const [, a, b, sa, sb, p] = pop(); if (gone[a] >= 0 || gone[b] >= 0 || stamp[a] !== sa || stamp[b] !== sb || turns(a, b, p) || turns(b, a, p)) continue;
    for (let j = 0; j < 3; j++) P[a * 3 + j] = p[j]; for (let k = 0; k < 10; k++) Q[a * 10 + k] += Q[b * 10 + k]; gone[b] = a; stamp[a]++; const keep = near[a].filter(t => !dead[t]), next = new Set();
    for (const t of near[b]) { if (dead[t]) continue; const o = t * 3; if (T[o] === a || T[o + 1] === a || T[o + 2] === a) { dead[t] = 1; left--; continue; } for (let k = 0; k < 3; k++) if (T[o + k] === b) T[o + k] = a; keep.push(t); }
    near[a] = keep.filter(t => !dead[t]); near[b] = []; for (const t of near[a]) for (let k = 0; k < 3; k++) if (T[t * 3 + k] !== a) next.add(T[t * 3 + k]); for (const q of next) ask(a, q); }
  const pt = i => P.slice(i * 3, i * 3 + 3); for (let t = 0; t < nt; t++) if (!dead[t]) S.tri(pt(T[t * 3]), pt(T[t * 3 + 1]), pt(T[t * 3 + 2]), mats[of[t]]); const b = out.v.length; S.into(out, deg); for (let k = b; k < out.v.length; k += 14) out.v[k + 6] = out.v[k + 7] = 0; /* nothing on them has a texture, and zeros pack to nothing */ return out; }
/** Only what can be seen from outside, looked at from all round at 5 mm per point: the rest would show through once the surface gets coarser. */
function shell(m) {
  const nt = m.i.length / 3, seen = new Uint8Array(nt), W = 1500, zb = new Float32Array(W * W), id = new Int32Array(W * W), X = new Float32Array(m.n), Y = new Float32Array(m.n), Z = new Float32Array(m.n);
  for (const [n, el] of [[12, .08], [12, .5], [8, 1.0], [1, 1.55]]) for (let q = 0; q < n; q++) { const a = (q + .5) / n * 2 * Math.PI, c = Math.cos(el), f = [Math.sin(a) * c, Math.sin(el), Math.cos(a) * c], r = [Math.cos(a), 0, -Math.sin(a)], u = cross(f, r); zb.fill(-1e9); id.fill(-1);
    for (let k = 0; k < m.n; k++) { const o = k * 14, p = [m.v[o], m.v[o + 1] - .7, m.v[o + 2]]; X[k] = W / 2 + (p[0] * r[0] + p[2] * r[2]) * 200; Y[k] = W / 2 + (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) * 200; Z[k] = p[0] * f[0] + p[1] * f[1] + p[2] * f[2]; }
    for (let t = 0; t < nt; t++) { const [i, j, k] = [m.i[t * 3], m.i[t * 3 + 1], m.i[t * 3 + 2]], ar = (X[j] - X[i]) * (Y[k] - Y[i]) - (Y[j] - Y[i]) * (X[k] - X[i]); if (ar < 1e-3) continue;
      for (let y = Math.max(0, Math.ceil(Math.min(Y[i], Y[j], Y[k]))), y1 = Math.min(W - 1, Math.max(Y[i], Y[j], Y[k])); y <= y1; y++) for (let x = Math.max(0, Math.ceil(Math.min(X[i], X[j], X[k]))), x1 = Math.min(W - 1, Math.max(X[i], X[j], X[k])); x <= x1; x++) { const b = ((x - X[i]) * (Y[k] - Y[i]) - (y - Y[i]) * (X[k] - X[i])) / ar, c = ((X[j] - X[i]) * (y - Y[i]) - (Y[j] - Y[i]) * (x - X[i])) / ar; if (b < 0 || c < 0 || b + c > 1) continue; const z = Z[i] + (Z[j] - Z[i]) * b + (Z[k] - Z[i]) * c, o = y * W + x; if (z > zb[o]) { zb[o] = z; id[o] = t; } } }
    for (const t of id) if (t >= 0) seen[t] = 1; }
  const o = new Mesh(); o.v = m.v.slice(); o.i = m.i.filter((_, k) => seen[k / 3 | 0]); return o; }
const join = (m, q, put) => { const b = m.n; for (let k = 0; k < q.v.length; k += 14) { const v = q.v.slice(k, k + 14); m.v.push(...put(v.slice(0, 3)), ...put(v.slice(3, 6), 0), ...v.slice(6)); } for (const i of q.i) m.i.push(i + b); };
/** wheel for a car further away: tyre and a rim with dark gaps, its outer side at +x as in tools/traffic/ */
function plainWheel(R, n) { const m = new Mesh(), w = .1, r = R * .7, at = (k, q, x) => [x, Math.sin(k / n * 6.283) * q, Math.cos(k / n * 6.283) * q]; for (let k = 0; k < n; k++) { m.quad(at(k, R, -w), at(k, R, w), at(k + 1, R, w), at(k + 1, R, -w), 0, [.022, .022, .024], M.RUBBER); m.quad(at(k, R, w), at(k, r, w), at(k + 1, r, w), at(k + 1, R, w), 0, [.022, .022, .024], M.RUBBER); const c = m.n; for (const p of [[w - .02, 0, 0], at(k + 1, r, w), at(k, r, w)]) m.vert(p, [1, 0, 0], [0, 0], k % 2 ? [.03, .03, .032] : [.3, .31, .32], k % 2 ? M.RUBBER : M.METAL); m.tri(c, c + 1, c + 2); } return m; }
/** the detail of the parked models: most triangles of the body and of each wheel (or the sides of a plain one), and the sharpest fold that is still smoothed */
const LEVELS = [[9000, 1100, 0, 34], [3600, 0, 16, 40], [1000, 0, 8, 50]];
/** nobody sits in them, so their lamps are off: a lamp of kind 0 never lights up, see material 35 in src/scene.wgsl */
const off = m => { for (let k = 11; k < m.v.length; k += 14) if (m.v[k] === M.TLAMP) m.v[k + 2] = 0; return m; };
const make = c => { const S = c.SPEC, body = off(shell(c.body())), W = standing(c), parts = Object.fromEntries(W.map(w => [w.part, c[w.part]()]));
  return LEVELS.map(([goal, w, sides, deg]) => {
    const m = lighter(body, goal, deg), light = {};
    for (const q of W) {
      if (q.part === 'frontCalliper' && !w) continue;
      light[q.part] ??= w ? lighter(parts[q.part], q.part === 'frontCalliper' ? 150 : w, deg) : plainWheel(q.at[1], sides);
      join(m, light[q.part], placed(q));
    }
    return m;
  });
};
/** The three levels take some seconds to work out, so they are kept in node_modules/.cache/parked under a hash of the code that shapes the cars. */
export function parkedCar(c) {
  const here = f => readFileSync(new URL(f, import.meta.url)), h = createHash('sha1'); for (const f of ['street-models.mjs', 'geom.mjs', 'traffic/kit.mjs', 'traffic/axles.mjs', 'traffic/porsche-wheels.mjs', 'traffic/gclass-lines.mjs', 'traffic/gclass-front.mjs', 'traffic/gclass-rear.mjs', 'traffic/gclass-side.mjs', 'traffic/gclass-wheels.mjs', 'traffic/badges.mjs', ...CARS.map(q => `traffic/${q.SPEC.id}.mjs`) /* one car may borrow from another */]) h.update(here('./' + f)); h.update(JSON.stringify(signsLike('plate_'))); // the only signs on cars
  const dir = new URL('../node_modules/.cache/parked/', import.meta.url), file = new URL(`${c.SPEC.id}-${h.digest('hex').slice(0, 16)}`, dir); try { return deserialize(readFileSync(file)).map(q => Object.assign(new Mesh(), q)); } catch { /* not made yet */ }
  const l = make(c); mkdirSync(dir, { recursive: true }); const tmp = new URL(file.href + '.' + process.pid); writeFileSync(tmp, serialize(l.map(({ v, i }) => ({ v, i })))); renameSync(tmp, file); return l; }
export const PARKED = CARS;
