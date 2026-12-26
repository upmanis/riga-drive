// Shared by the three parts of Galerija Centrs (store, glass, passage): heights, colours and the few shapes that must match at the joints.
// All heights are metres from the pavement. Measured (3D model of the city, scan of 2022): the eaves in EAVE.
// Everything else is by eye from street photos of 2018.
// EAVE is the TOP of the parapet. The flat roof lies DROP below it, the parapet is THICK metres thick. Each part builds coping() on its own edges.
// Floors: ground floor 0 to 5.0, then 4.0 a storey: 5, 9, 13, 17, and 21 is the ceiling of the fifth. Usual window: sill 0.9 and head 2.9 above the floor.
// Plan: the outline of the map includes the canopy over the pavement of the store (building part 382661125 on the map). Its walls stand about 2.4 m further in.
import { M, hex, mul } from '../../../../tools/geom.mjs';
import { Face } from '../../../../tools/face.mjs';
import { curtain, letters, pane, range, reseed, widthOf } from '../central-station/kit.mjs';
import { shopfront } from '../../../../tools/fronts.mjs';

export { M, hex, mul, Face, curtain, letters, pane, range, reseed, widthOf, shopfront };

export const BRANDS = process.env.BRANDS !== '0';

/** Measured tops, by the part of the record: old store, north wing, Audēju side, link behind the entrance, west side, glass wing Audēju iela 14 */
export const EAVE = { store: 24.1, north: 21.7, audeju: 21.9, link: 21.6, west: 18.4, wing: 17 };
export const DROP = 0.55;
export const THICK = 0.35;

export const FLOORS = [0, 5, 9, 13, 17, 21];
export const SILL = 0.9;
export const HEAD = 2.9;

/** Foot of the walls: height and how far it stands out. Runs round corners the same way. */
export const PLINTH = 0.45;
export const PLINTH_OUT = 0.06;

/** Canopy round the old store: underside and top */
export const CANOPY = { low: 3.75, top: 4.2 };

export const COL = {
  stone: hex('#cdc7ba'),
  trim: hex('#ded9cd'),
  shade: hex('#b9b3a6'),
  render: hex('#c3c4c2'),
  grey: hex('#8d9091'),
  granite: hex('#3c3a38'),
  brown: hex('#5a3a30'),
  frame: hex('#55585a'),
  dark: hex('#26282a'),
  steel: hex('#a3a7aa'),
  canopy: hex('#4b5250'),
  copper: hex('#8a5a44'),
  roof: hex('#55585a'),
  white: hex('#e9e8e4'),
};

/** Wall from a to b, seen from the street with a on the left. The map outline runs the other way round, so give its corners swapped. */
export const face = (ctx, a, b) => new Face(ctx.mesh, a, b, ctx.ground);

/** Foot of a wall */
export const plinth = (f, u0 = 0, u1 = f.L, col = COL.granite) => f.box(u0, 0, u1, PLINTH, 0, PLINTH_OUT, col, M.GRANITE, undefined, 'lrt');

/** Top of a wall without a cornice: metal coping, and the inner side of the parapet. The wall itself goes up to eave - 0.12. */
export function coping(f, eave, u0 = 0, u1 = f.L, col = COL.steel, wall = COL.shade) {
  f.box(u0, eave - 0.12, u1, eave, 0, 0.08, col, M.METAL, undefined, 'lrb');
  f.quad([u0, eave, 0.08], [u1, eave, 0.08], [u1, eave, -THICK], [u0, eave, -THICK], null, col, M.METAL);
  f.quad([u1, eave - DROP, -THICK], [u0, eave - DROP, -THICK], [u0, eave, -THICK], [u1, eave, -THICK], null, wall, M.PLASTER);
}

/** Wall above a lower roof next to it: from that roof up to the higher eave, with coping. a and b as for face(). */
export function stepWall(ctx, a, b, lowEave, highEave, col = COL.render) {
  const f = face(ctx, a, b);
  f.wall(0, lowEave - DROP, f.L, highEave - 0.12, col, M.PLASTER);
  coping(f, highEave);
  return f;
}

/** Flat roof of one part of the record, DROP below its eave */
export const flatRoof = (ctx, ring, eave, col = COL.roof) => ctx.mesh.polygon([ring], ctx.ground + eave - DROP, col, M.ROOF_FLAT);

/** Box on a roof: machine room or air handler. c is its middle, dir the direction of its long side as [x, z] of length 1. */
export function roofBox(ctx, c, dir, long, wide, y0, high, col = COL.grey, mat = M.METAL) {
  const at = (s, t) => [c[0] + dir[0] * s - dir[1] * t, c[1] + dir[1] * s + dir[0] * t];
  const l = long / 2;
  const w = wide / 2;
  const ring = [at(-l, -w), at(l, -w), at(l, w), at(-l, w)];
  for (let k = 0; k < 4; k++) {
    const f = face(ctx, ring[(k + 1) % 4], ring[k]);
    f.wall(0, y0, f.L, y0 + high, col, mat);
  }
  ctx.mesh.polygon([ring], ctx.ground + y0 + high, mul(col, 0.92), mat);
}

/** Window with real depth in a wall piece u0..u1, v0..v1. The usual one of the building; o overrides (see Face.bay). */
export const windowBay = (f, u0, u1, v0, v1, o = {}) => f.bay(u0, u1, v0, v1, { col: COL.stone, mat: M.PLASTER },
  { w: 1.6, sill: v0 + SILL, top: v0 + HEAD, dp: 0.3, frame: COL.frame, bars: 2, reveal: COL.trim, ...o });
