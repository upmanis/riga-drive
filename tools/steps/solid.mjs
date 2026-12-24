// Step 5: sorts what the steps before have placed by where it stands. A house belongs to one tile, but its windows and walls can lie in the next.
import { tileAt } from '../ground.mjs'; import { NX, NZ, TILE, WX, WZ, X0, Z0 } from '../shared.mjs';
const LISTS = 8 /* metres that `near` reaches beyond the tile */;
/** job: { tile, or null for what lies outside the map, lists: [lists of this tile and those around] } */
export function run({ tile, lists }, get) {
  const insts = {}, here = tile?.join(), out = (x, z) => x < X0 || z < Z0 || x >= X0 + NX * TILE || z >= Z0 + NZ * TILE;
  const sort = l => { for (const [k, q] of Object.entries(l.insts)) for (const e of q) if (tile ? !out(e.x, e.z) && tileAt(e.x, e.z).join() === here : out(e.x, e.z)) (insts[k] ||= []).push(e); }; // one list after another, because all of them at once are large
  if (!tile) { for (const f of lists) sort(get(f)); return { parts: { insts }, meta: {} }; }
  const segs = [], segK = [], circles = [], cirK = [], near = { segs: [], circles: [] }, X = X0 + tile[0] * TILE, Z = Z0 + tile[1] * TILE, box = [tile[0] ? X - LISTS : -1e9, tile[1] ? Z - LISTS : -1e9, tile[0] < NX - 1 ? X + TILE + LISTS : 1e9, tile[1] < NZ - 1 ? Z + TILE + LISTS : 1e9], hit = (x0, z0, x1, z1) => x1 > box[0] && x0 < box[2] && z1 > box[1] && z0 < box[3], in_ = (x, z) => tileAt(Math.min(X0 + WX - 1, x), Math.min(Z0 + WZ - 1, z)).join() === here;
  for (const f of lists) { const l = get(f); sort(l);
    for (let i = 0; i < l.segs.length; i += 4) { const [a, b, c, d] = l.segs.subarray(i, i + 4); if (in_((a + c) / 2, (b + d) / 2)) { segs.push(a, b, c, d); segK.push(l.segK[i / 4]); } if (hit(Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d))) near.segs.push(a, b, c, d); }
    for (let i = 0; i < l.circles.length; i += 3) { const [x, z, r] = l.circles.subarray(i, i + 3); if (in_(x, z)) { circles.push(x, z, r); cirK.push(l.cirK[i / 3]); } if (hit(x - r, z - r, x + r, z + r)) near.circles.push(x, z, r); } }
  return { parts: { here: { insts, segs, segK, circles, cirK }, near: { segs: new Float32Array(near.segs), circles: new Float32Array(near.circles) } }, meta: { stats: { segs: segs.length / 4, circles: circles.length / 3 } } };
}
