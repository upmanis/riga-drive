// Model 3 in traffic (2017 to 2023 shape), without badges.
// The body is a net of feature lines running from the middle of the tail to the middle of the nose. Everything drawn on it (arches, lamps, windows, gaps)
// is cut out of that one surface with exact edges, so nothing lies on top of anything else and nothing can flicker.
import { MAT, Mesh, add, box, cr, cross, curve, hex, mir, mix, mixv, norm, plate, sat, smooth, sub, wheelFrom } from './kit.mjs';
const AXLE = 1.4375, FRONT = 2.2785, REAR = 2.4155, R = .335, ARCH = .366;
export const SPEC = { id: 'model3', name: 'Model 3', length: 4.694, width: 1.849, height: 1.443, front: FRONT, rear: REAR, axle: AXLE, track: 1.58, wheelR: R, mass: 1750 };
const PAINT = MAT.paint(hex('#4b4f55')), REDGLASS = [MAT.tail[0], [.1, .006, .007], [0, 0]], DARKLENS = [MAT.lens[0], [.045, .048, .053], [0, 0]];

// ---- cutting surfaces ----
// A corner is { p: place, n: normal, a: [extra numbers that are interpolated along] }. A region is { f: [functions, all < 0 inside], m: material, null = leave open, in: regions inside it }.
const between = (a, b, f) => { if (a.p.join() > b.p.join()) return between(b, a, f); const at = t => ({ p: mixv(a.p, b.p, t), n: mixv(a.n, b.n, t), a: mixv(a.a, b.a, t) }), s = f(a) < 0; let lo = 0, hi = 1; for (let k = 0; k < 22; k++) { const t = (lo + hi) / 2; if (f(at(t)) < 0 === s) lo = t; else hi = t; } return at((lo + hi) / 2); };
const cut = (poly, f) => { const v = poly.map(f), i = [], o = []; if (v.every(q => q < 0)) return [poly, null]; if (v.every(q => q >= 0)) return [null, poly]; poly.forEach((a, k) => { const j = (k + 1) % poly.length; (v[k] < 0 ? i : o).push(a); if (v[k] < 0 !== v[j] < 0) { const q = between(a, poly[j], f); i.push(q); o.push(q); } }); return [i, o]; };
const area = (a, b, c) => Math.hypot(...cross(sub(b.p, a.p), sub(c.p, a.p)));
class Skin {
  constructor() { this.t = []; this.out = []; }
  quad(a, b, c, d, regions, mat) { for (const t of [[a, b, c], [a, c, d]]) { const n = cross(sub(t[1].p, t[0].p), sub(t[2].p, t[0].p)); if (Math.hypot(...n) > 1e-8) this.t.push({ c: t, n, regions, mat }); } }
  smooth(deg) { const key = p => p.map(v => Math.round(v * 5e3)).join(), map = new Map(), lim = Math.cos(deg * Math.PI / 180); for (const t of this.t) { t.u = norm(t.n); for (const c of t.c) { const k = key(c.p); map.has(k) ? map.get(k).push(t) : map.set(k, [t]); } }
    for (const t of this.t) t.c = t.c.map(c => { let n = [0, 0, 0]; for (const o of map.get(key(c.p))) if (o.u[0] * t.u[0] + o.u[1] * t.u[1] + o.u[2] * t.u[2] > lim) n = add(n, o.n); if (this.sym && Math.abs(c.p[0]) < 1e-4) n[0] = 0; return { p: c.p, n: norm(n), a: c.a ?? [] }; }); }
  emit(poly, regions, mat) { for (const r of regions ?? []) { let rest = [], q = poly; for (const f of r.f) { if (!q) break; const [i, o] = cut(q, f); if (o) rest.push(o); q = i; } if (q && r.m) this.emit(q, r.in, r.m); if (!rest.length) return; if (q) { for (const o of rest) this.emit(o, regions.slice(regions.indexOf(r) + 1), mat); return; } } if (mat) this.out.push([poly, mat]); }
  into(m, deg, both = true) { this.sym = both; this.smooth(deg); for (const t of this.t) this.emit(t.c, t.regions, t.mat); const seen = new Map(), vert = (c, g, [mat, col, e]) => { const c0 = both && Math.abs(c.p[0]) < 1e-6 ? [-.0006, c.p[1], c.p[2]] : c.p, p = g ? mir(c0) : c0, n = norm(g ? mir(c.n) : c.n), k = p.map(v => Math.round(v * 1e5)).join() + n.map(v => Math.round(v * 80)).join() + mat + col + e; let i = seen.get(k); if (i === undefined) seen.set(k, i = m.vert(p, n, [p[2], p[1]], col, mat, e)); return i; };
    for (const [q, mat] of this.out) for (let k = 1; k + 1 < q.length; k++) { const t = [q[0], q[k], q[k + 1]]; if (area(...t) < 2e-8) continue; m.tri(...t.map(c => vert(c, 0, mat))); if (both) m.tri(...[t[0], t[2], t[1]].map(c => vert(c, 1, mat))); } }
}
const X = c => c.p[0], Y = c => c.p[1], Z = c => c.p[2];
const line = (g, w = .003) => [c => g(c) - w, c => -w - g(c)]; // a gap of width 2w along g = 0

