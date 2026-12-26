// Galerija Centrs, part "passage": the newer grey wing in Rīdzenes iela, Teātra iela and Kalēju iela, with the glass corner and the glass entrance.
// Measured: outline from the map; roof edges 24.1, 21.9, 21.7, 21.6 and 18.4 m from the 3D model of the city (scan of 2022).
// From visitors' street panoramas of July 2018 (ids in data/photo-credits.json): the glass entrance with canopy and "GC SHOPPING SINCE 1938", the dark
// blue-grey wall beside it, the grey walls with tall slots above a glazed ground floor between granite pillars, the glass box over the corner of
// Teātra iela and Kalēju iela with its column and doors, the upright letters "GALERIJA CENTRS", banners and flag, the change to a blue-grey front with
// narrow windows further down Kalēju iela. Sizes there are read from the pictures against the known lengths of the walls.
// Guessed: the exact places of the slots away from the corners, the windows of the blue-grey front (seen only at a sharp angle), the glazed top floor
// between 18.4 and 21.9 m (the city model has the height, the pictures show a glazed strip above the wall), the plant on the roof.
// No picture shows the walls to Riharda Vāgnera iela and the party wall over Teātra iela 3: they are plain.
// Left out: the restaurant terrace with its awning in Rīdzenes iela and the names of the tenants, which change.
// The names and the mark with three bars belong to their owner and are shown because they are on the real building; BRANDS=0 leaves them off.
import { COL, DROP, EAVE, M, coping, curtain, face, flatRoof, hex, mul, pane, plinth, range, reseed, roofBox, stepWall } from './kit.mjs';
import { bars, gcSign, lengthOf, stroke, uprightSign, write } from './sign.mjs';

const { hypot } = Math;

const HUE = {
  wall: COL.render,
  panel: COL.grey,
  blue: hex('#8791a0'),
  far: hex('#b4bcc4'),
  pillar: hex('#9b9c98'),
  base: hex('#8b8c89'),
  fascia: hex('#4a4846'),
  louvre: hex('#4d5a59'),
  soffit: hex('#c9cccb'),
  bar: hex('#c3d0d0'),
  door: hex('#a9a8a2'),
  column: hex('#7f9490'),
  banner: hex('#1f3a78'),
  flag: hex('#7a2030'),
};

/** Glazed ground floor: the glass stands BACK behind the pillars; the metal edge above it runs from FASCIA[0] to FASCIA[1] and stands OUT */
const BACK = 0.35;
const FASCIA = [4.6, 5.05];
const OUT = 0.3;

/** Wall to Riharda Vāgnera iela: corners and the roof edge between them; the first is the low hall behind the glass front of north.mjs */
const NORTH = [[-28.7, 338.97], [-34.23, 343.46], [-38, 346.52], [-42.48, 350.15]];
const HALL = 13.6;
const YARD = [-51.77, 359.07];
const PARTY = [-58.04, 354.29];
const BLUE = [-76.26, 374.75];
const DOOR_LEFT = [-71.99, 379.23];
const DOOR_RIGHT = [-78.1, 385.01];
const BEND = [-82.13, 380.68];
const CORNER = [-93.37, 372.8];
const TEATRA_END = [-105.26, 388.51];
const BOX_NORTH = [-104.32, 389.25];
const BOX_TIP = [-108.08, 393.08];
const BOX_SOUTH = [-103.9, 397.21];
const KALEJU = [[-104.87, 398.19], [-90.75, 411.98], [-75.82, 427.31], [-63.96, 439.03], [-53.94, 449.72], [-49.53, 457.14]];
/** Where the roof goes up from 18.4 to 21.9 m, metres along the first wall in Kalēju iela */
const RISE = 10.25;

const STEP = [[-27.9, 441.11], [-69.5, 395.5], [-78.5, 403], [-89, 392.5], [-97, 400], [-97.54, 405.35]];
const WEST_ROOF = [
  STEP[0], [-26.52, 440.08], [-27, 439.57], DOOR_RIGHT, BEND, CORNER, TEATRA_END, BOX_NORTH, BOX_TIP, BOX_SOUTH, KALEJU[0], ...STEP.slice(1).reverse(),
];
const HIGH_ROOF = [KALEJU[5], ...STEP, ...KALEJU.slice(1, 5)];

