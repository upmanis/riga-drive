// Parts the models of the Old Town houses share (House of the Blackheads, castle, Three Brothers, guilds ...). A wall is a Flat or a Round: P(u, v, d), u along the wall from left to right as seen from outside, v up, d out of the wall, metres.
import earcut from 'earcut';
import { M, norm, cross, sub } from '../../../../tools/geom.mjs'; import { carve } from '../../../../tools/described.mjs'; import { known } from '../../../../tools/carvings.mjs';
const { PI, sin, cos, hypot, abs, max, min, sqrt, ceil, round, atan2 } = Math, P = M.PLASTER;
export const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)), lerp = (a, b, t) => a + (b - a) * t;

export class Flat { // from a to b in plan
  constructor(m, a, b, put) { this.m = m; this.a = a; this.b = b; this.put = put; this.L = hypot(b[0] - a[0], b[1] - a[1]); this.t = [(b[0] - a[0]) / this.L, (b[1] - a[1]) / this.L]; }
  P(u, v, d) { const [x, z] = this.t; return [this.a[0] + x * u - z * d, v, this.a[1] + z * u + x * d]; }
  N() { return [-this.t[1], 0, this.t[0]]; }
  cuts(a, b) { return [a, b]; }
  /** a parallel wall, d further out */
  off(d) { const p = this.P(0, 0, d), q = this.P(this.L, 0, d); return new Flat(this.m, [p[0], p[2]], [q[0], q[2]], this.put); }
}
export class Round { // a drum round c; u = angle x radius, 0 looks along +z, growing to the right as seen from outside
  constructor(m, c, R, put, bend = .13) { Object.assign(this, { m, c, R, put, bend, round: true, L: 2 * PI * R }); }
  P(u, v, d) { const a = u / this.R, r = this.R + d; return [this.c[0] + sin(a) * r, v, this.c[1] + cos(a) * r]; }
  N(u) { return [sin(u / this.R), 0, cos(u / this.R)]; }
  cuts(a, b) { const n = max(1, ceil((b - a) / this.R / this.bend - .01)); return range(n + 1, k => lerp(a, b, k / n)); }
}
let seed = .137; const next = () => seed = (seed * 7.31 + .377) % 1; export const reseed = (s = .137) => { seed = s; };
/** a carving at u, v (its middle), standing d in front of the wall */
export const put = (F, name, u, v, w, h, d, deep, col, turn = 0) => { const n = F.N(u), o = F.P(u, 0, 0); if (F.put && !known(name)) return F.put('sc_' + name, ...F.P(u, v, d), 0, [1, 1, 1], col, 0); carve({ m: F.m, put: F.put, n, ux: [n[2], 0, -n[0]], P: (q, y, e) => [o[0] + n[2] * q + n[0] * e, y, o[2] - n[0] * q + n[2] * e] }, name, 0, v, w, h, d, deep, col, 0, true, turn); };

/** four corners given as [u, v, d]; walls keep their round shading when `soft` */
export function quad(F, a, b, c, d, col, mat = P, e, uv, soft) {
  const q = [a, b, c, d], p = q.map(k => F.P(...k)), g = uv || q.map(k => [k[0], k[1] + abs(k[2]) * .7]); if (!(soft && F.round)) return F.m.quad(...p, g, col, mat, e);
  const s = F.m.n; p.forEach((k, i) => F.m.vert(k, F.N(q[i][0]), g[i], col, mat, e)); F.m.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
}
export function rect(F, u0, v0, u1, v1, d, col, mat, e) { if (u1 - u0 < .004 || v1 - v0 < .004) return; const c = F.cuts(u0, u1); for (let i = 0; i + 1 < c.length; i++) quad(F, [c[i], v0, d], [c[i + 1], v0, d], [c[i + 1], v1, d], [c[i], v1, d], col, mat, e, null, true); }
/** sides: which of left, right, top, bottom to draw besides the front */
export function box(F, u0, v0, u1, v1, d0, d1, col, sides = 'lrtb', mat = P, e) { if (d0 < -.38) quad(F, [u1, v0, d0], [u0, v0, d0], [u0, v1, d0], [u1, v1, d0], col, mat, e);
  rect(F, u0, v0, u1, v1, d1, col, mat, e); const c = F.cuts(u0, u1);
  if (sides.includes('l')) quad(F, [u0, v0, d0], [u0, v0, d1], [u0, v1, d1], [u0, v1, d0], col, mat, e, [[d0, v0], [d1, v0], [d1, v1], [d0, v1]]); if (sides.includes('r')) quad(F, [u1, v0, d1], [u1, v0, d0], [u1, v1, d0], [u1, v1, d1], col, mat, e, [[d1, v0], [d0, v0], [d0, v1], [d1, v1]]);
  for (let i = 0; i + 1 < c.length; i++) { const [a, b] = [c[i], c[i + 1]]; if (sides.includes('t')) quad(F, [a, v1, d1], [b, v1, d1], [b, v1, d0], [a, v1, d0], col, mat, e); if (sides.includes('b')) quad(F, [a, v0, d0], [b, v0, d0], [b, v0, d1], [a, v0, d1], col, mat, e); }
}

