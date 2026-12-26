// Shared parts for the aircraft and the vehicles of the apron: smooth skins through sections, wings, wheels, engines and lettering.
// Metres; +x is the left side, y up, +z forwards, the origin on the ground under the middle of the aircraft. Corners run counter-clockwise seen from outside.
import { Mesh, M, add, cross, hex, mul, norm, sub } from '../geom.mjs';
import { MAT } from '../traffic/kit.mjs';
export { Mesh, M, MAT, add, cross, hex, mul, norm, sub };

export const TAU = Math.PI * 2;
export const mix = (a, b, t) => a + (b - a) * t;
export const mixv = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export const sat = v => Math.max(0, Math.min(1, v));
/** Airline names and the names of the companies on the apron: `BRANDS=0` leaves them off, as on the cars. */
export const SHOWN = process.env.BRANDS !== '0';

export const paint = c => MAT.paint(hex(c));
export const flat = (c, k = 1) => [M.RUBBER, hex(c).map(v => v * k), [0, 0]];
export const metal = (c, k = 1) => [M.METAL, hex(c).map(v => v * k), [0, 0]];
export const BARE = [M.CHROME, [0.52, 0.53, 0.55], [0, 0]];
export const STEEL = [M.CHROME, [0.36, 0.36, 0.37], [0, 0]];
export const BURNT = [M.METAL, [0.075, 0.068, 0.062], [0, 0]];
export const BLACK = MAT.black;
export const DARK = MAT.dark;
export const GLASS = MAT.glass;
export const TYRE = MAT.tyre;
/** a lamp that is off: kind 0 never lights up */
export const LENS = c => [M.TLAMP, hex(c), [0, 0]];

/** Smooth line through [place, value] pairs that never swings beyond its points. */
export function curve(t) {
  const n = t.length,
    d = t.slice(1).map((q, i) => (q[1] - t[i][1]) / (q[0] - t[i][0]));
  const m = t.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    if (d[i - 1] * d[i] <= 0) return 0;
    const a = t[i][0] - t[i - 1][0],
      b = t[i + 1][0] - t[i][0],
      u = 2 * b + a,
      v = b + 2 * a;
    return (u + v) / (u / d[i - 1] + v / d[i]);
  });
  return x => {
    if (x <= t[0][0]) return t[0][1];
    if (x >= t[n - 1][0]) return t[n - 1][1];
    let i = 0;
    while (x > t[i + 1][0]) i++;
    const h = t[i + 1][0] - t[i][0],
      k = (x - t[i][0]) / h,
      k2 = k * k,
      k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * t[i][1] + (k3 - 2 * k2 + k) * h * m[i] + (3 * k2 - 2 * k3) * t[i + 1][1] + (k3 - k2) * h * m[i + 1];
  };
}

const vert = (m, p, n, [mat, col, e]) => m.vert(p, n, [0, 0], col, mat, e);
/** the points in the order in which they are seen from the side n points to */
const facing = (pts, n) => {
  const s = [0, 0, 0];
  for (let i = 1; i + 1 < pts.length; i++) cross(sub(pts[i], pts[0]), sub(pts[i + 1], pts[0])).forEach((v, k) => (s[k] += v));
  return s[0] * n[0] + s[1] * n[1] + s[2] * n[2] < 0 ? [...pts].reverse() : pts;
};
/** One triangle or one flat face; with a normal n the order of the points does not matter. */
export function face(m, pts, mat, n) {
  if (n) pts = facing(pts, n);
  const N = n ?? norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))),
    i = pts.map(p => vert(m, p, N, mat));
  for (let k = 1; k + 1 < i.length; k++) m.tri(i[0], i[k], i[k + 1]);
}
/** A smooth skin through rows of points. Seen from outside, a row runs to the right of the row before it if the points in a row run upwards.
 *  wrap: the last point of a row joins its first; normal(i, j): where the normal is known, as at the border of two colours. */
