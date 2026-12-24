// The buildings that are not made by the kit: modelled one by one, or described front by front.
import { APSARA } from './apsara.mjs'; import { HERO as BRIVIBAS } from './brivibas.mjs'; import { loadFacades } from './described.mjs'; import { mcdonalds } from './mcdonalds.mjs'; import { OPERA } from './opera.mjs'; import { AREAS, toMap } from './places.mjs'; import { RADISSON } from './radisson.mjs'; import { LANDMARKS } from './landmarks/index.mjs';
/** modelled by hand with their own signs, so the kit leaves them out */
export const HAND = new Set([APSARA.id, OPERA, RADISSON.id, RADISSON.canopy, ...LANDMARKS.map(l => l.id)]);
/** Fronts by building: the five by the monument, McDonald's and the described ones. put places a shared model. */
export const heroes = put => { const H = { ...BRIVIBAS, ...mcdonalds(put) }; for (const [k, a] of Object.entries(AREAS)) Object.assign(H, loadFacades(k, put, toMap(a))); return H; };
