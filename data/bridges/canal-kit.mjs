// Parts shared by the small bridges: a face to build on, stone arches, beams, parapets, railings and lamps. Used by the models in the folders beside this file.
// A Side is one long side of a bridge: s metres from its left end (seen from the water), y metres above sea level, o metres out of the wall.
import { M, hex, rng } from '../../tools/geom.mjs'; import { axis } from '../../tools/bridges.mjs';
const { PI, cos, sin, sqrt, hypot, max, min, round, floor, ceil } = Math;
export const C = { CONCRETE: [.36, .35, .33], PALE: [.47, .45, .41], GREY: hex('#8f8c86'), DARK: hex('#5d5a56'), PINK: hex('#b5a197'), TERRA: hex('#b4653c'), TERRA2: hex('#c98548'), BRICK: hex('#b7a183'), IRON: [.018, .02, .02], STEEL: [.3, .31, .31], GLOBE: [1, .9, .72], LANTERN: [1, .78, .48] };
/** level of the canal in the scan */ export const CANAL = .45;

export class Side {
  /** p → q with the water side to the right of it */
  constructor(ctx, p, q) { Object.assign(this, { ctx, m: ctx.mesh, A: axis([p, q]) }); this.L = this.A.L; this.memo = new Map(); this.usual = -99; if (this.L < 25) { const l = []; for (let k = 1; k < 12; k++) l.push(this.h(this.L * k / 12)); this.memo.clear(); this.usual = l.sort((a, b) => a - b)[5]; } }
  /** everything stands 4 cm outside the outline of the map, because the edge of the terrain hangs down there */
  P(s, y, o = 0) { return this.A.at(s, o + .04, y); }
  own(s, o = -.5) { return this.ctx.own(this.A.at(s, o)); }
  /** height of the pavement along the edge. The scan is ragged in the outermost metre of a deck, so this is the middle one of several heights further in; a short bridge is level, or nearly so. */
  h(s) { const k = round(s * 4); let v = this.memo.get(k); if (v === undefined) { const l = []; for (const o of [-1.8, -2.4, -3]) for (const d of [-1.5, 0, 1.5]) l.push(this.ctx.top(...this.A.at(min(this.L, max(0, k / 4 + d)), o))); v = l.sort((a, b) => a - b)[4]; if (this.L < 25) v = max(v, this.usual - .12); this.memo.set(k, v); } return v; }
  low(s, o = .3) { return this.ctx.low(...this.A.at(s, o)); }
  quad(a, b, c, d, uv, col, mat = M.STONE, e) { this.m.quad(this.P(...a), this.P(...b), this.P(...c), this.P(...d), uv, col, mat, e); }
  /** upright piece of wall; the heights may differ at both ends */
  wall(s0, s1, y0, y1, col, mat = M.STONE, o = 0, z0 = y0, z1 = y1) { this.quad([s0, y0, o], [s1, z0, o], [s1, z1, o], [s0, y1, o], [[s0, y0], [s1, z0], [s1, z1], [s0, y1]], col, mat); }
  /** block from s0 to s1 whose bottom and top may slope: y0, y1 at s0 and z0, z1 at s1. skip: faces to leave out, of f(ront) b(ack) l(eft) r(ight) t(op) u(nder) */
  block(s0, s1, y0, y1, o0, o1, col, mat = M.STONE, skip = '', z0 = y0, z1 = y1) {
    const has = f => !skip.includes(f), q = (...a) => this.quad(...a, col, mat), w = o1 - o0;
    if (has('f')) q([s0, y0, o1], [s1, z0, o1], [s1, z1, o1], [s0, y1, o1], [[s0, y0], [s1, z0], [s1, z1], [s0, y1]]);
    if (has('b')) q([s1, z0, o0], [s0, y0, o0], [s0, y1, o0], [s1, z1, o0], [[s1, z0], [s0, y0], [s0, y1], [s1, z1]]);
    if (has('l')) q([s0, y0, o0], [s0, y0, o1], [s0, y1, o1], [s0, y1, o0], [[0, y0], [w, y0], [w, y1], [0, y1]]);
    if (has('r')) q([s1, z0, o1], [s1, z0, o0], [s1, z1, o0], [s1, z1, o1], [[0, z0], [w, z0], [w, z1], [0, z1]]);
    if (has('t')) q([s0, y1, o1], [s1, z1, o1], [s1, z1, o0], [s0, y1, o0], [[s0, 0], [s1, 0], [s1, w], [s0, w]]);
    if (has('u')) q([s0, y0, o0], [s1, z0, o0], [s1, z0, o1], [s0, y0, o1], [[s0, 0], [s1, 0], [s1, w], [s0, w]]);
  }
  bar(a, b, r, col = C.IRON, seg = 4, mat = M.METAL) { this.m.tube(this.P(...a), this.P(...b), r, r, seg, col, mat); }
  /** calls f(s0, s1, y0, y1, joints, k) for pieces of about `step` metres that this tile makes; y = height of the pavement at both ends, joints = the ends (l, r) where another piece follows */
  run(s0, s1, step, f) { const n = max(1, round((s1 - s0) / step)); for (let k = 0; k < n; k++) { const a = s0 + (s1 - s0) * k / n, b = s0 + (s1 - s0) * (k + 1) / n; if (this.own((a + b) / 2)) f(a, b, this.h(a), this.h(b), (k ? 'l' : '') + (k < n - 1 ? 'r' : ''), k); } }
}

