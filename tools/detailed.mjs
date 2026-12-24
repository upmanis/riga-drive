// Buildings with more detail than a record can hold: one folder each in data/buildings/detailed/, named in the building's record as "detail". How to write one: "Building models" in README.md.
// A folder is only read by the tiles that see its building. This file must therefore never name one in a plain import, or a change to it would rebuild every tile.
import { existsSync, readFileSync, readdirSync } from 'node:fs'; import { loadBuildings } from './buildings.mjs'; import { addCarvings } from './carvings.mjs'; import { buildDescribed } from './described.mjs'; import { hex } from './geom.mjs'; import { AREAS, toMap } from './places.mjs';
export const FOLDERS = new URL('../data/buildings/detailed/', import.meta.url);
const RECORDS = loadBuildings(), loaded = new Map();
/** The folder of a building, by its map ID, or nothing. */
export const folderOf = id => RECORDS[id]?.detail;
export const frontsIn = name => readdirSync(new URL(name + '/', FOLDERS)).filter(n => /^front.*\.json$/.test(n)).sort();
/** Described fronts as a model: one front*.json per street front. */
function described(name) {
  const list = frontsIn(name).map(n => JSON.parse(readFileSync(new URL(`${name}/${n}`, FOLDERS)))); if (!list.length) throw new Error(`data/buildings/detailed/${name}: neither model.mjs nor front.json`);
  return { id: list[0].building, replaces: 'fronts', eave: Math.max(...list.map(d => d.eave_m)), wall: hex(list[0].wall), fronts: list.map(d => { const at = d.area ? toMap(AREAS[d.area]) : p => p; return [at(d.from), at(d.to), f => buildDescribed(f, d)]; }) };
}
/** The model in a folder. Its own carvings are known from then on. */
export function load(name) {
  if (!loaded.has(name)) loaded.set(name, (async () => { const file = new URL(name + '/model.mjs', FOLDERS), m = existsSync(file) ? (await import(file)).default : described(name); if (m.carvings) addCarvings(...m.carvings); return m; })());
  return loaded.get(name);
}
/** What the elements of a map need: which houses the kit leaves out, which bring their own signs, and the table of fronts for tools/fronts.mjs. */
export async function detailsFor(osm) {
  const names = [...new Set(osm.filter(e => e.type !== 'node').map(e => folderOf(e.id)).filter(Boolean))].sort(), models = await Promise.all(names.map(load)), HERO = {}, whole = models.filter(m => m.replaces === 'building'), fronts = models.filter(m => m.replaces === 'fronts');
  for (const m of fronts) HERO[m.id] = { h: m.eave, col: m.wall, walls: m.fronts };
  return { whole, skip: new Set(whole.flatMap(m => [m.id, ...(m.parts ?? [])])), ownSigns: new Set(fronts.filter(m => m.ownSigns).map(m => m.id)), HERO };
}
