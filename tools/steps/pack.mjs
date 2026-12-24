// Step 10: the file of one tile, as the game loads it.
import { groundOf } from '../ground.mjs'; import { X0, Z0 } from '../shared.mjs'; import { cutLanes, cutWalk } from '../streets.mjs'; import { packTile } from '../world-files.mjs';
/** job: { tile, names, geom, signs, here, around: grounds of the tiles around by 'i,j', lights: [lists], lanes, at, walk, keep }. at, keep: which lanes and paths lead somewhere, from tools/streets.mjs */
export function run({ tile: [i, j], names, geom, signs, here, around, lights, lanes, at, walk, keep }, get) {
  const g = get(around[i + ',' + j]), s = signs && get(signs), { field } = groundOf(new Map(Object.entries(around).map(([k, f]) => [k, get(f)]))), built = (u, v) => field(4, X0 + (u + .5) / 2, Z0 + (v + .5) / 2) > 0 ? 1 : 0, own = cutLanes(get(lanes), at, i, j), paths = cutWalk(get(walk), keep, i, j);
  const { file, max } = packTile({ i, j, meshes: [get(geom), s?.mesh].filter(Boolean), signs: s, fields: g.fields, lowRoad: g.exact[3], w: g.core[2], h: g.core[3], ...get(here), names, lights: lights.flatMap(f => get(f).lights), built, streets: { ...(own.length ? { lanes: own } : {}), ...(paths.e.length ? { walk: paths } : {}) } }); return { parts: { file }, meta: { max } };
}
