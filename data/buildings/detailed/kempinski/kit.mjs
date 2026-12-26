// Grand Hotel Kempinski Riga: what its fronts share. Heights are metres above the pavement (y = ground), depths metres out of the wall.
// Measured: outline and roof edge (25.8 m) from the city's map and 3D model; floors, windows, mouldings and axes from two street photographs of
// July 2018 (Aspazijas bulvaris and Teatra iela), whose cameras were worked out from the outline and the roof edge, so within about 0.2 m.
// Colours, joints, parapet and window frames follow a newer photograph of the corner (owner's, Street View) in sunshine.
// From photographs only: colours, shapes of mouldings, consoles, railings and lanterns. Guessed: depths of mouldings, within about 0.1 m.
import { M, hex } from '../../../../tools/geom.mjs';

export const PINK = hex('#cfb9a3');
export const PINK_MAT = M.STONE; // blocks with fine joints
export const GREY = hex('#b3a79d');
export const GROOVE = hex('#6f645d');
export const TRIM = hex('#dbd0c1');
export const WHITE = hex('#e6dfd3'); // posts of the parapet
export const PLINTH = hex('#6b5042');
export const FRAME = hex('#47302a');
export const IRON = hex('#1d1c1c');
export const SILL = hex('#4a3a34');

export const EAVE = 25.8;
export const H = {
  plinth: 1.1, // top of the dark granite
  grey: 7.35, // top of the grooved grey storeys
  band: 7.78, // top of the pale moulding on them
  ledge: 8.73, // top of the thin moulding under the windows of floor 3
  architrave: 21.2,
  soffit: 22.08,
  cornice: 22.88, // top of the main cornice
  attic: 24.95, // foot of the top cornice
  eave: EAVE, // top of the top cornice; the parapet stands on it
  parapet: 27.05,
};
export const COURSE = (H.grey - H.plinth) / 10; // height of a grey block with its groove
/** [bottom, top] of the window openings; F[1] is the ground floor, F[7] the attic */
export const F = [null, [1.12, 3.2], [5.04, 6.62], [8.73, 10.36], [12.36, 13.98], [15.93, 17.54], [19.48, 21.05], [23.1, 24.65]];
export const WIN = 1.42; // width of a window
export const DOOR_DROP = 0.95; // how far a balcony door goes down below the window sill
export const SURROUND = 0.12;
export const BRACKET_STEP = 1.27;

export const P = {
  plinth: [[0.1, 0], [0.1, 1.02], [0.05, 1.1], [0, 1.1]],
  band: [[0, 7.35], [0.1, 7.35], [0.1, 7.46], [0.24, 7.6], [0.3, 7.6], [0.3, 7.73], [0, 7.78]],
  ledge: [[0, 8.55], [0.1, 8.58], [0.1, 8.69], [0, 8.73]],
  architrave: [[0, 21.2], [0.08, 21.2], [0.08, 21.42], [0.14, 21.42], [0.14, 21.6], [0.2, 21.73], [0, 21.76]],
  cornice: [[0, 22.08], [0.72, 22.08], [0.72, 22.36], [0.78, 22.42], [0.78, 22.55], [0.86, 22.7], [0.86, 22.82], [0, 22.88]],
  eave: [[0, 24.95], [0.06, 24.95], [0.06, 25.18], [0.16, 25.3], [0.32, 25.34], [0.32, 25.5], [0.42, 25.7], [0.42, 25.8], [0, 25.8]],
};

/**
 * A moulding along the wall. prof = [[depth, height], ...] from bottom to top.
 * l, r: 1 = mitred round an outer corner (both fronts do it), -1 = into an inner corner, 0 = square end with a cap.
 */
export function run(f, prof, u0, u1, { l = 0, r = 0, col = TRIM, mat = M.PLASTER } = {}) {
  for (let k = 0; k + 1 < prof.length; k++) {
    const [d0, v0] = prof[k];
    const [d1, v1] = prof[k + 1];
    f.quad([u0 - l * d0, v0, d0], [u1 + r * d0, v0, d0], [u1 + r * d1, v1, d1], [u0 - l * d1, v1, d1], null, col, mat);
    if (v1 - v0 < 1e-4) continue;
    if (!l) f.quad([u0, v0, 0], [u0, v0, d0], [u0, v1, d1], [u0, v1, 0], null, col, mat);
    if (!r) f.quad([u1, v0, d0], [u1, v0, 0], [u1, v1, 0], [u1, v1, d1], null, col, mat);
  }
}

