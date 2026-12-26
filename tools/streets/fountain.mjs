// The fountain in front of the Riga Congress Centre: six eight-sided tiers of dark red granite in a pool with a wide rim.
// Its water is drawn by src/fountain.wgsl.
// Measured: middle, direction and size of the pool from the OpenStreetMap outline, taken as the edge of the water, and the level of the pool from the scan.
// By eye from open photographs (data/photo-credits.json): number, width and height of the tiers, the rim, where the jets stand and how high they rise.
// Guessed: how many jets there are on the sides that no photograph shows; they are the same all round here.
import { readFileSync } from 'node:fs';
import { M, hex } from '../geom.mjs';
import { tall } from '../tall.mjs';
import { groundT } from '../terrain.mjs';

const PLAN = JSON.parse(readFileSync(new URL('../../src/fountain.json', import.meta.url)));
const GRANITE = hex('#382523'),
  RIM = hex('#4f3a36'),
  WATER = [0.05, 0.07, 0.06],
  STEEL = hex('#8b9092');
const SIDES = 8;
/** how thick the slab on each tier is, and how far it stands out */
const SLAB = 0.06,
  OUT = 0.04;

/** Whether this place belongs to the pool or the paving round it.
 *  The game paints a bank of earth round all water; here the paving goes up to the granite. `far`: metres beyond the rim. */
export const paved = ([x, z], far) => Math.hypot(x - PLAN.middle[0], z - PLAN.middle[1]) < PLAN.rim.outer + far;

/** tile: what the parts of a tile share, see buildTile in ../build-city.mjs */
export function fountain(tile) {
  const { Wy, own, mesh, segs, kind, addSeg } = tile,
    [mx, mz] = PLAN.middle;
  if (!Wy.has(PLAN.way) || !own(PLAN.middle)) return;
  const corner = (r, k) => {
      const a = (PLAN.corner * Math.PI) / 180 + (k / SIDES) * 2 * Math.PI;
      return [mx + Math.cos(a) * r, mz + Math.sin(a) * r];
    },
    at = (r, k, y) => {
      const [x, z] = corner(r, k);
      return [x, y, z];
    },
    each = fn => {
      for (let k = 0; k < SIDES; k++) fn(k, k + 1);
    },
    side = r => 2 * r * Math.sin(Math.PI / SIDES);
  /** upright faces round the middle; inward: seen from the middle */
  const wall = (r, y0, y1, col, inward = false) =>
    each((k, j) => {
      const [a, b] = inward ? [k, j] : [j, k],
        l = side(r),
        u = k * l;
      mesh.quad(
        at(r, a, y0),
        at(r, b, y0),
        at(r, b, y1),
        at(r, a, y1),
        [
          [u, y0],
          [u + l, y0],
          [u + l, y1],
          [u, y1],
        ],
        col,
        M.GRANITE,
      );
    });
  /** a flat ring; r0 = 0 closes it */
  const flat = (r0, r1, y, col, mat, down = false) =>
    each((k, j) => {
      const P = [at(r0, k, y), at(r0, j, y), at(r1, j, y), at(r1, k, y)];
      if (down) P.reverse();
      mesh.quad(
        ...P,
        P.map(p => [p[0], p[2]]),
        col,
        mat,
        undefined,
        [0, down ? -1 : 1, 0],
      );
    });
  /** a block with a slab on it that stands out a little */
  const tier = (r, y0, y1, col) => {
    wall(r, y0, y1 - SLAB, col);
    flat(r, r + OUT, y1 - SLAB, col, M.GRANITE, true);
    wall(r + OUT, y1 - SLAB, y1, col);
  };

  // the rim of the pool
  const { inner, outer, top } = PLAN.rim;
  let foot = 99;
  each(k => {
    foot = Math.min(foot, groundT(...corner(outer, k)));
  });
  tier(outer, foot - 0.4, top, RIM);
  flat(inner, outer + OUT, top, RIM, M.GRANITE);
  wall(inner, foot - 0.4, top, RIM, true);

  // the tiers, each with a film of water that runs over its edge
  PLAN.tiers.forEach((t, i) => {
    const next = PLAN.tiers[i + 1],
      within = next ? next.r - 0.05 : 0;
    tier(t.r, i ? PLAN.tiers[i - 1].top - 0.05 : foot - 0.4, t.top, GRANITE);
    flat(t.r - 0.05, t.r + OUT, t.top, GRANITE, M.GRANITE);
    flat(within, t.r - 0.05, t.top - 0.004, WATER, M.WATER);
    each((k, j) => {
      const r = t.r - PLAN.inset,
        a = corner(r, k),
        b = corner(r, j);
      for (let n = 0; n < t.jets; n++) {
        const q = (n + 0.5) / t.jets,
          x = a[0] + (b[0] - a[0]) * q,
          z = a[1] + (b[1] - a[1]) * q;
        mesh.tube([x, t.top - 0.02, z], [x, t.top + 0.05, z], 0.022, 0.016, 5, STEEL, M.METAL);
      }
    });
  });
  const { top: high } = PLAN.tiers.at(-1);
  mesh.tube([mx, high - 0.02, mz], [mx, high + 0.12, mz], 0.06, 0.04, 8, STEEL, M.METAL);

  each((k, j) => {
    addSeg(corner(outer, k), corner(outer, j));
    kind(segs, tall(0, top - groundT(...corner(outer, k))));
  });
}
