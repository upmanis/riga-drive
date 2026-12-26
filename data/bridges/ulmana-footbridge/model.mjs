// Footbridge over Kārļa Ulmaņa gatve near Zolitūdes iela, with ramps that fold back beside each other at both ends.
// Measured in the laser scan, every 3 m: the height along the whole walk (`heights` in data/bridges.json), which rises to 20.2 m over the road, 7.4 m above it;
// the width of 3 m between the railings and their height of 1.45 m.
// Guesses, as no open picture shows it: steel girders under the span and concrete ones under the ramps, the columns, the bars of the railing, the colour.
import { M } from '../../../tools/geom.mjs';
import { face } from '../canal-kit.mjs';

const LONG = 134807802;
const SOUTH = 296643027;
const ROADS = [
  [74152855, 3.8],
  [23146547, 3.8],
  [7000000000084, 5.8],
  [7000000000085, 5.8],
];
const HALF = 1.65;
const DECK = 0.22;
const STEEL = [0.2, 0.25, 0.27];
const CONCRETE = [0.4, 0.39, 0.36];
const RAIL = [0.17, 0.2, 0.21];

/** the straight runs: [corner, corner, metres along the way at the first, heights of the way, is it the span over the road] */
function parts(ctx) {
  const out = [];
  for (const id of [LONG, SOUTH]) {
    const l = ctx.way(id);
    let s = 0;
    for (let i = 0; i + 1 < l.length; i++) {
      const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]);
      if (L > 0.6) out.push({ a: l[i], b: l[i + 1], L, s, H: ctx.spec.heights[id], span: L > 70 });
      s += L;
    }
  }
  return out;
}
const level = (H, s) => {
  let k = 0;
  while (k + 2 < H.length && H[k + 1][0] < s) k++;
  const [p, q] = [H[k], H[k + 1]];
  return p[1] + ((q[1] - p[1]) * Math.min(q[0] - p[0], Math.max(0, s - p[0]))) / (q[0] - p[0]);
};
const distance = (l, p) => {
  let best = 1e9;
  for (let i = 0; i + 1 < l.length; i++) {
    const [a, b] = [l[i], l[i + 1]];
    const u = [b[0] - a[0], b[1] - a[1]];
    const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2 || 1)));
    best = Math.min(best, Math.hypot(a[0] + u[0] * t - p[0], a[1] + u[1] * t - p[1]));
  }
  return best;
};

