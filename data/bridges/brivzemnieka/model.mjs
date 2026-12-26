// Friča Brīvzemnieka iela over the railway: 53 m, two lanes with tram tracks and walks on a kerb.
// Measured in the laser scan: outline, height (8 m over the tracks), the walks and the railings at the edges (1.1 m).
// Guesses, as no open picture shows it from below: girders 1 m deep, the round columns, which keep clear of the tracks.
import { viaduct } from '../highway-kit.mjs';

const STREET = 8000000013988;
const under = [
  [88637406, 2.6],
  [188361605, 2.6],
  [188361609, 2.6],
  [188361617, 2.6],
  [305202181, 2.6],
];
export default viaduct([{ ways: [STREET], under, gap: 5.5, step: 13, deep: 1 }]);