// ---------- stone arch ----------
/** height of the arch u metres from its middle; ys = springing, yc = crown, a = half the span */
export const segment = ({ a, ys, yc }) => { const f = yc - ys, R = (a * a + f * f) / (2 * f); return u => yc - R + sqrt(max(0, R * R - u * u)); };
export const basket = ({ a, ys, yc }) => u => ys + (yc - ys) * sqrt(max(0, 1 - (u / a) ** 2)) ** .9;
/** The wall around the opening, its ring of voussoirs and the piers of the opening. arch: { c, a, ys, yc, curve }, top(s): upper end of the wall */
export function archWall(f, arch, { top, foot = -1.2, col = C.PINK, stones = 29, ring = .62, dark = C.DARK, light = C.GREY, rough = .1 }) {
  const { c, a } = arch, Y = arch.curve(arch), N = 24, at = k => -a * cos(PI * k / N);
  if (!f.own(c)) return;
  for (let k = 0; k < N; k++) { const u = at(k), v = at(k + 1); f.wall(c + u, c + v, Y(u), top(c + u), col, M.STONE, 0, Y(v), top(c + v)); }
  // voussoirs: rough dark stones with smooth narrow ones between them, along the length of the curve
  const pts = [[0, -a]]; for (let k = 1; k <= 200; k++) { const u = -a + 2 * a * k / 200, p = pts.at(-1); pts.push([p[0] + hypot(u - p[1], Y(u) - Y(p[1])), u]); } const S = pts.at(-1)[0], where = t => { const q = pts.find(p => p[0] >= t - 1e-9) ?? pts.at(-1); return q[1]; };
  const nrm = u => { const e = .02, d = (Y(min(a, u + e)) - Y(max(-a, u - e))) / (min(a, u + e) - max(-a, u - e)), l = hypot(d, 1); return [-d / l, 1 / l]; }, R = rng(round(c * 7 + stones));
  for (let k = 0; k < stones * 2 - 1; k++) { const big = k % 2 === 0, w = S / (stones + (stones - 1) * .3), t0 = (ceil(k / 2) + floor(k / 2) * .3) * w, t1 = t0 + w * (big ? 1 : .3), u0 = where(t0), u1 = where(t1), n0 = nrm(u0), n1 = nrm(u1), o = big ? rough + R() * .05 : .05, r = ring + (big ? .04 : 0), sh = .8 + R() * .4, col = big ? dark.map(v => v * sh) : light;
    const A = [c + u0, Y(u0)], B = [c + u1, Y(u1)], D = [A[0] + n0[0] * r, A[1] + n0[1] * r], E = [B[0] + n1[0] * r, B[1] + n1[1] * r], uv = [[0, 0], [1, 0], [1, 1], [0, 1]], m = [(A[0] + B[0] + D[0] + E[0]) / 4, (A[1] + B[1] + D[1] + E[1]) / 4], i = p => [p[0] + (m[0] - p[0]) * .22, p[1] + (m[1] - p[1]) * .16], [a2, b2, e2, d2] = [A, B, E, D].map(i), mat = M.GRANITE;
    if (big) { f.quad([...a2, o], [...b2, o], [...e2, o], [...d2, o], uv, col, mat); for (const [p, q, p2, q2] of [[A, B, a2, b2], [B, E, b2, e2], [E, D, e2, d2], [D, A, d2, a2]]) f.quad([...p, .04], [...q, .04], [...q2, o], [...p2, o], uv, col, mat); } else f.quad([...A, o], [...B, o], [...E, o], [...D, o], uv, col, mat);
    f.quad([...A, 0], [...B, 0], [...B, .05], [...A, .05], uv, col, mat); f.quad([...E, 0], [...D, 0], [...D, .05], [...E, .05], uv, col, mat); }
}
/** The vault between two sides, and the walls of the opening below it. The second arch looks the other way, so its u runs backwards. */
export function vault(f, g, A, B, { foot = -1.2, col = C.GREY, wall = C.GREY, step = 9 } = {}) {
  const N = 20, YA = A.curve(A), YB = B.curve(B), n = max(1, round(hypot(...[0, 2].map(i => f.P(A.c, 0)[i] - g.P(B.c, 0)[i])) / step)), at = (t, k) => { const w = -cos(PI * k / N), p = f.P(A.c + A.a * w, YA(A.a * w)), q = g.P(B.c - B.a * w, YB(-B.a * w)); return p.map((v, i) => v + (q[i] - v) * t); };
  for (let j = 0; j < n; j++) { const t0 = j / n, t1 = (j + 1) / n, m = at((t0 + t1) / 2, N / 2); if (!f.ctx.own([m[0], m[2]])) continue;
    for (let k = 0; k < N; k++) { const [a, b, c, d] = [at(t0, k), at(t1, k), at(t1, k + 1), at(t0, k + 1)], L = hypot(b[0] - a[0], b[2] - a[2]), v0 = k * .7; f.m.quad(b, c, d, a, [[L * (j + 1), v0], [L * (j + 1), v0 + .7], [L * j, v0 + .7], [L * j, v0]], col, M.STONE); }
    for (const k of [0, N]) { const a = at(t0, k), b = at(t1, k), L = hypot(b[0] - a[0], b[2] - a[2]), q = [[a[0], foot, a[2]], [b[0], foot, b[2]], b, a], uv = [[0, foot], [L, foot], [L, b[1]], [0, a[1]]]; if (!k) f.m.quad(...q, uv, wall, M.STONE); else f.m.quad(q[1], q[0], q[3], q[2], uv, wall, M.STONE); } }
}
// ---------- edges and railings ----------
/** border stone that closes the edge of the deck: from `inn` metres inside to `out` outside, `up` above the pavement, `down` below it */
export const border = (f, s0, s1, { inn = 1, out = .12, up = .03, down = .3, col = C.GREY, mat = M.GRANITE } = {}) => f.run(s0, s1, 3, (a, b, y, z, j) => f.block(a, b, y - down, y + up, -inn, out, col, mat, j, z - down, z + up));
/** closed parapet of stone with a coping */
export const parapet = (f, s0, s1, { h = 1, o0 = -.42, o1 = -.02, col = C.PINK, cap = C.GREY } = {}) => f.run(s0, s1, 3, (a, b, y, z, j) => { f.block(a, b, y - .2, y + h - .14, o0, o1, col, M.STONE, j + 'tu', z - .2, z + h - .14); f.block(a, b, y + h - .14, y + h, o0 - .06, o1 + .06, cap, M.GRANITE, j, z + h - .14, z + h); });
/** points of a circle or part of one; of a scroll that winds inwards */
export const circle = (x, y, r, n = 12, from = 0, to = 2 * PI) => Array.from({ length: n + 1 }, (_, k) => { const a = from + (to - from) * k / n; return [x + cos(a) * r, y + sin(a) * r]; });
export const spiral = (x, y, r, from, turns, n = 10, end = .3) => Array.from({ length: n + 1 }, (_, k) => { const a = from + turns * 2 * PI * k / n, q = r * (1 - (1 - end) * k / n); return [x + cos(a) * q, y + sin(a) * q]; });
/** points of a smooth line through the given ones */
export const smooth = (l, n = 4) => { const out = []; for (let i = 0; i + 1 < l.length; i++) { const [a, b, c, d] = [l[max(0, i - 1)], l[i], l[i + 1], l[min(l.length - 1, i + 2)]]; for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } } out.push(l.at(-1)); return out; };
/** A flat iron bar bent along a line of points [s, height above the pavement]: w wide in the plane of the railing, d thick across it. ends: closed ends */
export function stroke(f, Y, pts, w, d, o, col, mat = M.METAL, ends = false) {
  const n = pts.length, loop = n > 3 && hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < 1e-6, dirAt = (i, j) => { const x = pts[j][0] - pts[i][0], y = pts[j][1] - pts[i][1], l = hypot(x, y) || 1; return [x / l, y / l]; };
  const off = pts.map((p, i) => { const a = i ? dirAt(i - 1, i) : loop ? dirAt(n - 2, n - 1) : dirAt(0, 1), b = i < n - 1 ? dirAt(i, i + 1) : loop ? dirAt(0, 1) : a, t = [a[0] + b[0], a[1] + b[1]], l = hypot(...t) || 1, u = [t[0] / l, t[1] / l], k = min(1.6, 1 / max(.3, u[0] * a[0] + u[1] * a[1])) * w / 2; return [-u[1] * k, u[0] * k]; });
  const V = (i, e, z) => { const x = pts[i][0] + off[i][0] * e, y = pts[i][1] + off[i][1] * e; return [x, Y(pts[i][0]) + y, o + z * d / 2]; }, q = (...a) => f.quad(...a, null, col, mat);
  for (let i = 0; i + 1 < n; i++) { const j = i + 1; q(V(i, -1, 1), V(j, -1, 1), V(j, 1, 1), V(i, 1, 1)); q(V(j, -1, -1), V(i, -1, -1), V(i, 1, -1), V(j, 1, -1)); q(V(i, 1, 1), V(j, 1, 1), V(j, 1, -1), V(i, 1, -1)); q(V(j, -1, 1), V(i, -1, 1), V(i, -1, -1), V(j, -1, -1)); }
  if (ends && !loop) { q(V(0, -1, -1), V(0, -1, 1), V(0, 1, 1), V(0, 1, -1)); const e = n - 1; q(V(e, -1, 1), V(e, -1, -1), V(e, 1, -1), V(e, 1, 1)); }
}
/** A railing made of one repeated panel. draw(put, w, k): put(points, width, thickness, colour, ends) with s from the left end of the panel; o: the middle of the railing */
export const iron = (f, s0, s1, { unit, o = -.2, lift = 0, col = C.IRON, mat = M.METAL }, draw) => f.run(s0, s1, unit, (a, b, y, z, j, k) => { const Y = s => y + (z - y) * (s - a) / (b - a) + lift; draw((pts, w, d = w, c = col, ends = false) => stroke(f, Y, pts.map(p => [p[0] + a, p[1]]), w, d, o, c, mat, ends), b - a, k, a, Y); });
/** Forged railing of the bridge of Maskavas iela: crossed bows that end in scrolls, rings between the two upper rails, scrolls at the feet of the posts */
export function scrolls(f, s0, s1, { h = .95, o = -.2, unit = .82, lift = .16 } = {}) {
  iron(f, s0, s1, { unit, o, lift }, (put, w) => { const m = w / 2, r = h - .15; put([[0, h], [w, h]], .035, .05); put([[0, r], [w, r]], .022, .03); put([[0, .13], [w, .13]], .022, .03); put([[0, 0], [0, h]], .045, .045); put([[m, .13], [m, r]], .02, .02);
    for (const x of [0, m]) put(circle(x, r + .067, .045, 8), .016, .02); put([[-.04, .34], [.04, .34]], .035, .07);
    for (const [x, e] of [[0, 1], [w, -1]]) { put([...smooth([[x, r], [x + e * m * .55, r - .27], [x + e * m * .93, .36], [x + e * m * .8, .23]], 3), ...spiral(x + e * m * .66, .26, .06, e > 0 ? -.5 : PI + .5, -e * .8, 6)], .016, .022); put([...smooth([[x + e * m, r], [x + e * m * .45, r - .27], [x + e * m * .07, .36], [x + e * m * .2, .23]], 3), ...spiral(x + e * m * .34, .26, .06, e > 0 ? PI + .5 : -.5, e * .8, 6)], .016, .022); put(spiral(x + e * .085, .055, .06, PI / 2, -e * .9, 8), .015, .022); } });
}
/** Cast panels of 13. janvāra iela: two wheels of eight spokes in each, a band of scrolls above and one below, a thick handrail */
export function rosettes(f, s0, s1, { h = 1.05, o = -.2, unit = .98 } = {}) {
  iron(f, s0, s1, { unit, o, col: [.05, .058, .06] }, (put, w, k) => { const l = .06, u = w - l * 2, r = u / 4 - .012, v = .52; put([[0, h - .03], [w, h - .03]], .06, .11); put([[0, 0], [0, h - .06]], .04, .05); for (const y of [.1, .3, .74, .92]) put([[l, y], [w - l, y]], .018, .03); for (const x of [l, w / 2, w - l]) put([[x, .1], [x, .92]], .018, .03); for (const y of [.3, .74]) for (const x of [0, w - l]) put([[x, y], [x + l, y]], .02, .02);
    for (const c of [l + u / 4, w - l - u / 4]) { put(circle(c, v, r, 14), .022, .034); put(circle(c, v, .035, 6), .025, .04); for (let i = 0; i < 4; i++) { const a = i * PI / 4; put([[c - cos(a) * r, v - sin(a) * r], [c + cos(a) * r, v + sin(a) * r]], .02, .024); } for (const e of [-1, 1]) { put(spiral(c + e * .085, .83, .06, e > 0 ? PI : 0, e * 1, 8), .014, .024); put([[c, .11], [c + e * .1, .2], [c + e * .17, .12]], .016, .024); put(spiral(c + e * .075, .235, .045, -PI / 2, e * .9, 6), .014, .024); } } });
}

