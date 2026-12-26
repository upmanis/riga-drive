// Galerija Centrs, part "glass": the steel and glass wing Audēju iela 14 (map 382661121), the strip of roof with the glass roof between
// the old store and the west side, the glazed wall at the end of the yard between wing and store, and the simple shapes for the distance.
// Measured: plan from the map; heights 21.7 (inner roof), 21.6 (strip) and the top at about 23.5 from the 3D model of the city, scan of 2022.
// From photographs: a Street View picture of 2025 from the owner (side to the store: brown bands, panes, louvred shutters, railing, louvred roof
// storey that ends in open blades) and KartaView, sequence 2963166, frames 359 to 373, 5 June 2018 (all the rest): six bays on Audēju iela,
// one narrow bay on the corner, three bays to the store, deep posts in front of the glass, in pairs at the corners, five rails over the second
// beam, arcade with flower boxes, signs.
// The model of the city gives 17 m for the roof edge. The photos show it higher: bays of 4.1 m put the beams at 4.2, 8.3, 12.4 and 19.6 m.
// The photos count here.
// Guessed: the side to Kalēju iela (drawn like Audēju iela, its half-metre step in the map left out), the flat roofs, the glass roof (known
// from descriptions only), the wall at the end of the yard, everything behind the arcade, whether Audēju iela has shutters too (left out).
// The shop signs of 2018 (KFC, Pizza Hut) are left out: the picture of 2025 does not show whether they are still there.
import { COL, DROP, EAVE, Face, M, coping, curtain, face, flatRoof, hex, mul, range, reseed, roofBox } from './kit.mjs';

const T = 23;
const SCREEN = 24.1;
const BEAMS = [4.2, 8.3, 12.4];
const TOP = 19.6;
const G = -0.5;
const SHOP_TOP = 4.02;

const STEEL = hex('#91949a');
const BEAM = hex('#9b9a95');
const BROWN = hex('#4d403c');
const DARK = hex('#2c3134');
const PANEL = hex('#4a3431');
const NAVY = hex('#2a3347');
const RED = hex('#c01530');
const WHITE = hex('#f0efec');
const GREEN = hex('#4c6b35');

const P0 = [-49.53, 457.14];
const P1 = [-41.57, 469.54];
const P2 = [-16.52, 452.87];
const P3 = [-18.76, 449.63];
const P4 = [-26.52, 440.08];
const CHAIN = [P0, P1, P2, P3, P4];
const JOINT = [-27.9, 441.11];
const YARD = [[-27, 439.57], [-24.26, 437.09], [-22.23, 435.25]];
const WELL = [[-29.03, 441.95], [-26.5, 446], [-29, 446], [-29.5, 448], [-33, 449.5], [-34.5, 447], [-30.63, 443.13]];
const STRIP = [...YARD,
  [-21.5, 434.5], [-66.5, 387], [-65.5, 384.5], [-70.5, 378.5], [-73.2, 377.96], [-71.99, 379.23], [-75.13, 382.17], [-78.1, 385.01]];

const unit = (a, b) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);

/** Where the line through p along d meets the line through q along e */
export function meet(p, d, q, e) {
  const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / (d[0] * e[1] - d[1] * e[0]);
  return [p[0] + d[0] * t, p[1] + d[1] * t];
}

/** The four street sides moved inwards, each by its own distance. The ends stay on the line to the neighbour. */
function inner(ds) {
  const lines = ds.map((d, k) => {
    const u = unit(CHAIN[k], CHAIN[k + 1]);
    return [[CHAIN[k][0] + u[1] * d, CHAIN[k][1] - u[0] * d], u];
  });
  const out = [meet(...lines[0], P0, unit(P0, JOINT))];
  for (let k = 0; k < 3; k++) out.push(meet(...lines[k], ...lines[k + 1]));
  out.push(meet(...lines[3], P4, unit(P4, JOINT)));
  return out;
}

const at = (p, y) => [p[0], y, p[1]];

