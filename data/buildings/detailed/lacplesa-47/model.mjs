// Lāčplēša iela 47: house of the late 19th century, ochre with light grey trim over a charcoal shop floor with a half-sunk shop, a slate mansard with seven
// dormers.
// Measured: plan from the OpenStreetMap outline; upper roof edge 20.1 m from the laser scan of 2016; the front from Google Street View of April 2025,
// straightened on the width of the plan (data/photo-credits.json), to about 0.1 m; shop floor from pictures taken straight in front of it.
// Guessed: the depth of what stands forward, what lies in the gateway, and where the roof slope begins behind the main cornice.
// Signs: as in Google Street View of April 2025. LABI and tev.lv are trademarks of their owners, shown only because they are on the real building;
// `BRANDS=0 npm run cities` builds the house without them. The small blue plate beside the number cannot be read and is left blank.
import { M, hex, mul } from '../../../../tools/geom.mjs';
import { S } from '../../../../tools/drawn.mjs';
import { disc, dormer, framed, noEntry, onBoth } from '../lacplesa-43/plates.mjs';

const BRANDS = process.env.BRANDS !== '0';
const OCHRE = hex('#c0a06a');
const TRIM = hex('#c3c1ba');
const LINE = hex('#a7a69f');
const DARK = hex('#484d55');
const LEDGE = hex('#5b616a');
const FRAME = hex('#2c2422');
const SLATE = hex('#3a4252');
const WOOD = hex('#c3985a');
const IRON = hex('#565c64');
const STONE = hex('#77736d');
const RED = hex('#b3141f');
const WHITE = hex('#e6e6e4');
const P = M.PLASTER;
const EAVE = 20.1;
const TOP = 16.45;
const AT = [2.23, 4.57, 6.86, 9.08, 11.34, 13.3, 15.68]; // middles of the seven windows
const LOW = [2.2, 6.85, 11.3]; // the windows of the half-sunk shop
const LEFT = [935.57, -132.87];
const RIGHT = [948.39, -120.7]; // ends of the street front on the map