export function skin(m, rows, mat, { wrap = false, normal, flip = false } = {}) {
  const R = rows.length,
    C = rows[0].length,
    J = wrap ? C : C - 1,
    N = normal ? null : Array.from({ length: R * C }, () => [0, 0, 0]);
  const id = (i, j) => i * C + (j % C);
  const at = k => rows[Math.floor(k / C)][k % C];
  const quads = [];
  for (let i = 0; i + 1 < R; i++)
    for (let j = 0; j < J; j++) {
      let q = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)];
      if (flip) q = [q[0], q[3], q[2], q[1]];
      quads.push(q);
    }
  if (N)
    for (const q of quads) {
      const [a, b, c, d] = q.map(at),
        n = cross(sub(c, a), sub(d, b));
      for (const k of q) for (let t = 0; t < 3; t++) N[k][t] += n[t];
    }
  // points that meet in one place, as at the tip of a nose, share one normal
  if (N)
    for (const i of [0, R - 1]) {
      const p = rows[i][0];
      if (!rows[i].every(q => Math.hypot(...sub(q, p)) < 1e-6)) continue;
      const s = [0, 0, 0];
      for (let j = 0; j < C; j++) for (let t = 0; t < 3; t++) s[t] += N[i * C + j][t];
      for (let j = 0; j < C; j++) N[i * C + j] = s;
    }
  const v = Array.from({ length: R * C }, (_, k) => vert(m, at(k), norm(N ? N[k] : normal(Math.floor(k / C), k % C)), mat));
  const same = (a, b) => Math.hypot(...sub(at(a), at(b))) < 1e-6;
  for (const [a, b, c, d] of quads) {
    if (!same(a, b) && !same(b, c) && !same(c, a)) m.tri(v[a], v[b], v[c]);
    if (!same(a, c) && !same(c, d) && !same(d, a)) m.tri(v[a], v[c], v[d]);
  }
}
/** Closes a ring of points; the ring runs counter-clockwise seen from the side that shows. */
export function lid(m, ring, mat, n) {
  if (n) ring = facing(ring, n);
  const c = ring.reduce((s, p) => add(s, mul(p, 1 / ring.length)), [0, 0, 0]);
  const N = n ?? norm(ring.reduce((s, p, i) => add(s, cross(sub(p, c), sub(ring[(i + 1) % ring.length], c))), [0, 0, 0])),
    o = vert(m, c, N, mat),
    i = ring.map(p => vert(m, p, N, mat));
  for (let k = 0; k < i.length; k++) m.tri(o, i[k], i[(k + 1) % i.length]);
}
export const box = (m, lo, hi, mat, faces) => m.box(lo, sub(hi, lo), mat[1], mat[0], mat[2], faces);
export const tube = (m, a, b, r, mat, n = 8, r2 = r) => m.tube(a, b, r, r2, n, mat[1], mat[0], mat[2]);
/** a tube with both ends closed */
export function rod(m, a, b, r, mat, n = 8, r2 = r) {
  tube(m, a, b, r, mat, n, r2);
  const d = norm(sub(b, a)),
    u = norm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)),
    w = cross(d, u);
  const ring = (c, q) => Array.from({ length: n }, (_, k) => add(c, add(mul(u, Math.cos((k / n) * TAU) * q), mul(w, Math.sin((k / n) * TAU) * q))));
  lid(m, ring(b, r2), mat, d);
  lid(m, ring(a, r).reverse(), mat, mul(d, -1));
}
/** A tube through several points. */
export const pipe = (m, pts, r, mat, n = 6) => pts.slice(1).forEach((p, i) => tube(m, pts[i], p, r, mat, n));
/** A shape turned round an axle that points along `dir`: [distance along the axle, radius]… and what each stretch is made of. */
export function turned(m, c, dir, prof, n, matOf, { squash = 1, from = 0, to = 1 } = {}) {
  const d = norm(dir),
    u = norm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)),
    w = cross(d, u);
  const at = ([s, r], k) => {
    const a = mix(from, to, k / n) * TAU,
      y = Math.sin(a) * r;
    return add(c, add(mul(d, s), add(mul(u, Math.cos(a) * r), mul(w, y < 0 ? y * squash : y))));
  };
  // stretches of one material are one smooth skin, unless the line has a sharp corner
  let i = 0;
  while (i + 1 < prof.length) {
    let e = i + 1;
    const way = k => Math.atan2(prof[k + 1][1] - prof[k][1], prof[k + 1][0] - prof[k][0]);
    while (e + 1 < prof.length && matOf(e) === matOf(i) && Math.abs(Math.atan2(Math.sin(way(e) - way(e - 1)), Math.cos(way(e) - way(e - 1)))) < 0.75) e++;
    const rows = Array.from({ length: n + 1 }, (_, k) => prof.slice(i, e + 1).map(p => at(p, k)));
    // a whole turn: first and last row are the same place and need the same normal
    smoothRound(m, rows, matOf(i), to - from === 1);
    i = e;
  }
}
function smoothRound(m, rows, mat, whole) {
  if (!whole) return skin(m, rows, mat);
  const turnedRows = rows[0].map((_, j) => rows.slice(0, -1).map(r => r[j]));
  skin(m, turnedRows, mat, { wrap: true, flip: true });
}
/** Copies a mesh to the other side. */
export function mirrored(half) {
  const m = new Mesh();
  m.v = half.v.slice();
  for (let k = 0; k < m.v.length; k += 14) {
    m.v[k] = -m.v[k];
    m.v[k + 3] = -m.v[k + 3];
  }
  for (let k = 0; k < half.i.length; k += 3) m.i.push(half.i[k], half.i[k + 2], half.i[k + 1]);
  return m;
}
/** Adds one mesh to another, moved, turned about the upright axis (0 looks along +z) and in another size. */
export function join(m, q, [x, y, z] = [0, 0, 0], yaw = 0, k = 1) {
  const b = m.n,
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  for (let o = 0; o < q.v.length; o += 14) {
    const v = q.v.slice(o, o + 14),
      [X, Y, Z, a, , e] = v;
    v[0] = (X * c + Z * s) * k + x;
    v[1] = Y * k + y;
    v[2] = (Z * c - X * s) * k + z;
    v[3] = a * c + e * s;
    v[5] = e * c - a * s;
    for (const n of v) m.v.push(n);
  }
  for (const i of q.i) m.i.push(i + b);
  return m;
}
/** Builds one half and its mirror image. */
export function both(m, fn) {
  const h = new Mesh();
  fn(h);
  join(m, h);
  join(m, mirrored(h));
}

