// Museum of the Occupation of Latvia (Latvijas Okupācijas muzejs), Latviešu strēlnieku laukums 1: the dark copper box of 1971 (built as the museum of the Red Riflemen; Dzintars Driba, Gunārs Lūsis-Grīnbergs),
//   its white extension "Nākotnes nams" (House of the Future, Gunnar Birkerts, opened 2022) and the memorial to the victims of the Soviet occupation "Vēstures taktīla" (2021) on the square. Metres, heights above the pavement.
// Measured: outlines of all three from OpenStreetMap; the dark box, its parapet and the platform from the laser scan of 2016 (about 0.1 m); the pattern of the copper panels and the ground floor on open photographs.
// Estimated (the scan is older than the extension): height, panels, glass band and roof parts of the extension from one photograph of September 2022 with the dark box as the ruler, about 0.3 m along the wall, 0.5 m on the roof.
//   The pattern and the steel niche of the memorial from one photograph of 2024 with the people in it as the ruler, about 0.1 m.
//   Its side towards Rātslaukums with the tall window beside the dark box from the edge of a later photograph of the square, windows about 1.5 m along the wall.
// Guessed: the end towards Grēcinieku iela (no open photograph; that it is a wall of glass is known from descriptions only), the far half of the side towards Rātslaukums, the height of the memorial (its top is above the picture; at least 6.3 m) and its back.
// Local frame: X from the north-west end along the building, Z towards the square with the monument.
import { hex, mul, area } from '../../../../tools/geom.mjs';
import { M, Flat, box, lerp, local, quad, range, rect, reseed, slab } from '../blackheads/kit.mjs';
const { PI, sin, max, min, round } = Math, P = M.PLASTER;
const COPPER = hex('#2f3531'), GROOVE = hex('#191d1b'), EDGE = hex('#56675c'), GRANITE = hex('#83766b'), WHITE = hex('#cfd1d4'), JOINT = hex('#7f8388'), DARK = hex('#22262a'), PAVE = hex('#8f7f78'), STEEL = hex('#a9aeb2'), CORTEN = hex('#6b3a24'), RED = hex('#6b4a44'), PALE = hex('#a9aaa8'), ROOF = hex('#5b5d5e');
const L = local([-424.7, 474.5], [.5729, .8196]), V = (x, z, y) => { const p = L(x, z); return [p[0], y, p[1]]; }, face = (m, a, b) => new Flat(m, L(...a), L(...b));
const GLASS = [.055, .085, .1];

