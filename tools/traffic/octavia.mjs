// Skoda Octavia Mk4 liftback (2020 to 2024, before the facelift) as a Riga taxi. 4.689 x 1.829 x 1.470 m, wheelbase 2.686 m, overhangs .910 and 1.093 m.
// The published width runs over the door handles; the sheet metal is 1.79 m wide. Track 1.543 m in front and 1.535 m at the rear: SPEC has the middle.
// Emblem on the bonnet, SKODA and OCTAVIA on the tailgate. Names and emblems are trademarks of their owners; `BRANDS=0` leaves them off.
// The skin is lofted from feature lines (sill, bumper, shoulder crease, belt); lamps, grille, windows, panel gaps and wheel arches are then cut into it.
import { Mesh, M, MAT, add, cross, mul, norm, sub, hex, sat, smooth, mix, mixv, mir, cr, curve, Soup, box, tube, plate, wheelFrom } from './kit.mjs';
import { openDoors } from './doors.mjs'; import { clearCabin } from './clear.mjs';
import { DARK_CHROME, emblem, letters } from './badges.mjs';
export const SPEC = {
  id: 'octavia', name: 'Octavia taxi', length: 4.689, width: 1.829, height: 1.470, front: 2.253, rear: 2.436,
  axle: 1.343, track: 1.539, wheelR: .327, mass: 1400,
};
const AX = SPEC.axle, R = SPEC.wheelR, PAINT = MAT.paint(hex('#eef0f1')), YELLOW = hex('#ffc21a');
const GLOSS = [M.TGLASS, [.012, .012, .013], [0, 0]], REDLENS = [M.TLAMP, [.2, .006, .007], [0, 0]], BEZEL = [M.TLAMP, [.07, .073, .08], [0, 0]];

// ---- skin: triangles whose corners are [x, y, z, normal x y z, a, b]; a and b are surface coordinates used for cutting
export class Skin {
  constructor() { this.t = []; }
  tri(p, mat) { if (Math.hypot(...cross(sub(p[1], p[0]), sub(p[2], p[0]))) > 1e-9) this.t.push({ p, mat }); }
  grid(G, mat, keep = () => true) { for (let i = 0; i + 1 < G.length; i++) for (let j = 0; j + 1 < G[i].length; j++) { const q = [G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j]]; if (!keep(q)) continue; this.tri([q[0], q[1], q[2]], mat); this.tri([q[0], q[2], q[3]], mat); } }
  /** smooth normals, except across folds sharper than deg */
  shade(deg) { const key = p => p.slice(0, 3).map(v => Math.round(v * 5e3)).join(), map = new Map(), lim = Math.cos(deg * Math.PI / 180);
    for (const t of this.t) { t.n = cross(sub(t.p[1], t.p[0]), sub(t.p[2], t.p[0])); t.u = norm(t.n); for (const p of t.p) { const k = key(p); map.has(k) ? map.get(k).push(t) : map.set(k, [t]); } }
    for (const t of this.t) t.p = t.p.map(p => { let n = [0, 0, 0]; for (const o of map.get(key(p))) if (o.u[0] * t.u[0] + o.u[1] * t.u[1] + o.u[2] * t.u[2] > lim) n = add(n, o.n); if (Math.abs(p[0]) < 1e-4) n[0] = 0; n = norm(n); return [p[0], p[1], p[2], ...n, p[6], p[7]]; }); return this; }
  /** cuts the skin along a closed polygon given in the coordinates c(corner) and returns the triangles inside it */
  carve(c, poly, sel) { const N = poly.length, X = poly.map(p => p[0]), Y = poly.map(p => p[1]), box = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
    const IN = new Set(this.t.filter(t => { if (!sel(t.p[0])) return false; const q = t.p.map(c); return !(q.every(v => v[0] < box[0]) || q.every(v => v[0] > box[2]) || q.every(v => v[1] < box[1]) || q.every(v => v[1] > box[3])); }));
    for (let k = 0; k < N; k++) { const a = poly[k], b = poly[(k + 1) % N], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1e-6) continue; const lo = [Math.min(a[0], b[0]) - 1e-4, Math.min(a[1], b[1]) - 1e-4], hi = [Math.max(a[0], b[0]) + 1e-4, Math.max(a[1], b[1]) + 1e-4], out = [];
      for (const t of this.t) { if (!IN.has(t)) { out.push(t); continue; } const q = t.p.map(c), f = q.map(v => ((v[0] - a[0]) * dy - (v[1] - a[1]) * dx) / l), mx = j => Math.max(q[0][j], q[1][j], q[2][j]), mn = j => Math.min(q[0][j], q[1][j], q[2][j]);
        if (mx(0) < lo[0] || mn(0) > hi[0] || mx(1) < lo[1] || mn(1) > hi[1] || f.every(v => v > -1e-5) || f.every(v => v < 1e-5)) { out.push(t); continue; }
        const A = [], B = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, u = f[i], v = f[j]; if (u >= -1e-5) A.push(t.p[i]); if (u <= 1e-5) B.push(t.p[i]); if (u > 1e-5 && v < -1e-5 || u < -1e-5 && v > 1e-5) { const p = mixv(t.p[i], t.p[j], u / (u - v)); A.push(p); B.push(p); } }
        for (const P of [A, B]) for (let i = 1; i + 1 < P.length; i++) if (Math.hypot(...cross(sub(P[i], P[0]), sub(P[i + 1], P[0]))) > 1e-10) { const o = { p: [P[0], P[i], P[i + 1]], mat: t.mat, root: t.root ?? t }; IN.add(o); out.push(o); } }
      this.t = out; }
    const inside = v => { let r = false; for (let i = 0, j = N - 1; i < N; j = i++) if ((poly[i][1] > v[1]) !== (poly[j][1] > v[1]) && v[0] < (poly[j][0] - poly[i][0]) * (v[1] - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) r = !r; return r; };
    let R = this.t.filter(t => IN.has(t) && inside(c(mul(add(add(t.p[0], t.p[1]), t.p[2]), 1 / 3).concat(0, 0, 0, (t.p[0][6] + t.p[1][6] + t.p[2][6]) / 3, (t.p[0][7] + t.p[1][7] + t.p[2][7]) / 3)))); // pieces that ended up on the same side are put together again
    const G = new Map(), sR = new Set(R); for (const t of this.t) if (t.root) { const g = G.get(t.root); g ? g.push(t) : G.set(t.root, [t]); }
    const back = new Map(); for (const [r, g] of G) { const k = g.filter(t => sR.has(t)).length; if (k === 0 || k === g.length) { for (const t of g) back.set(t, r); if (k) sR.add(r); } } const done = new Set();
    this.t = this.t.flatMap(t => { const r = back.get(t); if (!r) return [t]; if (done.has(r)) return []; done.add(r); return [r]; }); for (const t of this.t) delete t.root; R = this.t.filter(t => sR.has(t));
    return R; }
  paint(c, poly, sel, mat) { for (const t of this.carve(c, poly, sel)) t.mat = mat; }
  /** a sunken area: its floor is moved by d (or dropped when floor is null) and walls are added along the outline */
  sink(c, poly, sel, d, floor, wall, wallIf = () => true) { const S = this.carve(c, poly, sel), set = new Set(S), W = [], E = [], N = poly.length;
    const edge = v => { let m = 9; for (let i = 0; i < N; i++) { const a = poly[i], b = poly[(i + 1) % N], e = [b[0] - a[0], b[1] - a[1]], k = sat(((v[0] - a[0]) * e[0] + (v[1] - a[1]) * e[1]) / (e[0] ** 2 + e[1] ** 2 || 1)); m = Math.min(m, Math.hypot(v[0] - a[0] - e[0] * k, v[1] - a[1] - e[1] * k)); } return m; };
    for (const t of S) { if (edge(c(mixv(t.p[0], mixv(t.p[1], t.p[2], .5), 2 / 3))) < 1e-4) continue; for (let i = 0; i < 3; i++) { const a = t.p[i], b = t.p[(i + 1) % 3]; if (Math.abs(a[0]) < 1e-4 && Math.abs(b[0]) < 1e-4) continue; if (edge(c(a)) < 2e-4 && edge(c(b)) < 2e-4 && edge(c(mixv(a, b, .5))) < 2e-4 && wallIf(a, b)) E.push([a, b]); } }
    const key = p => p.slice(0, 3).map(v => Math.round(v * 2e4)).join(), has = new Set(E.map(([a, b]) => key(a) + '/' + key(b))); // an edge met from both sides lies inside the area
    for (const [a, b] of E) if (!has.has(key(b) + '/' + key(a))) { const n = norm(cross(sub(b, a), d)), f = (p, o) => [p[0] + o[0], p[1] + o[1], p[2] + o[2], ...n, 0, 0], Z = [0, 0, 0]; W.push({ p: [f(a, Z), f(b, Z), f(b, d)], mat: wall }, { p: [f(a, Z), f(b, d), f(a, d)], mat: wall }); }
    for (const t of S) if (floor) { t.mat = floor; t.p = t.p.map(p => [p[0] + d[0], p[1] + d[1], p[2] + d[2], ...p.slice(3)]); } if (!floor) this.t = this.t.filter(t => !set.has(t)); this.w = [...(this.w ?? []), ...W]; }
  /** joins two flat neighbours of the same surface into one triangle where their outline is a triangle */
  tidy() { const key = p => p.slice(0, 3).map(v => Math.round(v * 2e4)).join(); for (let go = true; go;) { go = false; const E = new Map(), gone = new Set(), fresh = []; for (const t of this.t) { t.u = norm(cross(sub(t.p[1], t.p[0]), sub(t.p[2], t.p[0]))); for (let i = 0; i < 3; i++) E.set(key(t.p[i]) + '/' + key(t.p[(i + 1) % 3]), [t, i]); }
      for (const t of this.t) for (let i = 0; i < 3 && !gone.has(t); i++) { const a = t.p[i], b = t.p[(i + 1) % 3], c = t.p[(i + 2) % 3], h = E.get(key(b) + '/' + key(a)); if (!h) continue; const o = h[0]; if (o === t || gone.has(o) || o.mat !== t.mat || o.u[0] * t.u[0] + o.u[1] * t.u[1] + o.u[2] * t.u[2] < .99999) continue; const d = o.p[(h[1] + 2) % 3], on = p => { const e = sub(d, c), l = Math.hypot(...e); return Math.hypot(...cross(sub(p, c), e)) / l < 4e-5; };
        const P = on(a) ? [c, d, b] : on(b) ? [c, a, d] : null; if (!P) continue; gone.add(t); gone.add(o); fresh.push({ p: P, mat: t.mat }); go = true; } this.t = [...this.t.filter(t => !gone.has(t)), ...fresh]; } }
  into(m) { this.tidy(); const seen = new Map(), put = (p, mat) => { const k = p.slice(0, 6).map(v => Math.round(v * 5e3)).join() + mat; let i = seen.get(k); if (i === undefined) seen.set(k, i = m.vert(p, norm(p.slice(3, 6)), [p[2], p[1]], mat[1], mat[0], mat[2])); return i; }, X = p => [-p[0], p[1], p[2], -p[3], p[4], p[5]];
    for (const t of [...this.t, ...(this.w ?? [])]) { const [a, b, c] = t.p; m.tri(put(a, t.mat), put(b, t.mat), put(c, t.mat)); m.tri(put(X(b), t.mat), put(X(a), t.mat), put(X(c), t.mat)); } }
}
/** closed outline through points with rounded corners of radius r */
export const round = (p, r, n = 2) => p.flatMap((b, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], q = Array.isArray(r) ? r[i] : r; if (!q) return [b]; const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), A = mixv(b, a, Math.min(.45, q / la)), C = mixv(b, c, Math.min(.45, q / lc)); return Array.from({ length: n + 1 }, (_, k) => mixv(mixv(A, b, k / n), mixv(b, C, k / n), k / n)); });
/** outline moved inwards by d */
export const inset = (p, d) => { let ar = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; ar += a[0] * b[1] - b[0] * a[1]; }); const s = Math.sign(ar) * d; return p.map((b, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], u = norm([b[0] - a[0], b[1] - a[1], 0]), v = norm([c[0] - b[0], c[1] - b[1], 0]), n = [-(u[1] + v[1]), u[0] + v[0]], k = 1 + u[0] * v[0] + u[1] * v[1]; return [b[0] + n[0] * s / k, b[1] + n[1] * s / k]; }); };

