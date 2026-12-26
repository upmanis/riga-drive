// Passenger terminal of Riga airport: hall of 1974 with its raised road, link, north block, south block, piers B and C, round satellite, low boxes
// on the apron side and the arrivals building below the raised road. Heights are metres above sea level; u runs along the front of the hall from north to
// south, v from it towards the road.
// Plan: OpenStreetMap. Measured in the laser scan of 2016: every roof with its slopes, the turned-up eaves of the hall, the folds of the satellite, plant on
// the roofs, the raised road. Colours and materials of the roofs: open aerial photographs of the state (LĢIA).
// By eye from open photographs (data/photo-credits.json). Of 2016 and 2019: the front of the hall with its stone band, uprights, white entrances and
// letters, the link, the flush glass of the north block, the arrivals building with its barrel of glass, fins and white band. An older one: the south end of
// the arrivals building with its porch. One from the apron: the satellite, the south side of pier B, the dark glass of the hall with RĪGA above it.
// Guesses: the south block, pier C and the connector (made like pier B), the low boxes, the west side of the north block. Whether the letters on the roof
// have changed since 2019 is not known. The gangways and bridges to the planes are not part of this model.
import { M, hex, mul } from '../../../../tools/geom.mjs';
import { Face } from '../../../../tools/face.mjs';
import { S } from '../../../../tools/drawn.mjs';
import { letters, pane, range, reseed, slabs } from '../central-station/kit.mjs';
import { Frame, doors, glazed, panels } from './kit.mjs';
const WHITE = hex('#dfe1e1');
const CONCRETE = hex('#b9b8b2');
const LIGHT = hex('#c6ccd0');
const BLUE = hex('#8a9fad');
const FRAME = hex('#4a5359');
const DARK = hex('#33383d');
const PLINTH = hex('#77797a');
const ROOF = hex('#41464c');
const RIBBED = hex('#aeb3b6');
const SHEET = hex('#e3e5e4');
const STONE = hex('#c6c6c1');
const STEEL = hex('#8b9196');
const UPRIGHT = hex('#6d747c');
const BOARD = hex('#d3d7d8');
const FIN = hex('#7d7a74');
const JOINT = hex('#26303a');
const TEAL = hex('#2b3d42');
const SIGN = hex('#1d2f86');
/** foot of the walls, below the lowest ground; the apron; the raised road; its landing */
const FOOT = 8.6;
const APRON = 10;
const DECK = 13.62;
/** v of the boarding bridges at each long wall of the piers, from data/airport-stands.json: the wall has a door there */
const GATES = {
  Bn: [-163.5, -122.9, -82.3],
  Bs: [-202.0, -159.2],
  Cn: [-199.8, -159.7, -112.5, -74.1],
  Cs: [-207.0, -151.3, -103.4],
};
/** outline of the terminal on the ground: the one of the map without the boarding bridges, which cars and vans pass under */
const BODY = [
  [-65.9, -36.1], [-65.8, -44.1], [-120.4, -43.9], [-120.7, -31.1], [-193.4, -30.6], [-193.2, -36.8], [-240.2, -36.9], [-240.1, -24.4], [-270.9, -24.2],
  [-271, -237.6], [-240.4, -237.8], [-239.9, -52.2], [-197.4, -52.5], [-197.2, -57.6], [-167.1, -57.2], [-167.2, -52.6], [-69.1, -54.5], [-7.3, -54.6],
  [-6.2, -56.6], [-.1, -59.5], [16.2, -59.5], [17.3, -83.7], [17.3, -205.7], [34.2, -205.7], [34.4, -62.7], [36.6, -57.9], [51.1, -66], [61, -72],
  [59.8, -84.6], [60.7, -89.3], [66.6, -98.1], [73.1, -102.1], [80.6, -103.5], [87.7, -102.3], [94.4, -98.4], [99.2, -92.5], [101.8, -83.3],
  [100.7, -75.5], [94.7, -66.7], [88.8, -62.7], [83.6, -61.5], [83.9, -49.5], [107.9, -51.7], [107.9, -56.7], [162.7, -56.1], [162.1, -6.3], [143.8, -6.1],
  [122.4, -3], [122.3, -6.4], [113.3, -6.5], [113.3, 0], [0, 0], [0, -3.9], [-11.1, -5.6], [-11, -1.6], [-67.7, 1.9],
];
/** columns of the porch at the south end of the arrivals building */
const PORCH = [[94.6, 16.8], [94.6, 22.9], [88.2, 16.8], [88.2, 22.9]];
/** the parapet between the raised road and the arrivals building, open at the footbridges */
const PARAPET = [[0, 40.4], [45.4, 70.2], [75.2, 112]];
const BRANDS = process.env.BRANDS !== '0';

