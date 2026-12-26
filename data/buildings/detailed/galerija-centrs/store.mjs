// Galerija Centrs, part "store": the pale stone department store of 1938 at the corner of Audēju iela (no. 16) and Vaļņu iela, with its canopy and roof.
// Measured: outline and canopy from the map (the canopy is building part 382661125, the ground floor stands on its inner line), roof height 24.1 m
// from the 3D model of the city (scan of 2022).
// From photographs: a street picture of 2025 from the crossing (the camera position was solved from known corners, then widths and heights were read
// off to about 0.2 m) and street photos of June 2018 (KartaView, frames 361 to 366 of one drive). So: the narrow Audēju front with three glass strips,
// the stepped corner with the upright sign, nine bays of three windows in four rows, carved capitals, frieze and cornice, base band, canopy,
// tubular frame, round shop window, recessed entrance with platform, ramp and railing, the signs of the shops.
// Guessed: the side towards the glass wing (mirrored from the other corner), which shop windows are doors, the pattern inside the capitals,
// the machine rooms on the roof and the foot of the roof sign, of which only three bars show in the picture.
// Names and marks belong to their owners and are shown because they are on the real building; BRANDS=0 leaves them off.
import { BRANDS, CANOPY, COL, DROP, EAVE, Face, M, THICK, face, flatRoof, hex, letters, mul, pane, range, reseed, roofBox, widthOf } from './kit.mjs';
import { gcSign, stroke, uprightSign } from './sign.mjs';

const { atan2, cos, hypot, max, sin } = Math;

const STONE = hex('#d2cfc9');
const TRIM = hex('#dcd9d3');
const LINE = hex('#a5a19b');
const CARVED = hex('#b3a7a2');
const DEEP = hex('#4a3b38');
const RUST = hex('#8b5f4c');
const FROST = hex('#aeb3a4');

const JOINT = [-22.23, 435.25];
const NORTH_END = [-18.8, 375.1];
const CORNER = { p0: [-12.84, 440.22], p1: [-3.62, 434.52], p2: [-4.63, 431.01], p3: [-2.925, 429.96] };
/** Upper walls, left to right as seen from the street: joint, side to the glass wing, step, return, Audēju front, return, step, Vaļņu front */
const WALL = [JOINT, [-21.3, 434.4], [-16.83, 439.22], [-14.88, 438.02], CORNER.p0, CORNER.p1, CORNER.p2, CORNER.p3, NORTH_END];
/** Ground floor on the inner line of the canopy, up to the Audēju front, and its corner points in Vaļņu iela */
const LOW_WEST = [JOINT, [-21.3, 434.4], [-17.5, 438.5], [-17.2, 438.4], [-15.3, 440.6], [-14.8, 441], [-14, 441.2], [-13.2, 441.1]];
const LOW_SOUTH_END = [-3, 434.8];
const LOW_BLOCK = [[-2.4, 433.2], [-3.3, 429.8]];
const LOW_EAST = [[-3, 429.7], NORTH_END];
/** Edge of the canopy: the outline of the map, same direction */
const EDGE = [
  JOINT, [-15.24, 443.18], [-14.44, 443.55], [-13.66, 443.76], [-12.77, 443.69], [-11.87, 443.18], [-1.07, 436.54], [-0.56, 436.07],
  [-0.13, 435.25], [0.17, 434.25], [0.26, 433.26], [0.21, 432.56], [-16.64, 373.68],
];
/** Border with the lower roofs, going on from the north end of the store to the joint */
const INNER_NORTH = [
  [-22, 375.5], [-27, 369.5], [-31, 372.5], [-29.5, 374.5], [-30.5, 376], [-38, 380], [-44.5, 372.5], [-39, 364.5], [-33.5, 365.5],
  [-33.5, 363], [-38, 358.5], [-38, 346.52],
];
const WEST = [[-42.48, 350.15], [-49.87, 357.31], [-51.77, 359.07], [-58.04, 354.29], [-76.26, 374.75], [-73.2, 377.96]];
const INNER_LINK = [[-73.2, 377.96], [-70.5, 378.5], [-65.5, 384.5], [-66.5, 387], [-21.5, 434.5], JOINT];

const BASE = 5.48;
const FIELD = 21.95;
const CAP = [21.55, 22.85];
const SHOP_LOW = 0.28;
const SHOP_TOP = 3.15;
const HEAD_TOP = CANOPY.low + 0.03;
const FOOT = 0.32;
const RECESS = 1.8;
const OUT = 0.15;
const PILASTER = 1.28;
const ROWS = [[7.1, 8.45], [10.65, 12.95], [14.95, 17.3], [19.3, 21.2]];
const CORNICE = [
  [0, 23.36], [0.06, 23.4], [0.06, 23.5], [0.12, 23.54], [0.6, 23.68], [0.62, 23.72], [0.62, 23.96], [0.68, 23.98], [0.68, EAVE.store],
  [-THICK, EAVE.store], [-THICK, EAVE.store - DROP],
];

const add2 = (p, q, s) => [p[0] + q[0] * s, p[1] + q[1] * s];
const unit = (a, b) => {
  const l = hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};

