// Parts the National Theatre is put together from. A wall is a Flat or a Round: P(u, v, d) with u along the wall from left to right as seen from outside, v up, d out of the wall, metres.
import { M, norm, cross, sub } from '../../../../tools/geom.mjs'; import { carve } from '../../../../tools/described.mjs';
const { PI, sin, cos, hypot, abs, max, min, sqrt, atan2, ceil, round } = Math, P = M.PLASTER;
export const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)), lerp = (a, b, t) => a + (b - a) * t;

export class Flat { // from a to b in plan
  constructor(m, a, b, put) { this.m = m; this.a = a; this.put = put; this.L = hypot(b[0] - a[0], b[1] - a[1]); this.t = [(b[0] - a[0]) / this.L, (b[1] - a[1]) / this.L]; }
  P(u, v, d) { const [x, z] = this.t; return [this.a[0] + x * u - z * d, v, this.a[1] + z * u + x * d]; }
  N() { return [-this.t[1], 0, this.t[0]]; }
  cuts(a, b) { return [a, b]; }
}
export class Round { // a drum round c; u = angle x radius, 0 looks along +z
  constructor(m, c, R, put, bend = .13) { Object.assign(this, { m, c, R, put, bend, round: true }); }
  P(u, v, d) { const a = u / this.R, r = this.R + d; return [this.c[0] + sin(a) * r, v, this.c[1] + cos(a) * r]; }
  N(u) { return [sin(u / this.R), 0, cos(u / this.R)]; }
  cuts(a, b) { const n = max(1, ceil((b - a) / this.R / this.bend - .01)); return range(n + 1, k => lerp(a, b, k / n)); }
}
/** a carving at u, v (its middle), standing d in front of the wall */
export const put = (F, name, u, v, w, h, d, deep, col, turn = 0) => { const n = F.N(u), o = F.P(u, 0, 0); carve({ m: F.m, put: F.put, n, ux: [n[2], 0, -n[0]], P: (q, y, e) => [o[0] + n[2] * q + n[0] * e, y, o[2] - n[0] * q + n[2] * e] }, name, 0, v, w, h, d, deep, col, 0, true, turn); };
let seed = .137; const next = () => seed = (seed * 7.31 + .377) % 1; export const reseed = () => { seed = .137; };

/** four corners given as [u, v, d]; walls keep their round shading when `soft` */
export function quad(F, a, b, c, d, col, mat = P, e, uv, soft) {
  const q = [a, b, c, d], p = q.map(k => F.P(...k)), g = uv || q.map(k => [k[0], k[1] + abs(k[2]) * .7]); if (!(soft && F.round)) return F.m.quad(...p, g, col, mat, e);
  const s = F.m.n; p.forEach((k, i) => F.m.vert(k, F.N(q[i][0]), g[i], col, mat, e)); F.m.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
}
export function rect(F, u0, v0, u1, v1, d, col, mat, e) { if (u1 - u0 < .004 || v1 - v0 < .004) return; const c = F.cuts(u0, u1); for (let i = 0; i + 1 < c.length; i++) quad(F, [c[i], v0, d], [c[i + 1], v0, d], [c[i + 1], v1, d], [c[i], v1, d], col, mat, e, null, true); }
/** sides: which of left, right, top, bottom to draw besides the front */
export function box(F, u0, v0, u1, v1, d0, d1, col, sides = 'lrtb', mat = P) {
  rect(F, u0, v0, u1, v1, d1, col, mat); const c = F.cuts(u0, u1);
  if (sides.includes('l')) quad(F, [u0, v0, d0], [u0, v0, d1], [u0, v1, d1], [u0, v1, d0], col, mat); if (sides.includes('r')) quad(F, [u1, v0, d1], [u1, v0, d0], [u1, v1, d0], [u1, v1, d1], col, mat);
  for (let i = 0; i + 1 < c.length; i++) { const [a, b] = [c[i], c[i + 1]]; if (sides.includes('t')) quad(F, [a, v1, d1], [b, v1, d1], [b, v1, d0], [a, v1, d0], col, mat); if (sides.includes('b')) quad(F, [a, v0, d0], [b, v0, d0], [b, v0, d1], [a, v0, d1], col, mat); }
}

