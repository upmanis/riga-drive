// A quick test of the game without opening it: npm run check
//   types     the type check
//   files     workers and other files that the code names by their path
//   versions  the list of versions is in order and fits package.json, see tools/changelog.mjs
//   drive     loads the real city around a place in Node (that of the main checkout, if this worktree has none and does not change it) and lets the car, the other cars and the people move, as main.ts does
//   accounts  signs a player in and out and saves settings, see tools/check-accounts.mjs
//   sky       chooses a time and weather and starts again, see tools/check-sky.mjs
//   clock     the hands of the Laima clock show the time of the game, see tools/check-clock.mjs
//   admin     tries to get into the admin pages and compares their numbers, see tools/check-admin.mjs
//   patrol    police officers on foot walk side by side, and everybody breathes but the dead, see tools/check-patrol.mjs;
//             and those in cars hold the wheel, see tools/check-seats.mjs
//   shaders   prepares every program of the graphics card in a Chrome without a window; only if code for the graphics card differs from origin/main, or with --all
// The long parts run in processes of their own, a few at a time: in one process they kept each other, and the browser, waiting until something gave up.
// Options: --place alberta (a start of the city, see tools/places.mjs), --all, --no-shaders. CHROME=path names another browser.
//          --part pavement: only this one of drive, gait, pavement, patrol, bodies; --seed 7: with other numbers of chance, which are the same every time
// It says nothing about how the game looks. That is checked once for a batch of features, see "Releasing a batch" in CLAUDE.md.
import { execFile, execFileSync, spawn } from 'node:child_process'; import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'; import { readFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { createServer } from 'vite'; import { SHARED } from './shared-cache.mjs'; import { walkAbout } from './check-steps.mjs'; import { gaits } from './check-gait.mjs'; import { afoot } from './check-afoot.mjs'; import { pavement } from './check-pavement.mjs'; import { bodies } from './check-bodies.mjs'; import { bicycles } from './check-bicycles.mjs';
import { patrol } from './check-patrol.mjs';
import { seats } from './check-seats.mjs';
import { couriers } from './check-couriers.mjs';
import { knockOff } from './check-knocked.mjs';
import { police } from './check-police.mjs';
import { hunted } from './check-chase.mjs';
import { jumps as overHills } from './check-jumps.mjs';
import { cityTops, tops } from './check-tops.mjs';
import { wantedByPolice } from './check-wanted.mjs';
import { onPost } from './check-guards.mjs';
import { jumpOut } from './check-bailout.mjs';
import { tryStarts } from './check-starts.mjs';
import { groundSteps } from './check-drops.mjs';
import { onePerJunction } from './trams.mjs';
import { lay, pieces } from './planes.mjs';

const root = fileURLToPath(new URL('../', import.meta.url)), args = process.argv.slice(2), has = a => args.includes(a), t0 = Date.now();
const place = has('--place') ? args[args.indexOf('--place') + 1] : undefined;
const need = (ok, what) => { if (!ok) throw new Error(what); };
/** ms, after which something hangs, however busy the computer is */ const WAIT = 600000;
const PAGE = '/check-shaders.html', ANSWER = '/check-shaders-result';

/** Files that differ from origin/main, saved or committed. */
function changed() { const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }), base = git('merge-base', 'HEAD', 'origin/main').trim(); return (git('diff', '--name-only', base) + git('ls-files', '--others', '--exclude-standard')).split('\n').filter(Boolean); }
/** what the city is built from */ const CITY = /^(data\/|src\/.*\.json$|tools\/(?!check-|cloudflare|changelog|car-pictures))/;

// ---------- types ----------
const types = () => new Promise((ok, no) => execFile(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '--noEmit'], { cwd: root }, (e, out, err) => e ? no(new Error((out + err).trim() || e.message)) : ok('no errors')));

