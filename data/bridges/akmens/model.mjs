// Akmens tilts, the steel girder bridge of 1957 on granite piers. s = metres from the left bank towards the Old Town, d = metres to the right (south) of the axis; the middle of the deck lies at d = 0.45.
// Measured in the open laser scan of the city: the deck, the lamps, the places and heights of the candelabra. From photos on Wikimedia Commons: the rhythm of the railing (three panels of 2.39 m and a short ornate one, 8.4 m in all), the shapes of the cast iron,
// the candelabra on their pillars, the girders with ribs, the piers with coping and gangway. The piers without candelabra are placed from a photo taken from St. Peter's Church, give or take 5 m.
// Guessed: the number of girders (eight), their depth at each pier (2.2 to 3.7 m below the pavement), the cross frames, everything below the water, the walls inside the underpass.
import { M, hex } from '../../../tools/geom.mjs'; import { axis } from '../../../tools/bridges.mjs'; import { Edge, Frame, dice, guardRail, lerp, mix, table, wave } from '../vansu/frame.mjs';
const { abs, cos, hypot, max, min, round, sin, PI } = Math, A = axis([[-925, 931], [-538, 583]]);
const C = { GRANITE: hex('#8d877c'), GRANITE2: hex('#6f6b63'), COPING: hex('#a49d8f'), EDGE: hex('#b9b09b'), EDGE2: hex('#8a7a62'), SOFFIT: hex('#77766f'), STEEL: hex('#3f474c'), STEEL2: hex('#2c3236'), IRON: hex('#3d4243'), IRON2: hex('#50504b'), RUST: hex('#6a4630'), BRONZE: hex('#25292a'), POLE: hex('#5b6163'), GUARD: hex('#8f8a78'), STUB: hex('#6b5238'), DARK: hex('#26282a'), GLOBE: [1, .93, .8], GLOW: [1, .9, .72], RED: hex('#a8262b'), WHITE: hex('#d8d6cf'), COOL: [.6, .95, .9] };
const DEEP = [[5, 2.3], [59.5, 2.9], [90, 2.7], [119, 3.3], [158, 2.9], [197.7, 3.7], [237, 3.1], [276.4, 3.7], [316, 2.9], [355, 3.3], [390, 2.7], [424.4, 2.9], [460, 2.4], [492, 2.2]], depth = s => table(DEEP, s);
/** left bank: the quay runs at a slant under the deck */ const bank = d => 5.7 - .247 * d;
const SHORE = 492.3, WALL = 504.9, END = 516.65, GIRDERS = Array.from({ length: 8 }, (_, k) => -11.6 + k * 24 / 7), PIERS = [59.5, 118.7, 197.7, 276.4, 355.1, 424.4];
/** candelabra: [s, d, stands on a pier] */ const LIGHTS = [[118.7, -14, 1], [118.7, 14.7, 1], [355.1, -13.85, 1], [355.1, 14.85, 1], [493.9, -14.55, 0], [494.2, 16, 0], [6.9, -15.4, 0], [.2, 15.8, 0]];
const BUMP = s => s > 117 && s < 120.3 || s > 353.5 && s < 356.6;

