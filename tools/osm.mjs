// Reads OpenStreetMap elements into lookup tables in metres of the map. Used for the whole map (city.mjs) and for the part one tile needs (build-city.mjs).
import { readFileSync } from 'node:fs'; import { inPoly } from './geom.mjs'; import { PLACE as PL } from './places.mjs'; import { stripRoads } from './strip/roads.mjs'; import { runs } from './folded.mjs';
const KX = 111320 * Math.cos(PL.lat * Math.PI / 180), KZ = 111132;
export const CAR = new Set(['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'service', 'unclassified', 'living_street', 'busway']);
export const cen = r => { let x = 0, z = 0; r.forEach(p => { x += p[0]; z += p[1]; }); return [x / r.length, z / r.length]; };
export const isBuilding = a => a.tags.building && a.tags.building !== 'no' && a.tags.historic !== 'monument', isBarrier = w => ['hedge', 'fence', 'wall', 'city_wall'].includes(w.tags.barrier);
/** Streets that run through a railway embankment (`under` in data/bridges.json). The map calls them tunnels, but here they are streets under a bridge like any other. */
/** kinds of building without walls */ const OPEN = new Set(['shelter', 'carport']);
const SPANS = Object.values(JSON.parse(readFileSync(new URL('../data/bridges.json', import.meta.url)))), UNDER = new Set(SPANS.flatMap(b => b.under || []));
/** Bridges that the map draws only as a line: number of the way → width in metres. They get an outline here. */
const LINES = new Map(SPANS.filter(b => b.width).flatMap(b => b.areas.map(a => [+a.slice(1), b.width])));
/** Outlines that hold more than one house, data/splits.json: the way keeps the first `outline`, each other becomes a way of its own with its own `id` and `tags`. Corners are `[x, z]` in metres of the map. */
const SPLITS = JSON.parse(readFileSync(new URL('../data/splits.json', import.meta.url)));
export function splitOsm(elements) { const out = [], done = new Set(); let n = 9e12; for (const e of elements) { const s = e.type === 'way' && SPLITS[e.id]; if (!s) { out.push(e); continue; } if (!done.has(e.id)) { done.add(e.id); s.nodes = s.into.map(o => { const l = o.outline.map(([x, z]) => { out.push({ type: 'node', id: ++n, lat: PL.lat - z / KZ, lon: PL.lon + x / KX }); return n; }); return [...l, l[0]]; }); s.into.forEach((o, k) => { if (o.id !== e.id) out.push({ type: 'way', id: o.id, nodes: s.nodes[k], tags: o.tags }); }); } out.push({ ...e, nodes: s.nodes[s.into.findIndex(o => o.id === e.id)] }); } return out; }
/** Points of the map that lie a little wrong: the wall of the citadel ends before the ramp of the Vanšu bridge, not on top of it, and Kuģu iela goes under the ramp of Akmens tilts at its wall. */
const MOVED = new Map([[1486487995, [-835.2, -31.6]], [1301026161, [-955.05, 935.0]]]);
function placed(e) {
  if (e.type !== 'node' || !MOVED.has(e.id)) return e;
  const [x, z] = MOVED.get(e.id);
  return { ...e, lat: PL.lat - z / KZ, lon: PL.lon + x / KX };
}
/** An element can be listed twice, once with its tags and once without: keep one, in the place of the first. */
export function mergeOsm(elements) { const seen = new Map(), out = []; for (const e of stripRoads(splitOsm(elements)).map(placed)) { const k = e.type + e.id, o = seen.get(k); if (!o) { const c = { ...e }; seen.set(k, c); out.push(c); } else { const tags = e.tags || o.tags; Object.assign(o, e); if (tags) o.tags = tags; } } for (const e of out) if (OPEN.has(e.tags?.building)) e.tags = { ...e.tags, building: 'roof' }; for (const e of out) if (e.type === 'way' && UNDER.has(e.id) && e.tags?.tunnel) { const { tunnel, layer, ...tags } = e.tags; e.tags = tags; } return out; }
/** The outline of a canal or a pond without its corners: the map draws a bank from point to point, but nobody dug it that way. */
function rounded(ring) {
  let r = ring;
  for (const most of [3, 1.5]) {
    const out = [];
    r.forEach((p, i) => {
      const a = r[(i + r.length - 1) % r.length],
        b = r[(i + 1) % r.length],
        A = Math.hypot(a[0] - p[0], a[1] - p[1]),
        B = Math.hypot(b[0] - p[0], b[1] - p[1]),
        turn = A > 0 && B > 0 ? ((p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1])) / A / B : 1;
      // hardly a bend, or the end of a quay
      if (turn > 0.998 || turn < 0.5) {
        out.push(p);
        return;
      }
      for (const [q, L] of [
        [a, A],
        [b, B],
      ]) {
        const t = Math.min(most, L * 0.3) / L;
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    });
    r = out;
  }
  return r;
}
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
  for (const w of Wy.values()) if (LINES.has(w.id)) for (const l of runs(pts(w), LINES.get(w.id) / 2)) { const r = LINES.get(w.id) / 2, side = s => l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / L * r * s, p[1] + (b[0] - a[0]) / L * r * s]; }); if (l.length > 1) areas.push({ key: 'w' + w.id, id: w.id, tags: { man_made: 'bridge' }, rings: [[...side(1), ...side(-1).reverse()]] }); }
  for (const r of Rel) { const q = relRings(r); q.outer.forEach((o, k) => areas.push({ key: 'r' + r.id + '/' + k, id: r.id, tags: r.tags || {}, rings: [o, ...q.inner.filter(h => inPoly(o, h[0][0], h[0][1]))] })); }
  const roads = [...Wy.values()].filter(w => w.tags.highway && !closed(w) || (w.tags.highway && !['pedestrian', 'footway'].includes(w.tags.highway) && w.tags.area !== 'yes'));
  for (const a of areas) if (a.tags.natural === 'water' && !/river|basin/.test(a.tags.water ?? '')) a.rings = a.rings.map(rounded);
  return { N, Wy, Rel, areas, roads, pts };
}