// ---- lower body ----
const ZS = [-1.82, -1.4375, -.95, -.3, .4, .95, 1.4375, 1.72];
const BELT = curve([[-2.375, 1.09], [-2.28, 1.068], [-2.14, 1.046], [-1.98, 1.03], [-1.44, 1.0], [-.95, .967], [-.3, .938], [.4, .915], [.95, .895], [1.44, .878], [1.72, .845], [1.86, .818], [1.965, .793], [2.065, .766], [2.165, .738]]);
const CTR = curve([[-2.375, 1.09], [-2.27, 1.09], [-2.12, 1.098], [-1.9, 1.115], [-1.4, 1.12], [.8, 1.0], [1.08, .967], [1.2, .952], [1.5, .91], [1.8, .855], [2.05, .787], [2.165, .738]]);
// one feature line: rear end [x, y, z] x 5, flank [x, y] at ZS, front end x 5
const feat = (rear, side, front) => cr([...rear, ...side.map(([x, y], i) => [x, y, ZS[i]]), ...front], 1);
const ROWS = [
  [[[0, .2, -2.27], [.38, .2, -2.26], [.62, .195, -2.21], [.755, .19, -2.13], [.80, .185, -2.0]], [[.82, .18], [.83, .175], [.82, .17], [.815, .17], [.815, .17], [.82, .17], [.83, .17], [.82, .175]], [[.785, .18, 1.94], [.72, .18, 2.05], [.6, .175, 2.125], [.36, .17, 2.172], [0, .17, 2.185]]],
  [[[0, .32, -2.385], [.4, .32, -2.374], [.67, .315, -2.312], [.81, .305, -2.2], [.866, .295, -2.04]], [[.89, .285], [.9, .27], [.872, .25], [.866, .245], [.868, .245], [.876, .25], [.9, .265], [.885, .275]], [[.852, .28, 1.96], [.785, .28, 2.09], [.645, .275, 2.185], [.38, .27, 2.24], [0, .27, 2.255]]],
  [[[0, .5, -2.4155], [.4, .5, -2.403], [.68, .495, -2.336], [.822, .485, -2.215], [.88, .47, -2.05]], [[.908, .46], [.921, .44], [.892, .41], [.886, .4], [.888, .4], [.897, .41], [.921, .44], [.905, .45]], [[.868, .46, 1.955], [.803, .46, 2.09], [.655, .455, 2.2], [.38, .45, 2.262], [0, .45, 2.2785]]],
  [[[0, .67, -2.402], [.4, .67, -2.388], [.675, .665, -2.318], [.815, .655, -2.195], [.878, .645, -2.03]], [[.91, .635], [.9245, .62], [.908, .6], [.904, .59], [.905, .59], [.91, .595], [.9245, .605], [.902, .6]], [[.86, .59, 1.935], [.79, .58, 2.065], [.64, .57, 2.18], [.37, .565, 2.25], [0, .56, 2.268]]],
  [[[0, .81, -2.374], [.4, .81, -2.36], [.665, .805, -2.286], [.796, .8, -2.158], [.86, .795, -2.0]], [[.897, .785], [.914, .77], [.912, .75], [.91, .735], [.91, .73], [.911, .725], [.913, .72], [.885, .7]], [[.838, .68, 1.915], [.765, .66, 2.035], [.622, .643, 2.146], [.36, .633, 2.22], [0, .628, 2.24]]],
  [[[0, .95, -2.362], [.39, .95, -2.348], [.635, .943, -2.268], [.758, .935, -2.144], [.822, .925, -1.985]], [[.863, .91], [.884, .89], [.888, .87], [.889, .85], [.889, .84], [.887, .83], [.876, .805], [.848, .765]], [[.803, .755, 1.892], [.735, .733, 2.004], [.6, .713, 2.114], [.35, .698, 2.192], [0, .692, 2.213]]],
  [[[0, 0, -2.375], [.38, 0, -2.36], [.6, 0, -2.276], [.7, 0, -2.14], [.752, 0, -1.985]], [[.79, 0], [.815, 0], [.823, 0], [.825, 0], [.825, 0], [.818, 0], [.795, 0], [.772, 0]], [[.745, 0, 1.86], [.68, 0, 1.965], [.57, 0, 2.065], [.34, 0, 2.144], [0, 0, 2.165]]],
].map(r => feat(...r)); { const e = ROWS[6]; e.forEach(p => { p[1] = BELT(p[2]); if (p[2] < -1.9) p[2] += .012 * sat((-1.9 - p[2]) / .3); });
  ROWS.splice(6, 0, e.map((p, i) => { const f = ROWS[5][i], h = p[1] - .021; return [mix(p[0], f[0], .42), h, p[2] < -1.9 ? p[2] - .013 * sat((-1.9 - p[2]) / .3) : mix(p[2], f[2], .42)]; })); }
