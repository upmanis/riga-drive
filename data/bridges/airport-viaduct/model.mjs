// The Rail Baltica viaduct north of the airport station: girders of weathering steel on concrete piers and a bare concrete deck, without ballast, tracks or
// wires.
// It is newer than the laser scan of 2016, so no height here is measured. From the map: the outline (w1563538491) and the places of the piers, which show as
// pairs of corners in it.
// From the news of the builders (Eiropas Dzelzceļa līnijas, March 2026; Latvijas Sabiedriskie mediji, July 2025): tracks 13 m above the ground at the station;
// girders 3 m high and 20 m long,
// 147 of them, the last set on these 500 m in March 2026. By eye from open photographs of that month (data/photo-credits.json): rusty webs with upright ribs,
// a bolted joint in the middle of each
// span, a bundle of ribs over each pier, square crossheads on columns that widen upwards, one or two of them. The photographs show the formwork for the deck
// being set, not the deck: that it has been cast since is inferred.
// Guesses: number of girders side by side (from their total length), sizes of the columns, and that it runs level. Left out: scaffolds, and the platforms that
// the map already continues on to it.
import { M, hex, mul } from '../../../tools/geom.mjs';
const CORTEN = hex('#6b4030');
const RUSTY = hex('#573225');
const CONCRETE = hex('#b3b1ab');
const DARK = hex('#8d8b86');
/** metres above sea level: underside and top of the girders, top of the deck */
const LOW = 18.6;
const HIGH = 21.6;
const DECK = 21.95;
const FOOT = 7.5;
// The decks, from north to south: [z, west edge, east edge] at each pier, middle of the pair of corners in the outline
const JOINT = [
  [2651, -7858.8, -7846.5], [2682.5, -7860.7, -7848.2], [2721.6, -7863.3, -7850.4], [2753, -7864.7, -7852.7],
  [2784.5, -7866, -7853.8], [2824.4, -7872.5, -7854.9], [2855.8, -7876.9, -7856.7],
];
const WEST = [
  [2855.8, -7876.9, -7871.4], [2886.4, -7880.7, -7875.1], [2926.4, -7885.9, -7880.4], [2957, -7890, -7884.6], [2989.5, -7892.5, -7886.9],
    [3029.5, -7895.6, -7889.5],
  [3060.8, -7897.6, -7891.7], [3092.7, -7899.9, -7893.9], [3125.4, -7902.7, -7896.2], [3162.6, -7905.4, -7898.8],
];
const EAST = [
  [2855.8, -7870.3, -7856.7], [2887.2, -7871.7, -7857.9], [2927.6, -7873.7, -7859.8], [2957.4, -7875.4, -7862.9], [2989.5, -7877.5, -7865.7],
    [3029.5, -7880.2, -7868.7],
  [3060.8, -7882.6, -7871], [3092.7, -7884.8, -7873.3], [3125.4, -7886.9, -7875.7], [3163.8, -7889.3, -7878.3],
];
const PARTS = [[JOINT, 4], [WEST, 2], [EAST, 4]];
const mix = (a, b, t) => a + (b - a) * t;
/** A block over four corners [x, z], clockwise seen from above, from y0 to y1. sides: which of its edges get a wall */
function block(m, r, y0, y1, col, mat, { top = true, bottom = true, sides = [0, 1, 2, 3] } = {}) {
  for (const i of sides) {
    const p = r[i];
    const q = r[(i + 1) % 4];
    const l = Math.hypot(p[0] - q[0], p[1] - q[1]);
    m.quad([q[0], y0, q[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], [[0, y0], [l, y0], [l, y1], [0, y1]], col, mat);
  }
  const uv = r.map(p => [p[0], p[1]]);
  const flip = l => [l[3], l[2], l[1], l[0]];
  if (top) m.quad(...flip(r.map(p => [p[0], y1, p[1]])), flip(uv), col, mat);
  if (bottom) m.quad(...r.map(p => [p[0], y0, p[1]]), uv, col, mat);
}
/** the strip of a span between two shares of its width */
const strip = (a, b, f0, f1, out0 = 0, out1 = 0) => [
  [mix(a[1], a[2], f0) + out0, a[0]], [mix(a[1], a[2], f1) + out1, a[0]], [mix(b[1], b[2], f1) + out1, b[0]], [mix(b[1], b[2], f0) + out0, b[0]],
];
/** the same span, cut to the part from t0 to t1 of its length */
const cut = (a, b, t0, t1) => [t0, t1].map(t => a.map((v, i) => mix(v, b[i], t)));
/** share of the width at which girder k of n stands: the deck reaches 1.2 to 1.5 m beyond the outer ones */
const place = (k, n) => (n === 2 ? .2 : .12) + k * (n === 2 ? .6 : .76 / (n - 1));
/** the girders of one span with their ribs, joints and bracing */
function span(m, a, b, n) {
  const long = b[0] - a[0];
  // the deck, thinner at its edges, with a low kerb on both sides
  block(m, strip(a, b, 0, 1), HIGH + .1, DECK, CONCRETE, M.PLASTER);
  block(m, strip(a, b, .08, .92), HIGH, HIGH + .1, DARK, M.PLASTER, { top: false, sides: [1, 3] });
  for (const [f, o0, o1] of [[0, 0, .3], [1, -.3, 0]]) block(m, strip(a, b, f, f, o0, o1), DECK, DECK + .3, CONCRETE, M.PLASTER, { bottom: false });
  for (let k = 0; k < n; k++) {
    const f = place(k, n);
    const at = (d0, d1) => strip(a, b, f, f, d0, d1);
    const outer = k === 0 || k === n - 1;
    block(m, at(-.02, .02), LOW + .06, HIGH - .04, CORTEN, M.METAL, { top: false, bottom: false, sides: [1, 3] });
    block(m, at(-.42, .42), LOW, LOW + .06, RUSTY, M.METAL, { sides: [1, 3] });
    block(m, at(-.3, .3), HIGH - .05, HIGH, RUSTY, M.METAL, { sides: [1, 3] });
    // upright ribs, several of them over the piers, and the bolted joint of two girders of 20 m
    if (outer) {
      const c = Math.round(long / 4);
      const side = k === 0 ? [-.24, -.02] : [.02, .24];
      const ribs = [...Array.from({ length: c - 1 }, (_, j) => (j + 1) / c), ...[.25, .8, 1.35].flatMap(d => [d / long, 1 - d / long])];
      for (const t of ribs) {
        const [p, q] = cut(a, b, t - .025 / long, t + .025 / long);
        block(m, strip(p, q, f, f, ...side), LOW + .06, HIGH - .05, RUSTY, M.METAL, { top: false, bottom: false });
      }
      const [p, q] = cut(a, b, .5 - .45 / long, .5 + .45 / long);
      block(m, strip(p, q, f, f, k === 0 ? -.05 : .02, k === 0 ? -.02 : .05), LOW + .25, HIGH - .25, mul(RUSTY, .8), M.METAL, { top: false, bottom: false });
      // where the wet has run down from the top, the rust is lighter
      for (let j = 0; j < c; j++) {
        const [g, h] = cut(a, b, (j + .2) / c, (j + .8) / c);
        block(m, strip(g, h, f, f, k === 0 ? -.024 : .02, k === 0 ? -.02 : .024), LOW + .5 + (j * 37 % 5) * .25, HIGH - .06, mul(CORTEN, 1.12),
          M.METAL, { top: false, bottom: false, sides: [1, 3] });
      }
    }
  }
  // crosswise frames between the girders
  const frames = Math.max(2, Math.round(long / 8));
  for (let j = 1; j < frames; j++) {
    const [p, q] = cut(a, b, j / frames - .1 / long, j / frames + .1 / long);
    block(m, strip(p, q, .13, .87), HIGH - 1.1, HIGH - .7, RUSTY, M.METAL, { sides: [0, 2] });
    block(m, strip(p, q, .13, .87), LOW + .3, LOW + .5, RUSTY, M.METAL, { sides: [0, 2] });
  }
}
/** Corners of a column at a height: half its width across the deck and along it, corners cut off */
const column = (x, z, a, b) => {
  const c = .3;
  return [[x - a + c, z - b], [x + a - c, z - b], [x + a, z - b + c], [x + a, z + b - c], [x + a - c, z + b], [x - a + c, z + b], [x - a, z + b - c],
    [x - a, z - b + c]];
};
/** height below the crosshead, half width across the deck and along it */
const FLARE = [[0, 1.95, 1.3], [.9, 1.8, 1.22], [2, 1.45, 1.1], [3.2, 1.15, 1], [4.6, 1.1, .95], [30, 1.1, .95]];
function flare(m, x, z, y0, y1, col, mat, prof = FLARE) {
  for (let k = 0; k + 1 < prof.length; k++) {
    const [p, q] = [prof[k], prof[k + 1]];
    const [hi, lo] = [y1 - p[0], Math.max(y0, y1 - q[0])];
    const [r, s] = [column(x, z, p[1], p[2]), column(x, z, q[1], q[2])];
    r.forEach((c, i) => {
      const j = (i + 1) % 8;
      const l = Math.hypot(r[j][0] - c[0], r[j][1] - c[1]);
      m.quad([s[j][0], lo, s[j][1]], [s[i][0], lo, s[i][1]], [c[0], hi, c[1]], [r[j][0], hi, r[j][1]], [[0, lo], [l, lo], [l, hi], [0, hi]], col, mat);
    });
  }
}
/** Crosshead on columns that widen upwards. x0, x1: edges of the deck */
function pier(ctx, z, x0, x1) {
  const m = ctx.mesh;
  const w = x1 - x0;
  const mid = (x0 + x1) / 2;
  const ring = (d, e) => [[x0 - d, z - e], [x1 + d, z - e], [x1 + d, z + e], [x0 - d, z + e]];
  block(m, ring(-.6, 1.5), LOW - 2.1, LOW - .25, CONCRETE, M.PLASTER);
  const n = w > 9 ? 2 : 1;
  for (let k = 0; k < n; k++) {
    const x = n === 1 ? mid : mid + (k ? 1 : -1) * w * .27;
    const y = ctx.low(x, z);
    flare(m, x, z, Math.min(FOOT, y - .5), LOW - 2.1, CONCRETE, M.PLASTER);
    ctx.post(x, z, 1.05, 0);
  }
}
/** bearings between the crosshead and the girders that end here */
function bearings(m, p, n) {
  for (let k = 0; k < n; k++) for (const s of [-.62, .62]) {
    const x = mix(p[1], p[2], place(k, n));
    m.box([x - .3, LOW - .25, p[0] + s - .25], [.6, .25, .5], DARK, M.METAL, undefined, 'xXzZ');
  }
}
export default {
  sides: false,
  soffit: false,
  rails: false,
  lamps: false,
  slab: false,
  build(ctx) {
    for (const [line, n] of PARTS) for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]];
      // the girders stop a hand short of each other over the pier
      if (ctx.own([(a[1] + a[2]) / 2, (a[0] + b[0]) / 2])) span(ctx.mesh, ...cut(a, b, .15 / (b[0] - a[0]), 1 - .15 / (b[0] - a[0])), n);
    }
    for (const [line, n] of PARTS) for (const [i, p] of line.entries()) {
      // where one deck becomes two, one crosshead carries all; the last pier belongs to the station
      if (i === 0 && line !== JOINT || i === line.length - 1 && line !== JOINT) continue;
      if (!ctx.own([(p[1] + p[2]) / 2, p[0]])) continue;
      pier(ctx, p[0], p[1], p[2]);
      bearings(ctx.mesh, p, n);
    }
  },
  far(ctx) {
    const { far } = ctx;
    for (const [line] of PARTS) for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]];
      if (!ctx.own([(a[1] + a[2]) / 2, (a[0] + b[0]) / 2])) continue;
      block(far, strip(a, b, 0, 1), HIGH, DECK + .3, CONCRETE, M.FAR, { sides: [1, 3] });
      block(far, strip(a, b, .13, .87), LOW, HIGH, RUSTY, M.FAR, { top: false, sides: [1, 3] });
    }
    for (const [line] of PARTS) for (const p of line) {
      const x = (p[1] + p[2]) / 2;
      const w = (p[2] - p[1]) / 2 - .6;
      if (!ctx.own([x, p[0]])) continue;
      block(far, [[x - w, p[0] - 1.5], [x + w, p[0] - 1.5], [x + w, p[0] + 1.5], [x - w, p[0] + 1.5]], LOW - 2.1, LOW - .25, CONCRETE, M.FAR);
      block(far, [[x - 1, p[0] - 1], [x + 1, p[0] - 1], [x + 1, p[0] + 1], [x - 1, p[0] + 1]], FOOT, LOW - 2.1, CONCRETE, M.FAR, { top: false, bottom: false });
    }
  },
};
