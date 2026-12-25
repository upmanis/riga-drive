// Aleksandra Čaka iela 39, the corner house at Lāčplēša iela: late 19th century, sandy plaster in blocks with white window frames, a dark metal mansard
// with gabled dormers.
// Measured: plan from the OpenStreetMap outline; roof edge 14.2 m from the laser scan of 2016; the side on Lāčplēša iela from Google Street View of April
// 2025, straightened on the width of the plan (data/photo-credits.json), to about 0.1 m, checked against a picture of September 2022.
// The side on Aleksandra Čaka iela is seen only at a sharp angle in 2022: seven windows on each floor and a middle part with an attic are real, their exact
// places and the openings of its ground floor are a guess. Its colours are taken from the other side.
// Signs: KEBAB HUT, as in Google Street View of April 2025, is a trademark of its owner, shown only because it is on the real building; `BRANDS=0 npm run
// cities` leaves it out.
import { M, hex, mul } from '../../../../tools/geom.mjs';
import { S } from '../../../../tools/drawn.mjs';
import { dormer } from '../lacplesa-43/plates.mjs';

const BRANDS = process.env.BRANDS !== '0';
const WALL = hex('#cdaa86');
const LOW = hex('#c9a673');
const ROUGH = hex('#b58f68');
const WHITE = hex('#cfd1d3');
const METAL = hex('#3b404b');
const FRAME = hex('#2b2422');
const STEP = hex('#66635f');
const P = M.PLASTER;
const EAVE = 14.2;
const TOP = 11.55;
const LAC = [2.43, 5.95, 9.4]; // middles of the windows on Lāčplēša iela
const CAKA = [2, 4.75, 7.5, 10.04, 12.6, 15.3, 18.05];
const MIDDLE = [8.8, 11.28]; // the part of the side on Čaka iela that stands forward
const START = [948.52, -120.6];
const CORNER = [957.52, -112.18];
const END = [971.88, -126.21];