/** Wall u0..u1, v0..v1 with openings [left, right, low, high, panes across, panes up], glass dp behind the wall */
function punched(f, u0, u1, v0, v1, holes, col, { dp = 0.28, frame = COL.dark, kind = 0, mirror = 0.3 } = {}) {
  const us = [...new Set([u0, u1, ...holes.flatMap(h => [h[0], h[1]])])].sort((a, b) => a - b);
  const seen = mul(col, 0.8);
  for (let k = 0; k + 1 < us.length; k++) {
    const mid = (us[k] + us[k + 1]) / 2;
    let v = v0;
    for (const h of holes.filter(q => q[0] < mid && q[1] > mid).sort((a, b) => a[2] - b[2])) {
      f.wall(us[k], v, us[k + 1], h[2], col, M.PLASTER);
      v = h[3];
    }
    f.wall(us[k], v, us[k + 1], v1, col, M.PLASTER);
  }
  for (const [a, b, s, t, nu = 1, nv = 1] of holes) {
    f.quad([a, s, 0], [a, s, -dp], [a, t, -dp], [a, t, 0], null, seen, M.PLASTER);
    f.quad([b, s, -dp], [b, s, 0], [b, t, 0], [b, t, -dp], null, seen, M.PLASTER);
    f.quad([a, t, -dp], [b, t, -dp], [b, t, 0], [a, t, 0], null, seen, M.PLASTER);
    f.quad([a, s, 0], [b, s, 0], [b, s, -dp], [a, s, -dp], null, seen, M.PLASTER);
    curtain(f, range(a + 0.03, b - 0.03, nu), range(s + 0.03, t - 0.03, nv), { d: -dp, col: frame, kind: () => kind, mirror });
  }
}

/** Slots in two tiers: [left edge, shift of the upper one, width] */
const slots = list => list.flatMap(([u, shift = 0, w = 0.62]) => [
  [u, u + w, 5.9, 10.9, 1, 2],
  [u + shift, u + shift + w, 11.7, 16.7, 1, 2],
]);

/** Metal edge over the ground floor, with the underside back to the glass */
function fascia(f, u0 = 0, u1 = f.L, col = HUE.fascia) {
  f.box(u0, FASCIA[0], u1, FASCIA[1], -BACK, OUT, col, M.METAL);
  f.box(u0, FASCIA[1] - 0.1, u1, FASCIA[1] - 0.03, OUT, OUT + 0.05, COL.steel, M.METAL);
}

/** Glass doors in steel frames, a light above; n leaves between u0 and u1 */
function doors(f, u0, u1, n, h, top, d) {
  const w = (u1 - u0) / n;
  for (let k = 0; k < n; k++) {
    const a = u0 + k * w;
    pane(f, a, 0.02, a + w, h, d, 2, 0.2);
    f.box(a, 0, a + 0.09, h, d, d + 0.09, HUE.door, M.METAL, undefined, 'lr');
    f.box(a + w - 0.09, 0, a + w, h, d, d + 0.09, HUE.door, M.METAL, undefined, 'lr');
    f.box(a + 0.09, 0, a + w - 0.09, 0.2, d, d + 0.08, HUE.door, M.METAL, undefined, 't');
    const grip = a + (k % 2 ? 0.2 : w - 0.2);
    f.box(grip - 0.02, 0.9, grip + 0.02, 2.1, d + 0.12, d + 0.16, COL.steel, M.METAL, undefined, 'lrt');
  }
  f.box(u0, h, u1, h + 0.14, d, d + 0.12, HUE.door, M.METAL, undefined, 'tb');
  if (top < h + 0.3) return;
  curtain(f, range(u0 + 0.03, u1 - 0.03, n > 4 ? n / 2 : 1), [h + 0.17, top - 0.03], { d, col: HUE.fascia, kind: () => 2, mirror: 0.4 });
}

