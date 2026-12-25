// Compact red hatchback, 2019 on (4.37 x 1.79 x 1.435 m). The skin is a net of control points: levels from sill to shoulder,
// each running from the middle of the tail round to the middle of the nose.
// Lamps, windows, grille and panel gaps are thin patches laid over the skin.
import { Mesh, MAT, Soup, add, box, cr, cross, curve, hex, mir, mix, mixv, mul, norm, plate, sat, smooth, sub, tube, wheelFrom } from './kit.mjs';
import { openDoors } from './doors.mjs'; import { clearCabin } from './clear.mjs';
import { emblem, letters } from './badges.mjs';
// build() also makes the estate (4.65 m): the same nose and doors with its own longer roof and tail. In the end its middle is
// stretched by 30 mm at each axle for the longer wheelbase.
// Toyota, Corolla and their emblems are trademarks of their owner; `BRANDS=0 npm run cities` leaves them off.
const HATCH = { id: 'corolla', name: 'Corolla', length: 4.37, width: 1.79, height: 1.435, front: 2.255, rear: 2.115, axle: 1.32, track: 1.53, wheelR: .317,
  mass: 1350 };
const ESTATE = { length: 4.65, front: 2.285, rear: 2.365, axle: 1.35, mass: 1430 };
const { glass, black, dark, grey, alloy, chrome, tyre, lens, head, drl, tail, brake, amber, reverse } = MAT;
/** One Corolla: { id, name, colour, estate, extra }. extra(tools) may add things to the skin before it is finished. */
export function build({ id = HATCH.id, name = HATCH.name, colour = '#b3101a', estate = false, extra } = {}) {
const SPEC = { ...HATCH, ...(estate ? ESTATE : {}), id, name }, RED = MAT.paint(hex(colour)), TAIL = estate ? .22 : 0;
const AX = HATCH.axle, AR = .356, AY = .322; // wheel arch: radius and height of its middle
// ---------------------------------------------------------------- lower body
const LV = 9, side = (z, x, y) => x.map((v, i) => [v, y[i], z]), pts = (y, ...xz) => xz.map(([x, z], i) => [x, y[i], z]);
const NET = [
  ...(estate ? [
    pts([.2, .3, .45, .555, .585, .72, .87, .965, 1.015], [0, -2.3], [0, -2.32], [0, -2.33], [0, -2.335], [0, -2.295], [0, -2.28], [0, -2.285], [0, -2.25],
      [0, -2.17]),
    pts([.2, .3, .45, .555, .585, .72, .87, .96, 1.01], [.42, -2.27], [.42, -2.29], [.42, -2.3], [.42, -2.305], [.42, -2.265], [.42, -2.235], [.42, -2.21],
      [.41, -2.17], [.4, -2.09]),
    pts([.215, .3, .45, .555, .585, .72, .87, .955, .995], [.64, -2.13], [.665, -2.15], [.68, -2.16], [.685, -2.16], [.67, -2.125], [.66, -2.11],
      [.65, -2.085], [.625, -2.05], [.595, -1.985]),
    pts([.235, .3, .44, .555, .585, .72, .87, .945, .98], [.79, -1.96], [.805, -1.985], [.815, -1.995], [.82, -1.99], [.812, -1.965], [.79, -1.95],
      [.755, -1.91], [.725, -1.87], [.695, -1.82]),
    pts([.225, .29, .43, .565, .6, .74, .872, .945, .975], [.83, -1.71], [.852, -1.72], [.864, -1.72], [.868, -1.71], [.866, -1.7], [.852, -1.69],
      [.805, -1.68], [.775, -1.66], [.745, -1.63]),
  ] : [
    pts([.2, .3, .45, .585, .625, .75, .885, .965, 1], [0, -2.07], [0, -2.09], [0, -2.097], [0, -2.115], [0, -2.04], [0, -2.002], [0, -2.022], [0, -1.99],
      [0, -1.93]),
    pts([.2, .3, .45, .585, .622, .75, .885, .962, .995], [.42, -2.045], [.42, -2.065], [.42, -2.073], [.42, -2.085], [.42, -2.015], [.42, -1.97],
      [.42, -1.945], [.41, -1.9], [.4, -1.85]),
    pts([.215, .3, .45, .58, .62, .75, .885, .955, .985], [.64, -1.93], [.665, -1.955], [.68, -1.965], [.685, -1.965], [.67, -1.91], [.65, -1.86],
      [.635, -1.815], [.61, -1.77], [.58, -1.72]),
    pts([.235, .3, .44, .575, .61, .75, .875, .945, .972], [.79, -1.82], [.805, -1.84], [.815, -1.85], [.82, -1.845], [.812, -1.82], [.785, -1.765],
      [.745, -1.7], [.715, -1.655], [.685, -1.625]),
    pts([.225, .29, .43, .575, .61, .75, .872, .945, .97], [.83, -1.67], [.852, -1.68], [.866, -1.68], [.87, -1.67], [.868, -1.665], [.854, -1.61],
      [.8, -1.55], [.765, -1.51], [.735, -1.48]),
  ]),
  side(-1.32, [.833, .863, .879, .884, .885, .881, .862, .838, .81], [.175, .25, .42, .58, .62, .75, .875, .94, .965]),
  side(-.75, [.812, .852, .862, .868, .871, .877, .868, .846, .822], [.175, .25, .42, .58, .62, .75, .86, .92, .945]),
  side(0, [.805, .848, .854, .862, .866, .872, .863, .844, .822], [.175, .25, .42, .58, .62, .75, .845, .895, .918]),
  side(.75, [.81, .85, .857, .867, .87, .87, .856, .834, .81], [.175, .25, .42, .58, .62, .74, .825, .872, .895]),
  side(1.32, [.825, .852, .87, .874, .873, .86, .83, .8, .772], [.175, .25, .42, .575, .614, .712, .79, .84, .868]),
  side(1.68, [.798, .834, .85, .847, .837, .795, .76, .732, .706], [.172, .25, .415, .565, .605, .7, .762, .803, .828]),
  pts([.172, .25, .415, .56, .598, .672, .735, .775, .797], [.735, 1.9], [.765, 1.94], [.778, 1.955], [.775, 1.945], [.762, 1.935], [.733, 1.9], [.7, 1.86],
    [.68, 1.835], [.66, 1.81]),
  pts([.182, .25, .415, .55, .585, .645, .692, .722, .742], [.6, 2.09], [.625, 2.115], [.635, 2.125], [.63, 2.12], [.62, 2.108], [.6, 2.065], [.585, 2.02],
    [.57, 1.985], [.555, 1.96]),
  pts([.19, .25, .415, .55, .584, .64, .682, .706, .723], [.31, 2.2], [.32, 2.19], [.32, 2.21], [.32, 2.215], [.32, 2.2], [.32, 2.165], [.315, 2.128],
    [.31, 2.1], [.305, 2.075]),
  pts([.195, .25, .415, .55, .583, .638, .678, .7, .716], [0, 2.235], [0, 2.215], [0, 2.235], [0, 2.243], [0, 2.23], [0, 2.195], [0, 2.158], [0, 2.13],
    [0, 2.105]),
];
const K = NET.length - 1, spl = (a, b, c, d, t) => b.map((v, j) => v + .5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * v + 4 * c[j] - d[j] + t * (3 * (v - c[j]) + d[j] - a[j]))));
const at4 = (n, u, f, mirror) => { const i = Math.min(n - 1, Math.floor(u)), g = k => k < 0 ? (mirror ? mir(f(-k)) : f(0)) : k > n ? (mirror ? mir(f(2 * n - k)) : f(n)) : f(k); return spl(g(i - 1), g(i), g(i + 1), g(i + 2), u - i); };
const GR = curve([[.17, .49], [.235, .6], [.285, .656], [.32, .636], [.4, .577], [.5, .497], [.555, .44]]); // half width of the big lower grille
function skin(u, v) {
  const p = at4(LV - 1, v, l => at4(K, u, k => NET[k][l], true), false); let [x, y, z] = p; x = Math.max(0, x);
  if (Math.abs(z) < 1.8) { // side: lips round the arches, hollow in the doors below a rising crease
    for (const w of [AX, -AX]) x += .012 * smooth(.45, .37, Math.hypot(z - w, y - AY));
    const yc = .43 + .05 * sat((.8 - z) / 1.6), q = smooth(-.93, -.7, z) * smooth(.93, .7, z); x -= .024 * q * smooth(yc + .012, yc - .03, y) * smooth(.285, .34, y);
    const yh = .775 + .035 * sat((.9 - z) / 2.2); x -= .007 * smooth(yh + .012, yh - .012, y) * smooth(.6, .7, y) * smooth(1.05, .8, z) * smooth(-1.4, -1, z);
  }
  if (z > 1.8) z -= .024 * smooth(GR(y) - .01, GR(y) - .09, x) * smooth(.215, .25, y) * smooth(.555, .525, y);
  if (z < -1.8 - TAIL && !estate) z += .02 * smooth(.62, .54, x) * smooth(.56, .53, y) * smooth(.25, .28, y); // recess for the dark panel
  // and for the plate
  if (z < -1.8 - TAIL && estate) z += .02 * smooth(.62, .54, x) * smooth(.413, .39, y) * smooth(.205, .235, y) + .022 * smooth(.35, .3, x) * smooth(.845,
    .815, y) * smooth(.645, .675, y);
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
const CTR = curve([[.6, .99], [1.05, .967], [1.32, .934], [1.6, .885], [1.8, .83], [1.9, .796], [2, .755], [2.105, .716]]);
// bonnet with a raised fold on each side
const deck = (e, x) => {
  const z = e[2], c = CTR(z), s = sat(x / (e[0] || 1)), r = .3 + .3 * sat((2.1 - z) / 1.1);
  return e[1] + (c - e[1]) * (1 - s ** 2.6) + .011 * smooth(2.05, 1.7, z) * smooth(r - .05, r + .015, x) * (1 - s ** 6);
};
// ---------------------------------------------------------------- cabin: a loop at the waist and one at the roof
const BASE = [
  ...(estate ? [[0, -2.15], [.39, -2.075], [.575, -1.965], [.68, -1.8], [.74, -1.55]] : [[0, -1.915], [.39, -1.835], [.565, -1.71], [.665, -1.605],
    [.735, -1.42]]),
  [.785, -.9], [.8, -.3], [.795, .25], [.78, .76], [.705, 1.08], [.4, 1.155], [0, 1.18],
];
const BY = [...(estate ? [1, .995, .98, .962, .95] : [.985, .98, .97, .955, .945]), .934, .912, .888, .862, .9, .932, .95];
const ROOF = [
  ...(estate ? [[0, -1.72], [.36, -1.71], [.46, -1.67], [.515, -1.56], [.538, -1.25], [.545, -.82]] : [[0, -1.41], [.36, -1.4], [.46, -1.36], [.515, -1.25],
    [.538, -.98], [.545, -.66]]),
  [.548, -.28], [.548, .02], [.545, .2], [.525, .315], [.3, .385], [0, .405],
];
const ridge = curve([...(estate ? [[-1.95, 1.3], [-1.7, 1.348], [-1.4, 1.382], [-1, 1.413], [-.7, 1.428]] : [[-1.6, 1.34], [-1.41, 1.37], [-1.2, 1.395],
  [-1, 1.411], [-.7, 1.428]]), [-.45, 1.435], [-.2, 1.429], [0, 1.41], [.2, 1.379], [.32, 1.355], [.405, 1.334]]);
const ry = (x, z) => ridge(z) - .048 * sat(x / .62) ** 2.3;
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
  const back = estate ? [[-1.615, 1.082], [-1.5, 1.17], [-1.37, 1.248], [-1, 1.312], [-.7, 1.335]] : [[-1.213, 1.07], [-1.08, 1.184], [-.9, 1.293],
    [-.62, 1.334]];
  const top = curve([...back, [-.3, 1.346], [-.065, 1.338], [.163, 1.3], [.342, 1.255], [.505, 1.188], [.636, 1.12], [.783, 1.042], [.95, .95]]);
  const sill = curve([...(estate ? [[-1.615, 1.07], [-1.22, 1.033]] : [[-1.213, 1.057]]), [-.88, 1.004], [-.62, .985], [-.228, .957], [.1, .938], [.49, .92],
    [.95, .928]]);
  const win = (a, b, mat, h, di, n, lean = 0, aa = 0) => { const Z = t => mix(b, a, t), A = [], B = []; for (let k = 0; k <= n; k++) { const z = Z(k / n), l = lean * (1 - k / n) + aa * (k / n); const zt = z + l; A.push([zt, Math.max(sill(z) + di + .001, top(zt) - di)]); B.push([z, sill(z) + di]); } sheet(A, B, n, 4, S, mat, h); };
  win(estate ? -1.61 : -1.21, .94, black, .003, 0, 32);
  win(-.235, .6, glass, .006, .02, 14, 0, .03);
  win(-.86, -.315, glass, .006, .02, 11, .0, .05);
  if (estate) {
    win(-1.16, -.89, glass, .006, .02, 5, 0, .17);
    win(-1.55, -1.235, glass, .006, .024, 8, .12, 0);
  } else win(-1.16, -.89, glass, .006, .02, 6);
  win(.635, .8, glass, .006, .02, 5);

  // nose: dark band that dips in the middle, sharp lamps with an indicator blade towards it, big lower grille
  sheet(round([[0, .655], [.16, .655], [.31, .662]]), [[0, .545], [.055, .548], [.12, .598], [.31, .624]], 14, 3, F, black, .008);
  const N1 = corner(.25, 1.35);
  const strip = (A, B, P) => {
    const a = even(A, 40), b = even(B, 40);
    return (s0, s1, f, g, nx, ny, mat, h) => {
      const t = Array.from({ length: 13 }, (_, k) => {
        const i = mix(s0, s1, k / 12) * 40, j = Math.min(39, Math.floor(i));
        return [mixv(a[j], a[j + 1], i - j), mixv(b[j], b[j + 1], i - j)];
      });
      sheet(t.map(([p, q]) => mixv(p, q, f)), t.map(([p, q]) => mixv(p, q, g)), nx, ny, P, mat, h);
    };
  };
  // headlamps: a slim blade towards the badge, and a block round the corner that reaches down at its inner end
  const blade = strip([[.315, 2.155, .662], [.625, 2.02, .716]], [[.29, 2.165, .622], [.635, 2.01, .636]], N1);
  const eye = strip(round([[.625, 2.02, .716], [.69, 1.94, .738], [.745, 1.8, .768], [.775, 1.6, .786]]),
    round([[.645, 2.1, .553], [.7, 1.99, .586], [.75, 1.82, .684], [.768, 1.6, .772]]), N1);
  blade(0, 1, 0, 1, 7, 2, black, .0035);
  blade(.03, 1, .08, .9, 6, 2, glass, .007);
  blade(.1, .52, .34, .66, 4, 1, amber, .01);
  blade(.6, .93, .24, .72, 3, 1, lens, .01);
  eye(0, 1, 0, 1, 14, 5, black, .004);
  eye(.02, .97, .05, .95, 12, 4, glass, .007);
  const round2 = (x, z, y, r, mat, h) => { // a round lens
    const l = Math.hypot(x - .25, z - 1.35), t = [(z - 1.35) / l, (.25 - x) / l], k = Array.from({ length: 9 }, (_, i) => i / 8 * Math.PI);
    const at = g => k.map(a => [x + g * t[0] * Math.sin(a) * r, z + g * t[1] * Math.sin(a) * r, y + Math.cos(a) * r]);
    sheet(at(-1), at(1), 8, 2, N1, mat, h);
  };
  round2(.675, 1.955, .667, .038, chrome, .01);
  round2(.675, 1.955, .667, .029, head, .0125);
  eye(.05, .8, .8, .93, 10, 1, drl, .012);
  eye(.03, .13, .5, .8, 1, 2, drl, .012);
  eye(.5, .84, .2, .5, 4, 1, lens, .01);
  { // grille: black frame, dark opening, honeycomb, and the painted lip below
    const ys = Array.from({ length: 12 }, (_, k) => mix(.553, .203, k / 11));
    sheet(ys.map(y => [GR(y) - .24, y]), ys.map(y => [GR(y), y]), 11, 8, F, black, .0065);
    const hw = y => y > .345 ? GR(y) - .04 : mix(.36, GR(.345) - .04, sat((y - .25) / .095)), yy = Array.from({ length: 11 }, (_, k) => mix(.545, .25, k / 10));
    sheet(yy.map(y => [0, y]), yy.map(y => [hw(y), y]), 10, 9, F, dark, .0125);
    for (let k = 0; k < 10; k++) {
      const y = .528 - k * .0285, w = hw(y) - .02, p = [];
      for (let j = 0; j * .026 < w; j++) p.push([j * .026, y + (((j >> 1) + k) % 2 ? .0068 : -.0068)]);
      sheet(p.map(q => [q[0], q[1] + .003]), p.map(q => [q[0], q[1] - .003]), p.length - 1, 1, F, grey, .016, 0);
    }
    sheet(round([[0, .254], [.34, .256], [.45, .285], [.545, .352]]), round([[0, .205], [.42, .205], [.5, .22], [.556, .335]]), 18, 3, F, RED, .02, .02);
    sheet([[.58, .285], [.63, .285]], [[.5, .21], [.53, .21]], 3, 3, F, glass, .011, .008);
    line(round([[0, .553], [.3, .553], [.43, .549], [.5, .5], [.577, .4], [.64, .315], [.651, .287], [.63, .264], [.535, .212]]), .019, F, 26,
      estate ? black : chrome, .015);
  }
  { // fog lamps
    const [p] = F([.57, .336], .026), q = (k, r, z) => [p[0] + Math.cos(k * .6283) * r, p[1] + Math.sin(k * .6283) * r, p[2] + z];
    for (let k = 0; k < 10; k++) {
      d.both(p, q(k, .021, 0), q(k + 1, .021, 0), p, lens);
      d.both(q(k, .021, .001), q(k, .027, 0), q(k + 1, .027, 0), q(k + 1, .021, .001), chrome);
      d.both(q(k, .027, 0), q(k, .027, -.05), q(k + 1, .027, -.05), q(k + 1, .027, 0), dark);
    }
  }
  // tail lamps: a slim blade on the tailgate and a deep block on the corner
  const N3 = corner(.3, -1.4 - TAIL);
  const tb = estate ? strip([[.29, -2.247, .886], [.61, -2.115, .937]], [[.29, -2.247, .872], [.61, -2.115, .848]],
    N3) : strip([[.318, -1.965, .897], [.6, -1.81, .942]], [[.318, -1.965, .885], [.6, -1.81, .857]], N3);
  const tl = estate
    ? strip(round([[.617, -2.11, .938], [.7, -2.05, .948], [.755, -1.92, .953], [.772, -1.76, .953]]),
      round([[.617, -2.11, .768], [.7, -2.05, .795], [.755, -1.92, .862], [.772, -1.76, .935]]), N3)
    : strip(round([[.607, -1.805, .943], [.69, -1.73, .947], [.75, -1.64, .944], [.785, -1.54, .938]]),
      round([[.607, -1.805, .787], [.69, -1.73, .824], [.75, -1.64, .876], [.785, -1.54, .924]]), N3);
  tb(0, 1, 0, 1, 9, 2, black, .004);
  tb(.04, .99, .08, .92, 9, 2, glass, .007);
  if (estate) tb(.06, .98, .12, .36, 8, 1, tail, .011);
  tb(.3, .95, .5, .82, 5, 1, reverse, .011);
  tl(0, 1, 0, 1, 14, 5, black, .004);
  tl(.02, .97, .04, .96, 12, 4, glass, .007);
  tl(.04, .8, .07, .26, 9, 1, tail, .011);
  tl(.04, .8, .72, .93, 9, 1, tail, .011);
  tl(.56, .74, .28, .7, 2, 1, tail, .011);
  tl(.06, .5, .52, .68, 5, 1, brake, .011);
  tl(.06, .5, .32, .47, 5, 1, amber, .011);
  const N4 = corner(.3, -1.5 - TAIL);
  if (estate) { // black apron with a bright line, and the two tailpipes on the right
    sheet(round([[0, .41], [.4, .41], [.52, .39], [.635, .325], [.715, .26]]), round([[0, .222], [.45, .222], [.57, .225], [.68, .238]]), 18, 5, R, black,
      .006);
    line(round([[0, .312], [.33, .312], [.42, .33], [.5, .365]]), .014, R, 12, alloy, .011);
    for (const x of [-.5, -.566]) {
      const z = R([-x, .297], .022)[0][2];
      for (let k = 0; k < 10; k++) {
        const q = (i, r, e) => [x + Math.cos(i * .6283) * r, .297 + Math.sin(i * .6283) * r, z + e];
        const Q = (a, b, c, e, mat) => d.quad(e, c, b, a, mat);
        Q(q(k + 1, .03, 0), q(k + 1, .024, 0), q(k, .024, 0), q(k, .03, 0), chrome);
        Q(q(k, .03, 0), q(k, .03, .1), q(k + 1, .03, .1), q(k + 1, .03, 0), chrome);
        Q(q(k + 1, .024, .001), [x, .297, z + .004], [x, .297, z + .004], q(k, .024, .001), dark);
      }
    }
    sheet([[.728, -2.04, .4], [.75, -2.02, .4]], [[.728, -2.04, .275], [.75, -2.02, .275]], 1, 4, N4, tail, .008);
    line(round([[0, .557], [.48, .558], [.57, .58], [.603, .65], [.609, .766]]), .008, R, 18);
  } else { // black panel round the plate, painted strip below it between two flat tailpipe trims
    sheet(round([[0, .556], [.42, .556], [.51, .54], [.565, .47], [.67, .275]]), round([[0, .355], [.36, .355], [.5, .345], [.6, .262]]), 20, 5, R, black,
      .006);
    sheet([[.34, .33], [.565, .33]], [[.36, .29], [.6, .29]], 5, 1, R, chrome, .008);
    sheet([[.365, .32], [.555, .32]], [[.383, .299], [.575, .299]], 4, 1, R, dark, .011);
    sheet([[0, .285], [.3, .285], [.6, .275]], [[0, .205], [.3, .205], [.6, .222]], 12, 4, R, black, .007);
    sheet([[.735, -1.94, .525], [.75, -1.925, .525]], [[.772, -1.9, .305], [.788, -1.885, .305]], 1, 4, N4, tail, .008);
    line(round([[0, .64], [.25, .643], [.42, .66], [.53, .71], [.59, .785]]), .008, R, 18);
  }
  // doors, bonnet edge, filler flap
  line([[.742, .878], [.785, .72], [.785, .42], [.74, .285]], .005, S, 12);
  line([[-.27, .94], [-.285, .7], [-.285, .285]], .005, S, 12);
  line(round([[-1.2, 1.05], [-1.19, .92], [-1.1, .72], [-.95, .49], [-.8, .285]]), .005, S, 16);
  line([[-.8, .285], [.74, .285]], .005, S, 18);
  line(round([[.71, 1.1], [.735, 1.3], [.735, 1.6], [.66, 1.81], [.54, 1.94], [.3, 2.03], [0, 2.06]]), .006, T, 24, dark, .0045);
  // bumper joints
  line([[1.56, .76], [1.44, .664]], .004, S, 4);
  line(round(estate ? [[-1.86, .85], [-1.78, .7], [-1.64, .53]] : [[-1.66, .84], [-1.6, .72], [-1.55, .61]]), .004, S, 6);
  {
    const c = estate ? [-1.405, .87] : [-1.4, .87], r = .072;
    line(Array.from({ length: 25 }, (_, k) => {
      const a = k / 24 * 6.2832, e = v => Math.sign(v) * Math.abs(v) ** (estate ? .5 : 1);
      return [c[0] + e(Math.cos(a)) * r, c[1] + e(Math.sin(a)) * r];
    }), .004, S, 24);
  }
  // handles
  for (const z of [-.1, -.95]) {
    const y = z > -.5 ? .815 : .838;
    sheet([[z - .08, y - .01], [z + .08, y - .01]], [[z - .07, y - .026], [z + .07, y - .026]], 5, 1, S, dark, .003);
    const p = [-.09, -.075, -.03, .03, .075, .09], o = [.004, .022, .028, .028, .022, .004], q = (k, dy, h) => {
      const v = S([z + p[k], y + dy], h)[0];
      return v;
    };
    for (let k = 0; k < 5; k++) { const a = q(k, -.012, o[k]), b = q(k, .012, o[k]), c = q(k + 1, .012, o[k + 1]), e = q(k + 1, -.012, o[k + 1]), g = p => [p[0] - .014, p[1], p[2]]; d.both(a, b, c, e, RED); d.both(b, g(b), g(c), c, RED); d.both(g(a), a, e, g(e), RED); } }
  // spoiler over the rear window
  {
    const n = 12, X = .56, sec = k => {
      const x = X * k / n, f = k / n, z0 = (estate ? -1.5 : -1.18) + .02 * f * f, z1 = (estate ? -1.83 : -1.54) + .05 * f ** 3, y0 = ry(x, z0),
        y1 = (estate ? 1.333 : 1.346) - .055 * f ** 2.3;
      return [[x, y0 + .004, z0], [x, mix(y0, y1, .5) + .012, mix(z0, z1, .5)], [x, y1 + .003, z1 + .02], [x, y1 - .005, z1], [x, y1 - .03, z1 + .012],
        [x, y1 - .035, z1 + .16]];
    };
    for (let k = 0; k < n; k++) {
      const a = sec(k), b = sec(k + 1);
      for (let j = 0; j < 5; j++) d.both(a[j], b[j], b[j + 1], a[j + 1], j < 4 ? RED : black);
      if (k < 3) {
        const q = (p, t) => add(mixv(p[3], p[4], t), [0, 0, -.003]);
        d.both(q(a, .2), q(b, .2), q(b, .8), q(a, .8), brake);
      }
    }
    const e = sec(n), k2 = add(cabin(2.15, .5), [-.004, .004, -.01]), inn = p => [p[0] - .012, p[1], p[2]]; // ends: painted edge, and a dark fin reaching down along the glass
    for (const [a, b, c, col] of [[e[0], e[5], e[1], RED], [e[1], e[5], e[4], RED], [e[1], e[4], e[2], RED], [e[2], e[4], e[3], RED], [e[5], k2, e[4], black]]) { const f = cross(sub(b, a), sub(c, a))[0] > 0, [p, q] = f ? [b, c] : [c, b]; d.both(a, p, q, a, col); d.both(inn(a), inn(q), inn(p), inn(a), black); }
    d.both(e[4], k2, inn(k2), inn(e[4]), black); }
  extra?.({ m, d, S, R, ry });
  if (estate) for (const g of [1, -1]) { // roof rails
    const q = z => [g * .485, ry(.485, z) + .03 * smooth(-1.5, -1.4, z) * smooth(.14, .02, z) - .002, z];
    wire(m, [-1.5, -1.45, -1.38, -1, -.65, -.3, -.04, .06, .14].map(q), .012, alloy, 6);
  }
  s.into(m, 40); d.into(m, 40);

  // arch lips and liners, underbody
  for (const w of [AX, -AX]) { const I = cols.flatMap(([, ya], i) => ya && Math.abs(C[i][0][2] - w) < .5 ? [i] : []), low = c => c.filter(p => p[1] < AY - .01), E = [...low(C[I[0] - 1]), ...I.map(i => C[i][0]), ...low(C[I.at(-1) + 1]).reverse()], L = new Soup(), X = .56;
    for (let k = 0; k + 1 < E.length; k++) { const a = E[k], b = E[k + 1], q = (p, d) => [p[0] - d, p[1], p[2]], z = p => [X, p[1], p[2]]; L.both(a, b, q(b, .03), q(a, .03), RED); L.both(q(a, .03), q(b, .03), z(b), z(a), dark); L.both(z(a), z(b), [X, AY - .14, w], [X, AY - .14, w], dark); }
    L.into(m, 40); }
  box(m, [-.555, .19, -1.85 - TAIL], [1.11, .3, 3.78 + TAIL], dark);
  box(m, [-.79, .2, -.94], [1.58, .1, 1.88], dark);
  box(m, [-.5, .172, 1.7], [1, .17, .32], dark);
  box(m, [-.62, .24, -1.8 - TAIL], [1.24, .1, .12 + TAIL], dark);
  // mirrors
  {
    const q = new Soup(), c = [.925, .99, .56], U = 16, V = 10, pw = (v, e) => Math.sign(v) * Math.abs(v) ** e, f = (i, j) => {
      const a = i / U * 2 * Math.PI, b = (j / V - .5) * Math.PI, cb = pw(Math.cos(b), .5), x = .105 * cb * pw(Math.cos(a), .5),
        y = .066 * pw(Math.sin(b), .6), z = .11 * cb * pw(Math.sin(a), .8);
      return [c[0] + x, c[1] + y * (1 + x * 1.2) + x * .1, c[2] + Math.max(-.034, z) - x * .22];
    };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) q.both(f(i, j), f(i, j + 1), f(i + 1, j + 1), f(i + 1, j), j < 3 ? black : RED);
    const g = (a, b) => {
      const x = a * .08, y = b * .044;
      return [c[0] + x, c[1] + y * (1 + x * 1.2) + x * .1, c[2] - .0365 - x * .22];
    };
    q.both(g(1, -1), g(-1, -1), g(-1, 1), g(1, 1), chrome);
    const a0 = [.775, .875, .6], a1 = [.885, .94, .57];
    for (const k of [1, -1]) {
      const w = k;
      tube(m, [w * a0[0], a0[1], a0[2]], [w * a1[0], a1[1], a1[2]], .022, black, 8);
    }
    q.into(m, 45); }
  // wipers, aerial fin
  { const W = (x, t) => { let u = 8.6, best = [0, 1e9]; for (; u <= 11; u += .02) { const e = Math.abs(cabin(u, t)[0] - Math.abs(x)); if (e < best[1]) best = [u, e]; } const [p] = G([best[0], t], .015); return [x, p[1], p[2]]; }; for (const [a, b] of [[.62, .02], [-.02, -.55]]) wire(m, [0, .01, .17, .33, .5, .67, .83, .99, 1].map(u => W(mix(a, b, u), .05 + .05 * Math.sin(Math.PI * u) + .03 * u)), .007, black);
    const y = z => ry(0, z) - .003, f = new Soup(), n = 6, h = t => .052 * Math.sin(Math.min(1, t * 1.15) * Math.PI / 2) ** 1.3, zz = t => -1.09 - .17 * t;
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, w = t => .022 * Math.sin(Math.PI * (.12 + .8 * t));
      const B = t => [w(t), y(zz(t)), zz(t)], A = t => [.003, y(zz(t)) + h(t), zz(t)];
      f.both(B(t0), B(t1), A(t1), A(t0), black);
      f.both(A(t0), A(t1), mir(A(t1)), mir(A(t0)), black);
      if (k === n - 1) f.quad(mir(B(1)), mir(A(1)), A(1), B(1), black);
    }
    f.into(m, 30);
  }
  // rear wiper
  wire(m, [-.02, 0, .55, 1.1, 1.12].map(u => { const p = G([Math.abs(u), .17 + .03 * u], .014)[0]; return u < 0 ? mir(p) : p; }), .006, black);
  const zf = F([0, .42], .02)[0][2];
  plate(m, id, [0, .437, zf + .006], 1);
  const py = estate ? .748 : .472, zr = Math.min(R([0, py - .06], 0)[0][2], R([0, py + .06], 0)[0][2], R([.26, py], 0)[0][2]) - .009;
  plate(m, id, [0, py, zr], -1);
  // badges: `spot` gives a place on the skin, u metres to the right as seen by somebody who looks at it
  const spot = (P, g, x, y, up) => (u, v, h) => {
    const X = x + g * u, [p, n] = P([Math.abs(X), y + v], up + h);
    return X < 0 ? mir(p) : p;
  };
  emblem(m, spot(F, 1, 0, .601, .012), 'toyota', .126);
  emblem(m, spot(R, -1, 0, estate ? .912 : .866, .002), 'toyota', estate ? .126 : .132);
  const wy = estate ? .62 : .672, wx = estate ? .54 : .405;
  const wide = (k, at) => (u, v, h) => at(u * k, v, h); // these letters are broader than those of badges.mjs
  const broad = estate ? 1.3 : 1.15;
  letters(m, wide(broad, spot(R, -1, wx, wy, .001)), 'COROLLA', .021, { side: 1, wide: (estate ? .195 : .165) / broad });
  letters(m, wide(1.15, spot(R, -1, estate ? -.54 : -.376, wy, .001)), 'HYBRID', .019, { side: -1, wide: .122 / 1.15 });
  if (estate) for (const g of [1, -1]) { // on the front wings, only the estate has it
    const wing = (u, v, h) => {
      const p = S([.96 - g * u * 1.4, .716 + v + g * u * .045], h + .001)[0];
      return g > 0 ? p : mir(p);
    };
    letters(m, wing, 'HYBRID', .018, { wide: .145 / 1.4 });
  }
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
// corners of the mirror's arm
const ARM = [[.775, .875, .6], [.885, .94, .57]], onArm = v => ARM.some(a => Math.abs(Math.hypot(Math.abs(v[0]) - a[0], v[1] - a[1],
  v[2] - a[2]) - .022) < 3e-4);