// ---------- wings ----------
/** Upper and lower side of a wing section of chord 1, thickness t: [distance from the nose of the section, height], from the back over the top to the
 * front and back below.
 */
const profile = (t, n, camber) => {
  const half = x => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4) + 0.0012 * x,
    mid = x => camber * 4 * x * (1 - x),
    X = k => (1 - Math.cos((k / n) * Math.PI)) / 2;
  const up = [],
    low = [];
  for (let k = n; k >= 0; k--) up.push([X(k), mid(X(k)) + half(X(k))]);
  for (let k = 1; k <= n; k++) low.push([X(k), mid(X(k)) - half(X(k))]);
  return [...up, ...low];
};
/** A wing through sections { p: place of its front edge, c: chord, t: thickness, up: direction of its upper side, twist }. n: points along the chord; k:
 * steps between sections.
 *  matOf(x, span): material by distance from the front edge. Returns the place on its surface for (span 0…1 between two sections, x, upper side?). */
export function wing(m, S, { n = 12, k = 4, camber = 0.012, mat, front, tip = true, root = false, back } = {}) {
  const sect = (a, b, f) => ({
    p: mixv(a.p, b.p, f),
    c: mix(a.c, b.c, f),
    t: mix(a.t, b.t, f),
    up: norm(mixv(a.up ?? [0, 1, 0], b.up ?? [0, 1, 0], f)),
    twist: mix(a.twist ?? 0, b.twist ?? 0, f),
  });
  const list = [];
  S.slice(1).forEach((b, i) => {
    const steps = b.k ?? k;
    for (let j = i ? 1 : 0; j <= steps; j++) list.push(sect(S[i], b, j / steps));
  });
  const rows = list.map(s => profile(s.t, n, camber).map(([x, y]) => {
    const u = x * Math.cos(s.twist) + y * Math.sin(s.twist),
      v = y * Math.cos(s.twist) - x * Math.sin(s.twist);
    return add(s.p, add([0, 0, -u * s.c], mul(s.up, v * s.c)));
  }));
  // a fin stands up with its left side as the upper one, which turns everything round
  const span = sub(list.at(-1).p, list[0].p),
    flip = cross(span, list[0].up)[2] > 0;
  const C = rows[0].length,
    e = Math.max(1, Math.round(n * 0.22)); // the front strip has a colour of its own
  if (front) {
    const nrm = gridNormals(rows, flip);
    skin(m, rows.map(r => r.slice(0, n - e + 1)), mat, { flip, normal: (i, j) => nrm[i][j] });
    skin(m, rows.map(r => r.slice(n - e, n + e + 1)), front, { flip, normal: (i, j) => nrm[i][j + n - e] });
    skin(m, rows.map(r => r.slice(n + e)), mat, { flip, normal: (i, j) => nrm[i][j + n + e] });
  } else skin(m, rows, mat, { flip });
  skin(m, rows.map(r => [r[C - 1], r[0]]), back ?? mat, { flip });
  if (root) lid(m, rows[0].slice(0, -1), mat, norm(sub(list[0].p, list[1].p)));
  if (tip) lid(m, rows.at(-1).slice(0, -1), mat, norm(sub(list.at(-1).p, list.at(-2).p)));
  /** place on the wing: i along the list of sections, x from the front, h above the surface */
  return (f, x, h = 0, upper = true) => {
    const q = sat(f) * (list.length - 1),
      a = Math.min(list.length - 2, Math.floor(q)),
      s = sect(list[a], list[a + 1], q - a),
      y = (upper ? 1 : -1) * (5 * s.t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4) + 0.0012 * x)
        + camber * 4 * x * (1 - x),
      u = x * Math.cos(s.twist) + y * Math.sin(s.twist),
      v = y * Math.cos(s.twist) - x * Math.sin(s.twist);
    return add(s.p, add([0, 0, -u * s.c], mul(s.up, v * s.c + (upper ? h : -h))));
  };
}
function gridNormals(rows, flip) {
  const N = rows.map(r => r.map(() => [0, 0, 0]));
  for (let i = 0; i + 1 < rows.length; i++)
    for (let j = 0; j + 1 < rows[0].length; j++) {
      const n = mul(cross(sub(rows[i + 1][j + 1], rows[i][j]), sub(rows[i][j + 1], rows[i + 1][j])), flip ? -1 : 1);
      for (const [a, b] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) for (let t = 0; t < 3; t++) N[a][b][t] += n[t];
    }
  return N;
}