const cutsOf = L => [0, ...AT.slice(1).map((c, k) => (c + AT[k]) / 2), L];
const grooved = col => ({ col, mat: M.RUST, e: [0, 1, 0, 0] });
function windows(f, v0, v1, o) {
  const cuts = cutsOf(f.L);
  AT.forEach((c, k) => f.bay(cuts[k], cuts[k + 1], v0, v1, grooved(OCHRE), { c, w: 1.07, dp: .26, frame: FRAME, ...o, ...(o.at?.[k] ?? {}) }));
}
/** Flat arch over a window: wedge stones that lean outwards. */
function wedges(f, c, w, v, h, col) {
  const n = 7, d = .05;
  for (let k = 0; k < n; k++) {
    const a = c - w / 2 + k * w / n + .012, b = c - w / 2 + (k + 1) * w / n - .012, lean = u => u + (u - c) * .35;
    f.quad([a, v, d], [b, v, d], [lean(b), v + h, d], [lean(a), v + h, d], null, col, P);
    f.quad([a, v, 0], [b, v, 0], [b, v, d], [a, v, d], null, col, P);
  }
}
/** A field with a raised border. */
function panel(f, u0, v0, u1, v1, col, t = .05, d = .035) {
  f.box(u0, v0, u1, v0 + t, 0, d, col, P);
  f.box(u0, v1 - t, u1, v1, 0, d, col, P);
  f.box(u0, v0 + t, u0 + t, v1 - t, 0, d, col, P);
  f.box(u1 - t, v0 + t, u1, v1 - t, 0, d, col, P);
}
/** Curved metal roof over a door, from u = a to b. v: height of its ends. */
function canopy(f, a, b, v, rise, d, col) {
  const n = 10, at = k => [a + (b - a) * k / n, v + rise * (1 - (2 * k / n - 1) ** 2)];
  for (let k = 0; k < n; k++) {
    const p = at(k), q = at(k + 1);
    f.quad([...p, d], [...q, d], [...q, 0], [...p, 0], null, col, M.METAL);
    f.quad([p[0], p[1] - .03, 0], [q[0], q[1] - .03, 0], [q[0], q[1] - .03, d], [p[0], p[1] - .03, d], null, mul(col, .6), M.METAL);
    f.quad([p[0], p[1] - .05, d], [q[0], q[1] - .05, d], [q[0], q[1] + .02, d], [p[0], p[1] + .02, d], null, col, M.METAL);
  }
}
/** Iron fence with ball tops before a low window. */
function fence(f, c) {
  const a = c - .57, b = c + .57, d = .16;
  for (const v of [.25, .84]) {
    f.box(a, v, b, v + .025, d, d + .025, IRON, M.METAL);
    for (const u of [a, b - .025]) f.box(u, v, u + .025, v + .025, 0, d, IRON, M.METAL);
  }
  for (let k = 0; k <= 8; k++) {
    const u = a + .02 + k * (b - a - .04) / 8;
    f.box(u - .011, .14, u + .011, .97, d, d + .022, IRON, M.METAL, undefined, 'lr');
    f.box(u - .022, .95, u + .022, .995, d - .011, d + .033, IRON, M.METAL);
  }
}
function shopDoor(f) {
  const l = 4.12, r = 5.02, d = -.3;
  f.box(l, .04, r, .62, d, d + .08, RED, M.METAL);
  f.box(l + .08, .1, r - .08, .56, d + .08, d + .095, mul(RED, .8), M.METAL);
  f.box(r - .16, .82, r - .13, 1.06, d + .07, d + .11, WHITE, M.METAL);
  f.box(4.45, .95, 4.66, 1.24, d + .01, d + .02, WHITE, P); // opening hours, not readable
  if (BRANDS) f.decal(4.22, 1.58, 4.62, 1.69, d + .02, S.l47_www);
  canopy(f, 3.72, 5.5, 2.38, .2, .95, IRON);
  for (const u of [3.95, 5.24]) {
    f.box(u - .035, 0, u + .035, 2.4, .85, .92, IRON, M.METAL, undefined, 'lr');
    f.box(u - .012, .84, u + .012, .87, 0, .85, IRON, M.METAL);
    f.box(u - .012, .2, u + .012, .23, 0, .85, IRON, M.METAL);
    for (let k = 1; k < 6; k++) f.box(u - .01, .1, u + .01, .95, k * .14, k * .14 + .02, IRON, M.METAL, undefined, 'lr');
  }
}
function houseDoor(f) {
  const l = 8.57, r = 9.61, m = 8.85, d = -.38, wood = hex('#33292a'), raised = mul(wood, 1.25);
  f.box(l, .22, r, 2.38, d - .02, d + .04, wood, M.WOOD);
  f.box(m - .012, .22, m + .012, 2.38, d + .04, d + .06, mul(wood, .5), M.WOOD);
  for (const [a, b] of [[.42, .85], [.95, 1.75], [1.85, 2.15]]) {
    f.box(m + .1, a, r - .1, b, d + .04, d + .06, raised, M.WOOD);
    if (a < 1.8) f.box(l + .06, a, m - .06, b, d + .04, d + .06, raised, M.WOOD);
  }
  f.box(m + .04, 1.03, m + .08, 1.24, d + .04, d + .075, WHITE, M.METAL);
  f.decal(9, 2.29, 9.26, 2.375, d + .045, S.l47_flats);
  f.box(8.35, 0, 10.05, .22, 0, .6, STONE, M.GRANITE, undefined, 'lrt');
  canopy(f, 8.2, 10.1, 2.26, .48, .8, hex('#4c4448'));
}
function gateway(f, g0, g1, gv) {
  const deep = 4.5, side = mul(DARK, .9), iron = [.035, .035, .04], d = -.55, mid = (g0 + g1) / 2 + .05;
  f.quad([g0, 0, 0], [g0, 0, -deep], [g0, gv, -deep], [g0, gv, 0], null, side, P);
  f.quad([g1, 0, -deep], [g1, 0, 0], [g1, gv, 0], [g1, gv, -deep], null, side, P);
  f.quad([g0, gv, -deep], [g1, gv, -deep], [g1, gv, 0], [g0, gv, 0], null, side, P);
  f.quad([g0, .02, 0], [g1, .02, 0], [g1, .02, -deep], [g0, .02, -deep], null, STONE, M.GRANITE);
  f.wall(g0, 0, g1, gv, hex('#4a453e'), P, undefined, -deep);
  for (let k = 0; k < 22; k++) { // two leaves: sheet metal below, bars above
    const u = g0 + .06 + k * (g1 - g0 - .12) / 21;
    f.box(u - .014, .7, u + .014, 2.25, d, d + .03, iron, M.METAL, undefined, 'lr');
  }
  f.box(g0, .06, g1, .74, d, d + .02, iron, M.METAL);
  for (const v of [.06, .74, 2.22]) f.box(g0, v, g1, v + .06, d, d + .05, iron, M.METAL);
  for (const u of [g0, mid - .05, mid + .95, g1 - .06]) f.box(u, .06, u + .06, 2.26, d, d + .05, iron, M.METAL);
  f.box(mid + .04, .85, mid + .08, 1.08, d + .05, d + .08, WHITE, M.METAL);
  framed(f, [15.3, 2.31, 15.95, 2.64], d + .05, hex('#dcdcd8'), hex('#5a5e62'), S.l47_iznemot);
  noEntry(f, 15.28, 1.97, .27, d + .09);
}
function ground(f) {
  const L = f.L, low = 2.12, top = 2.8, g0 = 14.23, g1 = 16.93, gv = 2.74, wall = grooved(DARK), pane = { frame: FRAME, kind: 2, dp: .3 };
  const list = [{ ...pane, c: LOW[0], w: .9, sill: .43, top: 1.51, bars: 1 }, { ...pane, c: 4.57, w: .97, sill: .04, top: 1.85, bars: 1, frame: RED },
    { ...pane, c: LOW[1], w: .9, sill: .43, top: 1.51, bars: 1 }, { ...pane, c: 9.09, w: 1.04, sill: .22, top: 2.38, dp: .42, bars: 1 },
    { ...pane, c: LOW[2], w: .9, sill: .43, top: 1.51, bars: 1 }];
  const cuts = [0, 3.4, 5.6, 8.2, 10.1, g0];
  list.forEach((o, k) => {
    if (k === 3) return f.bay(cuts[k], cuts[k + 1], 0, top, wall, o);
    f.bay(cuts[k], cuts[k + 1], 0, low, wall, o);
    f.wall(cuts[k], low, cuts[k + 1], top, DARK, P);
  });
  f.wall(g0, gv, g1, top, DARK, P);
  f.wall(g1, 0, L, low, DARK, M.RUST, [0, 1, 0, 0]);
  f.wall(g1, low, L, top, DARK, P);
  for (const [a, b] of [[0, 8.5], [9.68, 13.9], [17.02, L]]) f.cornice([[.03, 1.94], [.09, 1.98], [.09, 2.06], [.17, 2.1], [0, 2.17]], LEDGE, a, b, P);
  f.cornice([[.04, 2.78], [.12, 2.82], [.12, 2.88], [.2, 2.92], [.2, 2.96], [0, 3.04]], LEDGE, 0, L, P);
  for (const [a, b] of [[0, 4.1], [5.04, 8.35], [10.05, g0], [g1, L]]) f.box(a, 0, b, .16, 0, .06, DARK, M.GRANITE, undefined, 'lrt');
  for (const c of [LOW[0], 11.52, 13.1]) panel(f, c - .62, 2.26, c + .62, 2.7, LEDGE);
  for (const c of LOW) fence(f, c);
  shopDoor(f);
  houseDoor(f);
  gateway(f, g0, g1, gv);
  // plates: number, a blue one, hydrant and survey mark
  framed(f, [10.18, 2.32, 10.42, 2.64], 0, hex('#16224f'), WHITE, S.l47_plate);
  f.box(10.5, 2.41, 10.84, 2.54, 0, .02, hex('#1c48a8'), M.METAL);
  f.sign(13.95, 2.43, 14.15, 2.63, 0, S.l47_hydrant, 0, .02, RED);
  disc(f, 17.25, 1.72, .11, .03, WHITE);
  f.pipe(17.2, .05, 1.1, .1);
  f.box(17.12, .42, 17.28, .56, .04, .18, hex('#c98f1e'), M.METAL);
  if (BRANDS) shopSigns(f);
}
function shopSigns(f) {
  f.sign(5.52, 2.2, 8.18, 2.39, .02, S.l47_bar, .25, .1, RED);
  f.sign(6.24, 2.39, 7.5, 2.74, .02, S.l47_labi, .3, .06);
  for (const [c, id] of [[LOW[0], 'l47_ienac'], [LOW[1], 'l47_tev'], [LOW[2], 'l47_ienac']]) f.sign(c - .43, .83, c + .43, 1.45, -.24, S[id], 0, .02, WHITE);
  const u = .42, t = .1, v0 = 3.12, v1 = 3.9, d0 = .14, d1 = .7; // box square to the wall at the left corner
  f.box(u - t, v0, u + t, v1, d0, d1, RED, M.METAL);
  onBoth(f, u - t - .004, u + t + .004, v0, v1, d0, d1, S.l47_blade);
  for (const v of [3.3, 3.7]) f.box(u - .02, v, u + .02, v + .04, 0, d0, IRON, M.METAL);
}
function mezzanine(f) {
  const L = f.L, top = 4.93;
  windows(f, 3.04, 5.88, { sill: 3.1, top, at: { 6: { sill: 3.71 } } });
  for (const c of AT) wedges(f, c, 1.4, top + .02, .45, mul(OCHRE, 1.05));
  f.sill(AT[6], 1.07, 3.71, OCHRE, .12);
  panel(f, AT[6] - .55, 3.1, AT[6] + .55, 3.58, mul(OCHRE, 1.05));
  f.cornice([[.03, 5.84], [.09, 5.9], [.11, 6], [.24, 6.1], [.26, 6.18], [0, 6.24]], LINE, 0, L, P);
}
/** Half-round gable with a fan in it, on two pilasters. */
function arched(f, c) {
  for (const s of [-1, 1]) {
    const u = c + s * .74;
    f.box(u - .16, 6.24, u + .16, 6.8, 0, .1, TRIM, P);
    f.box(u - .1, 6.34, u + .1, 6.7, .1, .12, mul(TRIM, 1.05), P);
    f.pilaster(u, .27, 6.95, 9.12, .13, TRIM);
    for (const k of [-.07, 0, .07]) f.box(u + k - .018, 7.75, u + k + .018, 8.75, .13, .15, mul(TRIM, .82), P);
  }
  f.box(c - .52, 6.34, c + .52, 6.7, 0, .05, TRIM, P);
  f.box(c - .6, 8.61, c + .6, 9.12, 0, .07, TRIM, P);
  f.cornice([[.1, 9.12], [.16, 9.18], [.16, 9.24], [.28, 9.32], [.28, 9.38], [0, 9.42]], TRIM, c - .92, c + .92, P);
  f.shell(c, 9.42, 1.1, .5, .02, TRIM);
  f.ring(c, 9.4, 1.1, .5, .19, .2, TRIM, P);
}
function upper(f) {
  const L = f.L;
  windows(f, 6.24, 10.2, { sill: 6.97, top: 8.61 });
  f.cornice([[.03, 6.78], [.1, 6.82], [.12, 6.9], [0, 6.95]], LINE, 0, L, P);
  for (const c of AT) arched(f, c);
  f.cornice([[.03, 10.16], [.1, 10.22], [.17, 10.32], [.17, 10.38], [0, 10.44]], LINE, 0, L, P);
  windows(f, 10.44, 13.5, { sill: 10.47, top: 11.79 });
  for (const c of AT) {
    f.trim(c, 1.07, 10.47, 11.79, .22, .08, TRIM);
    f.box(c - .72, 12.01, c + .72, 12.45, 0, .07, TRIM, P);
    f.box(c - .45, 12.12, c + .45, 12.34, .07, .1, mul(TRIM, 1.05), P);
  }
  for (const [a, b] of [...[0, 1, 2, 3, 6].map(k => [AT[k], AT[k]]), [AT[4], AT[5]]]) { // one hood spans the pair before the last window
    f.cornice([[.06, 12.45], [.12, 12.52], [.28, 12.66], [.3, 12.76], [0, 12.84]], TRIM, a - .74, b + .74, P);
  }
  f.cornice([[.03, 13.46], [.1, 13.52], [.16, 13.62], [.16, 13.68], [0, 13.74]], LINE, 0, L, P);
  windows(f, 13.74, 15.9, { sill: 13.76, top: 15.07 });
  for (const c of AT) f.trim(c, 1.07, 13.76, 15.07, .24, .08, TRIM, .04);
  f.wall(0, 15.9, L, TOP, TRIM, P);
  f.cornice([[.03, 15.5], [.07, 15.54], [.07, 15.62], [.02, 15.64]], TRIM, 0, L, P);
  f.dentils(15.98, 16.06, .02, .1, .16, .09, TRIM);
  const n = 15;
  for (let k = 0; k < n; k++) f.bracket(.45 + k * (L - .9) / (n - 1), 15.68, 16.14, .15, .5, TRIM);
  f.cornice([[.12, 16.06], [.5, 16.14], [.54, 16.22], [.62, 16.34], [.62, 16.42], [0, 16.47]], TRIM, 0, L, P);
}
function mansard(f) {
  const L = f.L;
  f.quad([0, TOP - .05, .12], [L, TOP - .05, .12], [L, EAVE, 0], [0, EAVE, 0], [[0, 0], [L, 0], [L, 3.6], [0, 3.6]], SLATE, M.ROOF_METAL);
  for (const c of AT) dormer(f, c, 1.4, 16.75, 18.35, .42, WOOD, FRAME);
}
function front(f) {
  ground(f);
  mezzanine(f);
  upper(f);
  mansard(f);
  f.pipe(.1, .1, 15.7, .2);
  f.pipe(f.L - .1, .1, 15.7, .2);
}
export default { id: 96291192, replaces: 'fronts', ownSigns: true, eave: EAVE, fronts: [[LEFT, RIGHT, front]] };
