// The footbridge beside the National Library, over a service road that lies below the street: a thin slab between two walls.
// Outline, deck, banks and water come from the map and the laser scan; the map says that it is a beam bridge.
// Guesses: slab, walls, and the railing of thin steel bars. No open photograph shows this bridge, so it is kept as plain as such bridges usually are.
import { C, barRail, beamBridge, farWalls } from '../canal-kit.mjs';
const SIDES = [[[-1019.2, 1213.1], [-1002.8, 1198.2]], [[-1008.1, 1192.6], [-1024.5, 1207.7]]], FROM = [3.6, 1], TO = [21, 18.4];
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build: ctx => { beamBridge(ctx, SIDES, { from: FROM, to: TO, deep: .4, fascia: .3, out: .05, wall: C.PALE, wallMat: 0, edge: { inn: 1.1, up: .04, down: .08 }, rail: f => barRail(f, .2, f.L - .2, { h: 1.1, unit: 1.6, gap: .11, bar: .012, post: .035, top: .04, o: -.1, col: C.STEEL }) }); },
  far: ctx => farWalls(ctx, SIDES, FROM, TO)
};
