// Sides of the G 63: windows, wheel arches, running boards, exhausts, strips, hinges, handles, mirrors, gutter. See gclass.mjs.
import earcut from 'earcut';
import { MAT, box, mix, norm } from './kit.mjs';
import { AX, PAINT, BLACK, DARK, CHROME, ALLOY, PLASTIC, W, EDGE, FOOT, HEAD, ROUND, ARCH, TOP } from './gclass-lines.mjs';
import { FRONT, REAR, LAST, soft, rect } from './gclass-lines.mjs';
import { flat, letters } from './badges.mjs';

/** an outline moved outwards by d; its corners run round it in any direction */
const wider = (l, d) => {
  const turn = Math.sign(l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0));
  return l.map((p, i) => {
    const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length];
    const n = (u, v) => { const L = Math.hypot(v[0] - u[0], v[1] - u[1]); return [turn * (v[1] - u[1]) / L, -turn * (v[0] - u[0]) / L]; };
    const u = n(a, p), v = n(p, b), k = d / (1 + u[0] * v[0] + u[1] * v[1]);
    return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k];
  });
};
const PANES = [FRONT, REAR, LAST], SEAL = .02;
/** how far out the side of the cabin is at a height */
const wall = y => mix(W - EDGE, TOP[6][0], (y - FOOT + .004) / (HEAD - ROUND - FOOT + .004));

/** triangles of an outline with holes on the left side of the car, seen from outside */
const mesh = (l, holes = []) => {
  const p = [l, ...holes].flat(), at = holes.map((_, i) => [l, ...holes.slice(0, i)].flat().length), t = earcut(p.flat(), at), o = [];
  const way = q => q.reduce((a, u, i) => { const v = q[(i + 1) % q.length]; return a + u[0] * v[1] - v[0] * u[1]; }, 0);
  for (let i = 0; i < t.length; i += 3) {
    const q = [p[t[i]], p[t[i + 1]], p[t[i + 2]]];
    if (Math.abs(way(q)) > 1e-10) o.push(way(q) < 0 ? q : q.reverse());
  }
  return o;
};
/** takes a bulging outline out of the flat faces it meets, one edge after the other, which needs few triangles */
const punch = (skin, outline, on) => {
  const out = [], n = outline.length, d = (i, p) => {
    const a = outline[i], b = outline[(i + 1) % n];
    return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[2] - a[0]);
  };
  const way = Math.sign(d(0, [0, ...[...outline[n >> 1]].reverse()]));
  for (const f of skin.f) {
    let g = f.p;
    const rest = [];
    for (let i = 0; on(f.p[0].slice(3)) && on(f.p[2].slice(3)) && i < n && g; i++) {
      const inn = [], off = [];
      g.forEach((p, j) => {
        const q = g[(j + 1) % g.length], u = d(i, p) * way, v = d(i, q) * way;
        if (u >= 0) inn.push(p);
        if (u <= 0) off.push(p);
        if (u * v < 0) for (const l of [inn, off]) l.push(p.map((w, c) => mix(w, q[c], u / (u - v))));
      });
      if (off.length > 2) rest.push(off);
      g = inn.length > 2 ? inn : null;
    }
    if (g && g !== f.p) for (const p of rest) out.push({ p, mat: f.mat });
    else out.push(f);
  }
  skin.f = out;
};

/** cuts into the skin, before it is finished */
export const cuts = ({ k, c }) => {
  // the side wall of the cabin is one flat face: it is made anew with its windows
  const w = c.f.find(({ p }) => p[0][3] > .8 && p[3][2] - p[0][2] > 2 && p[1][1] - p[0][1] > .5);
  c.f.splice(c.f.indexOf(w), 1);
  const n = w.p[0].slice(3), put = (l, mat) => { for (const q of l) c.f.push({ p: q.map(([z, y]) => [wall(y), y, z, ...n]), mat }); };
  const seals = PANES.map(l => soft(wider(l, SEAL), .035)), glass = PANES.map(l => soft(l, .025));
  put(mesh(w.p.map(v => [v[2], v[1]]), seals), PAINT);
  seals.forEach((l, i) => put(mesh(l, [glass[i]]), BLACK));
  glass.forEach(l => put(mesh(l), MAT.glass));
  for (const e of [1, -1]) punch(k, [...ARCH, [.48, .3], [-.48, .3]].map(([z, y]) => [e * AX + z, y]), n => n[0] > .3);
};

