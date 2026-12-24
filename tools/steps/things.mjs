// Step 7: bins, bollards, bicycle stands and bicycles where the map has them, clear of walls, posts, trees and lanes.
// The tiles go in four rounds (roundOf in tools/join-city.mjs), so what stands in a neighbour is either all known or not yet begun.
import { around } from '../objects-around.mjs'; import { streetThings } from '../street-objects.mjs';
/** job: { tile, osm, near: { 'i,j': { ground, solid } }, lanes: [[lanes, ids of those that lead somewhere]], before: [posts of the neighbours] } */
export function run(job, get) {
  const { list, ...all } = around(job, get), { said, made } = streetThings({ ...all, posts: job.before.flatMap(f => get(f)) });
  return { parts: { list: list(), posts: made }, meta: { stats: said, kinds: Object.keys(all.insts) } };
}
