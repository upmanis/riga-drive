// The second step of the city build: the houses of one tile, on the ground of tile-ground.mjs. The building kit is in detail.mjs, buildings with a model of their own come from detailed.mjs.
import { M } from './geom.mjs'; import { Face } from './face.mjs'; import { CARVED } from './sculpt.mjs'; import { cen, isBuilding } from './osm.mjs'; import { KERB, RES, WX, WZ, X0, Z0, clean, heights, inside } from './shared.mjs'; import { loadBuildings } from './buildings.mjs'; import { spans } from './terrain.mjs'; import { Kit } from './detail.mjs'; import { collect, plainMesh, readJob, rimT } from './tile-common.mjs';
const DETAIL = loadBuildings(); // one record per building, docs/building-format.md
/** job: see readJob; masks: from buildGround; detailed: the buildings in it that have a folder of their own, from detailsFor in detailed.mjs. It may use only these and the files that this one imports. */
export function buildHouses(job, { mBld, mRoad, mFoot, sRoad }, detailed) {
const { areas, own, IX, IZ, GW, GH, samp, maskAt, waterAt } = readJob(job), { groundH } = heights(samp, sRoad), { mesh, farMesh, insts, put, raise, segs, circles, segK, cirK, kind, addSeg } = collect();

// ---------- buildings ----------
const allBlds = areas.filter(a => isBuilding(a) && inside(cen(a.rings[0]), -20) && !spans(...cen(a.rings[0])) /* the foot of a pylon: part of the bridge */), blds = allBlds.filter(a => own(cen(a.rings[0])));
const partsAll = areas.filter(a => a.tags['building:part'] && a.tags['building:part'] !== 'no');
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : undefined; };
/** Where signs can go. walls: every street wall at ground level; anchors: each shopfront and door. p and q run right to left as seen from the street, n points to the street. */
const walls = [], anchors = [];
const KIT = new Kit({ mesh, put, addSeg, ground: groundH, raise, built: (x, z) => maskAt(mBld, x, z), walls, anchors, box: [X0 + IX / RES, Z0 + IZ / RES, GW / RES, GH / RES], isStreet: (x, z, nx, nz) => maskAt(mRoad, x + nx * 9, z + nz * 9) || maskAt(mFoot, x + nx * 4, z + nz * 4) || maskAt(mRoad, x + nx * 5, z + nz * 5) }); // all house building is in detail.mjs
const houses = allBlds.filter(b => !detailed.skip.has(b.id)), mine = new Set(blds);
// Whole buildings with a model of their own, see detailed.mjs. build: into the mesh of the tile, seated like the others, with a foundation down to the lowest ground around it; place: puts shared models, which stand on the ground as it is.
const ownLights = [], collide = ({ walls = [], circles: posts = [] }) => { for (const [p, q, k = 1] of walls) { addSeg(p, q); kind(segs, k); } for (const c of posts) { circles.push(...c); kind(circles, 1); } };
for (const m of detailed.whole) { const b = m.build && blds.find(b => b.id === m.id); if (!b) continue; const r = clean(b.rings[0]), s = KIT.seat(r), n0 = mesh.v.length;
  const out = raise(s.base, () => { const out = m.build({ mesh, far: farMesh, put, ground: KERB, rings: b.rings.map(q => clean(q)), lo: s.lo, base: s.base }); for (const l of out.lights ?? []) l[1] += s.base; for (const q of out.shells ?? []) KIT.shells.push({ ...q, r: clean(q.r || b.rings[0]), y0: s.base + (q.y0 || s.lo), y1: s.base + q.y1, top: s.base + q.top }); if (!m.ownFoot) r.forEach((p, i) => { const q = r[(i + 1) % r.length], L = Math.hypot(p[0] - q[0], p[1] - q[1]); new Face(mesh, q, p, 0).quad([0, s.lo, 0], [L, s.lo, 0], [L, KERB, 0], [0, KERB, 0], null, [.3, .29, .28], M.GRANITE); }); return out; });
  for (let i = n0 + 11, v = mesh.v; i < v.length; i += 14) if (v[i] === CARVED) v[i + 1] = 0; // carved parts take the tint of a placed model; the mesh of a tile has none, which would paint them black
  ownLights.push(...out.lights ?? []); r.forEach((p, i) => addSeg(p, r[(i + 1) % r.length])); collide(out); }
for (const m of detailed.whole) { const b = m.place && blds.find(b => b.id === m.id); if (b) collide(m.place({ at: cen(clean(b.rings[0])), put, groundH }) ?? {}); }
KIT.city(houses, partsAll, { DETAIL, HERO: detailed.HERO, KERB, clean, only: b => mine.has(b) }); // the houses next door only count as neighbours
if (!job.tile) KIT.horizon([X0, Z0, WX, WZ], allBlds, rimT, (x, z) => [[0, 0], [24, 0], [-24, 0], [0, 24], [0, -24]].some(([a, b]) => waterAt(x + a, z + b) !== undefined));
return { mesh: plainMesh(mesh), far: plainMesh(farMesh), rest: { insts, segs, circles, segK, cirK, walls: walls.map(w => ({ ...w, b: w.b.key })), anchors: anchors.map(a => ({ ...a, b: a.b.key })), lights: ownLights, shells: KIT.shells }, stats: { buildings: blds.length, houses: KIT.n.houses, windows: KIT.n.windows } };
}
