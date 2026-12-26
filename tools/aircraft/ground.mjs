// What stands round an aircraft on the apron: tug, belt loader, baggage tractor and carts, stairs, catering lorry, tanker, bus, ground power unit, cones
// and chocks.
// The sizes are those of common makes, nobody's in particular. The origin is on the ground under the middle, +z is forwards.
import { BLACK, DARK, GLASS, LENS, Mesh, STEEL, TAU, add, both, box, face, flat, join, lid, metal, mirrored, mix, norm, paint, pipe, rod, rounded, skin,
  sub, tube, turned, wheel } from './kit.mjs';

const WHITE = paint('#eceeee'),
  YELLOW = paint('#e6b21e'),
  ORANGE = flat('#e2521a'),
  GREY = paint('#8e9496'),
  FRAME = metal('#4a4e50'),
  ZINC = metal('#a9adae'),
  LAMP = LENS('#dfe3e2'),
  RED = LENS('#8a1512'),
  AMBER = LENS('#d9801a'),
  BELT = flat('#1b1c1d'),
  INK = flat('#22262c');

/** A body with a side view of [z, y] points, counter-clockwise as seen from the left side with the front on the left… any convex shape; from x0 to x1. */
function block(m, pts, x0, x1, mat, { glass = [], cap = mat } = {}) {
  const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length],
      mid = [(p[0] + q[0]) / 2 - c[0], (p[1] + q[1]) / 2 - c[1]];
    let n = [0, q[0] - p[0], p[1] - q[1]];
    if (n[2] * mid[0] + n[1] * mid[1] < 0) n = n.map(v => -v);
    n = norm(n);
    face(m, [[x0, p[1], p[0]], [x1, p[1], p[0]], [x1, q[1], q[0]], [x0, q[1], q[0]]], mat, n);
    const g = glass.find(g => g[0] === i);
    if (g) {
      const [, a, b, e = 0.08] = g, // from a to b along this side
        P = t => [mix(p[0], q[0], t), mix(p[1], q[1], t)];
      face(m, [[x0 + e, ...P(a).reverse()], [x1 - e, ...P(a).reverse()], [x1 - e, ...P(b).reverse()],
        [x0 + e, ...P(b).reverse()]].map(v => add(v, n.map(k => k * 0.008))), GLASS, n);
    }
  });
  face(m, pts.map(([z, y]) => [x1, y, z]), cap, [1, 0, 0]);
  face(m, pts.map(([z, y]) => [x0, y, z]), cap, [-1, 0, 0]);
}
/** A box with round upright corners and a small bevel round its top. */
function round(m, lo, hi, r, mat, q) {
  if (q === 2) return box(m, lo, hi, mat);
  const c = [(lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2],
    b = Math.min(0.05, r / 2),
    ring = (k, y) => rounded(hi[0] - lo[0] - 2 * k, hi[2] - lo[2] - 2 * k, Math.max(0.01, r - k), q ? 1 : 4).map(([u, v]) => [c[0] + u, y, c[1] - v]);
  skin(m, [ring(0, lo[1]), ring(0, hi[1] - b)], mat, { wrap: true, flip: true });
  skin(m, [ring(0, hi[1] - b), ring(b * 0.3, hi[1] - b * 0.3), ring(b, hi[1])], mat, { wrap: true, flip: true });
  lid(m, ring(b, hi[1]), mat, [0, 1, 0]);
  lid(m, ring(0, lo[1]), DARK, [0, -1, 0]);
}
/** Glass or another sheet on a side wall: x, from (z0, y0) to (z1, y1). */
const sheet = (m, x, z0, y0, z1, y1, mat = GLASS) => both(m, h => face(h, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], mat, [1, 0, 0]));
/** A sheet across the front (way 1) or the back (way -1). */
const across = (m, z, x0, y0, x1, y1, mat, way = 1) => face(m, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], mat, [0, 0, way]);
function axle(m, z, track, r, w, q, twin = false) {
  const h = new Mesh();
  wheel(h, [track / 2, r, z], r, w, q, { rim: 0.58 });
  if (twin && q < 2) wheel(h, [track / 2 - w * 1.15, r, z], r, w, 1);
  join(m, h);
  join(m, mirrored(h));
  if (q < 2) rod(m, [-track / 2 + w, r, z], [track / 2 - w, r, z], 0.06, FRAME, 6);
}
/** Beacon on the roof. */
const beacon = (m, p, q) => (q === 2 ? 0 : turned(m, p, [0, 1, 0], [[0, 0.07], [0.09, 0.065], [0.13, 0.03], [0.135, 0]], q ? 6 : 14, () => AMBER));
const mirrors = (m, x, y, z, q) => {
  if (q < 2) both(m, h => {
    rod(h, [x, y + 0.15, z], [x + 0.2, y + 0.12, z + 0.1], 0.015, BLACK, 5);
    box(h, [x + 0.12, y - 0.25, z + 0.07], [x + 0.3, y + 0.14, z + 0.15], BLACK);
  });
};
const lamps = (m, x, y, z, w = 0.22, h = 0.14) => both(m, k => face(k,
  [[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], LAMP, [0, 0, 1]));
const tails = (m, x, y, z, w = 0.12, h = 0.24) => both(m, k => face(k,
  [[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], RED, [0, 0, -1]));
/** A railing through points on the floor. */
function rail(m, pts, h, q, mat = ZINC) {
  if (q === 2) return;
  const n = q ? 4 : 7;
  pipe(m, pts.map(p => add(p, [0, h, 0])), 0.022, mat, n);
  pipe(m, pts.map(p => add(p, [0, h * 0.55, 0])), 0.015, mat, n);
  pts.forEach((p, i) => {
    tube(m, p, add(p, [0, h, 0]), 0.02, mat, n);
    if (!i) return;
    const a = pts[i - 1],
      k = Math.round(Math.hypot(...sub(p, a)) / 1.1);
    for (let j = 1; j < k; j++) {
      const b = a.map((v, t) => mix(v, p[t], j / k));
      tube(m, b, add(b, [0, h, 0]), 0.016, mat, n);
    }
  });
}

/** Aircraft tug: 5.4 m long, 2.5 m wide, low enough to go under the nose. */
function tug(q) {
  const m = new Mesh();
  round(m, [-1.22, 0.3, -2.65], [1.22, 1.12, 2.65], 0.22, WHITE, q);
  block(m, [[1.7, 1.1], [1.45, 1.98], [0.35, 2.02], [0.25, 1.1]], -0.95, 0.95, WHITE, { glass: [[0, 0.12, 0.92], [2, 0.08, 0.6]] });
  sheet(m, 0.958, 0.42, 1.2, 1.42, 1.86);
  for (const z of [1.62, -1.62]) axle(m, z, 2.2, 0.52, 0.36, q);
  if (q < 2) {
    both(m, h => { // arches over the wheels
      for (const z of [1.62, -1.62]) {
        const N = q ? 6 : 14;
        skin(h, Array.from({ length: N + 1 }, (_, i) => [0.53,
          0.66].map(r => [1.226, 0.5 + Math.sin((i / N) * Math.PI) * r, z + Math.cos((i / N) * Math.PI) * r])), BLACK);
        skin(h, Array.from({ length: N + 1 }, (_, i) => [0, 0.56].map(r => [1.224, 0.5 + Math.sin((i / N) * Math.PI) * r,
          z + Math.cos((i / N) * Math.PI) * r])), DARK);
      }
    });
    for (let i = 0; i < 6; i++) box(m, [-0.7, 1.121, -2.3 + i * 0.3], [0.7, 1.135, -2.12 + i * 0.3], DARK); // grille over the engine
    for (const z of [2.66, -2.66]) for (let i = 0; i < 8; i++) across(m, z + Math.sign(z) * 0.004, -1 + i * 0.25, 0.36, -0.875 + i * 0.25, 0.58,
      i % 2 ? YELLOW : INK, Math.sign(z));
    box(m, [-0.14, 0.42, 2.64], [0.14, 0.62, 2.84], FRAME); // coupling
    box(m, [-0.14, 0.42, -2.84], [0.14, 0.62, -2.64], FRAME);
  }
  lamps(m, 0.85, 0.82, 2.66);
  tails(m, 1, 0.82, -2.66);
  beacon(m, [0.6, 2, 0.8], q);
  return m;
}

/** Self-propelled belt loader: 7.6 m with the belt raised to a hold. The belt rises towards +z. */
function loader(q) {
  const m = new Mesh();
  round(m, [-1, 0.34, -2.3], [1, 0.86, 2.1], 0.15, WHITE, q);
  axle(m, 1.45, 1.8, 0.36, 0.22, q);
  axle(m, -1.6, 1.8, 0.36, 0.22, q);
  const lo = [0.32, 0.86, -3.7],
    hi = [0.32, 2.42, 3.75],
    at = (t, u, v) => add(add(lo, [u, v, 0]), [0, (hi[1] - lo[1]) * t, (hi[2] - lo[2]) * t]),
    slab = (u0, u1, v0, v1, mat) => {
      const c = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]],
        N = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]];
      c.forEach(([u, v], i) => {
        const [a, b] = c[(i + 1) % 4];
        face(m, [at(0, u, v), at(1, u, v), at(1, a, b), at(0, a, b)], mat, N[i]);
      });
      face(m, c.map(([u, v]) => at(1, u, v)), mat, [0, 0, 1]);
      face(m, c.map(([u, v]) => at(0, u, v)), mat, [0, 0, -1]);
    };
  slab(-0.42, 0.42, -0.02, 0.05, BELT);
  slab(-0.5, -0.42, -0.2, 0.1, YELLOW);
  slab(0.42, 0.5, -0.2, 0.1, YELLOW);
  if (q < 2) {
    for (const t of [0, 1]) rod(m, at(t, -0.42, -0.02), at(t, 0.42, -0.02), 0.07, STEEL, q ? 6 : 12);
    for (const [z, t] of [[1.7, 0.83], [-1.7, 0.27]]) both(m,
      h => rod(h, [0.36, 0.8, z], [0.36, mix(lo[1], hi[1], t) - 0.15, mix(lo[2], hi[2], t)], 0.05, ZINC, 6));
    rail(m, [[-0.95, 0.86, -2.1], [-0.95, 0.86, -0.4]], 0.9, q);
    box(m, [-0.95, 0.86, 0.1], [-0.45, 1.12, 0.6], BLACK); // seat
    box(m, [-0.95, 1.12, 0.06], [-0.45, 1.6, 0.16], BLACK);
    rod(m, [-0.7, 0.86, 1.3], [-0.7, 1.35, 1.05], 0.025, BLACK, 6);
    turned(m, [-0.7, 1.36, 1.04], norm([0, 1, -0.5]), [[0, 0.2], [0.025, 0.2], [0.025, 0.16], [0, 0.16]], q ? 8 : 18, () => BLACK);
  }
  lamps(m, 0.75, 0.68, 2.11, 0.18, 0.12);
  tails(m, 0.85, 0.66, -2.31, 0.1, 0.14);
  return m;
}