/** Flat strip between two rows of points, seen from above or from below */
export function strip(ctx, a, b, y, col, mat, up) {
  for (let k = 0; k + 1 < a.length; k++) {
    const q = [a[k], a[k + 1], b[k + 1], b[k]].map(p => at(p, ctx.ground + y));
    if (!up) q.reverse();
    ctx.mesh.quad(...q, q.map(p => [p[0], p[2]]), col, mat);
  }
}

/** Sloping sheet of glass or metal between four corners (lower left, lower right, upper right, upper left) with raised bars */
export function sheet(ctx, c, nu, nv, o = {}) {
  const { glass = true, col = DARK, bar = STEEL, w = 0.09, out = 0.07, mirror = 0.6, seed = 0.2 } = o;
  const p = (s, t) => mix(mix(c[0], c[1], s), mix(c[3], c[2], s), t);
  const wide = Math.hypot(...c[0].map((v, k) => c[1][k] - v));
  const high = Math.hypot(...c[0].map((v, k) => c[3][k] - v));
  const a = c[0].map((v, k) => (c[1][k] - v) / wide);
  const b = c[0].map((v, k) => (c[3][k] - v) / high);
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nl = Math.hypot(...n);
  const lift = (q, d) => q.map((v, k) => v + n[k] / nl * d);
  let r = seed;
  if (!glass) ctx.mesh.quad(...c, [[0, 0], [wide, 0], [wide, high], [0, high]], col, M.METAL);
  for (let i = 0; glass && i < nu; i++) {
    for (let k = 0; k < nv; k++) {
      r = (r * 7.31 + 0.377) % 1;
      const q = [p(i / nu, k / nv), p((i + 1) / nu, k / nv), p((i + 1) / nu, (k + 1) / nv), p(i / nu, (k + 1) / nv)];
      const size = [Math.min(1, wide / nu / 8), Math.min(1, high / nv / 8), 0];
      ctx.mesh.quad(...q, [[0, 0], [1, 0], [1, 1], [0, 1]], size, M.GLASS, [mirror, r, 0, 0]);
    }
  }
  const raised = (q) => {
    const t = q.map(v => lift(v, out));
    ctx.mesh.quad(...t, null, bar, M.METAL);
    ctx.mesh.quad(q[0], q[1], t[1], t[0], null, bar, M.METAL);
    ctx.mesh.quad(q[1], q[2], t[2], t[1], null, bar, M.METAL);
    ctx.mesh.quad(q[2], q[3], t[3], t[2], null, bar, M.METAL);
    ctx.mesh.quad(q[3], q[0], t[0], t[3], null, bar, M.METAL);
  };
  const hu = w / 2 / wide;
  const hv = w / 2 / high;
  for (let i = 0; i <= nu; i++) {
    const s0 = Math.max(0, i / nu - hu);
    const s1 = Math.min(1, i / nu + hu);
    raised([p(s0, 0), p(s1, 0), p(s1, 1), p(s0, 1)]);
  }
  for (let k = 1; k < nv; k++) raised([p(0, k / nv - hv), p(1, k / nv - hv), p(1, k / nv + hv), p(0, k / nv + hv)].map(v => lift(v, -0.012)));
}

/** Steel post in front of the glass: outer plate, web, inner plate. At street level a second post and a common foot of stone. */
function post(f, u, deep, foot) {
  const w = 0.16;
  f.box(u - w, 0, u + w, TOP - 0.02, -0.09, 0, STEEL, M.METAL, undefined, 'lr');
  f.box(u - 0.09, 0, u + 0.09, TOP - 0.05, -deep, -0.09, mul(STEEL, 0.82), M.METAL, undefined, 'lr');
  if (deep > 0.4) {
    f.box(u - w, 0, u + w, TOP - 0.05, -deep, -deep + 0.09, STEEL, M.METAL, undefined, 'lr');
    f.quad([u + w, 0, -deep], [u - w, 0, -deep], [u - w, SHOP_TOP, -deep], [u + w, SHOP_TOP, -deep], null, STEEL, M.METAL);
  }
  if (foot) {
    f.box(u - w, 0, u + w, SHOP_TOP, -1.55, -1.2, mul(STEEL, 0.92), M.METAL, undefined, 'lr');
    f.quad([u + w, 0, -1.55], [u - w, 0, -1.55], [u - w, SHOP_TOP, -1.55], [u + w, SHOP_TOP, -1.55], null, STEEL, M.METAL);
    f.box(u - 0.24, 0, u + 0.24, 0.36, -1.62, 0.03, COL.grey, M.GRANITE, undefined, 'lrt');
  }
}

