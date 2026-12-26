// What people on the street wear: their clothes are photos (human/cast.ts); here is how one of the colours in human/fabric.ts is chosen.
// The player's own colours are in outfit.ts.
import { COURIER, EXTRA, GUARD, INNER, LOOKS, LOWER, POLICEMAN, POLICEWOMAN, SHOE, SKIN, SOLE, UPPER } from './human/cast';
import { FABRIC, TONES, TOPS, TROUSERS, madeOf, type Fabric } from './human/fabric';
import { extrasOf } from './human/extras';
import shades from './human/shades.json';

/** colours are written '#rrggbb' and drawn in linear light */
export const hex = (s: string) => [1, 3, 5].map(i => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2);
const light = (c: number[]) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;

/** kinds of cloth, numbered as in people.wgsl: as in the photo, dyed, of umbrellas, knitted, of bags, the uniform of the police, the greatcoat of the guard,
 *  the jacket of a courier; 2 to 4 on clothes: see human/fabric.ts */
export const CLOTH = { photo: 0, dyed: 1, umbrella: 4, knitted: 5, bag: 6, police: 7, guard: 8, courier: 9 } as const;
const UMBRELLAS = ['#1d1d20', '#20303f', '#7a2230', '#1d1d20', '#2f5140', '#33506f', '#b08a34', '#1f2a44', '#8d8578', '#a32a2c'];
/** how umbrellas are made: of one colour, with a pale band at the hem, every other panel pale; as fractions of the kind of cloth */
const PANELS = [0, 0, 0, 0.2, 0, 0, 0.4];
/** the uniform of the State Police: dark blue, its yellow panels and bands are painted in people.wgsl */
const NAVY = '#1b2540';
/** the honour guard: greatcoat and cap of one brown cloth, black leather and gloves */
const GUARD_BROWN = '#3b3529';
const GUARD_BLACK = '#121213';
/** black gloves, as the kind of cloth tells; of a policewoman what hangs on her belt is of this colour, too */
export const GLOVED = [...hex('#17171a'), CLOTH.courier];
/** buckles and studs of the police */
const STEEL = '#8b8f94';

const usual = (build: number) => (build === COURIER ? CLOTH.courier : CLOTH.dyed);
/** A colour as the shader wants it, for cloth that is `shade` bright in the photo: dyed keeps its folds and becomes this bright. `part`: 0 top, 1 trousers. */
export const on = (build: number, part: number, c: number[], kind: number = usual(build)) => [...c.map(v => v / Math.max(shades[build][part], 0.004)), kind];

/** The same for a passer-by: the fourth number also tells what cloth it is and how light the photo is, see `fsP` in people.wgsl. */
const cloth = (fabric: Fabric, kind: number, c: number[], shade: number) => [
  ...c.map(v => v / Math.max(shade, 0.004)),
  kind + FABRIC[fabric] * 10 + shade * 0.4,
];

/** Everything that somebody of this build may wear. Nothing in a list: as in the photo. */
export function wardrobe(build: number) {
  const { dye } = LOOKS[build],
    [top, legs] = madeOf(build);
  /** dark cloth has too few shades in its photo to become light, and bright cloth would lose its folds in the dark */
  const fits = (list: string[], part: number) => list.filter(c => light(hex(c)) < shades[build][part] * 7 + 0.01 && light(hex(c)) > shades[build][part] * 0.03);
  return {
    top: dye?.upper ? fits(TOPS[top], 0) : [],
    trousers: dye?.lower ? fits(TROUSERS[legs], 1) : [],
    umbrellas: UMBRELLAS,
  };
}

/** Dresses somebody: nine rows of four numbers from L[o] on. The fourth of each is the kind of cloth. `chosen`: colours that are not left to chance; null: as in the photo. */
export function dress(build: number, rnd: () => number, L: Float32Array, o: number, chosen: { top?: string | null; trousers?: string | null; umbrella?: string } = {}) {
  const pick = (l: string[]): string | undefined => l[Math.floor(rnd() * l.length)];
  const set = (slot: number, c: number[]) => L.set(c, o + slot * 4);
  const [upper, lower, umbrella, luck] = [pick(wardrobe(build).top), pick(wardrobe(build).trousers), pick(UMBRELLAS)!, rnd()],
    some = 0.88 + luck * 0.24;
  L.fill(0, o, o + 36);
  for (const k of [SKIN, INNER, SOLE]) set(k, [0.02, 0.02, 0.02, 0]);
  set(SHOE, [...hex('#17150f'), 0]);
  set(EXTRA, [...hex(chosen.umbrella ?? umbrella), CLOTH.umbrella + PANELS[Math.floor(some * 997) % PANELS.length]]);
  if (build === GUARD) {
    for (const k of [UPPER, LOWER, EXTRA]) set(k, [...hex(GUARD_BROWN), CLOTH.guard]);
    for (const k of [SHOE, SOLE]) set(k, [...hex(GUARD_BLACK), CLOTH.guard]);
    return;
  }
  if (build === POLICEMAN || build === POLICEWOMAN) {
    [UPPER, LOWER].forEach((slot, part) => set(slot, on(build, part, hex(NAVY), CLOTH.police)));
    set(EXTRA, [...hex(STEEL), 0]);
    if (build === POLICEWOMAN) set(SHOE, GLOVED);
    return;
  }
  if (build === COURIER) set(SHOE, GLOVED);
  for (const [slot, colour, kind] of extrasOf(build, some)) set(slot, [...hex(colour), kind]);
  const [top, trousers] = [chosen.top === undefined ? upper : chosen.top, chosen.trousers === undefined ? lower : chosen.trousers];
  const [upon, below] = madeOf(build),
    tone = TONES[build];
  if (top) {
    // half of those in a track top wear a quilted jacket over it
    const quilted = upon === 'nylon' && luck < 0.5,
      colour = quilted && !chosen.top ? TOPS.down[Math.floor(luck * 2 * TOPS.down.length)] : top;
    set(UPPER, cloth(quilted ? 'down' : upon, CLOTH.dyed, hex(colour).map(v => v * (chosen.top ? 1 : some)), shades[build][0]));
  } else set(UPPER, cloth(upon, CLOTH.photo, [1, 1, 1], 1));
  if (top && build === COURIER) set(UPPER, on(build, 0, hex(top)));
  if (trousers) set(LOWER, cloth(below, CLOTH.dyed, hex(trousers).map(v => v * (chosen.trousers ? 1 : some)), shades[build][1]));
  else set(LOWER, cloth(below, CLOTH.photo, [1, 1, 1], 1));
  if (!tone) return;
  // one more than there are colours: that one stays as in the photo
  const n = Math.floor(luck * (tone.colours.length + 1)),
    colour = tone.colours[n],
    legs = tone.suit ? colour : tone.legs?.[Math.floor(((luck * 17) % 1) * tone.legs.length)];
  if (colour && chosen.top === undefined) set(UPPER, cloth(upon, tone.takes, hex(colour), tone.shade[0]));
  if (legs && chosen.trousers === undefined) set(LOWER, cloth(below, tone.takes, hex(legs), tone.shade[1]));
}
