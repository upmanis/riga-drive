// Building along a bridge: every point is [s, d, y], s metres along the axis, d metres to the right of it, y metres above sea level. Used by the models of Vanšu tilts and Akmens tilts.
import { M, add, cross, mul, norm, sub } from '../../../tools/geom.mjs';
const { abs, floor, hypot, max, min, round, ceil } = Math;
export const mix = (a, b, t) => [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * t), lerp = (a, b, t) => a + (b - a) * t;
/** value of a table [[x, y], ...] at x */
export const table = (T, x) => { let i = 1; while (i < T.length - 1 && T[i][0] < x) i++; const [a, b] = [T[i - 1], T[i]]; return lerp(a[1], b[1], min(1, max(0, (x - a[0]) / (b[0] - a[0])))); };
/** smooth noise 0..1 along a line, the same for every tile */
const h1 = n => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); n = Math.imul(n ^ n >>> 12, 0x297a2d39); return ((n ^ n >>> 15) >>> 0) / 4294967296; };
export const wave = (x, seed = 0) => { const i = floor(x), t = x - i, k = t * t * (3 - 2 * t); return lerp(h1(i * 7919 + seed * 104729 + 11), h1((i + 1) * 7919 + seed * 104729 + 11), k); }, dice = (i, seed = 0) => h1(i * 7919 + seed * 104729 + 11);

