// Vanšu tilts, the cable-stayed bridge of 1981. s = metres from the western end of the deck (Ķīpsala) towards the Old Town, d = metres to the right (south) of the middle.
// Measured in the open laser scan of the city: the deck, the pylon (outline every few metres of height, top 108.3 m), the lamps (every 24.93 m), and the cables: 24 to the river in groups of 6, 8, 5 and 5, and 25 back to the bank.
// Measured or counted in photos from Wikimedia Commons: the girder (3.75 m deep, ribs and struts every 2.3 m), the four groups of cables at the deck, both river piers, the railing (bars every 0.13 m) and the guard rails.
// Guessed: how the inside of the girder looks, the anchor frame between the legs, the columns under the last 97 m, the exact width of piers below water, the lamps that light the pylon.
import { M, hex } from '../../../tools/geom.mjs'; import { axis } from '../../../tools/bridges.mjs'; import { Edge, Frame, dice, guardRail, lerp, mix, table, wave } from './frame.mjs';
const { abs, ceil, hypot, max, min, round } = Math, A = axis([[-1372.7, 139.2], [-744.5, -83]]), END = 665.65;
const C = { CON: hex('#b0a694'), CON2: hex('#8f8678'), JOINT: hex('#6d665b'), WEB: hex('#807b71'), RIB: hex('#57534c'), SOFFIT: hex('#6a665e'), PAINT: hex('#99a09b'), RUST: hex('#6e4327'), RUST2: hex('#a06a3f'), PALE: hex('#b9b7ae'), CABLE: hex('#37322e'), CLAMP: hex('#a9a59c'), GUARD: hex('#9b9c98'), POST: hex('#a79f80'), POLE: hex('#a3a7a7'), DARK: hex('#2b2927'), RED: [1, .06, .03], GLOW: [1, .9, .72], FLOOD: [.85, .93, 1] };
const PY = 102.4, STEEL0 = 14.2, STEEL1 = 568.8, EAST = 639.4, PIER = 414.3, WEBD = 9.2;
/** depth of the steel girder below the pavement: thinner over the embankment roads, which keep 4.5 m */ const depth = s => table([[500, 3.75], [512, 3.75], [534, 3.42], [569, 3.3]], s);
/** soffit of the concrete part; only a thin slab over Pils laukums, where the real bridge leaves 2.9 m */ const thin = s => s > 619;

