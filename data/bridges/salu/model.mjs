// Salu tilts, the Island Bridge (built 1968-1976): two concrete box girders under a wide deck, painted red where they stand back behind the covered footways that hang below both edges, granite-clad piers, tall lamps.
// Measured: heights of the deck and the upper walks, the places and height of the lamps and the thickness of the edges in the laser scan; width from the map; the levels of footway, parapet and gap on open photographs (data/photo-credits.json) against them.
// The railing follows a close photograph: a box rail 14 cm wide on flat posts with welded feet every 1.35 m and narrow flat bars between them; the barrier between road and walk, and in the middle, is a steel box beam between two rails.
// Guesses: the length of the spans (66 to 90 m, worked out from lamps and perspective), the inside of the cross-section between the girders, the shape of the piers below the water, the walls at the ends.
import { Side, barRail, face } from '../canal-kit.mjs'; import { M, hex } from '../../../tools/geom.mjs'; import { axis } from '../../../tools/bridges.mjs';
const { max, min, round } = Math, PALE = [.5, .475, .42], GREY = [.36, .345, .32], RED = hex('#8d2c28'), GRANITE = hex('#8d857c'), PAINT = [.36, .37, .335], BEAM = [.45, .45, .42], POLE = [.42, .42, .4], WALK = 11.2, EDGE = 13.65, GIRDER = 10.4, INNER = 1.6;
const PARTS = [
  { line: [[459.1, 2023.2], [825.05, 1606.1]], piers: [66, 141, 231, 321, 411, 486], box: [3.4, 541], ends: [[.8, 3.4], [541, 543.4], [552.6, 554.6]], foot: [5, 543], lamps: [22, 47, 72, 96, 121, 147, 172, 202, 232, 261, 292, 321, 351, 381, 406, 432, 457, 481, 506, 531] },
  { line: [[168.3, 2355.4], [316.55, 2186.05]], piers: [75, 150], box: [0, 211.5], ends: [[211.5, 213.8], [222.4, 224.6]], foot: [0, 213.8], from: 96, nose: true, lamps: [101, 126, 151, 176, 204] }
];
const median = l => l.sort((a, b) => a - b)[l.length >> 1];
function levels(ctx, A, from = 0) {
  const memo = new Map(), get = (key, s, ds) => { const k = key + round(s); if (!memo.has(k)) memo.set(k, median([-4, -2, 0, 2, 4].flatMap(e => ds.map(d => ctx.top(...A.at(min(A.L, max(from, round(s) + e)), d)))))); return memo.get(k); };
  const h = s => get('h', s, [-8, -5, 5, 8]) - .12, walk = (s, e) => max(h(s) + .16, get('w' + e, s, [e * 12.1, e * 12.5]) + .02), floor = s => max(h(s) - 4.35, 6.95); return { h, walk, floor, under: s => floor(s) - .35 };
}
/** quads along the axis between two lines [d, height(s)]; n: which way they look, in (across, up) */
function strip(ctx, m, A, s0, s1, [d0, y0], [d1, y1], n, col, mat = M.PLASTER) { const [cx, cz] = A.at(0, 1).map((v, i) => v - A.at(0, 0)[i]), w = Math.hypot(d1 - d0, y1(s0) - y0(s0)); face(m, [A.at(s0, d0, y0(s0)), A.at(s1, d0, y0(s1)), A.at(s1, d1, y1(s1)), A.at(s0, d1, y1(s0))], [cx * n[0], n[1], cz * n[0]], col, mat, [[s0, 0], [s1, 0], [s1, w], [s0, w]]); }
/** upright box: s from s0 to s1, d from d0 to d1 at the bottom and e0 to e1 at the top */
function mass(m, A, s0, s1, d0, d1, e0, e1, y0, y1, col, mat, lid = true) {
  const P = (s, d, y) => A.at(s, d, y), o = P(0, 0, 0), along = P(1, 0, 0).map((v, i) => v - o[i]), across = P(0, 1, 0).map((v, i) => v - o[i]), neg = v => v.map(x => -x), H = y1 - y0;
  face(m, [P(s0, d0, y0), P(s0, d1, y0), P(s0, e1, y1), P(s0, e0, y1)], neg(along), col, mat, [[d0, 0], [d1, 0], [e1, H], [e0, H]]); face(m, [P(s1, d0, y0), P(s1, d1, y0), P(s1, e1, y1), P(s1, e0, y1)], along, col, mat, [[d0, 0], [d1, 0], [e1, H], [e0, H]]);
  for (const [a, b, n] of [[d0, e0, neg(across)], [d1, e1, across]]) face(m, [P(s0, a, y0), P(s1, a, y0), P(s1, b, y1), P(s0, b, y1)], n, col, mat, [[s0, 0], [s1, 0], [s1, H], [s0, H]]); if (lid) face(m, [P(s0, e0, y1), P(s1, e0, y1), P(s1, e1, y1), P(s0, e1, y1)], [0, 1, 0], col, mat, [[s0, e0], [s1, e0], [s1, e1], [s0, e1]]);
}
/** Pier: a block that grows wider upwards and carries the two girders on two arms */
function pier(ctx, m, A, s, top, nose, mat, col) {
  const t = 1.8, notch = top - 2.8, y = -1.5; mass(m, A, s - t, s + t, -7.5, 7.5, -8.5, 8.5, y, notch, col, mat); for (const e of [-1, 1]) mass(m, A, s - t, s + t, ...(e > 0 ? [2.2, 8.5, 2.2, 9.3] : [-8.5, -2.2, -9.3, -2.2]), notch, top - .35, col, mat);
  if (mat === M.FAR) return; for (const e of [-1, 1]) for (const d of [3.4, 7.8]) mass(m, A, s - .5, s + .5, e * d - .5, e * d + .5, e * d - .5, e * d + .5, top - .35, top + .02, [.1, .1, .1], M.METAL, false);
  if (nose) { const h = 3.4, P = (a, d, v) => A.at(s + a, d, v), tip = 13.5, up = A.at(0, 1, 0).map((v, i) => v - A.at(0, 0, 0)[i]); for (const e of [-1, 1]) { const al = A.at(e, 0, 0).map((v, i) => v - A.at(0, 0, 0)[i]); face(m, [P(e * t, 7.4, y), P(0, tip, y), P(0, tip - .6, h), P(e * t, 7.4, h)], al.map((v, i) => v + up[i] * .3), col, mat, [[0, 0], [6, 0], [6, 5], [0, 5]]); }
    const n0 = m.n; for (const q of [P(-t, 7.4, h), P(t, 7.4, h), P(0, tip - .6, h)]) m.vert(q, [0, 1, 0], [q[0], q[2]], col, mat); const [a, b, c] = [P(-t, 7.4, h), P(t, 7.4, h), P(0, tip - .6, h)], turn = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]); turn < 0 ? m.tri(n0, n0 + 1, n0 + 2) : m.tri(n0, n0 + 2, n0 + 1); }
}
/** barrier: a wide steel beam on posts with a rail on both sides, o metres from the axis */
function barrier(ctx, A, h, s0, s1, d) {
  const m = ctx.mesh, up = v => s => h(s) + v, st = (a, b, n) => strip(ctx, m, A, s0, s1, a, b, n, BEAM, M.METAL); st([d - .17, up(.78)], [d + .17, up(.78)], [0, 1]); st([d - .17, up(.7)], [d + .17, up(.7)], [0, -1]); for (const e of [-1, 1]) { st([d + e * .17, up(.7)], [d + e * .17, up(.78)], [e, 0]); for (const [a, b, u, v] of [[.21, .27, .38, .45], [.27, .23, .45, .52], [.23, .27, .52, .59], [.27, .21, .59, .66]]) { st([d + e * a, up(u)], [d + e * b, up(v)], [e, 0]); } st([d + e * .2, up(.38)], [d + e * .2, up(.66)], [-e, 0]); }
  const n = round((s1 - s0) / 2.5); for (let k = 0; k < n; k++) { const s = s0 + (s1 - s0) * (k + .5) / n; mass(m, A, s - .05, s + .05, d - .19, d + .19, d - .19, d + .19, h(s) - .05, h(s) + .7, BEAM.map(v => v * .8), M.METAL, false); }
  ctx.solid(A.at(s0, d), A.at(s1, d), 1, 1, h((s0 + s1) / 2) + .12, .66);
}
function lamp(ctx, A, s, e, y) { // mast on the upper walk, its arm over the road
  const p = v => A.at(s, e * 11.95, y + v), m = ctx.mesh, q = (d, v) => A.at(s, e * d, y + v), [x, , z] = p(0); m.lathe(p(0), [[.2, 0], [.2, .05], [.13, .06], [.13, 1.5], [.1, 1.6], [.065, 8.6]], 8, POLE, M.METAL);
  const arm = [[11.95, 8.6], [11.88, 9.2], [11.6, 9.7], [11.1, 9.95], [10.3, 10.02]]; for (let i = 0; i + 1 < arm.length; i++) m.tube(q(...arm[i]), q(...arm[i + 1]), .06 - i * .006, .054 - i * .006, 6, POLE, M.METAL);
  mass(m, A, s - .15, s + .15, ...(e > 0 ? [9.55, 10.35, 9.6, 10.3] : [-10.35, -9.55, -10.3, -9.6]), y + 9.96, y + 10.1, POLE, M.METAL); face(m, [A.at(s - .11, e * 9.62, y + 9.95), A.at(s + .11, e * 9.62, y + 9.95), A.at(s + .11, e * 10.2, y + 9.95), A.at(s - .11, e * 10.2, y + 9.95)], [0, -1, 0], [1, .8, .5], M.LAMP); ctx.light(...A.at(s, e * 9.9, y + 9.9), 1); ctx.post(x, z, .2, 0, 1, y);
}
function build(ctx) {
  for (const B of PARTS) {
    const A = axis(B.line), { h, walk, floor, under } = levels(ctx, A, B.from), m = ctx.mesh, n = round(A.L / 15), at = v => s => h(s) + v, mine = (s, d = 0) => { const p = A.at(s, d); return ctx.own(p) && ctx.inside(p); };
    for (let k = 0; k < n; k++) for (const e of [-1, 1]) {
      const s0 = A.L * k / n, s1 = A.L * (k + 1) / n, sm = (s0 + s1) / 2; if (!mine(sm, e * 7)) continue; const st = (a, b, look, col, mat, u = s0, v = s1) => v > u && strip(ctx, m, A, u, v, [a[0] * e, a[1]], [b[0] * e, b[1]], [look[0] * e, look[1]], col, mat), w = s => walk(s, e), a0 = max(s0, B.box[0]), a1 = min(s1, B.box[1]), f0 = max(s0, B.foot[0]), f1 = min(s1, B.foot[1]);
      st([WALK, w], [EDGE + .06, w], [0, 1], GREY); st([WALK, at(-.05)], [WALK, w], [-1, 0], GREY); st([EDGE - .1, at(-1.15)], [EDGE + .06, w], [1, 0], PALE); st([EDGE - .5, at(-1.15)], [EDGE - .1, at(-1.15)], [0, -1], PALE); st([EDGE - .5, at(-1.15)], [EDGE - .5, at(-.68)], [-1, 0], GREY); // upper walk and the deep edge
      st([GIRDER, at(-.6)], [EDGE - .5, at(-.68)], [0, -1], GREY); st([0, at(-.6)], [a1 > a0 ? INNER : GIRDER, at(-.6)], [0, -1], GREY); // underside of the deck
      st([GIRDER, floor], [GIRDER, at(-.6)], [1, 0], RED, M.PLASTER, a0, a1); st([INNER, under], [INNER, at(-.6)], [-1, 0], GREY, M.PLASTER, a0, a1); st([INNER, under], [GIRDER, under], [0, -1], GREY, M.PLASTER, a0, a1); if (a1 > a0 && (a0 > s0 || a1 < s1)) { const [p, q] = a0 > s0 ? [s0, a0] : [a1, s1]; st([INNER, at(-.6)], [GIRDER, at(-.6)], [0, -1], GREY, M.PLASTER, p, q); }
      const p0 = EDGE - .45, p1 = EDGE - .2, rail = v => s => floor(s) + v; st([GIRDER, floor], [p0, floor], [0, 1], [.24, .22, .21], M.GRANITE, f0, f1); st([GIRDER, under], [p1, rail(-.3)], [0, -1], GREY, M.PLASTER, f0, f1); st([p0, floor], [p0, rail(1)], [-1, 0], RED.map(v => v * .8), M.PLASTER, f0, f1); st([p1, rail(-.3)], [p1 + .05, rail(1)], [1, 0], PALE, M.PLASTER, f0, f1); st([p0, rail(1)], [p1 + .05, rail(1)], [0, 1], PALE, M.PLASTER, f0, f1); // footway below, with its parapet
      if (f1 > f0) { const c = (s, v) => A.at(s, e * (p0 + .12), floor(s) + v), j = max(1, round((f1 - f0) / 2)); m.tube(c(f0, 1.22), c(f1, 1.22), .035, .035, 6, [.1, .1, .1], M.METAL); for (let i = 0; i < j; i++) { const s = f0 + (f1 - f0) * (i + .5) / j; m.tube(c(s, .99), c(s, 1.2), .018, .018, 4, [.1, .1, .1], M.METAL); } for (let i = 0; i < 3; i++) { const s = f0 + (f1 - f0) * (i + .5) / 3; face(m, [A.at(s - .3, e * (EDGE - .52), h(s) - 1.05), A.at(s + .3, e * (EDGE - .52), h(s) - 1.05), A.at(s + .3, e * (EDGE - .52), h(s) - .8), A.at(s - .3, e * (EDGE - .52), h(s) - .8)], [A.at(0, 0)[0] - A.at(0, e)[0], 0, A.at(0, 0)[1] - A.at(0, e)[1]], [.75, .62, .42], M.LAMP); } }
      barrier(ctx, A, h, s0, s1, e * 11.45); if (e > 0) barrier(ctx, A, h, s0, s1, 0);
    }
    for (const s of B.piers) if (mine(s)) pier(ctx, m, A, s, under(s), B.nose, M.STONE, GRANITE);
    for (const [a, b] of B.ends) if (mine((a + b) / 2)) mass(m, A, a, b, -GIRDER, GIRDER, -GIRDER, GIRDER, -1, h((a + b) / 2) - .62, PALE, M.PLASTER, false);
    for (const s of B.lamps) for (const e of [-1, 1]) if (mine(s, e * 11.95)) lamp(ctx, A, s, e, walk(s, e));
    for (const e of [-1, 1]) { const ends = [0, A.L].map(s => A.at(s, e * EDGE).slice(0, 2)), f = new Side({ ...ctx, own: p => ctx.own(p) && ctx.inside(p) }, ...(e > 0 ? ends : ends.reverse())); f.h = s => walk(e > 0 ? s : A.L - s, e); barRail(f, 0, f.L, { h: 1.1, o: -.3, unit: 1.35, gap: .135, bar: .012, post: .075, top: .085, low: .16, col: PAINT, lift: 0, deep: .05 }); }
  }
}
function far(ctx) {
  for (const B of PARTS) { const A = axis(B.line), { h, floor, under } = levels(ctx, A, B.from), m = ctx.far, n = round(A.L / 37), at = v => s => h(s) + v; for (let k = 0; k < n; k++) { const s0 = max(A.L * k / n, B.box[0]), s1 = min(A.L * (k + 1) / n, B.box[1]), c = A.at((s0 + s1) / 2, 0); if (s1 <= s0 || !ctx.own(c) || !ctx.inside(c)) continue; for (const e of [-1, 1]) { const st = (a, b, look, col) => strip(ctx, m, A, s0, s1, [a[0] * e, a[1]], [b[0] * e, b[1]], [look[0] * e, look[1]], col, M.FAR); st([GIRDER, floor], [GIRDER, at(-.6)], [1, 0], RED); st([0, under], [EDGE - .2, under], [0, -1], GREY); st([EDGE - .2, under], [EDGE - .15, s => floor(s) + 1], [1, 0], PALE); st([EDGE + .06, at(-1.15)], [EDGE + .08, at(.3)], [1, 0], PALE); st([GIRDER, floor], [EDGE - .3, floor], [0, 1], GREY); } }
    for (const s of B.piers) { const c = A.at(s, 0); if (ctx.own(c) && ctx.inside(c)) pier(ctx, m, A, s, under(s), false, M.FAR, GRANITE); } }
}
export default { soffit: false, sides: false, rails: false, lamps: false, build, far };