/** Points of a path moved d outwards, with mitred corners */
function offset(path, d) {
  return path.map((p, k) => {
    const u = unit(path[max(0, k - 1)], path[max(1, k)]);
    const w = k + 1 < path.length ? unit(p, path[k + 1]) : u;
    const n = [-u[1] - w[1], u[0] + w[0]];
    const s = d / (n[0] * -w[1] + n[1] * w[0]);
    return [p[0] + n[0] * s, p[1] + n[1] * s];
  });
}

/** Moulding along a path. profile: [out, height] from below to above; colours and materials one for each step or one for all. */
function sweep(ctx, path, profile, col, mat = M.STONE, caps = true) {
  const lines = profile.map(([d]) => offset(path, d));
  const at = (k, i) => [lines[k][i][0], ctx.ground + profile[k][1], lines[k][i][1]];
  const pick = (v, k) => (Array.isArray(v[0]) ? v[k] : v);
  for (let k = 0; k + 1 < profile.length; k++) {
    const c = pick(col, k);
    let u = 0;
    const s = hypot(profile[k + 1][0] - profile[k][0], profile[k + 1][1] - profile[k][1]);
    for (let i = 0; i + 1 < path.length; i++) {
      const l = hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
      ctx.mesh.quad(at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i), [[u, 0], [u + l, 0], [u + l, s], [u, s]], c, mat);
      u += l;
    }
    if (!caps || profile[k + 1][1] <= profile[k][1]) continue;
    for (const i of [0, path.length - 1]) {
      const back = offset(path, -THICK)[i];
      const p = [back[0], ctx.ground + profile[k][1], back[1]];
      const q = [back[0], ctx.ground + profile[k + 1][1], back[1]];
      if (i) ctx.mesh.quad(at(k, i), p, q, at(k + 1, i), null, c, mat);
      else ctx.mesh.quad(p, at(k, i), at(k + 1, i), q, null, c, mat);
    }
  }
}

/** Horizontal surface seen from below */
function ceiling(ctx, ring, y, col, mat) {
  const m = ctx.mesh;
  const v0 = m.v.length;
  const i0 = m.i.length;
  m.polygon([ring], ctx.ground + y, col, mat);
  for (let k = v0; k < m.v.length; k += 14) m.v[k + 4] = -1;
  for (let k = i0; k < m.i.length; k += 3) [m.i[k + 1], m.i[k + 2]] = [m.i[k + 2], m.i[k + 1]];
}

/** One field of the ground floor: granite foot and head, a lit shop window in a dark frame. parts: number of panes. */
function shop(f, u0, u1, parts = 1, ends = 'lr') {
  f.box(u0, 0, u1, SHOP_LOW, -0.1, 0, COL.brown, M.GRANITE, undefined, 't');
  f.wall(u0, SHOP_TOP, u1, HEAD_TOP, COL.brown, M.GRANITE);
  f.quad([u0, SHOP_TOP, -0.1], [u1, SHOP_TOP, -0.1], [u1, SHOP_TOP, 0], [u0, SHOP_TOP, 0], null, COL.brown, M.GRANITE);
  const us = range(u0, u1, parts);
  for (let k = 0; k < parts; k++) pane(f, us[k], SHOP_LOW, us[k + 1], SHOP_TOP, -0.1, 2, 0.35);
  us.forEach((u, k) => {
    const from = k ? u - 0.05 : u;
    const to = k < parts ? u + 0.05 : u;
    if ((k || ends.includes('l')) && (k < parts || ends.includes('r'))) f.box(from, SHOP_LOW, to, SHOP_TOP, -0.1, 0.02, COL.dark, M.METAL, undefined, 'lr');
  });
  f.box(u0, SHOP_LOW, u1, SHOP_LOW + 0.08, -0.1, 0.02, COL.dark, M.METAL, undefined, 't');
  f.box(u0, SHOP_TOP - 0.08, u1, SHOP_TOP, -0.1, 0.02, COL.dark, M.METAL, undefined, 'b');
}

/** Row of glass doors with steel frames between heights v0 and v1 */
function doors(f, u0, u1, v0, v1, n, d = 0, frame = COL.dark) {
  const us = range(u0, u1, n);
  const head = v0 + 2.25;
  for (let k = 0; k < n; k++) {
    pane(f, us[k], v0, us[k + 1], head, d, 2, 0.3);
    pane(f, us[k], head, us[k + 1], v1, d, 2, 0.4);
    const h = us[k] + (us[k + 1] - us[k]) * (k % 2 ? 0.14 : 0.86);
    f.box(h - 0.02, v0 + 0.8, h + 0.02, v0 + 1.4, d + 0.05, d + 0.1, COL.steel, M.METAL, undefined, 'lr');
  }
  for (const u of us) f.box(u - 0.05, v0, u + 0.05, v1, d, d + 0.08, frame, M.METAL, undefined, 'lr');
  f.box(u0, head - 0.05, u1, head + 0.05, d, d + 0.07, frame, M.METAL, undefined, 'tb');
  f.box(u0, v0, u1, v0 + 0.1, d, d + 0.07, frame, M.METAL, undefined, 't');
}