/** Floor beam: two flanges and a web set back */
function beam(f, u0, u1, v) {
  f.wall(u0, v - 0.13, u1, v + 0.13, mul(BEAM, 0.8), M.METAL, undefined, -0.16);
  for (const [a, b] of [[v - 0.17, v - 0.12], [v + 0.12, v + 0.17]]) f.box(u0, a, u1, b, G, -0.035, BEAM, M.METAL, undefined, 'lrtb');
}

/** Thin railing on the edge of the terrace */
function railing(f, u0, u1) {
  const n = Math.round((u1 - u0) / 1.35);
  for (const u of range(u0 + 0.02, u1 - 0.02, n)) f.box(u - 0.022, TOP, u + 0.022, TOP + 0.98, -0.16, -0.12, STEEL, M.METAL, undefined, 'lr');
  f.box(u0, TOP + 0.98, u1, TOP + 1.03, -0.17, -0.11, STEEL, M.METAL, undefined, 'tb');
  for (let k = 1; k < 4; k++) f.box(u0, TOP + k * 0.24, u1, TOP + k * 0.24 + 0.022, -0.15, -0.13, STEEL, M.METAL, undefined, 't');
}

/** Brown louvred shutter in front of the glass */
function shutter(f, u0, u1, v0, v1) {
  f.box(u0, v0, u1, v1, G + 0.07, G + 0.12, mul(BROWN, 0.6), M.METAL, undefined, 'lrtb');
  f.box(u0, v0, u0 + 0.05, v1, G + 0.12, G + 0.2, BROWN, M.METAL, undefined, 'lr');
  f.box(u1 - 0.05, v0, u1, v1, G + 0.12, G + 0.2, BROWN, M.METAL, undefined, 'lr');
  const n = Math.round((v1 - v0) / 0.2);
  for (let k = 0; k < n; k++) {
    const v = v0 + (v1 - v0) * k / n;
    f.quad([u0 + 0.05, v + 0.02, G + 0.2], [u1 - 0.05, v + 0.02, G + 0.2], [u1 - 0.05, v + 0.15, G + 0.13], [u0 + 0.05, v + 0.15, G + 0.13],
      null, mul(BROWN, 1.25), M.METAL);
  }
}

/** Five rails over the second beam */
function rails(f, u0, u1) {
  for (let k = 0; k < 5; k++) f.box(u0, 8.66 + k * 0.29, u1, 8.75 + k * 0.29, -0.21, -0.12, mul(STEEL, 1.12), M.METAL, undefined, 'tb');
}

const third = (a, b) => range(a, b, 3);
const window3 = (a, b) => [a, a + (b - a) * 0.22, a + (b - a) * 0.78, b];
const bars = { d: G, col: DARK, t: 0.07, out: 0.06 };

