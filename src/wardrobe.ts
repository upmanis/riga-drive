// What people on the street wear: their clothes are photos (human/cast.ts); here are the colours these are dyed in, and how one of them is chosen.
// The player's own colours are in outfit.ts.
import { EXTRA, GUARD, HAIR, INNER, LOOKS, LOWER, POLICEMAN, POLICEWOMAN, SHOE, SKIN, SOLE, UPPER } from './human/cast';
import shades from './human/shades.json';

/** colours are written '#rrggbb' and drawn in linear light */
export const hex = (s: string) => [1, 3, 5].map(i => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2);
const light = (c: number[]) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;

/** kinds of cloth, numbered as in people.wgsl: as in the photo, dyed, the uniform of the police, the greatcoat of the guard */
export const CLOTH = { photo: 0, dyed: 1, police: 7, guard: 8 } as const;
const TOPS = [
  ...['#22262d', '#39424e', '#1d2b44', '#5b4a3a', '#6a3331', '#3d4f3c', '#8a7c66'],
  ...['#b9a98d', '#46546b', '#2f2f31', '#6f4a37', '#6d6f73', '#c4bfb4', '#365a63', '#dedcd6', '#8f9499'],
];
const TROUSERS = ['#23262c', '#2c3a52', '#3d4f6b', '#1c1c1e', '#57503f', '#4b4b4e', '#6a5b47', '#22293a'];
const UMBRELLAS = ['#1d1d20', '#20303f', '#7a2230', '#1d1d20', '#2f5140', '#3c5f86', '#c39a35'];
/** the uniform of the State Police: dark blue, its yellow panels and bands are painted in people.wgsl */
const NAVY = '#1b2540';
/** the honour guard: greatcoat and cap of one brown cloth, black leather and gloves */
const GUARD_BROWN = '#3b3529';
const GUARD_BLACK = '#121213';

/** A colour as the shader wants it, for cloth that is `shade` bright in the photo: dyed keeps its folds and becomes this bright. `part`: 0 top, 1 trousers. */
export const on = (build: number, part: number, c: number[], kind: number = CLOTH.dyed) => [...c.map(v => v / Math.max(shades[build][part], 0.004)), kind];

/** Everything that somebody of this build may wear. Nothing in a list: as in the photo. */
export function wardrobe(build: number) {
  const { dye } = LOOKS[build];
  /** dark cloth has too few shades in its photo to become light, and bright cloth would lose its folds in the dark */
  const fits = (list: string[], part: number) => list.filter(c => light(hex(c)) < shades[build][part] * 7 + 0.01 && light(hex(c)) > shades[build][part] * 0.05);
  return {
    top: dye?.upper ? fits(TOPS, 0) : [],
    trousers: dye?.lower ? fits(TROUSERS, 1) : [],
    umbrellas: UMBRELLAS,
  };
}

/** Dresses somebody: nine rows of four numbers from L[o] on. The fourth of each is the kind of cloth. `chosen`: colours that are not left to chance; null: as in the photo. */
export function dress(build: number, rnd: () => number, L: Float32Array, o: number, chosen: { top?: string | null; trousers?: string | null; umbrella?: string } = {}) {
  const pick = (l: string[]): string | undefined => l[Math.floor(rnd() * l.length)];
  const set = (slot: number, c: number[]) => L.set(c, o + slot * 4);
  const [upper, lower, umbrella, some] = [pick(wardrobe(build).top), pick(wardrobe(build).trousers), pick(UMBRELLAS)!, 0.9 + rnd() * 0.3];
  L.fill(0, o, o + 36);
  for (const k of [SKIN, HAIR, INNER, SOLE]) set(k, [0.02, 0.02, 0.02, 0]);
  set(SHOE, [...hex('#17150f'), 0]);
  set(EXTRA, [...hex(chosen.umbrella ?? umbrella), 0]);
  if (build === GUARD) {
    for (const k of [UPPER, LOWER, EXTRA]) set(k, [...hex(GUARD_BROWN), CLOTH.guard]);
    for (const k of [SHOE, SOLE]) set(k, [...hex(GUARD_BLACK), CLOTH.guard]);
    return;
  }
  if (build === POLICEMAN || build === POLICEWOMAN) {
    [UPPER, LOWER].forEach((slot, part) => set(slot, on(build, part, hex(NAVY), CLOTH.police)));
    return;
  }
  const [top, trousers] = [chosen.top === undefined ? upper : chosen.top, chosen.trousers === undefined ? lower : chosen.trousers];
  if (top) set(UPPER, on(build, 0, hex(top).map(v => v * (chosen.top ? 1 : some))));
  if (trousers) set(LOWER, on(build, 1, hex(trousers).map(v => v * (chosen.trousers ? 1 : some))));
}
