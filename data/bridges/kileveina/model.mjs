// Kīleveina tilts, the footbridge over the Kīleveina ditch: a light deck of steel beams, and a railing of pale slats that cross each other in two layers under a timber handrail.
// Measured on two open photographs (data/photo-credits.json): railing 1.1 m, slats about 8 cm wide. Length, width and height come from the map and the laser scan.
// Guesses: the beams and walls below the deck.
import { C, beamBridge, farWalls, iron } from '../canal-kit.mjs'; import { M } from '../../../tools/geom.mjs';
const SIDES = [[[-832.5, 1781.2], [-864.9, 1782.5]], [[-864.5, 1788.3], [-832.2, 1787.2]]], FROM = [6, 6], TO = [26, 26], SLAT = [.55, .53, .47];
const rail = f => { for (const [o, e] of [[-.13, 0], [-.19, 1]]) iron(f, .3, f.L - .3, { unit: 1.6, o, lift: .04, col: SLAT }, (put, w) => { for (let i = 0; i < 8; i++) { const x = w * i / 8, d = .22; put(e ? [[x, 1.02], [x + d, .06]] : [[x, .06], [x + d, 1.02]], .055, .012, SLAT, true); } });
  iron(f, .3, f.L - .3, { unit: 1.6, o: -.16, lift: .04, col: C.STEEL }, (put, w) => { put([[0, -.06], [0, 1.06]], .05, .03); put([[0, .1], [w, .1]], .04, .036); put([[0, 1], [w, 1]], .04, .036); }); iron(f, .3, f.L - .3, { unit: 1.6, o: -.16, lift: .04, col: [.3, .17, .085], mat: M.WOOD }, (put, w) => put([[0, 1.1], [w, 1.1]], .06, .13)); };
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build: ctx => { beamBridge(ctx, SIDES, { from: FROM, to: TO, deep: .7, ribs: 1.6, fascia: .3, out: .06, wall: C.CONCRETE, wallMat: M.PLASTER, edge: { inn: 1.1, up: .04, down: .1 }, rail }); },
  far: ctx => farWalls(ctx, SIDES, FROM, TO)
};