function build(ctx, far) {
  const m = far ? ctx.far : ctx.mesh;
  const all = parts(ctx);
  const roads = ROADS.map(([id, w]) => [ctx.way(id), w]);
  for (const r of all) {
    const u = [(r.b[0] - r.a[0]) / r.L, (r.b[1] - r.a[1]) / r.L];
    const v = [-u[1], u[0]];
    const y = s => level(r.H, r.s + s) + 0.12;
    const P = (s, d, h) => [r.a[0] + u[0] * s + v[0] * d, y(Math.min(r.L, Math.max(0, s))) + h, r.a[1] + u[1] * s + v[1] * d];
    const flat = (s, d) => [P(s, d, 0)[0], P(s, d, 0)[2]];
    /** another ramp at nearly the same height joins here: no side and no railing */
    const joined = (s, d) => {
      const p = flat(s, d);
      return all.some(o => {
        if (o === r) return false;
        const w = [(o.b[0] - o.a[0]) / o.L, (o.b[1] - o.a[1]) / o.L];
        const t = (p[0] - o.a[0]) * w[0] + (p[1] - o.a[1]) * w[1];
        const e = Math.abs((p[1] - o.a[1]) * w[0] - (p[0] - o.a[0]) * w[1]);
        return t > -HALF && t < o.L + HALF && e < HALF - 0.05 && Math.abs(level(o.H, o.s + t) + 0.12 - y(s)) < 0.9;
      });
    };
    const deep = r.span ? 0.95 : 0.55;
    const col = r.span ? STEEL : CONCRETE;
    const mat = far ? M.FAR : r.span ? M.METAL : M.PLASTER;
    const out = r.L > 10 ? HALF : 0;
    const n = Math.max(1, Math.round((r.L + 2 * out) / (far ? 9 : 3)));
    for (let k = 0; k < n; k++) {
      const [s, e] = [k, k + 1].map(i => -out + ((r.L + 2 * out) * i) / n);
      const mid = (s + e) / 2;
      if (!ctx.own(flat(mid, 0))) continue;
      const l = e - s;
      const down = (d0, d1, h) => face(m, [P(s, d0, h), P(e, d0, h), P(e, d1, h), P(s, d1, h)], [0, -1, 0], col, mat);
      down(-HALF, HALF, -DECK);
      if (!far) face(m, [P(s, -HALF, 0.04), P(e, -HALF, 0.04), P(e, HALF, 0.04), P(s, HALF, 0.04)], [0, 1, 0], [0.17, 0.17, 0.175], M.PLASTER); // the ground hangs down at the edges
      if (!far) {
        // two girders under the deck
        for (const d of [-0.95, 0.95]) {
          for (const o of [-0.14, 0.14]) {
            const N = [v[0] * Math.sign(o), 0, v[1] * Math.sign(o)];
            face(m, [P(s, d + o, -deep), P(e, d + o, -deep), P(e, d + o, -DECK), P(s, d + o, -DECK)], N, col, mat);
          }
          down(d - 0.14, d + 0.14, -deep);
        }
      }
      for (const g of [-1, 1]) {
        if (joined(mid, g * (HALF + 0.1))) continue;
        const N = [v[0] * g, 0, v[1] * g];
        const low = far ? -deep : -DECK - 0.08;
        face(m, [P(s, g * HALF, low), P(e, g * HALF, low), P(e, g * HALF, 0.1), P(s, g * HALF, 0.1)], N, col, mat);
        if (far) {
          for (const w of [1, -1]) {
            const F = N.map(c => c * w);
            face(m, [P(s, g * HALF, 1.2), P(e, g * HALF, 1.2), P(e, g * HALF, 1.4), P(s, g * HALF, 1.4)], F, RAIL, mat);
          }
          continue;
        }
        const d = g * (HALF - 0.12);
        ctx.solid(flat(s, d), flat(e, d), 1, 1, y(mid), 1.1);
        for (const h of [0.15, 0.45, 0.75, 1.05]) m.tube(P(s, d, h), P(e, d, h), 0.013, 0.013, 4, RAIL, M.METAL);
        m.tube(P(s, d, 1.42), P(e, d, 1.42), 0.03, 0.03, 6, RAIL, M.METAL);
        for (const t of l > 2.2 ? [0.25, 0.75] : [0.5]) m.tube(P(s + l * t, d, -0.1), P(s + l * t, d, 1.42), 0.024, 0.024, 4, RAIL, M.METAL);
      }
    }
    // the ends of a run, where its girders show
    if (!far && out) {
      for (const [s, g] of [[-out, -1], [r.L + out, 1]]) {
        if (!ctx.own(flat(s, 0))) continue;
        face(m, [P(s, -HALF, -deep), P(s, HALF, -deep), P(s, HALF, 0.1), P(s, -HALF, 0.1)], [u[0] * g, 0, u[1] * g], col, mat);
      }
    }
    // columns: under the span only where no lane is below, under the ramps every 11 m
    if (r.L < 10) continue;
    const step = r.span ? 13 : 11;
    let last = -99;
    for (let s = 2.5; s < r.L - 1; s += 0.5) {
      if (s - last < step) continue;
      const p = flat(s, 0);
      const h = y(s) - deep - ctx.low(...p);
      if (h < 0.7 || roads.some(([w, g]) => distance(w, p) < g + 1.1)) continue;
      // not through a ramp that passes below
      if (all.some(o => o !== r && distance([o.a, o.b], p) < HALF + 0.4 && y(s) - level(o.H, o.s + 1) > 0.9 && distance([o.a, o.b], p) < HALF)) continue;
      last = s;
      if (!ctx.own(p)) continue;
      const foot = [p[0], ctx.low(...p), p[1]];
      m.lathe(foot, [[0.36, -0.6], [0.36, h + 0.02]], far ? 5 : 12, CONCRETE, far ? M.FAR : M.PLASTER);
      if (!far) {
        // a head across the girders
        for (const w of [-0.3, 0.3]) {
          const N = [u[0] * Math.sign(w), 0, u[1] * Math.sign(w)];
          face(m, [P(s + w, -1.2, -deep - 0.35), P(s + w, 1.2, -deep - 0.35), P(s + w, 1.2, -deep), P(s + w, -1.2, -deep)], N, CONCRETE, M.PLASTER);
        }
        for (const w of [-1.2, 1.2]) {
          const N = [v[0] * Math.sign(w), 0, v[1] * Math.sign(w)];
          face(m, [P(s - 0.3, w, -deep - 0.35), P(s + 0.3, w, -deep - 0.35), P(s + 0.3, w, -deep), P(s - 0.3, w, -deep)], N, CONCRETE, M.PLASTER);
        }
        face(m, [P(s - 0.3, -1.2, -deep - 0.35), P(s + 0.3, -1.2, -deep - 0.35), P(s + 0.3, 1.2, -deep - 0.35), P(s - 0.3, 1.2, -deep - 0.35)], [0, -1, 0], CONCRETE, M.PLASTER);
        ctx.post(p[0], p[1], 0.36, 1, 2, y(s));
      }
    }
  }
}

export default { soffit: false, sides: false, rails: false, slab: false, build: ctx => build(ctx), far: ctx => build(ctx, true) };
