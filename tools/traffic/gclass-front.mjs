// Front of the G 63: bonnet, wings, front panel, bumper, grille, lamps, windscreen, wipers. Measured in photos of the real car. See gclass.mjs.
import earcut from 'earcut';
import { M, MAT, box, cr, curve, mix, norm, plate, smooth, tube } from './kit.mjs';
import { PAINT, BLACK, DARK, ALLOY, PLASTIC, SCREEN, FOOT, HEAD, ROUND, xy, zy, soft, rect, wide, front } from './gclass-lines.mjs';
import { SHOWN, emblem, flat, letters } from './badges.mjs';

const GLOSS = [MAT.lens[0], [.012, .013, .015], [0, 0]], SMOKE = [MAT.lens[0], [.03, .036, .042], [0, 0]], NIGHT = [M.CHROME, [.14, .142, .15], [0, 0]];
const HOOP = [M.CHROME, [.05, .051, .055], [0, 0]];
const AMBER = [MAT.amber[0], [.2, .07, .015], MAT.amber[2]], LENS = [MAT.head[0], [.13, .14, .16], MAT.head[2]];
const PANE = soft(wide(.768, .7, 1.37, 1.842), .06, 4);
/** z of the windscreen at a height */
const screen = y => mix(...SCREEN, (y - FOOT) / (HEAD - ROUND - FOOT));
const BACK = .8, NOSE = 1.965; // where the wings begin, and where the body turns into the front panel

/** cuts into the skin, before it is finished: wings and nose are made anew in nose() */
export const cuts = ({ k, c }) => {
  k.fill(zy, rect(NOSE, .3, 2.4, 1.5), null, () => true).fill(zy, rect(BACK, 1.07, 2.4, 1.5), null, () => true);
  c.fill(xy, PANE, BLACK, front).fill(xy, soft(wide(.752, .686, 1.385, 1.829), .05, 4), MAT.glass, front);
};

// ---- outlines ----
/** an outline moved inwards by d; corners run counter-clockwise seen from the front */
const inset = (l, d) => l.map((p, i) => {
  const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length];
  const way = (u, v) => { const w = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(u[1] - v[1]) / w, (v[0] - u[0]) / w]; };
  const u = way(a, p), v = way(p, b), k = d / Math.max(.5, 1 + u[0] * v[0] + u[1] * v[1]);
  return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k];
});
/** triangles of an outline with a hole, counter-clockwise */
const mesh = (l, hole = []) => {
  const p = [...l, ...hole], t = earcut(p.flat(), hole.length ? [l.length] : []), o = [];
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [p[t[i]], p[t[i + 1]], p[t[i + 2]]], w = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(w) > 1e-10) o.push(w > 0 ? [a, b, c] : [a, c, b]);
  }
  return o;
};
/** the same outline with points where it crosses the middle of the car */
const split = l => l.flatMap((p, i) => {
  const q = l[(i + 1) % l.length];
  return p[0] * q[0] < 0 ? [p, [0, mix(p[1], q[1], p[0] / (p[0] - q[0]))]] : [p];
});
const GRILLE = split(soft([[-.437, .828], [.437, .828], [.451, 1.079], [-.451, 1.079]], .07, 5));
/** divides the long edges, so that the outline can follow the bent bumper */
const dense = l => l.flatMap((p, i) => {
  const q = l[(i + 1) % l.length], n = i % 4 === 3 ? EDGES[i >> 2] : 1;
  return Array.from({ length: n }, (_, j) => [mix(p[0], q[0], j / n), mix(p[1], q[1], j / n)]);
});
const EDGES = [2, 5, 1, 1, 6, 1]; // into how many parts, from corner to corner
const INTAKE = dense(soft([[.508, .57], [.604, .466], [.89, .468], [.908, .5], [.905, .664], [.508, .664]], .03, 3));
const MOUTH = dense(soft([[.568, .604], [.64, .508], [.868, .5], [.882, .514], [.888, .65], [.568, .65]], .022, 3));

