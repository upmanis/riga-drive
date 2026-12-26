// Seats and steering wheel of the G 63, and the small tools its cabin is drawn with. See gclass-cabin.mjs.
import earcut from 'earcut';
import { M, add, cross, sub } from './kit.mjs';
import { ALLOY, DARK } from './gclass-lines.mjs';
import { emblem, flat } from './badges.mjs';

const R = M.RUBBER, tone = (...c) => [R, c, [0, 0]];
export const HIDE = tone(.026, .026, .028), SOFT = tone(.042, .043, .047), CARPET = tone(.014, .013, .014), PALE = tone(.37, .38, .39);
const BUTTON = [[-.012, -.018], [.012, -.018], [.012, .018], [-.012, .018]], LOCK = tone(.4, .03, .03); // of the belts
export const SKY = tone(.12, .33, .43), GLOW = [M.TLAMP, [.02, .3, .4], [0, .7]], GLOSSY = [M.TLAMP, [.012, .013, .015], [0, 0]];
export const SILVER = [M.METAL, [.25, .255, .265], [0, 0]], SATIN = [M.CHROME, [.34, .34, .35], [0, 0]];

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

/** a flat rim: from the outline `out` to the smaller outline `inn` at depth d, with walls down to the depths a and b; corners as many in both */
export function frame(s, at, out, inn, a, d, b, mat, wall = mat) {
  const c = [0, 1].map(k => out.reduce((t, p) => t + p[k], 0) / out.length), O = at(...c, 0), F = sub(at(...c, 1), O);
  out.forEach((p, i) => {
    const k = (i + 1) % out.length, q = out[k], [P, Q] = [inn[i], inn[k]], away = sub(at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0), O);
    face(s, [at(...p, d), at(...q, d), at(...Q, d), at(...P, d)], F, mat);
    if (a !== d) face(s, [at(...p, a), at(...q, a), at(...q, d), at(...p, d)], away, mat);
    if (b !== d) face(s, [at(...P, d), at(...Q, d), at(...Q, b), at(...P, b)], away.map(v => -v), wall);
  });
}
/** round air vent with the blades of a turbine; at(u, v, depth) */
export function turbine(s, at, r, blue) {
  const n = 12, turn = k => disc(0, 0, r * k, n), out = sub(at(0, 0, 1), at(0, 0, 0));
  frame(s, at, turn(1), turn(.88), 0, .012, .001, SATIN, blue ? GLOW : DARK);
  face(s, turn(.88).map(p => at(...p, .001)), out, DARK);
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2, p = (q, b, d) => at(Math.cos(a + b) * q * r, Math.sin(a + b) * q * r, d);
    face(s, [p(.36, -.12, .005), p(.8, -.05, .009), p(.8, .05, .006), p(.36, .12, .003)], out, SATIN);
  }
  slab(s, at, [[-.34, 0], [-.24, -.15], [.24, -.15], [.34, 0], [.24, .15], [-.24, .15]].map(p => p.map(v => v * r)), .002, .011, SILVER);
}
/**
 * A piece of another leather on a seat. prof: line [z, y] along the middle of the seat; x: its middle; l: convex outline [across, along the line]; h: how
 * far it lies above; up: roughly outwards, [z, y]
 */