/** A moulding round three sides of a block that stands D out of the wall; closes the block above and, if asked, below. */
export function wrap(f, prof, u0, u1, D, { col = TRIM, mat = M.PLASTER, top = true, bottom = false } = {}) {
  const side = [[0, 0], [D, 0], [D, 0.3], [0, 0.3]];
  const flat = [[u0, 0], [u1, 0], [u1, D], [u0, D]];
  for (let k = 0; k + 1 < prof.length; k++) {
    const [d0, v0] = prof[k];
    const [d1, v1] = prof[k + 1];
    const a = u0 - d0;
    const b = u1 + d0;
    const c = u1 + d1;
    const e = u0 - d1;
    f.quad([a, v0, D + d0], [b, v0, D + d0], [c, v1, D + d1], [e, v1, D + d1], null, col, mat);
    f.quad([a, v0, 0], [a, v0, D + d0], [e, v1, D + d1], [e, v1, 0], side, col, mat);
    f.quad([b, v0, D + d0], [b, v0, 0], [c, v1, 0], [c, v1, D + d1], side, col, mat);
  }
  const [dt, vt] = prof[prof.length - 1];
  const [db, vb] = prof[0];
  if (top) f.quad([u0 - dt, vt, D + dt], [u1 + dt, vt, D + dt], [u1 + dt, vt, 0], [u0 - dt, vt, 0], flat, col, mat);
  if (bottom) f.quad([u0 - db, vb, 0], [u1 + db, vb, 0], [u1 + db, vb, D + db], [u0 - db, vb, D + db], flat, col, mat);
}

/** A block of width w cut to a side view: prof = [[depth, height], ...] from bottom to top */
export function scroll(f, c, w, prof, col = TRIM, mat = M.PLASTER) {
  const a = c - w / 2;
  const b = c + w / 2;
  for (let k = 0; k + 1 < prof.length; k++) {
    const [d0, v0] = prof[k];
    const [d1, v1] = prof[k + 1];
    f.quad([a, v0, d0], [b, v0, d0], [b, v1, d1], [a, v1, d1], null, col, mat);
    if (v1 - v0 < 1e-4) continue;
    f.quad([a, v0, 0], [a, v0, d0], [a, v1, d1], [a, v1, 0], null, col, mat);
    f.quad([b, v0, d0], [b, v0, 0], [b, v1, 0], [b, v1, d1], null, col, mat);
  }
}

/** The parts of [u0, u1] outside the gaps [[a, b], ...] */
export function parts(u0, u1, gaps = []) {
  const out = [];
  let u = u0;
  for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) {
    if (a > u + 0.005) out.push([u, Math.min(a, u1)]);
    u = Math.max(u, b);
  }
  if (u < u1 - 0.005) out.push([u, u1]);
  return out;
}

/** Wall with rectangular holes [[left, right, bottom, top], ...]. */
export function wall(f, u0, u1, v0, v1, holes = [], { col = PINK, mat = PINK_MAT, d = 0 } = {}) {
  const cuts = [v0, v1];
  for (const [, , b, t] of holes) {
    if (b > v0 && b < v1) cuts.push(b);
    if (t > v0 && t < v1) cuts.push(t);
  }
  cuts.sort((a, b) => a - b);
  for (let k = 0; k + 1 < cuts.length; k++) {
    const a = cuts[k];
    const b = cuts[k + 1];
    if (b - a < 0.005) continue;
    const m = (a + b) / 2;
    const gaps = holes.filter(h => h[2] < m && h[3] > m);
    for (const [p, q] of parts(u0, u1, gaps)) f.wall(p, a, q, b, col, mat, undefined, d);
  }
}

/**
 * The grooved grey storeys: ten courses of staggered blocks from the plinth to the band, holes as in wall(). Blocks stand 4 cm out of the wall.
 * l, r: 1 at an outer corner of the building, so that the blocks of both fronts meet there. */