// ---------- accounts, admin ----------
// The limit runs in the test itself: here it would be noticed late, because drive() keeps this program busy, and then what the test said would be lost
// It counts the work of the processor, for on a busy computer a test may wait for minutes; whoever waits for something that never comes is stopped, too
const LIMIT = `data:text/javascript,${encodeURIComponent(`const t = Date.now(), stop = why => { console.error(why); process.exit(1); };
setInterval(() => {
  const { user, system } = process.cpuUsage();
  if (user + system > 60e6) stop('Works for more than 60 s');
  if (Date.now() - t > ${WAIT}) stop('Is not ready after ${WAIT / 60000} minutes');
}, 1000).unref();`)}`;
const alone = file => new Promise((ok, no) => execFile(process.execPath, ['--no-warnings', '--import', LIMIT, join(root, 'tools', file)], { cwd: root }, (e, out, err) => e ? no(new Error((out + err).trim() || e.message)) : ok(out.trim()))); // on its own, because drive() replaces fetch

// ---------- files ----------
/** Files that the code names in new URL('./…', import.meta.url), such as workers. Neither the type check nor the other parts notice when one is missing. */
async function files() {
  let n = 0;
  for (const f of readdirSync(join(root, 'src'), { recursive: true }).filter(f => f.endsWith('.ts'))) {
    const at = join(root, 'src', f);
    for (const [, to] of (await readFile(at, 'utf8')).matchAll(/new URL\('(\.[^']+)', import\.meta\.url\)/g)) {
      need(existsSync(join(at, '..', to)), `src/${f} names ${to}, which is not there`);
      n++;
    }
  }
  return `${n} named files are there`;
}

