// Grand Hotel Kempinski Riga, part 3 of 3: the Vaļņu iela side, the north-west side, the yards, all roofs and the simple shape for the distance.
// Measured: the outline from the map; roof edge 25.8 m, ridges near 29.5 m, all slopes, the low roofs (8.5, 7, 6.2, 5.5 and 4.8 m), the lift tower,
//   the boxes on the roof and the two flat strips at 25 m cut into the slopes, from the city's 3D model (scan of 2022).
// From photographs: Vaļņu iela in a visitor's panorama of August 2020, worked out along the known outline: three tall blocks with two-storey wings
//   between them, four window axes and a portico on each block, the gate, the downpipe, the blind side walls with cornices, the parapet posts.
// Guessed: the attic windows on Vaļņu iela (hidden by the cornice in the panorama), the exact openings of the low wing next to Teātra iela, the
//   shape of the parapet round the corners beyond the first posts, the glass walls of the terraces. The restaurant Stage 22 is on the eighth floor;
//   that the flat strips at 25 m are its terraces is likely (the floor fits) but no photo proves it.
// No photo shows the yards: their walls are plain. The north-west side is a party wall with Aspazijas bulvāris 20 and Vaļņu iela 18.
// Plan: s runs along Aspazijas bulvāris from the corner at (-57.65, 186.49) to Teātra iela, t from the boulevard to Vaļņu iela, both in metres.
import { M, add, cross, hex, norm, sub } from '../../../../tools/geom.mjs';
import { Face } from '../../../../tools/face.mjs';
import * as K from './kit.mjs';

const { EAVE, F, H, IRON, P, PINK, TRIM } = K;
const ROOF_OUT = 0; // the slopes start on the wall line, behind the closed top of the cornice
const RECESS = 0.94; // the middle of the boulevard front stands back this far
const LOW = 8.5; // roof of the two-storey wing of Vaļņu iela
const ROOF = hex('#5f6468');
const ROOF_EDGE = hex('#4f5458');
const FLAT = hex('#6c6b68');
const DECKING = hex('#8b7c6a');
const METAL = hex('#8d9092');
const CAP = hex('#77726b');
const FRAME = hex('#3f3a36');
const WALL_YARD = PINK; // a guess: the yard walls in the colour of the fronts
const GATE = hex('#3c3c3d');
const LEAF = hex('#565656');

/** Point of the map for a point of the plan: s along Aspazijas bulvāris from its north-west corner, t away from it towards Vaļņu iela. */
const ORIGIN = [-57.65, 186.49];
const ALONG = [0.63256, 0.77451];
const INTO = [-0.77451, 0.63256];
const world = (s, t) => [ORIGIN[0] + ALONG[0] * s + INTO[0] * t, ORIGIN[1] + ALONG[1] * s + INTO[1] * t];
const local = ([x, z]) => {
  const a = x - ORIGIN[0];
  const b = z - ORIGIN[1];
  return [a * ALONG[0] + b * ALONG[1], a * INTO[0] + b * INTO[1]];
};

// ---------- roof planes and cutting ----------
/** A half-plane [a, b, c]: a * s + b * t + c >= 0. This one runs through p and q and keeps the side of the point `inside`. */
function half(p, q, inside, out = 0) {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const h = [(p[1] - q[1]) / l, (q[0] - p[0]) / l, 0];
  h[2] = -(h[0] * p[0] + h[1] * p[1]);
  if (h[0] * inside[0] + h[1] * inside[1] + h[2] < 0) h.forEach((v, i) => { h[i] = -v; });
  h[2] += out;
  return h;
}
const at = (h, p) => h[0] * p[0] + h[1] * p[1] + h[2];
/** The part of a convex shape inside a half-plane. */
function clip(shape, h) {
  const out = [];
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % shape.length];
    const a = at(h, p);
    const b = at(h, q);
    if (a >= 0) out.push(p);
    if (a >= 0 !== b >= 0) out.push([p[0] + ((q[0] - p[0]) * a) / (a - b), p[1] + ((q[1] - p[1]) * a) / (a - b)]);
  });
  return out;
}
const turned = h => h.map(v => -v);
const size = shape => {
  let a = 0;
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % shape.length];
    a += p[0] * q[1] - q[0] * p[1];
  });
  return a / 2;
};
/** What is left of convex shapes when the convex area inside all `cuts` is taken away. */
function without(shapes, cuts) {
  const out = [];
  for (let rest of shapes) {
    for (const h of cuts) {
      const o = clip(rest, turned(h));
      if (Math.abs(size(o)) > 0.002) out.push(o);
      rest = clip(rest, h);
      if (Math.abs(size(rest)) < 0.002) break;
    }
  }
  return out;
}
const box = (s0, s1, t0, t1) => [[1, 0, -s0], [-1, 0, s1], [0, 1, -t0], [0, -1, t1]];

