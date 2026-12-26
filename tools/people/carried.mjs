// What people carry and put on, for avatars.mjs: umbrella, telephone, bags, a woollen hat and a scarf, each made for all three levels of detail. Bags, hats
// and scarves lie on the clothes and the head of the avatar they are for. Which build has which, and what a `layer` means here: src/human/extras.ts.
import { cross, dot, sub, unit } from './matrix.mjs';

const plus = (a, b, k = 1) => a.map((q, r) => q + b[r] * k);
const mix = (a, b, t) => a + (b - a) * t;
const TURN = 2 * Math.PI;
const only = bone => ({ j: [bone, 0, 0, 0], w: [1, 0, 0, 0] });

/** Rows of points become a surface that looks away from the point `from`. A point: place, u and v in the pattern, bones; t: how light it is. */
function sheet(rows, slot, layer, from) {
  const tris = [];
  const add = (...v) => {
    const n = cross(sub(v[1].p, v[0].p), sub(v[2].p, v[0].p));
    if (Math.hypot(...n) > 1e-9) tris.push({ v, n, slot, layer });
  };
  for (let r = 0; r + 1 < rows.length; r++)
    for (let k = 0; k + 1 < rows[r].length; k++) {
      const [a, b, c, d] = [rows[r][k], rows[r][k + 1], rows[r + 1][k + 1], rows[r + 1][k]];
      add(a, b, c);
      add(a, c, d);
    }
  // the normals are those of the triangles round a place
  const key = p => p.map(q => Math.round(q * 2e4)).join();
  const soft = new Map();
  let out = 0;
  for (const t of tris) {
    const eye = typeof from === 'function' ? from(t.v[0].p) : from;
    out += dot(t.n, sub(t.v[0].p, eye));
    for (const v of t.v) {
      const s = soft.get(key(v.p)) ?? soft.set(key(v.p), [0, 0, 0]).get(key(v.p));
      for (let r = 0; r < 3; r++) s[r] += t.n[r];
    }
  }
  const side = Math.sign(out) || 1;
  return tris.map(t => {
    const v = t.v.map(q => ({ t: 1, uv: [0, 0], ...q, n: q.n ?? unit(soft.get(key(q.p)).map(x => x * side)) }));
    return { v: side > 0 ? v : v.reverse(), slot, layer };
  });
}
/** A tube along points; each has a place and a radius. `seg`: how many sides. */
function tube(path, seg, slot, layer, bones, close = true) {
  const rows = path.map(({ p, r, t = 1 }, i) => {
    const d = unit(sub(path[Math.min(path.length - 1, i + 1)].p, path[Math.max(0, i - 1)].p));
    const x = unit(cross(d, [0, 0, 1]));
    const z = cross(x, d);
    return Array.from({ length: seg + 1 }, (_, k) => {
      const a = ((k % seg) / seg) * TURN;
      return { p: p.map((q, n) => q + (x[n] * Math.cos(a) + z[n] * Math.sin(a)) * r), uv: [0, 0], t, ...bones };
    });
  });
  if (close) for (const end of [0, 1]) rows[end ? 'push' : 'unshift'](rows.at(end ? -1 : 0).map(v => ({ ...v, p: path.at(end ? -1 : 0).p })));
  const middle = p => path.reduce((a, b) => (Math.hypot(...sub(a.p, p)) < Math.hypot(...sub(b.p, p)) ? a : b)).p;
  return sheet(rows, slot, layer, middle);
}

