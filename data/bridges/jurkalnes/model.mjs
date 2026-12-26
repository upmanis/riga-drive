// Jūrkalnes iela over Zolitūdes iela and the footpaths beside it: two bridges of 36 m, one for each direction.
// Measured in the laser scan: outlines, height (6 m of room below), the guard rails beside the lanes (1.1 m over the road) and the railings at the edges (1.2 m).
// Guesses, as no open picture shows them from below: girders 1 m deep, the round columns and their places.
import { viaduct } from '../highway-kit.mjs';

const EAST = 8000000006227;
const WEST = 1010741772;
const under = [
  [7000000000036, 4],
  [159090922, 1.6],
  [871971595, 1.6],
];
export default viaduct(
  [
    { ways: [EAST], under, gap: 6, step: 12, deep: 1 },
    { ways: [WEST], under, gap: 6, step: 12, deep: 1 },
  ],
  [
    [EAST, -4.4, 1, 0.3],
    [EAST, 4.15, -1, 0.3],
    [WEST, -4.4, 1, 0.3],
    [WEST, 4.15, -1, 0.3],
  ],
);