const BLOCK = 1.5;
export function rustic(f, u0, u1, holes = [], { v0 = H.plinth, v1 = H.grey, l = 0, r = 0 } = {}) {
  const n = Math.max(1, Math.round((v1 - v0) / COURSE));
  const h = (v1 - v0) / n;
  for (let k = 0; k < n; k++) {
    const b = v0 + k * h;
    wall(f, u0 - 0.04 * l, u1 + 0.04 * r, b, b + h - 0.055, holes, { col: GREY, mat: M.PLASTER, d: 0.04 });
    const m = b + h - 0.028;
    const gaps = holes.filter(q => q[2] < m && q[3] > m);
    for (const [p, q] of parts(u0, u1, gaps)) f.wall(p, b + h - 0.095, q, b + h + 0.04, GROOVE, M.PLASTER);
    const y = b + h / 2;
    for (let u = u0 + (k % 2 ? BLOCK : BLOCK / 2); u < u1 - 0.25; u += BLOCK) {
      if (holes.some(q => q[2] < b + h && q[3] > b && u > q[0] - 0.2 && u < q[1] + 0.2)) continue;
      f.wall(u - 0.022, y - h / 2, u + 0.022, y + h / 2 - 0.055, GROOVE, M.PLASTER, undefined, 0.051);
    }
  }
}

/** The hole that a window needs in wall() or rustic() */
export const hole = (c, [b, t], w = WIN) => [c - w / 2, c + w / 2, b, t];

/**
 * A window for a hole: pale flat surround, reveal, dark frame with two leaves, glass, dark sill. vs = [bottom, top].
 * leaves: panes side by side. transom: height of a cross bar. kind: 0 room, 2 shop (see M.GLASS). surround: width, 0 for none.
 */
export function win(f, c, vs, o = {}) {
  const { w = WIN, dp = 0.2, d = 0.075, leaves = 2, transom, surround = SURROUND, sill = true, kind = 0, col = TRIM } = o;
  const [b, t] = vs;
  const l = c - w / 2;
  const r = c + w / 2;
  const s = surround;
  const D = s ? d : 0;
  const high = b > 14; // seen from far below: fewer faces
  if (s) {
    f.wall(l - s, b, l, t, col, M.PLASTER, undefined, d);
    f.wall(r, b, r + s, t, col, M.PLASTER, undefined, d);
    f.wall(l - s, t, r + s, t + s, col, M.PLASTER, undefined, d);
    f.quad([l - s, b, 0], [l - s, b, d], [l - s, t + s, d], [l - s, t + s, 0], null, col, M.PLASTER);
    f.quad([r + s, b, d], [r + s, b, 0], [r + s, t + s, 0], [r + s, t + s, d], null, col, M.PLASTER);
    if (!high) f.quad([l - s, t + s, d], [r + s, t + s, d], [r + s, t + s, 0], [l - s, t + s, 0], null, col, M.PLASTER);
  }
  f.quad([l, b, D], [l, b, -dp], [l, t, -dp], [l, t, D], null, col, M.PLASTER);
  f.quad([r, b, -dp], [r, b, D], [r, t, D], [r, t, -dp], null, col, M.PLASTER);
  f.quad([l, t, -dp], [r, t, -dp], [r, t, D], [l, t, D], null, col, M.PLASTER);
  if (sill) f.box(l - s - 0.05, b - 0.07, r + s + 0.05, b, -dp, d + 0.1, SILL, M.METAL);
  else f.quad([l, b, D], [r, b, D], [r, b, -dp], [l, b, -dp], null, col, M.PLASTER);
  f.seed = (f.seed * 7.31 + 0.377 + c * 0.013 + b * 0.029) % 1;
  const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
  f.quad([l, b, -dp], [r, b, -dp], [r, t, -dp], [l, t, -dp], uv, [w / 8, (t - b) / 8, kind / 4], M.GLASS, [0, f.seed, 0, 0]);
  const e = 0.075;
  const q = -dp + 0.05;
  if (high) {
    f.wall(l, b, l + e, t, FRAME, M.WOOD, undefined, q);
    f.wall(r - e, b, r, t, FRAME, M.WOOD, undefined, q);
    f.wall(l + e, t - e, r - e, t, FRAME, M.WOOD, undefined, q);
    for (let k = 1; k < leaves; k++) f.wall(l + w * k / leaves - 0.055, b, l + w * k / leaves + 0.055, t - e, FRAME, M.WOOD, undefined, q);
    return;
  }
  f.wall(l, b, l + e, t, FRAME, M.WOOD, undefined, q);
  f.wall(r - e, b, r, t, FRAME, M.WOOD, undefined, q);
  f.wall(l + e, t - e, r - e, t, FRAME, M.WOOD, undefined, q);
  f.wall(l + e, b, r - e, b + e, FRAME, M.WOOD, undefined, q);
  for (let k = 1; k < leaves; k++) {
    const m = l + w * k / leaves;
    f.box(m - 0.055, b + e, m + 0.055, t - e, -dp, q + 0.01, FRAME, M.WOOD, undefined, 'lr');
  }
  if (transom) f.box(l + e, transom - 0.04, r - e, transom + 0.04, -dp, q + 0.02, FRAME, M.WOOD, undefined, 'tb');
}

