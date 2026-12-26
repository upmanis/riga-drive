// Galerija Centrs, part "north": the cream house on Vaļņu iela with its arcade, the glass front of the hall next to it on Teātra iela, and their roofs.
// Measured: plan from the map; 21.7 m for the flat roof from the 3D model of the city (scan of 2022).
// From photographs (Street View pictures of 2025 and 2026 from the owner): eight openings of the arcade and eight windows in a row above, the
// pier at each corner, granite feet, round lamps, dark band with scrolls between two mouldings, balustrade panels, dentil cornice, two low
// storeys over it, downpipes, upright signs on both flanks; glass front of six bays and five rows with canopy, revolving door and double doors.
// Heights above the pavement are read from those pictures against the store's 24.1 m, about 0.3 m either way. The roof edge of the house (19 m) is lower
// than the measured flat roof; a slope of grey metal (glass towards the store) joins the two. The hall behind the glass front is 13.6 m high.
// Guessed: what is behind the arcade between the shop windows, the roof of the hall, the wall over it, the depth of the arcade (4.5 m).
// H&M and GALERIJA CENTRS are trademarks of their owners, drawn by us because they are on the building. BRANDS=0 leaves them out.
import { BRANDS, COL, EAVE, M, coping, curtain, face, hex, mul, pane, range } from './kit.mjs';
import { bars, gcSign, lengthOf, stroke, uprightSign, write } from './sign.mjs';
import { meet, sheet, strip } from './glass.mjs';

const S0 = [-18.8, 375.1];
const S1 = [-14.67, 372.33];
const N1 = [-21.08, 349.79];
const N2 = [-21.9, 348.82];
const N3 = [-25.42, 351.4];
const G2 = [-28.7, 338.97];
const HALL_N = [-34.23, 343.46];
const HALL_S = [-31.05, 355.53];
const HOUSE = [S0, S1, N1, N2, HALL_S];
const REAR = [[-38, 346.52], [-38, 358.5], [-33.5, 363], [-33.5, 365.5], [-39, 364.5], [-44.5, 372.5], [-38, 380], [-30.5, 376], [-29.5, 374.5],
  [-31, 372.5], [-27, 369.5], [-22, 375.5]];

const OPEN = 4.02;
const LOW = [4.07, 4.52];
const HIGH = [5.66, 6.08];
const DENTIL = 12.35;
const BELT = 16.6;
const EDGE = 19.05;
const PIPE = 4.1;
// the shop wall ends where the glass front begins
const DEEP = 4.6;
const PIER = 1.1;
const HALL = 13.6;

const CREAM = hex('#cfc1af');
const FLANK = hex('#d6cfc2');
const TRIM = hex('#dccdb0');
const PLASTER = hex('#aca79b');
const STONE = hex('#98938d');
const BAND = hex('#645a57');
const SLATE = hex('#3f4247');
const SCROLL = hex('#423937');
const FRAME = hex('#3a302e');
const CAP = hex('#3e3836');
const ZINC = hex('#7d8286');
const STEEL = hex('#7b7770');
const LETTER = hex('#e6dfd2');
const RED = hex('#d3122a');

const at = (p, y) => [p[0], y, p[1]];
const unit = (a, b) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};

/** Row of points moved out of the walls by d (inwards if negative); corners stay closed */
function out(path, d) {
  const lines = path.slice(1).map((p, k) => {
    const u = unit(path[k], p);
    return [[path[k][0] - u[1] * d, path[k][1] + u[0] * d], u];
  });
  const last = path.at(-1);
  const u = lines.at(-1)[1];
  return [lines[0][0], ...lines.slice(1).map((l, k) => meet(...lines[k], ...l)), [last[0] - u[1] * d, last[1] + u[0] * d]];
}

/** Moulding along the walls: profile is [[out, height], ...] from bottom to top */
function moulding(ctx, path, profile, col, mat = M.PLASTER) {
  const rows = profile.map(([d]) => out(path, d));
  for (let k = 0; k + 1 < profile.length; k++) {
    for (let i = 0; i + 1 < path.length; i++) {
      const q = [rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i]];
      const y = [profile[k][1], profile[k][1], profile[k + 1][1], profile[k + 1][1]];
      ctx.mesh.quad(...q.map((p, j) => at(p, ctx.ground + y[j])), null, Array.isArray(col[0]) ? col[k] : col, mat);
    }
  }
}

