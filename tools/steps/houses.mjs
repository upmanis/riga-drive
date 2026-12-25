// Step 2: the houses of one tile. See tools/tile-houses.mjs. job: as for the ground, masks: its part, about: a hash of the descriptions of the houses.
import { buildHouses } from '../tile-houses.mjs'; import { detailsFor, folderOf, load } from '../detailed.mjs';
export async function run(job, get) {
  const osm = job.tile ? job.osm : [] /* the rim builds no houses of the map */, { stats, ...parts } = buildHouses(job, get(job.masks), await detailsFor(osm)), low = [];
  for (const n of [...new Set(osm.filter(e => e.type !== 'node').map(e => folderOf(e.id)).filter(Boolean))].sort()) { const m = await load(n); if (m.replaces === 'building' && m.barrier) low.push(n); }
  return { parts, meta: { stats, /** folders of the houses that know the height of a wall beside them */ low } };
}
