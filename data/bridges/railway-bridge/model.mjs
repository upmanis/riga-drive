// Dzelzceļa tilts, the Railway Bridge over the Daugava: opened 1914, blown up in 1917, 1941 and 1944, complete again in 1955. Two tracks, 858 m with the spans on both banks.
// Measured in the laser scan of 2016 (4 to 30 points on every bar): five equal steel spans of 86.45 m; two trusses 9.75 m apart; upper chord 16.6 m above the sea at its ends and 30.5 m at the crown (20.5 m over the deck), lower chord 24.8 m;
// every node of both chords; hangers; portals; the walkway on the upper chord; the masts; the piers, their tops (6.75 m, in the Mazā Daugava 5.9 m), their slant to the axis and the slope of the ice breakers.
// From photos: box chords with gusset plates, plate girders with stiffeners and walkway brackets on the banks, granite blocks, bearings. Guesses: the thickness of single bars, the sections of the railings (their patterns come from photos named in parts.mjs), the floor below the tracks, the wires, the legs of the support at 46.5 m.
// Not shown: the blue light of 2007 (since 2023 only on holidays), the new Rail Baltica bridge beside it (under construction, not on the map as a bridge).
import { M, mul } from '../../../tools/geom.mjs';
import { BALLAST, COPING, DARK, GRANITE, PALE, RUSTY, SOOT, STEEL, WORN, along, beam, fence, grow, hbeam, loft, plate, railChannel, railFar, railThree } from './parts.mjs';

/** the axis is the track to Jelgava, from the right bank to the left; s metres along it, d metres to the right (downstream) */
const LINE = [[-160.4, 848.3], [-836.1, 1376.8]], MID = 2.08, TRACKS = [.08, 4.17], END = 857;
const SPAN = 86.45, FIRST = 100.5, SPANS = [0, 1, 2, 3, 4], TRUSS = [-2.8, 6.95], WIDE = .56;
/** nodes of half a truss: metres from the middle, height of the upper side of the chord */
const UP = [[5, 30.5], [15.55, 28.9], [25.4, 26.1], [34.4, 21.9], [42.9, 16.7]], LOW = [[0, 24.8], [9.44, 24.2], [18.7, 22.2], [27.7, 19.1], [35.85, 14.75], [42.2, 10.35]];
/** masts of the overhead line that stand on the ground or on piers */ const MASTS = [46.9, 71.1, 572.7, 614.6, 669.8, 716.4, 762.8, 828.4], WIRE = 15.95;
const both = l => [...l.map(([o, y]) => [-o, y]).reverse(), ...l.filter(p => p[0] > 0)], TOP = both(UP), BOTTOM = both(LOW);

/** outline of a river pier: round at both ends; nose: 0 to 1, how much the upstream end is an ice breaker reaching to `tip` */
function pierRing(X, c, hw, d0, d1, nose = 0, tip = d0) { const out = [], N = 8, put = (a, d) => out.push(X.at(c + a + (d - MID) * .13, d)); for (let k = 0; k <= N; k++) { const t = (k / N - .5) * Math.PI; put(hw * Math.sin(t), d1 - hw + hw * Math.cos(t)); } for (let k = 0; k <= N; k++) { const t = (.5 - k / N) * Math.PI, q = Math.sin(t), r = d0 + hw - hw * Math.cos(t), p = tip + (d0 + hw - tip) * Math.abs(q); put(hw * q, r + (p - r) * nose); } return out; }
const PIERS = SPANS.map(i => FIRST + i * SPAN);

/** all bars of the trusses: calls add(kind, a, b) with points [s, d, y]; the middle of a bar says which tile makes it */
function bars(add) {
  for (const i of SPANS) { const c = FIRST + (i + .5) * SPAN; for (const d of TRUSS) {
    const u = TOP.map(([o, y]) => [c + o, d, y - .375]), l = BOTTOM.map(([o, y]) => [c + o, d, y - .3]);
    for (let k = 1; k < u.length; k++) add('upper', u[k - 1], u[k]); for (let k = 1; k < l.length; k++) add('lower', l[k - 1], l[k]);
    for (let k = 0; k < u.length; k++) for (const j of [k, k + 1]) if (j > 0 && j < l.length - 1) add('web', l[j], u[k]);
    for (let k = 1; k < l.length - 1; k++) add('hanger', [l[k][0], d, 10], l[k]); for (const k of [0, u.length - 1]) add('post', [u[k][0], d, 9.8], u[k]); } }
}

