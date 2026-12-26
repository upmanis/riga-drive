// Lets a police car hunt a player who drives fast through the real city, and measures how it does. Not part of `npm run check`: it takes minutes.
//   node tools/check-chase-far.mjs [--seconds 90] [--runs 6] [--eager 1.25] [--skill 1] [--place alberta] [--trace out.json]
//   node tools/check-chase-far.mjs --wanted 1 --runs 6 --seconds 90   how whole chases end
// The player is driven by the same Pilot along random streets. skill: 1 for a good driver, 0.7 for a careful one, 1.2 for a daring one.
// A hard blow is one that changes its speed by more than 18 km/h.
import { existsSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { SHARED } from './shared-cache.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const arg = (name, other) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : other);
const SECONDS = +arg('seconds', 90);
const RUNS = +arg('runs', 6);
const SKILL = +arg('skill', 1);
const only = arg('place');
/** a whole chase with its rules, src/game/wanted.ts, until the player is caught or has got away; the number: how much they have done */
const DEEDS = +arg('wanted', 0);
const own = join(root, 'public/world');
const city = existsSync(join(own, 'base.pack')) ? own : join(SHARED, '../public/world');

const vite = await createServer({
  root,
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
});
const load = f => vite.ssrLoadModule(`/src/${f}.ts`);
const web = globalThis.fetch;
const answers = new Map();
globalThis.fetch = async (u, o) => {
  const m = String(u).match(/^(?:file:\/\/\/)?(world\/[^?]+)/);
  if (!m) return web(u, o);
  try {
    return new Response(await readFile(join(city, m[1].slice(6))));
  } catch {
    return new Response(null, { status: 404 });
  }
};
globalThis.self = {
  postMessage: m => {
    const [ok, no] = answers.get(m.id);
    answers.delete(m.id);
    if (m.u) ok(m.u);
    else no(new Error(m.error));
  },
};
await load('tile-worker');
const [{ World }, { Car }, { Traffic }, { Crowd }, { Loose }, { Player }, { Bikes }, { Chase, EAGER, distances, soon }, { Pilot, even }] = await Promise.all(
  ['world', 'car', 'traffic', 'crowd', 'loose', 'player', 'cycle/bikes', 'game/chase', 'game/pilot'].map(load),
);
const { Wanted } = await load('game/wanted');
const { STARTS } = await load('game/start');
const eager = +arg('eager', EAGER);
let ids = 0;

/** the same numbers for every run with the same seed */
const random = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

async function run(name, seed) {
  Math.random = random(seed);
  const world = await World.load('world/base.pack', () => {}),
    H = world.head,
    T = world.T;
  H.spawn = { ...H.spawns, ...STARTS }[name] ?? H.spawn;
  world.loose = new Loose(world);
  self.onmessage({ data: { reach: H.names.map(() => [1, 0, 1, 1, false]) } });
  const { x, z } = H.spawn,
    ci = Math.floor((x - H.origin[0]) / T),
    cj = Math.floor((z - H.origin[1]) / T);
  for (const b of Object.keys(H.blocks))
    for (const src of Object.keys(JSON.parse(await readFile(join(city, `l_${b.replace(',', '_')}.json`), 'utf8')).tiles)) {
      const [i, j] = src.split(',').map(Number);
      if (i < ci - 2 || i > ci + 3 || j < cj - 2 || j > cj + 3) continue; // six in a row are the most there is room for
      const t = { key: src, i, j, slot: (j % 6) * 6 + (i % 6), ox: H.origin[0] + i * T, oz: H.origin[1] + j * T, src };
      const u = await new Promise((ok, no) => {
        answers.set(++ids, [ok, no]);
        self.onmessage({ data: { id: ids, url: `world/t_${src.replace(',', '_')}.pack`, ox: t.ox, oz: t.oz } });
      });
      world.addTile(t, u);
    }
  const ready = (x, z, r = 9) => [-r, r].every(a => [-r, r].every(b => world.here(x + a, z + b)));
  const car = new Car(world),
    traffic = new Traffic(world, car, H.traffic?.cars),
    crowd = new Crowd(world, car, true, ready),
    bikes = new Bikes(world, H.traffic?.cars ?? []);
  traffic.folk = crowd.folk;
  traffic.ready = ready;
  crowd.others = () => [...traffic.solids(), ...bikes.boxes()];
  const me = new Player(world, car, traffic, crowd, bikes);
  const chase = new Chase(world, traffic, car, eager);
  const box = o => ({ ...o, x: o.x + Math.sin(o.yaw) * o.zc, z: o.z + Math.cos(o.yaw) * o.zc, r: o.hw, long: o.hl });
  const player = new Pilot(car, world, () => traffic.solids().filter(o => o !== chase.unit).map(box), 0.75 * SKILL);
  /** the lanes the player will take: any that go on for long enough */
  const lanes = world.streets.lanes;
  const onward = (key, n) => n === 0 || lanes.get(key)?.next.some(q => lanes.has(q.to) && onward(q.to, n - 1));
  let key = [...lanes].map(([k, L]) => [k, Math.hypot(L.p[0] - car.x, L.p[1] - car.z)]).sort((a, b) => a[1] - b[1]).find(([k]) => onward(k, 8))[0];
  // on that lane, because some starts are on a square
  const L0 = lanes.get(key).p;
  car.teleport(L0[0], L0[1], Math.atan2(L0[2] - L0[0], L0[3] - L0[1]));
  let way = [[car.x, car.z]];
  const more = () => {
    const p = lanes.get(key).p;
    for (let i = 0; i < p.length; i += 2) way.push([p[i], p[i + 1]]);
    const all = lanes.get(key).next.filter(q => lanes.has(q.to)),
      l = all.filter(q => onward(q.to, 8)),
      n = (l.length ? l : all)[Math.floor(Math.random() * (l.length || all.length))];
    for (let i = 0; n && i < n.p.length; i += 2) way.push([n.p[i], n.p[i + 1]]);
    key = n?.to ?? key;
    return !!n;
  };
  const extend = () => {
    let k = 0,
      best = 1e9;
    way.forEach(([a, b], i) => {
      const d = Math.hypot(a - car.x, b - car.z);
      if (i < 60 && d < best) [best, k] = [d, i];
    });
    way = way.slice(Math.max(0, k - 2));
    for (let n = 0; n < 40 && way.length < 160 && more(); n++);
    player.follow(even(way));
  };
  if (DEEDS) {
    const wanted = new Wanted({ W: world, car, player: me, crowd, traffic });
    for (let s = 0; s < 3 * 120; s++) traffic.step(1 / 120);
    wanted.crime(DEEDS);
    let hidden = 0,
      cars = 0,
      seen = 0,
      ms = 0,
      k = 0;
    for (; k < SECONDS * 120 && wanted.active; k++) {
      if (k % 120 === 0) extend();
      const eye = [car.x, car.y + 2, car.z];
      if (k % 12 === 0) crowd.frame(1 / 10, eye, [car.x + Math.sin(car.yaw), car.y + 2, car.z + Math.cos(car.yaw)], 14, 0);
      car.step(1 / 120, player.step(1 / 120, 40));
      const t = performance.now();
      wanted.step(1 / 120);
      ms = Math.max(ms, performance.now() - t);
      traffic.step(1 / 120);
      crowd.step();
      const { x, y, z, yaw, vx, vz, w } = car;
      world.loose.step([{ ...car.body, tops: car.profile.tops, x, y, z, yaw, vx, vz, w }, ...traffic.solids()], true);
      hidden += wanted.state === 'hiding';
      seen += wanted.seen;
      cars = Math.max(cars, wanted.units.length);
    }
    const part = n => `${Math.round((100 * n) / k)}%`;
    const end = wanted.active ? `level ${wanted.level}` : wanted.state;
    return { say: `${name.padEnd(10)} ${end} after ${(k / 120).toFixed(0)} s, ${cars} cars, seen ${part(seen)}, hiding ${part(hidden)}, worst step ${ms.toFixed(1)} ms` };
  }
  const m = { name, seed, met: null, near: 0, sight: 0, sum: 0, far: 0, blows: 0, hard: 0, jams: 0, rescues: 0, mine: 0 };
  Object.assign(m, { ms: 0, worst: 0, top: 0, chaser: 0, path: 0, still: 0, ways: {}, all: 0, close: 0 });
  const trace = [];
  const [ox, oz] = H.origin,
    [wide, high] = H.size;
  let n = 0,
    held = 0,
    t0 = 0;
  for (let s = 0; s < 3 * 120; s++) traffic.step(1 / 120);
  // it sets off from nearby, as in game/wanted.ts
  const cop = traffic.cars.find(c => c.spec.id === 'superb');
  for (; !(traffic.place(cop, false, distances(world, soon(car, 1))) && chase.start(cop)) && t0 < 30 * 120; t0++) traffic.step(1 / 120);
  if (!chase.unit) throw new Error('No police car on the streets');
  const unit = chase.unit,
    step = unit.pilot.step;
  unit.pilot.step = dt => {
    const t = performance.now();
    step(dt);
    const ms = performance.now() - t;
    m.ms += ms;
    m.worst = Math.max(m.worst, ms);
  };
  let still = 0;
  for (let k = 0; k < SECONDS * 120; k++) {
    if (k % 120 === 0) extend();
    const eye = [car.x, car.y + 2, car.z];
    if (k % 4 === 0) crowd.frame(1 / 30, eye, [car.x + Math.sin(car.yaw), car.y + 2, car.z + Math.cos(car.yaw)], 14, 0);
    const i = player.step(1 / 120, 40);
    car.step(1 / 120, i);
    m.path += Math.abs(car.speed) / 120;
    const v = [unit.vx, unit.vz], r0 = chase.rescues;
    traffic.step(1 / 120);
    crowd.step();
    const { x, y, z, yaw, vx, vz, w } = car;
    world.loose.step([{ ...car.body, tops: car.profile.tops, x, y, z, yaw, vx, vz, w }, ...traffic.solids()], true);
    // a blow changes the speed of the police car faster than its tyres can
    const dv = Math.hypot(unit.vx - v[0], unit.vz - v[1]);
    held -= 1 / 120;
    if (dv > 1.2 && held <= 0) {
      m.blows++;
      if (dv > 5 && r0 === chase.rescues) m.hard++;
      held = 1;
    }
    const d = chase.far;
    m.all += d;
    m.close += d < 40;
    if (m.met === null && d < 30) m.met = k / 120;
    if (m.met !== null) {
      n++;
      m.sum += d;
      m.near += d < 30;
      m.sight += chase.way === 'sight';
      m.far = Math.max(m.far, d);
    }
    m.ways[chase.way] = (m.ways[chase.way] ?? 0) + 1;
    m.top = Math.max(m.top, car.speed);
    m.chaser = Math.max(m.chaser, unit.v);
    still = Math.abs(unit.v) < 0.5 && d > 15 ? still + 1 / 120 : 0;
    m.still = Math.max(m.still, still);
    if (k % 24 === 0) trace.push([...[car.x, car.z, unit.x, unit.z, d, car.speed * 3.6, unit.v * 3.6].map(q => +q.toFixed(1)), chase.way]);
    if (car.x < ox + 40 || car.z < oz + 40 || car.x > ox + wide - 40 || car.z > oz + high - 40) break;
  }
  m.jams = chase.pilot.jams;
  m.rescues = chase.rescues;
  m.mine = player.jams;
  const steps = Object.values(m.ways).reduce((a, b) => a + b, 0);
  m.seconds = steps / 120;
  m.lanes = lanes.size;
  for (const q in m.ways) m.ways[q] = Math.round((100 * m.ways[q]) / steps);
  Object.assign(m, { near: Math.round((100 * m.near) / n), sight: Math.round((100 * m.sight) / n), sum: m.sum / n, ms: m.ms / steps });
  return { m, trace, world };
}

const places = only ? [only] : ['monument', 'laima', ...Object.keys((await World.load('world/base.pack', () => {})).head.spawns ?? {})];
const all = [];
const kept = [];
for (let k = 0; k < RUNS; k++) {
  const { say, m, trace, world } = await run(places[k % places.length], 100 + k);
  if (say) {
    console.log(say);
    continue;
  }
  all.push(m);
  if (k === 0) kept.push(...[...world.streets.lanes.values()].map(l => l.p.map(q => +q.toFixed(1))));
  const f = v => (v ?? NaN).toFixed(1);
  console.log(
    `${m.name.padEnd(10)} on average ${f(m.all / m.seconds / 120)} m away, ${((m.close / m.seconds / 1.2) | 0)}% within 40 m, met ${f(m.met)} s, within 30 m ${m.near}%, mean ${f(m.sum)} m, most ${f(m.far)} m, blows ${m.blows} (${m.hard} hard), ` +
      `jams ${m.jams}, stood ${f(m.still)} s, moved ${m.rescues}; player ${f((m.path / m.seconds) * 3.6)} km/h, top ${f(m.top * 3.6)}, jams ${m.mine}; ` +
      `police top ${f(m.chaser * 3.6)}; ${m.ms.toFixed(3)} ms a step, worst ${f(m.worst)}; ${JSON.stringify(m.ways)}`,
  );
  if (arg('trace')) writeFileSync(arg('trace').replace('.json', `-${k}.json`), JSON.stringify({ m, trace, lanes: k ? [] : kept }));
}
await vite.close();
process.exit(0);
