// Wheels, tyres and brakes of the Kairos V12, all our own design: 17 inch rims with six broad flat petals. The gap between two petals is an hourglass
// that opens towards the rim, the edges are machined bright, and a hexagonal nut holds the wheel. Drilled discs of 304 mm, black callipers.
import { M, MAT, Mesh, Soup, curve, wheelFrom } from './kit.mjs';
import { letters } from './badges.mjs';

const TAU = Math.PI * 2, SIDES = 44, RIM_R = .216;
/** width of the tyre, its radius, and the height of the petals over the middle of the tyre from hub to rim: the rear wheel is dished */
export const FRONT = { wide: .235, r: .318, face: [[.05, .074], [.09, .079], [.14, .09], [.2, .1]] };
export const REAR = { wide: .315, r: .336, face: [[.05, .068], [.09, .079], [.14, .104], [.2, .134]] };
const DISC = .152;

const PETAL = [M.METAL, [.4, .405, .415], [0, 0]], EDGE = [M.CHROME, [.62, .625, .64], [0, 0]], POCKET = [M.METAL, [.05, .051, .055], [0, 0]];
const LIP = [M.CHROME, [.5, .505, .52], [0, 0]], BARREL = [M.METAL, [.075, .077, .082], [0, 0]], IRON = [M.METAL, [.25, .25, .255], [0, 0]];
const BELL = [M.METAL, [.06, .061, .064], [0, 0]], NUT = [M.CHROME, [.44, .445, .46], [0, 0]], RIB = [M.RUBBER, [.034, .034, .036], [0, 0]];
const BLACK = [M.METAL, [.016, .016, .018], [0, 0]], WHITE = [M.METAL, [.42, .42, .43], [0, 0]], WELL = MAT.dark;

/** the gap between two petals: [distance from the axle, half its width], wide, narrow, wide */
const GAP = [[.056, .0095], [.08, .0152], [.1, .0158], [.122, .0105], [.142, .0088], [.165, .0112], [.183, .0185], [.1935, .0285], [.199, .0405]];
/** half an outline of a petal: [distance from the axle along its middle, half width]; its end follows the rim */
const HALF = [...GAP.map(([r, g]) => [r, Math.PI / 6 - Math.asin(g / r)]), [.2022, .21], [.203, .1]].map(([r, a]) => [r * Math.cos(a), r * Math.sin(a)]);

