// The railway over Dzirnavu iela: a street in a tunnel of concrete frames. North part (all tracks of today): photos of 2011 to 2023 show two rows of square columns, beams that thicken at the columns, a portal for walkers on either side of the roadway, and the railing of the old viaducts (pattern in ../railway-bridge/parts.mjs).
// South part, for Rail Baltica: in photos of July 2023 it was being built (walls of plain concrete, scaffolding for the deck), on the map it is still "construction". Shown as the bare structure, without tracks; its columns, beams and railing are a guess.
// Measured: the outlines and the height of the deck. From the map: where roadway and footways lie. Guesses: sizes of columns and beams, their distance of 3 m (counted roughly in one photo).
import { M } from '../../../tools/geom.mjs';
import { CONCRETE, NEW, along, edge, edgeFar, railBand, railPlain, street } from '../railway-bridge/parts.mjs';
/** Dzirnavu iela, from the station side to the south */
const ROAD = [[743.2, 502], [760.2, 598.5], [763.6, 614.5]], OLD = [1, 59], RB = [70, 112.6], NORTH = [[754.6, 501.3], [731.5, 502.6], [0, -1]], SOUTH = [[752.9, 616.4], [775.7, 612.5], [.17, .98]];
const from = (a, b, step) => { const n = Math.round((b - a) / step); return Array.from({ length: n + 1 }, (_, k) => a + (b - a) * k / n); };
/** the two passages from the western footway to the platforms */
const passage = (s, o) => o > 0 && [30.5, 46.5].some(p => Math.abs(s - p) < 1.6);
export default {
  sides: false, rails: false, lamps: false,
  build(ctx) {
    const X = ctx.axis(ROAD);
    street(ctx, X, { walls: [() => -11, () => 9.7], rows: [() => -6.6, () => 5.5], frames: from(...OLD, 2.9), open: passage });
    // a path of the map crosses the western row at the south end: no column there
    street(ctx, X, { walls: [() => -11, () => 8.4], rows: [() => -7.4, () => 5.9], frames: from(...RB, 5.3), col: NEW, post: .7, depth: .5, keep: (s, d) => d < 0 || s < 105 });
    edge(ctx, ...NORTH, { depth: 1.65, rail: (m, a, b) => railBand(m, a, b, [.42, .41, .37]) }); edge(ctx, ...SOUTH, { depth: 1.8, pedestals: false, col: NEW, rail: railPlain });
  },
  far(ctx) { const X = ctx.axis(ROAD), A = along(X); for (const [s0, s1] of [[1, 12], [92, 112]]) for (const d of [-11.3, -6.8, 5.6, 9.2]) if (ctx.own(X.at((s0 + s1) / 2, d))) A.box(ctx.far, s0, s1, d - .3, d + .3, 3, 9.6, CONCRETE, M.FAR, 'lre'); edgeFar(ctx, ...NORTH, 1.1, [.36, .35, .32]); edgeFar(ctx, ...SOUTH); },
};