/** Glazed ground floor between granite pillars [left, right]; base is the height of the stone below the glass */
function shops(f, u0, u1, pillars, base, { door = [] } = {}) {
  const top = FASCIA[0];
  const ends = [u0, ...pillars.flat(), u1];
  for (const [a, b] of pillars) f.box(a, 0, b, top, -BACK, 0, HUE.pillar, M.GRANITE, undefined, 'lr');
  for (let k = 0; k < ends.length; k += 2) {
    const a = ends[k];
    const b = ends[k + 1];
    if (b - a < 0.1) continue;
    if (door.includes(k / 2)) {
      doors(f, a, b, 2, 2.9, top, -BACK);
      continue;
    }
    f.box(a, 0, b, base, -BACK, -0.06, HUE.base, M.GRANITE, undefined, 't');
    const us = range(a + 0.03, b - 0.03, b - a > 1.7 ? 2 : 1);
    curtain(f, us, [base + 0.03, 3.55, top - 0.02], { d: -BACK, col: HUE.fascia, kind: () => 2, mirror: 0.25 });
  }
}

/** The two faces of a thin upright board that stands out of the wall at u, from d0 to d1 */
function board(ctx, f, u, d0, d1) {
  const at = d => {
    const p = f.P(u, 0, d);
    return [p[0], p[2]];
  };
  return [face(ctx, at(d0), at(d1)), face(ctx, at(d1), at(d0))];
}

/** Blue banner with white scrollwork between two arms */
function banner(ctx, f, u, low = 6.1, high = 10.2) {
  const far = 1.15;
  for (const s of board(ctx, f, u, 0.3, far)) {
    const w = s.L;
    s.wall(0, low + 0.8, w, high, HUE.banner, M.METAL, undefined, 0.005);
    s.wall(0, low, w, low + 0.8, COL.white, M.METAL, undefined, 0.005);
    const n = 6;
    const step = (high - low - 0.9) / n;
    for (let k = 0; k < n; k++) {
      const v = low + 0.85 + k * step;
      stroke(s, [w * 0.12, v, w * 0.5, v + step / 2, w * 0.12, v + step], 0.06, 0.005, 0.02, COL.white);
      stroke(s, [w * 0.88, v, w * 0.5, v + step / 2, w * 0.88, v + step], 0.06, 0.005, 0.03, COL.white);
    }
    bars(s, w / 2, low + 0.18, 0.26, 0.05, 0.45, 0.005, 0.02, HUE.fascia);
  }
  for (const v of [low, high]) f.box(u - 0.03, v - 0.03, u + 0.03, v + 0.03, 0, far + 0.05, HUE.fascia, M.METAL);
}

/** Flag of Latvia on a leaning pole */
function flag(ctx, f, u) {
  ctx.mesh.tube(f.P(u, 9.2, 0), f.P(u, 11.6, 1.9), 0.03, 0.025, 6, COL.white, M.METAL);
  board(ctx, f, u, 0, 1).forEach((s, back) => {
    const point = (t, drop) => [back ? 0.25 - 1.1 * t : 0.75 + 1.1 * t, 10.15 + 1.39 * t - drop, 0.005];
    for (const [p, q, col] of [[0, 0.4, HUE.flag], [0.4, 0.6, COL.white], [0.6, 1, HUE.flag]]) {
      const c = back ? [point(q, 2.1), point(p, 2.3), point(p, 0), point(q, 0)] : [point(p, 2.3), point(q, 2.1), point(q, 0), point(p, 0)];
      s.quad(...c, null, col, M.PLASTER);
    }
  });
}

/** n + 1 pillars of width w, evenly from u0 to u1 */
const even = (u0, u1, n, w) => range(u0, u1, n).map(u => [u - w / 2, u + w / 2]);