/** Carved capital, 1.5 m wide at the top: a flared bell with two rows of leaves, a scroll at each upper corner and a plate on top */
function capital(f, c, w = PILASTER) {
  const [v0, v1] = CAP;
  const h = v1 - v0;
  const cols = 8;
  const rows = [[0, 0.03, 1], [0.3, 0.1, 1], [0.36, 0.05, 1], [0.62, 0.15, 1.03], [0.7, 0.07, 1.05], [0.9, 0.2, 1.2]];
  const at = (i, j) => {
    const [y, d, s] = rows[j];
    const x = i / cols * 2 - 1;
    const leaf = (i + (j < 2 ? 0 : 1)) % 2 ? 0.05 : -0.02;
    const sag = j === rows.length - 1 ? (x * x - 1) * 0.13 : 0;
    return [c + x * w / 2 * s, v0 + (y + sag) * h, OUT + d + (j ? leaf : 0)];
  };
  for (let j = 0; j + 1 < rows.length; j++) {
    for (let i = 0; i < cols; i++) f.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), null, mul(CARVED, (i + j) % 2 ? 1 : 0.86), M.PLASTER);
    for (const i of [0, cols]) {
      const a = at(i, j);
      const b = at(i, j + 1);
      const flat = p => [p[0], p[1], 0];
      if (i) f.quad(a, flat(a), flat(b), b, null, CARVED, M.PLASTER);
      else f.quad(flat(a), a, b, flat(b), null, CARVED, M.PLASTER);
    }
  }
  for (let i = 0; i < cols; i++) {
    const [a, b] = [at(i, rows.length - 1), at(i + 1, rows.length - 1)];
    f.quad(a, b, [b[0], b[1], 0], [a[0], a[1], 0], null, CARVED, M.PLASTER);
  }
  for (const s of [-1, 1]) {
    const u = c + s * w * 0.5;
    f.box(u - 0.13, v0 + h * 0.62, u + 0.13, v0 + h * 0.86, 0, OUT + 0.27, mul(CARVED, 1.08), M.PLASTER, undefined, 'lrtb');
    f.box(u - 0.06, v0 + h * 0.69, u + 0.06, v0 + h * 0.79, OUT + 0.27, OUT + 0.3, mul(CARVED, 0.7), M.PLASTER, undefined, 'lrtb');
  }
}

/** Flat pilaster with a foot and a capital */
function pilaster(f, u0, u1) {
  f.box(u0, BASE + 0.45, u1, CAP[0], 0, OUT, STONE, M.PLASTER, undefined, 'lr');
  f.box(u0 - 0.04, BASE - 0.05, u1 + 0.04, BASE + 0.45, 0, OUT + 0.05, STONE, M.PLASTER, undefined, 'lrt');
  capital(f, (u0 + u1) / 2, u1 - u0);
}

/** Moulding above the fields between two capitals, and the line of a square meander cut into the frieze */
function frieze(f, fields) {
  for (const [a, b] of fields) f.box(a, FIELD, b, FIELD + 0.12, 0, 0.08, TRIM, M.PLASTER, undefined, 'tb');
  const n = Math.max(1, Math.round(f.L / 1.05));
  const w = f.L / n;
  const line = (u0, v0, u1, v1) => f.box(u0, v0, u1, v1, 0, 0.012, LINE, M.PLASTER, undefined, '');
  for (let k = 0; k < n; k++) {
    const u = k * w;
    line(u + 0.02, 23.18, u + w / 2, 23.215);
    line(u + w / 2, 22.88, u + w / 2 + 0.035, 23.215);
    line(u + w / 2 + 0.035, 22.88, u + w, 22.915);
    if (k + 1 < n) line(u + w, 22.88, u + w + 0.035, 23.215);
  }
}

/** Fields of three windows in four rows between pilasters, starting and ending with a pilaster */
function bays(f, n) {
  const b = (f.L - PILASTER) / n;
  f.wall(0, CANOPY.top - 0.05, f.L, BASE, STONE, M.PLASTER);
  f.wall(0, FIELD, f.L, CORNICE[0][1], STONE, M.PLASTER);
  const fields = [];
  for (let k = 0; k <= n; k++) {
    const u = k * b;
    f.wall(u, BASE, u + PILASTER, FIELD, STONE, M.PLASTER);
    pilaster(f, u, u + PILASTER);
    if (k === n) break;
    const l = u + PILASTER;
    const r = u + b;
    fields.push([l, r]);
    const w = (r - l) / 3;
    for (let i = 0; i < 3; i++) {
      const a = l + i * w;
      let low = BASE;
      ROWS.forEach(([sill, top], j) => {
        const high = j < 3 ? (top + ROWS[j + 1][0]) / 2 : FIELD;
        window(f, a, a + w, low, high, sill, top);
        low = high;
      });
      if (i) f.box(a - 0.17, BASE, a + 0.17, FIELD, 0, 0.07, STONE, M.PLASTER, undefined, 'lr');
    }
    for (const x of [l + 0.09, r - 0.09]) f.box(x - 0.05, BASE, x + 0.05, FIELD, 0, 0.09, TRIM, M.PLASTER, undefined, 'lr');
  }
  frieze(f, fields);
}

