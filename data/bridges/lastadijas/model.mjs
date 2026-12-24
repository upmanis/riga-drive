// The bridge of Lastādijas iela (Maskavas iela) over the end of the city canal: concrete beams between walls of pink granite, granite posts with double lanterns, a forged railing with crossed bows and scrolls.
// Measured on two open photographs (data/photo-credits.json) against the width of the opening in the map: railing .95 m on a granite kerb of 16 cm, posts 1.35 m high and .8 m wide, bows every .82 m. Water level and deck come from the laser scan.
// Guesses: the depth of the walls under water, the older arch behind the beams, which a photograph shows only as a shadow, is left out.
import { beamBridge, farWalls, lanternPost, pillar, scrolls } from '../canal-kit.mjs'; import { M } from '../../../tools/geom.mjs';
const SIDES = [[[-88.1, 902.2], [-80.7, 909.4]], [[-58, 886.3], [-65.5, 878.9]]], FROM = [.7, .7], TO = [9.6, 9.8], ROSE = [.42, .27, .22];
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build(ctx) {
    const F = beamBridge(ctx, SIDES, { from: FROM, to: TO, deep: .95, col: [.5, .45, .36], wall: ROSE, ribs: 2.2, fascia: .28, out: .1, edge: { inn: .55, up: .16, down: .28, out: .16, col: ROSE, mat: M.GRANITE }, rail: f => scrolls(f, .85, f.L - .85) });
    for (const f of F) for (const [s, e] of [[.4, -1], [f.L - .4, 1]]) { const p = pillar(f, s, { h: 1.35, col: ROSE, o: -.28, courses: .24 }); if (!f.own(s)) continue; lanternPost(ctx, p, f.A.dir(s), 2, 2.9);
      const a = Math.min(s, s + e * 1.9), b = Math.max(s, s + e * 1.9), y = f.h(s); f.block(a, b, -1.2, y - .75, -.5, .5, ROSE, M.STONE, 'u'); f.block(a - .05, b + .05, y - .75, y - .5, -.5, .62, ROSE, M.GRANITE); f.block(a, b, y - .5, y - .05, -.5, .3, ROSE, M.STONE, 'u'); } // walls that stand out beside the opening
  },
  far: ctx => farWalls(ctx, SIDES, FROM, TO)
};
