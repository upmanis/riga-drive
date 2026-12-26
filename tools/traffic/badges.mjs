// Makers' emblems and the lettering on the cars, in our own simple drawing. The names and emblems are trademarks of BMW, Škoda, Toyota, Volvo, Tesla,
// Mercedes-Benz and LADA, shown only because real cars carry them. `BRANDS=0 npm run cities` leaves them off.
// Everything is flat pieces laid a little above a surface: `at(u, v, h)` gives the place on the car for u metres to the right and v metres up as seen by
// somebody who looks at the badge, and h metres towards them. Make it with `flat`, or write one that follows a curved surface.
import earcut from 'earcut';
import { M, MAT, add, cross, hex, mix, mul, norm, sub } from './kit.mjs';

export const SHOWN = process.env.BRANDS !== '0';
const TAU = Math.PI * 2, CHROME = [M.CHROME, [.7, .71, .73], [0, 0]], tone = c => [M.RUBBER, hex(c), [0, 0]];
const BLACK = tone('#0c0d0f'), WHITE = tone('#f2f3f3'), BLUE = tone('#1c69b0'), NAVY = tone('#1b2f63'), RED = tone('#a3161c');

/** a flat place for a badge: middle, direction it faces, and roughly up */
export const flat = (c, out, up = [0, 1, 0]) => {
  const n = norm(out), r = norm(cross(up, n)), t = cross(n, r);
  return (u, v, h = 0) => add(c, add(mul(r, u), add(mul(t, v), mul(n, h))));
};

/** for names on white paint, where chrome looks darker than the car */
export const DARK_CHROME = [M.METAL, [.2, .205, .215], [0, 0]];
const face = (m, at, h, p, [mat, col, e]) => {
  const q = p.map(([u, v]) => at(u, v, h)), flat = norm(cross(sub(q[1], q[0]), sub(q[2], q[0])));
  // real chrome letters are rounded and catch the sky: flat ones would only mirror the dark street
  const n = mat === M.CHROME ? norm(add(flat, [0, .75, 0])) : flat;
  const i = q.map(v => m.vert(v, n, [v[2], v[1]], col, mat, e));
  for (let k = 1; k + 1 < i.length; k++) m.tri(i[0], i[k], i[k + 1]);
};
const area = l => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
/** a filled outline */
const fill = (m, at, h, l, mat) => {
  const t = earcut(l.flat());
  for (let i = 0; i < t.length; i += 3) {
    const f = [l[t[i]], l[t[i + 1]], l[t[i + 2]]];
    if (Math.abs(area(f)) > 1e-12) face(m, at, h, area(f) > 0 ? f : f.reverse(), mat);
  }
};
/** a line w wide with mitred corners; closed if its ends meet */
const line = (m, at, h, l, w, mat) => {
  const n = l.length, shut = Math.hypot(l[0][0] - l[n - 1][0], l[0][1] - l[n - 1][1]) < 1e-9;
  const way = i => { const a = l[i], b = l[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(a[1] - b[1]) / d, (b[0] - a[0]) / d]; };
  const side = l.map((p, i) => {
    const a = way(i ? i - 1 : shut ? n - 2 : 0), b = way(i < n - 1 ? i : shut ? 0 : n - 2), k = w / 2 / Math.max(.5, 1 + a[0] * b[0] + a[1] * b[1]);
    const o = [(a[0] + b[0]) * k, (a[1] + b[1]) * k];
    return [[p[0] + o[0], p[1] + o[1]], [p[0] - o[0], p[1] - o[1]]];
  });
  for (let i = 0; i + 1 < n; i++) face(m, at, h, [side[i][1], side[i + 1][1], side[i + 1][0], side[i][0]], mat);
};
const arc = (cx, cy, rx, ry, a, b, n) => Array.from({ length: n + 1 }, (_, k) => {
  const t = mix(a, b, k / n) * TAU / 360;
  return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry];
});
const loop = (cx, cy, rx, ry, n) => { const l = arc(cx, cy, rx, ry, 0, 360, n); l[n] = [...l[0]]; return l; };
const disc = (cx, cy, rx, ry, n) => loop(cx, cy, rx, ry, n).slice(0, n);
/** a ring between two sizes: line() would do, but ellipses keep their even width like this */
const ring = (m, at, h, r0, r1, n, mat) => {
  const a = loop(0, 0, r0, r0, n), b = loop(0, 0, r1, r1, n);
  for (let i = 0; i < n; i++) face(m, at, h, [a[i], b[i], b[i + 1], a[i + 1]], mat);
};