const STEP = [3, 4, 5, 5, 4, 4, 5, 5, 4, 4, 5, 5, 4, 4, 5, 5, 4, 3], fine = (p, n) => { const s = 60, q = cr(p, s), o = []; for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k < n[i]; k++) o.push(q[Math.round((i + k / n[i]) * s)]); o.push(q.at(-1)); return o; };
const LINES = ROWS.map(r => fine(r, STEP)), VS = [2, 3, 3, 4, 4, 3, 2], C = LINES[0].map((_, i) => fine(LINES.map(l => l[i]), VS)); // C[column][level]
const deck = (x, z, xe) => BELT(z) + (CTR(z) - BELT(z)) * (1 - sat(x / xe) ** 2.3);
const sideAt = (z, y) => { let best = 0; for (let i = 0; i + 1 < C.length; i++) for (let j = 0; j + 1 < C[i].length; j++) for (const [a, b, c] of [[C[i][j], C[i][j + 1], C[i + 1][j + 1]], [C[i][j], C[i + 1][j + 1], C[i + 1][j]]]) { const d = (b[2] - a[2]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[2] - a[2]); if (Math.abs(d) < 1e-9) continue; const u = ((z - a[2]) * (c[1] - a[1]) - (y - a[1]) * (c[2] - a[2])) / d, v = ((b[2] - a[2]) * (y - a[1]) - (b[1] - a[1]) * (z - a[2])) / d; if (u > -1e-6 && v > -1e-6 && u + v < 1.000001) best = Math.max(best, a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0])); } return best; };

