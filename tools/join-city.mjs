// From finished tiles to the files in public/world/. Whatever depends on the neighbours (spacing of lamps, signs, lanes, paths) is worked out tile by tile as well: each step in
// tools/steps/ gets one tile, and the results of earlier steps for the tiles around it. Here is only the order of the steps, who needs what, and the few things that belong to the whole city:
// which junctions have lights, which lanes and paths lead somewhere, the list of all kinds of models, and the largest numbers that the game must make room for.
import { REGION, SIGNS_W, World, signRoom } from './world-files.mjs'; import { AREAS, PLACE as PL, areaAt } from './places.mjs'; import { KERB, NX, NZ, TILE, WX, WZ, X0, Z0, atEnd, inside, ownerOf } from './shared.mjs'; import { load } from './detailed.mjs'; import { boxOf, passed, wider } from './map-index.mjs'; import { LOOK } from './signage.mjs'; import { get } from './store.mjs'; import { UNIT, spans } from './terrain.mjs';
import { jobsOf } from './steps/cars.mjs';
import { SIDE, WIDE, isHouse, walkKind } from './steps/walk.mjs'; import { networks, strongest } from './streets.mjs'; import { forCars } from './traffic/open.mjs'; import { junctionsOf } from './traffic/signals.mjs'; import { tramLines } from './trams.mjs';
const ij = k => k.split(',').map(Number), add = (to, from) => { for (const [k, v] of Object.entries(from ?? {})) to[k] = (to[k] ?? 0) + v; return to; }, sum = results => [...results.values()].reduce((s, r) => add(s, r.meta.stats), {});
/** Tiles of the same round are never next to each other. */
const roundOf = k => { const [i, j] = ij(k); return i % 2 + j % 2 * 2; };
/** built: Map of 'i,j' or 'rim' → the result of step tile; frame(k): the square of a tile and the box of everything it owns; signs: the elements of data/osm-signs.json, with their places as p; about(osm): a hash of the descriptions of the houses in it; folders: Map of the buildings with a folder of their own → its hash */
export async function joinCity({ pool, map, built, frame, signs, about, folders, log }) {
  const keys = [...built.keys()].filter(k => k !== 'rim'), known = new Set(keys), ring = k => { const [i, j] = ij(k), out = []; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (known.has((i + a) + ',' + (j + b))) out.push((i + a) + ',' + (j + b)); return out; };
  const part = (results, k, name = 'list') => results.get(k).parts[name], from = (ks, f) => Object.fromEntries(ks.map(k => [k, f(k)]));
  const atEdge = k => atEnd(...ij(k));
  /** a step in which each tile sees what its neighbours did in earlier rounds */ const rounds = async (step, jobOf) => { const done = new Map(); for (let r = 0; r < 4; r++) for (const [k, v] of await pool.run(step, keys.filter(k => roundOf(k) === r), k => jobOf(k, ring(k).filter(q => roundOf(q) < r).map(q => done.get(q))))) done.set(k, v); return done; };

  const furnish = await rounds('furnish', (k, before) => ({ marks: part(built, k, 'marks'), around: ring(k).filter(q => q !== k).map(q => part(built, q, 'marks')), before: before.map(r => r.parts.lamps) })); log('furniture', JSON.stringify(sum(furnish)));

  const signed = await rounds('signs', (k, before) => { const { core, box } = frame(k), osm = map.around(wider(box, 160)), b = wider(box, 32); return { tile: ij(k), core, osm, about: about(osm), signs: signs.filter(e => e.p[0] > b[0] && e.p[0] < b[2] && e.p[1] > b[1] && e.p[1] < b[3]).map(({ p, ...e }) => e), near: from(ring(k), q => ({ geom: part(built, q, 'geom'), ground: part(built, q, 'ground'), list: part(built, q), furnish: part(furnish, q) })), before: before.map(r => r.parts.done) }; }); log('signs', JSON.stringify(sum(signed)));

  const groups = junctionsOf({ N: map.N, roads: map.roads, inside }), groupsOf = new Map(); for (const g of groups) for (const k of new Set(g.map(id => ownerOf(...map.N.get(id).p)).flatMap(o => ring(o.join())))) (groupsOf.get(k) ?? groupsOf.set(k, []).get(k)).push(g); // a car stops up to 30 m before the light, which may be in the tile next to it
  const lights = await pool.run('lights', keys, k => { const groups = groupsOf.get(k) ?? []; return { tile: ij(k), groups, osm: groups.length ? map.around(wider(boxOf(groups.flat().map(id => map.N.get(id).p)), 64)) : [], near: groups.length ? from(ring(k), q => part(built, q, 'ground')) : {} }; }); log('traffic lights', sum(lights).lights ?? 0, 'at', groups.length, 'junctions');

  const trams = tramLines({ N: map.N, Wy: map.Wy, inside, lights: keys.flatMap(k => get(part(lights, k, 'stops'))), under: spans }); log('tram lines', trams.map(l => `${l.ref} ${l.p.length / 1000 | 0} km ${l.stops.length} stops ${l.lights.length} lights`).join(', '));

  const lists = ks => ks.flatMap(q => [built, furnish, signed, lights].map(r => part(r, q))), solid = await pool.run('solid', keys, k => ({ tile: ij(k), lists: [...lists(ring(k)), ...(atEdge(k) ? [part(built, 'rim')] : [])] })) /* the last tiles are wider than the map, and houses invented around it can stand there */; log('colliders', JSON.stringify(sum(solid)));

  // lanes: the streets that touch the tile, those joined to them, whose lanes come next, and those joined to these, which say where a junction is
  const streets = map.roads.filter(w => forCars(w.tags)), streetSet = new Set(streets), meet = new Map(); for (const w of streets) for (const n of w.nodes) (meet.get(n) ?? meet.set(n, new Set()).get(n)).add(w);
  const more = ws => new Set([...ws].flatMap(w => w.nodes.flatMap(n => [...meet.get(n)]))), solidOf = from => q => ({ ground: part(built, q, 'ground'), solid: part(from, q, 'near') });
  const lanes = await pool.run('lanes', keys, k => { const first = map.ways(wider(boxOf(square(k)), 40), w => streetSet.has(w)), next = more(first); return { tile: ij(k), osm: map.pick(new Set([...more(next)].map(w => w.id))), near: from([...passed([...next].map(map.pts), 16)].sort(), q => ({ ...solidOf(solid)(q), stops: part(lights, q, 'stops') })) }; });
  const links = new Map([...lanes.values()].flatMap(r => r.meta.links)), OUT = 'away'; /* whoever leaves the map comes back in on any other street */ for (const r of lanes.values()) for (const id of r.meta.away) links.get(id).push(OUT); links.set(OUT, [...lanes.values()].flatMap(r => r.meta.come)); const use = strongest(links); use.delete(OUT); links.delete(OUT); const at = new Map(); for (const [k, r] of lanes) { let n = 0; for (const [id] of r.meta.links) if (use.has(id)) at.set(id, [...ij(k), n++]); } log('traffic lanes', use.size, 'of', links.size, JSON.stringify(sum(lanes)));

  /** the lanes of a tile that lead somewhere, and the ones after them */ const leading = k => [...new Set(lanes.get(k).meta.links.filter(([id]) => use.has(id)).flatMap(([id, n]) => [id, ...n]))].filter(id => use.has(id));

  // what stands in the streets: small things first, then the parked cars, which make room for them
  const spawnAt = [...built.values()].flatMap(r => r.meta.spawnAt), { at: _, sc, ...spawn } = spawnAt.reduce((a, b) => b.sc < a.sc ? b : a), spawns = {}; // the best place to start, and one in each area
  for (const [k, A] of Object.entries(AREAS)) { const w = map.roads.filter(w => w.tags.name === A.street).sort((a, b) => b.nodes.length - a.nodes.length)[0], l = map.pts(w).filter(p => areaAt(...p) === A), a = l[0], b = l.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = 26 / L; spawns[k] = { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), street: A.street }; } log('spawn', spawn.street, Object.keys(spawns).join(' '));
  const passing = new Map(keys.map(k => [k, []])); for (const [k, r] of lanes) for (const o of r.meta.over) passing.get(o).push(k);
  const street = k => ({ tile: ij(k), osm: map.around(wider(boxOf(square(k)), 60)), near: from(ring(k), solidOf(solid)), lanes: passing.get(k).map(q => [part(lanes, q, 'lanes'), leading(q)]) });
  const things = await rounds('things', (k, before) => ({ ...street(k), before: before.map(r => r.parts.posts) })), spots = [spawn, ...Object.values(spawns)].map(({ x, z }) => ({ x, z }));
  const parked = await rounds('parked', (k, before) => { const [x0, z0, x1, z1] = wider(boxOf(square(k)), 32); return { ...street(k), posts: ring(k).map(q => part(things, q, 'posts')), before: before.map(r => r.parts.cars), spots: spots.filter(p => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) }; }); log('street objects', JSON.stringify(add(sum(things), sum(parked))));
  const full = await pool.run('solid', keys, k => ({ tile: ij(k), lists: [...lists(ring(k)), ...(atEdge(k) ? [part(built, 'rim')] : []), ...ring(k).flatMap(q => [part(things, q), part(parked, q)])] })); // sorted once more, now with these

  const walk = await pool.run('walk', keys, k => {
    const b = boxOf(square(k)), kind = q => w => q.includes(walkKind(w)), wide = map.ways(wider(b, WIDE), kind(['square', 'path'])), kerbs = map.ways(wider(b, SIDE), kind(['kerbs'])), here = p => p[0] > b[0] - 1 && p[0] < b[2] + 1 && p[1] > b[1] - 1 && p[1] < b[3] + 1;
    const lines = wide.filter(kind(['path'])).flatMap(w => { const l = map.pts(w); return l.slice(1).map((p, i) => [l[i], p]).filter(s => s.some(here)); }), near = new Set(ring(k)); passed(kerbs.map(map.pts), 18, near); passed(lines, 4, near);
    const boxes = [wider(b, WIDE), ...kerbs.map(w => wider(boxOf(map.pts(w)), 18)), ...lines.map(l => wider(boxOf(l), 1))], houses = boxes.flatMap(q => map.ways(q, w => isHouse(w.tags))), rels = new Set(boxes.flatMap(q => [...map.relAt.find(q)]).filter(id => isHouse(map.relOf.get(id).tags ?? {})));
    return { tile: ij(k), osm: map.pick(new Set([...wide, ...kerbs, ...houses].map(w => w.id)), rels), near: from([...near].sort(), solidOf(full)) }; });
  const net = networks(new Map([...walk].map(([k, r]) => [k, get(r.parts.net)])), 150), w = sum(walk); log('paths for people', w.points, 'points', w.stretches, 'stretches', Math.round(w.metres), 'm; crossings', Math.round(w.crossing), 'm; left out behind walls', Math.round(w.blocked), 'm; parts', net.sizes.filter(v => v > 150).map(Math.round).sort((a, c) => c - a).join(' '));

  // ---------- the files ----------
  const world = new World(), rim = built.get('rim'), names = [...new Set([rim, ...built.values(), ...furnish.values(), ...lights.values(), ...things.values(), ...parked.values()].flatMap(r => r.meta.kinds))].sort(), max = { inst: 0, cells: 0, segs: 0, circles: 0, lights: 0, rim: 0 }, most = r => { for (const [q, v] of Object.entries(r.meta.max)) max[q] = Math.max(max[q], v); };
  for (const [k, r] of await pool.run('pack', keys, k => { return { tile: ij(k), names, geom: part(built, k, 'geom'), signs: part(signed, k, 'signs'), here: part(full, k, 'here'), around: from(ring(k), q => part(built, q, 'ground')), lights: ring(k).flatMap(q => [built, furnish].map(r => part(r, q))), lanes: part(lanes, k, 'lanes'), at: Object.fromEntries(leading(k).map(id => [id, at.get(id)])), walk: part(walk, k, 'walk'), keep: net.keep.get(k), level: !!process.env.RELEASE }; })) { most(r); world.tile(...ij(k), get(r.parts.file)); }
  const regions = new Map(); for (const k of keys) { const q = ij(k).map(v => Math.floor(v / REGION)).join(); (regions.get(q) ?? regions.set(q, []).get(q)).push([...ij(k), part(built, k, 'far')]); }
  for (const [k, r] of await pool.run('pack-far', [...regions.keys()], k => ({ tiles: regions.get(k), level: !!process.env.RELEASE }))) world.far(...ij(k), get(r.parts.file));
  const outside = await pool.run('solid', ['outside'], () => ({ tile: null, lists: [part(built, 'rim'), ...lists(keys.filter(atEdge))] }));
  const r = (await pool.run('pack-rim', ['rim'], () => ({ geom: part(built, 'rim', 'geom'), insts: [outside.get('outside').parts.insts], names, level: !!process.env.RELEASE }))).get('rim'); most(r); const rimV = world.put('rim', 'rim.pack', get(r.parts.file));

  log('files of the tiles');
  const bringing = []; for (const [n, h] of folders) { const m = await load(n); if (m.meshes || m.carvings) bringing.push([n, h]); }
  const carJobs = new Map(jobsOf(names)), cars = await pool.run('cars', [...carJobs.keys()], k => carJobs.get(k)), madeCars = Object.fromEntries([...cars].map(([k, r]) => [k, r.parts.models]));
  log('models of the cars');
  const models = (await pool.run('models', ['models'], () => ({ names, detailed: bringing, cars: madeCars }))).get('models'), designs = new Map([...signed].map(([k, r]) => [k, get(r.parts.designs)]));
  log('shared models');
  const head = { origin: [X0, Z0], size: [WX, WZ], boxes: PL.boxes, field: [WX * 2, WZ * 2], spawn: { ...spawn, sc }, spawns, tile: TILE, region: REGION, ...models.meta, signs: { ...LOOK, w: SIGNS_W, h: signRoom(designs, NX, NZ) }, names, unit: UNIT, kerb: KERB, monument: PL.monument, rim: rimV, max, trams, ...world.lists() };
  // the doors keep the plain layout of their corners: laid out as in planes.mjs that file is 14% larger
  for (const [k, l] of [['doors', head.late], ['monument', head.fine]]) l.v = world.put(k, k + '.pack', get((await pool.run('pack-base', [k], () => ({ head: {}, models: models.parts[k], meshes: k === 'doors' ? {} : l.meshes, level: !!process.env.RELEASE }))).get(k).parts.file)); // see World.late in src/world.ts
  world.put('base', 'base.pack', get((await pool.run('pack-base', ['base'], () => ({ head, models: models.parts.data, meshes: head.meshes, level: !!process.env.RELEASE }))).get('base').parts.file)); world.tidy();
  log('packed MB', Object.entries(world.sizes).map(([k, v]) => k + ' ' + (v / 1e6).toFixed(1)).join(', '), 'triangles', [0, 1].map(n => [...built.values()].reduce((s, r) => s + r.meta.tris[n], 0)).join(' and far '), 'most in one tile', JSON.stringify(max));
  return { placed: () => [...signed.values()].flatMap(r => get(r.parts.done).placed), designs };
  function square(k) { const [x, z, w, h] = frame(k).core; return [[x, z], [x + w, z + h]]; }
}