// ---- body below the windows. Stations 0 (middle of the tail) to 17 (middle of the nose)
const ST = [
  [0, -2.432], [.35, -2.408], [.55, -2.358], [.705, -2.265], [.81, -2.075], [.868, -1.72], [.889, -1.343], [.893, -.85], [.893, -.3],
  [.893, .3], [.893, .85], [.892, 1.343], [.878, 1.68], [.82, 1.9], [.692, 2.065], [.507, 2.187], [.27, 2.239], [0, 2.253],
];
const F = 24, FINE = cr(ST, F), ARC = [0]; for (let i = 1; i < FINE.length; i++) ARC.push(ARC[i - 1] + Math.hypot(FINE[i][0] - FINE[i - 1][0], FINE[i][1] - FINE[i - 1][1]));
const LEN = ARC.at(-1), atArc = s => { let i = 1; while (i < ARC.length - 1 && ARC[i] < s) i++; return (i - 1 + (s - ARC[i - 1]) / (ARC[i] - ARC[i - 1])) / F; }; // station at a distance along the outline
const plan = a => { const k = Math.max(0, Math.min(FINE.length - 1.0001, a * F)), i = Math.floor(k); return mixv(FINE[i], FINE[i + 1], k - i); };
const planN = a => { if (a < .01) return [0, -1]; if (a > 16.99) return [0, 1]; const p = plan(a - .06), q = plan(a + .06), l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; };
// feature lines: height and inset from the outline, along the stations
const LINES = [
  {
    y: [[0, .315], [2, .305], [3, .285], [4, .262], [5, .228], [6, .2], [12, .2], [13, .205], [14, .215], [15, .225], [17, .24]],
    q: [[0, .09], [3, .06], [5, .06], [12, .055], [14, .045], [17, .045]],
  },
  {
    y: [[0, .385], [2, .37], [3, .35], [4, .325], [5, .295], [6, .285], [12, .28], [14, .275], [17, .275]],
    q: [[0, .035], [3, .025], [5, .03], [12, .03], [13, .012], [14, .008], [17, .006]],
  },
  { y: [[0, .47], [17, .45]], q: [[0, .002], [4, .004], [6, .016], [11, .016], [13, .01], [14, .02], [17, .022]] },
  {
    y: [[0, .655], [4, .69], [6, .75], [10, .73], [12, .66], [17, .62]],
    q: [[0, .004], [3, .003], [5, .001], [11, .002], [12, .008], [13, .03], [14, .045], [17, .042]],
  },
  {
    y: [
      [0, .93], [2, .94], [3, .955], [4, .97], [5, .972], [6, .965], [7, .952], [8, .937], [9, .922], [10, .89], [11, .855], [12, .812],
      [13, .785], [14, .745], [15, .722], [17, .7],
    ],
    q: [[0, .085], [1, .08], [2, .07], [3, .052], [4, .04], [5, .042], [8, .042], [10, .034], [11, .03], [12, .034], [13, .06], [14, .085], [15, .08],
      [17, .075]],
  },
  {
    y: [
      [0, 1.082], [1, 1.08], [2, 1.072], [3, 1.055], [4, 1.045], [5, 1.055], [6, 1.045], [7, 1.02], [8, .995], [9, .97], [10, .945], [11, .905],
      [12, .865], [13, .83], [14, .785], [15, .757], [17, .735],
    ],
    q: [[0, .055], [1, .058], [2, .07], [3, .095], [4, .1], [5, .1], [6, .088], [10, .086], [12, .095], [13, .105], [14, .115], [17, .112]],
  },
].map(l => ({ y: curve(l.y), q: curve(l.q) }));
/** point of the skin at station a: height y, or part v (0-1 below the crease, 1-2 above it) */
const inz = (a, y) => { const Y = LINES.map(l => l.y(a)), Q = LINES.map(l => l.q(a)), side = smooth(3.2, 5, a) * smooth(13.6, 12, a); if (y >= Y[4]) { const t = sat((y - Y[4]) / (Y[5] - Y[4])); return mix(Q[4], Q[5], a > 11 ? t ** mix(1.25, 2.1, smooth(11.5, 14, a)) : t ** 1.25); } return curve(Y.slice(0, 5).map((v, i) => [v, Q[i]]))(y) + side * .015 * Math.exp(-(((Y[4] - y - .032) / .03) ** 2)) * sat((Y[4] - y) / .012) + smooth(5.6, 7, a) * smooth(11.3, 10, a) * .016 * sat((fold(a) - y) / .02) * smooth(.24, .36, y); };
const skin = (a, y) => { const [x, z] = plan(a), n = planN(a); let q = inz(a, y); for (const w of [AX, -AX]) { const r = Math.hypot(z - w, y - R); if (x > .7) q -= .009 * Math.exp(-(((r - .375) / .035) ** 2)) * smooth(.2, .4, y); } return [Math.max(0, x - n[0] * q), y, z - n[1] * q]; };
const fold = a => .43 + .01 * (8 - Math.max(5, Math.min(12, a))); // height of the lower crease in the doors
const level = a => { const y0 = LINES[0].y(a), yf = fold(a), y4 = LINES[4].y(a), y5 = LINES[5].y(a); return [...[0, .25, .5, .75, 1].map(v => mix(y0, yf - .02, v)), ...[0, .2, .42, .62, .78, .87, .92, .96, .985, 1].map(v => mix(yf, y4, v)), ...[.1, .3, .55, .78, .92, 1].map(v => mix(y4, y5, v))]; };
const COLS = [...Array(17)].flatMap((_, k) => { const n = k < 1 || k > 15 ? 3 : k === 1 || k === 15 ? 4 : k === 2 || k === 3 || k === 13 || k === 14 ? 6 : k === 5 || k === 6 || k === 10 || k === 11 ? 6 : 4; return Array.from({ length: n }, (_, i) => k + i / n); }).concat(17);
const SHELL = COLS.map(a => { const k = a * F, i = Math.min(Math.floor(k), ARC.length - 2), s = ARC[i] + (ARC[i + 1] - ARC[i]) * (k - i); return level(a).map(y => { const p = skin(a, y); return [...p, 0, 0, 0, s, y]; }); });
const TOP = SHELL.map(c => c.at(-1)), edge = z => { let i = 0; while (i < TOP.length - 2 && TOP[i + 1][2] < z) i++; const a = TOP[i], b = TOP[i + 1], t = sat((z - a[2]) / (b[2] - a[2])); return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; };
const CTR = curve([
  [-2.381, 1.082], [-2.2, 1.1], [-2.02, 1.128], [-1.4, 1.14], [.5, 1.03], [1.06, 1.003], [1.343, .982], [1.5, .962], [1.7, .92], [1.9, .862],
  [2, .823], [2.1, .77], [2.141, .735],
]);
const rib = (x, z) => { const u = sat((2.1 - z) / 1.1), a = .3 + .2 * u, b = .52 + .16 * u, w = smooth(2.12, 1.9, z) * smooth(.7, 1.0, z); return w * (.014 * smooth(a - .035, a, x) - .014 * smooth(a, a + .2, x) + .011 * smooth(b - .03, b, x) * smooth(b + .12, b, x)); };
const deck = (x, z) => { const [ex, ey] = edge(z), c = CTR(z); return ey + (c - ey) * (1 - sat(x / (ex || 1)) ** 2.5) + rib(x, z); };

