// The bridge of Kronvalda bulvāris over the city canal: a flat concrete slab on walls of pink granite, which stand forward to the water, granite posts and a light grey iron railing.
// Measured on two open photographs (data/photo-credits.json) against the outline of the map: opening 8.6 m, slab .45 m thick at the edge, posts 1.2 m high, railing 1.05 m. Water level and deck come from the laser scan. The map calls it an arch; the photographs show a flat slab.
// Guesses: the pipes under the edge are at the height the photograph shows, their thickness is estimated; the steps on the bank are left out.
import { C, beamBridge, farWalls, iron, pillar } from '../canal-kit.mjs'; import { M } from '../../../tools/geom.mjs';
const SIDES = [[[-779.1, -682.8], [-768.8, -662.8]], [[-751.1, -666.7], [-760.1, -685.2]]], FROM = [6.9, 3.9], TO = [15.6, 12.5], PAINT = [.5, .51, .5];
/** thin square bars, bent so that neighbours touch: long hexagons above, a small zigzag below */
const rail = (f, a, b) => iron(f, a, b, { unit: 1.95, o: -.25, lift: .06, col: PAINT }, (put, w) => { const n = 14, g = w / n; put([[0, 1], [w, 1]], .04, .05); put([[0, .9], [w, .9]], .015, .02); put([[0, .06], [w, .06]], .02, .03); put([[0, -.06], [0, 1]], .055, .055); for (let i = 0; i < n; i++) { const x = g * (i + .5), e = (i % 2 ? 1 : -1) * g * .42; put([[x - e, .9], [x - e, .84], [x + e, .74], [x + e, .66], [x, .6], [x, .36], [x + e, .3], [x + e, .25], [x - e, .16], [x - e, .06]], .013, .016); } });
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build(ctx) {
    const F = beamBridge(ctx, SIDES, { from: FROM, to: TO, deep: .5, wall: [.45, .33, .29], fascia: .4, out: .12, edge: { inn: .7, up: .06, down: .1 } });
    F.forEach((f, k) => { const a = FROM[k], b = TO[k], at = [.45, a - .35, b + .35, f.L - .45], extra = [a - 2.1, b + 2.1].filter((s, i) => i ? s < f.L - 1.4 : s > 1.4), l = [...at, ...extra].sort((x, y) => x - y); l.forEach(s => pillar(f, s, { w: .55, h: 1.2, o: -.25, col: C.GREY, courses: 1.1, up: .13, out: .05 })); for (let i = 0; i + 1 < l.length; i++) if (l[i + 1] - l[i] > .8) rail(f, l[i] + .28, l[i + 1] - .28);
      for (const [p, q] of [[a - 1.5, a], [b, b + 1.5]]) if (f.own((p + q) / 2)) { const y = f.h(p); f.block(p, q, -1.2, y - .42, -.3, .8, [.45, .33, .29], M.STONE, 'u'); f.block(p - .04, q + .04, y - .42, y - .3, -.3, .88, C.GREY, M.GRANITE); }
      for (const [d, r, c] of [[.62, .09, [.4, .07, .05]], [.78, .07, [.3, .06, .045]]]) f.run(a, b, 4.5, (p, q, y, z) => f.bar([p, y - d, .22], [q, z - d, .22], r, c, 8)); });
  },
  far: ctx => farWalls(ctx, SIDES, FROM, TO)
};
