// Ramps of Salu tilts on Zaķusala: four narrow decks over the paths of the island.
// Measured: outline from the map, heights of deck and ground in the laser scan; the paths below, which the columns keep clear of, from the map. Girders, cross-beams, round columns and the railing follow photographs of the ramps on the other bank (data/photo-credits.json).
// Guesses: the places and the number of the columns, their thickness, depth of the girders, the walls at the ends.
import { farRamps, ramps } from '../salu-ramps/ramps.mjs';
const SPECS = [{ ways: [89016801], under: [[106071670, 1.6]] }, { ways: [89016799], under: [[106071679, 1.6], [1545836199, 1.6]] }, { ways: [89016794], under: [[106071670, 1.6], [406951914, 1.6]] }, { ways: [89016784], under: [[106071679, 1.6]] }];
export default { soffit: false, sides: false, rails: false, build: ctx => ramps(ctx, SPECS), far: ctx => farRamps(ctx, SPECS) };
