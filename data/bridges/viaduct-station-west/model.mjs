// The railway beside the central market and the bus station.
// 1. Over Prāgas iela (two tracks): one span of riveted plate girders between walls of concrete blocks. Photos of 2012 to 2019; the outline and the heights are measured, the depth of the girders is read from photos.
// 2. Over Emīlijas Benjamiņas iela (Gogoļa iela until 2023): concrete frames with rounded corners, brackets under the cornice, a patterned iron railing. North face as in photos of 2010 to 2017, the inside as in April 2024; the south part belongs to the new station and is a guess.
// 3. The Rail Baltica viaduct beside Prāgas iela, "construction" on the map: the bare deck with columns, only where its height was measured (east of about x = 33). No open photo shows its columns: they are a guess.
// Not made, because the laser scan has no deck there: the western 95 m of 3 (x -70 to 33, z 712 to 795), and the outline w1338848487 (x 573 to 597, z 576 to 635).
// The patterns of the railings and the photos they come from: ../railway-bridge/parts.mjs.
import { inRing } from '../../../tools/bridges.mjs';
import { M } from '../../../tools/geom.mjs';
import { CONCRETE, COPING, GRIME, NEW, PALE, RUSTY, SOOT, STEEL, along, beam, edge, edgeFar, fence, loft, plate, railBand, railFar, railHexagon, railPlain, street, under } from '../railway-bridge/parts.mjs';
const from = (a, b, step) => { const n = Math.round((b - a) / step); return Array.from({ length: n + 1 }, (_, k) => a + (b - a) * k / n); }, mix = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
/** 1: along the tracks, from west to east; d to the south */ const PRAGA = [[99.4, 661.7], [119.35, 653.35]];
/** 2: along the western roadway, from the old town side to the bus station */ const GOGOLA = [[297.7, 580.8], [340, 649.6]], NORTH = [[289.1, 585.7], [320.4, 567.3], [-.51, -.86]], SOUTH = [[325.8, 649.3], [341.6, 649.6], [356.7, 649.1], [366, 648.5]];
/** 3: middle of the new viaduct, from west to east */ const NEWLINE = [[36.5, 712.3], [46.7, 705.6], [60.3, 697.3], [74.1, 689.3], [86.5, 683.4], [103.6, 675.7], [122.5, 668.5]], PIERS = [3, 14, 29, 44, 59, 73.5, 82.5, 97];
const WAYS = [36907856, 276254791, 155776318, 155776327, 527296027, 527307611, 527344704, 155776332, 1448389515, 156043095, 1487825541], HALF = { 36907856: 3.6, 276254791: 3.6, 527344704: 3, 527296027: 1.7, 527307611: 1.7 };
/** is there room for a column of radius r beside the streets, tracks and paths of the map */
function clear(ctx) { const L = WAYS.map(w => [ctx.way(w), HALF[w] ?? 1.1]).filter(l => l[0].length > 1).map(([p, h]) => [ctx.axis(p), h]); return ([x, z], r) => L.every(([a, h]) => { const [s, d] = a.near([x, z]); return s < -r || s > a.L + r || Math.abs(d) > h + r; }); }
export default {
  sides: false, soffit: false, rails: false, lamps: false,
  build(ctx) {
    const { mesh: m, own } = ctx, ST = M.METAL, free = clear(ctx);
    for (const r of ctx.rings) if (inRing(r, 109.5, 657.5) < 0) under(ctx, r, 1.2);
    { // ---- Prāgas iela ----
      const X = ctx.axis(PRAGA), A = along(X), { P, side, dir } = A, L = X.L, top = s => ctx.top(...X.at(Math.min(L - .5, Math.max(.5, s)), .5)), D = [-5.55, 5.55], G = [-3.6, -.2, 1.4, 4.7], y = 8.75, mid = X.at(L / 2, 0), H = 1.2;
      for (const [s0, s1] of [[-1.6, .55], [L - .55, L + 1.6]]) if (own(X.at((s0 + s1) / 2, 0))) { const r = A.ring(s0, s1, D[0] - .9, D[1] + .9), b = s0 < 0 ? A.ring(s0, s0 + 1.1, D[0] - .9, D[1] + .9) : A.ring(s1 - 1.1, s1, D[0] - .9, D[1] + .9), c = (s0 + s1) / 2; loft(m, [[r, 2.4], [r, y - .28]], COPING, M.STONE); loft(m, [[b, y - .28], [b, top(s0) - .02]], CONCRETE, M.PLASTER); fence(ctx, r, 2, top(1)); for (const d of [D[0] - .45, D[1] + .45]) { A.box(m, c - .8, c + .8, d - .5, d + .5, top(1) - .02, top(1) + .95, CONCRETE, M.PLASTER, 'lre'); A.box(m, c - .9, c + .9, d - .6, d + .6, top(1) + .95, top(1) + 1.1, NEW, M.PLASTER, 'tblre'); } }
      if (own(mid)) {
        for (const [j, d] of G.entries()) { const o = j === 0 ? -1 : j === 3 ? 1 : 0; A.box(m, .1, L - .1, d - .03, d + .03, y, top(9) - H + .02, o ? STEEL : SOOT, ST, 'lre'); A.box(m, .1, L - .1, d - .22, d + .22, y - .06, y, o ? STEEL : SOOT, ST, 'tblre'); if (o) for (const h of [.02, .24]) A.box(m, .1, L - .1, d - .05 - h / 8, d + .05 + h / 8, h < .1 ? y : top(9) - H - .22, h < .1 ? y + .16 : top(9) - H + .02, STEEL, ST, 'tblr'); for (let k = 0; k <= 14; k++) { const s = .3 + (L - .6) * k / 14; if (o) A.box(m, s - .06, s + .06, Math.min(d, d + o * .16), Math.max(d, d + o * .16), y, top(9) - H, PALE, ST, 'lre'); } for (const s of [.35, L - .35]) A.box(m, s - .2, s + .2, d - .25, d + .25, y - .28, y - .06, RUSTY, ST, 'lre'); }
        A.box(m, 0, L, G[0], G[3], s => top(s) - H, s => top(s) - H + .08, GRIME, M.PLASTER, 'b');
        for (const [l, r] of [[G[0], G[1]], [G[2], G[3]]]) for (let k = 0; k < 7; k++) { const s = L * (k + .5) / 7, h = top(9) - H - .08; for (const [a, b] of [[[l, y + .06], [r, h]], [[r, y + .06], [l, h]], [[l, y + .06], [r, y + .06]]]) beam(m, P(s, ...a), P(s, ...b), .1, .1, SOOT, ST, dir(s)); if (k < 6) beam(m, P(s, k % 2 ? l : r, y + .02), P(s + L / 7, k % 2 ? r : l, y + .02), .14, .07, SOOT, ST, side(s)); }
        for (const o of [-1, 1]) { const [a, b] = [o * D[1], o * 5.05].sort((p, q) => p - q), g = o < 0 ? G[0] : G[3]; A.box(m, 0, L, a, b, s => top(s) - .5, s => top(s) + .1, NEW, M.PLASTER, 'tblre'); A.box(m, 0, L, Math.min(g, o * 5.05), Math.max(g, o * 5.05), s => top(s) - .5, s => top(s) - .42, GRIME, M.PLASTER, 'b'); A.box(m, 0, L, g - .04, g + .04, s => top(s) - H, s => top(s) - .48, STEEL, ST, 'lr'); for (let k = 0; k <= 8; k++) plate(m, P(.6 + (L - 1.2) * k / 8, g, top(9) - .5), side(1), dir(1), [[0, 0], [o * 5.4 - g, 0], [o * 5.4 - g, -.12], [o * .1, -.75]], .07, STEEL, ST);
          railHexagon(m, P(0, o * 5.4, top(0) + .1), P(L, o * 5.4, top(L) + .1)); ctx.solid(X.at(0, o * 5.4), X.at(L, o * 5.4), 1, 1, top(9), 1.1); } }
    }
    { // ---- Emīlijas Benjamiņas iela ----
      const X = ctx.axis(GOGOLA), keep = (s, d, r) => free(X.at(s, d), r), frames = from(.5, 95.1, 3.5);
      street(ctx, X, { walls: [s => mix(-24.4, -25, (s - 40) / 30), s => mix(8.9, 10.6, (s - 20) / 50)], rows: [s => mix(-18.4, -19.6, (s - 62) / 12), () => -6.4, s => mix(5.1, 5.9, (s - 40) / 40)], frames, keep, post: .7, depth: .6 });
      edge(ctx, ...NORTH, { depth: 1.75, out: .9, brackets: 2.5, rail: railBand }); for (let k = 0; k < 3; k++) edge(ctx, SOUTH[k], SOUTH[k + 1], [0, 1], { depth: 1.6, out: .3, pedestals: false, col: NEW, rail: railPlain });
    }
    { // ---- Rail Baltica ----
      const X = ctx.axis(NEWLINE), A = along(X), L = X.L, top = s => ctx.top(...X.at(Math.min(L - 3, Math.max(3, s)), 0));
      for (const s of PIERS) { const at = [-2.4, 2.4].filter(d => { const p = X.at(s, d); return top(s) - ctx.low(...p) > 2.4 && free(p, .6); }); if (!at.length) continue; for (const d of at) { const p = X.at(s, d); if (!own(p)) continue; const n = 12, r = Array.from({ length: n }, (_, k) => X.at(s + .55 * Math.cos(k / n * 2 * Math.PI), d + .55 * Math.sin(k / n * 2 * Math.PI))); loft(m, [[r, ctx.low(...p) - .4], [r, top(s) - 1.9]], NEW, M.PLASTER, false); ctx.post(...p, .58, 0, 2, top(s)); } if (own(X.at(s, 0))) A.box(m, s - .7, s + .7, -3.6, 3.6, top(s) - 1.95, top(s) - 1.18, NEW, M.PLASTER, 'blre'); }
      for (let k = 0, n = Math.round(L / 6); k < n; k++) { const s0 = L * k / n, s1 = L * (k + 1) / n; if (own(X.at((s0 + s1) / 2, 0))) for (const [a, b] of [[-5, -4.6], [4.6, 5]]) A.box(m, s0, s1, a, b, s => top(s) - 1.3, s => top(s) + .75, NEW, M.PLASTER, k === 0 || k === n - 1 ? 'tblre' : 'tblr'); }
    }
  },
  far(ctx) {
    const { far: m, own } = ctx, F = M.FAR, X = ctx.axis(PRAGA), A = along(X), Y = ctx.axis(GOGOLA), B = along(Y); if (own(X.at(X.L / 2, 0))) { A.box(m, 0, X.L, -5.4, 5.4, 8.75, 10.5, STEEL, F, 'blr'); for (const d of [-5.4, 5.4]) railFar(m, X.at(0, d, 10.7), X.at(X.L, d, 10.7), 1.05, [.33, .34, .34]); for (const s of [-.6, X.L + .6]) A.box(m, s - 1, s + 1, -6.4, 6.4, 3, 10.7, CONCRETE, F, 'lre'); }
    for (const s of [6, 70]) for (const d of [-24.7, -17.6, -6.4, 5.4, 9.6]) if (own(Y.at(s, d))) B.box(m, s - 6, s + 6, d - .35, d + .35, 3.5, 10, CONCRETE, F, 'lre'); edgeFar(ctx, ...NORTH); for (let k = 0; k < 3; k++) edgeFar(ctx, SOUTH[k], SOUTH[k + 1], [0, 1]);
  },
};
