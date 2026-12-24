// Step 6: the lanes for traffic that start in one tile, 1.2 m clear of every wall and post, the curves that lead on from them, and where they stop at a traffic light.
import { spans } from '../terrain.mjs'; import { LOW_ROAD, ROAD, groundOf, solidsOf, tileAt } from '../ground.mjs'; import { readOsm } from '../osm.mjs'; import { inside } from '../shared.mjs'; import { roadW } from '../roads-width.mjs'; import { passed } from '../map-index.mjs'; import { trafficRoads } from '../traffic/roads.mjs'; import { stopLanes } from '../traffic/signals.mjs';
/** job: { tile, osm: the streets, near: { 'i,j': { ground, solid, stops } } for every tile these streets run through } */
export function run(job, get) {
  const near = Object.entries(job.near), { N, roads } = readOsm(job.osm), { samp } = groundOf(new Map(near.map(([k, t]) => [k, get(t.ground)]))), walls = new Map(near.map(([k, t]) => [k, get(t.solid)])), { touches } = solidsOf(walls), below = solidsOf(walls, true), key = job.tile.join();
  const { lanes, stats } = trafficRoads({ roads, N, roadW, inside, own: p => tileAt(...p.map(v => Math.round(v * 20) / 20)).join() === key, under: spans, free: (x, z, low) => low && spans(x, z) ? samp(LOW_ROAD, x, z) > .7 && !below.touches(x, z, 1.2) : samp(ROAD, x, z) > .7 && !touches(x, z, 1.2) }); stopLanes(lanes, near.flatMap(([, t]) => get(t.stops)));
  const lines = lanes.flatMap(l => [l.p, ...l.next.map(n => n.p)]).map(p => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2] / 20, p[i * 2 + 1] / 20]));
  return { parts: { lanes }, meta: { stats, over: [...passed(lines, 8)].sort(), links: lanes.map(l => [l.id, l.next.map(n => n.to)]) } };
}