export class Frame {
  /** sides: distances d where the height of the pavement is read */
  constructor(ctx, A, sides, mesh = ctx.mesh) { Object.assign(this, { ctx, A, sides, m: mesh, memo: new Map() }); }
  to(mesh) { const f = new Frame(this.ctx, this.A, this.sides, mesh); f.memo = this.memo; return f; }
  P([s, d, y]) { return this.A.at(s, d, y); }
  own(s, d = 0) { return this.ctx.own(this.A.at(s, d)); }
  /** top of the pavement at s: the middle one of several heights on both sides, so that ragged spots of the scan do not show in the railings */
  h(s) { const k = floor(s), a = this.h1(k), b = this.h1(k + 1); return a + (b - a) * (s - k); }
  h1(k) { let v = this.memo.get(k); if (v === undefined) { const l = []; for (const q of [-1, 0, 1]) for (const d of this.sides) l.push(this.ctx.top(...this.A.at(k + q, d))); v = l.sort((a, b) => a - b)[l.length >> 1]; this.memo.set(k, v); } return v; }
  top(s, d) { return this.ctx.top(...this.A.at(s, d)); }
  low(s, d) { return this.ctx.low(...this.A.at(s, d)); }
  /** height of what one stands on: the road lies a kerb lower than the pavement */
  floor(s, d) { const p = this.A.at(s, d); return this.ctx.top(...p) - (this.ctx.onRoad(...p) > 0 ? .12 : 0); }
  way(v, s = 0) { const u = this.A.dir(s), w = this.A.side(s); return [u[0] * v[0] + w[0] * v[1], v[2], u[1] * v[0] + w[1] * v[1]]; }
  /** four corners in order round the edge; out: roughly where the face looks, [s, d, y] */
  quad(p, out, col, mat = M.PLASTER, uv) {
    let q = p.map(a => this.P(a)); const n = norm(cross(sub(q[1], q[0]), sub(q[2], q[0]).map((v, k) => v + q[3][k] - q[1][k]))), o = this.way(out, p[0][0]);
    if (!uv) { const flat = abs(n[1]) > .7, along = abs(p[1][0] - p[0][0]) + abs(p[2][0] - p[1][0]) > .02 && abs(n[0] * o[0] + n[2] * o[2]) < 2 && max(...p.map(a => a[0])) - min(...p.map(a => a[0])) > (max(...p.map(a => a[1])) - min(...p.map(a => a[1]))) * (flat ? 0 : 1); uv = p.map(a => flat ? [a[0], a[1]] : [along ? a[0] : a[1], a[2]]); }
    if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) { q = [q[0], q[3], q[2], q[1]]; uv = [uv[0], uv[3], uv[2], uv[1]]; }
    this.m.quad(...q, uv, col, mat);
  }
  /** block between s0..s1 and d0..d1; y0, y1: bottom and top as numbers or functions of (s, d). skip: faces to leave out, s S d D y Y (small = the lower end) */
  box(s0, s1, d0, d1, y0, y1, col, mat = M.PLASTER, skip = '') {
    const f = v => typeof v === 'function' ? v : () => v, a = f(y0), b = f(y1), B = (s, d) => [s, d, a(s, d)], T = (s, d) => [s, d, b(s, d)], q = (k, p, o) => { if (!skip.includes(k)) this.quad(p, o, col, mat); };
    q('s', [B(s0, d0), B(s0, d1), T(s0, d1), T(s0, d0)], [-1, 0, 0]); q('S', [B(s1, d0), B(s1, d1), T(s1, d1), T(s1, d0)], [1, 0, 0]);
    q('d', [B(s0, d0), B(s1, d0), T(s1, d0), T(s0, d0)], [0, -1, 0]); q('D', [B(s0, d1), B(s1, d1), T(s1, d1), T(s0, d1)], [0, 1, 0]);
    q('Y', [T(s0, d0), T(s1, d0), T(s1, d1), T(s0, d1)], [0, 0, 1]); q('y', [B(s0, d0), B(s1, d0), B(s1, d1), B(s0, d1)], [0, 0, -1]);
  }
  tube(a, b, r, col, seg = 5, mat = M.METAL, r1 = r) { this.m.tube(this.P(a), this.P(b), r, r1, seg, col, mat); }
  /** skin between rings of [s, d, y] with equally many corners; cap: close the top. col may depend on the ring */
  loft(rings, col, mat = M.PLASTER, cap = true) {
    let a = 0; const r0 = rings[0]; r0.forEach((p, i) => { const q = r0[(i + 1) % r0.length]; a += p[0] * q[1] - q[0] * p[1]; }); if (a > 0) rings = rings.map(r => [...r].reverse());
    for (let k = 0; k + 1 < rings.length; k++) { const c = typeof col === 'function' ? col(k) : col; let u = 0; rings[k].forEach((p, i) => { const j = (i + 1) % rings[k].length, q = rings[k][j], P = rings[k + 1], w = hypot(q[0] - p[0], q[1] - p[1]); if (w + hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) < .002) return; this.m.quad(this.P(p), this.P(q), this.P(P[j]), this.P(P[i]), [[u, p[2]], [u + w, q[2]], [u + w, P[j][2]], [u, P[i][2]]], c, mat); u += w; }); }
    if (cap) { const t = rings.at(-1), y = new Map(t.map(p => { const q = this.A.at(p[0], p[1]); return [q.join(), p[2]]; })); this.m.polygon([t.map(p => this.A.at(p[0], p[1]))], (x, z) => y.get([x, z].join()), typeof col === 'function' ? col(rings.length - 2) : col, mat); }
  }
  /** calls f(a, b) for the pieces of about `step` metres between s0 and s1 that this tile makes */
  run(s0, s1, step, f, d = 0) { const n = max(1, round((s1 - s0) / step)); for (let k = 0; k < n; k++) { const a = lerp(s0, s1, k / n), b = lerp(s0, s1, (k + 1) / n); if (this.own((a + b) / 2, d)) f(a, b, k); } }
  /** colliders along a line of [s, d] */
  fence(l, kind, level, y = 0) { for (let i = 0; i + 1 < l.length; i++) { const [a, b] = [l[i], l[i + 1]], n = max(1, ceil(hypot(b[0] - a[0], b[1] - a[1]) / 8)); for (let k = 0; k < n; k++) { const p = [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)], q = [lerp(a[0], b[0], (k + 1) / n), lerp(a[1], b[1], (k + 1) / n)], c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (this.own(...c)) this.ctx.solid(this.A.at(...p), this.A.at(...q), kind, level, level === 1 ? this.h(c[0]) : y || this.low(...c), level === 1 && kind === 1 ? 1.1 : 0); } } }
}