// ---- cabin ----
const FOOT = cr([[0, -1.985], [.33, -1.97], [.53, -1.925], [.635, -1.82], [.705, -1.6], [.762, -1.3], [.795, -.9], [.808, -.3], [.806, .3], [.792, .62], [.742, .86], [.6, .985], [.35, 1.075], [0, 1.11]], 5);
const footX = z => { for (let i = 0; i + 1 < FOOT.length; i++) if (z >= FOOT[i][1] && z <= FOOT[i + 1][1]) return mix(FOOT[i][0], FOOT[i + 1][0], (z - FOOT[i][1]) / (FOOT[i + 1][1] - FOOT[i][1])); return 0; };
const edgeX = z => { const l = C.map(c => c.at(-1)); for (let i = 0; i + 1 < l.length; i++) if (z >= l[i][2] && z <= l[i + 1][2]) return mix(l[i][0], l[i + 1][0], (z - l[i][2]) / (l[i + 1][2] - l[i][2])); return .5; };
const RX = curve([[-1.93, .535], [-1.75, .553], [-1.4, .567], [-1, .58], [-.5, .59], [-.1, .592], [.2, .604], [.45, .642], [.65, .686], [.86, .742]]), RY = curve([[-1.93, 1.045], [-1.7, 1.128], [-1.4, 1.218], [-1.0, 1.312], [-.6, 1.372], [-.25, 1.39], [0, 1.379], [.2, 1.335], [.45, 1.217], [.65, 1.085], [.86, .915]]);
const TOP = curve([[-1.985, 1.098], [-1.6, 1.215], [-1.3, 1.297], [-.9, 1.383], [-.5, 1.433], [-.2, 1.443], [.02, 1.43], [.25, 1.378], [.5, 1.287], [.8, 1.142], [1.11, .966]]);