// ---- holes: { c, w, sill, top, rise, kind }; the head rises from `top`: 'round' (default when rise > 0), 'pointed', or 'oval': sill to top is the whole height
export function hole(o) {
  const h = { rise: 0, n: 10, dp: .3, ...o }, r = h.w / 2, k = u => sqrt(max(0, 1 - ((u - h.c) / r) ** 2)), m = (h.sill + h.top) / 2, H = h.rise;
  // pointed: two arcs with their centres on the springing line
  const R = H ? (H * H + r * r) / (2 * r) : 0, pt = u => { const x = min(r, abs(u - h.c)), q = x + R - r; return sqrt(max(0, R * R - q * q)); };
  h.lo = u => h.oval ? m - (m - h.sill) * k(u) : h.sill; h.hi = u => h.oval ? m + (h.top - m) * k(u) : h.top + (h.pointed ? pt(u) : H * k(u));
  h.us = h.pointed ? range(h.n + 1, i => h.c - r + h.w * i / h.n) : H || h.oval ? range(h.n + 1, i => h.c - cos(PI * i / h.n) * r) : [h.c - r, h.c + r];
  h.path = h.oval ? range(2 * h.n + 1, i => { const a = PI - PI * i / h.n; return [h.c + cos(a) * r, m + sin(a) * (h.top - m)]; }) : [[h.c - r, h.sill], ...h.us.map(u => [u, h.hi(u)]), [h.c + r, h.sill]]; // clockwise from bottom left
  h.head = h.oval ? h.path : h.path.slice(1, -1); return h;
}
/** the same hole, g wider on every side (or narrower); sill moves by s */
export const grow = (h, g, s = g) => hole({ ...h, w: h.w + 2 * g, sill: h.sill - s, top: h.oval || !h.rise ? h.top + g : h.top, rise: h.rise ? h.rise + g : 0 });
/** a wall with holes. top: a height, or a silhouette [[u, v], ...] from left to right (steps: two points with the same u) */
export function wall(F, u0, u1, v0, top, holes, col, { d = 0, mat = P, e, back = 0 } = {}) {
  const S = Array.isArray(top) ? top : [[u0, top], [u1, top]], at = (u, side) => { let v = S[0][1]; for (let i = 0; i + 1 < S.length; i++) { const [a, y] = S[i], [b, z] = S[i + 1]; if (b - a < 1e-6) continue; if (side > 0 ? u >= a - 1e-6 && u < b - 1e-6 : u > a + 1e-6 && u <= b + 1e-6) v = lerp(y, z, (u - a) / (b - a)); } return v; };
  const us = [...F.cuts(u0, u1), ...S.map(p => p[0]), ...holes.flatMap(h => h.us)].filter(u => u > u0 - 1e-6 && u < u1 + 1e-6).sort((a, b) => a - b).filter((u, i, a) => !i || u - a[i - 1] > .003);
  for (let i = 0; i + 1 < us.length; i++) { const a = us[i], b = us[i + 1], m = (a + b) / 2; let p = v0, q = v0; const add = (y, z) => { if (y + z - p - q > .004) quad(F, [a, p, d], [b, q, d], [b, z, d], [a, y, d], col, mat, e, null, true); };
    for (const h of holes.filter(h => abs(m - h.c) < h.w / 2).sort((x, y) => x.sill - y.sill)) { add(h.lo(a), h.lo(b)); p = h.hi(a); q = h.hi(b); } const y = at(a, 1), z = at(b, -1); add(y, z);
    if (back) quad(F, [b, v0, d - back], [a, v0, d - back], [a, y, d - back], [b, z, d - back], col, mat, e); }
}
/** the inside faces of a hole: from its outline at depth d0 to the outline of g at depth d1 */
export function reveal(F, h, d0, d1, col, { g = h, floor = true, mat = P, e, sill = col, sillMat = mat } = {}) { const a = h.path, b = g.path; for (let i = 0; i + 1 < a.length; i++) quad(F, [...a[i], d0], [...b[i], d1], [...b[i + 1], d1], [...a[i + 1], d0], col, mat, e, [[d0, a[i][1]], [d1, b[i][1]], [d1, b[i + 1][1]], [d0, a[i + 1][1]]]); if (floor && !h.oval) { const [p, q, r, s] = [a[0], a.at(-1), b.at(-1), b[0]]; quad(F, [...p, d0], [...q, d0], [...r, d1], [...s, d1], sill, sillMat, e); } }
/** a sheet that fills a hole */
export function sheet(F, h, d, col, mat, e, uv) { const H = h.top + h.rise - h.sill, l = h.c - h.w / 2, g = p => uv ? [(p[0] - l) / h.w, (p[1] - h.sill) / H] : p.slice(0, 2); for (let i = 0; i + 1 < h.us.length; i++) { const a = h.us[i], b = h.us[i + 1], q = [[a, h.lo(a), d], [b, h.lo(b), d], [b, h.hi(b), d], [a, h.hi(a), d]]; quad(F, ...q, col, mat, e, q.map(g)); } }
export const glass = (F, h, d, kind = 0) => sheet(F, h, d, [h.w / 8, (h.top + h.rise - h.sill) / 8, kind / 4], M.GLASS, [0, next(), 0, 0], true);