/** Builders that work in the plan. */
function planOf({ mesh, ground }) {
  const lift = (p, y) => {
    const q = world(...p);
    return [q[0], ground + y, q[1]];
  };
  /** Any sloping or flat polygon, seen from above. */
  const sheet = (shape, y, col, mat, uv = p => p) => {
    let pts = shape.filter((p, i) => {
      const q = shape[(i + 1) % shape.length];
      return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3;
    });
    if (pts.length < 3) return;
    if (size(pts) > 0) pts = pts.reverse();
    const v = pts.map(p => lift(p, y(p)));
    let n = [0, 0, 0];
    for (let k = 1; k + 1 < v.length; k++) n = add(n, cross(sub(v[k], v[0]), sub(v[k + 1], v[0])));
    const first = v.map((q, k) => mesh.vert(q, norm(n), uv(pts[k]), col, mat));
    for (let k = 1; k + 1 < v.length; k++) mesh.tri(first[0], first[k], first[k + 1]);
  };
  /** The wall from a to b, turned towards the point `outside`; `flip` says that its left end is b. */
  const wall = (a, b, outside) => {
    const flip = (b[0] - a[0]) * (outside[1] - a[1]) - (b[1] - a[1]) * (outside[0] - a[0]) < 0;
    const f = new Face(mesh, world(...(flip ? b : a)), world(...(flip ? a : b)), ground);
    f.flip = flip;
    return f;
  };
  const block = (s0, s1, t0, t1, v0, v1, col, mat, top, edge = 0) => {
    const m = [(s0 + s1) / 2, (t0 + t1) / 2];
    const c = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
    c.forEach((p, i) => {
      const q = c[(i + 1) % 4];
      const f = wall(p, q, [p[0] + q[0] - m[0], p[1] + q[1] - m[1]]);
      f.wall(0, v0, f.L, v1, col, mat);
      if (edge) f.box(-edge, v1 - 0.25, f.L + edge, v1 + 0.02, 0, edge, top, M.METAL, undefined, 'lrtb');
    });
    sheet(c, () => v1, top, M.METAL);
  };
  return { sheet, wall, block };
}

// ---------- roofs ----------
const PITCH = 0.37;
const REAR = 19.5; // the yard side of the wing on the boulevard
const YARD = 0.35; // how far the roof stands out over the yard walls
const TERRACES = [ // from, to and depth along the two fronts, cut into the slope
  { a: [50, RECESS], b: [19.2, RECESS], depth: 2.9 },
  { a: [96.32, 17.2], b: [96.28, 31], depth: 3.1 },
];
const BLOCKS = [ // the three tall blocks on Vaļņu iela: north-west and south-east corner
  [[1.45, 47.55], [19.1, 47.37]],
  [[38.54, 47.32], [57.29, 47.46]],
  [[77.3, 47.6], [96.23, 47.74]],
];
/** Wings: `eaves` are the lines where a slope starts, [from, to, a point inside, overhang]; `ends` cut it off without a slope. */
function wings() {
  const party = half([0, 0], [1.45, 47.55], [40, 20]);
  const s0 = s => [[s, 0], [s, 40]];
  const t0 = t => [[0, t], [60, t]];
  const front = (t, p) => [...t0(t), [0, 10], ROOF_OUT, p];
  const rear = [...t0(REAR), [0, 10], YARD];
  const south = [[96.37, 0], [96.23, 47.74], [40, 20], ROOF_OUT];
  const street = BLOCKS.map(b => [...b, [40, 20], ROOF_OUT]);
  return [
    { eaves: [front(0), rear], ends: [party, [-1, 0, 18.28]] },
    { eaves: [front(RECESS, PITCH * 1.08), rear], ends: [[1, 0, -18.28], [-1, 0, 77.98]] },
    { eaves: [front(0), rear, south], ends: [[1, 0, -77.98]] },
    { eaves: [front(0), [...s0(10.7), [5, 30], YARD], street[0]], ends: [party, [0, 1, -8]] },
    { eaves: [[...t0(39.25), [10, 44], YARD], street[0], [...s0(19.1), [10, 44], ROOF_OUT]], ends: [party] },
    {
      eaves: [[...t0(10), [48, 30], 0], [[38.4, 20], [38.54, 47.32], [48, 30], ROOF_OUT], [[57.41, 20], [57.29, 47.46], [48, 30], ROOF_OUT], street[1]],
      ends: [],
    },
    { eaves: [front(0), [[77.33, 20], [77.3, 47.6], [87, 30], ROOF_OUT], south, street[2]], ends: [[0, 1, -8]] },
  ].map(w => {
    const slopes = w.eaves.map(([p, q, inside, out, pitch = PITCH]) => {
      const h = half(p, q, inside, out);
      return { h, y: [h[0] * pitch, h[1] * pitch, h[2] * pitch + EAVE], steep: Math.hypot(1, pitch) };
    });
    return { slopes, foot: [...slopes.map(s => s.h), ...w.ends] };
  });
}
const minus = (a, b, d = 0) => [a[0] - b[0], a[1] - b[1], a[2] - b[2] + d];
const ROOFS = wings();
/** Height of the roof over a point of the plan. */
const roofAt = p => Math.max(EAVE, ...ROOFS.filter(w => w.foot.every(h => at(h, p) >= -1e-6)).map(w => Math.min(...w.slopes.map(s => at(s.y, p)))));

