// Model 3 in traffic (2017 to 2023 shape).
// Names and emblems are trademarks of their owners; BRANDS=0 leaves them off.
// The body is a net of feature lines running from the middle of the tail to the middle of the nose. Everything drawn on it (arches, lamps, windows, gaps)
// is cut out of that one surface with exact edges, so nothing lies on top of anything else and nothing can flicker.
import { M, MAT, Mesh, add, box, cr, cross, curve, hex, mir, mix, mixv, norm, plate, sat, smooth, sub, wheelFrom } from './kit.mjs';
import { openDoors } from './doors.mjs'; import { clearCabin } from './clear.mjs';
import { emblem } from './badges.mjs';
const AXLE = 1.4375, FRONT = 2.2785, REAR = 2.4155, R = .335, ARCH = .384;
export const SPEC = { id: 'model3', name: 'Model 3', length: 4.694, width: 1.849, height: 1.443, front: FRONT, rear: REAR, axle: AXLE, track: 1.58, wheelR: R, mass: 1750 };
const PAINT = MAT.paint(hex('#565b65')), REDGLASS = [MAT.tail[0], [.1, .006, .007], [0, 0]], DARKLENS = [MAT.lens[0], [.012, .013, .015], [0, 0]], SMOKE = [MAT.lens[0], [.06, .045, .047], [0, 0]];

// ---- cutting surfaces ----
// A corner is { p: place, n: normal, a: [extra numbers that are interpolated along] }. A region is { f: [functions, all < 0 inside], m: material, null = leave open, in: regions inside it }.
const between = (a, b, f) => { if (a.p.join() > b.p.join()) return between(b, a, f); const at = t => ({ p: mixv(a.p, b.p, t), n: mixv(a.n, b.n, t), a: mixv(a.a, b.a, t) }), s = f(a) < 0; let lo = 0, hi = 1; for (let k = 0; k < 22; k++) { const t = (lo + hi) / 2; if (f(at(t)) < 0 === s) lo = t; else hi = t; } return at((lo + hi) / 2); };
const cut = (poly, f) => { const v = poly.map(f), i = [], o = []; if (v.every(q => q < 0)) return [poly, null]; if (v.every(q => q >= 0)) return [null, poly]; poly.forEach((a, k) => { const j = (k + 1) % poly.length; (v[k] < 0 ? i : o).push(a); if (v[k] < 0 !== v[j] < 0) { const q = between(a, poly[j], f); i.push(q); o.push(q); } }); return [i, o]; };
const area = (a, b, c) => Math.hypot(...cross(sub(b.p, a.p), sub(c.p, a.p)));
class Skin {
  constructor() { this.t = []; this.out = []; }
  quad(a, b, c, d, regions, mat) { for (const t of [[a, b, c], [a, c, d]]) { const n = cross(sub(t[1].p, t[0].p), sub(t[2].p, t[0].p)); if (Math.hypot(...n) > 1e-8) this.t.push({ c: t, n, regions, mat }); } }
  smooth(deg) { const key = p => p.map(v => Math.round(v * 5e3)).join(), map = new Map(), lim = Math.cos(deg * Math.PI / 180);
    for (const t of this.t) { t.u = norm(t.n); for (const c of t.c) { const k = key(c.p);
    const o = t.c.filter(q => q !== c).map(q => norm(sub(q.p, c.p))), e = [t, Math.acos(Math.max(-1, Math.min(1,
    o[0][0] * o[1][0] + o[0][1] * o[1][1] + o[0][2] * o[1][2])))]; /* corners count by their angle,
    or normals in the middle of the car lean */ map.has(k) ? map.get(k).push(e) : map.set(k, [e]); } }
    for (const t of this.t) t.c = t.c.map(c => { let n = [0, 0, 0]; for (const [o,
      w] of map.get(key(c.p))) if (o.u[0] * t.u[0] + o.u[1] * t.u[1] + o.u[2] * t.u[2] > lim) n = add(n, o.n.map(q => q * w));
      if (this.sym && Math.abs(c.p[0]) < 1e-4) n[0] = 0; return { p: c.p, n: norm(n), a: c.a ?? [] }; }); }
  emit(poly, regions, mat) { for (const r of regions ?? []) { let rest = [], q = poly; for (const f of r.f) { if (!q) break; const [i, o] = cut(q, f); if (o) rest.push(o); q = i; } if (q && r.m) this.emit(q, r.in, r.m); if (!rest.length) return; if (q) { for (const o of rest) this.emit(o, regions.slice(regions.indexOf(r) + 1), mat); return; } } if (mat) this.out.push([poly, mat]); }
  into(m, deg, both = true) { this.sym = both; this.smooth(deg); for (const t of this.t) this.emit(t.c, t.regions, t.mat); const seen = new Map(), vert = (c, g, [mat, col, e]) => { const c0 = both && Math.abs(c.p[0]) < 1e-6 ? [-.0006, c.p[1], c.p[2]] : c.p, p = g ? mir(c0) : c0, n = norm(g ? mir(c.n) : c.n), k = p.map(v => Math.round(v * 1e5)).join() + n.map(v => Math.round(v * 80)).join() + mat + col + e; let i = seen.get(k); if (i === undefined) seen.set(k, i = m.vert(p, n, [p[2], p[1]], col, mat, e)); return i; };
    for (const [q, mat] of this.out) for (let k = 1; k + 1 < q.length; k++) { const t = [q[0], q[k], q[k + 1]]; if (area(...t) < 2e-8) continue; m.tri(...t.map(c => vert(c, 0, mat))); if (both) m.tri(...[t[0], t[2], t[1]].map(c => vert(c, 1, mat))); } }
}
const X = c => c.p[0], Y = c => c.p[1], Z = c => c.p[2];
const line = (g, w = .003) => [c => g(c) - w, c => -w - g(c)]; // a gap of width 2w along g = 0

