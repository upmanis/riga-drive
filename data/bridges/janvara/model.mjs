// The bridge of 13. janvāra iela over the city canal, which runs in a tunnel below it: a concrete slab, low granite posts and cast-iron panels with wheels.
// Measured on open photographs (data/photo-credits.json): panels .98 m long and 1.05 m high, two wheels of eight spokes in each, handrail 11 cm wide. The scale was taken from a person who stands beside the railing.
// Guesses: slab, walls and piers of the tunnel, which no photograph shows well.
import { C, beamBridge, farWalls, pillar, rosettes } from '../canal-kit.mjs';
const SIDES = [[[220.8, 501], [204, 501.3]], [[204.1, 557.1], [219.2, 546.7]]], FROM = [.8, 2.4], TO = [14.4, 16.6];
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build(ctx) { const F = beamBridge(ctx, SIDES, { from: FROM, to: TO, deep: .9, wall: C.CONCRETE, ribs: 2, edge: { inn: .6, up: .08, down: .12, col: C.GREY } }); for (const f of F) { for (const s of [.35, f.L - .35]) pillar(f, s, { w: .6, h: 1.25, o: -.22, col: C.GREY, courses: 1.1 }); rosettes(f, .65, f.L - .65, { o: -.22 }); } },
  far: ctx => farWalls(ctx, SIDES, FROM, TO)
};