/** Storeys behind the posts between u0 and u1. kind: 'street', 'store' or 'corner' */
function storeys(f, u0, u1, kind) {
  const [b1, b2, b3] = BEAMS;
  const panel = (v0, v1, col) => f.wall(u0, v0, u1, v1, col, M.METAL, undefined, G);
  if (kind === 'street') {
    curtain(f, window3(u0, u1), [b1, 5.45, 7.25, b2], { ...bars, mirror: 0.7 });
    curtain(f, window3(u0, u1), [b2, 9.95, 11.5, b3], { ...bars, mirror: 0.7 });
  }
  if (kind === 'store') {
    panel(b1, 6.55, PANEL);
    curtain(f, third(u0, u1), [6.55, b2], { ...bars, mirror: 0.3 });
    curtain(f, third(u0, u1), [b2, 10.85], { ...bars, mirror: 0.4 });
    panel(10.85, b3, PANEL);
  }
  if (kind === 'corner') {
    panel(b1, 5.65, PANEL);
    curtain(f, range(u0, u1, 2), [5.65, 7.05], { ...bars, mirror: 0.3 });
    panel(7.05, b2, PANEL);
    curtain(f, range(u0, u1, 2), [b2, 10], { ...bars, mirror: 0.4 });
    panel(10, b3, NAVY);
  }
  const w = u1 - u0;
  const cols = kind === 'corner' ? range(u0, u1, 2) : [u0, u0 + w * 0.45, u0 + w * 0.69, u1];
  curtain(f, cols, [b3, 13.6, 14.9, 16.05], { ...bars, mirror: 0.75 });
  panel(16.05, 16.45, mul(PANEL, 1.5));
  curtain(f, cols, [16.45, 17.6, TOP - 0.1], { ...bars, mirror: 0.75 });
  if (kind === 'store') {
    shutter(f, u0 + w * 0.7, u0 + w * 0.93, 13.1, 16);
    shutter(f, u0 + w * 0.7, u0 + w * 0.93, 16.5, 19.15);
  }
}

/** One street side above the ground floor, with its posts */
function side(ctx, k, posts, kinds, ins, o = {}) {
  const f = face(ctx, CHAIN[k], CHAIN[k + 1]);
  const along = p => (p[0] - f.a[0]) * f.ux[0] + (p[1] - f.a[1]) * f.ux[2];
  const g0 = along(ins[k]);
  const g1 = along(ins[k + 1]);
  const cut = [g0, ...posts.slice(1, -1).map(p => p[0]), g1];
  // a pair of posts in the middle of a side stands for one line of the grid
  for (let i = 0; i + 1 < cut.length; i++) storeys(f, cut[i], cut[i + 1], kinds[i] ?? kinds[0]);
  for (const [u, deep, foot] of posts) post(f, u, deep, foot);
  const [e0, e1] = o.ends ?? [0, f.L];
  for (const v of BEAMS) beam(f, e0, e1, v);
  rails(f, e0, e1);
  f.box(e0, TOP - 0.2, e1, TOP, G, 0.02, BEAM, M.METAL, undefined, 'lrtb');
  railing(f, e0 + 0.1, e1 - 0.1);
  return f;
}

/** Dark box with green and a few flowers between two posts */
function flowers(f, u0, u1, d0, d1, seed) {
  f.box(u0, 0, u1, 0.55, d0, d1, hex('#2b2422'), M.WOOD, undefined, 'lrt');
  // the side to the arcade
  f.quad([u1, 0, d0], [u0, 0, d0], [u0, 0.55, d0], [u1, 0.55, d0], null, hex('#2b2422'), M.WOOD);
  f.quad([u1 - 0.05, 0.55, d0 + 0.05], [u0 + 0.05, 0.55, d0 + 0.05], [u0 + 0.05, 0.76, d0 + 0.05], [u1 - 0.05, 0.76, d0 + 0.05], null, GREEN, M.HEDGE);
  const n = Math.max(2, Math.round((u1 - u0) / 0.5));
  let r = seed;
  for (let k = 0; k < n; k++) {
    r = (r * 7.31 + 0.377) % 1;
    const a = u0 + 0.05 + (u1 - u0 - 0.1) * k / n;
    const b = u0 + 0.05 + (u1 - u0 - 0.1) * (k + 1) / n;
    f.box(a, 0.55, b, 0.76 + r * 0.2, d0 + 0.05, d1 - 0.05, mul(GREEN, 0.8 + r * 0.4), M.HEDGE, undefined, 'lrt');
    const c = (a + b) / 2;
    f.box(c - 0.07, 0.6 + r * 0.12, c + 0.07, 0.72 + r * 0.12, d1 - 0.05, d1 - 0.01, r > 0.5 ? WHITE : RED, M.PLASTER, undefined, 't');
  }
}