/** one side of the copper box: five rows of folded panels with dark grooves between them */
const LEDGES = [10.1, 8.52, 6.95, 5.38, 3.9];
function copper(F, u0, u1, top = 11.3) {
  const n = round((u1 - u0) / 1.0), w = (u1 - u0) / n, ME = M.ROOF_METAL;
  rect(F, u0, 3.7, u1, top, -.05, GROOVE, ME); box(F, u0, top, u1, top + .3, -.05, .1, EDGE, 'tb', ME); box(F, u0, 3.2, u1, 3.7, -.05, .03, COPPER, 'tb', ME);
  LEDGES.forEach((y, r) => { const t = r ? LEDGES[r - 1] - .3 : top, b = y - .27, f = y + (t - y) * .5; for (let k = 0; k < n; k++) {
    const a = u0 + k * w + .025, e = a + w - .05, s = .075, c = mul(COPPER, .86 + .28 * ((k * 7 + r * 5) % 11) / 10);
    quad(F, [a, f, -.01], [e, f, -.01], [e, t, .04], [a, t, .04], c, ME); // upper panel, leaning in
    quad(F, [a + s, y, .24], [e - s, y, .24], [e, f, -.01], [a, f, -.01], mul(c, 1.12), ME); // lower panel, leaning out
    quad(F, [a, b, .0], [e, b, .0], [e - s, y, .24], [a + s, y, .24], mul(EDGE, .8), ME); // folded back below
    for (const q of [0, 1]) { const g = q ? e : a, i = q ? e - s : a + s, tri = [[g, b, 0], [i, y, .24], [g, f, -.01]].map(p => F.P(...p)), nn = F.t; slab(F.m, tri, mul(c, .75), ME, null, [nn[0] * (q ? 1 : -1), 0, nn[1] * (q ? 1 : -1)]); }
  } });
}
/** large pale panels in running bond, thin open joints */
function panels(F, u0, u1, v0, v1, { h = 1.08, w = 1.92, skip } = {}) {
  rect(F, u0, v0, u1, v1, 0, JOINT); const rows = max(1, round((v1 - v0) / h)), q = (v1 - v0) / rows; for (let r = 0; r < rows; r++) { let a = u0 - (r % 2 ? w * .5 : 0); for (let k = 0; a < u1 - .02; k++, a += w) { const l = max(a, u0), e = min(a + w, u1); if (e - l < .08) continue; void skip; rect(F, l + .012, v0 + r * q + .012, e - .012, v0 + (r + 1) * q - .012, .02, mul(WHITE, .96 + .06 * ((k * 5 + r * 3) % 7) / 6), P); } }
}
/** glass wall with posts and rails */
function glazed(F, u0, u1, v0, v1, step, rails = [], { d = 0, col = DARK, lit = [.16, .3, 0, 0], tint = GLASS, t = .035 } = {}) {
  const n = max(1, round((u1 - u0) / step)), w = (u1 - u0) / n; for (let k = 0; k < n; k++) rect(F, u0 + k * w, v0, u0 + (k + 1) * w, v1, d, tint, M.GLASS, lit);
  for (let k = 0; k <= n; k++) { const u = min(max(u0 + k * w, u0 + t), u1 - t); box(F, u - t, v0, u + t, v1, d, d + .07, col, 'lr', M.METAL); } for (const v of [v0 + t, ...rails, v1 - t]) box(F, u0, v - t, u1, v + t, d, d + .06, col, 'tb', M.METAL);
}
const flat = (m, pts, y, col, mat, up = true) => slab(m, pts.map(([x, z]) => V(x, z, y)), col, mat, null, [0, up ? 1 : -1, 0]);
/** upright box in the local frame */
function solid(m, x0, z0, x1, z1, y0, y1, col, mat = P, lid = true) { const c = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; for (let k = 0; k < 4; k++) { const f = face(m, c[k], c[(k + 1) % 4]); rect(f, 0, y0, f.L, y1, 0, col, mat); } if (lid) flat(m, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y1, col, mat); }

