// The ramp beside Muitas iela, which climbs from the street to the deck of the bridge above: a narrow concrete slab on walls, with a passage below its upper end.
// Outline, deck, banks and water come from the map and the laser scan; the map says that it is a beam bridge.
// Guesses: slab, piers, and the railing of upright bars. No open photograph shows this bridge, so it is kept as plain as such bridges usually are.
import { C, barRail, beamBridge, farWalls } from '../canal-kit.mjs';
const SIDES = [[[-779.8, -334.8], [-762.8, -287.8]], [[-755.9, -290.2], [-772.8, -337.3]]], FROM = [.6, 21], TO = [29, 49.4];
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build: ctx => { beamBridge(ctx, SIDES, { from: FROM, to: TO, deep: .7, fascia: .4, piers: [.72], foot: 3, wall: C.CONCRETE, wallMat: 0, edge: { inn: .5, up: .1, down: .1 }, rail: f => barRail(f, .3, f.L - .3, { h: 1.1, unit: 2, gap: .13, bar: .018, post: .06, top: .06, col: C.STEEL }) }); },
  far: ctx => farWalls(ctx, SIDES, FROM, TO, 3)
};
