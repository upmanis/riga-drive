// Wheels, tyres and brakes of the Ferrari Testarossa (1984 to 1991). Measured from the maker's data: 225/50 VR 16 on 8 J x 16 in front and 255/50 VR 16
// on 10 J x 16 behind, one centre nut. Guessed from photographs: the dish of the face, the widths of the five spokes, the boss and nut, discs of 290 mm.
import { M, MAT, Mesh, Soup, curve, wheelFrom } from './kit.mjs';
const INCH = .0254, TAU = Math.PI * 2, SIDES = 40;
/** width of the tyre, radius of rim and tyre, width of the rim, height of the wheel face over the middle of the tyre from hub to rim, radius of the disc */
export const FRONT = { wide: .225, rim: 8 * INCH, r: .316, j: 8 * INCH, face: [[.05, .068], [.1, .072], [.15, .082], [.2, .098]], disc: .145, in: 0 };
export const REAR = { wide: .255, rim: 8 * INCH, r: .331, j: 10 * INCH, face: [[.05, .08], [.1, .084], [.15, .095], [.2, .112]], disc: .145, in: 0 };
const SILVER = [M.CHROME, [.5, .505, .515], [0, 0]], LIP = [M.CHROME, [.6, .61, .62], [0, 0]], WELL = [M.METAL, [.035, .035, .036], [0, 0]],
  IRON = [M.METAL, [.26, .26, .265], [0, 0]], HAT = [M.METAL, [.09, .09, .095], [0, 0]], NUT = [M.CHROME, [.22, .22, .23], [0, 0]],
  CAP = [M.RUBBER, [.012, .012, .013], [0, 0]], BLACK = [M.METAL, [.025, .025, .027], [0, 0]];

/** Built around y with the outer face up; wheelFrom turns it so that the axle runs along x */
function wheelOf({ wide, rim, r: R, j, face, disc, in: inward }) {
  const t = new Mesh(), s = new Soup(), h = wide / 2, wall = R - rim;
  const L = (p, n, [mat, col, e]) => t.lathe([0, -inward, 0], p, n, col, mat, e);
  const put = (a, r, y) => [Math.cos(a) * r, y - inward, Math.sin(a) * r];
  // the flange of the rim sits at the width of the rim, within the wall of the tyre
  const lip = Math.min(j / 2, h - .008) + .004;
  // tyre: beads inside the flange, tall bulging walls, round shoulders, three grooves along the tread
  const tread = [], flat = h - .022;
  for (const g of [-.5, 0, .5]) tread.push([R, g * flat - .005], [R - .007, g * flat], [R, g * flat + .005]);
  const side = q => [[rim + .006, q * (lip - .014)], [rim + .018, q * (lip - .002)], [rim + wall * .4, q * h], [R - .03, q * (h - .004)],
    [R - .012, q * (h - .014)], [R - .003, q * flat]];
  L([...side(-1), ...tread, ...side(1).reverse()], SIDES, MAT.tyre);
  // cross cuts in the shoulders
  for (const q of [-1, 1]) for (let k = 0; k < 24; k++) {
    const a = k / 24 * TAU;
    const c = [[a, R + .0006, flat * .66], [a + .014, R + .0006, flat * .66], [a + .04, R - .0008, flat * 1.005], [a + .026, R - .0008, flat * 1.005]]
      .map(([b, r, y]) => put(b, r, y * q));
    t.quad(...(q > 0 ? c.reverse() : c), null, MAT.dark[1], MAT.dark[0], MAT.dark[2]);
  }
  // rim: narrow polished lip, then the flat ring of the face that the spokes run onto, and the barrel behind it
  const high = curve(face), ring = high(rim - .03) - .004;
  L([[rim + .012, lip - .004], [rim + .008, lip + .002], [rim, lip + .001], [rim - .006, lip - .005]], SIDES, LIP);
  L([[rim - .006, lip - .005], [rim - .03, ring], [rim - .033, ring - .012], [rim - .033, -(lip - .012)]], SIDES, SILVER);
  // brake: plain disc and its hat; behind it all is dark
  L([[disc, -.022], [disc, .008], [disc - .004, .012], [.09, .012]], 28, IRON);
  L([[.09, .012], [.085, .03], [.062, .036], [.05, .036]], 16, HAT);
  L([[rim - .033, -.045], [0, -.045]], 16, WELL);
  // spokes: five broad flat arms that widen towards the rim; a path of [radius, sideways] in the direction of the arm
  const quad = (a, b, c, d) => t.quad(a, b, c, d, null, SILVER[1], SILVER[0], SILVER[2]);
  const bar = (arm, path, w, deep) => {
    const at = ([r, o], y) => [Math.cos(arm) * r - Math.sin(arm) * o, y - inward, Math.sin(arm) * r + Math.cos(arm) * o];
    const cut = path.map((p, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = [(a[1] - b[1]) / l, (b[0] - a[0]) / l];
      const y = high(Math.hypot(...p)), W = w(i / (path.length - 1));
      const to = (d, v) => at([p[0] + n[0] * d, p[1] + n[1] * d], y - v);
      return [to(-W * 1.5, deep), to(-W * 1.15, .005), to(-W * .8, 0), to(W * .8, 0), to(W * 1.15, .005), to(W * 1.5, deep)];
    });
    for (let i = 0; i + 1 < cut.length; i++) for (let k = 0; k < 5; k++) quad(cut[i][k], cut[i][k + 1], cut[i + 1][k + 1], cut[i + 1][k]);
  };
  const mixed = (p, q, n) => Array.from({ length: n + 1 }, (_, i) => p.map((v, k) => v + (q[k] - v) * i / n));
  for (let k = 0; k < 5; k++) bar(k / 5 * TAU, mixed([.062, 0], [rim - .026, 0], 3), u => .018 + .021 * u, .03);
  // hub: a raised round boss with the single large centre nut, eight-sided, and its cap
  const b = high(.06), top = b + .016;
  L([[.082, b - .03], [.082, b + .006], [.075, b + .014], [.06, top], [.042, top]], 28, SILVER);
  const nut = [[.05, top], [.05, top + .024], [.044, top + .029], [.03, top + .029]];
  for (let k = 0; k < 8; k++) {
    const a = (k + .5) / 8 * TAU, c = (k + 1.5) / 8 * TAU;
    for (let i = 0; i + 1 < nut.length; i++) s.quad(put(a, ...nut[i]), put(a, ...nut[i + 1]), put(c, ...nut[i + 1]), put(c, ...nut[i]), NUT);
  }
  s.into(t, 40);
  L([[.03, top + .029], [.03, top + .034], [.025, top + .039], [.014, top + .042], [0, top + .042]], 16, CAP);
  return wheelFrom(t);
}
export const wheel = () => wheelOf(FRONT);
export const backWheel = () => wheelOf(REAR);