// ---- greenhouse: matching loops at the waist and at the edge of the roof
const Q = 5, BASE = cr([
  [0, -2.075], [.4, -2.05], [.62, -1.985], [.71, -1.82], [.76, -1.5], [.792, -1], [.806, -.4], [.806, .15], [.8, .6], [.755, .9], [.5, 1.045], [0, 1.085],
], Q);
const ROOF = cr([
  [0, -1.31], [.34, -1.295], [.525, -1.24], [.56, -1.1], [.572, -.9], [.58, -.6], [.584, -.25], [.584, 0], [.578, .13], [.55, .235], [.3, .3], [0, .32],
], Q);
const RY = curve([
  [-1.31, 1.375], [-1.1, 1.425], [-.9, 1.45], [-.7, 1.464], [-.45, 1.47], [-.3, 1.467], [-.1, 1.457], [0, 1.45], [.1, 1.438], [.2, 1.419], [.32, 1.385],
]);
const roofY = (x, z) => RY(z) - .022 * (Math.abs(x) / .55) ** 2.4 - .03 * smooth(.53, .59, Math.abs(x));
const ROWS = [-.06, .06, .2, .36, .52, .68, .8, .88, .94, .98, 1];
const cabin = (i, t) => { const b = BASE[i], r = ROOF[i], yb = deck(b[0], b[1]), yt = roofY(...r), k = Math.max(0, t), g = Math.sin(Math.PI * k), side = sat(b[0] / .7), fb = b[1] > 0 ? 1 : -1, s = k; return [b[0] + (r[0] - b[0]) * s + g * .03 * side + .012 * side * smooth(.75, .93, k) * smooth(1, .93, k), yb + (yt - yb) * (t + .11 * k * (1 - k)), b[1] + (r[1] - b[1]) * s + g * (fb > 0 ? .035 : -.02) * (1 - side ** 3)]; };

/** glass of the side windows: front door, rear door, corner */
const PANES = [
  [[.6, .99], [.585, 1.085], [.45, 1.165], [.265, 1.26], [.08, 1.324], [-.215, 1.357], [-.165, 1.012]],
  [[-.36, 1.02], [-.385, 1.36], [-.67, 1.355], [-.88, 1.328], [-.975, 1.298], [-.955, 1.058]],
  [[-.985, 1.058], [-1.01, 1.285], [-1.17, 1.235], [-1.275, 1.172], [-1.12, 1.085]],
];

// letters of the roof sign as strokes on a 1 x 1 field
const LET = { T: [[0, 1, 1, 1], [.5, 1, .5, 0]], A: [[0, 0, .5, 1], [.5, 1, 1, 0], [.2, .33, .8, .33]], X: [[0, 0, 1, 1], [0, 1, 1, 0]], I: [[.5, 0, .5, 1]] };