// ---------- candelabra ----------
const octagon = (s, d, y, a, b = a, k = .42) => [[1, -k], [1, k], [k, 1], [-k, 1], [-1, k], [-1, -k], [-k, -1], [k, -1]].map(([x, z]) => [s + x * a, d + z * b, y]);
function candelabrum(F, [s, d, pier]) {
  if (!F.own(s, d)) return; const h = pier ? F.h(s) : F.top(s, d), e = Math.sign(d), at = (x, z, y) => [s + x, d + z, h + y], st = (y, r) => octagon(s, d, h + y, r), col = k => mix(C.GRANITE, C.GRANITE2, .5 * dice(k + round(s), 2));
  if (pier) { const top = h - .05; F.loft([-1.2, 1.5, 4, top - .9, top].map((y, k) => octagon(s, d - e * .35, y, [1.8, 1.72, 1.62, 1.5, 1.42][k], [1.7, 1.65, 1.6, 1.52, 1.45][k])), col, M.STONE); }
  F.loft([[-.3, 1.12], [.95, 1.08], [1, 1], [1.9, .95], [1.95, .87], [3.05, .84], [3.1, .7], [3.3, .66], [6.2, .48], [6.22, .56], [6.42, .56], [6.44, .43], [7.35, .34]].map(([y, r]) => st(y, r)), col, M.STONE); F.ctx.post(...F.A.at(s, d), 1.1, 0, 1, h);
  const c = F.P([s, d, h]); F.m.lathe(c, [[.33, 7.35], [.3, 7.45], [.12, 7.65], [.11, 7.85], [.27, 8.1], [.3, 8.3], [.12, 8.5], [.08, 9.5], [.15, 9.62], [.07, 9.8], [.06, 10.6], [.13, 10.72]], 9, C.BRONZE, M.METAL);
  const globe = (x, z, y, r) => F.m.lathe(F.P(at(x, z, y)), [[.03, -r], [r * .74, -r * .67], [r, 0], [r * .74, r * .67], [.02, r]], 8, C.GLOBE, M.LAMP);
  for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * 2 * PI, [x, z] = [cos(a), sin(a)]; F.tube(at(x * .2, z * .2, 8.2), at(x * .72, z * .72, 8.12), .055, C.BRONZE, 5); F.tube(at(x * .72, z * .72, 8.12), at(x, z, 8.42), .05, C.BRONZE, 5); F.m.lathe(F.P(at(x, z, 0)), [[.03, 8.2], [.1, 8.42], [.05, 8.55], [.045, 9], [.09, 9.12], [.13, 9.28]], 6, C.BRONZE, M.METAL); globe(x, z, 9.5, .24); } globe(0, 0, 10.95, .26);
  F.ctx.light(...F.P(at(0, -e * 1.2, 9.3)), .7);
}

// ---------- piers ----------
function pier(F, s, dressed) {
  if (!F.own(s)) return; const y1 = F.h(s) - depth(s) - 1, r = .7, ring = (y, t, a, b) => { const l = []; for (const [x, z, q] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 3; k++) { const w = (q + k / 3) * PI / 2; l.push([s + x * (t - r) + cos(w) * r, (z > 0 ? b - r : a + r) + sin(w) * r, y]); } return l; };
  const at = y => { const k = (y1 - y) * .045; return ring(y, 1.75 + k, -12.9 - k, 13.7 + k); }; F.loft([-1.2, .55, .56, y1 - .45].map((y, i) => i === 0 || i === 1 ? at(y).map(p => [p[0] + Math.sign(p[0] - s) * .12, p[1] + Math.sign(p[1]) * .12, y]) : at(y)), k => k ? C.GRANITE : C.GRANITE2, M.STONE, false);
  F.loft([y1 - .45, y1 - .44, y1].map((y, k) => ring(y, k ? 1.95 : 1.8, k ? -13.05 : -12.95, k ? 13.85 : 13.75)), C.COPING, M.GRANITE); F.box(s - 1.05, s + 1.05, -12.5, 13.2, y1, y1 + .6, C.COPING, M.GRANITE, 'y');
  for (const d of GIRDERS) F.box(s - .4, s + .4, d - .42, d + .42, y1 + .6, F.h(s) - depth(s) + .02, C.STEEL2, M.METAL, 'yY');
  // gangway railing round the top
  for (const e of [-1, 1]) { const x = s + e * 1.85; for (let d = -12.6; d < 13.6; d += 2.18) F.tube([x, d, y1], [x, d, y1 + .95], .02, C.STEEL2, 3); for (const y of [.5, .95]) F.tube([x, -12.6, y1 + y], [x, 13.4, y1 + y], .018, C.STEEL2, 3); }
  if (dressed) for (const e of [-1, 1]) { const d = e < 0 ? -13.35 : 14.1, y = y1 + .35; for (const u of [-1, 1]) { const p = [[s + 1.2, d, y + 1.1], [s + 1.2 + u * .62, d, y], [s + 1.2, d, y - 1.1]]; for (const f of [-1, 1]) { const q = p.map(([a, b, c]) => F.P([a, b + f * .02, c])), k = F.m.n, n = F.way([0, f, 0]); q.forEach(v => F.m.vert(v, n, [0, 0], u < 0 ? C.RED : C.WHITE, M.PAINT)); if (u * f > 0) F.m.tri(k, k + 2, k + 1); else F.m.tri(k, k + 1, k + 2); } } F.tube([s + 1.2, d - e * .9, y], [s + 1.2, d - e * .03, y], .03, C.STEEL2, 4); }
}

