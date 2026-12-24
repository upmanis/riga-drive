// The bridge of Eksporta iela over the mouth of the city canal: concrete beams under a wide deck, walls of dark granite blocks, a plain steel railing.
// Measured on one open photograph (data/photo-credits.json): beam .9 m with a border of .35 m, railing 1 m with thin square bars about 14 cm apart. Deck and water level come from the laser scan.
// Guesses: the row of piers in the middle and the beams below the deck. The concrete blocks beside the traffic in the photograph are left out: they belong to road works.
import { C, barRail, beamBridge, farWalls } from '../canal-kit.mjs';
const SIDES = [[[-957.6, -678.6], [-959, -654.1]], [[-897, -656.4], [-897.9, -680.6]]], FROM = [2.5, 3], TO = [21.5, 21.5];
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build: ctx => { beamBridge(ctx, SIDES, { from: FROM, to: TO, deep: .95, wall: C.DARK, ribs: 2.4, piers: [.5], fascia: .38, rail: f => barRail(f, .3, f.L - .3, { h: 1, gap: .14, unit: 2.1, col: [.12, .12, .115], post: .04, top: .035, bar: .012, o: -.15 }) }); },
  far: ctx => farWalls(ctx, SIDES, FROM, TO)
};