// ---------- pylon ----------
const OUT = [[-1, 14.3], [6, 15.4], [13.5, 14.6], [24, 12.6], [30, 11.4], [38, 9.9], [50, 7.8], [62, 5.5], [67.5, 4.2], [71, 4.05], [78, 3.8], [92, 3.4], [107, 3.2]], IN = [[8, 11.2], [13, 11], [70, 1.35], [107, 1.15]], HALF = [[-1, 2.75], [13, 2.65], [40, 2.4], [70, 2.2], [107, 2.13]];
function legRing(y, side, grow = 0) { const o = table(OUT, y) + grow, i = table(IN, y) - grow, w = table(HALF, y) + grow, cs = .9, cd = .45; return [[PY - w, i], [PY + w, i], [PY + w, o - cd], [PY + w - cs, o], [PY - w + cs, o], [PY - w, o - cd]].map(([s, d]) => [s, d * side, y]); }
function pylon(F) {
  for (const side of [-1, 1]) if (F.own(PY, side * 8)) {
    const Y = [-1, 6]; for (let y = 1.5; y < 106; y += y < 5 ? 7.5 : 4) Y.push(y, y + .07); Y.push(67.5, 70, 71, 107.1); Y.sort((a, b) => a - b); // lift joints of the concrete every 4 m, and the kinks
    const rings = Y.map(y => legRing(y, side)), col = k => Y[k + 1] - Y[k] < .1 ? C.JOINT : mix(C.CON, C.CON2, .55 * dice(k, side + 3)); F.loft(rings, col, M.PLASTER, false);
    const t = legRing(107.1, side), top = [[PY - 1.7, 1.5], [PY + 1.7, 1.5], [PY + 1.7, 2.6], [PY + 1.1, 2.85], [PY - 1.1, 2.85], [PY - 1.7, 2.6]].map(([s, d]) => [s, d * side, 108.3 - (d < 2 ? .9 : 0)]); F.loft([t, top], C.CON2); // bevelled heads
    F.fence([[99.4, side * 10.9], [105.4, side * 10.9], [105.4, side * 14.75], [99.4, side * 14.75], [99.4, side * 10.9]], 0, 0, 12);
    // round plugs on the inner face, one per lift
    for (let y = 19; y < 66; y += 8) { const i = table(IN, y); F.tube([PY, (i + .1) * side, y], [PY, (i - .05) * side, y], .16, C.CON2, 7, M.PLASTER, .13); }
    // red obstruction lights
    for (const y of [74, 104.6]) { const o = table(OUT, y), w = table(HALF, y); for (const [s, d] of [[PY, o + .18], [PY - w - .18, o - 1.1], [PY + w + .18, o - 1.1]]) if (y > 100 || d > o) { F.box(s - .16, s + .16, side * d - .16, side * d + .16, y - .12, y, C.DARK, M.METAL); F.m.lathe(F.P([s, side * d, y]), [[.13, 0], [.13, .2], [.06, .3]], 7, C.RED, M.LAMP); } }
  }
  if (!F.own(PY, 0)) return;
  // the cross beam with its arched underside, and the piece between the heads
  const w = 2.05, d = 1.42; for (const [y0, y1, a] of [[69.6, 72.9, .8], [104.9, 106.2, 0]]) { const N = a ? 6 : 1, y = x => y0 + a * (1 - (x / d) ** 2) ** .5; F.quad([[PY - w, -d, y1], [PY + w, -d, y1], [PY + w, d, y1], [PY - w, d, y1]], [0, 0, 1], C.PALE); for (let k = 0; k < N; k++) { const p = -d + 2 * d * k / N, q = -d + 2 * d * (k + 1) / N; for (const e of [-1, 1]) F.quad([[PY + e * w, p, y(p)], [PY + e * w, q, y(q)], [PY + e * w, q, y1], [PY + e * w, p, y1]], [e, 0, 0], C.PALE); F.quad([[PY - w, p, y(p)], [PY + w, p, y(p)], [PY + w, q, y(q)], [PY - w, q, y(q)]], [0, 0, -1], C.CON2); } }
  // steel frame between the legs in which the cables end
  F.box(PY - 1.15, PY + 1.15, -.8, .8, 72.9, 104.9, C.DARK, M.METAL, 'yY'); for (const e of [-1, 1]) for (const q of [-.86, .86]) F.box(PY + e * 1.3 - .18, PY + e * 1.3 + .18, q - .16, q + .16, 72.9, 104.9, C.RIB, M.METAL, 'yY');
  for (const [, y, e] of [...RIVER.map(c => [0, c.y0, 1]), ...BANK.map(c => [0, c.y0, -1])]) F.box(PY + e * 1.75 - .3, PY + e * 1.75 + .3, -.62, .62, y - .2, y + .28, C.WEB, M.METAL);
  // mast, its ladder and the smaller aerial
  F.tube([PY + .5, -.1, 106], [PY + .5, -.1, 111], .11, C.POLE, 7, M.METAL, .08); F.tube([PY + .5, -.1, 111], [PY + .5, -.1, 114.2], .05, C.POLE, 5, M.METAL, .02); F.tube([PY + 1.7, 1.1, 106], [PY + 1.7, 1.1, 111], .05, C.POLE, 5, M.METAL, .02);
  for (const q of [-.32, .12]) F.tube([PY + .2, q, 106.2], [PY + .2, q, 110.6], .022, C.POLE, 4); for (let y = 106.5; y < 110.6; y += .4) F.tube([PY + .2, -.32, y], [PY + .2, .12, y], .014, C.POLE, 3);
  // floodlights: light on the concrete at night
  for (const [s, y] of [[PY + 8, 34], [PY - 8, 48], [PY + 7, 68], [PY - 7, 90]]) F.ctx.light(...F.P([s, 0, y]), .65);
}
/** the pier wall under the pylon, wider towards the water */
function pylonPier(F) {
  if (!F.own(PY, 0)) return; const T = [[-1, 6], [.3, 5.3], [1.5, 4.3], [3, 3.3], [5, 2.6], [8.1, 2.2]], N = 26, ring = y => { const w = table(T, y), e = table([[-1, 13.8], [8.1, 11.6]], y), l = []; for (let k = 0; k <= N; k++) { const d = -e + 2 * e * k / N, g = .05; if (k) l.push([w - g, d - .06]); if (k) l.push([w, d - .02]); if (k < N) l.push([w, d + .02 + .06]); } return [...l.map(([s, d]) => [PY + s, d, y]), ...l.reverse().map(([s, d]) => [PY - s, d, y])]; };
  F.loft([-1, .3, 1.5, 3, 5, 8.1].map(ring), k => k < 1 ? C.CON2 : mix(C.CON, C.CON2, .3)); for (const s of [-1.4, 1.4]) for (const d of [-9, 9]) F.box(PY + s - .4, PY + s + .4, d - .6, d + .6, 8.1, F.h(PY) - depth(PY) + .02, C.RUST, M.METAL, 'yY');
}

