import { INNER, SKIN, SOLE } from './cast';
/** What passers-by may carry or put on besides their clothes: a bag, a scarf, a hat. Everybody of a build has the same ones in their body, made by
 *  tools/people/carried.mjs; whether somebody really wears them is told by the fourth number of their colour, see dress() in wardrobe.ts: 0 = not there. */
export interface Extras {
  /** pack: on the back; sling: at the hip, on a strap across the chest */
  bag: 'pack' | 'sling';
  /** of leather, not of cloth */
  leather?: boolean;
  hat?: boolean;
  scarf?: boolean;
}
/** by the number of the build in cast.ts */
export const EXTRAS: Extras[] = [
  { bag: 'pack', scarf: true },
  { bag: 'sling', leather: true, scarf: true },
  { bag: 'sling', leather: true },
  { bag: 'pack', hat: true },
  { bag: 'pack', hat: true },
  { bag: 'pack', hat: true },
  { bag: 'pack', hat: true },
  { bag: 'sling', scarf: true },
  { bag: 'sling', leather: true, scarf: true },
  { bag: 'sling', leather: true },
  { bag: 'pack', scarf: true },
  { bag: 'sling', leather: true, scarf: true },
  { bag: 'sling', leather: true, scarf: true },
  { bag: 'sling', scarf: true },
  { bag: 'pack', scarf: true },
  { bag: 'sling', leather: true },
  { bag: 'sling', leather: true, scarf: true },
  { bag: 'sling', leather: true },
];
/** colours of the look that passers-by do not need for anything else */
export const BAG = INNER,
  SCARF = SOLE,
  HAT = SKIN;
/** What a triangle of these things is made of, whatever colour the person has chosen; written where bodies have the number of their picture. */
export const CLOTHLIKE = 0,
  STEEL = 1,
  DARK = 2,
  PLASTIC = 3,
  WEBBING = 4;

/** colours of bags, '#rrggbb', of leather or of cloth, and of what is knitted */
const LEATHER = ['#2a1d16', '#17130f', '#4a2f1f', '#6b4527', '#1b1b1d'];
const CANVAS = ['#1c1d20', '#26323f', '#3a3f35', '#17181a', '#5b5f63', '#6a2f2c', '#8a7a5c'];
const WOOL = ['#22252b', '#6d6f73', '#5a2329', '#26384a', '#b9ab93', '#1a1a1c', '#7b5a35', '#39483c'];
/** kinds of cloth in people.wgsl, see CLOTH in wardrobe.ts; a fraction tells the pattern */
const KNITTED = 5,
  BAGGY = 6;
/** What somebody has on: slot, colour and kind of each thing. `chance`: 0 to 1, anew for each person. */
export function extrasOf(build: number, chance: number): [slot: number, colour: string, kind: number][] {
  const e = EXTRAS[build],
    out: [number, string, number][] = [];
  if (!e) return out;
  /** other numbers from the same one, so that nothing else in the game is left to a different chance */
  const more = (n: number) => {
    const q = Math.sin((chance + n) * 127.1) * 43758.5453;
    return q - Math.floor(q);
  };
  const one = (l: string[], n: number) => l[Math.floor(more(n) * l.length)];
  if (more(1) < 0.45) out.push([BAG, one(e.leather ? LEATHER : CANVAS, 2), BAGGY + (e.leather ? 0.3 : 0)]);
  if (e.scarf && more(3) < 0.4) out.push([SCARF, one(WOOL, 4), KNITTED + (more(5) < 0.35 ? 0.3 : 0)]);
  if (e.hat && more(6) < 0.4) out.push([HAT, one(WOOL, 7), KNITTED]);
  return out;
}
