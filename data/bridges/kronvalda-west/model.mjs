// The western footbridge in Kronvalda parks: a flat concrete arch with a white iron railing.
// Length, width, height of the deck and the water come from the map and the laser scan; the map says that it is an arch. The white railing of upright bars is the plainest likely one, coloured like that of the other footbridge in the park.
// Guesses: the shape and thickness of the arch. No open photograph shows the whole bridge.
import { C, beamBridge, farWalls, barRail } from '../canal-kit.mjs';
const SIDES = [[[-516.6, -503.7], [-543.9, -479.2]], [[-541, -476.1], [-513.7, -500.5]]], FROM = [7.2, 7], TO = [30, 29.6], WHITE = [.6, .6, .57];
const rail = f => barRail(f, .2, f.L - .2, { h: 1.05, o: -.15, unit: 1.9, gap: .13, bar: .018, post: .045, top: .045, col: WHITE });
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build: ctx => { beamBridge(ctx, SIDES, { from: FROM, to: TO, deep: t => .42 + 1.7 * (2 * t - 1) ** 2, fascia: .24, out: .08, wall: C.CONCRETE, edge: { inn: 1.1, up: .04, down: .08 }, rail }); },
  far: ctx => farWalls(ctx, SIDES, FROM, TO)
};