function roofs(ctx, plan) {
  const { sheet, wall, block } = plan;
  const holes = TERRACES.map(({ a, b, depth }) => {
    const on = half(a, b, [48, 24], 2);
    const deep = turned(half(a, b, [48, 24], -depth));
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    return [on, deep, [e[0], e[1], -(e[0] * a[0] + e[1] * a[1])], [-e[0], -e[1], e[0] * b[0] + e[1] * b[1]]];
  });
  ROOFS.forEach((w, i) => w.slopes.forEach(s => {
    let shape = [[-2, -3], [100, -3], [100, 52], [-2, 52]];
    for (const h of w.foot) shape = clip(shape, h);
    for (const o of w.slopes) if (o !== s) shape = clip(shape, minus(o.y, s.y));
    let shapes = shape.length > 2 ? [shape] : [];
    ROOFS.forEach((o, j) => {
      if (j !== i) shapes = without(shapes, [...o.foot, ...o.slopes.map(q => minus(q.y, s.y, i < j ? -0.001 : 0.001))]);
    });
    for (const h of holes) shapes = without(shapes, h);
    for (const c of shapes) sheet(c, p => at(s.y, p), ROOF, M.ROOF_METAL, p => [p[0] * s.h[1] - p[1] * s.h[0], at(s.h, p) * s.steep]);
  }));
  for (const t of TERRACES) terrace(ctx, plan, t);
  // low walls that stand up through the roof where the front steps back
  for (const [s, t1] of [[18.28, 10], [77.98, 19.4]]) {
    const y = t => EAVE + 0.45 + PITCH * (ROOF_OUT + (t < 10.05 ? t : REAR + YARD - ROOF_OUT - t));
    const cut = [0.4, 10, t1];
    for (let k = 0; k < 2; k++) {
      const [a, b] = [cut[k], cut[k + 1]];
      if (b - a < 0.3) continue;
      for (const d of [0.22, -0.22]) {
        const f = wall([s + d, a], [s + d, b], [s + d * 9, 5]);
        const [l, r] = f.flip ? [b, a] : [a, b];
        f.quad([0, y(l) - 1, 0], [f.L, y(r) - 1, 0], [f.L, y(r), 0], [0, y(l), 0], null, WALL_YARD, M.PLASTER);
      }
      sheet([[s - 0.28, a], [s + 0.28, a], [s + 0.28, b], [s - 0.28, b]], p => y(p[1]) + 0.01, CAP, M.METAL);
    }
    const f = wall([s - 0.22, cut[0]], [s + 0.22, cut[0]], [s, -9]);
    f.wall(0, EAVE, f.L, y(cut[0]), WALL_YARD, M.PLASTER);
    const g = wall([s - 0.22, t1], [s + 0.22, t1], [s, 99]);
    g.wall(0, y(t1) - 1, g.L, y(t1), WALL_YARD, M.PLASTER);
  }
  // flat boxes on the slopes and the lift tower, sizes from the city's 3D model
  for (const [s0, s1, t0, t1, y] of [[41, 45.5, 13, 17.2, 29.2], [74, 77.6, 5, 8, 29.1], [78.6, 82, 12, 16.6, 29.4], [72.5, 77.6, 14.2, 16.6, 28.1]]) {
    block(s0, s1, t0, t1, Math.min(roofAt([s0, t0]), roofAt([s1, t1])) - 0.6, y, ROOF_EDGE, M.METAL, ROOF_EDGE);
  }
  block(1.6, 6.2, 17.7, 22.9, 26.4, 33, WALL_YARD, M.PLASTER, ROOF_EDGE, 0.18);
  block(2.6, 3.4, 19.6, 21.2, 33, 34, METAL, M.METAL, METAL);
  for (const [s, t] of [[9, 24.2], [53.9, 26.7], [82, 28], [12.9, 42], [14.8, 42]]) {
    const y = roofAt([s, t]);
    block(s - 0.4, s + 0.4, t - 0.4, t + 0.4, y - 0.4, y + 1.3, WALL_YARD, M.PLASTER, CAP, 0.08);
  }
}