/** Square pier between u0 and u1, open at the sides named in sides */
function pier(f, u0, u1, sides, deep = PIER, [e0, e1] = [0, 0]) {
  const foot = 1.12;
  f.box(u0, foot, u1, OPEN + 0.05, -deep, 0, PLASTER, M.PLASTER, undefined, sides);
  f.box(u0 - (sides.includes('l') ? 0.03 : e0), 0, u1 + (sides.includes('r') ? 0.03 : e1), foot, -deep, 0.03, STONE, M.GRANITE, undefined, `${sides}t`);
  f.quad([u1, 0, -deep], [u0, 0, -deep], [u0, OPEN + 0.05, -deep], [u1, OPEN + 0.05, -deep], null, PLASTER, M.PLASTER);
}

/** Panel of balusters under a window: ledge, posts, balusters in front of a set-back field, cover plate */
function balustrade(f, c, w, v0, v1) {
  const u0 = c - w / 2 - 0.12;
  const u1 = c + w / 2 + 0.12;
  f.box(u0, v0, u1, v0 + 0.2, 0, 0.26, TRIM, M.PLASTER);
  f.box(u0 + 0.05, v0 + 0.2, u1 - 0.05, v0 + 0.3, 0, 0.2, TRIM, M.PLASTER, undefined, 'lrt');
  f.box(u0, v1 - 0.24, u1, v1 - 0.06, 0, 0.26, TRIM, M.PLASTER);
  f.box(u0 - 0.04, v1 - 0.06, u1 + 0.04, v1, 0, 0.31, CAP, M.METAL);
  f.wall(u0 + 0.05, v0 + 0.3, u1 - 0.05, v1 - 0.24, mul(TRIM, 0.78), M.PLASTER, undefined, 0.03);
  for (const u of [u0 + 0.05, u1 - 0.27]) f.box(u, v0 + 0.3, u + 0.22, v1 - 0.24, 0.03, 0.2, TRIM, M.PLASTER, undefined, 'lr');
  const n = Math.round((w - 0.35) / 0.24);
  const [y0, y1] = [v0 + 0.3, v1 - 0.24];
  for (let k = 0; k < n; k++) {
    const u = u0 + 0.3 + (k + 0.5) * (u1 - u0 - 0.6) / n;
    f.box(u - 0.07, y0, u + 0.07, y0 + (y1 - y0) * 0.45, 0.03, 0.17, TRIM, M.PLASTER, undefined, 'lrt');
    f.box(u - 0.04, y0 + (y1 - y0) * 0.45, u + 0.04, y1, 0.03, 0.12, TRIM, M.PLASTER, undefined, 'lr');
  }
  const [a, b] = [c - w * 0.3, c + w * 0.3];
  for (const u of [a, b]) f.box(u - 0.02, v0 + 0.05, u + 0.02, v0 + 0.09, 0.26, 0.6, CAP, M.METAL, undefined, 'tb');
  f.box(a - 0.15, v0 + 0.04, b + 0.15, v0 + 0.1, 0.58, 0.64, CAP, M.METAL);
}