// ---- lower body ----
const ZS = [-1.82, -1.4375, -.95, -.3, .4, .95, 1.4375, 1.72];
const BELT = curve([
  [-2.363, 1.043], [-2.35, 1.043], [-2.264, 1.002], [-2.13, .972], [-1.98, .974], [-1.82, .978], [-1.44, .985], [-.95, .967], [-.3, .938], [.4, .915],
  [.95, .9], [1.3, .89], [1.44, .875], [1.607, .838], [1.72, .806], [1.86, .742], [1.975, .688], [2.06, .664], [2.13, .67], [2.17, .68],
]);
const CTR = curve([
  [-2.363, 1.043], [-2.35, 1.043], [-2.27, 1.075], [-2.16, 1.097], [-2.03, 1.123], [-1.9, 1.128], [-1.4, 1.12], [.8, 1.0], [1.08, .936], [1.2, .927],
    [1.44, .908],
  [1.7, .857], [1.85, .808], [1.95, .77], [2.05, .731], [2.12, .703], [2.17, .68],
]);
// one feature line: rear end [x, y, z] x 5, flank [x, y] at ZS, front end x 5
const feat = (rear, side, front) => cr([...rear, ...side.map(([x, y], i) => [x, y, ZS[i]]), ...front], 1);
const ROWS = [
  [
    [[0, .205, -2.3], [.38, .205, -2.255], [.62, .205, -2.17], [.73, .215, -2.07], [.775, .22, -1.95]],
    [[.81, .205], [.83, .175], [.82, .17], [.815, .17], [.815, .17], [.82, .17], [.83, .165], [.83, .175]],
    [[.795, .2, 1.865], [.735, .2, 1.965], [.61, .195, 2.06], [.365, .188, 2.165], [0, .186, 2.215]],
  ],
  [
    [[0, .31, -2.375], [.4, .31, -2.322], [.64, .31, -2.222], [.768, .315, -2.085], [.814, .315, -1.965]],
    [[.86, .305], [.9, .27], [.872, .25], [.866, .245], [.868, .245], [.876, .25], [.9, .26], [.882, .25]],
    [[.845, .24, 1.88], [.78, .235, 1.99], [.645, .23, 2.09], [.385, .225, 2.2], [0, .225, 2.262]],
  ],
  [
    [[0, .43, -2.402], [.4, .43, -2.345], [.64, .43, -2.245], [.78, .43, -2.1], [.835, .43, -1.975]],
    [[.896, .43], [.921, .43], [.892, .41], [.886, .4], [.888, .4], [.897, .41], [.921, .43], [.903, .42]],
    [[.862, .415, 1.885], [.797, .41, 2.0], [.65, .405, 2.1], [.385, .4, 2.21], [0, .4, 2.268]],
  ],
  [
    [[0, .57, -2.4155], [.4, .57, -2.358], [.64, .57, -2.255], [.782, .57, -2.105], [.84, .575, -1.98]],
    [[.902, .59], [.9245, .6], [.908, .59], [.904, .585], [.905, .585], [.91, .59], [.9245, .6], [.906, .57]],
    [[.865, .55, 1.885], [.8, .53, 1.998], [.65, .515, 2.1], [.385, .565, 2.212], [0, .58, 2.2785]],
  ],
  [
    [[0, .69, -2.36], [.395, .69, -2.318], [.625, .695, -2.225], [.765, .705, -2.095], [.828, .72, -1.97]],
    [[.892, .74], [.92, .755], [.912, .745], [.91, .735], [.91, .73], [.911, .725], [.917, .735], [.89, .69]],
    [[.837, .655, 1.86], [.773, .635, 1.98], [.632, .6, 2.082], [.37, .611, 2.195], [0, .621, 2.262]],
  ],
  [
    [[0, .845, -2.325], [.385, .84, -2.297], [.605, .835, -2.215], [.75, .84, -2.085], [.805, .85, -1.96]],
    [[.856, .855], [.872, .857], [.888, .865], [.889, .85], [.889, .84], [.885, .83], [.868, .808], [.838, .762]],
    [[.76, .698, 1.86], [.685, .656, 1.98], [.56, .622, 2.072], [.35, .628, 2.167], [0, .637, 2.235]],
  ],
  [
    [[0, .862, -2.358], [.36, .862, -2.33], [.605, .87, -2.23], [.745, .875, -2.092], [.798, .885, -1.963]],
    [[.827, .9], [.838, .912], [.858, .905], [.871, .885], [.871, .873], [.866, .86], [.843, .842], [.817, .778]],
    [[.744, .71, 1.86], [.671, .665, 1.978], [.549, .632, 2.068], [.343, .638, 2.154], [0, .648, 2.216]],
  ],
  [
    [[0, 0, -2.363], [.38, 0, -2.35], [.6, 0, -2.264], [.7, 0, -2.13], [.752, 0, -1.98]],
    [[.763, 0], [.785, 0], [.808, 0], [.825, 0], [.825, 0], [.818, 0], [.795, 0], [.77, 0]],
    [[.71, 0, 1.86], [.64, 0, 1.975], [.525, 0, 2.06], [.325, 0, 2.13], [0, 0, 2.17]],
  ],
].map(r => feat(...r)); { const e = ROWS[7]; e.forEach(p => { p[1] = BELT(p[2]); if (p[2] < -1.9) p[2] += .012 * sat((-1.9 - p[2]) / .3); });
  ROWS.splice(7, 0, e.map((p, i) => { const f = ROWS[6][i], h = p[1] - .021;
    return [mix(p[0], f[0], .42), h, p[2] < -1.9 ? p[2] - .013 * sat((-1.9 - p[2]) / .3) : mix(p[2], f[2], .42)]; })); }
const STEP = [5, 4, 5, 5, 4, 4, 5, 5, 4, 4, 5, 5, 4, 4, 5, 5, 4, 5], fine = (p, n, whole) => { const s = 60, all = cr(whole ? [mir(p[1]), ...p,
  mir(p.at(-2))] : p, s), q = whole ? all.slice(s, -s) : all, o = []; for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k < n[i];
  k++) o.push(q[Math.round((i + k / n[i]) * s)]); o.push(q.at(-1)); return o; };
