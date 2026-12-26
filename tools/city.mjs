// Builds the city in public/world/. The map is cut into 256 m tiles, and every step of the work is done tile by tile in workers (tools/pool.mjs): first the ground and houses, here,
// then what depends on the neighbours, in tools/join-city.mjs. Results are kept in .cache/tiles of the main checkout, for all worktrees, so only what changed is worked out again. Builds wait for each other.
// Usage: node tools/city.mjs [preview.ppm] [--near PLACE]   FRESH=1 ignores the cache. --near builds only the tiles around a place, for a quick look: see nearTiles below.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import { NEAR_ONLY } from './check-whole.mjs'; import { myTurn, watchInputs } from './shared-cache.mjs';
import { shareShapes } from './shared-shapes.mjs';
await myTurn(); shareShapes(); watchInputs(); // the rest is read only now: files may have changed while this build waited
const { joinCity } = await import('./join-city.mjs'), { CityMap, boxOf, joined, wider } = await import('./map-index.mjs'), { cen, isBarrier, isBuilding, mergeOsm } = await import('./osm.mjs'), { AREAS, PLACE: PL, scale } = await import('./places.mjs'), { loadBuildings } = await import('./buildings.mjs'), { FOLDERS } = await import('./detailed.mjs'), { BRIDGES, bridgeFiles, bridgeOf } = await import('./bridges.mjs'), { Pool, filesOf } = await import('./pool.mjs'), { NX, NZ, RES, TILE, WX, WZ, X0, Z0, ownerOf } = await import('./shared.mjs'), { get, prune, sha } = await import('./store.mjs');
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a), read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));
/** metres of map around a tile that its fields must know: signs look up to 30 m around for a kerb. A park lamp further than this from a road may face another way than it would with the whole map in view. */
const MARGIN = 48;

// ---------- descriptions of houses: a file only concerns the tiles that see its building ----------
const records = loadBuildings(), folders = new Map(); // folder → hash of its files and of the code they use
for (const { detail: n } of Object.values(records)) if (n && !folders.has(n)) { const dir = new URL(n + '/', FOLDERS); folders.set(n, sha(n, ...filesOf(...readdirSync(dir).sort().map(f => new URL(f, dir))).map(f => readFileSync(f)))); }
const spanHash = new Map(), spanOf = n => { if (!spanHash.has(n)) spanHash.set(n, sha(n, ...filesOf(...bridgeFiles(n)).map(f => readFileSync(f)))); return spanHash.get(n); };
const aboutHouses = osm => sha(...osm.filter(e => records[e.id]).map(e => JSON.stringify(records[e.id]) + (folders.get(records[e.id].detail) ?? ''))), aboutBridges = osm => sha(...[...new Set(osm.filter(e => e.type === 'way').map(e => bridgeOf('w' + e.id)).filter(Boolean))].sort().map(spanOf)), about = osm => sha(aboutHouses(osm), aboutBridges(osm));