// ---------- cables ----------
/** river side: height on the pylon and s at the deck, both fitted to the scan */
const RIVER = Array.from({ length: 24 }, (_, i) => { const [s0, st, i0, sag] = i < 6 ? [332.6, 2.3, 0, 1.65] : i < 14 ? [276.5, 2.47, 6, .9] : i < 19 ? [220.1, 2.4, 14, .35] : [178.2, 2.4, 19, .15]; return { y0: 101.9 - 1.205 * i, s0: 104.45, s1: s0 - st * (i - i0), sag, pair: i !== 5 && i !== 13 && i !== 18 && i !== 23 }; });
const BANK = Array.from({ length: 25 }, (_, i) => ({ y0: 101.5 - 1.21 * i, s0: 100.35, s1: -17.3 + 1.17 * i, sag: .4, pair: i < 24 }));
const MID = -.15;
function cables(F, far) {
  const list = [...RIVER, ...BANK], at = (c, t) => { const y1 = F.h(c.s1) + .35; return [lerp(c.s0, c.s1, t), MID, lerp(c.y0, y1, t) - 4 * c.sag * t * (1 - t)]; };
  list.forEach((c, i) => {
    const L = hypot(c.s1 - c.s0, c.y0 - 13), e = Math.sign(c.s1 - c.s0);
    if (far) { const N = max(2, ceil(L / 60)); for (let k = 0; k < N; k++) if (F.own(at(c, (k + .5) / N)[0])) F.tube(at(c, k / N), at(c, (k + 1) / N), .17, [.07, .066, .06], 3, M.FAR); return; }
    // a bundle of parallel ropes, three wide and two high, which spread before the pylon
    const T = [0, 1.2 / L, 5 / L]; for (let k = 1, N = ceil(L / 19); k <= N; k++) T.push(max(6 / L, k / N)); const U = [[-1, -.6], [-.72, -1], [-.36, -.55], [0, -1], [.36, -.55], [.72, -1], [1, -.6], [1, .6], [.72, 1], [.36, .55], [0, 1], [-.36, .55], [-.72, 1], [-1, .6]];
    const rib = t => { const p = at(c, t), q = at(c, min(1, t + .001)), r = at(c, max(0, t - .001)), a = q[0] - r[0], b = q[2] - r[2], l = hypot(a, b), n = [-b / l, a / l], w = table([[0, .42], [5 / L, .15], [1, .14]], t), h = table([[0, .16], [5 / L, .1], [1, .1]], t); return U.map(([x, y]) => [p[0] + n[0] * y * h, p[1] + x * w, p[2] + n[1] * y * h]); };
    for (let k = 0; k + 1 < T.length; k++) { if (!F.own(at(c, (T[k] + T[k + 1]) / 2)[0])) continue; const a = rib(T[k]), b = rib(T[k + 1]); U.forEach((u, j) => { const m = (j + 1) % U.length, q = [a[j], a[m], b[m], b[j]].map(p => F.P(p)); F.m.quad(...q.reverse(), [[0, 0], [.1, 0], [.1, 5], [0, 5]], C.CABLE, M.METAL); }); }
    // clamps, and thin rods between neighbours that keep the cables from swinging
    for (const x of [9, 30, L * .55, L - 9]) { const p = at(c, x / L), q = at(c, (x + .3) / L); if (F.own(p[0])) F.tube(p, q, .2, C.CLAMP, 6, M.METAL); if (c.pair && x !== 9 && F.own(p[0])) { const f = list[i + 1], t = (p[0] - f.s0) / (f.s1 - f.s0); if (t > 0 && t < 1) F.tube(p, at(f, t), .025, C.CLAMP, 3, M.METAL); } }
    // foot: socket, two cheek plates and a sloping steel box on the central reservation
    if (F.own(c.s1)) { const h = F.h(c.s1), p = at(c, 1), q = at(c, 1 - 2.2 / L); F.tube(p, q, .24, C.RUST, 8, M.METAL, .17); const [s0, s1] = [c.s1 - .55, c.s1 + .55]; F.box(s0, s1, MID - .42, MID + .42, h - .1, s => h + (e * (s - c.s1) > 0 ? .5 : .14), C.RUST, M.METAL, 'y'); for (const d of [-.36, .3]) F.box(c.s1 - .4 - e * .5, c.s1 + .4 - e * .5, MID + d, MID + d + .06, h, s => h + (e * (s - c.s1) > 0 ? .95 : 1.15), C.RIB, M.METAL, 'y'); }
  });
}

