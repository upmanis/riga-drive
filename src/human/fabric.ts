/** What the clothes of passers-by are made of, and the colours that such cloth has on a street in cool weather. wardrobe.ts puts them on somebody. */
import { CIVIL } from './cast';

/** numbered as in people.wgsl; 0: as light falls on any cloth */
export const FABRIC = { any: 0, cotton: 1, wool: 2, denim: 3, leather: 4, nylon: 5, down: 6 } as const;
export type Fabric = keyof typeof FABRIC;

/** Jackets and trousers of each build, in the order of cast.ts. */
const MADE: [Fabric, Fabric][] = [
  ['wool', 'cotton'],
  ['wool', 'cotton'],
  ['cotton', 'cotton'],
  ['cotton', 'denim'],
  ['wool', 'denim'],
  ['nylon', 'nylon'],
  ['denim', 'denim'],
  ['wool', 'denim'],
  ['cotton', 'cotton'],
  ['cotton', 'denim'],
  ['leather', 'cotton'],
  ['cotton', 'denim'],
  ['cotton', 'denim'],
  ['wool', 'denim'],
  ['wool', 'denim'],
  ['cotton', 'cotton'],
  ['wool', 'cotton'],
  ['cotton', 'cotton'],
];
export const madeOf = (build: number): [Fabric, Fabric] => (build < CIVIL ? MADE[build] : ['any', 'any']);

/** Colours of tops. What many people wear is named more than once: black, navy and grey, and only now and then something bright. */
export const TOPS: Record<Fabric, string[]> = {
  any: ['#2f2f31'],
  cotton: [
    ...['#22252b', '#262d3a', '#2b3444', '#3a3f45', '#4a4d50', '#6c6e70', '#8b8d8d', '#a29c90', '#c9c5bb', '#d8d5ce'],
    ...['#4c4a3c', '#5b5140', '#8a7a62', '#5c6b7c', '#7f8fa0', '#33413a', '#47292c', '#694a40', '#6e7466'],
  ],
  wool: [
    ...['#25272b', '#29303d', '#34383e', '#4b4d50', '#6b6c6e', '#8d8c8a', '#a79c89', '#c2b9a8', '#5a4a3c', '#7b6650'],
    ...['#3b4236', '#2f3d3a', '#452a2d', '#634338', '#7d6644', '#4c5c6d', '#5a5657'],
  ],
  denim: ['#2b3546', '#3a485c', '#53647a', '#232427'],
  leather: ['#1f1c1b', '#1c1d1f', '#2a211d', '#3d2a21', '#573a29', '#6e4a31', '#3a1f1f', '#33352d'],
  nylon: ['#1e2024', '#222b3a', '#2c3c52', '#3d4146', '#2c3a32', '#46272b', '#5b5e60', '#5c2f30', '#2f4d5c'],
  down: ['#1d1e21', '#1d1e21', '#20283a', '#2b3a4a', '#3b3f33', '#44474b', '#42262a', '#6a5a45', '#6e503a', '#707577'],
};
export const TROUSERS: Record<Fabric, string[]> = {
  any: ['#2f2f31'],
  cotton: ['#1f2023', '#26282c', '#232a37', '#2c3038', '#3b3c3e', '#4a4640', '#4c4a3c', '#6b5f4e', '#80735f'],
  wool: ['#1f2023', '#232a37', '#3b3c3e', '#4a4640'],
  denim: ['#1f2734', '#263142', '#2f3d50', '#3e4e62', '#5a6b7e', '#1d1e21', '#3f4246', '#2a2b2e'],
  leather: ['#1c1d1f'],
  nylon: ['#1c1d21', '#202834', '#33363b', '#2a332e'],
  down: ['#1c1d21'],
};

/** Clothes whose photo has no part marked as cloth to dye: which of its points take the colour (see TAKES in people.wgsl), how light these are in the
 *  photo, and which colours suit them. `suit`: trousers of the same cloth. Some stay as in the photo. */
export interface Tone {
  takes: number;
  shade: [number, number];
  colours: string[];
  legs?: string[];
  suit?: boolean;
}
/** only dark points; only light ones; all but white and red */
const [DARK, LIGHT, MOST] = [2, 3, 4];
const SUITS = ['#23262d', '#262c3b', '#2c3444', '#36383c', '#4a4c50', '#3b342e'];
export const TONES: Record<number, Tone | undefined> = {
  1: { takes: MOST, shade: [0.0712, 0], colours: ['#5c5449', '#4b4f56', '#3a4250', '#6a5a45', '#4d5145', '#38393c'] },
  2: { takes: LIGHT, shade: [0.4263, 0], colours: ['#4a4d42', '#2b3340', '#5b5d5e', '#7c6f59', '#26282b', '#9a8d76'] },
  6: {
    takes: MOST,
    shade: [0.036, 0.156],
    colours: ['#27292d', '#2f3b4c', '#46566a', '#596a7d'],
    legs: ['#2b3646', '#3d4c60', '#25272a', '#63707d', '#4b4e52'],
  },
  7: { takes: MOST, shade: [0.1087, 0], colours: ['#5d6065', '#3f4a5c', '#6a5c4c', '#4c5247', '#5b3b3b'] },
  8: { takes: DARK, shade: [0.0125, 0.0102], colours: SUITS, suit: true },
  17: { takes: DARK, shade: [0.0173, 0.0082], colours: SUITS, suit: true },
};