/** Baggage tractor, 3 m. */
function tractor(q) {
  const m = new Mesh();
  block(m, [[1.5, 0.35], [1.5, 0.85], [1.35, 0.98], [0.3, 1.04], [0.3, 0.35]], -0.64, 0.64, WHITE);
  round(m, [-0.64, 0.35, -1.5], [0.64, 0.62, 0.32], 0.08, WHITE, q);
  round(m, [-0.6, 0.62, -1.48], [0.6, 0.98, -0.75], 0.08, WHITE, q);
  box(m, [-0.52, 0.62, -0.62], [0.52, 0.86, -0.12], BLACK);
  box(m, [-0.52, 0.86, -0.72], [0.52, 1.3, -0.6], BLACK);
  box(m, [-0.66, 1.9, -0.95], [0.66, 1.96, 0.55], WHITE);
  both(m, h => {
    for (const [a, b] of [[[0.58, 1.02, 0.36], [0.58, 1.9, 0.18]], [[0.58, 0.96, -0.86], [0.58, 1.9, -0.86]]]) tube(h, a, b, 0.03, FRAME, q ? 4 : 8);
  });
  face(m, [[-0.55, 1.06, 0.34], [0.55, 1.06, 0.34], [0.55, 1.88, 0.18], [-0.55, 1.88, 0.18]], GLASS, norm([0, 0.2, 1]));
  face(m, [[-0.55, 1.06, 0.33], [0.55, 1.06, 0.33], [0.55, 1.88, 0.17], [-0.55, 1.88, 0.17]], GLASS, norm([0, -0.2, -1]));
  if (q < 2) {
    rod(m, [0.28, 0.9, 0.25], [0.28, 1.15, 0.02], 0.02, BLACK, 6);
    turned(m, [0.28, 1.16, 0], norm([0, 1, -0.6]), [[0, 0.19], [0.025, 0.19], [0.025, 0.15], [0, 0.15]], q ? 8 : 18, () => BLACK);
    box(m, [-0.06, 0.36, -1.66], [0.06, 0.48, -1.48], FRAME);
    for (let i = 0; i < 4; i++) across(m, 1.506, -0.4, 0.45 + i * 0.09, 0.4, 0.5 + i * 0.09, DARK);
  }
  axle(m, 0.95, 1.12, 0.3, 0.2, q);
  axle(m, -1, 1.12, 0.36, 0.24, q);
  lamps(m, 0.5, 0.75, 1.506, 0.14, 0.14);
  tails(m, 0.5, 0.75, -1.49, 0.1, 0.12);
  beacon(m, [-0.45, 1.96, -0.7], q);
  return m;
}