/** Grey walls round the corner of Rīdzenes iela and Teātra iela, roof edge 18.4 m */
function greyWalls(ctx) {
  const top = EAVE.west - 0.12;
  const side = face(ctx, DOOR_RIGHT, BEND);
  punched(side, 0, side.L, FASCIA[1], top, slots([[1.5], [2.7], [4.6]]), HUE.wall);
  shops(side, 0, side.L, [[0, 0.8], [3.1, 3.9]], 0.6);

  const lane = face(ctx, BEND, CORNER);
  const plain = lane.L - 2.9;
  punched(lane, 0, plain, FASCIA[1], top, slots([[0.9, 0.25], [2, 0.25], [4.2, 0.25], [5.3, 0.25], [8.6, 0.5, 0.8]]), HUE.wall);
  lane.wall(plain, FASCIA[1], lane.L - 0.5, top, HUE.panel, M.PLASTER);
  lane.wall(lane.L - 0.5, FASCIA[1], lane.L, top, HUE.wall, M.PLASTER);
  shops(lane, 0, lane.L, [[0.2, 1], [4.4, 5.2], [8.6, 9.4]], 0.75);
  uprightSign(lane, lane.L - 1.7, 6, 0.9, 0, 0.09, COL.white);

  const street = face(ctx, CORNER, TEATRA_END);
  punched(street, 0, street.L, FASCIA[1], top, slots([[3.2], [5.6], [6.7], [9.3], [10.4], [11.5], [14.2], [15.3]]), HUE.wall);
  shops(street, 0, street.L, [[1.2, 2.2], ...even(4.9, 16.3, 4, 0.8), [18.4, street.L]], 0.75);
  banner(ctx, street, 1.5);
  banner(ctx, street, 17.6);

  for (const f of [side, lane, street]) {
    f.box(0, 11.29, f.L, 11.33, 0, 0.015, mul(HUE.wall, 0.8), M.PLASTER, undefined, 'tb');
    coping(f, EAVE.west);
  }
  fascia(side);
  fascia(lane);
  fascia(street, -OUT);
  for (const [f, u] of [[lane, 6.9], [street, 4.3], [street, 13]]) f.box(u, 5.4, u + 0.4, 5.56, 0, 0.55, COL.steel, M.METAL);
}

/** Glass box over the corner of Teātra iela and Kalēju iela, on one column; under it the doors stand back */
function glassCorner(ctx) {
  const y = ctx.ground;
  const top = EAVE.west;
  const rows = range(FASCIA[1] + 0.05, top - 0.15, 4);
  for (const [a, b] of [[TEATRA_END, BOX_NORTH], [BOX_SOUTH, KALEJU[0]]]) {
    const f = face(ctx, a, b);
    f.wall(0, FASCIA[0], f.L, top - 0.12, HUE.wall, M.PLASTER);
    f.wall(0, 0, f.L, FASCIA[0], HUE.pillar, M.GRANITE);
    coping(f, top);
  }
  for (const [a, b, n] of [[BOX_NORTH, BOX_TIP, 2], [BOX_TIP, BOX_SOUTH, 3]]) {
    const f = face(ctx, a, b);
    const us = range(0.04, f.L - 0.04, n);
    curtain(f, us, rows, { d: 0, col: HUE.bar, t: 0.09, out: 0.1, hor: 0.07, mirror: 0.75 });
    for (const u of us.slice(1, -1)) {
      for (const v of rows.slice(1, -1)) f.box(u - 0.16, v - 0.05, u + 0.16, v + 0.05, 0.1, 0.17, COL.steel, M.METAL);
    }
    coping(f, top);
    f.box(0, FASCIA[0], f.L, FASCIA[1], -0.05, 0.45, HUE.louvre, M.METAL);
    for (let k = 0; k < 3; k++) {
      const v = FASCIA[0] + 0.08 + k * 0.13;
      f.box(0, v, f.L, v + 0.05, 0.45, 0.5, COL.steel, M.METAL);
    }
    if (n === 3) gcSign(f, f.L / 2, 5.55, 1.15, 0.12, 0.24, COL.white);
  }
  ctx.mesh.lathe([-106.7, y, 393.1], [[0.36, 0], [0.36, 0.06], [0.29, 0.08], [0.29, FASCIA[0]]], 16, HUE.column, M.METAL);

  const front = face(ctx, BOX_NORTH, BOX_SOUTH);
  const low = FASCIA[0] - 0.01;
  const tip = [BOX_TIP[0], y + low, BOX_TIP[1]];
  const ceiling = [front.P(0, low, 0), front.P(front.L, low, 0), tip, tip];
  const behind = [front.P(0, low, -BACK), front.P(front.L, low, -BACK), front.P(front.L, low, 0), front.P(0, low, 0)];
  for (const q of [ceiling, behind]) ctx.mesh.quad(...q, null, HUE.soffit, M.PLASTER, undefined, [0, -1, 0]);
  shops(front, 0, front.L, [[0, 0.12], [2.4, 2.95], [5.35, 5.9], [front.L - 0.12, front.L]], 0.6, { door: [2] });
  const text = 'IEPIRKŠANĀS KOPŠ 1938. GADA';
  const h = 0.12;
  write(front, text, 4.15 - lengthOf(text, h) / 2, 3.3, h, 0.02 - BACK, 0.04 - BACK, COL.white);
  ctx.lights.push([-105.6, y + 4.3, 391.4, 0.6], [-105.5, y + 4.3, 395, 0.6]);
}

