// Wheel, tyre, brake disc and brake callipers of the G 63. See gclass.mjs.
// The 22 inch AMG forged wheel in cross-spoke design, 10 J x 22 ET 36, satin black with a polished rim edge, on 295/40 R22 tyres; discs of 400 mm.
// Seven arms leave the hub and part into two branches each; at the rim every branch runs beside one of the next arm.
import { M, MAT, Mesh, Soup, cross, curve, mix, mixv, sub, wheelFrom } from './kit.mjs';
import { WR, DARK } from './gclass-lines.mjs';
import { SHOWN, emblem, flat, letters } from './badges.mjs';

const TAU = Math.PI * 2, SIDES = 48;
const SATIN = [M.METAL, [.034, .035, .037], [0, 0]], POLISHED = [M.CHROME, [.62, .62, .63], [0, 0]], BARREL = [M.METAL, [.022, .023, .025], [0, 0]];
const IRON = [M.METAL, [.3, .3, .3], [0, 0]], BELL = [M.METAL, [.05, .051, .054], [0, 0]], PLAQUE = [M.METAL, [.5, .5, .51], [0, 0]];
const CAP = [M.RUBBER, [.01, .01, .011], [0, 0]], RED = [M.PAINT, [.3, .012, .01], [0, 0]];
/** height of the front of the spokes over the middle of the tyre, by radius: dished towards the hub */
const FACE = curve([[.07, .086], [.09, .088], [.14, .094], [.2, .104], [.25, .113], [.284, .117]]);

/** Built around y with the outer face up; wheelFrom turns it */
export function wheel() {
  const s = new Soup(), t = new Mesh(), at = (a, r, y) => [Math.cos(a) * r, y, -Math.sin(a) * r];
  /** a round part from its profile [radius, height], round the axle or round a place [x, z] */
  const turn = (p, n, mat, [x, z] = [0, 0]) => {
    for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k < n; k++) {
      const a = k / n * TAU, b = (k + 1) / n * TAU, q = (c, j) => { const v = at(c, ...p[j]); return [v[0] + x, v[1], v[2] + z]; };
      s.quad(q(a, i), q(b, i), q(b, i + 1), q(a, i + 1), mat);
    }
  };

  // ---- tyre: rib that guards the rim, bulging wall with a raised band, round shoulders, three grooves along the tread ----
  const wall = [[.2965, .125], [.302, .14], [.31, .1455], [.314, .1415], [.34, .1475], [.364, .142], [.383, .131], [.393, .118], [WR, .098]];
  const inner = [[.2965, -.125], [.312, -.1455], [.352, -.146], [.385, -.13], [WR, -.098]];
  const groove = y => [[WR, y - .007], [WR - .009, y], [WR, y + .007]];
  turn([...inner, ...groove(-.045), ...groove(0), ...groove(.045), ...[...wall].reverse()], SIDES, MAT.tyre);
  // cuts across the shoulders, each within one side of the tyre
  const flatR = r => r * Math.cos(Math.PI / SIDES);
  for (let k = 0; k < SIDES * 2; k++) for (const e of k % 4 ? [1] : [1, -1]) {
    const mid = (k + .5) / SIDES / 2 * TAU, o = k % 2 ? .0327 : -.0327; // two cuts on every side, a long and a short one
    const cut = [[.066, WR + .0008, -.012], [.098, WR + .0008, .002], [.118, .3938, .008]];
    const p = ([y, r, lean], w) => at(mid + lean + w, flatR(r) / Math.cos(o + lean + w), y * e);
    for (let i = 0; i < (e > 0 && k % 2 ? 2 : 1); i++) {
      const q = [p(cut[i], -.006), p(cut[i], .006), p(cut[i + 1], .006), p(cut[i + 1], -.006)];
      s.quad(...(e > 0 ? q : q.reverse()), DARK);
    }
  }

  // ---- rim: polished edge, a ledge where the spokes end, the barrel, and a dark wall behind the brake ----
  turn([[.299, .126], [.2965, .1405], [.2875, .1415]], SIDES, POLISHED);
  turn([[.2875, .1415], [.284, .128], [.276, .122], [.263, .09], [.263, -.105], [.304, -.132]], SIDES, BARREL);
  turn([[.264, -.045], [0, -.045]], 24, DARK);
  turn([[0, -.05], [.264, -.05]], 24, DARK);

  // ---- brake: two plates with a gap between them, drilled, and the bell ----
  turn([[.2, -.024], [.2, -.01], [.192, -.009], [.192, .001], [.2, .002], [.2, .016], [.122, .016]], 32, IRON);
  turn([[.122, .016], [.118, .034], [.06, .036]], 24, BELL);
  for (let k = 0; k < 42; k++) {
    const a = (k + (k % 3) * .2) / 42 * TAU, r = [.138, .161, .184][k % 3], [x, , z] = at(a, r, 0);
    const q = Array.from({ length: 5 }, (_, i) => [x + Math.cos(i / 5 * TAU) * .0045, .018, z - Math.sin(i / 5 * TAU) * .0045]);
    for (let i = 1; i < 4; i++) s.tri(q[0], q[i], q[i + 1], DARK);
  }

  // ---- arms: half an arm at a time, as a band from the edge of the window between two arms to the middle of the arm, or to the fork ----
  const face = (q, out) => {
    const n = cross(sub(q[2], q[0]), sub(q[3], q[1]));
    s.quad(...(n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0 ? q : q.reverse()), SATIN);
  };
  const HALF = Math.PI / 7, turned = ([x, o], a) => [Math.cos(a) * x - Math.sin(a) * o, Math.sin(a) * x + Math.cos(a) * o];
  // [along, beside] the middle line of the window, from its round end at the hub to the rim
  const WINDOW = [[.088, 0], [.0905, .013], [.098, .0225], [.112, .0265], [.132, .0268], [.15, .0272], [.162, .0274], [.215, .0276], [.286, .0275]];
  const tip = turned([.283, .0475], -HALF), fork = [.151, -.0075]; // the inner edge of the branch, seen from the middle of the arm
  const INNER = [turned([.07, 0], -HALF), turned([.07, 0], -HALF * .7), turned([.07, 0], -HALF * .35), [.07, 0], [.108, 0], [.147, 0],
    fork, mixv(fork, tip, .42), tip];
  for (let k = 0; k < 7; k++) for (const e of [1, -1]) {
    const rows = WINDOW.map((q, i) => {
      const w = turned(q, -HALF), c = INNER[i], l = Math.hypot(c[0] - w[0], c[1] - w[1]), d = i === 5 ? [-1, 0] : [(w[0] - c[0]) / l, (w[1] - c[1]) / l];
      const put = (p, v, o) => {
        const x = [p[0] + o[0], p[1] + o[1]], r = Math.hypot(...x);
        return at(k * HALF * 2 + e * Math.atan2(x[1], x[0]), r, FACE(r) - v);
      };
      const g = i < 5 ? 0 : 1, to = [c[0] - w[0], c[1] - w[1]].map(v => v / l), deep = mix(.046, .036, Math.max(0, (i - 3) / 5));
      const off = (v, m) => v.map(a => a * m);
      return [put(w, deep, off(to, -.003)), put(w, .009, [0, 0]), put(w, 0, off(to, .005)), put(c, 0, off(d, .005 * g)), put(c, .009 * g, [0, 0]),
        put(c, deep, off(d, -.003 * g))];
    });
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < (i < 5 ? 3 : 5); j++) {
      const [a, b] = [rows[i], rows[i + 1]], out = j === 2 ? [0, 1, 0] : sub(j < 2 ? a[1] : a[4], j < 2 ? a[3] : a[2]);
      face([a[j], b[j], b[j + 1], a[j + 1]], j === 1 || j === 3 ? [out[0], .02, out[2]] : [out[0], j === 2 ? 1 : 0, out[2]]);
    }
  }

  // ---- hub: a plate that hides the bolts, and the high cap with the star ----
  turn([[.081, .082], [.0795, .089], [.047, .094]], 28, SATIN);
  turn([[.0455, .092], [.044, .112], [.0385, .1175], [0, .119]], 24, CAP);
  s.into(t, 30);
  emblem(t, flat([0, .1172, 0], [0, 1, 0], [-1, 0, 0]), 'mercedes', .066);
  if (SHOWN) { // the small AMG plate on the ledge of the rim, between two arms
    const on = (u, v, h) => at(HALF * 7.9 - u / .277, .277 + v, .1246 + v * .52 + h), [mat, col, e] = PLAQUE;
    for (const u of [-.028, 0]) t.quad(on(u, -.006, .0025), on(u + .028, -.006, .0025), on(u + .028, .005, .0025), on(u, .005, .0025), null, col, mat, e);
    letters(t, (u, v, h) => on(u, v - .0038, h + .0015), 'AMG', .007, { wide: .036, bold: .2, mat: CAP });
  }
  return wheelFrom(t);
}

