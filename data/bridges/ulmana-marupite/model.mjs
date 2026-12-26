// Kārļa Ulmaņa gatve over the Mārupīte and two small streets: 60 m, two carriageways and wide walks.
// Measured in the laser scan: outline, height (5 m of room over the streets), walks 3 m wide, the railings at the edges (1 m) and between the carriageways (1.3 m).
// Guesses, as no open picture shows it from below: girders 1.05 m deep, the round columns and their places; the rows follow the street below. The gap of 1.5 m between the carriageways is closed.
import { viaduct } from '../highway-kit.mjs';

const EAST = 8000000008586;
const WEST = 8000000008594;
const under = [
  [384988460, 3],
  [8000000008118, 3],
  [8000000008139, 3],
];
export default viaduct([{ ways: [WEST, EAST], under, row: 8000000008118, gap: 6, step: 16, deep: 1.05 }], [
  [WEST, -5.2, 1, 0.3],
  [EAST, -5.2, 1, 0.3],
  [WEST, 7.9, -1, 0.1],
]);