// ---- an umbrella
/** the joint for it, where the hand is, in the body as it is modelled */ const U = [0, 1, 0.4];
/** m: how far the cloth reaches, how high it is over the hand, and how much lower at the hem */ const REACH = 0.51;
const TOP = 0.8;
const DROP = 0.25;
const RIBS = 8;
/** a place on the cloth: round the pole in turns, and from the pole to the hem, 0 to 1. Between two ribs it is stretched flat, and its hem is cut hollow. */
function roof(turn, s) {
  const f = (((turn * RIBS) % 1) + 1) % 1;
  const flat = Math.cos(Math.PI / RIBS) / Math.cos(((f - 0.5) * TURN) / RIBS);
  const hollow = Math.sin(Math.PI * f);
  const q = s * (1 - 0.05 * hollow * s ** 6);
  const r = REACH * q * mix(1, flat, 0.85);
  const a = turn * TURN;
  return [U[0] + Math.cos(a) * r, U[1] + TOP - DROP * q ** 2.1, U[2] + Math.sin(a) * r];
}
/** which way the cloth looks there; beside a rib, not across it. All levels of detail share these corners. */
function slope(turn, s) {
  const [a, b] = [-1, 1].map(d => roof(turn + d * 0.004, Math.max(0.05, s)));
  const [c, d] = [-0.02, 0.02].map(q => roof(turn, Math.max(0.05, s) + q));
  const n = unit(cross(sub(b, a), sub(d, c)));
  return n.map(q => q * (Math.sign(n[1]) || 1));
}
/** `slot`: that of its cloth; parts of steel and the handle are told by their layer */
export function umbrella(level, slot, bone, { STEEL, DARK }) {
  const held = only(bone);
  const at = (x, y) => [U[0] + x, U[1] + y, U[2]];
  const many = RIBS * [3, 3, 1][level];
  const rings = [[0.02, 0.32, 0.62, 0.84, 1], [0.02, 0.62, 1], [0.02, 0.62, 1]][level];
  const rows = rings.map(s => Array.from({ length: many + 1 }, (_, k) => ({ p: roof(k / many, s), n: slope(k / many, s), uv: [k / many, s], ...held })));
  const below = [U[0], U[1] + 0.3, U[2]];
  const tris = sheet(rows, slot, 0, below);
  if (level === 2) {
    tris.push(...tube([{ p: at(0, -0.12), r: 0.011 }, { p: at(0, TOP + 0.03), r: 0.007 }], 3, slot, DARK, held, false));
  } else {
    const sides = level ? 4 : 6;
    tris.push(...tube([{ p: at(0, 0.05), r: 0.0055 }, { p: at(0, TOP - 0.01), r: 0.0055 }], sides, slot, STEEL, held, false));
    tris.push(...tube([{ p: at(0, TOP - 0.012), r: 0.009 }, { p: at(0, TOP + 0.05), r: 0.004 }], sides, slot, DARK, held));
    // the handle: straight in the hand, then a hook
    const hook = level ? [0, 0.5, 1.1] : [0, 0.2, 0.4, 0.6, 0.8, 1, 1.15];
    const grip = [
      { p: at(0, 0.062), r: 0.009 },
      { p: at(0, 0.05), r: 0.0125 },
      ...hook.map(q => ({ p: at(0.036 * (1 - Math.cos(q * Math.PI)), -0.085 - 0.036 * Math.sin(q * Math.PI)), r: 0.0115 })),
    ];
    tris.push(...tube(grip, sides, slot, DARK, held));
  }
  if (!level) {
    /** a strip of steel from place to place, so wide, seen from below */
    const strip = (points, a, wide) => {
      const x = [-Math.sin(a) * wide, 0, Math.cos(a) * wide];
      return sheet(points.map(p => [plus(p, x), plus(p, x, -1)].map(q => ({ p: q, ...held }))), slot, STEEL, plus(below, [0, 0.35, 0]));
    };
    for (let k = 0; k < RIBS; k++) {
      const a = (k / RIBS) * TURN;
      const rib = s => plus(roof(k / RIBS, s), [0, -0.005 * Math.min(1, (1.03 - s) * 20), 0]);
      tris.push(...strip([0.03, 0.35, 0.7, 1.03].map(rib), a, 0.0024));
      tris.push(...strip([at(0, 0.5), rib(0.5)], a, 0.0026));
    }
    tris.push(...tube([{ p: at(0, 0.47), r: 0.0115 }, { p: at(0, 0.51), r: 0.0095 }], 6, slot, DARK, held));
  }
  // where on the body blood would be looked for: nowhere near it
  for (const t of tris) for (const v of t.v) v.l = v.p;
  return tris;
}

