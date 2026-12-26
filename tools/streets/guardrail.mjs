// Steel guard rail as on the main roads of Latvia: a folded band on posts, on one or both sides of the posts. Used along the roads (highway.mjs) and on the bridges
// (data/bridges/highway-kit.mjs). The size is that of the usual band: 31 cm high, its top about 75 cm over the road.
import { M } from '../geom.mjs';

const ZINC = [0.4, 0.41, 0.41];
const POST = [0.3, 0.31, 0.31];
/** the band seen from its end: [out from the posts, up] */
const FOLD = [
  [0, 0],
  [0.055, 0.045],
  [0.055, 0.1],
  [0.015, 0.155],
  [0.055, 0.21],
  [0.055, 0.265],
  [0, 0.31],
];
const BAND = 0.44;

/**
 * line: [[x, z], …]; height(x, z): the ground at a point; side: 1 when the road is to the right of the line, -1 to the left, 0 for a band on both sides.
 * own(p): is this the tile's piece; solid(a, b): the collider; raise: metres added to the height, for a rail that stands on a kerb.
 */
export function guardRail({ mesh, own, solid, height }, line, { side = 0, raise = 0, posts = 2 } = {}) {
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q] = [line[i], line[i + 1]];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 0.3) continue;
    const u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
    const v = [-u[1], u[0]];
    const n = Math.max(1, Math.round(L / 4));
    for (let k = 0; k < n; k++) {
      const at = t => [p[0] + ((q[0] - p[0]) * (k + t)) / n, p[1] + ((q[1] - p[1]) * (k + t)) / n];
      const [a, b] = [at(0), at(1)];
      if (!own(at(0.5))) continue;
      const [ha, hb] = [height(...a) + raise, height(...b) + raise];
      const l = L / n;
      solid?.(a, b);
      for (const s of side ? [side] : [1, -1]) {
        const base = 0.05;
        const P = (c, h, [o, y]) => [c[0] + v[0] * s * (base + o), h + BAND + y, c[1] + v[1] * s * (base + o)];
        for (let f = 0; f + 1 < FOLD.length; f++) {
          const [e, g] = [FOLD[f], FOLD[f + 1]];
          const uv = [
            [0, e[1]],
            [l, e[1]],
            [l, g[1]],
            [0, g[1]],
          ];
          // corners counter-clockwise seen from the road
          if (s > 0) mesh.quad(P(a, ha, e), P(b, hb, e), P(b, hb, g), P(a, ha, g), uv, ZINC, M.METAL);
          else mesh.quad(P(b, hb, e), P(a, ha, e), P(a, ha, g), P(b, hb, g), uv, ZINC, M.METAL);
        }
        const back = [FOLD[0], FOLD.at(-1)];
        if (side) {
          const c = [P(a, ha, back[0]), P(b, hb, back[0]), P(b, hb, back[1]), P(a, ha, back[1])];
          if (s > 0) mesh.quad(c[1], c[0], c[3], c[2], null, ZINC, M.METAL);
          else mesh.quad(c[0], c[1], c[2], c[3], null, ZINC, M.METAL);
        }
      }
      if (!side) {
        // two bands back to back: closed on top
        const T = (c, h, s) => [c[0] + v[0] * s * 0.05, h + BAND + 0.31, c[1] + v[1] * s * 0.05];
        mesh.quad(T(a, ha, 1), T(b, hb, 1), T(b, hb, -1), T(a, ha, -1), null, ZINC, M.METAL);
      }
      const count = Math.max(1, Math.round(l / posts));
      for (let j = 0; j < count; j++) {
        const c = at((j + 0.5) / count);
        const h = height(...c) + raise;
        // a post with its four sides, turned with the road
        const r = [
          [-0.03, -0.045],
          [0.03, -0.045],
          [0.03, 0.045],
          [-0.03, 0.045],
        ].map(([x, z]) => [c[0] + u[0] * x + v[0] * z, c[1] + u[1] * x + v[1] * z]);
        for (let e = 0; e < 4; e++) {
          const [f, g] = [r[e], r[(e + 1) % 4]];
          mesh.quad([g[0], h - 0.25, g[1]], [f[0], h - 0.25, f[1]], [f[0], h + 0.72, f[1]], [g[0], h + 0.72, g[1]], null, POST, M.METAL);
        }
      }
    }
  }
}