/** a moulding along a line of points [u, v] on the wall; prof = [[n, d], ...], n to the upper (outer) side of the line. closed: the last point is the first */
export function strip(F, path, prof, col, { mat = P, e, closed = false, caps = !closed, base = 0 } = {}) {
  const n = path.length, dir = i => { const a = path[i], b = path[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const nr = path.map((_, i) => { const a = i ? dir(i - 1) : closed ? dir(n - 2) : dir(0), b = i < n - 1 ? dir(i) : closed ? dir(0) : a, s = [a[0] + b[0], a[1] + b[1]], k = max(.4, s[0] * b[0] + s[1] * b[1]); return [s[0] / k, s[1] / k]; });
  const L = prof.map(([o, d]) => path.map((p, i) => [p[0] + nr[i][0] * o, p[1] + nr[i][1] * o, d]));
  for (let k = 0; k + 1 < L.length; k++) for (let i = 0; i + 1 < n; i++) quad(F, L[k][i], L[k][i + 1], L[k + 1][i + 1], L[k + 1][i], col, mat, e);
  if (caps) for (let k = 0; k + 1 < L.length; k++) { const z = q => [q[0], q[1], base], a = L[k][0], b = L[k + 1][0], c = L[k].at(-1), d = L[k + 1].at(-1); quad(F, z(a), a, b, z(b), col, mat, e); quad(F, c, z(c), z(d), d, col, mat, e); }
}
export const arc = (c, y, w, rise, n = 10) => range(n + 1, k => { const a = PI * (1 - k / n); return [c + cos(a) * w / 2, y + sin(a) * rise]; });
/** flat moulding round a hole: t wide, d thick */
export function surround(F, h, t, d, col, { mat = P, foot = 0, g = 0 } = {}) { const p = h.oval ? h.path : [[h.path[0][0], h.sill - foot], ...h.path.slice(1, -1), [h.path.at(-1)[0], h.sill - foot]]; strip(F, p, [[g, 0], [g, d], [g + t, d], [g + t, 0]], col, { mat, closed: !!h.oval }); }
/** wedge of a keystone */
export function key(F, c, v0, v1, w0, w1, d, col, mat = P) { const q = [[c - w0 / 2, v0], [c + w0 / 2, v0], [c + w1 / 2, v1], [c - w1 / 2, v1]], f = [d, d, d + .05, d + .05], a = i => [...q[i], f[i]], z = i => [...q[i], 0]; quad(F, a(0), a(1), a(2), a(3), col, mat); quad(F, z(0), a(0), a(3), z(3), col, mat); quad(F, a(1), z(1), z(2), a(2), col, mat); quad(F, z(0), z(1), a(1), a(0), col, mat); quad(F, a(3), a(2), z(2), z(3), col, mat); }
/** a flat piece cut out along points [u, v] (either way round), from d0 out to d1 */
export function plate(F, pts, d0, d1, col, { mat = P, e, side = col, back = false, edge = true, holes = [] } = {}) {
  const A = r => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), R = [A(pts) > 0 ? pts : [...pts].reverse(), ...holes.map(h => A(h) < 0 ? h : [...h].reverse())], all = R.flat(), t = earcut(all.flat(), holes.length ? R.slice(0, -1).map((s => r => s += r.length)(0)) : undefined), n = F.N(pts[0][0]), m = F.m;
  const face = (d, N, flip) => { const s = m.n; for (const p of all) m.vert(F.P(p[0], p[1], d), N, p, col, mat, e); for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [all[t[i]], all[t[i + 1]], all[t[i + 2]]], up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0; up !== flip ? m.i.push(s + t[i], s + t[i + 1], s + t[i + 2]) : m.i.push(s + t[i], s + t[i + 2], s + t[i + 1]); } };
  face(d1, n, false); if (back) face(d0, n.map(v => -v), true); if (edge) for (const r of R) r.forEach((p, i) => { const q = r[(i + 1) % r.length], l = hypot(q[0] - p[0], q[1] - p[1]); quad(F, [...p, d1], [...p, d0], [...q, d0], [...q, d1], side, mat, e, [[0, d1], [0, d0], [l, d0], [l, d1]]); });
}
/** scrollwork: a flat ribbon of width w (or [w0, w1]) along points [u, v] */
export function ribbon(F, pts, w, d0, d1, col, mat = P, back = false) { const n = pts.length, W = i => Array.isArray(w) ? lerp(w[0], w[1], i / (n - 1)) : w, L = [], R = []; pts.forEach((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * W(i) / 2, y = (b[0] - a[0]) / l * W(i) / 2; L.push([p[0] + x, p[1] + y]); R.push([p[0] - x, p[1] - y]); });
  for (let i = 0; i + 1 < n; i++) { quad(F, [...R[i], d1], [...R[i + 1], d1], [...L[i + 1], d1], [...L[i], d1], col, mat); quad(F, [...L[i], d1], [...L[i + 1], d1], [...L[i + 1], d0], [...L[i], d0], col, mat); quad(F, [...R[i], d0], [...R[i + 1], d0], [...R[i + 1], d1], [...R[i], d1], col, mat); if (back) quad(F, [...R[i + 1], d0], [...R[i], d0], [...L[i], d0], [...L[i + 1], d0], col, mat); }
  quad(F, [...R[0], d0], [...R[0], d1], [...L[0], d1], [...L[0], d0], col, mat); quad(F, [...R[n - 1], d1], [...R[n - 1], d0], [...L[n - 1], d0], [...L[n - 1], d1], col, mat); }