// ---------- the map, and the piece of it each tile needs ----------
const map = new CityMap(mergeOsm(read(PL.osm).elements)), { Wy, Rel, areas, roads, pts } = map;
const reach = new Map(), need = (p, b) => { const k = ownerOf(...p).join(); reach.set(k, reach.has(k) ? joined(reach.get(k), b) : b); }; // whole buildings and walls belong to one tile, which must see all of them
for (const a of areas) if (isBuilding(a)) need(cen(a.rings[0]), boxOf(a.rings[0]));
for (const w of Wy.values()) if (isBarrier(w)) { const l = pts(w); for (let i = 0; i + 1 < l.length; i++) need([(l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2], boxOf([l[i], l[i + 1]])); }
/** What the model of a bridge may ask for, wherever on the bridge a tile lies: all its outlines, and the streets and tracks around them. */
const wholeOf = new Map(); function whole(n) { if (!wholeOf.has(n)) { const own = BRIDGES[n].areas.map(k => +k.slice(1)).filter(id => Wy.has(id)); wholeOf.set(n, own.length ? [...own, ...map.ways(wider(own.map(id => map.wayAt.box.get(id)).reduce(joined), 12), w => w.tags.highway || w.tags.railway).map(w => w.id)] : []); } return wholeOf.get(n); }
const run = new Map(); { let r = 0; for (const w of roads) if (w.tags.name === 'Brīvības bulvāris') { run.set(w.id, r); const l = pts(w); for (let i = 0; i + 1 < l.length; i++) { const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]); if (L >= 1) r = (r + L) % 25; } } }
/** the square of a tile, and the box of everything it owns */
function frame(k) { const [i, j] = k.split(',').map(Number), x = X0 + i * TILE, z = Z0 + j * TILE, core = [x, z, Math.min(TILE, X0 + WX - x), Math.min(TILE, Z0 + WZ - z)], inner = [x, z, x + core[2], z + core[3]]; return { core, box: reach.has(k) ? joined(inner, reach.get(k)) : inner }; }
function jobFor(k) {
  if (k === 'rim') { const lim = wider([X0, Z0, X0 + WX, Z0 + WZ], -8), edge = b => b[0] < lim[0] || b[1] < lim[1] || b[2] > lim[2] || b[3] > lim[3]; // the houses invented outside keep clear of those at the edge; the others do not matter
    const osm = map.pick(new Set([...Wy.values()].filter(w => (isBuilding(w) || w.tags.natural === 'water') && edge(map.wayAt.box.get(w.id))).map(w => w.id)), new Set(Rel.filter(r => (isBuilding({ tags: r.tags || {} }) || r.tags?.natural === 'water') && edge(map.relAt.box.get(r.id))).map(r => r.id))); return { tile: null, core: [X0, Z0, 0, 0], win: [0, 0, 8, 8], osm }; }
  const { core, box } = frame(k), lim = [X0, Z0, X0 + WX, Z0 + WZ], seen = wider(box, MARGIN), snap = (v, o, f) => o + f((v - o) / 2) * 2;
  const w = [Math.max(lim[0], snap(seen[0], X0, Math.floor)), Math.max(lim[1], snap(seen[1], Z0, Math.floor)), Math.min(lim[2], snap(seen[2], X0, Math.ceil)), Math.min(lim[3], snap(seen[3], Z0, Math.ceil))], osm = map.around(seen, [...new Set([...map.wayAt.find(seen)].map(id => bridgeOf('w' + id)).filter(Boolean))].flatMap(whole));
  return { tile: k.split(',').map(Number), core, win: [(w[0] - X0) * RES, (w[1] - Z0) * RES, (w[2] - w[0]) * RES, (w[3] - w[1]) * RES], osm };
}
const names = ['rim']; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) names.push(i + ',' + j);
/** The tiles around a place, three by three. It can be 'monument', an area of tools/places.mjs ('alberta'), a folder in data/buildings/detailed/ or a point in metres of the map ('120,-340'). */
function nearTiles(place) {
  const folder = areas.find(a => records[a.id]?.detail === place), street = AREAS[place]?.street && roads.find(w => w.tags.name === AREAS[place].street && pts(w).length), xy = place?.match(/^(-?[\d.]+),(-?[\d.]+)$/), p = place === 'monument' ? PL.monument : folder ? cen(folder.rings[0]) : street ? cen(pts(street)) : xy && [+xy[1], +xy[2]];
  if (!p) { console.error(`--near ${place ?? ''}: use monument, ${Object.keys(AREAS).join(', ')}, a folder in data/buildings/detailed/, or x,z in metres`); process.exit(1); }
  const [i, j] = ownerOf(...p); return new Set(names.filter(n => { const [a, b] = n.split(',').map(Number); return Math.abs(a - i) <= 1 && Math.abs(b - j) <= 1; }));
}
const args = process.argv.slice(2), at = args.indexOf('--near'), near = at < 0 ? undefined : nearTiles(args.splice(at, 2)[1]);
if (near) { if (!existsSync(new URL('../node_modules/.cache/last-city.json', import.meta.url))) { console.error('--near needs a whole city to start from: run npm run city once'); process.exit(1); } writeFileSync(NEAR_ONLY, [...near].join(' ')); } // from now on the city may be a mix of old and new
log('map', map.osm.length, 'elements,', NX * NZ, 'tiles');