function build({ mesh, base = 9.9 }) {
  reseed(.43);
  const F = new Frame(mesh, [-8103.1, 3221.4], [-.08742, .99617], base);
  const lights = [];
  const lamp = (p, s) => lights.push([p[0], p[1], p[2], s]);
  /** Grey plant room with ribs, as on the hall: walls and a low gable */
  const plant = (u0, u1, v0, v1, y0, y1, col = RIBBED) => {
    F.block(u0, u1, v0, v1, y0, y1 - .35, col, M.ROOF_METAL, 'nesw');
    const c = (v0 + v1) / 2;
    for (const v of [v0, v1]) F.plate([[u0, v, y1 - .35], [u1, v, y1 - .35], [u1, c, y1], [u0, c, y1]], [0, v - c, 3], col, M.ROOF_METAL);
    for (const u of [u0, u1]) F.plate([[u, v0, y1 - .35], [u, v1, y1 - .35], [u, c, y1], [u, c, y1]], [u - (u0 + u1) / 2, 0, 0], col, M.METAL);
  };
  /** air handling unit: casing, dark louvres, fans on top */
  const unit = (u0, u1, v0, v1, y0, h) => {
    F.block(u0, u1, v0, v1, y0 + .2, y0 + h, LIGHT);
    const s = F.sides(u0, u1, v0, v1);
    for (const f of [s.e, s.w]) f.wall(.25, y0 + .45, f.L - .25, y0 + h - .25, DARK, M.METAL, undefined, .01);
    const along = u1 - u0 > v1 - v0;
    const n = Math.max(1, Math.round(Math.max(u1 - u0, v1 - v0) / 1.5));
    for (let k = 0; k < n; k++) {
      const t = (k + .5) / n;
      const p = F.P(along ? u0 + (u1 - u0) * t : (u0 + u1) / 2, along ? (v0 + v1) / 2 : v0 + (v1 - v0) * t, y0 + h);
      mesh.lathe(p, [[.42, 0], [.42, .16], [0, .16]], 10, DARK, M.METAL);
    }
  };
  const vent = (u, v, y, h = 1) => mesh.lathe(F.P(u, v, y), [[.22, 0], [.22, h], [.36, h], [.36, h + .25], [0, h + .32]], 8, LIGHT, M.METAL);

  // ---------- the hall of 1974 ----------
  const L = 113.4;
  /** underside of the stone band */
  const BAND = 19.55;
  const DOORS = [15, 42.4, 71.8, 99];
  {
    // roof: a shallow trough, up at both long sides; the turned-up edges are measured
    const cut = [[-41.6, 22.35], [-38.4, 21.85], [-25, 21.7], [-8, 21.8], [-3.2, 22.1], [-.3, 22.32]];
    for (let k = 0; k + 1 < cut.length; k++) {
      const [[v0, y0], [v1, y1]] = [cut[k], cut[k + 1]];
      F.plate([[0, v0, y0], [L, v0, y0], [L, v1, y1], [0, v1, y1]], [0, 0, 1], ROOF, M.ROOF_FLAT);
    }
    // landside: glass from the pavement of the raised road up to a broad band of pale stone, which stands 4 m further out
    const f = F.face([L, -4], [0, -4]);
    f.wall(0, FOOT, L, DECK + .12, PLINTH, M.GRANITE);
    glazed(f, 0, L, [DECK + .12, 16.1, 16.85, 18.9, BAND + .1],
      { step: 1.99, col: UPRIGHT, big: 1, deep: .16, t: .1, mirror: .3, kind: (i, k) => k === 0 && i % 7 === 3 ? 0 : 2 });
    for (let u = 0; u <= L; u += L / 19) f.box(Math.max(0, u - .13), DECK, Math.min(L, u + .13), BAND, .02, .3, UPRIGHT, M.METAL, undefined, 'lr');
    F.under(0, L, -4, 0, BAND, mul(LIGHT, .8), M.METAL);
    const e = F.face([L, 0], [0, 0]);
    e.wall(0, BAND, L, BAND + .24, STEEL, M.METAL);
    slabs(e, 0, BAND + .24, L, 22.36, STONE, { h: .68, w: 1.9, tone: .12 });
    for (const u of range(0, L, 9).slice(1, -1)) e.wall(u - .03, BAND + .24, u + .03, 22.36, mul(STONE, .4), M.STONE, undefined, .006);
    e.box(-.05, 22.36, L + .05, 22.46, -.5, .08, STEEL, M.METAL, undefined, 'lrtb');
    F.plate([[0, -.5, 22.1], [L, -.5, 22.1], [L, -.5, 22.46], [0, -.5, 22.46]], [0, -1, 0], STEEL, M.METAL);
    for (const u of range(.3, L - .3, 48)) mesh.tube(F.P(u, -.2, 22.4), F.P(u, -.2, 22.75), .025, .025, 4, STEEL, M.METAL);
    mesh.tube(F.P(.3, -.2, 22.75), F.P(L - .3, -.2, 22.75), .03, .03, 4, STEEL, M.METAL);
    // entrances: a frame of white stone, sliding doors, a black sign with yellow letters
    for (const u of DOORS) {
      const c = L - u;
      const [a, b, h, d] = [c - 3.4, c + 3.4, DECK + 3.55, 1.5];
      f.box(a, DECK - .1, a + .95, h, 0, d, STONE, M.STONE, undefined, 'lrt');
      f.box(b - .95, DECK - .1, b, h, 0, d, STONE, M.STONE, undefined, 'lrt');
      f.box(a + .95, DECK + 2.62, b - .95, h, 0, d, STONE, M.STONE, undefined, 'tb');
      glazed(f, a + .95, b - .95, [DECK + .03, DECK + 1.05, DECK + 2.62], { step: 1.22, col: UPRIGHT, d: d - .35, mirror: .15, kind: () => 2 });
      f.sign(c - 1.35, DECK + 2.72, c + 1.35, DECK + 3.26, d, S.airport_departures, .6, .08);
      lamp(f.P(c, DECK + 2.5, d + .9), .8);
    }
    for (let k = 0; k < 9; k++) if (k % 2 === 0) lamp(F.P(7.5 + k * 12.3, -2, BAND - .3), .7);
    // the ends of the overhang
    const side = F.sides(0, L, -4, 0);
    for (const g of [side.n, side.s]) slabs(g, 0, BAND, g.L, 22.3, STONE, { h: .68, w: 1.9 });
    // ends of the hall
    const E = F.sides(0, L, -47, -4);
    E.n.wall(0, FOOT, E.n.L, 21.75, CONCRETE, M.PLASTER);
    E.s.wall(0, FOOT, E.s.L, 21.75, CONCRETE, M.PLASTER);
    const end = F.sides(-6.2, 0, -47, -4).n;
    for (const [g, s] of [[E.n, 1], [E.s, 0], [end, 1]]) {
      const V = v => s ? -4 - v : v + 47;
      const p = [[-47, 21.1], [-46, 23.65], [-41.6, 22.35], [-38.4, 21.85]];
      for (let k = 0; k < 3; k++) {
        const [a, b] = s ? [p[k + 1], p[k]] : [p[k], p[k + 1]];
        g.quad([V(a[0]), 21.05, 0], [V(b[0]), 21.05, 0], [V(b[0]), b[1], 0], [V(a[0]), a[1], 0], null, BLUE, M.METAL);
      }
      if (g !== end) g.box(s ? 0 : 8.5, 21.7, s ? 34.5 : 43, 22.2, -.3, .12, BLUE, M.METAL);
    }
    // the glazed ridge runs on past the north end, as a narrow bay beside the link
    end.wall(37.6, FOOT, 43, 21.1, LIGHT, M.METAL);
    const bay = F.face([0, -41.6], [-6.2, -41.6]);
    bay.wall(0, 17.8, bay.L, 22.35, BLUE, M.METAL);
    if (BRANDS) sign();
  }
  /** The name on the edge of the roof: LIDOSTA RĪGA AIRPORT, the city larger, as in the photographs of 2016 and 2019 */
  function sign() {
    const f = F.face([L, -.35], [0, -.35]);
    const o = { gap: .4, wt: .23, back: true, mitre: true };
    const words = [['LIDOSTA', 1.65], ['RĪGA', 2.35], ['AIRPORT', 1.65]];
    let u = L - 73;
    const a = u;
    for (const [w, h] of words) u = letters(f, w, u, 22.7, h, -.06, .1, SIGN, o) + 2.6;
    for (const y of [23.05, 24]) mesh.tube(f.P(a - .2, y, -.22), f.P(u - 2.6, y, -.22), .04, .04, 5, STEEL, M.METAL);
    for (const q of range(a, u - 2.7, 18)) mesh.tube(f.P(q, 22.3, -.22), f.P(q, 24.1, -.22), .035, .035, 4, STEEL, M.METAL);
    for (const q of range(a, u - 2.7, 9)) mesh.tube(f.P(q, 21.9, -1.5), f.P(q, 24, -.24), .03, .03, 4, STEEL, M.METAL);
    lamp(f.P((a + u) / 2, 23.4, 2), .5);
    // the name of the city towards the planes, dark, on legs above the glass
    const g = F.face([0, -43.4], [L, -43.4]);
    const end = letters(g, 'RĪGA', 50.5, 24.4, 2.4, -.14, .14, JOINT, { gap: .36, wt: .21, back: true, mitre: true });
    for (const q of range(50.7, end - .2, 6)) mesh.tube(g.P(q, 22.6, -.2), g.P(q, 25.6, -.2), .05, .05, 5, STEEL, M.METAL);
  }

  // ---------- apron side of the hall: storeys of glass, then a glazed ridge along the whole roof ----------
  {
    const f = F.face([-6.2, -47], [L, -47]);
    const o = f.L - L;
    const part = (u0, u1, y0, { low = false } = {}) => {
      if (low) {
        f.wall(u0 + o, FOOT, u1 + o, APRON + .5, PLINTH, M.PLASTER);
        panels(f, u0 + o, u1 + o, APRON + .5, 14.6, LIGHT, { step: 2.4, rows: 2 });
      }
      const y = Math.max(14.6, y0);
      // up to the glass a plain strip, in front of which the low roofs end
      if (!low) f.wall(u0 + o, y0 - 1.2, u1 + o, y, JOINT, M.METAL);
      glazed(f, u0 + o, u1 + o, y > 18 ? [y, 21.1] : [y, 16.2, 17.9, 19.5, 21.1], { step: 2.95, col: JOINT, mirror: .85, t: .05 });
    };
    part(-6.2, 14.5, 14.2);
    part(14.5, 37.4, 19.8);
    part(37.4, 77, 14.2);
    part(77, 84, 16.4);
    part(84, L, 14.6, { low: true });
    const ridge = [-46, 23.65];
    const n = 41;
    const us = range(-6.1, L - .4, n);
    for (let i = 0; i < n; i++) {
      const [a, b] = [us[i], us[i + 1]];
      const solid = us[i] > 91 && us[i] < 104;
      const west = [[a, -47, 21.1], [b, -47, 21.1], [b, ...ridge], [a, ...ridge]];
      const east = [[b, -41.6, 22.35], [a, -41.6, 22.35], [a, ...ridge], [b, ...ridge]];
      for (const [c, s] of [[west, -1], [east, 1]]) {
        if (solid) F.plate(c, [0, s, 1], RIBBED, M.ROOF_METAL);
        else F.glass(c, [0, s, 1], { mirror: .75, seed: i * .37 + s * .2 });
      }
    }
    for (const u of us) {
      F.plate([[u - .05, -47.05, 21.1], [u + .05, -47.05, 21.1], [u + .05, ridge[0], ridge[1] + .06], [u - .05, ridge[0], ridge[1] + .06]],
        [0, -1, 1], JOINT, M.METAL);
      F.plate([[u - .05, -41.6, 22.4], [u + .05, -41.6, 22.4], [u + .05, ridge[0], ridge[1] + .06], [u - .05, ridge[0], ridge[1] + .06]], [0, 1, 1],
        BLUE, M.METAL);
    }
    F.block(-6.1, L, ridge[0] - .12, ridge[0] + .12, ridge[1] - .05, ridge[1] + .1, BLUE);
    f.box(0, 21.02, f.L, 21.16, 0, .07, JOINT, M.METAL, undefined, 'lrtb');
    // plant on the roof of the hall, as measured
    plant(11, 27, -31, -24, 21.7, 24.6);
    F.rect(28.5, 41, -31, -18.8, 24.95, ROOF);
    F.block(28.5, 41, -31, -18.8, 21.6, 24.9, BLUE, M.METAL, 'nesw');
    F.cap(Object.values(F.sides(28.5, 41, -31, -18.8)), 25, LIGHT, { h: .2, back: .25 });
    plant(45, 65.2, -30.6, -24, 21.7, 24.65);
    plant(81, 95, -30.2, -24, 21.7, 24.65);
    unit(6.5, 8.6, -30, -26, 21.75, 2);
    unit(73, 75, -30.5, -26, 21.75, 2.9);
    unit(35, 47, -13.4, -11.8, 21.75, 1.5);
    unit(94, 100, -41, -39.2, 21.9, 1.6);
    F.block(40.8, 42, -39, -20, 21.8, 22.5, RIBBED);
    // the grid of pipes beside the long unit
    for (let u = 25; u < 50; u += 2.05) mesh.tube(F.P(u, -11, 22.6), F.P(u, -5.6, 22.6), .05, .05, 5, LIGHT, M.METAL);
    for (const v of [-10.6, -8.2, -5.8]) mesh.tube(F.P(25, v, 22.68), F.P(49.6, v, 22.68), .05, .05, 5, LIGHT, M.METAL);
    for (const u of [25, 33.2, 41.4, 49.6]) for (const v of [-10.6, -5.8]) mesh.tube(F.P(u, v, 21.7), F.P(u, v, 22.7), .05, .05, 5, LIGHT, M.METAL);
    for (const u of [62, 68]) mesh.lathe(F.P(u, -40.2, 22), [[.6, 0], [.6, 1.1], [.95, 1.9], [.95, 2.3], [.55, 3], [0, 3.05]], 14, STEEL, M.METAL);
    for (const [u, v] of [[2, -22], [20, -12], [48, -11.5], [68, -11], [95, -9], [57, -36]]) vent(u, v, 21.7);
  }

  // ---------- link between the hall and the north block ----------
  {
    const [a, b] = [-18.2, 0];
    F.rect(a, b, -42, -5.4, 17.95, ROOF);
    const e = F.face([b, -5.4], [a, -5.4]);
    e.wall(0, FOOT, e.L, DECK, PLINTH, M.GRANITE);
    glazed(e, 0, e.L, [DECK, DECK + 3, 17.6], { step: 2.3, col: FRAME, mirror: .5 });
    lamp(doors(e, 9.5, DECK, { w: 4.8, h: 2.75, out: .5, col: FRAME }), .7);
    e.box(5.4, DECK + 2.95, 13.8, DECK + 3.2, 0, 4.2, LIGHT, M.METAL);
    for (const u of [6, 13.2]) mesh.tube(e.P(u, DECK - .2, 3.7), e.P(u, DECK + 3, 3.7), .07, .07, 7, STEEL, M.METAL);
    F.cap([e], 17.95, BLUE);
    const w = F.face([a, -42], [b, -42]);
    w.wall(0, FOOT, w.L, 14.4, LIGHT, M.METAL);
    glazed(w, 0, w.L, [14.4, 17.6], { step: 2.3, col: FRAME });
    F.cap([w], 17.95, BLUE);
    // glass roof on the landside, the dark spine across, and its white end
    for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) {
      const [v0, v1] = [-19 + i * 2.2, -16.9 + i * 2.2];
      const [u0, u1] = k ? [-7, -3.4] : [-10.6, -7];
      const [y0, y1] = k ? [19.1, 18.3] : [18.3, 19.1];
      F.glass([[u0, v0, y0], [u1, v0, y1], [u1, v1, y1], [u0, v1, y0]], [k ? 1 : -1, 0, 3], { mirror: .7, seed: i * .31 + k * .17 });
    }
    F.block(-10.7, -3.3, -19.1, -5.7, 17.9, 18.32, BLUE, M.METAL, 'nesw');
    for (const v of [-19, -5.8]) F.plate([[-10.6, v, 18.3], [-3.4, v, 18.3], [-7, v, 19.1], [-7, v, 19.1]], [0, v < -10 ? -1 : 1, 0], BLUE, M.METAL);
    F.rect(-19, -.6, -31, -25, 22.75, ROOF);
    F.block(-19, -.6, -31, -25, 17.9, 22.7, BLUE, M.METAL, 'nesw');
    F.cap(Object.values(F.sides(-19, -.6, -31, -25)), 22.8, LIGHT, { h: .2, back: .25 });
    vent(-9, -28, 22.75);
  }

  // ---------- north block: two wings of glass, a sunken roof between them ----------
  {
    const b = -18.2;
    // the walls follow the outline, which is a little out of square with the hall
    const NE = [-67.7, 1.9];
    const SE = [b, -1.1];
    const SW = [b, -54.8];
    const NW = [-69.1, -54.5];
    const walls = [F.face(SE, NE), F.face(NE, NW), F.face(NW, SW), F.face(SW, SE)];
    walls.forEach((f, i) => {
      f.wall(0, FOOT, f.L, APRON + .5, PLINTH, M.GRANITE);
      if (i === 3) {
        // the side to the link: only the outer parts are seen above it, between them lies the sunken roof
        for (const [l, h] of [[0, 17.4], [36.4, f.L]]) glazed(f, l, h, [APRON + .5, 14, 18, 22.3], { step: 2.7, col: TEAL, mirror: .75, t: .05 });
        return;
      }
      // flush glass from the ground to the roof, thin joints, the edges of the floors dark behind it
      glazed(f, 0, f.L, [APRON + .5, 13.5, 14.15, 17.3, 17.95, 21.3, 22.3],
        { step: 1.36, col: TEAL, mirror: .8, t: .045, kind: (n, k) => k % 2 || k === 5 ? 3 : 0 });
    });
    // round dark column of glass at each corner
    for (const c of [NE, SE, SW, NW]) mesh.lathe(F.P(...c, 0), [[.3, FOOT], [.3, 22.4]], 10, TEAL, M.METAL);
    F.cap(walls, 22.5, BLUE, { h: .3 });
    F.flat([NW, [-69, -37.4], [b, -37.4], SW], 22.3, ROOF);
    F.flat([[-68, -18.4], NE, SE, [b, -18.4]], 22.3, ROOF);
    F.rect(-60, -44.5, -37.4, -18.4, 22.3, ROOF);
    F.rect(-44.5, b, -37.4, -18.4, 17.95, mul(CONCRETE, .55));
    // walls round the sunken roof, glazed towards it
    const court = [F.face([b, -37.4], [-44.5, -37.4]), F.face([-44.5, -37.4], [-44.5, -18.4]), F.face([-44.5, -18.4], [b, -18.4])];
    for (const f of court) {
      glazed(f, 0, f.L, [18, 21.5], { step: 2.7, col: FRAME, mirror: .5 });
      f.wall(0, 21.5, f.L, 22.3, BLUE, M.METAL);
      f.box(0, 22.2, f.L, 22.62, -.35, .1, BLUE, M.METAL, undefined, 'lrtb');
      f.quad([f.L, 22.2, -.35], [0, 22.2, -.35], [0, 22.62, -.35], [f.L, 22.62, -.35], null, mul(BLUE, .8), M.METAL);
    }
    // skylight on the sunken roof: a glass ridge with a flat glazed end
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      const [u0, u1] = [-31.5 + i * 2.15, -29.4 + i * 2.15];
      F.glass([[u0, -28 + s * 3, 18.7], [u1, -28 + s * 3, 18.7], [u1, -28, 20], [u0, -28, 20]], [0, s, 1], { mirror: .6, seed: i * .29 + s * .11 });
      F.plate([[u1 - .02, -28 + s * 3.04, 18.7], [u1 + .08, -28 + s * 3.04, 18.7], [u1 + .08, -28, 20.05], [u1 - .02, -28, 20.05]], [0, s, 1], BLUE, M.METAL);
    }
    F.block(-31.6, -18.5, -31.1, -24.9, 17.9, 18.72, BLUE, M.METAL, 'nesw');
    F.plate([[-31.5, -31, 18.7], [-31.5, -25, 18.7], [-31.5, -28, 20], [-31.5, -28, 20]], [-1, 0, 0], BLUE, M.METAL);
    // plant storey at the north end
    F.rect(-68, -59.6, -37.6, -18.2, 25.1, ROOF);
    for (const f of Object.values(F.sides(-68, -59.6, -37.6, -18.2))) {
      panels(f, 0, f.L, 22.2, 25.1, LIGHT, { step: 2.4, rows: 2 });
    }
    F.cap(Object.values(F.sides(-68, -59.6, -37.6, -18.2)), 25.2, BLUE, { h: .25, back: .3 });
    unit(-58.6, -56.4, -35.5, -27.5, 22.25, 2.2);
    unit(-58.6, -56.4, -25.5, -20.5, 22.25, 2.2);
    vent(-62, -44, 22.3);
    vent(-61, -12, 22.3);
  }

  // ---------- south block and its link ----------
  {
    F.rect(L, 118.2, -56.4, -4.2, 18.35, ROOF);
    const e = F.face([118.2, -4.2], [L, -4.2]);
    e.wall(0, FOOT, e.L, 18.4, LIGHT, M.METAL);
    const w = F.face([L, -56.4], [118.2, -56.4]);
    w.wall(0, FOOT, w.L, 18.4, LIGHT, M.METAL);
    F.cap([e, w], 18.4, BLUE);
    F.block(L - 1.6, L, -56.4, -47, FOOT, 14.6, LIGHT);
    const [a, b, west, east] = [118.2, 162.3, -56.3, -6.3];
    const s = F.sides(a, b, west, east);
    for (const [k, f] of Object.entries(s)) {
      f.wall(0, FOOT, f.L, APRON + .5, PLINTH, M.GRANITE);
      if (k === 'n') {
        panels(f, 0, f.L, APRON + .5, 19.2, LIGHT, { step: 3.6, rows: 3 });
        continue;
      }
      panels(f, 0, f.L, APRON + .5, 14.3, LIGHT, { step: 3, rows: 2 });
      glazed(f, 0, f.L, [14.3, 18.4], { step: 3, col: FRAME, big: 1, deep: .16, mirror: .6 });
      panels(f, 0, f.L, 18.4, 19.2, BLUE, { step: 6 });
    }
    F.cap(Object.values(s), 19.35, BLUE, { h: .25 });
    // the side aisles fall to the outside, the middle rises to the south
    const roof = (v0, v1, y) => F.plate([[a, v0, y(a, v0)], [b, v0, y(b, v0)], [b, v1, y(b, v1)], [a, v1, y(a, v1)]], [0, 0, 1], ROOF, M.ROOF_FLAT);
    const top = u => 20.3 + (u - a) / (b - a) * 1.5;
    roof(west, -45.5, (u, v) => 19.2 + (v - west) * .02);
    roof(-18.5, east, (u, v) => 19.2 + (east - v) * .04);
    roof(-45.5, -18.5, u => top(u));
    const W = F.face([a, -45.5], [b, -45.5]);
    const E = F.face([b, -18.5], [a, -18.5]);
    for (const [f, y0, y1] of [[W, top(a), top(b)], [E, top(b), top(a)]]) {
      f.quad([0, 19.1, 0], [f.L, 19.1, 0], [f.L, y1, 0], [0, y0, 0], null, BLUE, M.METAL);
      f.quad([0, y0 - .1, .1], [f.L, y1 - .1, .1], [f.L, y1 + .15, .1], [0, y0 + .15, .1], null, LIGHT, M.METAL);
      f.quad([0, y0 + .15, .1], [f.L, y1 + .15, .1], [f.L, y1 + .15, -.2], [0, y0 + .15, -.2], null, LIGHT, M.METAL);
    }
    const N = F.sides(a, b, -45.5, -18.5);
    N.n.wall(0, 18.3, N.n.L, top(a) + .15, BLUE, M.METAL);
    glazed(N.s, 0, N.s.L, [19.35, 21.5], { step: 3, col: FRAME, mirror: .6 });
    N.s.box(-.1, 21.5, N.s.L + .1, 22, -.3, .15, BLUE, M.METAL);
    unit(152.5, 155.6, -44, -37.4, 21.6, 1.9);
    unit(153.4, 155, -29, -27, 21.6, 1.2);
    vent(154, -23, 21.6);
    vent(118.9, -33, 20.3, .7);
  }

  // ---------- the low boxes between the hall and the apron ----------
  {
    const box = (ring, y, roof, col) => {
      F.flat(ring, y, roof, M.ROOF_METAL);
      ring.forEach((p, i) => {
        const f = F.face(p, ring[(i + 1) % ring.length]);
        // the wall at the hall is hidden
        if (p[1] > -47.4 && ring[(i + 1) % ring.length][1] > -47.4) return;
        f.wall(0, FOOT, f.L, APRON + .4, PLINTH, M.PLASTER);
        panels(f, 0, f.L, APRON + .4, y, col, { step: 1.2 });
        f.box(-.05, y - .1, f.L + .05, y + .2, -.25, .1, BLUE, M.METAL, undefined, 'lrtb');
        for (let u = 2.6; u + 2 < f.L; u += 6.5) f.box(u - 1.6, APRON, u + 1.6, APRON + 3.1, 0, .06, FRAME, M.METAL);
      });
    };
    box([[-6.2, -46.8], [-6.2, -56.6], [-.1, -59.5], [14.6, -59.5], [14.6, -46.8]], 14.05, SHEET, LIGHT);
    box([[36.8, -46.8], [36.8, -57.9], [51.1, -66], [51.1, -46.8]], 14.15, SHEET, LIGHT);
    box([[51.1, -46.8], [51.1, -66.1], [67.1, -66.5], [69.8, -64.1], [76.7, -61.5], [77, -46.8]], 13.95, RIBBED, LIGHT);
  }

  // ---------- pier B, pier C and the connector ----------
  /** a long block of two storeys. skip: sides without walls; open: [from, to] on a side where a road runs through */
  const pier = (u0, u1, v0, v1, top, skip = '', { step = 3, rim = 1.2, inset = {}, gates = {} } = {}) => {
    const s = F.sides(u0, u1, v0, v1);
    const used = Object.entries(s).filter(([k]) => !skip.includes(k));
    for (const [side, g] of used) {
      // the numbers are the edge of the roof; the walls stand further in
      const IN = inset[side] ?? 1.1;
      const LEDGE = Math.min(.95, IN + .1);
      const f = new Face(mesh, [g.P(0, 0, -IN)[0], g.P(0, 0, -IN)[2]], [g.P(g.L, 0, -IN)[0], g.P(g.L, 0, -IN)[2]], -base);
      // where it joins another building the wall runs on
      const next = q => used.find(([, o]) => o !== g && Math.min(Math.hypot(o.P(0, 0, 0)[0] - q[0], o.P(0, 0, 0)[2] - q[2]),
        Math.hypot(o.P(o.L, 0, 0)[0] - q[0], o.P(o.L, 0, 0)[2] - q[2])) < .1);
      const back = q => {
        const o = next(q);
        return o ? inset[o[0]] ?? 1.1 : 0;
      };
      const l = back(g.P(0, 0, 0));
      const h = f.L - back(g.P(g.L, 0, 0));
      f.wall(l, FOOT, h, APRON + .3, PLINTH, M.PLASTER);
      const n = Math.max(1, Math.round(f.L / 14.4));
      const us = range(l, h, n);
      // ground floor: white boards that lie flat, with bands of windows, gates and glazed parts in turn
      for (let i = 0; i < n; i++) {
        const [a, b] = [us[i], us[i + 1]];
        const c = (a + b) / 2;
        if (i % 4 === 3) {
          glazed(f, a, b, [APRON + .3, 13.7], { step: 2.4, col: FRAME, mirror: .5 });
          continue;
        }
        panels(f, a, b, APRON + .3, 13.7, BOARD, { step: b - a, rows: 8 });
        if (i % 4 === 1) f.box(c - 2, APRON, c + 2, APRON + 3.1, .01, .06, STEEL, M.METAL);
        else glazed(f, a + 1.6, b - 1.6, [11.7, 13.2], { step: 2.8, col: FRAME, d: .02, mirror: .5 });
      }
      // sloping ledge at the floor above, mitred at the corners
      const l0 = l - (l ? LEDGE : 0);
      const h0 = h + (h < f.L ? LEDGE : 0);
      f.quad([l0, 13.75, LEDGE], [h0, 13.75, LEDGE], [h, 14.55, 0], [l, 14.55, 0], null, STEEL, M.ROOF_METAL);
      f.quad([l0, 13.6, LEDGE], [h0, 13.6, LEDGE], [h0, 13.75, LEDGE], [l0, 13.75, LEDGE], null, LIGHT, M.METAL);
      f.quad([l, 13.6, 0], [h, 13.6, 0], [h0, 13.6, LEDGE], [l0, 13.6, LEDGE], null, mul(STEEL, .7), M.METAL);
      glazed(f, l, h, [14.5, 16.1, 17.7, top - .75], { step, col: JOINT, mirror: .55, t: .05 });
      // doors to the boarding bridges: a frame of steel round a dark opening
      for (const v of gates[side] ?? []) {
        const c = side === 'n' ? v1 - v : v - v0;
        const out = IN < 1 ? 1.3 : .75;
        f.box(c - 1.7, 13.9, c + 1.7, 17.3, 0, out, STEEL, M.METAL, undefined, 'lrtb');
        f.wall(c - 1.35, 14.15, c + 1.35, 16.9, mul(DARK, .5), M.METAL, undefined, out + .01);
      }
      // eaves: a rounded edge of sheet on brackets
      g.quad([0, top - .75, -IN], [g.L, top - .75, -IN], [g.L, top - .5, 0], [0, top - .5, 0], null, mul(LIGHT, .7), M.METAL);
      g.quad([0, top - .5, 0], [g.L, top - .5, 0], [g.L, top - .28, -.04], [0, top - .28, -.04], null, LIGHT, M.METAL);
      g.quad([0, top - .28, -.04], [g.L, top - .28, -.04], [g.L, top, -rim], [0, top, -rim], null, LIGHT, M.ROOF_METAL);
      for (const u of range(1.5, g.L - 1.5, Math.max(1, Math.round(g.L / 7.2)))) {
        mesh.tube(g.P(u, top - 1.6, -IN + .05), g.P(u, top - .55, -.15), .05, .05, 4, LIGHT, M.METAL);
      }
    }
    const cut = k => skip.includes(k) ? 0 : rim;
    F.rect(u0 + cut('n'), u1 - cut('s'), v0 + cut('w'), v1 - cut('e'), top, ROOF);
  };
  // pier B, from the hall to the west
  pier(14.6, 37.2, -205.8, -47, 19.78, 'e', { inset: { n: 2.7, s: 2.9, w: .3 }, gates: { n: GATES.Bn, s: GATES.Bs } });
  // the hall behind its eaves
  for (const u of [14.6, 34.2]) F.face([u, -46.95], [u + 3, -46.95]).wall(0, FOOT, 3, 19.75, JOINT, M.METAL);
  F.block(17, 36, -205, -203.6, 19.7, 20.3, LIGHT);
  unit(22, 24.6, -190, -184, 19.76, 1.6);
  unit(27, 29, -126, -119, 19.76, 1.8);
  unit(21.5, 23.3, -102, -97, 19.76, 1.7);
  for (const [u, v] of [[18, -200], [20, -141], [22, -60], [24, -57]]) vent(u, v, 19.76);
  // pier C
  pier(-271, -240, -238, -29, 19.68, 'e', { inset: { n: .3, s: .3, w: .3 }, gates: { n: GATES.Cn, s: GATES.Cs } });
  for (let k = 0; k < 11; k++) {
    const v = -185 + k * 11.9;
    F.block(-260.2, -257.8, v - 2.6, v + 2.6, 19.6, 20.45, SHEET);
  }
  {
    // its landward end: glass that leans back
    const [v0, v1, y0, y1] = [-29, -24.2, 19.66, APRON - .2];
    const us = range(-271, -240, 12);
    for (let i = 0; i < 12; i++) for (let k = 0; k < 3; k++) {
      const m = (a, b, t) => a + (b - a) * t;
      const [p, q] = [k / 3, (k + 1) / 3];
      F.glass([[us[i], m(v1, v0, p), m(y1, y0, p)], [us[i + 1], m(v1, v0, p), m(y1, y0, p)], [us[i + 1], m(v1, v0, q), m(y1, y0, q)],
        [us[i], m(v1, v0, q), m(y1, y0, q)]],
        [0, 1, .4], { mirror: .6, seed: i * .37 + k * .23 });
    }
    for (const u of us) {
      F.plate([[u - .06, v1 + .05, y1], [u + .06, v1 + .05, y1], [u + .06, v0 + .04, y0 + .03], [u - .06, v0 + .04, y0 + .03]], [0, 1, .4], BLUE, M.METAL);
    }
    for (const u of [-271, -240]) F.plate([[u, v1, y1], [u, v0, FOOT], [u, v0, y0], [u, v0, y0]], [u < -250 ? -1 : 1, 0, 0], BLUE, M.METAL);
  }
  // connector from pier C to the north block
  pier(-241.4, -192.1, -52.3, -36.9, 19.22, 'ns');
  pier(-193.3, -120.5, -52.6, -31, 19.32, '');
  pier(-121.7, -68.4, -54.6, -44, 19.22, 'ns');
  F.block(-197.3, -167.1, -57.3, -52.5, FOOT, 14.8, LIGHT);
  for (const [u, v] of [[-225, -45], [-180, -42], [-160, -40], [-140, -42], [-100, -49]]) vent(u, v, 19.2, .6);

  // ---------- the round satellite: a folded white roof with 18 gables round a drum of leaning ribs ----------
  {
    const [cu, cv, n] = [79.8, -83.45, 18];
    const p = (a, r, y) => [cu + Math.cos(a) * r, cv + Math.sin(a) * r, y];
    const WALL = 18.7;
    const PANEL = hex('#b4c1cb');
    const EDGE = hex('#a3b4c1');
    for (let k = 0; k < n; k++) {
      // measured: ridges at 10° and every 20° on, rising outwards; valleys nearly level
      const [a, b, c] = [k, k + .5, k + 1].map(t => t / n * 2 * Math.PI);
      const out = [Math.cos(b), Math.sin(b), 0];
      const [v0, v1] = [p(a, 7, 14.95), p(a, 20.2, 14.55)];
      const [w0, w1] = [p(c, 7, 14.95), p(c, 20.2, 14.55)];
      const [r0, r1] = [p(b, 7, 15.6), p(b, 20.9, 17.9)];
      const down = (q, h) => [q[0], q[1], q[2] - h];
      F.plate([v1, r1, r0, v0], [out[0], out[1], 6], SHEET, M.ROOF_METAL);
      F.plate([r1, w1, w0, r0], [out[0], out[1], 6], SHEET, M.ROOF_METAL);
      // edge of the roof, its underside, and the glazed gable a little further in
      F.plate([v1, r1, down(r1, .42), down(v1, .42)], out, EDGE, M.METAL);
      F.plate([r1, w1, down(w1, .42), down(r1, .42)], out, EDGE, M.METAL);
      const [ga, gb, gc] = [p(a, WALL, 14.2), p(b, WALL * Math.cos(Math.PI / n), 17.1), p(c, WALL, 14.2)];
      F.plate([down(v1, .42), down(r1, .42), gb, ga], [0, 0, -1], mul(EDGE, .75), M.METAL);
      F.plate([down(r1, .42), down(w1, .42), gc, gb], [0, 0, -1], mul(EDGE, .75), M.METAL);
      const f = F.face(ga.slice(0, 2), gc.slice(0, 2));
      const m = f.L / 2;
      const [low, high] = [14.2, 17.1];
      f.quad([0, low, 0], [f.L, low, 0], [m, high, 0], [m, high, 0], [[0, 0], [1, 0], [.5, 1], [.5, 1]], [f.L / 8, .35, 0], M.GLASS, [.55, k * .377 % 1, 0, 0]);
      for (const [t, h] of [[.28, .56], [.5, 1], [.72, .56]]) {
        f.box(f.L * t - .035, low, f.L * t + .035, low + (high - low) * h - .04, 0, .07, PANEL, M.METAL, undefined, 'lr');
      }
      f.wall(0, FOOT, f.L, APRON + .55, PANEL, M.METAL);
      panels(f, 0, f.L, 13.1, 14.25, PANEL, { step: 1.1, rows: 2 });
      glazed(f, .5, f.L - .5, [APRON + .55, 13.1], { step: 2.8, col: PANEL, mirror: .5 });
      for (const u of [0, f.L - .5]) f.wall(u, APRON + .5, u + .5, 13.1, PANEL, M.METAL);
      // the gutter that runs down from each valley
      mesh.tube(F.P(...p(a, 19.6, 13.4)), F.P(...p(a, 20, 14.5)), .1, .16, 6, EDGE, M.METAL);
      // drum: a rib and a pane that lean inwards, a white band above
      const [d0, d1, e0, e1] = [p(a, 6.8, 15), p(c, 6.8, 15), p(a, 5.55, 17.6), p(c, 5.55, 17.6)];
      F.glass([d0, d1, e1, e0], [out[0], out[1], .4], { mirror: .5, seed: k * .23 });
      F.plate([e0, e1, p(c, 5.05, 18.75), p(a, 5.05, 18.75)], [out[0], out[1], .4], SHEET, M.METAL);
      const t = [-Math.sin(a) * .16, Math.cos(a) * .16];
      const at = (r, y, q) => { const z = p(a, r, y); return [z[0] + t[0] * q, z[1] + t[1] * q, y]; };
      const rib = [Math.cos(a), Math.sin(a), .4];
      F.plate([at(7.3, 14.95, -1), at(7.3, 14.95, 1), at(5.35, 19.15, 1), at(5.35, 19.15, -1)], rib, SHEET, M.METAL);
      for (const q of [-1, 1]) {
        F.plate([at(7.3, 14.95, q), at(6.6, 14.95, q), at(4.9, 19.15, q), at(5.35, 19.15, q)], [t[0] * q, t[1] * q, 0], mul(SHEET, .85), M.METAL);
      }
      F.plate([at(5.35, 19.15, -1), at(5.35, 19.15, 1), at(4.9, 19.15, 1), at(4.9, 19.15, -1)], [0, 0, 1], SHEET, M.METAL);
    }
    mesh.lathe(F.P(cu, cv, 0), [[5.05, 18.7], [0, 19.02]], 36, ROOF, M.ROOF_FLAT);
    // corridor to the hall
    F.rect(77.1, 83.9, -64, -46.9, 15.6, BLUE, M.ROOF_METAL);
    const s = F.sides(77.1, 83.9, -64, -46.9);
    for (const f of [s.n, s.s]) {
      f.wall(0, FOOT, f.L, 11, PLINTH, M.PLASTER);
      glazed(f, 0, f.L, [11, 15.2], { step: 2.4, col: FRAME, mirror: .55 });
      f.box(0, 15.2, f.L, 15.75, -.2, .15, BLUE, M.METAL, undefined, 'lrtb');
    }
  }

  // ---------- arrivals building below the raised road, with its glass front to the taxis ----------
  {
    const G = 9.9;
    const [back, front, edge] = [15.6, 23.4, 25.1];
    const [a, b, p, q] = [29.7, 96.3, 41.3, 76.6];
    // the south end is an open porch on square columns
    const shop = 84;
    const s = F.sides(a, shop, back, front);
    // shops behind glass under a long white band
    s.e.wall(0, 8.4, s.e.L, G + .1, PLINTH, M.GRANITE);
    glazed(s.e, 0, s.e.L, [G + .1, 12.2, 12.85], { step: 1.97, col: FRAME, big: 3, deep: .12, mirror: .25, kind: i => i % 6 === 5 ? 0 : 2 });
    F.under(a - .3, b + .3, front, edge, 12.85, WHITE, M.METAL);
    F.under(shop, b + .3, back, front, 12.85, WHITE, M.METAL);
    for (const [u, v] of PORCH) F.block(u - .3, u + .3, v - .3, v + .3, 8.4, 12.86, CONCRETE, M.PLASTER, 'nesw');
    const band = F.sides(a - .3, b + .3, back, edge);
    for (const f of [band.e, band.n, band.s]) panels(f, 0, f.L, 12.85, 14.55, WHITE, { step: 4.7 });
    s.w.wall(0, 8.4, s.w.L, 13.7, CONCRETE, M.PLASTER);
    F.face([shop, back], [b + .3, back]).wall(0, 12.85, b + .3 - shop, 14.55, WHITE, M.METAL);
    for (const f of [s.n, s.s]) f.wall(0, 8.4, f.L, 12.9, CONCRETE, M.PLASTER);
    glazed(s.s, s.s.L - 4.6, s.s.L - .4, [G + .1, 12.3], { step: 1.4, col: FRAME, mirror: .3, d: .02, kind: () => 2 });
    F.rect(a - .3, b + .3, back, edge, 13.75, ROOF);
    for (const f of [band.e, band.n, band.s]) f.quad([f.L, 13.7, -.25], [0, 13.7, -.25], [0, 14.55, -.25], [f.L, 14.55, -.25], null, mul(WHITE, .8), M.METAL);
    for (const f of [band.e, band.n, band.s]) f.quad([0, 14.55, 0], [f.L, 14.55, 0], [f.L, 14.55, -.25], [0, 14.55, -.25], null, WHITE, M.METAL);
    // the taller middle: a flat roof that ends in a barrel of glass towards the car park
    F.plate([[p, back, 17.25], [q, back, 17.25], [q, 21, 17.65], [p, 21, 17.65]], [0, 0, 1], ROOF, M.ROOF_FLAT);
    const W = F.face([p, back], [q, back]);
    glazed(W, 0, W.L, [13.7, 17.1], { step: 2.4, col: FRAME, mirror: .5 });
    W.box(0, 17.05, W.L, 17.35, -.3, .1, WHITE, M.METAL, undefined, 'lrtb');
    const curve = [[21, 17.65], [22.3, 17.6], [23.3, 17.3], [24.1, 16.65], [24.6, 15.8], [24.8, 14.9], [24.8, 13.8]];
    const cs = range(p - .23, q + .23, 24);
    for (let i = 0; i < 24; i++) for (let k = 0; k + 1 < curve.length; k++) {
      const [[v0, y0], [v1, y1]] = [curve[k], curve[k + 1]];
      F.glass([[cs[i], v1, y1], [cs[i + 1], v1, y1], [cs[i + 1], v0, y0], [cs[i], v0, y0]], [0, 1, .8], { mirror: .55, seed: i * .37 + k * .13 });
    }
    for (const u of cs) for (let k = 0; k + 1 < curve.length; k++) mesh.tube(F.P(u, ...curve[k]), F.P(u, ...curve[k + 1]), .05, .05, 5, STEEL, M.METAL);
    for (const c of curve.slice(1, -1)) mesh.tube(F.P(p, ...c), F.P(q, ...c), .025, .025, 4, STEEL, M.METAL);
    // broad fins at both ends, falling from the back to the band in front
    for (const u of [p - .25, q - .1]) {
      const prof = [[back - .3, 19.3], [21, 14.95], [21, 13.7], [back - .3, 13.7]];
      for (const d of [0, .35]) F.plate(prof.map(([v, y]) => [u + d, v, y]), [d ? 1 : -1, 0, 0], FIN, M.ROOF_METAL);
      F.plate([[u, back - .3, 19.3], [u + .35, back - .3, 19.3], [u + .35, 21, 14.95], [u, 21, 14.95]], [0, 4.35, 6.3], WHITE, M.METAL);
      F.plate([[u, back - .3, 13.7], [u + .35, back - .3, 13.7], [u + .35, back - .3, 19.3], [u, back - .3, 19.3]], [0, -1, 0], WHITE, M.METAL);
      // the wall behind them that closes the barrel
      for (const [d, x] of [[-1, u + .02], [1, u + .33]]) {
        F.plate([[x, back, 13.7], [x, 21, 13.7], [x, 21, 17.65], [x, back, 17.25]], [d, 0, 0], WHITE, M.METAL);
        // the end is glass under the curve, with bars
        for (let k = 0; k + 1 < curve.length; k++) {
          F.glass([[x, 21, 13.7], [x, ...curve[k + 1]], [x, ...curve[k]], [x, 21, 13.75]], [d, 0, 0], { mirror: .5, seed: .3 });
        }
        const e = x + d * .03;
        for (const [v, y] of [[21, 17.6], [22.9, 17.4]]) mesh.tube(F.P(e, v, 13.7), F.P(e, v, y), .06, .06, 5, STEEL, M.METAL);
        mesh.tube(F.P(e, 21, 15.8), F.P(e, 24.6, 15.8), .05, .05, 5, STEEL, M.METAL);
      }
    }
    // a long board in front of the glass; what it advertised in the photograph is left out
    band.e.box(b + .3 - 74.5, 14.75, b + .3 - 43.5, 16.55, .05, .2, mul(WHITE, .9), M.METAL, undefined, 'lrtb');
    for (const u of [35, 52, 66, 86]) lamp(F.P(u, 24.4, 12.6), .7);
    for (const u of [3, 20, 36]) {
      s.e.box(u - 2, G + .05, u + 2, 12.5, .1, .25, STEEL, M.METAL);
      for (const d of [-1, 1]) pane(s.e, u + d * .93 - .88, G + .1, u + d * .93 + .88, 12.4, .26, 2, .12);
    }
    // two footbridges from the raised road to the stairs inside, and the parapet of the road with its round rail
    for (const u of [40.4, 70.2]) {
      F.block(u, u + 5, 11.3, back, 13.1, DECK, CONCRETE, M.PLASTER, 'nstb');
      for (const x of [u, u + 5]) for (const h of [.55, 1.05]) mesh.tube(F.P(x, 11.7, DECK + h), F.P(x, back, DECK + h), .035, .035, 5, STEEL, M.METAL);
    }
    for (const [x, y] of PARAPET) {
      F.block(x, y, 11.55, 11.9, 11.6, DECK + .55, CONCRETE, M.PLASTER, 'neswt');
      mesh.tube(F.P(x, 11.72, DECK + .95), F.P(y, 11.72, DECK + .95), .09, .09, 8, WHITE, M.METAL);
      for (const t of range(x + .3, y - .3, Math.round((y - x) / 2.5))) {
        mesh.tube(F.P(t, 11.72, DECK + .5), F.P(t, 11.72, DECK + .9), .035, .035, 5, STEEL, M.METAL);
      }
    }
    // glass shelter over the stairs at the north end of the forecourt
    for (let i = 0; i < 5; i++) {
      F.glass([[-10.6, 12 + i * 2, 13], [-.9, 12 + i * 2, 13.6], [-.9, 14 + i * 2, 13.6], [-10.6, 14 + i * 2, 13]], [0, 0, 1], { mirror: .4, seed: i * .27 });
    }
    F.plate([[-10.6, 12, 12.95], [-.9, 12, 13.55], [-.9, 22, 13.55], [-10.6, 22, 12.95]], [0, 0, -1], mul(LIGHT, .8), M.METAL);
    const rim = [[-10.6, 12, 12.95], [-10.6, 22, 12.95], [-.9, 22, 13.55], [-.9, 12, 13.55]];
    rim.forEach((c, i) => {
      const e = rim[(i + 1) % 4];
      const up = q => [q[0], q[1], q[2] + .06];
      F.plate([c, e, up(e), up(c)], [[-1, 0, 0], [0, 1, 0], [1, 0, 0], [0, -1, 0]][i], FRAME, M.METAL);
    });
    for (const u of [-10.5, -1]) for (const v of [12.2, 17, 21.8]) mesh.tube(F.P(u, v, 9.4), F.P(u, v, u < -5 ? 13 : 13.58), .08, .08, 7, FRAME, M.METAL);
  }

  const hull = (ring, y0, y1, wall, roof = ROOF) => ({ r: ring.map(p => F.at(...p)), y0: y0 - base, y1: y1 - base, top: y1 - base, wall, roof });
  const R = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const GLASSY = hex('#7f929c');
  const round = Array.from({ length: 12 }, (_, k) => [79.8 + Math.cos(k * Math.PI / 6) * 19.6, -83.45 + Math.sin(k * Math.PI / 6) * 19.6]);
  const shells = [
    hull(R(0, L, -47, -4), FOOT, 21.8, GLASSY), hull(R(0, L, -4, 0), 19.55, 22.4, STONE), hull(R(0, L, -46.6, -42), 21.8, 23, GLASSY, GLASSY),
    hull(R(-18.2, 0, -42, -5.4), FOOT, 17.9, GLASSY), hull(R(-68, -18.2, -54.6, 0), FOOT, 22.3, GLASSY), hull(R(-68, -59.6, -37.6, -18.2), 22.3, 25.1, LIGHT),
    hull(R(28.5, 41, -31, -18.8), 21.8, 25, BLUE), hull(R(45, 65, -30.6, -24), 21.8, 24.6, RIBBED, RIBBED),
      hull(R(L, 162.3, -56.3, -6.3), FOOT, 19.3, GLASSY), hull(R(118.2, 162.3, -45.5, -18.5), 19.3, 21.2, BLUE),
    hull(R(-6.2, 14.6, -59.5, -47), FOOT, 14, LIGHT, SHEET), hull(R(36.8, 77, -65, -47), FOOT, 14, LIGHT, RIBBED),
      hull(R(14.6, 37.2, -205.8, -47), FOOT, 19.7, GLASSY),
    hull(R(-271, -240, -238, -26), FOOT, 19.6, GLASSY), hull(R(-240, -193.3, -52.3, -36.9), FOOT, 19.2, GLASSY),
      hull(R(-193.3, -120.5, -52.6, -31), FOOT, 19.3, GLASSY),
    hull(R(-120.5, -68.4, -54.6, -44), FOOT, 19.2, GLASSY), hull(round, FOOT, 16, GLASSY, SHEET), hull(R(41.2, 76.6, 15.6, 24.5), 13.7, 17.4, GLASSY),
      hull(R(29.4, 96.6, 15.6, 25.1), 8.4, 14.4, WHITE),
  ];
  // solid: the arrivals building and the posts of the shelter; the terminal itself without its boarding bridges
  const walls = [];
  const around = [[29.7, 15.6], [84, 15.6], [84, 23.4], [29.7, 23.4]];
  around.forEach((p, i) => walls.push([F.at(...p), F.at(...around[(i + 1) % 4]), 1]));
  BODY.forEach((p, i) => walls.push([F.at(...p), F.at(...BODY[(i + 1) % BODY.length]), 1]));
  for (const [x, y] of PARAPET) walls.push([F.at(x, 11.72), F.at(y, 11.72), 0]);
  const circles = [-10.5, -1].flatMap(u => [12.2, 17, 21.8].map(v => [...F.at(u, v), .15]));
  for (const c of PORCH) circles.push([...F.at(...c), .4]);
  return { lights, walls, circles, shells };
}
export default {
  id: 8000000020218,
  parts: [1529650140, 1529650132, 628393739, 1529650136, 8000000020430, 8000000020432, 1255051690, 1131516813],
  replaces: 'building',
  ownFoot: true,
  ownWalls: true,
  build,
};