function decal(s, prof, x, l, h, mat, up) {
  const long = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const off = prof.map((p, k) => { // the line moved out by h, without gaps at its bends
    const a = prof[Math.max(0, k - 1)], b = prof[Math.min(prof.length - 1, k + 1)], d = long(a, b), n = [(a[1] - b[1]) / d, (b[0] - a[0]) / d];
    const g = n[0] * up[0] + n[1] * up[1] > 0 ? h : -h;
    return [p[0] + n[0] * g, p[1] + n[1] * g];
  });
  let t = 0;
  for (let k = 0; k + 1 < prof.length; k++) {
    const [a, b] = [off[k], off[k + 1]], d = long(prof[k], prof[k + 1]), e = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
    const n = -e[1] * up[0] + e[0] * up[1] > 0 ? [-e[1], e[0]] : [e[1], -e[0]];
    let q = l;
    for (const [g, m] of [[1, t], [-1, t + d]]) q = q.flatMap((p, i) => {
      const r = q[(i + 1) % q.length], A = g * (p[1] - m), B = g * (r[1] - m), w = A / (A - B), o = A >= 0 ? [p] : [];
      return A * B < 0 ? [...o, [p[0] + (r[0] - p[0]) * w, p[1] + (r[1] - p[1]) * w]] : o;
    });
    if (q.length > 2) face(s, q.map(([u, v]) => [x + u, a[1] + e[1] * (v - t), a[0] + e[0] * (v - t)]), [0, n[1], n[0]], mat);
    t += d;
  }
}
/** pale middle of a seat from t0 to t1, half as wide as w0 there and w1 here, with n slanted black pipes; g: which way they step */
function middle(s, prof, x, up, [t0, t1], [w0, w1], n, g, round) {
  const wide = t => w0 + (w1 - w0) * (t - t0) / (t1 - t0), L = t1 - t0, c = .05;
  const end = round < 0 ? [[-w0 + c * .7, t0], [w0 - c * .7, t0], [w0, t0 + c], [w1, t1], [-w1, t1], [-w0, t0 + c]]
    : [[-w0, t0], [w0, t0], [w1, t1 - c], [w1 - c * .7, t1], [-w1 + c * .7, t1], [-w1, t1 - c]];
  decal(s, prof, x, end, .003, PALE, up);
  for (let k = 0; k < n; k++) {
    const t = t0 + L * (k + 1) / (n + 1), w = wide(t) + .003, q = (l) => decal(s, prof, x, l.map(([u, v]) => [g * u * w, t + v]), .0055, HIDE, up);
    q([[-1, -.018], [.25, -.012], [.25, .012], [-1, .004]]);
    q([[.25, -.012], [.42, .01], [.42, .017], [.25, .012]]);
    q([[.42, .01], [1, .013], [1, .019], [.42, .017]]);
  }
}

