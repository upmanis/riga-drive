// The bridge of Krišjāņa Valdemāra iela over the city canal, beside the National Theatre: a stone arch in the shape of a half ellipse, rough voussoirs, broad pilasters, sloping paved banks and a closed parapet with globe lamps.
// Measured on one open photograph (data/photo-credits.json) against the outline of the map: span 11.4 m, crown 3.5 m above the water, voussoirs .8 m. Water level and deck come from the laser scan.
// Guesses: the pattern of the parapet, whose face no photograph shows by day, and the colour of the stone.
import { basket, farStone, stoneBridge } from '../canal-kit.mjs';
const SIDES = [[[-446, -243.6], [-464.1, -228.9]], [[-443.2, -202.8], [-424.8, -218.1]]], ARCH = { c: [12.2, 11.6], a: 5.7, ys: .75, yc: 3.75, curve: basket };
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build: ctx => stoneBridge(ctx, SIDES, ARCH, { ends: 1.6, pil: 1.2, gap: .55, high: 1, col: [.33, .315, .29], ring: { stones: 31, ring: .72, rough: .12 } }),
  far: ctx => farStone(ctx, SIDES, ARCH, 1, [.33, .315, .29])
};
