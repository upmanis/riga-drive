// What people on the street wear: the colours there are, which build wears which, and how one of them is chosen.
// The cuts are LOOKS in body.ts, the player's own clothes are in outfit.ts.
import { EXTRA, HAIR, INNER, LOWER, SHOE, SKIN, SOLE, UPPER, type Look } from './body';
import { CLOTH } from './outfit';

/** colours are written '#rrggbb' and drawn in linear light */
export const hex = (s: string) => [1, 3, 5].map(i => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2);

const SKINS = ['#e8bfa2', '#dcae90', '#eccbb2', '#d6a583', '#b98361', '#7d5138'];
const HAIRS = ['#2a1f18', '#4a3524', '#6e5236', '#a3835a', '#c9ab78', '#8e8a85', '#18130f', '#5a3826'];
const DARK_HAIRS = ['#18130f', '#2a1f18'];
const GREY_HAIR = '#a8a5a0';
const COATS = [
  ...['#22262d', '#39424e', '#1d2b44', '#5b4a3a', '#6a3331', '#3d4f3c', '#8a7c66'],
  ...['#b9a98d', '#46546b', '#2f2f31', '#6f4a37', '#6d6f73', '#c4bfb4', '#365a63'],
];
const SUITS = ['#1f2530', '#2b2d33', '#3a3f4a', '#4a3d33', '#26304a', '#5c5a55'];
const DRESSES = ['#6a3331', '#1d2b44', '#2f5140', '#22262d', '#8a6a4a', '#7d3a52', '#46546b'];
const TROUSERS = ['#23262c', '#2c3a52', '#3d4f6b', '#1c1c1e', '#57503f', '#4b4b4e', '#6a5b47'];
const JEANS = ['#2c3a52', '#3d4f6b', '#566b8a', '#22293a', '#30343c'];
const TIGHTS = ['#1b1a1c', '#8d6a55', '#2b2b30'];
const SHOES = ['#17150f', '#2f2219', '#4a3322', '#d8d4cc', '#26262a', '#5d6470', '#a9a59c'];
const EXTRAS = ['#7a2230', '#20303f', '#c39a35', '#2f5140', '#1d1d20', '#8b3f2c', '#3c5f86'];
const SHIRTS = ['#dedcd6', '#1f2126', '#8f9499', '#c9bda6', '#3c4b63', '#6c2f33', '#4d5a48'];
const DRESS_SHIRTS = ['#e6e6e4', '#c3d2e4', '#e6e6e4', '#d9c9cf'];
const { plain: PLAIN, denim: DENIM, knit: KNIT, wool: WOOL, check: CHECK, police: POLICE, guard: GUARD } = CLOTH;
/** the winter uniform of the police: dark blue, its yellow panels and bands are painted in people.wgsl */
const NAVY = '#1b2540';
const POLICE_BOOTS = '#141416';
/** the honour guard: greatcoat and cap of one brown cloth, black leather */
const GUARD_BROWN = '#3b3529';
const GUARD_BLACK = '#121213';

/** from this skin on, hair is always dark */
const DARK_FROM = 4;
/** the first shoes are leather with a dark sole */
const LEATHER = 3;

/** Everything that somebody of this build may wear. A colour that is listed twice is worn twice as often. */
export function wardrobe(K: Look) {
  const suit = K.top === 'blazer';
  const dressed = K.top === 'dress';
  const guard = K.top === 'greatcoat';
  const uniform = K.top === 'uniform' || guard;
  const cloth = guard ? GUARD : POLICE;
  const colour = guard ? GUARD_BROWN : NAVY;
  return {
    skin: SKINS,
    hair: HAIRS,
    darkHair: DARK_HAIRS,
    greyHair: GREY_HAIR,
    upper: uniform ? [colour] : suit ? SUITS : dressed ? DRESSES : COATS,
    upperCloth: uniform ? cloth : K.top === 'jumper' ? KNIT : K.top === 'coat' ? WOOL : PLAIN,
    trousers: uniform ? [colour] : dressed ? TIGHTS : TROUSERS,
    trouserCloth: uniform ? cloth : PLAIN,
    /** none under a dress or with a uniform */ jeans: dressed || uniform ? [] : JEANS,
    /** belt, gloves and rifle are of the colour of the boots */ shoeCloth: guard ? GUARD : PLAIN,
    shoes: guard ? [GUARD_BLACK] : uniform ? [POLICE_BOOTS] : K.boots || suit || K.top === 'coat' ? SHOES.slice(0, LEATHER) : SHOES,
    /** hat, scarf, backpack and bag */ extras: uniform ? [colour] : EXTRAS,
    extraCloth: uniform ? cloth : K.hat || K.scarf ? KNIT : PLAIN,
    /** what shows under the top */ inner: uniform ? ['#c3d2e4'] : suit ? DRESS_SHIRTS : SHIRTS,
    /** all of the same shade */ even: uniform,
    /** the shirt can be checked */ checked: K.top === 'jacket' && !K.woman,
  };
}
export const soleOf = (shoe: string) => (shoe === POLICE_BOOTS || shoe === GUARD_BLACK ? '#0d0d0e' : SHOES.indexOf(shoe) >= LEATHER ? '#d5d2ca' : '#141312');

/** Dresses somebody: nine rows of four numbers from L[o] on. The fourth of each is the kind of cloth (people.wgsl), or how much beard shows on the skin. */
export function dress(K: Look, rnd: () => number, L: Float32Array, o: number) {
  const W = wardrobe(K);
  const pick = <T>(l: T[]) => l[Math.floor(rnd() * l.length)];
  const set = (slot: number, c: number[], kind = 0, m = 1) => {
    for (let j = 0; j < 3; j++) L[o + slot * 4 + j] = c[j] * m;
    L[o + slot * 4 + 3] = kind;
  };
  const some = () => (W.even ? 1 : 0.85 + rnd() * 0.4);
  const old = rnd() < 0.2 && K.top !== 'greatcoat'; // soldiers are young
  const jeans = W.jeans.length > 0 && rnd() < 0.5;
  const tone = Math.floor(rnd() ** 1.7 * W.skin.length);
  set(SKIN, hex(W.skin[tone]), K.woman ? 0 : K.beard ? 1 : rnd() ** 2 * 0.4);
  set(HAIR, hex(old ? W.greyHair : pick(tone >= DARK_FROM ? W.darkHair : W.hair)));
  set(UPPER, hex(pick(W.upper)), W.upperCloth, some());
  set(LOWER, hex(pick(jeans ? W.jeans : W.trousers)), jeans ? DENIM : W.trouserCloth, some());
  if (K.top === 'blazer' && rnd() < 0.6) L.copyWithin(o + LOWER * 4, o + UPPER * 4, o + UPPER * 4 + 4); // a suit
  const shoe = pick(W.shoes);
  set(SHOE, hex(shoe), W.shoeCloth);
  set(EXTRA, hex(pick(W.extras)), W.extraCloth);
  set(INNER, hex(pick(W.inner)), W.checked && rnd() < 0.35 ? CHECK : PLAIN);
  set(SOLE, hex(soleOf(shoe)));
}