// the door handle, so that the lining does not follow it
const onHandle = v => Math.abs(v[1] - .815) < .0185 && [.03, .075, .09].some(d => Math.abs(Math.abs(v[2] + .1) - d) < .006);
const EDGE = 1e-4, isEdge = (m, k) => m.v[k + 11] === MAT.paint([0, 0, 0])[0] && m.v[k + 12] === EDGE; // marks the edges of door and frame; too small to survive packing
// what gets a lining: not trim, frame, bonnet, door handles, arches or the narrow rims of the panes, whose lining would show outside
const lined = f => {
  if (f[0][11] === MAT.dark[0] || f[0][12] === EDGE || f.every(v => v[2] > .54 && v[1] < 1.03 && v[4] > .92) ||
    !f.every(v => v[1] > .9 || Math.abs(v[2]) < .955) || f.every(v => v[1] > .8 && v[1] < .87 && v[2] > -1.05 && v[2] < -.85)) return false;
  if (f[0][11] !== MAT.glass[0]) return true;
  const c = cross(sub(f[1], f[0]), sub(f[2], f[0]));
  return Math.hypot(...c) > .008 * Math.max(...f.map((v, i) => Math.hypot(...sub(v.slice(0, 3), f[(i + 1) % 3]))));
};
const within = (l, z, y) => l.reduce((o, a, i) => { const b = l[(i + 1) % l.length]; return (a[1] > y) !== (b[1] > y) && z < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) ? !o : o; }, false);
export const DOORS = {
  // corners every .07 m above the sill where the skin bends: there the cutter bends the inner side too
  outline: [
    [.617, .92], [.617, .895], [.74, .885], [.748, .86], [.785, .72], [.785, .42], [.7633, .355], [.7517, .32], [.74, .285], [-.285, .285],
    [-.285, .355], [-.285, .425], [-.285, .495], [-.285, .7], [-.2725, .9], [-.271, .925], [-.27, .94], [-.2704, .96], [-.275, 1.346], [-.1, 1.341],
    [.12, 1.31], [.3, 1.267], [.5, 1.19], [.617, 1.131],
  ],
  window: [[-.235, .978], [0, .963], [.3, .949], [.6, .94], [.6, 1.119], [.5, 1.17], [.3, 1.247], [.12, 1.289], [-.1, 1.32], [-.235, 1.324]],
  mirror: { z: [.44, .72], y: [.914, 1.12], x: .818 }, also: f => f.every(onArm) || f.every(onHandle), min: y => y < .88 ? .8 : .5, hinge: [.862, .745],
    thick: .05, jamb: .06, paint: [...MAT.paint(hex('#b3101a')).slice(0, 2), [EDGE, 0]],
  cabin: { floor: .31, roof: 1.32, dash: .56, back: -.955, front: 1.2, half: .765, top: .535, belt: .925, seat: [.38, .48, .14], wheel: [.38, .88, .4],
    line: lined },
  more({ open, left, right, quad }) {
    // the end of the bonnet inside the car, which nobody sees while the doors are shut
    for (const m of [open, left, right]) {
      const v = m.v, end = i => !onArm(v.slice(i * 14, i * 14 + 3)) && v[i * 14 + 2] > .4 && v[i * 14 + 2] < .76 && v[i * 14 + 1] > .845 &&
        v[i * 14 + 1] < 1.03 && Math.abs(v[i * 14]) < .77 && Math.abs(v[i * 14 + 4]) > .8, l = [];
      for (let k = 0; k < m.i.length; k += 3) {
        const t = m.i.slice(k, k + 3);
        const c = j => t.reduce((s, i) => s + (j ? v[i * 14 + j] : Math.abs(v[i * 14])) / 3, 0);
        if (!t.every(end) && !(m === open && !isEdge(m, t[0] * 14) && c(0) > .6 && c(1) > .84 && c(1) < .98 && c(2) > .4 &&
          within(DOORS.outline, c(2), c(1)))) l.push(...t);
      }
      m.i = l;
    }
    // the shoulder must not stick out of the door's inner side
    for (const m of [left, right]) for (let k = 0; !isEdge(m, k); k += 14)
      if (!onArm(m.v.slice(k, k + 3)) && m.v[k + 1] > .855 && (m.v[k + 1] < .93 && Math.abs(m.v[k]) < .785 || m.v[k + 1] < 1 && Math.abs(m.v[k]) < .775 &&
      m.v[k + 2] > .5 && m.v[k + 4] > .5)) m.v[k] = Math.sign(m.v[k]) * .785;
    // nor into the cabin at the back doors
    for (let k = 0, v = open.v; k < v.length; k += 14) if (Math.abs(v[k + 4]) > .8 && Math.abs(v[k]) > .66 && Math.abs(v[k]) < .785 && v[k + 1] > .855 &&
      v[k + 1] < .96 && v[k + 2] > -1.1 && v[k + 2] < .5) v[k] = Math.sign(v[k]) * .785;
    let last = 0; for (const m of [open, left, right]) for (let k = 0; k < m.v.length; k += 14) if (isEdge(m, k)) { m.v[k] -= Math.sign(m.v[k]) * (m === open ? .002 : .001); if (m === open) last = k; } // just under the skin, not under the gap line that lies on it
    for (let k = last + 14, v = open.v; k < v.length; k += 14) { // the lining: panes in front of the paint they lie on, and nothing hanging into the doorway
      if (v[k + 11] === MAT.glass[0]) for (let j = 0; j < 3; j++) v[k + j] += v[k + 3 + j] * .012;
      else if (Math.abs(v[k]) > (v[k + 1] > .98 && v[k + 8] === .1 ? .5 : .66) && Math.abs(v[k + 3]) > (v[k + 1] > .98 ? .3 : .1) && v[k + 1] < 1.37 && [0, .04].some(d => within(DOORS.outline, v[k + 2] + d, v[k + 1]))) for (const j of [1, 2]) v[k + j] -= v[k + 3 + j] * .025;
    }
    // the corner below the front end of the window, and the front of the little step beside the fixed pane; seen from both sides
    const trim = [MAT.dark[0], [.03, .031, .034], [0, 0]], X = .745, two = (m1, m2, p, mat) => { const n = norm(cross(sub(p[1], p[0]), sub(p.at(-1), p[0]))), at = h => p.map(q => add(q, mul(n, h))); quad(m1, m2, at(.001), mat); quad(m1, m2, at(-.001).reverse(), mat); };
    two(left, right, [[X, .85, .52], [X, .85, .737], [X, .885, .737], [X, .897, .617], [X, .897, .52]], trim);
    two(left, right, [[X, .897, .52], [X, .897, .617], [X, .94, .617], [X, .94, .52]], trim);
    quad(left, right, [[X, .943, .617], [.775, .943, .617], [.775, .943, .5], [X, .943, .5]], trim);
    // inside of the back doors below their windows, and their end at the wall
    for (const [y, a, b] of [[.76, -.286, -.78], [.31, -.78, -.955]]) quad(open, open, [[.76, y, b], [.76, y, a], [.76, .965, a], [.76, .965, b]], trim);
    quad(open, open, [[.76, .965, -.286], [.76, .965, -.955], [.8, .965, -.955], [.8, .965, -.286]].reverse(), trim);
    two(open, open, [[.8, .895, .6185], [.74, .895, .6185], [.74, .92, .6185], [.8, .92, .6185]], DOORS.paint);
    // top of the dashboard, over the end of the bonnet that reaches in under the windscreen
    const s = new Soup(), Z = [[.557, .765, .925, 1.004], [.72, .75, .923, 1.002], [.9, .715, .928, .998], [1.08, .62, .938, .985]], N = 6,
      at = ([z, w, a, b], k) => [w * k / N, b + (a - b) * (k / N) ** 2.6, z];
    for (let k = 0; k < N; k++) { for (let i = 0; i + 1 < Z.length; i++) s.both(at(Z[i], k), at(Z[i + 1], k), at(Z[i + 1], k + 1), at(Z[i], k + 1), trim); const a = at(Z[0], k), b = at(Z[0], k + 1), q = p => [p[0], .83, p[2]]; s.both(q(a), a, b, q(b), trim); }
    for (let i = 0; i + 1 < Z.length; i++) { const a = at(Z[i], N), b = at(Z[i + 1], N), q = p => [p[0], .7, p[2]]; s.both(q(b), q(a), a, b, trim); }
    // under the corner of the bonnet
    s.both([.7, .899, .6], [.795, .899, .6], [.795, .886, .74], [.7, .886, .74], trim);
    s.both([.7, .886, .74], [.795, .886, .74], [.795, .899, .6], [.7, .899, .6], trim);
    // the wall behind the seats, up to the roof
    for (const [a, b] of [[[0, 1.39], [.45, 1.365]], [[.45, 1.365], [.54, 1.32]]]) {
      const z = -.955, q = p => [p[0], 1.31, z];
      s.both(q(a), q(b), [...b, z], [...a, z], trim);
    }
    s.into(open, 30); box(open, [.33, .835, .375], [.1, .09, .035], trim); // middle of the steering wheel
  },
};
export const doors = () => clearCabin(openDoors(body(), DOORS), DOORS.cabin, { seat: [.5, -.83], shelf: .9, end: -1.6, cut: true, low: .94 });