const LINES = ROWS.map(r => fine(r, STEP, true)), VS = [2, 3, 3, 4, 4, 1, 3, 2], C = LINES[0].map((_, i) => fine(LINES.map(l => l[i]), VS)); // C[column][level]
const deck = (x, z, xe) => BELT(z) + (CTR(z) - BELT(z)) * (1 - sat(x / xe) ** 2.3);
const sideAt = (z, y) => { let best = 0; for (let i = 0; i + 1 < C.length; i++) for (let j = 0; j + 1 < C[i].length; j++) for (const [a, b, c] of [[C[i][j], C[i][j + 1], C[i + 1][j + 1]], [C[i][j], C[i + 1][j + 1], C[i + 1][j]]]) { const d = (b[2] - a[2]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[2] - a[2]); if (Math.abs(d) < 1e-9) continue; const u = ((z - a[2]) * (c[1] - a[1]) - (y - a[1]) * (c[2] - a[2])) / d, v = ((b[2] - a[2]) * (y - a[1]) - (b[1] - a[1]) * (z - a[2])) / d; if (u > -1e-6 && v > -1e-6 && u + v < 1.000001) best = Math.max(best, a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0])); } return best; };

/** place of the tail at x across and y up */
const backAt = (x, y) => {
  let best = 0;
  for (let i = 0; i < 12; i++) for (let j = 0; j + 1 < C[i].length; j++) for (const [a, b, c] of [[C[i][j], C[i][j + 1], C[i + 1][j + 1]],
    [C[i][j], C[i + 1][j + 1], C[i + 1][j]]]) {
    const d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / d, v = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / d;
    if (u > -1e-6 && v > -1e-6 && u + v < 1.000001) best = Math.min(best, a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]));
  }
  return best;
};

// ---- cabin ----
const FOOT = cr([[0, -2.05], [.33, -2.02], [.54, -1.97], [.655, -1.86], [.715, -1.63], [.764, -1.3], [.79, -.9], [.8, -.3], [.8, .3], [.792, .62],
  [.742, .86], [.6, .985], [.35, 1.08], [0, 1.125]], 5);
const footX = z => { for (let i = 0; i + 1 < FOOT.length; i++) if (z >= FOOT[i][1] && z <= FOOT[i + 1][1]) return mix(FOOT[i][0], FOOT[i + 1][0], (z - FOOT[i][1]) / (FOOT[i + 1][1] - FOOT[i][1])); return 0; };
const edgeX = z => { const l = C.map(c => c.at(-1)); for (let i = 0; i + 1 < l.length; i++) if (z >= l[i][2] && z <= l[i + 1][2]) return mix(l[i][0], l[i + 1][0], (z - l[i][2]) / (l[i + 1][2] - l[i][2])); return .5; };
const RX = curve([[-1.96, .56], [-1.75, .565], [-1.4, .572], [-1, .58], [-.5, .59], [-.1, .598], [.2, .624], [.45, .662], [.65, .7], [.86, .742]]), RY = curve([[-1.96, 1.068], [-1.7, 1.17], [-1.5, 1.243], [-1.32, 1.3], [-1.125, 1.343], [-.88, 1.374], [-.64, 1.388], [-.4, 1.386], [-.2, 1.374], [0, 1.346], [.18, 1.286], [.42, 1.186], [.66, 1.063], [.86, .925]]);
const TOP = curve([[-2.05, 1.121], [-1.9, 1.184], [-1.71, 1.246], [-1.43, 1.332], [-1.18, 1.382], [-.93, 1.416], [-.68, 1.436], [-.42, 1.443], [-.2, 1.433],
  [-.05, 1.413], [.18, 1.366], [.43, 1.283], [.68, 1.186], [.936, 1.061], [1.125, .929]]);
// lower and upper edge of the side windows, front edge of the front door
const wLow = curve([[-1.64, 1.2], [-1.585, 1.169], [-1.48, 1.118], [-1.38, 1.075], [-1.3, 1.052], [-1.15, 1.034], [-.875, 1.012], [-.395, .98], [-.066, .96], [.41, .932], [.82, .915]]), wTop = curve([[-1.64, 1.143], [-1.585, 1.171], [-1.49, 1.212], [-1.32, 1.268], [-1.125, 1.31], [-.88, 1.339], [-.64, 1.352], [-.4, 1.35], [-.2, 1.339], [0, 1.312], [.176, 1.25], [.42, 1.148], [.66, 1.026], [.82, .922]]);
const doorFront = curve([[.2, .875], [.5, .89], [.78, .897], [.95, .84]]);