/** A telephone round 0, its screen towards +y, its top towards +x. `slot`: that of its case; `screen`: that of the lit glass */
export function telephone(level, slot, screen, bone, { PLASTIC, DARK }) {
  const held = only(bone);
  const [long, wide, deep] = [0.074, 0.0355, 0.0042];
  const seg = [12, 6, 4][level];
  /** its outline is a box with round corners, `k` times as large */
  const ring = (y, k) =>
    Array.from({ length: seg + 1 }, (_, i) => {
      const a = (((i % seg) + 0.5) / seg) * TURN;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const full = q => Math.sign(q) * Math.min(1, Math.abs(q) ** 0.4 * 1.02) * k;
      const p = [full(c) * long, y, full(s) * wide];
      return { p, uv: [p[0] / long / 2 + 0.5, p[2] / wide / 2 + 0.5], ...held };
    });
  const spot = (r, y) => r.map(v => ({ ...v, p: [0, y, 0], uv: [0.5, 0.5] }));
  const out = [];
  const face = (rows, s, layer, from) => out.push(...sheet(rows, s, layer, from));
  if (level === 2) {
    face([ring(-deep, 1), ring(deep, 1)], slot, PLASTIC, [0, 0, 0]);
    face([spot(ring(0, 1), -deep), ring(-deep, 1)], slot, PLASTIC, [0, 0, 0]);
  } else {
    face([spot(ring(0, 1), -deep), ring(-deep * 0.8, 0.98), ring(deep, 0.98)], slot, PLASTIC, [0, 0, 0]);
    face([ring(deep, 0.98), ring(deep, 0.93)], slot, DARK, [0, 0, 0]);
  }
  face([ring(deep, level === 2 ? 1 : 0.93), spot(ring(0, 1), deep)], screen, 0, [0, 0, 0]);
  if (!level) {
    const lens = ring(0, 1).filter((_, i) => i % 2 === 0).map(v => ({ ...v, p: [0.05 + v.p[0] * 0.2, 0, 0.014 + v.p[2] * 0.4] }));
    const high = y => lens.map(v => ({ ...v, p: [v.p[0], y, v.p[2]] }));
    face([high(-deep), high(-deep - 0.0018), high(-deep - 0.0018).map(v => ({ ...v, p: [0.05, -deep - 0.0018, 0.014] }))], slot, DARK, [0.05, 0, 0.014]);
  }
  return out;
}

// ---- what lies on a body
/** the bones that move a spot of a triangle; `share`: how near it is to each of the corners */
function carriedBy(v, share) {
  const all = new Map();
  v.forEach((q, k) => q.j.forEach((b, i) => q.w[i] && all.set(b, (all.get(b) ?? 0) + q.w[i] * share[k])));
  const most = [...all].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = most.reduce((q, l) => q + l[1], 0);
  while (most.length < 4) most.push([0, 0]);
  return { j: most.map(l => l[0]), w: most.map(l => l[1] / sum) };
}
/** Looks for the clothes from inside: how far away the last of the triangles in this direction is, and which bones move that spot. */
export function feeler(tris) {
  const list = tris.map(({ v }) => ({ v, a: v[0].p, e: sub(v[1].p, v[0].p), f: sub(v[2].p, v[0].p) }));
  return (o, d, most = Infinity) => {
    let far = 0;
    let spot = null;
    for (const { v, a, e, f } of list) {
      const h = cross(d, f);
      const det = dot(e, h);
      if (Math.abs(det) < 1e-12) continue;
      const s = sub(o, a);
      const x = dot(s, h) / det;
      if (x < 0 || x > 1) continue;
      const q = cross(s, e);
      const y = dot(d, q) / det;
      if (y < 0 || x + y > 1) continue;
      const l = dot(f, q) / det;
      if (l > far && l < most) {
        far = l;
        spot = [v, [1 - x - y, x, y]];
      }
    }
    return { far, ...(spot && carriedBy(...spot)) };
  };
}
/** Every point becomes the middle of itself and its neighbours. */
const calm = (l, k = 1) => (k ? calm(l.map((q, i) => (i && i + 1 < l.length ? q.map((x, r) => (l[i - 1][r] + 2 * x + l[i + 1][r]) / 4) : q)), k - 1) : l);
/** A strap laid along places on the clothes: `path` holds a place, the way out of the body, and bones; `wide` and `high` in m, at each share of the way.
 *  Both its edges are lifted out of the clothes, too, which `trunk` feels for. */