// ---------- drive ----------
/** What tools/planes.mjs does to the corners of a mesh, src/planes.ts has to undo, byte by byte. */
async function planes(load) {
  const { restore } = await load('planes'),
    n = 70001,
    was = Uint8Array.from({ length: 12 + n * 32 }, (_, k) => k * k >> 5),
    now = was.slice(),
    list = pieces([[4, n]]);
  lay(now, list);
  need(Buffer.compare(was, now), 'The corners of meshes are not laid out in planes');
  await restore(now, list);
  need(!Buffer.compare(was, now), 'The corners of meshes come out of a city file differently');
}
/** The same numbers every time, so that a failure can be repeated. */
function steadyRandom() { let s = +(has('--seed') ? args[args.indexOf('--seed') + 1] : 12345); Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
async function drive(vite) {
  const own = join(root, 'public/world'), lent = join(SHARED, '../public/world'), city = existsSync(join(own, 'base.pack')) ? own : lent; need(existsSync(join(city, 'base.pack')), 'No city here and none in the main checkout: run npm run city once');
  if (city !== own) { need(!changed().some(f => CITY.test(f)), 'This branch changes the city, so it needs its own: run npm run city'); console.log('note    drive   no city in this worktree: driving through the one of the main checkout'); }
  const web = globalThis.fetch, answers = new Map(); let n = 0;
  globalThis.fetch = async (u, o) => { const m = String(u).match(/^(?:file:\/\/\/)?(world\/[^?]+)/); if (!m) return web(u, o); try { return new Response(await readFile(join(city, m[1].slice(6)))); } catch { return new Response(null, { status: 404 }); } };
  globalThis.self = { postMessage: m => { const [ok, no] = answers.get(m.id); answers.delete(m.id); if (m.u) ok(m.u); else no(new Error(m.error)); } }; // tile-worker.ts believes it is a worker
  const load = f => vite.ssrLoadModule(`/src/${f}.ts`);
  await planes(load);
  await load('tile-worker'); const { World } = await load('world'), { Bounds } = await load('bounds'), { Car } = await load('car'), { Traffic, Vehicle } = await load('traffic'), { Crowd } = await load('crowd'), { Loose } = await load('loose'), { Player } = await load('player'), { NEAR } = await load('stream'), { Trams } = await load('trams'), { Birds } = await load('birds'), { Bikes } = await load('cycle/bikes');
  steadyRandom();
  const world = await World.load('world/base.pack', () => {}), H = world.head, T = world.T; if (place) { need(H.spawns?.[place], `No start called ${place}: ${Object.keys(H.spawns ?? {}).join(', ')}`); H.spawn = H.spawns[place]; }
  const loose = world.loose = new Loose(world); self.onmessage({ data: { reach: H.names.map(() => [1, 0, 1, 1, false]) } }); // sizes matter only for drawing
  const [X, Z] = H.origin, { x, z } = H.spawn, tiles = [], all = [];
  for (const b of Object.keys(H.blocks)) for (const src of Object.keys(JSON.parse(await readFile(join(city, `l_${b.replace(',', '_')}.json`), 'utf8')).tiles)) {
    const [i, j] = src.split(',').map(Number), ox = X + i * T, oz = Z + j * T, t = { key: src, i, j, slot: j % 6 * 6 + i % 6, ox, oz, src }; all.push(t); if (Math.hypot(Math.max(ox - x, 0, x - ox - T), Math.max(oz - z, 0, z - oz - T)) <= NEAR) tiles.push(t);
  }
  need(tiles.length, 'No tiles around the start');
  const fetchTile = t => new Promise((ok, no) => { answers.set(++n, [ok, no]); self.onmessage({ data: { id: n, url: `world/t_${t.src.replace(',', '_')}.pack`, ox: t.ox, oz: t.oz } }); });
  for (const t of tiles) world.addTile(t, await fetchTile(t));
  const ready = (x, z, r = 9) => [-r, r].every(a => [-r, r].every(b => world.here(x + a, z + b)));
  const car = new Car(world), traffic = new Traffic(world, car, H.traffic?.cars), crowd = new Crowd(world, car, true, ready); traffic.folk = crowd.folk; const bikes = new Bikes(world, H.traffic?.cars ?? []); crowd.others = () => [...traffic.solids(), ...bikes.boxes()]; crowd.tram = (x, y, z) => traffic.trams?.wants(x, y, z) ?? null; traffic.ready = ready; if (H.trams && H.traffic?.tram) traffic.trams = new Trams(world, traffic, H.trams, H.traffic.tram); const player = new Player(world, car, traffic, crowd, bikes); const birds = new Birds(world, car, crowd, true, ready);
  const { Knocked } = await load('cycle/knocked');
  const knocked = new Knocked({ crowd, traffic, bikes });
  let every = 4 /* steps to a picture */;
  /** the player's own step: at the wheel, on a bicycle, or on foot, where they stand unless busy */
  const move = i => {
    if (!player.driving) return player.step(1 / 120, 0, 0, false, player.walker.yaw);
    car.step(1 / 120, player.steer(i));
    player.carried();
  };
  let n120 = 0; const step = (i = {}) => { const f = player.focus; if (!(n120++ % every)) crowd.frame(every / 120, [f.x, f.y + 2, f.z], [f.x + Math.sin(f.yaw), f.y + 2, f.z + Math.cos(f.yaw)], 14, 0), birds.frame(every / 120); /* thirty pictures a second: people walk once in each */ if (i) move({ throttle: 0, brake: 0, steer: 0, hand: false, ...i }); traffic.step(1 / 120); knocked.step(1 / 120); crowd.step(); birds.step(); const own = { ...car.body, tops: car.profile.tops, x: car.x, y: car.y, z: car.z, yaw: car.yaw, vx: car.vx, vz: car.vz, w: car.w }, solid = [...(car.on ? [own] : []), ...traffic.solids()]; loose.step(solid, car.on); bikes.step(solid); };
  const sound = () => { for (const [what, o] of [['the car', car], ...traffic.out.map(c => [c.spec.id, c]), ...(traffic.trams?.bodies ?? []).map((b, k) => ['tram body ' + k, b]), ...crowd.folk.map((p, k) => ['person ' + k, p]), ...birds.list.filter(b => b.here).map((b, k) => ['bird ' + k, b])]) need([o.x, o.y, o.z].every(Number.isFinite), `${what} is nowhere: ${o.x}, ${o.y}, ${o.z}`); };
  const run = (sec, i, each) => { for (let k = 0; k < sec * 120; k++) { step(i); each?.(); } sound(); };

  // the car, alone on the road it starts on
  need(world.field(0, car.x, car.z) > 0, 'The car does not start on a road'); run(1); need(Math.abs(car.y - world.groundH(car.x, car.z, car.y)) < .25, 'The car does not rest on the ground');
  let top = 0; const from = [car.x, car.z]; run(4, { throttle: 1 }, () => { top = Math.max(top, car.speed); }); need(top > 5 && Math.hypot(car.x - from[0], car.z - from[1]) > 5, `The car hardly moves: ${(top * 3.6).toFixed(0)} km/h after 4 s at full throttle`);
  let still = false; for (let k = 0; k < 6 * 120 && !still; k++) { step({ brake: 1 }); still = car.speed < .5; } sound(); need(still, `The car does not stop: ${(car.speed * 3.6).toFixed(0)} km/h after 6 s of braking`);
  // every vehicle needs a longer way to stop on a wet street
  const dry = {}, { PROFILES } = await load('vehicles');
  const map = { ...H, origin: [-5000, -5000], size: [10000, 10000] };
  const flat = { head: map, groundH: () => 0, land: () => 0, field: k => k ? -1 : 5, near() {}, segs: [], circles: [], kinds: {}, bounds: new Bounds([[...map.origin, ...map.size]], T) };
  for (const p of Object.values(PROFILES)) for (const wet of [0, 1]) {
    const c = new Car(flat);
    c.take(p, null, 0, 0, 0);
    if (p.cycle) c.cycle = bikes.adopt(p.id, null, { o: [0, 0, 0], R: [1, 0, 0, 0, 1, 0, 0, 0, 1] }).cycle;
    const kmh = p.cycle ? 25 : 100;
    Object.assign(c, { wet, vz: kmh / 3.6 });
    for (let k = 0; k < 20 * 120 && c.speed > .1; k++) c.step(1 / 120, { throttle: 0, brake: 1, steer: 0, hand: false });
    if (!wet) dry[p.id] = c.z;
    else need(c.z > dry[p.id] * 1.2 && c.z < dry[p.id] * 1.45, `${p.id} stops from ${kmh} km/h in ${dry[p.id].toFixed(1)} m when dry and ${c.z.toFixed(1)} m when wet`);
  }
  const hills = overHills({ need, flat, Car, PROFILES });
  const heights = tops({ need, flat, Car, Traffic, Vehicle, PROFILES });
  // the Porsche 911 is the best car: first at 100 km/h, highest top speed, shortest way to stop, and it goes round a bend fastest
  {
    const best = 'porsche911',
      wide = { ...flat, head: { ...map, origin: [-50000, -50000], size: [100000, 100000] }, bounds: { on: () => true } },
      idle = { throttle: 0, brake: 0, steer: 0, hand: false };
    const all = Object.values(PROFILES).filter(p => !p.cycle).map(p => {
      const c = new Car(wide);
      c.take(p, null, 0, 0, 0);
      let sprint = Infinity;
      for (let k = 1; k <= 120 * 120; k++) {
        c.step(1 / 120, { ...idle, throttle: 1 });
        if (c.speed >= 100 / 3.6) sprint = Math.min(sprint, k / 120);
      }
      const fast = c.speed * 3.6;
      let bend = 0; // the most of g that it holds on a circle at 60 km/h
      for (let steer = 0.1; steer <= 1; steer += 0.1) {
        c.take(p, null, 0, 0, 0);
        c.vz = 60 / 3.6;
        let turned = 0;
        for (let k = 0; k < 4 * 120; k++) {
          const f = 60 / 3.6 / Math.hypot(c.vx, c.vz);
          c.vx *= f;
          c.vz *= f;
          c.step(1 / 120, { ...idle, steer });
          if (k >= 240) turned += Math.abs(c.w) / 240;
        }
        bend = Math.max(bend, (turned * 60) / 3.6 / 9.81);
      }
      return { id: p.id, sprint, fast, stop: dry[p.id], bend };
    });
    const top = all.find(p => p.id === best),
      tall = all.find(p => p.id === 'gclass'),
      sure = all.find(p => p.id === 'superb');
    // the G 63 is quick straight ahead (factory: 4.4 s, 240 km/h), but no match for the police car in a bend
    need(Math.abs(tall.sprint - 4.4) < 0.3 && Math.abs(tall.fast - 240) < 6, `The G 63 needs ${tall.sprint.toFixed(2)} s and reaches ${tall.fast.toFixed(0)} km/h`);
    need(tall.bend < sure.bend, `The G 63 holds ${tall.bend.toFixed(2)} g in a bend, the police car ${sure.bend.toFixed(2)}`);
    for (const p of all) {
      if (p === top) continue;
      need(top.sprint < p.sprint, `${p.id} is at 100 km/h after ${p.sprint.toFixed(2)} s, ${best} after ${top.sprint.toFixed(2)} s`);
      need(top.fast > p.fast, `${p.id} reaches ${p.fast.toFixed(0)} km/h, ${best} only ${top.fast.toFixed(0)}`);
      need(top.stop < p.stop, `${p.id} stops from 100 km/h in ${p.stop.toFixed(1)} m, ${best} in ${top.stop.toFixed(1)} m`);
      need(top.bend > p.bend, `${p.id} holds ${p.bend.toFixed(2)} g in a bend, ${best} only ${top.bend.toFixed(2)} g`);
    }
  }
  // flat out through the streets in it: traffic, people and trams must take the speed (`run` looks for numbers that are none)
  {
    const { x, z, yaw } = H.spawn;
    car.take(PROFILES.porsche911, null, x, z, yaw);
    // its rear wheels are larger than the front ones and stand on the ground too; after the wheels come the two front callipers
    const wheel = car.matrices(), up = k => wheel[k][13] - car.wld.groundH(wheel[k][12], wheel[k][14], car.y);
    need(wheel.length === 7 && Math.abs(up(1) - .343) < .001 && Math.abs(up(4) - .364) < .001, 'The wheels of the Porsche 911 are not where they belong');
    let fast = 0;
    run(8, { throttle: 1 }, () => { fast = Math.max(fast, car.speed); });
    need(fast > 30, `The Porsche 911 only reaches ${(fast * 3.6).toFixed(0)} km/h in the streets`);
    car.take(PROFILES.e36, null, x, z, yaw);
  }
  bikes.list = [];
  // everybody else
  car.reset(true); const cars = new Map(traffic.out.map(c => [c, [c.x, c.z]])), folk = crowd.folk.filter(p => p.here && !p.mine).map(p => [p, p.x, p.z]); need(cars.size, 'There are no other cars'); need(folk.length, 'There are no people');
  for (let k = 0; k < 6 && traffic.trams && !traffic.trams.bodies.length; k++) run(5); /* where no track is near they come after some seconds */ const trams = (traffic.trams?.bodies ?? []).map(b => [b, b.x, b.z]); if (H.trams && !place) need(trams.length, 'There are no trams'); /* elsewhere none may come near in this time */ run(10); const rode = trams.filter(([b, x, z]) => Math.hypot(b.x - x, b.z - z) > 3).length;
  need(traffic.out.some(c => c.spec.id === 'superb'), 'There is no police car');
  need(!traffic.view().beacons.length && !traffic.siren, 'The police car in traffic flashes or sounds its siren');
  const kept = onePerJunction([0, 30, 60].map(s => ({ s, phase: 2 }))).map(f => f.s).join();
  need(kept === '0,60', `Of tram lights at 0, 30 and 60 m those at ${kept} m stay, not 0 and 60`);
  for (const { line, halts } of traffic.trams?.tracks ?? []) line.stops.forEach((q, n) => { const light = line.lights.find(([l]) => l > q - 2 && l < q + 12); if (light) need(halts?.[n] < light[0], `Tram ${line.ref} to ${line.to} lets people in past its light, ${light[0]} m along: it stands in the junction while the others have green`); });
  if (trams.length) need(rode, `Trams stand still: none of ${trams.length} bodies moved in 10 s`);
  const drove = [...cars].filter(([c, [x, z]]) => Math.hypot(c.x - x, c.z - z) > 3).length, walked = folk.filter(([p, x, z]) => Math.hypot(p.x - x, p.z - z) > 2).length;
  need(drove >= cars.size * .3, `Traffic stands still: only ${drove} of ${cars.size} cars moved in 10 s`); need(walked >= folk.length * .3, `People stand still: only ${walked} of ${folk.length} moved in 10 s`);
  const walk = walkAbout({ player, crowd, car, step: () => step(null) /* it moves the player itself */, need });
  // birds: they get out of the way of a slow car, and a fast one kills them
  car.reset(true);
  run(1);
  const flock = birds.list.filter(b => b.here), circling = flock.filter(b => b.flock.home === 'air').map(b => ({ b, x: [b.x, b.x], z: [b.z, b.z] }));
  need(flock.length > 20, `Only ${flock.length} birds around the start`);
  need(flock.some(b => b.kind === 0), 'There are no pigeons');
  need(flock.some(b => b.kind === 1), 'There are no gulls');
  /** puts one on the road before the car and drives at it */
  const meet = (speed, nerve) => {
    car.reset(true);
    step();
    const b = birds.list.find(b => b.here && b.doing === 'ground' && b.flock.home === 'ground'), s = Math.sin(car.yaw), c = Math.cos(car.yaw), d = 6 + speed * .3;
    need(b, 'No bird is on the ground');
    Object.assign(b, { x: car.x + s * d, z: car.z + c * d, nerve, alarm: 0, think: 9, mood: 'stand', since: 0, until: 9 });
    b.y = world.groundH(b.x, b.z, car.y);
    car.vx = s * speed;
    car.vz = c * speed;
    for (let k = 0; k < 120 && b.doing !== 'dead'; k++) step();
    return b;
  };
  const killed = birds.kills, hit = meet(14, 0);
  need(hit.doing === 'dead' && birds.kills > killed, 'A fast car does not kill a bird in its way');
  run(4);
  need(hit.rest, 'A dead bird does not come to rest');
  birds.crush(hit);
  run(1);
  need(hit.y - world.groundH(hit.x, hit.z, hit.y) < .03, 'A bird that a wheel went over floats above the road');
  const gone = meet(4, .9);
  need(gone.doing === 'fly', `A bird does not fly up from a slow car: ${gone.doing}`);
  need(circling.length, 'No gulls circle in the air');
  run(20, {}, () => { for (const { b, x, z } of circling) { x[0] = Math.min(x[0], b.x); x[1] = Math.max(x[1], b.x); z[0] = Math.min(z[0], b.z); z[1] = Math.max(z[1], b.z); } });
  need(circling.every(({ b, x, z }) => !b.here || (x[1] - x[0] > 15 && z[1] - z[0] > 15)), 'A gull hangs still in the air');
  const jumps = jumpOut({ need, player, car, crowd, step });
  const seated = couriers({ need, crowd, traffic, bikes, world, cycles: await load('cycle/couriers'), step });
  const thrown = knockOff({ need, car, crowd, traffic, bikes, world, box: await load('cycle/box'), step }); // the player is at the wheel again
  car.reset(true);
  run(1);
  const { GUARD, POLICEMAN, POLICEWOMAN } = await load('body');
  const officers = police({ officers: [POLICEMAN, POLICEWOMAN], need, player, car, crowd, traffic, step, Horn: (await load('game/horn')).Horn });
  const caught = hunted({ need, player, car, traffic, world, step, Chase: (await load('game/chase')).Chase });
  every = 24; // few pictures: posing the people takes most of the time
  const wanted = wantedByPolice({ need, player, car, crowd, traffic, world, step, Wanted: (await load('game/wanted')).Wanted });
  every = 4;
  // bicycles, last: the car stays where the player gets out of it
  car.reset(true);
  run(1);
  every = 2;
  const cycled = bicycles({ need, start: H.spawn, player, car, crowd, traffic, loose, bikes, world, step });
  sound();
  const { STARTS } = await load('game/start'), empty = await World.load('world/base.pack', () => {});
  empty.loose = new Loose(empty);
  const starts = await tryStarts({ STARTS, world: empty, Car, all, fetchTile, need });
  const sides = await groundSteps({ need, world: empty, all, fetchTile, Car });
  const { Guards } = await load('guards'),
    { GUARDS, OWN } = await load('people');
  cityTops({ need, world, crowd, car });
  const posted = await onPost({ need, world: empty, all, fetchTile, Car, Crowd, Guards, GUARDS, OWN, GUARD });
  return `${starts} starts, ${tiles.length} tiles, ${(top * 3.6).toFixed(0)} km/h in 4 s, ${drove} of ${cars.size} cars, ${rode} of ${trams.length} tram bodies and ${walked} of ${folk.length} people moved, ${flock.length} birds, ${posted}, ${walk}; ${heights}; ${hills}; ${officers}; ${caught}; ${wanted}; ${jumps}; ${sides}; ${seated}; ${thrown}; ${cycled}`;
}

// ---------- shaders ----------
const DRAWN = /^src\/(.*\.wgsl|render\/.*|human\/skins\.ts|(renderer|people|bird-model|grass|signs|citysigns|materials|tram-ads|sign-worker)\.ts|signs\.json)$/;
const chrome = () => [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && existsSync(p));
/** The page the browser opens: it starts the renderer like main.ts, without the city, and sends back what went wrong. */
const page = `<!doctype html><canvas width=640 height=360></canvas><script type="module">
const say = r => fetch('${ANSWER}', { method: 'POST', body: JSON.stringify(r) });
try {
  const { Renderer } = await import('/src/renderer.ts'), ad = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (!ad) throw new Error('This browser has no WebGPU here');
  const errs = [], d = await ad.requestDevice({ requiredFeatures: ad.features.has('timestamp-query') ? ['timestamp-query'] : [], requiredLimits: { maxBufferSize: Math.min(ad.limits.maxBufferSize, 1 << 28) } }); d.onuncapturederror = e => errs.push(e.error.message);
  const cv = document.querySelector('canvas'), ctx = cv.getContext('webgpu'), format = navigator.gpu.getPreferredCanvasFormat(); ctx.configure({ device: d, format, alphaMode: 'opaque' });
  await new Renderer(d, ctx, cv, format).prepare(() => {}); await d.queue.onSubmittedWorkDone(); if (errs.length) throw new Error(errs.join('\\n')); await say({ ok: true });
} catch (e) { await say({ error: e.message }); }
</script>`;
async function shaders(vite, answer) {
  const app = chrome(); if (!app) throw new Error('Chrome was not found: name it with CHROME=path, or leave this part out with --no-shaders');
  const dir = mkdtempSync(join(tmpdir(), 'riga-check-')), port = vite.httpServer.address().port;
  const gpu = process.platform === 'linux' ? ['--use-webgpu-adapter=swiftshader'] : [];
  const p = spawn(app, ['--headless=new', '--enable-unsafe-webgpu', ...gpu, '--no-first-run', '--no-default-browser-check', '--mute-audio', `--user-data-dir=${dir}`, `http://127.0.0.1:${port}${PAGE}`], { stdio: 'ignore' }), gone = new Promise(ok => p.once('exit', ok)); let timer;
  try {
    const r = await Promise.race([answer, new Promise((_, no) => { p.once('error', no); p.once('exit', () => no(new Error('Chrome ended without an answer'))); timer = setTimeout(() => no(new Error(`No answer from Chrome in ${WAIT / 60000} minutes`)), WAIT); })]);
    need(!r.error, r.error); return 'all programs prepared';
  } finally { clearTimeout(timer); p.kill(); await Promise.race([gone, new Promise(f => setTimeout(f, 3000))]); rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

// ---------- all at once ----------
const draws = !has('--no-shaders') && !has('--part') && (has('--all') || changed().some(f => DRAWN.test(f))); let answered; const answer = new Promise(ok => { answered = ok; });
const vite = await createServer({ root, logLevel: 'error', appType: 'custom', optimizeDeps: { noDiscovery: true }, server: { host: '127.0.0.1', port: 0, hmr: false, ws: false, watch: null }, plugins: [{ name: 'check', configureServer(s) { s.middlewares.use((q, r, next) => {
  if (q.url === PAGE) { r.setHeader('Content-Type', 'text/html'); r.end(page); } else if (q.url === ANSWER) { let b = ''; q.on('data', c => { b += c; }).on('end', () => { r.end(); answered(JSON.parse(b)); }); } else next();
}); } }] });
if (draws) await vite.listen();
/** needs no city */
const gait = async () => {
  const [body, { Person }, { mannerOf }] = await Promise.all(['body', 'crowd', 'human/manner'].map(f => vite.ssrLoadModule(`/src/${f}.ts`)));
  const { film } = await vite.ssrLoadModule('/tools/film.ts');
  return `${gaits({ body, Person, mannerOf, need })}; the player ${afoot({ film, need })}`;
};
const paving = async () => {
  const [body, { Crowd }, { Car }] = await Promise.all(['body', 'crowd', 'car'].map(f => vite.ssrLoadModule(`/src/${f}.ts`)));
  const { clips } = await vite.ssrLoadModule('/src/human/idle.ts');
  return pavement({ body, Crowd, Car, clips, need });
};
const patrols = async () => {
  const [body, { Crowd }, { Car }, { OWN }] = await Promise.all(['body', 'crowd', 'car', 'people'].map(f => vite.ssrLoadModule(`/src/${f}.ts`)));
  const [wheel, board, { rowOf }, { profile }, { Person }] = await Promise.all(
    ['atwheel', 'boarding', 'cycle/rider', 'vehicles', 'crowd'].map(f => vite.ssrLoadModule(`/src/${f}.ts`)),
  );
  const sit = seats({ body, wheel, board, rowOf, profile, Person, need });
  return `${patrol({ body, Crowd, Car, OWN, need })}; ${sit}`;
};
const looks = async () => {
  const [cast, rig, gaze, fabric] = await Promise.all(['cast', 'rig', 'gaze', 'fabric'].map(f => vite.ssrLoadModule(`/src/human/${f}.ts`)));
  const wardrobe = await vite.ssrLoadModule('/src/wardrobe.ts');
  return bodies({ cast, rig, gaze, wardrobe, fabric, need });
};
/** What takes long, the longest first. Each works with the same numbers of chance every time, so that a failure can be repeated. */
const LONG = { drive: () => drive(vite), pavement: paving, patrol: patrols, gait, bodies: looks };
if (has('--part')) {
  const name = args[args.indexOf('--part') + 1];
  need(LONG[name], `No part called ${name}: ${Object.keys(LONG).join(', ')}`);
  globalThis.self ??= { postMessage() {} }; // tile-worker.ts believes it is a worker
  steadyRandom();
  try {
    console.log(await LONG[name]());
  } catch (e) {
    // what a test says begins with a capital letter and is one line; anything else is a fault of the program
    console.error(/^[A-Z][^\n]*$/.test(e.message) ? e.message : e.stack);
    process.exit(1);
  }
  process.exit(0);
}
/** How many of them run at the same time: other sessions work on this computer, too. */
const AT_ONCE = 3;
const own = name => new Promise((ok, no) => {
  const more = ['--place', '--seed'].filter(has).flatMap(o => [o, args[args.indexOf(o) + 1]]);
  execFile(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url), '--part', name, ...more], { cwd: root }, (e, out, err) => {
    if (e) no(new Error((err + out).trim() || e.message));
    else {
      // the last line is the result, those before it are notes
      const lines = out.trim().split('\n');
      lines.slice(0, -1).forEach(l => console.log(l));
      ok(lines.at(-1));
    }
  });
});
let failed = false;
const part = async (name, work) => {
  const t = Date.now();
  try {
    console.log(`ok      ${name.padEnd(9)}${await work()} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  } catch (e) {
    failed = true;
    console.error(`FAILED  ${name.padEnd(8)} ${e.message}`);
  }
};
const waiting = Object.keys(LONG);
const queue = async () => {
  for (let name = waiting.shift(); name; name = waiting.shift()) await part(name, () => own(name));
};
if (!draws) console.log(`left out shaders ${has('--no-shaders') ? 'as asked' : 'nothing for the graphics card has changed'}`);
await Promise.all([
  part('types', types),
  part('files', files),
  ...['versions', 'accounts', 'sky', 'clock', 'admin'].map(name => part(name, () => alone(`check-${name}.mjs`))),
  ...(draws ? [part('shaders', () => shaders(vite, answer))] : []),
  ...Array.from({ length: AT_ONCE }, queue),
]);
await vite.close();
console.log(`${failed ? 'Something is wrong' : 'Good'}, after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