/** Shop windows behind the posts; doors: list of places of double doors */
function shops(f, step, doors) {
  const n = Math.max(1, Math.round(f.L / step));
  const us = range(0, f.L, n);
  curtain(f, us, [0.22, 2.75, SHOP_TOP], { col: DARK, t: 0.08, out: 0.08, kind: () => 2, mirror: 0.1 });
  f.box(0, 0, f.L, 0.22, 0, 0.1, COL.granite, M.GRANITE, undefined, 'lrt');
  for (const u of doors) {
    f.box(u - 1, 0, u + 1, 2.7, 0, 0.13, DARK, M.METAL, undefined, 'lrt');
    for (const s of [-1, 0]) {
      const a = u + s * 0.94 + 0.05;
      const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
      f.quad([a, 0.12, 0.142], [a + 0.84, 0.12, 0.142], [a + 0.84, 2.6, 0.142], [a, 2.6, 0.142], uv, [0.11, 0.31, 0.5],
        M.GLASS, [0.1, (u * 0.37 + a) % 1, 0, 0]);
      f.box(u + (s ? -0.16 : 0.1), 0.9, u + (s ? -0.1 : 0.16), 1.7, 0.142, 0.2, STEEL, M.METAL);
    }
  }
}

function groundFloor(ctx, street, toStore, grid) {
  const shop = inner([0.95, 2.95, 0.95, 0.95]);
  const edge = inner([0.35, 0.35, 0.35, 0.35]);
  strip(ctx, edge, shop, SHOP_TOP, mul(DARK, 1.4), M.METAL, false);
  strip(ctx, CHAIN, shop, 0.03, COL.grey, M.GRANITE, true);
  shops(face(ctx, shop[0], shop[1]), 1.9, []);
  shops(face(ctx, shop[1], shop[2]), 1.65, [7.4, 20.6]);
  shops(face(ctx, shop[2], shop[3]), 1.2, []);
  shops(face(ctx, shop[3], shop[4]), 1.5, [2.2]);
  for (let k = 0; k + 1 < grid.length; k++) {
    if (k !== 1 && k !== 4) flowers(street, grid[k] + 0.3, grid[k + 1] - 0.3, -0.62, -0.1, 0.13 + k * 0.11);
  }
  for (const u of grid) {
    street.box(u - 0.05, 3.3, u + 0.05, 3.62, 0.03, 0.13, WHITE, M.METAL);
    ctx.lights.push([...street.P(u, 3.25, 0.25), 0.5]);
  }
  for (let k = 0; k < 6; k++) {
    const u = (grid[k] + grid[k + 1]) / 2;
    street.quad([u - 0.12, 3.99, -1.9], [u + 0.12, 3.99, -1.9], [u + 0.12, 3.99, -1.66], [u - 0.12, 3.99, -1.66], null, WHITE, M.LAMP);
    ctx.lights.push([...street.P(u, 3.8, -1.8), 0.6]);
  }
  ctx.lights.push([...toStore.P(6, 3.6, 0.3), 0.6]);
}