const BAGS = ['#1e2024', '#26303f', '#4a1f22', '#3b3f42', '#5a4a34', '#20352c', '#17181b', '#6b2a2a'];
/** Baggage cart, 3.3 m: a roof on four posts, lattice at the ends and curtains rolled up; with bags or empty. */
function cart(q, full) {
  const m = new Mesh();
  box(m, [-0.76, 0.42, -1.5], [0.76, 0.52, 1.5], ZINC);
  round(m, [-0.79, 1.93, -1.53], [0.79, 2, 1.53], 0.05, WHITE, q);
  const n = q ? 4 : 8;
  both(m, h => {
    for (const z of [-1.45, 1.45]) tube(h, [0.72, 0.52, z], [0.72, 1.93, z], 0.03, ZINC, n);
    if (q < 2) for (const y of [0.85, 1.2]) tube(h, [0.72, y, -1.45], [0.72, y, 1.45], 0.015, ZINC, 4);
    // rolled curtain
    if (q < 2) turned(h, [0.74, 1.86, 0], [0, 0, 1], [[-1.42, 0], [-1.42, 0.06], [1.42, 0.06], [1.42, 0]], q ? 5 : 10, () => flat('#2c4a63'));
  });
  for (const z of [-1.45, 1.45]) {
    if (q === 2) continue;
    for (let i = 1; i < 7; i++) tube(m, [-0.72 + i * 0.206, 0.52, z], [-0.72 + i * 0.206, 1.93, z], 0.012, ZINC, 4);
    for (let i = 1; i < 5; i++) tube(m, [-0.72, 0.52 + i * 0.28, z], [0.72, 0.52 + i * 0.28, z], 0.012, ZINC, 4);
  }
  axle(m, 1.05, 1.24, 0.21, 0.13, q);
  axle(m, -1.05, 1.24, 0.21, 0.13, q);
  rod(m, [0, 0.36, 1.45], [0, 0.32, 2.15], 0.035, FRAME, 6);
  if (full) {
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let row = 0; row < 3; row++)
      for (let c = 0; c < 2; c++)
        for (let z = -1.38; z < 1.1; ) {
          const d = 0.24 + rnd() * 0.12,
            h = 0.3 + rnd() * 0.06,
            x = -0.68 + c * 0.7;
          if (rnd() < 0.86 - row * 0.2) round(m, [x + rnd() * 0.05, 0.53 + row * 0.36, z],
            [x + 0.6 + rnd() * 0.05, 0.53 + row * 0.36 + h, z + d - 0.02], 0.05, flat(BAGS[Math.floor(rnd() * BAGS.length)]), q === 0 ? 1 : 2);
          z += d;
        }
  }
  return m;
}