/** AMG front seat; x: its middle, [sy, sz]: where the hips are */
export function frontSeat(s, m, x, sy, sz) {
  const g = Math.sign(x);
  loft(s, [[.62, .2, .2], [sy - .07, .235, .25]].map(([y, w, d]) => [[-w, -d], [w, -d], [w, d + .02], [-w, d + .02]].map(([u, v]) => [x + u, y, sz + .03 + v])),
    HIDE, [0, 0]);
  // cushion, from the back to the front: [z, half width, height of the middle, how much higher the sides are, depth]
  const cushion = [[-.2, .24, -.03, .01, .1], [-.08, .262, -.005, .035, .13], [.06, .27, .006, .05, .14], [.18, .27, .014, .046, .14],
    [.26, .262, .012, .03, .13], [.31, .25, -.004, .012, .11], [.335, .235, -.04, 0, .06]];
  loft(s, cushion.map(([z, w, up, side, deep]) => {
    const y = sy + up;
    return [[-.86, -deep], [-.98, -deep * .55], [-1, side * .35], [-.93, side * .9], [-.84, side], [-.74, side * .55], [-.66, 0],
      [.66, 0], [.74, side * .55], [.84, side], [.93, side * .9], [1, side * .35], [.98, -deep * .55], [.86, -deep]]
      .map(([u, v]) => [x + u * w, y + v, sz + z]);
  }), HIDE);
  middle(s, cushion.map(([z, , up]) => [sz + z, sy + up]).slice(1), x, [0, 1], [.05, .395], [.165, .165], 2, g, 1);
  // back rest: [height, half width, how far the sides stand forward, thickness, bulge of the shell behind]
  const back = [[-.06, .2, .02, .11, .0], [.05, .235, .055, .13, .015], [.17, .256, .075, .13, .03], [.3, .268, .08, .125, .035], [.41, .266, .07, .115, .035],
    [.5, .246, .048, .105, .03], [.57, .212, .026, .09, .02], [.62, .178, .01, .075, .01], [.655, .15, -.005, .055, .004], [.668, .125, -.025, .03, 0]];
  const lean = y => sz - .16 - y * .27;
  loft(s, back.map(([y, w, side, d, o]) => [[-1, side * .35], [-.95, side * .9], [-.86, side], [-.76, side * .5], [-.66, 0], [.66, 0], [.76, side * .5],
    [.86, side], [.95, side * .9], [1, side * .35], [.99, -d * .5], [.86, -d * .9], [.5, -d - o * .8], [0, -d - o],
    [-.5, -d - o * .8], [-.86, -d * .9], [-.99, -d * .5]]
    .map(([u, v]) => [x + u * w, sy + y, lean(y) + v + (y > .65 ? -.02 : 0)])), HIDE);
  middle(s, back.slice(0, 8).map(([y]) => [lean(y), sy + y]), x, [1, 0], [.1, .54], [.162, .125], 3, g, 1);
  const at = (u, v, d) => [x + u, sy + .56 + v, lean(.56 + v) + d];
  slab(s, at, [[-.024, -.007], [.024, -.007], [.024, .007], [-.024, .007]], 0, .006, SATIN);
  // pocket behind it, with a soft upper edge
  const behind = (u, v, d) => [x + u, sy + v, lean(v) - .165 - d + Math.abs(u) * .06];
  slab(s, behind, [[-.15, .07], [.15, .07], [.17, .3], [0, .325], [-.17, .3]], -.04, .012, SOFT, .008);
  headRest(s, x, sy + .7, lean(.7) - .03, .137, .125, true);
  // screen for those behind, on the posts of the head rest
  const [Y, Z] = [sy + .69, lean(.7) - .145], pic = (u, v, d) => [x + u, Y + v, Z - d - v * .12];
  slab(s, pic, [[-.125, -.07], [.125, -.07], [.125, .085], [-.125, .085]], -.014, 0, i => i < 0 ? GLOSSY : HIDE, .003, [1, 1]);
  bar(s, [[x, Y + .01, Z + .014], [x, Y + .01, Z + .1]], .016, HIDE, { n: 6 });
  // belt lock
  bar(s, [[x - g * .272, sy - .1, sz - .16], [x - g * .272, sy + .045, sz - .13]], .013, HIDE, { n: 5, side: [1, 0, 0] });
  slab(s, (u, v, d) => [x - g * .272 + u, sy + .045 + d, sz - .13 + v], BUTTON, 0, .012, LOCK);
}
/** y: its lower edge */
function headRest(s, x, y, z, w, h, posts) {
  if (posts) for (const g of [-.055, .055]) bar(s, [[x + g, y - .07, z + .012], [x + g, y + .02, z]], .007, ALLOY, { n: 5, side: [1, 0, 0] });
  loft(s, [[0, .8, .03, .04], [.018, .94, .05, .052], [h * .55, 1, .058, .055], [h + .01, .9, .034, .04], [h + .03, .74, .012, .02]]
    .map(([v, k, f, b]) => [[-.78, f * .82], [-.4, f], [.4, f], [.78, f * .82], [1, f * .1], [.88, -b * .8], [.4, -b], [-.4, -b], [-.88, -b * .8], [-1, f * .1]]
      .map(([u, d]) => [x + u * w * k, y + v, z + d - v * .15])), HIDE);
}

/** a cushion: outline [z, y] drawn from x0 to x1, with soft ends */
const pad = (s, x0, x1, l, mat) => {
  const c = [0, 1].map(k => l.reduce((t, p) => t + p[k], 0) / l.length);
  loft(s, [[x0, .72], [x0 + .012, .9], [x0 + .04, 1], [x1 - .04, 1], [x1 - .012, .9], [x1, .72]].map(([x, k]) =>
    l.map(([z, y]) => [x, c[1] + (y - c[1]) * (k * .5 + .5), c[0] + (z - c[0]) * (k * .3 + .7)])), mat);
};
/** rear bench for three; y, z: where the hips are, w: half width, floor: below its feet */
export function bench(s, y, z, w, floor) {
  loft(s, [floor, y - .12].map(h => [[-w + .02, z - .1], [w - .02, z - .1], [w - .02, z + .26], [-w + .02, z + .26]].map(([x, q]) => [x, h, q])), HIDE, [0, 0]);
  const seat = [[z - .24, y - .14], [z + .28, y - .14], [z + .325, y - .1], [z + .335, y - .04], [z + .315, y + .005], [z + .26, y + .026], [z + .1, y + .012],
    [z - .24, y - .01]];
  const p = (h, d) => [z - .2 - (h - y) * .22 + d, h];
  const rest = [p(y - .02, -.1), p(y - .02, .02), p(y + .1, .045), p(y + .25, .05), p(y + .4, .035), p(y + .5, .014), p(y + .54, -.02), p(y + .52, -.09)];
  for (const [a, b] of [[-w, -.19], [-.186, .186], [.19, w]]) {
    pad(s, a, b, seat, HIDE);
    pad(s, a, b, rest, HIDE);
    if (a * b < 0) continue;
    const x = (a + b) / 2, g = Math.sign(x);
    middle(s, [[z - .24, y - .01], [z + .1, y + .012], [z + .26, y + .026], [z + .315, y + .005]], x - g * .02, [0, 1], [.13, .5], [.19, .19], 3, g, 1);
    middle(s, rest.slice(1, 6), x - g * .02, [1, 0], [.05, .45], [.19, .175], 4, g, 1);
  }
  for (const x of [-.47, .47]) headRest(s, x, y + .565, z - .345, .13, .1, true);
  headRest(s, 0, y + .55, z - .345, .11, .05, false);
  for (const x of [-.17, .17]) slab(s, (u, v, d) => [x + u, y + .02 + d, z - .13 + v], BUTTON, -.03, .02, LOCK);
}