// ---------- lettering, drawn on any surface: at(u, v, h) is the place u to the right and v up as the reader sees it, h above the surface ----------
const arc = (cx, cy, rx, ry, a, b, n) => Array.from({ length: n + 1 }, (_, k) => {
  const t = (mix(a, b, k / n) * TAU) / 360;
  return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry];
});
const o = (x, w) => arc(x, 0.35, w, 0.35, 0, 360, 20);
/** letters: [width, lines], capitals 1 high, small letters 0.7 */
const FONT = {
  ' ': [0.3, []],
  a: [0.52, [o(0.26, 0.26), [[0.52, 0.7], [0.52, 0]]]],
  b: [0.52, [o(0.26, 0.26), [[0, 1], [0, 0]]]],
  c: [0.46, [arc(0.26, 0.35, 0.26, 0.35, 45, 315, 16)]],
  d: [0.52, [o(0.26, 0.26), [[0.52, 1], [0.52, 0]]]],
  e: [0.52, [[[0, 0.37], [0.52, 0.37], ...arc(0.26, 0.35, 0.26, 0.35, 15, 315, 10)]]],
  g: [0.52, [o(0.26, 0.26), [[0.52, 0.7], [0.52, 0], ...arc(0.27, 0, 0.25, 0.27, 0, -150, 6).slice(1)]]],
  h: [0.48, [[[0, 0], [0, 1]], [[0, 0.44], ...arc(0.24, 0.42, 0.24, 0.28, 180, 0, 7).slice(1), [0.48, 0]]]],
  i: [0.04, [[[0.02, 0], [0.02, 0.7]], [[0.02, 0.88], [0.02, 1]]]],
  k: [0.46, [[[0, 0], [0, 1]], [[0.43, 0.7], [0.02, 0.32]], [[0.16, 0.44], [0.46, 0]]]],
  l: [0.04, [[[0.02, 0], [0.02, 1]]]],
  m: [0.8, [[[0, 0], [0, 0.7]], [[0, 0.45], ...arc(0.2, 0.45, 0.2, 0.25, 180, 0, 6).slice(1), [0.4, 0]],
    [[0.4, 0.45], ...arc(0.6, 0.45, 0.2, 0.25, 180, 0, 6).slice(1), [0.8, 0]]]],
  n: [0.48, [[[0, 0], [0, 0.7]], [[0, 0.42], ...arc(0.24, 0.42, 0.24, 0.28, 180, 0, 7).slice(1), [0.48, 0]]]],
  o: [0.54, [o(0.27, 0.27)]],
  r: [0.3, [[[0, 0], [0, 0.7]], [[0, 0.4], [0.08, 0.6], [0.2, 0.69], [0.32, 0.69]]]],
  s: [0.42, [[...arc(0.21, 0.525, 0.2, 0.175, 35, 270, 7), ...arc(0.21, 0.175, 0.21, 0.175, 90, -145, 7).slice(1)]]],
  t: [0.32, [[[0.12, 0.95], [0.12, 0.14], [0.2, 0], [0.32, 0]], [[0, 0.69], [0.32, 0.69]]]],
  u: [0.48, [[[0, 0.7], [0, 0.28], ...arc(0.24, 0.28, 0.24, 0.28, 180, 360, 7).slice(1, -1), [0.48, 0.28], [0.48, 0.7]], [[0.48, 0.3], [0.48, 0]]]],
  v: [0.48, [[[0, 0.7], [0.24, 0], [0.48, 0.7]]]],
  y: [0.48, [[[0, 0.7], [0.25, 0.05]], [[0.48, 0.7], [0.16, -0.27]]]],
  A: [0.8, [[[0, 0], [0.4, 1], [0.8, 0]], [[0.13, 0.3], [0.67, 0.3]]]],
  B: [0.66, [[[0, 0], [0, 1], [0.34, 1], ...arc(0.34, 0.765, 0.27, 0.235, 90, -90, 9).slice(1, -1), [0.34, 0.53], [0, 0.53]],
    [[0.34, 0.53], ...arc(0.36, 0.265, 0.3, 0.265, 90, -90, 10).slice(1, -1), [0.36, 0], [0, 0]]]],
  C: [0.72, [arc(0.39, 0.5, 0.39, 0.5, 45, 315, 12)]],
  D: [0.74, [[[0, 0], [0, 1], [0.32, 1], ...arc(0.32, 0.5, 0.42, 0.5, 90, -90, 9).slice(1, -1), [0.32, 0], [0, 0]]]],
  E: [0.58, [[[0.58, 1], [0, 1], [0, 0], [0.58, 0]], [[0, 0.52], [0.52, 0.52]]]],
  F: [0.56, [[[0.56, 1], [0, 1], [0, 0]], [[0, 0.5], [0.5, 0.5]]]],
  G: [0.76, [[...arc(0.39, 0.5, 0.39, 0.5, 45, 340, 12), [0.76, 0.48], [0.44, 0.48]]]],
  H: [0.68, [[[0, 0], [0, 1]], [[0.68, 0], [0.68, 1]], [[0, 0.52], [0.68, 0.52]]]],
  I: [0.04, [[[0.02, 0], [0.02, 1]]]],
  L: [0.54, [[[0, 1], [0, 0], [0.54, 0]]]],
  N: [0.7, [[[0, 0], [0, 1], [0.7, 0], [0.7, 1]]]],
  O: [0.78, [arc(0.39, 0.5, 0.39, 0.5, 90, -270, 16)]],
  P: [0.62, [[[0, 0], [0, 1], [0.34, 1], ...arc(0.34, 0.73, 0.29, 0.27, 90, -90, 7).slice(1, -1), [0.34, 0.46], [0, 0.46]]]],
  R: [0.66, [[[0, 0], [0, 1], [0.34, 1], ...arc(0.34, 0.73, 0.29, 0.27, 90, -90, 7).slice(1, -1), [0.34, 0.46], [0, 0.46]], [[0.33, 0.46], [0.66, 0]]]],
  S: [0.6, [[...arc(0.3, 0.75, 0.28, 0.25, 30, 270, 8), ...arc(0.3, 0.25, 0.3, 0.25, 90, -150, 8).slice(1)]]],
  T: [0.68, [[[0, 1], [0.68, 1]], [[0.34, 1], [0.34, 0]]]],
  U: [0.68, [[[0, 1], [0, 0.34], ...arc(0.34, 0.34, 0.34, 0.34, 180, 360, 8).slice(1, -1), [0.68, 0.34], [0.68, 1]]]],
  X: [0.72, [[[0, 0], [0.72, 1]], [[0, 1], [0.72, 0]]]],
  Y: [0.72, [[[0, 1], [0.36, 0.45], [0.36, 0]], [[0.72, 1], [0.36, 0.45]]]],
  0: [0.58, [arc(0.29, 0.5, 0.29, 0.5, 90, -270, 14)]],
  1: [0.28, [[[0, 0.78], [0.24, 1], [0.24, 0]]]],
  2: [0.58, [[...arc(0.29, 0.72, 0.28, 0.28, 165, -30, 8), [0, 0], [0.58, 0]]]],
  3: [0.58, [[...arc(0.28, 0.76, 0.26, 0.24, 150, -90, 7), ...arc(0.28, 0.26, 0.3, 0.26, 90, -150, 8).slice(1)]]],
  4: [0.64, [[[0.46, 0], [0.46, 1], [0, 0.28], [0.64, 0.28]]]],
};
/** A line w wide with mitred corners, cut so that no piece is longer than `step`, to lie on a curved surface. */
export function line(m, at, h, pts, w, mat, step = 1e9) {
  const l = [];
  pts.forEach((p, i) => {
    if (i) {
      const a = pts[i - 1],
        n = Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / step);
      for (let k = 1; k < n; k++) l.push(mixv(a, p, k / n));
    }
    l.push(p);
  });
  const n = l.length,
    shut = n > 2 && Math.hypot(l[0][0] - l[n - 1][0], l[0][1] - l[n - 1][1]) < 1e-9;
  const way = i => {
    const [a, b] = [l[i], l[i + 1]],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(a[1] - b[1]) / d, (b[0] - a[0]) / d];
  };
  const side = l.map((p, i) => {
    const a = way(i ? i - 1 : shut ? n - 2 : 0),
      b = way(i < n - 1 ? i : shut ? 0 : n - 2),
      k = w / 2 / Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]),
      q = [(a[0] + b[0]) * k, (a[1] + b[1]) * k];
    // a wide line has points in between, so that it bends with the surface
    const c = step < 1e8 ? Math.min(4, Math.ceil(w / step)) : 1;
    return Array.from({ length: c + 1 }, (_, i) => at(p[0] + q[0] * ((2 * i) / c - 1), p[1] + q[1] * ((2 * i) / c - 1), h));
  });
  skin(m, side, mat);
}
/** Lettering with its foot at v = 0, starting at u = 0. tall: height of the capitals. Returns its width. */
export function letters(m, at, text, tall, { bold = 0.15, gap = 0.14, slant = 0, mat, h = 0.006, step = 1e9, middle = false } = {}) {
  const g = [...text].map(c => {
    if (!FONT[c]) throw new Error('no letter ' + c + ' in tools/aircraft/kit.mjs');
    return FONT[c];
  });
  const W = (g.reduce((s, [w]) => s + w, 0) + (gap + bold) * (g.length - 1) + bold) * tall;
  if (!SHOWN) return W;
  let x = middle ? -W / 2 : 0;
  for (const [w, lines] of g) {
    for (const l of lines) line(m, at, h, l.map(([a, b]) => [x + (bold / 2 + a + b * slant) * tall, (bold / 2 + b * (1 - bold)) * tall]), bold * tall,
      mat, step);
    x += (w + gap + bold) * tall;
  }
  return W;
}
/** Outline of a rectangle with round corners, counter-clockwise: u and v from the middle. */
export const rounded = (w, h, r, n = 3) => [[1, 1, 0], [-1, 1, 90], [-1, -1, 180],
  [1, -1, 270]].flatMap(([a, b, t]) => arc(a * (w / 2 - r), b * (h / 2 - r), r, r, t, t + 90, n));

