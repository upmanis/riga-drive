// Lāčplēša iela 43 (the plate by the gate says 43/45): house of six floors from the time between the wars, grey-beige plaster. Gateway with a coat of arms,
// shop windows between banded pilasters, a ribbon of 14 windows, and above them a middle part that stands forward, crossed by three long ribbed balconies.
// Measured: plan from the OpenStreetMap outline; roof edge 19.6 m from the laser scan of 2016; the front from two street photographs of 8 August 2017,
// straightened on the known width, and Google Street View of April 2025 for the shop, the frames, the colours and the symmetry (data/photo-credits.json).
// What stands forward was worked out from the place of the camera: middle part and balconies 1 m, to about 0.2 m.
// Guessed: the lower part of the balcony doors, hidden behind the parapets, what lies behind the gate, and the small print in the office windows. The arms
// over the gate are only like the real ones.
// Signs: as in Google Street View of April 2025. The names MILU (café), URiS and CENTRS (offices) are trademarks of their owners, shown only because they
// are on the real building; `BRANDS=0 npm run cities` builds the house without them.
import { M, hex, mul } from '../../../../tools/geom.mjs';
import { S } from '../../../../tools/drawn.mjs';
import { framed, noEntry } from './plates.mjs';

const BRANDS = process.env.BRANDS !== '0';
const WALL = hex('#b3a996');
const LOW = hex('#b1a392');
const RIB = hex('#aaa190');
const LEDGE = hex('#beb09f');
const SOFFIT = hex('#8d877b');
const PLINTH = hex('#4b4a48');
const FRAME = hex('#40332d');
const BROWN = hex('#6a4636');
const JOINT = hex('#7d7064');
const ZINC = hex('#7f8588');
const P = M.PLASTER;
const EAVE = 19.6;
const MID = [9.75, 16.85];
const OUT = 1;
const FLOORS = [[9.75, 10.7, 12.2], [12.78, 13.7, 15.3], [15.8, 17.1, 18.85]]; // floor, window sill, window top
const BALCONY = [3.95, 22.65, .95, 1.17]; // from, to, depth, height of the parapet over the slab