/** Single window without bars: hole, reveal, thin dark frame, pale blind behind the glass, metal sill */
function window(f, u0, u1, v0, v1, sill, top) {
  const c = (u0 + u1) / 2;
  const [l, r, d] = [c - 0.61, c + 0.61, -0.2];
  f.wall(u0, v0, l, v1, STONE, M.PLASTER);
  f.wall(r, v0, u1, v1, STONE, M.PLASTER);
  f.wall(l, v0, r, sill, STONE, M.PLASTER);
  f.wall(l, top, r, v1, STONE, M.PLASTER);
  f.quad([l, sill, 0], [l, sill, d], [l, top, d], [l, top, 0], null, STONE, M.PLASTER);
  f.quad([r, sill, d], [r, sill, 0], [r, top, 0], [r, top, d], null, STONE, M.PLASTER);
  f.quad([l, top, d], [r, top, d], [r, top, 0], [l, top, 0], null, STONE, M.PLASTER);
  f.box(l, sill - 0.05, r, sill, d, 0.05, DEEP, M.METAL, undefined, 'tb');
  pane(f, l, sill, r, top, d, 0, 0.35);
  for (const [a, b, x, y] of [[l, sill, l + 0.05, top], [r - 0.05, sill, r, top], [l, top - 0.05, r, top], [l, sill, r, sill + 0.05]]) {
    f.wall(a, b, x, y, DEEP, M.METAL, undefined, d + 0.03);
  }
}

/** Audēju iela: three strips of glass over all floors, two pilasters on each side */
function stripFront(f) {
  const mid = f.L / 2;
  const step = 1.92;
  const w = 1.42;
  const [low, top] = [6.2, 20.95];
  const back = -0.24;
  const edge = step + w / 2;
  f.wall(0, CANOPY.top - 0.05, f.L, low, STONE, M.PLASTER);
  f.wall(0, top, f.L, CORNICE[0][1], STONE, M.PLASTER);
  f.wall(0, low, mid - edge, top, STONE, M.PLASTER);
  f.wall(mid + edge, low, f.L, top, STONE, M.PLASTER);
  for (const s of [-0.5, 0.5]) f.wall(mid + s * step - (step - w) / 2, low, mid + s * step + (step - w) / 2, top, STONE, M.PLASTER);
  for (const [a, b] of [[0.3, 1.55], [1.68, 2.8]]) {
    pilaster(f, a, b);
    pilaster(f, f.L - b, f.L - a);
  }
  frieze(f, [[2.95, f.L - 2.95]]);
  const bands = [[9.35, 9.7], [13.4, 13.75], [18, 18.3]];
  for (const k of [-1, 0, 1]) {
    const [l, r] = [mid + k * step - w / 2, mid + k * step + w / 2];
    f.quad([l, low, 0], [l, low, back], [l, top, back], [l, top, 0], null, STONE, M.PLASTER);
    f.quad([r, low, back], [r, low, 0], [r, top, 0], [r, top, back], null, STONE, M.PLASTER);
    f.quad([l, top, back], [r, top, back], [r, top, 0], [l, top, 0], null, STONE, M.PLASTER);
    f.box(l, low - 0.08, r, low, back, 0.05, DEEP, M.METAL, undefined, 'tb');
    for (const x of [l, r - 0.08]) f.box(x, low, x + 0.08, top, back, back + 0.1, DEEP, M.METAL, undefined, 'lr');
    f.box(l, top - 0.08, r, top, back, back + 0.1, DEEP, M.METAL, undefined, 'b');
    const glass = [low, ...bands.flat(), top];
    for (let j = 0; j < glass.length; j += 2) pane(f, l, glass[j], r, glass[j + 1], back, 0, 0.55);
    for (const [a, b] of bands) f.box(l + 0.08, a, r - 0.08, b, back, back + 0.06, TRIM, M.METAL, undefined, 'tb');
  }
}

/** Side of the front block: two pilasters, in Vaļņu iela the upright sign between them and three air grilles */
function returnSide(f, sign) {
  f.wall(0, CANOPY.top - 0.05, f.L, CORNICE[0][1], STONE, M.PLASTER);
  pilaster(f, 0.12, 1.2);
  pilaster(f, f.L - 1.3, f.L - 0.12);
  frieze(f, [[1.3, f.L - 1.4]]);
  if (!sign) return;
  for (const v of [6.75, 10.85, 15.3]) {
    f.box(0.72, v, 1.08, v + 0.34, OUT, OUT + 0.02, COL.dark, M.METAL, undefined, '');
    for (let k = 0; k < 4; k++) f.box(0.72, v + 0.03 + k * 0.08, 1.08, v + 0.06 + k * 0.08, OUT + 0.02, OUT + 0.05, LINE, M.METAL, undefined, 'tb');
  }
  uprightSign(f, 1.77, 7.4, 0.66, 0.02, 0.17, hex('#e6e5e1'));
}