function old(m, lights) {
  const x0 = -.6, x1 = 41, z0 = -.5, z1 = 15.6, FL = .72;
  const sw = face(m, [x0, z1], [x1, z1]), nw = face(m, [x0, z0], [x0, z1]), ne = face(m, [33.6, z0], [x0, z0]), se = face(m, [x1, z1], [x1, 13.9]);
  copper(sw, 0, sw.L); copper(nw, 0, nw.L); copper(ne, 0, ne.L); copper(se, 0, se.L);
  { const f = face(m, [x1, 13.9], [x1, z0]); rect(f, 0, 10.8, f.L, 11.6, 0, COPPER, M.ROOF_METAL); const g = face(m, [x1, z0], [33.6, z0]); rect(g, 0, 10.8, g.L, 11.6, 0, COPPER, M.ROOF_METAL); }
  // parapet inside, roof, small hatch, underside with rows of lamps
  for (const [a, b] of [[[x1 - .35, z1 - .35], [x0 + .35, z1 - .35]], [[x0 + .35, z1 - .35], [x0 + .35, z0 + .35]], [[x0 + .35, z0 + .35], [x1 - .35, z0 + .35]], [[x1 - .35, z0 + .35], [x1 - .35, z1 - .35]]]) { const f = face(m, a, b); rect(f, 0, 11.3, f.L, 11.6, 0, COPPER, M.ROOF_METAL); }
  for (const [a, b, c, d] of [[x0, z1 - .35, x1, z1], [x0, z0, x1, z0 + .35], [x0, z0 + .35, x0 + .35, z1 - .35], [x1 - .35, z0 + .35, x1, z1 - .35]]) flat(m, [[a, b], [c, b], [c, d], [a, d]], 11.6, EDGE, M.ROOF_METAL); flat(m, [[x0 + .35, z0 + .35], [x1 - .35, z0 + .35], [x1 - .35, z1 - .35], [x0 + .35, z1 - .35]], 11.32, ROOF, M.ROOF_FLAT); solid(m, 2, 3, 4.2, 4.6, 11.3, 12.3, STEEL, M.METAL);
  flat(m, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 3.2, hex('#4a4d4f'), M.METAL, false); for (let k = 0; k < 10; k++) { const f = face(m, [10.2 + k * 1.75, .6], [10.2 + k * 1.75, 14.9]); void f; for (const z of [2.4, 7.5, 12.6]) slab(m, [V(10.2 + k * 1.75, z - .5, 3.18), V(10.3 + k * 1.75, z - .5, 3.18), V(10.3 + k * 1.75, z + .5, 3.18), V(10.2 + k * 1.75, z + .5, 3.18)], [.9, .86, .76], P, null, [0, -1, 0]); }
  for (const x of [12, 19, 26]) for (const z of [4, 11.5]) { const p = V(x, z, 3.0); lights.push([p[0], p[1], p[2], 6]); }
  for (const x of [x0, x1]) for (const z of [z0, z1]) if (x < 0 || z > 0) solid(m, x - .045, z - .045, x + .045, z + .045, 3.21, 11.58, COPPER, M.ROOF_METAL);
  // floor of the platform under the box
  flat(m, [[0, 0], [41, 0], [41, 15.2], [0, 15.2]], FL, PAVE, M.GRANITE); for (const [a, b] of [[[4.4, 15.2], [38.5, 15.2]], [[33.6, 0], [4.4, 0]], [[38.5, 15.2], [38.5, 13.8]]]) { const f = face(m, a, b); rect(f, 0, -1.2, f.L, FL, 0, PAVE, M.GRANITE); }
  // granite block at the north-west end with a dark strip above
  { const c = [[0, 15.2], [4.4, 15.2], [4.4, 0], [0, 0]], top = [2.72, 2.72, 2.72, 2.72]; for (let k = 0; k < 4; k++) { const f = face(m, c[k], c[(k + 1) % 4]), n = max(2, round(f.L / 1.15)), w = f.L / n; rect(f, 0, -1.2, f.L, .4, 0, GRANITE, M.GRANITE); for (let r = 0; r < 4; r++) for (let j = 0; j < n + r % 2; j++) { const a = max(0, (j - (r % 2) * .5) * w), e = min(f.L, (j + 1 - (r % 2) * .5) * w); rect(f, a, .4 + r * .58, e, .4 + (r + 1) * .58, 0, mul(GRANITE, .82 + .34 * ((j * 5 + r * 7 + k) % 9) / 8), M.GRANITE); } rect(f, 0, top[k], f.L, 3.2, -.25, [.03, .034, .036], M.GLASS, [0, .3, 0, 0]); } flat(m, c, 2.72, GRANITE, M.GRANITE); }
  // glazed room behind it, open passage with columns, hall of glass
  { const a = 4.4, b = 9.7, s = face(m, [a, 13.4], [b, 13.4]), e = face(m, [b, 13.4], [b, .4]), n = face(m, [b, .4], [a, .4]); glazed(s, 0, s.L, FL, 3.2, 1.3, [], { tint: [.025, .03, .034] }); glazed(e, 0, e.L, FL, 3.2, 1.6, [], { tint: [.025, .03, .034] }); glazed(n, 0, n.L, FL, 3.2, .9, [2.7], { col: hex('#8c8f8a') }); }
  for (const x of [15.9, 22, 27.2]) for (const z of [2.6, 12.9]) solid(m, x - .3, z - .3, x + .3, z + .3, FL, 3.2, hex('#5d5a56'), M.GRANITE, false);
  { const a = 27.5, b = 34, s = face(m, [a, 14.2], [b, 14.2]), w = face(m, [a, 0], [a, 14.2]), n = face(m, [33.6, 0], [a, 0]), o = { tint: [.06, .12, .15], t: .025, lit: [.35, .3, 0, 0] }; glazed(s, 0, s.L, FL, 3.2, 1.62, [], o); glazed(w, 0, w.L, FL, 3.2, 1.78, [], o); glazed(n, 0, n.L, FL, 3.2, 1.55, [], o);
    for (const u of [6.2, 8.0]) { box(w, u - .85, FL, u + .85, 3.0, .01, .1, STEEL, 'lrt', M.METAL); rect(w, u - .78, FL + .05, u + .78, 2.93, .12, [.05, .09, .11], M.GLASS, [.35, .3, 0, 0]); box(w, u - .02, FL, u + .02, 2.95, .12, .15, STEEL, 'lr', M.METAL); } } // doors of the museum, reached from the passage
}

