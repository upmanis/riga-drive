// The two bridges of Mūkusalas iela over the Kīleveina ditch, where it meets the river: concrete beams, the longer one on two rows of piers.
// Outline, deck, banks and water come from the map and the laser scan; the map says that it is a beam bridge.
// Guesses: beams, walls, the place of the piers, and the railing of flat bars. No open photograph shows this bridge, so it is kept as plain as such bridges usually are.
import { C, barRail, beamBridge, farWalls } from '../canal-kit.mjs';
const A = [[[-827.2, 1388.1], [-818.2, 1402.2]], [[-804.3, 1393.3], [-813.2, 1379.2]]], B = [[[-802.2, 1353.9], [-779.5, 1391.5]], [[-768, 1385.1], [-790.8, 1346.9]]], PA = [[3, 3], [14.4, 14.2]], PB = [[4, 3], [40, 40]];
const rail = f => barRail(f, .3, f.L - .3, { h: 1.1, unit: 2, gap: .14, bar: .02, post: .07, top: .07, col: [.27, .28, .28] }), look = { deep: .8, ribs: 1.9, fascia: .38, wall: C.CONCRETE, edge: { inn: .7, up: .06, down: .1 }, rail };
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build: ctx => { beamBridge(ctx, A, { from: PA[0], to: PA[1], ...look }); beamBridge(ctx, B, { from: PB[0], to: PB[1], piers: [.3, .7], ...look }); },
  far: ctx => { farWalls(ctx, A, ...PA); farWalls(ctx, B, ...PB); }
};