/** Four storeys of windows in one bay. long: the side to Vaļņu iela with its cornice in between */
function bay(f, u0, u1, c, w, col, n, long, panel) {
  const wall = { col, mat: M.PLASTER };
  const o = { c, w, frame: FRAME, bars: n, dp: 0.34, reveal: mul(col, 1.03) };
  const plain = long || panel;
  f.bay(u0, u1, HIGH[1] - 0.05, 8.6, wall, { ...o, sill: HIGH[1] + 0.06, top: 8.45, transom: 7.8 });
  f.bay(u0, u1, 8.6, 12.5, wall, { ...o, sill: 9.75, top: 12.05, transom: 11.4 });
  f.bay(u0, u1, 12.5, 16, wall, { ...o, w: long ? w : w * 0.9, sill: 13.6, top: 15.15, transom: 14.72 });
  f.bay(u0, u1, 16, EDGE - 0.6, wall, { ...o, w: long ? w : w * 0.9, sill: BELT + 0.2, top: 18.25, transom: 17.82 });
  if (plain) balustrade(f, c, w, 8.45, 9.75);
  else f.box(c - w / 2 - 0.06, 9.66, c + w / 2 + 0.06, 9.74, 0, 0.1, CAP, M.METAL);
  // moulded field between the two upper windows
  if (long) {
    f.box(c - w / 2 - 0.06, 15.45, c + w / 2 + 0.06, 16.38, 0, 0.12, TRIM, M.PLASTER);
    f.wall(c - w / 2 + 0.1, 15.6, c + w / 2 - 0.1, 16.23, mul(col, 1.02), M.PLASTER, undefined, 0.13);
    f.box(c - w / 2 - 0.12, 16.38, c + w / 2 + 0.12, 16.46, 0, 0.2, CAP, M.METAL);
  } else if (panel) f.box(c - w / 2 - 0.15, 15.33, c + w / 2 + 0.15, 15.5, 0, 0.2, TRIM, M.PLASTER);
}

/** Curl of the scrollwork on the band: a stem that rolls up, drawn flat. s: -1 or 1 to the left or right, t: up or down */
function curl(f, u, v, r, s, t, d) {
  const p = [u, v, u + s * r * 0.8, v + t * r * 0.35];
  for (let k = 0; k <= 7; k++) {
    const a = -Math.PI / 2 + k * 0.85;
    const q = r * (0.62 - k * 0.055);
    p.push(u + s * (r * 1.35 + Math.cos(a) * q), v + t * (r * 1.05 + Math.sin(a) * q));
  }
  stroke(f, p, 0.035, d, d, SCROLL);
}

function scrolls(f, u0, u1) {
  const v = (LOW[1] + HIGH[0]) / 2;
  const n = Math.max(1, Math.round((u1 - u0) / 1.15));
  const w = (u1 - u0) / n;
  for (let k = 0; k < n; k++) {
    const u = u0 + (k + 0.5) * w;
    for (const s of [-1, 1]) for (const t of [-1, 1]) curl(f, u, v, 0.32, s, t, 0.066 + (s + t * 2 + 3) * 0.001);
  }
}

const windowUV = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** Shop wall at the back of the arcade: granite slabs with black-framed windows */
function shopWall(ctx, a, b) {
  const f = face(ctx, a, b);
  const n = 6;
  const w = f.L / n;
  for (let k = 0; k < n; k++) {
    f.bay(k * w, (k + 1) * w, 0, OPEN + 0.06, { col: STONE, mat: M.GRANITE },
      { w: 2.7, sill: 0.95, top: 3.25, dp: 0.16, kind: 2, frame: [0.02, 0.02, 0.02], bars: 2, reveal: mul(STONE, 0.7) });
    ctx.lights.push([...f.P((k + 0.5) * w, 3, 0.5), 0.7]);
  }
  f.box(0, 0.9, f.L, 0.94, 0, 0.015, mul(STONE, 0.7), M.GRANITE, undefined, 't');
  return f;
}

function lamp(ctx, p) {
  const y = ctx.ground + OPEN;
  ctx.mesh.lathe([p[0], y - 0.17, p[2]], [[0, 0], [0.33, 0], [0.33, 0.17]], 14, LETTER, M.PLASTER);
  ctx.mesh.lathe([p[0], y - 0.19, p[2]], [[0, 0], [0.24, 0], [0.24, 0.02]], 12, [1, 0.93, 0.8], M.LAMP);
  ctx.lights.push([p[0], y - 0.4, p[2], 0.7]);
}