/** A flat terrace behind the eave: floor, glass wall under the roof, parapet. a and b are its ends on the wall line. */
function terrace(ctx, { sheet, wall }, { a, b, depth }) {
  const DECK = 25;
  const IN = 0.35;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const h = half(a, b, [48, 24]);
  const Q = (u, d) => [a[0] + e[0] * u + h[0] * d, a[1] + e[1] * u + h[1] * d];
  sheet([Q(0, IN), Q(l, IN), Q(l, depth), Q(0, depth)], () => DECK, DECKING, M.ROOF_FLAT);
  sheet([Q(0, -ROOF_OUT), Q(l, -ROOF_OUT), Q(l, IN), Q(0, IN)], () => EAVE + 0.015, CAP, M.METAL);
  const inner = wall(Q(0, IN), Q(l, IN), [48, 24]);
  inner.wall(0, DECK, inner.L, EAVE + 0.015, WALL_YARD, M.PLASTER);
  const back = wall(Q(0, depth), Q(l, depth), Q(l / 2, -5));
  const top = roofAt(Q(l / 2, depth + 0.02));
  back.box(0, top - 0.3, back.L, top + 0.04, 0, 0.12, ROOF_EDGE, M.METAL, undefined, 'tb');
  const n = Math.round(l / 2.2);
  for (let k = 0; k < n; k++) {
    const [u0, u1] = [(k * back.L) / n, ((k + 1) * back.L) / n];
    const s = (0.137 + k * 0.381) % 1;
    back.quad([u0, DECK, 0], [u1, DECK, 0], [u1, top - 0.3, 0], [u0, top - 0.3, 0],
      [[0, 0], [1, 0], [1, 1], [0, 1]], [(u1 - u0) / 8, (top - DECK) / 8, 0.5], M.GLASS, [0, s, 0, 0]);
    back.box(u0 - 0.05, DECK, u0 + 0.05, top - 0.3, 0, 0.07, FRAME, M.METAL, undefined, 'lr');
  }
  for (const [u, o] of [[0, 1], [l, -1]]) { // the cut ends of the slope
    const f = wall(Q(u, -ROOF_OUT), Q(u, depth), Q(u + o * 4, 1));
    const y = d => roofAt(Q(u - o * 0.05, d));
    const [yl, yr] = f.flip ? [y(depth), y(-ROOF_OUT + 0.01)] : [y(-ROOF_OUT + 0.01), y(depth)];
    const [dl, dr] = f.flip ? [0, IN + ROOF_OUT] : [IN + ROOF_OUT, 0];
    f.quad([dl, DECK, 0], [f.L - dr, DECK, 0], [f.L - dr, EAVE, 0], [dl, EAVE, 0], null, WALL_YARD, M.PLASTER);
    f.quad([0, EAVE, 0], [f.L, EAVE, 0], [f.L, yr, 0], [0, yl, 0], null, WALL_YARD, M.PLASTER);
  }
  for (const t of [0.25, 0.75]) {
    const p = world(...Q(l * t, depth - 0.6));
    ctx.lights.push([p[0], ctx.ground + DECK + 2, p[1], 0.35]);
  }
}

