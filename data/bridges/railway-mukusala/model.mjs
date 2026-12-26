// The railway to Torņakalns over Jelgavas iela, south of the Railway Bridge: one span for two tracks.
// Measured: the outline, the deck (8.9 m) and the ground (2.8 m). Seen: the rusty railing of steel angles with two rods and a cable pipe, close up from a train; steel girders between massive ends only from far away. Guesses: depth and number of the girders, the stone of the ends.
import { M } from '../../../tools/geom.mjs';
import { BALLAST, CONCRETE, COPING, GRANITE, RUSTY, SOOT, WORN, along, beam, fence, loft, plate, railBolted, railFar, railRods } from '../railway-bridge/parts.mjs';
/** along the track to Jelgava; d to the right. The street crosses at an angle: SKEW metres along for every metre to the right */
const LINE = [[-968.9, 1467.1], [-988.7, 1480]], SKEW = -.18, MID = -2, D = [-6.25, 2.35], SPAN = [4.9, 17.9], TRACKS = [0, -4.1];
export default {
  sides: false, soffit: false, rails: false, lamps: false,
  build(ctx) {
    const { mesh: m, own } = ctx, X = ctx.axis(LINE), A = along(X), { dir } = A, ST = M.METAL, top = ctx.top(...X.at(11, MID)), y = 7.35, L = X.L, G = TRACKS.flatMap(t => [t - .9, t + .9]).sort((a, b) => a - b), at = (s, d, h) => X.at(s + (d - MID) * SKEW, d, h);
    for (const [s0, s1, e] of [[-.6, SPAN[0], 1], [SPAN[1], L + .6, -1]]) { if (!own(X.at((s0 + s1) / 2, MID))) continue; const r = A.ring(s0, s1, ...D, SKEW, MID), b = e > 0 ? A.ring(s0, s1 - .9, ...D, SKEW, MID) : A.ring(s0 + .9, s1, ...D, SKEW, MID); loft(m, [[r, 1.6], [r, y - .28]], GRANITE, M.STONE); loft(m, [[b, y - .28], [b, top - .03]], COPING, M.STONE, false); m.polygon([b], top - .03, BALLAST, M.GRANITE); fence(ctx, r, 2, top); }
    if (!own(X.at(11.4, MID))) return;
    const a = SPAN[0] - .7, b = SPAN[1] + .7, n = 9, u = dir(1), q = A.side(1);
    for (const [j, d] of G.entries()) { const o = j === 0 ? -1 : j === 3 ? 1 : 0, c = o ? WORN : SOOT, e = (o < 0 ? D[0] : D[1]) - d - o * .1; beam(m, at(a, d, (y + top - .35) / 2), at(b, d, (y + top - .35) / 2), .05, top - .35 - y, c, ST, q, true); for (const h of [y - .02, top - .38]) beam(m, at(a, d, h), at(b, d, h), .36, .05, c, ST, q, true); for (const s of [a + .35, b - .35]) beam(m, at(s, d, y - .27), at(s, d, y - .045), .45, .45, SOOT, ST, q); if (o) for (let k = 0; k <= n; k++) { const s = a + (b - a) * (k + .02) / (n + .04); beam(m, at(s, d + o * .09, y), at(s, d + o * .09, top - .4), .13, .06, WORN, ST, q); plate(m, at(s, d, top - .4), q, u, [[0, 0], [e, 0], [e, -.12], [o * .1, -.8]], .06, WORN, ST); } }
    for (const t of TRACKS) for (let k = 0; k < 5; k++) { const s = a + (b - a) * (k + .5) / 5; for (const [p, g] of [[[-.9, y + .1], [.9, top - .5]], [[.9, y + .1], [-.9, top - .5]]]) beam(m, at(s, t + p[0], p[1]), at(s, t + g[0], g[1]), .09, .09, RUSTY, ST, u); }
    A.box(m, SPAN[0] - .9, SPAN[1] + .9, ...D, top - .35, top - .02, CONCRETE, M.PLASTER, 'blre');
    for (const [d, o] of [[D[0] + .12, -1], [D[1] - .12, 1]]) { const p = at(SPAN[0] - .8, d, top), e = at(SPAN[1] + .8, d, top); o > 0 ? railRods(m, e, p) : railRods(m, p, e); railBolted(m, at(-.4, d, top), at(SPAN[0] - 1.1, d, top)); railBolted(m, at(SPAN[1] + 1.1, d, top), at(L + .4, d, top)); ctx.solid(X.at(0, d), X.at(L, d), 1, 1, top, 1.1); }
  },
  far(ctx) { const X = ctx.axis(LINE), A = along(X); if (!ctx.own(X.at(11.4, MID))) return; for (const [s0, s1] of [[0, SPAN[0]], [SPAN[1], X.L]]) A.box(ctx.far, s0, s1, ...D, 2, 8.8, GRANITE, M.FAR, 'lre'); for (const d of D) railFar(ctx.far, X.at(0, d, 8.9), X.at(X.L, d, 8.9), 1.1, [.16, .07, .04]); },
};