// ---------- girders ----------
function girders(F) {
  const y = (s, q) => F.h(s) - q, bot = s => F.h(s) - depth(s);
  F.run(1.5, SHORE + .6, 4.8, (a0, b, k) => {
    GIRDERS.forEach((d, i) => { const a = max(a0, bank(d)); if (b - a < .3) return; const outer = i === 0 || i === 7, e = i ? 1 : -1, col = mix(C.STEEL, C.STEEL2, .4 * dice(k * 8 + i, 1)); for (const f of [-1, 1]) F.quad([[a, d + f * .02, bot(a)], [b, d + f * .02, bot(b)], [b, d + f * .02, y(b, .85)], [a, d + f * .02, y(a, .85)]], [0, f, 0], col, M.METAL);
      F.box(a, b, d - .27, d + .27, s => bot(s) - .04, bot, C.STEEL2, M.METAL, 'sS');
      if (outer) { for (const s of [lerp(a0, b, .25), lerp(a0, b, .75)]) if (s > a) F.box(s - .02, s + .02, e > 0 ? d : d - .22, e > 0 ? d + .22 : d, bot, s => y(s, .87), C.STEEL2, M.METAL, e > 0 ? 'dyY' : 'DyY'); F.box(a, b, e > 0 ? d : d - .1, e > 0 ? d + .1 : d, s => lerp(bot(s), F.h(s), .32), s => lerp(bot(s), F.h(s), .32) + .03, C.STEEL2, M.METAL, e > 0 ? 'sSd' : 'sSD'); } });
    // cross frames, and flat bracing at the lower flanges
    const s = (a0 + b) / 2; if (s > 10) { F.box(s - .05, s + .05, -11.5, 12.3, bot(s) + .35, bot(s) + .75, C.STEEL2, M.METAL, 'dD'); for (let i = 0; i < 7; i++) { const [p, q] = [GIRDERS[i], GIRDERS[i + 1]]; F.tube([s, p, bot(s) + .7], [s, q, y(s, 1)], .05, C.STEEL2, 3); if (i % 2 === 0) F.tube([k % 2 ? a0 : b, p, bot(k % 2 ? a0 : b) + .1], [k % 2 ? b : a0, q, bot(k % 2 ? b : a0) + .1], .06, C.STEEL2, 3); } }
    // underside of the concrete slab, out to the edges
    const L = d => max(a0, bank(d)), row = [-13.05, -6, 0, 6, 13.95]; for (let i = 0; i < 4; i++) { const [p, q] = [row[i], row[i + 1]]; if (b - L(p) > .05) F.quad([[L(p), p, y(L(p), .87)], [b, p, y(b, .87)], [b, q, y(b, .87)], [L(q), q, y(L(q), .87)]], [0, 0, -1], C.SOFFIT); }
  });
  PIERS.forEach((s, k) => pier(F, s, k === 2 || k === 3));
  // both abutments and the underpass on the right bank
  const wall = (at, out, d0, d1, up, col = C.GRANITE) => { const n = 8; for (let k = 0; k < n; k++) { const p = lerp(d0, d1, k / n), q = lerp(d0, d1, (k + 1) / n), [a, b] = [at(p), at(q)]; if (F.own((a + b) / 2, (p + q) / 2)) F.quad([[a, p, F.low(a, p) - 1.2], [b, q, F.low(b, q) - 1.2], [b, q, y(b, up)], [a, p, y(a, up)]], [out, 0, 0], col, M.STONE); } };
  wall(bank, 1, -13.2, 13.9, .3); wall(() => SHORE, -1, -14.6, 16, .3); wall(() => WALL, 1, -13.2, 14.4, .3); wall(() => END + .1, -1, -13.3, 14.2, .2);
  F.fence([[WALL, -15.6], [WALL, 17]], 0, 2); F.fence([[END + .1, -13.3], [END + .1, 14.2]], 0, 2);
  F.run(WALL, END + .1, 4, (a, b) => { for (let i = 0; i < 4; i++) { const p = lerp(-13.15, 14.25, i / 4), q = lerp(-13.15, 14.25, (i + 1) / 4); F.quad([[a, p, y(a, .32)], [b, p, y(b, .32)], [b, q, y(b, .32)], [a, q, y(a, .32)]], [0, 0, -1], C.SOFFIT); } });
  for (let d = -11; d < 13; d += 3.4) for (const [s, e] of [[WALL + .02, 1], [END + .08, -1]]) if (F.own(s, d)) { const h = y(s, .75); F.box(min(s, s + e * .1), max(s, s + e * .1), d - .5, d + .5, h - .08, h, C.COOL, M.LAMP); } for (const d of [-8, 0, 8]) if (F.own(511, d)) F.ctx.light(...F.P([511, d, y(511, .9)]), .4);
}

