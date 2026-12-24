// Ģenerāļa Radziņa krastmalas tilts over the city canal: a wide slab of concrete beams beside the river.
// Outline, deck, banks and water come from the map and the laser scan; the map says that it is a beam bridge.
// Guesses: beams, walls, and the railing of upright bars. No open photograph shows this bridge, so it is kept as plain as such bridges usually are.
import { C, barRail, beamBridge, farWalls } from '../canal-kit.mjs';
const SIDES = [[[-92.9, 935.2], [-111.5, 920.9]], [[-119.8, 964.2], [-98.3, 980.5]]], FROM = [5.2, 8], TO = [15, 18.6];
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build: ctx => { beamBridge(ctx, SIDES, { from: FROM, to: TO, deep: .85, ribs: 2, fascia: .4, wall: C.GREY, edge: { inn: .7, up: .06, down: .1 }, rail: f => barRail(f, .3, f.L - .3, { h: 1.1, unit: 2, gap: .12, bar: .016, post: .06, top: .055, col: [.1, .105, .11] }) }); },
  far: ctx => farWalls(ctx, SIDES, FROM, TO)
};