// ---- holes: { c, w, sill, top, rise }; an arch rises from `top`; oval: sill to top is the whole height
export function hole(o) {
  const h = { rise: 0, n: 10, dp: .3, ...o }, r = h.w / 2, k = u => sqrt(max(0, 1 - ((u - h.c) / r) ** 2)), m = (h.sill + h.top) / 2;
  h.lo = u => h.oval ? m - (m - h.sill) * k(u) : h.sill; h.hi = u => h.oval ? m + (h.top - m) * k(u) : h.top + h.rise * k(u);
  h.us = h.rise || h.oval ? range(h.n + 1, i => h.c - cos(PI * i / h.n) * r) : [h.c - r, h.c + r];
  h.path = h.oval ? range(2 * h.n + 1, i => { const a = PI - PI * i / h.n; return [h.c + cos(a) * r, m + sin(a) * (h.top - m)]; }) : [[h.c - r, h.sill], ...h.us.map(u => [u, h.hi(u)]), [h.c + r, h.sill]]; // clockwise from bottom left
  return h;
}
export function wall(F, u0, u1, v0, v1, holes, col, d = 0) {
  const us = [...F.cuts(u0, u1), ...holes.flatMap(h => h.us)].filter(u => u > u0 - 1e-6 && u < u1 + 1e-6).sort((a, b) => a - b).filter((u, i, a) => !i || u - a[i - 1] > .003);
  for (let i = 0; i + 1 < us.length; i++) { const a = us[i], b = us[i + 1], m = (a + b) / 2; let p = v0, q = v0; const add = (y, z) => { if (y + z - p - q > .004) quad(F, [a, p, d], [b, q, d], [b, z, d], [a, y, d], col, P, undefined, null, true); };
    for (const h of holes.filter(h => abs(m - h.c) < h.w / 2).sort((x, y) => x.sill - y.sill)) { add(h.lo(a), h.lo(b)); p = h.hi(a); q = h.hi(b); } add(v1, v1); }
}
/** the inside faces of a hole: from its outline at depth d0 to the outline of g at depth d1 */
export function reveal(F, h, d0, d1, col, g = h, floor = true) { const a = h.path, b = g.path; for (let i = 0; i + 1 < a.length; i++) quad(F, [...a[i], d0], [...b[i], d1], [...b[i + 1], d1], [...a[i + 1], d0], col); if (floor && !h.oval) { const [p, q, r, s] = [a[0], a.at(-1), b.at(-1), b[0]]; quad(F, [...p, d0], [...q, d0], [...r, d1], [...s, d1], col); } }
/** a sheet that fills a hole */
export function sheet(F, h, d, col, mat, e, uv) { const H = h.top + h.rise - h.sill, l = h.c - h.w / 2, g = p => uv ? [(p[0] - l) / h.w, (p[1] - h.sill) / H] : p.slice(0, 2); for (let i = 0; i + 1 < h.us.length; i++) { const a = h.us[i], b = h.us[i + 1], q = [[a, h.lo(a), d], [b, h.lo(b), d], [b, h.hi(b), d], [a, h.hi(a), d]]; quad(F, ...q, col, mat, e, q.map(g)); } }
export const glass = (F, h, d, kind = 0) => sheet(F, h, d, [h.w / 8, (h.top + h.rise - h.sill) / 8, kind / 4], M.GLASS, [0, next(), 0, 0], true);

