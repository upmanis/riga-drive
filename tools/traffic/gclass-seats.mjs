// Seats and steering wheel of the G 63, and the small tools its cabin is drawn with. See gclass-cabin.mjs.
import earcut from 'earcut';
import { M, add, cross, sub } from './kit.mjs';
import { ALLOY } from './gclass-lines.mjs';
import { emblem, flat } from './badges.mjs';

const R = M.RUBBER;
export const HIDE = [R, [.026, .026, .028], [0, 0]], RED = [R, [.105, .025, .019], [0, 0]], DEEP = [R, [.07, .017, .013], [0, 0]];
export const CARPET = [R, [.014, .013, .013], [0, 0]], SATIN = [M.CHROME, [.34, .34, .35], [0, 0]], GLOSSY = [M.TLAMP, [.012, .013, .015], [0, 0]];

/** a closed body from rings of points, one after another; it is turned so that its outside is seen. ends: which of the two to close; cap: their triangles,
 * if the ring is hollow somewhere */
export function loft(s, l, mat, ends = [1, 1], cap = l[0].slice(2).map((_, i) => [0, i + 1, i + 2])) {
  const t = [], n = l[0].length, pick = typeof mat === 'function' ? mat : () => mat;
  for (let j = 0; j + 1 < l.length; j++) for (let i = 0; i < n; i++) {
    const k = (i + 1) % n, f = pick(i, j);
    t.push([l[j][i], l[j][k], l[j + 1][k], f, 1], [l[j][i], l[j + 1][k], l[j + 1][i], f, 1]);
  }
  for (const [e, ring] of [[1, l.at(-1)], [0, l[0]]]) for (const [a, b, c] of cap)
    t.push([ring[a], ...(e ? [ring[b], ring[c]] : [ring[c], ring[b]]), pick(-1, e), ends[e]]);
  const o = l[0][0]; // measured from a corner, the sum of the pieces is the volume: below nought, if the inside were seen
  let v = 0;
  for (const [a, b, c] of t) {
    const n3 = cross(sub(b, o), sub(c, o)), p = sub(a, o);
    v += p[0] * n3[0] + p[1] * n3[1] + p[2] * n3[2];
  }
  for (const [a, b, c, f, on] of t) if (on && f) v > 0 ? s.tri(a, b, c, f) : s.tri(a, c, b, f);
}
/** an outline [u, v] drawn from depth a to depth b, with its front edge set back by r; at(u, v, depth) is the place in the car */
export function slab(s, at, l, a, b, mat, r = 0, ends = [0, 1]) {
  const c = [0, 1].map(k => l.reduce((t, p) => t + p[k], 0) / l.length), size = Math.max(...l.map(p => Math.hypot(p[0] - c[0], p[1] - c[1])));
  const ring = (d, k) => l.map(([u, v]) => at(c[0] + (u - c[0]) * k, c[1] + (v - c[1]) * k, d));
  const area = q => q.reduce((t, [u, v], i) => t + u * q[(i + 1) % q.length][1] - v * q[(i + 1) % q.length][0], 0), t = earcut(l.flat()), cap = [];
  for (let i = 0; i < t.length; i += 3) {
    const q = t.slice(i, i + 3);
    cap.push(area(q.map(k => l[k])) * area(l) > 0 ? q : q.reverse());
  }
  const deep = r * Math.sign(b - a);
  loft(s, r ? [ring(a, 1), ring(b - deep, 1), ring(b, 1 - r / size)] : [ring(a, 1), ring(b, 1)], mat, ends, cap);
}
/** a flat piece that looks towards `out` */
export const face = (s, p, out, mat) => {
  const n = cross(sub(p[1], p[0]), sub(p.at(-1), p[0])), q = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? [...p].reverse() : p;
  for (let i = 1; i + 1 < q.length; i++) s.tri(q[0], q[i], q[i + 1], mat);
};
/** a bent bar: a line of points with a ring of n corners round each; side: a direction across the whole bar */
export function bar(s, l, r, mat, { n = 7, side = [0, 1, 0], shut = false } = {}) {
  const N = l.length, unit = v => { const d = Math.hypot(...v) || 1; return v.map(q => q / d); };
  const rings = l.map((p, i) => {
    const a = l[shut ? (i + N - 1) % N : Math.max(0, i - 1)], b = l[shut ? (i + 1) % N : Math.min(N - 1, i + 1)];
    const u = unit(cross(sub(b, a), side)), w = unit(cross(u, sub(b, a))), q = typeof r === 'function' ? r(i) : r;
    return Array.from({ length: n }, (_, k) => {
      const t = k / n * Math.PI * 2;
      return add(p, u.map((v, j) => (v * Math.cos(t) + w[j] * Math.sin(t)) * q));
    });
  });
  loft(s, shut ? [...rings, rings[0]] : rings, mat, shut ? [0, 0] : [1, 1]);
}
export const disc = (u, v, r, n) => Array.from({ length: n }, (_, k) => [u + Math.cos(k / n * Math.PI * 2) * r, v + Math.sin(k / n * Math.PI * 2) * r]);

