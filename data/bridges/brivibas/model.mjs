// The bridge of Brīvības laukums over the city canal, also called Alexander Bridge: one flat stone arch, pilasters, a parapet with terracotta rosettes and four candelabra with globes.
// Measured on open photographs (data/photo-credits.json) against the outline of the map: span about 10 m, rise a fifth of it, 15 rosettes, 29 rough voussoirs with smooth stones between them. Water level and deck come from the laser scan.
// Guesses: the shape of the wall under water, the depth of the parapet, the exact height of the lamps (3.4 m above their posts).
import { farStone, segment, stoneBridge } from '../canal-kit.mjs';
const SIDES = [[[-52.5, 36.7], [-68.3, 55]], [[-41.6, 77.9], [-25.8, 59.7]]], ARCH = { c: [12.1, 12.6], a: 5, ys: 1.5, yc: 3.45, curve: segment };
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build: ctx => stoneBridge(ctx, SIDES, ARCH, { panels: 15, ends: 2.4, ring: { stones: 27 } }),
  far: ctx => farStone(ctx, SIDES, ARCH)
};