/** Lit box with TAXI on both sides, wider at its foot, on a dark base. lift = height against the Octavia's roof, z = its middle */
export function roofSign(m, colour, lift = 0, z = -.2) {
  const W = .3, y0 = 1.478 + lift, y1 = y0 + .154, f = new Soup(), sg = MAT.sign(colour), ring = (y, w, d, r) => round([[w, d], [w, -d], [-w, -d], [-w, d]], r, 4).map(p => [p[0], y, z + p[1]]), L = [ring(y0, W, .07, .03), ring(y1 - .015, W - .035, .042, .025), ring(y1, W - .05, .028, .02)];
    for (let k = 0; k < 2; k++) for (let i = 0, n = L[0].length; i < n; i++) f.quad(L[k][i], L[k][(i + 1) % n], L[k + 1][(i + 1) % n], L[k + 1][i], sg); for (let i = 1; i + 1 < L[2].length; i++) f.tri(L[2][0], L[2][i], L[2][i + 1], sg); f.into(m, 40); box(m, [-W - .008, 1.445 + lift, z - .078], [2 * W + .016, .036, .156], MAT.black);
    const H = .092, yb = y0 + .022, wd = .072, gp = .03, tot = 4 * wd + 3 * gp, th = .0095; for (const d of [1, -1]) [...'TAXI'].forEach((ch, k) => { const x0 = -tot / 2 + k * (wd + gp); LET[ch].forEach(([a, b, c0, e], q) => { const face = (x, y) => [d * x, y, z + d * (mix(.07, .042, (y - y0) / (y1 - .015 - y0)) + .003 + q * .0004)], P = (u, v) => [x0 + u * wd, yb + th + v * (H - 2 * th)], [A, B] = [P(a, b), P(c0, e)], l = Math.hypot(B[0] - A[0], B[1] - A[1]), t = [(B[0] - A[0]) / l * th, (B[1] - A[1]) / l * th], ex = ch === 'A' && q === 2 ? 0 : ch === 'T' && !q ? .5 : ch === 'I' || ch === 'T' ? 1 : .75, A2 = [A[0] - t[0] * ex, A[1] - t[1] * ex], B2 = [B[0] + t[0] * ex, B[1] + t[1] * ex], n = [-t[1], t[0]];
      let F4 = [[A2[0] - n[0], A2[1] - n[1]], [B2[0] - n[0], B2[1] - n[1]], [B2[0] + n[0], B2[1] + n[1]], [A2[0] + n[0], A2[1] + n[1]]].map(p => face(...p)); const N3 = cross(sub(F4[1], F4[0]), sub(F4[2], F4[0])); if (N3[2] * d < 0) F4 = F4.reverse(); m.quad(...F4, null, MAT.dark[1], M.RUBBER, [0, 0]); }); });
}
/** housing and glass of both mirrors */
function mirrors(o) {
  const C0 = [.903, 1.049, .61], sz = [.0985, .071, .085], U = 18, V = 10, pw = (v, q) => Math.sign(v) * Math.abs(v) ** q;
  // lower towards the outer end, and swept back there
  const pt = (i, j) => {
    const a = i / U * 2 * Math.PI, b = (j / V - .5) * Math.PI, cb = pw(Math.cos(b), .5), X = cb * pw(Math.cos(a), .5);
    const y = sz[1] * pw(Math.sin(b), .55) * (1 - .32 * X * X * (X > 0 ? 1 : .4));
    return [C0[0] + sz[0] * X, C0[1] + y, C0[2] + Math.max(-.035, sz[2] * cb * pw(Math.sin(a), .8)) - .05 * X];
  };
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) o.both(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), j < 3 ? MAT.black : PAINT);
  const g = (x, y) => [C0[0] + x, C0[1] + y, C0[2] - .0365 - .508 * x];
  o.both(g(.045, -.055), g(-.066, -.055), g(-.082, .043), g(.078, .024), MAT.chrome);
}
export function body() {
  const m = new Mesh(), s = new Skin();
  s.grid(SHELL, PAINT);
  const T = [0, .015, .05, .11, .18, .26, .34, .42, .5, .6, .75, 1], inCab = p => { let r = false; const L = [...BASE, ...BASE.slice(1, -1).reverse().map(q => [-q[0], q[1]])], x = p[0], z = p[2]; for (let i = 0, j = L.length - 1; i < L.length; j = i++) if ((L[i][1] > z) !== (L[j][1] > z) && x < (L[j][0] - L[i][0]) * (z - L[i][1]) / (L[j][1] - L[i][1]) + L[i][0]) r = !r; return r; };
  s.grid(TOP.map(e => T.map(k => { const x = e[0] * (1 - k); return [x, k ? deck(x, e[2]) : e[1], e[2], 0, 0, 0, e[6], 9]; })), PAINT, q => !q.every(p => inCab([p[0], 0, p[2]])));
  s.shade(24);
  // coordinates for cutting: from the side, unrolled round the nose and the tail
  const zy = p => [p[2], p[1]], nose = p => [LEN - p[6], p[7]], tail = p => [p[6], p[7]];
  const flank = p => p[0] > .55 && p[7] < 8, isNose = p => p[2] > 1.2 && p[7] < 8, isTail = p => p[2] < -1.2 && p[7] < 8;
  const onNose = (d, y, o = 0) => { const a = atArc(LEN - d), p = skin(a, y), n = planN(a); return [p[0] + n[0] * o, y, p[2] + n[1] * o]; }, onTail = (d, y, o = 0) => { const a = atArc(d), p = skin(a, y), n = planN(a); return [p[0] + n[0] * o, y, p[2] + n[1] * o]; };
  const onSide = (z, y, o = 0) => { let lo = 3.5, hi = 13.5; for (let i = 0; i < 24; i++) { const c = (lo + hi) / 2; skin(c, y)[2] < z ? lo = c : hi = c; } const p = skin(lo, y); return [p[0] + o, y, z]; };

  // the same coordinates from a place in the front or rear view: x is measured across the car
  const across = f => ([x, y]) => {
    if (x <= 0) return [x, y];
    let lo = 0, hi = 1.9;
    for (let i = 0; i < 24; i++) {
      const d = (lo + hi) / 2;
      f(d, y)[0] < x ? lo = d : hi = d;
    }
    return [lo, y];
  };
  const fore = across(onNose), aft = across(onTail);
  /** the same from a place in the side view */
  const flankAt = f => (z, y) => {
    let lo = .3, hi = 1.9;
    for (let i = 0; i < 24; i++) {
      const d = (lo + hi) / 2;
      Math.abs(f(d, y)[2]) > Math.abs(z) ? lo = d : hi = d;
    }
    return [lo, y];
  };
  const foreSide = flankAt(onNose), aftSide = flankAt(onTail);

  // panel gap: a dark strip of width w just above the skin; f turns the two coordinates and a lift into a point
  const gaps = new Soup(), line = (f, pts, w = .006, mat = MAT.dark, step = .035) => { const P = []; pts.forEach((b, i) => { if (!i) return P.push(b); const a = pts[i - 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 1; k <= n; k++) P.push(mixv(a, b, k / n)); }); { const e = P.length - 1; P.splice(e, 0, mixv(P[e], P[e - 1], .1)); P.splice(1, 0, mixv(P[0], P[1], .1)); } // both ends dip into the skin
    const S = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [-(b[1] - a[1]) / l * w / 2, (b[0] - a[0]) / l * w / 2], h = i === 0 || i === P.length - 1 ? -.003 : .0055; return [f(p[0] + d[0], p[1] + d[1], -.004), f(p[0] + d[0], p[1] + d[1], h), f(p[0] - d[0], p[1] - d[1], h), f(p[0] - d[0], p[1] - d[1], -.004)]; });
    for (let i = 0; i + 1 < S.length; i++) { const A = S[i], B = S[i + 1], q = [A[1], A[2], B[2], B[1]], o = sub(f(...P[i], .1), f(...P[i], 0)), n = cross(sub(q[1], q[0]), sub(q[2], q[0])), flip = n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0; for (let k = 0; k < 3; k++) { const e = [A[k], A[k + 1], B[k + 1], B[k]]; gaps.both(...(flip ? e.reverse() : e), mat); } } };
  const onDeck = (x, z, o) => [x, deck(x, z) + o * .6, z];

  // wheel arches
  for (const w of [AX, -AX]) { const r = .374, P = Array.from({ length: 25 }, (_, k) => { const a = k / 24 * Math.PI; return [w + Math.cos(a) * r, R + Math.sin(a) * r]; }); P.push([w - r, .1], [w + r, .1]); s.sink(zy, P, flank, [-.05, 0, 0], null, MAT.black); }

  // the black panel with the wipers, between bonnet and windscreen
  const cowl = [[-.1, 1.19], [.3, 1.165], [.56, 1.08], [.68, 1], [.745, .93], [.73, .85], [-.1, .95]];
  s.paint(p => [p[0], p[2]], cowl, p => p[7] > 8, MAT.black);

  // nose: grille with chrome surround, lower intake, lamps; all outlines as in the front view of the maker's drawing
  const around = [[-.1, .489], [.3, .489], [.4, .493], [.465, .525], [.522, .6], [.568, .655], [.5, .665], [.42, .505], [.3, .5], [-.1, .5]];
  s.paint(nose, around.map(fore), isNose, GLOSS);
  const bends = [0, .05, .04, .012, .012, .03, .03, 0];
  const grille = round([[-.1, .5], [.37, .5], [.445, .522], [.508, .645], [.425, .725], [.15, .718], [.09, .7], [-.1, .7]].map(fore), bends);
  const gin = round([[-.1, .512], [.355, .512], [.42, .535], [.46, .645], [.4, .702], [.15, .695], [.09, .677], [-.1, .677]].map(fore), bends);
  s.paint(nose, grille, isNose, MAT.chrome);
  s.sink(nose, gin, isNose, [0, 0, -.035], MAT.dark, MAT.dark);
  // black band with its raised corners
  const band = [
    ...[[-.1, .27], [.6, .285]].map(fore), foreSide(1.83, .303), foreSide(1.91, .513),
    ...[[.7, .475], [.655, .422], [.6, .408], [-.1, .398]].map(fore),
  ];
  s.paint(nose, band, isNose, MAT.black);
  const intake = round([[-.1, .283], [.52, .29], [.58, .325], [.53, .388], [-.1, .386]].map(fore), [0, .03, .02, .03, 0]);
  s.sink(nose, intake, isNose, [0, 0, -.03], MAT.dark, MAT.dark);
  s.paint(nose, round([[.572, .345], [.62, .393], [.775, .42], [.792, .378]].map(fore), .008), isNose, MAT.lens);
  // lamp: places of a photograph, brought to the outline of the drawing
  const LAMP = [[.43, .722], [.507, .652], [.82, .664], [.815, .79]], SEEN = [[690, 238], [575, 360], [118, 288], [150, 75]];
  const lampAt = p => {
    const at = (c, u, v) => mixv(mixv(c[0], c[3], u), mixv(c[1], c[2], u), v);
    let u = .5, v = .5;
    for (let i = 0; i < 12; i++) { // Newton
      const q = at(SEEN, u, v), a = sub([...at(SEEN, u + .01, v), 0], [...q, 0]), b = sub([...at(SEEN, u, v + .01), 0], [...q, 0]);
      const e = [p[0] - q[0], p[1] - q[1]], det = a[0] * b[1] - b[0] * a[1];
      u += .01 * (e[0] * b[1] - b[0] * e[1]) / det;
      v += .01 * (a[0] * e[1] - e[0] * a[1]) / det;
    }
    return fore(at(LAMP, u, v));
  };
  const lampPart = (p, mat) => s.paint(nose, p.map(lampAt), isNose, mat);
  // the outline is split up, since its edges bend round the corner of the car
  const lampLine = SEEN.flatMap((a, i) => [0, .25, .5, .75].map(k => mixv(a, SEEN[(i + 1) % 4], k)));
  lampPart(lampLine, MAT.dark);
  lampPart(lampLine.map(p => mixv(p, [385, 235], .025)), GLOSS);
  lampPart([[165, 98], [183, 100], [178, 240], [205, 262], [320, 285], [437, 308], [435, 327], [290, 303], [150, 278]], MAT.drl);
  lampPart([[398, 170], [413, 171], [468, 308], [604, 319], [576, 346], [455, 327]], MAT.drl);
  lampPart([[208, 125], [245, 118], [355, 152], [380, 178], [350, 212], [240, 208], [205, 170]], BEZEL);
  lampPart([[485, 200], [540, 200], [625, 230], [620, 262], [590, 288], [510, 280], [480, 250]], BEZEL);
  lampPart([[228, 140], [330, 160], [340, 195], [240, 190]], MAT.head);
  lampPart([[503, 215], [600, 237], [590, 270], [512, 262]], MAT.head);
  lampPart([[187, 106], [199, 110], [197, 235], [184, 236]], MAT.amber);
  s.paint(nose, [[-.1, .1], [1.3, .1], [1.3, .2], [-.1, .2]], isNose, MAT.black);

  // tail: lamps, tailgate, bumper
  const rear = [
    ...[[.36, .935], [.42, .965], [.55, .984], [.7, .986]].map(aft), aftSide(-2, .977), aftSide(-1.93, .96), aftSide(-2.04, .808),
    ...[[.77, .828], [.73, .842], [.69, .862], [.6, .875], [.46, .886], [.385, .912]].map(aft),
  ];
  const tailPart = (p, mat) => s.paint(tail, p.map(aft), isTail, mat);
  s.paint(tail, rear, isTail, MAT.dark);
  s.paint(tail, inset(rear, .004), isTail, REDLENS);
  tailPart([[.405, .923], [.7, .921], [.683, .869], [.6, .88], [.462, .891], [.4, .911]], GLOSS);
  tailPart([[.395, .939], [.56, .944], [.715, .945], [.75, .93], [.775, .88], [.797, .825], [.763, .836], [.735, .885], [.71, .927], [.4, .927]], MAT.tail);
  tailPart([[.5, .951], [.725, .955], [.762, .935], [.79, .875], [.8, .9], [.775, .963], [.7, .977], [.55, .974]], MAT.brake);
  tailPart([[.622, .899], [.675, .899], [.675, .912], [.622, .912]], MAT.amber);
  tailPart([[.47, .9], [.57, .896], [.57, .914], [.475, .914]], MAT.reverse);
  line(onTail, [[.614, 1.045], [.612, .98], [.6, .87], [.565, .765], [.535, .71], [.5, .688], [.45, .678], [-.003, .675]].map(aft)); // tailgate
  line(onDeck, [[.614, onTail(...aft([.614, 1.045]))[2] + .022], [.612, -2.0]]);
  line(onSide, [[-2.05, .803], [-1.9, .775], [-1.7, .735], [-1.55, .7]], .007); // joint of the bumper
  s.sink(tail, round([[-.1, .79], [.3, .79], [.335, .81], [.35, .925], [-.1, .934]].map(aft), [0, .01, .015, .02, 0]), isTail, [0, 0, .012], PAINT, PAINT);
  const low = round([[-.1, .2], [.72, .2], [.7, .31], [.665, .37], [.61, .405], [.54, .42], [-.1, .42]].map(aft), [0, 0, .02, .02, .02, .02, 0]);
  s.sink(tail, low, isTail, [0, 0, .012], MAT.black, MAT.black);
  tailPart([[.555, .51], [.7, .506], [.775, .495], [.74, .462], [.7, .455], [.58, .472]], REDLENS);
  line(onTail, [[.555, .51], [0, .512]].map(aft), .006);

  // flanks: doors, bumper joint, handles
  line(onSide, [[.8, .955], [.87, .886], [.89, .8], [.905, .68], [.9, .5], [.875, .36], [.83, .31], [-.16, .31]], .006, MAT.dark, .02);
  line(onSide, [[-.2263, .99], [-.215, .7], [-.165, .5], [-.16, .31]], .006, MAT.dark, .02);
  line(onSide, [[-.16, .31], [-.76, .31], [-.85, .35], [-.92, .5], [-1.03, .7], [-1.17, .85], [-1.285, 1.02]], .006, MAT.dark, .02);
  line(onSide, [[1.8, .66], [1.66, .655], [1.6, .64]], .007);
  s.paint(zy, [[-1.0, .1], [1.0, .1], [1.0, .212], [-1.0, .212]], flank, MAT.black);
  // bonnet joint
  line(onSide, [[1.7, .795], [1.6, .812], [1.343, .85], [1.1, .872], [.87, .886]], .008);
  gaps.into(m);
  s.into(m);

  // greenhouse and roof
  const c = new Skin(), K = BASE.length; c.grid(Array.from({ length: K }, (_, i) => { const w = ROWS.map(t => [...cabin(i, t), 0, 0, 0, i / Q, t]), r = ROOF[i]; for (const f of [.05, .14, .3, .6, 1]) { const x = r[0] * (1 - f); w.push([x, roofY(x, r[1]), r[1], 0, 0, 0, i / Q, 1 + f]); } return w; }), PAINT); c.shade(52);
  const side = p => p[0] > .45 && p[6] > 2.3 && p[6] < 9.6, front = p => p[6] > 8, back = p => p[6] < 3.6, xt = p => [p[0], p[7]];
  const dlo = [
    [.79, .983], [.65, 1.085], [.464, 1.195], [.275, 1.29], [.086, 1.352], [-.197, 1.386], [-.43, 1.39], [-.67, 1.383], [-.95, 1.345], [-1.19, 1.27],
    [-1.325, 1.178], [-1.17, 1.09], [-1.066, 1.055], [-.945, 1.042], [-.477, 1.017], [-.01, .995], [.505, .973],
  ];
  c.paint(zy, round(dlo, .02), side, GLOSS);
  c.paint(zy, round(PANES[0], [.01, .02, .05, .05, .05, .01, .01]), side, MAT.glass);
  c.paint(zy, round(PANES[1], [.01, .01, .05, .05, .01, .01]), side, MAT.glass);
  c.paint(zy, round(PANES[2], [.01, .01, .04, .02, .05]), side, MAT.glass);
  const ws = [[-.1, -.1], [.76, -.1], [.73, .06], [.625, .6], [.565, .955], [.3, .97], [-.1, .972]];
  c.paint(xt, ws, front, MAT.black);
  c.paint(xt, [[-.1, .045], [.705, .06], [.605, .6], [.545, .925], [.3, .94], [-.1, .942]], front, MAT.glass);
  const rw = round([[-.1, .02], [.61, .025], [.605, .1], [.575, .6], [.55, .93], [.3, .965], [-.1, .97]], [0, .01, .02, .1, .02, .05, 0]);
  c.paint(xt, rw, back, GLOSS);
  c.paint(xt, [[-.1, .06], [.585, .075], [.545, .6], [.52, .9], [-.1, .92]], back, MAT.glass);
  c.paint(xt, [[-.1, .932], [.17, .932], [.17, .955], [-.1, .955]], back, MAT.brake);
  c.into(m);

  // grille and intake bars
  const o = new Soup();
  const bar = (pts, w, mat) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], u = norm(sub(b, a)), n = norm(cross(u, [0, 0, 1])), P = (p, k, d) => add(add(p, mul(n, k * w)), d ? [0, 0, -.022] : [0, 0, 0]); const q = [[P(a, 1), P(b, 1), P(b, -1), P(a, -1)], [P(a, 1, 1), P(b, 1, 1), P(b, 1), P(a, 1)], [P(a, -1), P(b, -1), P(b, -1, 1), P(a, -1, 1)]]; for (const f of q) { const g = cross(sub(f[1], f[0]), sub(f[2], f[0])), want = f === q[0] ? g[2] : f === q[1] ? g[0] * n[0] + g[1] * n[1] : -(g[0] * n[0] + g[1] * n[1]); const h = want > 0 ? f : [...f].reverse(); o.both(...h, mat); } } };
  const lim = (x, up) => { let v = up ? 0 : 9; const P = gin; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue; const y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); v = up ? Math.max(v, y) : Math.min(v, y); } return v; };
  for (let k = 0; k < 11; k++) {
    const x = .0195 + k * .039, a = lim(x, 0), b = lim(x, 1);
    bar([a - .008, (a + b) / 2, b + .008].map(y => onNose(x, y, -.006)), .005, [M.TGLASS, [.03, .031, .033], [0, 0]]);
  }
  for (const y of [.305, .33, .355]) bar([0, .15, .3, .45, .57].map(x => onNose(x, y, -.012)), .0045, MAT.black);
  // handles, indicator in the mirror, fuel flap
  const pad = (z0, z1, y, h, d, mat) => { const n = 5, S = [[-h, -.003], [-h * .75, d * .8], [0, d], [h * .75, d * .8], [h, -.003]], at = (k, j) => { const z = mix(z0, z1, k / n); return onSide(z, y + S[j][0], d > .01 && (k === 0 || k === n) ? Math.min(S[j][1], 0) : S[j][1]); }; for (let k = 0; k < n; k++) for (let j = 0; j + 1 < S.length; j++) o.both(at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j), mat); };
  for (const [z, y] of [[-.05, .842], [-1.015, .888]]) {
    pad(z - .115, z + .115, y, .024, .004, MAT.dark);
    pad(z - .105, z + .105, y + .002, .015, .034, PAINT);
  }
  // mirrors
  mirrors(o);
  o.into(m, 40);
  for (const g of [-1, 1]) { box(m, [g > 0 ? .77 : -.87, .945, .57], [.1, .04, .06], MAT.black);
    for (const w of [AX, -AX]) {
      const n = 18, r = .385, f = (a, x) => [g * x, a < 0 ? .203 : R + Math.sin(a) * r, w + Math.cos(Math.max(0, a)) * r];
      const A = [-1, ...Array.from({ length: n + 1 }, (_, k) => k / n * Math.PI)];
      const P = (k, x) => k > n + 1 ? [g * x, w < 0 ? .237 : .203, w - r] : f(A[k], x);
      const xo = k => { const p = P(k, 1); return Math.min(.85, onSide(p[2], Math.max(.2, p[1]))[0] - .012); };
      for (let k = 0; k < n + 2; k++) { const e = [P(k, .5), P(k + 1, .5), P(k + 1, xo(k + 1)), P(k, xo(k))]; m.quad(...(g > 0 ? e : e.reverse()), null, MAT.dark[1], M.RUBBER, [0, 0]); const c0 = [g * .5, .203, w], t = [c0, P(k, .5), P(k + 1, .5)]; const i = (g > 0 ? [t[0], t[2], t[1]] : t).map(p => m.vert(p, [g, 0, 0], [0, 0], MAT.dark[1], M.RUBBER, [0, 0])); m.tri(...i); } } }
  box(m, [-.5, .195, -1.9], [1, .17, 3.9], MAT.dark); for (const x of [-.84, .5]) box(m, [x, .185, -.957], [.34, .1, 1.914], MAT.dark);
  for (const [x, y, z, h, l] of [
    [.6, .31, -2.2, .08, .47], [.79, .236, -1.86, .12, .14], [.785, .21, -1.765, .14, .045], [.56, .198, 1.73, .12, .34], [.66, .196, 1.73, .12, .18],
    [.785, .195, 1.72, .1, .1], [.73, .285, -2.06, .08, .2],
  ]) box(m, [-x, y, z], [2 * x, h, l], MAT.dark);
  // plates
  { const z = skin(17, .36)[2] - .001; box(m, [-.268, .3575, z - .1], [.536, .125, .1], MAT.black); plate(m, 'octavia', [0, .42, z + .006], 1); }
  { const a = skin(0, .804)[2] + .006, b = skin(0, .916)[2] + .006; plate(m, 'octavia', [0, .86, a - .004], -1, b - a); }
  // rubber lips between both screens and the body
  { const f = new Soup(), P = (i, w) => { const a = BASE[Math.max(0, i - 1)], b = BASE[Math.min(K - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = i === 0 ? [0, -1] : i === K - 1 ? [0, 1] : [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], q = cabin(i, .05), p = BASE[i], at = (o, h) => { const x = Math.max(0, p[0] + n[0] * o), z = p[1] + n[1] * o; return [x, deck(x, z) + h, z]; }; const v = o => [Math.max(0, q[0] + n[0] * o), q[1] + .4 * Math.abs(o) * w, q[2] + n[1] * o]; return [at(.018 * w, -.004), at(.013 * w, .008 * w - .004), v(.005 * w), v(-.01)]; };
    for (let i = 0; i + 1 < K; i++) if (BASE[i + 1][1] > .86 || BASE[i][1] < -2.0) {
      const on = k => k >= 0 && k < K && (BASE[k][1] > .86 || BASE[k][1] < -2.0) ? 1 : 0;
      const a = P(i, on(i)), b = P(i + 1, on(i + 1)); for (let k = 0; k < 3; k++) f.both(a[k], a[k + 1], b[k + 1], b[k], MAT.black); } f.into(m, 60); }
  // emblem on the front edge of the bonnet, following its curve
  {
    const path = [];
    for (let z = 1.95; z < 2.141; z += .01) path.push([z, deck(0, z)]);
    for (let y = LINES[5].y(17); y > LINES[4].y(17); y -= .005) path.push([skin(17, y)[2], y]);
    const run = [0];
    for (let i = 1; i < path.length; i++) run.push(run[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const middle = run[path.findIndex(p => p[1] < .757)];
    emblem(m, (u, v, h = 0) => {
      const t = Math.max(0, Math.min(run.at(-1) - 1e-6, middle - v)), i = run.findIndex((d, k) => run[k + 1] > t), [a, b] = [path[i], path[i + 1]];
      const p = mixv(a, b, (t - run[i]) / (run[i + 1] - run[i])), l = run[i + 1] - run[i];
      return [u, p[1] + h * (b[0] - a[0]) / l, p[0] + h * (a[1] - b[1]) / l];
    }, 'skoda', .09);
  }
  // lettering on the tailgate
  {
    const on = (x0, y0) => (u, v, h = 0) => onTail(aft([Math.abs(x0 - u), y0 + v])[0], y0 + v, h).map((q, i) => i ? q : x0 - u);
    letters(m, on(0, .987), 'ŠKODA', .03, { wide: .53, h: .004, mat: DARK_CHROME });
    letters(m, on(.45, .752), 'OCTAVIA', .025, { wide: .185, h: .004, mat: DARK_CHROME });
  }
  // wipers
  { const G = (x, t) => { for (let i = K - 1; i > 0; i--) { const a = cabin(i, t), b = cabin(i - 1, t); if (Math.abs(x) <= b[0]) { const p = mixv(a, b, (Math.abs(x) - a[0]) / (b[0] - a[0])); return [x, p[1] + .009, p[2] + .008]; } } }; for (const [x0, x1] of [[.62, 0], [.0, -.52]]) for (let k = 0; k < 4; k++) { const B = u => G(mix(x0, x1, u), .035 + .06 * u), a = B(k / 4), b = B((k + 1) / 4), u = norm(sub(b, a)); tube(m, a, b, .007, MAT.black, 5); for (const [e, d] of [[a, -.004], [b, .004]]) m.tube(e, add(e, mul(u, d)), .007, .0005, 5, MAT.black[1], M.RUBBER, [0, 0]); } }
  // aerial fin
  { const f = new Soup(), at = (x, y, z) => [x, roofY(x, -1.12 + z) - .003 + y, -1.12 + z], B = [[-.075, .013], [-.04, .02], [.02, .017], [.078, .002]], T = [[-.07, .046], [-.045, .056], [.0, .036], [.078, .002]];
    for (let i = 0; i < 3; i++) f.both(at(B[i][1], 0, B[i][0]), at(0, T[i][1], T[i][0]), at(0, T[i + 1][1], T[i + 1][0]), at(B[i + 1][1], 0, B[i + 1][0]), PAINT); f.tri(at(.013, 0, -.075), at(-.013, 0, -.075), at(0, .046, -.07), PAINT); f.into(m, 30); }
  roofSign(m, YELLOW);
  return m;
}

export function wheel() { // 16 inch alloy with five broad, slightly turned blades, 205/60 tyre
  const t = new Mesh(), A = MAT.alloy[1], L = (p, n, [mat, col, e]) => t.lathe([0, 0, 0], p, n, col, mat, e);
  L([[.19, -.095], [.27, -.1025], [.308, -.095], [R, -.074], [R, -.03], [R - .005, -.027], [R - .005, -.02], [R, -.017], [R, .017], [R - .005, .02], [R - .005, .027], [R, .03], [R, .074], [.31, .094], [.275, .1025], [.232, .1], [.214, .09]], 44, MAT.tyre);
  L([[.214, .09], [.211, .096], [.203, .094], [.197, .072], [.19, .0], [.19, -.05]], 44, MAT.alloy); L([[.19, -.03], [0, -.03]], 24, MAT.dark); L([[.14, .004], [0, .004]], 28, MAT.grey);
  L([[.066, .02], [.062, .058], [.052, .066], [.031, .068], [.029, .073], [0, .075]], 24, MAT.alloy);
  for (let k = 0; k < 5; k++) { const a = k / 5 * 2 * Math.PI + .1; t.lathe([Math.cos(a) * .044, 0, Math.sin(a) * .044], [[.007, .06], [.007, .0685], [0, .0685]], 6, MAT.dark[1], M.RUBBER, [0, 0]); }
  for (let k = 0; k < 5; k++) { const b = (k + .5) / 5 * 2 * Math.PI + .1, st = [[.045, .026, .061, 0], [.095, .037, .07, .02], [.15, .046, .077, .055], [.2025, .055, .084, .1]], X = [[1, -.045], [1, -.014], [.3, 0], [-1, -.01], [-1, -.045]];
    const p = (j, [q, dy]) => { const [r, w, y, o] = st[j], c = b + o, d = [Math.cos(c), Math.sin(c)]; return [d[0] * r - d[1] * w * q, y + dy, d[1] * r + d[0] * w * q]; };
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) t.quad(p(j, X[i]), p(j + 1, X[i]), p(j + 1, X[i + 1]), p(j, X[i + 1]), null, mul(A, i % 3 ? 1 : .45), M.CHROME, [0, 0]); }
  t.box([-.03, .0, .09], [.06, .03, .06], MAT.grey[1], M.METAL, [0, 0]);
  return wheelFrom(t);
}

// ---- front doors, see doors.mjs
const TRIM = [M.RUBBER, [.03, .031, .034], [0, 0]], SOFT = [M.RUBBER, [.042, .043, .047], [0, 0]], LINING = [M.RUBBER, [.1, .098, .092], [0, 0]], PANE = [M.TGLASS, [.02, .023, .025], [0, 0]], CLOTH = [M.RUBBER, [.05, .05, .054], [0, 0]], JAMB = .03, DEEP = .11;
/** corners of the mirrors and their feet, which go with the doors */
const MIRROR = (() => { const s = new Soup(), k = p => p.slice(0, 3).map(v => Math.round(Math.abs(v) * 1e4)).join(); mirrors(s);
  const set = new Set(s.t.flatMap(t => t.p.map(k)));
  for (const x of [.77, .87]) for (const y of [.945, .985]) for (const z of [.57, .63]) set.add(k([x, y, z])); return p => set.has(k(p)); })();
/** What the shared cutter leaves open: a dark frame behind the painted one, pillar trim up to the lining, side walls of the footwell, and a rounded dashboard */
function trim({ open, left, right, skinX }) {
  const s = new Soup(), put = (q, d, mat, two = true) => { const n = cross(sub(q[1], q[0]), sub(q[2], q[0])), e = cross(sub(q[2], q[0]), sub(q[3], q[0])); if ((n[0] + e[0]) * d[0] + (n[1] + e[1]) * d[1] + (n[2] + e[2]) * d[2] < 0) q = [...q].reverse(); two ? s.both(...q, mat) : s.quad(...q, mat); };
  const side = []; for (let k = 0; k < open.i.length; k += 3) { const t = [0, 1, 2].map(j => open.v.slice(open.i[k + j] * 14, open.i[k + j] * 14 + 3)); if (t.every(p => p[0] > .4 && p[2] > -1.2 && p[2] < 1.1)) side.push([...t, Math.min(...t.map(p => p[2])), Math.max(...t.map(p => p[2])), Math.min(...t.map(p => p[1])), Math.max(...t.map(p => p[1]))]); }
  /** the outer surface beside the door opening */
  const shell = (z, y) => { let x = 0; for (const [a, b, c, z0, z1, y0, y1] of side) { if (z < z0 || z > z1 || y < y0 || y > y1) continue; const A = (b[2] - a[2]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[2] - a[2]); if (Math.abs(A) < 1e-10) continue; const v = ((z - a[2]) * (c[1] - a[1]) - (y - a[1]) * (c[2] - a[2])) / A, w = ((b[2] - a[2]) * (y - a[1]) - (b[1] - a[1]) * (z - a[2])) / A; if (v > -.001 && w > -.001 && v + w < 1.001) x = Math.max(x, a[0] + v * (b[0] - a[0]) + w * (c[0] - a[0])); } return x; };
  const O = DOORS.outline, L = O.flatMap((p, i) => { const q = O[(i + 1) % O.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .06)); return Array.from({ length: n }, (_, k) => mixv(p, q, k / n)); }), N = L.length, END = .75;
  const J = L.map(([z, y], i) => { const a = L[(i + N - 1) % N], b = L[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], x = skinX(z, y), W = .055, Z = z + n[0] * W, Y = y + n[1] * W; return { x, z, y, n, w: [(shell(Z, Y) || x - .01) - .022, Y, Z] }; }); // n points out of the opening
  J.forEach((a, i) => { const b = J[(i + 1) % N], A = d => [a.x - d, a.y, a.z], B = d => [b.x - d, b.y, b.z], hi = Math.min(a.y, b.y) > .925, m = [-(a.n[0] + b.n[0]), -(a.n[1] + b.n[1])], sill = Math.max(a.y, b.y) < .312, front = !hi && Math.min(a.z, b.z) > .7;
    put([A(JAMB), B(JAMB), B(DEEP), A(DEEP)], [0, m[1], m[0]], TRIM);
    if (sill || a.y < .37 && b.y < .37 && a.z > .8) put([A(DEEP), B(DEEP), [END, .299, b.z], [END, .299, a.z]], [-.3, 1, 0], TRIM);
    if (front) put([A(DEEP), B(DEEP), [END - .01, b.y, b.z], [END - .01, a.y, a.z]], [0, m[1], m[0]], TRIM);
    else if (!sill) put([A(DEEP), B(DEEP), b.w, a.w], [-1, 0, 0], hi ? LINING : TRIM); });
  // the lining lies further in and so a little lower than the skin: what hangs into the opening goes back to its rim
  const inn = (z, y) => { let k = false; for (let i = 0, j = N - 1; i < N; j = i++) if ((L[i][1] > y) !== (L[j][1] > y) && z < (L[j][0] - L[i][0]) * (y - L[i][1]) / (L[j][1] - L[i][1]) + L[i][0]) k = !k; return k; };
  const moved = new Set(); for (let k = 0; k < open.v.length; k += 14) { const v = open.v, x = v[k]; if (Math.abs(x) < .45 || v[k + 3] * x > 0 && v[k + 4] > -.5 || v[k + 11] === M.PAINT || !inn(v[k + 2], v[k + 1])) continue; let best = 9, to; for (let i = 0; i < N; i++) { const a = L[i], b = L[(i + 1) % N], e = [b[0] - a[0], b[1] - a[1]], t = sat(((v[k + 2] - a[0]) * e[0] + (v[k + 1] - a[1]) * e[1]) / (e[0] ** 2 + e[1] ** 2)), q = mixv(a, b, t), d = Math.hypot(q[0] - v[k + 2], q[1] - v[k + 1]); if (d < best) { best = d; to = q; } } if (best < .04) { v[k + 2] = to[0]; v[k + 1] = to[1]; moved.add(k / 14); } }
  open.i = open.i.filter((_, k) => { const t = open.i.slice(k - k % 3, k - k % 3 + 3); if (!t.some(i => moved.has(i))) return true; const at = j => t.reduce((s, i) => s + open.v[i * 14 + j], 0) / 3; return !inn(at(2), at(1)); });
  // windscreen from inside with its black border, and the sides of the wall behind the seats
  const pane = (i, t) => { const p = cabin(i, t); return [p[0] - (p[0] > .1 ? .02 : 0), p[1] - .022, p[2] - .012]; }, T = [-.02, .2, .52, .8, 1];
  for (let i = 44; i + 1 < BASE.length; i++, T[0] = i < 47 ? -.02 : -.16) for (let k = 0; k < 4; k++) put([pane(i, T[k]), pane(i + 1, T[k]), pane(i + 1, T[k + 1]), pane(i, T[k + 1])], [0, -.5, -1], PANE);
  const B = DOORS.cabin.back + .004, H = [.3, .45, .6, .75, .85, .92, 1, 1.1, 1.2, 1.3, 1.37]; for (let k = 0; k + 1 < H.length; k++) { const a = shell(B, H[k]) - .02, b = shell(B, H[k + 1]) - .02; if (a > .4 && b > .4) put([[.3, H[k], B], [a, H[k], B], [b, H[k + 1], B], [.3, H[k + 1], B]], [0, 0, 1], CLOTH); }
  const D = [-1, 0, 0]; // inside of the back doors
  for (const [a, b, d] of [[[.83, .3], [.83, .84], D], [[.83, .84], [.79, .95], D], [[.79, .95], [.762, 1.02], D]]) {
    put([[a[0], a[1], -.235], [b[0], b[1], -.235], [b[0], b[1], B], [a[0], a[1], B]], d, a[1] > .9 ? SOFT : TRIM);
  }
  // seen from behind at a flat angle: the edges of door and frame, and the half of the dark gap that stays on the door
  const rev = (m, ok) => { for (let k = 0, e = m.i.length; k < e; k += 3) { const t = m.i.slice(k, k + 3); if (ok(t.map(i => m.v.slice(i * 14, i * 14 + 14)))) m.tri(...[t[0], t[2], t[1]].map(i => { const v = m.v.slice(i * 14, i * 14 + 14); return m.vert([0, 1, 2].map(j => v[j] - v[j + 3] * .001), v.slice(3, 6).map(q => -q), [v[2], v[1]], v.slice(8, 11), v[11], [v[12], v[13]]); })); } };
  const onRim = (v, d = 1e-4) => L.some((a, i) => { const b = L[(i + 1) % N], e = [b[0] - a[0], b[1] - a[1]], t = sat(((v[2] - a[0]) * e[0] + (v[1] - a[1]) * e[1]) / (e[0] ** 2 + e[1] ** 2)); return Math.hypot(a[0] + e[0] * t - v[2], a[1] + e[1] * t - v[1]) < d; });
  for (const m of [left, right]) rev(m, f => f[0][11] !== M.TGLASS && Math.max(...f.map(v => v[1])) - Math.min(...f.map(v => v[1])) < .2 && (f[0][11] === M.PAINT ? f.every(v => onRim(v)) : f[0][8] === MAT.dark[1][0] && f.every(v => v[2] < -.1 && v[1] > .6 && onRim(v, .005))));
  rev(open, f => f[0][11] === M.PAINT && f.every(v => v[1] > .78 && v[1] < 1 && onRim(v)));
  // seals round the glass and along the edge of the door, over the joints of its inner side
  const seal = (l, w0, w1, mat, tuck = 0) => { const P = l.map((p, i) => { const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length], q = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / q, (b[0] - a[0]) / q], x = skinX(...p) - .0735; return [w0, w1].map((w, k) => [x + k * tuck, p[1] + n[1] * w, p[0] + n[0] * w]); }); P.forEach((a, i) => { if (tuck && l[i][0] > .5 && l[i][1] > .84) return; const b = P[(i + 1) % P.length], q = [a[0], b[0], b[1], a[1]], n = cross(sub(q[1], q[0]), sub(q[2], q[0]))[0] + cross(sub(q[2], q[0]), sub(q[3], q[0]))[0] < 0 ? q : q.reverse(); for (const m of [left, right]) for (const w of tuck ? [n, [...n].reverse().map(v => [v[0] + .001, v[1], v[2]])] : [n]) m.quad(...(m === left ? w : w.map(mir).reverse()), null, mat[1], mat[0], mat[2]); }); };
  const glass = DOORS.window; seal(glass.flatMap((p, i) => { const q = glass[(i + 1) % glass.length], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .07); return Array.from({ length: n }, (_, k) => mixv(p, q, k / n)); }), -.008, .002, MAT.black); seal(L, -.014, 0, MAT.black, .0055);
  const foot = [
    [.5, .985], [.55, 1.09], [.6, 1.07], [.65, 1.045], [.7, 1.005], [.735, .98], [.76, .965], [.79, .94], [.848, .89], [.866, .85], [.84, .8], [.66, .84],
  ];
  const sail = foot.map(([z, y]) => [skinX(z, y) - .076, y, z]), at = [.735, .925, .68]; // cover inside the foot of the mirror
  sail.forEach((a, i) => { const b = sail[(i + 1) % sail.length], q = cross(sub(a, at), sub(b, at))[0] < 0 ? [at, a, b] : [at, b, a]; for (const m of [left, right]) for (const w of [q, [...q].reverse().map(v => [v[0] + .001, v[1], v[2]])]) { const p = m === left ? w : w.map(mir).reverse(), n = norm(cross(sub(p[1], p[0]), sub(p[2], p[0]))); m.tri(...p.map(v => m.vert(v, n, [v[2], v[1]], TRIM[1], TRIM[0], TRIM[2]))); } });
  // dashboard: one profile from the windscreen down to the footwell, with a hood over the instruments and a hollow above the knees
  const base = x => { for (let i = BASE.length - 1; i > 0; i--) if (x <= BASE[i - 1][0]) return mix(BASE[i][1], BASE[i - 1][1], sat((x - BASE[i][0]) / (BASE[i - 1][0] - BASE[i][0]))); return .5; };
  const X = [-END, -.72, -.6, -.4, -.2, -.1, 0, .1, .15, .19, .25, .37, .49, .55, .6, .72, END], row = x => { const h = smooth(.23, .15, Math.abs(x - .37)), e = .012 * smooth(.7, .75, Math.abs(x)), zf = Math.max(.7, base(Math.abs(x)) + .02), top = z => deck(Math.min(.73, Math.abs(x)), Math.min(z, zf)) - .028;
    return [[zf, top(zf)], [.7 + (zf - .7) * .5, top(.7 + (zf - .7) * .5) + .012 * h], [.7, .925 + .045 * h - e], [.655 - .03 * h, .922 + .05 * h - e], [.622 - .03 * h + e, .905 + .05 * h - e], [.612 - .03 * h + e, .885 + .045 * h], [.632 + .012 * h + e, .835], [.625 + e, .79], [.605 + e, .765], [.61 + e, .73], [.625 + e, .64], [.638 + e, .56], [.72, .53], [.9, .53]].map(([z, y]) => [x, y, z]); }, G = X.map(row);
  for (let i = 0; i + 1 < X.length; i++) for (let k = 0; k + 1 < G[0].length; k++) s.quad(G[i][k], G[i + 1][k], G[i + 1][k + 1], G[i][k + 1], k > 5 && k < 8 ? SOFT : TRIM);
  for (const [g, d] of [[G[0], -1], [G.at(-1), 1]]) { const c = [g[0][0], .7, .8]; for (let k = 0; k < g.length; k++) { const a = g[k], b = g[(k + 1) % g.length]; s.tri(...(d > 0 ? [c, b, a] : [c, a, b]), TRIM); } }
  for (const g of [1, -1]) for (const d of [1, -1]) put([[.53, .7], [.53, .95], [.9, .95], [.935, .7]].map(q => [g * END + d * .001, ...q]), [d, 0, 0], TRIM, false);
  // rim and hub of the steering wheel, over the rougher one of the shared cabin
  const [wx, wy, wz] = DOORS.cabin.wheel, ringAt = (i, j) => { const a = i / 24 * 2 * Math.PI, b = j / 6 * 2 * Math.PI, u = [Math.cos(a), Math.sin(a) * .93, Math.sin(a) * .38], q = [0, -.38, .925], o = [0, 1, 2].map(k => u[k] * Math.cos(b) * .0165 + q[k] * Math.sin(b) * .0165); return [wx + u[0] * .185 + o[0], wy + u[1] * .185 + o[1], wz + u[2] * .185 + o[2]]; };
  { const near = i => { const p = [0, 1, 2].map(j => open.v[i * 14 + j] - [wx, wy, wz][j]), l = Math.hypot(p[0], p[1] / .93), a = Math.atan2(p[1] / .93, p[0]); return Math.hypot(p[0] - Math.cos(a) * .185, p[1] - Math.sin(a) * .172, p[2] - Math.sin(a) * .0703) < .0155 && l > .1; }; open.i = open.i.filter((_, k) => !open.i.slice(k - k % 3, k - k % 3 + 3).every(near)); }
  for (let i = 0; i < 24; i++) for (let j = 0; j < 6; j++) { const c = [Math.cos((i + .5) / 12 * Math.PI) * .185 + wx, wy + Math.sin((i + .5) / 12 * Math.PI) * .172, wz + Math.sin((i + .5) / 12 * Math.PI) * .07], q = [ringAt(i, j), ringAt(i + 1, j), ringAt(i + 1, j + 1), ringAt(i, j + 1)]; put(q, sub(mixv(q[0], q[2], .5), c), MAT.black, false); }
  s.into(open, 40);
  box(open, [wx - .055, wy - .05, wz - .022], [.11, .095, .06], TRIM);
  const b = (o, z, q) => box(open, o, z, q);
  b([-.13, .9, .585], [.24, .145, .014], MAT.black); b([-.122, .908, .5835], [.224, .129, .002], [M.TGLASS, [.012, .014, .018], [0, 0]]); b([.27, .885, .585], [.2, .07, .012], [M.TGLASS, [.012, .014, .018], [0, 0]]); // screen, instruments
  for (const x of [-.68, .59]) b([x, .85, .604], [.1, .035, .02], MAT.dark); b([-.105, .8, .6], [.21, .02, .02], MAT.dark); // air vents
  b([-.11, .3, .34], [.22, .24, .36], TRIM); b([-.1, .3, -.24], [.2, .32, .34], SOFT); b([-.025, .54, .42], [.05, .035, .07], MAT.dark); // console, arm rest, selector
  for (const [m, d] of [[left, 1], [right, -1]]) { const x = skinX(.3, .42) - .07; box(m, [d > 0 ? x - .035 : -x, .37, .02], [.035, .1, .62], SOFT); } // door pocket
}
/** the edge painted by the shared cutter needs no lining, its back is inside the shell */
const rim = f => f.some((v, i) => { const w = f[(i + 1) % 3]; return Math.abs(v[1] - w[1]) + Math.abs(v[2] - w[2]) < 1e-6 && Math.abs(Math.abs(v[0] - w[0]) - JAMB) < 1e-6; });
/** the left front door, for openDoors in doors.mjs */
export const DOORS = {
  outline: [
    [.87, .886], [.8765, .86], [.8815, .84], [.89, .8], [.905, .68], [.9, .5], [.875, .36], [.83, .31], [-.16, .31], [-.165, .5], [-.215, .7],
    [-.2202, .84], [-.2217, .88], [-.2263, .99], [-.2275, 1], [-.285, 1.374], [-.2, 1.373], [.084, 1.338], [.27, 1.276], [.457, 1.181], [.618, 1.088],
    [.72, 1.01], [.762, .98], [.8, .955],
  ],
  window: PANES[0],
  also: f => f.every(MIRROR), min: y => y < .9 ? .7 : .45, hinge: [.863, .865], paint: PAINT, jamb: JAMB, more: trim,
  cabin: { floor: .3, roof: 1.4, dash: .65, back: -.93, front: .97, line: f => f[0][11] !== M.RUBBER && !rim(f) && f.some(v => v[2] > -.93) && !f.every(v => v[1] < .935 && v[2] > .7) && !f.every(v => v[1] < .985 && v[2] < -.24) && !(f[0][11] === M.TGLASS && f.every(v => v[2] > .2 && Math.abs(v[0]) < .72 && Math.abs(v[3]) < .6)), half: .78, top: .5, belt: .95, trim: TRIM, lining: LINING, seat: [.37, .41, .13], wheel: [.37, .86, .47] },
};
export const doors = () => clearCabin(openDoors(body(), DOORS), DOORS.cabin, { seat: [.5, -.83], shelf: .93, end: -1.75 });
