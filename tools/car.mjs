// The player's car: a BMW E36 saloon (4.43 x 1.70 x 1.39 m, wheelbase 2.70 m), without badges. Length along z, front = +z, origin midway between the axles.
// Built from longitudinal feature lines, like a clay model. Lamps, grille and panel gaps are drawn in src/scene.wgsl (material 13).
import { Mesh, M, add, cross, mul, norm, sub } from './geom.mjs';
import { readFileSync } from 'node:fs';
const S = Object.fromEntries(JSON.parse(readFileSync(new URL('../src/signs.json', import.meta.url))).map(s => [s.id, s.rect]));
const cr = (p, n) => { const out = []; for (let i = 0; i + 1 < p.length; i++) for (let k = 0, q = typeof n === 'function' ? n(i) : n; k < q; k++) { const t = k / q, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; out.push(b.map((_, j) => b[j] + .5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j]))))); } out.push([...p.at(-1)]); return out; };
const curve = t => { const n = t.length, d = t.slice(1).map((q, i) => (q[1] - t[i][1]) / (q[0] - t[i][0])), m = t.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : (d[i - 1] + d[i]) / 2); // smooth line through [z, value] points
  return z => { if (z <= t[0][0]) return t[0][1]; if (z >= t[n - 1][0]) return t[n - 1][1]; let i = 0; while (z > t[i + 1][0]) i++; const h = t[i + 1][0] - t[i][0], k = (z - t[i][0]) / h, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * t[i][1] + (k3 - 2 * k2 + k) * h * m[i] + (3 * k2 - 2 * k3) * t[i + 1][1] + (k3 - k2) * h * m[i + 1]; }; };