// ---------- low parts and walls at the yards ----------
function yards({ sheet, wall, block }) {
  const flat = (s0, s1, t0, t1, y) => sheet([[s0, t0], [s1, t0], [s1, t1], [s0, t1]], () => y, FLAT, M.ROOF_FLAT);
  /** A plain wall from height v0 to v1. eaves: 1 = the small cornice of the yards, 2 = the top cornice of the street, 0 = none */
  const plain = (a, b, outside, v0, v1 = EAVE, eaves = 1) => {
    const f = wall(a, b, outside);
    f.wall(0, v0, f.L, v1, WALL_YARD, M.PLASTER);
    if (eaves === 1) K.run(f, [[0, v1 - 0.5], [0.1, v1 - 0.45], [0.1, v1 - 0.3], [YARD, v1 - 0.18], [YARD, v1]], 0, f.L, { col: WALL_YARD });
    if (eaves === 2) K.run(f, P.eave, 0, f.L, { col: WALL_YARD });
  };
  const court = [17, 30];
  const hall = [31, 30];
  const kitchen = [67, 30];
  // the open court
  plain([10.7, REAR], [10.7, 39.25], court, 0);
  plain([10.7, REAR], [24.3, REAR], court, 0);
  plain([10.7, 39.25], [19.1, 39.25], court, 0);
  plain([19.1, 39.25], [24.3, 39.25], court, 0, LOW, 0);
  plain([24.3, REAR], [24.3, 39.25], court, 0, 5.5, 0);
  // the hall of 5.5 m with two long roof lights
  flat(24.3, 38.45, REAR, 39.25, 5.5);
  plain([24.3, REAR], [38.45, REAR], hall, 5.5);
  plain([38.45, REAR], [38.45, 39.25], hall, 5.5, EAVE, 2);
  plain([24.3, 39.25], [38.45, 39.25], hall, 5.5, LOW, 0);
  for (const [t0, t1] of [[21.5, 28.8], [30.5, 38]]) rooflight(wall, 29, 31, t0, t1, 5.5, 7.4);
  block(33.1, 34.8, 24.4, 25.8, 5.5, 7.6, METAL, M.METAL, METAL);
  // the two-storey wing between the first and the second block of Vaļņu iela
  sheet([[19.1, 39.25], [38.45, 39.25], [38.54, 47.15], [19.1, 47.15]], () => LOW, FLAT, M.ROOF_FLAT);
  // the low part between the second and the third block: 4.8, 6.2 and 7 m
  flat(57.35, 62.8, REAR, 47.05, 4.8);
  flat(62.8, 77.32, REAR, 30.8, 7);
  flat(62.8, 77.32, 30.8, 47.05, 6.2);
  plain([62.8, REAR], [62.8, 30.8], [60, 30], 4.8, 7, 0);
  plain([62.8, 30.8], [62.8, 47.05], [60, 30], 4.8, 6.2, 0);
  plain([62.8, 30.8], [77.32, 30.8], [70, 40], 6.2, 7, 0);
  block(64, 65.8, 27.9, 29.5, 7, 8.6, METAL, M.METAL, METAL);
  block(74.6, 77.3, 39.4, 41, 6.2, 7.9, WALL_YARD, M.PLASTER, FLAT);
  plain([57.41, REAR], [62.8, REAR], kitchen, 4.8);
  plain([62.8, REAR], [77.33, REAR], kitchen, 7);
  plain([57.41, REAR], [57.33, 39.25], kitchen, 4.8, EAVE, 2);
  plain([77.33, REAR], [77.33, 30.8], kitchen, 7, EAVE, 2);
  plain([77.33, 30.8], [77.31, 39.25], kitchen, 6.2, EAVE, 2);
}
/** A long roof light: sloping glass on a low metal kerb. */
function rooflight(wall, s0, s1, t0, t1, v0, v1) {
  const m = (s0 + s1) / 2;
  const k0 = v0 + 0.7;
  for (const s of [s0, s1]) {
    const f = wall([s, t0], [s, t1], [s < m ? 0 : 99, 30]);
    f.wall(0, v0, f.L, k0, METAL, M.METAL);
    f.quad([0, k0, 0], [f.L, k0, 0], [f.L, v1, s0 - m], [0, v1, s0 - m], null, METAL, M.METAL);
    const n = Math.round(f.L / 1.2);
    for (let k = 0; k < n; k++) {
      const [u0, u1] = [(k * f.L) / n + 0.04, ((k + 1) * f.L) / n - 0.04];
      f.quad([u0, k0 + 0.04, 0.02], [u1, k0 + 0.04, 0.02], [u1, v1 - 0.01, s0 - m + 0.02], [u0, v1 - 0.01, s0 - m + 0.02],
        [[0, 0], [1, 0], [1, 1], [0, 1]], [(u1 - u0) / 8, 0.19, 0.5], M.GLASS, [0, (k * 0.317 + s) % 1, 0, 0]);
    }
  }
  for (const [t, o] of [[t0, 0], [t1, 99]]) {
    const f = wall([s0, t], [s1, t], [m, o]);
    f.wall(0, v0, f.L, k0, METAL, M.METAL);
    f.m.quad(f.P(0, k0, 0), f.P(f.L, k0, 0), f.P(f.L / 2, v1, 0), f.P(f.L / 2, v1, 0), null, METAL, M.METAL, undefined, f.n);
  }
}