/** Iron railing of thin bars from u0 to u1, foot at v, standing d out of the wall; the sides go back to depth back. thin: bars without depth, high up. */
export function railing(f, u0, u1, v, d, { h = 0.95, back = 0, thin = v > 14, step = thin ? 0.19 : 0.16, sides = true } = {}) {
  const t = 0.018;
  const bar = (a, b, y0, y1, d0, d1, s) => f.box(a, y0, b, y1, d0, d1, IRON, M.METAL, undefined, s);
  bar(u0, u1, v + h - 0.05, v + h, d - 0.05, d, 'lrtb');
  bar(u0, u1, v + 0.08, v + 0.11, d - 0.03, d, 'tb');
  bar(u0, u1, v + h * 0.72, v + h * 0.72 + 0.025, d - 0.03, d, 'tb');
  const n = Math.max(2, Math.round((u1 - u0) / step));
  for (let k = 0; k <= n; k++) {
    const w = k % n ? t : 0.04;
    const u = u0 + w / 2 + (u1 - u0 - w) * k / n;
    bar(u - w / 2, u + w / 2, v, v + h - 0.05, d - 0.035, d - 0.01, thin ? '' : 'lr');
  }
  if (!sides) return;
  for (const u of [u0, u1 - 0.04]) {
    bar(u, u + 0.04, v + h - 0.05, v + h, back, d - 0.05, 'lrtb');
    const m = Math.max(1, Math.round((d - back) / step));
    for (let k = 0; k < m; k++) {
      const x = back + (d - back) * k / m;
      bar(u + 0.01, u + 0.03, v, v + h - 0.05, x, x + t, thin ? (u === u0 ? 'l' : 'r') : 'lr');
    }
  }
}

/** Small balcony: pale slab on two scroll brackets with an iron railing. v = floor of the balcony. dark: the screens behind the bars. */
export function ironBalcony(f, c, v, { w = 1.95, d = 0.55, dark = false } = {}) {
  const a = c - w / 2;
  const b = c + w / 2;
  f.box(a, v - 0.1, b, v, 0, d, TRIM, M.PLASTER);
  f.box(a + 0.07, v - 0.2, b - 0.07, v - 0.1, 0, d - 0.07, TRIM, M.PLASTER, undefined, 'lrb');
  for (const u of [c - w * 0.32, c + w * 0.32]) {
    scroll(f, u, 0.2, [[0.05, v - 0.5], [0.22, v - 0.42], [d - 0.12, v - 0.2]]);
  }
  railing(f, a + 0.03, b - 0.03, v, d - 0.03);
  if (dark) f.wall(a + 0.08, v + 0.12, b - 0.08, v + 0.72, FRAME, M.WOOD, undefined, d - 0.075);
}

/** Stone balusters between two small piers under a window of floor 3. */
export function balusters(f, c, w = 1.9, { d = 0.12, v0 = H.band, v1 = 8.56, n = 5 } = {}) {
  const a = c - w / 2;
  const b = c + w / 2;
  f.box(a, v0, a + 0.22, v1, 0, d + 0.06, TRIM, M.PLASTER, undefined, 'lrt');
  f.box(b - 0.22, v0, b, v1, 0, d + 0.06, TRIM, M.PLASTER, undefined, 'lrt');
  f.box(a - 0.04, v1, b + 0.04, H.ledge - 0.015, 0, d + 0.12, TRIM, M.PLASTER);
  const h = v1 - v0;
  for (let k = 0; k < n; k++) {
    const u = a + 0.22 + (w - 0.44) * (k + 0.5) / n;
    f.m.lathe(f.P(u, v0, d), [[0.06, 0], [0.095, h * 0.35], [0.04, h * 0.7], [0.07, h]], 6, TRIM, M.PLASTER);
  }
}

