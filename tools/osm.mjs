// Reads OpenStreetMap elements into lookup tables in metres of the map. Used for the whole map (city.mjs) and for the part one tile needs (build-city.mjs).
import { inPoly } from './geom.mjs'; import { PLACE as PL } from './places.mjs';
const KX = 111320 * Math.cos(PL.lat * Math.PI / 180), KZ = 111132;
export const CAR = new Set(['trunk', 'trunk_link', 'primary', 'secondary', 'tertiary', 'residential', 'service', 'unclassified', 'living_street', 'busway']);
export const cen = r => { let x = 0, z = 0; r.forEach(p => { x += p[0]; z += p[1]; }); return [x / r.length, z / r.length]; };
export const isBuilding = a => a.tags.building && a.tags.building !== 'no' && a.tags.historic !== 'monument', isBarrier = w => ['hedge', 'fence', 'wall', 'city_wall'].includes(w.tags.barrier);
/** An element can be listed twice, once with its tags and once without: keep one, in the place of the first. */
export function mergeOsm(elements) { const seen = new Map(), out = []; for (const e of elements) { const k = e.type + e.id, o = seen.get(k); if (!o) { const c = { ...e }; seen.set(k, c); out.push(c); } else { const tags = e.tags || o.tags; Object.assign(o, e); if (tags) o.tags = tags; } } return out; }
export function readOsm(osm) {
  const N = new Map(), Wy = new Map(), Rel = [];
  for (const e of osm) if (e.type === 'node') N.set(e.id, { id: e.id, tags: e.tags || {}, p: [(e.lon - PL.lon) * KX, -(e.lat - PL.lat) * KZ] }); else if (e.type === 'way') Wy.set(e.id, { id: e.id, tags: e.tags || {}, nodes: e.nodes }); else if (e.type === 'relation') Rel.push(e);
  const pts = w => w.nodes.map(i => N.get(i)?.p).filter(Boolean), closed = w => w.nodes.length > 3 && w.nodes[0] === w.nodes.at(-1), ring = w => pts(w).slice(0, -1);
  function relRings(r) { // stitch multipolygon members into closed rings
    const out = { outer: [], inner: [] };
    for (const role of ['outer', 'inner']) {
      let segs = r.members.filter(m => m.type === 'way' && (m.role || 'outer') === role && Wy.has(m.ref)).map(m => [...Wy.get(m.ref).nodes]);
      while (segs.length) { let c = segs.shift(), go = true; while (c[0] !== c.at(-1) && go) { go = false; for (let k = 0; k < segs.length; k++) { const s = segs[k]; if (s[0] === c.at(-1)) c.push(...s.slice(1)); else if (s.at(-1) === c.at(-1)) c.push(...s.reverse().slice(1)); else continue; segs.splice(k, 1); go = true; break; } }
        if (c[0] === c.at(-1) && c.length > 3) out[role].push(c.slice(0, -1).map(i => N.get(i).p)); }
    }
    return out;
  }
  const areas = []; // {rings:[outer,...inner], tags}; key names one of them, as a relation can have several outlines
  for (const w of Wy.values()) if (closed(w) && pts(w).length === w.nodes.length) areas.push({ key: 'w' + w.id, id: w.id, tags: w.tags, rings: [ring(w)] });
  for (const r of Rel) { const q = relRings(r); q.outer.forEach((o, k) => areas.push({ key: 'r' + r.id + '/' + k, id: r.id, tags: r.tags || {}, rings: [o, ...q.inner.filter(h => inPoly(o, h[0][0], h[0][1]))] })); }
  const roads = [...Wy.values()].filter(w => w.tags.highway && !closed(w) || (w.tags.highway && !['pedestrian', 'footway'].includes(w.tags.highway) && w.tags.area !== 'yes'));
  return { N, Wy, Rel, areas, roads, pts };
}
