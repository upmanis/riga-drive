// Compact red hatchback, 2019 on (4.37 x 1.79 x 1.435 m). The skin is a net of control points: levels from sill to shoulder, each running from the middle of the tail round to the middle of the nose.
// Lamps, windows, grille and panel gaps are thin patches laid over the skin.
import { Mesh, MAT, Soup, add, box, cr, cross, curve, hex, mir, mix, mixv, mul, norm, plate, sat, smooth, sub, tube, wheelFrom } from './kit.mjs';
export const SPEC = { id: 'corolla', name: 'Corolla', length: 4.37, width: 1.79, height: 1.435, front: 2.25, rear: 2.12, axle: 1.32, track: 1.53, wheelR: .317, mass: 1350 };
const RED = MAT.paint(hex('#a80f14')), { glass, black, dark, grey, alloy, chrome, tyre, lens, head, drl, tail, brake, amber, reverse } = MAT;
const AX = SPEC.axle, AR = .356, AY = .322; // wheel arch: radius and height of its middle
// ---------------------------------------------------------------- lower body
const LV = 9, side = (z, x, y) => x.map((v, i) => [v, y[i], z]), pts = (y, ...xz) => xz.map(([x, z], i) => [x, y[i], z]);
const NET = [
  pts([.215, .3, .45, .585, .612, .75, .885, .965, .992], [0, -2.03], [0, -2.075], [0, -2.115], [0, -2.12], [0, -2.098], [0, -2.055], [0, -2.045], [0, -2.012], [0, -1.985]),
  pts([.212, .3, .45, .585, .612, .75, .885, .963, .99], [.42, -2.02], [.42, -2.062], [.42, -2.1], [.42, -2.104], [.42, -2.082], [.42, -2.042], [.42, -2.03], [.4, -1.996], [.39, -1.968]),
  pts([.205, .29, .44, .585, .612, .75, .88, .957, .984], [.64, -1.95], [.672, -2], [.69, -2.036], [.7, -2.042], [.698, -2.024], [.685, -1.99], [.665, -1.968], [.628, -1.932], [.6, -1.905]),
  pts([.2, .285, .435, .585, .614, .75, .875, .952, .978], [.76, -1.85], [.798, -1.9], [.818, -1.932], [.825, -1.936], [.824, -1.926], [.81, -1.9], [.785, -1.87], [.745, -1.838], [.715, -1.812]),
  side(-1.68, [.81, .848, .87, .877, .878, .87, .845, .808, .782], [.19, .28, .43, .585, .616, .75, .872, .95, .975]),
  side(-1.32, [.83, .862, .885, .893, .895, .895, .883, .856, .83], [.175, .25, .42, .58, .62, .75, .875, .957, .984]),
  side(-.75, [.812, .852, .862, .868, .871, .877, .868, .848, .826], [.175, .25, .42, .58, .62, .75, .865, .94, .967]),
  side(0, [.805, .848, .854, .862, .866, .872, .863, .846, .828], [.175, .25, .42, .58, .62, .75, .85, .915, .942]),
  side(.75, [.81, .85, .857, .867, .87, .872, .86, .838, .815], [.175, .25, .42, .58, .62, .74, .835, .89, .915]),
  side(1.32, [.83, .86, .88, .885, .885, .877, .857, .828, .802], [.175, .25, .42, .575, .614, .722, .81, .862, .888]),
  side(1.68, [.795, .838, .862, .866, .864, .855, .836, .806, .78], [.172, .25, .415, .565, .605, .705, .785, .832, .857]),
  pts([.17, .25, .415, .56, .598, .688, .765, .81, .832], [.71, 1.875], [.755, 1.92], [.775, 1.948], [.775, 1.945], [.772, 1.936], [.76, 1.908], [.745, 1.88], [.725, 1.85], [.705, 1.822]),
  pts([.168, .25, .415, .555, .594, .678, .75, .792, .813], [.555, 2.045], [.59, 2.09], [.6, 2.122], [.6, 2.118], [.597, 2.106], [.585, 2.072], [.575, 2.04], [.565, 2.01], [.55, 1.985]),
  pts([.165, .25, .415, .555, .592, .672, .738, .778, .799], [.3, 2.135], [.31, 2.18], [.31, 2.216], [.31, 2.213], [.31, 2.2], [.31, 2.165], [.31, 2.133], [.305, 2.102], [.3, 2.077]),
  pts([.165, .25, .415, .555, .592, .67, .735, .774, .794], [0, 2.17], [0, 2.215], [0, 2.25], [0, 2.246], [0, 2.232], [0, 2.195], [0, 2.163], [0, 2.132], [0, 2.107]),
];
const K = NET.length - 1, spl = (a, b, c, d, t) => b.map((v, j) => v + .5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * v + 4 * c[j] - d[j] + t * (3 * (v - c[j]) + d[j] - a[j]))));
const at4 = (n, u, f, mirror) => { const i = Math.min(n - 1, Math.floor(u)), g = k => k < 0 ? (mirror ? mir(f(-k)) : f(0)) : k > n ? (mirror ? mir(f(2 * n - k)) : f(n)) : f(k); return spl(g(i - 1), g(i), g(i + 1), g(i + 2), u - i); };
const GR = y => .43 + .17 * smooth(.55, .27, y); // half width of the big lower grille
function skin(u, v) {
  const p = at4(LV - 1, v, l => at4(K, u, k => NET[k][l], true), false); let [x, y, z] = p; x = Math.max(0, x);
  if (Math.abs(z) < 1.8) { // side: lips round the arches, hollow in the doors below a rising crease
    for (const w of [AX, -AX]) x += .012 * smooth(.45, .37, Math.hypot(z - w, y - AY));
    const yc = .43 + .05 * sat((.8 - z) / 1.6), q = smooth(-.93, -.7, z) * smooth(.93, .7, z); x -= .017 * q * smooth(yc + .012, yc - .02, y) * smooth(.27, .36, y);
    const yh = .775 + .035 * sat((.9 - z) / 2.2); x -= .007 * smooth(yh + .012, yh - .012, y) * smooth(.6, .7, y) * smooth(1.05, .8, z) * smooth(-1.4, -1, z);
  }
  if (z > 1.8) z -= .022 * smooth(GR(y) - .005, GR(y) - .08, x) * smooth(.21, .26, y) * smooth(.56, .51, y);
  if (z < -1.9) { z += .02 * smooth(.295, .27, x) * smooth(.655, .68, y) * smooth(.83, .81, y); z += .022 * smooth(.54, .44, x) * smooth(.385, .33, y); }
  return [x, y, z];
}
const uAt = z => { let a = 4, b = 10; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; at4(K, m, i => NET[i][3], true)[2] < z ? a = m : b = m; } return (a + b) / 2; };
const vAt = (u, y) => { let a = 0, b = LV - 1; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; skin(u, m)[1] < y ? a = m : b = m; } return (a + b) / 2; };
const VS = [1, 3, 3, 2, 3, 4, 2, 3].flatMap((n, i) => Array.from({ length: n }, (_, k) => i + k / n)).concat(LV - 1);
function columns() { // [u, height of the arch there or 0]
  const L = [], arch = (w) => { L.push([uAt(w - AR), 0, 1]); for (let k = 0; k <= 18; k++) { const a = Math.PI * (1 - k / 18); L.push([uAt(w + Math.cos(a) * AR), AY + Math.sin(a) * AR]); } L.push([uAt(w + AR), 0]); };
  const run = (a, b, n) => { for (let k = 1; k < n; k++) L.push([mix(a, b, k / n), 0]); };
  const U = [uAt(-AX - AR), uAt(-AX + AR), uAt(AX - AR), uAt(AX + AR)];
  for (const x of [0, .2, .4, .6, .7, .8, .9]) L.push([x, 0]); run(.95, 4, 17); run(3.999, U[0], 2); arch(-AX); run(U[1], U[2], 17); arch(AX); run(U[3], 13, 19); for (const x of [0, .16, .33, .5, .66, .83, 1]) L.push([13 + x, 0]);
  return L;
}
const CTR = curve([[.6, 1], [1.05, .978], [1.32, .942], [1.6, .9], [1.85, .857], [2, .826], [2.107, .794]]);
const deck = (e, x) => { const z = e[2], c = CTR(z), s = sat(x / (e[0] || 1)), r = .3 + .3 * sat((2.1 - z) / 1.1); return e[1] + (c - e[1]) * (1 - s ** 2.6) + .011 * smooth(2.08, 1.85, z) * smooth(r - .05, r + .015, x) * (1 - s ** 6); }; // bonnet with a raised fold on each side
// ---------------------------------------------------------------- cabin: a loop at the waist and one at the roof
const BASE = [[0, -1.978], [.4, -1.96], [.6, -1.89], [.705, -1.76], [.768, -1.45], [.8, -.9], [.806, -.3], [.798, .25], [.772, .64], [.68, .86], [.4, 1.01], [0, 1.07]], BY = [.973, .973, .966, .96, .964, .956, .935, .916, .898, .91, .945, .965];
const ROOF = [[0, -1.46], [.34, -1.445], [.46, -1.405], [.535, -1.3], [.58, -1.03], [.608, -.66], [.62, -.28], [.612, .02], [.585, .2], [.51, .3], [.3, .375], [0, .4]];
const ridge = curve([[-1.75, 1.262], [-1.46, 1.33], [-1.1, 1.383], [-.7, 1.42], [-.25, 1.435], [.1, 1.424], [.4, 1.385]]), ry = (x, z) => ridge(z) - .048 * sat(x / .62) ** 2.3;
const KG = BASE.length - 1, loop = (a, u) => at4(KG, u, k => k < 0 || k > KG ? a[0] : [a[k][0], 0, a[k][1]], true);
function cabin(u, t) {
  const b = loop(BASE, u), r = loop(ROOF, u), y0 = at4(KG, u, k => [BY[k], 0, 0], false)[0], g = Math.sin(Math.PI * t), sd = smooth(1.6, 3.2, u) * smooth(9.6, 8.4, u), end = 1 - sd;
  const f = smooth(8.6, 7.6, u) * sat(1 - t / .14) ** 2 * .03, n = u < 2.6 ? [0, -1] : [1, 0]; // hollow where the pillar grows out of the shoulder
  const x = b[0] + (r[0] - b[0]) * t + g * .03 * sd * sat(b[0] / .5) + f * n[0], z = b[2] + (r[2] - b[2]) * t + g * (u < 4 ? -.028 : .026) * end + f * n[1] * .6;
  return [Math.max(0, x), y0 + (ry(r[0], r[2]) - y0) * (t + .1 * t * (1 - t)), z];
}
// ---------------------------------------------------------------- patches laid over the skin
class Skin {
  constructor(soup) { const key = p => p.map(v => Math.round(v * 2e3)).join(), N = new Map(); for (const t of soup.t) for (const p of t.p) { const k = key(p); N.set(k, add(N.get(k) ?? [0, 0, 0], t.n)); }
    this.t = soup.t.filter(t => t.p.every(p => p[0] > -.001) && t.mat === RED[0]).map(t => ({ p: t.p, n: norm(t.n), q: t.p.map(p => norm(N.get(key(p)))) })); }
  ray(o, d) { if (o[0] < 1e-4) o = [1e-4, o[1], o[2]]; let best = null, bt = 1e9; for (const t of this.t) { const dn = d[0] * t.n[0] + d[1] * t.n[1] + d[2] * t.n[2]; if (dn > -.01) continue; const [a, b, c] = t.p, k = ((a[0] - o[0]) * t.n[0] + (a[1] - o[1]) * t.n[1] + (a[2] - o[2]) * t.n[2]) / dn; if (k >= bt || k < 0) continue;
      const p = add(o, mul(d, k)), e = (i, j) => { const x = cross(sub(j, i), sub(p, i)); return x[0] * t.n[0] + x[1] * t.n[1] + x[2] * t.n[2]; }, A = e(b, c), B = e(c, a), C = e(a, b), T = A + B + C; if (A < -1e-7 || B < -1e-7 || C < -1e-7) continue; bt = k; best = [p, norm([0, 1, 2].map(j => (t.q[0][j] * A + t.q[1][j] * B + t.q[2][j] * C) / T))]; }
    if (!best) throw new Error('patch misses the skin at ' + o.map(v => v.toFixed(3)) + ' towards ' + d.map(v => v.toFixed(2))); return best; }
}
const len2 = p => { const l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(...p[i].map((v, j) => v - p[i - 1][j]))); return l; };
const even = (p, n) => { const l = len2(p), T = l.at(-1); return Array.from({ length: n + 1 }, (_, k) => { const s = T * k / n; let i = 0; while (i < p.length - 2 && l[i + 1] < s) i++; return mixv(p[i], p[i + 1], sat((s - l[i]) / ((l[i + 1] - l[i]) || 1))); }); };
const round = p => p.length > 2 ? cr(p, 8) : p;