// ---------- wheels ----------
/** A tyre on its rim, axle along x, outer face at +x. */
export function wheel(m, [x, y, z], r, w, q, { rim = 0.56, hub = metal('#c9cccd') } = {}) {
  const n = [30, 14, 8][q],
    c = Math.min(w * 0.35, r * 0.22),
    p = q
      ? [[-w / 2, 0], [-w / 2, r * 0.9], [-w / 4, r], [w / 4, r], [w / 2, r * 0.9], [w / 2, r * rim], [w / 2 - 0.03, 0]]
      : [
        [-w / 2 + 0.05, 0], [-w / 2 + 0.05, r * rim], [-w / 2, r * (rim + 0.06)], [-w / 2, r - c], [-w / 2 + c * 0.35, r - c * 0.3], [-w / 2 + c, r],
          [-w * 0.1, r],
        [w * 0.1, r], [w / 2 - c, r], [w / 2 - c * 0.35, r - c * 0.3], [w / 2, r - c], [w / 2, r * (rim + 0.06)], [w / 2 - 0.02, r * rim],
        [w / 2 - 0.05, r * rim * 0.92], [w / 2 - 0.07, r * 0.3], [w / 2 - 0.02, r * 0.27], [w / 2, r * 0.16], [w / 2, 0],
      ];
  const last = p.length - (q ? 3 : 6);
  turned(m, [x, y, z], [1, 0, 0], p, n, i => (i > last ? hub : TYRE));
  if (!q)
    for (let k = 0; k < 9; k++) { // the holes in the rim
      const a = (k / 9) * TAU,
        at = (u, v) => [x + w / 2 - 0.052, y + Math.sin(a) * (r * 0.43 + v) + Math.cos(a) * u, z + Math.cos(a) * (r * 0.43 + v) - Math.sin(a) * u];
      const d = r * 0.06;
      face(m, [at(-d, -d), at(-d, d), at(d, d), at(d, -d)], DARK, [1, 0, 0]);
    }
}
