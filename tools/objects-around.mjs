// What the steps things and parked need to know about their tile and the ones around it.
import { onAirfield } from './airfield.mjs';
import { BUILDING, ROAD, WATER, groundOf, tileAt } from './ground.mjs'; import { readOsm } from './osm.mjs'; import { tall } from './tall.mjs'; import { TILE, X0, Z0, inside } from './shared.mjs'; import { spans } from './terrain.mjs';
export function around({ tile, osm, near, lanes }, get) {
  const { N, Wy, roads, pts } = readOsm(osm), { samp, groundH } = groundOf(new Map(Object.entries(near).map(([k, t]) => [k, get(t.ground)]))), key = tile.join(), { segs, circles } = get(near[key].solid), insts = {}, newSegs = [], newCircles = [], segK = [], cirK = [], x = X0 + tile[0] * TILE, z = Z0 + tile[1] * TILE;
  const used = lanes.flatMap(([file, ids]) => { const use = new Set(ids); return get(file).filter(l => use.has(l.id)).map(l => ({ p: l.p, next: l.next.filter(n => use.has(n.to)) })); });
  return { N, Wy, roads, pts, samp, groundH, inside: (p, m) => inside(p, m) && !spans(...p) && !onAirfield(p) /* nothing is left standing on a bridge or on the airfield */, segs, circles, lanes: used, sRoad: ROAD, sBld: BUILDING, sWater: WATER, box: [x, z, x + TILE, z + TILE], own: p => tileAt(...p).join() === key, insts,
    put: (kind, x, y, z, yaw, s = [1, 1, 1], tint = [1, 1, 1]) => (insts[kind] ||= []).push({ x, y, z, yaw, s, tint, seed: 0 }), addCircle: (x, z, r, high) => { newCircles.push(x, z, r); cirK.push(tall(1, high)); }, addSeg: (a, b, high) => { newSegs.push(...a, ...b); segK.push(tall(1, high)); },
    /** what was placed, in the form that tools/steps/solid.mjs reads */ list: () => ({ insts, segs: new Float32Array(newSegs), segK, circles: new Float32Array(newCircles), cirK, lights: [] }) };
}