function future(m, lights) {
  const T = 11.2, a = 34, X = 69.6, z0 = -2.8, z1 = 13.8, B = 3.02, C = 3.36; reseed(.4);
  const s = face(m, [a, z1], [X, z1]), n = face(m, [X, z0], [33.6, z0]), w = face(m, [33.6, z0], [33.6, -.5]), e = face(m, [X, z1], [X, z0]);
  // towards the square: panels, a dark band of glass over the ground floor, panels to the top
  panels(s, 0, s.L, -.6, B); rect(s, 7, B, s.L, C, -.12, [.03, .045, .055], M.GLASS, [.2, .3, 0, 0]); for (const [v, up] of [[B, 1], [C, -1]]) slab(m, [s.P(7, v, .02), s.P(s.L, v, .02), s.P(s.L, v, -.12), s.P(7, v, -.12)], WHITE, P, null, [0, up, 0]); rect(s, 0, B, 7, C, 0, WHITE); panels(s, 7, s.L, C, T);
  // towards Rātslaukums the same skin without the band, a door and three wide windows
  panels(n, 0, n.L, -.6, T, { h: 1.02 }); for (const [x0, x1, y0, y1] of [[53.5, 57, 8.05, 9.1], [53.5, 57, 4.95, 5.95], [53.5, 57, 1.5, 2.5], [42.4, 43.9, .75, 3.1]]) { const a = X - x1, e = X - x0; rect(n, a, y0, e, y1, .03, [.03, .035, .04], M.GLASS, [.3, .3, 0, 0]); for (const u of [a, e - .05, a + (e - a) * .3]) box(n, u, y0, u + .05, y1, .02, .06, DARK, 'lr', M.METAL); for (const v of [y0, y1 - .05]) box(n, a, v, e, v + .05, .02, .06, DARK, 'tb', M.METAL); }
  // step beside the dark box: a tall window in a grey stone frame
  { const g = mul(WHITE, .8), W = w.L; rect(w, 0, -.6, .55, T, 0, g, M.STONE); rect(w, .55, 9.85, W, T, 0, g, M.STONE); rect(w, .55, -.6, W, .7, 0, g, M.STONE); slab(m, [w.P(.55, .7, 0), w.P(.55, 9.85, 0), w.P(.55, 9.85, -.12), w.P(.55, .7, -.12)], g, M.STONE, null, [w.t[0], 0, w.t[1]]); glazed(w, .55, W, .7, 9.85, 1.7, [3.3, 6.6, 7.5], { d: -.12, tint: [.06, .12, .12], lit: [.4, .3, 0, 0] }); box(w, 1.0, .7, 1.06, 9.85, -.12, -.05, DARK, 'lr', M.METAL); }
  { const back = face(m, [33.6, -.5], [33.6, 0]); void back; }
  // the end: glass from floor to roof between white edges
  panels(e, 0, .9, -.6, T); panels(e, e.L - .9, e.L, -.6, T); panels(e, .9, e.L - .9, -.6, .5); panels(e, .9, e.L - .9, T - .55, T); glazed(e, .9, e.L - .9, .5, T - .55, 1.48, [3.2, 5.7, 8.2], { d: -.3, tint: [.06, .11, .13], lit: [.4, .3, 0, 0] });
  for (const [u, k] of [[.9, 1], [e.L - .9, -1]]) slab(m, [e.P(u, .5, .02), e.P(u, T - .55, .02), e.P(u, T - .55, -.3), e.P(u, .5, -.3)], WHITE, P, null, [e.t[0] * k, 0, e.t[1] * k]); for (const [v, k] of [[.5, 1], [T - .55, -1]]) slab(m, [e.P(.9, v, .02), e.P(e.L - .9, v, .02), e.P(e.L - .9, v, -.3), e.P(.9, v, -.3)], WHITE, P, null, [0, k, 0]);
  // roof: terrace behind a glass rail, dark slanted lantern, small plant room
  flat(m, [[33.6, z0], [X, z0], [X, z1], [41, z1], [41, -.5], [33.6, -.5]].slice(0, 4).concat([[41, z0]]), T - .02, hex('#77797a'), M.ROOF_FLAT); flat(m, [[33.6, z0], [41, z0], [41, -.5], [33.6, -.5]], T - .02, hex('#77797a'), M.ROOF_FLAT);
  const rail = (p, q) => { const f = face(m, p, q), k = max(1, round(f.L / 1.5)); for (const [g, o] of [[f, .012], [face(m, q, p), .012]]) rect(g, 0, T, g.L, T + .92, o, [.1, .2, .26], M.GLASS, [0, .3, 0, 0]); for (let i = 0; i <= k; i++) m.tube(f.P(f.L * i / k, T, 0), f.P(f.L * i / k, T + .98, 0), .022, .022, 5, STEEL, M.METAL); m.tube(f.P(0, T + .96, 0), f.P(f.L, T + .96, 0), .025, .025, 5, STEEL, M.METAL); };
  rail([45, z1 - .7], [X - .5, z1 - .7]); rail([X - .5, z1 - .7], [X - .5, z0 + .7]); rail([X - .5, z0 + .7], [45, z0 + .7]); rail([45, z0 + .7], [45, z1 - .7]);
  { const zA = 2.2, zB = 8.8, K = hex('#1d2023'), q = [[47.5, 14.4], [50, 14.4], [50, 14.15], [57, 11.9]]; void q; const side = [[47.6, T], [57.4, T], [57.4, 11.75], [50.1, 14.1], [50.1, 14.45], [47.6, 14.45]]; for (const [z, k] of [[zB, 1], [zA, -1]]) { for (const t of [[0, 1, 2, 3], [0, 3, 4, 5]]) slab(m, t.map(i => V(side[i][0], z, side[i][1])), K, M.METAL, null, [L(0, k)[0] - L(0, 0)[0], 0, L(0, k)[1] - L(0, 0)[1]]); }
    for (let i = 1; i < 6; i++) { const [x, y] = side[i], [u, v] = side[(i + 1) % 6], o = L(1, 0), c = L(0, 0), nx = v - y, ny = u - x; if (Math.hypot(nx, ny) < .01) continue; slab(m, [V(x, zA, y), V(u, zA, v), V(u, zB, v), V(x, zB, y)], i === 2 ? mul(K, 1.25) : K, i === 2 ? M.GLASS : M.METAL, null, [(o[0] - c[0]) * nx, -ny, (o[1] - c[1]) * nx], i === 2 ? [.3, .3, 0, 0] : undefined); } }
  solid(m, 45.6, 6.4, 46.9, 7.8, T, 13.0, hex('#24282c'), M.METAL); solid(m, 60.5, 9.6, 65, 11.4, T, 11.75, STEEL, M.METAL);
  { const p = V(66.8, 12.9, 2.7); void p; void lights; }
}

