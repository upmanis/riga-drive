// The bridge of Krišjāņa Barona iela over the city canal, beside the Opera: a flat stone arch with rough voussoirs between pilasters, granite posts with double lanterns above them and an iron railing.
// Measured on one open photograph, taken at night (data/photo-credits.json), against the width of the water in the map: span 12.4 m, rise a fifth of it, pilasters 1.3 m wide. Water level and deck come from the laser scan.
// Guesses: the colour of the stone by day and the pattern of the railing, which the photograph shows only as a dark row of thin bars.
import { C, barRail, farStone, lanternPost, pillar, segment, stoneBridge } from '../canal-kit.mjs';
const SIDES = [[[168.2, 338], [189.4, 319.6]], [[165.9, 293.3], [144.8, 311.7]]], ARCH = { c: [16.2, 13.4], a: 6.2, ys: 1, yc: 3.45, curve: segment }, WALL = [.42, .38, .33];
function rail(f, { c, a }) {
  const p = a + .3 + .65, at = [.6, c - p, c + p, f.L - .6]; at.forEach((s, i) => { const top = pillar(f, s, { w: .95, h: 1.25, o: -.35, col: C.GREY, courses: .55 }); if (f.own(s) && (i === 1 || i === 2)) lanternPost(f.ctx, top, f.A.dir(s), 2, 3); });
  for (let i = 0; i < 3; i++) if (at[i + 1] - at[i] > 1.6) barRail(f, at[i] + .5, at[i + 1] - .5, { h: 1.05, o: -.35, unit: 1.7, gap: .13, bar: .016, post: .045, top: .045, col: C.IRON });
}
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build: ctx => stoneBridge(ctx, SIDES, ARCH, { pil: 1.3, gap: .3, col: WALL, ring: { stones: 33, ring: .62, dark: [.2, .185, .17] }, rail }),
  far: ctx => farStone(ctx, SIDES, ARCH, 0, WALL)
};
