// Writes the small map shown in the corner of the screen, straight from the OpenStreetMap extract: public/world/map/I_J.json, one file per 512 m square, and
// overview.json with the streets, parks and water of the whole city for the big map.
// Usage: node tools/build-map.mjs. Coordinates are decimetres in the game's own axes (x east, z south); classes match tools/build-city.mjs.
import { mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { PLACE as P } from './places.mjs';
const CAR = new Set(['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'service', 'unclassified', 'living_street', 'busway']);
const roadW = t => { if (+t.width) return Math.min(24, +t.width); const l = +t.lanes, h = t.highway; if (h === 'service') return l ? l * 3 : 3.6; if (h === 'living_street') return 5; if (h === 'residential') return l ? Math.max(5.5, l * 3) : 6.5; return (l || 2) * 3.15 + .7; };
{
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
  const S = 512, dir = new URL('../public/world/map/', import.meta.url), flatBox = (l, from = 0) => { const b = [1e9, 1e9, -1e9, -1e9]; for (let i = from; i < l.length; i += 2) { b[0] = Math.min(b[0], l[i]); b[1] = Math.min(b[1], l[i + 1]); b[2] = Math.max(b[2], l[i]); b[3] = Math.max(b[3], l[i + 1]); } return b; }; mkdirSync(dir, { recursive: true });
  const areas = ['grass', 'water', 'building', 'square'], boxes = Object.fromEntries([...areas.map(k => [k, out[k].map(a => flatBox(a[0]))]), ['foot', out.foot.map(l => flatBox(l))], ['road', out.road.map(l => flatBox(l, 2))]]), keep = new Set(['overview.json']), kb = o => { const s = JSON.stringify(o); return [s, s.length / 1024]; }; let sum = 0;
  // everything that reaches into a square, with some room to spare: a street that ends just outside is still drawn with its full width
  for (let j = 0; j * S < P.h; j++) for (let i = 0; i * S < P.w; i++) { const x = P.x0 + i * S, z = P.z0 + j * S; if (!P.boxes.some(([a, b, w, h]) => a < x + S && a + w > x && b < z + S && b + h > z)) continue; const hit = b => b[2] / 10 > x - 25 && b[0] / 10 < x + S + 25 && b[3] / 10 > z - 25 && b[1] / 10 < z + S + 25, c = Object.fromEntries(Object.entries(boxes).map(([k, l]) => [k, out[k].filter((_, n) => hit(l[n]))])); const names = []; c.road = c.road.map(l => { if (l[1] < 0) return l; let n = names.indexOf(out.names[l[1]]); if (n < 0) n = names.push(out.names[l[1]]) - 1; return [l[0], n, ...l.slice(2)]; }); const [s, k] = kb({ x, z, w: Math.min(S, P.x0 + P.w - x), h: Math.min(S, P.z0 + P.h - z), names, ...c }); sum += k; keep.add(`${i}_${j}.json`); writeFileSync(new URL(`${i}_${j}.json`, dir), s); }
  const thin = l => { const o = l.slice(0, 2); for (let i = 2; i < l.length; i += 2) if (i === l.length - 2 || Math.hypot(l[i] - o.at(-2), l[i + 1] - o.at(-1)) > 40) o.push(l[i], l[i + 1]); return o; }, large = l => l.filter(a => { const b = flatBox(a[0]); return (b[2] - b[0]) * (b[3] - b[1]) > 4e5; }).map(a => a.map(thin)), [s, k] = kb({ x: P.x0, z: P.z0, w: P.w, h: P.h, cell: S, names: out.names, grass: large(out.grass), water: large(out.water), building: [], square: [], foot: [], road: out.road.filter(l => l[1] >= 0).map(l => [l[0], l[1], ...thin(l.slice(2))]) }); writeFileSync(new URL('overview.json', dir), s); for (const f of readdirSync(dir)) if (/^\d+_\d+\.json$/.test(f) && !keep.has(f)) unlinkSync(new URL(f, dir)); // of an earlier map
  console.log('small map', sum.toFixed(0) + ' kB in squares, overview', k.toFixed(0) + ' kB', 'roads', out.road.length, 'buildings', out.building.length, 'names', out.names.join(', '));
}