/** Set-back top: a slope of brown louvres round the street sides, whose upper blades stand free above the roof */
function top(ctx) {
  const y = ctx.ground;
  const slope = v => 0.95 + (v - TOP) * 0.5;
  const ring = (v, d = 0) => inner([0, 1, 2, 3].map(() => slope(v) + d));
  const foot = ring(TOP);
  const roof = ring(T);
  strip(ctx, inner([0.3, 0.3, 0.3, 0.3]), inner([1.1, 1.1, 1.1, 1.1]), TOP - 0.04, COL.roof, M.ROOF_FLAT, true);
  const band = (a, b, v0, v1, col) => {
    for (let k = 0; k < 4; k++) ctx.mesh.quad(at(a[k], y + v0), at(a[k + 1], y + v0), at(b[k + 1], y + v1), at(b[k], y + v1), null, col, M.METAL);
  };
  band(foot, roof, TOP - 0.05, T, mul(BROWN, 0.45));
  for (let v = TOP + 0.25; v < T - 0.1; v += 0.27) {
    band(ring(v, -0.13), ring(v + 0.11, -0.13), v, v + 0.11, BROWN);
    strip(ctx, ring(v + 0.11, -0.13), ring(v + 0.11, 0.02), v + 0.11, mul(BROWN, 1.15), M.METAL, true);
  }
  for (let v = T + 0.12; v < SCREEN; v += 0.24) {
    const a = ring(v, -0.13);
    const b = ring(v, -0.03);
    band(a, a, v, v + 0.11, BROWN);
    band([...b], [...b], v + 0.11, v, BROWN);
    strip(ctx, a, b, v + 0.11, mul(BROWN, 1.15), M.METAL, true);
    strip(ctx, a, b, v, mul(BROWN, 0.7), M.METAL, false);
  }
  const lowEnd = ring(T, 0.02);
  const highEnd = ring(SCREEN, 0.02);
  for (let k = 0; k < 4; k++) {
    const n = Math.max(1, Math.round(dist(roof[k], roof[k + 1]) / 2.2));
    for (let i = 0; i <= n; i++) {
      const p = mix(at(lowEnd[k], y + T - 0.1), at(lowEnd[k + 1], y + T - 0.1), i / n);
      const q = mix(at(highEnd[k], y + SCREEN), at(highEnd[k + 1], y + SCREEN), i / n);
      ctx.mesh.tube(p, q, 0.035, 0.035, 4, mul(BROWN, 0.8), M.METAL);
    }
  }
  ctx.mesh.polygon([[...roof, JOINT, ...WELL]], y + T, COL.roof, M.ROOF_FLAT);
  // inner part, lower than the roof round it
  ctx.mesh.polygon([WELL], y + EAVE.north, mul(COL.roof, 1.1), M.ROOF_FLAT);
  for (let k = 0; k < WELL.length - 1; k++) {
    const f = face(ctx, WELL[k], WELL[k + 1]);
    f.wall(0, EAVE.north, f.L, T, COL.grey, M.METAL);
  }
  const dir = unit(P3, P4);
  const u = unit(P1, P2);
  roofBox(ctx, [-23.4, 448.3], dir, 5, 2, T, 1, hex('#9aa0a3'));
  roofBox(ctx, [-25.6, 449.8], dir, 2.6, 1.8, T, 1.35, hex('#a5aaac'));
  roofBox(ctx, [-37.5, 456.5], u, 7, 2.6, T, 1.1, hex('#9aa0a3'));
  sideWalls(ctx, foot, roof);
}

/** Walls on the line to the neighbours: ours where the wing is higher, theirs where it is lower */
function sideWalls(ctx, foot, roof) {
  const low = EAVE.west - DROP;
  const f = face(ctx, P4, JOINT);
  const grey = hex('#5b4b47');
  const a = dist(P4, foot[4]);
  const c = dist(P4, roof[4]);
  f.wall(0, low, f.L, TOP - 0.04, grey, M.METAL);
  f.quad([a, TOP - 0.04, 0], [f.L, TOP - 0.04, 0], [f.L, T, 0], [c, T, 0], null, grey, M.METAL);
  const g = face(ctx, JOINT, P0);
  const n0 = dist(JOINT, WELL[0]);
  const n1 = dist(JOINT, WELL[6]);
  const e = g.L - dist(P0, foot[0]);
  const h = g.L - dist(P0, roof[0]);
  const y0 = EAVE.audeju - DROP;
  const x0 = e + (h - e) * (y0 - TOP + 0.04) / (T - TOP + 0.04);
  g.wall(0, y0, n0, T, grey, M.METAL);
  g.quad([n1, y0, 0], [x0, y0, 0], [h, T, 0], [n1, T, 0], null, grey, M.METAL);
  // the neighbour's wall over our roof edge at the corner of Kalēju iela, and at the inner part
  const w = face(ctx, P0, JOINT);
  w.wall(0, TOP - 0.05, dist(P0, roof[0]), EAVE.audeju - 0.12, COL.render, M.PLASTER);
  w.wall(w.L - n1, EAVE.north, w.L - n0, EAVE.audeju - 0.12, COL.render, M.PLASTER);
}

