// Torņakalna iela over the railway: 45 m, two lanes and narrow walks.
// Measured in the laser scan: outline, height (7.7 m over the tracks), the guard rails beside the lanes (.8 m) and the railings at the edges (1.25 m).
// Guesses, as no open picture shows it from below: girders .9 m deep, the round columns, which keep clear of the tracks.
import { viaduct } from '../highway-kit.mjs';

const STREET = 8000000014386;
const under = [
  [188361605, 2.6],
  [188361609, 2.6],
  [8000000010546, 2.6],
];
export default viaduct([{ ways: [STREET], under, gap: 4.5, step: 13, deep: 0.9 }], [
  [STREET, -3.35, 1, 0.12],
  [STREET, 3.3, -1, 0.12],
]);
