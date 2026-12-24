// The eastern footbridge in Kronvalda parks: a flat concrete arch with a white iron railing.
// Length, width, height of the deck and the water come from the map and the laser scan; the map says that it is an arch. The railing of square bars, painted white and rusty at the edges, two of which meet at a narrow angle, follows a close photograph (data/photo-credits.json) that shows only two of its bars.
// Guesses: the shape and thickness of the arch. No open photograph shows the whole bridge.
import { C, beamBridge, farWalls, iron } from '../canal-kit.mjs';
const SIDES = [[[-478.1, -422.6], [-454.8, -405.6]], [[-452.3, -408.9], [-475.7, -425.9]]], FROM = [6.2, 2.4], TO = [26.4, 22.6], WHITE = [.6, .6, .57], RUST = [.2, .085, .035];
const rail = f => iron(f, .2, f.L - .2, { unit: 1.9, o: -.15, lift: .04, col: WHITE }, (put, w, k) => { put([[0, 1.05], [w, 1.05]], .045, .05); put([[0, .1], [w, .1]], .03, .03); put([[0, -.05], [0, 1.05]], .045, .045); put([[0, -.05], [0, .02]], .06, .06, RUST); for (let i = 0; i < 7; i++) { const x = w * (i + .5) / 7, e = w / 14 - .012; put([[x - e, .1], [x - .014, 1.03]], .02, .02); put([[x + e, .1], [x + .014, 1.03]], .02, .02); if ((i * 5 + k * 3) % 11 === 0) put([[x - e * .45, .56], [x - e * .3, .7]], .024, .024, RUST); } });
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build: ctx => { beamBridge(ctx, SIDES, { from: FROM, to: TO, deep: t => .42 + 2.1 * (2 * t - 1) ** 2, fascia: .24, out: .08, wall: C.CONCRETE, edge: { inn: 1.1, up: .04, down: .08 }, rail }); },
  far: ctx => farWalls(ctx, SIDES, FROM, TO)
};