/** Passenger stairs on wheels; the platform, 2.7 m up, is at +z and touches the aircraft with its front edge. */
function stairs(q) {
  const m = new Mesh(),
    H = 2.7,
    N = 14,
    z0 = -2.9,
    z1 = 1.5,
    at = t => [mix(z0, z1, t), mix(0.25, H, t)];
  for (let i = 0; i < N; i++) {
    const [z, y] = at(i / N),
      [z2, y2] = at((i + 1) / N);
    if (q < 2) {
      box(m, [-0.72, y2 - 0.045, z - 0.02], [0.72, y2, z2 + 0.02], ZINC);
      if (q === 0) box(m, [-0.72, y2 - 0.001, z - 0.022], [0.72, y2 + 0.004, z + 0.03], YELLOW);
    } else face(m, [[-0.72, y, z], [0.72, y, z], [0.72, y2, z2], [-0.72, y2, z2]], ZINC, norm([0, 1, -0.6]));
  }
  face(m, [[-0.72, 0.18, z0], [0.72, 0.18, z0], [0.72, H - 0.18, z1], [-0.72, H - 0.18, z1]], FRAME, norm([0, -1, 0.55]));
  face(m, [[-0.72, 0.17, z0 + 0.04], [0.72, 0.17, z0 + 0.04], [0.72, H - 0.13, z1 + 0.04], [-0.72, H - 0.13, z1 + 0.04]], DARK, norm([0, 1, -0.55]));
  both(m, h => { // cheeks with solid balustrades
    const w = 0.05,
      S = [[...at(0)], [...at(1)]];
    for (const [x, n] of [[0.72 + w, 1], [0.72, -1]])
      face(h, [[x, S[0][1] - 0.2, S[0][0]], [x, S[1][1] - 0.2, S[1][0]], [x, S[1][1] + 1.05, S[1][0]], [x, S[0][1] + 1.0, S[0][0]]], WHITE, [n, 0, 0]);
    face(h, [[0.72, S[0][1] + 1, S[0][0]], [0.72 + w, S[0][1] + 1, S[0][0]], [0.72 + w, S[1][1] + 1.05, S[1][0]], [0.72, S[1][1] + 1.05, S[1][0]]],
      FRAME, norm([0, 1, -0.55]));
    face(h, [[0.72, S[0][1] - 0.2, z0], [0.72 + w, S[0][1] - 0.2, z0], [0.72 + w, S[0][1] + 1, z0], [0.72, S[0][1] + 1, z0]], WHITE, [0, 0, -1]);
    // platform sides
    for (const [x, n] of [[0.72 + w, 1], [0.72, -1]]) face(h, [[x, H - 0.2, z1], [x, H - 0.2, 2.85], [x, H + 1.05, 2.85], [x, H + 1.05, z1]], WHITE,
      [n, 0, 0]);
    face(h, [[0.72, H + 1.05, z1], [0.72 + w, H + 1.05, z1], [0.72 + w, H + 1.05, 2.85], [0.72, H + 1.05, 2.85]], FRAME, [0, 1, 0]);
    face(h, [[0.72, H - 0.2, 2.85], [0.72 + w, H - 0.2, 2.85], [0.72 + w, H + 1.05, 2.85], [0.72, H + 1.05, 2.85]], WHITE, [0, 0, 1]);
    for (const z of [0.2, 2.2]) tube(h, [0.6, 0.45, z], [0.6, z > 1 ? H - 0.1 : 1.75, z], 0.05, ZINC, q ? 4 : 8);
    if (q < 2) rod(h, [0.6, 0.5, 2.2], [0.6, 1.7, 0.2], 0.03, ZINC, 5);
  });
  box(m, [-0.72, H - 0.1, z1], [0.72, H, 2.9], ZINC);
  box(m, [-0.74, H - 0.16, 2.86], [0.74, H + 0.03, 3], BLACK); // rubber edge
  // chassis
  box(m, [-0.7, 0.36, -2.1], [0.7, 0.54, 2.6], FRAME);
  round(m, [-0.7, 0.54, 0.75], [0.7, 1.35, 1.9], 0.08, WHITE, q);
  axle(m, 1.9, 1.42, 0.32, 0.2, q);
  axle(m, -1.5, 1.42, 0.32, 0.2, q);
  return m;
}