// ---------- the steps ----------
const pool = new Pool(near), jobs = new Map(), jobOf = k => { let j = jobs.get(k); if (!j) jobs.set(k, j = jobFor(k)); return j; }, ground = await pool.run('base', names, jobOf); log('ground');
const houses = await pool.run('houses', names, k => ({ ...jobOf(k), masks: ground.get(k).parts.masks, about: k === 'rim' ? '' : aboutHouses(jobOf(k).osm) })); log('houses');
const built = await pool.run('tile', names, k => { const job = jobOf(k), { meta: { stats, low }, parts } = houses.get(k); jobs.delete(k); return { ...job, run: Object.fromEntries(job.osm.filter(e => e.type === 'way' && run.has(e.id)).map(e => [e.id, run.get(e.id)])), about: k === 'rim' ? '' : aboutBridges(job.osm), ground: ground.get(k).parts, houses: parts, stats, low: Object.fromEntries(low.map(n => [n, folders.get(n)])) }; }), stats = {}; for (const { meta } of built.values()) { for (const [k, v] of Object.entries(meta.stats)) stats[k] = (stats[k] || 0) + v; meta.warn.forEach(w => console.log('  ' + w)); }
log('tiles', Object.entries(stats).flat().join(' '));
const [KX, KZ] = scale(PL), signs = existsSync(new URL('../data/osm-signs.json', import.meta.url)) ? read('osm-signs.json').elements.map(e => ({ ...e, p: [(e.lon - PL.lon) * KX, -(e.lat - PL.lat) * KZ] })) : [];
const { placed, designs } = await joinCity({ pool, map, built, frame, signs, about, folders, log }); await pool.close(); pool.remember(); if (!near) rmSync(NEAR_ONLY, { force: true });
{ const dir = new URL('../node_modules/.cache/', import.meta.url), all = new Map([...designs.values()].flat().map(({ r, ...o }) => [JSON.stringify(o), { ...o, w: r[2], h: r[3] }])); mkdirSync(dir, { recursive: true }); writeFileSync(new URL('riga-signs.json', dir), JSON.stringify({ placed: placed(), tiles: [...all.values()] })); } // for tools/check-signs.mjs
log('worked out again:', Object.entries(pool.made).map(([k, [n, of]]) => `${k} ${n} of ${of}`).join(', '));
if (near) console.log(`Only the tiles ${[...near].join(' ')} are up to date; the others are from an earlier build. Run npm run city for the whole city, before you check anything else or release it.`);
if (pool.unkept) console.warn(`Files in tools/, data/ or src/ changed during this build: ${pool.unkept} results were not kept, and the city may be a mix of old and new. Run it again.`);

// top-down preview for checking
if (args[0]) { const w = WX, h = WZ, px = Buffer.alloc(w * h * 3); for (const [k, r] of built) { if (k === 'rim') continue; const { core: [cx, cz, cw, ch], fields: f } = get(r.parts.ground); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const i = (y * 2 * cw * 2 + x * 2) * 5, c = f[i + 4] ? [190, 150, 110] : f[i + 2] > 0 ? [60, 110, 180] : f[i] > 0 ? [60, 60, 65] : f[i + 1] > 0 ? [90, 140, 70] : f[i + 3] > 0 ? [150, 130, 140] : [205, 205, 200]; px.set(c, ((cz - Z0 + y) * w + cx - X0 + x) * 3); } } writeFileSync(args[0], Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), px])); }
prune();