/**
 * The portico of a pavilion: wide piers over floors 3 to 5 on consoles, balusters at the foot, entablature with a terrace and iron railing on top.
 * It only adds what stands out: the wall behind, with windows at the returned axes, is the caller's. Break band and ledge at [u0, u1] (order() does it).
 */
export const PORTICO = { w: 6.2, d: 0.74, pier: 0.72, top: 17.6, deck: 19.05 };
export function portico(f, u0, u1, openings = 2) {
  const { d, pier, top, deck } = PORTICO;
  const step = (u1 - u0 - pier) / openings;
  const piers = Array.from({ length: openings + 1 }, (_, k) => u0 + pier / 2 + k * step);
  wrap(f, P.band, u0, u1, d, { bottom: true });
  for (const c of piers) {
    const a = c - pier / 2;
    const b = c + pier / 2;
    scroll(f, c, pier, [[0, 6.12], [0.3, 6.16], [0.44, 6.3], [0.58, 6.3], [d, 6.5], [d, 7.35]]);
    f.box(a, H.band, b, 8.56, 0, d, TRIM, M.PLASTER, undefined, 'lr');
    f.box(a - 0.05, 8.56, b + 0.05, H.ledge, 0, d + 0.05, TRIM, M.PLASTER);
    f.box(a, H.ledge, b, top, 0, d, TRIM, M.PLASTER, undefined, 'lr');
    f.box(a - 0.05, top - 0.62, b + 0.05, top - 0.55, 0, d + 0.05, TRIM, M.PLASTER);
    f.box(a - 0.09, top - 0.2, b + 0.09, top - 0.02, 0, d + 0.09, TRIM, M.PLASTER);
  }
  const axes = [];
  for (let k = 0; k < openings; k++) {
    const a = piers[k] + pier / 2;
    const b = piers[k + 1] - pier / 2;
    axes.push((a + b) / 2);
    f.box(a, 8.56, b, H.ledge, 0, d - 0.04, TRIM, M.PLASTER, undefined, 'tb');
    for (let j = 0; j < 6; j++) {
      const p = f.P(a + (b - a) * (j + 0.5) / 6, H.band, d - 0.18);
      f.m.lathe(p, [[0.06, 0], [0.1, 0.28], [0.045, 0.55], [0.07, 0.78]], 6, TRIM, M.PLASTER);
    }
  }
  const low = [[0, top], [0, top + 0.3], [0.06, top + 0.3], [0.06, top + 0.75], [0.2, top + 0.95]];
  const high = [[0.4, top + 1], [0.4, top + 1.2], [0.5, deck - 0.05], [0.5, deck], [0, deck]];
  wrap(f, [...low, ...high], u0, u1, d, { bottom: true });
  railing(f, u0 - 0.35, u1 + 0.35, deck, d + 0.4, { step: 0.2 });
  return axes;
}

/** Pale pilaster of the attic storey */
export function atticPilaster(f, c, w = 0.6) {
  f.box(c - w / 2, H.cornice, c + w / 2, H.attic - 0.2, 0, 0.1, TRIM, M.PLASTER, undefined, 'lr');
  f.box(c - w / 2 - 0.07, H.attic - 0.2, c + w / 2 + 0.07, H.attic, 0, 0.16, TRIM, M.PLASTER, undefined, 'lrb');
}

/** The brackets under the main cornice */
export function brackets(f, u0, u1) {
  const n = Math.max(1, Math.round((u1 - u0) / BRACKET_STEP));
  for (let k = 0; k < n; k++) {
    const c = u0 + (u1 - u0) * (k + 0.5) / n;
    scroll(f, c, 0.3, [[0.1, 21.77], [0.3, 21.8], [0.4, 21.92], [0.58, 21.94], [0.62, 22.08]]);
  }
}

/**
 * All mouldings that run along a front: plinth, band, ledge, architrave, main cornice with brackets, top cornice.
 * l, r as in run(). gaps: [[u0, u1], ...] of porticos, where band and ledge stop. doors: gaps of the plinth. foot: false leaves out the lower three.
 */