/** Built around y with the outer face up; wheelFrom turns it */
function wheelOf({ wide, r: R, face }) {
  const s = new Soup(), rubber = new Soup(), t = new Mesh(), h = wide / 2, high = curve(face), at = (a, r, y) => [Math.cos(a) * r, y, -Math.sin(a) * r];
  const turn = (p, n, mat, s0 = s) => {
    for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k < n; k++) {
      const a = k / n * TAU, b = (k + 1) / n * TAU;
      s0.quad(at(a, ...p[i]), at(b, ...p[i]), at(b, ...p[i + 1]), at(a, ...p[i + 1]), mat);
    }
  };

  // ---- tyre: rib that guards the rim, tall bulging wall, round shoulder, three grooves along the tread ----
  const wall = R - RIM_R, flat = h - .03;
  const side = [[RIM_R + .003, h - .02], [RIM_R + .008, h - .006], [RIM_R + .015, h - .005], [RIM_R + .019, h - .009],
    [RIM_R + wall * .48, h], [R - .032, h - .004], [R - .013, h - .013], [R - .003, flat + .008], [R, flat]];
  const back = [side[0], side[4], side[6], side[8]].map(([r, y]) => [r, -y]);
  const groove = y => [[R, y - .006], [R - .008, y], [R, y + .006]];
  turn([...back, ...groove(-flat * .5), ...groove(0), ...groove(flat * .5), ...[...side].reverse()], SIDES, MAT.tyre, rubber);
  // slanted cuts between the grooves and over the shoulder, each within one side of the tyre
  const flatR = r => r * Math.cos(Math.PI / SIDES);
  for (let k = 0; k < SIDES; k++) for (const e of [1, -1]) {
    const mid = (k + .5) / SIDES * TAU, p = ([y, r, lean], w) => at(mid + lean + w, flatR(r) / Math.cos(lean + w), y * e);
    const cut = k % 2 ? [[flat * .57, R + .0007, -.03], [flat, R + .0007, -.008], [flat + .009, R - .0022, 0], [flat + .017, R - .0125, .004]]
      : [[flat * .09, R + .0007, -.02], [flat * .42, R + .0007, .018]];
    for (let i = 0; i + 1 < cut.length; i++) {
      if (e < 0 && i > 0) continue; // nobody sees the inner shoulder
      const q = [p(cut[i], -.0065), p(cut[i], .0065), p(cut[i + 1], .0065), p(cut[i + 1], -.0065)];
      s.quad(...(e > 0 ? q : q.reverse()), MAT.dark);
    }
  }

  // ---- rim: bright lip, a dark ledge where the petals end, the barrel, and a dark wall behind the brake ----
  const f = high(.2);
  turn([[RIM_R + .007, h - .014], [RIM_R + .007, h - .003], [RIM_R, h - .001]], SIDES, LIP);
  turn([[RIM_R, h - .001], [RIM_R - .008, f + .004], [RIM_R - .0105, f - .004], [RIM_R - .017, f - .006]], SIDES, LIP);
  turn([[RIM_R - .017, f - .006], [RIM_R - .023, f - .032], [RIM_R - .023, -.045]], SIDES, BARREL);
  turn([[.2, -.044], [0, -.044]], 24, WELL);
  turn([[0, -.05], [RIM_R + .008, -.06], [RIM_R + .008, -h + .016]], 24, WELL);

  // ---- brake: two drilled plates with a gap between them, and the bell ----
  turn([[DISC, -.02], [DISC, -.006], [DISC - .008, -.005], [DISC - .008, .003], [DISC, .004], [DISC, .018], [.088, .018]], 30, IRON);
  turn([[.088, .018], [.085, .034], [.04, .036]], 18, BELL);
  for (let k = 0; k < 36; k++) {
    const a = (k + (k % 3) * .22) / 36 * TAU, r = [.101, .12, .139][k % 3], [x, , z] = at(a, r, 0);
    const q = Array.from({ length: 5 }, (_, i) => [x + Math.cos(i / 5 * TAU) * .0038, .0188, z - Math.sin(i / 5 * TAU) * .0038]);
    for (let i = 1; i < 4; i++) s.tri(q[0], q[i], q[i + 1], MAT.dark);
  }

  // ---- petals: a flat face, a machined edge, dark walls down into the pocket ----
  const N = HALF.length, line = [...HALF, ...[...HALF].reverse().map(([u, v]) => [u, -v])]; // round the petal, on both sides of its middle
  const off = line.map((p, i) => { // outwards
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(a[1] - b[1]) / l, (b[0] - a[0]) / l];
  });
  for (let k = 0; k < 6; k++) {
    const arm = (k + .5) / 6 * TAU, put = ([u, v], d, y) =>
      at(arm + Math.atan2(v, u), Math.hypot(u, v), high(u * 1.03) - y - d); // flat across
    const ring = (o, y) => line.map((p, i) => put([p[0] + off[i][0] * o, p[1] + off[i][1] * o], 0, y));
    const rows = [ring(.0045, .034), ring(.001, .005), ring(0, .0036), ring(-.0042, 0)], mats = [POCKET, POCKET, EDGE];
    for (let j = 0; j < 3; j++) for (let i = 0; i + 1 < line.length; i++) s.quad(rows[j][i + 1], rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], mats[j]);
    const top = rows[3], n = line.length - 1;
    for (let i = 0; i + 1 < N; i++) s.quad(top[i], top[n - i], top[n - i - 1], top[i + 1], PETAL);
    // a shallow dark slot along its middle, an hourglass as in the emblem
    const slot = [[.106, .0065], [.135, .0026], [.168, .0102]];
    for (let i = 0; i < 2; i++) {
      const [[u, v], [U, V]] = [slot[i], slot[i + 1]];
      s.quad(put([u, v], 0, -.0016), put([u, -v], 0, -.0016), put([U, -V], 0, -.0016), put([U, V], 0, -.0016), POCKET);
    }
    // two bolts on the ledge between two petals
    for (const o of [-.07, .07]) {
      const [x, , z] = at(arm + TAU / 12 + o, RIM_R - .0135, 0);
      const q = (r, y) => Array.from({ length: 6 }, (_, i) => [x + Math.cos(i / 6 * TAU) * r, y, z - Math.sin(i / 6 * TAU) * r]);
      const [a, b] = [q(.0036, f - .006), q(.0032, f - .001)];
      for (let i = 0; i < 6; i++) s.quad(a[i], a[(i + 1) % 6], b[(i + 1) % 6], b[i], EDGE);
      for (let i = 1; i < 5; i++) s.tri(b[0], b[i], b[i + 1], EDGE);
    }
  }

  // ---- hub: a dark plate, a collar, and the hexagonal nut with a hollow middle ----
  const c = high(.05);
  turn([[.062, c - .034], [.0595, c - .006], [.056, c - .003], [.04, c - .003]], 24, POCKET);
  turn([[.0465, c - .003], [.0455, c + .003], [.0435, c + .004], [.03, c + .004]], 24, NUT);
  const hexagon = (r, y) => Array.from({ length: 6 }, (_, i) => at(i / 6 * TAU, r, y));
  const nut = [hexagon(.0385, c + .003), hexagon(.0385, c + .021), hexagon(.0355, c + .0245), hexagon(.0245, c + .0245), hexagon(.022, c + .013)];
  for (let j = 0; j + 1 < nut.length; j++) for (let i = 0; i < 6; i++) {
    s.quad(nut[j][i], nut[j][(i + 1) % 6], nut[j + 1][(i + 1) % 6], nut[j + 1][i], j === 3 ? POCKET : j === 1 ? EDGE : NUT);
  }
  for (let i = 1; i < 5; i++) s.tri(nut[4][0], nut[4][i], nut[4][i + 1], BLACK);
  s.into(t, 30);
  rubber.into(t, 48);
  for (const [a, b] of [[1, .35], [-1, .35]]) { // the hourglass in the hollow of the nut
    const p = [[-.0105, a * .011], [.0105, a * .011], [.0105 * b * .4, 0], [-.0105 * b * .4, 0]].map(([u, v]) => [u, c + .0134, -v]);
    t.quad(...(a > 0 ? [p[3], p[2], p[1], p[0]] : p), null, WHITE[1], WHITE[0], WHITE[2]);
  }
  // the name on the wall of the tyre, twice, in rubber
  const bulge = curve([[RIM_R + .019, h - .009], [RIM_R + wall * .48, h], [R - .032, h - .004]]), mid = RIM_R + wall * .42;
  for (const a of [Math.PI / 2, -Math.PI / 2]) {
    const on = (u, v, o) => at(a - u / mid, mid + v - .011, bulge(mid + v - .011) + o - .0012);
    letters(t, on, 'KAIROS', .021, { wide: .15, bold: .2, mat: RIB });
  }
  return wheelFrom(t);
}
export const wheel = () => wheelOf(FRONT);
export const backWheel = () => wheelOf(REAR);