// ---------- girder ----------
function girder(F) {
  const under = [[STEEL0, 14.2], [96.8, 14.2], [96.9, 15.7], [102.3, 17.5], [107.8, 15.8], [107.9, 14.1], [STEEL1, 14.1]], E = s => table(under, s) - .05;
  F.run(STEEL0, STEEL1, 4.62, (a, b, k) => {
    const [ha, hb] = [F.h(a), F.h(b)], [da, db] = [depth(a), depth(b)], grey = mix(C.WEB, C.RIB, .5 * dice(k, 5));
    for (const e of [-1, 1]) {
      F.quad([[a, e * WEBD, ha - .62], [b, e * WEBD, hb - .62], [b, e * E(b), hb - .62], [a, e * E(a), ha - .62]], [0, 0, -1], C.SOFFIT);
      F.quad([[a, e * WEBD, ha - da], [b, e * WEBD, hb - db], [b, e * WEBD, hb - .6], [a, e * WEBD, ha - .6]], [0, e, 0], grey);
      F.box(a, b, e > 0 ? WEBD - .05 : -WEBD - .25, e > 0 ? WEBD + .25 : -WEBD + .05, s => s === a ? ha - da - .05 : hb - db - .05, s => s === a ? ha - da + .02 : hb - db + .02, C.RIB, M.METAL, 'sS'); // lower flange
      F.box(a, b, e > 0 ? WEBD : -WEBD - .1, e > 0 ? WEBD + .1 : -WEBD, s => (s === a ? ha - da : hb - db) * .5 + (s === a ? ha : hb) * .5 - .3, s => (s === a ? ha - da : hb - db) * .5 + (s === a ? ha : hb) * .5 - .22, C.RIB, M.METAL, e > 0 ? 'sSd' : 'sSD'); // stiffener along the web
      for (const s of [lerp(a, b, .25), lerp(a, b, .75)]) { const h = F.h(s), D = depth(s), leg = abs(s - PY) < 6.5; F.box(s - .07, s + .07, e > 0 ? WEBD : -WEBD - .24, e > 0 ? WEBD + .24 : -WEBD, h - D + .02, h - .62, C.RIB, M.METAL, e > 0 ? 'dyY' : 'DyY');
        if (leg) continue; const o = E(s) - .12; for (const q of [-1, 1]) F.quad([[s + q * .05, e * WEBD, h - 1.1], [s + q * .05, e * o, h - .84], [s + q * .05, e * o, h - .6], [s + q * .05, e * WEBD, h - .6]], [q, 0, 0], C.RIB, M.METAL); F.quad([[s - .05, e * WEBD, h - 1.1], [s + .05, e * WEBD, h - 1.1], [s + .05, e * o, h - .84], [s - .05, e * o, h - .84]], [0, 0, -1], C.RIB, M.METAL);
        F.tube([s, e * (WEBD + .12), h - D + .2], [s, e * (o - .5), h - .95], .09, C.RIB, 4); }
    }
    F.quad([[a, -WEBD, ha - da], [b, -WEBD, hb - db], [b, WEBD, hb - db], [a, WEBD, ha - da]], [0, 0, -1], C.SOFFIT);
    for (const d of [-4.6, 0, 4.6]) F.box(a, b, d - .1, d + .1, s => (s === a ? ha - da : hb - db) - .06, s => (s === a ? ha - da : hb - db) + .01, C.RIB, M.METAL, 'sSY');
  });
  if (F.own(STEEL1)) { const h = F.h(STEEL1); F.quad([[STEEL1, -WEBD, h - depth(STEEL1)], [STEEL1, WEBD, h - depth(STEEL1)], [STEEL1, WEBD, h - .6], [STEEL1, -WEBD, h - .6]], [1, 0, 0], C.WEB); }
  // the concrete part on the bank: beams on cross-heads and round columns
  F.run(STEEL1, EAST, 5, (a, b) => { const y = (s, q) => F.h(s) - q, sl = thin((a + b) / 2) ? .34 : .5; F.quad([[a, -12.7, y(a, sl)], [b, -12.7, y(b, sl)], [b, 12.45, y(b, sl)], [a, 12.45, y(a, sl)]], [0, 0, -1], C.CON2); if (sl > .4) for (let d = -11.4; d < 12; d += 2.85) F.box(a, b, d - .24, d + .24, s => y(s, 1.2), s => y(s, .5), C.CON, M.PLASTER, 'sSY'); });
  for (const s of [569.9, 586, 603, 618.6]) if (F.own(s)) { const t = s > 610, h = F.h(s), y1 = h - (t ? .34 : 1.2), y0 = y1 - (t ? .7 : .9); if (t) for (let d = -11.4; d < 12; d += 2.85) F.box(s - .75, s - .7, d - .24, d + .24, h - 1.2, h - .5, C.CON); F.box(s - .65, s + .65, -12.2, 12, y0, y1, C.CON); for (const d of [-9.2, -3.1, 3.1, 9.2]) { const g = F.low(s, d); F.m.lathe(F.P([s, d, 0]), [[.48, g - .4], [.48, y0]], 14, C.CON, M.PLASTER); F.ctx.post(...F.A.at(s, d), .5, 0, 2, g); } }
  // abutments: a wall across, and closed below the deck behind it
  for (const [s, e, d0, d1] of [[STEEL0, 1, -14.4, 14.15], [EAST, -1, -12.75, 12.45]]) { if (!F.own(s)) continue; const h = F.h(s), N = 6; for (let k = 0; k < N; k++) { const p = lerp(d0, d1, k / N), q = lerp(d0, d1, (k + 1) / N); F.quad([[s, p, F.low(s, p) - 1], [s, q, F.low(s, q) - 1], [s, q, h - .3], [s, p, h - .3]], [e, 0, 0], C.CON); } F.fence([[s, d0], [s, d1]], 0, 2); if (e > 0) for (const d of [-9, -3, 3, 9]) F.box(s, s + .9, d - .7, d + .7, F.low(s + .5, d) - .5, h - depth(s) - .08, C.CON2, M.PLASTER, 's'); }
}

