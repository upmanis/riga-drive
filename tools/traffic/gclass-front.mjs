// Front of the G 63: bonnet, bumper, grille, lamps, windscreen, wipers. See gclass.mjs.
import { MAT, Soup, box, mix, plate, smooth, tube } from './kit.mjs';
import { PAINT, BLACK, DARK, CHROME, ALLOY, PLASTIC, SCREEN, ZF, BELT, EDGE, FOOT, HEAD, ROUND, loop, xy, soft, rect, wide, front } from './gclass-lines.mjs';
import { SHOWN, emblem, flat, letters } from './badges.mjs';
import { parts } from './doors.mjs';

const GLOSS = [MAT.lens[0], [.012, .013, .015], [0, 0]], BOWL = [MAT.lens[0], [.035, .037, .041], [0, 0]];
const LAMP = [.648, .975], PANE = soft(wide(.79, .705, 1.25, 1.835), .03);
const circle = (x, y, r, n) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * r, y + Math.sin(i / n * Math.PI * 2) * r]);
/** z of the windscreen at a height */
const screen = y => mix(...SCREEN, (y - FOOT) / (HEAD - ROUND - FOOT));

/** cuts into the skin, before it is finished */
export const cuts = ({ k, c }) => {
  k.fill(xy, rect(-.1, .785, .455, 1.165), null, front);
  k.fill(xy, circle(...LAMP, .118, 8), null, front);
  c.fill(xy, rect(-.775, 1.2, .775, 1.252), BLACK, front).fill(xy, PANE, BLACK, front).fill(xy, soft(wide(.755, .68, 1.285, 1.81), .04), MAT.glass, front);
};

/** an outline moved inwards by d; corners run counter-clockwise seen from the front */
const inset = (l, d) => l.map((p, i) => {
  const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length];
  const way = (u, v) => { const w = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(u[1] - v[1]) / w, (v[0] - u[0]) / w]; };
  const u = way(a, p), v = way(p, b), k = d / Math.max(.5, 1 + u[0] * v[0] + u[1] * v[1]);
  return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k];
});
/** A frame or a recess that looks forwards: an outline drawn through steps [inwards, forwards from z(x, y), material]; `floor` closes it at depth z.
 *  Both sides of the car, or `one` in the middle. */
const pit = (s, l, z, steps, one, floor) => {
  const put = (one ? s.quad : s.both).bind(s), R = steps.map(([d, h]) => inset(l, d).map(([x, y], i) => [x, y, h === null ? floor[0] : z(...l[i]) + h]));
  for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < l.length; i++) {
    const n = (i + 1) % l.length;
    put(R[j][i], R[j][n], R[j + 1][n], R[j + 1][i], steps[j][2]);
  }
  if (floor) for (const t of parts(R.at(-1).map(xy))) {
    const [a, b, c] = t.map(([x, y]) => [x, y, floor[0]]);
    put(a, b, c, c, floor[1]);
  }
};
/** an upright bar with a rounded front, from [x, y] to [x, y]; z(x, y) is its front */
const bar = (s, a, b, z, w, deep, mat, edge, n = 1) => {
  const S = [[-w, -deep], [-w, -.012], [-w * .75, -.004], [-w * .3, 0], [w * .3, 0], [w * .75, -.004], [w, -.012], [w, -deep]];
  const at = (t, [d, h]) => { const x = mix(a[0], b[0], t), y = mix(a[1], b[1], t); return [x + d, y, z(x, y) + h]; };
  for (let k = 0; k < n; k++) for (let j = 0; j + 1 < S.length; j++) {
    s.quad(at(k / n, S[j]), at(k / n, S[j + 1]), at((k + 1) / n, S[j + 1]), at((k + 1) / n, S[j]), j && j < 6 ? edge : mat);
  }
};

// ---- bonnet ----
/** height of the flat wings, the same as the upper edge of the shoulder */
const wing = z => BELT + EDGE + (z > 2.025 ? .012 * (1 - (z - .7) / 1.4) : .00064 * (z + 2.215) / 4.24);
const LIDX = [0, .13, .17, .21, .25, .37, .41, .45, .49, .638, .653, .665, .672, .674];
const LIDZ = [.79, .794, .805, .84, 1.25, 1.7, 1.8, 1.9, 2, 2.03, 2.055, 2.075, 2.088, 2.093];
/** height of the lid above the wings: round edges all round, and the two long bulges of the AMG */
const lift = (x, z) => {
  const edge = (d, r) => Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - d / r) ** 2));
  const bulge = .024 * smooth(.13, .24, x) * (1 - smooth(.37, .49, x)) * (1 - smooth(1.65, 1.95, z));
  return (.034 + .01 * (2.08 - z) / 1.3 + bulge) * edge(.674 - x, .036) * edge(z - .79, .05) * edge(2.093 - z, .1);
};