/** Step between the front block and the long wall */
function stepSide(f, right) {
  f.wall(0, CANOPY.top - 0.05, f.L, CORNICE[0][1], STONE, M.PLASTER);
  if (right) pilaster(f, f.L - 1.4, f.L - 0.12);
  else pilaster(f, 0.12, 1.4);
  frieze(f, []);
}

/** Entrance recess, platform with a step, ramp and railing. f is the ground floor line in Audēju iela, u0..u1 the opening. */
function entrance(ctx, f, u0, u1) {
  const p = (u, d) => {
    const q = f.P(u, 0, d);
    return [q[0], q[2]];
  };
  const sideL = face(ctx, p(u0, 0), p(u0, -RECESS));
  const sideR = face(ctx, p(u1, -RECESS), p(u1, 0));
  const back = face(ctx, p(u0, -RECESS), p(u1, -RECESS));
  for (const s of [sideL, sideR]) s.wall(0, FOOT, s.L, HEAD_TOP, COL.brown, M.GRANITE);
  back.wall(0, SHOP_TOP, back.L, HEAD_TOP, COL.brown, M.GRANITE);
  back.wall(0, FOOT, 0.2, SHOP_TOP, COL.brown, M.GRANITE);
  doors(back, 0.2, back.L, FOOT, SHOP_TOP, 4, 0, COL.steel);
  const light = hex('#b5b2aa');
  const turn = 9.7;
  const end = 12.6;
  f.quad([u0, FOOT, 0], [u1, FOOT, 0], [u1, FOOT, -RECESS], [u0, FOOT, -RECESS], null, light, M.STONE);
  f.box(u0 - 0.8, 0, turn, FOOT, 0, 1.5, light, M.STONE, undefined, 'lrt');
  f.box(u0 - 1.15, 0, turn, FOOT / 2, 0, 1.85, light, M.STONE, undefined, 'lrt');
  // ramp from the platform down to the pavement on the right, in front of the round shop window
  f.quad([turn, FOOT, 1.5], [end, 0.02, 1.5], [end, 0.02, 0.5], [turn, FOOT, 0.5], null, mul(light, 0.92), M.STONE);
  f.quad([turn, 0, 1.5], [end, 0, 1.5], [end, 0.02, 1.5], [turn, FOOT, 1.5], null, light, M.STONE);
  f.quad([end, 0, 0.5], [turn, 0, 0.5], [turn, FOOT, 0.5], [end, 0.02, 0.5], null, light, M.STONE);
  const foot = u => FOOT * max(0, end - u) / (end - turn);
  const rail = 1.42;
  for (const u of range(turn + 0.05, end - 0.1, 3)) ctx.mesh.tube(f.P(u, foot(u), rail), f.P(u, foot(u) + 1, rail), 0.03, 0.03, 6, COL.steel, M.METAL);
  for (const h of [0.25, 0.5, 0.78, 1]) {
    ctx.mesh.tube(f.P(turn, foot(turn) + h, rail), f.P(end + 0.1, foot(end) + h, rail), 0.022, 0.022, 6, COL.steel, M.METAL);
  }
  const m = f.P((u0 + u1) / 2, 3.4, -RECESS / 2);
  ctx.lights.push([m[0], m[1], m[2], 0.8]);
}

/** Round corner between two directions: points of an arc of radius r that touches both lines */
function arc(corner, before, after, r, n) {
  const turn = atan2(before[0] * after[1] - before[1] * after[0], before[0] * after[0] + before[1] * after[1]);
  const t = r * Math.tan(Math.abs(turn) / 2);
  const start = add2(corner, before, -t);
  const c = add2(start, [-before[1], before[0]], -r);
  return range(0, 1, n).map(k => {
    const a = atan2(start[1] - c[1], start[0] - c[0]) + turn * k;
    return [c[0] + cos(a) * r, c[1] + sin(a) * r];
  });
}

/** A wall that bends along a line of points, with the quad() of a Face: for letters on the round shop window */
function bent(ctx, path) {
  const faces = [];
  let u = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const f = face(ctx, path[i], path[i + 1]);
    faces.push([u, f]);
    u += f.L;
  }
  const at = ([x, y, d]) => {
    const [from, f] = faces.findLast(([a]) => a <= x) ?? faces[0];
    return f.P(x - from, y, d);
  };
  return { L: u, quad: (a, b, c, d, uv, col, mat, e) => ctx.mesh.quad(at(a), at(b), at(c), at(d), uv || [a, b, c, d].map(p => [p[0], p[1]]), col, mat, e) };
}