function arcade(ctx, front, south, north) {
  // openings on Vaļņu iela: one before the downpipe, seven after it
  const step = (front.L - PIPE) / 7;
  const half = 0.93;
  const mids = [2.35, ...range(0, 6, 6).map(k => PIPE + (k + 0.5) * step)];
  let u = 0;
  mids.forEach((c, k) => {
    pier(front, u, c - half, k ? 'lr' : 'r', PIER, [0.025, 0]);
    front.box(c - half, OPEN, c + half, LOW[0] + 0.02, -PIER, 0, PLASTER, M.PLASTER, undefined, '');
    front.quad([c + half, OPEN, -PIER], [c - half, OPEN, -PIER], [c - half, LOW[0], -PIER], [c + half, LOW[0], -PIER], null, PLASTER, M.PLASTER);
    lamp(ctx, front.P(c, 0, -0.62));
    u = c + half;
  });
  pier(front, u, front.L, 'l', PIER, [0, 0.012]);
  // south flank: closed towards the street, open under the canopy of the store
  const s = south.L - 2.45;
  pier(south, s, south.L, 'l', PIER, [0, 0.025]);
  south.wall(0, OPEN, s, LOW[0] + 0.02, PLASTER, M.PLASTER);
  south.box(south.L - 1.75, 1.75, south.L - 0.6, 3.1, 0, 0.05, FRAME, M.METAL);
  pane(south, south.L - 1.68, 1.82, south.L - 0.67, 3.03, 0.062, 1, 0.3);
  // short turn beyond the last downpipe, then the north flank with the end of the arcade
  const turn = face(ctx, N1, N2);
  pier(turn, 0, turn.L, '', 0.5, [0.012, 0.025]);
  pier(north, 0, 1.25, 'r', PIER, [0.025, 0]);
  north.wall(1.25, OPEN, north.L, LOW[0] + 0.02, PLASTER, M.PLASTER);
  north.box(north.L - 0.18, 0, north.L, OPEN, -0.5, -0.02, STONE, M.GRANITE, undefined, 'lr');
  const e = north.L - 0.18;
  north.quad([north.L, 0, -0.5], [e, 0, -0.5], [e, OPEN, -0.5], [north.L, OPEN, -0.5], null, STONE, M.GRANITE);
  // floor, ceiling and shop wall
  const dir = unit(S1, N1);
  const line = [N3];
  const back = [meet(line[0], dir, S0, unit(S0, S1)), N3];
  const street = [S1, N1, N2];
  const rear = [back[0], meet(line[0], dir, N1, unit(N2, N3)), back[1]];
  strip(ctx, street, rear, 0.02, hex('#6f655e'), M.GRANITE, true);
  strip(ctx, street, rear, OPEN, hex('#5d544f'), M.PLASTER, false);
  shopWall(ctx, ...back);
}

/** Text along the band and on the flanks */
function names(ctx, front, south, north) {
  const h = 0.72;
  const w = lengthOf('GALERIJA CENTRS', h);
  const c = 14.6;
  bars(front, c - w / 2 - 0.6, LOW[1] + 0.2, 0.36, 0.08, 0.84, 0.06, 0.12, LETTER);
  write(front, 'GALERIJA CENTRS', c - w / 2, LOW[1] + 0.25, h, 0.06, 0.12, mul(FRAME, 0.7), 0.13);
  uprightSign(south, south.L - 0.85, 6.6, 0.62, 0, 0.13, LETTER);
  uprightSign(north, 0.8, 6.6, 0.62, 0, 0.13, LETTER);
  bars(south, south.L - 2.3, LOW[1] + 0.25, 0.3, 0.06, 0.75, 0.06, 0.1, LETTER);
  bars(north, 2.4, LOW[1] + 0.25, 0.3, 0.06, 0.75, 0.06, 0.1, LETTER);
}