function strap(trunk, path, wide, high, slot, layer, centre, across = [-1, 0, 1]) {
  const places = calm(path.map(q => q.p), 2);
  const rows = places.map((p, i) => {
    const along = unit(sub(places[Math.min(places.length - 1, i + 1)], places[Math.max(0, i - 1)]));
    const out = unit(plus(path[i].out, along, -dot(path[i].out, along)));
    const side = cross(along, out);
    const u = i / (places.length - 1);
    const lift = c => (across.length === 2 ? 0.8 : c ? 0 : 1) * high;
    return across.map(c => {
      const flat = plus(p, side, c * wide(u));
      const under = trunk(plus(flat, out, -0.08), out, 0.12).far - 0.08;
      return { p: plus(flat, out, Math.max(0, under) + 0.004 + lift(c)), uv: [c / 2 + 0.5, u], j: path[i].j, w: path[i].w, t: c ? 0.75 : 1 };
    });
  });
  return sheet(rows, slot, layer, centre);
}
/** A soft box: rows of height, half width, half depth and light; `at` puts a point (to the side, up, out) where it belongs. */
function soft(rows, seg, square, at, slot, layer, bones, centre) {
  const make = ([y, w, d, t = 1]) =>
    Array.from({ length: seg + 1 }, (_, k) => {
      const a = ((k % seg) / seg) * TURN;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [x, z] = [Math.sign(c) * Math.abs(c) ** square * w, Math.sign(s) * Math.abs(s) ** square * d];
      return { p: at(x, y, z), uv: [x + 0.5, Math.max(0, Math.min(1, y - 0.7))], t, ...bones };
    });
  const mid = q => ({ p: at(0, q[0], 0), uv: [0.5, Math.max(0, Math.min(1, q[0] - 0.7))], t: q[3] ?? 1, ...bones });
  const all = rows.map(make);
  all.unshift(all[0].map(() => mid(rows[0])));
  all.push(all[1].map(() => mid(rows.at(-1))));
  return sheet(all, slot, layer, centre);
}