/** The strip between the old store and the west side: end wall in the yard, roof, and the long glass roof */
function link(ctx) {
  const top6 = EAVE.link;
  const small = face(ctx, P4, YARD[0]);
  small.wall(0, 0, small.L, EAVE.west - 0.12, mul(DARK, 1.6), M.METAL);
  for (let k = 0; k < 2; k++) {
    const f = face(ctx, YARD[k], YARD[k + 1]);
    const us = range(0, f.L, 2);
    curtain(f, us, [0.1, 2.7, 3.9], { col: DARK, t: 0.08, out: 0.06, kind: () => 2, mirror: 0.1 });
    f.wall(0, 0, f.L, 0.1, COL.granite, M.GRANITE);
    f.wall(0, 3.9, f.L, 4.9, PANEL, M.METAL);
    curtain(f, us, [4.9, 8.3, 9, 12.4, 13.1, 16.6, 17.3, top6 - 0.12], { col: STEEL, t: 0.09, out: 0.05, kind: (i, v) => (v % 2 ? 1 : 0), mirror: 0.6 });
    coping(f, top6);
    ctx.lights.push([...f.P(f.L / 2, 3.5, 0.6), 0.8]);
  }
  const west = STRIP.at(-1);
  const f = face(ctx, west, YARD[0]);
  f.wall(0, EAVE.west - DROP, f.L, top6 - 0.12, COL.render, M.PLASTER);
  coping(f, top6);
  flatRoof(ctx, STRIP, top6);
  // glass roof on a low curb, along the middle of the strip
  const y0 = top6 - DROP;
  const p = (u, d) => {
    const q = f.P(u, 0, -3.55 - d);
    return [q[0], q[2]];
  };
  const [s0, s1, half, eave, ridge] = [9, f.L - 6, 2.2, y0 + 0.55, y0 + 1.85];
  const c = [p(s0, -half), p(s1, -half), p(s1, half), p(s0, half)];
  for (let k = 0; k < 4; k++) {
    const g = face(ctx, c[k], c[(k + 1) % 4]);
    g.wall(0, y0, g.L, eave, COL.grey, M.METAL);
  }
  const lift = (q, v) => at(q, ctx.ground + v);
  const r = [p(s0, 0), p(s1, 0)];
  sheet(ctx, [lift(c[0], eave), lift(c[1], eave), lift(r[1], ridge), lift(r[0], ridge)], 24, 1, { mirror: 0.5, seed: 0.41 });
  sheet(ctx, [lift(c[2], eave), lift(c[3], eave), lift(r[0], ridge), lift(r[1], ridge)], 24, 1, { mirror: 0.5, seed: 0.63 });
  for (const [a, b, m] of [[c[1], c[2], r[1]], [c[3], c[0], r[0]]]) {
    const q = [lift(a, eave), lift(b, eave), lift(m, ridge)];
    ctx.mesh.quad(q[0], q[1], q[2], q[2], [[0, 0], [1, 0], [0.5, 1], [0.5, 1]], [0.5, 0.16, 0], M.GLASS, [0.5, 0.77, 0, 0], f.n);
  }
}

