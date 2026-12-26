// Kārļa Ulmaņa gatve over the railway and the streets beside it: 400 m, two carriageways of two lanes and a walk on either side.
// Measured in the laser scan: outline, height (8 m of room below), the rail between the carriageways on its kerb (1.05 m), the guard rails between lanes and
// walks (.85 m), the walks of 2 m and the railings at the edges (1.1 m).
// Guesses, as no open picture shows it from below: girders 1.3 m deep, the round columns and the 24 m from one row to the next.
import { viaduct } from '../highway-kit.mjs';

const WEST = 8000000017348;
const EAST = 8000000017355;
const under = [
  [45371872, 5.5],
  [41213116, 4],
  [420733217, 4],
  [891050266, 2.5],
  [52347617, 3.5],
  [197481440, 3.5],
  [8000000017440, 3.5],
  [390213939, 1.5],
  [390213957, 1.5],
  [1410554758, 1.5],
];
export default viaduct([{ ways: [WEST, EAST], under, gap: 6, step: 24, deep: 1.3 }], [
  [WEST, -5, 0, 0.3],
  [WEST, 4.55, -1, 0.1],
  [EAST, 4.6, -1, 0.1],
]);
