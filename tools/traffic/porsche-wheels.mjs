// Wheels, tyres and brakes of the Porsche 911 Turbo S (992.2), sizes from Porsche's technical data:
// front 255/35 ZR 20 on 9.5 J x 20 ET 44, rear 325/30 ZR 21 on 12 J x 21 ET 63, centre locks; ceramic discs of 420 and 410 mm, yellow callipers.
// Five arms that each part into a pair of parallel spokes, and a branch from each of these: twenty ends at the rim.
import { M, MAT, Mesh, Soup, curve, wheelFrom } from './kit.mjs';
import { SHOWN, letters } from './badges.mjs';
const INCH = .0254, TAU = Math.PI * 2;
/** width of the tyre, radius of rim and tyre, height of the wheel face over the middle of the tyre from hub to rim, radius of the disc */
export const FRONT = { wide: .255, rim: 10 * INCH, r: 10 * INCH + .255 * .35, face: [[.05, .08], [.12, .088], [.18, .098], [.25, .114]], disc: .21, in: 0 };
/** The rear wheels lean in by 1.8 degrees on the real car. Here they stand upright, a little further in, so that they stay under the wings as there. */
export const REAR = {
  wide: .325, rim: 10.5 * INCH, r: 10.5 * INCH + .325 * .3, face: [[.05, .078], [.12, .09], [.18, .112], [.262, .147]], disc: .205, in: .016,
};
const RIM = [M.CHROME, [.2, .188, .17], [0, 0]], EDGE = [M.CHROME, [.34, .325, .3], [0, 0]], WELL = [M.METAL, [.035, .035, .036], [0, 0]],
  CERAMIC = [M.METAL, [.15, .152, .158], [0, 0]], BELL = [M.METAL, [.16, .16, .165], [0, 0]], STEEL = [M.CHROME, [.3, .3, .31], [0, 0]],
  YELLOW = [M.METAL, [.62, .38, .008], [0, 0]], INK = [M.RUBBER, [.012, .012, .013], [0, 0]];

function wheelOf({ wide, rim, r: R, face, disc, in: inward }) {
  const t = new Mesh(), h = wide / 2, L = (p, n, [mat, col, e]) => t.lathe([0, -inward, 0], p, n, col, mat, e), wall = R - rim;
  // tyre: beads, bulging walls with the rib that protects the rim, square shoulders, four grooves along it
  const tread = [], flat = h - .026;
  for (const g of [-.62, -.22, .22, .62]) tread.push([R, g * flat - .0055], [R - .007, g * flat], [R, g * flat + .0055]);
  const side = s => [[rim + .006, s * (h - .017)], [rim + .014, s * (h - .003)], [rim + .021, s * (h - .002)], [rim + .025, s * (h - .005)],
    [rim + wall * .5, s * h], [R - .024, s * (h - .006)], [R - .009, s * (h - .015)], [R - .002, s * flat]];
  L([...side(-1), ...tread, ...side(1).reverse()], 44, MAT.tyre);
  const put = (a, r, y) => [Math.cos(a) * r, y - inward, Math.sin(a) * r];
  // cross cuts in the shoulders
  for (const s of [-1, 1]) for (let k = 0; k < 30; k++) {
    const a = k / 30 * TAU;
    const q = [[a, R + .0006, flat * .66], [a + .012, R + .0006, flat * .66], [a + .034, R - .0008, flat * 1.005], [a + .022, R - .0008, flat * 1.005]]
      .map(([b, r, y]) => put(b, r, y * s));
    t.quad(...(s > 0 ? q.reverse() : q), null, MAT.dark[1], MAT.dark[0], MAT.dark[2]);
  }
  // rim
  L([[rim + .015, h - .012], [rim + .015, h - .006], [rim + .011, h - .0035], [rim + .004, h - .006]], 44, EDGE);
  L([[rim + .004, h - .006], [rim - .008, h - .014], [rim - .013, h - .03], [rim - .018, h - .06], [rim - .024, 0], [rim - .024, -h + .02]], 44, RIM);
  // brake: drilled disc and its bell; behind it all is dark
  L([[disc, -.024], [disc, .012], [disc - .003, .015], [.118, .015]], 32, CERAMIC);
  L([[.118, .015], [.112, .03], [.075, .034], [.05, .034]], 20, BELL);
  L([[rim - .024, -.05], [0, -.05]], 16, WELL);
  for (let k = 0; k < 45; k++) {
    const a = (k + (k % 3) * .16) / 45 * TAU, r = [.135, .162, .19][k % 3] * disc / .21, d = .0036;
    const q = [0, 1, 2, 3, 4].map(i => {
      const b = -i / 5 * TAU, p = put(a, r + Math.cos(b) * d, .0156);
      return [p[0] - Math.sin(a) * Math.sin(b) * d, p[1], p[2] + Math.cos(a) * Math.sin(b) * d];
    });
    const n = q.map(p => t.vert(p, [0, 1, 0], [0, 0], MAT.dark[1], MAT.dark[0], MAT.dark[2]));
    for (let i = 1; i < 4; i++) t.tri(n[0], n[i], n[i + 1]);
  }
  // spokes: a path of [radius, sideways] in the direction of its arm, narrower in front than behind
  const high = curve(face), quad = (a, b, c, d) => t.quad(a, b, c, d, null, RIM[1], RIM[0], RIM[2]);
  const bar = (arm, path, w, deep) => {
    const at = ([r, o], s, y) => [Math.cos(arm) * r - Math.sin(arm) * o, y - inward, Math.sin(arm) * r + Math.cos(arm) * o];
    const cut = path.map((p, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = [(a[1] - b[1]) / l, (b[0] - a[0]) / l];
      const y = high(Math.hypot(...p)), W = typeof w === 'function' ? w(i / (path.length - 1)) : w;
      const to = (d, v) => at([p[0] + n[0] * d, p[1] + n[1] * d], 0, y - v);
      return [to(-W * 1.5, deep), to(-W * 1.15, .005), to(-W * .8, 0), to(W * .8, 0), to(W * 1.15, .005), to(W * 1.5, deep)];
    });
    for (let i = 0; i + 1 < cut.length; i++) for (let j = 0; j < 5; j++) quad(cut[i][j], cut[i][j + 1], cut[i + 1][j + 1], cut[i + 1][j]);
  };
  const end = rim - .012, on = a => [Math.cos(a) * end, Math.sin(a) * end];
  const mixed = (p, q, n) => Array.from({ length: n + 1 }, (_, i) => p.map((v, j) => v + (q[j] - v) * i / n));
  for (let k = 0; k < 5; k++) {
    const arm = k / 5 * TAU;
    bar(arm, mixed([.045, 0], [.088, 0], 2), .0215, .034); // the root of the pair, up to where it parts
    for (const s of [1, -1]) {
      const p = on(5.4 / 360 * TAU * s), q = on(24.6 / 360 * TAU * s), fork = [end * .47, .0195 * s];
      bar(arm, [...mixed([.07, .0165 * s], fork, 2).slice(0, -1), ...mixed(fork, p, 2)], u => .0066 - .0012 * u, .028);
      bar(arm, mixed([fork[0] - .008, fork[1]], q, 3), u => .0052 + .0004 * u, .026);
    }
  }
  // hub with the centre lock: collar, toothed nut, cap
  const c = high(.05);
  L([[.062, c - .05], [.06, c - .006], [.055, c + .001], [.045, c + .002]], 22, RIM);
  L([[.045, c + .001], [.044, c + .012], [.041, c + .015], [.031, c + .015], [.03, c + .011]], 22, STEEL);
  L([[.03, c + .011], [.027, c + .017], [.022, c + .02], [0, c + .021]], 18, INK);
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * TAU, q = [[a, .034], [a, .0405], [a + .24, .0405], [a + .24, .034]].map(([b, r]) => put(b, r, c + .0156));
    t.quad(q[3], q[2], q[1], q[0], null, MAT.dark[1], MAT.dark[0], MAT.dark[2]);
  }
  if (SHOWN) { // the shield on the cap
    const s = [[0, -.017], [.009, -.012], [.0125, -.002], [.012, .013], [-.012, .013], [-.0125, -.002], [-.009, -.012]];
    const n = s.map(([u, v]) => t.vert([u, c + .0214 - inward, -v], [0, 1, 0], [0, 0], STEEL[1], STEEL[0], STEEL[2]));
    for (let i = 1; i + 1 < n.length; i++) t.tri(n[0], n[i], n[i + 1]);
  }
  return wheelFrom(t);
}
export const wheel = () => wheelOf(FRONT);
export const backWheel = () => wheelOf(REAR);