// ---------- edges and railings ----------
function edges(F) {
  const r = F.ctx.rings[0]; let turn = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; turn += p[0] * q[1] - q[0] * p[1]; }); const out = Math.sign(turn), sides = { '-1': [], 1: [] };
  r.forEach((p, i) => {
    const q = r[(i + 1) % r.length], L = hypot(q[0] - p[0], q[1] - p[1]); if (L < .05) return; const n = [(q[1] - p[1]) / L * out, -(q[0] - p[0]) / L * out], G = new Edge(F, p, q, n), mid = (G.a[0] + G.b[0]) / 2, dm = (G.a[1] + G.b[1]) / 2, side = Math.sign(dm), across = abs(G.a[1] - G.b[1]) > 2 * abs(G.a[0] - G.b[0]);
    if (across && (mid < 3 && (abs(dm) < 13.4 || side < 0 || mid < -1) || mid > 516) || BUMP(mid) && L < 3) return;
    const river = min(G.a[0], G.b[0]) > 2 && max(G.a[0], G.b[0]) < 492.2 && abs(dm) < 14.4 && L > 3, over = mid > 505, k = max(1, round(L / 6));
    for (let j = 0; j < k; j++) { const t0 = L * j / k, t1 = L * (j + 1) / k, tm = (t0 + t1) / 2, s = G.s(tm); if (!G.own(tm)) continue; const col = mix(C.EDGE, C.EDGE2, wave(s / 5, side + 4) * .8);
      if (river || over) G.sweep(t0, t1, over ? [[-.4, -.1], [-.4, .04], [.1, .04], [.1, -.42], [-.02, -.42], [-.02, -.32], [-.3, -.32]] : [[-.36, -.1], [-.36, .05], [.1, .05], [.1, -.43], [.03, -.46], [.03, -.9], [-.1, -.98], [-1.5, -.87]], col, M.PLASTER, true);
      else { const y = min(...[t0, tm, t1].map(t => F.ctx.low(p[0] + G.u[0] * t + n[0] * .8, p[1] + G.u[1] * t + n[1] * .8))) - .9 - G.h(tm); G.sweep(t0, t1, [[-.4, -.1], [-.4, .04], [.12, .04], [.12, -.3], [.03, -.33]], C.COPING, M.GRANITE, true); if (y < -.5) G.sweep(t0, t1, [[.03, -.33], [.03 - y * .02, y]], C.GRANITE, M.STONE, true); } }
    if (river) { sides[side].push(G); return; }
    // granite parapets round the landings and over the underpass; open where the stairs arrive
    const g = !across && !over && mid > 495 ? [499.7, 502.3].map(s => (s - G.a[0]) / (G.b[0] - G.a[0]) * L).sort((x, y) => x - y).map(t => min(L, max(0, t))) : null; for (const [x, y] of g ? [[0, g[0]], [g[1], L]] : [[0, L]]) if (y - x > .15 && G.own((x + y) / 2)) { G.block(x, y, -.34, .02, .02, .92, C.GRANITE, M.STONE); G.block(x - .04, y + .04, -.41, .09, .92, 1.08, C.COPING, M.GRANITE, true, true); }
  });
  for (const side of [-1, 1]) for (const G of sides[side]) castIron(G, side);
}
/** The cast railing. Its rhythm is counted along the bridge, so that the ornate panel stands beside every lamp and the parts of an edge fit together. */
const UNIT = 25.2 / 3, SHORT = 1.23, LONG = (UNIT - SHORT) / 3, PHASE = 55.4 - SHORT / 2;
function castIron(G, side) {
  const o = -.15, near = .012, s0 = G.a[0], dir = Math.sign(G.b[0] - s0), T = s => (s - s0) * dir * G.L / abs(G.b[0] - s0), from = min(s0, G.b[0]), to = max(s0, G.b[0]), stop = s => min(to - .12, max(from + .12, s)), iron = k => mix(C.IRON, C.IRON2, dice(k, side + 3));
  const post = (s, k) => { const t = T(s), P = G.P(t, o, 0); if (G.own(t)) G.m.lathe(P, [[.125, .05], [.095, .24], [.1, 1], [.125, 1.12], [.045, 1.17], [.1, 1.25], [.09, 1.32], [.02, 1.38]], 6, iron(k), M.METAL); };
  const bar = (a, b, y0, y1, w, c, bottom = true) => { const [p, q] = [T(a), T(b)].sort((x, y) => x - y); G.block(p, q, o - w, o + w, y0, y1, c, M.METAL, false, bottom); }, strap = (a, y0, b, y1, w, c, rim, z = 0) => { const k = rim ? .022 : .007; G.strap(T(a), y0, T(b), y1, w, o - k + z, o + k + z, c, rim); };
  const weave = (s, y, r, c) => { for (const f of [-1, 1]) for (const g of [-.36, .36]) strap(s - r * .62 + g * r * .62, y - f * r * .62 * (1 + g), s + r * .62 + g * r * .62, y + f * r * .62 * (1 - g), r * .2, c, false, f * near); };
  const ring = (s, y, rx, ry, w, c, rim = true) => { const k = .42, l = [[1, -k], [1, k], [k, 1], [-k, 1], [-1, k], [-1, -k], [-k, -1], [k, -1]]; l.forEach(([a, b], i) => { const [p, q] = l[(i + 1) % 8]; strap(s + a * rx, y + b * ry, s + p * rx, y + q * ry, w, c, rim); }); };
  for (let u = Math.floor((from - PHASE) / UNIT); PHASE + u * UNIT < to; u++) {
    const z = PHASE + u * UNIT, panels = [[z, z + SHORT, 'o'], [z + SHORT, z + SHORT + LONG, 'a'], [z + SHORT + LONG, z + SHORT + 2 * LONG, 'm'], [z + SHORT + 2 * LONG, z + UNIT, 'b']];
    panels.forEach(([a, b, kind], i) => { const id = u * 4 + i, c = iron(id); if (b < from + .3 || a > to - .3) return; const [p, q] = [stop(a), stop(b)], whole = p === a && q === b, m = (p + q) / 2; post(p, id); if (q === to - .12 || q < b) post(q, id + 1); if (!G.own(T(m)) || q - p < .2) return;
      { const [x, y] = [T(p), T(q)].sort((e, f) => e - f); G.sweep(x, y, [[o + .06, 1.02], [o - .06, 1.02], [o - .07, 1.07], [o - .035, 1.11], [o + .035, 1.11], [o + .07, 1.07]], c); } bar(p, q, .9, .935, .022, c); bar(p, q, .08, .15, .035, mix(c, C.RUST, .35));
      if (kind === 'o' && whole) { ring(m, .525, .4, .345, .075, c); weave(m, .525, .3, c); for (const e of [-1, 1]) { strap(m + e * .5, .15, m + e * .5, .9, .03, c, true); for (const f of [-1, 1]) { strap(m + e * .49, .525 + f * .36, m + e * .28, .525 + f * .18, .05, c, false); strap(m + e * .3, .525 + f * .37, m + e * .49, .525 + f * .2, .04, c, false, near); } } return; }
      // plain panels: round bars, a woven strip beside the ornate panel, a small knot in the middle one
      const lo = kind === 'a' && whole ? p + .46 : p + .1, hi = kind === 'b' && whole ? q - .46 : q - .1, n = max(1, round((hi - lo) / .175)); for (let k = 0; k <= n; k++) { const s = lerp(lo, hi, k / n); if (kind === 'm' && whole && abs(s - m) < .03) { strap(s, .15, s, .4, .03, c, true); strap(s, .66, s, .9, .03, c, true); continue; } G.slat(T(s), .034, o + .014, .03, .15, .9, c); }
      if (whole && kind === 'm') { ring(m, .53, .15, .13, .04, c, false); weave(m, .53, .13, c); } if (whole && kind !== 'm') { const s = kind === 'a' ? p + .27 : q - .27; for (const y of [.275, .525, .775]) weave(s, y, .15, c); for (const e of [-1, 1]) strap(s + e * .15, .15, s + e * .15, .9, .028, c, true); } });
  }
}
/** straight granite stairs from the landings to the embankment, 24 steps */
function stairs(F, e) {
  const d0 = e < 0 ? 15.9 : 17.2, d1 = e < 0 ? 28.7 : 30.7, s0 = 499.7, s1 = 502.3; if (!F.own(501, e * 22)) return; const h0 = F.top(501, e * (d0 - .8)), g = F.top(501, e * (d1 + .5)), line = d => lerp(h0, g, (abs(d) - d0) / (d1 - d0)) + .03, N = 24; let up = 0; for (let k = 1; k < N; k++) { const d = e * lerp(d0, d1, k / N); up = max(up, F.top(501, d) - .1 - line(d) + (h0 - g) / N); } // the ground of the map bulges a little under the stairs
  const y = d => line(d) + up * min(1, 6 * min(abs(d) - d0, d1 - abs(d)) / (d1 - d0));
  for (let k = 0; k < N; k++) { const a = e * lerp(d0, d1, k / N), b = e * lerp(d0, d1, (k + 1) / N), h = y(a) - (h0 - g) / N; F.quad([[s0, a, h], [s1, a, h], [s1, a, y(a)], [s0, a, y(a)]], [0, e, 0], C.GRANITE2, M.GRANITE); F.quad([[s0, a, h], [s1, a, h], [s1, b, h], [s0, b, h]], [0, 0, 1], C.COPING, M.GRANITE); }
  for (const [a, b] of [[s0 - .36, s0], [s1, s1 + .36]]) { const [p, q] = [e * d0, e * d1].sort((x, z) => x - z); F.box(a, b, p, q, g - 1, (_, d) => y(d) + .82, C.GRANITE, M.STONE, 'y'); F.box(a - .06, b + .06, p, q, (_, d) => y(d) + .82, (_, d) => y(d) + .97, C.COPING, M.GRANITE); F.fence([[(a + b) / 2, p], [(a + b) / 2, q]], 0, 0, g); const z = e * d1; F.box(a - .15, b + .15, min(z, z + e * .7), max(z, z + e * .7), g - .5, g + 1.15, C.GRANITE, M.STONE, 'y'); }
}