/** points of a scroll: from radius r0 to r1 round c, from angle a0 through `turn` radians */
export const scroll = (c, r0, r1, a0, turn, n = 12) => range(n + 1, i => { const t = i / n, a = a0 + turn * t, r = lerp(r0, r1, t); return [c[0] + cos(a) * r, c[1] + sin(a) * r]; });
/** a smooth line through points */
export const curve = (p, n = 4) => { const o = [], A = i => p[max(0, min(p.length - 1, i))]; for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [A(i - 1), A(i), A(i + 1), A(i + 2)]; o.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } o.push(p.at(-1)); return o; };
/** half a ball or egg lying on the wall */
export function boss(F, u, v, d, ru, rv, rd, col, mat = P, n = 8, k = 3) { const A = (i, j) => { const a = 2 * PI * i / n, b = PI / 2 * j / k; return [u + cos(a) * cos(b) * ru, v + sin(a) * cos(b) * rv, d + sin(b) * rd]; }, m = F.m, s = m.n, N = F.N(u), T = [N[2], 0, -N[0]]; for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { const a = 2 * PI * i / n, b = PI / 2 * j / k, x = cos(a) * cos(b) / ru, y = sin(a) * cos(b) / rv, z = sin(b) / rd; m.vert(F.P(...A(i, j)), norm([T[0] * x + N[0] * z, y, T[2] * x + N[2] * z]), [i * .1, j * .1], col, mat); } for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const q = s + j * (n + 1) + i; m.i.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); } }

/** a moulding along a line in plan (left to right as seen from outside); prof = [[out, y, colour, material], ...] bottom to top, a colour counts for the band above it. Gentle bends are shaded round */
export function sweep(m, path, prof, col, { mat = P, e, closed = false, caps = false } = {}) {
  const n = path.length, N = closed ? n : n - 1, dir = i => { const a = path[(i + n) % n], b = path[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l, l]; };
  const J = path.map((_, i) => { const b = closed || i < n - 1 ? dir(i) : dir(i - 1), a = closed || i ? dir(i - 1) : b, s = [a[0] + b[0], a[1] + b[1]], k = max(.3, s[0] * b[0] + s[1] * b[1]); return { o: [s[0] / k, s[1] / k], soft: a[0] * b[0] + a[1] * b[1] > .9 }; }); let run = 0;
  const at = (k, [d, y]) => [path[k][0] + J[k].o[0] * d, y, path[k][1] + J[k].o[1] * d];
  for (let i = 0; i < N; i++) { const j = (i + 1) % n, D = dir(i); let s = 0;
    for (let k = 0; k + 1 < prof.length; k++) { const p = prof[k], q = prof[k + 1], w = hypot(q[0] - p[0], q[1] - p[1]); if (w < 1e-4) continue; const h = (q[1] - p[1]) / w, v = (p[0] - q[0]) / w, nn = c => { const o = J[c].soft ? J[c].o : D; return norm([o[0] * h, v, o[1] * h]); }, S = m.n, uv = [[run, s], [run + D[2], s], [run + D[2], s + w], [run, s + w]];
      [at(i, p), at(j, p), at(j, q), at(i, q)].forEach((c, g) => m.vert(c, nn(g === 0 || g === 3 ? i : j), uv[g], p[2] || col, p[3] ?? mat, e)); m.i.push(S, S + 1, S + 2, S, S + 2, S + 3); s += w; } run += D[2]; }
  if (caps && !closed) for (const [i, s] of [[0, 1], [n - 1, -1]]) for (let k = 0; k + 1 < prof.length; k++) { const p = at(i, prof[k]), q = at(i, prof[k + 1]), z = [path[i][0], 0, path[i][1]], a = [z[0], p[1], z[2]], b = [z[0], q[1], z[2]]; s > 0 ? m.quad(a, p, q, b, null, prof[k][2] || col, prof[k][3] ?? mat) : m.quad(p, a, b, q, null, prof[k][2] || col, prof[k][3] ?? mat); }
}
/** a straight moulding on one wall, with its ends closed */
export const ledge = (F, u0, u1, prof, col, o = {}) => { const a = F.P(u0, 0, o.d || 0), b = F.P(u1, 0, o.d || 0); sweep(F.m, [[a[0], a[2]], [b[0], b[2]]], prof, col, { caps: true, ...o }); };
/** blocks standing in a row under a cornice */
export function teeth(F, u0, u1, v0, v1, d0, d1, step, w, col, mat = P) { const n = max(1, round((u1 - u0) / step)); for (let k = 0; k < n; k++) { const c = u0 + (k + .5) * (u1 - u0) / n; box(F, c - w / 2, v0, c + w / 2, v1, d0, d1, col, 'lrb', mat); } }
/** toothed corner stones up a wall edge: dir 1 grows to the right of u, -1 to the left */
export function quoins(F, u, v0, v1, dir, col, { h = .42, w = [.75, 1.05], d = .05, mat = P, gap = .03 } = {}) { const n = max(1, round((v1 - v0) / h)); for (let k = 0; k < n; k++) { const a = lerp(v0, v1, k / n) + gap / 2, b = lerp(v0, v1, (k + 1) / n) - gap / 2, x = w[k % 2]; const o = d - .004; box(F, dir > 0 ? u - o : u - x, a, dir > 0 ? u + x : u + o, b, 0, d, col, 'lrtb', mat); } }