// ---- letters: [width, strokes], 1 high ----
const O = [.78, [[[.39, 1], ...arc(.39, .5, .39, .5, 90, -270, 14).slice(1, -1), [.39, 1]]]];
const BOWL = (x, y0, y1, w) => [[0, y1], [x, y1], ...arc(x, (y0 + y1) / 2, w, (y1 - y0) / 2, 90, -90, 5).slice(1, -1), [x, y0], [0, y0]];
const FONT = {
  A: [.8, [[[0, 0], [.4, 1], [.8, 0]], [[.13, .3], [.67, .3]]]], B: [.68, [[[0, 0], [0, 1]], BOWL(.36, .53, 1, .27), BOWL(.38, 0, .53, .3)]],
  C: [.72, [arc(.39, .5, .39, .5, 45, 315, 10)]], D: [.74, [[[0, 0], [0, 1]], BOWL(.32, 0, 1, .42)]],
  E: [.6, [[[.6, 1], [0, 1], [0, 0], [.6, 0]], [[0, .52], [.54, .52]]]], F: [.58, [[[.58, 1], [0, 1], [0, 0]], [[0, .5], [.5, .5]]]],
  G: [.76, [[...arc(.39, .5, .39, .5, 45, 340, 10), [.76, .48], [.42, .48]]]], H: [.7, [[[0, 0], [0, 1]], [[.7, 0], [.7, 1]], [[0, .52], [.7, .52]]]],
  I: [.02, [[[.01, 0], [.01, 1]]]], K: [.68, [[[0, 0], [0, 1]], [[.66, 1], [.03, .45]], [[.2, .6], [.68, 0]]]], L: [.56, [[[0, 1], [0, 0], [.56, 0]]]],
  M: [.86, [[[0, 0], [0, 1], [.43, .25], [.86, 1], [.86, 0]]]], N: [.72, [[[0, 0], [0, 1], [.72, 0], [.72, 1]]]], O,
  P: [.64, [[[0, 0], [0, 1]], BOWL(.34, .45, 1, .3)]], R: [.68, [[[0, 0], [0, 1]], BOWL(.36, .47, 1, .29), [[.34, .47], [.68, 0]]]],
  S: [.62, [[...arc(.31, .75, .29, .25, 30, 270, 7), ...arc(.31, .25, .3, .25, 90, -150, 7).slice(1)]]], T: [.7, [[[0, 1], [.7, 1]], [[.35, 1], [.35, 0]]]],
  U: [.7, [[[0, 1], [0, .33], ...arc(.35, .33, .35, .33, 180, 360, 7).slice(1, -1), [.7, .33], [.7, 1]]]], V: [.78, [[[0, 1], [.39, 0], [.78, 1]]]],
  W: [1.08, [[[0, 1], [.27, 0], [.54, .9], [.81, 0], [1.08, 1]]]], X: [.74, [[[0, 0], [.74, 1]], [[0, 1], [.74, 0]]]],
  Y: [.74, [[[0, 1], [.37, .48], [.74, 1]], [[.37, .48], [.37, 0]]]], Z: [.66, [[[0, 1], [.66, 1], [0, 0], [.66, 0]]]],
  0: [.62, [[[.31, 1], ...arc(.31, .5, .31, .5, 90, -270, 12).slice(1, -1), [.31, 1]]]], 1: [.3, [[[0, .78], [.26, 1], [.26, 0]]]],
  2: [.6, [[...arc(.3, .72, .29, .28, 165, -30, 7), [0, 0], [.6, 0]]]], 3: [.6, [arc(.28, .76, .27, .24, 150, -90, 6), arc(.28, .26, .31, .26, 90, -150, 7)]],
  4: [.66, [[[.48, 0], [.48, 1], [0, .28], [.66, .28]]]], 5: [.6, [[[.55, 1], [.08, 1], [.03, .55], ...arc(.28, .32, .31, .32, 105, -145, 8)]]],
  6: [.62, [[[.5, 1], [.1, .5]], loop(.31, .31, .31, .31, 10)]],
  7: [.6, [[[0, 1], [.6, 1], [.2, 0]]]], 8: [.6, [loop(.3, .76, .26, .24, 9), loop(.3, .27, .3, .27, 10)]],
  9: [.62, [[[.12, 0], [.52, .5]], loop(.31, .69, .31, .31, 10)]], '-': [.34, [[[0, .45], [.34, .45]]]], ' ': [.3, []],
  // small letters, only those that names need: 0.7 high
  a: [.5, [loop(.24, .35, .24, .35, 9), [[.5, .7], [.5, 0]]]], d: [.5, [loop(.24, .35, .24, .35, 9), [[.5, 1], [.5, 0]]]],
  e: [.52, [[[0, .37], [.52, .37], ...arc(.26, .35, .26, .35, 15, 315, 9)]]], i: [.02, [[[.01, 0], [.01, .68]], [[.01, .85], [.01, .98]]]],
  l: [.02, [[[.01, 0], [.01, 1]]]], n: [.46, [[[0, 0], [0, .7]], [[0, .42], ...arc(.23, .42, .23, .27, 180, 0, 5).slice(1), [.46, 0]]]],
  o: [.52, [loop(.26, .35, .26, .35, 10)]], p: [.52, [[[0, .7], [0, -.28]], loop(.27, .35, .25, .35, 9)]],
  s: [.44, [[...arc(.22, .52, .2, .18, 30, 270, 7), ...arc(.22, .18, .21, .18, 90, -150, 7).slice(1)]]],
  r: [.3, [[[0, 0], [0, .7]], [[0, .4], [.1, .62], [.3, .68]]]], t: [.32, [[[.12, .95], [.12, .12], [.3, .02]], [[0, .68], [.3, .68]]]],
  Л: [.74, [[[0, 0], [.12, .1], [.22, 1], [.74, 1], [.74, 0]]]],
  Д: [.86, [[[0, -.16], [0, 0], [.86, 0], [.86, -.16]], [[.12, 0], [.28, 1], [.72, 1], [.72, 0]]]],
};
FONT.А = FONT.A;
FONT.В = FONT.B;
FONT.З = FONT[3];
FONT.Š = [FONT.S[0], [...FONT.S[1], [[.13, 1.36], [.31, 1.17], [.49, 1.36]]]];
/** Lettering. tall: height of the capitals; bold: width of the strokes; gap: between letters (both as a part of the height); slant: how far the tops lean.
 *  side: 0 puts its middle at the place, 1 starts there, -1 ends there. wide: total width instead of `gap`, for names spread over a tailgate.
 *  Returns its width. The foot of the letters is at v = 0. */
