// The glass pyramid in Kronvalda parks, Krišjāņa Valdemāra iela 5A, 1999: the way down to the hall under the square in front of the Riga Congress Centre.
// Measured: plan and direction from the OpenStreetMap outline, 13.8 m square.
// By eye from open photographs (data/photo-credits.json): six rows and twelve columns of panes, dark plinth, struts that carry the slope down to the paving,
//   height of about 5.9 m (from the people beside it), the opening on the side towards Krišjāņa Valdemāra iela.
// Guessed: the exact width of the opening, the two sides away from the square, and the stairwell inside.
// Plan: u = out of the front of the Congress Centre (north-east), w = along that front to the south-east; the middle of the pyramid is the origin.
import { M, hex, mul } from '../../../../tools/geom.mjs';
import { Plan } from '../old-gertrude/kit.mjs';
const FRAME = hex('#56686b'), STEEL = hex('#a9afb0'), PLINTH = hex('#4a4b4b'), LID = hex('#74746f'), PAVE = hex('#8d8780'), DARK = hex('#1d1f21');
const DEG = -38.8933, ROWS = 6, HALF = 6, FOOT = 6.95, Y0 = .82, TOP = 5.85, CELL = HALF / ROWS, RISE = (TOP - Y0) / ROWS;
/** columns and rows without glass on the open side */
const GAP = 3, GAP_ROWS = 2;

function build(mesh, { ground, rings, lo = -.3, base = 5.5 }) {
  const r = rings[0], mid = [0, 1].map(k => r.reduce((s, p) => s + p[k], 0) / r.length), P = new Plan(mesh, mid, DEG);
  const lights = [];
  for (let side = 0; side < 4; side++) {
    const Q = P.turn(0, 0, side * 90), open = side === 0;
    // a point of the slope: s along the side, k rows above the foot of the glass, out of the glass by d
    const at = (s, k, d = 0) => Q.p3(HALF - k * CELL + d * .64, s, Y0 + k * RISE + d * .77);
    const gone = (j, k) => open && k < GAP_ROWS && j >= -GAP && j < GAP;
    const glass = (pts, seed) => {
      const e = [.55, seed, 0, 0], a = pts[0], b = pts[1], c = pts[2], d = pts[3] ?? pts[2];
      mesh.quad(a, b, c, d, pts.length > 3 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [1, 0], [.5, 1], [.5, 1]], [.13, .17, 1], M.GLASS, e);
    };
    for (let k = 0; k < ROWS; k++) {
      const n = ROWS - k, seed = j => (Math.abs(Math.sin(j * 12.9 + k * 78.2 + side * 37.7)) * 437.5) % 1;
      // s runs from right to left as seen from outside, so the corners go from +s to -s
      for (let j = -n + 1; j < n - 1; j++) if (!gone(j, k)) glass([at((j + 1) * CELL, k), at(j * CELL, k), at(j * CELL, k + 1), at((j + 1) * CELL, k + 1)],
          seed(j));
      glass([at(n * CELL, k), at((n - 1) * CELL, k), at((n - 1) * CELL, k + 1)], seed(n));
      glass([at(-(n - 1) * CELL, k), at(-n * CELL, k), at(-(n - 1) * CELL, k + 1)], seed(-n));
      // bar under this row
      const bar = (a, b, w = .035) => mesh.tube(at(a, k, .02), at(b, k, .02), w, w, 4, FRAME, M.METAL);
      if (open && k < GAP_ROWS) {
        bar(n * CELL, GAP * CELL);
        bar(-GAP * CELL, -n * CELL);
      } else bar(n * CELL, -n * CELL, k ? .035 : .06);
    }
    // bars up the slope, each to the hip
    for (let j = -ROWS + 1; j < ROWS; j++) {
      const from = open && Math.abs(j) < GAP ? GAP_ROWS : 0, to = ROWS - Math.abs(j);
      if (to > from) mesh.tube(at(j * CELL, from, .02), at(j * CELL, to, .02), .035, .035, 4, FRAME, M.METAL);
    }
    mesh.tube(at(HALF, 0, .02), at(0, ROWS, .02), .075, .075, 6, FRAME, M.METAL);
    // struts from the glass down to the paving
    for (let j = -ROWS; j <= ROWS; j++) {
      if (open && Math.abs(j) < GAP) continue;
      const s = j * CELL, corner = Math.abs(j) === ROWS, end = corner ? Math.sign(j) * FOOT : s;
      if (corner && j < 0) continue; // the next side draws it
      mesh.tube(at(s, 0), Q.p3(FOOT, end, 0), .06, .06, 4, STEEL, M.METAL);
    }
    // plinth, with a gap at the opening
    const plinth = (a, b) => {
      Q.block(HALF - .75, HALF - .35, a, b, lo, Y0 - .04, PLINTH, M.GRANITE, { top: [LID, M.GRANITE] });
    };
    if (open) {
      plinth(-HALF + .35, -GAP * CELL);
      plinth(GAP * CELL, HALF - .35);
    } else plinth(-HALF + .35, HALF - .35);
  }
  // inside: the stairwell with its parapet, open towards the entrance. The scan has the paving here at 5.78 m above the sea, higher than around the pyramid
  const floor = Math.max(ground, 5.8 - base);
  P.block(-4.4, 2.4, -2.6, 2.6, lo, floor + .02, PAVE, M.GRANITE);
  P.flat(P.rect(-3.6, 1.4, -1.6, 1.6), floor + .035, DARK, M.PAINT);
  for (const [a, b, c, d] of [[-3.75, 1.4, -1.75, -1.6], [-3.75, 1.4, 1.6, 1.75], [-3.75, -3.6, -1.6, 1.6]]) P.block(a, b, c, d, floor, floor + .95, LID,
      M.GRANITE);
  for (const [u, w] of [[-3, -3], [3, 3]]) lights.push([...P.p3(u, w, 2.4), .5]);
  const g = ground, ring = h => P.rect(-h, h, -h, h).map(p => P.at(...p)), shells = [];
  // from far away: four steps of a pyramid
  for (let k = 0; k < 4; k++) shells.push({ r: ring(HALF * (1 - (k + .4) / 4.4)), y0: k && g + Y0 + k * (TOP - Y0) / 4, y1: g + Y0 + (k + 1) * (TOP - Y0) / 4,
      top: g + Y0 + (k + 1) * (TOP - Y0) / 4, wall: mul(FRAME, .9), roof: FRAME });
  return { lights, shells };
}

export default { id: 87493936, replaces: 'building', ownFoot: true, build: ({ mesh, ...o }) => build(mesh, o) };