/** AMG wheel with a flat lower edge; [x, y, z]: its middle, post: where the column ends */
export function steering(s, m, [x, y, z], r, post) {
  const S = .37, C = Math.sqrt(1 - S * S), at = (u, v, d = 0) => [x + u, y + v * C + d * S, z + v * S - d * C]; // d: towards the driver
  const low = -.8 * r, rim = [], a0 = -.93, n = sub(at(0, 0, 1), at(0, 0));
  for (let k = 0; k <= 26; k++) {
    const a = a0 + (Math.PI - 2 * a0) * k / 26;
    rim.push([Math.cos(a) * r, Math.max(low - .004, Math.sin(a) * r)]);
  }
  rim.push([-.05, low - .008], [.05, low - .008]);
  const grip = i => .0185 + (Math.abs(rim[i][0]) > .13 && rim[i][1] < .09 ? .003 : 0);
  bar(s, rim.map(([u, v]) => at(u, v)), grip, HIDE, { n: 6, side: n, shut: true });
  face(s, [at(-.007, r - .008, .0195), at(.007, r - .008, .0195), at(.007, r + .009, .0195), at(-.007, r + .009, .0195)], n, SOFT); // a mark at its top
  // hub: a round cushion with the star in a silver ring
  loft(s, [[.07, -.035], [.074, -.005], [.066, .014], [.05, .022]].map(([q, d]) => disc(0, -.004, q, 16).map(p => at(...p, d))), HIDE, [0, 1]);
  emblem(m, flat(at(0, 0, .0225), n), 'mercedes', .062);
  for (const g of [1, -1]) {
    const G = l => l.map(p => [g * p[0], p[1]]);
    slab(s, at, G([[.05, -.045], [r - .012, -.02], [r - .006, .03], [.055, .035]]), -.014, .004, HIDE); // the side: black, with two rows of keys
    slab(s, at, G([[.082, .008], [.15, .012], [.153, .026], [.084, .024]]), .004, .008, GLOSSY);
    slab(s, at, G([[.08, -.022], [.146, -.01], [.149, .005], [.081, .001]]), .004, .008, GLOSSY);
    slab(s, at, G([[.09, .0135], [.143, .0165], [.143, .0185], [.09, .0155]]), .008, .009, SATIN);
    slab(s, at, G([[.012, -.066], [.05, -.056], [.04, low + .004], [.012, low + .002]]), -.012, .008, SILVER, .004); // the double bar below
    slab(s, at, disc(g * .083, -.062, .019, 10), -.014, .014, i => i < 0 ? GLOSSY : SATIN); // round switches of the AMG
    slab(s, at, G([[.1, -.02], [.155, .01], [.155, .055], [.125, .06], [.095, .03]]), -.04, -.034, SATIN, 0, [1, 1]); // paddles
    bar(s, [at(g * .03, -.03, -.05), at(g * .16, -.035, -.06)], .009, HIDE, { n: 6, side: n }); // stalks
  }
  slab(s, at, [[-.012, -.07], [.012, -.07], [.012, low], [-.012, low]], -.012, .002, DARK);
  bar(s, [at(0, 0, -.03), post], .042, HIDE, { n: 9, side: [1, 0, 0] });
}