/** Something that follows the edge of the deck: t metres from p towards q, o metres outwards, y metres above the pavement. s of both ends is known, so the height follows the deck. */
export class Edge {
  constructor(F, p, q, n) { const [a, b] = [F.A.near(p), F.A.near(q)]; Object.assign(this, { F, m: F.m, p, n, a, b, L: hypot(q[0] - p[0], q[1] - p[1]) }); this.u = [(q[0] - p[0]) / this.L, (q[1] - p[1]) / this.L]; /* +1: seen from outside, t runs to the right */ this.sign = this.u[0] * n[1] - this.u[1] * n[0] > 0 ? 1 : -1; }
  s(t) { return lerp(this.a[0], this.b[0], t / this.L); }
  h(t) { return this.F.h(this.s(t)); }
  P(t, o, y) { return [this.p[0] + this.u[0] * t + this.n[0] * o, this.h(t) + y, this.p[1] + this.u[1] * t + this.n[1] * o]; }
  own(t) { return this.F.ctx.own([this.p[0] + this.u[0] * t - this.n[0] * .3, this.p[1] + this.u[1] * t - this.n[1] * .3]); }
  /** a bar with the profile [[o, y], ...], given clockwise as seen looking along +t with the outside on the right; open: do not close it */
  sweep(t0, t1, prof, col, mat = M.METAL, open = false) { const n = prof.length; for (let i = 0; i < n - (open ? 1 : 0); i++) { const [a, b] = [prof[i], prof[(i + 1) % n]], q = [this.P(t0, ...a), this.P(t1, ...a), this.P(t1, ...b), this.P(t0, ...b)], w = hypot(b[0] - a[0], b[1] - a[1]), uv = [[t0, a[1]], [t1, a[1]], [t1, a[1] + w], [t0, a[1] + w]]; if (this.sign > 0) this.m.quad(q[3], q[2], q[1], q[0], [uv[3], uv[2], uv[1], uv[0]], col, mat); else this.m.quad(...q, uv, col, mat); } }
  /** block t0..t1, o0..o1, y0..y1 above the pavement; ends: also close it at both ends */
  block(t0, t1, o0, o1, y0, y1, col, mat = M.METAL, ends = true, under = false) {
    const f = (p, out) => { const q = p.map(v => this.P(...v)), n = cross(sub(q[1], q[0]), sub(q[2], q[0])), o = [this.u[0] * out[0] + this.n[0] * out[1], out[2], this.u[1] * out[0] + this.n[1] * out[1]], uv = p.map(v => out[2] ? [v[0], v[1]] : out[0] ? [v[1], v[2]] : [v[0], v[2]]); if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) this.m.quad(q[0], q[3], q[2], q[1], [uv[0], uv[3], uv[2], uv[1]], col, mat); else this.m.quad(...q, uv, col, mat); };
    f([[t0, o1, y0], [t1, o1, y0], [t1, o1, y1], [t0, o1, y1]], [0, 1, 0]); f([[t0, o0, y0], [t1, o0, y0], [t1, o0, y1], [t0, o0, y1]], [0, -1, 0]); if (ends) { f([[t0, o0, y0], [t0, o1, y0], [t0, o1, y1], [t0, o0, y1]], [-1, 0, 0]); f([[t1, o0, y0], [t1, o1, y0], [t1, o1, y1], [t1, o0, y1]], [1, 0, 0]); } f([[t0, o0, y1], [t1, o0, y1], [t1, o1, y1], [t0, o1, y1]], [0, 0, 1]); if (under) f([[t0, o0, y0], [t1, o0, y0], [t1, o1, y0], [t0, o1, y0]], [0, 0, -1]);
  }
  /** cast strap in the plane of the railing from (t0, y0) to (t1, y1), w wide, between o0 and o1; rim: also its two narrow sides */
  strap(t0, y0, t1, y1, w, o0, o1, col, rim = false, mat = M.METAL) {
    const l = hypot(t1 - t0, y1 - y0), a = -(y1 - y0) / l * w / 2, b = (t1 - t0) / l * w / 2, c = [[t0 - a, y0 - b], [t1 - a, y1 - b], [t1 + a, y1 + b], [t0 + a, y0 + b]], q = (o, k) => k.map(i => this.P(c[i][0], o, c[i][1])), uv = [[0, 0], [l, 0], [l, w], [0, w]], s = this.sign > 0;
    this.m.quad(...q(o1, s ? [0, 1, 2, 3] : [3, 2, 1, 0]), uv, col, mat); this.m.quad(...q(o0, s ? [3, 2, 1, 0] : [0, 1, 2, 3]), uv, col, mat);
    if (rim) for (const [i, j] of [[0, 1], [2, 3]]) { const e = [this.P(c[i][0], o0, c[i][1]), this.P(c[j][0], o0, c[j][1]), this.P(c[j][0], o1, c[j][1]), this.P(c[i][0], o1, c[i][1])]; this.m.quad(...(s ? e : e.reverse()), uv, col, mat); }
  }
  /** upright flat bar with a ridge at the back: 6 triangles, closed from all sides */
  slat(t, w, o, deep, y0, y1, c0, c1 = c0, mat = M.METAL) {
    const N = this.n, U = this.u, g = [[-w / 2, 0, .35, .93], [w / 2, 0, -.35, .93], [0, -deep, 0, -1]], s = this.m.n;
    for (const [dt, dq, a, b] of g) { const nn = [-U[0] * a + N[0] * b, 0, -U[1] * a + N[1] * b]; for (const [y, c] of [[y0, c0], [y1, c1]]) this.m.vert(this.P(t + dt, o + dq, y), nn, [t + dt, y], c, mat); }
    for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) { const a = s + i * 2, b = s + j * 2; if (this.sign > 0) { this.m.tri(a, b, b + 1); this.m.tri(a, b + 1, a + 1); } else { this.m.tri(b, a, a + 1); this.m.tri(b, a + 1, b + 1); } }
  }
}

