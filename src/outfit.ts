import { EXTRA, HAIR, INNER, LOWER, SHOE, SKIN, SOLE, TRIM, UPPER, type Look } from './body';
/** What the player looks like. To change it, edit PLAYER below, or call `player.wear({ ...PLAYER, ... })` while the game runs: body and colours follow at once.
 *  Colours are written '#rrggbb'. A new cut is modelled in bodyMesh (body.ts), a new cloth is painted in `person` (people.wgsl). */

/** kinds of cloth, numbered as in people.wgsl */
export const CLOTH = { plain: 0, denim: 1, knit: 2, wool: 3, check: 4, vest: 5, stripes: 6, police: 7, guard: 8 } as const;
type Colour = string; type Cloth = 'plain' | 'denim' | 'knit' | 'wool' | 'check';
export interface Outfit {
  body: { build: 'man' | 'woman' | 'athletic'; skin: Colour; /** 0 = shaved, 1 = full */ beard: number };
  hair: { cut: Look['hair']; colour: Colour };
  /** `hem`: how high above the ground it ends, in metres; `under`: the shirt that shows under a jacket or blazer */
  top: { cut: Look['top']; colour: Colour; cloth?: Cloth; hem?: number; under?: Colour };
  /** `width`: 1 = straight, below that narrower; `stripes`: three down the outside of each leg */
  trousers: { colour: Colour; cloth?: Cloth; width?: number; stripes?: Colour };
  /** `shaft`: for boots, their height in metres */
  shoes: { colour: Colour; sole: Colour; shaft?: number };
  /** what else is worn; all in one colour */
  extras?: { colour: Colour; hat?: boolean; scarf?: boolean; pack?: boolean; bag?: boolean };
}
export const PLAYER: Outfit = {
  body: { build: 'athletic', skin: '#dcae90', beard: .15 },
  hair: { cut: 'crop', colour: '#0f0d0d' },
  top: { cut: 'vest', colour: '#f4f4f2' },
  trousers: { colour: '#121316', width: 1.07, stripes: '#e6e6e4' },
  shoes: { colour: '#d8d4cc', sole: '#d5d2ca' },
};
/** how far down each top reaches, unless the outfit says otherwise */
const HEM: Record<Look['top'], number> = { jacket: .86, coat: .55, greatcoat: .37, hoodie: .84, puffer: .82, blazer: .79, dress: .5, jumper: .84, uniform: .9, vest: .87 };

/** the shape: what bodyMesh needs */
export function lookOf(o: Outfit): Look {
  const { hat, scarf, pack, bag } = o.extras ?? {};
  return { woman: o.body.build === 'woman', strong: o.body.build === 'athletic', beard: o.body.beard > .6, hair: o.hair.cut, top: o.top.cut, hem: o.top.hem ?? HEM[o.top.cut], leg: o.trousers.width, boots: o.shoes.shaft, hat, scarf, pack, bag };
}
/** the colours: part of the body, colour, and what the shader needs to know about it (cloth, or how much beard shows) */
export function coloursOf(o: Outfit): [number, Colour, number][] {
  const extra = o.extras?.colour ?? '#20303f', top = o.top.cut === 'vest' ? 'vest' : o.top.cloth ?? (o.top.cut === 'jumper' ? 'knit' : o.top.cut === 'coat' ? 'wool' : 'plain'), legs = o.trousers.stripes ? 'stripes' : o.trousers.cloth ?? 'plain';
  return [[SKIN, o.body.skin, o.body.build === 'woman' ? 0 : o.body.beard], [HAIR, o.hair.colour, 0], [UPPER, o.top.colour, CLOTH[top]], [LOWER, o.trousers.colour, CLOTH[legs]], [SHOE, o.shoes.colour, 0], [SOLE, o.shoes.sole, 0], [INNER, o.top.under ?? '#dedcd6', CLOTH.plain], [EXTRA, extra, o.extras?.hat || o.extras?.scarf ? CLOTH.knit : CLOTH.plain], [TRIM, o.trousers.stripes ?? '#ffffff', 0]];
}