/** the parts of their own */
export function flanks({ m, s, pair, block }) {
  /** a skin through rings of points on both sides of the car, seen from outside; mid: a point inside, or outside for a hollow */
  const loft = (rings, mat, mid, hollow = 1, open = 0) => {
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i + open < rings[j].length; i++) {
      const n = (i + 1) % rings[j].length, q = [rings[j][i], rings[j + 1][i], rings[j + 1][n], rings[j][n]], o = mid(j);
      pair(q, typeof mat === 'function' ? mat(j, i, q) : mat, [0, 1, 2].map(c => (q[0][c] + q[1][c] + q[2][c] + q[3][c] - 4 * o[c]) * hollow));
    }
  };
  /** a flat end on both sides of the car */
  const lid = (ring, mat, out) => { for (let i = 1; i + 1 < ring.length; i++) pair([ring[0], ring[i], ring[i + 1], ring[i + 1]], mat, out); };

  // ---- wheel arches: flares, and dark liners behind them ----
  const LIP = [[0, .955], [0, .975], [.005, .987], [.018, .992], [.066, .987], [.086, .975], [.099, .95], [.106, .915], [.108, W - .012]];
  const out = ARCH.map((p, i) => {
    const a = ARCH[Math.max(0, i - 1)], b = ARCH[Math.min(ARCH.length - 1, i + 1)], n = norm([a[1] - b[1], b[0] - a[0], 0]);
    return [n[0], n[1]];
  });
  for (const e of [1, -1]) {
    const z = e * AX, at = (i, [d, x]) => [x, ARCH[i][1] + out[i][1] * d, z + ARCH[i][0] + out[i][0] * d];
    for (let i = 0; i + 1 < ARCH.length; i++) {
      const o = [0, (out[i][1] + out[i + 1][1]) / 2, (out[i][0] + out[i + 1][0]) / 2];
      for (let j = 0; j + 1 < LIP.length; j++) {
        const [u, v] = [LIP[j], LIP[j + 1]], t = [v[0] - u[0], v[1] - u[1]];
        pair([at(i, u), at(i, v), at(i + 1, v), at(i + 1, u)], PAINT, [t[0], -o[1] * t[1], -o[2] * t[1]]);
      }
      pair([at(i, [0, .5]), at(i, [0, .955]), at(i + 1, [0, .955]), at(i + 1, [0, .5])], DARK, [0, -o[1], -o[2]]);
      if (!i || i === ARCH.length - 2) pair([0, 1].flatMap(j => [.5, .97].map(x => at(i + j, [.004, j ? 1.47 - x : x]))), DARK, o); // from under the car
      const [u, v] = [i, i + 1].map(n => at(n, [0, .5])).map(p => [p[0], Math.max(p[1], .4), p[2]]);
      pair([[.5, .4, z], u, v, v], DARK, [1, 0, 0]);
    }
    const low = (x, d) => pair([[x, .345, z - .485], [x, .41, z - .485], [x, .41, z + .485], [x, .345, z + .485]], DARK, [d, 0, 0]);
    low(.5, 1); // the inner wall goes on down to the frame
    if (e > 0) low(.497, -1); // the rear one has its other side in gclass-rear.mjs, as has the flap behind the wheel
    else pair([[.48, .33, -1.972], [.89, .33, -1.972], [.89, .42, -1.972], [.48, .42, -1.972]], DARK, [0, 0, 1]);
    for (const i of [0, ARCH.length - 1]) lid([...LIP.map(q => at(i, q)), at(i, [0, W - .012])], PAINT, [0, -1, 0]);
  }
  box(m, [-.503, .397, -2.2], [1.006, .1, 4.3], DARK);
  for (const [a, b] of [[-2.24, -1.96], [-.93, .93], [1.96, 2.1]]) box(m, [-.84, .4, a], [1.68, .06, b - a], DARK);

  // ---- running boards: a rounded sill, a bright plate and rubber studs on it ----
  const SILL = [[.8, .434], [.932, .434], [.947, .43], [.955, .419], [.955, .402], [.947, .39], [.932, .385], [.8, .385]], END = .915;
  loft([-END, END].map(z => SILL.map(([x, y]) => [x, y, z])), PLASTIC, () => [.88, .41, 0]);
  for (const z of [-END, END]) lid(SILL.map(([x, y]) => [x, y, z]), PLASTIC, [0, 0, z]);
  block([.852, .43, -.79], [.082, .0068, 1.58], ALLOY, 'xXYzZ');
  for (const x of [.862, .888, .914]) for (let i = 0; i < 11; i++) block([x, .436, -.765 + i * .141], [.011, .0055, .12], BLACK, 'xXYzZ');
  for (const z of [-.45, .1, .62]) block([.6, .372, z], [.25, .022, .05], DARK); // brackets

  // ---- exhausts: two flat pipes a side, open at the end ----
  for (const z of [-.795, -.665]) {
    const ring = (x, d) => Array.from({ length: 16 }, (_, i) => {
      const a = i / 16 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a);
      return [x, .341 + Math.sign(q) * Math.abs(q) ** .8 * (.037 - d), z + Math.sign(c) * Math.abs(c) ** .8 * (.055 - d)];
    });
    loft([ring(.62, .006), ring(.9, .002), ring(.956, 0), ring(.962, .002)], CHROME, j => [[.76, .93, .95][j], .341, z]);
    loft([ring(.962, .002), ring(.96, .006), ring(.93, .008)], CHROME, j => [[1.2, .94][j], .341, z], -1);
    loft([ring(.93, .008), ring(.84, .009)], DARK, () => [.88, .341, z], -1);
    lid(ring(.84, .009), DARK, [1, 0, 0]);
    lid(ring(.62, .006), DARK, [-1, 0, 0]);
  }

  // ---- protective strip: black, with a bright insert ----
  const STRIP = [[0, .996], [.016, .999], [.021, 1.005], [.023, 1.014], [.023, 1.044], [.021, 1.053], [.016, 1.059], [0, 1.062]];
  const S = z => STRIP.map(([d, y]) => [W + d - .001, y, z]), Z0 = -2.19, Z1 = 2.0, tip = z => S(z).map(([x, y]) => [W + (x - W) * .35, mix(y, 1.029, .12), z]);
  loft([tip(Z0 - .014), S(Z0), S(Z1), tip(Z1 + .014)], PLASTIC, () => [W, 1.029, 0], 1, 1);
  for (const z of [Z0 - .014, Z1 + .014]) lid(tip(z), PLASTIC, [0, 0, z]);
  const INS = z => [[W + .021, 1.017, z], [W + .0255, 1.0195, z], [W + .0265, 1.029, z], [W + .0255, 1.0385, z], [W + .021, 1.041, z]];
  loft([INS(Z0 + .02), INS(Z1 - .02)], ALLOY, () => [W, 1.029, 0], 1, 1);
  for (const z of [Z0 + .02, Z1 - .02]) lid(INS(z), ALLOY, [0, 0, z]);

  // ---- hinges outside, as on every G, and door handles with a push button ----
  /** a turned part that points out of the side; profile [radius, distance from the skin] */
  const knob = (y, z, prof, mat, seg = 12) => {
    const dir = Array.from({ length: seg }, (_, i) => [Math.cos(i / seg * Math.PI * 2), Math.sin(i / seg * Math.PI * 2)]);
    const P = prof.map(([r, h]) => dir.map(([a, b]) => [W + h, y + a * r, z + b * r]));
    for (let j = 0; j + 1 < P.length; j++) for (let i = 0; i < seg; i++) {
      const n = (i + 1) % seg, a = (i + .5) / seg * Math.PI * 2, [r, h] = [0, 1].map(c => prof[j + 1][c] - prof[j][c]);
      pair([P[j][i], P[j + 1][i], P[j + 1][n], P[j][n]], mat, [-r, h * Math.cos(a), h * Math.sin(a)]);
    }
  };
  for (const [z, front] of [[.655, .04], [-.338, .035]]) for (const y of [.735, 1.125]) { // the second pair stays off the front door
    const bar = (h, r) => Array.from({ length: 8 }, (_, i) => [W + .008 + Math.cos(i / 4 * Math.PI) * r, y + h, z + Math.sin(i / 4 * Math.PI) * r]);
    loft([bar(-.043, .007), bar(-.04, .013), bar(.04, .013), bar(.043, .007)], PAINT, () => [W + .008, y, z]);
    for (const h of [-.043, .043]) lid(bar(h, .007), PAINT, [0, h, 0]);
    for (const [a, b] of [[z - .062, z - .016], [z + .012, z + front]]) { // its two leaves
      const leaf = (d, h) => soft(rect(a + d, y - .034 + d, b - d, y + .034 - d), .007, 1).map(([Z, Y]) => [W + h, Y, Z]);
      loft([leaf(0, -.008), leaf(0, .004), leaf(.003, .007)], PAINT, () => [W - .004, y, (a + b) / 2]);
      lid(leaf(.003, .007), PAINT, [1, 0, 0]);
    }
  }
  for (const z of [-.265, -1.07]) {
    const y = 1.128, bow = [[.02, .026, .85], [.036, .038, 1], [.1, .042, 1], [.165, .04, 1], [.182, .03, .9], [.186, .004, .8]];
    loft(bow.map(([d, h, w], j) => {
      const a = bow[Math.max(0, j - 1)], b = bow[Math.min(bow.length - 1, j + 1)], n = norm([b[0] - a[0], a[1] - b[1], 0]);
      return Array.from({ length: 8 }, (_, i) => {
        const t = i / 4 * Math.PI, q = Math.cos(t) * .0085;
        return [W + h + n[0] * q - .008, y + Math.sin(t) * .0165 * w, z + d + n[1] * q];
      });
    }), PAINT, j => [W - .008 + (bow[j][1] + bow[j + 1][1]) / 2, y, z + (bow[j][0] + bow[j + 1][0]) / 2]);
    knob(y, z + .014, [[.024, -.008], [.024, .006], [.021, .02], [.019, .03], [.0145, .032]], PAINT, 12);
    knob(y, z + .014, [[.0145, .032], [.013, .028], [.012, .035], [.009, .037], [0, .0375]], CHROME, 12);
    knob(y, z + .18, [[.023, -.008], [.023, .003], [.018, .008], [0, .009]], PAINT, 10);
  }

  // ---- names, and the fuel flap on the right ----
  for (const e of [1, -1]) letters(m, flat([e * (W + .0015), .9, .815], [e, 0, 0]), 'V8 BITURBO', .024, { slant: .2 });
  const flap = (d, h) => soft(rect(-1.6 + d, 1.078 + d, -1.44 - d, 1.186 - d), .022, 4).map(([z, y]) => [-W + .006 - h, y, z]);
  const F = [flap(0, -.004), flap(0, .004), flap(.006, .007), flap(.014, .0075)];
  for (let j = 0; j < 3; j++) F[j].forEach((p, i) => { const n = (i + 1) % F[j].length; s.quad(p, F[j][n], F[j + 1][n], F[j + 1][i], PAINT); });
  for (let i = 1; i + 1 < F[3].length; i++) s.tri(F[3][0], F[3][i], F[3][i + 1], PAINT);

  // ---- rubber frames round the side windows ----
  for (const l of PANES) {
    const R = [[-.002, .001], [.002, .006], [.013, .006], [SEAL, 0]].map(([d, h]) =>
      soft(wider(l, d), .025 + Math.max(0, d) / 2).map(([z, y]) => [wall(y) + h, y, z]));
    for (let j = 0; j + 1 < R.length; j++) R[j].forEach((p, i) => {
      const n = (i + 1) % R[j].length;
      pair([p, R[j + 1][i], R[j + 1][n], R[j][n]], BLACK, [1, 0, 0]);
    });
  }

  // ---- mirrors: a foot on the door, a rounded housing with the indicator, and the glass ----
  const foot = (x, y, z, a, b) => soft(rect(z - a, y - b, z + a, y + b), Math.min(a, b) * .8, 2).map(([Z, Y]) => [x, Y, Z]);
  loft([foot(.8, 1.262, .53, .05, .024), foot(.838, 1.262, .53, .046, .022), foot(.862, 1.268, .525, .03, .017),
    foot(.92, 1.29, .51, .026, .015)], PLASTIC, () => [.85, 1.268, .525]);
  const C = [.988, 1.347, .432], SHAPE = soft([[-.1, -.074], [-.088, .084], [.09, .076], [.1, -.066], [.07, -.084], [-.075, -.084]], .045, 4);
  const RIM = [[.955, -.004], [1, .004], [1.01, .03], [.99, .062], [.93, .088], [.8, .106], [.55, .117], [.2, .121]];
  const cup = ([w, d], g = 0) => SHAPE.map(([x, y]) => [C[0] + x * w - d * .1 + g, C[1] + y * w, C[2] + d - Math.max(0, x) * w * .22]);
  loft(RIM.map(q => cup(q)), (j, i) => !j || SHAPE[i][1] < -.068 && SHAPE[(i + 1) % SHAPE.length][1] < -.068 ? PLASTIC : PAINT, j => [C[0], C[1], C[2] + .05]);
  lid(cup(RIM.at(-1)), PAINT, [0, 0, 1]);
  loft([cup([.955, -.004]), cup([.9, .006])], BLACK, () => [C[0], C[1], C[2]], -1);
  lid(cup([.955, .005]), BLACK, [0, 0, -1]);
  lid(cup([.86, .002]), CHROME, [0, 0, -1]);
  /** a point of the housing on its outer half, d behind the front: at ring j and height h */
  const shell = (j, h, g = .0015) => {
    const [w, d] = RIM[j], l = SHAPE.map(([x, y]) => [x * w, y * w]);
    const [p, q] = l.map((a, i) => [a, l[(i + 1) % l.length]])
      .find(([a, b]) => Math.max(a[0], b[0]) > 0 && (a[1] - h) * (b[1] - h) <= 0 && a[1] !== b[1]);
    const x = mix(p[0], q[0], (h - p[1]) / (q[1] - p[1])), t = j / (RIM.length - 1);
    return [C[0] + x - d * .1 + g * (1 - t), C[1] + h, C[2] + d - x * .22 + g * t];
  };
  for (let j = 1; j < 6; j++) { // indicator, round the outer corner
    const [a, b] = [j, j + 1].map(i => [-.03, -.019].map(h => shell(i, h)));
    pair([a[0], a[1], b[1], b[0]], MAT.amber, [1, 0, .5]);
  }

  // ---- rain gutter round the roof: a ledge with a dark channel ----
  const G = TOP.slice(2, 13), Y = HEAD - ROUND;
  const LEDGE = [[-.02, .003], [.012, .002], [.0165, .006], [.0165, .015], [.0125, .017], [.0095, .013], [.0085, .009], [-.024, .011]];
  const Q = G.map(([x, z, a, b]) => LEDGE.map(([d, h]) => [x + a * d, Y + h, z + b * d]));
  for (let i = 0; i + 1 < G.length; i++) for (let j = 0; j + 1 < LEDGE.length; j++) {
    const [u, v] = [LEDGE[j], LEDGE[j + 1]], a = G[i][2] + G[i + 1][2], b = G[i][3] + G[i + 1][3], t = v[1] - u[1];
    pair([Q[i][j], Q[i][j + 1], Q[i + 1][j + 1], Q[i + 1][j]], j > 3 ? DARK : PAINT, [a * t, -2 * (v[0] - u[0]), b * t]);
  }
  for (const [i, d] of [[0, -1], [G.length - 1, -1]]) lid(Q[i], PAINT, [d, 0, 0]);
}