/** Lower-case letters of the fitness club: width and strokes in units of the height of an x */
const SMALL = {
  m: [1.2, [[0, 0, 0, 1], [0, 0.75, 0.25, 1, 0.5, 0.95, 0.6, 0.7, 0.6, 0], [0.6, 0.75, 0.85, 1, 1.1, 0.95, 1.2, 0.7, 1.2, 0]]],
  y: [0.7, [[0, 1, 0.35, 0.1], [0.7, 1, 0.3, -0.4, 0, -0.45]]],
  f: [0.5, [[0.2, 0, 0.2, 1.3, 0.35, 1.5, 0.55, 1.5], [0, 0.95, 0.5, 0.95]]],
  i: [0.05, [[0.02, 0, 0.02, 1], [0.02, 1.3, 0.02, 1.45]]],
  t: [0.5, [[0.2, 1.4, 0.2, 0.15, 0.35, 0, 0.5, 0], [0, 0.95, 0.5, 0.95]]],
  n: [0.65, [[0, 0, 0, 1], [0, 0.75, 0.25, 1, 0.5, 0.95, 0.65, 0.7, 0.65, 0]]],
  e: [0.7, [[0, 0.52, 0.7, 0.52, 0.65, 0.85, 0.35, 1, 0.1, 0.85, 0, 0.5, 0.1, 0.12, 0.35, 0, 0.65, 0.1]]],
  s: [0.55, [[0.55, 0.9, 0.3, 1, 0.05, 0.85, 0.08, 0.6, 0.5, 0.4, 0.52, 0.15, 0.28, 0, 0, 0.1]]],
};

function small(f, text, u, v, h, d, col) {
  for (const ch of text) {
    const [w, lines] = SMALL[ch];
    for (const p of lines) stroke(f, p.map((q, k) => (k % 2 ? v : u) + q * h), 0.17 * h, d, d + 0.01, col);
    u += (w + 0.24) * h;
  }
  return u;
}

/** Board that hangs under the canopy square to the wall, lettered on both sides */
function blade(ctx, long, u, draw) {
  if (!BRANDS) return;
  const p = d => {
    const q = long.P(u, 0, d);
    return [q[0], q[2]];
  };
  const t = 0.12;
  const f = face(ctx, p(0.25), p(1.75));
  const o = new Face(ctx.mesh, [f.P(f.L, 0, -t)[0], f.P(f.L, 0, -t)[2]], [f.P(0, 0, -t)[0], f.P(0, 0, -t)[2]], ctx.ground);
  const [v0, v1] = [3.12, 3.62];
  f.box(0, v0, f.L, v1, -t, 0, COL.dark, M.METAL, undefined, 'lrtb');
  o.wall(0, v0, o.L, v1, COL.dark, M.METAL);
  for (const x of [0.3, f.L - 0.3]) ctx.mesh.tube(f.P(x, v1, -t / 2), f.P(x, CANOPY.low, -t / 2), 0.02, 0.02, 5, COL.dark, M.METAL);
  for (const s of [f, o]) draw(s);
}

/** Ground floor under the canopy. Returns its line in plan for the ceiling. */
function groundFloor(ctx) {
  const seg = (a, b) => face(ctx, a, b);
  const granite = (f, u0, u1) => f.wall(u0, 0, u1, HEAD_TOP, COL.brown, M.GRANITE);
  const south = seg(LOW_WEST.at(-1), LOW_SOUTH_END);
  const at = (u, d = 0) => {
    const q = south.P(u, 0, d);
    return [q[0], q[2]];
  };
  const open = [3.85, 9.12];
  const glass = 10.1;
  // west: two shop windows, the second one runs round the corner
  const [joint, side, nib] = [0, 1, 2].map(i => seg(LOW_WEST[i], LOW_WEST[i + 1]));
  granite(joint, 0, joint.L);
  granite(side, 0, 0.5);
  shop(side, 0.5, side.L - 0.3, 3);
  granite(side, side.L - 0.3, side.L);
  granite(nib, 0, nib.L);
  for (let i = 3; i + 1 < LOW_WEST.length; i++) {
    const f = seg(LOW_WEST[i], LOW_WEST[i + 1]);
    shop(f, 0, f.L, i === 3 ? 2 : 1, i === 3 ? 'l' : '');
  }
  shop(south, 0, 3.2, 2, 'r');
  granite(south, 3.2, open[0]);
  entrance(ctx, south, open[0], open[1]);
  granite(south, open[1], glass);
  // the round shop window
  const s = [south.ux[0], south.ux[2]];
  const e = unit(LOW_BLOCK[0], LOW_BLOCK[1]);
  const o = at(0);
  const k = ((LOW_BLOCK[0][0] - o[0]) * e[1] - (LOW_BLOCK[0][1] - o[1]) * e[0]) / (s[0] * e[1] - s[1] * e[0]);
  const bend = arc(at(k), s, e, 1.9, 8);
  const flat = seg(at(glass), bend[0]);
  shop(flat, 0, flat.L, 1);
  for (let i = 0; i + 1 < bend.length; i++) {
    const f = seg(bend[i], bend[i + 1]);
    shop(f, 0, f.L, 1, i === 7 ? 'r' : '');
  }
  const block = seg(bend.at(-1), LOW_BLOCK[1]);
  shop(block, 0, block.L - 0.55, 2);
  granite(block, block.L - 0.55, block.L);
  const step = seg(LOW_BLOCK[1], LOW_EAST[0]);
  granite(step, 0, step.L);
  // Vaļņu iela: one wide window under each bay of the upper floors
  const long = seg(LOW_EAST[0], LOW_EAST[1]);
  const n = 9;
  const b = (long.L - PILASTER) / n;
  for (let i = 0; i < n; i++) {
    const u = i * b;
    const [l, r] = [u + 1.1, u + 5.62];
    granite(long, u, l);
    granite(long, r, u + b);
    if (![2, 4, 7].includes(i)) {
      shop(long, l, r, 3);
      continue;
    }
    const w = (r - l) / 3;
    shop(long, l, l + w, 1);
    shop(long, r - w, r, 1);
    doors(long, l + w, r - w, 0, SHOP_TOP, 2, -0.1);
    granite2(long, l + w, r - w);
  }
  granite(long, n * b, long.L);
  // short return that closes the gap to the shop wall of the arcade next door
  const next = seg(NORTH_END, [-18.58, 374.952]);
  granite(next, 0, next.L);
  signs(ctx, south, long, [at(glass), ...bend, LOW_BLOCK[1]], b);
  return [...LOW_WEST, at(open[0]), at(open[0], -RECESS), at(open[1], -RECESS), at(open[1]), at(glass), ...bend, LOW_BLOCK[1], ...LOW_EAST];
}