export function letters(m, at, text, tall, { bold = .19, gap = .22, slant = 0, side = 0, wide = 0, mat = CHROME, h = .003 } = {}) {
  for (const c of text) if (!FONT[c]) throw new Error('no letter ' + c + ' in badges.mjs');
  const g = [...text].map(c => FONT[c]), sum = g.reduce((s, [w]) => s + w, 0);
  const space = wide ? (wide / tall - bold - sum) / (g.length - 1) : gap + bold, W = (sum + space * (g.length - 1)) * tall;
  let x = side === 0 ? -W / 2 : side > 0 ? 0 : -W;
  if (!SHOWN) return W;
  for (const [w, strokes] of g) {
    const put = ([a, b]) => { const v = bold / 2 + b * (1 - bold); return [x + (a + v * slant) * tall, v * tall]; };
    for (const l of strokes) line(m, at, h, l.map(put), bold * tall, mat);
    x += (w + space) * tall;
  }
  return W;
}

/** Emblems by maker; r is half of the size named in `emblem`. */
const EMBLEM = {
  /** roundel: black ring with the letters, quarters in blue and white */
  bmw(m, at, r) {
    ring(m, at, .003, r * .95, r, 32, CHROME);
    ring(m, at, .003, r * .61, r * .95, 32, BLACK);
    ring(m, at, .003, r * .56, r * .61, 32, CHROME);
    for (let k = 0; k < 4; k++) fill(m, at, .003, [[0, 0], ...arc(0, 0, r * .56, r * .56, k * 90, k * 90 + 90, 7)], k % 2 ? BLUE : WHITE);
    for (const [c, a] of [['B', 40], ['M', 0], ['W', -40]]) { // each stands on a circle
      const t = a * TAU / 360, [w, strokes] = FONT[c], s = r * .24;
      const put = ([x, y]) => {
        const u = (x - w / 2) * s * .85, v = r * .665 + y * s;
        return [u * Math.cos(t) - v * Math.sin(t), u * Math.sin(t) + v * Math.cos(t)];
      };
      for (const l of strokes) line(m, at, .0042, l.map(put), s * .2, WHITE);
    }
  },
  /** winged arrow in a ring */
  skoda(m, at, r) {
    ring(m, at, .003, r * .86, r, 30, CHROME);
    fill(m, at, .002, disc(0, 0, r * .86, r * .86, 24), BLACK);
    const p = l => l.map(([x, y]) => [x * r, y * r]);
    fill(m, at, .0035, p([[-.62, -.34], [.3, -.34], [.3, -.52], [.66, -.22], [.3, .08], [.3, -.1], [-.62, -.1]]), CHROME); // arrow
    const wing = [[-.62, -.02], [-.02, -.02], ...arc(-.02, .3, .32, .32, -90, 0, 4).slice(1), [.3, .56], [.12, .56], [.1, .4], [-.06, .2], [-.3, .12]];
    fill(m, at, .0035, p(wing), CHROME);
    fill(m, at, .0035, p([[-.6, .14], [-.34, .2], [-.12, .3], [.02, .48], [.03, .62], [-.14, .6], [-.3, .4]]), CHROME); // feathers
    fill(m, at, .0035, p([[-.54, .32], [-.38, .42], [-.24, .62], [-.36, .56]]), CHROME);
    fill(m, at, .0045, disc(.13 * r, .26 * r, .075 * r, .075 * r, 8), BLACK);
  },
  /** three ellipses */
  toyota(m, at, r) {
    line(m, at, .003, loop(0, 0, r * .94, r * .62, 32), r * .12, CHROME);
    line(m, at, .0036, loop(0, r * .335, r * .56, r * .23, 24), r * .1, CHROME);
    line(m, at, .0042, loop(0, -r * .01, r * .235, r * .56, 24), r * .1, CHROME);
  },
  /** ring with an arrow to the upper right, and the name on a blue bar; the slanted band across the grille belongs to the car */
  volvo(m, at, r) {
    ring(m, at, .003, r * .74, r * .92, 32, CHROME);
    const a = Math.SQRT1_2, p = l => l.map(([x, y]) => [x * r, y * r]);
    line(m, at, .003, p([[.62 * a, .62 * a + .06], [1.12 * a, 1.12 * a + .06]]), r * .15, CHROME);
    fill(m, at, .0032, p([[.98, 1.02], [.5, 1.02], [.62, .88], [.84, .88], [.84, .66], [.98, .54]]), CHROME);
    fill(m, at, .004, p([[-.92, -.19], [.92, -.19], [.92, .19], [-.92, .19]]), NAVY);
    const s = r * .24;
    letters(m, (u, v, h) => at(u, v - s / 2, h), 'VOLVO', s, { bold: .2, wide: r * 1.5, mat: WHITE, h: .0052 });
  },
  /** the T */
  tesla(m, at, r) {
    const p = l => l.map(([x, y]) => [x * r, y * r]), both = l => [...l, ...[...l].reverse().filter(q => q[0] > 1e-9).map(([x, y]) => [-x, y])];
    const crown = arc(0, -1.62, 2.62, 2.62, 90, 69, 6), under = arc(0, -1.62, 2.48, 2.48, 70, 90, 6);
    const cap = [...crown, ...under]; // the thin arch above
    for (const s of [1, -1]) fill(m, at, .003, p(cap.map(([x, y]) => [x * s, y])), CHROME);
    const body = both([[0, -1], [.2, .1], [.27, .5], [.62, .44], [.76, .28], [.86, .62], [.45, .755], [.17, .79], [0, .56]]);
    fill(m, at, .003, p(body), CHROME);
  },
  /** star in a ring */
  mercedes(m, at, r) {
    ring(m, at, .003, r * .9, r, 36, CHROME);
    for (let k = 0; k < 3; k++) { // each ray is folded along its middle
      const t = (90 + k * 120) * TAU / 360, q = (a, d, h) => at(Math.cos(t + a) * d * r, Math.sin(t + a) * d * r, h);
      for (const s of [1, -1]) {
        const f = [q(0, 0, .009), q(0, .92, .004), q(s * Math.PI / 3, .16, .003)], o = s > 0 ? [f[0], f[1], f[2]] : [f[0], f[2], f[1]];
        const n = norm(cross(sub(o[1], o[0]), sub(o[2], o[0]))), i = o.map(v => m.vert(v, n, [v[2], v[1]], CHROME[1], CHROME[0], CHROME[2]));
        m.tri(...i);
      }
    }
  },
  /** the boat on an upright red shield, as on the grille of the VAZ-2106 */
  lada(m, at, r) {
    const p = l => l.map(([x, y]) => [x * r, y * r]), frame = [[-.56, -1], [.56, -1], [.66, -.86], [.66, .86], [.56, 1], [-.56, 1], [-.66, .86], [-.66, -.86]];
    fill(m, at, .002, p(frame), RED);
    line(m, at, .003, p([...frame, frame[0]]), r * .12, CHROME);
    fill(m, at, .0035, p([[-.46, -.3], [.3, -.3], [.5, -.02], [.18, -.12], [-.5, -.12]]), CHROME); // hull
    fill(m, at, .0035, p([[-.08, -.04], [.02, -.04], [.02, .74], [-.08, .74]]), CHROME); // mast
    fill(m, at, .0035, p([[.08, .02], [.42, .1], [.34, .42], [.08, .68], [.17, .34]]), CHROME); // sail
    line(m, at, .0035, p([[-.46, -.5], [.46, -.5]]), r * .09, CHROME);
  },
};
/** A maker's emblem, `size` metres across (upright for tesla and lada, across for the others). */
export function emblem(m, at, maker, size) {
  if (SHOWN) EMBLEM[maker](m, at, size / 2);
}