/** What is seen from far away, for both outlines of the map: the measured parts */
function distance(ctx) {
  const add = (r, y1, wall, roof, y0 = 0) => ctx.shells.push({ r, y0, y1, top: y1, wall, roof });
  const stone = COL.stone;
  const store = [[-22.23, 435.25], [-15.24, 443.18], [-13.66, 443.76], [-11.87, 443.18], [-1.07, 436.54], [0.17, 434.25], [0.21, 432.56],
    [-16.64, 373.68], [-18.8, 375.1],
    [-22, 375.5], [-27, 369.5], [-31, 372.5], [-29.5, 374.5], [-30.5, 376], [-38, 380], [-44.5, 372.5], [-39, 364.5], [-33.5, 365.5], [-33.5, 363],
    [-38, 358.5],
    [-38, 346.52], [-49.87, 357.31], [-51.77, 359.07], [-58.04, 354.29], [-76.26, 374.75], [-73.2, 377.96], [-70.5, 378.5], [-65.5, 384.5],
    [-66.5, 387], [-21.5, 434.5]];
  const hall = [[-25.42, 351.4], [-28.7, 338.97], [-34.23, 343.46], [-31.05, 355.53]];
  const north = [[-18.8, 375.1], [-14.67, 372.33], [-21.08, 349.79], [-21.9, 348.82], [-25.42, 351.4], [-31.05, 355.53], [-34.23, 343.46],
    [-38, 346.52], [-38, 358.5], [-33.5, 363], [-33.5, 365.5], [-39, 364.5], [-44.5, 372.5], [-38, 380], [-30.5, 376], [-29.5, 374.5], [-31, 372.5],
    [-27, 369.5], [-22, 375.5]];
  const audeju = [P0, JOINT, [-69.5, 395.5], [-78.5, 403], [-89, 392.5], [-97, 400], [-97.54, 405.35], [-75.82, 427.31], [-53.94, 449.72]];
  const west = [JOINT, P4, YARD[0], [-78.1, 385.01], [-82.13, 380.68], [-93.37, 372.8], [-105.26, 388.51], [-104.32, 389.25], [-108.08, 393.08],
    [-97.54, 405.35],
    [-97, 400], [-89, 392.5], [-78.5, 403], [-69.5, 395.5]];
  add(store, EAVE.store, stone, COL.roof);
  add(north, EAVE.north - 0.3, hex('#cdc1b0'), COL.roof);
  add(hall, 13.4, hex('#5a6a70'), COL.roof);
  add(audeju, EAVE.audeju, COL.render, COL.roof);
  add(west, EAVE.west, COL.render, COL.roof);
  add(STRIP, EAVE.link, COL.render, COL.roof);
  const glassy = hex('#565f68');
  add([...CHAIN, JOINT], TOP, glassy, COL.roof);
  add([...inner([1.3, 1.9, 1.3, 1.3]), JOINT], T, mul(glassy, 0.85), COL.roof, TOP);
}

export function glass(ctx) {
  reseed(0.29);
  const ins = inner([-G, -G, -G, -G]);
  const L = CHAIN.slice(1).map((p, k) => dist(CHAIN[k], p));
  const near = 0.47;
  const grid = range(near, L[1] - near, 6);
  const deep = 0.56;
  side(ctx, 0, [[0.2, deep], [3.75, deep], [7.2, deep], [10.7, deep], [L[0] - near, 0.28, true]], ['street'], ins, { ends: [0, L[0] - 0.02] });
  const street = side(ctx, 1, grid.map((u, k) => [u, k % 6 ? deep : 0.28, true]), ['street'], ins, { ends: [0, L[1]] });
  const corner = side(ctx, 2, [[near, 0.28], [L[2] - 0.26, deep]], ['corner'], ins, { ends: [0.03, L[2]] });
  const s = L[3];
  const toStore = side(ctx, 3, [[0.26, deep], [s / 3, deep], [s * 2 / 3, deep], [s - 0.18, deep]], ['store'], ins);
  groundFloor(ctx, street, toStore, grid);
  top(ctx);
  link(ctx);
  distance(ctx);
}
