// The road to the airport over Kārļa Ulmaņa gatve and its two ramps: two bridges beside each other, 80 m long, one for each direction.
// Measured in the laser scan: outlines, height (7 m of room below), the guard rails beside the lanes (.8 m) and the railings at the edges (1.1 m).
// Guesses, as no open picture shows them from below: girders 1.2 m deep, the round columns and their places, which keep clear of every lane.
import { viaduct } from '../highway-kit.mjs';

const OUT = 8000000005724;
const IN = 8000000005380;
const under = [
  [43973659, 5.8],
  [7000000000041, 6],
  [1117622085, 4],
  [43973661, 4],
];
export default viaduct(
  [
    { ways: [OUT], under, gap: 6, step: 22, deep: 1.2 },
    { ways: [IN], under, gap: 6, step: 22, deep: 1.2 },
  ],
  [
    [OUT, -4.75, 1],
    [OUT, 4.6, -1],
    [IN, -4.75, 1],
    [IN, 4.6, -1],
  ],
);
