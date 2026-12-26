// Step 3: the streets of one tile, put together with its ground and houses. See tools/build-city.mjs. job: as for the ground, and the results of the first two steps; low: { folder: hash } of the houses that know the height of a wall.
import { buildTile } from '../build-city.mjs'; import { bridgesFor } from '../bridges.mjs'; import { ownerOf } from '../shared.mjs';
const FOLDERS = new URL('../../data/buildings/detailed/', import.meta.url); // not from detailed.mjs, or a change to a described front would build the streets again
export async function run(job, get) {
  const part = l => Object.fromEntries(Object.entries(l).map(([k, n]) => [k, get(n)])), low = await Promise.all(Object.keys(job.low).map(async n => (await import(new URL(n + '/model.mjs', FOLDERS))).default)), { stats: built } = job;
  const { core, world, far, fields, exact, mBld, lamps, trees, benches, spawnAt, warn, stats, ...list } = buildTile(job, part(job.ground), { ...part(job.houses), stats: built }, low, await bridgesFor(job.tile ? job.osm : []));
  // later steps look for the things in a tile only among the results of that tile and the eight around it
  if (job.tile) { const far = (x, z, what) => { const [i, j] = ownerOf(x, z); if (Math.abs(i - job.tile[0]) > 1 || Math.abs(j - job.tile[1]) > 1) throw new Error(`${what} at ${x.toFixed()}, ${z.toFixed()} is more than a tile away`); }; for (const [k, l] of Object.entries(list.insts)) for (const q of l) far(q.x, q.z, k); for (let k = 0; k < list.segs.length; k += 2) far(list.segs[k], list.segs[k + 1], 'a wall'); for (let k = 0; k < list.circles.length; k += 3) far(list.circles[k], list.circles[k + 1], 'a post'); }
  return { parts: { geom: world, far, ground: { core, fields, exact, mBld }, list, marks: { lamps, trees, benches } }, meta: { spawnAt, warn, stats, kinds: Object.keys(list.insts), tris: [world.i.length / 3, far.i.length / 3] } };
}