/** A black calliper for the left side, round the axle at the origin: behind it (way -1, front wheels) or before it (way 1, rear wheels), the same above and
 *  below. It does not turn with the wheel. */
export function calliper(way, half) {
  const m = new Mesh(), s = new Soup(), N = 12, P = (f, r, x) => [x, Math.sin(f) * r, way * Math.cos(f) * r];
  const quad = (q, mat = BLACK) => s.quad(...(way > 0 ? [...q].reverse() : q), mat);
  // [radius, outwards] round the section, open towards the disc
  const cut = [[.098, -.04], [.098, .034], [.108, .046], [.142, .046], [.158, .038], [.172, .02], [.172, -.04]];
  const at = (k, [r, x]) => {
    const f = (k / N * 2 - 1) * half, e = Math.max(0, Math.abs(f) / half - .72) / .28; // the ends are rounded
    return P(f, r + (r < .13 ? .01 : -.012) * e * e, x - .014 * e * e * (x > 0));
  };
  for (let k = 0; k < N; k++) for (let i = 0; i + 1 < cut.length; i++) quad([at(k, cut[i]), at(k, cut[i + 1]), at(k + 1, cut[i + 1]), at(k + 1, cut[i])]);
  for (const k of [0, N]) for (let i = 1; i + 1 < cut.length; i++) {
    const l = [at(k, cut[0]), at(k, cut[i]), at(k, cut[i + 1])];
    s.tri(...((k === 0) === way > 0 ? l : l.reverse()), BLACK);
  }
  for (const f of [-.72, .72]) { // the bolts that hold its two halves together
    const g = f * half, q = (d, x) => Array.from({ length: 6 }, (_, i) => {
      const p = P(g, .152, x);
      return [p[0], p[1] + Math.sin(i / 6 * TAU) * d, p[2] + way * Math.cos(i / 6 * TAU) * d];
    });
    const [a, b] = [q(.006, .036), q(.0055, .046)];
    for (let i = 0; i < 6; i++) quad([a[i], a[(i + 1) % 6], b[(i + 1) % 6], b[i]], NUT);
    for (let i = 1; i < 5; i++) s.tri(...(way > 0 ? [b[0], b[i + 1], b[i]] : [b[0], b[i], b[i + 1]]), NUT);
  }
  s.into(m, 40);
  letters(m, (u, v, o) => P(way * u / .126, .1185 + v, .0461 + o - .001), 'KAIROS', .013, { wide: .078, bold: .2, mat: WHITE });
  return m;
}
export const frontCalliper = () => calliper(-1, .66);
export const rearCalliper = () => calliper(1, .55);