class Soup { // triangles whose normals are smoothed afterwards, except across sharp folds
  constructor() { this.t = []; } quad(a, b, c, d, mat, col = [1, 1, 1], e = [0, 0, 0, 0]) { this.tri(a, b, c, mat, col, e); this.tri(a, c, d, mat, col, e); }
  tri(a, b, c, mat, col, e) { const n = cross(sub(b, a), sub(c, a)); if (Math.hypot(...n) > 1e-9) this.t.push({ p: [a, b, c], n, mat, col, e }); }
  into(m, deg = 34) { const key = p => p.map(v => Math.round(v * 2e3)).join(), map = new Map(), lim = Math.cos(deg * Math.PI / 180); for (const t of this.t) { t.u = norm(t.n); for (const p of t.p) { const k = key(p); let l = map.get(k); if (!l) map.set(k, l = []); l.push(t); } } const seen = new Map();
    for (const t of this.t) { const ix = t.p.map(p => { let n = [0, 0, 0]; for (const o of map.get(key(p))) if (o.u[0] * t.u[0] + o.u[1] * t.u[1] + o.u[2] * t.u[2] > lim) n = add(n, o.n); n = norm(n); const k = key(p) + '|' + n.map(v => Math.round(v * 60)).join() + '|' + t.mat + t.col + t.e; let i = seen.get(k); if (i === undefined) seen.set(k, i = m.vert(p, n, [p[2], p[1]], t.col, t.mat, t.e)); return i; }); m.tri(...ix); } }
}
const N = 9, NN = i => i < 2 ? 2 * N : N; // steps per control span; twice as many across the tail, for the recess of the number plate
export const AXLE = 1.35, WHEEL_R = .316;
const sat = v => Math.max(0, Math.min(1, v)), mixv = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// outermost outline seen from above, bumpers included
const PLAN = cr([[0, -2.343], [.42, -2.332], [.66, -2.292], [.772, -2.19], [.812, -1.95], [.836, -1.4], [.845, -.6], [.846, .3], [.843, 1.0], [.832, 1.45], [.82, 1.78], [.756, 1.962], [.56, 2.048], [.28, 2.082], [0, 2.09]], NN);
const PN = PLAN.map((_, i) => { const a = PLAN[Math.max(0, i - 1)], b = PLAN[Math.min(PLAN.length - 1, i + 1)]; const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1; return i === 0 ? [0, -1] : i === PLAN.length - 1 ? [0, 1] : [d[1] / l, -d[0] / l]; });
// height of the shoulder (edge of bonnet, windows and boot) and of the centre line
const BELT = curve([[-2.343, .968], [-2.2, .972], [-1.6, .962], [-1.0, .938], [0, .915], [.7, .895], [1.2, .855], [1.6, .802], [1.87, .742], [2.09, .7]]), CTR = curve([[-2.343, .992], [-2.2, .999], [-1.7, 1.006], [-.5, 1.0], [.8, .965], [1.2, .925], [1.6, .866], [1.85, .802], [2.02, .737], [2.09, .705]]);
const rib = (x, z) => sat((z - .7) / .4) * (t => t * t * (3 - 2 * t))(sat((1.98 - z) / .6)) * .01 * Math.exp(-(((x - (.335 + .15 * sat((2.05 - z) / 1.2))) / .062) ** 2)); // the two folds running from the grille to the windscreen
const deck = (x, z) => BELT(z) + (CTR(z) - BELT(z)) * (1 - sat(x / .8) ** 2.6) + rib(x, z); // bonnet and boot as one smooth surface
const bump = z => z > 0 ? sat((z - 1.6) / .06) : sat((-1.6 - z) / .06), bumpTop = z => z > 0 ? .525 : .55;
// the tail above the bumper: outline at lamp height and along the edge of the boot; between them the corners sweep in over the lamps and then rise to the boot lid
const TLO = cr([[0, -2.302], [.42, -2.29], [.675, -2.238], [.754, -2.15], [.786, -1.93], [.822, -1.4], [.84, -.6], ...Array(8).fill([.84, 0])], NN), TUP = cr([[0, -2.262], [.3, -2.256], [.522, -2.224], [.556, -2.19], [.65, -1.94], [.782, -1.4], [.79, -.6], ...Array(8).fill([.79, 0])], NN);
const LOW = [[.205, .06], [.225, .036], [.262, .02], [.335, .006], [.43, .001], [.44, .001], [.4435, -.009], [.4925, -.009], [.496, .001], [.516, .003], [.536, .011], [.549, .026]]; // rear bumper [height, inset]: valance, body, slim rubbing strip, painted ledge
const MIDY = [.56, .585, .604, .622, .636, .644, .652, .69, .73, .775, .79, .797, .805, .828], TOPF = [.1, .22, .34, .46, .58, .69, .79, .88, .95, 1];
const smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
function tail(i) {
  const [x, z] = PLAN[i], n = PN[i], e = Math.abs(n[1]), lo = TLO[i], up = TUP[i], yb = deck(...up) - .026 * smooth(-2.215, -1.95, up[1]), y0 = .83, lean = y => .07 * (y - .55) * e; // the boot leans forward, so that it mirrors the sky and not only the road
  const cut = .04 * smooth(.7, .44, x) * smooth(-2.1, -2.25, z), L = LOW.map(([y, q]) => [Math.max(0, x - n[0] * q), y + cut * sat((.335 - y) / .11), z - n[1] * q]); L.push([lo[0], .554, lo[1]]); // the valance is cut out for the exhaust
  const dent = (x, y) => .017 * smooth(.302, .278, x) * smooth(.618, .656, y) * smooth(.803, .793, y); // sunken panel for the number plate
  for (const y of MIDY) L.push([lo[0], y, lo[1] - .004 * Math.sin(Math.PI * sat((y - .55) / .27)) * e + lean(y) + dent(lo[0], y)]);
  const bend = 1.4 - .62 * smooth(-1.6, -2.15, lo[1]); for (const f of TOPF) L.push([lo[0] + (up[0] - lo[0]) * f ** bend, y0 + (yb - y0) * f, lo[1] + lean(y0) + (up[1] - lo[1] - lean(y0)) * f + .007 * sat((f - .86) / .14) ** 2 * e]);
  return L;
}
// the nose above the bumper: outline at the foot of the lamps and along the front edge of the bonnet; the grille panel bulges forward between the lamps
const FLO = cr([...Array(8).fill([.84, 0]), [.838, 1.0], [.828, 1.45], [.803, 1.75], [.735, 1.905], [.555, 1.992], [.28, 2.03], [0, 2.042]], NN), FUP = cr([...Array(8).fill([.79, 0]), [.79, 1.0], [.795, 1.45], [.762, 1.72], [.698, 1.872], [.54, 1.955], [.28, 2.0], [0, 2.012]], NN);
const FLOWY = [.195, .215, .25, .3, .35, .378, .434, .475, .508], FLOWIN = [.03, .012, .004, 0, 0, .004, -.004, -.008, -.005]; // front bumper: valance, body, rubbing strip
const FMIDY = [.536, .544, .554, .564, .573, .583, .598, .618, .638, .658, .676, .69, .7, .708];
function nose(i) {
  const [x, z] = PLAN[i], n = PN[i], lo = FLO[i], up = FUP[i], yb = deck(...up), L = FLOWY.map((y, k) => [Math.max(0, x - n[0] * FLOWIN[k]), y, z - n[1] * FLOWIN[k]]);
  for (const [y, q] of [[.516, 0], [.522, .005], [.525, .014]]) L.push([Math.max(0, x - n[0] * q), y, z - n[1] * q]);
  const at = y => { const t = sat((y - .529) / (yb - .529)), s = .3 * t + .7 * t ** 3.5, px = lo[0] + (up[0] - lo[0]) * s; return [px, y, lo[1] + (up[1] - lo[1]) * s + .024 * smooth(.375, .3, px) * (1 - .5 * t ** 4)]; };
  L.push(at(.529)); for (const y of FMIDY) L.push(at(y)); for (const f of TOPF) L.push(at(.708 + (yb - .708) * f));
  return L;
}
function shell() { // rings[column][level]: sill, bumper, ledge, flank with its shoulder crease
  return PLAN.map(([x, z], i) => {
    const n = PN[i], yb = deck(x, z), w = bump(z), e = Math.abs(n[1]), yt = bumpTop(z), y0 = .195 + .035 * w * (z > 0 ? .3 : 1);
    const low = y => .055 * sat((.3 - y) / .1) ** 1.5 + .01 * sat((.5 - y) / .25), up = y => { const d = yb - y; return d < .135 ? .05 * ((.135 - d) / .135) ** 1.35 + .004 : .006 * sat((d - .135) / .15) ** 2 * 0; };
    const back = (.008 + .034 * e) * w, rake = y => e * w * (z > 0 ? .3 : .13) * Math.max(0, y - yt), at = (y, q) => [Math.max(0, x - n[0] * q), y, z - n[1] * q], L = [];
    for (const f of [0, .05, .12, .22, .36, .5, .64, .78, .88]) { const y = y0 + (yt - y0) * f; L.push(at(y, low(y) + w * (.03 * e * (1 - f) ** 2))); }
    L.push(at(yt - .012, w * .001), at(yt - .003, w * .005), at(yt, w * .014 * (.4 + e)), at(yt + .001, back)); const y1 = yt + .001;
    for (const f of [.04, .08, .12, .18, .25, .31, .38, .44, .5, .55, .6, .64, .68, .715, .75, .78, .81, .84, .87, .895, .92, .945, .97, 1]) { const y = y1 + (yb - y1) * f; L.push(at(y, back + up(y) * (1 - .5 * e * w) + rake(y))); }
    const qf = smooth(1.45, 1.74, z); if (qf > 0) return nose(i).map((p, j) => mixv(L[j], p, qf));
    const q = 1 - smooth(-1.78, -1.5, z); return q > 0 ? tail(i).map((p, j) => mixv(L[j], p, q)) : L;
  });
}
export function carBody() {
  const m = new Mesh(), s = new Soup(), C = shell(), P = [1, 0, 0, 0], W = [1, 1, 1], K = [.02, .021, .023], mir = p => [-p[0], p[1], p[2]];
  const both = (a, b, c, d, mat, col, e) => { s.quad(a, b, c, d, mat, col, e); s.quad(mir(b), mir(a), mir(d), mir(c), mat, col, e); };
  for (let i = 0; i + 1 < C.length; i++) for (let j = 0; j + 1 < C[i].length; j++) both(C[i][j], C[i][j + 1], C[i + 1][j + 1], C[i + 1][j], M.PAINT, W, P); // flanks and bumpers
  const T = 32, top = (i, k) => { const e = C[i].at(-1), t = k / T, x = e[0] * (1 - t); return [x, deck(x, e[2]) + (e[1] - deck(e[0], e[2])) * (1 - sat(t * 6)) ** 2, e[2]]; };
  for (let i = 0; i + 1 < C.length; i++) for (let k = 0; k < T; k++) both(top(i, k), top(i, k + 1), top(i + 1, k + 1), top(i + 1, k), M.PAINT, W, P); // bonnet and boot
  // greenhouse: matching control spans on the waist loop and the roof loop; columns slide along the loops so that pillars can lean
  const Q = 24, base = cr([[0, -1.72], [.42, -1.69], [.62, -1.605], [.71, -1.38], [.75, -1.0], [.768, -.45], [.768, .1], [.752, .42], [.69, .64], [.42, .79], [0, .85]], Q), roof = cr([[0, -1.01], [.34, -.99], [.495, -.94], [.545, -.82], [.565, -.62], [.578, -.36], [.575, -.12], [.553, .03], [.5, .115], [.28, .185], [0, .215]], Q);
  const on = (l, u) => { const k = Math.max(0, Math.min(l.length - 1.001, u * Q)), i = Math.floor(k); return mixv(l[i], l[i + 1], k - i); };
  const kink = t => 3.62 - .3 * Math.sin(Math.PI * sat(t / .5) * .5) + .5 * sat((t - .18) / .82) ** 1.1 + .22 * sat((.16 - t) / .16) ** 1.5; // rear edge of the side windows, with the forward kink at its foot
  const edges = [[0, () => 0], [10, () => 1.93], [13, () => 2.07], [20, kink], [21, t => kink(t) + .05], [25, t => 4.2 + .14 * t], [26, t => 4.27 + .14 * t], [32, () => 5.12], [34, () => 5.3], [46, () => 7.42], [47, () => 7.5], [50, () => 7.86], [51, () => 7.94], [62, () => 10]];
  const rows = [0, .035, .08, .16, .25, .35, .45, .55, .65, .75, .84, .885, .915, .96, 1], cols = 62, H = rows.length - 1;
  const col = (i, t) => { let k = 0; while (edges[k + 1][0] < i) k++; const [a, f] = edges[k], [b, g] = edges[k + 1]; return f(t) + (g(t) - f(t)) * (i - a) / (b - a); };
  const ry = (x, z) => 1.352 - .03 * sat((z + .15) / .36) ** 2 - .05 * sat((-z - .45) / .58) ** 2 + .041 * (1 - sat(x / .58) ** 2.2);
  const G = Array.from({ length: cols + 1 }, (_, i) => rows.map(t => { const u = col(i, t), b = on(base, u), r = on(roof, u), yb = deck(b[0], b[1]) - .008, g = Math.sin(Math.PI * t), mid = b[0] < .66 ? 1 : 0; return [b[0] + (r[0] - b[0]) * t + g * .024 * Math.min(1, b[0] / .5), yb + (ry(r[0], r[1]) - yb) * (t + .09 * t * (1 - t)), b[1] + (r[1] - b[1]) * t + g * .022 * mid * Math.sign(b[1])]; }));
  for (let i = 0; i < cols; i++) for (let k = 0; k < H; k++) { const t = rows[k], side = i >= 20 && i < 47, screen = i < 10 || i >= 51; let mat = M.CARGLASS, c = W, e = [0, 0, 0, 0]; const paint = () => { mat = M.PAINT; e = P; }, trim = () => { mat = M.RUBBER; c = K; };
    if (side) { if (t >= .915) paint(); else if (t < .035 || t >= .885 || i === 20 || i === 25 || i === 46 || i >= 32 && i < 34) trim(); } else if (screen) { if (t >= .96) paint(); else if (t < .035 || t >= .915 || i === 9 || i === 51) { trim(); if (i < 10) c = [.005, .005, .006]; } } else if (i === 50 || i === 10) trim(); else paint();
    both(G[i][k], G[i][k + 1], G[i + 1][k + 1], G[i + 1][k], mat, c, e); }
  const R = 10, rf = (i, k) => { const e = G[i][H], x = e[0] * (1 - k / R); return [x, ry(x, e[2]), e[2]]; }; for (let i = 0; i < cols; i++) for (let k = 0; k < R; k++) both(rf(i, k), rf(i, k + 1), rf(i + 1, k + 1), rf(i + 1, k), M.PAINT, W, P);
  // x of the flank at a given place, for everything fixed to it
  const cx = (c, y) => { for (let j = 0; j + 1 < c.length; j++) if (y <= c[j + 1][1]) return mixv(c[j], c[j + 1], sat((y - c[j][1]) / ((c[j + 1][1] - c[j][1]) || 1))); return c.at(-1); };
  const flank = C.filter((_, i) => PLAN[i][0] > .7), sx = (z, y) => { for (let i = 0; i + 1 < flank.length; i++) { const a = cx(flank[i], y), b = cx(flank[i + 1], y); if (z <= b[2]) return a[0] + (b[0] - a[0]) * sat((z - a[2]) / (b[2] - a[2])); } return cx(flank.at(-1), y)[0]; };
  // strip that follows the flank: rounded section, z0..z1, centre height y, half height h, thickness d
  const strip = (z0, z1, y, h, d, mat, c, e) => { const n = Math.ceil((z1 - z0) / .06), S = [[-h, -.004], [-h * .8, d * .75], [-h * .3, d], [h * .3, d], [h * .8, d * .75], [h, -.004]], at = (k, j) => { const z = z0 + (z1 - z0) * k / n, [dy, o] = S[j], q = k === 0 || k === n ? Math.min(o, d * .3) : o; return [sx(z, y + dy) + q, y + dy, z]; }; for (let k = 0; k < n; k++) for (let j = 0; j + 1 < S.length; j++) both(at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j), mat, c, e); };
  strip(-.955, -.375, .475, .026, .013, M.RUBBER, K, [0, 0, 0, 0]); strip(-.365, .69, .475, .026, .013, M.RUBBER, K, [0, 0, 0, 0]); strip(.7, .955, .475, .026, .013, M.RUBBER, K, [0, 0, 0, 0]); // rubbing strips on both doors and the wing
  strip(.83, .9, .476, .012, .017, M.SIGN, [.62, .17, .012], [0, 0, 0, 0]); // side indicator
  for (const z of [-.2, -1.0]) { strip(z - .085, z + .085, .782, .021, .02, M.RUBBER, K, [0, 0, 0, 0]); strip(z - .055, z + .06, .782, .01, .023, M.RUBBER, [.008, .008, .009], [0, 0, 0, 0]); } // door handles
  // mirrors: soft boxes with the glass facing back
  { const c0 = [.905, .955, .43], sz = [.098, .062, .062], U = 20, V = 12, pw = (v, q) => Math.sign(v) * Math.abs(v) ** q, pt = (i, j) => { const a = i / U * 2 * Math.PI, b = (j / V - .5) * Math.PI, cb = pw(Math.cos(b), .45); return [c0[0] + sz[0] * cb * pw(Math.cos(a), .45), c0[1] + sz[1] * pw(Math.sin(b), .45), c0[2] + Math.max(-.032, sz[2] * cb * pw(Math.sin(a), .75))]; };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) both(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), M.PAINT, W, P); const g = (a, b) => [c0[0] + a * .083, c0[1] + b * .049, c0[2] - .0335]; both(g(1, -1), g(-1, -1), g(-1, 1), g(1, 1), M.CHROME, [.55, .57, .6], [0, 0, 0, 0]); }
  s.into(m, 42);
  for (const g of [-1, 1]) {
    m.box([g > 0 ? .735 : -.835, .918, .405], [.1, .03, .055], K, M.RUBBER);
    for (const wz of [AXLE, -AXLE]) { const n = 30, r = .371, f = a => { const y = WHEEL_R + Math.sin(a) * r, z = wz + Math.cos(a) * r; return [g * (sx(z, y) - .004), y, z]; }; for (let k = 0; k < n; k++) m.tube(f(-.27 + k / n * 3.68), f(-.27 + (k + 1) / n * 3.68), .009, .009, 6, W, M.PAINT, P);
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI, b = (k + 1) / 16 * Math.PI, q = (t, x) => [g * x, WHEEL_R - .02 * (Math.sin(t) < .1) + Math.sin(t) * .368, wz + Math.cos(t) * .368]; const F = [q(a, .48), q(b, .48), q(b, .838), q(a, .838)]; m.quad(...(g > 0 ? F : F.reverse()), null, [.012, .012, .012], M.RUBBER); } }
  }
  m.box([-.57, .2, -2.05], [1.14, .3, 3.9], K, M.RUBBER);
  m.box([.06, .2, -2.2], [.54, .1, .3], [.03, .03, .032], M.METAL); for (const X of [.4, .463]) m.tube([X, .235, -2.1], [X, .2215, -2.26], .021, .021, 14, [.05, .05, .052], M.METAL); // silencer and its two pipes
  for (const X of [.4, .463]) { const t = new Mesh(); t.lathe([0, 0, 0], [[.021, 0], [.0265, .003], [.028, .01], [.028, .2]], 28, [.3, .3, .31], M.CHROME); t.lathe([0, 0, 0], [[0, .07], [.0215, .07], [.0215, .001]], 28, [.006, .006, .006], M.RUBBER); const b0 = m.n; for (let k = 0; k < t.v.length; k += 14) { const v = t.v.slice(k, k + 14); m.v.push(X + v[0], .2165 - v[2] + v[1] * .08, -2.322 + v[1], v[3], -v[5], v[4], ...v.slice(6)); } m.i.push(...t.i.map(i => i + b0)); } // twin exhaust on the left
  const uv = r => { const [x, y, w, h] = r, k = 2048; return [[x / k, (y + h) / k], [(x + w) / k, (y + h) / k], [(x + w) / k, y / k], [x / k, y / k]]; }; // plates with the LV strip
  m.box([-.268, .318, 2.06], [.536, .122, .036], K, M.RUBBER); m.quad([-.26, .323, 2.0975], [.26, .323, 2.0975], [.26, .435, 2.0975], [-.26, .435, 2.0975], uv(S.plate), W, M.SIGNTEX, [0, 0, 0, 0]);
  const back = y => cx(C[0], y)[2]; { const [a, b] = [back(.666) - .0125, back(.778) - .0125]; for (const [x, w, y, h] of [[-.265, .53, .661, .122]]) { const z = (a + b) / 2; m.box([x, y, z + .003], [w, h, .02], K, M.RUBBER); } m.quad([.26, .666, a - .003], [-.26, .666, a - .003], [-.26, .778, b - .003], [.26, .778, b - .003], uv(S.plate), W, M.SIGNTEX, [0, .06, 0, 0]); }
  { const g = new Soup(), H = .335, U = 40, prof = [[0, .012], [.0, -.012], [.06, -.021], [.2, -.026], [.7, -.026], [.88, -.022], [1, -.012], [1, .012]], at = (u, k) => { const x = -H + 2 * H * u / U, r = Math.sqrt(1 - sat((Math.abs(x) - (H - .034)) / .034) ** 2), [f, o] = prof[k], y1 = .8 + .034 * r, y0 = .797 - .012 * smooth(H - .05, H - .01, Math.abs(x)), y = u % U ? y0 + (y1 - y0) * f : .793; return [x, y, back(.83) + (o < 0 ? o * (.45 + .55 * r) : o)]; }; // grip on the boot lid with rounded ends
    for (let u = 0; u < U; u++) for (let k = 0; k + 1 < prof.length; k++) g.quad(at(u + 1, k), at(u, k), at(u, k + 1), at(u + 1, k + 1), M.RUBBER, K); g.into(m, 40);
    const l = new Mesh(), z = back(.83) - .0255; l.lathe([0, 0, 0], [[.0135, 0], [.0135, .003], [.0115, .0045], [.0095, .003], [0, .003]], 20, [.42, .43, .45], M.CHROME); const b0 = m.n; for (let k = 0; k < l.v.length; k += 14) { const v = l.v.slice(k, k + 14); m.v.push(v[0], .8165 + v[2], z - v[1], v[3], v[5], -v[4], ...v.slice(6)); } m.i.push(...l.i.map(i => i + b0)); m.box([-.0012, .811, z - .0036], [.0024, .011, .001], [.01, .01, .01], M.RUBBER); } // lock
  // kidney grilles: chrome frames standing on the nose panel, with upright slats inside
  const face = C.slice(11 * N), fz = (x, y) => { for (let i = 0; i + 1 < face.length; i++) { const a = cx(face[i], y), b = cx(face[i + 1], y); if (x >= b[0] && x <= a[0]) return a[2] + (b[2] - a[2]) * (a[0] - x) / ((a[0] - b[0]) || 1); } return cx(face.at(-1), y)[2]; };
  { const c = [.143, .617], h = [.129, .081], r = .036, U = 44, prof = [[0, -.004], [.0005, .009], [.003, .014], [.0075, .0145], [.0105, .011], [.0112, -.006]], k = new Soup();
    const pt = (a, q) => { const ca = Math.cos(a), sa = Math.sin(a), e = (v, w) => Math.sign(v) * Math.abs(v) ** w, dx = e(ca, .32) * (h[0] - q), dy = e(sa, .32) * (h[1] - q); void r; return [c[0] + dx + (dx > 0 ? dy * .1 : dy * -.02), c[1] + dy]; };
    for (let i = 0; i < U; i++) for (let j = 0; j + 1 < prof.length; j++) { const P3 = (u, w) => { const [x, y] = pt(u / U * 2 * Math.PI, prof[w][0]); return [x, y, fz(x, y) + prof[w][1]]; }; const q = [P3(i, j), P3(i + 1, j), P3(i + 1, j + 1), P3(i, j + 1)]; k.quad(...q, M.CHROME, [.56, .57, .59]); k.quad(...q.map(mir).reverse(), M.CHROME, [.56, .57, .59]); }
    k.into(m, 50);
    for (let s = 0; s < 13; s++) { const x = c[0] - .108 + s * .018; let y0 = c[1] - h[1] + .008, y1 = c[1] + h[1] - .008; if (s === 0 || s === 12) { y0 += .012; y1 -= .012; } for (const g of [-1, 1]) { const w = .0028, a = [g * x, y0], z0 = fz(x, y0), z1 = fz(x, y1), Q = (dx, y, z) => [a[0] + dx, y, z], S = [.026, .027, .029];
      m.quad(Q(-w, y0, z0 + .0085), Q(w, y0, z0 + .0085), Q(w, y1, z1 + .0085), Q(-w, y1, z1 + .0085), null, S, M.RUBBER); m.quad(Q(w, y0, z0 + .0085), Q(w, y0, z0 - .002), Q(w, y1, z1 - .002), Q(w, y1, z1 + .0085), null, mul(S, .5), M.RUBBER); m.quad(Q(-w, y0, z0 - .002), Q(-w, y0, z0 + .0085), Q(-w, y1, z1 + .0085), Q(-w, y1, z1 - .002), null, mul(S, .5), M.RUBBER); } } }
  // wipers resting at the foot of the windscreen
  { const glass = (x, k) => { const ax = Math.abs(x); for (let i = 51; i < cols; i++) { const a = G[i][k], b = G[i + 1][k]; if (ax <= a[0] && ax >= b[0]) { const p = mixv(a, b, (a[0] - ax) / ((a[0] - b[0]) || 1)); return [x, p[1], p[2]]; } } return [x, G[51][k][1], G[51][k][2]]; };
    const on2 = (x, t) => { let k = 0; while (rows[k + 1] < t) k++; const p = mixv(glass(x, k), glass(x, k + 1), (t - rows[k]) / (rows[k + 1] - rows[k])); return [p[0], p[1] + .008, p[2] + .01]; };
    for (const [x0, x1] of [[.03, .57], [-.56, -.02]]) { const n = 10, B = u => on2(x0 + (x1 - x0) * u, .045 + .05 * u * (1 - u) + .035 * u), A = u => { const p = on2(x0 + (x1 - x0) * u * .55, .03 + .045 * u); return [p[0], p[1] + .012, p[2] + .012]; }; for (let i = 0; i < n; i++) { m.tube(B(i / n), B((i + 1) / n), .006, .006, 5, K, M.RUBBER); m.tube(A(i / n), A((i + 1) / n), .007 - .003 * i / n, .007 - .003 * (i + 1) / n, 5, K, M.RUBBER); } } }
  return m;
}
export function wheelMesh() { // axle along x, outer face +x; 16 inch rim with seven spokes on a 205/55 tyre
  const m = new Mesh(), t = new Mesh(), A = [.5, .51, .53], K = [.022, .022, .024], RR = WHEEL_R;
  t.lathe([0, 0, 0], [[.19, -.1], [.275, -.108], [.303, -.094], [RR, -.07], [RR, -.03], [RR - .006, -.026], [RR - .006, -.018], [RR, -.014], [RR, .014], [RR - .006, .018], [RR - .006, .026], [RR, .03], [RR, .07], [.303, .094], [.275, .107], [.235, .104], [.219, .094]], 56, K, M.RUBBER);
  t.lathe([0, 0, 0], [[.219, .094], [.214, .1], [.204, .097], [.198, .07], [.194, -.05]], 56, A, M.CHROME); t.lathe([0, 0, 0], [[.145, .006], [0, .006]], 32, [.05, .05, .052], M.METAL); t.lathe([0, 0, 0], [[.194, -.02], [0, -.02]], 24, [.012, .012, .012], M.RUBBER);
  t.lathe([0, 0, 0], [[.078, .02], [.073, .058], [.06, .066], [.036, .068], [.034, .074], [.028, .079], [0, .08]], 28, A, M.CHROME);
  for (let k = 0; k < 5; k++) { const a = k / 5 * 6.2832; t.lathe([Math.cos(a) * .052, 0, Math.sin(a) * .052], [[.0085, .05], [.0085, .0665], [0, .0665]].map(([r, y]) => [r, y + .001]), 8, [.03, .03, .032], M.METAL); }
  for (let k = 0; k < 7; k++) { const b = k / 7 * 6.2832 + .2, d = [Math.cos(b), Math.sin(b)], n = [-d[1], d[0]], st = [[.05, .027, .06], [.1, .0215, .07], [.15, .0195, .078], [.185, .023, .084], [.206, .034, .088]]; const p = (j, q, dy = 0, k2 = 1) => { const [r, w, y] = st[j]; return [d[0] * r + n[0] * w * q * k2, y + dy, d[1] * r + n[1] * w * q * k2]; };
    for (let j = 0; j + 1 < st.length; j++) { t.quad(p(j, 1, 0, .72), p(j + 1, 1, 0, .72), p(j + 1, -1, 0, .72), p(j, -1, 0, .72), null, A, M.CHROME); t.quad(p(j, 1, -.012), p(j + 1, 1, -.012), p(j + 1, 1, 0, .72), p(j, 1, 0, .72), null, A, M.CHROME); t.quad(p(j, -1, 0, .72), p(j + 1, -1, 0, .72), p(j + 1, -1, -.012), p(j, -1, -.012), null, A, M.CHROME); t.quad(p(j, 1, -.05), p(j + 1, 1, -.05), p(j + 1, 1, -.012), p(j, 1, -.012), null, mul(A, .5), M.CHROME); t.quad(p(j, -1, -.012), p(j + 1, -1, -.012), p(j + 1, -1, -.05), p(j, -1, -.05), null, mul(A, .5), M.CHROME); } }
  t.box([-.03, .0, .09], [.06, .03, .06], [.12, .12, .125], M.METAL); // brake caliper
  for (let k = 0; k < t.v.length; k += 14) { const v = t.v.slice(k, k + 14); m.v.push(v[1], -v[0], v[2], v[4], -v[3], v[5], ...v.slice(6)); } m.i = t.i; return m;
}