/** thin round rod through several points, closed at both ends */
const wire = (m, p, r, mat, seg = 5) => p.slice(1).forEach((q, i) => m.tube(p[i], q, i ? r : r * .05, i + 2 < p.length ? r : r * .05, seg, mat[1], mat[0], mat[2]));

export function body() {
  const m = new Mesh(), s = new Soup(), cols = columns();
  // skin
  const C = cols.map(([u, ya]) => { const v0 = ya ? vAt(u, ya) : 0; return VS.map(v => skin(u, Math.max(v, v0))); });
  for (let i = 0; i + 1 < C.length; i++) { if (Math.abs(cols[i][0] - cols[i + 1][0]) < 1e-6) continue; for (let j = 0; j + 1 < VS.length; j++) s.both(C[i][j], C[i][j + 1], C[i + 1][j + 1], C[i + 1][j], RED); }
  for (let i = 0; i + 1 < C.length; i++) { const a = C[i].at(-1), b = C[i + 1].at(-1); if (a[2] > .55) { const T = 11, q = (e, k) => { const x = e[0] * (1 - k / T); return [x, deck(e, x), e[2]]; }; for (let k = 0; k < T; k++) s.both(q(a, k), q(a, k + 1), q(b, k + 1), q(b, k), RED); }
    else { const q = e => e[2] < -1.8 ? [e[0] * .93, e[1] - .004, e[2] + .06] : [e[0] - .1, e[1] - .002, e[2]]; s.both(a, q(a), q(b), b, RED); } }
  for (let i = 0; i + 1 < C.length; i++) { const a = C[i][0], b = C[i + 1][0], q = e => [e[0] * .7, e[1], e[2] * (1 - .07 * smooth(1.75, 2, Math.abs(e[2])))]; if (!cols[i][1] && !cols[i + 1][1] && Math.abs(a[2] - b[2]) < .5) { s.both(q(a), a, b, q(b), dark); { const h = e => [e[0], e[1] + .003, e[2]]; s.both(h(q(b)), h(b), h(a), h(q(a)), dark); } if (Math.abs(a[2]) > 1.65 && Math.abs(b[2]) > 1.65) for (let j = 0; j < 4; j++) { const o = e => [e[0] * .97, e[1] - .001, e[2] * (1 - .015 * smooth(1.72, 1.95, Math.abs(e[2])))]; s.both(o(C[i + 1][j]), o(C[i + 1][j + 1]), o(C[i][j + 1]), o(C[i][j]), dark); } } }
  // cabin
  const GU = [0, .35, .7, 1, 1.25, 1.5, 1.75, 2, 2.2, 2.4, 2.6, 2.8, 3, 3.25, 3.5, 3.75, 4, 4.33, 4.66, 5, 5.5, 6, 6.5, 7, 7.33, 7.66, 8, 8.25, 8.5, 8.75, 9, 9.25, 9.5, 9.75, 10, 10.33, 10.66, 11], GT = [0, .03, .06, .1, .15, .25, .37, .5, .63, .75, .86, .94, 1];
  for (let i = 0; i + 1 < GU.length; i++) { for (let k = 0; k + 1 < GT.length; k++) s.both(cabin(GU[i], GT[k]), cabin(GU[i], GT[k + 1]), cabin(GU[i + 1], GT[k + 1]), cabin(GU[i + 1], GT[k]), RED);
    const R = 7, q = (u, k) => { const e = cabin(u, 1), x = e[0] * (1 - k / R); return [x, ry(x, e[2]), e[2]]; }; for (let k = 0; k < R; k++) s.both(q(GU[i], k), q(GU[i], k + 1), q(GU[i + 1], k + 1), q(GU[i + 1], k), RED); }
  const sk = new Skin(s), d = new Soup();
  // where a patch sits: seen from the front, back, side, above, or towards an upright axis (for corners, points are [x, z, y])
  const pr = (o, dir) => (q, h) => { const [p, n] = sk.ray(o(q), typeof dir === 'function' ? dir(q) : dir), r = add(p, mul(n, h)); if (p[0] < 2e-4) r[0] = 0; return [r, n]; };
  const F = pr(q => [q[0], q[1], 5], [0, 0, -1]), R = pr(q => [q[0], q[1], -5], [0, 0, 1]), S = pr(q => [3, q[1], q[0]], [-1, 0, 0]), T = pr(q => [q[0], 3, q[1]], [0, -1, 0]);
  const corner = (x, z) => { const D = q => { const l = Math.hypot(q[0] - x, q[1] - z); return [(q[0] - x) / l, 0, (q[1] - z) / l]; }; return pr(q => { const e = D(q); return [x + e[0] * 3, q[2], z + e[2] * 3]; }, q => mul(D(q), -1)); };
  const G = (q, h) => { const [u, t] = q, e = .01, U = sub(cabin(Math.min(KG, u + e), t), cabin(Math.max(0, u - e), t)), V = sub(cabin(u, Math.min(1, t + e)), cabin(u, Math.max(0, t - e))), n = norm(cross(V, U)); return [add(cabin(u, t), mul(n, h)), n]; };
  const sheet = (A, B, nx, ny, P, mat, h = .004, skirt = .006) => { const a = even(A, nx), b = even(B, nx), g = a.map((p, i) => Array.from({ length: ny + 1 }, (_, j) => mixv(p, b[i], j / ny))), O = g.map(c => c.map(q => P(q, h))), L = g.map((c, i) => c.map((q, j) => i % nx && j % ny ? null : P(q, h - skirt)));
    const face = (p, q, r, w, n) => { const c = cross(sub(r, p), sub(w, q)); c[0] * n[0] + c[1] * n[1] + c[2] * n[2] > 0 ? d.both(p, q, r, w, mat) : d.both(w, r, q, p, mat); };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) face(O[i][j][0], O[i + 1][j][0], O[i + 1][j + 1][0], O[i][j + 1][0], O[i][j][1]);
    if (skirt) { const rim = (p, q) => { if (p[0][0] === 0 && q[0][0] === 0) return; const o = sub(p[2], p[3]); face(p[0], q[0], q[1], p[1], o); }; for (let i = 0; i < nx; i++) for (const [j, k] of [[0, 1], [ny, ny - 1]]) rim([O[i][j][0], L[i][j][0], O[i][j][0], O[i][k][0]], [O[i + 1][j][0], L[i + 1][j][0]]); for (let j = 0; j < ny; j++) for (const [i, k] of [[0, 1], [nx, nx - 1]]) rim([O[i][j][0], L[i][j][0], O[i][j][0], O[k][j][0]], [O[i][j + 1][0], L[i][j + 1][0]]); } };
  const line = (p, w, P, n, mat = dark, h = .0025) => { const e = even(p, n), o = e.map((q, i) => { const a = e[Math.max(0, i - 1)], b = e[Math.min(n, i + 1)], v = b.map((x, j) => x - a[j]), k = v.length - 1; let r = k === 1 ? [v[1], -v[0]] : [0, 0, 0]; if (k === 2) { const l = Math.hypot(v[0], v[1]); r[0] = v[0] / (l || 1) * v[2]; r[1] = v[1] / (l || 1) * v[2]; r[2] = -l; } if (k === 1 && P !== S && q[0] === 0) r = [0, i ? 1 : -1]; const l = Math.hypot(...r) || 1; return r.map(x => x / l * w / 2); }); sheet(e.map((q, i) => q.map((x, j) => x + o[i][j])), e.map((q, i) => q.map((x, j) => x - o[i][j])), n, 1, P, mat, h, 0); };

  // windscreen and rear window
  const WS = [8.62, 8.8];
  sheet([[WS[0], .02], [WS[0] + .02, .97]], [[11, .02], [11, .97]], 8, 7, G, black, .003);
  sheet([[WS[1], .1], [WS[1] - .03, .93]], [[11, .1], [11, .93]], 8, 7, G, glass, .006);
  sheet([[0, .1], [2.02, .1]], [[0, .9], [1.88, .9]], 9, 6, G, black, .003);
  sheet([[0, .15], [1.9, .16]], [[0, .88], [1.78, .88]], 9, 6, G, glass, .006);
  // side windows: black surround, then the panes
  const top = curve([[-1.32, 1.185], [-1.15, 1.24], [-.9, 1.292], [-.5, 1.336], [-.1, 1.35], [.12, 1.335], [.3, 1.262], [.5, 1.143], [.68, 1.03], [.8, .95]]), sill = curve([[-1.32, 1.165], [-1.2, 1.075], [-1.02, 1.02], [-.7, .994], [0, .968], [.78, .94]]);
  const win = (a, b, mat, h, di, n, lean = 0, aa = 0) => { const Z = t => mix(b, a, t), A = [], B = []; for (let k = 0; k <= n; k++) { const z = Z(k / n), l = lean * (1 - k / n) + aa * (k / n); const zt = z + l; A.push([zt, Math.max(sill(z) + di + .001, top(zt) - di)]); B.push([z, sill(z) + di]); } sheet(A, B, n, 4, S, mat, h); };
  win(-1.31, .77, black, .003, 0, 30); win(-.235, .53, glass, .006, .02, 14, 0, .03); win(-1.0, -.315, glass, .006, .02, 11, .02, .05); win(-1.265, -1.03, glass, .006, .02, 6, .05, 0); 
  { const z0 = .565, z1 = .73, n = 5; sheet(Array.from({ length: n + 1 }, (_, k) => { const z = mix(z0, z1, k / n); return [z, Math.max(sill(z) + .021, top(z) - .02)]; }), Array.from({ length: n + 1 }, (_, k) => { const z = mix(z0, z1, k / n); return [z, sill(z) + .02]; }), n, 2, S, glass, .006); }

  // nose: thin dark band between the lamps, lamps, big lower grille
  const band = [[0, .722], [.2, .727], [.36, .738]], bandB = [[0, .672], [.2, .678], [.36, .692]];
  sheet(band, bandB, 10, 3, F, dark, .004); sheet([[0, .73], [.2, .735], [.36, .746]], [[0, .722], [.2, .727], [.36, .738]], 10, 1, F, chrome, .007);
  const N1 = corner(.25, 1.35), LT = round([[.35, 2.13, .743], [.5, 2.05, .757], [.64, 1.96, .775], [.75, 1.83, .797], [.82, 1.6, .826]]), LB = round([[.35, 2.13, .694], [.5, 2.05, .692], [.65, 1.96, .698], [.765, 1.83, .729], [.84, 1.6, .812]]);
  sheet(LT, LB, 18, 4, N1, black, .004);
  const inL = (a, b, f, g) => { const A = even(LT, 40), B = even(LB, 40), L = []; for (let k = 0; k <= 12; k++) { const i = mix(a, b, k / 12) * 40, j = Math.min(39, Math.floor(i)); L.push([mixv(A[j], A[j + 1], i - j), mixv(B[j], B[j + 1], i - j)]); } return [L.map(([p, q]) => mixv(p, q, f)), L.map(([p, q]) => mixv(p, q, g))]; };
  const lamp = (a, b, f, g, nx, ny, mat, h) => sheet(...inL(a, b, f, g), nx, ny, N1, mat, h);
  lamp(.02, .95, .06, .94, 14, 3, glass, .007); for (const [a, b] of [[.08, .2], [.26, .38], [.44, .56]]) { lamp(a - .015, b + .015, .12, .66, 3, 2, chrome, .01); lamp(a, b, .2, .58, 3, 2, head, .013); } lamp(.03, .92, .76, .92, 14, 1, drl, .011); lamp(.64, .82, .24, .5, 4, 1, amber, .011);
  const GT0 = .57, GB = .208, gr = (y, k = 0) => GR(y) + k;
  { const ys = Array.from({ length: 13 }, (_, k) => mix(GT0, GB, k / 12)); sheet(ys.map(y => [0, y]), ys.map(y => [gr(y, .016), y]), 12, 12, F, dark, .008);
    for (let k = 1; k < 9; k++) { const y = mix(.54, .235, k / 9); sheet([[0, y + .006], [gr(y, -.03), y + .006]], [[0, y - .006], [gr(y, -.03), y - .006]], 8, 1, F, grey, .016, .01); }
    line(ys.map(y => [gr(y, .02), y]), .016, F, 12, black, .012); line([[0, GT0], [gr(GT0, .02), GT0]], .012, F, 9, black, .012); line([[0, .205], [.56, .205]], .014, F, 12, grey, .008); }
  // corner inlets with their fog lamps
  { const N2 = corner(.2, 1.4), A = round([[.655, 1.99, .43], [.74, 1.915, .47], [.79, 1.83, .52]]), B = round([[.69, 1.99, .285], [.765, 1.915, .29], [.8, 1.83, .33]]); sheet(A, B, 8, 5, N2, black, .004); sheet([[.7, 1.99, .37], [.76, 1.9, .37]], [[.7, 1.99, .325], [.765, 1.9, .325]], 4, 2, N2, lens, .008); }
  // tail lamps, wrapping round the corner on to the tailgate
  const N3 = corner(.3, -1.45), TT = round([[.34, -2.05, .9], [.52, -2.02, .915], [.68, -1.96, .93], [.79, -1.86, .94], [.84, -1.7, .936], [.865, -1.53, .905]]), TB = round([[.36, -2.05, .85], [.52, -2.03, .79], [.69, -1.98, .755], [.81, -1.88, .76], [.862, -1.7, .81], [.87, -1.53, .893]]);
  sheet(TT, TB, 24, 6, N3, black, .004);
  { const A = even(TT, 40), B = even(TB, 40), tl = (a, b, f, g, nx, ny, mat, h) => { const t = Array.from({ length: 13 }, (_, k) => { const i = mix(a, b, k / 12) * 40, j = Math.min(39, Math.floor(i)); return [mixv(A[j], A[j + 1], i - j), mixv(B[j], B[j + 1], i - j)]; }); sheet(t.map(([p, q]) => mixv(p, q, f)), t.map(([p, q]) => mixv(p, q, g)), nx, ny, N3, mat, h); };
    tl(.015, .98, .04, .96, 18, 4, glass, .007); tl(.04, .95, .12, .38, 18, 1, tail, .011); tl(.36, .92, .72, .9, 10, 1, tail, .011); tl(.4, .82, .46, .64, 8, 1, brake, .011); tl(.25, .36, .5, .86, 3, 2, amber, .011); tl(.13, .235, .5, .84, 3, 2, reverse, .011); }
  // diffuser and rear bumper
  sheet([[0, .4], [.5, .4], [.6, .33]], [[0, .222], [.5, .222], [.64, .222]], 14, 5, R, black, .008); for (const x of [.12, .3]) sheet([[x - .006, .36], [x - .006, .235]], [[x + .006, .36], [x + .006, .235]], 4, 1, R, grey, .018, .02);
  { const N4 = corner(.3, -1.5); sheet([[.67, -2.04, .48], [.83, -1.91, .5]], [[.69, -2.04, .405], [.83, -1.91, .41]], 6, 2, N4, black, .003); sheet([[.7, -2.03, .46], [.795, -1.95, .48]], [[.72, -2.03, .425], [.795, -1.95, .43]], 5, 1, N4, tail, .006); line([[.7, -2.03, .597], [.8, -1.95, .597], [.86, -1.76, .597], [.868, -1.665, .597]], .005, N4, 12); }
  line([[0, .6], [.7, .6]], .006, R, 14); line([[.7, .6], [.72, .7], [.71, .79]], .005, R, 5); // tailgate
  // doors, bonnet edge, filler flap
  line([[.79, .905], [.83, .72], [.83, .4], [.8, .23]], .005, S, 12); line([[-.27, .955], [-.285, .7], [-.285, .23]], .005, S, 12); line([[-1.0, .985], [-.965, .8], [-.925, .62], [-.86, .45], [-.8, .23]], .005, S, 12); line([[-.8, .23], [.8, .23]], .005, S, 18);
  line(round([[.735, 1.0], [.735, 1.3], [.71, 1.6], [.65, 1.82], [.53, 1.945], [.3, 2.035], [0, 2.065]]), .006, T, 26, dark, .0045);
  { const c = [-1.42, .8], r = .065; line(Array.from({ length: 25 }, (_, k) => { const a = k / 24 * 6.2832, e = v => Math.sign(v) * Math.abs(v) ** .5; return [c[0] + e(Math.cos(a)) * r, c[1] + e(Math.sin(a)) * r]; }), .004, S, 24); }
  // handles
  for (const z of [-.14, -.86]) { const y = z > -.5 ? .815 : .835; sheet([[z - .08, y - .01], [z + .08, y - .01]], [[z - .07, y - .026], [z + .07, y - .026]], 5, 1, S, dark, .003); const p = [-.09, -.075, -.03, .03, .075, .09], o = [.004, .022, .028, .028, .022, .004], q = (k, dy, h) => { const v = S([z + p[k], y + dy], h)[0]; return v; };
    for (let k = 0; k < 5; k++) { const a = q(k, -.012, o[k]), b = q(k, .012, o[k]), c = q(k + 1, .012, o[k + 1]), e = q(k + 1, -.012, o[k + 1]), g = p => [p[0] - .014, p[1], p[2]]; d.both(a, b, c, e, RED); d.both(b, g(b), g(c), c, RED); d.both(g(a), a, e, g(e), RED); } }
  // spoiler over the rear window
  { const n = 12, X = .53, sec = k => { const x = X * k / n, f = k / n, z0 = -1.3 + .02 * f * f, z1 = -1.7 + .055 * f ** 3, y0 = ry(x, z0), y1 = 1.292 - .04 * f ** 2.3; return [[x, y0 + .004, z0], [x, mix(y0, y1, .5) + .012, mix(z0, z1, .5)], [x, y1 + .003, z1 + .02], [x, y1 - .005, z1], [x, y1 - .03, z1 + .012], [x, y1 - .035, z1 + .16]]; };
    for (let k = 0; k < n; k++) { const a = sec(k), b = sec(k + 1); for (let j = 0; j < 5; j++) d.both(a[j], b[j], b[j + 1], a[j + 1], j < 4 ? RED : black); if (k < 4) { const q = (p, t) => add(mixv(p[3], p[4], t), [0, 0, -.003]); d.both(q(a, .2), q(b, .2), q(b, .8), q(a, .8), brake); } }
    const e = sec(n), g = cabin(2.45, .97), h = cabin(2.3, .9), k2 = cabin(2.1, .84); // end plates reach down along the glass
    for (const [a, b, c] of [[e[0], g, e[1]], [e[1], g, h], [e[1], h, e[2]], [e[2], h, k2], [e[2], k2, e[4]], [e[2], e[4], e[3]], [e[4], k2, e[5]]]) { const f = cross(sub(b, a), sub(c, a))[0] > 0; d.tri(a, f ? b : c, f ? c : b, RED); d.tri(mir(a), mir(f ? c : b), mir(f ? b : c), RED); } }
  s.into(m, 40); d.into(m, 40);

  // arch lips and liners, underbody
  for (const w of [AX, -AX]) { const I = cols.flatMap(([, ya], i) => ya && Math.abs(C[i][0][2] - w) < .5 ? [i] : []), low = c => c.filter(p => p[1] < AY - .01), E = [...low(C[I[0] - 1]), ...I.map(i => C[i][0]), ...low(C[I.at(-1) + 1]).reverse()], L = new Soup(), X = .56;
    for (let k = 0; k + 1 < E.length; k++) { const a = E[k], b = E[k + 1], q = (p, d) => [p[0] - d, p[1], p[2]], z = p => [X, p[1], p[2]]; L.both(a, b, q(b, .03), q(a, .03), RED); L.both(q(a, .03), q(b, .03), z(b), z(a), dark); L.both(z(a), z(b), [X, AY - .14, w], [X, AY - .14, w], dark); }
    L.into(m, 40); }
  box(m, [-.555, .19, -1.93], [1.11, .3, 3.86], dark); box(m, [-.79, .2, -.94], [1.58, .1, 1.88], dark);
  box(m, [-.5, .164, 1.7], [1, .17, .32], dark); box(m, [-.66, .24, -1.9], [1.32, .1, .22], dark);
  // mirrors
  { const q = new Soup(), c = [.93, .985, .575], U = 16, V = 10, pw = (v, e) => Math.sign(v) * Math.abs(v) ** e, f = (i, j) => { const a = i / U * 2 * Math.PI, b = (j / V - .5) * Math.PI, cb = pw(Math.cos(b), .5), x = .098 * cb * pw(Math.cos(a), .5), y = .062 * pw(Math.sin(b), .6), z = .075 * cb * pw(Math.sin(a), .8); return [c[0] + x, c[1] + y * (1 + x * 1.2) + x * .1, c[2] + Math.max(-.034, z) - x * .22]; };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) q.both(f(i, j), f(i, j + 1), f(i + 1, j + 1), f(i + 1, j), j < 3 ? black : RED);
    const g = (a, b) => { const x = a * .08, y = b * .045; return [c[0] + x, c[1] + y * (1 + x * 1.2) + x * .1, c[2] - .0365 - x * .22]; }; q.both(g(1, -1), g(-1, -1), g(-1, 1), g(1, 1), chrome);
    const a0 = [.755, .92, .6], a1 = [.88, .95, .585]; for (const k of [1, -1]) { const w = k; tube(m, [w * a0[0], a0[1], a0[2]], [w * a1[0], a1[1], a1[2]], .022, black, 8); }
    q.into(m, 45); }
  // wipers, aerial fin
  { const W = (x, t) => { let u = 8.6, best = [0, 1e9]; for (; u <= 11; u += .02) { const e = Math.abs(cabin(u, t)[0] - Math.abs(x)); if (e < best[1]) best = [u, e]; } const [p] = G([best[0], t], .015); return [x, p[1], p[2]]; }; for (const [a, b] of [[.62, .02], [-.02, -.55]]) wire(m, [0, .01, .17, .33, .5, .67, .83, .99, 1].map(u => W(mix(a, b, u), .05 + .05 * Math.sin(Math.PI * u) + .03 * u)), .007, black);
    const y = z => ry(0, z) - .003, f = new Soup(), n = 6, h = t => .06 * Math.sin(Math.min(1, t * 1.15) * Math.PI / 2) ** 1.3, zz = t => -1.18 - .17 * t; for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, w = t => .022 * Math.sin(Math.PI * (.12 + .8 * t)); const B = t => [w(t), y(zz(t)), zz(t)], A = t => [.003, y(zz(t)) + h(t), zz(t)]; f.both(B(t0), B(t1), A(t1), A(t0), black); f.both(A(t0), A(t1), mir(A(t1)), mir(A(t0)), black); if (k === n - 1) f.quad(mir(B(1)), mir(A(1)), A(1), B(1), black); } f.into(m, 30); }
  // rear wiper
  wire(m, [-.02, 0, .55, 1.1, 1.12].map(u => { const p = G([Math.abs(u), .17 + .03 * u], .014)[0]; return u < 0 ? mir(p) : p; }), .006, black);
  const zf = F([0, .42], .02)[0][2]; plate(m, 'corolla', [0, .43, zf + .006], 1); const a = R([0, .685], 0)[0][2], b = R([0, .8], 0)[0][2]; plate(m, 'corolla', [0, .742, Math.min(a, b) - .008], -1);
  return m;
}
export function wheel() { // 17 inch, five twin spokes with bright faces over dark sides, on a 225/45 tyre
  const t = new Mesh(), R = SPEC.wheelR, la = (p, n, [mat, c, e]) => t.lathe([0, 0, 0], p, n, c, mat, e), Q = (a, b, c, d, [mat, col, e]) => t.quad(a, b, c, d, null, col, mat, e);
  la([[.2, -.1], [.27, -.112], [.3, -.1], [R, -.078], [R, -.03], [R - .006, -.026], [R - .006, -.018], [R, -.014], [R, .014], [R - .006, .018], [R - .006, .026], [R, .03], [R, .078], [.302, .1], [.27, .112], [.235, .108], [.226, .1]], 44, tyre);
  la([[.226, .1], [.221, .105], [.213, .101]], 44, alloy); la([[.213, .101], [.206, .08], [.2, -.05]], 44, grey);
  la([[.15, .0], [0, .0]], 28, MAT.grey); la([[.206, -.03], [0, -.03]], 24, dark); la([[.062, .03], [.06, .07], [.052, .078], [.03, .08], [.028, .085], [0, .086]], 20, grey);
  for (let k = 0; k < 5; k++) for (const g of [1, -1]) { const b = k / 5 * 2 * Math.PI + .3, d = [Math.cos(b), Math.sin(b)], n = [-d[1], d[0]], st = [[.045, .02, .014, .074], [.09, .024, .0135, .081], [.15, .032, .015, .089], [.214, .044, .0195, .097]];
    const p = (j, q, dy) => { const [r, c, w, y] = st[j], o = g * c + q * w; return [d[0] * r + n[0] * o, y + dy, d[1] * r + n[1] * o]; };
    for (let j = 0; j < 3; j++) { Q(p(j, .72, 0), p(j + 1, .72, 0), p(j + 1, -.72, 0), p(j, -.72, 0), alloy); for (const q of [1, -1]) { const A = [p(j, q, -.01), p(j + 1, q, -.01), p(j + 1, q * .72, 0), p(j, q * .72, 0)], B = [p(j, q, -.05), p(j + 1, q, -.05), p(j + 1, q, -.01), p(j, q, -.01)]; Q(...(q > 0 ? A : A.reverse()), grey); Q(...(q > 0 ? B : B.reverse()), black); } } }
  for (let k = 0; k < 5; k++) { const a = (k + .5) / 5 * 2 * Math.PI + .3; t.lathe([Math.cos(a) * .045, 0, Math.sin(a) * .045], [[.007, .07], [.007, .081], [0, .081]], 6, dark[1], dark[0], dark[2]); }
  return wheelFrom(t);
}