/** the parts of their own */
export function nose({ m, s, pair, block, round, bumper }) {
  const lid = (x, z) => wing(z) + lift(x, z), turn = [1, 2, 3, 4, 5].map(i => 2.025 + .07 * Math.sin(i / 10 * Math.PI));
  const reach = z => .76 + Math.sqrt(Math.max(0, .0049 - Math.max(0, z - 2.025) ** 2));
  const from = m.i.length, hood = new Soup(), zs = [.645, .8, 2.025, ...turn];
  for (let i = 0; i + 1 < zs.length; i++) { // wings, and the panel under the lid
    const [a, b] = [zs[i], zs[i + 1]], P = (x, z) => [x, wing(z), z];
    if (i !== 1) pair([P(0, a), P(0, b), P(.66, b), P(.66, a)], i ? PAINT : PLASTIC, [0, 1, 0]);
    pair([P(.66, a), P(.66, b), P(reach(b), b), P(reach(a), a)], PAINT, [0, 1, 0]);
  }
  for (let i = 0; i + 1 < LIDZ.length; i++) for (let j = 0; j + 1 < LIDX.length; j++) {
    const P = (z, x) => [x, lid(x, z) - .001, z];
    hood.both(P(LIDZ[i], LIDX[j]), P(LIDZ[i + 1], LIDX[j]), P(LIDZ[i + 1], LIDX[j + 1]), P(LIDZ[i], LIDX[j + 1]), PAINT);
  }
  hood.into(m, 60);
  for (let i = 0; i < 12; i++) block([.05 + i * .05, wing(.75), .73], [.036, .007, .05], DARK, 'xXYzZ'); // air inlet in front of the windscreen
  for (const x of [.3, -.3]) { // washer jets
    box(m, [x - .014, lid(.3, .9) - .004, .885], [.028, .009, .03], PLASTIC);
    box(m, [x - .009, lid(.3, .9) + .004, .885], [.018, .005, .016], PLASTIC);
  }
  if (SHOWN) { // the small round AMG badge on the bonnet
    const z = 1.955, y = lid(0, z);
    m.lathe([0, y - .002, z], [[.031, 0], [.03, .0045], [.026, .0055]], 24, CHROME[1], CHROME[0], CHROME[2]);
    m.lathe([0, y - .002, z], [[.026, .0055], [0, .0065]], 24, GLOSS[1], GLOSS[0], GLOSS[2]);
    letters(m, flat([0, y + .004, z + .006], [0, 1, .05], [0, 0, -1]), 'AMG', .012, { slant: .2 });
  }

  // ---- bumper ----
  const plan = loop(.95, -2, 2.283, .1, .17, 7).slice(9).map((p, i) => i ? p : [.95, 1.93, 1, 0]);
  const S = [[.375, .1], [.38, .06], [.395, .028], [.43, .008], [.48, 0], [.71, 0], [.742, .005], [.765, .02], [.779, .05], [.786, .16]];
  const F = bumper(plan, S), side = soft([[.5, .44], [.825, .44], [.865, .7], [.5, .7]], .035), middle = soft(rect(-.42, .437, .42, .572), .03);
  F.fill(xy, middle, null, n => n[2] > .4).fill(xy, side, null, n => n[2] > .2).into(m);
  /** z of the bumper at a place on its front */
  const skin = (x, y) => {
    const j = Math.max(0, S.findIndex(q => q[0] >= y) - 1), [[a, u], [b, v]] = [S[j], S[j + 1]];
    const d = mix(u, v, (y - a) / (b - a)), o = Math.max(0, Math.abs(x) - .78);
    return 2.113 + Math.sqrt(Math.max(0, (.17 - d) ** 2 - o * o));
  };
  const lip = [[-.007, -.004, PLASTIC], [-.005, .005, PLASTIC], [.001, .006, PLASTIC], [.006, -.004, BLACK], [.012, null, BLACK]];
  pit(s, side, skin, lip, false, [2.15, DARK]);
  pit(s, middle, skin, lip, true, [2.17, DARK]);
  for (const e of [1, -1]) for (const t of [.25, .5, .75]) { // three upright louvres in each outer intake
    bar(s, [e * mix(.5, .825, t), .444], [e * mix(.5, .865, t), .696], (x, y) => skin(x, y) - .006, .011, .09, PLASTIC, ALLOY, 2);
  }
  for (const y of [.468, .5, .532]) box(m, [-.412, y, 2.21], [.824, .009, .055], PLASTIC, 'yYZ');
  for (let i = 0; i < 21; i++) box(m, [(i - 10) * .039 - .003, .442, 2.2], [.006, .126, .05], PLASTIC, 'xXZ');
  // protection under the nose: a bright tray with two openings for the towing eyes, and the dark floor behind it
  const tray = [[.402, 2.262], [.397, 2.281], [.386, 2.288], [.362, 2.28], [.342, 2.255], [.336, 2.22], [.336, 2.1]];
  for (let j = 0; j + 1 < tray.length; j++) {
    const [[a, b], [c, d]] = [tray[j], tray[j + 1]], out = [0, j < 1 ? 1 : 1 - j, j > 4 ? 0 : 2], back = z => Math.max(2.1, z - .03);
    pair([[0, a, b], [.43, a, b], [.43, c, d], [0, c, d]], ALLOY, out);
    pair([[.43, a, b], [.46, a, back(b)], [.46, c, back(d)], [.43, c, d]], ALLOY, [.5, ...out.slice(1)]);
    pair([[.46, a, back(b)], [.46, a, 2.1], [.46, c, 2.1], [.46, c, back(d)]], ALLOY, [1, 0, 0]);
  }
  pair([[0, .336, 2.1], [.46, .336, 2.1], [.46, .37, 2.1], [0, .37, 2.1]], ALLOY, [0, 0, -1]);
  block([.2, .364, 2.2], [.09, .019, .0865], DARK, 'yYxXZ');
  const floor = plan.map(([x, z, a, b], i) => i ? [Math.max(0, x - a * .1), z - b * .1] : [.87, 1.955]);
  for (let i = 0; i + 1 < floor.length; i++) {
    const [[x, z], [u, w]] = [floor[i], floor[i + 1]], n = plan[i + 1];
    pair([[0, .352, z], [x, .352, z], [u, .352, w], [0, .352, w]], DARK, [0, -1, 0]);
    pair([[x, .352, z], [u, .352, w], [u, .376, w], [x, .376, z]], DARK, [n[2], 0, n[3]]);
  }
  pair([[0, .352, 1.955], [floor[0][0], .352, 1.955], [floor[0][0], .4, 1.955], [0, .4, 1.955]], DARK, [0, 0, -1]);
  for (const x of [.455, -.455]) round(x, .64, 2.281, 1, [[.0105, 0], [.0095, .004], [0, .0045]], PLASTIC, 12); // parking sensors
  pit(s, soft(rect(-.287, .586, .287, .724), .012), () => 2.283, [[0, -.003, PLASTIC], [.001, .007, PLASTIC], [.005, .01, PLASTIC], [.018, .009]], true);
  plate(m, 'gclass', [0, .655, 2.297], 1);

  // ---- grille ----
  const hole = soft(rect(-.476, .772, .476, 1.177), .035);
  const frame = [[0, -.004, ALLOY], [.001, .012, ALLOY], [.006, .019, ALLOY], [.013, .02, ALLOY], [.018, .015, BLACK], [.024, .004, BLACK], [.026, null]];
  pit(s, hole, () => ZF, frame, true, [2.045, DARK]);
  for (let i = 0; i < 15; i++) {
    const x = (i - 7) * .0595;
    bar(s, [x, .79], [x, 1.159], (u, y) => 2.137 + .009 * (1 - ((y - .975) / .19) ** 2), .0105, .07, CHROME, CHROME, 2);
  }
  round(0, .975, 2.142, 1, [[.113, -.05], [.113, .004], [.107, .009]], BLACK, 28);
  round(0, .975, 2.142, 1, [[.107, .009], [.06, .012], [0, .013]], GLOSS, 28);
  emblem(m, flat([0, .975, 2.1545], [0, 0, 1]), 'mercedes', .2);
  if (SHOWN) round(0, .975, 2.15, 1, [[.103, 0], [.102, .008], [.0985, .0115], [.093, .0115], [.089, .006]], CHROME, 28);
  box(m, [-.366, .806, 2.1], [.104, .044, .047], GLOSS, 'xXyYZ');
  letters(m, flat([-.314, .815, 2.147], [0, 0, 1]), 'AMG', .026, { slant: .2 });

  // ---- lamps ----
  for (const e of [1, -1]) {
    const x = e * LAMP[0], y = LAMP[1], z = ZF;
    round(x, y, z, 1, [[.142, -.012], [.1415, .011], [.136, .021], [.127, .021]], PAINT, 32);
    round(x, y, z, 1, [[.127, .021], [.119, .008]], BLACK, 32);
    round(x, y, z, 1, [[.119, .008], [.115, .019], [.104, .0195], [.099, .012]], MAT.drl, 32); // the ring that burns by day
    round(x, y, z, 1, [[.099, .012], [.094, -.036], [0, -.048]], BOWL, 32);
    for (const h of [-1, 1]) { // projectors, one above the other
      const Y = y + h * .047;
      round(x, Y, z, 1, [[.041, -.045], [.041, -.002], [.036, 0], [.034, -.008]], CHROME, 18);
      round(x, Y, z, 1, [[.034, -.008], [.025, .005], [0, .009]], MAT.head, 18);
      for (const g of [-1, 1]) round(x + g * .06, y + h * .03, z, 1, [[.014, -.042], [.012, -.017], [0, -.013]], MAT.head, 8);
    }
    box(m, [x - .1, y - .0045, z - .045], [.2, .009, .056], CHROME, 'yYZ');
    for (const g of [-1, 1]) box(m, [x + g * .1105 - .0125, y - .011, z], [.025, .022, .023], BLACK); // they split the ring
  }
  // indicators: pods on top of the wings, round in front and narrower behind; smoothed on their own
  const pod = new Soup(), top = wing(1.95) - .003;
  const O = Array.from({ length: 16 }, (_, i) => {
    const a = i / 16 * Math.PI * 2, bow = v => Math.sign(v) * Math.abs(v) ** .62;
    return [bow(Math.sin(a)) * (.033 + .006 * Math.cos(a)), bow(Math.cos(a)) * .1];
  });
  const LAYER = [[0, 1.06, BLACK], [.011, 1.04, BLACK], [.0135, .97, MAT.amber], [.03, .9, MAT.amber], [.041, .65, MAT.amber], [.044, 0]];
  for (let j = 0; j + 1 < LAYER.length; j++) for (let i = 0; i < O.length; i++) {
    const at = ([h, k], p) => [.753 + p[0] * k, top + h, 1.93 + p[1] * (k ? 1 - (1 - k) * .45 : 0)], [p, q] = [O[i], O[(i + 1) % O.length]];
    pod.both(at(LAYER[j], p), at(LAYER[j], q), at(LAYER[j + 1], q), at(LAYER[j + 1], p), LAYER[j][2]);
  }
  pod.into(m, 40);

  // ---- windscreen: its seal, and the wipers ----
  pit(s, PANE, (x, y) => screen(y), [[-.002, -.008, PLASTIC], [.003, .007, PLASTIC], [.014, .009, PLASTIC], [.028, .006, PLASTIC], [.036, -.002]], true);
  const on = (x, y, h) => [x, y, screen(y) + h];
  /** a round bar with closed ends */
  const rod = (a, b, r, mat, seg) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), way = a.map((v, i) => (b[i] - v) / d * r * .6);
    tube(m, a, b, r, mat, seg);
    m.tube(b, b.map((v, i) => v + way[i]), r, .0002, seg, mat[1], mat[0], mat[2]);
    m.tube(a, a.map((v, i) => v - way[i]), r, .0002, seg, mat[1], mat[0], mat[2]);
  };
  for (const [a, b, p] of [[.66, .06, .56], [-.02, -.62, -.12]]) {
    const foot = [p, wing(.75) + .004, .735], knee = on(p - .03, 1.29, .03), hold = on(mix(a, b, .52), 1.322, .021);
    m.lathe(foot, [[.019, -.004], [.018, .012], [.012, .018], [0, .02]], 10, BLACK[1], BLACK[0], BLACK[2]);
    rod(foot, knee, .009, BLACK, 6);
    rod(knee, hold, .006, BLACK, 6);
    rod(on(a, 1.3, .014), on(b, 1.33, .014), .0055, BLACK, 6);
    rod(on(a, 1.296, .008), on(b, 1.326, .008), .0035, DARK, 4);
  }
  // the tips of the round parts leave triangles without a size
  const spot = i => m.v.slice(i * 14, i * 14 + 3).join(), kept = m.i.splice(from);
  for (let i = 0; i < kept.length; i += 3) {
    const [a, b, c] = kept.slice(i, i + 3), [p, q, r] = [a, b, c].map(spot);
    if (p !== q && q !== r && p !== r) m.tri(a, b, c);
  }
}