/** four corners in order round a face; n says which way it looks */
export function face(m, p, n, col, mat = M.PLASTER, uv) { const [a, b, , d] = p, u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - a[i]), back = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] < 0; m.quad(...(back ? [a, d, p[2], b] : p), uv && (back ? [uv[0], uv[3], uv[2], uv[1]] : uv), col, mat); }
/** Post of dressed stone with a cap, s metres along the side; returns the point on its top. courses: height of the layers, whose colours change a little */
export function pillar(f, s, { w = .8, d = w, o = -.4, h = 1.2, col = C.PINK, cap = col, courses = .24, up = .14, out = .07, mat = M.GRANITE } = {}) {
  const y = f.h(s), n = max(1, round((h - up) / courses)), R = rng(round(s * 31 + h * 100)); if (f.own(s)) { for (let k = 0; k < n; k++) { const e = k % 2 ? 0 : .008, v = .88 + R() * .22; f.block(s - w / 2 - e, s + w / 2 + e, k ? y + (h - up) * k / n : y - .2, y + (h - up) * (k + 1) / n, o - d / 2 - e, o + d / 2 + e, col.map(c => c * v), mat, 'u'); } f.block(s - w / 2 - out, s + w / 2 + out, y + h - up, y + h, o - d / 2 - out, o + d / 2 + out, cap, mat); }
  return f.P(s, y + h, o);
}
/** Railing of upright flat or square bars in frames between posts */
export const barRail = (f, s0, s1, { h = 1.05, o = -.2, unit = 2, gap = .12, bar = .014, post = .05, top = .05, low = .1, col = C.STEEL, lift = .05, deep = .03 } = {}) => iron(f, s0, s1, { unit, o, lift, col }, (put, w) => { const n = max(2, round(w / gap)); put([[0, h], [w, h]], top, top * 1.2); put([[0, low], [w, low]], .025, deep); put([[0, -.05], [0, h - top / 2]], post, post); for (let i = 1; i < n; i++) put([[w * i / n, low], [w * i / n, h - top / 2]], bar, deep * .7); });

