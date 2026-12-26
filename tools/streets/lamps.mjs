// Places for street lamps, trees and benches.
import { CAR } from '../osm.mjs';
import { inside } from '../shared.mjs';
import { roadW } from '../roads-width.mjs';
import { spans } from '../terrain.mjs';
import { inRing } from '../bridges.mjs';
import { PLACE as PL } from '../places.mjs';
import { species } from './greenery.mjs';

const MON = PL.monument;
const STRIP = -984; // west of here is the strip to the airport, see tools/places.mjs
const toLine = (a, b, x, z) => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
};

/** tile: what the parts of a tile share, see buildTile in ../build-city.mjs */
export function lampsAndTrees(tile, lit) {
  const { N, Wy, roads, pts, own, samp, decks, under, sRoad, sGrass, sWater, sBld, groundH, num } = tile;
  /** Lamps, trees and benches depend on the ones before them, across tiles: a tile only lists the places, and tools/steps/furnish.mjs decides. Each has [step, map element, n], listed in the order of the map. */
  const lamps = [],
    trees = [],
    benches = [],
    free = (x, z, m = 0.5) => inside([x, z], 3) && samp(sBld, x, z) < -m && samp(sWater, x, z) < -1 && samp(sRoad, x, z) < -0.3;
  const roadDir = (x, z) => {
    const e = 1;
    return Math.atan2(samp(sRoad, x + e, z) - samp(sRoad, x - e, z), samp(sRoad, x, z + e) - samp(sRoad, x, z - e));
  };
  // the main road to the airport has lamps of its own on the map, on tall masts: none are invented where the map has some, and those beside it are taller
  const onMap = [...N.values()].filter(n => n.tags.highway === 'street_lamp' && n.p[0] < STRIP).map(n => n.p);
  const main = roads.filter(w => /^trunk/.test(w.tags.highway || '')).map(w => pts(w));
  const close = (l, x, z, r) => l.some((b, i) => i && toLine(l[i - 1], b, x, z) < r);
  const tall = (x, z) => x < STRIP && main.some(l => close(l, x, z, 14));
  function lamp(x, z, ...at) {
    if (at[0] && x < STRIP && onMap.some(p => Math.hypot(p[0] - x, p[1] - z) < 45)) return;
    if ((at[0] && decks.length && under(Wy.get(at[1]), x, z)) || (lit.some(r => inRing(r, x, z) > 0) && spans(x, z))) return;
    if (!own([x, z]) || !free(x, z, 0.4) || Math.hypot(x - MON[0], z - MON[1]) < 15) return;
    const d = samp(sRoad, x, z);
    lamps.push({ at, x, z, y: groundH(x, z), near: d > -4 || tall(x, z), yaw: roadDir(x, z), ...(tall(x, z) ? { tall: 1.25 } : {}) });
  }
  for (const n of N.values()) if (n.tags.highway === 'street_lamp') lamp(...n.p, 0, n.id, 0);
  for (const w of roads)
    if (CAR.has(w.tags.highway) && w.tags.highway !== 'service') {
      const l = pts(w),
        off = roadW(w.tags) / 2 + 0.8;
      for (let i = 0, acc = 0, side = 1, q = 0; i + 1 < l.length; i++) {
        const a = l[i],
          b = l[i + 1],
          L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        for (let s = 13 - acc; s < L; s += 26)
          if (s > 0) {
            side = -side;
            lamp(
              a[0] + ((b[0] - a[0]) * s) / L - ((b[1] - a[1]) / L) * off * side,
              a[1] + ((b[1] - a[1]) * s) / L + ((b[0] - a[0]) / L) * off * side,
              1,
              w.id,
              q++,
            );
          }
        acc = (acc + L) % 26;
      }
    }
  for (const w of roads)
    if (w.tags.highway === 'footway') {
      const l = pts(w);
      for (let i = 0; i + 1 < l.length; i += 2) if (samp(sGrass, l[i][0] + 2, l[i][1]) > -4) lamp(l[i][0] + 1.8, l[i][1] + 0.6, 2, w.id, i);
    }
  const tree = (x, z, tags, ...at) => {
    if (own([x, z]) && !spans(x, z) && free(x, z, 1.6) && Math.hypot(x - MON[0], z - MON[1]) >= 15) {
      const near = { sort: species(tags), road: -samp(sRoad, x, z), wall: -samp(sBld, x, z), along: roadDir(x, z) }; // for treeLook
      trees.push({ at, x, z, y: groundH(x, z), ...near });
    }
  };
  for (const n of N.values()) if (n.tags.natural === 'tree') tree(...n.p, n.tags, 0, n.id, 0);
  for (const w of Wy.values())
    if (w.tags.natural === 'tree_row') {
      const l = pts(w);
      for (let i = 0, q = 0; i + 1 < l.length; i++) {
        const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]);
        for (let s = 0; s < L; s += 7) tree(l[i][0] + ((l[i + 1][0] - l[i][0]) * s) / L, l[i][1] + ((l[i + 1][1] - l[i][1]) * s) / L, w.tags, 1, w.id, q++);
      }
    }
  for (const n of N.values())
    if (n.tags.amenity === 'bench' && own(n.p) && inside(n.p, 3) && samp(sRoad, ...n.p) < -0.4 && samp(sBld, ...n.p) < -0.3) {
      const d = num(n.tags.direction);
      benches.push({ at: [2, n.id, 0], x: n.p[0], z: n.p[1], y: groundH(...n.p), d });
    }
  return { lamps, trees, benches };
}
