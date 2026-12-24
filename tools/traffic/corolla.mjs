// Compact red hatchback, 2019 on (4.37 x 1.79 x 1.435 m). The skin is a net of control points: levels from sill to shoulder, each running from the middle of the tail round to the middle of the nose.
// Lamps, windows, grille and panel gaps are thin patches laid over the skin.
import { Mesh, MAT, Soup, add, box, cr, cross, curve, hex, mir, mix, mixv, mul, norm, plate, sat, smooth, sub, tube, wheelFrom } from './kit.mjs';
import { openDoors } from './doors.mjs';
// build() also makes the estate (4.65 m): the same nose and doors with a longer roof and tail. Its tail is moved back by T, and in the end the middle is stretched for the longer wheelbase.
const HATCH = { id: 'corolla', name: 'Corolla', length: 4.37, width: 1.79, height: 1.435, front: 2.25, rear: 2.12, axle: 1.32, track: 1.53, wheelR: .317, mass: 1350 };
const ESTATE = { length: 4.65, front: 2.28, rear: 2.37, axle: 1.35, mass: 1430 };
const { glass, black, dark, grey, alloy, chrome, tyre, lens, head, drl, tail, brake, amber, reverse } = MAT;
/** One Corolla: { id, name, colour, estate, extra }. extra(tools) may add things to the skin before it is finished. */
export function build({ id = HATCH.id, name = HATCH.name, colour = '#b3101a', estate = false, extra } = {}) {
const SPEC = { ...HATCH, ...(estate ? ESTATE : {}), id, name }, RED = MAT.paint(hex(colour)), TAIL = estate ? .22 : 0;
const AX = HATCH.axle, AR = .356, AY = .322; // wheel arch: radius and height of its middle
// ---------------------------------------------------------------- lower body
const LV = 9, side = (z, x, y) => x.map((v, i) => [v, y[i], z]), pts = (y, ...xz) => xz.map(([x, z], i) => [x, y[i], z]);
const NET = [
  pts([.18, .3, .45, .552, .59, .75, .885, .965, .992], [0, -2.07], [0, -2.105], [0, -2.12], [0, -2.085], [0, -2.025], [0, -1.995], [0, -2], [0, -1.965], [0, -1.935]),
  pts([.18, .3, .45, .552, .59, .75, .885, .963, .99], [.42, -2.055], [.42, -2.09], [.42, -2.103], [.42, -2.07], [.42, -2.01], [.42, -1.98], [.42, -1.983], [.4, -1.948], [.39, -1.918]),
  pts([.182, .29, .44, .555, .595, .75, .88, .957, .984], [.68, -1.98], [.7, -2.015], [.715, -2.035], [.715, -2.01], [.7, -1.965], [.69, -1.94], [.668, -1.925], [.628, -1.888], [.598, -1.858]),
  pts([.18, .285, .435, .565, .605, .75, .875, .952, .978], [.79, -1.85], [.82, -1.89], [.84, -1.905], [.842, -1.9], [.834, -1.882], [.815, -1.86], [.787, -1.83], [.745, -1.795], [.712, -1.77]),
  side(-1.68, [.81, .848, .87, .877, .878, .87, .845, .808, .782], [.19, .28, .43, .585, .616, .75, .872, .95, .975]),
  side(-1.32, [.83, .862, .885, .893, .895, .895, .883, .856, .83], [.175, .25, .42, .58, .62, .75, .875, .957, .984]),
  side(-.75, [.812, .852, .862, .868, .871, .877, .868, .848, .826], [.175, .25, .42, .58, .62, .75, .865, .94, .967]),
  side(0, [.805, .848, .854, .862, .866, .872, .863, .846, .828], [.175, .25, .42, .58, .62, .75, .85, .915, .942]),
  side(.75, [.81, .85, .857, .867, .87, .872, .86, .838, .815], [.175, .25, .42, .58, .62, .74, .835, .89, .915]),
  side(1.32, [.83, .86, .88, .885, .885, .877, .857, .828, .802], [.175, .25, .42, .575, .614, .722, .81, .862, .888]),
  side(1.68, [.795, .838, .862, .866, .864, .855, .836, .806, .78], [.172, .25, .415, .565, .605, .705, .785, .832, .857]),
  pts([.17, .25, .415, .56, .598, .688, .77, .815, .837], [.735, 1.9], [.77, 1.94], [.785, 1.955], [.785, 1.945], [.78, 1.935], [.765, 1.905], [.75, 1.875], [.73, 1.845], [.71, 1.818]),
  pts([.168, .25, .415, .55, .588, .668, .737, .777, .797], [.6, 2.09], [.625, 2.125], [.635, 2.14], [.63, 2.135], [.62, 2.122], [.6, 2.082], [.585, 2.045], [.57, 2.01], [.555, 1.985]),
  pts([.165, .25, .415, .55, .584, .656, .718, .755, .775], [.31, 2.17], [.32, 2.205], [.32, 2.225], [.32, 2.228], [.32, 2.212], [.32, 2.17], [.315, 2.133], [.31, 2.102], [.305, 2.077]),
  pts([.165, .25, .415, .55, .583, .652, .712, .748, .768], [0, 2.19], [0, 2.225], [0, 2.245], [0, 2.25], [0, 2.234], [0, 2.195], [0, 2.163], [0, 2.132], [0, 2.107]),
];
if (TAIL) for (const row of NET.slice(0, 4)) for (const q of row) q[2] -= TAIL;
const K = NET.length - 1, spl = (a, b, c, d, t) => b.map((v, j) => v + .5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * v + 4 * c[j] - d[j] + t * (3 * (v - c[j]) + d[j] - a[j]))));
const at4 = (n, u, f, mirror) => { const i = Math.min(n - 1, Math.floor(u)), g = k => k < 0 ? (mirror ? mir(f(-k)) : f(0)) : k > n ? (mirror ? mir(f(2 * n - k)) : f(n)) : f(k); return spl(g(i - 1), g(i), g(i + 1), g(i + 2), u - i); };
const GR = y => .43 + .34 * sat((.565 - y) / .34); // half width of the big lower grille
function skin(u, v) {
  const p = at4(LV - 1, v, l => at4(K, u, k => NET[k][l], true), false); let [x, y, z] = p; x = Math.max(0, x);
  if (Math.abs(z) < 1.8) { // side: lips round the arches, hollow in the doors below a rising crease
    for (const w of [AX, -AX]) x += .012 * smooth(.45, .37, Math.hypot(z - w, y - AY));
    const yc = .43 + .05 * sat((.8 - z) / 1.6), q = smooth(-.93, -.7, z) * smooth(.93, .7, z); x -= .024 * q * smooth(yc + .012, yc - .03, y) * smooth(.285, .34, y);
    const yh = .775 + .035 * sat((.9 - z) / 2.2); x -= .007 * smooth(yh + .012, yh - .012, y) * smooth(.6, .7, y) * smooth(1.05, .8, z) * smooth(-1.4, -1, z);
  }
  if (z > 1.8) z -= .024 * smooth(GR(y) - .01, GR(y) - .09, x) * smooth(.2, .25, y) * smooth(.575, .53, y);
  if (z < -1.9 - TAIL) z += .024 * smooth(.62, .54, x) * smooth(.452, .425, y) * smooth(.205, .235, y); // recess for the dark panel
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
const CTR = curve([[.6, 1], [1.05, .978], [1.32, .942], [1.6, .9], [1.85, .858], [2, .816], [2.107, .768]]);
const deck = (e, x) => { const z = e[2], c = CTR(z), s = sat(x / (e[0] || 1)), r = .3 + .3 * sat((2.1 - z) / 1.1); return e[1] + (c - e[1]) * (1 - s ** 2.6) + .011 * smooth(2.08, 1.85, z) * smooth(r - .05, r + .015, x) * (1 - s ** 6); }; // bonnet with a raised fold on each side
// ---------------------------------------------------------------- cabin: a loop at the waist and one at the roof
const BASE = [...(estate ? [[0, -2.15], [.4, -2.132], [.6, -2.07], [.705, -1.94], [.768, -1.58]] : [[0, -1.93], [.4, -1.912], [.6, -1.85], [.705, -1.72], [.768, -1.43]]), [.8, -.9], [.806, -.3], [.8, .25], [.785, .72], [.7, .97], [.4, 1.11], [0, 1.16]], BY = [.973, .973, .966, .96, .964, .956, .935, .916, .898, .91, .945, .965];
const ROOF = [...(estate ? [[0, -1.87], [.36, -1.86], [.485, -1.83], [.55, -1.73], [.585, -1.4], [.608, -.82]] : [[0, -1.41], [.36, -1.4], [.485, -1.37], [.55, -1.27], [.585, -1.03], [.608, -.66]]), [.62, -.28], [.612, .02], [.585, .2], [.51, .3], [.3, .375], [0, .4]];
const ridge = curve([...(estate ? [[-2.2, 1.325], [-1.87, 1.366], [-1.4, 1.402], [-.8, 1.427]] : [[-1.75, 1.262], [-1.46, 1.33], [-1.1, 1.383], [-.7, 1.42]]), [-.25, 1.435], [.1, 1.424], [.4, 1.385]]), ry = (x, z) => ridge(z) - .048 * sat(x / .62) ** 2.3;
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

function body() {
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
  const WS = [8.8, 8.95];
  sheet([[WS[0], .02], [WS[0] + .02, .97]], [[11, .02], [11, .97]], 8, 7, G, black, .003);
  sheet([[WS[1], .1], [WS[1] - .03, .93]], [[11, .1], [11, .93]], 8, 7, G, glass, .006);
  sheet(round([[0, .05], [1, .06], [1.8, .13], [2.35, .28]]), [[0, .92], [2.35, .92]], 12, 6, G, black, .003);
  sheet(round([[0, .09], [1, .1], [1.7, .165], [2.02, .29]]), [[0, .88], [1.8, .88]], 12, 6, G, glass, .006);
  // side windows: black surround, then the panes
  const top = curve([...(estate ? [[-1.72, 1.1], [-1.65, 1.19], [-1.52, 1.255], [-1.2, 1.309], [-.7, 1.341]] : [[-1.17, 1.085], [-1.08, 1.17], [-.97, 1.24], [-.8, 1.298], [-.5, 1.338]]), [-.1, 1.35], [.12, 1.335], [.3, 1.272], [.5, 1.168], [.7, 1.045], [.86, .953]]), sill = curve([...(estate ? [[-1.72, 1.082], [-1.2, 1.058]] : [[-1.17, 1.072], [-1, 1.052]]), [-.7, 1.025], [0, .985], [.6, .958], [.95, .945]]);
  const win = (a, b, mat, h, di, n, lean = 0, aa = 0) => { const Z = t => mix(b, a, t), A = [], B = []; for (let k = 0; k <= n; k++) { const z = Z(k / n), l = lean * (1 - k / n) + aa * (k / n); const zt = z + l; A.push([zt, Math.max(sill(z) + di + .001, top(zt) - di)]); B.push([z, sill(z) + di]); } sheet(A, B, n, 4, S, mat, h); };
  win(estate ? -1.715 : -1.165, .855, black, .003, 0, 32); win(-.235, .6, glass, .006, .02, 14, 0, .03); if (estate) { win(-1.02, -.315, glass, .006, .02, 13, .02, .05); win(-1.67, -1.075, glass, .006, .02, 11, .05, 0); } else { win(-.85, -.315, glass, .006, .02, 11, .02, .07); win(-1.125, -.885, glass, .006, .02, 6, .07, 0); } 
  { const z0 = .635, z1 = .79, n = 5; sheet(Array.from({ length: n + 1 }, (_, k) => { const z = mix(z0, z1, k / n); return [z, Math.max(sill(z) + .021, top(z) - .02)]; }), Array.from({ length: n + 1 }, (_, k) => { const z = mix(z0, z1, k / n); return [z, sill(z) + .02]; }), n, 2, S, glass, .006); }

  // nose: dark band that dips in the middle, sharp lamps with an indicator blade towards it, big lower grille
  sheet(round([[0, .672], [.2, .675], [.36, .69]]), [[0, .55], [.09, .552], [.15, .607], [.36, .638]], 14, 3, F, black, .01);
  const N1 = corner(.25, 1.35), strip = (A, B, P) => { const a = even(A, 40), b = even(B, 40); return (s0, s1, f, g, nx, ny, mat, h) => { const t = Array.from({ length: 13 }, (_, k) => { const i = mix(s0, s1, k / 12) * 40, j = Math.min(39, Math.floor(i)); return [mixv(a[j], a[j + 1], i - j), mixv(b[j], b[j + 1], i - j)]; }); sheet(t.map(([p, q]) => mixv(p, q, f)), t.map(([p, q]) => mixv(p, q, g)), nx, ny, P, mat, h); }; };
  const blade = strip([[.35, 2.17, .69], [.57, 2.09, .7215]], [[.35, 2.17, .638], [.57, 2.09, .657]], N1), eye = strip(round([[.545, 2.09, .722], [.66, 2.01, .747], [.77, 1.87, .784], [.84, 1.56, .838]]), round([[.57, 2.09, .556], [.67, 2.01, .6], [.79, 1.87, .69], [.85, 1.56, .826]]), N1);
  blade(0, 1, 0, 1, 6, 2, black, .0035); blade(.05, .9, .12, .84, 5, 2, glass, .007); blade(.22, .84, .34, .66, 4, 1, amber, .01);
  eye(0, 1, 0, 1, 16, 5, black, .004); eye(.02, .97, .05, .95, 14, 4, glass, .007);
  for (const [a, b, g] of [[.07, .18, .52], [.22, .32, .52], [.36, .45, .52]]) { eye(a - .012, b + .012, .14, g + .06, 3, 2, chrome, .01); eye(a, b, .2, g, 3, 2, head, .013); }
  eye(.03, .8, .77, .92, 13, 1, drl, .012); eye(.52, .88, .16, .42, 5, 1, lens, .01);
  { const ys = Array.from({ length: 13 }, (_, k) => mix(.572, .198, k / 12)); sheet(ys.map(y => [GR(y) - .26, y]), ys.map(y => [GR(y), y]), 12, 14, F, black, .0085); sheet([[0, .572], [.2, .572]], [[0, .54], [.2, .54]], 4, 1, F, black, .0085); // frame
    const hw = y => y > .33 ? GR(y) - .07 : mix(.42, GR(.33) - .07, sat((y - .235) / .095)), yy = Array.from({ length: 11 }, (_, k) => mix(.548, .236, k / 10)); sheet(yy.map(y => [0, y]), yy.map(y => [hw(y), y]), 12, 10, F, dark, .0125);
    for (let k = 0; k < 11; k++) { const y = .532 - k * .027, w = hw(y) - .02, p = []; for (let j = 0; j * .021 < w; j++) p.push([j * .021, y + (((j >> 1) + k) % 2 ? .0065 : -.0065)]); sheet(p.map(q => [q[0], q[1] + .0028]), p.map(q => [q[0], q[1] - .0028]), p.length - 1, 1, F, grey, .016, 0); } // honeycomb
    sheet(round([[0, .236], [.4, .238], [.49, .268], [.575, .35]]), round([[0, .19], [.45, .19], [.53, .215], [.588, .335]]), 20, 3, F, RED, .02, .02); // body-coloured lip rising at both ends
    sheet([[.625, .272], [.715, .222]], [[.585, .222], [.68, .2]], 5, 3, F, glass, .013, .01); }
  { const [p] = F([.635, .312], .026), q = (k, r, z) => [p[0] + Math.cos(k * .5236) * r, p[1] + Math.sin(k * .5236) * r, p[2] + z]; for (let k = 0; k < 12; k++) { d.both(p, q(k, .022, 0), q(k + 1, .022, 0), p, lens); d.both(q(k, .022, .001), q(k, .029, 0), q(k + 1, .029, 0), q(k + 1, .022, .001), dark); d.both(q(k, .029, 0), q(k, .029, -.1), q(k + 1, .029, -.1), q(k + 1, .029, 0), dark); } } // fog lamps
  // tail lamps: a slim blade on the tailgate and a deep block on the corner
  const N3 = corner(.3, -1.4 - TAIL), tb = strip([[.34, -2 - TAIL, .845], [.645, -1.95 - TAIL, .882]], [[.34, -2 - TAIL, .822], [.645, -1.95 - TAIL, .79]], N3), tl = strip(round([[.66, -1.95 - TAIL, .884], [.78, -1.86 - TAIL, .904], [.845, -1.7 - TAIL, .925], [.868, -1.5 - TAIL, .945]]), round([[.655, -1.95 - TAIL, .715], [.785, -1.86 - TAIL, .748], [.855, -1.7 - TAIL, .82], [.87, -1.5 - TAIL, .935]]), N3);
  tb(0, 1, 0, 1, 9, 2, black, .004); tb(.05, .98, .08, .92, 9, 2, glass, .007); tb(.08, .97, .14, .54, 8, 1, tail, .011); tb(.6, .95, .62, .86, 4, 1, reverse, .011);
  tl(0, 1, 0, 1, 16, 5, black, .004); tl(.02, .97, .04, .96, 14, 4, glass, .007); tl(.04, .8, .08, .3, 10, 1, tail, .011); tl(.04, .72, .72, .93, 10, 1, tail, .011); tl(.04, .15, .3, .72, 1, 3, tail, .011); tl(.19, .6, .35, .52, 6, 1, brake, .011); tl(.19, .46, .55, .68, 6, 1, amber, .011);
  // rear bumper: dark panel round the plate, body-coloured lip, upright reflectors
  sheet(round([[0, .438], [.46, .438], [.53, .405], [.735, .2]]), round([[0, .238], [.52, .238], [.6, .222], [.665, .2]]), 22, 5, R, black, .006);
  { const N4 = corner(.3, -1.5 - TAIL); sheet([[.79, -1.97 - TAIL, .445], [.815, -1.935 - TAIL, .445]], [[.765, -1.97 - TAIL, .235], [.8, -1.935 - TAIL, .235]], 1, 5, N4, tail, .008); line([[.785, -1.975 - TAIL, .46], [.757, -1.975 - TAIL, .225]], .012, N4, 5); }
  line(round([[0, .572], [.42, .575], [.6, .605], [.665, .71]]), .009, R, 20); line(round([[.655, .885], [.635, .92], [.61, .95]]), .006, R, 4); // tailgate
  // doors, bonnet edge, filler flap
  line([[.735, .925], [.785, .72], [.785, .42], [.74, .285]], .005, S, 12); line([[-.27, .955], [-.285, .7], [-.285, .285]], .005, S, 12); line(round([estate ? [-1.05, 1.035] : [-1.14, 1.05], [estate ? -1.09 : -1.13, .9], [-1.03, .72], [-.9, .48], [-.8, .285]]), .005, S, 16); line([[-.8, .285], [.74, .285]], .005, S, 18);
  line(round([[.735, 1.0], [.745, 1.3], [.75, 1.6], [.69, 1.84], [.54, 2.02], [.3, 2.105], [0, 2.135]]), .006, T, 26, dark, .0045);
  line([[1.55, .815], [1.44, .672]], .004, S, 4); line(round([[-1.6, .85], [-1.63, .72], [-1.585, .57]]), .004, S, 6); // bumper joints
  { const c = [-1.375, .865], r = .066; line(Array.from({ length: 25 }, (_, k) => { const a = k / 24 * 6.2832, e = v => Math.sign(v) * Math.abs(v) ** .5; return [c[0] + e(Math.cos(a)) * r, c[1] + e(Math.sin(a)) * r]; }), .004, S, 24); }
  // handles
  for (const z of [-.14, -.86]) { const y = z > -.5 ? .815 : .835; sheet([[z - .08, y - .01], [z + .08, y - .01]], [[z - .07, y - .026], [z + .07, y - .026]], 5, 1, S, dark, .003); const p = [-.09, -.075, -.03, .03, .075, .09], o = [.004, .022, .028, .028, .022, .004], q = (k, dy, h) => { const v = S([z + p[k], y + dy], h)[0]; return v; };
    for (let k = 0; k < 5; k++) { const a = q(k, -.012, o[k]), b = q(k, .012, o[k]), c = q(k + 1, .012, o[k + 1]), e = q(k + 1, -.012, o[k + 1]), g = p => [p[0] - .014, p[1], p[2]]; d.both(a, b, c, e, RED); d.both(b, g(b), g(c), c, RED); d.both(g(a), a, e, g(e), RED); } }
  // spoiler over the rear window
  { const n = 12, X = .565, sec = k => { const x = X * k / n, f = k / n, z0 = (estate ? -1.7 : -1.2) + .02 * f * f, z1 = (estate ? -2.04 : -1.585) + .05 * f ** 3, y0 = ry(x, z0), y1 = (estate ? 1.362 : 1.33) - .045 * f ** 2.3; return [[x, y0 + .004, z0], [x, mix(y0, y1, .5) + .012, mix(z0, z1, .5)], [x, y1 + .003, z1 + .02], [x, y1 - .005, z1], [x, y1 - .03, z1 + .012], [x, y1 - .035, z1 + .16]]; };
    for (let k = 0; k < n; k++) { const a = sec(k), b = sec(k + 1); for (let j = 0; j < 5; j++) d.both(a[j], b[j], b[j + 1], a[j + 1], j < 4 ? RED : black); if (k < 4) { const q = (p, t) => add(mixv(p[3], p[4], t), [0, 0, -.003]); d.both(q(a, .2), q(b, .2), q(b, .8), q(a, .8), brake); } }
    const e = sec(n), k2 = add(cabin(2.15, .5), [-.004, .004, -.01]), inn = p => [p[0] - .012, p[1], p[2]]; // ends: painted edge, and a dark fin reaching down along the glass
    for (const [a, b, c, col] of [[e[0], e[5], e[1], RED], [e[1], e[5], e[4], RED], [e[1], e[4], e[2], RED], [e[2], e[4], e[3], RED], [e[5], k2, e[4], black]]) { const f = cross(sub(b, a), sub(c, a))[0] > 0, [p, q] = f ? [b, c] : [c, b]; d.both(a, p, q, a, col); d.both(inn(a), inn(q), inn(p), inn(a), black); }
    d.both(e[4], k2, inn(k2), inn(e[4]), black); }
  extra?.({ m, d, S, R, ry });
  if (estate) for (const g of [1, -1]) { // roof rails
    const q = z => [g * .545, ry(.545, z) + .034 * smooth(-1.62, -1.5, z) * smooth(.14, .02, z) - .002, z]; wire(m, [-1.62, -1.56, -1.48, -1.1, -.7, -.3, -.04, .06, .14].map(q), .013, black, 6); }
  s.into(m, 40); d.into(m, 40);

  // arch lips and liners, underbody
  for (const w of [AX, -AX]) { const I = cols.flatMap(([, ya], i) => ya && Math.abs(C[i][0][2] - w) < .5 ? [i] : []), low = c => c.filter(p => p[1] < AY - .01), E = [...low(C[I[0] - 1]), ...I.map(i => C[i][0]), ...low(C[I.at(-1) + 1]).reverse()], L = new Soup(), X = .56;
    for (let k = 0; k + 1 < E.length; k++) { const a = E[k], b = E[k + 1], q = (p, d) => [p[0] - d, p[1], p[2]], z = p => [X, p[1], p[2]]; L.both(a, b, q(b, .03), q(a, .03), RED); L.both(q(a, .03), q(b, .03), z(b), z(a), dark); L.both(z(a), z(b), [X, AY - .14, w], [X, AY - .14, w], dark); }
    L.into(m, 40); }
  box(m, [-.555, .19, -1.93 - TAIL], [1.11, .3, 3.86 + TAIL], dark); box(m, [-.79, .2, -.94], [1.58, .1, 1.88], dark);
  box(m, [-.5, .164, 1.7], [1, .17, .32], dark); box(m, [-.66, .24, -1.9 - TAIL], [1.32, .1, .22 + TAIL], dark);
  // mirrors
  { const q = new Soup(), c = [.935, 1.03, .56], U = 16, V = 10, pw = (v, e) => Math.sign(v) * Math.abs(v) ** e, f = (i, j) => { const a = i / U * 2 * Math.PI, b = (j / V - .5) * Math.PI, cb = pw(Math.cos(b), .5), x = .098 * cb * pw(Math.cos(a), .5), y = .062 * pw(Math.sin(b), .6), z = .075 * cb * pw(Math.sin(a), .8); return [c[0] + x, c[1] + y * (1 + x * 1.2) + x * .1, c[2] + Math.max(-.034, z) - x * .22]; };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) q.both(f(i, j), f(i, j + 1), f(i + 1, j + 1), f(i + 1, j), j < 3 ? black : RED);
    const g = (a, b) => { const x = a * .073, y = b * .042; return [c[0] + x, c[1] + y * (1 + x * 1.2) + x * .1, c[2] - .0365 - x * .22]; }; q.both(g(1, -1), g(-1, -1), g(-1, 1), g(1, 1), chrome);
    const a0 = [.765, .905, .6], a1 = [.885, .985, .57]; for (const k of [1, -1]) { const w = k; tube(m, [w * a0[0], a0[1], a0[2]], [w * a1[0], a1[1], a1[2]], .022, black, 8); }
    q.into(m, 45); }
  // wipers, aerial fin
  { const W = (x, t) => { let u = 8.6, best = [0, 1e9]; for (; u <= 11; u += .02) { const e = Math.abs(cabin(u, t)[0] - Math.abs(x)); if (e < best[1]) best = [u, e]; } const [p] = G([best[0], t], .015); return [x, p[1], p[2]]; }; for (const [a, b] of [[.62, .02], [-.02, -.55]]) wire(m, [0, .01, .17, .33, .5, .67, .83, .99, 1].map(u => W(mix(a, b, u), .05 + .05 * Math.sin(Math.PI * u) + .03 * u)), .007, black);
    const y = z => ry(0, z) - .003, f = new Soup(), n = 6, h = t => .06 * Math.sin(Math.min(1, t * 1.15) * Math.PI / 2) ** 1.3, zz = t => (estate ? -1.5 : -1.18) - .17 * t; for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, w = t => .022 * Math.sin(Math.PI * (.12 + .8 * t)); const B = t => [w(t), y(zz(t)), zz(t)], A = t => [.003, y(zz(t)) + h(t), zz(t)]; f.both(B(t0), B(t1), A(t1), A(t0), black); f.both(A(t0), A(t1), mir(A(t1)), mir(A(t0)), black); if (k === n - 1) f.quad(mir(B(1)), mir(A(1)), A(1), B(1), black); } f.into(m, 30); }
  // rear wiper
  wire(m, [-.02, 0, .55, 1.1, 1.12].map(u => { const p = G([Math.abs(u), .17 + .03 * u], .014)[0]; return u < 0 ? mir(p) : p; }), .006, black);
  const zf = F([0, .42], .02)[0][2]; plate(m, id, [0, .425, zf + .006], 1); plate(m, id, [0, .34, Math.min(R([0, .28], 0)[0][2], R([0, .4], 0)[0][2]) - .014], -1);
  if (estate) for (let k = 2; k < m.v.length; k += 14) m.v[k] += (SPEC.axle - AX) * Math.max(-1, Math.min(1, m.v[k] / .8)); // longer wheelbase
  return m;
}
function wheel() { // 18 inch, ten pairs of slim bright spokes over dark pockets, on a 225/40 tyre
  const t = new Mesh(), R = SPEC.wheelR, la = (p, n, [mat, c, e]) => t.lathe([0, 0, 0], p, n, c, mat, e), Q = (a, b, c, d, [mat, col, e]) => t.quad(a, b, c, d, null, col, mat, e);
  la([[.215, -.1], [.27, -.112], [.3, -.1], [R, -.078], [R, -.03], [R - .006, -.026], [R - .006, -.018], [R, -.014], [R, .014], [R - .006, .018], [R - .006, .026], [R, .03], [R, .078], [.304, .1], [.275, .112], [.25, .109], [.243, .101]], 44, tyre);
  la([[.243, .101], [.238, .106], [.231, .102]], 44, alloy); la([[.231, .102], [.224, .08], [.215, -.05]], 44, black);
  la([[.15, .0], [0, .0]], 28, grey); la([[.222, -.03], [0, -.03]], 24, dark); la([[.05, .05], [.05, .08], [.044, .086], [.03, .087], [.028, .09], [0, .091]], 20, black);
  for (let k = 0; k < 10; k++) for (const g of [1, -1]) { const b = k / 10 * 2 * Math.PI + .16, d = [Math.cos(b), Math.sin(b)], n = [-d[1], d[0]], st = [[.046, .0085, .0055, .082], [.1, .014, .0065, .083], [.17, .0215, .0085, .09], [.234, .029, .0115, .1]];
    const p = (j, q, dy) => { const [r, c, w, y] = st[j], o = g * c + q * w; return [d[0] * r + n[0] * o, y + dy, d[1] * r + n[1] * o]; };
    for (let j = 0; j < 3; j++) { Q(p(j, .8, 0), p(j + 1, .8, 0), p(j + 1, -.8, 0), p(j, -.8, 0), alloy); for (const q of [1, -1]) { const A = [p(j, q, -.045), p(j + 1, q, -.045), p(j + 1, q * .8, 0), p(j, q * .8, 0)]; Q(...(q > 0 ? A : A.reverse()), black); } } }
  for (let k = 0; k < 5; k++) { const a = (k + .5) / 5 * 2 * Math.PI; t.lathe([Math.cos(a) * .037, 0, Math.sin(a) * .037], [[.006, .08], [.006, .0885], [0, .0885]], 6, dark[1], dark[0], dark[2]); }
  return wheelFrom(t);
}
return { SPEC, body, wheel };
}
export const { SPEC, body, wheel } = build();
// Front doors, for the hatchback only. The small pane ahead of the mirror stays on the body.
const ARM = [[.765, .905, .6], [.885, .985, .57]], onArm = v => ARM.some(a => Math.abs(Math.hypot(Math.abs(v[0]) - a[0], v[1] - a[1], v[2] - a[2]) - .022) < 3e-4); // corners of the mirror's arm
const onHandle = v => Math.abs(v[1] - .815) < .0185 && [.03, .075, .09].some(d => Math.abs(Math.abs(v[2] + .14) - d) < .006); // the door handle, so that the lining does not follow it
const EDGE = 1e-4, isEdge = (m, k) => m.v[k + 11] === MAT.paint([0, 0, 0])[0] && m.v[k + 12] === EDGE; // marks the edges of door and frame; too small to survive packing
// what gets a lining: not trim, frame, bonnet, door handles, arches or the narrow rims of the panes, whose lining would show outside
const lined = f => { if (f[0][11] === MAT.dark[0] || f[0][12] === EDGE || f.every(v => v[2] > .54 && v[1] < 1.03 && v[4] > .92) || !f.every(v => v[1] > .9 || Math.abs(v[2]) < .955) || f.every(v => v[1] > .8 && v[1] < .87 && v[2] > -.96 && v[2] < -.76)) return false; if (f[0][11] !== MAT.glass[0]) return true; const c = cross(sub(f[1], f[0]), sub(f[2], f[0])); return Math.hypot(...c) > .008 * Math.max(...f.map((v, i) => Math.hypot(...sub(v.slice(0, 3), f[(i + 1) % 3])))); };
const within = (l, z, y) => l.reduce((o, a, i) => { const b = l[(i + 1) % l.length]; return (a[1] > y) !== (b[1] > y) && z < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) ? !o : o; }, false);
export const DOORS = {
  // corners every .07 m above the sill where the skin bends: there the cutter bends the inner side too
  outline: [[.617, .955], [.617, .918], [.74, .905], [.748, .872], [.785, .72], [.785, .42], [.7633, .355], [.7517, .32], [.74, .285], [-.285, .285], [-.285, .355], [-.285, .425], [-.285, .495], [-.285, .7], [-.2725, .915], [-.271, .942], [-.27, .955], [-.2704, .985], [-.275, 1.346], [-.1, 1.35], [.12, 1.335], [.3, 1.272], [.5, 1.168], [.617, 1.097]],
  window: [[-.235, 1.002], [0, 1.005], [.3, .995], [.6, .978], [.6, 1.085], [.5, 1.146], [.3, 1.25], [.12, 1.313], [-.1, 1.33], [-.235, 1.328]],
  mirror: { z: [.44, .68], y: [.95, 1.12], x: .8 }, also: f => f.every(onArm) || f.every(onHandle), min: y => y < .88 ? .8 : .5, hinge: [.862, .745], thick: .05, jamb: .06, paint: [...MAT.paint(hex('#b3101a')).slice(0, 2), [EDGE, 0]],
  cabin: { floor: .31, roof: 1.32, dash: .56, back: -.955, front: 1.2, half: .765, top: .6, belt: .95, seat: [.38, .48, .14], wheel: [.38, .88, .4], line: lined },
  more({ open, left, right, quad }) {
    // the end of the bonnet inside the car, which nobody sees while the doors are shut
    for (const m of [open, left, right]) { const v = m.v, end = i => !onArm(v.slice(i * 14, i * 14 + 3)) && v[i * 14 + 2] > .4 && v[i * 14 + 2] < .76 && v[i * 14 + 1] > .87 && v[i * 14 + 1] < 1.03 && Math.abs(v[i * 14]) < .77 && Math.abs(v[i * 14 + 4]) > .8, l = []; for (let k = 0; k < m.i.length; k += 3) { const t = m.i.slice(k, k + 3); const c = j => t.reduce((s, i) => s + (j ? v[i * 14 + j] : Math.abs(v[i * 14])) / 3, 0); if (!t.every(end) && !(m === open && !isEdge(m, t[0] * 14) && c(0) > .6 && c(1) > .86 && c(1) < 1 && c(2) > .4 && within(DOORS.outline, c(2), c(1)))) l.push(...t); } m.i = l; }
    for (const m of [left, right]) for (let k = 0; !isEdge(m, k); k += 14) if (!onArm(m.v.slice(k, k + 3)) && m.v[k + 1] > .88 && (m.v[k + 1] < .955 && Math.abs(m.v[k]) < .785 || m.v[k + 1] < 1 && Math.abs(m.v[k]) < .775 && m.v[k + 2] > .5 && m.v[k + 4] > .5)) m.v[k] = Math.sign(m.v[k]) * .785; // the shoulder must not stick out of the door's inner side
    for (let k = 0, v = open.v; k < v.length; k += 14) if (Math.abs(v[k + 4]) > .8 && Math.abs(v[k]) > .66 && Math.abs(v[k]) < .785 && v[k + 1] > .88 && v[k + 1] < .985 && v[k + 2] > -1.1 && v[k + 2] < .5) v[k] = Math.sign(v[k]) * .785; // nor into the cabin at the back doors
    let last = 0; for (const m of [open, left, right]) for (let k = 0; k < m.v.length; k += 14) if (isEdge(m, k)) { m.v[k] -= Math.sign(m.v[k]) * (m === open ? .002 : .001); if (m === open) last = k; } // just under the skin, not under the gap line that lies on it
    for (let k = last + 14, v = open.v; k < v.length; k += 14) { // the lining: panes in front of the paint they lie on, and nothing hanging into the doorway
      if (v[k + 11] === MAT.glass[0]) for (let j = 0; j < 3; j++) v[k + j] += v[k + 3 + j] * .012;
      else if (Math.abs(v[k]) > (v[k + 1] > .98 && v[k + 8] === .1 ? .5 : .66) && Math.abs(v[k + 3]) > (v[k + 1] > .98 ? .3 : .1) && v[k + 1] < 1.37 && [0, .04].some(d => within(DOORS.outline, v[k + 2] + d, v[k + 1]))) for (const j of [1, 2]) v[k + j] -= v[k + 3 + j] * .025;
    }
    // the corner below the front end of the window, and the front of the little step beside the fixed pane; seen from both sides
    const trim = [MAT.dark[0], [.03, .031, .034], [0, 0]], X = .745, two = (m1, m2, p, mat) => { const n = norm(cross(sub(p[1], p[0]), sub(p.at(-1), p[0]))), at = h => p.map(q => add(q, mul(n, h))); quad(m1, m2, at(.001), mat); quad(m1, m2, at(-.001).reverse(), mat); };
    two(left, right, [[X, .87, .52], [X, .87, .737], [X, .907, .737], [X, .92, .617], [X, .92, .52]], trim); two(left, right, [[X, .92, .52], [X, .92, .617], [X, .975, .617], [X, .975, .52]], trim);
    quad(left, right, [[X, .979, .617], [.775, .979, .617], [.775, .979, .5], [X, .979, .5]], trim);
    for (const [y, a, b] of [[.76, -.286, -.78], [.31, -.78, -.955]]) quad(open, open, [[.76, y, b], [.76, y, a], [.76, .99, a], [.76, .99, b]], trim); quad(open, open, [[.76, .99, -.286], [.76, .99, -.955], [.8, .99, -.955], [.8, .99, -.286]].reverse(), trim); // inside of the back doors below their windows, and their end at the wall
    two(open, open, [[.8, .918, .6185], [.74, .918, .6185], [.74, .955, .6185], [.8, .955, .6185]], DOORS.paint);
    // top of the dashboard, over the end of the bonnet that reaches in under the windscreen
    const s = new Soup(), Z = [[.557, .765, .947, 1.014], [.72, .745, .945, 1.012], [.9, .68, .955, 1.002], [1.06, .45, .97, .992]], N = 6, at = ([z, w, a, b], k) => [w * k / N, b + (a - b) * (k / N) ** 2.6, z];
    for (let k = 0; k < N; k++) { for (let i = 0; i + 1 < Z.length; i++) s.both(at(Z[i], k), at(Z[i + 1], k), at(Z[i + 1], k + 1), at(Z[i], k + 1), trim); const a = at(Z[0], k), b = at(Z[0], k + 1), q = p => [p[0], .83, p[2]]; s.both(q(a), a, b, q(b), trim); }
    for (let i = 0; i + 1 < Z.length; i++) { const a = at(Z[i], N), b = at(Z[i + 1], N), q = p => [p[0], .7, p[2]]; s.both(q(b), q(a), a, b, trim); }
    s.both([.7, .922, .6], [.795, .922, .6], [.795, .908, .74], [.7, .908, .74], trim); s.both([.7, .908, .74], [.795, .908, .74], [.795, .922, .6], [.7, .922, .6], trim); // under the corner of the bonnet
    for (const [a, b] of [[[0, 1.39], [.45, 1.365]], [[.45, 1.365], [.6, 1.32]]]) { const z = -.955, q = p => [p[0], 1.31, z]; s.both(q(a), q(b), [...b, z], [...a, z], trim); } // the wall behind the seats, up to the roof
    s.into(open, 30); box(open, [.33, .835, .375], [.1, .09, .035], trim); // middle of the steering wheel
  },
};
export const doors = () => openDoors(body(), DOORS);