// ---------- on the deck ----------
function deck(F) {
  const clear = d => s => F.ctx.onRoad(...F.A.at(s, d)) <= .1, S = [30.1, 55.4, 80.6, 106.3, 131.6, 157, 182.2, 205.3, 226.3, 247.8, 269.1, 292.1, 317.4, 342.6, 368.2, 393.5, 419, 444.5, 471.7];
  // The southern carriageway of the map reaches further out than the real one, so rail and lamps stand up to 1.3 m further out than measured.
  const south = s => table([[8, 10.2], [238.8, 11.82], [493.3, 11.82], [516, 11.35]], s); for (const [d, e] of [[() => -9.95, 1], [south, -1]]) guardRail(F, d, 8, 507, e, { col: C.GUARD, post: C.STUB, gap: 2.1, free: s => clear(d(s) + e * .12)(s) });
  for (const s of S) {
    for (const [d, e] of [[-9.72, 1], [south(s) + .22, -1]]) { if (!F.own(s, d) || F.ctx.onRoad(...F.A.at(s, d)) > .1) continue; const h = F.floor(s, d), D = (x, y) => [s, d + e * x, h + y]; F.box(s - .2, s + .2, d - .2, d + .2, h - .05, h + .03, C.STEEL2, M.METAL, 'y'); F.m.lathe(F.P(D(0, 0)), [[.14, .02], [.14, 1.4], [.115, 1.5], [.105, 5.2], [.085, 5.3], [.07, 9.2]], 9, C.POLE, M.METAL); F.ctx.post(...F.A.at(s, d), .17, 0, 1, h);
      const arc = [[0, 9.2], [.1, 9.75], [.42, 10.1], [.95, 10.25]]; for (let i = 0; i < 3; i++) F.tube(D(...arc[i]), D(...arc[i + 1]), .045, C.POLE, 6, M.METAL, .04); F.m.lathe(F.P(D(1.25, 10.22)), [[.05, -.02], [.17, 0], [.15, .1], [.04, .14]], 8, C.POLE, M.METAL, undefined, 1.2, 1.2); const [p, q] = [d + e * 1.12, d + e * 1.38].sort((x, z) => x - z); F.quad([[s - .13, p, h + 10.185], [s + .13, p, h + 10.185], [s + .13, q, h + 10.185], [s - .13, q, h + 10.185]], [0, 0, -1], C.GLOW, M.LAMP); F.ctx.light(...F.P(D(1.25, 10)), 1); }
    // span wire that carries the wires of the tram
    const h = F.floor(s, 0), y = x => h + 6.2 + .55 * ((x - .5) / 10.2) ** 2, R = [-9.72, -5, -1.2, 1.9, 6, south(s) + .22]; for (let i = 0; i < 5; i++) if (F.own(s, (R[i] + R[i + 1]) / 2)) F.tube([s, R[i], y(R[i])], [s, R[i + 1], y(R[i + 1])], .012, C.DARK, 3); for (const d of [-1.2, 1.9]) if (F.own(s, d)) F.tube([s, d, h + 5.7], [s, d, y(d)], .015, C.DARK, 3);
  }
  for (const s of [118.7, 355.1, 491]) for (let d = -13; d < 13.4; d += 1.02) if (F.own(s, d)) { const y = (a, b) => F.floor(a, b) + .014; if (F.ctx.onRoad(...F.A.at(s, d)) > 0 !== F.ctx.onRoad(...F.A.at(s, d + 1)) > 0) continue; for (const [a, b, c] of [[-.16, -.05, C.STEEL], [-.05, .05, C.DARK], [.05, .16, C.STEEL]]) F.quad([[s + a, d, y(s + a, d)], [s + b, d, y(s + b, d)], [s + b, d + 1, y(s + b, d + 1)], [s + a, d + 1, y(s + a, d + 1)]], [0, 0, 1], c, M.METAL); }
}

