// Builds public/city.pack. The map is cut into 256 m tiles, built side by side in workers and kept in node_modules/.cache/tiles under a hash of everything
// that goes into them, so only tiles that changed are built again. Usage: node tools/city.mjs [preview.ppm]   FRESH=1 ignores the cache.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, utimesSync } from 'node:fs'; import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto'; import { availableParallelism } from 'node:os'; import { fileURLToPath } from 'node:url'; import { Worker } from 'node:worker_threads';
import { deserialize } from 'node:v8'; import { promisify } from 'node:util'; import { inflateRaw } from 'node:zlib';
import { joinCity, ownerOf, RES, TILE } from './build-city.mjs'; import { cen, isBarrier, isBuilding, mergeOsm, readOsm } from './osm.mjs'; import { PLACE as PL } from './places.mjs'; import { loadBuildings } from './buildings.mjs';
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a), inflate = promisify(inflateRaw);
const sha = (...a) => { const h = createHash('sha1'); a.forEach(q => h.update(q).update('\0')); return h.digest('hex'); };
const DIR = fileURLToPath(new URL('../node_modules/.cache/tiles/', import.meta.url)), KEEP = 1e9; mkdirSync(DIR, { recursive: true });
/** metres of map around a tile that its fields must know: signs look up to 30 m around for a kerb. A park lamp further than this from a road may face another way than it would with the whole map in view. */
const MARGIN = 48;

// ---------- what every tile depends on: the code that build-city.mjs imports at the top, and the JSON files that code reads by name ----------
const files = new Set(), follow = u => { if (files.has(u.href)) return; files.add(u.href); if (!u.href.endsWith('.mjs')) return; const s = readFileSync(u, 'utf8'); for (const m of s.matchAll(/from '(\.[^']+)'|new URL\('([^'`]+\.json)', import\.meta\.url\)/g)) follow(new URL(m[1] || m[2], u)); };
follow(new URL('./build-city.mjs', import.meta.url));
const CODE = sha(...[...files].sort().map(f => readFileSync(new URL(f))), readFileSync(new URL('../node_modules/earcut/package.json', import.meta.url)), process.env.BRANDS ?? '', process.version);
/** hand-described house fronts: a file only concerns the tile with its building */
const facades = new Map(), FD = new URL('../data/facades/', import.meta.url); for (const d of readdirSync(FD, { withFileTypes: true })) if (d.isDirectory()) for (const n of readdirSync(new URL(d.name + '/', FD)).sort()) if (n.endsWith('.json')) { const s = readFileSync(new URL(d.name + '/' + n, FD), 'utf8'), id = JSON.parse(s).building; facades.set(id, (facades.get(id) || '') + n + s); }

for (const [id, r] of Object.entries(loadBuildings())) facades.set(+id, (facades.get(+id) || '') + JSON.stringify(r)); // records of the building kit; a neighbour's height matters too, and it is in the job's map

