// The path for walkers and cyclists over the Mārupīte, 11 m long.
// Outline and width come from the map, which also says that its floor is of metal; the scan of 2016 shows no deck, only water. Guesses: its height, level with the banks at both ends (6.3 m), slab, ends and a railing of thin steel bars.
import { C, barRail, beamBridge, farWalls } from '../canal-kit.mjs';

const SIDES = [
  [
    [-2384.6, 2737.2],
    [-2376.6, 2729.4],
  ],
  [
    [-2379.2, 2727.3],
    [-2387.3, 2734.9],
  ],
];
const FROM = [1, 1];
const TO = [10.2, 10.1];
export default {
  soffit: false,
  sides: false,
  rails: false,
  lamps: false,
  build(ctx) {
    const rail = f => barRail(f, 0.1, f.L - 0.1, { h: 1.1, unit: 1.8, gap: 0.12, bar: 0.01, post: 0.035, top: 0.04 });
    beamBridge(ctx, SIDES, { from: FROM, to: TO, deep: 0.25, fascia: 0.22, out: 0.04, foot: 3.5, wall: C.PALE, wallMat: 0, edge: { inn: 0.15, up: 0.03, down: 0.08 }, rail });
  },
  far: ctx => farWalls(ctx, SIDES, FROM, TO, 4),
};
