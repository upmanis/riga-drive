/** Who there is: bodies and faces from Microsoft Rocketbox (MIT licence), made ready by tools/people/avatars.mjs, which reads this list, too.
 *  Colours of clothes are chosen anew for each person, see wardrobe.ts. */
export interface Look {
  /** what the card in the admin tool says */
  name: string;
  woman?: boolean;
  /** the avatar it is made of */
  avatar: string;
  /** clothes that are dyed in other colours: jacket or shirt, trousers or skirt */
  dye?: { upper?: boolean; lower?: boolean };
  /** clothes of one cloth throughout: all of it takes the dye, also where it is worn or faded */
  even?: ('upper' | 'lower')[];
  /** clothes that look like skin: no skin is looked for among them */
  plain?: ('upper' | 'lower')[];
  /** Rocketbox has only a stand-in for the picture of the loose strands, so there are none */
  neat?: boolean;
  /** the avatar that has the head, if it is not the same one */
  head?: string;
  /** wears a jacket over the trousers: how high its hem is in the mesh, m. Under it the trousers are made narrower, or they would look out of it from afar */
  hem?: number;
  /** drives no car in these */
  walks?: boolean;
}
const both = { upper: true, lower: true },
  legs = { lower: true };
const man = (name: string, avatar: string, more: Partial<Look> = {}): Look => ({ name, avatar, dye: both, ...more }),
  woman = (name: string, avatar: string, more: Partial<Look> = {}): Look => ({ name, avatar, woman: true, dye: both, ...more });

export const LOOKS: Look[] = [
  man('Man in a corduroy jumper', 'Adults/Male_Adult_02', { even: ['lower'], plain: ['upper'] }),
  man('Man in a tweed jacket', 'Adults/Male_Adult_03', { dye: legs, plain: ['upper'] }),
  man('Man in a waistcoat', 'Adults/Male_Adult_05', { even: ['lower'], dye: legs, plain: ['upper', 'lower'] }),
  man('Man in a shirt', 'Adults/Male_Adult_06', { even: ['upper', 'lower'] }),
  man('Man in a jacket', 'Adults/Male_Adult_07', { even: ['lower'], plain: ['upper'] }),
  man('Man in a track top', 'Adults/Male_Adult_10', { even: ['lower'] }),
  man('Man in a denim jacket', 'Adults/Male_Adult_12', { dye: {}, plain: ['upper', 'lower'] }),
  man('Man in a cardigan', 'Adults/Male_Adult_13', { even: ['lower'], dye: legs, plain: ['upper'] }),
  man('Man in a suit', 'Professions/Business_Male_03', { dye: {}, plain: ['upper'] }),
  woman('Woman in a shirt', 'Adults/Female_Adult_01', { even: ['upper', 'lower'] }),
  woman('Woman in a leather jacket', 'Adults/Female_Adult_04', { plain: ['lower'] }),
  woman('Woman in a blazer', 'Adults/Female_Adult_05', { hem: 0.94, even: ['lower'], plain: ['upper'] }),
  woman('Woman in a short coat', 'Adults/Female_Adult_07', { hem: 0.94 }),
  woman('Woman in a long cardigan', 'Adults/Female_Adult_09', { hem: 0.72, even: ['lower'], plain: ['upper'] }),
  woman('Woman in a jacket', 'Adults/Female_Adult_14', { hem: 0.9, even: ['lower'], plain: ['upper'] }),
  woman('Woman in a skirt', 'Adults/Female_Adult_15', { walks: true }),
  woman('Woman in a costume', 'Professions/Business_Female_02', { hem: 0.88, plain: ['upper', 'lower'], neat: true }),
  woman('Woman in a pinstripe suit', 'Professions/Business_Female_04', { dye: {} }),
  { name: 'Policeman', avatar: 'Professions/Security_Male_01' },
  { name: 'Policewoman', avatar: 'Professions/Security_Female_01', woman: true },
  /** the honour guard at the Freedom Monument, see guards.ts: a greatcoat from tools/people/guard/ */
  { name: 'Honour guard', avatar: 'Adults/Male_Adult_11' },
  /** the player: chest and head of one, trousers and shoes of another */
  { name: 'The player', avatar: 'Professions/Sports_Male_04' },
  /** rides in traffic, see cycle/couriers.ts; his turban is made in tools/people/turban.mjs */
  { name: 'Bicycle courier', avatar: 'Adults/Male_Adult_17', head: 'Adults/Male_Adult_15', dye: { upper: true }, plain: ['upper'] },
];
export const /** builds that walk the streets */ CIVIL = 18,
  POLICEMAN = 18,
  POLICEWOMAN = 19,
  GUARD = 20,
  ME = 21,
  COURIER = 22,
  VARIANTS = 23;

/** what the shader paints, `slot` of a vertex: of the honour guard and of what people carry, as in people.wgsl */
export const SKIN = 0,
  HAIR = 1,
  UPPER = 2,
  LOWER = 3,
  SHOE = 4,
  EXTRA = 5,
  INNER = 6,
  SOLE = 7,
  SCREEN = 8,
  /** and with photos: head, clothes above and below, hands, shoes, hair with holes, hats and gear */ FACE = 9,
  TOP = 10,
  LEGS = 11,
  HANDS = 12,
  FEET = 13,
  CARD = 14,
  GEAR = 15;