// ---------- piers ----------
/** two pillars side by side that get narrower downwards on their outer side; boards of the shuttering show as shallow grooves */
function flared(F, at, thick, y0, y1, out0, out1, bearing) {
  if (!F.own(at(0))) return; const g = .035;
  for (const e of [-1, 1]) { const ring = y => { const t = (y - y0) / (y1 - y0), o = lerp(out0, out1, t), w = thick * lerp(.56, .5, t), N = 12, l = []; for (let k = 0; k <= N; k++) { const d = .8 + (o - .8) * k / N; if (k && k < N) { l.push([w, d - .05]); l.push([w - g, d]); } else l.push([w, d]); } return [...l.map(([s, d]) => [at(e * d) + s, e * d, y]), ...l.reverse().map(([s, d]) => [at(e * d) - s, e * d, y])]; }; F.loft([y0, lerp(y0, y1, .5), y1].map(ring), mix(C.CON, C.CON2, .35)); for (const d of [2, out1 - 1.2]) F.box(at(e * d) - .45, at(e * d) + .45, e * d - .55, e * d + .55, y1, bearing, C.RUST, M.METAL, 'yY'); }
  F.box(at(0) - thick * .3, at(0) + thick * .3, -.85, .85, y1 - 1.3, y1 - .5, C.CON2, M.PLASTER, 'dD');
}
function piers(F) {
  flared(F, () => PIER, 2.6, -1, F.h(PIER) - 4.05, 7.3, 9.4, F.h(PIER) - depth(PIER) + .02);
  // between the carriageway of the embankment and its car park, which run at a slant
  const at = d => 535.1 - .1 * d, h = F.h(535); flared(F, at, 1.5, 2.4, h - 3.75, 7.4, 9, h - depth(535) + .02); for (const e of [-1, 1]) F.fence([[at(e * .8) - .8, e * .8], [at(e * 8) - .8, e * 8], [at(e * 8) + .8, e * 8], [at(e * .8) + .8, e * .8], [at(e * .8) - .8, e * .8]], 0, 2);
  // the wall that also carries the stairs
  if (F.own(501)) { const y0 = F.low(501, 8) - .5, y1 = F.h(501) - 4.05, N = 18, ring = y => { const l = [], w = 1.05; for (let k = 0; k <= N; k++) { const d = -11.4 + 22.8 * k / N; if (k && k < N) { l.push([w, d - .06], [w - .05, d]); } else l.push([w, d]); } return [...l.map(([s, d]) => [500.9 + s, d, y]), ...l.reverse().map(([s, d]) => [500.9 - s, d, y])]; }; F.loft([y0, y1].map(ring), C.CON); F.fence([[499.8, -11.4], [502, -11.4], [502, 11.4], [499.8, 11.4], [499.8, -11.4]], 0, 2); for (const d of [-9, -3, 3, 9]) F.box(500.5, 501.3, d - .55, d + .55, y1, F.h(501) - 3.73, C.RUST, M.METAL, 'yY'); }
}

// ---------- stairs to the embankment ----------
/** three flights on each side: up towards the bridge, back outwards beside it, and in again above the first */
const LANE = [[499.8, 502.4], [496.9, 499.5]];
function stairs(F, e) {
  if (!F.own(500, e * 20)) return; const g = F.low(500.5, e * 28), H = F.h(501), R = H - g, y1 = g + R * .4, y2 = g + R * .66, D = [30, 17.6, 15, 25.2, 27.7], T = .16, wall = [mix(C.CON, C.CON2, .4), M.PLASTER], [a, b] = LANE;
  const slope = (d0, d1, h0, h1) => (s, d) => lerp(h0, h1, (abs(d) - d0) / (d1 - d0)), span = (l, d0, d1, lo, hi, c = wall, skip = '') => { const [p, q] = [e * d0, e * d1].sort((x, y) => x - y); F.box(l[0], l[1], p, q, lo, hi, c[0], c[1], skip); };
  const flight = (l, d0, d1, h0, h1, base) => { const n = round((h1 - h0) / .155), x = k => e * lerp(d0, d1, k / n), y = k => lerp(h0, h1, k / n), up = Math.sign(d1 - d0) * e; for (let k = 0; k < n; k++) { F.quad([[l[0], x(k), y(k)], [l[1], x(k), y(k)], [l[1], x(k), y(k + 1)], [l[0], x(k), y(k + 1)]], [0, -up, 0], C.CON2, M.GRANITE); F.quad([[l[0], x(k), y(k + 1)], [l[1], x(k), y(k + 1)], [l[1], x(k + 1), y(k + 1)], [l[0], x(k + 1), y(k + 1)]], [0, 0, 1], C.PALE, M.GRANITE); }
    const [p, q, hp, hq] = d0 < d1 ? [d0, d1, h0, h1] : [d1, d0, h1, h0], f = slope(p, q, hp, hq); if (!base) span(l, p, q, (s, d) => f(s, d) - .35, f, wall, 'Y');
    for (const w of [[l[0] - T, l[0]], [l[1], l[1] + T]]) span(w, p, q, base ? () => base : (s, d) => f(s, d) - .35, (s, d) => f(s, d) + 1.05); };
  flight(a, D[0], D[1], g, y1, g - .4); flight(b, D[1], D[3], y1, y2); flight(a, D[3], 15.6, y2, H);
  // landings with their solid parapets, on fluted pillars
  const W = [b[0] - T, a[1] + T]; span(W, D[2], D[1], y1 - .3, y1); span(W, D[3], D[4], y2 - .3, y2); span([a[0] - T, a[1] + T], 13.95, 15.6, H - .4, H - .005);
  for (const [d0, d1, y, o] of [[D[2], D[1], y1, D[2]], [D[3], D[4], y2, D[4] - T]]) { span(W, o, o + T, y, y + 1.05); for (const w of [[W[0], W[0] + T], [W[1] - T, W[1]]]) span(w, d0, d1, y, y + 1.05); } for (const w of [[a[0] - T, a[0]], [a[1], a[1] + T]]) span(w, 14.3, 15.6, H, H + 1.05);
  span([a[1] + .16, a[1] + .56], 15.4, 17.2, g - .4, y1 - .3); span([b[0] + .3, a[1] - 1.4], 26.1, 26.9, g - .4, y2 - .3); span([b[0] + .4, b[1] - .4], 16, 16.7, g - .4, y1 - .3);
  F.fence([[b[0], e * 15], [b[0], e * 27.7], [a[0] - .1, e * 27.7], [a[0] - .1, e * 30], [a[1] + .2, e * 30], [a[1] + .2, e * 15], [b[0], e * 15]], 0, 0, g); F.fence([[a[0] - .3, e * 14.9], [a[1] + .3, e * 14.9]], 0, 1);
}