/** A calliper for the left side, round the axle at the origin: behind it (way -1) or in front (way 1). Seen from the side it is the same above and below. */
export function calliper(way, { disc, in: inward }, half) {
  const m = new Mesh(), s = new Soup(), a0 = disc - .078, a1 = disc + .017, N = 14, out = .058 - inward;
  const P = (f, r, x) => [x, Math.sin(f) * r, way * Math.cos(f) * r];
  const q = (a, b, c, d) => s.quad(...(way > 0 ? [d, c, b, a] : [a, b, c, d]), YELLOW);
  // [radius, outwards] round the section, open towards the disc where nobody sees it
  const cut = [[a0, -.05 - inward], [a0, out - .016], [a0 + .014, out], [a1 - .026, out], [a1 - .008, out - .012], [a1, out - .03], [a1, -.05 - inward]];
  const at = (k, [r, x]) => {
    const f = (k / N * 2 - 1) * half, e = Math.max(0, Math.abs(f) / half - .8) * 5; // the ends are rounded
    return P(f, r + (r < disc - .03 ? .012 : -.014) * e * e, x - .02 * e * e * (x > 0));
  };
  for (let k = 0; k < N; k++) for (let i = 0; i + 1 < cut.length; i++) q(at(k, cut[i]), at(k, cut[i + 1]), at(k + 1, cut[i + 1]), at(k + 1, cut[i]));
  for (const k of [0, N]) for (let i = 1; i + 2 < cut.length; i++) {
    const f = [at(k, cut[0]), at(k, cut[i]), at(k, cut[i + 1])], g = [at(k, cut[0]), at(k, cut[i + 1]), at(k, cut.at(-1))];
    for (const l of [f, ...(i + 3 === cut.length ? [g] : [])]) s.tri(...((k === 0) === way > 0 ? l : l.reverse()), YELLOW);
  }
  s.into(m, 40);
  if (SHOWN) letters(m, (u, v, h) => P(way * u / (disc - .032), disc - .038 + v, out + h - .001), 'PORSCHE', .014, { wide: .125, bold: .2, mat: INK });
  return m;
}
export const frontCalliper = () => calliper(-1, FRONT, .62);