/** memorial: a wall of two colours of granite laid like a woven cloth, with a niche of rusting steel */
function memorial(m, y0) {
  const a = [-424, 545.1], b = [-409.6, 535.4], F = new Flat(m, b, a), H = 7.65, W = F.L, S = 1.22, G = M.GRANITE, Y = v => y0 + v, cx = W / 2; rect(F, 0, Y(-1), W, Y(H), -.08, PALE, G);
  const n = 18, w = W / n, r = 9, h = .85, in_ = (u0, v0, u1, v1) => u1 > cx - 3.22 && u0 < cx + 3.22 && v0 < 2.32, B = (u0, v0, u1, v1, d, col, sides = 'lrtb') => { if (!in_(u0, v0, u1, v1)) box(F, u0, Y(v0), u1, Y(v1), -.08, d, col, sides, G); };
  for (let i = 0; i < n; i++) for (let j = 0; j < r; j++) { const u = i * w, v = j * h, x = u + w * .3, y = v + h * .33, X = u + w * .7, Z = v + h * .67, c = mul(RED, .85 + .3 * ((i * 5 + j * 3) % 7) / 6);
    if ((i + j) % 2) B(x, y, X, Z, -.03, c); B(x, Z + .02, X, Z + .1, .02, c); B(x, y - .1, X, y - .02, .02, c); B(x - .11, y, x - .02, Z, .0, c); B(X + .02, y, X + .11, Z, .0, c); // block and its frame
    for (const q of [.03, .125]) { B(x, v + h * q, X, v + h * (q + .08), -.02, mul(c, .9)); B(u + w * q, y, u + w * (q + .07), Z, -.02, mul(c, .9)); } // thin threads between the blocks
    for (const [p, q] of [[.0, .0], [.13, .0], [.065, .08], [.0, .16], [.13, .16], [.8, .08], [.87, .0], [.87, .16], [.8, .82], [.87, .9], [.0, .82], [.13, .82], [.065, .9]]) B(u + w * p, v + h * q, u + w * (p + .066), v + h * (q + .08), .03, mul(c, .8)); }
  // steel frame and the deep niche with its steps
  const N = [cx - .94, 0, cx + .94, 1.8]; for (const [p, q, s, t] of [[cx - 3.2, 0, N[0], 2.3], [N[2], 0, cx + 3.2, 2.3], [N[0], N[3], N[2], 2.3]]) rect(F, p, Y(q), s, Y(t), .12, CORTEN, M.METAL); box(F, cx - 3.2, Y(0), cx + 3.2, Y(2.3), -.08, .119, CORTEN, 'lrt', M.METAL); const K = mul(CORTEN, .4);
  for (let k = 0; k < 4; k++) { const v = k * .45, d = -.08 - k * .0; rect(F, N[0], Y(v), N[2], Y(v + .45), .121 + (3 - k) * .012 - .04 + .04, mul(K, .5 + k * .16), M.METAL); void d; }
  // ends, top and the plain back
  const g = new Flat(m, a, b), o = S; for (const [p, q] of [[0, 1], [1, 0]]) { const u = p ? 0 : W, c = [F.P(u, Y(-1), -.08), F.P(u, Y(-1), -o), F.P(u, Y(H), -o), F.P(u, Y(H), -.08)]; slab(m, c, PALE, G, null, [F.t[0] * (p ? -1 : 1), 0, F.t[1] * (p ? -1 : 1)]); void q; }
  slab(m, [F.P(0, Y(H), -.08), F.P(W, Y(H), -.08), F.P(W, Y(H), -o), F.P(0, Y(H), -o)], PALE, G, null, [0, 1, 0]); { const f = g.off(o); for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) rect(f, i * W / 12, Y(j * H / 6 - (j ? 0 : 1)), (i + 1) * W / 12, Y((j + 1) * H / 6), 0, mul((i + j) % 2 ? RED : PALE, .9), G); }
}
function flag(m, p, cols, k) { const w = 1.9, h = 1.05, C = (i, t) => { const u = i / 8, d = sin(u * 6 + k * 2) * .16 * u; return [p[0] + u * w * .57 + d * .8, p[1] - t * h - u * u * .22, p[2] + u * w * .82 - d * .57]; }; for (let i = 0; i < 8; i++) for (const [a, b, c] of cols) { const q = [C(i, b), C(i + 1, b), C(i + 1, a), C(i, a)]; m.quad(...q, null, c, P); m.quad(...[q[1], q[0], q[3], q[2]].map(v => [v[0] + .008, v[1], v[2] - .006]), null, c, P); } }
const POLES = [[36, 26], [38.5, 26], [41, 26]], MEM = -.25;
function poles(m) {
  const R = hex('#8a1f2d'), W = hex('#e8e8e6'); POLES.forEach(([x, z], k) => { const p = V(x, z, .3); m.tube(p, [p[0], 11.1, p[2]], .07, .04, 8, W, M.METAL); m.lathe([p[0], 11.1, p[2]], [[0, -.05], [.07, 0], [0, .07]], 7, W, M.METAL); flag(m, [p[0], 10.95, p[2]], [[[0, .4, R], [.4, .6, W], [.6, 1, R]], [[0, .5, hex('#1f57b0')], [.5, 1, hex('#f0cf28')]], [[0, 1, W]]][k], k); });
}