/** Guard rail: a folded steel band on posts, at distance d (a number or a function of s) from s0 to s1; face: the side of the cars, -1 towards smaller d. free(s): may it stand here? */
export function guardRail(F, d, s0, s1, face, { col, post = col, gap = 2, base = 0, solid = true, free = () => true }) {
  const f = typeof d === 'function' ? d : () => d, at = (s, o, y) => [s, f(s) + o * face, F.floor(s, f(s)) + base + y], W = [[.03, .44], [.11, .5], [.03, .58], [.11, .67], [.03, .75]], back = [[0, .75], [0, .44]];
  F.run(s0, s1, 8, (a, b) => { if (!free((a + b) / 2)) return; const n = max(1, round((b - a) / 4));
    for (let k = 0; k < n; k++) { const p = lerp(a, b, k / n), q = lerp(a, b, (k + 1) / n); for (let i = 0; i < 4; i++) F.quad([at(p, ...W[i]), at(q, ...W[i]), at(q, ...W[i + 1]), at(p, ...W[i + 1])], [0, face, i % 2 ? -.6 : .6].map((v, j) => j === 2 ? -v : v), col, M.METAL); F.quad([at(p, ...back[0]), at(q, ...back[0]), at(q, ...back[1]), at(p, ...back[1])], [0, -face, 0], col, M.METAL); F.quad([at(p, ...W[4]), at(q, ...W[4]), at(q, ...back[0]), at(p, ...back[0])], [0, 0, 1], col, M.METAL); }
    for (let s = a + gap / 2; s < b; s += gap) { const d = f(s), y = F.floor(s, d) + base, [o0, o1] = [-.12 * face, 0].sort((x, z) => x - z); F.box(s - .05, s + .05, d + o0, d + o1, y - .05, y + .7, post, M.METAL, 'y'); }
    for (const [s, e] of [[a, a - s0 < .1 || !free(a - 1)], [b, s1 - b < .1 || !free(b + 1)]]) if (e) { const d = f(s), [o0, o1] = [.002 * face, .108 * face].sort((x, z) => x - z), y = F.floor(s, d) + base; F.box(s - .02, s + .02, d + o0, d + o1, y + .43, y + .755, col, M.METAL); }
    if (solid) F.ctx.solid(F.A.at(a, f(a)), F.A.at(b, f(b)), 1, 1, F.h((a + b) / 2), base + .75); }, f((s0 + s1) / 2));
}