/** frame, bars and panes in a hole at depth d. v: upright bars [at, width], t: cross bars [height, width] */
export function sash(F, h, d, { col = [.08, .06, .05], w = .08, v = [], t = [], fine = [0, 0], out = .06, kind = 0, mat = M.WOOD } = {}) {
  glass(F, h, d, kind); const p = [...h.path, h.oval ? h.path[1] : h.path[0]]; if (h.oval) p.pop(); const e = d + out; strip(F, h.oval ? h.path : [...h.path, h.path[0]], [[-w, d], [-w, e], [0, e]], col, { mat, closed: true });
  const l = h.c - h.w / 2, r = h.c + h.w / 2, bar = (u, q, z) => box(F, u - q / 2, h.lo(u) + .02, u + q / 2, min(h.hi(u - q / 2), h.hi(u + q / 2)) - .02, d, z, col, 'lr', mat), across = (y, q, z) => { let a = l, b = r; if (y > h.top && h.rise) { const s = h.us.filter(u => h.hi(u) >= y); a = s[0]; b = s.at(-1); } if (b - a > .1) box(F, a + .02, y - q / 2, b - .02, y + q / 2, d, z, col, 'tb', mat); };
  for (const x of v) { const [u, q] = Array.isArray(x) ? x : [x, .08]; bar(h.c + u, q, e + .01); } for (const x of t) { const [y, q] = Array.isArray(x) ? x : [x, .08]; across(y, q, e + .012); }
  for (let k = 1; k < fine[0]; k++) bar(l + h.w * k / fine[0], .028, d + .025); for (let k = 1; k < fine[1]; k++) across(h.sill + (h.top + h.rise - h.sill) * k / fine[1], .028, d + .027);
}
/** hole, reveal, sash in one */
export function windows(F, hs, d, col, o = {}) { for (const h of hs) { reveal(F, h, o.d0 || 0, d, col, o); sash(F, h, d, { ...o, mat: undefined, col: o.frame }); } }