function house(ctx) {
  const front = face(ctx, S1, N1);
  const south = face(ctx, S0, S1);
  const turn = face(ctx, N1, N2);
  const north = face(ctx, N2, N3);
  const over = face(ctx, N3, HALL_S);
  arcade(ctx, front, south, north);
  const step = (front.L - PIPE) / 7;
  bay(front, 0, PIPE, 2.35, 2.1, CREAM, 3, true, true);
  for (let k = 0; k < 7; k++) bay(front, PIPE + k * step, PIPE + (k + 1) * step, PIPE + (k + 0.5) * step, 1.86, CREAM, 3, true, true);
  bay(south, 0, south.L, south.L - 2.75, 1.7, FLANK, 2, false, true);
  bay(north, 0, north.L, 2.55, 1.3, FLANK, 2, false, false);
  turn.wall(0, HIGH[1] - 0.05, turn.L, EDGE - 0.6, CREAM, M.PLASTER);
  over.wall(0, HALL - 0.3, over.L, EDGE - 0.6, FLANK, M.PLASTER);
  // mouldings run round all street sides; walls behind them close the gaps
  const street = [S0, S1, N1, N2, N3];
  const round = [S0, S1, N1, N2, HALL_S];
  const lower = [[0, LOW[0]], [0.06, LOW[0]], [0.08, LOW[0] + 0.14], [0.15, LOW[0] + 0.18], [0.18, LOW[0] + 0.3], [0.3, LOW[0] + 0.42], [0.3, LOW[1]]];
  moulding(ctx, street, lower, TRIM);
  moulding(ctx, street, [[0.3, LOW[1]], [0.32, LOW[1] + 0.02], [0.05, LOW[1] + 0.06]], CAP, M.METAL);
  const field = out(street, 0.06);
  field.slice(1).forEach((p, k) => {
    const [a, b] = [ctx.ground + LOW[1] + 0.03, ctx.ground + HIGH[0] + 0.03];
    ctx.mesh.quad(at(field[k], a), at(p, a), at(p, b), at(field[k], b), null, k === 0 || k === 3 ? SLATE : BAND, M.METAL);
  });
  const upper = [[0.06, HIGH[0]], [0.12, HIGH[0]], [0.13, HIGH[0] + 0.12], [0.2, HIGH[0] + 0.16], [0.22, HIGH[0] + 0.27], [0.34, HIGH[0] + 0.38]];
  moulding(ctx, street, upper, TRIM);
  moulding(ctx, street, [[0.34, HIGH[1] - 0.07], [0.37, HIGH[1] - 0.05], [0, HIGH[1] + 0.03]], CAP, M.METAL);
  moulding(ctx, round, [[0, BELT - 0.1], [0.1, BELT - 0.06], [0.16, BELT + 0.06], [0.16, BELT + 0.1], [0, BELT + 0.14]], TRIM);
  const e = EDGE;
  const main = [[0, e - 0.75], [0.07, e - 0.72], [0.08, e - 0.5], [0.2, e - 0.42], [0.24, e - 0.28], [0.42, e - 0.14]];
  moulding(ctx, round, main, TRIM);
  moulding(ctx, round, [[0.42, e - 0.14], [0.48, e - 0.12], [0.48, e], [-0.1, e + 0.06]], ZINC, M.METAL);
  // cornice with blocks on Vaļņu iela only
  const [u0, u1] = [0.45, front.L - 0.1];
  front.cornice([[0.02, DENTIL], [0.06, DENTIL + 0.12], [0.08, DENTIL + 0.2]], TRIM, u0, u1, M.PLASTER);
  front.dentils(DENTIL + 0.2, DENTIL + 0.48, 0.08, 0.34, 0.47, 0.24, TRIM, u0 + 0.05, u1 - 0.05);
  front.cornice([[0.08, DENTIL + 0.2], [0.09, DENTIL + 0.48], [0.4, DENTIL + 0.48], [0.44, DENTIL + 0.62], [0.55, DENTIL + 0.74]], TRIM, u0, u1, M.PLASTER);
  front.cornice([[0.55, DENTIL + 0.74], [0.58, DENTIL + 0.78], [0.02, DENTIL + 1.02]], hex('#5b3a36'), u0, u1, M.METAL);
  scrolls(front, 0.1, PIPE - 0.1);
  scrolls(front, PIPE + 0.15, 9.8);
  scrolls(front, 19.4, front.L - 0.1);
  for (const u of [PIPE, front.L - 0.08]) {
    front.m.tube(front.P(u, 0.1, 0.44), front.P(u, HIGH[1] + 0.3, 0.44), 0.065, 0.065, 8, ZINC, M.METAL);
    front.m.tube(front.P(u, HIGH[1] + 0.3, 0.44), front.P(u, HIGH[1] + 0.9, 0.12), 0.065, 0.065, 8, ZINC, M.METAL);
    front.m.tube(front.P(u, HIGH[1] + 0.9, 0.12), front.P(u, DENTIL + 0.1, 0.12), 0.065, 0.065, 8, ZINC, M.METAL);
    front.m.tube(front.P(u, DENTIL + 0.95, 0.12), front.P(u, EDGE - 0.5, 0.12), 0.065, 0.065, 8, ZINC, M.METAL);
  }
  if (BRANDS) names(ctx, front, south, north);
}