// ---------- lamps ----------
const globe = (m, p, r) => m.lathe(p, [[.05, -r - .05], [.07, -r + .02], [r * .75, -r * .66], [r, 0], [r * .72, r * .7], [.01, r]], 10, C.GLOBE, M.LAMP);
const mast = (m, p, h, col = C.IRON) => m.lathe(p, [[.3, 0], [.3, .1], [.22, .16], [.24, .42], [.13, .52], [.11, .62], [.14, .7], [.085, .8], [.062, h * .72], [.1, h * .74], [.06, h * .78], [.05, h]], 10, col, M.METAL);
/** candelabrum with globes: four around and one on top. dir: unit vector of two of the arms */
export function candelabrum(ctx, p, dir = [1, 0], h = 3.3) { const m = ctx.mesh; mast(m, p, h); for (let k = 0; k < 4; k++) { const c = [dir[0], -dir[1], -dir[0], dir[1]][k], s = [dir[1], dir[0], -dir[1], -dir[0]][k], q = (r, y) => [p[0] + c * r, p[1] + y, p[2] + s * r]; m.tube(q(.05, h - .5), q(.3, h - .62), .03, .028, 5, C.IRON, M.METAL); m.tube(q(.3, h - .62), q(.46, h - .32), .028, .03, 5, C.IRON, M.METAL); globe(m, q(.46, h - .02), .19); } globe(m, [p[0], p[1] + h + .3, p[2]], .21); ctx.light(p[0], p[1] + h, p[2], .8); }
export const lantern = (m, p) => { m.lathe(p, [[.03, -.1], [.1, 0], [.12, .04]], 6, C.IRON, M.METAL); m.lathe(p, [[.11, .04], [.2, .46]], 6, C.LANTERN, M.LAMP); m.lathe(p, [[.24, .46], [.16, .6], [.07, .68], [.07, .74], [.03, .78], [.01, .92]], 6, C.IRON, M.METAL); for (let k = 0; k < 6; k++) { const a = k * PI / 3, c = cos(a), s = -sin(a); m.tube([p[0] + c * .125, p[1] + .04, p[2] + s * .125], [p[0] + c * .215, p[1] + .46, p[2] + s * .215], .011, .011, 3, C.IRON, M.METAL); } };
/** old street lantern with one or two heads, the arms along dir */
export function lanternPost(ctx, p, dir = [1, 0], heads = 1, h = 3) { const m = ctx.mesh; mast(m, p, h); if (heads === 1) lantern(m, [p[0], p[1] + h + .1, p[2]]); else for (const e of [-1, 1]) { const q = (r, y) => [p[0] + dir[0] * e * r, p[1] + y, p[2] + dir[1] * e * r]; m.tube(q(0, h - .15), q(.3, h - .3), .025, .025, 5, C.IRON, M.METAL); m.tube(q(.3, h - .3), q(.42, h + .02), .025, .02, 5, C.IRON, M.METAL); lantern(m, q(.42, h + .1)); } ctx.light(p[0], p[1] + h + .3, p[2], heads > 1 ? .8 : .55); }