// ---- bonnet and wings ----
/** height of the upper edge of the wings */
const crest = curve([[.8, 1.247], [1.1, 1.215], [1.44, 1.182], [1.8, 1.141], [2, 1.12], [2.2, 1.118]]);
const under = z => mix(crest(z) + .01, 1.135, smooth(1.8, 2.08, z)), fold = z => 1.186 + .108 * (2.07 - z); // the bonnet: its lower edge, and its sharp fold
/** the bonnet from above: f from the middle to the side, r from the rear to the front; t 0 is the lower edge, 1 the fold */
const plan = (f, r, t) => {
  const c = .66, F = f < c ? [f / c * mix(.49, .465, t), mix(2.096, 2.056, t) - .006 * (f / c) ** 2] :
    [mix(mix(.49, .465, t), mix(.69, .66, t), (f - c) / (1 - c)), mix(mix(2.09, 2.05, t), mix(1.87, 1.845, t), (f - c) / (1 - c))];
  const R = [f * mix(.838, .802, t), .815 + mix(.01, .06, t) * f ** 4];
  return [mix(R[0], F[0], r) + .1 * r * (1 - r) * f, mix(R[1], F[1], r)];
};
const dome = (x, z, f, r) => {
  const broad = smooth(.1, .22, x) * (1 - smooth(.44, .68, x)) * smooth(2, 1.45, z);
  return fold(z) + (.01 * (1 - f * f) + .022 * broad) * mix(.2, 1, smooth(.8, 1.35, z)) * (1 - r ** 8);
};

/** the bumper from above, from the wheel arch to the middle: [x, z, direction it faces] */
const PLAN = (() => {
  const l = cr([[.97, 1.92], [.96, 1.985], [.928, 2.045], [.868, 2.105], [.785, 2.157], [.67, 2.21], [.5, 2.257], [.28, 2.28], [0, 2.285]], 2);
  return l.map(([x, z], i) => {
    const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], n = norm([b[1] - a[1], 0, a[0] - b[0]]);
    return i === l.length - 1 ? [0, z, 0, 1] : [x, z, n[0], n[2]];
  });
})();
const RISE = [[.4, .1], [.403, .05], [.412, .022], [.432, .005], [.46, 0], [.712, 0], [.735, .006], [.75, .022], [.761, .06], [.768, .165]];
/** where the bumper ends at the wheel: it is the front edge of the arch */
const archway = y => 1.875 - (y - .6) * .2;
/** z of the bumper at a place on its front */
const skin = (x, y) => {
  const j = Math.min(RISE.length - 2, Math.max(0, RISE.findIndex(q => q[0] >= y) - 1)), [[a, u], [b, v]] = [RISE[j], RISE[j + 1]];
  const d = mix(u, v, (y - a) / (b - a)), l = PLAN.map(([X, z, p, q]) => [X - p * d, z - q * d]), X = Math.abs(x);
  const i = Math.max(1, l.findIndex(p => p[0] <= X)), t = (X - l[i][0]) / (l[i - 1][0] - l[i][0]);
  return mix(l[i][1], l[i - 1][1], t);
};