/** Tall glass entrance at the end of Rīdzenes iela, and the dark wall to the left of it */
function entrance(ctx) {
  const f = face(ctx, DOOR_LEFT, DOOR_RIGHT);
  const top = EAVE.link;
  doors(f, 0.01, f.L - 0.01, 8, 2.95, 3.5, 0);
  curtain(f, [0.04, 1.4, 2.8, f.L / 2, f.L - 2.8, f.L - 1.4, f.L - 0.04], [3.49, 7.15, 10.75, 14.35, 17.95, top - 0.14],
    { d: 0, col: COL.steel, t: 0.05, out: 0.05, mirror: 0.7 });
  coping(f, top);
  f.box(0.9, 3.5, f.L - 0.9, 3.64, 0.06, 1.5, COL.steel, M.METAL);
  for (const u of [1.6, f.L - 1.6]) f.box(u - 0.06, 3.34, u + 0.06, 3.5, 0.06, 1.4, COL.steel, M.METAL, undefined, 'lrb');
  const c = f.L / 2;
  gcSign(f, c, 7.6, 1.2, 0.16, 0.3, COL.white);
  for (const [text, v] of [['SHOPPING', 6.8], ['SINCE 1938', 6.1]]) write(f, text, c - 1.35, v, 2.7 / lengthOf(text, 1), 0.16, 0.26, COL.white, 0.12);
  for (const u of [2.5, f.L - 2.5]) ctx.lights.push([...f.P(u, 3.2, 1), 0.6]);

  const b = face(ctx, BLUE, DOOR_LEFT);
  const step = hypot(-73.2 - BLUE[0], 377.96 - BLUE[1]);
  const upper = [6.4, 10.4, 14.4].flatMap(v => [[1.3, 3.5, v, v + 2.3, 2, 1], [4.62, 5.55, v, v + 2.3, 1, 2]]);
  const left = [[1.5, step - 0.01, 0.85, 4.5, 2, 1], ...upper.filter(h => h[1] < step), [1.3, 3.5, 18.4, 20.3, 2, 1]];
  punched(b, 0, step, 0, EAVE.store - 0.12, left, HUE.blue);
  punched(b, step, b.L, 0, top - 0.12, [[step + 0.01, 5.7, 0.85, 4.5, 1, 1], ...upper.filter(h => h[0] > step)], HUE.blue);
  coping(b, EAVE.store, 0, step);
  coping(b, top, step, b.L);
}