// ---------- plain beam bridges ----------
/** A flat slab or beams on two walls. sides: [p, q] twice; from/to: where the opening begins and ends, one pair of s for each side; piers: extra walls at a share of the opening */
export function beamBridge(ctx, sides, { from, to, deep = .9, col = C.CONCRETE, wall = C.GREY, wallMat = M.STONE, foot = -1.2, piers = [], ribs = 0, fascia = .45, out = .15, edge = {}, rail }) {
  const F = sides.map(s => new Side(ctx, ...s)), [f, g] = F, dp = typeof deep === 'function' ? deep : () => deep, at = (t, w, y) => { const a = f.P(from[0] + (to[0] - from[0]) * t, y), b = g.P(to[1] + (from[1] - to[1]) * t, y); return a.map((v, i) => i === 1 ? y : v + (b[i] - v) * w); };
  const W = hypot(...[0, 2].map(i => at(.5, 0, 0)[i] - at(.5, 1, 0)[i])), span = to[0] - from[0], nw = max(1, round(W / 9)), ns = typeof deep === 'function' ? 20 : max(1, round(span / 9)), H = (t, w) => { const a = from[0] + (to[0] - from[0]) * t, b = to[1] + (from[1] - to[1]) * t; return f.h(a) * (1 - w) + g.h(b) * w; }, mine = p => ctx.own([p[0], p[2]]), under = (a, b, c, d, uv, ...r) => ctx.mesh.quad(d, c, b, a, uv && [...uv].reverse(), ...r);
  for (let j = 0; j < nw; j++) { const w0 = j / nw, w1 = (j + 1) / nw, wm = (w0 + w1) / 2;
    for (const [t, e] of [[0, 1], [1, -1]]) { if (!mine(at(t, wm, 0))) continue; const a = at(t, w0, foot), b = at(t, w1, foot), y0 = H(t, w0) - .3, y1 = H(t, w1) - .3, c = [b[0], y1, b[2]], d = [a[0], y0, a[2]], L = W / nw, uv = [[L * j, foot], [L * (j + 1), foot], [L * (j + 1), y1], [L * j, y0]]; e > 0 ? ctx.mesh.quad(a, b, c, d, uv, wall, wallMat) : ctx.mesh.quad(b, a, d, c, [uv[1], uv[0], uv[3], uv[2]], wall, wallMat); }
    for (let i = 0; i < ns; i++) { const t0 = i / ns, t1 = (i + 1) / ns; if (!mine(at((t0 + t1) / 2, wm, 0))) continue; const q = (t, w, d) => at(t, w, H(t, w) - d), b0 = ribs ? .32 : dp(t0), b1 = ribs ? .32 : dp(t1); under(q(t0, w0, b0), q(t1, w0, b1), q(t1, w1, b1), q(t0, w1, b0), [[0, 0], [9, 0], [9, 9], [0, 9]], col, M.PLASTER);
      if (ribs) { const n = max(1, round(W / nw / ribs)); for (let k = 0; k < n; k++) { const c = w0 + (w1 - w0) * (k + .5) / n, e = .24 / W, a = c - e, b = c + e; under(q(t0, a, dp(t0)), q(t1, a, dp(t1)), q(t1, b, dp(t1)), q(t0, b, dp(t0)), null, col, M.PLASTER); under(q(t1, a, dp(t1)), q(t0, a, dp(t0)), q(t0, a, b0), q(t1, a, b1), null, col, M.PLASTER); under(q(t0, b, dp(t0)), q(t1, b, dp(t1)), q(t1, b, b1), q(t0, b, b0), null, col, M.PLASTER); } } }
    for (const t of piers) { if (!mine(at(t, wm, 0))) continue; const e = .4 / span, c = [[t - e, w0], [t + e, w0], [t + e, w1], [t - e, w1]], y = c.map(p => H(...p) - dp(t) + .02), P = (k, v) => { const p = at(...c[k % 4], 0); p[1] = v; return p; }; for (const [k, i] of [[1, 2], [3, 0], ...(j === 0 ? [[0, 1]] : []), ...(j === nw - 1 ? [[2, 3]] : [])]) ctx.mesh.quad(P(k, foot), P(i, foot), P(i, y[i]), P(k, y[k]), [[0, foot], [3, foot], [3, 3], [0, 3]], wall, wallMat); } }
  // where the scan of the deck still has a hole of more than half a metre, a surface that closes it
  { const nl = max(1, round(f.L / 2)), nw2 = max(2, round(W / 1.5)), strips = Array.from({ length: nw2 }, (_, k) => [k / nw2, (k + 1) / nw2]), P = (t, w) => { const a = f.P(f.L * t, 0), b = g.P(g.L * (1 - t), 0), x = a[0] + (b[0] - a[0]) * w, z = a[2] + (b[2] - a[2]) * w; return [x, f.h(f.L * t) * (1 - w) + g.h(g.L * (1 - t)) * w - .1, z]; }; for (let i = 0; i < nl; i++) for (const [u, v] of strips) { const c = [P(i / nl, u), P((i + 1) / nl, u), P((i + 1) / nl, v), P(i / nl, v)], m = P((i + .5) / nl, (u + v) / 2); if (mine(m) && Array.from({ length: 25 }, (_, k) => P((i + (k % 5) / 4) / nl, u + (v - u) * floor(k / 5) / 4)).some(p => ctx.top(p[0], p[2]) < p[1] - .4)) face(ctx.mesh, c, [0, 1, 0], [.17, .17, .175], M.PLASTER); } }
  F.forEach((s, k) => { const [a, b] = [from[k], to[k]]; s.run(a, b, typeof deep === 'function' ? span / 20 : 6, (p, q, y, z, j) => { const d0 = dp((p - a) / (b - a)), d1 = dp((q - a) / (b - a)); s.block(p, q, y - d0, y - .1, -.35, 0, col, M.PLASTER, 'lrt', z - d1, z - .1); s.block(p, q, y - fascia, y + .02, -.2, out, C.PALE, M.PLASTER, 'lrt', z - fascia, z + .02); });
    for (const [p, q] of [[0, a], [b, s.L]]) if (q - p > .1) s.run(p, q, 3, (u, v, y, z) => { const e = min(s.low(u), s.low(v), .6) - .8; s.wall(u, v, e, y - .3, wall, wallMat, 0, e, z - .3); s.block(u, v, y - fascia, y + .02, -.2, out, C.PALE, M.PLASTER, 'lrt', z - fascia, z + .02); });
    border(s, 0, s.L, { inn: 1, out: out + .02, up: .05, down: .12, col: C.PALE, mat: M.PLASTER, ...edge }); rail?.(s, k); });
  return F;
}
/** the deck from far away: top, underside and, if `edge`, both long edges with something of the height of a railing */
export function farDeck(ctx, sides, thick = .4, edge = true) { const [f, g] = sides.map(s => new Side({ ...ctx, mesh: ctx.far }, ...s)), n = max(1, round(f.L / 8)), P = (t, k, d) => k ? g.P(g.L * (1 - t), g.h(g.L * (1 - t)) + d, 0) : f.P(f.L * t, f.h(f.L * t) + d, 0); for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, c = [0, 1].map(k => P((t + u) / 2, k, 0)); if (!ctx.own([(c[0][0] + c[1][0]) / 2, (c[0][2] + c[1][2]) / 2])) continue; for (const [d, e, col] of [[.05, 1, [.14, .14, .14]], [-thick, -1, C.CONCRETE]]) face(ctx.far, [P(t, 0, d), P(u, 0, d), P(u, 1, d), P(t, 1, d)], [0, e, 0], col, M.FAR); if (edge) for (const [k, s] of [[0, f], [1, g]]) { const N = s.A.side(1), q = [P(t, k, -thick), P(u, k, -thick), P(u, k, .5), P(t, k, .5)]; for (const e of [1, -1]) face(ctx.far, q.map(v => [v[0] + N[0] * e * .06, v[1], v[2] + N[1] * e * .06]), [N[0] * e, 0, N[1] * e], C.PALE, M.FAR); } } }
/** the simple version of the walls below: two banks and, if there are, the piers */
export function farWalls(ctx, sides, from, to, foot = -1) { const [f, g] = sides.map(s => new Side({ ...ctx, mesh: ctx.far }, ...s)); farDeck(ctx, sides); for (const [a, b, e] of [[from[0], to[1], 1], [to[0], from[1], -1]]) { const p = f.P(a, foot), q = g.P(b, foot), m = [(p[0] + q[0]) / 2, (p[2] + q[2]) / 2]; if (!ctx.own(m)) continue; const y = f.h(a) - .5, z = g.h(b) - .5, c = [q[0], z, q[2]], d = [p[0], y, p[2]]; e > 0 ? ctx.far.quad(p, q, c, d, null, C.GREY, M.FAR) : ctx.far.quad(q, p, d, c, null, C.GREY, M.FAR); } for (const s of [f, g]) for (const [a, b] of [[0, from[+(s === g)]], [to[+(s === g)], s.L]]) if (b - a > .3 && s.own((a + b) / 2)) s.wall(a, b, foot, s.h(a) - .3, C.GREY, M.FAR, 0, foot, s.h(b) - .3); }
/** The stone bridges of the ring of boulevards: a flat arch, pilasters, cornice and closed parapet, with lamps on the end posts; rail(side, arch) builds something else in place of the parapet and its lamps. sides: [p, q] twice, arch: { c: [s on side one, s on side two], a, ys, yc, curve } */
export function stoneBridge(ctx, sides, arch, o = {}) {
  const F = sides.map(s => new Side(ctx, ...s)), A = F.map((_, k) => ({ ...arch, c: arch.c[k] })), { col = C.PINK, trim = C.GREY, pil = .9, gap = .12, ends = 1.2, high = 1.05, panels = 0, lamps = 'globes', cornice = .3, rail } = o; vault(F[0], F[1], A[0], A[1], o.vault);
  F.forEach((f, k) => { const { c, a } = A[k], top = s => f.h(s) - cornice, e0 = ends, e1 = f.L - ends, foot = -1.2; archWall(f, A[k], { top, col, ...o.ring });
    for (const [p, q] of [[0, c - a], [c + a, f.L]]) f.run(p, q, 4, (u, v) => { const y0 = max(foot, min(f.low(u), f.low(v)) - .5); f.wall(u, v, y0, top(u), col, M.STONE, 0, y0, top(v)); });
    for (const s of [c - a - gap - pil, c + a + gap]) if (f.own(s)) { f.block(s, s + pil, foot, top(s), 0, .16, trim, M.STONE, 'btu'); f.block(s - .06, s + pil + .06, foot, .95, .0, .24, C.DARK, M.GRANITE, 'bu'); }
    f.run(0, f.L, 3, (u, v, y, z, j) => { f.block(u, v, y - cornice, y - cornice * .55, -.1, .2, trim, M.GRANITE, j + 'b', z - cornice, z - cornice * .55); f.block(u, v, y - cornice * .55, y + .02, -.1, .32, trim, M.GRANITE, j + 'b', z - cornice * .55, z + .02); });
    border(f, 0, f.L, { inn: 1.1, out: -.05, up: .04, down: .2, col: trim }); if (rail) { rail(f, A[k]); return; } parapet(f, e0, e1, { h: high, o0: -.46, o1: -.02, col, cap: trim });
    if (panels) { const p0 = c - a - gap, w = (2 * a + 2 * gap) / panels; for (let i = 0; i < panels; i++) { const s = p0 + w * (i + .5); if (!f.own(s)) continue; const y = f.h(s) + .22, t = .27, tc = i % 3 === 1 ? C.TERRA2 : C.TERRA, R = [[.26, 0], [.2, .02], [.17, .045], [.12, .02], [.05, .03], [0, .06]]; for (const [oo, d] of [[-.02, 1], [-.46, -1]]) { f.block(s - t - .03, s + t + .03, y - .03, y + 2 * t + .03, d > 0 ? oo : oo - .035, d > 0 ? oo + .035 : oo, tc, M.PLASTER, d > 0 ? 'b' : 'f'); for (let j = 0; j + 1 < R.length; j++) for (let q = 0; q < 12; q++) { const [r0, h0] = R[j], [r1, h1] = R[j + 1], P = (r, q, h) => [s + cos(q * PI / 6) * r * (q % 3 ? 1 : .9), y + t + sin(q * PI / 6) * r * (q % 3 ? 1 : .9), oo + d * (.036 + h)], v = [P(r0, q, h0), P(r0, q + 1, h0), P(r1, q + 1, h1), P(r1, q, h1)]; f.quad(...(d > 0 ? v : v.reverse()), null, tc.map(x => x * (j % 2 ? .8 : 1.05)), M.PLASTER); } } } }
    for (const s of [c - a - gap - pil, c + a + gap]) if (panels && f.own(s)) f.block(s, s + pil, f.h(s), f.h(s) + high - .1, -.52, .05, trim, M.STONE, 'tu');
    for (const s of [e0 - .55, e1 + .55]) if (f.own(s)) { const y = f.h(s), w = .55; f.block(s - w, s + w, y - .05, y + high + .02, -.95, .16, trim, M.STONE, 'u'); f.block(s - w - .08, s + w + .08, y + high + .02, y + high + .18, -1.03, .24, trim, M.GRANITE); f.block(s - w - .06, s + w + .06, y - .02, y + .16, -1.01, .22, trim, M.GRANITE); const p = f.P(s, y + high + .18, -.4); lamps === 'globes' ? candelabrum(ctx, p, f.A.dir(s)) : lamps && lanternPost(ctx, p, f.A.dir(s), lamps); }  });
  return F;
}
/** from far away: the two walls with the dark mouth of the arch, and the parapets */
export function farStone(ctx, sides, arch, high = 1.05, col = C.PINK) { farDeck(ctx, sides, .4, !high); for (const [k, s] of sides.entries()) { const f = new Side({ ...ctx, mesh: ctx.far }, ...s), c = arch.c[k], a = arch.a, Y = arch.curve(arch); if (!f.own(c)) continue; const w = (u, v, y0, z0) => f.wall(u, v, y0, f.h(u), col, M.FAR, .05, z0, f.h(v)); w(0, c - a, -1, -1); w(c + a, f.L, -1, -1); for (let i = 0; i < 6; i++) { const u = -a * cos(PI * i / 6), v = -a * cos(PI * (i + 1) / 6); w(c + u, c + v, Y(u), Y(v)); } f.wall(c - a, c + a, -.5, arch.yc, [.02, .02, .025], M.FAR, -.6); if (high) f.block(0, f.L, f.h(1), f.h(1) + high, -.45, 0, col, M.FAR, 'lru', f.h(f.L - 1), f.h(f.L - 1) + high); } }

