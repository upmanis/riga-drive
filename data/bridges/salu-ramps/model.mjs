// Ramps and viaducts of Salu tilts on the right bank, over Krasta iela, Mazā Krasta iela and the tram line.
// Measured: outline from the map, heights of deck and ground in the laser scan; the streets below, which the columns keep clear of, from the map. Girders, cross-beams with narrow ends, round columns and the dark railing of upright bars follow open photographs (data/photo-credits.json).
// Guesses: the places and the number of the columns, their thickness (1 m), depth of the girders (1.05 m, .65 m over the tram on the short ramps), the walls at the ends. The stair south of the bridge is left as the terrain shows it.
import { farRamps, ramps } from './ramps.mjs';
const KRASTA = [[25610108, 5.6], [35572854, 5.6]], SPECS = [
  { ways: [27133294], under: KRASTA },
  { ways: [27133296], under: [...KRASTA, [223946859, 1.6]] },
  { ways: [193480665], under: [[334324595, 3.7], [334324616, 1.4], [334324630, 1], [334324675, 1.7], [334324678, 1.7]], row: 334324675, step: 9, deep: .65 },
  { ways: [34556813], under: [[334324596, 3.7], [334324618, 1], [334324628, 1.4], [334324676, 1.7], [334324677, 1.7]], row: 334324676, step: 9, deep: .65 },
  { ways: [27133331, 406784580], under: [[37707621, 5.6], [38349196, 8.8]], row: 38349196, gap: 6, step: 14 },
  { ways: [37262919, 160947889], under: [[334324597, 3.7], [334324615, 1], [334324626, 1.4], [334324679, 1.7], [334324680, 1.7]], row: 334324680, step: 9 }
];
export default { soffit: false, sides: false, rails: false, build: ctx => ramps(ctx, SPECS), far: ctx => farRamps(ctx, SPECS) };
