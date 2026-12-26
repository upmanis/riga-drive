// Wheel, tyre and brake disc of the G 63. See gclass.mjs.
// The 22 inch AMG forged wheel in cross-spoke design, 10 J x 22 ET 36, titanium grey with a polished flange, on 295/40 R22 tyres; discs of 400 mm.
// Seven pairs of spokes leave the hub, spread, and cross those of the next pair on the way to the rim. The pattern is drawn from memory.
import { M, MAT, Mesh, Soup, curve, mix, wheelFrom } from './kit.mjs';
import { WR, DARK } from './gclass-lines.mjs';
import { emblem, flat } from './badges.mjs';

const TAU = Math.PI * 2, SIDES = 48;
const GREY = [M.CHROME, [.17, .172, .18], [0, 0]], POLISHED = [M.CHROME, [.5, .51, .53], [0, 0]], BARREL = [M.METAL, [.05, .051, .055], [0, 0]];
const IRON = [M.METAL, [.2, .2, .205], [0, 0]], BELL = [M.METAL, [.075, .076, .08], [0, 0]], STEEL = [M.CHROME, [.34, .34, .35], [0, 0]];
const CAP = [M.RUBBER, [.012, .012, .013], [0, 0]];
/** height of the front of the spokes over the middle of the tyre, by radius: dished towards the hub */
const FACE = curve([[.078, .066], [.096, .087], [.14, .094], [.2, .105], [.25, .117], [.284, .124]]);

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
  for (let k = 0; k < SIDES; k++) for (const e of [1, -1]) {
    const mid = (k + .5) / SIDES * TAU, cut = [[.066, WR + .0008, -.022], [.098, WR + .0008, .004], [.118, .3938, .012]];
    const p = ([y, r, o], w) => at(mid + o + w, flatR(r) / Math.cos(o + w), y * e);
    for (let i = 0; i < (e > 0 ? 2 : 1); i++) {
      const q = [p(cut[i], -.007), p(cut[i], .007), p(cut[i + 1], .007), p(cut[i + 1], -.007)];
      s.quad(...(e > 0 ? q : q.reverse()), DARK);
    }
  }

  // ---- rim: polished flange, barrel, and a dark wall behind the brake ----
  turn([[.2975, .125], [.2965, .14], [.288, .141], [.281, .129]], SIDES, POLISHED);
  turn([[.281, .129], [.272, .085], [.263, .03], [.263, -.105], [.304, -.132]], SIDES, BARREL);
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

  // ---- spokes ----
  // [radius, angle from the middle of the pair as a part of the angle between pairs]: they cross at a half, and end evenly round the rim
  const PATH = [[.078, .18], [.122, .29], [.168, .432], [.222, .585], [.286, .75]], pair = TAU / 7;
  for (let k = 0; k < 7; k++) for (const e of [1, -1]) {
    const p = PATH.map(([r, a]) => at((k + e * a) * pair, r, 0));
    const cuts = p.map((c, i) => {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d = [b[0] - a[0], b[2] - a[2]], l = Math.hypot(...d), n = [-d[1] / l, d[0] / l];
      const u = i / (p.length - 1), w = mix(.0135, .0105, Math.min(1, u * 1.5)), deep = mix(.05, .036, u), y = FACE(PATH[i][0]);
      const to = (o, v) => [c[0] + n[0] * o, y - v, c[2] + n[1] * o];
      return [to(w * 1.45, deep), to(w * 1.12, .0045), to(w * .78, 0), to(-w * .78, 0), to(-w * 1.12, .0045), to(-w * 1.45, deep)];
    });
  for (let i = 0; i + 1 < cuts.length; i++) for (let j = 0; j < 5; j++) s.quad(cuts[i][j], cuts[i + 1][j], cuts[i + 1][j + 1], cuts[i][j + 1], GREY);
  }

  // ---- hub: pad, five bolts on a circle of 130 mm, cap with the star ----
  turn([[.094, .03], [.094, .066], [.09, .071], [.043, .071]], 28, GREY);
  for (let k = 0; k < 5; k++) {
    const p = at((k + .25) / 5 * TAU, .065, 0), mid = [p[0], p[2]];
    turn([[.0125, .073], [0, .073]], 8, DARK, mid);
    turn([[.0088, .072], [.0088, .083], [.007, .085], [0, .085]], 6, STEEL, mid);
  }
  turn([[.043, .07], [.0415, .087], [.036, .088]], 24, GREY);
  turn([[.036, .088], [.033, .091], [0, .0925]], 24, CAP);
  s.into(t, 30);
  emblem(t, flat([0, .0915, 0], [0, 1, 0], [-1, 0, 0]), 'mercedes', .056);
  return wheelFrom(t);
}