/** the two long sides of a bridge whose outline the map makes from a line and a width, whatever that width is: the ring runs up one side and down the other */
export function lineSides(ctx) { const r = ctx.rings[0], same = r.length % 2 === 1, q = same ? r.slice(0, -1) : r, n = q.length / 2; return [[q[0], q[n - 1]], [q[n], q[2 * n - 1]]]; }
/** Post of a balustrade with a base, sunk panels on its four faces and a moulded cap. w: width of the shaft; returns the point on its top */
export function panelPost(f, s, o, { w = .56, h = 1.45, base = .34, over = .1, col = C.PALE, mat = M.GRANITE, small = false, flutes = false, below = .3 } = {}) {
  const y = f.h(s), b = (e, y0, y1, skip = '', c = col) => f.block(s - w / 2 - e, s + w / 2 + e, y + y0, y + y1, o - w / 2 - e, o + w / 2 + e, c, mat, skip); if (!f.own(s)) return f.P(s, y + h, o);
  b(over, -below, base - .07, 'u'); b(over * .5, base - .07, base, 'u'); b(0, base, h - .2, 'tu'); b(over * .45, h - .2, h - .15); b(over * .75, h - .15, h - .07, 'tu'); b(over * 1.1, h - .07, h - .02); b(over * .4, h - .02, h, 'u');
  const dark = col.map(c => c * .72), lite = col.map(c => c * 1.08), top = h - .26, boxes = small ? [[base + .06, base + .3], [base + .4, top]] : [[base + .07, top]];
  for (const [n, u] of [[[0, 1], [1, 0]], [[0, -1], [-1, 0]], [[1, 0], [0, -1]], [[-1, 0], [0, 1]]]) { const P = (a, v, d) => [s + u[0] * a + n[0] * (w / 2 + d), y + v, o + u[1] * a + n[1] * (w / 2 + d)], q = (a0, a1, v0, v1, d, c) => f.quad(P(a0, v0, d), P(a1, v0, d), P(a1, v1, d), P(a0, v1, d), [[a0, v0], [a1, v0], [a1, v1], [a0, v1]], c, mat);
    const e = w / 2 - .07; for (const [v0, v1] of boxes) { q(-e, e, v0, v1, .008, lite); q(-e + .03, e - .03, v0 + .03, v1 - .03, .014, dark); q(-e + .05, e - .042, v0 + .042, v1 - .06, .02, col); }
    if (flutes) for (let k = -4; k <= 4; k++) q(k * w / 9 - .012, k * w / 9 + .012, h - .145, h - .075, over * .75 + .006, dark); }
  return f.P(s, y + h, o);
}
/** padlocks: n small boxes of brass, steel and paint round the points [s, y, o] that at(random) gives */
export function locks(f, n, at, seed = 1) { const R = rng(seed), cols = [[.34, .24, .09], [.28, .2, .09], [.2, .13, .08], [.13, .1, .08], [.3, .3, .29], [.42, .42, .4], [.16, .16, .16], [.3, .22, .1]], gay = [[.4, .03, .03], [.05, .12, .4], [.42, .12, .25], [.05, .25, .14]]; for (let i = 0; i < n; i++) { const p = at(R), a = R(), b = R(), c = R(), d = R(), e = R(), g = R(); if (!p || !f.own(p[0])) continue; const flat = a < .5, w = .034 + b * .03, h = flat ? .018 + c * .01 : .034 + c * .026, t = flat ? .036 + d * .02 : .016 + d * .012, o = p[2] + (e - .5) * .09, col = g < .07 ? gay[floor(g / .07 * 4)] : cols[floor(g * 7.99)]; f.block(p[0] - w / 2, p[0] + w / 2, p[1] - h / 2, p[1] + h / 2, o - t / 2, o + t / 2, col, M.METAL); } }
