// The trees and bushes along the road to the airport, as the laser scan of 2016 has them: where each stands, how high it is and how wide. The old city
// keeps the trees of the map.
// data/strip-trees.bin comes from tools/strip/find-trees.py and tools/strip/write-trees.mjs: the number of trees, then packed column by column
// x and z in steps of 0.2 m from the corner of the map (x as the difference to the tree before), height in 1/6 m, width of the crown in 1/12 m,
// and the kind, plus 16 for a tree inside a wood and 32 for one that the map has as well.
// The size and the place are measured. The kind is worked out from how the crown looks to the laser: conifer or not is right most of the time, birch or
// another
// broadleaved tree is a guess unless the map says it.
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { hash } from './shared.mjs';
import { PLACE } from './places.mjs';
import { rng } from './geom.mjs';
import { spans } from './terrain.mjs';
export const KINDS = ['pine', 'spruce', 'birch', 'leaf', 'bush', 'green'],
  STEP = 0.2;
/** Is a point in the strip, that is in any box of the map but the first? */
export const inStrip = (x, z) => PLACE.boxes.some(([a, b, w, h], k) => k && x >= a && x < a + w && z >= b && z < b + h);

const CELL = 64;
/** all trees, in squares of 64 m */
let cells;
function load() {
  const file = readFileSync(new URL('../data/strip-trees.bin', import.meta.url)),
    n = file.readUInt32LE(0),
    d = inflateRawSync(file.subarray(4)),
    two = (at, k) => d[at + k] + d[at + n + k] * 256;
  cells = new Map();
  for (let k = 0, x = 0; k < n; k++) {
    x = (x + two(0, k)) & 65535;
    const code = d[n * 6 + k],
      t = {
        x: PLACE.x0 + x * STEP,
        z: PLACE.z0 + two(n * 2, k) * STEP,
        h: d[n * 4 + k] / 6,
        w: d[n * 5 + k] / 12,
        kind: KINDS[code & 15],
        inner: !!(code & 16),
        mapped: !!(code & 32),
      },
      c = Math.floor(t.x / CELL) * 65536 + Math.floor(t.z / CELL);
    cells.get(c)?.push(t) ?? cells.set(c, [t]);
  }
}
function* within(x0, z0, x1, z1) {
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) yield* cells.get(i * 65536 + j) ?? [];
}

/** Single trees of the map in the strip. */
export const mappedTrees = map =>
  [...map.N.values()].filter(n => n.tags.natural === 'tree' && inStrip(...n.p)).map(n => ({ x: n.p[0], z: n.p[1], id: n.id }));

/** The trees of one tile. trees: those of the map, from lampsAndTrees in streets/lamps.mjs; a tile outside the strip gets them back as they are.
 *  In the strip those that the scan knows take its size. The others were planted since, or it did not see them: they become young trees, which is a guess. */
export function stripTrees(tile, trees, lamps) {
  const { own, samp, sRoad, sBld, sWater, groundH, job } = tile;
  if (!job.tile) return trees;
  const [x0, z0, w, h] = job.core;
  if (!inStrip(x0 + w / 2, z0 + h / 2)) return trees;
  cells ?? load();
  const out = [];
  for (const t of trees) {
    const near = [...within(t.x - 5, t.z - 5, t.x + 5, t.z + 5)],
      off = o => Math.hypot(o.x - t.x, o.z - t.z);
    if (t.at[0] === 1 && near.some(o => o.h > 3 && off(o) < 5)) continue; // a row is only a line on the map: the scan knows where its trees stand
    const same = near.filter(o => o.mapped && off(o) < 0.3)[0],
      R = rng(hash('young', ...t.at)),
      high = 4.5 + R() * 2.5;
    out.push(same ? { ...t, h: same.h, w: same.w, kind: same.kind } : { ...t, h: high, w: high * (0.42 + R() * 0.12), kind: 'leaf' });
  }
  for (const t of within(x0 - 8, z0 - 8, x0 + w + 8, z0 + h + 8)) {
    const { x, z } = t,
      bush = t.h < 3;
    if (t.mapped || !own([x, z]) || spans(x, z) || samp(sBld, x, z) > -0.8 || samp(sWater, x, z) > -0.5 || samp(sRoad, x, z) > (bush ? -1 : -0.6)) continue;
    if (lamps.some(l => Math.hypot(l.x - x, l.z - z) < 1.2)) continue;
    out.push({ at: [3, Math.round(x * 5), Math.round(z * 5)], ...t, y: groundH(x, z) });
  }
  return out;
}
