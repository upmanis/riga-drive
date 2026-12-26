// The tail of the Kairos V12: an upright panel in the colour of the body with the name pressed into it, three slim lamps on each side that stand like an
// hourglass, one hexagonal exhaust with three pipes, and the black diffuser with four fins.
import { MAT, box, mix, plate, smooth } from './kit.mjs';
import { cutFace, parts } from './doors.mjs';
import { BLACK, DARK, GLOSS, PAINT, PLASTIC, SATIN, SPEC, STEEL, area, behind, outline, rect, sill, soft, xy, zy } from './kairos-lines.mjs';

const PANEL = [[0, .536], [.866, .536], [.879, .55], [.884, .79], [.87, .806], [0, .815]], DEEP = .034;
const MID = .715, WIDE = .132, NARROW = .066;
/** the lamps from above to below: lower and upper edge, half their widths there */
const LAMPS = [[.725, .788, .096, WIDE], [.6455, .7085, NARROW, NARROW], [.566, .629, WIDE, .096]];
const lampOf = ([a, b, w, W], d = 0) => soft([[MID - w + d, a + d], [MID + w - d, a + d], [MID + W - d, b - d], [MID - W + d, b - d]], .01);

// ---- the name, in letters of our own: one even stroke, no closed counters ----
const TALL = .062, STROKE = .0125;
/** a line of the width STROKE as an outline with mitred corners */
const stroke = l => {
  const n = l.length, w = STROKE / 2, way = i => { const [a, b] = [l[i], l[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(a[1] - b[1]) / d,
    (b[0] - a[0]) / d]; };
  const side = g => l.map((p, i) => {
    const a = way(Math.max(0, i - 1)), b = way(Math.min(n - 2, i)), k = g * w / Math.max(.35, (1 + a[0] * b[0] + a[1] * b[1]));
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
  });
  return [...side(1), ...side(-1).reverse()];
};
const S2 = STROKE / 2, UP = TALL - S2, NAME = [ // [width, lines]
  [.05, [[[S2, 0], [S2, TALL]], [[.049, TALL - .003], [.0225, TALL / 2], [.049, .003]]]],
  [.062, [[[.004, 0], [.031, TALL - .009], [.058, 0]]]],
  [.0125, [[[S2, 0], [S2, TALL]]]],
  [.052, [[[S2, 0], [S2, TALL - .021]], [[0, UP], [.045, UP], [.045, .027], [.0195, .027]], [[.0275, .0212], [.0462, .001]]]],
  [.058, [[[.0265, UP], [S2, UP], [S2, S2], [.0265, S2]], [[.0315, UP], [.058 - S2, UP], [.058 - S2, S2], [.0315, S2]]]],
  [.05, [[[.049, UP], [S2, UP], [S2, TALL / 2], [.05 - S2, TALL / 2], [.05 - S2, S2], [.001, S2]]]],
];
const letters = (() => {
  const gap = .031, all = NAME.reduce((t, [w]) => t + w + gap, -gap), out = [];
  let x = -all / 2;
  for (const [w, l] of NAME) {
    out.push(...l.map(q => stroke(q.map(([a, b]) => [x + a, b]))));
    x += w + gap;
  }
  return out;
})();
/** the field of the tail panel that the name lies in; it is drawn by itself, because the name is not the same on both sides */
const FIELD = [[0, .7], [.3, .7], [.3, .79], [0, .79]], LINE = .714;

const tray = z => mix(.155, .372, Math.max(0, (-1.66 - z) / .44) ** 1.25);
const HEX = d => [[-.176 - d, .318], [-.134 - d * .6, .25 - d], [.134 + d * .6, .25 - d], [.176 + d, .318], [.134 + d * .6, .386 + d], [-.134 - d * .6,
  .386 + d]];

export function cuts(shop) {
  const { k, V, view, pit } = shop;
  k.fill(xy, [[0, .1], [.69, .1], [.69, .39], [.67, .41], [0, .412]], null, behind);
  pit(V.rear, PANEL, [[.003, .003, PAINT], [.008, DEEP, PAINT]], PAINT, .05, 'skin');
  V.tail = view(k, xy, behind, (v, d) => [v[0], v[1], v[2] + d], true);
  shop.field = [];
  k.fill(xy, FIELD, null, behind, null, shop.field);
  // the lower edge in one clean line from the wheel to the corner
  const Z = Array.from({ length: 13 }, (_, i) => -1.6 - i * .0425);
  k.fill(zy, [...Z.map(z => [z, sill(z) + .005 * smooth(-2.1, -1.9, z)]), [Z.at(-1), .1], [Z[0], .1]], null, (n, f) => n[0] > .1 && f.p[0][2] < -1);
  k.crease(xy, [[.66, .47], [.95, .47]], behind, .01);
  k.crease(xy, [[0, .47], [.66, .47]], behind, .01);
}

export function tail({ m, s, V, both, pit, slab, turned }) {
  const w = V.tail;
  // ---- lamps: black housing, coloured cover with bars behind it ----
  const red = MAT.tail, stop = MAT.brake;
  LAMPS.forEach((L, i) => {
    pit(w, lampOf(L), [[.001, -.006, GLOSS], [.0045, -.006, GLOSS], [.0055, .012, GLOSS], [.0075, .013, SATIN], [.009, .05, GLOSS]], GLOSS, .08);
    const [a, b, lo, hi] = L, at = (u, v) => [MID + u * mix(lo, hi, v) * .93, mix(a, b, .15 + v * .7)];
    const cell = (u0, u1, mat, d = .012) => {
      const l = soft([at(u0, 0), at(u1, 0), at(u1, 1), at(u0, 1)], .004);
      slab(w, l, d, mat, .05, .08, .006);
      for (const v of [.34, .67]) { // ribs in the cover
        const [p, q] = [at(u0 + .04, v), at(u1 - .04, v)];
        slab(w, rect(p[0], p[1] - .0006, q[0], p[1] + .0006), d - .001, mat, d + .001, .1);
      }
    };
    if (i === 0) {
      cell(-.97, -.1, stop);
      cell(-.07, .97, red);
    } else if (i === 1) cell(-.95, .95, MAT.amber);
    else {
      cell(-.97, -.42, MAT.reverse);
      cell(-.39, .97, red);
    }
  });
  // ---- diffuser ----
  const Z = [-1.69, -1.76, -1.86, -1.96, -2.04, -2.095], X = .69;
  for (let i = 0; i + 1 < Z.length; i++) {
    s.both([0, tray(Z[i + 1]), Z[i + 1]], [X, tray(Z[i + 1]), Z[i + 1]], [X, tray(Z[i]), Z[i]], [0, tray(Z[i]), Z[i]], PLASTIC);
  }
  for (const [x, z] of [[.29, -2.112], [.5, -2.105]]) {
    const p = [[-1.7, .15], [z + .07, .15], [z + .012, .178], [z, .21], [z + .014, tray(-2.095) + .02], [-1.7, .19]];
    for (const e of [1, -1]) for (let i = 1; i + 1 < p.length; i++) {
      const f = [p[0], p[i], p[i + 1]].map(([z, y]) => [x + e * .004, y, z]);
      both(...(e > 0 ? f : f.reverse()), PLASTIC);
    }
    for (let i = 0; i < p.length; i++) {
      const [a, b] = [p[i], p[(i + 1) % p.length]];
      s.both([x - .004, b[1], b[0]], [x + .004, b[1], b[0]], [x + .004, a[1], a[0]], [x - .004, a[1], a[0]], PLASTIC);
    }
  }
  const lid = tray(Z.at(-1)) + .0004;
  s.both([0, lid, -2.01], [X, lid, -2.01], [X, lid, -2.095], [0, lid, -2.095], DARK);
  // the edge of the bumper round the opening, and the black part below the corners
  const rim = [[0, .412], [.2, .4114], [.4, .4108], [.55, .4104], [.67, .41], [.69, .39], [.69, .35], [.69, .31], [.69, .275]];
  for (let i = 0; i + 1 < rim.length; i++) {
    const [a, b] = [rim[i], rim[i + 1]].map(p => [...p]), z = p => V.rear.find([p[0], Math.max(p[1], .305)])[2];
    const q = [[a[0], a[1], z(a)], [b[0], b[1], z(b)], [b[0], b[1], z(b) + .09], [a[0], a[1], z(a) + .09]];
    s.both(...q, i > 4 ? PLASTIC : PAINT);
    s.both(...q.map(([x, y, z]) => [x + (i > 4 ? .001 : 0), y + (i > 4 ? 0 : .001), z]).reverse(), PLASTIC);
  }
  s.both([0, .33, -2.02], [0, .42, -2.02], [.7, .42, -2.02], [.7, .33, -2.02], DARK);
  // closed towards the diffuser
  for (const g of [0, 1]) box(m, [g ? -X - .164 : X + .004, .17, -2.03], [.16, .14, .33], DARK);
  s.both([X, .42, -1.72], [X, .42, -2.09], [X, .3, -2.09], [X, .3, -1.72], PLASTIC);
  const T = [.841, 1.1, 1.3, 1.45, 1.6, 1.8, 2, 2.066], low = [[.012, .318], [.012, .3], [.02, .235], [.034, .19], [.1, .17]];
  for (let i = 0; i + 1 < T.length; i++) for (let j = 0; j + 1 < low.length; j++) {
    const at = (t, [d, y]) => {
      const [x, z, a, b] = outline(t), f = Math.min(1, Math.max(0, (y - .17) / .13)), h = sill(z) + (t > 2.03 ? .004 : .02);
      return [x - a * (d + .012), mix(.165, h, f), z - b * (d + .012)];
    };
    s.both(at(T[i], low[j]), at(T[i + 1], low[j]), at(T[i + 1], low[j + 1]), at(T[i], low[j + 1]), PLASTIC);
    if (i + 2 === T.length) both([.6, .2, -1.72], at(T[i + 1], low[j + 1]), at(T[i + 1], low[j]), DARK);
  }
  // ---- exhaust: one hexagonal housing with three pipes ----
  const z0 = -2.128, ring = (d, z) => soft(HEX(d), .012).map(([x, y]) => [x, y, z]);
  const H = [ring(.004, -1.86), ring(.004, z0 + .003), ring(.001, z0), ring(-.004, z0), ring(-.007, z0 + .004), ring(-.012, -2.02)];
  for (let j = 0; j + 1 < H.length; j++) for (let i = 0; i < H[0].length; i++) {
    const n = (i + 1) % H[0].length;
    s.quad(H[j][i], H[j + 1][i], H[j + 1][n], H[j][n], j < 4 ? STEEL : BLACK);
  }
  const last = H.at(-1);
  for (let i = 1; i + 1 < last.length; i++) s.tri(last[0], last[i + 1], last[i], DARK);
  const PIPE = [STEEL[0], [.36, .345, .325], [0, 0]];
  for (const x of [0, .096]) {
    turned(x, .318, z0 + .1, -1, [[.041, 0], [.041, .106], [.0395, .109], [.037, .108], [.036, .1]], PIPE, 24);
    turned(x, .318, z0 + .1, -1, [[.036, .1], [.035, .02], [0, .02]], DARK, 24);
  }
}

/** name and plate, which have no mirror image */
export function badges({ m, V, field }) {
  const all = letters.map(l => (area(l) > 0 ? l : [...l].reverse()).map(([x, y]) => [-x, y + LINE]).reverse()), T = all.flatMap(parts), D = .0045;
  const put = (p, [mat, col, e]) => {
    const q = p.map(v => m.vert(v.slice(0, 3), v.slice(3), [v[2], v[1]], col, mat, e));
    for (let i = 1; i + 1 < q.length; i++) m.tri(q[0], q[i], q[i + 1]);
  };
  for (const f of field) for (const g of [1, -1]) {
    const p = g > 0 ? f : f.map(v => [-v[0], v[1], v[2], -v[3], v[4], v[5]]).reverse(), [inn, out] = cutFace(p, T, xy);
    for (const q of out) put(q, PAINT);
    for (const q of inn) put(q.map(v => [v[0], v[1], v[2] + D, ...v.slice(3)]), GLOSS);
  }
  const at = ([x, y], d) => { const p = V.tail.find([Math.abs(x), y]); return [x, y, p[2] + d]; };
  for (const l of all) l.forEach((a, i) => {
    const b = l[(i + 1) % l.length], q = [at(a, D), at(b, D), at(b, 0), at(a, 0)];
    m.quad(...q, null, PAINT[1], PAINT[0], PAINT[2]);
  });
  const z = V.tail.find([.2, .615])[2] - .012;
  box(m, [-.27, .553, z], [.54, .124, .02], BLACK);
  plate(m, SPEC.id, [0, .615, z - .001], -1);
}
