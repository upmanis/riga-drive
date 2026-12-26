import { EXTRA, LOWER, ME, SHOE, UPPER } from './human/cast';
import { CLOTH, hex, on } from './wardrobe';
/** What the player wears: a vest without sleeves, track trousers with three stripes down each leg, and trainers, from photos (tools/people/pictures.mjs).
 *  To change the colours, edit PLAYER below, or call `player.wear({ ...PLAYER, ... })` while the game runs. They are written '#rrggbb'. */
export interface Outfit {
  top: string;
  trousers: string;
  umbrella: string;
}
export const PLAYER: Outfit = { top: '#dfdfdc', trousers: '#1b1c20', umbrella: '#1d2b44' };

/** part of the body, its colour, and what the shader needs to know about it */
export const coloursOf = (o: Outfit): [number, number[]][] => [
  [UPPER, on(ME, 0, hex(o.top))],
  [LOWER, on(ME, 1, hex(o.trousers))],
  [SHOE, [...hex('#17150f'), 0]],
  [EXTRA, [...hex(o.umbrella), CLOTH.umbrella]],
];