// ---------- the map, and the piece of it each tile needs ----------
const osm = mergeOsm(JSON.parse(readFileSync(new URL('../data/' + PL.osm, import.meta.url))).elements), map = readOsm(osm), { N, Wy, Rel, areas, roads, pts } = map;
const boxOf = l => { const b = [1e9, 1e9, -1e9, -1e9]; for (const p of l) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } return b; }, join = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const wayBox = new Map([...Wy.values()].map(w => [w.id, boxOf(pts(w))])), relBox = new Map(Rel.map(r => [r.id, r.members.filter(m => m.type === 'way' && wayBox.has(m.ref)).map(m => wayBox.get(m.ref)).reduce(join, [1e9, 1e9, -1e9, -1e9])]));
const reach = new Map(), need = (p, b) => { const k = ownerOf(...p).join(); reach.set(k, reach.has(k) ? join(reach.get(k), b) : b); }; // whole buildings and walls belong to one tile, which must see all of them
for (const a of areas) if (isBuilding(a)) need(cen(a.rings[0]), boxOf(a.rings[0]));
for (const w of Wy.values()) if (isBarrier(w)) { const l = pts(w); for (let i = 0; i + 1 < l.length; i++) need([(l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2], boxOf([l[i], l[i + 1]])); }
const run = {}; { let r = 0; for (const w of roads) if (w.tags.name === 'Brīvības bulvāris') { run[w.id] = r; const l = pts(w); for (let i = 0; i + 1 < l.length; i++) { const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]); if (L >= 1) r = (r + L) % 25; } } }
const place = new Map(osm.map((e, i) => [e.type + e.id, i])), relOf = new Map(Rel.map(r => [r.id, r]));
function pick(ways, rels, nodes) { // elements in the order of the map, with every point their ways need
  for (const id of rels) for (const m of relOf.get(id).members) if (m.type === 'way' && Wy.has(m.ref)) ways.add(m.ref); for (const id of ways) for (const n of Wy.get(id).nodes) nodes.add(n);
  return [['node', nodes], ['way', ways], ['relation', rels]].flatMap(([t, ids]) => [...ids].map(id => place.get(t + id))).filter(i => i !== undefined).sort((a, b) => a - b).map(i => osm[i]);
}
function jobFor(tile, margin = MARGIN) {
  const lim = [PL.x0, PL.z0, PL.x0 + PL.w, PL.z0 + PL.h], x = PL.x0 + tile[0] * TILE, z = PL.z0 + tile[1] * TILE, core = [x, z, Math.min(TILE, lim[2] - x), Math.min(TILE, lim[3] - z)];
  const inner = [x, z, x + core[2], z + core[3]], b = reach.has(tile.join()) ? join(inner, reach.get(tile.join())) : inner, snap = (v, o, f) => o + f((v - o) / 2) * 2;
  const w = [Math.max(lim[0], snap(b[0] - margin, PL.x0, Math.floor)), Math.max(lim[1], snap(b[1] - margin, PL.z0, Math.floor)), Math.min(lim[2], snap(b[2] + margin, PL.x0, Math.ceil)), Math.min(lim[3], snap(b[3] + margin, PL.z0, Math.ceil))];
  const seen = [b[0] - margin, b[1] - margin, b[2] + margin, b[3] + margin], hit = q => q[0] <= seen[2] && q[2] >= seen[0] && q[1] <= seen[3] && q[3] >= seen[1];
  const ways = new Set([...wayBox].filter(([, q]) => hit(q)).map(([id]) => id)), rels = new Set([...relBox].filter(([, q]) => hit(q)).map(([id]) => id)), nodes = new Set([...N.values()].filter(n => hit([...n.p, ...n.p])).map(n => n.id));
  return { tile, core, win: [(w[0] - PL.x0) * RES, (w[1] - PL.z0) * RES, (w[2] - w[0]) * RES, (w[3] - w[1]) * RES], osm: pick(ways, rels, nodes), run: Object.fromEntries(Object.entries(run).filter(([id]) => ways.has(+id))) };
}
const rimJob = () => ({ tile: null, core: [PL.x0, PL.z0, 0, 0], win: [0, 0, 8, 8], run: {}, osm: pick(new Set([...Wy.values()].filter(isBuilding).map(w => w.id)), new Set(Rel.filter(r => isBuilding({ tags: r.tags || {} })).map(r => r.id)), new Set()) });
const keyOf = job => sha(CODE, JSON.stringify(job), ...(job.tile ? job.osm.filter(e => facades.has(e.id)).map(e => facades.get(e.id)) : [])), fileOf = key => DIR + key + '.bin';

const jobs = [rimJob()]; for (let j = 0; j * TILE < PL.h; j++) for (let i = 0; i * TILE < PL.w; i++) jobs.push(jobFor([i, j]));
const todo = [], done = jobs.map(() => null); jobs.forEach((job, k) => { const f = fileOf(keyOf(job)); done[k] = f; if (process.env.FRESH || !existsSync(f)) todo.push({ job, k }); });
log('map', osm.length, 'elements,', jobs.length, 'tiles,', todo.length, 'to build');

// ---------- build what is missing ----------
if (todo.length) await new Promise((ok, no) => {
  todo.sort((a, b) => a.job.win[2] * a.job.win[3] - b.job.win[2] * b.job.win[3]); // the largest is taken first, from the end
  let busy = 0; const n = Math.min(todo.length, 6, Math.max(1, availableParallelism() - 2)), all = [], stop = e => { all.forEach(w => w.terminate()); no(e); };
  const next = w => { const t = todo.pop(); w.t = t; if (t) { busy++; w.postMessage({ job: t.job, file: done[t.k] }); } else if (!busy) { all.forEach(w => w.terminate()); ok(); } };
  for (let i = 0; i < n; i++) { const w = new Worker(new URL('./tile-worker.mjs', import.meta.url)); all.push(w); w.on('error', e => { e.message = `tile ${w.t?.job.tile}: ${e.message}`; stop(e); });
    w.on('message', () => { busy--; next(w); }); next(w); }
});
const now = new Date(), parts = await Promise.all(done.map(async f => { utimesSync(f, now, now); return deserialize(await inflate(await readFile(f))); }));
log('tiles', Object.entries(parts.reduce((s, p) => { for (const k in p.stats) s[k] = (s[k] || 0) + p.stats[k]; return s; }, {})).flat().join(' ')); parts.forEach(p => p.warn.forEach(w => console.log('  ' + w)));
await joinCity(parts, map, log);

// ---------- keep the cache under a gigabyte, oldest out first ----------
{ let sum = 0; for (const f of readdirSync(DIR).map(n => ({ f: DIR + n, s: statSync(DIR + n) })).sort((a, b) => b.s.mtimeMs - a.s.mtimeMs)) if ((sum += f.s.size) > KEEP && !done.includes(f.f)) unlinkSync(f.f); }