/** seen from more than half a kilometre */
function distant(F) {
  const stone = [.25, .235, .205], steel = [.06, .07, .078]; for (const s of PIERS) if (F.own(s)) F.box(s - 1.9, s + 1.9, -13.3, 14.1, -.5, F.h(s) - depth(s) - .3, stone, M.FAR);
  for (const [s, d, on] of LIGHTS) if (F.own(s, d)) { const h = F.h(s); F.loft([[on ? -.5 : h - .3, 1.6], [h, 1.3], [h + 3, .8], [h + 7.4, .35]].map(([y, r]) => [[s - r, d - r, y], [s + r, d - r, y], [s + r, d + r, y], [s - r, d + r, y]]), stone, M.FAR); F.box(s - 1, s + 1, d - 1, d + 1, h + 8.2, h + 9.7, [.2, .2, .19], M.FAR); }
  for (const [a, b] of [[2, 8], [SHORE, WALL]]) if (F.own((a + b) / 2)) F.box(a, b, -13, 13.8, -.5, F.h(b) - 2.1, stone, M.FAR);
  F.run(8, SHORE, 16, (a, b) => { if (depth((a + b) / 2) > 2.25) F.box(a, b, -11.6, 12.4, s => F.h(s) - max(2.25, depth(s)), s => F.h(s) - 2.15, steel, M.FAR, 'sSY'); });
}

const frame = ctx => new Frame(ctx, A, [-12.8, -12.1, 12, 13.2]);
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build(ctx) { const F = frame(ctx); girders(F); LIGHTS.forEach(l => candelabrum(F, l)); edges(F); stairs(F, -1); stairs(F, 1); deck(F); },
  far(ctx) { distant(frame(ctx).to(ctx.far)); },
};