/** a bag on the back with two straps. `trunk`: a feeler for the clothes without the arms; `shoulder`: how high they are there */
function pack(level, trunk, slot, { CHEST }, { WEBBING }) {
  const behind = Math.max(...[1.12, 1.2, 1.28, 1.36].flatMap(y => [-0.07, 0, 0.07].map(x => trunk([x, y, 0], [0, 0, -1]).far)));
  const high = trunk([0.1, 1.25, 0], [0, 1, 0]).far + 1.25;
  const [w, d] = [0.142, 0.072];
  const low = high - 0.45;
  const y = q => low + 0.45 * q;
  const bones = only(CHEST);
  const back = -(behind - 0.012 + d);
  // it leans on the back, and its top on the shoulders
  const at = (x, h, z) => [x, h, back + z + 0.05 * Math.max(0, (h - y(0.62)) / 0.45)];
  const shape = [
    [y(0), 0.8 * w, 0.6 * d, 0.6],
    [y(0.03), 0.96 * w, 0.9 * d, 0.8],
    [y(0.14), w, 1.08 * d],
    [y(0.55), 0.98 * w, d],
    [y(0.82), 0.9 * w, 0.82 * d],
    [y(0.95), 0.72 * w, 0.58 * d],
    [y(1), 0.45 * w, 0.3 * d],
  ];
  const rows = [shape, shape.filter((_, k) => k !== 1 && k !== 3), [shape[0], shape[2], shape[4], shape[6]]][level];
  const seg = [14, 8, 6][level];
  const tris = soft(rows, seg, [0.55, 0.6, 0.7][level], at, slot, 0, bones, [0, y(0.5), back]);
  if (!level) {
    // the pocket outside
    const out = (x, h, z) => at(x, h, z - d);
    const pocket = [[y(0.07), 0.62 * w, 0.02, 0.7], [y(0.1), 0.78 * w, 0.034], [y(0.36), 0.76 * w, 0.032], [y(0.41), 0.66 * w, 0.012]];
    tris.push(...soft(pocket, 10, 0.55, out, slot, 0, bones, [0, y(0.24), back - d]));
  }
  for (const s of [1, -1]) {
    const path = [];
    const many = [10, 7, 3][level];
    const centre = [s * 0.098, high - 0.13, 0];
    // over the shoulder
    for (let k = 0; k <= many; k++) {
      const a = mix(2.85, -0.2, k / many);
      const out = unit([s * 0.12 * Math.max(0, Math.cos(a)), Math.sin(a), Math.cos(a)]);
      const hit = trunk(centre, out, 0.3);
      path.push({ p: plus(centre, out, hit.far), out, ...only(CHEST), ...(hit.far ? hit : {}) });
    }
    // and under the arm to the lower end of the bag
    const under = [6, 3, 0][level];
    const from = path.at(-1).p;
    const a0 = Math.atan2(Math.abs(from[0]), from[2]);
    for (let k = 1; k <= under; k++) {
      const a = mix(a0, 2.65, k / under);
      const out = [s * Math.sin(a), 0, Math.cos(a)];
      const o = [0, mix(from[1], y(0.1), k / under), 0];
      const hit = trunk(o, out, 0.3);
      path.push({ p: plus(o, out, hit.far), out, ...only(CHEST), ...(hit.far ? hit : {}) });
    }
    const wide = u => mix(0.027, 0.012, Math.min(1, Math.max(0, (u - 0.55) * 6)));
    tris.push(...strap(trunk, path, wide, 0.009, slot, WEBBING, p => [p[0] * 0.6, high - 0.16, 0], level ? [-1, 1] : undefined));
  }
  return tris;
}
/** a small bag at the right hip, a little behind it, on a strap over the left shoulder */
function sling(level, trunk, slot, { PELVIS }, { WEBBING, STEEL }, woman) {
  const [w, h, d] = woman ? [0.115, 0.165, 0.036] : [0.145, 0.21, 0.04];
  const high = trunk([0.095, 1.25, 0], [0, 1, 0]).far + 1.25;
  const a = Math.PI + 0.62;
  const [out, side] = [[Math.sin(a), 0, Math.cos(a)], [Math.cos(a), 0, -Math.sin(a)]];
  const low = 0.82;
  const far = Math.max(...[0.02, 0.1, 0.17].flatMap(y => [-0.08, 0, 0.08].map(x => trunk(plus([0, low + y, 0], side, x), out, 0.35).far)));
  const at = (x, y, z) => plus(plus([0, y, 0], side, x), out, far + d + z - 0.004);
  const bones = only(PELVIS);
  const y = q => low + h * q;
  const shape = [[y(0), 0.9 * w, 0.7 * d, 0.65], [y(0.05), 0.98 * w, d, 0.85], [y(0.5), w, 1.05 * d], [y(0.93), 0.97 * w, 0.8 * d], [y(1), 0.92 * w, 0.5 * d]];
  const rows = [shape, [shape[0], shape[2], shape[4]], [shape[0], shape[4]]][level];
  const tris = soft(rows, [14, 8, 4][level], 0.35, at, slot, 0, bones, at(0, y(0.5), 0));
  if (!level)
    for (const s of [-1, 1]) {
      const spot = (x, q) => ({ p: at(s * w * 0.52 + x, y(q), 1.06 * d + 0.003), ...bones });
      tris.push(...sheet([[spot(-0.009, 0.3), spot(0.009, 0.3)], [spot(-0.009, 0.42), spot(0.009, 0.42)]], slot, STEEL, at(0, y(0.36), 0)));
    }
  const top = [0.1, high, 0];
  const foot = at(0, y(0.9), -d);
  const middle = top.map((q, r) => (q + foot[r]) / 2);
  const up = unit(sub(top, foot));
  const front = [-0.45, 0, 0.9];
  const ahead = unit(plus(front, up, -dot(front, up)));
  const many = [22, 12, 7][level];
  /** up the back and over the shoulder, */ const over = Math.round(many * 0.64);
  const path = [{ p: foot, out, ...bones }];
  for (let k = 1; k <= over; k++) {
    const q = Math.PI + (k / many) * TURN;
    const way = unit(plus(up.map(x => x * Math.cos(q)), ahead, Math.sin(q)));
    const hit = trunk(middle, way, 0.42);
    path.push({ p: plus(middle, way, hit.far), out: way, ...bones, ...(hit.far ? hit : {}) });
  }
  // then straight down round the right side
  const [x, y1, z] = path.at(-1).p;
  for (let k = over + 1; k < many; k++) {
    const u = (k - over) / (many - over);
    const b = mix(Math.atan2(x, z), a - TURN, u);
    const o = [0, mix(y1, foot[1], u), 0];
    const way = [Math.sin(b), 0, Math.cos(b)];
    const hit = trunk(o, way, 0.42);
    path.push({ p: plus(o, way, hit.far), out: way, ...bones, ...(hit.far ? hit : {}) });
  }
  path.push(path[0]);
  tris.push(...strap(trunk, path, () => (woman ? 0.011 : 0.018), 0.008, slot, WEBBING, middle, level ? [-1, 1] : undefined));
  return tris;
}