/** leather with upright pipes: x from -1 to 1, and how far it stands out */
const PIPES = Array.from({ length: 6 }, (_, k) => [[k * .4 - 1.05, .005], [k * .4 - 1, -.006], [k * .4 - .95, .005]]).flat().slice(1, -1),
  LAST = 3 + PIPES.length;

/** AMG front seat; x: its middle, [sy, sz]: where the hips are */
export function frontSeat(s, m, x, sy, sz) {
  // base with its rails
  loft(s, [[.62, .2, .2], [sy - .07, .235, .25]]
    .map(([y, w, d]) => [[-w, -d], [w, -d], [w, d + .02], [-w, d + .02]].map(([u, v]) => [x + u, y, sz + .03 + v])), HIDE, [0, 0]);
  // cushion, from the back to the front: raised sides, pipes between them
  const cushion = [[-.2, .245, -.03, 0, .1], [-.05, .26, .0, .035, .14], [.12, .265, .012, .05, .15], [.25, .262, .018, .04, .14], [.315, .25, 0, .02, .11],
    [.335, .235, -.035, .0, .06]];
  loft(s, cushion.map(([z, w, up, side, deep]) => {
    const y = sy + up;
    return [[-w * .9, y - deep], [-w, y - deep * .5], [-w * .98, y + side * .6], [-w * .84, y + side], [-w * .7, y + side * .35],
      ...PIPES.map(([u, h]) => [u * w * .62, y + h]), [w * .7, y + side * .35],
        [w * .84, y + side], [w * .98, y + side * .6], [w, y - deep * .5], [w * .9, y - deep]]
      .map(([u, v]) => [x + u, v, sz + z]);
  }), i => i > 3 && i < LAST + 2 ? RED : i === LAST + 6 ? HIDE : DEEP);
  // back rest: [height, half width, how far the sides stand forward, thickness, half width of the pipes]
  const back = [[-.06, .22, .02, .12, .6], [.08, .245, .06, .14, .6], [.24, .262, .075, .14, .58], [.4, .265, .07, .13, .58], [.52, .25, .05, .115, .6],
    [.6, .225, .025, .1, .62], [.645, .19, .005, .08, .62], [.66, .16, -.02, .045, .62]];
  const lean = y => sz - .16 - y * .27;
  loft(s, back.map(([y, w, side, d, in_]) => [[-w * .97, side * .55], [-w * .86, side], [-w * .7, side * .4],
    ...PIPES.map(([u, h]) => [u * w * in_, y < .62 ? h : 0]),
    [w * .7, side * .4], [w * .86, side], [w * .97, side * .55], [w, -d * .5], [w * .85, -d], [-w * .85, -d], [-w, -d * .5]]
    .map(([u, v]) => [x + u, sy + y, lean(y) + v])), i => i > 1 && i < LAST ? RED : i > LAST + 1 && i < LAST + 5 ? HIDE : DEEP);
  // plate in the back rest, below the head rest
  const at = (u, v, d) => [x + u, sy + .575 + v, lean(.575 + v) + d];
  slab(s, at, [[-.03, -.011], [.03, -.011], [.03, .011], [-.03, .011]], 0, .013, SATIN);
  // pocket behind it
  face(s, [[-.17, .1], [.17, .1], [.18, .36], [-.18, .36]].map(([u, y]) => [x + u, sy + y, lean(y) - .152]), [0, 0, -1], DEEP);
  headRest(s, x, sy + .705, lean(.7) - .035, .135, .1, true);
  // buttons that move the seat are on the door; the belt lock stands beside the seat
  const g = Math.sign(x);
  bar(s, [[x - g * .262, sy - .1, sz - .16], [x - g * .262, sy + .05, sz - .13]], .014, HIDE, { n: 5, side: [1, 0, 0] });
}
/** y: its lower edge */
function headRest(s, x, y, z, w, h, posts) {
  if (posts) for (const g of [-.055, .055]) bar(s, [[x + g, y - .07, z + .012], [x + g, y + .02, z]], .007, ALLOY, { n: 5, side: [1, 0, 0] });
  loft(s, [[0, .82, .035, .045], [.02, .95, .05, .05], [h * .55, 1, .055, .05], [h, .95, .048, .045], [h + .03, .8, .025, .03]].map(([v, k, f, b]) =>
    [[-.72, f], [0, f + .006], [.72, f], [1, f * .1], [.8, -b], [-.8, -b], [-1, f * .1]].map(([u, d]) => [x + u * w * k, y + v, z + d - v * .15])),
  i => i < 2 ? RED : DEEP);
}