/** Cab and chassis of a lorry; its front is at z. */
function lorry(m, z, q, { paint: P = WHITE, h = 2.55, back, wheels }) {
  block(m, [[z, 0.45], [z, 1.35], [z - 0.12, 2.0], [z - 0.32, h], [z - 1.75, h], [z - 1.75, 0.45]], -1.12, 1.12, P,
    { glass: [[1, 0.1, 1, 0.1], [2, 0, 0.72, 0.1]] });
  sheet(m, 1.128, z - 1.32, 1.42, z - 0.32, 2.12);
  if (q < 2) {
    both(m, k => {
      for (const s of [z - 0.24, z - 1.4]) face(k, [[1.124, 0.5, s], [1.124, 0.5, s + 0.015], [1.124, 2.2, s + 0.015], [1.124, 2.2, s]], DARK, [1, 0, 0]);
      box(k, [1.12, 1.2, z - 1.3], [1.14, 1.25, z - 1.15], BLACK);
    });
    across(m, z + 0.005, -0.7, 0.75, 0.7, 1.15, DARK);
    box(m, [-1.14, 0.38, z - 0.1], [1.14, 0.62, z + 0.06], GREY);
  }
  mirrors(m, 1.12, 1.95, z - 0.15, q);
  lamps(m, 0.85, 0.74, z + (q < 2 ? 0.065 : 0.01), 0.3, 0.16);
  box(m, [-0.45, 0.55, back], [0.45, 0.85, z - 1.7], FRAME);
  wheels.forEach((w, i) => axle(m, w, 2.1, 0.48, 0.28, q, i > 0));
  beacon(m, [0.7, h, z - 0.9], q);
}
/** Catering lorry, 7.8 m, its box down on the chassis. */
function catering(q) {
  const m = new Mesh();
  lorry(m, 3.9, q, { back: -3.8, wheels: [2.75, -2.1] });
  round(m, [-1.24, 1.15, -3.85], [1.24, 3.45, 2], 0.05, WHITE, q);
  if (q < 2) {
    across(m, -3.86, -1.05, 1.25, 1.05, 3.3, GREY, -1);
    for (let i = 0; i < 12; i++) across(m, -3.866, -1.05, 1.3 + i * 0.165, 1.05, 1.31 + i * 0.165, DARK, -1);
    box(m, [-1.1, 3.0, 2], [1.1, 3.1, 3.85], ZINC); // platform over the cab
    rail(m, [[-1.05, 3.1, 2.05], [-1.05, 3.1, 3.8], [1.05, 3.1, 3.8], [1.05, 3.1, 2.05]], 1, q);
    both(m, h => { // scissor lift
      rod(h, [0.9, 0.95, -2.8], [0.9, 1.15, 0.8], 0.06, YELLOW, 6);
      rod(h, [0.8, 1.13, -2.8], [0.8, 0.95, 0.8], 0.06, YELLOW, 6);
      for (const z of [-3.2, 1.2]) box(h, [0.95, 0.12, z], [1.15, 0.85, z + 0.2], YELLOW);
    });
  }
  both(m, h => face(h, [[1.246, 1.3, -3.6], [1.246, 1.3, 1.8], [1.246, 1.55, 1.8], [1.246, 1.55, -3.6]], paint('#2d6a8a'), [1, 0, 0]));
  box(m, [-1.2, 0.55, -3.8], [1.2, 0.95, -3.7], FRAME);
  tails(m, 1.05, 0.75, -3.81);
  return m;
}
/** Tanker, 9.2 m. */
function tanker(q) {
  const m = new Mesh(),
    n = [28, 16, 8][q];
  lorry(m, 4.6, q, { back: -4.5, wheels: [3.35, -1.9, -3.2] });
  const ring = (z, k) => Array.from({ length: n }, (_, j) => {
    const a = (j / n) * TAU,
      [u, v] = [Math.sin(a), Math.cos(a)];
    return [Math.sign(u) * Math.abs(u) ** 0.72 * 1.2 * k, 1.95 + Math.sign(v) * Math.abs(v) ** 0.72 * 0.95 * k, z];
  });
  skin(m, [[2.62, 0.05], [2.6, 0.7], [2.5, 0.93], [2.35, 1], [-4.2, 1], [-4.35, 0.93], [-4.45, 0.7], [-4.47, 0.05]].map(([z, k]) => ring(z, k)), WHITE,
    { wrap: true, flip: true });
  if (q < 2) {
    round(m, [-1.22, 0.62, -0.9], [1.22, 1.35, 1.5], 0.05, GREY, q); // pumps and hoses
    both(m, h => {
      for (let i = 0; i < 9; i++) face(h, [[1.226, 0.7 + i * 0.065, -0.7], [1.226, 0.7 + i * 0.065, 1.3], [1.226, 0.72 + i * 0.065, 1.3],
        [1.226, 0.72 + i * 0.065, -0.7]], DARK, [1, 0, 0]);
      face(h, [[1.21, 1.88, -2.6], [1.21, 1.88, -2], [1.21, 2.18, -2], [1.21, 2.18, -2.6]], flat('#c9891c'), [1, 0, 0]);
      face(h, [[1.21, 1.8, -1.4], [1.21, 1.8, 1.7], [1.21, 1.98, 1.7], [1.21, 1.98, -1.4]], flat('#b3262a'), [1, 0, 0]);
    });
    for (const z of [1.5, -0.8, -3]) turned(m, [0, 2.88, z], [0, 1, 0], [[0, 0.3], [0.09, 0.3], [0.09, 0]], q ? 8 : 18, () => ZINC);
    rail(m, [[-0.5, 2.88, -4], [-0.5, 2.88, 2.2]], 0.6, q);
    both(m, h => rod(h, [0.2, 0.9, -4.5], [0.2, 2.8, -4.48], 0.02, ZINC, 5));
  }
  box(m, [-1.15, 0.55, -4.5], [1.15, 0.95, -4.4], FRAME);
  tails(m, 1, 0.75, -4.51);
  return m;
}
/** Apron bus: 13.8 m long, 3 m wide, low floor, wide doors on both sides. */
function bus(q) {
  const m = new Mesh(),
    X = 1.5;
  round(m, [-X, 0.28, -6.9], [X, 2.95, 6.9], 0.24, WHITE, q);
  box(m, [-1.2, 2.95, -5.5], [1.2, 3.08, -2.5], GREY);
  both(m, h => {
    face(h, [[X + 0.006, 1.15, -6.4], [X + 0.006, 1.15, 6.45], [X + 0.006, 2.45, 6.45], [X + 0.006, 2.45, -6.4]], GLASS, [1, 0, 0]);
    for (const z of [3.1, -0.2, -3.6]) { // doors
      face(h, [[X + 0.01, 0.38, z - 0.85], [X + 0.01, 0.38, z + 0.85], [X + 0.01, 2.55, z + 0.85], [X + 0.01, 2.55, z - 0.85]], GLASS, [1, 0, 0]);
      if (q < 2) for (const k of [-0.87, -0.02, 0.83]) box(h, [X, 0.36, z + k], [X + 0.025, 2.57, z + k + 0.04], BLACK);
    }
    if (q < 2) for (const z of [5.6, 4.5, 1.45, -1.9, -5.2]) box(h, [X, 1.15, z], [X + 0.014, 2.45, z + 0.07], BLACK);
    face(h, [[X + 0.008, 2.6, -6.4], [X + 0.008, 2.6, 6.4], [X + 0.008, 2.78, 6.4], [X + 0.008, 2.78, -6.4]], paint('#4a7f3a'), [1, 0, 0]);
  });
  across(m, 6.908, -1.22, 1.05, 1.22, 2.5, GLASS);
  across(m, 6.908, -1.22, 2.56, 1.22, 2.8, BLACK);
  across(m, -6.908, -1.1, 1.4, 1.1, 2.4, GLASS, -1);
  for (const z of [4.9, -5.6 + 0.9]) axle(m, z, 2.76, 0.42, 0.28, q);
  lamps(m, 1.05, 0.72, 6.91, 0.32, 0.16);
  tails(m, 1.2, 0.85, -6.91, 0.14, 0.3);
  mirrors(m, 1.5, 2.2, 6.8, q);
  beacon(m, [0, 2.95, 6], q);
  return m;
}
/** Ground power unit on a trailer, 2.9 m, with its cable. */
function gpu(q) {
  const m = new Mesh();
  round(m, [-0.75, 0.42, -1.3], [0.75, 1.62, 1.3], 0.08, YELLOW, q);
  if (q < 2) {
    both(m, h => {
      for (const [z, w] of [[-0.95, 0.75], [0.25, 0.75]])
        for (let i = 0; i < 8; i++) face(h, [[0.756, 0.62 + i * 0.1, z], [0.756, 0.62 + i * 0.1, z + w], [0.756, 0.66 + i * 0.1, z + w],
          [0.756, 0.66 + i * 0.1, z]], DARK, [1, 0, 0]);
    });
    across(m, -1.306, -0.5, 0.95, 0.5, 1.45, DARK, -1);
    turned(m, [0.4, 1.62, -0.9], [0, 1, 0], [[0, 0.05], [0.25, 0.05], [0.25, 0.035], [0.1, 0.03]], 10, () => STEEL);
  }
  axle(m, 0.85, 1.3, 0.27, 0.16, q);
  axle(m, -0.85, 1.3, 0.27, 0.16, q);
  rod(m, [0, 0.45, 1.3], [0, 0.3, 2.1], 0.035, FRAME, 6);
  return m;
}
/** Traffic cone, 0.75 m, orange with two white bands. */
function cone(q) {
  const m = new Mesh(),
    r = y => mix(0.145, 0.03, y / 0.72);
  box(m, [-0.2, 0, -0.2], [0.2, 0.035, 0.2], q ? ORANGE : BLACK);
  turned(m, [0, 0.03, 0], [0, 1, 0], [[0, r(0)], [0.2, r(0.2)], [0.33, r(0.33)], [0.44, r(0.44)], [0.55, r(0.55)], [0.72, r(0.72)], [0.72, 0]],
    [20, 8, 4][q], i => (i === 1 || i === 3 ? flat('#e9e9e4') : ORANGE));
  return m;
}
/** A pair of chocks with their rope: in front of and behind a wheel 1.06 m high whose middle is the origin. */
function chock(q) {
  const m = new Mesh();
  for (const s of [1, -1]) block(m, [[0.42 * s, 0], [0.36 * s, 0.16], [0.62 * s, 0.03], [0.62 * s, 0]], -0.32, 0.32, YELLOW);
  if (q === 0) pipe(m, [[0.34, 0.06, 0.5], [0.44, 0.02, 0.1], [0.42, 0.02, -0.2], [0.34, 0.06, -0.5]], 0.012, flat('#b8a05a'), 5);
  return m;
}
export const GROUND = {
  tug, loader, tractor, cart: q => cart(q, true), cart0: q => cart(q, false), stairs, catering, tanker, bus, gpu, cone, chock,
};
/** half width, front and back of each, for collisions and for keeping them apart */
export const FOOT = {
  tug: [1.25, 2.8, -2.8], loader: [1, 3.7, -3.7], tractor: [0.7, 1.5, -1.6], cart: [0.8, 1.55, -1.55], cart0: [0.8, 1.55, -1.55], stairs: [0.8, 2.9, -2.9],
  catering: [1.25, 3.95, -3.85], tanker: [1.22, 4.65, -4.5], bus: [1.5, 6.9, -6.9], gpu: [0.76, 1.35, -1.3],
};