/** a knitted hat with its edge turned up. `skull`: a feeler for the head, `hair`: one for loose strands */
function hat(level, face, slot, { SKULL }) {
  const heads = face.flatMap(t => t.v);
  const skull = feeler(face);
  const ring = heads.filter(v => Math.abs(v.p[1] - 1.72) < 0.015);
  const [x0, x1, z0, z1] = [0, 2].flatMap(r => [Math.min(...ring.map(v => v.p[r])), Math.max(...ring.map(v => v.p[r]))]);
  const c = [(x0 + x1) / 2, 1.7, (z0 + z1) / 2];
  const top = Math.max(...heads.map(v => v.p[1]));
  const seg = [16, 10, 8][level];
  // rows from the edge to the crown: share of the way up, and how far the wool stands off, m
  const rows = [
    [[-0.02, 0.001], [0, 0.011], [0.16, 0.015], [0.33, 0.013], [0.34, 0.007], [0.6, 0.011], [0.86, 0.02]],
    [[0, 0.011], [0.33, 0.014], [0.6, 0.012], [0.86, 0.02]],
    [[0, 0.013], [0.45, 0.014], [0.85, 0.016]],
  ][level];
  /** how high the edge is, seen from the middle of the head: over the brows, on the ears, low at the nape */
  const edge = a => -0.08 + 0.335 * Math.cos(a) - 0.035 * Math.cos(2 * a);
  const grid = rows.map(([u, off]) =>
    Array.from({ length: seg + 1 }, (_, k) => {
      const a = ((k % seg) / seg) * TURN - Math.PI;
      const e = mix(edge(a), Math.PI / 2, u);
      const d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
      const near = [0, -0.12, 0.12].map(q => skull(c, unit([Math.sin(a + q) * Math.cos(e), Math.sin(e), Math.cos(a + q) * Math.cos(e)]), 0.16).far);
      const far = Math.max(near[0], (near[0] + near[1] + near[2]) / 3) + 0.002;
      return { p: plus(c, d, far + off), uv: [k / seg, Math.max(0, u) * 0.2], t: u < 0 ? 0.4 : u === 0.34 ? 0.6 : 1, ...only(SKULL) };
    }),
  );
  const crown = [c[0], top + 0.022, c[2] - 0.014];
  grid.push(grid[0].map((_, k) => ({ p: crown, uv: [k / seg, 0.2], ...only(SKULL) })));
  return sheet(grid, slot, 0, c);
}