const cutsOf = (f, at) => [0, ...at.slice(1).map((c, k) => (c + at[k]) / 2), f.L];
/** Rough blocks beside an opening, one in every second course. */
function blocks(f, l, r, v0, v1) {
  for (let v = v0; v + .26 < v1; v += .56) {
    f.box(l - .42, v, l, v + .26, 0, .035, ROUGH, M.STONE);
    f.box(r, v, r + .42, v + .26, 0, .035, ROUGH, M.STONE);
  }
}
/** Two courses of rough blocks in the wall of the ground floor. */
function courses(f, a, b) {
  const n = Math.max(1, Math.round((b - a) / 1.05)), w = (b - a) / n;
  for (const v of [1.42, 2.48]) {
    for (let k = 0; k < n; k++) f.box(a + k * w + .03, v, a + (k + 1) * w - .03, v + .5, 0, .06, ROUGH, M.STONE);
  }
}
/** Ground floor. doors: which of the openings are doors. */
function ground(f, at, doors) {
  const cuts = cutsOf(f, at), top = 2.95, w = 1.1;
  at.forEach((c, k) => {
    const door = doors.includes(k);
    const pane = { c, w, sill: door ? .24 : .88, top, dp: .3, frame: FRAME, kind: 2, bars: 1, transom: door ? 2.46 : undefined };
    f.bay(cuts[k], cuts[k + 1], 0, 3.95, { col: LOW, mat: P }, pane);
    f.trim(c, w, door ? .3 : .95, top, .2, .07, LOW);
    f.box(c - .19, top + .02, c + .19, top + .56, 0, .13, ROUGH, M.STONE);
    if (door) {
      f.box(c + w / 2 - .32, .24, c + w / 2 - .27, 2.42, -.3, -.2, FRAME, M.METAL);
      f.box(c - w / 2, .24, c + w / 2, .42, -.3, -.22, FRAME, M.METAL);
      f.box(c - .85, 0, c + .85, .1, 0, .75, STEP, M.GRANITE, undefined, 'lrt');
      f.box(c - .7, .1, c + .7, .24, 0, .45, STEP, M.GRANITE, undefined, 'lrt');
    }
  });
  const edges = [0, ...at.flatMap(c => [c - w / 2 - .24, c + w / 2 + .24]), f.L];
  for (let k = 0; k < edges.length; k += 2) if (edges[k + 1] - edges[k] > .35) courses(f, edges[k], edges[k + 1]);
  let from = 0; // foot with a metal ledge, open at the doors
  for (const k of [...doors, null]) {
    const to = k === null ? f.L : at[k] - w / 2 - .02;
    f.box(from, 0, to, .74, 0, .1, mul(LOW, .92), P, undefined, 'lrt');
    f.box(from, .74, to, .8, 0, .17, hex('#6a6866'), M.METAL);
    if (k !== null) from = at[k] + w / 2 + .02;
  }
}
function belt(f, at) {
  f.wall(0, 3.95, f.L, 4.7, LOW, P);
  f.cornice([[.04, 3.6], [.1, 3.68], [.12, 3.8], [.24, 3.9], [.26, 3.98], [0, 4.04]], LOW, 0, f.L, P);
  for (const c of at) {
    for (const s of [-1, 1]) f.box(c + s * .7 - .17, 4.06, c + s * .7 + .17, 4.58, 0, .08, LOW, P);
    f.box(c - .46, 4.14, c + .46, 4.5, 0, .035, mul(LOW, 1.06), P);
  }
  f.cornice([[.05, 4.56], [.1, 4.62], [.2, 4.7], [.2, 4.76], [0, 4.82]], LOW, 0, f.L, P);
  f.box(0, 4.82, f.L, 4.9, 0, .06, WHITE, P);
}
/** The two upper floors. blind: windows that are walled up. */
function upper(f, at, blind) {
  const cuts = cutsOf(f, at), w = 1, wall = { col: WALL, mat: M.RUST, e: [0, 0, 0, 0] };
  at.forEach((c, k) => {
    const [a, b] = [cuts[k], cuts[k + 1]];
    if (blind.includes(k)) {
      f.wall(a, 4.7, b, TOP, WALL, M.RUST, [0, 0, 0, 0]);
      f.wall(c - w / 2, 4.9, c + w / 2, 6.67, WALL, P, undefined, .01);
      f.wall(c - w / 2, 8.3, c + w / 2, 10.12, WALL, P, undefined, .01);
    } else {
      f.bay(a, b, 4.7, 7.6, wall, { c, w, sill: 4.88, top: 6.67, dp: .24, frame: FRAME, reveal: WHITE });
      f.bay(a, b, 7.6, TOP, wall, { c, w, sill: 8.3, top: 9.95, rise: .2, dp: .24, frame: FRAME, reveal: WHITE });
    }
    // second floor: fluted pilasters, a band with teeth and a gable
    for (const s of [-1, 1]) {
      const u = c + s * (w / 2 + .14);
      f.box(u - .14, 4.84, u + .14, 6.8, 0, .1, WHITE, P);
      f.box(u - .17, 4.84, u + .17, 5.1, 0, .13, WHITE, P);
      for (const q of [-.07, 0, .07]) f.box(u + q - .015, 5.2, u + q + .015, 6.4, .1, .115, mul(WHITE, .84), P);
    }
    f.box(c - .78, 6.68, c + .78, 6.98, 0, .11, WHITE, P);
    f.dentils(6.98, 7.06, .1, .18, .11, .06, WHITE, c - .8, c + .8);
    f.pediment(c, 2.05, 7.08, .62, .3, WHITE);
    blocks(f, c - .8, c + .8, 5.05, 6.8);
    // third floor: frame with a keystone under a straight hood, sill on brackets
    f.trim(c, w, 8.3, 10.2, .24, .08, WHITE);
    f.ring(c, 9.95, w, .2, .14, .1, WHITE, P);
    f.box(c - .1, 10.12, c + .1, 10.46, 0, .16, WHITE, P);
    for (const s of [-1, 1]) f.bracket(c + s * .64, 10.2, 10.62, .15, .22, WHITE);
    f.cornice([[.12, 10.6], [.24, 10.66], [.28, 10.76], [0, 10.82]], WHITE, c - .78, c + .78, P);
    f.box(c - .92, 8.14, c + .92, 8.28, 0, .2, WHITE, P);
    for (const s of [-1, 1]) f.bracket(c + s * .66, 7.92, 8.14, .15, .16, WHITE);
    blocks(f, c - .78, c + .78, 8.4, 10.1);
  });
}
function crown(f, at, dormers) {
  const L = f.L;
  f.cornice([[.03, 10.98], [.06, 11], [.06, 11.06], [0, 11.08]], WHITE, 0, L, P);
  f.dentils(11.18, 11.27, .03, .12, .13, .07, WHITE);
  f.cornice([[.1, 11.27], [.16, 11.32], [.34, 11.42], [.42, 11.5], [.42, 11.58], [0, 11.62]], WHITE, 0, L, P);
  f.quad([-.1, TOP, .1], [L + .1, TOP, .1], [L, EAVE, 0], [0, EAVE, 0], [[0, 0], [L, 0], [L, 2.65], [0, 2.65]], METAL, M.ROOF_METAL);
  f.box(0, EAVE - .1, L, EAVE + .02, 0, .16, METAL, M.METAL);
  for (const c of dormers) dormer(f, c, 1.5, 11.75, 13.2, .4, METAL, FRAME);
}
function lacplesa(f) {
  ground(f, LAC, [1]);
  belt(f, LAC);
  upper(f, LAC, [2]);
  crown(f, LAC, LAC);
  f.pipe(.12, .1, 11.3, .14);
  // empty bracket of an older sign
  f.box(4.02, 3.36, 4.62, 3.39, .3, .33, FRAME, M.METAL);
  for (const u of [4.14, 4.46]) f.box(u, 2.95, u + .025, 3.37, .3, .325, FRAME, M.METAL);
  f.box(4.3, 3.37, 4.33, 3.4, 0, .3, FRAME, M.METAL);
  if (BRANDS) for (const c of LAC) f.sign(c - .53, 2.5, c + .53, 2.9, -.24, S.l48_kebab, .15, .03, hex('#e4e4e6'));
}
function caka(f) {
  const [a, b] = MIDDLE, d = .12, mid = CAKA[3];
  ground(f, CAKA, [1, 3]);
  belt(f, CAKA);
  upper(f, CAKA, []);
  crown(f, CAKA, CAKA.filter(c => c !== mid));
  for (const u of [a, b - .3]) f.box(u, 4.9, u + .3, 11.1, 0, d, WALL, M.RUST, [0, 0, 0, 0]); // edges of the middle part
  // its attic, a storey higher, with a small window and a gable
  f.box(a, TOP, b, 13.75, 0, .3, WALL, P);
  f.box(mid - .32, 12.15, mid + .32, 12.95, .3, .33, FRAME, M.WOOD);
  f.cornice([[.32, 13.5], [.42, 13.6], [.46, 13.72], [0, 13.8]], WHITE, a, b, P);
  f.pediment(mid, 2, 13.8, .55, .4, WHITE);
}
export default { id: 96291193, replaces: 'fronts', eave: EAVE, fronts: [[START, CORNER, lacplesa], [CORNER, END, caka]] };