/** a moulding along a line of points [u, v] on the wall; prof = [[n, d], ...], n to the upper (outer) side of the line. closed: the last point is the first */
export function strip(F, path, prof, col, { mat = P, closed = false, caps = !closed } = {}) {
  const n = path.length, dir = i => { const a = path[i], b = path[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const nr = path.map((_, i) => { const a = i ? dir(i - 1) : closed ? dir(n - 2) : dir(0), b = i < n - 1 ? dir(i) : closed ? dir(0) : a, s = [a[0] + b[0], a[1] + b[1]], k = max(.4, s[0] * b[0] + s[1] * b[1]); return [s[0] / k, s[1] / k]; });
  const L = prof.map(([o, d]) => path.map((p, i) => [p[0] + nr[i][0] * o, p[1] + nr[i][1] * o, d]));
  for (let k = 0; k + 1 < L.length; k++) for (let i = 0; i + 1 < n; i++) quad(F, L[k][i], L[k][i + 1], L[k + 1][i + 1], L[k + 1][i], col, mat);
  if (caps) for (let k = 0; k + 1 < L.length; k++) { const z = q => [q[0], q[1], 0], a = L[k][0], b = L[k + 1][0], c = L[k].at(-1), d = L[k + 1].at(-1); quad(F, z(a), a, b, z(b), col, mat); quad(F, c, z(c), z(d), d, col, mat); }
}
export const arc = (c, y, w, rise, n = 10) => range(n + 1, k => { const a = PI * (1 - k / n); return [c + cos(a) * w / 2, y + sin(a) * rise]; });
/** wedge of a keystone with a scroll on it */
export function key(F, c, v0, v1, w0, w1, d, col) { const q = [[c - w0 / 2, v0], [c + w0 / 2, v0], [c + w1 / 2, v1], [c - w1 / 2, v1]], f = [d, d, d + .07, d + .07], a = i => [...q[i], f[i]], z = i => [...q[i], 0]; quad(F, a(0), a(1), a(2), a(3), col); quad(F, z(0), a(0), a(3), z(3), col); quad(F, a(1), z(1), z(2), a(2), col); quad(F, z(0), z(1), a(1), a(0), col); quad(F, a(3), a(2), z(2), z(3), col); }

/** a moulding along a line in plan (left to right as seen from outside); prof = [[out, y, colour, material], ...] bottom to top, a colour counts for the band above it. Gentle bends are shaded round */
export function sweep(m, path, prof, col, { mat = P, closed = false } = {}) {
  const n = path.length, N = closed ? n : n - 1, dir = i => { const a = path[(i + n) % n], b = path[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l, l]; };
  const J = path.map((_, i) => { const b = closed || i < n - 1 ? dir(i) : dir(i - 1), a = closed || i ? dir(i - 1) : b, s = [a[0] + b[0], a[1] + b[1]], k = s[0] * b[0] + s[1] * b[1]; return { o: [s[0] / k, s[1] / k], soft: a[0] * b[0] + a[1] * b[1] > .9 }; }); let run = 0;
  for (let i = 0; i < N; i++) { const j = (i + 1) % n, D = dir(i), at = (k, [d, y]) => [path[k][0] + J[k].o[0] * d, y, path[k][1] + J[k].o[1] * d]; let s = 0;
    for (let k = 0; k + 1 < prof.length; k++) { const p = prof[k], q = prof[k + 1], w = hypot(q[0] - p[0], q[1] - p[1]); if (w < 1e-4) continue; const h = (q[1] - p[1]) / w, v = (p[0] - q[0]) / w, nn = c => { const o = J[c].soft ? J[c].o : D; return norm([o[0] * h, v, o[1] * h]); }, S = m.n, uv = [[run, s], [run + D[2], s], [run + D[2], s + w], [run, s + w]];
      [at(i, p), at(j, p), at(j, q), at(i, q)].forEach((c, g) => m.vert(c, nn(g === 0 || g === 3 ? i : j), uv[g], p[2] || col, p[3] ?? mat)); m.i.push(S, S + 1, S + 2, S, S + 2, S + 3); s += w; } run += D[2]; }
}
/** small blocks standing in a row under a cornice, along the same line in plan */
export function dentils(m, path, y0, y1, d0, d1, step, w, col) { for (let i = 0; i + 1 < path.length; i++) { const f = new Flat(m, path[i], path[i + 1]), n = round(f.L / step); for (let k = 0; k < n; k++) { const c = (k + .5) * f.L / n; box(f, c - w / 2, y0, c + w / 2, y1, d0, d1, col, 'lrb'); } } }

/** a face towards the outside of a roof, whatever the order of its corners */
export function slab(m, pts, col, mat, uv, out = [0, 1, 0]) { const g = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])), flip = g[0] * out[0] + g[1] * out[1] + g[2] * out[2] < 0, q = flip ? [...pts].reverse() : pts, t = uv && (flip ? [...uv].reverse() : uv), n = norm(flip ? g.map(v => -v) : g), s = m.n; q.forEach((p, i) => m.vert(p, n, t ? t[i] : [p[0], p[2]], col, mat)); m.i.push(s, s + 1, s + 2); if (q[3]) m.i.push(s, s + 2, s + 3); }
/** roof over a rectangle [x0, x1, z0, z1]; prof = [[in along x, in along z, y], ...]; seam: distance of the standing seams, 0 for none */
export function hipped(m, [x0, x1, z0, z1], prof, col, { mat = M.ROOF_METAL, cap = true, seam = 0, seamCol = col, skip = '' } = {}) {
  const C = ([a, b, y]) => [[x0 + a, y, z1 - b], [x1 - a, y, z1 - b], [x1 - a, y, z0 + b], [x0 + a, y, z0 + b]], out = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]], up = q => norm(add3(q, [0, .02, 0]));
  for (let e = 0; e < 4; e++) { if (skip.includes('fXbx'[e])) continue; let s = 0; for (let k = 0; k + 1 < prof.length; k++) { const A = C(prof[k]), B = C(prof[k + 1]), a = A[e], b = A[(e + 1) % 4], c = B[(e + 1) % 4], d = B[e], w = hypot(prof[k + 1][2] - prof[k][2], prof[k + 1][e % 2 ? 0 : 1] - prof[k][e % 2 ? 0 : 1]), h = p => e % 2 ? p[2] : p[0]; if (w < 1e-4) continue;
      if (hypot(...sub(c, d)) < .02) slab(m, [a, b, c], col, mat, [[h(a), s], [h(b), s], [h(c), s + w]], up(out[e])); else slab(m, [a, b, c, d], col, mat, [[h(a), s], [h(b), s], [h(c), s + w], [h(d), s + w]], up(out[e])); s += w;
      if (seam) ribs(m, a, b, c, d, seam, seamCol, out[e]); } }
  const A = C(prof.at(-1)); if (cap && A[1][0] - A[0][0] > .02 && A[0][2] - A[3][2] > .02) slab(m, A, col, mat, null, [0, 1, 0]);
}
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mix3 = (a, b, t) => a.map((v, k) => lerp(v, b[k], t));
/** standing seams on a sloping sheet a-b (eave), d-c (top): they run straight up the slope and end at the hips */
export function ribs(m, a, b, c, d, step, col, out, t = .025, h = .05) {
  const E = norm(sub(b, a)), L = hypot(...sub(b, a)), at = p => { const q = sub(p, a); return q[0] * E[0] + q[1] * E[1] + q[2] * E[2]; }, l = at(d), r = at(c); let n = norm(cross(sub(b, a), sub(d, a))); if (n[1] < 0) n = n.map(v => -v); const N = round(L / step);
  for (let k = 1; k < N; k++) { const u = L * k / N, lo = mix3(a, b, u / L); let f = 1; if (u < l) f = u / l; else if (u > r) f = (L - u) / (L - r); if (f < .06) continue; const up = u < l || u > r ? sub(mix3(u < l ? a : b, u < l ? d : c, f), lo) : sub(mix3(d, c, (u - l) / (r - l || 1)), lo), hi = add3(lo, up), s = E.map(v => v * t), q = (p, g, o) => p.map((v, i) => v + s[i] * g + n[i] * o * h);
    slab(m, [q(lo, -1, 0), q(lo, 0, 1), q(hi, 0, 1), q(hi, -1, 0)], col, M.ROOF_METAL, [[0, 0], [.05, 0], [.05, 3], [0, 3]], add3(E.map(v => -v), n)); slab(m, [q(lo, 1, 0), q(lo, 0, 1), q(hi, 0, 1), q(hi, 1, 0)], col, M.ROOF_METAL, [[0, 0], [.05, 0], [.05, 3], [0, 3]], add3(E, n)); }
}
/** copies a half built for x > 0 to the other side */
export function mirror(m, H) { const n0 = m.n, v = H.v; for (let i = 0; i < v.length; i += 14) { const glass = v[i + 11] === M.GLASS; m.vert([-v[i], v[i + 1], v[i + 2]], [-v[i + 3], v[i + 4], v[i + 5]], [v[i + 6], v[i + 7]], [v[i + 8], v[i + 9], v[i + 10]], v[i + 11], [v[i + 12], glass ? (v[i + 13] + .37) % 1 : v[i + 13]]); } for (let i = 0; i < H.i.length; i += 3) m.i.push(n0 + H.i[i], n0 + H.i[i + 2], n0 + H.i[i + 1]); }
export const append = (m, H) => { const n0 = m.n; for (const x of H.v) m.v.push(x); for (const k of H.i) m.i.push(n0 + k); };
