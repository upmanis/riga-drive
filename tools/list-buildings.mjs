// Lists the buildings of one district with everything the map knows. Usage: node tools/list-buildings.mjs old-town|centre|north|castle|left-bank|south-old-town|south|east|avoti|latgale|vienibas|ulmana-bierini|ulmana-pleskodale|ulmana-west|airport > list.json
import { readFileSync } from 'node:fs'; import { splitOsm } from './osm.mjs'; import { PLACE as P, scale } from './places.mjs'; import { inside } from './shared.mjs';
const E = splitOsm(JSON.parse(readFileSync(new URL('../data/' + P.osm, import.meta.url))).elements), [KX, KZ] = scale(P), N = new Map(), W = new Map();
for (const e of E) if (e.type === 'node') N.set(e.id, [(e.lon - P.lon) * KX, -(e.lat - P.lat) * KZ]); else if (e.type === 'way' && (!W.has(e.id) || e.tags)) W.set(e.id, e);
const cen = r => [0, 1].map(k => r.reduce((a, p) => a + p[k], 0) / r.length), area = r => Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
/** The strip to the airport, outside the first box of tools/places.mjs, from east to west. */
const STRIP = [['vienibas', -2264], ['ulmana-bierini', -3400], ['ulmana-pleskodale', -4824], ['ulmana-west', -7384], ['airport', -1e9]];
const [CX, CZ, CW, CH] = P.boxes[0], inCity = ([x, z]) => x >= CX - 20 && x <= CX + CW + 20 && z >= CZ - 20 && z <= CZ + CH + 20;
/** Every building stands in exactly one district. */
export const district = ([x, z]) => !inCity([x, z]) ? STRIP.find(s => x > s[1])[0] : x > 1084 ? (z < 512 ? 'avoti' : 'latgale') : x < -850 ? 'left-bank' : x < -536 && z < 460 ? 'castle' : x > 528 && z < 460 ? 'east' : z > 460 ? (x < 0 ? 'south-old-town' : 'south') : z > -60 ? 'old-town' : z > -570 ? 'centre' : 'north';
export const buildings = []; const seen = new Set();
const add = (id, tags, ways) => { if (!tags?.building || tags.building === 'no' || seen.has(id)) return; const r = ways.flatMap(w => W.get(w)?.nodes || []).map(i => N.get(i)).filter(Boolean); if (r.length < 3) return; const c = cen(r); if (!inside(c, -20) && !inside(cen(r.slice(1)), -20)) return; /* closed ways repeat their first corner, tile-houses.mjs counts it once */ seen.add(id); buildings.push({ id, district: district(c), x: +c[0].toFixed(1), z: +c[1].toFixed(1), area: Math.round(area(r)), tags }); };
for (const e of E) if (e.type === 'relation') add(e.id, e.tags, (e.members || []).filter(m => m.type === 'way' && m.role !== 'inner').map(m => m.ref)); for (const w of W.values()) add(w.id, w.tags, [w.id]);
if (process.argv[1]?.endsWith('list-buildings.mjs')) { const l = buildings.filter(b => !process.argv[2] || b.district === process.argv[2]); console.log(JSON.stringify(l, null, 1)); console.error(l.length, 'buildings'); }
