// Step 2: which of the places for lamps are used, at least 14 m apart, and what the trees and benches look like.
// The tiles go in four rounds (roundOf in tools/join-city.mjs), so the lamps of a neighbour are either all known or not yet begun.
import { tall } from '../tall.mjs';
import { rng } from '../geom.mjs'; import { hash } from '../shared.mjs'; import { treeLook } from '../streets/greenery.mjs';
import { place } from '../strip-tree-models.mjs';
/** job: { marks: of this tile, around: marks of the neighbours, before: the lamps of those that were done in an earlier round } */
export function run({ marks, around, before }, get) {
  const insts = {}, circles = [], cirK = [], lights = [], put = (kind, x, y, z, yaw, s = [1, 1, 1], tint = [1, 1, 1]) => (insts[kind] ||= []).push({ x, y, z, yaw, s, tint, seed: 0 }), circle = (x, z, r, k = 1) => { circles.push(x, z, r); cirK.push(k); };
  const { lamps, trees, benches } = get(marks), mine = [], next = before.flatMap(f => get(f)), mapped = around.flatMap(f => get(f).lamps.filter(l => !l.at[0])), close = (l, x, z) => l.some(p => Math.hypot(p[0] - x, p[1] - z) < 14);
  for (const { at, x, z, y, near, yaw, tall: size = 1 } of lamps) { if (close(mine, x, z) || close(next, x, z) || at[0] && mapped.some(l => Math.hypot(l.x - x, l.z - z) < 14) /* a lamp that is on the map goes before an invented one */) continue; mine.push([x, z]); put(near ? 'lampMast' : 'lampHeritage', x, y, z, yaw, [size, size, size]); circle(x, z, near ? .13 : .16); lights.push(near ? [x + Math.sin(yaw) * 1.95 * size, y + 8.4 * size, z + Math.cos(yaw) * 1.95 * size, 1] : [x, y + 3.75, z, .4]); }
  for (const t of trees) {
    if (t.kind) { // along the road to the airport
      place(t, rng(hash('tree', ...t.at)), put, circle);
      continue;
    }
    const { kind, trunk, yaw, s, tint } = treeLook(t);
    put(kind, t.x, t.y, t.z, yaw, s, tint);
    circle(t.x, t.z, .26 * trunk, 2);
  }
  for (const { at, x, z, y, d } of benches) { put('bench', x, y, z, d !== undefined ? Math.PI - d * Math.PI / 180 : rng(hash('bench', ...at))() * 6.28); circle(x, z, .5, tall(2, .9)); }
  return { parts: { list: { insts, segs: new Float32Array(), segK: [], circles: new Float32Array(circles), cirK, lights }, lamps: mine }, meta: { stats: { lamps: mine.length, trees: trees.length, benches: benches.length }, kinds: Object.keys(insts) } };
}