/** a scarf wound round the neck once, with its two ends on the chest. `all`: a feeler for clothes and neck */
function scarf(level, all, trunk, slot, { NECK, CHEST }) {
  const bones = { j: [CHEST, NECK, 0, 0], w: [0.6, 0.4, 0, 0] };
  const seg = [16, 10, 7][level];
  const across = [6, 4, 3][level];
  const c = [0, 0, -0.012];
  const rows = Array.from({ length: seg + 1 }, (_, k) => {
    const a = ((k % seg) / seg) * TURN;
    const out = [Math.sin(a), 0, Math.cos(a)];
    // lower in front, where it hangs
    const y = 1.522 - 0.03 * Math.cos(a) + 0.006 * Math.sin(a * 3 + 1);
    const far = Math.min(0.1, Math.max(...[-0.015, 0.012, 0.035].map(q => all([c[0], y + q, c[2]], out, 0.13).far)));
    const [high, deep] = [0.045 + 0.007 * Math.sin(a * 2 + 0.6), 0.021 + 0.004 * Math.sin(a * 5)];
    return Array.from({ length: across + 1 }, (_, i) => {
      const b = ((i % across) / across) * TURN + 0.5;
      // two folds lie one over the other
      const fold = 1 + 0.16 * Math.cos(b * 3 + a);
      const p = [0, 1, 2].map(r => c[r] + out[r] * (far + 0.012 + Math.cos(b) * deep * fold));
      p[1] = y + Math.sin(b) * high * fold;
      return { p, uv: [i / across, k / seg], t: 0.8 + 0.2 * Math.cos(b), ...bones };
    });
  });
  const tris = sheet(rows, slot, 0, p => {
    const l = Math.hypot(p[0] - c[0], p[2] - c[2]);
    return [c[0] + ((p[0] - c[0]) / l) * 0.095, 1.515, c[2] + ((p[2] - c[2]) / l) * 0.095];
  });
  for (const [x, end, off] of [[0.03, 1.2, 0.016], [-0.022, 1.27, 0.01]]) {
    if (level === 2 && x < 0) continue;
    const many = [5, 2, 1][level];
    const path = Array.from({ length: many + 1 }, (_, k) => {
      const o = [x + 0.014 * Math.sin(k + x * 50), mix(1.5, end, k / many), 0];
      const hit = trunk(o, [0, 0, 1], 0.3);
      return { p: [o[0], o[1], k ? hit.far + off : 0.07], out: [0, 0.1, 1], ...bones, ...(k && hit.far ? { j: hit.j, w: hit.w } : {}) };
    });
    tris.push(...strap(trunk, path, u => mix(0.008, 0.036, Math.min(1, u * 2.5)), 0.012, slot, 0, [0, 1.35, 0], level ? [-1, 1] : undefined));
  }
  return tris;
}

/** What a build may carry and wear, for one level of detail. `tris`: its body; `arm`: whether a triangle belongs to an arm */
export function extras(level, tris, { slots, bones, layers, wants, woman, arm }) {
  const clothes = tris.filter(t => (t.slot === slots.TOP || t.slot === slots.LEGS) && !arm(t));
  const trunk = feeler(clothes);
  const face = tris.filter(t => t.slot === slots.FACE);
  const out = wants.bag === 'pack' ? pack(level, trunk, slots.BAG, bones, layers) : sling(level, trunk, slots.BAG, bones, layers, woman);
  if (wants.hat) out.push(...hat(level, face, slots.HAT, bones));
  if (wants.scarf) out.push(...scarf(level, feeler([...clothes, ...face]), trunk, slots.SCARF, bones));
  return out;
}