/** a face towards `out`, whatever the order of its corners */
export function slab(m, pts, col, mat, uv, out = [0, 1, 0], e) { const g = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])), flip = g[0] * out[0] + g[1] * out[1] + g[2] * out[2] < 0, q = flip ? [...pts].reverse() : pts, t = uv && (flip ? [...uv].reverse() : uv), n = norm(flip ? g.map(v => -v) : g), s = m.n; q.forEach((p, i) => m.vert(p, n, t ? t[i] : [p[0], p[2]], col, mat, e)); for (let i = 2; i < q.length; i++) m.i.push(s, s + i - 1, s + i); return [q, n]; }
/** the same face seen from below, 5 cm behind, and the edge between: closes roofs where they stand out over a wall */
const under = (m, [q, n], col) => { const s = m.n; q.forEach(p => m.vert([p[0] - n[0] * .05, p[1] - n[1] * .05, p[2] - n[2] * .05], n.map(v => -v), [p[0], p[2]], col, P)); for (let i = 2; i < q.length; i++) m.i.push(s, s + i, s + i - 1); q.forEach((a, i) => { const b = q[(i + 1) % q.length], l = p => p.map((v, k) => v - n[k] * .05); m.quad(l(a), l(b), b, a, null, col, P); }); };
/** a thin roof seen from both sides */
export function lid(m, pts, col, mat, out = [0, 1, 0]) { under(m, slab(m, pts, col, mat, null, out), col); }
/** back of a gable that stands free above its roof: the same outline d behind the front, and the edge between */
export function rear(F, sil, col, d = .4, mat = P) { for (let i = 0; i + 1 < sil.length; i++) quad(F, [...sil[i], 0], [...sil[i + 1], 0], [...sil[i + 1], -d], [...sil[i], -d], col, mat); const a = F.P(F.L, 0, -d), b = F.P(0, 0, -d), g = new Flat(F.m, [a[0], a[2]], [b[0], b[2]]), low = min(...sil.map(p => p[1])) - .5; wall(g, F.L - sil.at(-1)[0], F.L - sil[0][0], low, sil.map(([u, v]) => [F.L - u, v]).reverse(), [], col, { mat }); }
/** a roof plane: points in order, the first two along the eaves; tiles run up the slope */
export function slope(m, pts, col, mat = M.ROOF_TILE, out = [0, 1, 0]) { const E = norm(sub(pts[1], pts[0])), o = pts[0]; let g = norm(cross(sub(pts[1], pts[0]), sub(pts.at(-1), pts[0]))), U = cross(g, E); if (U[1] < 0) U = U.map(v => -v); under(m, slab(m, pts, col, mat, pts.map(p => { const q = sub(p, o); return [q[0] * E[0] + q[1] * E[1] + q[2] * E[2], q[0] * U[0] + q[1] * U[1] + q[2] * U[2]]; }), out), col.map(v => v * .6)); }
/** hipped or gabled roof over four corners a, b, c, d (counter-clockwise seen from above when north is up: left to right as seen from outside), ridge from r to s; a-b and c-d are the long sides */
export function saddle(m, [a, b, c, d], y, r, s, yr, col, mat = M.ROOF_TILE, ends = '') { const Y = (p, h) => [p[0], h, p[1]], Q = Array.isArray(y) ? y : [y, y, y, y]; const mid = [(a[0] + c[0]) / 2, 0, (a[1] + c[1]) / 2], o = p => [p[0] - mid[0], 3, p[1] - mid[2]], h = (p, q) => o([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
  slope(m, [Y(a, Q[0]), Y(b, Q[1]), Y(s, yr), Y(r, yr)], col, mat, h(a, b)); slope(m, [Y(c, Q[2]), Y(d, Q[3]), Y(r, yr), Y(s, yr)], col, mat, h(c, d)); if (ends.includes('b')) slope(m, [Y(b, Q[1]), Y(c, Q[2]), Y(s, yr)], col, mat, h(b, c)); if (ends.includes('a')) slope(m, [Y(d, Q[3]), Y(a, Q[0]), Y(r, yr)], col, mat, h(d, a)); }
/** a turned shape; prof = [[radius, y], ...] */
export const turned = (m, p, prof, n, col, mat = P) => m.lathe(p, prof, n, col, mat);
/** a tapering square post turned by yaw: rings [[half width, y], ...] */
export function pyramid(m, p, rings, yaw, col, mat = P, n = 4, cap = false) { const C = (r, y) => range(n, k => { const a = yaw + PI / n + 2 * PI * k / n, q = r / cos(PI / n); return [p[0] + sin(a) * q, p[1] + y, p[2] + cos(a) * q]; }); for (let k = 0; k + 1 < rings.length; k++) { const a = C(...rings[k]), b = C(...rings[k + 1]); let s = rings[k][1]; const t = rings[k + 1][1]; for (let i = 0; i < n; i++) { const j = (i + 1) % n, w = rings[k][0], x = rings[k + 1][0], uv = [[-w, s], [w, s], [x, t], [-x, t]]; if (x < .004) slab(m, [a[i], a[j], b[i]], col, mat, uv.slice(0, 3), [a[i][0] + a[j][0] - 2 * p[0], .01, a[i][2] + a[j][2] - 2 * p[2]]); else if (w < .004) slab(m, [a[i], b[j], b[i]], col, mat, uv.slice(0, 3), [b[i][0] + b[j][0] - 2 * p[0], -.01, b[i][2] + b[j][2] - 2 * p[2]]); else m.quad(a[i], a[j], b[j], b[i], uv, col, mat); } } if (cap) { const t = C(...rings.at(-1)); slab(m, t, col, mat, null, [0, 1, 0]); } }
export const yawOf = F => { const n = F.N(0); return atan2(n[0], n[2]); };
/** letters of thin strokes for inscriptions: [x0, y0, x1, y1] in a box 1 high */
const G = { A: [0, 0, .3, 1, .3, 1, .6, 0, .12, .36, .48, .36], B: [0, 0, 0, 1, 0, 1, .4, 1, .4, 1, .4, .5, 0, .5, .5, .5, .5, .5, .5, 0, .5, 0, 0, 0], C: [.55, .85, .3, 1, .3, 1, 0, .7, 0, .7, 0, .3, 0, .3, .3, 0, .3, 0, .55, .15], D: [0, 0, 0, 1, 0, 1, .3, 1, .3, 1, .58, .7, .58, .7, .58, .3, .58, .3, .3, 0, .3, 0, 0, 0], E: [0, 0, 0, 1, 0, 1, .48, 1, 0, .52, .4, .52, 0, 0, .48, 0], F: [0, 0, 0, 1, 0, 1, .48, 1, 0, .52, .4, .52], G: [.55, .85, .3, 1, .3, 1, 0, .7, 0, .7, 0, .3, 0, .3, .3, 0, .3, 0, .57, .15, .57, .15, .57, .45, .57, .45, .35, .45], H: [0, 0, 0, 1, .55, 0, .55, 1, 0, .5, .55, .5], I: [0, 0, 0, 1], J: [.35, 1, .35, .2, .35, .2, .15, 0, .15, 0, 0, .15], K: [0, 0, 0, 1, .5, 1, 0, .45, .18, .6, .55, 0], L: [0, 1, 0, 0, 0, 0, .45, 0], M: [0, 0, .08, 1, .08, 1, .38, .2, .38, .2, .68, 1, .68, 1, .76, 0], N: [0, 0, 0, 1, 0, 1, .55, 0, .55, 0, .55, 1], O: [.3, 0, 0, .3, 0, .3, 0, .7, 0, .7, .3, 1, .3, 1, .6, .7, .6, .7, .6, .3, .6, .3, .3, 0], P: [0, 0, 0, 1, 0, 1, .45, 1, .45, 1, .45, .48, .45, .48, 0, .48], R: [0, 0, 0, 1, 0, 1, .45, 1, .45, 1, .45, .5, .45, .5, 0, .5, .2, .5, .52, 0], S: [.5, .88, .25, 1, .25, 1, 0, .78, 0, .78, .5, .28, .5, .28, .25, 0, .25, 0, 0, .12], T: [.28, 0, .28, 1, 0, 1, .56, 1], U: [0, 1, 0, .25, 0, .25, .27, 0, .27, 0, .55, .25, .55, .25, .55, 1], V: [0, 1, .3, 0, .3, 0, .6, 1], W: [0, 1, .2, 0, .2, 0, .4, .8, .4, .8, .6, 0, .6, 0, .8, 1], X: [0, 0, .55, 1, 0, 1, .55, 0], Z: [0, 1, .5, 1, .5, 1, 0, 0, 0, 0, .5, 0], 0: [.25, 0, 0, .3, 0, .3, 0, .7, 0, .7, .25, 1, .25, 1, .5, .7, .5, .7, .5, .3, .5, .3, .25, 0], 1: [0, .8, .18, 1, .18, 1, .18, 0], 3: [0, 1, .48, 1, .48, 1, .2, .58, .2, .58, .48, .3, .48, .3, .25, 0, .25, 0, 0, .1], 4: [.4, 0, .4, 1, .4, 1, 0, .3, 0, .3, .55, .3], 6: [.45, 1, 0, .4, 0, .4, .1, 0, .1, 0, .42, 0, .42, 0, .48, .35, .48, .35, .05, .5], 9: [.05, 0, .5, .6, .5, .6, .4, 1, .4, 1, .08, 1, .08, 1, .02, .65, .02, .65, .45, .5], '.': [0, 0, 0, .09], '-': [0, .5, .3, .5] };
const base = { Ī: 'I', Ē: 'E', Ā: 'A', Ū: 'U', Š: 'S', Ž: 'Z', Ņ: 'N', Ģ: 'G', Ķ: 'K', Ļ: 'L', Č: 'C' };
/** writes centred on u; h = height of the letters */
export function text(F, s, u, v, h, d, col, mat = M.GOLD, bold = .1) { const w = c => c === ' ' ? .42 : Math.max(...(G[base[c] || c] || [0]).filter((_, i) => i % 2 === 0)) + .24, W = [...s].reduce((a, c) => a + w(c), 0) * h; let x = u - W / 2; for (const c of s) { const g = [...(G[base[c] || c] || [])]; if ('ĪĒĀŪ'.includes(c)) g.push(0, 1.18, .4, 1.18); for (let i = 0; i < g.length; i += 4) { const a = [x + g[i] * h, v + g[i + 1] * h], b = [x + g[i + 2] * h, v + g[i + 3] * h], l = hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l * h * bold / 2, ty = (b[1] - a[1]) / l * h * bold / 2; quad(F, [a[0] - tx + ty, a[1] - ty - tx, d], [b[0] + tx + ty, b[1] + ty - tx, d], [b[0] + tx - ty, b[1] + ty + tx, d], [a[0] - tx - ty, a[1] - ty + tx, d], col, mat); } x += w(c) * h; } return W; }
/** wall lantern on an arm, with its lamp */
export function lantern(F, u, v, lights, { col = [.04, .04, .04], arm = .55, s = 1, glow = 9 } = {}) { const m = F.m, p = F.P(u, v, arm), q = F.P(u, v + .3 * s, 0), r = F.P(u, v + .42 * s, arm), y = yawOf(F); m.tube(q, r, .02, .02, 5, col, M.METAL); m.tube(F.P(u, v, .02), F.P(u, v + .32 * s, arm * .6), .014, .014, 4, col, M.METAL); pyramid(m, [p[0], p[1] - .12 * s, p[2]], [[.07 * s, 0], [.12 * s, .34 * s]], y, [1, .82, .5], M.LAMP); pyramid(m, [p[0], p[1] + .22 * s, p[2]], [[.15 * s, 0], [.05 * s, .13 * s], [0, .2 * s]], y, col, M.METAL); lights?.push([p[0], p[1], p[2], glow]); }
/** the whole outline of a building as plain foot */
export const local = (O, X) => { const l = hypot(...X), x = [X[0] / l, X[1] / l]; return (a, b) => [O[0] + x[0] * a - x[1] * b, O[1] + x[1] * a + x[0] * b]; };
export { M, P as PLASTER };
/** window of two lights under a round head with a ring between them; d = depth of the glass, t = cross bars */
export function twin(F, h, d, { col = [.08, .06, .05], w = .08, t = [], mat = M.WOOD, kind = 0, pier = 0 } = {}) { const r = h.w / 2, e = d + .07; sash(F, h, d, { col, w, t, mat, kind }); box(F, h.c - w / 2 - pier, h.sill, h.c + w / 2 + pier, h.top + .02, d, e + .02 + pier, col, 'lr', mat); const band = (p, closed) => strip(F, p, [[-w / 2, d], [-w / 2, e], [w / 2, e], [w / 2, d]], col, { mat, closed }); for (const s of [-1, 1]) band(arc(h.c + s * r / 2, h.top, r, h.rise * .5, 6)); const q = r * .3, y = h.top + h.rise * .66; band(range(11, i => [h.c - cos(PI * i / 5) * q, y + sin(PI * i / 5) * q * h.rise / r]), true); }
/** what is left of u0..u1 at height v beside the openings; ex = [[u => reach], ...]: objects { c, lo, hi, at(v) } with at = half width there */
export const free = (u0, u1, v0, v1, ex) => { let S = [[u0, u1]]; for (const x of ex) { if (v1 <= x.lo + .02 || v0 >= x.hi - .02) continue; const r = x.at((v0 + v1) / 2, v0, v1); if (r <= 0) continue; S = S.flatMap(([a, b]) => [[a, min(b, x.c - r)], [max(a, x.c + r), b]].filter(([p, q]) => q - p > .06)); } return S; };
/** rows of blocks with sloping edges: rustic stone */
export function rustic(F, u0, u1, v0, v1, n, ex, col, { len = 1.05, d = .1, gap = .05, bev = .09, mat = P } = {}) { for (let k = 0; k < n; k++) { const a = lerp(v0, v1, k / n) + gap / 2, b = lerp(v0, v1, (k + 1) / n) - gap / 2; for (const [p, q] of free(u0, u1, a, b, ex)) { const c = max(1, round((q - p) / len)), s = (q - p) / c, off = q - p > 2 * len && k % 2 ? s / 2 : 0, cut = [p, ...range(off ? c : c - 1, i => p + (off || s) + i * s), q]; for (let i = 0; i + 1 < cut.length; i++) { const x = cut[i] + (i ? gap / 2 : 0), y = cut[i + 1] - (i + 2 < cut.length ? gap / 2 : 0), g = min(bev, (y - x) / 3), O = [[x, a, 0], [y, a, 0], [y, b, 0], [x, b, 0]], I = [[x + g, a + g, d], [y - g, a + g, d], [y - g, b - g, d], [x + g, b - g, d]]; quad(F, ...I, col, mat); for (let j = 0; j < 4; j++) quad(F, O[j], O[(j + 1) % 4], I[(j + 1) % 4], I[j], col, mat); } } } }
/** joints of smooth ashlar */
export function ashlar(F, u0, u1, v0, v1, n, ex, col, { len = 1.2, w = .035, d = .004 } = {}) { const h = (v1 - v0) / n; for (let k = 0; k <= n; k++) { const y = v0 + k * h; if (k < n || v1 - y > .01) for (const [p, q] of free(u0, u1, y - w / 2, y + w / 2, ex)) rect(F, p, y - w / 2, q, y + w / 2, d, col); if (k < n) for (const [p, q] of free(u0, u1, y, y + h, ex)) { const c = round((q - p) / len); for (let i = 0; i < c + (k % 2); i++) { const u = p + (i + (k % 2 ? .5 : 1)) * (q - p) / c; if (c && u < q - .15 && u > p + .15) rect(F, u - w / 2, y + w / 2, u + w / 2, y + h - w / 2, d, col); } } } }
/** wedge stones round an arch */
export function wedges(F, c, y, r, R, n, d, col, { mat = P, rise = r, gap = .06 } = {}) { const k = rise / r, A = (a, q) => [c - cos(a) * q, y + sin(a) * q * (q === r ? k : (R - r + rise) / R)]; for (let i = 0; i < n; i++) { const a = PI * (i + gap) / n, b = PI * (i + 1 - gap) / n, q = [A(a, r), A(b, r), A(b, R), A(a, R)]; plate(F, q, 0, d, col, { mat }); } }
