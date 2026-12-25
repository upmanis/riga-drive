// Builds the city in public/world/. The map is cut into 256 m tiles, and every step of the work is done tile by tile in workers (tools/pool.mjs): first the ground and houses, here,
// then what depends on the neighbours, in tools/join-city.mjs. Results are kept in .cache/tiles of the main checkout, for all worktrees, so only what changed is worked out again. Builds wait for each other. Usage: node tools/city.mjs [preview.ppm]   FRESH=1 ignores the cache.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { myTurn, watchInputs } from './shared-cache.mjs';
await myTurn(); watchInputs(); // the rest is read only now: files may have changed while this build waited
const { joinCity } = await import('./join-city.mjs'), { CityMap, boxOf, joined, wider } = await import('./map-index.mjs'), { cen, isBarrier, isBuilding, mergeOsm } = await import('./osm.mjs'), { PLACE: PL, scale } = await import('./places.mjs'), { loadBuildings } = await import('./buildings.mjs'), { FOLDERS } = await import('./detailed.mjs'), { BRIDGES, bridgeFiles, bridgeOf } = await import('./bridges.mjs'), { Pool, filesOf } = await import('./pool.mjs'), { NX, NZ, RES, TILE, WX, WZ, X0, Z0, ownerOf } = await import('./shared.mjs'), { get, prune, sha } = await import('./store.mjs');
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a), read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));
/** metres of map around a tile that its fields must know: signs look up to 30 m around for a kerb. A park lamp further than this from a road may face another way than it would with the whole map in view. */
const MARGIN = 48;

// ---------- descriptions of houses: a file only concerns the tiles that see its building ----------
const records = loadBuildings(), folders = new Map(); // folder → hash of its files and of the code they use
for (const { detail: n } of Object.values(records)) if (n && !folders.has(n)) { const dir = new URL(n + '/', FOLDERS); folders.set(n, sha(n, ...filesOf(...readdirSync(dir).sort().map(f => new URL(f, dir))).map(f => readFileSync(f)))); }
const spanHash = new Map(), spanOf = n => { if (!spanHash.has(n)) spanHash.set(n, sha(n, ...filesOf(...bridgeFiles(n)).map(f => readFileSync(f)))); return spanHash.get(n); };
const about = osm => sha(...osm.filter(e => records[e.id]).map(e => JSON.stringify(records[e.id]) + (folders.get(records[e.id].detail) ?? '')), ...[...new Set(osm.filter(e => e.type === 'way').map(e => bridgeOf('w' + e.id)).filter(Boolean))].sort().map(spanOf));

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
    const osm = map.pick(new Set([...Wy.values()].filter(w => (isBuilding(w) || w.tags.natural === 'water') && edge(map.wayAt.box.get(w.id))).map(w => w.id)), new Set(Rel.filter(r => (isBuilding({ tags: r.tags || {} }) || r.tags?.natural === 'water') && edge(map.relAt.box.get(r.id))).map(r => r.id))); return { tile: null, core: [X0, Z0, 0, 0], win: [0, 0, 8, 8], run: {}, osm }; }
  const { core, box } = frame(k), lim = [X0, Z0, X0 + WX, Z0 + WZ], seen = wider(box, MARGIN), snap = (v, o, f) => o + f((v - o) / 2) * 2;
  const w = [Math.max(lim[0], snap(seen[0], X0, Math.floor)), Math.max(lim[1], snap(seen[1], Z0, Math.floor)), Math.min(lim[2], snap(seen[2], X0, Math.ceil)), Math.min(lim[3], snap(seen[3], Z0, Math.ceil))], osm = map.around(seen, [...new Set([...map.wayAt.find(seen)].map(id => bridgeOf('w' + id)).filter(Boolean))].flatMap(whole));
  return { tile: k.split(',').map(Number), core, win: [(w[0] - X0) * RES, (w[1] - Z0) * RES, (w[2] - w[0]) * RES, (w[3] - w[1]) * RES], osm, run: Object.fromEntries(osm.filter(e => e.type === 'way' && run.has(e.id)).map(e => [e.id, run.get(e.id)])), about: about(osm) };
}
const names = ['rim']; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) names.push(i + ',' + j);
log('map', map.osm.length, 'elements,', NX * NZ, 'tiles');

// ---------- the steps ----------
const pool = new Pool(), built = await pool.run('tile', names, jobFor), stats = {}; for (const { meta } of built.values()) { for (const [k, v] of Object.entries(meta.stats)) stats[k] = (stats[k] || 0) + v; meta.warn.forEach(w => console.log('  ' + w)); }
log('tiles', Object.entries(stats).flat().join(' '));
const [KX, KZ] = scale(PL), signs = existsSync(new URL('../data/osm-signs.json', import.meta.url)) ? read('osm-signs.json').elements.map(e => ({ ...e, p: [(e.lon - PL.lon) * KX, -(e.lat - PL.lat) * KZ] })) : [];
const { placed, designs } = await joinCity({ pool, map, built, frame, signs, about, folders, log }); await pool.close();
{ const dir = new URL('../node_modules/.cache/', import.meta.url), all = new Map([...designs.values()].flat().map(({ r, ...o }) => [JSON.stringify(o), { ...o, w: r[2], h: r[3] }])); mkdirSync(dir, { recursive: true }); writeFileSync(new URL('riga-signs.json', dir), JSON.stringify({ placed: placed(), tiles: [...all.values()] })); } // for tools/check-signs.mjs
log('worked out again:', Object.entries(pool.made).map(([k, [n, of]]) => `${k} ${n} of ${of}`).join(', '));
if (pool.unkept) console.warn(`Files in tools/, data/ or src/ changed during this build: ${pool.unkept} results were not kept, and the city may be a mix of old and new. Run it again.`);

// top-down preview for checking
if (process.argv[2]) { const w = WX, h = WZ, px = Buffer.alloc(w * h * 3); for (const [k, r] of built) { if (k === 'rim') continue; const { core: [cx, cz, cw, ch], fields: f } = get(r.parts.ground); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const i = (y * 2 * cw * 2 + x * 2) * 5, c = f[i + 4] ? [190, 150, 110] : f[i + 2] > 0 ? [60, 110, 180] : f[i] > 0 ? [60, 60, 65] : f[i + 1] > 0 ? [90, 140, 70] : f[i + 3] > 0 ? [150, 130, 140] : [205, 205, 200]; px.set(c, ((cz - Z0 + y) * w + cx - X0 + x) * 3); } } writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), px])); }
prune();