// ---------- Vaļņu iela ----------
/** Plinth, band and ledge alone, without the cornices above. */
function foot(f, u0, u1, doors, gaps) {
  for (const [a, b] of K.parts(u0, u1, doors)) K.run(f, P.plinth, a, b, { col: K.PLINTH, mat: M.GRANITE });
  for (const [a, b] of K.parts(u0, u1, gaps)) {
    K.run(f, P.band, a, b);
    K.run(f, P.ledge, a, b);
  }
}
/** Dark steel or wooden leaves in a hole [left, right, bottom, top] of the grey storeys. */
function gate(f, [l, r, b, t], dp, leaves, louvres = 0) {
  f.quad([l, b, 0.04], [l, b, -dp], [l, t, -dp], [l, t, 0.04], null, K.GREY, M.PLASTER);
  f.quad([r, b, -dp], [r, b, 0.04], [r, t, 0.04], [r, t, -dp], null, K.GREY, M.PLASTER);
  f.quad([l, t, -dp], [r, t, -dp], [r, t, 0.04], [l, t, 0.04], null, K.GREY, M.PLASTER);
  const w = (r - l) / leaves;
  for (let k = 0; k < leaves; k++) {
    const a = l + k * w;
    f.wall(a, b, a + w, t, GATE, M.METAL, undefined, -dp);
    f.box(a + 0.03, b + 0.05, a + w - 0.03, t - 0.05, -dp, -dp + 0.04, LEAF, M.METAL);
    for (let v = b + 1.05; v < t - 0.6; v += 1.1) f.box(a + 0.03, v, a + w - 0.03, v + 0.07, -dp + 0.04, -dp + 0.07, GATE, M.METAL, undefined, 'tb');
    for (let j = 0; j < louvres; j++) {
      const v = t - 0.35 - j * 0.09;
      f.box(a + 0.14, v, a + w - 0.14, v + 0.04, -dp + 0.04, -dp + 0.065, IRON, M.METAL, undefined, 'tb');
    }
  }
}
const DOOR = [0, 3.2];
/** One of the tall blocks: grey storeys, five floors, portico in the middle, attic. ground: what stands on each axis of the ground floor. */
function tall(ctx, f, ground, corner) {
  const L = f.L;
  const mid = [(L - K.PORTICO.w) / 2, (L + K.PORTICO.w) / 2];
  const inner = K.portico(f, ...mid);
  const axes = [1.95, ...inner, L - 1.95];
  const low = axes.map((c, i) => ({ c, kind: ground[i] })).filter(q => q.kind);
  const vs = kind => (kind === 'window' ? F[1] : DOOR);
  const low1 = low.map(q => K.hole(q.c, vs(q.kind)));
  const doors = low.filter(q => q.kind !== 'window').map(q => [q.c - K.WIN / 2, q.c + K.WIN / 2]);
  const deck = K.PORTICO.deck + 0.12;
  /** Bottom and top of the window on floor n: doors behind the balconies and on the deck of the portico */
  const span = (i, n) => {
    const door = i === 1 || i === 2;
    if (door && n === 6) return [deck, F[6][1]];
    if (door && n > 3) return [F[n][0] - K.DOOR_DROP, F[n][1]];
    return F[n];
  };
  const above = [3, 4, 5, 6].flatMap(n => axes.map((c, i) => [c, span(i, n)]));
  const attic = axes.map(c => [c, F[7]]);
  K.wall(f, 0, L, 0, H.plinth, low1, { col: K.PLINTH, mat: M.GRANITE });
  K.rustic(f, 0, L, [...low1, ...axes.map(c => K.hole(c, F[2]))]);
  K.wall(f, 0, L, H.grey, H.soffit, above.map(q => K.hole(...q)));
  K.wall(f, 0, L, H.soffit, H.eave, attic.map(q => K.hole(...q)), { mat: M.PLASTER });
  for (const q of low) {
    if (q.kind === 'steel') gate(f, K.hole(q.c, DOOR), 0.25, 2, 9);
    else K.win(f, q.c, vs(q.kind), { kind: 2, sill: q.kind === 'window', transom: q.kind === 'window' ? undefined : 2.45 });
  }
  for (const c of axes) K.win(f, c, F[2]);
  for (const [c, v] of [...above, ...attic]) K.win(f, c, v, { sill: v[0] !== deck });
  for (const c of inner) for (const n of [4, 5]) K.ironBalcony(f, c, F[n][0] - K.DOOR_DROP);
  foot(f, 0, L, doors, [mid]);
  K.order(f, 0, L, { l: corner[0], r: corner[1], foot: false });
  for (const c of [1.95 + 1.75, L / 2, L - 1.95 - 1.75]) K.atticPilaster(f, c);
  return mid;
}
/** The two-storey wing between two blocks, a hand's breadth behind them. wide: shop windows down to the pavement */
function between(ctx, f, axes, gates, wide) {
  const L = f.L;
  const lowV = wide ? [0.35, 3.45] : F[1];
  const w = wide ? 2.1 : K.WIN;
  const low = axes.map(c => K.hole(c, lowV, w));
  const holes = [...low, ...axes.map(c => K.hole(c, F[2])), ...gates];
  const doors = [...gates, ...(wide ? low : [])].map(h => [h[0], h[1]]);
  K.wall(f, 0, L, 0, H.plinth, [...low, ...gates], { col: K.PLINTH, mat: M.GRANITE });
  K.rustic(f, 0, L, holes);
  K.wall(f, 0, L, H.grey, H.ledge, [], {});
  f.box(0, H.ledge - 0.02, L, H.ledge + 0.03, -0.32, 0.12, TRIM, M.PLASTER, undefined, 'lrt');
  for (const c of axes) {
    K.win(f, c, F[2]);
    K.win(f, c, lowV, { w, kind: 2, leaves: wide ? 3 : 2 });
  }
  for (const g of gates) gate(f, g, 0.55, 2);
  foot(f, 0, L, doors, []);
}
/** White globe lamp on a short arm. */
function globe(ctx, f, u, v) {
  f.box(u - 0.02, v - 0.02, u + 0.02, v + 0.02, 0, 0.3, IRON, M.METAL, undefined, 'lrtb');
  const p = f.P(u, v - 0.02, 0.34);
  f.m.lathe(p, [[0.02, -0.12], [0.11, -0.06], [0.13, 0], [0.11, 0.07], [0.02, 0.13]], 8, [1, 0.93, 0.82], M.LAMP);
  ctx.lights.push([p[0], p[1], p[2], 0.6]);
}
function street(ctx, { wall }) {
  const out = [48, 90];
  const [one, two, three] = BLOCKS;
  const back = 0.15;
  const set = p => [p[0], p[1] - back];
  const a = wall(...one, out);
  tall(ctx, a, ['door', 'steel', 'steel', null], [0, 1]);
  parapet(a, [0.9, 5.2, 8.8, 12.4, 15.35, 16.5], { l: 0 });
  globe(ctx, a, 1.95 + 1.3, 3.5);
  const b = wall(...two, out);
  const mid = tall(ctx, b, ['window', 'door', 'window', 'window'], [1, 1]);
  parapet(b, [1.15, 2.3, 7, 11.7, 16.45, 17.6]);
  for (const u of mid) K.lantern(b, u + (u < 9 ? -0.35 : 0.35), 4.1, ctx.lights);
  const c = wall(set(one[1]), set(two[0]), out);
  between(ctx, c, [7.5, 11.8, 16.3], [[0.35, 3.15, 0, 6.6]], false);
  c.pipe(4.9, 0, 7.3, 0.14);
  globe(ctx, c, 9.7, 3.7);
  const d = wall(set(two[1]), set(three[0]), out);
  between(ctx, d, [2.6, 7.5, 12.4, 17.3], [], true);
  for (const u of [5.05, 9.95, 14.85]) globe(ctx, d, u, 3.9);
  // the back of the street wall above the low roofs
  for (const [p, q, v0] of [[[19.1, 47.12], [38.54, 47.12], LOW], [[57.29, 47.02], [62.8, 47.08], 4.8], [[62.8, 47.08], [77.3, 47.12], 6.2]]) {
    const f = wall(p, q, [48, 20]);
    f.wall(0, v0, f.L, H.ledge, WALL_YARD, M.PLASTER);
  }
  // the short steps beside the low wings
  for (const [p, o] of [[one[1], [90, 47]], [two[0], [0, 47]], [two[1], [90, 47]], [three[0], [0, 47]]]) {
    const f = wall(p, set(p), o);
    f.wall(0, 0, f.L, H.plinth, K.PLINTH, M.GRANITE);
    f.wall(0, H.plinth, f.L, H.grey, K.GREY, M.PLASTER);
    f.wall(0, H.grey, f.L, 8.9, PINK, K.PINK_MAT);
  }
  // sides of the blocks above the low wings: blind walls with all the cornices, as the panorama shows them
  for (const [p, q, o, v0] of [
    [one[1], [19.1, 39.25], [90, 43], LOW],
    [two[0], [38.45, 39.25], [0, 43], LOW],
    [two[1], [57.33, 39.25], [90, 43], 4.8],
    [three[0], [77.31, 39.25], [0, 43], 6.2],
  ]) {
    const f = wall(p, q, o);
    const L = f.L;
    K.wall(f, 0, L, v0, H.soffit);
    K.wall(f, 0, L, H.soffit, H.eave, [], { mat: M.PLASTER });
    K.order(f, 0, L, { l: f.flip ? 0 : 1, r: f.flip ? 1 : 0, foot: false });
    const u = f.flip ? L - 0.95 : 0.55;
    f.box(u, H.ledge, u + 0.4, H.architrave, 0, 0.05, TRIM, M.PLASTER, undefined, 'lr');
    f.box(u, H.cornice, u + 0.4, H.attic, 0, 0.05, TRIM, M.PLASTER, undefined, 'lr');
    parapet(f, [1.15, 2.3, 5, 7.8].map(x => (f.flip ? L - x : x)), f.flip ? { l: 0 } : { r: 0 });
  }
}
const parapet = (f, posts, o) => K.parapet(f, 0, f.L, posts, o);