export default {
  id: 24393757, replaces: 'building', parts: [638498822],
  build({ mesh, ground }) {
    const m = new mesh.constructor(), lights = []; old(m, lights); future(m, lights); memorial(m, MEM); poles(m); const n0 = mesh.n; for (let i = 0; i < m.v.length; i += 14) for (let j = 0; j < 14; j++) mesh.v.push(j === 1 ? m.v[i + 1] + ground : m.v[i + j]); for (const k of m.i) mesh.i.push(n0 + k);
    const g = ground, R = (a, b, c, d) => { const r = [L(a, b), L(c, b), L(c, d), L(a, d)]; return area(r) < 0 ? r.reverse() : r; }, S = (r, y0, y1, top, w, roof) => ({ r, y0, y1: y1 + g, top: top + g, wall: mul(w, .95), roof: mul(roof, .9) }), mem = [[-409.6, 535.4], [-424, 545.1], [-423.3, 546.1], [-408.9, 536.4]]; void PI; void lerp; void range;
    return { lights: lights.map(l => [l[0], l[1] + g, l[2], l[3]]), circles: POLES.map(([x, z]) => [...L(x, z), .12]), walls: mem.map((p, i) => [p, mem[(i + 1) % 4], 0]),
      shells: [S(R(-.6, -.5, 41, 15.6), 3.2, 11.6, 11.62, COPPER, ROOF), S(R(0, 0, 9.7, 15.2), 0, 3.2, 3.21, mul(GRANITE, .7), GRANITE), S(R(27.5, 0, 41, 13.8), 0, 3.2, 3.21, JOINT, GRANITE), S(R(41, -2.8, 69.6, 13.8), 0, 11.2, 11.22, WHITE, ROOF), S(R(33.6, -2.8, 41, -.5), 0, 11.2, 11.22, WHITE, ROOF), S(R(47.6, 2.2, 52, 8.8), 11, 14.2, 14.25, DARK, DARK), S(area(mem) < 0 ? [...mem].reverse() : mem, 0, 7.3, 7.32, RED, PALE)] };
  }
};