export function body() {
  const m = new Mesh(), s = new Skin(), v = (p, a) => ({ p, a });
  const front = c => 1 - Z(c), rear = c => Z(c) + 1; // half spaces: z > 1, z < -1
  const arch = c => { const d = Math.abs(Math.abs(Z(c)) - AXLE); return (Y(c) > R ? Math.hypot(d, Y(c) - R) : d) - ARCH; };
  // lamps: w runs round the corner, from the inner end
  const hw = c => X(c) - .48 + 2.175 - Z(c), hTop = curve([[.06, .657], [.125, .682], [.189, .7], [.316, .728], [.448, .76], [.572, .795], [.712, .823],
    [.82, .837]]), hBot = curve([[.06, .65], [.1, .637], [.165, .626], [.247, .624], [.353, .638], [.491, .662], [.62, .692], [.693, .74], [.763, .785],
    [.82, .835]]);
  const tw = c => X(c) - .37 + Z(c) + 2.345, tTop = curve([[.03, .858], [.06, .888], [.09, .913], [.13, .934], [.2, .952], [.3, .962],
    [.9, .967]]), tBot = curve([[.03, .846], [.1, .836], [.22, .82], [.5, .815], [.62, .824], [.76, .89], [.9, .966]]);
  const doorBack = curve([[.29, -.78], [.32, -.81], [.384, -.908], [.585, -1.098], [.845, -1.287], [.97, -1.35], [1.03, -1.32]]);
  const fogIn = .56, fogTop = x => .43 + (x - fogIn) * .09, fogBot = x => .427 - .013 * smooth(0, .08, x - fogIn);
  const slot = (g, h) => [c => g(c) - h, c => -h - g(c)], handle = (z, y) => ({ f: [...slot(c => Z(c) - z, .108), ...slot(c => Y(c) - y, .0115), c => .7 - X(c)], m: MAT.black, in: [{ f: [...slot(c => Z(c) - z, .104), ...slot(c => Y(c) - y, .0082)], m: MAT.alloy }] });
  const flank = [
    { f: [arch, c => .6 - X(c)], m: null },
    { f: [front, c => .06 - hw(c), c => hw(c) - .81, c => Y(c) - hTop(hw(c)), c => hBot(hw(c)) - Y(c)], m: MAT.dark,
      in: [{ f: [c => Y(c) - hTop(hw(c)) + .005, c => hBot(hw(c)) + .005 - Y(c)], m: DARKLENS, in: [
      { f: [c => hBot(hw(c)) + .012 - Y(c), c => Y(c) - hBot(hw(c)) - .03, c => .1 - hw(c), c => hw(c) - .6], m: MAT.drl },
      { f: [c => hTop(hw(c)) - .058 * smooth(.28, .5, hw(c)) - Y(c), c => Y(c) - hTop(hw(c)) + .013, c => .32 - hw(c), c => hw(c) - .76], m: MAT.head },
      { f: [c => hBot(hw(c)) + .036 - Y(c), c => Y(c) - hBot(hw(c)) - .05, c => .42 - hw(c), c => hw(c) - .6], m: MAT.amber }] }] },
    // tail lamp: a C of light, open towards the middle; dark glass inside it and round the corner
    { f: [rear, c => .03 - tw(c), c => tw(c) - .9, c => Y(c) - tTop(tw(c)), c => tBot(tw(c)) - Y(c)], m: MAT.dark, in: [
      { f: line(c => X(c) - .585 + 10 * (Z(c) > -2.1), .003), m: MAT.dark },
      { f: [c => tw(c) - .64, c => Y(c) - tTop(tw(c)) + .006, c => tBot(tw(c)) + .006 - Y(c)], m: MAT.tail, in: [
        { f: [c => tw(c) - .57, c => Y(c) - tTop(tw(c)) + .034, c => tBot(tw(c)) + .036 * (X(c) > .585) - Y(c)], m: SMOKE, in: [
          { f: [c => .3 - tw(c), c => tw(c) - .54, ...slot(c => Y(c) - .893, .017)], m: MAT.brake },
          { f: [c => .13 - tw(c), c => X(c) - .57, ...slot(c => Y(c) - .905, .009)], m: MAT.amber },
          { f: [c => .13 - tw(c), c => X(c) - .57, ...slot(c => Y(c) - .872, .014)], m: MAT.reverse }] }] },
      { f: [c => .68 - tw(c), c => tw(c) - .83, c => Y(c) - .952, c => tBot(tw(c)) + .022 - Y(c)], m: REDGLASS }] },
    // front: slim pointed intake above the lip, fog lamps with a dark air slot at the corners
    { f: [front, c => Y(c) - .336, c => .268 - Y(c), c => X(c) - .43 - (.336 - Y(c)) * 1.1], m: MAT.dark, in: [
      { f: [c => X(c) - .37, c => Y(c) - .327, c => .277 - Y(c)], m: MAT.dark, in: [.303, .06, .15, .24, .33].map((q,
        i) => ({ f: line(c => (i ? X(c) : Y(c)) - q, .0025), m: MAT.grey })) }] },
    { f: [front, c => 1.955 - Z(c), c => fogIn - X(c), c => Y(c) - fogTop(X(c)), c => fogBot(X(c)) - Y(c)], m: MAT.dark, in: [
      { f: [c => fogIn + .02 - X(c), c => Y(c) - fogTop(X(c)) + .005, c => fogBot(X(c)) + .005 - Y(c)], m: MAT.lens }] },
    { f: [front, c => .737 + (Y(c) - .28) * .45 - X(c), c => X(c) - .765 - (Y(c) - .28) * .45, c => Y(c) - .425, c => .275 - Y(c)], m: MAT.dark },
    { f: [c => Y(c) - (Z(c) > 1.8 ? .205 : .19)], m: MAT.black },
    { f: [rear, c => Z(c) + 2.2, c => X(c) - .4, c => Y(c) - .862, c => .846 - Y(c)], m: MAT.dark }, // the shadow under the edge above the plate
    { f: [rear, c => Z(c) + 2, c => X(c) - .7, c => Y(c) - .322 + .06 * sat((X(c) - .6) / .1)], m: MAT.black },
    { f: [rear, c => .45 - X(c), c => X(c) - .7, c => Y(c) - .424 + .012 * sat((X(c) - .6) / .1), c => .422 - .026 * sat((X(c) - .45) / .1) - Y(c),
      c => Z(c) + 2], m: MAT.dark, in: [{ f: [c => Y(c) - .421 + .012 * sat((X(c) - .6) / .1), c => .456 - X(c), c => X(c) - .694], m: [MAT.tail[0],
      [.25, .012, .01], [0, 0]] }] },
    handle(-.085, .85), handle(-1.094, .89),
    { f: [front, c => Z(c) - 1.11, c => .95 - Z(c), c => Y(c) - .748, c => .69 + Math.max(0, (Z(c) - 1.0) * .45) + Math.max(0, (1.0 - Z(c)) * .95) - Y(c)], m: MAT.dark, in: [{ f: [c => .736 - Y(c)], m: MAT.alloy }] }, // side camera
    { f: [...line(c => Z(c) - doorFront(Y(c))), c => .265 - Y(c), c => .5 - X(c)], m: MAT.dark },
    { f: [...line(c => Z(c) + .257 + (Y(c) - .288) * .047), c => .28 - Y(c), c => .5 - X(c)], m: MAT.dark },
    { f: [...line(c => (Z(c) - doorBack(Y(c))) * .8), c => .29 - Y(c), c => .5 - X(c)], m: MAT.dark },
    { f: [...line(c => Y(c) - .28 + .012 * smooth(-.2, .8, Z(c))), c => Z(c) - .877, c => -.79 - Z(c)], m: MAT.dark },
    { f: [...line(c => Y(c) - .6 + (Z(c) + 1.78) * .15), rear, c => Z(c) + 1.75, c => -2.075 - Z(c), c => .574 - X(c)], m: MAT.dark }, // rear bumper to wing
    { f: [...line(c => Z(c) + 2.075), c => .644 - Y(c), c => Y(c) - .85], m: MAT.dark },
    // boot lid
    { f: [...line(c => ((X(c) / .585) ** 5 + (Math.max(0, .9 - Y(c)) / .262) ** 5) ** .2 * .4 - .4), rear, c => Z(c) + 2.1, c => Y(c) - .85], m: MAT.dark },
    { f: [...line(c => Y(c) - .69), front, c => 1.68 - Z(c), c => .7 - X(c), c => Z(c) - 1.9], m: MAT.dark },
  ];
  flank.push({ f: [...line(c => Y(c) - .661 - .01 * (X(c) / .39) ** 4), front, c => X(c) - .39, c => 2 - Z(c)], m: MAT.dark }); // front edge of the bonnet
  const J = C[0].length;
  for (let i = 0; i + 1 < C.length; i++) for (let j = 0; j + 1 < J; j++) s.quad(v(C[i][j]), v(C[i][j + 1]), v(C[i + 1][j + 1]), v(C[i + 1][j]), flank, PAINT);
  // bonnet and boot; left out below the cabin
  const T = 8, top = (i, k) => { const e = C[i].at(-1), x = e[0] * (1 - (k / T) ** 1.3); return v([x, deck(x, e[2], e[0] || 1) + e[1] - BELT(e[2]), e[2]]); };
  const back = new Skin(); for (let i = 0; i + 1 < C.length; i++) { const e = i => C[i].at(-1), q = i => { const p = e(i); return v([Math.max(0, p[0] - .04), p[1] - mix(.006, .036, smooth(-1.6, -2.0, p[2])), p[2] - .03 * Math.sign(p[2]) * smooth(1.8, 2.1, Math.abs(p[2]))]); }, o = i => { const p = e(i); return v([p[0], p[1] - .004, p[2]]); }; back.quad(o(i), q(i), q(i + 1), o(i + 1), [], PAINT); } back.into(m, 50); // backs up the seam between flank and top
  const lidEdge = curve([[.9, .715], [1.2, .71], [1.39, .675], [1.5, .652], [1.6, .618], [1.7, .58], [1.8, .54], [1.9, .497], [2, .447], [2.06, .417],
    [2.11, .39]]);
  const bonnet = c => (X(c) - lidEdge(Z(c))) / Math.hypot(1, (lidEdge(Z(c) + .005) - lidEdge(Z(c) - .005)) / .01);
  const lid = [{ f: [c => X(c) - footX(Z(c)) + .07], m: null }, flank[1], { f: [...line(bonnet), c => .9 - Z(c), c => Z(c) - 2.112], m: MAT.dark },
    { f: [...line(c => X(c) - .575 - .14 * (Z(c) + 2.36)), c => Z(c) + 1.9], m: MAT.dark }];
  for (let i = 0; i + 1 < C.length; i++) for (let k = 0; k < T; k++) s.quad(top(i, k), top(i, k + 1), top(i + 1, k + 1), top(i + 1, k), lid, PAINT);
  s.into(m, 50);

  // cabin: sections across the car from the shoulder over the roof rail to the middle. a[0] = 0..1 up the side, 1..2 across the roof
  const g = new Skin(), SV = [0, .06, .16, .3, .45, .6, .75, .87, .95, 1], TV = [.03, .07, .13, .22, .34, .5, .66, .83, 1];
  const G = FOOT.map(([x, z]) => { const y0 = deck(x, z, edgeX(z)) - .012, w = Math.max(+(z > .861), smooth(-1.86, -1.99, z)), rx = mix(RX(z), x, w), ry = mix(RY(z), y0, z > 0 ? smooth(.76, .86, z) : w), c = Math.max(TOP(z), y0), h = sat((ry - y0) / .3);
    return [...SV.map(t => v([mix(x, rx, t) + .03 * h * Math.sin(Math.PI * t ** 1.9), mix(y0, ry, t), z],
      [t, rx])), ...TV.map(t => v([rx * (1 - t), ry + (c - ry) * (1 - (1 - t) ** 2.2), z], [1 + t, rx]))]; });
  const win = o => [c => c.a[0] - 1, c => Y(c) - wTop(Z(c)) - o, c => wLow(Z(c)) - o - Y(c), c => -1.64 - Z(c), c => Z(c) - .82 - o];
  const inner = c => X(c) - c.a[1] + .045 + .012 * smooth(-.9, -1.6, Z(c)) - .02 * smooth(.6, .86, Z(c)),
    backlight = c => -2.005 - Z(c) + .6 * X(c) ** 2 + 40 * X(c) ** 8;
  const side = [{ f: win(.019), m: MAT.alloy, in: [{ f: win(.007), m: MAT.black, in: [{ f: [...win(0), c => Z(c) + .392 + (Y(c) - .98) * .19], m: MAT.glass, in: [{ f: line(c => Z(c) + 1.215 + (Y(c) - 1.03) * .13, .012), m: MAT.black }] }, { f: [...win(0), c => -.25 - (Y(c) - .98) * .32 - Z(c)], m: MAT.glass }] }] }];
  const over = [{ f: [c => inner(c) - .008, c => backlight(c) - .008], m: MAT.black, in: [{ f: [inner, backlight, c => Z(c) - (1.095 - .36 * X(c) ** 2)], m: MAT.glass, in: [{ f: line(c => Z(c) - .2 + .22 * X(c) ** 2, .006), m: MAT.dark }, { f: line(c => Z(c) + .52, .006), m: MAT.dark }] }] }];
  for (let i = 0; i + 1 < G.length; i++) for (let k = 0; k + 1 < G[i].length; k++) g.quad(G[i][k], G[i][k + 1], G[i + 1][k + 1], G[i + 1][k], k < SV.length - 1 ? side : over, PAINT);
  g.into(m, 60);

  // arches: rolled lip, dark liner
  const a = new Skin(), N = 26, lip = [[.024, -.002], [.014, .005], [.004, .0075], [-.002, .004], [-.004, -.05]];
  for (const z0 of [AXLE, -AXLE]) {
    const foot = z => { const l = C.map(c => c[0]); let i = 0; while (i + 2 < l.length && l[i + 1][2] < z) i++; return mix(l[i][1], l[i + 1][1], sat((z - l[i][2]) / (l[i + 1][2] - l[i][2]))) + .001; }; // lower edge of the body
    const at = (k, [o, d]) => { const t = mix(-.5, Math.PI + .5, k / N), r = ARCH + o, z = z0 + (t < 0 || t > Math.PI ? Math.sign(Math.cos(t)) : Math.cos(t)) * r, y = Math.max(foot(z), R + (t < 0 ? t : t > Math.PI ? Math.PI - t : Math.sin(t)) * r); return v([sideAt(z, y) + d, y, z], []); };
    for (let k = 0; k < N; k++) for (let j = 0; j + 1 < lip.length; j++) a.quad(at(k + 1, lip[j]), at(k, lip[j]), at(k, lip[j + 1]), at(k + 1, lip[j + 1]), [], j < 3 ? PAINT : MAT.dark);
    const L = (k, x) => { const q = at(k, [-.002, 0]).p; return v([x ?? q[0] - .03, q[1], q[2]], []); };
    for (let k = 0; k < N; k++) { a.quad(L(k + 1), L(k), L(k, .5), L(k + 1, .5), [], MAT.dark); a.quad(v([.5, R - .15, z0], []), v([.5, R - .15, z0], []), L(k + 1, .5), L(k, .5), [], MAT.dark); }
  }
  // mirrors: a drop-shaped pod on a short foot
  { const c0 = [.934, .992, .625], sz = [.096, .058, .085], U = 18, V = 10, drop = (w, s) => mix(-.057 + .012 * Math.max(0, s), .06 - .075 * Math.max(0,
    (s + .3) / 1.3) ** 2, (w + 1) / 2), pw = (q, e) => Math.sign(q) * Math.abs(q) ** e, pt = (i, j) => { const t = i / U * 2 * Math.PI,
    b = (j / V - .5) * Math.PI, cb = pw(Math.cos(b), .6), f = Math.sin(t);
    return v([c0[0] + sz[0] * cb * pw(Math.cos(t), .6) * (f > 0 ? 1 - .15 * f : 1), c0[1] + drop(pw(Math.sin(b), .7), cb * pw(Math.cos(t), .6)),
    c0[2] + Math.max(-.035, sz[2] * cb * f)], []); };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) a.quad(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), [], PAINT);
    const q = (s, t) => v([c0[0] + s * .066, c0[1] + drop(t * .72, s), c0[2] - .0362], []); a.quad(q(1, -1), q(-1, -1), q(-1, 1), q(1, 1), [], MAT.chrome);
    const F = [[.72, .905, .6], [.72, .905, .71], [.9, .955, .69], [.9, .955, .62]], up = p => v([p[0], p[1] + .028, p[2]], []), lo = p => v(p, []); a.quad(up(F[0]), up(F[1]), up(F[2]), up(F[3]), [], MAT.black); a.quad(lo(F[1]), lo(F[0]), lo(F[3]), lo(F[2]), [], MAT.black); a.quad(lo(F[2]), up(F[2]), up(F[1]), lo(F[1]), [], MAT.black); a.quad(lo(F[0]), up(F[0]), up(F[3]), lo(F[3]), [], MAT.black); }
  // floor, seen only from very low
  for (let i = 0; i + 1 < C.length; i++) { const p = C[i][0], q = C[i + 1][0], f = (o, k) => v([o[0] * k, o[1], o[2]], []); for (const [k, l] of [[0, .6], [.6, 1]]) a.quad(f(p, k), f(p, l), f(q, l), f(q, k), [{ f: [arch, c => .5 - X(c)], m: null }], MAT.dark); }
  a.into(m, 45);
  box(m, [-.64, .1685, -2.1], [1.28, .2, 4.05], MAT.dark);
  plate(m, 'model3', [0, .415, FRONT + .005], 1); plate(m, 'model3', [0, .768, -2.362], -1, .022);
  // emblems: on the slope of the bonnet, and in the middle of the boot lid
  const nose = z => CTR(z), slope = Math.atan(-(nose(2.157) - nose(2.097)) / .06);
  emblem(m, (u, v, h) => {
    const z = 2.127 - v * Math.cos(slope);
    return [u, nose(z) + h * Math.cos(slope), z + h * Math.sin(slope)];
  }, 'tesla', .083);
  emblem(m, (u, v, h) => [-u, .931 + v, backAt(Math.abs(u), .931 + v) - h], 'tesla', .083);
  // wipers in the gutter below the windscreen
  for (const [x0, x1] of [[.05, .6], [-.52, .03]]) { const on = x => { const z = 1.09 - .33 * x * x, x9 = Math.abs(x), rx = footX(z); return [x, mix(deck(rx, z, edgeX(z)), TOP(z), 1 - sat(x9 / rx) ** 2.2) + .012, z]; }; for (let k = 0; k < 6; k++) m.tube(on(mix(x0, x1, k / 6)), on(mix(x0, x1, (k + 1) / 6)), k ? .006 : 0, k < 5 ? .006 : 0, 5, MAT.black[1], MAT.black[0], [0, 0]); }
  return m;
}

