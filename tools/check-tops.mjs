// The part of `npm run check` about height: a car in the air clears what is lower, comes down on what is under it, and hits what is higher.
// On the road all of it stands in the way.
const DT = 1 / 120;
const idle = { throttle: 0, brake: 0, steer: 0, hand: false };

/** is this place under a car? */
const inside = (c, x, z) => {
  const s = Math.sin(c.yaw);
  const k = Math.cos(c.yaw);
  const across = (x - c.x) * k - (z - c.z) * s;
  const along = (x - c.x) * s + (z - c.z) * k - c.body.zc;
  return Math.abs(across) < c.body.hw - 0.05 && Math.abs(along) < c.body.hl - 0.05;
};
/** The heights as they come out of the files of the city, and people under a car that flies. */
export function cityTops({ need, world, crowd, car }) {
  let low = 0;
  let cars = 0;
  const all = [...world.segGrid.values()].flatMap(cell => [...cell]);
  for (const i of new Set(all)) {
    const high = world.high.segs[i];
    if (high === 35) cars++;
    if (!high || high === 35 || world.levels.segs.has(i)) continue;
    const [x, z] = [world.segs[i * 4], world.segs[i * 4 + 1]];
    if (world.field(2, x, z) > -4) continue; // at the water it stands on the highest ground around
    const over = world.top('segs', i, x, z) - world.groundH(x, z);
    need(over > high / 10 - 0.01 && over < high / 10 + 0.01, `A wall of ${high / 10} m is ${over.toFixed(2)} m high`);
    low++;
  }
  need(low > 20 && cars > 100, `Only ${low} low walls and ${cars} sides of parked cars: the city has lost its heights`);
  const p = crowd.folk.find(f => f.here && !f.mine && f.state !== 3 && !f.dead);
  need(p, 'There is nobody to fly over');
  const { state } = p;
  for (const [up, hit] of [[2, false], [0.6, true]]) {
    Object.assign(car, { x: p.x, z: p.z - 1, y: p.y + up, yaw: 0, vx: 0, vz: 15, w: 0, pitch: 0, roll: 0, on: true });
    car.springs.air = 1;
    p.leaving = false;
    crowd.step();
    need((p.state !== state) === hit, hit ? 'A car in the air does not touch whom it hits' : 'A car knocks down people it flies over');
  }
}