/** Granite above a door that stands 0.1 back */
function granite2(f, u0, u1) {
  f.wall(u0, SHOP_TOP, u1, HEAD_TOP, COL.brown, M.GRANITE);
  f.quad([u0, SHOP_TOP, -0.1], [u1, SHOP_TOP, -0.1], [u1, SHOP_TOP, 0], [u0, SHOP_TOP, 0], null, COL.brown, M.GRANITE);
}

function signs(ctx, south, long, round, b) {
  // house number 16 on the pier beside the entrance
  south.box(9.5, 2.75, 9.8, 3.12, 0, 0.03, COL.dark, M.METAL);
  stroke(south, [9.56, 2.97, 9.6, 3.02, 9.6, 2.84], 0.025, 0.03, 0.045, COL.white);
  stroke(south, [9.74, 3.02, 9.67, 2.95, 9.67, 2.84, 9.74, 2.84, 9.74, 2.92, 9.67, 2.92], 0.025, 0.03, 0.045, COL.white);
  if (!BRANDS) return;
  const curve = bent(ctx, round);
  const w = widthOf('DOUGLAS', 0.32);
  letters(curve, 'DOUGLAS', curve.L * 0.44 - w / 2, 2.45, 0.32, 0.03, 0.045, hex('#3aa57c'), { wt: 0.09 });
  blade(ctx, long, 0.2, f => {
    const wide = small({ quad: () => {} }, 'myfitness', 0, 0, 0.17, 0, COL.white);
    small(f, 'myfitness', (f.L - wide) / 2, 3.27, 0.17, 0.012, COL.white);
  });
  const board = (u, text) => blade(ctx, long, u, f => letters(f, text, (f.L - widthOf(text, 0.2)) / 2, 3.27, 0.2, 0.01, 0.025, COL.white, { wt: 0.15 }));
  board(2 * b - 0.15, 'DROGAS');
  board(3 * b - 0.3, 'PANDORA');
}

function canopy(ctx, inner) {
  const { low, top } = CANOPY;
  const c = COL.canopy;
  const profile = [
    [0, low], [0, low + 0.14], [-0.05, low + 0.17], [-0.05, top - 0.06], [0.05, top - 0.05], [0.05, top], [-0.25, top + 0.02], [-0.25, top - 0.02],
  ];
  sweep(ctx, EDGE, profile, [c, c, mul(c, 0.6), c, c, COL.copper, c], M.METAL, false);
  ctx.mesh.polygon([[...EDGE, ...WALL.slice(1).reverse()]], ctx.ground + top - 0.01, mul(COL.roof, 0.9), M.ROOF_METAL);
  ceiling(ctx, [...EDGE, ...inner.slice(1).reverse()], low, FROST, M.PLASTER);
  // upright ribs of the edge, and the dark bars between the frosted panels of the ceiling
  for (let i = 0; i + 1 < EDGE.length; i++) {
    const f = face(ctx, EDGE[i], EDGE[i + 1]);
    const n = Math.max(1, Math.round(f.L / 0.3));
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) * f.L / n;
      f.box(u - 0.07, low + 0.17, u + 0.07, top - 0.06, -0.05, 0.02, c, M.METAL, undefined, 'lr');
    }
  }
  const under = (f, u0, u1, d0, d1, y, col, mat) => f.quad([u0, y, d0], [u1, y, d0], [u1, y, d1], [u0, y, d1], null, col, mat);
  for (const [i, j, step] of [[0, 1, 1.05], [5, 6, 1.05], [11, 12, 1.05]]) {
    const f = face(ctx, EDGE[i], EDGE[j]);
    for (let u = i ? step / 2 : 2.6; u < f.L; u += step) under(f, u - 0.035, u + 0.035, -2.2, -0.15, low - 0.012, DEEP, M.METAL);
    for (const d of [-0.12, -0.85, -1.55]) under(f, i ? 0 : 2, f.L, d - 0.035, d + 0.035, low - 0.02, DEEP, M.METAL);
    for (let u = 3; u < f.L; u += i === 11 ? 9.5 : 3.5) {
      under(f, u - 0.14, u + 0.14, -1.35, -1.05, low - 0.035, COL.white, M.LAMP);
      const p = f.P(u, low - 0.15, -1.2);
      ctx.lights.push([p[0], p[1], p[2], 0.35]);
    }
  }
}