// ---------- the north-west side ----------
/** Party wall: the neighbours, Aspazijas bulvāris 20 and Vaļņu iela 18, stand against it up to 25 to 29 m. */
function party({ wall }) {
  const f = wall([0, 0], [1.45, 47.55], [-50, 24]);
  const n = 48;
  const y = u => roofAt([(1.45 * u) / f.L + 0.05, Math.min(47.5, Math.max(0.05, (47.55 * u) / f.L))]);
  for (let k = 0; k < n; k++) {
    const [a, b] = [(k * f.L) / n, ((k + 1) * f.L) / n];
    f.quad([a, 0, 0], [b, 0, 0], [b, y(b), 0], [a, y(a), 0], null, WALL_YARD, M.PLASTER);
  }
  K.order(f, 0, 0.3, { l: 1, r: 0 });
}

export function rest(ctx) {
  const plan = planOf(ctx);
  street(ctx, plan);
  party(plan);
  yards(plan);
  roofs(ctx, plan);
  shells(ctx);
}

/** The simple shape seen from far away: the whole building in six blocks with the same eave, roof and colours. */
function shells(ctx) {
  const ring = c => c.map(p => world(...p));
  const solid = (c, y1, top, y0 = 0) => ctx.shells.push({ r: ring(c), y0, y1: ctx.ground + y1, top: ctx.ground + top, wall: PINK, roof: ROOF });
  const T = 29.6;
  solid([[0, 0], [96.37, 0], [96.37, REAR], [0.6, REAR]], EAVE, T);
  solid([[0.6, REAR], [10.7, REAR], [10.7, 47.4], [1.45, 47.55]], EAVE, 29.2);
  solid([[10.7, 39.25], [19.1, 39.25], [19.1, 47.37], [10.7, 47.4]], EAVE, 27.4);
  solid([[38.45, REAR], [57.41, REAR], [57.29, 47.46], [38.54, 47.32]], EAVE, T);
  solid([[77.33, REAR], [96.3, REAR], [96.23, 47.74], [77.3, 47.6]], EAVE, T);
  solid([[19.1, 39.25], [38.45, 39.25], [38.54, 47.32], [19.1, 47.37]], LOW, LOW);
  solid([[24.3, REAR], [38.45, REAR], [38.45, 39.25], [24.3, 39.25]], 5.5, 5.5);
  solid([[57.41, REAR], [77.33, REAR], [77.3, 47.6], [57.29, 47.46]], 7, 7);
}