// ---------- edges and railings ----------
function edges(F) {
  const r = F.ctx.rings[0]; let turn = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; turn += p[0] * q[1] - q[0] * p[1]; }); const out = Math.sign(turn);
  r.forEach((p, i) => {
    const q = r[(i + 1) % r.length], L = hypot(q[0] - p[0], q[1] - p[1]); if (L < .05) return; const n = [(q[1] - p[1]) / L * out, -(q[0] - p[0]) / L * out], G = new Edge(F, p, q, n), mid = (G.a[0] + G.b[0]) / 2, side = Math.sign(G.a[1] + G.b[1]), across = abs(G.a[0] - G.b[0]) < 1 && L > 0 && abs(G.a[1] - G.b[1]) > .5;
    if (across && (mid < 1 || mid > 660)) { const k = max(1, round(L / 3)); for (let j = 0; j < k; j++) { const t0 = L * j / k, t1 = L * (j + 1) / k; if (G.own((t0 + t1) / 2)) { const y = F.ctx.low(...[0, 1].map(v => p[v] + G.u[v] * (t0 + t1) / 2 - n[v])) - 1 - G.h(0); if (y < -1) G.sweep(t0, t1, [[-.02, -.05], [-.02, y]], C.CON, M.PLASTER, true); } } return; }
    const steel = mid < STEEL1, k = max(1, round(L / 4.6));
    for (let j = 0; j < k; j++) { const t0 = L * j / k, t1 = L * (j + 1) / k, tm = (t0 + t1) / 2, s = G.s(tm); if (!G.own(tm)) continue; const worn = wave(s / 9, side + 2), id = round(s * 3);
      if (steel) { // steel edge: a rusty box on a plate
        const rust = mix(C.RUST2, C.PALE, .55 * dice(id, 7)), low = mix(C.RUST2, C.RUST, worn); G.sweep(t0, t1, [[-.34, -.12], [-.34, .03], [.09, .015], [.09, -.23], [.02, -.24]], rust, M.PLASTER, true); G.sweep(t0, t1, [[.02, -.24], [.02, -.86], [-.08, -.86], [-.08, -.6]], low, M.PLASTER, true); G.block(t0 - .012, t0 + .012, .02, .105, -.86, .02, C.RUST, M.METAL);
      } else G.sweep(t0, t1, [[-.4, -.12], [-.4, .1], [.12, .08], [.12, -.3], [.05, -.34], [.05, thin(s) ? -.34 : -.62], [-.3, thin(s) ? -.34 : -.62]], mix(C.CON, C.CON2, worn), M.PLASTER, true);
      if (s < STEEL0 || s > EAST) { const y = min(...[t0, tm, t1].map(t => F.ctx.low(p[0] + G.u[0] * t + n[0] * .6, p[1] + G.u[1] * t + n[1] * .6))) - .8 - G.h(tm); if (y < -.7) G.sweep(t0, t1, [[0, -.3], [0, y]], C.CON, M.PLASTER, true); }
    }
    // the railing, in panels; open where the stairs arrive
    const gap = LANE[0], tg = gap.map(s => (s - G.a[0]) / ((G.b[0] - G.a[0]) || 1) * L).sort((x, y) => x - y), parts = !across && mid > 480 && mid < STEEL1 ? [[0, min(L, max(0, tg[0]))], [min(L, max(0, tg[1])), L]] : [[0, L]];
    for (const [x, y] of parts) if (y - x > .1) railing(G, x, y, steel, side);
  });
  // where paths meet the edge on the map there is no way off the real bridge, except by the stairs
  for (const e of [-1, 1]) { F.fence([[502.6, e * 14.1], [510, e * 14.1]], 1, 1); for (const l of [[[96.2, 14.1], [96.9, 15.6], [99, 16.3]], [[106, 16.3], [107.8, 15.6], [108.5, 14.1]]]) F.fence(l.map(([s, d]) => [s, d * e]), 1, 1); }
}
/** flat bars 85 mm wide every 0.13 m under a broad steel handrail, 1.08 m high; painted grey and more or less rusty */
function railing(G, x, y, steel, side) {
  const n = max(1, round((y - x) / 4.6)), o = steel ? -.17 : -.15; for (let j = 0; j < n; j++) { const t0 = lerp(x, y, j / n), t1 = lerp(x, y, (j + 1) / n), tm = (t0 + t1) / 2; if (!G.own(tm)) continue; const s = G.s(tm), base = steel ? .03 : .1, m = max(2, round((t1 - t0) / .13)), id = round(s * 3);
    const paint = mix(C.PAINT, C.RUST, .12 + .25 * wave(s / 6, side + 9)); G.sweep(t0, t1, [[o + .085, 1], [o + .085, 1.055], [o + .05, 1.085], [o - .05, 1.085], [o - .085, 1.055], [o - .085, 1]].reverse(), mix(C.PALE, C.RUST2, .25 * dice(id, 1)));
    G.block(t0, t1, o - .025, o + .02, .1, .145, mix(C.PAINT, C.RUST, .7), M.METAL, false, true);
    for (let i = 1; i < m; i++) { const t = lerp(t0, t1, i / m), u = G.s(t), w = max(0, wave(u / 3.1, side + 5) * 1.5 - .55) + .3 * dice(round(u * 20), 3); G.slat(t, steel ? .085 : .05, o + .02, .042, base + .01, 1.005, mix(C.PAINT, C.RUST, min(1, w + .25)), mix(C.PAINT, C.RUST, min(1, w * .8))); }
    for (const [t, w] of [[t0, j === 0], [t1, j === n - 1]]) if (w) G.block(t - .006, t + .006, o - .083, o + .083, 1.001, 1.07, C.RUST, M.METAL); // closed ends of the handrail
    // posts with foot plates
    for (const t of j === n - 1 ? [t0 + .04, t1 - .04] : [t0 + .04]) { G.block(t - .04, t + .04, o - .045, o + .03, base, 1.005, mix(C.PAINT, C.RUST, .55), M.METAL); G.block(t - .1, t + .1, o - .1, o + .09, base, base + .025, C.RUST, M.METAL); }
    // rusty angle irons outside, only on the northern edge and not all of them left
    if (steel && side < 0 && dice(id, 4) > .15) G.block(tm - .035, tm + .035, .09, .15, -.62, .55 + .35 * dice(id, 6), C.RUST, M.METAL);
  }
}

