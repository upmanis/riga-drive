// Step 1: the ground, houses and everything else that map data makes of one tile. See tools/build-city.mjs.
import { buildTile } from '../build-city.mjs'; import { detailsFor } from '../detailed.mjs'; import { bridgesFor } from '../bridges.mjs'; import { NX, NZ, TILE, X0, Z0 } from '../shared.mjs';
export async function run(job) {
  const { core, world, far, fields, exact, mBld, lamps, trees, benches, spawnAt, warn, stats, ...list } = buildTile(job, await detailsFor(job.tile ? job.osm : []), await bridgesFor(job.tile ? job.osm : [])); // the rim builds no houses of the map
  // later steps look for the things in a tile only among the results of that tile and the eight around it
  if (job.tile) { const far = (x, z, what) => { const [i, j] = [(x - X0) / TILE, (z - Z0) / TILE].map(Math.floor); if (Math.abs(Math.min(NX - 1, Math.max(0, i)) - job.tile[0]) > 1 || Math.abs(Math.min(NZ - 1, Math.max(0, j)) - job.tile[1]) > 1) throw new Error(`${what} at ${x.toFixed()}, ${z.toFixed()} is more than a tile away`); }; for (const [k, l] of Object.entries(list.insts)) for (const q of l) far(q.x, q.z, k); for (let k = 0; k < list.segs.length; k += 2) far(list.segs[k], list.segs[k + 1], 'a wall'); for (let k = 0; k < list.circles.length; k += 3) far(list.circles[k], list.circles[k + 1], 'a post'); }
  return { parts: { geom: world, far, ground: { core, fields, exact, mBld }, list, marks: { lamps, trees, benches } }, meta: { spawnAt, warn, stats, kinds: Object.keys(list.insts), tris: [world.i.length / 3, far.i.length / 3] } };
}
