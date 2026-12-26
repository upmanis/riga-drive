// Shared lines and tools of the Mercedes-AMG G 63 (gclass.mjs), type W465 (2024 on).
// Mercedes: 4873 long with the spare wheel, 1984 wide, 2187 with mirrors, 1976 high, wheelbase 2890.
// Shapes and heights are measured from photos, to about 2 cm. Tyres 295/40 R22.
// The body is made of upright shells: `loop` is half an outline from above with round corners, from the rear centre to the front centre, and `shell` stacks
// loops. Windows, grille and arches are cut into the shells with `fill`; flares, bumpers, strips, lamps and the spare wheel are parts of their own.
// The star and the names are trademarks of Mercedes-Benz, in our own drawing; `BRANDS=0` leaves them off.
import { M, Mesh, Soup, MAT, add, box, cross, hex, mix, norm, sub } from './kit.mjs';
import { cutFace, parts } from './doors.mjs';

export const SPEC = {
  id: 'gclass', name: 'G 63', length: 4.873, width: 1.984, height: 1.976, front: 2.285, rear: 2.588, axle: 1.445, track: 1.65, wheelR: .397,
  back: { track: 1.65, wheelR: .397 }, mass: 2565, // the same wheels, given apart because the front callipers steer
};
export const AX = SPEC.axle, WR = SPEC.wheelR, PAINT = MAT.paint(hex('#4a8fc0')), BLACK = MAT.black, DARK = MAT.dark, CHROME = MAT.chrome, ALLOY = MAT.alloy;
export const PLASTIC = [BLACK[0], [.03, .031, .033], [0, 0]], LEATHER = [BLACK[0], [.07, .03, .022], [0, 0]];

// ---- lines ----
export const W = .865, ZR = -2.3, ZF = 2.13; // the body without flares and bumpers
export const BELT = 1.2, EDGE = .035; // where the side ends, and the round shoulder above it
export const FOOT = 1.232, HEAD = 1.905, ROUND = .06; // the cabin, and the round edge of its roof
export const SCREEN = [.75, .39]; // z of the windscreen at its foot and at the roof
/** half an outline: [x, z, and the direction it faces] */
export const loop = (w, zr, zf, rr, rf, n = 5) => {
  const o = [[0, zr, 0, -1], [w - rr, zr, 0, -1]];
  for (let i = 1; i <= n; i++) { const a = i / n * Math.PI / 2; o.push([w - rr + Math.sin(a) * rr, zr + rr - Math.cos(a) * rr, Math.sin(a), -Math.cos(a)]); }
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; o.push([w - rf + Math.cos(a) * rf, zf - rf + Math.sin(a) * rf, Math.cos(a), Math.sin(a)]); }
  return [...o, [0, zf, 0, 1]];
};
export const BODY = loop(W, ZR, ZF, .08, .1), LID = loop(W - EDGE, ZR + EDGE, ZF - EDGE, .05, .07);
export const CABIN = loop(W - EDGE, ZR + EDGE, SCREEN[0], .05, .05), TOP = loop(.745, -2.205, SCREEN[1], .06, .06);
export const zy = v => [v[2], v[1]], xy = v => [v[0], v[1]];
/** height of bonnet and wings: flat wings, a lid that stands above them, and the two long bulges of the AMG */
export const RIDGE = [[0, .036], [.14, .036], [.19, .056], [.4, .056], [.47, .038], [.645, .034], [.672, 0], [.74, 0], [2, 0]];
export const deck = (x, z) => {
  let i = 0;
  while (RIDGE[i + 1][0] < x) i++;
  const [a, b] = [RIDGE[i], RIDGE[i + 1]], end = Math.min(1, Math.max(0, (ZF - .05 - z) / .1));
  return BELT + EDGE + mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])) * Math.sqrt(end) + .012 * (1 - (z - .7) / 1.4);
};