// ---------- on the deck ----------
function deck(F) {
  const clear = d => s => F.ctx.onRoad(...F.A.at(s, d)) <= .1; // never on a carriageway
  // central reservation and kerbs
  // (on the last 97 m the deck and the reservation are narrower)
  const steel = { col: C.GUARD, post: C.POST }; for (const e of [-1, 1]) for (const [a, b, m0, m1, k] of [[-29, 566, 1.4, 2, 10.35], [566, 640, .8, 566, 9.5]]) { guardRail(F, e * m0, a, b, e, { ...steel, free: clear(e * (m0 + .12)) }); guardRail(F, e * k, m1, b === 640 ? 662 : b, -e, { ...steel, gap: 2.35, free: clear(e * (k - .12)) }); }
  // lamps, which also carry the trolleybus wires
  const S = Array.from({ length: 26 }, (_, k) => 15.8 + 24.93 * k), wireY = 5.75, W = [5.2, 5.8];
  for (const e of [-1, 1]) S.forEach((s, k) => { const D = (d, y) => [s, e * d, h + y], h = F.floor(s, e * 11); if (F.own(s, e * 11)) {
      const g = C.POLE; F.box(s - .22, s + .22, e * 11 - .22, e * 11 + .22, h - .05, h + .04, C.RIB, M.METAL, 'y'); F.m.lathe(F.P(D(11, 0)), [[.15, .02], [.15, 1.6], [.125, 1.7], [.115, 5], [.09, 5.1], [.08, 8.2]], 10, g, M.METAL); F.ctx.post(...F.A.at(s, e * 11), .17, 0, 1, h);
      const arc = [[11, 8.2], [10.93, 8.75], [10.65, 9.12], [10.2, 9.3], [9.7, 9.38]]; for (let i = 0; i < 4; i++) F.tube(D(...arc[i]), D(...arc[i + 1]), .05, g, 6, M.METAL, .045);
      const [p, q] = [e * 9.75, e * 8.95].sort((a, b) => a - b), y = d => h + 9.36 + (9.75 - abs(d)) * .13; F.box(s - .15, s + .15, p, q, (_, d) => y(d), (_, d) => y(d) + .09, C.RIB, M.METAL, 'y'); F.quad([[s - .15, p, y(p)], [s + .15, p, y(p)], [s + .15, q, y(q)], [s - .15, q, y(q)]], [0, 0, -1], C.GLOW, M.LAMP); F.ctx.light(...F.P(D(9.3, 9.2)), 1);
      F.tube(D(11, 6.2), D(4.6, 6.45), .035, C.RIB, 5); F.tube(D(11, 7.6), D(6.4, 6.42), .012, C.DARK, 3); for (const w of W) F.tube(D(w, wireY), D(w, 6.42), .02, C.DARK, 3);
      if ([2, 5, 6].includes(k)) { const u = Math.sign(PY - s); F.tube(D(11, 7), D(11.35, 7.05), .04, C.RIB, 5); F.m.tube(F.P([s, e * 11.4, h + 6.95]), F.P([s + u * .32, e * 11.3, h + 7.25]), .13, .24, 9, C.CLAMP, M.METAL); F.m.tube(F.P([s + u * .315, e * 11.3, h + 7.245]), F.P([s + u * .34, e * 11.29, h + 7.27]), .245, .02, 9, C.FLOOD, M.LAMP); } } // floodlight on the pylon
    const s1 = S[k + 1] ?? END; if (F.own((s + s1) / 2, e * 5)) { const h1 = F.floor(s1, e * 11); for (const w of W) F.tube([s, e * w, h + wireY], [s1, e * w, h1 + wireY], .011, C.DARK, 3); } });
  // expansion joints: two steel edges with a dark gap
  for (const s of [STEEL0, STEEL1, EAST]) { const w = s === STEEL1 ? 12.3 : s > 600 ? 12.2 : 13.6; for (let d = -w; d < w - .5; d += 1.02) if (F.own(s, d)) { const y = (a, b) => F.floor(a, b) + .014, z = min(w, d + 1); if (F.ctx.onRoad(...F.A.at(s, d)) > 0 !== F.ctx.onRoad(...F.A.at(s, z)) > 0) continue; for (const [a, b, c] of [[-.2, -.06, C.RUST], [-.06, .06, C.DARK], [.06, .2, C.RUST]]) F.quad([[s + a, d, y(s + a, d)], [s + b, d, y(s + b, d)], [s + b, z, y(s + b, z)], [s + a, z, y(s + a, z)]], [0, 0, 1], c, M.METAL); } }
}