export function wheel() { // 235/45 R18 under a flat dark cover with five slots
  const t = new Mesh(), rim = .232, L = (p, n, [mat, col, e]) => t.lathe([0, 0, 0], p, n, col, mat, e);
  L([[.2, -.1], [.27, -.1175], [.305, -.112], [.326, -.1], [R, -.08], [R, -.04], [R - .006, -.037], [R - .006, -.031], [R, -.028], [R, .028], [R - .006, .031], [R - .006, .037], [R, .04], [R, .08], [.326, .1], [.305, .112], [.27, .1175], [.243, .112], [rim, .1]], 44, MAT.tyre);
  L([[rim, .1], [rim - .002, .106], [rim - .009, .107], [.2185, .092]], 60, MAT.alloy); L([[.2185, .092], [.2185, .02]], 60, MAT.dark); L([[rim, .02], [0, .02]], 30, MAT.dark);
  // the cover: five broad blades, each with a curved slot beside it and a sunk darker flank
  const s = new Skin(), P = 80, rs = [0, .03, .034, .06, .09, .12, .15, .18, .205, .2185], W = 2 * Math.PI / 5;
  const ph = (q, r) => { const d = q + 2.6 * (r - .13) + .31; return d - Math.round(d / W) * W; }; // angle from the slot, which leans with the radius
  const sunk = (d, r) => .016 * smooth(.034, .1, r) * (1 - smooth(.17, .212, r)) * (d < 0 ? 1 - smooth(.1, .42, -d) : 1 - smooth(.12, .2, d));
  const at = (i, k) => { const r = rs[k], q = i / P * 2 * Math.PI - 2.6 * (r - .13); return { p: [Math.cos(q) * r, .103 + .012 * (1 - (r / .22) ** 2) - .008 * smooth(.2, .2185, r) - sunk(ph(q, r), r), -Math.sin(q) * r], a: [] }; };
  const COVER = [MAT.grey[0], [.1, .103, .11], [0, 0]], FLANK = [MAT.grey[0], [.035, .036, .039], [0, 0]], ang = c => Math.atan2(-c.p[2], c.p[0]), rad = c => Math.hypot(c.p[0], c.p[2]), off = c => ph(ang(c), rad(c));
  const reg = [{ f: [c => .034 - rad(c), c => Math.abs(rad(c) - .034) - .0012], m: MAT.dark }, { f: [c => .078 - rad(c), c => rad(c) - .198, c => Math.abs(off(c)) * rad(c) - .025 * Math.sin(Math.PI * sat((rad(c) - .078) / .12) ** 1.3) ** .7], m: null }, { f: [c => .045 - rad(c), c => rad(c) - .204, off, c => -off(c) * rad(c) - .034 * Math.sin(Math.PI * sat((rad(c) - .045) / .159)) ** .6], m: FLANK }];
  for (let i = 0; i < P; i++) for (let k = 0; k + 1 < rs.length; k++) s.quad(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), reg, COVER);
  s.into(t, 40, false);
  L([[0, -.1], [.2, -.1]], 44, MAT.dark);
  return wheelFrom(t);
}