export function order(f, u0, u1, { l = 1, r = 1, gaps = [], doors = [], foot = true } = {}) {
  const broken = (prof, holes, o) => {
    const list = parts(u0, u1, holes);
    for (const [a, b] of list) run(f, prof, a, b, { ...o, l: a < u0 + 0.01 ? l : 0, r: b > u1 - 0.01 ? r : 0 });
  };
  if (foot) {
    broken(P.plinth, doors, { col: PLINTH, mat: M.GRANITE });
    broken(P.band, gaps);
    broken(P.ledge, gaps);
  }
  run(f, P.architrave, u0, u1, { l, r });
  brackets(f, u0, u1);
  run(f, P.cornice, u0, u1, { l, r });
  run(f, P.eave, u0, u1, { l, r });
}

/**
 * The parapet on the top cornice: white posts at the given u, dark lattice railing between them.
 * l, r: 1 = the railing goes on round an outer corner, -1 = round an inner corner, 0 = it ends at u0 or u1.
 */
export function parapet(f, u0, u1, posts, { l = 1, r = 1 } = {}) {
  const y = H.eave;
  const d = -0.1; // the railing, in the middle of the posts
  const back = -0.4;
  const front = 0.15;
  const cap = H.parapet - 0.08;
  const half = 0.31;
  for (const c of posts) {
    f.box(c - half, y - 0.02, c + half, cap, back, front, WHITE, M.PLASTER, undefined, 'lr');
    f.quad([c + half, y - 0.02, back], [c - half, y - 0.02, back], [c - half, cap, back], [c + half, cap, back], null, WHITE, M.PLASTER);
    f.box(c - half - 0.06, cap - 0.14, c + half + 0.06, cap, back - 0.06, front + 0.06, WHITE, M.PLASTER, undefined, 'lrb');
    f.box(c - half - 0.1, cap, c + half + 0.1, H.parapet, back - 0.1, front + 0.1, SILL, M.METAL);
  }
  const top = y + 0.88;
  for (const [a, b] of parts(u0 - l * d, u1 + r * d, posts.map(c => [c - half, c + half]))) {
    if (b - a < 0.1) continue;
    f.box(a, top - 0.05, b, top, d - 0.05, d, IRON, M.METAL, undefined, 'tb');
    f.box(a, y + 0.1, b, y + 0.14, d - 0.03, d, IRON, M.METAL, undefined, 't');
    const n = Math.max(1, Math.round((b - a) / 0.34));
    const w = (b - a) / n;
    const v0 = y + 0.14;
    const v1 = top - 0.05;
    for (let k = 0; k < n; k++) {
      const p = a + k * w;
      f.quad([p, v0, d - 0.01], [p + 0.025, v0, d - 0.01], [p + w, v1, d - 0.01], [p + w - 0.025, v1, d - 0.01], null, IRON, M.METAL);
      f.quad([p + w - 0.025, v0, d - 0.03], [p + w, v0, d - 0.03], [p + 0.025, v1, d - 0.03], [p, v1, d - 0.03], null, IRON, M.METAL);
    }
  }
}

/** Black street lantern on an arm; u, v where the arm meets the wall. lights = ctx.lights */
export function lantern(f, u, v, lights, { d = 0.85 } = {}) {
  f.box(u - 0.025, v - 0.03, u + 0.025, v + 0.03, 0, d + 0.03, IRON, M.METAL, undefined, 'lrtb');
  f.box(u - 0.06, v - 0.35, u + 0.06, v + 0.15, 0, 0.05, IRON, M.METAL);
  f.m.tube(f.P(u, v - 0.3, 0.05), f.P(u, v - 0.02, d * 0.65), 0.018, 0.018, 4, IRON, M.METAL);
  const p = f.P(u, v, d);
  f.m.lathe(p, [[0.04, 0], [0.09, 0.1]], 6, IRON, M.METAL);
  f.m.lathe(p, [[0.09, 0.1], [0.17, 0.52]], 6, [1, 0.8, 0.5], M.LAMP);
  f.m.lathe(p, [[0.21, 0.52], [0.12, 0.66], [0.05, 0.72], [0.05, 0.8], [0.01, 0.9]], 6, IRON, M.METAL);
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    const q = (r, y) => [p[0] + Math.cos(a) * r, p[1] + y, p[2] - Math.sin(a) * r];
    f.m.tube(q(0.095, 0.1), q(0.18, 0.53), 0.012, 0.012, 3, IRON, M.METAL);
  }
  if (lights) lights.push([p[0], p[1] + 0.3, p[2], 1]);
}