/** a cushion: outline [z, y] drawn from x0 to x1, with soft ends */
const pad = (s, x0, x1, l, mat, seams = 0) => {
  const c = [0, 1].map(k => l.reduce((t, p) => t + p[k], 0) / l.length);
  const seam = Array.from({ length: seams }, (_, k) =>
    x0 + (x1 - x0) * (.5 + (k - (seams - 1) / 2) * .16)).flatMap(x => [[x - .008, 1], [x, .95], [x + .008, 1]]);
  loft(s, [[x0, .8], [x0 + .012, .94], [x0 + .035, 1], ...seam, [x1 - .035, 1], [x1 - .012, .94], [x1, .8]].map(([x, k]) =>
    l.map(([z, y]) => [x, c[1] + (y - c[1]) * (k * .5 + .5), c[0] + (z - c[0]) * (k * .3 + .7)])), mat);
};
/** rear bench for three; y, z: where the hips are, w: half width, floor: below its feet */
export function bench(s, y, z, w, floor) {
  loft(s, [floor, y - .12].map(h => [[-w + .02, z - .1], [w - .02, z - .1], [w - .02, z + .26], [-w + .02, z + .26]].map(([x, q]) => [x, h, q])), HIDE, [0, 0]);
  const seat = [[z - .24, y - .14], [z + .28, y - .14], [z + .325, y - .09], [z + .32, y - .01], [z + .27, y + .025], [z + .1, y + .015], [z - .24, y - .01]];
  const p = (h, d) => [z - .2 - (h - y) * .22 + d, h];
  const rest = [p(y - .02, -.1), p(y - .02, .02), p(y + .1, .045), p(y + .25, .05), p(y + .4, .035), p(y + .52, .01), p(y + .545, -.03), p(y + .52, -.09)];
  for (const [a, b] of [[-w, -.19], [-.186, .186], [.19, w]]) {
    const seams = a * b > 0 ? 4 : 0;
    pad(s, a, b, seat, i => i === 3 || i === 4 || i === 5 ? RED : DEEP, seams);
    pad(s, a, b, rest, i => i === 7 || i === 6 ? HIDE : i > 0 && i < 4 ? RED : DEEP, seams);
  }
  for (const x of [-.47, .47]) headRest(s, x, y + .565, z - .345, .13, .1, true);
  headRest(s, 0, y + .55, z - .345, .11, .05, false);
}

/** AMG wheel with a flat lower edge; [x, y, z]: its middle, slope: how much its top lies away from the driver, post: where the column ends */
export function steering(s, m, [x, y, z], r, post) {
  const S = .37, C = Math.sqrt(1 - S * S), at = (u, v, d = 0) => [x + u, y + v * C + d * S, z + v * S - d * C]; // d: towards the driver
  const low = -.8 * r, rim = [], a0 = -.93;
  for (let k = 0; k <= 26; k++) {
    const a = a0 + (Math.PI - 2 * a0) * k / 26;
    rim.push([Math.cos(a) * r, Math.max(low - .004, Math.sin(a) * r)]);
  }
  rim.push([-.05, low - .008], [.05, low - .008]);
  const grip = i => .0155 + (Math.abs(rim[i][0]) > .13 && rim[i][1] < .09 ? .0025 : 0);
  const n = at(0, 0, 1).map((v, i) => v - [x, y, z][i]);
  bar(s, rim.map(([u, v]) => at(u, v)), grip, HIDE, { n: 7, side: n, shut: true });
  // a red mark at its top
  face(s, [at(-.008, r - .008, .0148), at(.008, r - .008, .0148), at(.008, r + .009, .0142), at(-.008, r + .009, .0142)],
    sub(at(0, 0, 1), at(0, 0)), [R, [.4, .02, .02], [0, 0]]);
  // hub, and three spokes of two bars each
  slab(s, at, [[-.05, -.062], [.05, -.062], [.078, -.02], [.075, .035], [.045, .055], [-.045, .055], [-.075, .035], [-.078, -.02]], -.035, .02, HIDE, .014);
  const spoke = (a, b, w, mat) => {
    const d = [b[0] - a[0], b[1] - a[1]], q = Math.hypot(...d), o = [-d[1] / q * w, d[0] / q * w];
    slab(s, at, [[a[0] + o[0], a[1] + o[1]], [b[0] + o[0], b[1] + o[1]], [b[0] - o[0], b[1] - o[1]], [a[0] - o[0], a[1] - o[1]]], -.012, .008, mat);
  };
  for (const g of [1, -1]) {
    spoke([g * .06, .022], [g * (r - .008), .03], .011, SATIN);
    spoke([g * .06, -.018], [g * (r - .01), -.008], .011, SATIN);
    slab(s, at, [[.082, -.006], [.135, .002], [.135, .02], [.082, .012]].map(p => [g * p[0], p[1]]), -.01, .006, GLOSSY); // keys between the bars
    spoke([g * .024, -.05], [g * .03, low], .009, SATIN);
    slab(s, at, disc(g * .073, -.07, .021, 10), -.012, .014, i => i < 0 ? GLOSSY : ALLOY); // round switches of the AMG
    slab(s, at, [[.1, -.02], [.15, .01], [.15, .055], [.12, .06], [.095, .03]].map(p => [g * p[0], p[1]]), -.04, -.034, ALLOY, 0, [1, 1]); // paddles
    bar(s, [at(g * .03, .0, -.05), at(g * .165, .018, -.06)], .007, HIDE, { n: 5, side: n }); // stalks
  }
  emblem(m, flat(at(0, -.002, .0215), sub(at(0, 0, 1), at(0, 0))), 'mercedes', .05);
  bar(s, [at(0, 0, -.03), post], .034, HIDE, { n: 9, side: [1, 0, 0] });
}
