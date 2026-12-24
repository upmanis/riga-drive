// The bridge of Prāgas iela over the city canal beside the market: concrete girders that grow deeper towards two piers, and a concrete railing of posts and three rails.
// Measured on one open photograph (data/photo-credits.json) against the outline of the map: middle span 19 m, side spans about 6.5 m, girders .8 m in the middle and 1.5 m above the piers. Deck and water level come from the laser scan.
// Guesses: the number of girders, and that the railing of the photograph, taken before the repair of 1999, still stands.
import { C, beamBridge, farWalls } from '../canal-kit.mjs'; import { M } from '../../../tools/geom.mjs';
const SIDES = [[[121.9, 711.8], [139.6, 744.9]], [[161.5, 733.2], [143.3, 700.4]]], FROM = [3, 3], TO = [35, 35], PIER = 6.5 / 32;
const deep = t => { const d = Math.min(Math.abs(t - PIER), Math.abs(1 - PIER - t)) * 32; return .8 + .75 * Math.max(0, 1 - d / 8) ** 2; };
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build: ctx => { beamBridge(ctx, SIDES, { from: FROM, to: TO, deep, wall: C.CONCRETE, wallMat: M.PLASTER, ribs: 2.6, piers: [PIER, 1 - PIER], rail: f => f.run(.3, f.L - .3, 2.2, (a, b, y, z) => { f.block(a - .1, a + .1, y, y + 1.05, -.36, -.12, C.PALE, M.PLASTER, 'u'); for (const h of [.2, .52, .86]) f.block(a + .1, b - .1, y + h, y + h + .13, -.31, -.17, C.PALE, M.PLASTER, 'lr', z + h, z + h + .13); }) }); },
  far: ctx => farWalls(ctx, SIDES, FROM, TO)
};