function roofs(ctx) {
  const y = ctx.ground;
  const low = out(HOUSE, -0.1);
  // the slope runs into the wall of the store; the short turn at the north corner has none of its own
  const rim = out([S0, S1, N1], -1.5);
  const side = out([N2, HALL_S], -1.5);
  const dir = unit(S1, N1);
  const tip = meet(rim[1], dir, side[0], unit(N2, HALL_S));
  const wallEnd = REAR.at(-1);
  const high = [meet(rim[0], unit(S0, S1), S0, unit(S0, wallEnd)), rim[1], tip, tip, side[1]];
  const t = EAVE.north;
  for (let k = 0; k < 4; k++) {
    const c = [at(low[k], y + EDGE + 0.05), at(low[k + 1], y + EDGE + 0.05), at(high[k + 1], y + t), at(high[k], y + t)];
    if (k) ctx.mesh.quad(...c, null, ZINC, M.ROOF_METAL);
    else sheet(ctx, c, 4, 1, { bar: FRAME, mirror: 0.8, seed: 0.37, w: 0.1 });
  }
  const [a, b] = [y + EDGE + 0.05, y + t];
  ctx.mesh.quad(at(S0, a), at(high[0], b), at(S0, b), at(S0, b), null, FLANK, M.PLASTER);
  ctx.mesh.quad(at(HALL_S, a), at(HALL_S, b), at(high[4], b), at(high[4], b), null, FLANK, M.PLASTER);
  ctx.mesh.polygon([[high[0], high[1], tip, high[4], HALL_S, HALL_N, ...REAR.slice(0, -1)]], y + t, COL.roof, M.ROOF_FLAT);
  const wall = face(ctx, HALL_S, HALL_N);
  wall.wall(0, HALL - 0.6, wall.L, t - 0.12, FLANK, M.PLASTER);
  coping(wall, t);
}

/** Bent bar of the red letters: a slanted brush stroke through points in letter units */
const slant = (f, u, v, h, p, w, d1) => stroke(f, p.map((q, k) => (k % 2 ? v + q * h : u + (q + p[k + 1] * 0.2) * h)), w * h, 0.02, d1, RED);

function hm(f, u, v, h) {
  slant(f, u, v, h, [0.12, 0, 0.12, 1], 0.17, 0.13);
  slant(f, u, v, h, [0.52, -0.02, 0.52, 1.02], 0.17, 0.134);
  slant(f, u, v, h, [-0.1, 0.42, 0.72, 0.56], 0.13, 0.142);
  slant(f, u + 0.76 * h, v + 0.12 * h, h * 0.3, [0.75, 0.45, 0.4, 0.02, 0.1, 0.18, 0.5, 0.7, 0.3, 0.95, 0.15, 0.75, 0.8, 0], 0.2, 0.13);
  slant(f, u, v, h, [1.18, 0, 1.18, 1], 0.17, 0.13);
  slant(f, u, v, h, [1.18, 0.98, 1.42, 0.12], 0.17, 0.138);
  slant(f, u, v, h, [1.42, 0.12, 1.72, 1.02], 0.13, 0.144);
  slant(f, u, v, h, [1.78, 1, 1.78, 0], 0.19, 0.13);
}

