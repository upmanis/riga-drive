// Step 6: the lanes for traffic that start in one tile, 1.2 m clear of every wall and post, the curves that lead on from them, and where they stop at a traffic light.
import { ROAD, groundOf, solidsOf, tileAt } from '../ground.mjs'; import { readOsm } from '../osm.mjs'; import { inside } from '../shared.mjs'; import { roadW } from '../roads-width.mjs'; import { trafficRoads } from '../traffic/roads.mjs'; import { stopLanes } from '../traffic/signals.mjs';
/** job: { tile, osm: the streets, near: { 'i,j': { ground, solid, stops } } for every tile these streets run through } */
export function run(job, get) {
  const near = Object.entries(job.near), { N, roads } = readOsm(job.osm), { samp } = groundOf(new Map(near.map(([k, t]) => [k, get(t.ground)]))), { touches } = solidsOf(new Map(near.map(([k, t]) => [k, get(t.solid)]))), key = job.tile.join();
  const { lanes, stats } = trafficRoads({ roads, N, roadW, inside, own: p => tileAt(...p.map(v => Math.round(v * 20) / 20)).join() === key, free: (x, z) => samp(ROAD, x, z) > .7 && !touches(x, z, 1.2) }); stopLanes(lanes, near.flatMap(([, t]) => get(t.stops)));
  return { parts: { lanes }, meta: { stats, links: lanes.map(l => [l.id, l.next.map(n => n.to)]) } };
}