export default {
  sides: false, soffit: false, rails: false, lamps: false,
  build(ctx) {
    const { mesh: m, own } = ctx, X = ctx.axis(LINE), A = along(X), { P, side } = A, top = s => ctx.top(...X.at(s, MID)), mine = (s, d = MID) => own(X.at(s, d)), pt = p => P(...p), ST = M.METAL;
    /** calls f for every piece of about `step` metres between two places, if this tile owns it */
    const run = (a, b, step, f) => { const n = Math.max(1, Math.round((b - a) / step)); for (let k = 0; k < n; k++) { const s0 = a + (b - a) * k / n, s1 = a + (b - a) * (k + 1) / n; if (mine((s0 + s1) / 2)) f(s0, s1, k); } };

    // ---------- the five arched trusses ----------
    bars((kind, a, b) => { const s = (a[0] + b[0]) / 2; if (!mine(s, a[1])) return; const v = side(s), p = pt(a), q = pt(b);
      if (kind === 'upper') { beam(m, p, q, WIDE, .75, STEEL, ST, v); for (const e of [-1, 1]) { const o = [0, e * .385, 0]; beam(m, p.map((c, j) => c + o[j]), q.map((c, j) => c + o[j]), WIDE + .12, .03, STEEL, ST, v); } }
      else if (kind === 'lower') { beam(m, p, q, WIDE, .6, STEEL, ST, v); for (const e of [-1, 1]) { const o = [0, e * .31, 0]; beam(m, p.map((c, j) => c + o[j]), q.map((c, j) => c + o[j]), WIDE + .12, .03, STEEL, ST, v); } }
      else if (kind === 'post') { hbeam(m, p, q, .5, .5, STEEL, ST, v); beam(m, p, q, .2, .56, STEEL, ST, v); }
      else hbeam(m, p, q, .48, kind === 'web' ? .4 : .34, kind === 'web' ? STEEL : PALE, ST, v); });
    for (const i of SPANS) { const c = FIRST + (i + .5) * SPAN;
      for (const d of TRUSS) { const n = side(c), u = A.dir(c), T = WIDE + .1;
        TOP.forEach(([o, y], k) => { if (!mine(c + o, d)) return; const e = Math.sign(o), w = k === 0 || k === TOP.length - 1; plate(m, P(c + o, d, y - .5), u, n, w ? [[0, -.95], [-e * .75, -.95], [-e * 1.25, .1], [-e * .8, .38], [0, .1]] : [[-.95, -.25 + e * .25], [-.5, -.95], [.5, -.95], [.95, -.25 - e * .25], [.8, .3 - e * .25], [-.8, .3 + e * .25]], T, STEEL, ST); });
        BOTTOM.forEach(([o, y], k) => { if (!mine(c + o, d)) return; const e = Math.sign(o), z = Math.min(1, Math.abs(o) / 30) * e * .5; if (k === 0 || k === BOTTOM.length - 1) { plate(m, P(c + o, d, 10), u, n, [[-.9, -.5], [.9, -.5], [1, .55], [1.1, 1.25], [.2, 1.1], [-.8, .05]].map(([x, y]) => [-e * x, y]), T, STEEL, ST); return; }
          plate(m, P(c + o, d, y - .3), u, n, [[-.8, -.45 + z], [-.3, -.95], [.3, -.95], [.8, -.45 - z], [.85, .3 - z], [.42, .85], [-.42, .85], [-.85, .3 + z]], T, STEEL, ST);
          plate(m, P(c + o, d, 10), u, n, [[-.75, 0], [.75, 0], [.3, 1.6], [-.3, 1.6]], WIDE - .02, WORN, ST); }); }
      // cross bars between the trusses, and bracing in the planes of both chords
      const [d0, d1] = [TRUSS[0] + WIDE / 2, TRUSS[1] - WIDE / 2], cross = (s, y, w, h) => { if (mine(s)) beam(m, P(s, d0, y), P(s, d1, y), w, h, STEEL, ST, A.dir(s)); }, slant = (s0, da, y0, s1, y1) => { if (mine((s0 + s1) / 2)) beam(m, P(s0, da, y0), P(s1, MID, y1), .22, .22, STEEL, ST, A.dir(s0)); };
      const deep = (s, y) => { if (!mine(s)) return; for (const h of [0, .62]) beam(m, P(s, d0, y - h), P(s, d1, y - h), .3, .12, STEEL, ST, A.dir(s)); for (let k = 0; k < 10; k++) { const a = d0 + (d1 - d0) * k / 10, b = d0 + (d1 - d0) * (k + 1) / 10; beam(m, P(s, a, y - (k % 2 ? .6 : .03)), P(s, b, y - (k % 2 ? .03 : .6)), .08, .06, STEEL, ST, A.dir(s)); } };
      for (const e of [-1, 1]) { for (let k = 0; k < 4; k++) { const [o, y] = UP[k], [q, z] = UP[k + 1]; deep(c + e * o, y - .2); for (const d of [d0, d1]) slant(c + e * q, d, z - .4, c + e * o, y - .45); }
        for (let k = 1; k < 4; k++) deep(c + e * LOW[k][0], LOW[k][1] - .1); for (let k = 0; k < 3; k++) { const [o, y] = LOW[k], [q, z] = LOW[k + 1]; for (const d of [d0, d1]) slant(c + e * q, d, z - .35, c + e * o, y - .35); }
        for (const d of [d0, d1]) slant(c + e * 31.8, d, 16.6, c + e * 27.7, 18.7);
        for (const d of [d0, d1]) if (mine(c + e * 21, d)) beam(m, P(c + e * UP[2][0], d, 25.6), P(c + e * LOW[2][0], MID, 21.9), .16, .16, STEEL, ST, A.dir(c)), beam(m, P(c + e * UP[1][0], d, 28.4), P(c + e * LOW[1][0], MID, 23.9), .16, .16, STEEL, ST, A.dir(c));
        { const s = c + e * 42.9; if (mine(s)) { beam(m, P(s, d0, 16.9), P(s, d1, 16.9), .1, 1, STEEL, ST, A.dir(s), true); for (const y of [16.42, 17.38]) beam(m, P(s, d0, y), P(s, d1, y), .36, .05, STEEL, ST, A.dir(s)); for (let k = 1; k < 7; k++) beam(m, P(s, d0 + (d1 - d0) * k / 7, 16.44), P(s, d0 + (d1 - d0) * k / 7, 17.36), .1, .26, STEEL, ST, side(s)); } } }
      deep(c, 24.7); for (const d of [d0, d1]) for (const e of [-1, 1]) if (mine(c + e)) beam(m, P(c + e * 5, d, 30.05), P(c, MID, 30.05), .22, .22, STEEL, ST, A.dir(c));
      // the walkway along the upper chords, on the inner side, with a handrail
      for (const [d, w] of [[-2.45, -1.72], [5.87, 6.6]]) for (let k = 1; k + 2 < TOP.length; k++) { const [a, y] = TOP[k], [b, z] = TOP[k + 1]; for (let j = 0; j < 2; j++) { const s0 = a + (b - a) * j / 2, s1 = a + (b - a) * (j + 1) / 2, h0 = y + (z - y) * j / 2, h1 = y + (z - y) * (j + 1) / 2, s = c + (s0 + s1) / 2, dm = (d + w) / 2, hand = d < 0 ? w : d; if (!mine(s, dm)) continue; beam(m, P(c + s0, dm, h0 - .72), P(c + s1, dm, h1 - .72), .7, .05, WORN, ST, side(s)); railThree(m, P(c + s0, hand, h0 - .7), P(c + s1, hand, h1 - .7), { post: 2.4, heights: [.5, 1.02], col: WORN }); } } }

    // ---------- the deck of the main spans: edge girders that tie the arches, cross beams at the hangers, stringers below the rails ----------
    for (const i of SPANS) { const a = FIRST + i * SPAN + .1, b = a + SPAN - .2, c = FIRST + (i + .5) * SPAN;
      run(a, b, 9.6, (s0, s1) => { for (const [d, o] of [[-3.28, -1], [7.42, 1]]) { const [x0, x1] = o < 0 ? [d, d + .8] : [d - .8, d]; A.box(m, s0, s1, x0, x1, s => top(s) - 1.35, s => top(s) + .05, PALE, ST); A.box(m, s0, s1, o < 0 ? d - .1 : d, o < 0 ? d : d + .1, s => top(s) - 1.35, s => top(s) - 1.27, WORN, ST, 'tblre'); A.box(m, s0, s1, o < 0 ? d - .14 : d, o < 0 ? d : d + .14, s => top(s) - .06, s => top(s) + .06, WORN, ST, 'tblre'); for (let k = 0; k < 5; k++) { const s = s0 + (s1 - s0) * (k + .5) / 5; A.box(m, s - .05, s + .05, o < 0 ? d - .09 : d, o < 0 ? d : d + .09, top(s) - 1.27, top(s) - .06, PALE, ST, 'elr'); } }
        A.box(m, s0, s1, -2.5, 6.64, s => top(s) - .62, s => top(s) - .5, SOOT, ST, 'b'); for (const t of TRACKS) for (const r of [-.8, .8]) A.box(m, s0, s1, t + r - .16, t + r + .16, s => top(s) - 1.5, s => top(s) - .6, RUSTY, ST, 'blr'); A.box(m, s0, s1, 1.9, 2.26, s => top(s) - 1.9, s => top(s) - 1.75, RUSTY, ST);
        for (const d of [-2.42, 6.57]) { railThree(m, P(s0, d, top(s0) + .05), P(s1, d, top(s1) + .05)); ctx.solid(X.at(s0, d), X.at(s1, d), 1, 1, top(s0), 1.1); }; });
      for (const [o] of BOTTOM) { const s = c + Math.max(-42.6, Math.min(42.6, o)); if (!mine(s)) continue; A.box(m, s - .05, s + .05, -2.5, 6.64, top(s) - 2.2, top(s) - .62, RUSTY, ST, 'e'); A.box(m, s - .22, s + .22, -2.5, 6.64, top(s) - 2.25, top(s) - 2.2, RUSTY, ST, 'tbe'); }
      for (let k = 0; k + 1 < BOTTOM.length; k++) { const s0 = c + BOTTOM[k][0], s1 = c + BOTTOM[k + 1][0]; if (mine((s0 + s1) / 2)) for (const [a, b] of [[-2.4, 6.6], [6.6, -2.4]]) beam(m, P(s0, a, 7.95), P(s1, b, 7.95), .16, .1, RUSTY, ST, side(s0)); } }

    // ---------- plate girders on the banks: two for every track, brackets and a walkway at the edges ----------
    const girders = (s0, s1, y, bars) => run(s0, s1, (s1 - s0) / Math.round((s1 - s0) / 9), (a, b, k) => { const n = 6, E = s0 > 500 ? [-2.62, 7] : [-2.98, 7.1], G = [-1.75, 1.5, 2.75, 6.05], end = [k === 0, Math.abs(b - s1) < .01];
      for (const [j, d] of G.entries()) { const outer = j === 0 ? -1 : j === 3 ? 1 : 0; A.box(m, a + (end[0] ? .08 : 0), b - (end[1] ? .08 : 0), d - .03, d + .03, y, s => top(s) - .4, outer ? PALE : RUSTY, ST, 'lre'); A.box(m, a, b, d - .24, d + .24, y - .05, y, outer ? WORN : RUSTY, ST); if (outer) for (const h of [.28, 1.3]) A.box(m, a, b, d - .05, d + .05, s => h < 1 ? y : top(s) - .75, s => h < 1 ? y + .2 : top(s) - .42, PALE, ST, 'tblr');
        for (let q = 0; q < n; q++) { const s = a + (b - a) * (q + .5) / n; if (outer) { A.box(m, s - .05, s + .05, outer < 0 ? d - .17 : d + .03, outer < 0 ? d - .03 : d + .17, y, top(s) - .45, WORN, ST, 'elr'); const e = outer < 0 ? E[0] + .08 : E[1] - .08; plate(m, P(s, d, top(s) - .42), side(s), A.dir(s), [[0, 0], [e - d, 0], [e - d, -.12], [outer * .12, -.95]], .06, WORN, ST); } } }
      for (const [l, r] of [[G[0], G[1]], [G[2], G[3]]]) for (let q = 0; q < 3; q++) { const s = a + (b - a) * (q + .5) / 3, h = top(s) - .5; for (const [p0, p1] of [[[l, y + .1], [r, h - .1]], [[r, y + .1], [l, h - .1]], [[l, y + .1], [r, y + .1]]]) beam(m, P(s, ...p0), P(s, ...p1), .1, .1, RUSTY, ST, A.dir(s)); beam(m, P(a + (b - a) * q / 3, q % 2 ? l : r, y + .06), P(a + (b - a) * (q + 1) / 3, q % 2 ? r : l, y + .06), .12, .08, RUSTY, ST, side(s)); }
      A.box(m, a, b, E[0] + .02, E[1] - .02, s => top(s) - .42, s => top(s) - .4, SOOT, ST, 'b'); for (const [d0, d1] of [[E[0], E[0] + .1], [E[1] - .1, E[1]]]) A.box(m, a, b, d0, d1, s => top(s) - .42, s => top(s) + .07, s0 > 500 ? WORN : DARK, ST);
      A.box(m, a, b, E[0] + .1, -2.05, s => top(s) + .02, s => top(s) + .05, WORN, ST, 't'); A.box(m, a, b, 6.3, E[1] - .1, s => top(s) + .02, s => top(s) + .05, WORN, ST, 't');
      for (const d of [E[0] + .06, E[1] - .06]) { (bars ? railChannel : railThree)(m, P(a, d, top(a) + .06), P(b, d, top(b) + .06)); ctx.solid(X.at(a, d), X.at(b, d), 1, 1, top(a), 1.1); } });
    girders(.4, 24.5, 7.95, true); girders(24.7, 46.4, 7.95, true); girders(46.6, 72.2, 7.4, true); girders(72.4, 100.3, 7.4, true); girders(PIERS.at(-1) + SPAN + .2, 539, 7.6, false);
    for (const [a, b] of [[629.5, 669.7], [669.9, 716.4], [716.6, 762.8], [763, 801.8]]) girders(a, b, 6.6, false); girders(802, 815.8, 8.5, false); girders(840.2, 851.8, 8.5, false);

    // ---------- piers and abutments of granite ----------
    const stone = (r, y0, y1, lid = true, cap = .5) => { loft(m, [[grow(r, .12), y0], [r, y1 - cap]], GRANITE, M.STONE, false); loft(m, [[r, y1 - cap], [grow(r, .14), y1 - cap], [grow(r, .14), y1], [r, y1]], COPING, M.STONE, false); if (lid) m.polygon([r], y1, COPING, M.STONE); }, pads = (s, y0, y1, ds, skew = 0) => ds.forEach(d => { const c = s + (d - MID) * skew; A.box(m, c - .42, c + .42, d - .4, d + .4, y0, y0 + (y1 - y0) * .35, WORN, ST, 'telr'); A.box(m, c - .22, c + .22, d - .32, d + .32, y0 + (y1 - y0) * .35, y1, SOOT, ST, 'elr'); }), GIRD = [-1.75, 1.5, 2.75, 6.05];
    for (const c of PIERS) if (mine(c)) { loft(m, [[pierRing(X, c, 2.95, -5.6, 9.9, 1, -9.1), -1.6], [pierRing(X, c, 2.68, -5.9, 10, .35, -6.9), 4.6], [pierRing(X, c, 2.66, -6, 10, .1, -6.4), 5.3]], GRANITE, M.STONE, false); loft(m, [[pierRing(X, c, 2.66, -6, 10, .1, -6.4), 5.3], [pierRing(X, c, 2.92, -6.3, 10.3), 5.36], [pierRing(X, c, 2.92, -6.3, 10.3), 5.92], [pierRing(X, c, 2.6, -5.95, 9.95), 5.95], [pierRing(X, c, 2.55, -5.9, 9.9), 6.75]], COPING, M.STONE);
      fence(ctx, pierRing(X, c, 2.95, -5.9, 10, 1, -8), 2, 10); for (const e of [-1, 1]) for (const d of TRUSS) { if (c === FIRST && e < 0) continue; const s = c + e * .95; A.box(m, s - .7, s + .7, d - .55, d + .55, 6.75, 7.1, WORN, ST, 'telr'); loft(m, [[A.ring(s - .6, s + .6, d - .45, d + .45), 7.1], [A.ring(s - .2, s + .2, d - .4, d + .4), 8.35], [A.ring(s - .5, s + .5, d - .4, d + .4), 8.72]], SOOT, ST, false); } if (c === FIRST) pads(c - .9, 6.75, 7.35, GIRD); }
    { const c = PIERS.at(-1) + SPAN; if (mine(c)) { const r = A.ring(c - 2.8, c + 3, -5.6, 9.8, .13); stone(r, 1.5, 6.75, true, .8); fence(ctx, r, 2, 10); for (const d of TRUSS) A.box(m, c - 1.6, c - .3, d - .5, d + .5, 6.75, 8.72, SOOT, ST, 'telr'); pads(c + .9, 6.75, 7.55, GIRD); } }
    { const r = A.ring(-1.4, 1, -3, 7.1), b = A.ring(-1.4, .3, -3, 7.1); if (mine(.5)) { stone(r, 3, 7.6); loft(m, [[b, 7.6], [b, top(.5) + .02]], GRANITE, M.STONE); pads(.7, 7.6, 7.92, GIRD); fence(ctx, r, 2, 10); } }
    if (mine(24.6)) { const r = A.ring(22.3, 26.9, -3.6, 10.2), q = A.ring(23, 26.2, -3, 7.1); stone(r, 2.6, 5.95); loft(m, [[q, 5.95], [q, 7.5]], GRANITE, M.STONE); pads(24.2, 7.5, 7.92, GIRD); pads(25, 7.5, 7.92, GIRD); fence(ctx, r, 2, 10); }
    if (mine(46.5)) { for (const d of [-3.4, -.1, 4.2, 7.5]) { A.box(m, 46.15, 46.85, d - .4, d + .4, 2.2, 6.2, GRANITE, M.STONE, 'elr'); ctx.post(...X.at(46.5, d), .5, 0, 2, 10); } A.box(m, 46, 47, -4, 8.1, 6.2, 6.75, COPING, M.STONE, 'tblre'); pads(46.2, 6.75, 7.92, GIRD); pads(46.85, 6.75, 7.36, GIRD); }
    if (mine(72.3)) { const r = A.ring(69.2, 75.4, -5.5, 10, .09); stone(r, 1.4, 6.75, true, .7); pads(71.6, 6.75, 7.36, GIRD, .09); pads(73, 6.75, 7.36, GIRD, .09); fence(ctx, r, 2, 10); }
    for (const c of [669.8, 716.5, 762.9]) if (mine(c)) { const r = A.ring(c - 1.5, c + 1.5, -3.6, 7.7, -.17), chip = r.flatMap((p, i) => [r[(i + 3) % 4], r[(i + 1) % 4]].map(q => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) / l * .7, p[1] + (q[1] - p[1]) / l * .7]; })); stone(chip, -1.6, 5.9, true, .6); for (const e of [-.55, .55]) pads(c + e, 5.9, 6.56, GIRD, -.05); fence(ctx, chip, 2, 10); }
    if (mine(630)) { const r = A.ring(627.4, 632.6, -5.2, 9.6), b = A.ring(627.4, 629.2, -5.2, 9.6); stone(r, 1, 5.9); loft(m, [[b, 5.9], [b, 9.6]], GRANITE, M.STONE); pads(630.2, 5.9, 6.56, GIRD); fence(ctx, r, 2, 10); }
    if (mine(801.9)) { const r = A.ring(800.3, 803.5, -4, 7.8, -.2), q = A.ring(801.9, 803.3, -3.4, 7.2, -.2); stone(r, -1.4, 5.9); pads(801, 5.9, 6.56, GIRD, -.05); loft(m, [[q, 5.9], [q, 8]], GRANITE, M.STONE); pads(802.6, 8, 8.46, GIRD, -.05); fence(ctx, r, 2, 10); }
    for (const [a, b] of [[816, 839.6], [851.4, 858.4]]) { const cut = a > 850 ? [a, b] : [a, (a + b) / 2, b]; for (let k = 0; k + 1 < cut.length; k++) if (mine((cut[k] + cut[k + 1]) / 2)) { const r = [[cut[k], -2.75], [cut[k + 1], -2.75], [cut[k + 1], 7.05], [cut[k], 7.05]].map(([q, d]) => X.at(q - (d - 6) * (q > b - .1 && a > 850 ? 0 : .17), d)); stone(r, 2.6, top(cut[k] + 1) + .03, false, .4); fence(ctx, r, 2, 10); } }

    // ---------- ballast where the deck lies on the embankment of Zaķusala and at the left bank ----------
    const bed = (a, b, d0, d1, slope) => run(a, b, 6, (s0, s1) => { const n = [0, 1, 0], uv = (p, q) => [[s0, p], [s1, p], [s1, q], [s0, q]], h = (s, d) => ctx.low(...X.at(s, d)) - .1, y = s => top(s) - .02; const put = (da, ya, db, yb) => { const q = [P(s0, da, ya(s0)), P(s1, da, ya(s1)), P(s1, db, yb(s1)), P(s0, db, yb(s0))]; m.quad(q[3], q[2], q[1], q[0], uv(db, da), BALLAST, M.GRANITE, undefined, n); }; put(d0, y, d1, y); if (slope) { put(d0 - 1.6, s => Math.min(y(s), h(s, d0 - 1.6)), d0, y); put(d1, y, d1 + 1.6, s => Math.min(y(s), h(s, d1 + 1.6))); } });
    bed(539, 629.3, -2.7, 7, true); bed(816.2, 839.8, -2.5, 6.8, false); bed(851.6, END, -2.5, 6.8, false);

    // ---------- overhead line ----------
    for (const s of MASTS) for (const [d, o, t] of [[-3.45, 1, TRACKS[0]], [7.7, -1, TRACKS[1]]]) { if (!mine(s, d)) continue; const y0 = s < 50 ? 6.7 : s < 73 ? 6.7 : s > 640 && s < 800 ? 5.9 : Math.min(top(s) - .4, ctx.low(...X.at(s, d))), v = side(s), u = A.dir(s), a = P(s - .17, d, y0), b = P(s + .17, d, y0), T = [0, 19.5 - y0, 0], up = (p, h) => [p[0], p[1] + h, p[2]];
      for (const p of [a, b]) beam(m, p, up(p, T[1]), .24, .1, WORN, ST, v, true); for (let h = 1; h < T[1]; h += 1.6) { const g = [P(s, d - .12, y0 + h), P(s, d + .12, y0 + h)]; for (const p of g) beam(m, p.map((c, j) => c - u[j] * .17), p.map((c, j) => c + u[j] * .17), .02, .18, WORN, ST, v); }
      const arm = P(s, d + o * .1, WIRE + 2.2), tip = P(s, t, WIRE + 1.55), foot = P(s, d + o * .1, WIRE + .5); beam(m, arm, tip, .06, .06, DARK, ST, u); beam(m, foot, tip, .06, .06, DARK, ST, u); beam(m, P(s, t - o * .9, WIRE + .32), P(s, t, WIRE + .02), .04, .04, DARK, ST, u); beam(m, P(s, t - o * .9, WIRE + .32), P(s, t - o * .9, WIRE + 1.1), .03, .03, DARK, ST, u); beam(m, P(s, d - .7, 18.9), P(s, d + .7, 18.9), .08, .08, DARK, ST, u); for (const q of [-.6, .6]) beam(m, P(s, d + q, 18.9), P(s, d + q, 19.15), .1, .1, SOOT, ST, u, true); }
    { const held = [...MASTS.map(s => [s, WIRE + 1.55, 18.9]), ...[...PIERS, PIERS.at(-1) + SPAN].map(s => [s, 16.35, 17.5])].sort((a, b) => a[0] - b[0]), thin = .014, line = (a, b) => m.tube(a, b, thin, thin, 3, [.05, .05, .05], ST);
      for (let k = 0; k + 1 < held.length; k++) { const [a, y0, f0] = held[k], [b, y1, f1] = held[k + 1], L = b - a, n = Math.ceil(L / 8), sag = Math.min(.9, L * L * .00025), y = q => y0 + (y1 - y0) * q - 4 * Math.min(sag, Math.min(y0, y1) - WIRE - .1) * q * (1 - q) * .6, f = q => f0 + (f1 - f0) * q - 4 * sag * .7 * q * (1 - q), over = PIERS.some(p => a >= p - 1 && b <= p + SPAN + 1);
        for (let j = 0; j < n; j++) { const q0 = j / n, q1 = (j + 1) / n, s0 = a + L * q0, s1 = a + L * q1; if (!mine((s0 + s1) / 2)) continue; for (const t of TRACKS) { line(P(s0, t, WIRE), P(s1, t, WIRE)); line(P(s0, t, y(q0)), P(s1, t, y(q1))); line(P(s1, t, WIRE), P(s1, t, y(q1))); } if (!over) for (const d of [-4.05, -2.85, 7.1, 8.3]) line(P(s0, d, f(q0) + .25), P(s1, d, f(q1) + .25)); } } }
    // the red and white boards that mark the passage for ships, on both sides (their place: photos of 2016 and 2019)
    for (const c of [PIERS[1] + 5.5, PIERS[2] - 4.5]) for (const [d, o] of [[-3.55, -1], [7.7, 1]]) if (mine(c, d)) { const n = mul(side(c), o), u = A.dir(c); plate(m, P(c, d, 10.6), u, n, [[-1, 0], [0, -1], [0, 1]], .04, [.75, .76, .76], M.SIGN); plate(m, P(c, d, 10.6), u, n, [[0, -1], [1, 0], [0, 1]], .04, [.5, .03, .03], M.SIGN); }
  },

  far(ctx) {
    const { far: m, own } = ctx, X = ctx.axis(LINE), A = along(X), { P, side } = A, mine = (s, d = MID) => own(X.at(s, d)), F = M.FAR, G = [.33, .37, .39];
    bars((kind, a, b) => { const s = (a[0] + b[0]) / 2; if (!mine(s, a[1])) return; const w = kind === 'upper' ? .8 : kind === 'lower' ? .65 : .42; beam(m, P(...a), P(...b), .5, w, G, F, side(s)); });
    for (const i of SPANS) { const c = FIRST + (i + .5) * SPAN; for (const e of [-1, 1]) { for (const [o, y] of [...UP.map(([o, y], k) => [o, y - (k === 4 ? -.2 : .5)]), ...LOW.slice(1, 4).map(([o, y]) => [o, y - .4])]) if (mine(c + e * o)) beam(m, P(c + e * o, TRUSS[0], y), P(c + e * o, TRUSS[1], y), .3, .6, G, F, A.dir(c)); for (let k = 0; k < 4; k++) for (const d of TRUSS) if (mine(c + e * (UP[k][0] + UP[k + 1][0]) / 2)) beam(m, P(c + e * UP[k + 1][0], d, UP[k + 1][1] - .4), P(c + e * UP[k][0], MID, UP[k][1] - .45), .3, .3, G, F, A.dir(c)); }
      for (let k = 0; k < 5; k++) { const s0 = FIRST + (i + k / 5) * SPAN, s1 = s0 + SPAN / 5; if (mine((s0 + s1) / 2)) A.box(m, s0, s1, -3.35, 7.5, 7.9, 10.15, [.36, .38, .38], F); } }
    for (const [a, b, y] of [[0, 46.5, 7.9], [46.5, 100.4, 7.35], [533, 539, 7.6], [629, 802, 6.55], [802, 816, 8.4], [840, 852, 8.4]]) { const n = Math.max(1, Math.round((b - a) / 18)); for (let k = 0; k < n; k++) { const s0 = a + (b - a) * k / n, s1 = a + (b - a) * (k + 1) / n; if (!mine((s0 + s1) / 2)) continue; A.box(m, s0, s1, -2.7, 7, y, 10.1, [.33, .34, .34], F); for (const d of [-2.7, 7]) railFar(m, P(s0, d, 10.1), P(s1, d, 10.1), 1, b < 101 ? [.2, .18, .16] : undefined); } }
    const col = [.17, .15, .13]; for (const c of PIERS) if (mine(c)) loft(m, [[A.ring(c - 2.9, c + 2.9, -8, 10, .13), -1.4], [A.ring(c - 2.7, c + 2.7, -6, 10, .13), 6.75]], col, F);
    for (const [s0, s1, d0, d1, y, k] of [[-1, 1, -3, 7, 7.9, 0], [22.3, 26.9, -3.5, 10, 7, 0], [46, 47, -4, 8, 7, 0], [69.2, 75.4, -5.5, 10, 6.75, .09], [529.9, 535.7, -5.6, 9.8, 6.75, .13], [668.3, 671.3, -3.6, 7.7, 5.9, -.17], [715, 718, -3.6, 7.7, 5.9, -.17], [761.4, 764.4, -3.6, 7.7, 5.9, -.17], [627.4, 632.6, -5.2, 9.6, 5.9, 0], [800.3, 803.5, -4, 7.8, 7, -.2], [816.2, 839.5, -2.7, 7, 10, -.17], [851.5, 857, -2.7, 7, 10, 0]]) if (mine((s0 + s1) / 2)) loft(m, [[A.ring(s0, s1, d0, d1, k), s0 > 640 && s0 < 805 ? -1.4 : 1.5], [A.ring(s0, s1, d0, d1, k), y]], col, F);
    for (const s of MASTS) for (const d of [-3.45, 7.7]) if (mine(s, d)) beam(m, P(s, d, 8), P(s, d, 19.5), .3, .35, [.25, .26, .26], F, side(s));
  },
};