/** `flat`: a world without height, walls or cars */
export function tops({ need, flat, Car, Traffic, Vehicle, PROFILES }) {
  /** walls: x, z, x, z, height above the ground in tenths of a metre (0: a house); land: height of the ground */
  const world = ({ walls = [], posts = [], parked = [], land = () => 0 } = {}) => ({
    ...flat,
    land,
    groundH: land,
    near: (grid, x, z, r, out) => {
      for (let i = 0; i < grid.count; i++) out.add(i);
      return out;
    },
    segGrid: { count: walls.length },
    cirGrid: { count: posts.length },
    segs: walls.flatMap(w => w.slice(0, 4)),
    circles: posts.flatMap(p => p.slice(0, 3)),
    kinds: { segs: walls.map(() => 0), circles: posts.map(() => 0) },
    high: { segs: walls.map(w => w[4]), circles: posts.map(p => p[3]) },
    top(of, i, x, z) {
      return this.high[of][i] ? land(x, z) + this.high[of][i] / 10 : Infinity;
    },
    parked: { near: () => parked },
  });
  const other = (id, x, z, yaw = 0, y = 0) => {
    const { body: B, a, b, tr, wr, tops: t } = PROFILES[id];
    const size = { width: B.hw * 2, height: t.roof, front: B.hl + B.zc, rear: B.hl - B.zc };
    const o = new Vehicle({ id, name: id, ...size, axle: (a + b) / 2, track: tr * 2, wheelR: wr, mass: B.mass }, 0);
    return Object.assign(o, { x, y, z, yaw, off: false, driverless: true });
  };
  /** Lets a car go with this place and speed. Nowhere may it leap, or bounce back up faster than it fell. */
  const drive = (name, W, put, { near = [], seconds = 5, input = {}, id = 'e36', each = () => {} } = {}) => {
    const c = new Car(W);
    const traffic = new Traffic(W, c, [], Math.random, true);
    traffic.there = () => true;
    traffic.settle = (o, dt) => Object.assign(o, { x: o.x + o.vx * dt, z: o.z + o.vz * dt }); // it rolls on
    traffic.left.push(...near);
    c.take(PROFILES[id], null, put.x ?? 0, put.z ?? 0, put.yaw ?? 0);
    Object.assign(c, put);
    const got = { car: c, hit: 0, lay: 0, high: c.y, traffic };
    for (let k = 0; k < seconds / DT; k++) {
      const { x, z, vx, vz } = c;
      c.step(DT, { ...idle, ...input });
      traffic.step(DT);
      need([c.x, c.y, c.z, c.vx, c.vy, c.vz, c.w, c.vp, c.vr].every(Number.isFinite), `${name}: the car is nowhere`);
      const leap = Math.hypot(c.x - x, c.z - z) - Math.max(Math.hypot(c.vx, c.vz), Math.hypot(vx, vz)) * DT;
      if (put.y) need(leap < 0.15, `${name}: the car leaps ${leap.toFixed(2)} m aside at ${(k * DT).toFixed(2)} s`);
      if (c.vz < vz - 1) got.hit ||= vz - c.vz;
      got.lay += c.above.perched ? DT : 0;
      got.high = Math.max(got.high, c.y);
      c.hits.length = 0;
      each(c, k * DT);
    }
    return got;
  };
  const across = (z, high) => ({ walls: [[-5, z, 5, z, high]] });

  for (const id of ['e36', 'sprinter', 'porsche911', 'xc60']) {
    const road = drive('fence', world(across(20, 10)), { vz: 14 }, { id });
    need(road.hit > 8 && road.car.z < 20, `${id} drives through a fence of 1 m`);
    const jump = drive('jump', world(across(8, 10)), { vz: 20, y: 1.4, vy: 3 }, { id });
    need(!jump.hit && jump.car.z > 30, `${id} hits a fence of 1 m that it jumps over`);
    const low = drive('low jump', world(across(5, 10)), { vz: 20, y: 0.2, vy: 1.2 }, { id });
    need(low.hit > 8 && low.car.z < 5, `${id} jumps through the top of a fence`);
    const house = drive('house', world(across(8, 0)), { vz: 20, y: 3, vy: 3 }, { id });
    need(house.hit > 8 && house.car.z < 8, `${id} jumps through a house`);
  }
  // the ground falls away behind a railing: whoever is on the road runs into it all the same
  const quay = drive('quay', world({ ...across(20, 11), land: (x, z) => (z < 19.9 ? 0 : -3) }), { vz: 10 });
  need(quay.hit > 5 && quay.car.z < 20, 'A car drives through a railing at the edge of a quay');

  // cars: over one, onto one, into one, and under one on a bridge
  const over = [other('corolla', 0, 14)];
  need(!drive('over a car', world(), { vz: 25, y: 2.6, vy: 3 }, { near: over }).hit, 'A car hits one that it flies over');
  need(over[0].z === 14, 'A car moves one that it flies over');
  const bridge = [other('corolla', 0, 14, 0, 7)];
  need(!drive('under a car', world(), { vz: 20, y: 0.5, vy: 2 }, { near: bridge }).hit, 'A car that jumps hits one on the bridge overhead');
  for (const yaw of [0, Math.PI / 2]) {
    const roof = drive('roof', world(), { y: 3 }, { near: [other('corolla', 0, 0, yaw)] });
    need(roof.car.y > 0.9 && roof.car.y < 1.5 && Math.abs(roof.car.vy) < 0.3, `A car dropped on another one lies ${roof.car.y.toFixed(2)} m up`);
    const parked = drive('parked', world({ parked: [{ id: 'corolla', x: 0, y: 0, z: 0, yaw }] }), { y: 3 });
    need(parked.car.y > 0.9 && parked.car.y < 1.5, `A car dropped on a parked one lies ${parked.car.y.toFixed(2)} m up`);
  }
  const into = [other('corolla', 0, 7)];
  const blow = drive('into a cabin', world(), { vz: 20, y: 0.5, vy: 1 }, { near: into, seconds: 0.4 });
  need(blow.hit > 4 && into[0].vz > 4, 'A car in the air does not push the one it hits');

  // two cars that meet in the air keep their momentum between them: only the road, and here it is far away, takes some
  const under = other('e36', -0.6, 1.5, 0.3, 30);
  const flying = new Car(world());
  const pair = new Traffic(flying.wld, flying, [], Math.random, true);
  pair.there = () => true;
  pair.settle = () => {};
  pair.left.push(under);
  flying.take(PROFILES.sprinter, null, 0, 0, 0);
  flying.y = 90;
  for (let k = 0; k < 60; k++) flying.step(DT, idle); // until its springs hang
  Object.assign(flying, { x: 0, y: 31.6, z: 0, vy: -6, vz: 12, roll: -0.3 });
  const sum = () => flying.vz * flying.body.mass + under.vz * under.mass;
  const before = sum();
  let met = 0;
  for (let k = 0; k < 24; k++) {
    const vy = flying.vy;
    flying.step(DT, idle);
    pair.step(DT);
    met = Math.max(met, flying.vy - vy);
  }
  need(met > 1, 'The two cars do not meet');
  need(Math.abs(sum() - before) < 30, `${Math.round(sum() - before)} kg m/s come from nowhere as a car lands on another`);

  // it lies on a wall, and gets off if somebody wants to drive
  const lies = drive('on a wall', world(across(0, 10)), { y: 2.5 }, { seconds: 4 });
  need(lies.car.y > 0.6 && lies.car.y < 1 && lies.lay > 2, `A car dropped across a wall of 1 m lies ${lies.car.y.toFixed(2)} m up`);
  const free = drive('off a wall', world(across(0, 10)), { y: 2.5 }, { seconds: 9, input: { throttle: 1 } });
  need(free.car.z > 10 && free.car.y < 0.1, 'A car that lies on a wall never gets off it');
  const slope = (x, z) => 0.12 * x - 0.1 * z;
  const pose = { x: 0.387, z: -0.57, y: 1.44 + slope(0.387, -0.57), yaw: -0.494, vx: -0.81, vz: 1.2, vy: -8.36, w: -1.3, pitch: 0.311, roll: 0.308 };
  for (const way of ['throttle', 'brake']) {
    const wall = world({ walls: [[6.541, 13.032, -7.566, -13.444, 13]], land: slope });
    const steep = drive('off a wall on a slope', wall, pose, { seconds: 9, input: { [way]: 1 } });
    need(Math.hypot(steep.car.x, steep.car.z) > 8, `A car with its nose up on a wall never gets off it: ${way}`);
  }
  // one axle on the road again: the wall still carries the rest of it, and it does not sink through
  const corner = [[0.474, 0.133, 5.087, 6.669, 9], [0.474, 0.133, 5.242, -6.292, 9]];
  const falls = { x: 0.002, y: 3.37, yaw: -1.817, vx: -0.14, vy: -11.79, w: -0.8, pitch: -0.387, roll: 0.291 };
  const hung = drive('corner', world({ walls: corner }), falls, { id: 'vaz2106' });
  need(hung.car.y > 0.3 || !inside(hung.car, 0.474, 0.133), 'A car sinks through the corner of a wall on which it lies');

  // the side of a parked car stops one that jumps too low
  const side = drive('parked side', world({ parked: [{ id: 'corolla', x: 0, y: 0, z: 9, yaw: Math.PI / 2 }] }), { vz: 20, y: 0.3, vy: 1 }, { seconds: 1 });
  need(side.hit > 8 && side.car.z < 9, 'A car in the air flies through a parked one');

  // on a roof the tyres hold on to the car below: they brake with it, and push it back
  const below = Object.assign(other('sprinter', 0, 0), { vz: 8 });
  const rides = drive('on a moving roof', world(), { y: 2.64, vz: 8, z: -0.5 }, { near: [below], seconds: 0.8, input: { hand: true } });
  need(rides.car.y > 2 && Math.abs(rides.car.vz - below.vz) < 0.5, `Braking on a moving roof a car is ${(below.vz - rides.car.vz).toFixed(1)} m/s slower`);
  const floor = other('sprinter', 0, 0);
  drive('off a roof', world(), { y: 2.64, z: -0.5 }, { near: [floor], seconds: 0.8, input: { throttle: 1 } });
  need(floor.vz < -0.5, 'A car that drives off a roof does not push the other one back');

  // what stops it low down tips it over forwards, a house at the height of its middle does not
  const tips = (high, name) => {
    const { car } = drive(name, world(across(4, high)), { vz: 15, y: 0.5, vy: 1 }, { seconds: 0.16 });
    return car.vp;
  };
  need(tips(9, 'trip') > 0.3, 'A low wall that catches a car in the air does not tip it over');
  need(Math.abs(tips(0, 'no trip')) < 1.2, 'A house stands a car on its head');
  // with its wheels between two walls it is pushed out of them bit by bit; that is what `leap` above looks at
  const van = world({ parked: [{ id: 'sprinter', x: 0.39, y: 0, z: 2.96, yaw: 1.11 }] });
  drive('from above', van, { y: 2.565, vy: -6.065, vz: 10.365, roll: 0.028 }, { id: 'vaz2106' });
  drive('along a wall', world({ walls: [[-8, 15.23, 8, 4.69, 10]] }), { y: 1.316, vy: -3.022, vz: 28.979, pitch: -0.377 }, { id: 'model3' });
  // a pillar right under its middle, where no wheel reaches the ground
  const pillar = world({ posts: [[0.008, 0.567, 0.3, 13]] });
  const seesaw = drive('seesaw', pillar, { y: 2, vy: -3.541 }, { seconds: 9, input: { throttle: 1 } });
  need(seesaw.car.z > 5, 'A car that lies on a pillar never gets off it');

  // freed, it is an ordinary car again: held back by a house for long and then in reverse, it is no rocket
  const keys = { throttle: 1 };
  const held = world({ walls: [[-5, 0, 5, 0, 10], [-9, 2.9, 9, 2.9, 0]] });
  let wild = 0;
  drive('rocket', held, { y: 2.5 }, {
    seconds: 20,
    input: keys,
    each: (c, t) => {
      if (t > 12) Object.assign(keys, { throttle: 0, brake: 1 });
      wild = Math.max(wild, Math.hypot(c.vx, c.vz));
    },
  });
  need(wild < 14, `A car that worked itself free goes on to ${(wild * 3.6).toFixed(0)} km/h in reverse`);
  // a driver stops when a car stands on his roof, also if only its wheels touch it
  const driven = Object.assign(other('sprinter', 0, 0), { driverless: false });
  drive('on a driver', world(), { y: 3.2 }, { near: [driven], seconds: 1 });
  need(driven.loose > 0, 'A driver goes on with a car on the roof');

  // both in the air: the upper one, here the police car, lies on the player's
  const lower = new Car(world());
  const upper = new Car(lower.wld);
  const sky = new Traffic(lower.wld, lower, [], Math.random, true);
  const police = other('superb', 0, 0, 0.8, 0);
  sky.there = () => true;
  sky.settle = () => {};
  sky.left.push(police);
  lower.take(PROFILES.e36, null, 0, 0, 0);
  upper.take(PROFILES.superb, null, 0, 0, 0.8);
  upper.above.others = () => sky.roofs(upper);
  police.flies = upper;
  police.driverless = false;
  police.pilot = {};
  Object.assign(lower, { y: 40, vy: 0 });
  Object.assign(upper, { y: 42.2, vy: -4 });
  let gap = 9;
  for (let k = 0; k < 150; k++) {
    upper.step(DT, idle);
    Object.assign(police, { x: upper.x, y: upper.y, z: upper.z, yaw: upper.yaw, vx: upper.vx, vz: upper.vz, w: upper.w });
    lower.step(DT, idle);
    sky.crash(police, sky.player(), true);
    gap = Math.min(gap, upper.y - lower.y);
  }
  need(gap > 0.8, `The police car falls through the player's in the air: ${gap.toFixed(2)} m above it`);
  return 'cars clear, hit and land on fences, walls and other cars';
}
