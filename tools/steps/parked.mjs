// Step 8: parked cars, along streets and on parking places marked on the map. They keep clear of everything placed before, also in the tiles around, and of each other.
// The tiles go in four rounds (roundOf in tools/join-city.mjs), so the cars of a neighbour are either all known or not yet begun.
import { around } from '../objects-around.mjs'; import { roadW } from '../roads-width.mjs'; import { parkedCars } from '../street-objects.mjs'; import { CARS } from '../traffic/index.mjs';
/** job: as for things.mjs, with posts: [what things.mjs placed in this tile and around it], before: [cars of the neighbours], spots: where the game can start */
export function run(job, get) {
  const { list, ...all } = around(job, get), { said, made } = parkedCars({ ...all, roadW, cars: CARS.map(c => c.SPEC), spots: job.spots, posts: job.posts.flatMap(f => get(f)), before: job.before.flatMap(f => get(f)) });
  return { parts: { list: list(), cars: made }, meta: { stats: said, kinds: Object.keys(all.insts) } };
}