/** Draws something on a plane that lies z in front of the wall. */
const forward = (f, z, draw) => { const a = f.a; f.a = [a[0] + f.n[0] * z, a[1] + f.n[2] * z]; draw(); f.a = a; };
/** A band between two heights with one window in each part. cuts: ends of the parts; o: what the window of each part needs. */
const row = (f, cuts, v0, v1, col, o) => { for (let k = 0; k + 1 < cuts.length; k++) f.bay(cuts[k], cuts[k + 1], v0, v1, { col, mat: P }, o[k]); };
/** Lapped ribs along a path of [u, d] points seen from outside: the lower edge of each stands out over the one below. */
function ribs(f, path, v0, v1, n, col, lap = .06) {
  const h = (v1 - v0) / n;
  const N = path.slice(1).map((q, i) => { const p = path[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; });
  const at = (i, o, v) => { const a = N[Math.max(0, i - 1)], b = N[Math.min(N.length - 1, i)],
    k = 1 / Math.max(.5, 1 + a[0] * b[0] + a[1] * b[1]); return [path[i][0] + (a[0] + b[0]) * k * o, v, path[i][1] + (a[1] + b[1]) * k * o]; };
  let run = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const l = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
    for (let k = 0; k < n; k++) {
      const a = v0 + k * h, b = a + h;
      f.quad(at(i, lap, a), at(i + 1, lap, a), at(i + 1, 0, b), at(i, 0, b), [[run, a], [run + l, a], [run + l, b], [run, b]], col, P);
      f.quad(at(i, 0, a), at(i + 1, 0, a), at(i + 1, lap, a), at(i, lap, a), [[run, 0], [run + l, 0], [run + l, lap], [run, lap]], mul(col, .55), P);
    }
    run += l;
  }
}
/** One balcony: slab, ribbed parapet with slanted corners, inner side and a metal rail along the top. */
function balcony(f, v) {
  const [a, b, d, h] = BALCONY, top = v + h;
  const path = [[a, 0], [a, .38], [a + .16, .46], [a + .5, d], [b - .5, d], [b - .16, .46], [b, .38], [b, 0]];
  ribs(f, path, v - .06, top, 6, RIB);
  const [m, n] = MID, e = OUT + .12;
  ribs(f, [[m - .04, d], [m - .04, e], [n + .04, e], [n + .04, d]], v - .16, top + .01, 6, RIB); // the same ribs a little further out across the middle part
  f.quad([m - .04, v - .16, d - .3], [n + .04, v - .16, d - .3], [n + .04, v - .16, e], [m - .04, v - .16, e], null, SOFFIT, P);
  f.quad([m - .04, top + .015, e], [n + .04, top + .015, e], [n + .04, top + .015, d - .1], [m - .04, top + .015, d - .1], null, ZINC, M.METAL);
  for (let i = 0; i < 3; i++) { // slab from below, floor and the top of the parapet: strips between the two halves of the path
    const p = path[i], q = path[i + 1], r = path[7 - i], s = path[6 - i];
    if (q[1] - p[1] < .01) continue;
    f.quad([p[0], v - .06, p[1]], [r[0], v - .06, r[1]], [s[0], v - .06, s[1]], [q[0], v - .06, q[1]], null, SOFFIT, P);
    f.quad([q[0], v + .06, q[1]], [s[0], v + .06, s[1]], [r[0], v + .06, r[1]], [p[0], v + .06, p[1]], null, SOFFIT, P);
  }
  const inner = path.map(([u, e], i) => [u + (i < 4 ? .1 : -.1), Math.max(0, e - (i === 0 || i === 7 ? 0 : .1))]);
  for (let i = 0; i < 7; i++) {
    const p = path[i], q = path[i + 1], r = inner[i + 1], s = inner[i];
    f.quad([p[0], top, p[1]], [q[0], top, q[1]], [r[0], top, r[1]], [s[0], top, s[1]], null, ZINC, M.METAL);
    f.quad([r[0], v + .06, r[1]], [s[0], v + .06, s[1]], [s[0], top, s[1]], [r[0], top, r[1]], null, RIB, P);
  }
}
/** Coat of arms over the gate: a shield with four fields. c: middle, v: its lowest point. */
function arms(f, c, v) {
  const col = hex('#a59d8e'), d = .15, row = [[0, .03], [.08, .17], [.22, .28], [.42, .35], [.9, .37]];
  for (let k = 0; k + 1 < row.length; k++) {
    const [y0, w0] = row[k], [y1, w1] = row[k + 1], a = v + y0, b = v + y1;
    f.quad([c - w0, a, d], [c + w0, a, d], [c + w1, b, d], [c - w1, b, d], null, col, P);
    f.quad([c - w0, a, 0], [c - w0, a, d], [c - w1, b, d], [c - w1, b, 0], null, mul(col, .8), P);
    f.quad([c + w0, a, d], [c + w0, a, 0], [c + w1, b, 0], [c + w1, b, d], null, mul(col, .8), P);
  }
  f.quad([c - .37, v + .9, d], [c + .37, v + .9, d], [c + .37, v + .9, 0], [c - .37, v + .9, 0], null, col, P);
  const raised = [[-.3, .55, -.06, .62], [-.3, .72, -.06, .8], [-.24, .5, -.16, .86], [.05, .5, .13, .86], [.05, .78, .3, .86], [.22, .55, .3, .78],
    [-.2, .2, -.04, .4], [.05, .3, .26, .37], [.1, .16, .17, .42]];
  for (const [x0, y0, x1, y1] of raised) f.box(c + x0, v + y0, c + x1, v + y1, d, d + .05, col, P);
  f.box(c - .012, v + .1, c + .012, v + .88, d, d + .025, mul(col, .6), P);
  f.box(c - .34, v + .45, c + .34, v + .47, d, d + .025, mul(col, .6), P);
}
/** The tall letters of the café as strokes: letter, then from and to in parts of the word's width and height. */
const MILU = [
  ['M', 0, 0, .05, 1], ['M', .1, .3, .15, 1], ['M', .2, 0, .25, 1], ['M', .05, .93, .2, 1],
  ['I', .36, 0, .42, 1],
  ['L', .53, 0, .59, 1], ['L', .59, 0, .71, .08],
  ['U', .8, 0, .85, 1], ['U', .95, 0, 1, 1], ['U', .85, 0, .95, .08],
];
/** Board of the café, square to the wall over its door, with the name on both sides, and the name in the two shop windows. */
function cafe(f) {
  const white = hex('#e9e7e2'), copper = hex('#b06a3c'), u = 4.27, t = .04, v0 = 2.42, v1 = 3.26, d0 = .1, d1 = .72;
  f.box(u - t, v0, u + t, v1, d0, d1, hex('#141416'), M.METAL);
  f.box(u - .015, 3.1, u + .015, 3.14, 0, d0, FRAME, M.METAL);
  const v = y => v0 + .12 + y * .6;
  for (const [, x0, y0, x1, y1] of MILU) {
    const r = u + t + .004, l = u - t - .004, right = x => d1 - .1 - x * .42, left = x => d0 + .1 + x * .42;
    f.quad([r, v(y0), right(x0)], [r, v(y0), right(x1)], [r, v(y1), right(x1)], [r, v(y1), right(x0)], null, white, P);
    f.quad([l, v(y0), left(x0)], [l, v(y0), left(x1)], [l, v(y1), left(x1)], [l, v(y1), left(x0)], null, white, P);
  }
  for (const a of [2, 5.78]) {
    for (const [c, x0, y0, x1, y1] of MILU) f.wall(a + x0 * .5, 2.16 + y0 * .66, a + x1 * .5, 2.16 + y1 * .66, 'ML'.includes(c) ? copper : white, P,
      undefined, -.24);
  }
}
/** Poster of the office in a window. u, v: its lower left corner. */
function poster(f, u, v, w, h) {
  const ink = hex('#7f8791'), d = -.33, top = v + h;
  f.box(u, v, u + w, top, d - .02, d, hex('#e6e9ec'), P);
  f.decal(u + .04, top - .08 - (w - .08) / 3, u + w - .04, top - .08, d + .004, S.l43_uris);
  for (let k = 0; k < 8; k++) f.wall(u + w * .12, top - .42 - k * .085, u + w * (k % 3 === 2 ? .6 : .88), top - .395 - k * .085, ink, P, undefined, d + .004);
}
function ground(f) {
  const L = f.L, top = 3.32, shop = { dp: .3, frame: FRAME, kind: 2, sill: .7, top: 3.02, transom: 2.1, bars: 2 }, g0 = 7.75, g1 = 12.95, gv = 3.24, deep = 5;
  row(f, [0, 3.55, 4.98, g0], 0, top, LOW, [{ ...shop, c: 2.35, w: 1.95 },
    { w: 1.15, sill: .16, top: 3.02, dp: .42, frame: FRAME, kind: 2, bars: 1, transom: 2.3, c: 4.27 }, { ...shop, c: 6.1, w: 2.1 }]);
  f.box(3.7, .16, 4.84, .75, -.42, -.33, FRAME, M.WOOD, undefined, 't'); // foot of the shop door
  f.box(3.6, 0, 4.95, .16, 0, .32, hex('#8b8780'), M.GRANITE, undefined, 'lrt');
  for (const [a, b, h] of [[.5, 3.45, .3], [5, 7.4, .42]]) { // wooden benches under the shop windows
    f.box(a, 0, b, h - .05, .06, .47, hex('#3d2f29'), M.WOOD, undefined, 'lr');
    f.box(a - .02, h - .05, b + .02, h, .06, .5, hex('#4a3a32'), M.WOOD);
  }
  for (const [a, b] of [[1.2, 3.45], [4.95, 7.3]]) { // awnings, open
    const cloth = hex('#b9a8ab'), hem = mul(cloth, .85), hi = 3.16, lo = 2.56, out = 1.05;
    f.quad([a, lo, out], [b, lo, out], [b, hi, .08], [a, hi, .08], null, cloth, P);
    f.quad([a, hi - .02, .08], [b, hi - .02, .08], [b, lo - .02, out], [a, lo - .02, out], null, hem, P);
    f.box(a, lo - .18, b, lo, out - .02, out, hem, P);
    f.quad([a, lo - .02, out], [a, lo, out], [a, hi, .08], [a, hi - .02, .08], null, hem, P);
    f.quad([b, lo, out], [b, lo - .02, out], [b, hi - .02, .08], [b, hi, .08], null, hem, P);
    f.quad([b, lo - .18, out - .02], [a, lo - .18, out - .02], [a, lo, out - .02], [b, lo, out - .02], null, hem, P);
    f.box(a, hi - .02, b, hi + .08, 0, .14, hex('#c9c8c4'), M.METAL);
  }
  f.box(4.9, 1.3, 5.08, 1.66, 0, .1, hex('#4d5054'), M.METAL);
  // gateway: white side walls, a flat ceiling, rough stone at the back
  f.wall(g0, gv, g1, top, LOW, P);
  const side = hex('#c6c4bd'), dark = hex('#4a4540');
  f.quad([g0, .45, 0], [g0, .45, -deep], [g0, gv, -deep], [g0, gv, 0], null, side, P);
  f.quad([g0, 0, 0], [g0, 0, -deep], [g0, .45, -deep], [g0, .45, 0], null, PLINTH, M.GRANITE);
  f.quad([g1, 0, -deep], [g1, 0, 0], [g1, gv, 0], [g1, gv, -deep], null, side, P);
  f.quad([g0, gv, -deep], [g1, gv, -deep], [g1, gv, 0], [g0, gv, 0], null, side, P);
  f.quad([g0, .02, 0], [g1, .02, 0], [g1, .02, -deep], [g0, .02, -deep], null, hex('#6b6864'), M.GRANITE);
  f.wall(g0, 0, g1, gv, dark, M.GRANITE, undefined, -deep);
  // iron gate: bars, and a row of points along the top
  const iron = [.03, .03, .032], n = 20, step = (g1 - g0) / n;
  for (let k = 0; k <= n; k++) {
    const u = g0 + k * step;
    f.box(u - .015, .06, u + .015, 1.72, -1.02, -1, iron, M.METAL, undefined, 'lr');
    if (k === n) continue;
    for (const [p, q] of [[u, u + step / 2], [u + step, u + step / 2]]) f.quad([p - .02, 1.72, -1], [p + .02, 1.72, -1], [q + .02, 2.12, -1],
      [q - .02, 2.12, -1], null, iron, M.METAL);
  }
  for (const v of [.3, .95, 1.5, 1.7]) f.box(g0, v, g1, v + .04, -1, -.97, iron, M.METAL);
  // right part: tall shop windows, set deep between pilasters with three bands
  const tall = { dp: .4, frame: FRAME, kind: 2, sill: .92, top: 3.1, bars: 1 }, piers = [17.2, 20.35, 23.5];
  f.wall(g1, 0, 14.4, top, LOW, P);
  row(f, [14.4, ...piers, L], 0, top, LOW, [15.68, 18.78, 21.93, 25].map(c => ({ ...tall, c, w: c === 25 ? 1.95 : 2.05 })));
  for (const c of piers) {
    for (let k = 0; k < 4; k++) f.box(c - .45, .9 + k * .575, c + .45, .9 + k * .575 + .545, 0, .2, LOW, P);
    f.box(c - .43, .9, c + .43, 3.14, 0, .16, mul(LOW, .8), P);
    f.box(c - .53, 3.16, c + .53, 3.28, 0, .27, LEDGE, P);
    f.box(c - .49, .5, c + .49, .68, 0, .1, LOW, P);
  }
  f.box(14.4, .68, L - .35, .78, 0, .11, LEDGE, P);
  f.box(14.4, .78, L - .35, .88, 0, .17, LEDGE, P);
  f.box(14.4, 0, L, .5, 0, .06, PLINTH, M.GRANITE, undefined, 'lrt');
  f.box(0, 0, g0, .32, 0, .05, PLINTH, M.GRANITE, undefined, 'lrt');
  // beside the gate: the number, the plate of the office and the bells; a no-entry sign on a bracket
  framed(f, [13.62, 1.6, 13.96, 2.02], 0, hex('#1d2a55'), hex('#e8e8e6'), S.l43_plate);
  if (BRANDS) {
    f.sign(13.5, .95, 14.15, 1.4, 0, S.l43_centrs, 0, .02, hex('#d9d6cd'));
    cafe(f);
    poster(f, 15.95, 1, .62, 1.25);
    poster(f, 17.95, 1.05, .68, 1.3);
  }
  f.box(13.05, 1.3, 13.2, 1.6, 0, .05, hex('#b9bcbe'), M.METAL);
  const [su, sv, sd] = [12.45, 2.72, .42];
  noEntry(f, su, sv, .32, sd);
  framed(f, [su - .28, sv - .72, su + .28, sv - .4], sd - .02, hex('#e8e8e6'), hex('#1b3f94'), S.l43_iznemot);
  f.m.tube(f.P(g1 + .05, sv, 0), f.P(su, sv, sd - .04), .025, .025, 6, ZINC, M.METAL);
  arms(f, 10.45, 3.42);
  for (const v of [.95, 1.55, 2.15, 2.75]) { // joints in the plaster of the piers
    for (const [a, b] of [[.1, 1.3], [7.2, g0], [g1, 14.4]]) f.wall(a, v, b, v + .018, JOINT, P, undefined, .008);
  }
  f.cornice([[.03, top], [.07, top + .02], [.07, top + .1], [0, top + .12]], LEDGE, 0, L, P);
}
function ribbon(f) {
  const L = f.L, a = 2.3, b = 24.3, n = 14, v0 = 4.68, v1 = 6, step = (b - a) / n;
  f.wall(0, 3.32, L, v0, LOW, P);
  f.wall(0, v1, L, 7.55, LOW, P);
  f.wall(0, v0, a, v1, LOW, P);
  f.wall(b, v0, L, v1, LOW, P);
  row(f, Array.from({ length: n + 1 }, (_, k) => a + k * step), v0, v1, LOW,
    Array.from({ length: n }, () => ({ w: 1.06, sill: v0 + .01, top: v1 - .01, dp: .32, frame: FRAME, bars: 1, transom: 5.45 })));
  for (let k = 0; k <= n; k++) { // joints in the plaster of the bands
    const u = a + k * step;
    f.wall(u, 3.94, u + .016, v0 - .16, JOINT, P, undefined, .008);
    f.wall(u, v1 + .16, u + .016, 6.98, JOINT, P, undefined, .008);
  }
  f.cornice([[.04, 3.72], [.1, 3.76], [.1, 3.82], [.17, 3.85], [.17, 3.9], [0, 3.93]], LEDGE, 0, L, P);
  f.box(a - .08, v0 - .15, b + .08, v0 - .08, 0, .08, LEDGE, P);
  f.box(a - .12, v0 - .08, b + .12, v0, 0, .15, LEDGE, P);
  f.box(a - .12, v1 + .06, b + .12, v1 + .15, 0, .16, LEDGE, P);
  f.cornice([[.03, 7], [.09, 7.04], [.09, 7.12], [.05, 7.16]], LEDGE, 0, L, P);
  f.cornice([[.05, 7.16], [.05, 7.35]], LOW, 0, L, P);
  f.cornice([[.05, 7.35], [.14, 7.42], [.19, 7.48], [.19, 7.55], [0, 7.58]], LEDGE, 0, L, P);
}
function upper(f) {
  const L = f.L, pane = { dp: .26, frame: FRAME, bars: 3 };
  const c8 = [-10.98, -7.85, -4.71, -1.57, 1.57, 4.71, 7.85, 10.98].map(u => L / 2 + u), mids = c8.slice(1).map((c, k) => (c + c8[k]) / 2);
  row(f, [0, ...mids, L], 7.55, FLOORS[0][0], WALL, c8.map(c => ({ ...pane, c, w: 1.95, sill: 7.62, top: 9.12, transom: 8.7 })));
  FLOORS.forEach(([v0, sill, top], k) => {
    const v1 = FLOORS[k + 1]?.[0] ?? EAVE, win = { ...pane, w: 1.9, sill, top, transom: top - .42, frame: k === 2 ? BROWN : FRAME },
      side = c => ({ ...win, c }), door = c => ({ ...win, c, sill: v0 + .12 });
    row(f, [0, mids[0], mids[1], MID[0]], v0, v1, WALL, [side(c8[0]), side(c8[1]), door(c8[2] - .05)]);
    row(f, [MID[1], mids[5], mids[6], L], v0, v1, WALL, [door(c8[5] + .05), side(c8[6]), side(c8[7])]);
    for (const c of [c8[0], c8[7]]) f.sill(c, 1.8, sill, LEDGE, .12);
    forward(f, OUT, () => {
      row(f, [MID[0], L / 2, MID[1]], v0, v1, WALL, [side(c8[3]), side(c8[4])]);
      for (const u of [-.18, .18]) f.wall(L / 2 + u - .06, top - .45, L / 2 + u + .06, top - .36, hex('#3b3733'), P, undefined, .008); // air holes
      for (const [u0, u1] of [[MID[0], c8[3] - .95], [c8[4] + .95, MID[1]]]) f.wall(u0, top, u1, top + .018, JOINT, P, undefined, .008);
    });
  });
  // sides of the middle part, and its ribbed top, higher than the roof edge
  const [a, b] = MID, foot = FLOORS[0][0], rib = 19.95, crown = 20.95, back = -1.6;
  f.quad([a, foot, 0], [a, foot, OUT], [a, EAVE, OUT], [a, EAVE, 0], null, WALL, P);
  f.quad([b, foot, OUT], [b, foot, 0], [b, EAVE, 0], [b, EAVE, OUT], null, WALL, P);
  f.box(a, EAVE, b, rib, back, OUT, WALL, P, undefined, 'lr');
  ribs(f, [[a, back], [a, OUT], [b, OUT], [b, back]], rib, crown, 5, RIB);
  f.box(a - .1, rib - .12, b + .1, rib, OUT - .05, OUT + .1, LEDGE, P);
  f.quad([b, EAVE, back], [a, EAVE, back], [a, crown, back], [b, crown, back], null, WALL, P);
  f.quad([a, crown, OUT], [b, crown, OUT], [b, crown, back], [a, crown, back], null, ZINC, M.ROOF_METAL);
  for (const [u0, u1] of [[0, a], [b, L]]) {
    ribs(f, [[u0, .02], [u1, .02]], EAVE - .5, EAVE - .1, 3, RIB);
    f.box(u0, EAVE - .1, u1, EAVE + .04, 0, .2, ZINC, M.METAL);
  }
  for (const [v] of FLOORS) balcony(f, v);
}
function front(f) {
  ground(f);
  ribbon(f);
  upper(f);
  f.pipe(.1, .1, EAVE - .1, .26);
  f.pipe(f.L - .1, .1, EAVE - .1, .26);
}
const LEFT = [915.79, -150.94], RIGHT = [935.3, -133.11]; // ends of the street front on the map
export default { id: 96291191, replaces: 'fronts', ownSigns: true, eave: EAVE, fronts: [[LEFT, RIGHT, front]] };