/** Double door with steel frame between u0 and u1 */
function door(f, u0, u1, v1, d) {
  const c = (u0 + u1) / 2;
  f.box(u0, v1 - 0.16, u1, v1, d - 0.05, d + 0.1, STEEL, M.METAL);
  for (const u of [u0 + 0.05, c, u1 - 0.05]) f.box(u - 0.06, 0.02, u + 0.06, v1 - 0.16, d - 0.05, d + 0.08, STEEL, M.METAL, undefined, 'lr');
  for (const [a, b] of [[u0 + 0.11, c - 0.06], [c + 0.06, u1 - 0.11]]) {
    f.box(a, 0.02, b, 0.16, d - 0.05, d + 0.06, STEEL, M.METAL, undefined, 't');
    f.box(a, 1, b, 1.1, d - 0.05, d + 0.05, STEEL, M.METAL, undefined, 'tb');
    pane(f, a, 0.16, b, 1, d, 2, 0.1);
    pane(f, a, 1.1, b, v1 - 0.16, d, 2, 0.1);
  }
}

/** Revolving door: open drum behind the front, with bent glass on both sides and four wings */
function revolving(ctx, f, u0, u1, v1) {
  const c = (u0 + u1) / 2;
  const r = (u1 - u0) / 2 - 0.12;
  const deep = -2.1;
  const p = (a, q = r) => [c + Math.cos(a) * q, -0.75 + Math.sin(a) * q];
  for (const u of [u0 + 0.06, u1 - 0.06]) f.box(u - 0.09, 0, u + 0.09, v1, -0.4, 0.09, STEEL, M.METAL, undefined, 'lr');
  f.box(u0, v1 - 0.55, u1, v1, -0.3, 0.1, STEEL, M.METAL);
  f.quad([u0, 0.03, 0.02], [u1, 0.03, 0.02], [u1, 0.03, deep], [u0, 0.03, deep], null, hex('#5d564f'), M.GRANITE);
  f.quad([u0, v1 - 0.5, deep], [u1, v1 - 0.5, deep], [u1, v1 - 0.5, 0], [u0, v1 - 0.5, 0], null, hex('#b9b4aa'), M.PLASTER);
  f.quad([u0, 0, 0], [u0, 0, deep], [u0, v1, deep], [u0, v1, 0], null, STEEL, M.METAL);
  f.quad([u1, 0, deep], [u1, 0, 0], [u1, v1, 0], [u1, v1, deep], null, STEEL, M.METAL);
  pane(f, u0, 0.03, u1, v1 - 0.5, deep, 2, 0.05);
  const top = v1 - 0.5;
  // curved sides, seen from within the drum
  for (const [a0, a1] of [[Math.PI * 1.2, Math.PI * 0.8], [Math.PI * 0.2, -Math.PI * 0.2]]) {
    const as = range(a0, a1, 4);
    for (let k = 0; k < 4; k++) {
      const [a, b] = [p(as[k]), p(as[k + 1])];
      const q = [[a[0], 0.05, a[1]], [b[0], 0.05, b[1]], [b[0], top, b[1]], [a[0], top, a[1]]];
      f.quad(...q, windowUV, [0.07, 0.35, 0.5], M.GLASS, [0.3, 0.2 + k * 0.17, 0, 0]);
      const o = q.map(([m, v, d]) => [c + (m - c) * 0.985, v, -0.75 + (d + 0.75) * 0.985]);
      f.quad(o[1], o[0], o[3], o[2], windowUV, [0.07, 0.35, 0.5], M.GLASS, [0.3, 0.2 + k * 0.17, 0, 0]);
      f.m.tube(f.P(a[0], 0.03, a[1]), f.P(a[0], top, a[1]), 0.025, 0.025, 5, STEEL, M.METAL);
    }
  }
  // wings of the door: steel frames round the middle post
  f.m.tube(f.P(c, 0.03, -0.75), f.P(c, top, -0.75), 0.05, 0.05, 8, STEEL, M.METAL);
  for (let k = 0; k < 4; k++) {
    const e = p(0.5 + k * Math.PI / 2, r - 0.06);
    f.m.tube(f.P(e[0], 0.08, e[1]), f.P(e[0], top - 0.05, e[1]), 0.035, 0.035, 6, STEEL, M.METAL);
    for (const v of [0.12, 1.05, top - 0.08]) f.m.tube(f.P(c, v, -0.75), f.P(e[0], v, e[1]), 0.035, 0.035, 6, STEEL, M.METAL);
  }
  ctx.lights.push([...f.P(c, top - 0.2, -0.75), 0.9]);
}