/** A black calliper for the left side, round the axle at the origin: behind it (way -1) or in front (way 1). From the side it is the same above and below. */
export function calliper(way, { disc, in: inward }, half) {
  const m = new Mesh(), s = new Soup(), a0 = disc - .062, a1 = disc + .012, N = 14, out = .05 - inward;
  const P = (f, r, x) => [x, Math.sin(f) * r, way * Math.cos(f) * r];
  const q = (a, b, c, d) => s.quad(...(way > 0 ? [d, c, b, a] : [a, b, c, d]), BLACK);
  // [radius, outwards] round the section, open towards the disc where nobody sees it
  const cut = [[a0, -.05 - inward], [a0, out - .014], [a0 + .012, out], [a1 - .022, out], [a1 - .007, out - .01], [a1, out - .026], [a1, -.05 - inward]];
  const at = (k, [r, x]) => {
    const f = (k / N * 2 - 1) * half, e = Math.max(0, Math.abs(f) / half - .8) * 5; // the ends are rounded
    return P(f, r + (r < disc - .03 ? .01 : -.012) * e * e, x - .018 * e * e * (x > 0));
  };
  for (let k = 0; k < N; k++) for (let i = 0; i + 1 < cut.length; i++) q(at(k, cut[i]), at(k, cut[i + 1]), at(k + 1, cut[i + 1]), at(k + 1, cut[i]));
  for (const k of [0, N]) for (let i = 1; i + 2 < cut.length; i++) {
    const f = [at(k, cut[0]), at(k, cut[i]), at(k, cut[i + 1])], g = [at(k, cut[0]), at(k, cut[i + 1]), at(k, cut.at(-1))];
    for (const l of [f, ...(i + 3 === cut.length ? [g] : [])]) s.tri(...((k === 0) === way > 0 ? l : l.reverse()), BLACK);
  }
  s.into(m, 40);
  return m;
}
export const frontCalliper = () => calliper(-1, FRONT, .62);