/** the parts of their own */
export function nose({ m, s, pair, bumper }) {
  /** a skin through rings of points, which run counter-clockwise seen from outside, from the outer ring to the inner one */
  const loft = (R, mats, one) => {
    for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < R[j].length; i++) {
      const n = (i + 1) % R[j].length, mat = typeof mats === 'function' ? mats(j, i) : Array.isArray(mats[0]) ? mats[j] : mats;
      if (one) s.quad(R[j][i], R[j][n], R[j + 1][n], R[j + 1][i], mat);
      else s.both(R[j][i], R[j][n], R[j + 1][n], R[j + 1][i], mat);
    }
  };
  /** a flat piece from triangles [x, y], with z of its own */
  const sheet = (t, z, mat, one) => {
    for (const q of t) { const [a, b, c] = q.map(([x, y]) => [x, y, z(x, y)]); one ? s.tri(a, b, c, mat) : s.both(a, b, c, c, mat); }
  };

  const from = m.i.length;

  // ---- wings, and the upper edge of the front panel ----
  const edge = [...[BACK, 1.1, 1.44, 1.7, 1.88].map(z => [.865, z]), [.865, NOSE], [.86, 1.998], [.842, 2.022], [.81, 2.036], [.458, 2.126], [0, 2.135]];
  const N = [[1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [.89, .45], [.6, .8], [.28, .96], [.15, .989], [0, 1]];
  const INNER = [...edge.slice(0, 5).map(([, z]) => [.69, Math.min(z, 1.87)]), ...[0, 1, 2, 3].map(() => [.67, 1.88]), [.44, 1.98], [0, 1.98]];
  const ROUNDING = [0, 1, 2, 3, 4].map(i => i / 8 * Math.PI);
  const rim = edge.map(([x, z], i) => {
    const [a, b] = N[i], C = crest(z), h = mix(.046, .026, smooth(.8, 1.2, z)), at = (d, y) => [Math.max(0, x - a * d), y, z - b * d];
    return [
      at(0, i < 5 ? 1.07 : .74),
      ...ROUNDING.map(t => at(.033 * (1 - Math.cos(t)), C - h * (1 - Math.sin(t)))),
      [INNER[i][0], C + (i > 5 ? .008 : .004), INNER[i][1]],
    ];
  });
  for (let i = 0; i + 1 < edge.length; i++) for (let j = i < 8 ? 0 : 1; j + 1 < rim[0].length; j++) {
    pair([rim[i][j], rim[i][j + 1], rim[i + 1][j + 1], rim[i + 1][j]], PAINT, [N[i][0] + N[i + 1][0], j * j * .4, N[i][1] + N[i + 1][1]]);
  }

  // ---- front panel: the middle with the grille, and the frames of the lamps, which look a little outwards ----
  const T = rim[9][1][1], face = x => x > .458 ? mix(2.126, 2.036, (x - .458) / .352) : mix(2.135, 2.126, x / .458);
  const half = GRILLE.filter(p => p[0] > -.001).sort((a, b) => Math.atan2(a[0], a[1] - .95) - Math.atan2(b[0], b[1] - .95));
  sheet(mesh([[.375, .74], [.458, .74], [.458, T], [0, rim[10][1][1]], ...half, [0, .782], [.32, .782], [.345, .772]]), face, PAINT);
  const lean = Math.atan(.09 / .352), [C, S] = [Math.cos(lean), Math.sin(lean)], LX = .65, LY = .966, SEG = 32;
  const lamp = (u, v, w) => [LX + u * C + w * S, LY + v, face(LX) - u * S + w * C];
  const ring = (r, w, u = 0, v = 0, n = SEG) => Array.from({ length: n }, (_, i) => {
    const a = (i - .5) / n * Math.PI * 2;
    return lamp(u + Math.cos(a) * r, v + Math.sin(a) * r, w);
  });
  /** the square frame: k its size; 1 is a square with round corners, `r` how much of the circle of the lamp is in it */
  const square = (k, r, w) => Array.from({ length: SEG }, (_, i) => {
    const a = (i - .5) / SEG * Math.PI * 2, [c, q] = [Math.cos(a), Math.sin(a)], bend = v => Math.sign(v) * Math.abs(v) ** .42;
    return lamp(mix(bend(c) * (c > 0 ? .149 : .183) * k, c * .114, r), mix(bend(q) * .12 * k, q * .114, r), w);
  });
  sheet(mesh([[.458, .74], [.81, .74], [.81, rim[8][1][1]], [.458, T]], square(1, 0, 0).map(xy)), face, PAINT);
  loft([square(1, 0, 0), square(.994, 0, .003), square(.96, 0, -.002), square(.9, 0, -.022), square(.86, .1, -.032), square(.8, 1, -.046)], PAINT);
  const gap = (j, i) => i === 0 || i === SEG / 2;
  loft([ring(.1135, -.05), ring(.1135, -.014), ring(.111, -.009), ring(.108, -.009)], BLACK);
  // the ring that burns by day, open at both sides
  loft([ring(.108, -.009), ring(.1045, -.0065), ring(.097, -.0065), ring(.094, -.01)], (j, i) => gap(j, i) ? BLACK : MAT.drl);
  loft([ring(.094, -.01), ring(.092, -.02), ring(.088, -.055)], GLOSS);
  sheetOf(ring(.088, -.055), GLOSS);
  // one large projector in the middle, and the trim beside it
  const eye = (r, w) => ring(r, w, .012, 0, 24);
  loft([eye(.056, -.055), eye(.055, -.028), eye(.05, -.024), eye(.046, -.028)], [GLOSS, NIGHT, NIGHT]);
  loft([eye(.046, -.028), eye(.04, -.021), eye(.027, -.015)], GLOSS);
  loft([eye(.027, -.015), eye(.014, -.012)], LENS);
  sheetOf(eye(.014, -.012), LENS);
  for (const [v, h] of [[-.055, .004], [-.046, .003], [.052, .003]]) { // ledges above and below it
    const l = Math.sqrt(.0905 ** 2 - (Math.abs(v) + h) ** 2), p = [[-l, v, -.028], [l, v, -.028], [l, v + h, -.03], [-l, v + h, -.03]].map(q => lamp(...q));
    s.both(...p, NIGHT);
    s.both(...[[-l, v + h, -.03], [l, v + h, -.03], [l, v + h, -.055], [-l, v + h, -.055]].map(q => lamp(...q)), NIGHT);
    s.both(...[[-l, v, -.055], [l, v, -.055], [l, v, -.028], [-l, v, -.028]].map(q => lamp(...q)), NIGHT);
  }
  function sheetOf(l, mat) { for (let i = 1; i + 1 < l.length; i++) s.both(l[0], l[i], l[i + 1], l[i + 1], mat); }
  const dot = (r, w) => ring(r, w, -.138, 0, 14); // the round sensor beside the lamp
  loft([dot(.0125, -.052), dot(.0125, -.027), dot(.0105, -.024), dot(.008, -.027)], PLASTIC);
  sheetOf(dot(.008, -.027), GLOSS);

  // ---- slot under the grille ----
  box(m, [-.47, .738, 2.06], [.94, .05, .02], DARK, 'Z');
  for (const x of [-.3, -.18, -.06, .06, .18, .3]) box(m, [x - .004, .742, 2.08], [.008, .04, .035], PLASTIC, 'xXZ');

  // ---- grille: black, with bars that bow forwards ----
  const G = (d, w) => inset(GRILLE, d).map(([x, y]) => [x, y, face(Math.abs(x)) + w]);
  loft([G(0, 0), G(.002, -.004), G(.008, -.01), G(.01, -.012), G(.014, -.012), G(.015, -.085)], [PAINT, PAINT, PLASTIC, PLASTIC, DARK], true);
  sheet(mesh(inset(GRILLE, .015)), () => 2.052, DARK, true);
  for (let i = 0; i < 15; i++) {
    const x = (i - 7) * .0592, [a, b] = Math.abs(x) > .37 ? [.848, 1.062] : [.838, 1.068];
    const E = [[-.005, -.07], [-.006, -.009], [-.0028, 0], [.0028, 0], [.006, -.009], [.005, -.07]];
    const at = (t, [d, h]) => [x + d, mix(a, b, t), 2.122 + .03 * (1 - (2 * t - 1) ** 4) - .012 * (x / .42) ** 2 + h];
    for (const [t, u] of [[0, .07], [.07, .25], [.25, .75], [.75, .93], [.93, 1]]) for (let j = 0; j < 5; j++) {
      s.quad(at(t, E[j]), at(t, E[j + 1]), at(u, E[j + 1]), at(u, E[j]), j % 4 ? NIGHT : PLASTIC);
    }
  }
  for (const y of [.88, .926, .974, 1.022]) box(m, [-.435, y, 2.07], [.87, .003, .034], PLASTIC, 'yYZ');
  // the star on its drum
  const disc = (r, z, n = 36) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2) * r, .95 + Math.sin(i / n * Math.PI * 2) * r, z]);
  loft([disc(.107, 2.07), disc(.107, 2.158), disc(.104, 2.165), disc(.096, 2.167), disc(.093, 2.162)], [PLASTIC, HOOP, HOOP, HOOP], true);
  loft([disc(.093, 2.162), disc(.05, 2.164)], GLOSS, true);
  for (let i = 1, d = disc(.05, 2.164); i + 1 < d.length; i++) s.tri(d[0], d[i], d[i + 1], GLOSS);
  const first = m.v.length;
  emblem(m, flat([0, .95, 2.1655], [0, 0, 1]), 'mercedes', .196);
  for (let i = first; i < m.v.length; i += 14) m.v.splice(i + 8, 3, .1, .102, .11); // black chrome, as with the night package
  box(m, [.29, .912, 2.13], [.09, .017, .017], PLASTIC, 'xXyYZ');
  letters(m, flat([.335, .9145, 2.147], [0, 0, 1]), 'AMG', .012, { slant: .2 });

  // ---- bonnet: a raised lid with folded edges, and two broad bulges ----
  const FS = [0, .1, .19, .27, .36, .45, .55, .66, .78, .9, 1], RS = [0, .06, .16, .28, .4, .52, .64, .76, .87, .95, 1];
  const top = (f, r) => { const [x, z] = plan(f, r, 1); return [x, dome(x, z, f, r), z]; };
  const low = (f, r, t) => { const [x, z] = plan(f, r, t), [, q] = plan(f, r, 1); return [x, t < .1 ? under(z) : fold(q) - .008, z]; };
  for (let i = 0; i + 1 < RS.length; i++) for (let j = 0; j + 1 < FS.length; j++) {
    pair([top(FS[j], RS[i]), top(FS[j], RS[i + 1]), top(FS[j + 1], RS[i + 1]), top(FS[j + 1], RS[i])], PAINT, [0, 1, 0]);
  }
  const way = [...FS.slice(0, -1).map(f => [f, 1]), ...[...RS].reverse().map(r => [1, r])];
  for (let i = 0; i + 1 < way.length; i++) {
    const [a, b] = [way[i], way[i + 1]], o = i < 10 ? [i > 6 ? .5 : 0, .3, 1] : [1, .3, 0];
    const rows = q => { const e = low(...q, 0); return [[e[0] * .985, e[1] - .03, e[2] - .012], e, low(...q, .72), top(...q)]; };
    const [u, v] = [rows(a), rows(b)];
    for (let j = 0; j < 3; j++) pair([u[j], v[j], v[j + 1], u[j + 1]], PAINT, j ? o : [o[0], -.3, o[2]]);
  }
  for (let j = 0; j + 1 < FS.length; j++) {
    const [a, b] = [top(FS[j], 0), top(FS[j + 1], 0)], d = p => [p[0], p[1] - .05, p[2] + .002];
    pair([a, b, d(b), d(a)], PAINT, [0, 0, -1]);
  }
  if (SHOWN) { // the small round AMG badge
    const z = 1.95, y = fold(z) + .0095, badge = [[.03, -.01], [.029, .004], [.025, .005]];
    m.lathe([0, y - .001, z], badge, 20, ALLOY[1], ALLOY[0], ALLOY[2]);
    m.lathe([0, y - .001, z], [[.025, .005], [.001, .0055]], 20, GLOSS[1], GLOSS[0], GLOSS[2]);
    letters(m, flat([0, y + .0065, z + .011], [0, 1, 0], [0, 0, -1]), 'AMG', .011, { slant: .2 });
  }
  // the panel between bonnet and windscreen, in body colour, with the washer jets
  const cowl = [[0, 0], [.6, 0], [.76, -.004], [.8, -.018], [.838, -.058]], K = [[.9, 1.285], [.8, 1.296], [.7, 1.303]];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
    const P = (a, b) => [cowl[b][0], K[a][1] + cowl[b][1], K[a][0]];
    pair([P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)], PAINT, [0, 1, 0]);
  }
  for (const x of [-.5, .38]) box(m, [x - .02, 1.29, .752], [.04, .05, .014], PAINT);

  // ---- indicators: dark clear wedges on the wings ----
  const pod = (k, l, y, z = 0) => soft(rect(-.046 * k, -.108 * l, .046 * k, .108 * l), .02 * k, 2).map(([u, v]) => {
    const Z = 1.845 - v + z, X = .735 + u + .15 * v;
    return [X, y + crest(Z) + .002, Z];
  });
  loft([pod(1.12, 1.06, -.004), pod(1.12, 1.06, .004), pod(.86, .82, .016)], BLACK);
  loft([pod(.86, .82, .016), pod(.84, .79, .02)], AMBER);
  loft([pod(.84, .79, .02), pod(.62, .5, .053), pod(.54, .42, .056)], SMOKE);
  sheetOf(pod(.54, .42, .056), SMOKE);

  // ---- bumper: a beam above and a lip below, joined at the corners round the large intakes ----
  const lift = (x, y) => y + .035 * smooth(.88, .97, Math.abs(x)) * (1 - smooth(.4, .5, y)); // its lower edge rises towards the wheel
  const F = bumper(PLAN, RISE), last = new Set(F.f.flatMap(f => f.p).filter(p => p[2] < 1.93));
  F.fill(xy, rect(-.1, .514, .498, .684), null, n => n[2] > .2);
  F.fill(xy, [[-.1, .3], [.7, .3], [.7, .385], [.615, .41], [.478, .482], [-.1, .482]], null, n => n[2] > -.9);
  F.fill(xy, INTAKE, null, n => n[2] > .2);
  for (const p of last) p[2] = archway(p[1]);
  for (const p of new Set(F.f.flatMap(f => f.p))) p[1] = lift(p[0], p[1]);
  F.into(m);
  const lip = ([y, d]) => [[0, 0], [.003, -.006], [.01, -.009], [.018, -.007], [.022, .004], [.14, .004]].map(([a, b]) => {
    const x = PLAN[0][0] - d - a;
    return [x, lift(PLAN[0][0] - d, y), archway(y) + b];
  });
  for (let j = 0; j + 1 < RISE.length; j++) { // its rounded edge at the wheel, closed behind
    const [a, b] = [lip(RISE[j]), lip(RISE[j + 1])];
    for (let i = 0; i < 5; i++) pair([a[i], a[i + 1], b[i + 1], b[i]], i < 4 ? PAINT : DARK, i === 3 ? [-1, 0, -.2] : [i ? 0 : 1, 0, -1]);
  }
  const on = (l, w) => l.map(([x, y]) => [x, y, skin(x, y) + w]), I = d => inset(INTAKE, d);
  const deep = (w, o) => MOUTH.map(([x, y]) => [x, y, skin(x, y) - w - o * smooth(.88, .58, x)]);
  loft([on(I(-.004), -.003), on(I(-.002), .004), on(I(.004), .005), on(I(.009), 0), deep(.02, .035), deep(.024, .036)], [PAINT, PAINT, PAINT, PAINT, PLASTIC]);
  loft([deep(.024, .036), MOUTH.map(([x, y]) => [x, y, 2.0])], BLACK);
  sheet(mesh(MOUTH), () => 2.001, DARK);
  for (const x of [.655, .735, .815]) { // three upright louvres
    const E = [[-.004, -.075], [-.004, 0], [.004, .002], [.04, -.022], [.04, -.075]];
    const at = (y, [d, h]) => [x + d + (.64 - y) * .12, y, skin(x, y) - .03 - .03 * smooth(.88, .58, x) - .025 * smooth(.56, .51, y) + h];
    for (const [a, b] of [[.498, .545], [.545, .66]]) for (let j = 0; j < 4; j++) s.both(at(a, E[j]), at(a, E[j + 1]), at(b, E[j + 1]), at(b, E[j]), PLASTIC);
  }
  // the middle: a black frame, a honeycomb, and the two upright bands
  const comb = soft(wide(.335, .372, .545, .66), .02, 2), lie = (l, w) => l.map(([x, y]) => [x, y, skin(x, .6) + w]);
  sheet(mesh(rect(-.5, .51, .5, .69), comb), x => skin(x, .6) - .035, PLASTIC, true);
  loft([lie(comb, -.035), comb.map(([x, y]) => [x, y, 2.158])], PLASTIC, true);
  sheet(mesh(comb), () => 2.16, DARK, true);
  for (const [y, d] of [[.514, 1], [.684, -1]]) for (let i = 0; i < 6; i++) { // upper and lower wall of the opening
    const [a, b] = [i, i + 1].map(v => v / 6 * .5);
    pair([[a, y, skin(a, y)], [b, y, skin(b, y)], [b, y, 2.205], [a, y, 2.205]], d > 0 ? PAINT : BLACK, [0, d, 0]);
  }
  pair([.514, .684].flatMap(y => [skin(.498, y), 2.205].map(z => [.498, y, z])).map((p, i, l) => l[[0, 1, 3, 2][i]]), BLACK, [-1, 0, 0]);
  const wire = (a, b, w = .0022) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), [u, v] = [(a[1] - b[1]) / d * w, (b[0] - a[0]) / d * w], z = x => skin(x, .6) - .055;
    s.quad([a[0] - u, a[1] - v, z(a[0])], [b[0] - u, b[1] - v, z(b[0])], [b[0] + u, b[1] + v, z(b[0])], [a[0] + u, a[1] + v, z(a[0])], PLASTIC);
  };
  for (let r = 0; r < 4; r++) for (let i = -11; i < 11; i++) {
    const y = .552 + r * .026, c = .031, x = i * c + (r % 2) * c / 2, p = [[x, y], [x + c / 2, y + .009], [x + c, y]];
    if (Math.abs(x + c / 2) > .345) continue;
    wire(p[0], p[1]);
    wire(p[1], p[2]);
    wire(p[1], [x + c / 2, y + .026]);
  }
  const eyeOf = (x, y, r, w = 0) => [[r, -.05], [r, -.02], [r * .7, -.012], [r * .3, -.011]].map(([q, h]) => Array.from({ length: 12 }, (_, i) => {
    const a = i / 12 * Math.PI * 2;
    return [x + Math.cos(a) * q, y + Math.sin(a) * q, skin(x, .6) + h - w];
  }));
  loft(eyeOf(.318, .627, .017), [PLASTIC, PLASTIC, GLOSS]);
  sheetOf(eyeOf(.318, .627, .017)[3], GLOSS);
  loft(eyeOf(.853, .622, .015, .022), [PLASTIC, PLASTIC, GLOSS]);
  sheetOf(eyeOf(.853, .622, .015, .022)[3], GLOSS);
  const cam = eyeOf(0, .54, .016);
  loft(cam, [PLASTIC, PLASTIC, GLOSS], true);
  for (let i = 1; i < 11; i++) s.tri(cam[3][0], cam[3][i], cam[3][i + 1], GLOSS);
  const BAND = [[.512, -.05], [.514, .006], [.52, .011], [.7, .011], [.73, .007], [.752, -.016], [.768, -.06], [.774, -.135], [.755, -.138]];
  const at = (x, [y, d], h = 0) => d < -.05 ? [x, y - h, skin(x, .7) + d] : [x, y, (y > .7 ? skin(x, .7) + d : skin(x, y) + d) - h];
  for (let j = 0; j + 1 < BAND.length; j++) {
    const [a, b] = [BAND[j], BAND[j + 1]], X = [[.4, .05], [.401, .003], [.405, 0], [.497, 0], [.501, .003], [.502, .05]];
    for (let i = 0; i + 1 < X.length; i++) {
      const [[x, h], [u, g]] = [X[i], X[i + 1]];
      s.both(at(x, a, h), at(u, a, g), at(u, b, g), at(x, b, h), PLASTIC);
    }
  }
  const LOW = [[0, .482], [.25, .482], [.478, .482], [.55, .444], [.612, .4115]]; // the lip turns inwards at its lower edge
  for (let i = 0; i < 4; i++) {
    const [a, b] = [LOW[i], LOW[i + 1]], P = ([x, y], d) => [x, y, skin(x, Math.max(y, .4)) - d];
    pair([P(a, 0), P(b, 0), P(b, .1), P(a, .1)], PAINT, [i > 1 ? -.6 : 0, -1, 0]);
  }
  // black sill under the lip, with slanted ribs
  const SILL = [[.488, -.03], [.48, -.012], [.462, -.014], [.42, -.05], [.4, -.09], [.392, -.16]];
  const end = y => mix(.486, .635, Math.min(1, Math.max(0, (.482 - y) / .08)));
  for (let j = 0; j + 1 < SILL.length; j++) for (let i = 0; i < 6; i++) {
    const P = ([y, d], t) => { const x = end(y) * t; return [x, y, skin(x, .47) + d]; };
    pair([P(SILL[j], i / 6), P(SILL[j], (i + 1) / 6), P(SILL[j + 1], (i + 1) / 6), P(SILL[j + 1], i / 6)], GLOSS, [0, j ? -.3 : 1, 1]);
  }
  for (const x of [0, .15, .3, .45]) for (const e of x ? [1, -1] : [1]) {
    const q = [[.45, -.022], [.417, -.049], [.4, -.086]], P = (i, d) => [e * x + d - (.46 - q[i][0]) * .25, q[i][0], skin(x, .47) + q[i][1]];
    for (let i = 0; i < 2; i++) { // a ridge with two sides
      const [a, b] = [i, i + 1].map(j => [-.006, 0, .006].map(d => P(j, d).map((v, c) => c > 1 && d ? v - .007 : v)));
      for (const j of [0, 1]) s.quad(b[j], b[j + 1], a[j + 1], a[j], PLASTIC);
    }
  }
  // floor behind it
  const floor = PLAN.map(([x, z, a, b], i) => i ? [Math.max(0, x - a * .1), z - b * .1] : [.9, 1.92]);
  for (let i = 0; i + 1 < floor.length; i++) {
    const [[x, z], [u, w]] = [floor[i], floor[i + 1]], n = PLAN[i + 1];
    pair([[0, .375, z], [x, .375, z], [u, .375, w], [0, .375, w]], DARK, [0, -1, 0]);
    pair([[x, .375, z], [u, .375, w], [u, .402, w], [x, .402, z]], DARK, [n[2], 0, n[3]]);
  }
  pair([[0, .375, 1.92], [.9, .375, 1.92], [.9, .42, 1.92], [0, .42, 1.92]], DARK, [0, 0, -1]);
  // number plate high in the middle, on its black carrier
  const C1 = soft(rect(-.285, .622, .285, .75), .01, 2), carrier = (d, z) => inset(C1, d).map(([x, y]) => [x, y, z]);
  loft([carrier(0, 2.24), carrier(0, 2.292), carrier(.003, 2.296), carrier(.012, 2.2955)], PLASTIC, true);
  sheet(mesh(inset(C1, .012)), () => 2.2955, PLASTIC, true);
  plate(m, 'gclass', [0, .687, 2.3], 1);

  // ---- windscreen: its thin seal, and the wipers ----
  const seal = [[-.003, -.012], [.001, .003], [.012, .003], [.018, -.001]].map(([d, h]) => inset(PANE, d).map(([x, y]) => [x, y, screen(y) + h]));
  loft(seal, BLACK, true);
  const glass = (x, y, h) => [x, y, screen(y) + h];
  /** a round bar with closed ends */
  const rod = (a, b, r, mat, seg) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), way = a.map((v, i) => (b[i] - v) / d * r * .6);
    tube(m, a, b, r, mat, seg);
    m.tube(b, b.map((v, i) => v + way[i]), r, .0002, seg, mat[1], mat[0], mat[2]);
    m.tube(a, a.map((v, i) => v - way[i]), r, .0002, seg, mat[1], mat[0], mat[2]);
  };
  for (const [p, a, b] of [[.52, .34, -.07], [-.16, -.34, -.73]]) {
    const foot = [p, 1.318, .752], knee = glass(p - .07, 1.383, .034), hold = glass(a - .02, 1.418, .026);
    rod([p, 1.285, .765], [p, 1.328, .748], .019, PLASTIC, 8);
    rod(foot, knee, .015, PLASTIC, 6);
    rod(knee, hold, .012, PLASTIC, 6);
    rod(hold, glass(mix(a, b, .45), 1.414, .024), .008, PLASTIC, 6);
    rod(glass(a, 1.417, .014), glass(b, 1.409, .014), .0095, PLASTIC, 6);
    rod(glass(a + .01, 1.406, .006), glass(b - .01, 1.398, .006), .004, DARK, 4);
  }
  // cutting leaves triangles without a surface: they are taken out
  const at3 = i => m.v.slice(i * 14, i * 14 + 3), mine = m.i.splice(from);
  for (let i = 0; i < mine.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(j => at3(mine[i + j])), [u, v] = [b, c].map(p => p.map((q, k) => q - a[k]));
    if (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) > 1e-9) m.i.push(...mine.slice(i, i + 3));
  }
}