function glassFront(ctx) {
  const f = face(ctx, N3, G2);
  const us = range(0, f.L, 6);
  const rows = [3.95, 6.05, 8.65, 11.2, HALL - 0.25];
  const look = { col: STEEL, t: 0.09, out: 0.12, mirror: 0.7 };
  curtain(f, us, rows, look);
  f.box(0, 12.1, us[3], 12.16, 0, 0.09, STEEL, M.METAL, undefined, 'tb');
  f.box(us[1] + us[1] / 2, rows[0], us[1] * 1.5 + 0.05, rows[1], 0, 0.09, STEEL, M.METAL, undefined, 'lr');
  // ground floor from left to right: double door, revolving door between two panes, double door, two bays of plain glass
  const [r0, r1, d0] = [2.75, 5.45, 6.45];
  door(f, 0.1, 1.9, 2.85, 0);
  pane(f, 0, 2.85, 1.9, 3.95, 0, 2, 0.2);
  curtain(f, [1.9, r0], [0.06, 3.95], { ...look, kind: () => 2, mirror: 0.25 });
  revolving(ctx, f, r0, r1, 3.3);
  pane(f, r0, 3.3, r1, 3.95, 0, 2, 0.2);
  curtain(f, [r1, d0], [0.06, 3.95], { ...look, kind: () => 2, mirror: 0.25 });
  door(f, d0, us[4], 3, 0);
  pane(f, d0, 3, us[4], 3.95, 0, 2, 0.2);
  curtain(f, us.slice(4), [0.06, 3.95], { ...look, kind: () => 2, mirror: 0.25 });
  f.wall(0, 0, r0, 0.06, STEEL, M.METAL);
  f.wall(r1, 0, f.L, 0.06, STEEL, M.METAL);
  // canopy over the doors
  const c1 = us[4] + 0.1;
  f.box(0.02, 3.78, c1, 3.98, 0, 0.95, ZINC, M.METAL);
  f.box(0.02, 3.98, c1, 4.03, 0, 1, mul(ZINC, 1.15), M.METAL);
  for (const u of [1, 3.2, 5, 7.4]) {
    f.quad([u - 0.08, 3.77, 0.4], [u + 0.08, 3.77, 0.4], [u + 0.08, 3.77, 0.56], [u - 0.08, 3.77, 0.56], null, LETTER, M.LAMP);
    ctx.lights.push([...f.P(u, 3.6, 0.6), 0.6]);
  }
  // edge of the roof and sloping glass over the hall
  f.box(0, HALL - 0.3, f.L, HALL, -0.4, 0.16, ZINC, M.METAL);
  const y = ctx.ground;
  const inward = out([N3, G2], -0.35);
  const c = [at(inward[1], y + HALL - 0.1), at(inward[0], y + HALL - 0.1), at(HALL_S, y + HALL + 0.45), at(HALL_N, y + HALL + 0.45)];
  sheet(ctx, [c[1], c[0], c[3], c[2]], 9, 3, { bar: STEEL, mirror: 0.7, seed: 0.53 });
  if (!BRANDS) return;
  gcSign(f, 4.35, 8.1, 1.15, 0.14, 0.3, LETTER);
  for (const k of [-1, 0, 1]) f.box(4.35 + k * 0.54 - 0.02, 9.25, 4.35 + k * 0.54 + 0.02, 10.2, 0.13, 0.17, STEEL, M.METAL, undefined, 'lr');
  hm(f, 3.2, 4.6, 1.15);
}

export function north(ctx) {
  house(ctx);
  roofs(ctx);
  glassFront(ctx);
}