export function body() {
  const m = new Mesh(), s = new Skin(), v = (p, a) => ({ p, a });
  const front = c => 1 - Z(c), rear = c => Z(c) + 1; // half spaces: z > 1, z < -1
  const arch = c => { const d = Math.abs(Math.abs(Z(c)) - AXLE); return (Y(c) > R ? Math.hypot(d, Y(c) - R) : d) - ARCH; };
  // lamps: w runs round the corner, from the inner end
  const hw = c => X(c) - .48 + 2.175 - Z(c), hTop = curve([[0, .678], [.2, .732], [.42, .784], [.62, .823], [.8, .852]]), hBot = curve([[0, .652], [.07, .626], [.22, .61], [.42, .632], [.6, .7], [.72, .78], [.8, .846]]);
  const ball = (w, y, r) => c => Math.hypot((hw(c) - w) * .8, Y(c) - y) - r;
  const tw = c => X(c) - .37 + Z(c) + 2.345, tTop = curve([[0, .925], [.3, .958], [.6, .974], [.8, .978], [.96, .965]]), tBot = curve([[0, .885], [.12, .83], [.4, .797], [.66, .8], [.8, .845], [.96, .955]]);
  const doorBack = curve([[.2, -.98], [.45, -1.0], [.6, -1.045], [.75, -1.12], [.9, -1.2], [1, -1.24]]), doorFront = curve([[.2, .9], [.5, .93], [.75, .925], [.95, .87]]);
  const slot = (g, h) => [c => g(c) - h, c => -h - g(c)], handle = (z, y) => ({ f: [...slot(c => Z(c) - z, .108), ...slot(c => Y(c) - y, .0115), c => .7 - X(c)], m: MAT.black, in: [{ f: [...slot(c => Z(c) - z, .104), ...slot(c => Y(c) - y, .0082)], m: MAT.grey }] });
  const flank = [
    { f: [arch, c => .6 - X(c)], m: null },
    { f: [front, c => -hw(c), c => hw(c) - .8, c => Y(c) - hTop(hw(c)), c => hBot(hw(c)) - Y(c)], m: DARKLENS, in: [
      { f: [c => hBot(hw(c)) + .013 - Y(c) > 0 ? -1 : 1, c => .06 - hw(c)], m: MAT.drl },
      { f: [ball(.235, .666, .028)], m: MAT.head }, { f: [ball(.38, .7, .032)], m: MAT.head }, { f: [c => .5 - hw(c), c => hw(c) - .72, c => Y(c) - hBot(hw(c)) - .036], m: MAT.amber }] },
    { f: [rear, c => -tw(c), c => tw(c) - .96, c => Y(c) - tTop(tw(c)), c => tBot(tw(c)) - Y(c)], m: MAT.tail, in: [
      { f: line(c => X(c) - .575 + 10 * (Z(c) > -2.1), .004), m: MAT.dark },
      { f: [c => tw(c) - .13], m: REDGLASS },
      { f: [c => Y(c) - tTop(tw(c)) + .026, c => tBot(tw(c)) + .026 - Y(c), c => tw(c) - .74], m: REDGLASS, in: [{ f: [c => .6 - tw(c)], m: MAT.brake }, { f: [c => tw(c) - .205, c => Y(c) - .886], m: MAT.reverse }, { f: [c => .235 - tw(c), c => tw(c) - .4, c => .875 - Y(c), c => Y(c) - .9], m: MAT.amber }] }] },
    // front: slim intake below, dark pockets with the fog lamps at the corners
    { f: [front, c => Y(c) - .292, c => .2 - Y(c), c => X(c) - .56 - (Y(c) - .2) * .6], m: MAT.dark },
    { f: [front, c => .635 - X(c), c => .335 - Y(c), c => Y(c) - .335 - (X(c) - .625) * .75, c => 1.99 - Z(c)], m: MAT.dark, in: [{ f: [c => .69 - X(c), c => X(c) - .775, c => .35 - Y(c), c => Y(c) - .366], m: MAT.drl }] },
    { f: [c => Y(c) - .2], m: MAT.black },
    { f: [rear, c => Z(c) + 1.9, c => Y(c) - .31 - .03 * sat((X(c) - .5) / .3)], m: MAT.black },
    { f: [rear, c => .6 - X(c), c => X(c) - .76, ...slot(c => Y(c) - .43, .012), c => Z(c) + 2], m: REDGLASS },
    handle(-.075, .79), handle(-.985, .812),
    { f: [...line(c => Z(c) - doorFront(Y(c))), c => .235 - Y(c), c => .5 - X(c)], m: MAT.dark },
    { f: [...line(c => Z(c) + .235), c => .235 - Y(c), c => .5 - X(c)], m: MAT.dark },
    { f: [...line(c => Z(c) - doorBack(Y(c))), c => .235 - Y(c), c => .5 - X(c)], m: MAT.dark },
    { f: [...line(c => Y(c) - .235), c => Z(c) - .9, c => -.98 - Z(c)], m: MAT.dark },
    { f: [...line(c => Y(c) - .66 - (Z(c) + 1.8) * .1), rear, c => Z(c) + 1.72, c => .574 - X(c)], m: MAT.dark }, // rear bumper to wing
    { f: [...line(c => Y(c) - .655), rear, c => Z(c) + 2, c => X(c) - .578], m: MAT.dark }, // foot of the boot lid
    { f: [...line(c => X(c) - .575), c => Z(c) + 2.1, c => .655 - Y(c)], m: MAT.dark },
    { f: [...line(c => Y(c) - .71 + (1.92 - Z(c)) * .3), front, c => 1.68 - Z(c), c => .7 - X(c), c => Z(c) - 1.95], m: MAT.dark },
  ];
  const J = C[0].length;
  for (let i = 0; i + 1 < C.length; i++) for (let j = 0; j + 1 < J; j++) s.quad(v(C[i][j]), v(C[i][j + 1]), v(C[i + 1][j + 1]), v(C[i + 1][j]), flank, PAINT);
  // bonnet and boot; left out below the cabin
  const T = 8, top = (i, k) => { const e = C[i].at(-1), x = e[0] * (1 - (k / T) ** 1.3); return v([x, deck(x, e[2], e[0] || 1), e[2]]); };
  const back = new Skin(); for (let i = 0; i + 1 < C.length; i++) { const e = i => C[i].at(-1), q = i => { const p = e(i); return v([Math.max(0, p[0] - .04), p[1] - mix(.002, .034, smooth(-1.6, -2.0, p[2])), p[2] - .03 * Math.sign(p[2]) * smooth(1.8, 2.1, Math.abs(p[2]))]); }, o = i => { const p = e(i); return v([p[0], p[1] - .001, p[2]]); }; back.quad(o(i), q(i), q(i + 1), o(i + 1), [], PAINT); } back.into(m, 50); // backs up the seam between flank and top
  const bonnet = c => (((X(c) + 1e-4) / .76) ** 2.6 + (Math.max(0, Z(c) - 1) / 1.14) ** 2.6) ** (1 / 2.6) * .9 - .9;
  const lid = [{ f: [c => X(c) - footX(Z(c)) + .05], m: null }, flank[1], { f: [...line(bonnet), c => .9 - Z(c)], m: MAT.dark }, { f: [...line(c => X(c) - .575 - .14 * (Z(c) + 2.36)), c => Z(c) + 1.9], m: MAT.dark }];
  for (let i = 0; i + 1 < C.length; i++) for (let k = 0; k < T; k++) s.quad(top(i, k), top(i, k + 1), top(i + 1, k + 1), top(i + 1, k), lid, PAINT);
  s.into(m, 50);

  // cabin: sections across the car from the shoulder over the roof rail to the middle. a[0] = 0..1 up the side, 1..2 across the roof
  const g = new Skin(), SV = [0, .06, .16, .3, .45, .6, .75, .87, .95, 1], TV = [.03, .07, .13, .22, .34, .5, .66, .83, 1];
  const G = FOOT.map(([x, z]) => { const y0 = deck(x, z, edgeX(z)) - .012, w = Math.max(+(z > .861), smooth(-1.86, -1.95, z)), rx = mix(RX(z), x, w), ry = mix(RY(z), y0, z > 0 ? smooth(.76, .86, z) : w), c = Math.max(TOP(z), y0), h = sat((ry - y0) / .3);
    return [...SV.map(t => v([mix(x, rx, t) + .03 * h * Math.sin(Math.PI * t ** .9), mix(y0, ry, t), z], [t, rx])), ...TV.map(t => v([rx * (1 - t), ry + (c - ry) * (1 - (1 - t) ** 2.2), z], [1 + t, rx]))]; });
  const wLow = curve([[-1.5, 1.045], [-1.2, 1.018], [-.9, .998], [-.3, .966], [.4, .944], [.85, .925]]), wTop = curve([[-1.47, 1.062], [-1.4, 1.108], [-1.25, 1.175], [-1.0, 1.258], [-.6, 1.332], [-.25, 1.352], [0, 1.34], [.2, 1.294], [.45, 1.18], [.7, 1.032], [.84, .94]]);
  const win = o => [c => c.a[0] - 1, c => Y(c) - wTop(Z(c)) - o, c => wLow(Z(c)) - o - Y(c), c => -1.455 - o - Z(c), c => Z(c) - .84 - o];
  const inner = c => X(c) - c.a[1] + .045 + .012 * smooth(-.9, -1.6, Z(c)) - .02 * smooth(.6, .86, Z(c));
  const side = [{ f: win(.014), m: MAT.black, in: [{ f: [...win(0), c => Z(c) + .27], m: MAT.glass, in: [{ f: line(c => Z(c) + 1.09 - (Y(c) - 1) * .12, .012), m: MAT.black }] }, { f: [...win(0), c => -.19 - Z(c)], m: MAT.glass, in: [{ f: line(c => Z(c) - .6, .011), m: MAT.black }] }] }];
  const over = [{ f: [c => inner(c) - .008], m: MAT.black, in: [{ f: [inner, c => Z(c) - (1.085 - .36 * X(c) ** 2)], m: MAT.glass, in: [{ f: line(c => Z(c) - .29 + .22 * X(c) ** 2, .006), m: MAT.dark }, { f: line(c => Z(c) + .47, .006), m: MAT.dark }] }] }];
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
  { const c0 = [.955, .985, .64], sz = [.092, .062, .085], U = 18, V = 10, pw = (q, e) => Math.sign(q) * Math.abs(q) ** e, pt = (i, j) => { const t = i / U * 2 * Math.PI, b = (j / V - .5) * Math.PI, cb = pw(Math.cos(b), .6), f = Math.sin(t); return v([c0[0] + sz[0] * cb * pw(Math.cos(t), .6) * (f > 0 ? 1 - .15 * f : 1), c0[1] + sz[1] * pw(Math.sin(b), .7) + .012 * Math.cos(t) * cb, c0[2] + Math.max(-.035, sz[2] * cb * f)], []); };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) a.quad(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), [], PAINT);
    const q = (s, t) => v([c0[0] + s * .066, c0[1] + t * .04 + s * .01, c0[2] - .0362], []); a.quad(q(1, -1), q(-1, -1), q(-1, 1), q(1, 1), [], MAT.chrome);
    const F = [[.72, .905, .6], [.72, .905, .71], [.9, .955, .69], [.9, .955, .62]], up = p => v([p[0], p[1] + .028, p[2]], []), lo = p => v(p, []); a.quad(up(F[0]), up(F[1]), up(F[2]), up(F[3]), [], MAT.black); a.quad(lo(F[1]), lo(F[0]), lo(F[3]), lo(F[2]), [], MAT.black); a.quad(lo(F[2]), up(F[2]), up(F[1]), lo(F[1]), [], MAT.black); a.quad(lo(F[0]), up(F[0]), up(F[3]), lo(F[3]), [], MAT.black); }
  // floor, seen only from very low
  for (let i = 0; i + 1 < C.length; i++) { const p = C[i][0], q = C[i + 1][0], f = (o, k) => v([o[0] * k, o[1], o[2]], []); for (const [k, l] of [[0, .6], [.6, 1]]) a.quad(f(p, k), f(p, l), f(q, l), f(q, k), [{ f: [arch, c => .5 - X(c)], m: null }], MAT.dark); }
  a.into(m, 45);
  box(m, [-.64, .1685, -2.1], [1.28, .2, 4.17], MAT.dark);
  plate(m, 'model3', [0, .425, FRONT + .004], 1, .002); plate(m, 'model3', [0, .765, -2.4], -1, .02);
  // wipers in the gutter below the windscreen
  for (const [x0, x1] of [[.05, .6], [-.52, .03]]) { const on = x => { const z = 1.075 - .33 * x * x, x9 = Math.abs(x), rx = footX(z); return [x, mix(deck(rx, z, edgeX(z)), TOP(z), 1 - sat(x9 / rx) ** 2.2) + .012, z]; }; for (let k = 0; k < 6; k++) m.tube(on(mix(x0, x1, k / 6)), on(mix(x0, x1, (k + 1) / 6)), k ? .006 : 0, k < 5 ? .006 : 0, 5, MAT.black[1], MAT.black[0], [0, 0]); }
  return m;
}