/** Kalēju iela: grey walls with slots first, then a blue-grey front with narrow windows, a glazed floor above both from RISE on */
function kaleju(ctx) {
  const walls = KALEJU.slice(1).map((b, k) => face(ctx, KALEJU[k], b));
  const [first, second] = walls;
  const line = EAVE.west;
  first.wall(0, FASCIA[1], 2.8, line - 0.12, mul(HUE.wall, 1.05), M.PLASTER);
  punched(first, 2.8, first.L, FASCIA[1], line - 0.12,
    slots([[3.5, 0, 0.45], [6.3], [8.1], [9.2], [12, 0, 1.5], [14.5], [16.4], [17.5]]), HUE.wall);
  shops(first, 0, first.L, [[0, 1.5], ...even(4.2, 17.4, 5, 0.75), [first.L - 0.4, first.L]], 0.45);
  uprightSign(first, 1.5, 6, 0.9, 0.12, 0.22, COL.steel);
  banner(ctx, first, 5.2);
  flag(ctx, first, 10.8);

  punched(second, 0, second.L, FASCIA[1], line - 0.12,
    slots([[1.2], [2.3], [5.2], [6.3], [7.4], [10.2, 0, 1.5], [13], [14.1], [16.8], [17.9], [19.4]]), HUE.wall);
  shops(second, 0, second.L, [[0, 0.4], ...even(3, 18.5, 6, 0.75), [second.L - 0.4, second.L]], 0.45, { door: [3] });
  banner(ctx, second, 4);

  walls.slice(2).forEach((f, k) => {
    const n = [7, 6, 3][k];
    const pitch = f.L / n;
    const holes = [];
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * pitch;
      for (const v of [6, 10, 14]) holes.push([c - 0.5, c + 0.5, v, v + 2.7, 1, 2]);
    }
    punched(f, 0, f.L, FASCIA[1], line - 0.12, holes, HUE.far);
    const inner = range(0, f.L, [5, 5, 3][k]).slice(1, -1).map(u => [u - 0.4, u + 0.4]);
    shops(f, 0, f.L, [[0, 0.4], ...inner, [f.L - 0.4, f.L]], 0.45);
  });
  banner(ctx, walls[2], 0.4);

  walls.forEach((f, k) => {
    fascia(f);
    const from = k ? 0 : RISE;
    if (!k) coping(f, line, 0, RISE);
    f.box(from, line - 0.12, f.L, line + 0.06, 0, 0.12, COL.steel, M.METAL);
    const n = Math.round((f.L - from) / 1.8);
    const us = range(from + 0.03, f.L - 0.03, n);
    curtain(f, us, [line + 0.08, EAVE.audeju - 0.14], { d: 0, col: COL.steel, t: 0.06, out: 0.06, mirror: 0.8 });
    coping(f, EAVE.audeju, from, f.L);
  });
}

/** Walls to Riharda Vāgnera iela and over the roof of Teātra iela 3, which no picture shows */
function plainWalls(ctx) {
  const street = [...NORTH, YARD, PARTY];
  const tops = [HALL, EAVE.north, EAVE.store, EAVE.store, EAVE.store];
  tops.forEach((top, k) => {
    const f = face(ctx, street[k], street[k + 1]);
    f.wall(0, 0, f.L, top - 0.12, COL.render, M.PLASTER);
    plinth(f);
    coping(f, top);
  });
  const party = face(ctx, PARTY, BLUE);
  party.wall(0, 8, party.L, EAVE.store - 0.12, COL.render, M.PLASTER);
  coping(party, EAVE.store);
}

function roofs(ctx) {
  flatRoof(ctx, WEST_ROOF, EAVE.west);
  flatRoof(ctx, HIGH_ROOF, EAVE.audeju);
  for (let k = 0; k + 1 < STEP.length; k++) stepWall(ctx, STEP[k], STEP[k + 1], EAVE.west, EAVE.audeju);
  coping(face(ctx, KALEJU[5], STEP[0]), EAVE.audeju);
  coping(face(ctx, STEP[0], [-26.52, 440.08]), EAVE.west);
  const dir = [0.697, 0.717];
  const deck = EAVE.audeju - DROP;
  roofBox(ctx, [-66, 418], dir, 9, 4.5, deck, 2.2, COL.render, M.PLASTER);
  roofBox(ctx, [-78, 411], dir, 5, 2.4, deck, 1.5);
  roofBox(ctx, [-52, 436], dir, 5, 2.4, deck, 1.5);
}

export function passage(ctx) {
  reseed(0.61);
  greyWalls(ctx);
  glassCorner(ctx);
  entrance(ctx);
  kaleju(ctx);
  plainWalls(ctx);
  roofs(ctx);
}