/** A red calliper for the left side, round the axle at the origin: behind it (way -1, front wheels) or before it (way 1, rear wheels), the same above and
 *  below. It does not turn with the wheel. */
export function calliper(way, half) {
  const m = new Mesh(), s = new Soup(), N = 12, P = (f, r, x) => [x, Math.sin(f) * r, way * Math.cos(f) * r];
  const quad = (...q) => s.quad(...(way > 0 ? q.reverse() : q), RED);
  // [radius, outwards] round the section, open towards the disc
  const cut = [[.128, -.04], [.128, .03], [.14, .046], [.19, .046], [.212, .036], [.228, .02], [.228, -.04]];
  const at = (k, [r, x]) => {
    const f = (k / N * 2 - 1) * half, e = Math.max(0, Math.abs(f) / half - .7) / .3; // the ends are rounded
    return P(f, r + (r < .18 ? .01 : -.012) * e * e, x - .014 * e * e * (x > 0));
  };
  for (let k = 0; k < N; k++) for (let i = 0; i + 1 < cut.length; i++) quad(at(k, cut[i]), at(k, cut[i + 1]), at(k + 1, cut[i + 1]), at(k + 1, cut[i]));
  for (const k of [0, N]) for (let i = 1; i + 1 < cut.length; i++) {
    const l = [at(k, cut[0]), at(k, cut[i]), at(k, cut[i + 1])];
    s.tri(...((k === 0) === way > 0 ? l : l.reverse()), RED);
  }
  s.into(m, 40);
  return m;
}
/** The game shows these only for a car with `back` in its SPEC (src/axles.ts); the rear callipers belong to the body */
export const backWheel = wheel;
export const frontCalliper = () => calliper(-1, .72);
export const rearCalliper = () => calliper(1, .42);