export function wheel() { // 235/45 R18 under a flat dark cover with ten slots at its edge
  const t = new Mesh(), rim = .232, L = (p, n, [mat, col, e]) => t.lathe([0, 0, 0], p, n, col, mat, e);
  L([[.2, -.1], [.27, -.1175], [.305, -.112], [.326, -.1], [R, -.08], [R, -.04], [R - .006, -.037], [R - .006, -.031], [R, -.028], [R, .028], [R - .006, .031], [R - .006, .037], [R, .04], [R, .08], [.326, .1], [.305, .112], [.27, .1175], [.243, .112], [rim, .1]], 44, MAT.tyre);
  L([[rim, .1], [rim - .002, .106], [rim - .009, .107], [.2185, .092]], 60, MAT.alloy); L([[.2185, .092], [.2185, .02]], 60, MAT.dark); L([[rim, .02], [0, .02]], 30, MAT.dark);
  const s = new Skin(), P = 60, rs = [0, .03, .036, .06, .1, .14, .175, .2, .2185], hy = r => .101 + .012 * (1 - (r / .22) ** 2) - .01 * smooth(.2, .2185, r), at = (i, k) => { const q = i / P * 2 * Math.PI, r = rs[k], f = Math.cos(q * 5) * .5 + .5; return { p: [Math.cos(q) * r, hy(r) - .012 * f * smooth(.05, .16, r), -Math.sin(q) * r], a: [] }; };
  const COVER = [MAT.grey[0], [.085, .088, .094], [0, 0]], ang = c => Math.atan2(-c.p[2], c.p[0]), rad = c => Math.hypot(c.p[0], c.p[2]), slot = c => { const q = ang(c), w = 2 * Math.PI / 10, d = q - Math.round(q / w) * w; return d; };
  const reg = [{ f: [c => .128 - rad(c), c => rad(c) - .207, c => Math.abs(slot(c)) * rad(c) - .006 - .17 * (rad(c) - .128)], m: null }];
  for (let i = 0; i < P; i++) for (let k = 0; k + 1 < rs.length; k++) s.quad(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), reg, COVER);
  s.into(t, 40, false);
  L([[0, -.1], [.2, -.1]], 44, MAT.dark);
  return wheelFrom(t);
}
