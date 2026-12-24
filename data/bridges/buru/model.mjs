// The bridge of Buru iela over the Kīleveina ditch: a short concrete slab.
// Outline, deck, banks and water come from the map and the laser scan; the map says that it is a beam bridge.
// Guesses: slab, walls, and the railing of steel tubes. No open photograph shows this bridge, so it is kept as plain as such bridges usually are.
import { C, beamBridge, farWalls } from '../canal-kit.mjs';
const SIDES = [[[-741.6, 2225.5], [-717.3, 2236.6]], [[-704, 2207.4], [-728.3, 2196.4]]], FROM = [6.5, 7.2], TO = [18, 19];
/** posts with three tubes */ const rail = f => f.run(.3, f.L - .3, 2, (a, b, y, z) => { f.bar([a, y - .05, -.18], [a, y + 1.02, -.18], .03, C.STEEL, 6); for (const [h, r] of [[.35, .018], [.68, .018], [1.05, .03]]) f.bar([a, y + h, -.18], [b, z + h, -.18], r, C.STEEL, 6); });
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build: ctx => { beamBridge(ctx, SIDES, { from: FROM, to: TO, deep: .75, ribs: 1.8, fascia: .35, wall: C.CONCRETE, edge: { inn: .7, up: .06, down: .1 }, rail }); },
  far: ctx => farWalls(ctx, SIDES, FROM, TO)
};