// ---- cutting ----
export class Skin {
  constructor() { this.f = []; }
  /** rows of points [x, y, z, normal] from below to above, each from the rear to the front */
  shell(rows, mat) {
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[0].length; i++)
      this.f.push({ p: [rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1]], mat });
    return this;
  }
  /** gives what lies inside an outline another material; null makes a hole. `on` picks faces by their direction */
  fill(at, outline, mat, on) {
    const T = parts(outline), out = [];
    for (const f of this.f) {
      if (!on(f.p[0].slice(3)) || !on(f.p[2].slice(3))) { out.push(f); continue; }
      const [inn, rest] = cutFace(f.p, T, at);
      if (!inn.length) { out.push(f); continue; }
      for (const p of rest) out.push({ p, mat: f.mat });
      if (mat) for (const p of inn) out.push({ p, mat });
    }
    this.f = out;
    return this;
  }
  into(m) {
    for (const { p, mat: [mat, col, e] } of this.f) for (const s of [1, -1]) {
      const q = p.map(v => m.vert([v[0] * s, v[1], v[2]], norm([v[3] * s, v[4], v[5]]), [v[2], v[1]], col, mat, e));
      if (s < 0) q.reverse();
      for (let k = 1; k + 1 < q.length; k++) m.tri(q[0], q[k], q[k + 1]);
    }
  }
}
export const side = n => n[0] > .8, front = n => n[2] > .8, back = n => n[2] < -.8;
/** an outline with round corners */
export const soft = (l, r, n = 3) => l.flatMap((p, i) => {
  const to = q => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r, d * .45) / d; return [mix(p[0], q[0], k), mix(p[1], q[1], k)]; };
  const u = to(l[(i + l.length - 1) % l.length]), v = to(l[(i + 1) % l.length]);
  return Array.from({ length: n + 1 }, (_, j) => { const k = j / n; return [0, 1].map(c => u[c] * (1 - k) ** 2 + 2 * p[c] * k * (1 - k) + v[c] * k * k); });
});
/** half widths below and above, and the two heights */
export const wide = (x0, x1, a, b) => [[-x0, a], [x0, a], [x1, b], [-x1, b]];
export const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];

// ---- outlines on the side, [z, y] ----
export const FRONT = [[.51, 1.31], [.294, 1.79], [-.214, 1.79], [-.2, 1.31]];
export const REAR = [[-.42, 1.31], [-.434, 1.79], [-1.079, 1.79], [-1.06, 1.31]];
export const LAST = [[-1.275, 1.31], [-1.266, 1.79], [-1.977, 1.79], [-2.015, 1.31]];
export const DOOR = [[.64, .485], [-.3, .485], [-.3, 1.845], [.33, 1.845], [.625, 1.262], [.64, 1.235]];
/** the opening round a wheel, from behind to in front, seen from its axle: flat above, as on every G */
export const ARCH = (() => {
  const l = [[-.48, .36], [-.445, .6], [-.3, .885], [.3, .885], [.445, .6], [.48, .36]], o = [l[0]];
  for (let i = 1; i + 1 < l.length; i++) o.push(...soft([l[i - 1], l[i], l[i + 1]], .13, 4).slice(5, 10));
  return [...o, l.at(-1)];
})();

/** the tools every area of the body draws with; m takes finished parts, s is smoothed at the end, k is the skin below the windows, c the cabin */
export const workshop = () => {
  const m = new Mesh(), s = new Soup(), k = new Skin(), c = new Skin();
  /** a face on both sides of the car, turned so that it looks towards `out` */
  const pair = (p, mat, out) => {
    const n = cross(sub(p[1], p[0]), sub(p[2], p[0])), g = cross(sub(p[2], p[0]), sub(p[3], p[0])), t = add(n, g);
    s.both(...(t[0] * out[0] + t[1] * out[1] + t[2] * out[2] < 0 ? [...p].reverse() : p), mat);
  };
  const block = (o, z, mat, f) => { box(m, o, z, mat, f); box(m, [-o[0] - z[0], o[1], o[2]], z, mat, f); };
  /** a round part that looks along dir (1 forwards, -1 back); profile [radius, height] from outside to the middle */
  const round = (x, y, z, dir, prof, mat, seg = 28) => {
    const t = new Mesh(), n = m.n;
    t.lathe([0, 0, 0], prof, seg, mat[1], mat[0], mat[2]);
    for (let i = 0; i < t.v.length; i += 14) {
      const v = t.v.slice(i, i + 14);
      m.v.push(x + v[0], y - dir * v[2], z + dir * v[1], v[3], -dir * v[5], dir * v[4], ...v.slice(6));
    }
    for (const i of t.i) m.i.push(n + i);
  };
  /** half a bumper: part of an outline, drawn through heights and how far each lies inside */
  const bumper = (l, S) => new Skin().shell(S.map(([y, d], j) => {
    const [a, b] = [S[Math.max(0, j - 1)], S[Math.min(S.length - 1, j + 1)]], w = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return l.map(([x, z, p, q]) => [Math.max(0, x - p * d), y, z - q * d, p * (b[0] - a[0]) / w, (b[1] - a[1]) / w, q * (b[0] - a[0]) / w]);
  }), PAINT);
  return { m, s, k, c, pair, block, round, bumper };
};
