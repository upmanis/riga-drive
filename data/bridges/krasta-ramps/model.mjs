// The two loops that lead from Salu tilts down to Krasta iela, east of the ramps in ../salu-ramps.
// Measured: outline from the map, heights of deck and ground in the laser scan; the streets below, which the columns keep clear of, from the map.
// Guesses, taken over from the ramps next to them: girders, cross-beams, round columns and the railing. No photograph of these two was looked at.
import { farRamps, ramps } from '../salu-ramps/ramps.mjs';
const BELOW = [[22464691, 5.6], [1117665582, 5.6], [1215724422, 1.4]], SPECS = [
  { ways: [37262918], under: [...BELOW, [845417686, 1.8]] },
  { ways: [27133272], under: [...BELOW, [219652642, 5.6], [845417685, 3.4], [938579496, 1.8], [972807187, 1.4], [1270971198, 1.4]] }
];
export default { soffit: false, sides: false, rails: false, build: ctx => ramps(ctx, SPECS), far: ctx => farRamps(ctx, SPECS) };