// ---- front doors ----
// No frame round the glass: above the belt the door is only a pane with a black edge, and it shuts against the black strip on the pillar.
const doorRear = y => y < .965 ? -.257 - (y - .288) * .047 : -.289 - (y - .965) * .3, GAP = .0055, HIP = [.38, .5, .12];
const topAt = z => wTop(z) + GAP, BLACK = MAT.black, SILL = [-.29, 0, .41, .795].map(z => [z, wLow(z) + .004]), sill = z => { const k = z < 0 ? 0 : z < .41 ? 1 : 2, [a, b] = [SILL[k], SILL[k + 1]]; return mix(a[1], b[1], (z - a[0]) / (b[0] - a[0])); }, INSIDE = [M.RUBBER, [.1, .098, .092], [0, 0]];
export const DOORS = {
  outline: [...[.268, .5, .7, .82, .9].map(y => [doorFront(y), y]), [.842, .9135], [.826, topAt(.82)], ...[.6, .38, .2, .06, -.1, -.25, -.4].map(z => [z, topAt(z)]), ...[.986, .974, .965, .957, .949, .935, .9, .85, .28].map(y => [doorRear(y), y])],
  window: [...[.795, .6, .38, .2, .06, -.1, -.25, -.396].map(z => [z, topAt(z) - .0015]), [doorRear(.986) + .0015, .986], ...SILL],
  mirror: { z: [.5, .8], y: [.9, 1.12], x: .86 }, also: f => f.every(v => v[11] === BLACK[0] && v[2] > .59 && v[2] < .72 && v[1] > .9 && (Math.abs(Math.abs(v[0]) - .72) < 1e-4 || Math.abs(Math.abs(v[0]) - .9) < 1e-4)), // the foot of the mirror
  min: y => y < .9 ? .7 : .45, hinge: [.87, .84], paint: PAINT,
  cabin: { floor: .262, roof: 1.36, dash: .66, back: -1.05, half: .775, top: .53, belt: .86, front: 1.3, gap: .006, lining: INSIDE, line: f => f.every(v => Math.abs(v[3]) < 1e-6 && Math.abs(v[0]) > .45 && v[1] > .855) || f.every(v => v[4] > .99 && Math.abs(v[0]) > .7) ? false /* the frame of the pane, and the strip that backs the seam */ : f[0][11] === M.RUBBER ? f.every(v => v[1] > .86 && (v[2] < .7 || Math.abs(v[0]) > .62 || v[4] > .3)) /* not the wipers */ : f.some(v => v[1] > .86) /* flat walls below that, see more */, seat: [HIP[0], HIP[1] - .08, HIP[2] + .06], wheel: [HIP[0], .86, .5] },
  more({ open, left, right, skinX, quad }) {
    const paint = (m, i, [mat, col, e]) => m.v.splice(i + 8, 6, ...col, mat, ...e);
    // the edge of the pane and the seal round it are black; the pane is thin and the seal shallow
    for (const m of [left, right, open]) for (let i = 0; i < m.v.length; i += 14) { const [x, y, z, nx] = m.v.slice(i, i + 4), X = Math.abs(x), flat = Math.abs(nx) < 1e-6, move = X => { m.v[i] = Math.sign(x) * X; };
      if (m !== open && z > .59 && z < .72 && y < .94 && Math.abs(X - .72) < 1e-4) { move(.77); m.v[i + 1] += .0139; m.v[i + 2] = mix(z, .655, .1); continue; } // foot of the mirror: only just into the door
      if (m === open && z < -.2 && z > -.3 && y > .86 && y < sill(z) + .003 && Math.abs(nx) < 1e-6 && m.v[i + 11] === M.PAINT) { const o = skinX(z, y) - mix(.11, .014, smooth(.86, .97, y)); if (o > X) move(o); continue; } // the pillar gets thinner towards the belt
      if (z < -.45 || X < .45 || X > .84 || (m === open && z > .8 ? z > .89 || y < .845 : z > .83 || y < sill(z) + .003)) continue; const edge = flat && m.v[i + 11] === M.PAINT; if (edge && y > sill(z) + .003) paint(m, i, BLACK); if (m === open ? edge : z < .8) { const o = skinX(z, y) - .014; if (o > X) move(o); } }
    // the ledge below the pane
    const ledge = k => { const z = mix(-.288, .8, k / 18), y = sill(z); return [z, y + .011, skinX(z, y + .012) - .004, skinX(z, y - .004) - .073]; };
    for (let k = 0; k < 18; k++) { const a = ledge(k), b = ledge(k + 1);
      quad(left, right, [[a[3], a[1], a[0]], [b[3], b[1], b[0]], [b[2], b[1], b[0]], [a[2], a[1], a[0]]], BLACK); quad(left, right, [[a[3], a[1] - .016, a[0]], [b[3], b[1] - .016, b[0]], [b[3], b[1], b[0]], [a[3], a[1], a[0]]], BLACK); }
    { const [z, y, a, b] = ledge(0); quad(left, right, [[b, y - .03, z], [b, y, z], [a, y, z], [a, y - .03, z]], BLACK); }
    // the lining sits a little inside the shell: keep its edge out of the doorway
    for (let i = 0; i < open.v.length; i += 14) { const [x, y, z, nx] = open.v.slice(i, i + 4); if (nx * x > -.05 || Math.abs(x) < .55 || z < doorRear(y) - .003 || z > .87) continue; if (y > topAt(z) - .009 && y < topAt(z) + .001) open.v[i + 1] = topAt(z) + .001; }
    // the shelf from the dashboard to the windscreen
    quad(open, open, [[0, .858, .9], [0, .858, 1.3], [.8, .858, 1.3], [.8, .858, .9]], BLACK); quad(open, open, [[.8, .85, 1.29], [0, .85, 1.29], [0, .9, 1.29], [.8, .882, 1.29]], BLACK);
    // plain walls beside the bench and beside the feet
    { const x = .775, B = doorRear(.262) - .002, T = doorRear(.895) - .002, t = [M.RUBBER, [.03, .031, .034], [0, 0]], two = l => { quad(open, open, l, t); quad(open, open, l.map(p => [p[0] + .004, p[1], p[2]]).reverse(), t); };
      two([[x, .262, -1.04], [x, .262, B], [x, .895, T], [x, .895, -1.04]]); two([[x, .262, .872], [x, .262, .965], [x, .858, .965], [x, .858, .872]]); quad(open, open, [[x, .895, -1.04], [x, .895, T], [.85, .895, T], [.85, .895, -1.04]], t); }
    // behind the bench, close to the shell all round
    { const Z = -1.04, wide = y => { let w = 0; for (let k = 0; k < open.i.length; k += 3) { const t = [0, 1, 2].map(j => open.v.slice(open.i[k + j] * 14, open.i[k + j] * 14 + 3)), c = []; for (let j = 0; j < 3; j++) { const p = t[j], q = t[(j + 1) % 3]; if (p[2] < Z !== q[2] < Z) c.push(mixv(p, q, (Z - p[2]) / (q[2] - p[2]))); } if (c.length === 2 && Math.min(c[0][1], c[1][1]) <= y && Math.max(c[0][1], c[1][1]) >= y && c[0][1] !== c[1][1]) w = Math.max(w, mix(c[0][0], c[1][0], (y - c[0][1]) / (c[1][1] - c[0][1]))); } return w - .004; };
      const rows = [.9, .925, .95, 1.0, 1.06, 1.12, 1.18, 1.24, 1.3, 1.335, 1.355, 1.37, 1.385].map(y => [wide(y), y]); quad(open, open, [[0, .27], [.8, .27], [.8, .87], ...rows, [0, 1.39]].map(([x, y]) => [x, y, Z]), [M.RUBBER, [.05, .05, .054], [0, 0]]); }
    // the hub of the wheel, and its rim closed where the pieces meet
    { const [x, y, z] = DOORS.cabin.wheel, b = .019; box(open, [x - .065, y - .045, z - .025], [.13, .085, .04], BLACK); for (let k = 0; k < 20; k++) { const a = k * Math.PI / 10; box(open, [x + Math.cos(a) * .185 - b / 2, y + Math.sin(a) * .172 - b / 2, z + Math.sin(a) * .0703 - b / 2], [b, b, b], [M.RUBBER, [.03, .031, .034], [0, 0]]); } }
    // a flat dashboard with one light strip, the screen upright in the middle of it, the bench in the back
    box(open, [-.76, .765, .645], [1.52, .095, .32], BLACK); box(open, [-.74, .775, .638], [1.48, .035, .012], [M.RUBBER, [.2, .19, .175], [0, 0]]);
    box(open, [-.03, .8, .63], [.06, .1, .05], BLACK); box(open, [-.185, .84, .6], [.37, .235, .018], BLACK); box(open, [-.175, .85, .597], [.35, .215, .004], [M.TGLASS, [.035, .045, .06], [0, 0]]);
    box(open, [-.68, .27, -1.05], [1.36, .2, .5], [M.RUBBER, [.05, .05, .054], [0, 0]]);
  },
};
export const doors = () => clearCabin(openDoors(body(), DOORS), DOORS.cabin, { seat: [.5, -.86], shelf: .88, end: -1.7, roof: [1.27, .35, -.95] });
