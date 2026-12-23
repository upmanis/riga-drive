// Writes the small map shown in the corner of the screen: public/<place>.map.json, straight from the OpenStreetMap extract.
// Usage: node tools/build-map.mjs. Coordinates are decimetres in the game's own axes (x east, z south); classes match tools/build-city.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { PLACES } from './places.mjs';
const CAR = new Set(['trunk', 'trunk_link', 'primary', 'secondary', 'tertiary', 'residential', 'service', 'unclassified', 'living_street', 'busway']);
const roadW = t => { if (+t.width) return Math.min(24, +t.width); const l = +t.lanes, h = t.highway; if (h === 'service') return l ? l * 3 : 3.6; if (h === 'living_street') return 5; if (h === 'residential') return l ? Math.max(5.5, l * 3) : 6.5; return (l || 2) * 3.15 + .7; };
for (const P of Object.values(PLACES)) {
  const KX = 111320 * Math.cos(P.lat * Math.PI / 180), KZ = 111132, N = new Map(), W = new Map(), rel = [];
  for (const e of JSON.parse(readFileSync(new URL('../data/' + P.osm, import.meta.url))).elements) {
    if (e.type === 'node') N.set(e.id, [Math.round((e.lon - P.lon) * KX * 10), Math.round(-(e.lat - P.lat) * KZ * 10)]);
    else if (e.type === 'way') W.set(e.id, { tags: e.tags || W.get(e.id)?.tags || {}, nodes: e.nodes }); else rel.push(e);
  }
  const line = n => n.map(i => N.get(i)).filter(Boolean), flat = l => l.flat(), closed = w => w.nodes.length > 3 && w.nodes[0] === w.nodes.at(-1);
  const seen = l => { const xs = l.map(p => p[0] / 10), zs = l.map(p => p[1] / 10); return Math.max(...xs) > P.x0 && Math.min(...xs) < P.x0 + P.w && Math.max(...zs) > P.z0 && Math.min(...zs) < P.z0 + P.h; };
  const out = { x: P.x0, z: P.z0, w: P.w, h: P.h, names: [], grass: [], water: [], building: [], square: [], foot: [], road: [] };
  const area = (t, rings) => { if (!rings[0] || rings[0].length < 3 || !seen(rings[0])) return; const r = rings.map(flat);
    if (t.building && !['roof', 'no'].includes(t.building) && t.historic !== 'monument') out.building.push(r);
    else if (t.natural === 'water') out.water.push(r);
    else if (/grass|flowerbed|meadow/.test(t.landuse || '') || /grassland|scrub|shrubbery/.test(t.natural || '') || ['park', 'garden'].includes(t.leisure)) out.grass.push(r);
    else if (['pedestrian', 'footway'].includes(t.highway) || t['area:highway'] || t.amenity === 'parking' && t.parking !== 'underground') out.square.push(r); };
  for (const w of W.values()) if (closed(w)) area(w.tags, [line(w.nodes)]);
  for (const r of rel) { const all = []; for (const role of ['outer', 'inner']) { const s = r.members.filter(m => m.type === 'way' && (m.role || 'outer') === role && W.has(m.ref)).map(m => [...W.get(m.ref).nodes]);
    while (s.length) { const c = s.shift(); for (let go = true; go && c[0] !== c.at(-1);) { go = false; for (let k = 0; k < s.length; k++) { if (s[k][0] === c.at(-1)) c.push(...s[k].slice(1)); else if (s[k].at(-1) === c.at(-1)) c.push(...s[k].reverse().slice(1)); else continue; s.splice(k, 1); go = true; break; } } if (c[0] === c.at(-1) && c.length > 3) all.push(line(c)); } }
    if (all.length) { const big = all.findIndex(seen); if (big > 0) all.unshift(...all.splice(big, 1)); area(r.tags || {}, all); } }
  for (const w of W.values()) { const t = w.tags, l = line(w.nodes); if (!t.highway || l.length < 2 || t.tunnel || !seen(l)) continue;
    if (CAR.has(t.highway) && t.area !== 'yes') { let n = -1; if (t.name) { n = out.names.indexOf(t.name); if (n < 0) n = out.names.push(t.name) - 1; } out.road.push([Math.round(roadW(t) * 10), n, ...flat(l)]); }
    else if (/footway|path|pedestrian|cycleway|steps/.test(t.highway) && !closed(w) && t.footway !== 'crossing') out.foot.push(flat(l)); }
  const file = P.out.replace('.pack', '.map.json'), s = JSON.stringify(out); writeFileSync(new URL('../public/' + file, import.meta.url), s);
  console.log(file, (s.length / 1024).toFixed(0) + ' kB', 'roads', out.road.length, 'buildings', out.building.length, 'names', out.names.join(', '));
}