/** seen from more than half a kilometre: the shapes that make the skyline */
function distant(F) {
  const con = [.33, .31, .275], web = [.17, .165, .15]; for (const e of [-1, 1]) if (F.own(PY, e * 8)) F.loft([0, 13.5, 38, 67.5, 78, 107.6].map(y => { const [a, b, c, , , f] = legRing(y, e); return [a, b, [c[0], table(OUT, y) * e, y], [f[0], table(OUT, y) * e, y]]; }), con, M.FAR);
  if (F.own(PY)) { F.box(PY - 1.2, PY + 1.2, -1.3, 1.3, 70, 105.6, [.12, .115, .105], M.FAR); F.box(PY - 3.6, PY + 3.6, -15, 15, -.5, 8.2, con, M.FAR); F.tube([PY + .5, 0, 105], [PY + .5, 0, 114], .16, web, 3, M.FAR); }
  for (const [s, w, t, y] of [[PIER, 8.6, 1.3, 0], [535.1, 8.2, .8, 2.4], [501, 11.4, 1, 2.2]]) if (F.own(s)) F.box(s - t, s + t, -w, w, y - .5, F.h(s) - 3.6, con, M.FAR); for (const s of [569.9, 586, 603, 618.6]) if (F.own(s)) F.box(s - .5, s + .5, -9.6, 9.6, 3.6, F.h(s) - 2.3, con, M.FAR);
  for (const [a, b] of [[1, STEEL0], [EAST, EAST + 13], [EAST + 13, END]]) if (F.own((a + b) / 2)) F.box(a, b, -12.7, 12.4, 2.5, F.h(b) - 2.3, con, M.FAR);
  F.run(STEEL0, STEEL1, 16, (a, b) => F.box(a, b, -WEBD, WEBD, s => F.h(s) - depth(s), s => F.h(s) - 2.35, web, M.FAR, 'sSY'));
}

const frame = ctx => new Frame(ctx, A, [-12.9, -12, 12, 12.9]);
export default {
  soffit: false, sides: false, rails: false, lamps: false,
  build(ctx) { const F = frame(ctx); pylon(F); pylonPier(F); cables(F); girder(F); piers(F); stairs(F, -1); stairs(F, 1); edges(F); deck(F); },
  far(ctx) { const F = frame(ctx).to(ctx.far); distant(F); cables(F, true); },
};