/** Frame of rusty tubes on the canopy in Audēju iela, once made for a banner, with small floodlights */
function tubes(ctx) {
  const f = face(ctx, EDGE[5], EDGE[6]);
  const [low, high, d] = [CANOPY.top + 0.1, CANOPY.top + 1.6, -0.3];
  const [u0, u1] = [-0.6, f.L + 0.05];
  const tube = (a, b, r = 0.03) => ctx.mesh.tube(f.P(...a), f.P(...b), r, r, 5, RUST, M.METAL);
  tube([u0, low, d], [u1, low, d]);
  tube([u0, high, d], [u1, high, d]);
  range(u0, u1, 10).forEach((u, k) => {
    tube([u, CANOPY.top, d], [u, high, d], 0.025);
    if (k % 3 === 1 || k === 10) tube([u, high, d], [u, CANOPY.top + 0.05, d - 1.7], 0.02);
    if (k % 2 === 0) return;
    tube([u, high, d], [u, high + 0.3, d + 0.45], 0.012);
    const p = f.P(u - 0.1, high + 0.28, d + 0.45);
    ctx.mesh.box(p, [0.2, 0.09, 0.16], COL.grey, M.METAL);
  });
}

function upperWalls(ctx) {
  const f = WALL.slice(0, -1).map((a, i) => face(ctx, a, WALL[i + 1]));
  f[0].wall(0, CANOPY.top - 0.05, f[0].L, CORNICE[0][1], STONE, M.PLASTER);
  bays(f[1], 1);
  stepSide(f[2], false);
  returnSide(f[3], false);
  stripFront(f[4]);
  returnSide(f[5], true);
  stepSide(f[6], true);
  bays(f[7], 9);
  const band = [[0.05, CANOPY.top - 0.03], [0.05, 4.78], [0.12, 4.84], [0.12, 5], [0.24, 5.06], [0.24, BASE - 0.1], [0.2, BASE - 0.04], [0, BASE]];
  sweep(ctx, WALL, band, hex('#c4beb8'), M.PLASTER, false);
  const col = CORNICE.slice(1).map((_, k) => (k < 6 ? TRIM : COL.frame));
  sweep(ctx, [...WALL, INNER_NORTH[0]], CORNICE, col, M.PLASTER);
  return f[4];
}

/** The coping of the kit with mitred corners */
function copingAlong(ctx, path, eave) {
  const profile = [[0, eave - 0.12], [0.08, eave - 0.12], [0.08, eave], [-THICK, eave], [-THICK, eave - DROP]];
  sweep(ctx, path, profile, COL.steel, M.METAL, false);
}

/** Walls of the higher roof above the lower one next to it */
function stepWalls(ctx, path, low) {
  for (let i = 0; i + 1 < path.length; i++) {
    const f = face(ctx, path[i], path[i + 1]);
    f.wall(0, low - DROP, f.L, EAVE.store - 0.12, COL.render, M.PLASTER);
  }
  copingAlong(ctx, path, EAVE.store);
}

function roofs(ctx, south, ring) {
  flatRoof(ctx, ring, EAVE.store);
  // the end of the store above the roof of the cream house, up to the cornice
  const end = face(ctx, NORTH_END, INNER_NORTH[0]);
  end.wall(0, 18, end.L, CORNICE[0][1], COL.render, M.PLASTER);
  stepWalls(ctx, INNER_NORTH, EAVE.north);
  stepWalls(ctx, INNER_LINK, EAVE.link);
  const deck = EAVE.store - DROP;
  const e = unit(LOW_EAST[0], LOW_EAST[1]);
  roofBox(ctx, [-22, 408], e, 12, 6, deck, 2.6, COL.render, M.PLASTER);
  roofBox(ctx, [-30, 392], e, 5, 3, deck, 1.6);
  roofBox(ctx, [-45, 386], e, 7, 3, deck, 1.8);
  if (!BRANDS) return;
  gcSign(south, 5.1, 25, 0.75, -0.95, -0.83, COL.white);
  for (const u of [4.75, 5.45]) ctx.mesh.tube(south.P(u, deck, -1), south.P(u, 27.4, -1), 0.03, 0.03, 5, COL.frame, M.METAL);
}

export function store(ctx) {
  reseed(0.61);
  const south = upperWalls(ctx);
  canopy(ctx, groundFloor(ctx));
  tubes(ctx);
  const ring = [...WALL, ...INNER_NORTH, ...WEST, ...INNER_LINK.slice(1, -1)];
  roofs(ctx, south, ring);
  ctx.shells.push({ r: ring, y0: 0, y1: EAVE.store, top: EAVE.store, wall: mul(STONE, 0.8), roof: COL.roof });
}
