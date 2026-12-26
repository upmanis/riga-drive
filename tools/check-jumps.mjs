// The part of `npm run check` about hills: a car that comes over the brow fast leaves the road, falls as things fall, and lands on its
// wheels; a slow one stays on it; and flat ground, slopes and kerbs lift nobody.
const DT = 1 / 120;
const G = 9.81;
const idle = { throttle: 0, brake: 0, steer: 0, hand: false };

/** `flat`: a world without height; `height`: that of the road along z, or at x and z if it takes two */
export function jumps({ need, flat, Car, PROFILES }) {
  const over = (height, p, kmh, i = {}, each = () => {}, seconds = 8) => {
    const at = (x, z) => (height.length > 1 ? height(x, z) : height(z));
    const c = new Car({ ...flat, land: at, groundH: at });
    c.take(p, null, 0, 0, 0);
    c.vz = kmh / 3.6;
    const got = { car: c, air: 0, longest: 0, high: 0, deep: 0, tilt: 0 };
    let was = c.vy;
    for (let k = 0; k < seconds / DT; k++) {
      c.step(DT, { ...idle, ...i });
      need([c.x, c.y, c.z, c.pitch, c.roll, c.yaw, c.rpm].every(Number.isFinite), `${p.id} is nowhere after a hill at ${kmh} km/h`);
      const { air } = c.springs;
      if (air) got.air += DT;
      got.longest = Math.max(got.longest, air);
      got.high = Math.max(got.high, c.y - at(c.x, c.z));
      got.deep = Math.max(got.deep, at(c.x, c.z) - c.y);
      got.tilt = Math.max(got.tilt, Math.abs(c.pitch));
      if (air > 2 * DT) need(Math.abs((c.vy - was) / DT + G) < 0.01, `${p.id} does not fall freely`);
      was = c.vy;
      each(c, air);
    }
    return got;
  };
  const wheels = c => c.matrices().slice(1, 5).map(m => m[13] - c.wld.groundH(m[12], m[14], c.y));
  /** up 10 in 100, and from the brow down again */
  const hill = z => (z < 40 ? 0 : z < 80 ? (z - 40) * 0.1 : Math.max(0, 4 - (z - 80) * 0.06));
  const told = [];
  for (const p of Object.values(PROFILES).filter(p => !p.cycle)) {
    const foot = { throttle: 0 };
    const slow = over(hill, p, 25, foot, c => (foot.throttle = c.speed < 25 / 3.6 ? 0.5 : 0), 18);
    need(slow.car.z > 90 && slow.longest < 0.05, `${p.id} leaves the road for ${slow.longest.toFixed(2)} s at 25 km/h`);
    let hang = 0;
    let yaw = null;
    const fast = over(hill, p, 100, { throttle: 0.6 }, (c, air) => {
      if (air > 0.2) hang = Math.max(hang, Math.min(...wheels(c)) - c.profile.wr);
    });
    need(fast.longest > 0.35 && fast.longest < 2, `${p.id} flies for ${fast.longest.toFixed(2)} s over a hill at 100 km/h`);
    need(hang > 0.1, `The wheels of ${p.id} stay on the road while it flies`);
    need(fast.deep < 0.12, `${p.id} sinks ${fast.deep.toFixed(2)} m into the road as it lands`);
    need(fast.tilt < 0.45, `${p.id} tips over by ${fast.tilt.toFixed(2)} in the air`);
    need(!fast.car.springs.air && Math.abs(fast.car.pitch) < 0.08 && Math.abs(fast.car.vy) < 0.2, `${p.id} does not settle after a jump`);
    need(fast.car.hit > 0 || fast.car.hits.length, `Nothing is heard as ${p.id} lands`);
    // no wheel on the road: neither steering nor brakes do anything
    const keys = {};
    over(hill, p, 100, keys, (c, air) => {
      Object.assign(keys, { steer: +(air > 0.1), brake: +(air > 0.1) });
      if (air < 0.1) return void (yaw = null);
      yaw ??= [c.w, c.speed];
      need(Math.abs(c.w - yaw[0]) < 0.02 && yaw[1] - c.speed < 0.5, `${p.id} steers or brakes in the air`);
    });
    const kerb = over(z => (z > 30 && z < 34 ? 0.12 : 0), p, 50);
    need(kerb.high < 0.3, `A kerb throws ${p.id} ${kerb.high.toFixed(2)} m up`);
    for (const i of [{ throttle: 1 }, { brake: 1 }, { steer: 1 }]) need(!over(() => 0, p, 80, i).air, `${p.id} leaves a flat road`);
    need(!over(z => z * 0.08, p, 80, { throttle: 1 }).air, `${p.id} leaves an even slope`);
    told.push(fast);
    if (process.env.TELL) console.log(p.id, 'air', fast.longest.toFixed(2), 'high', fast.high.toFixed(2), 'deep', fast.deep.toFixed(3), 'tilt', fast.tilt.toFixed(2), 'slow', slow.longest.toFixed(2), 'kerb', kerb.high.toFixed(2), kerb.longest.toFixed(2), 'hang', hang.toFixed(2));
  }
  // the height map has walls, as at the edge of a bridge: they lift a car, but do not shoot it up
  let thrown = 0;
  over(z => (z < 30 ? 0 : 3), PROFILES.e36, 60, {}, c => (thrown = Math.max(thrown, c.y - 3)));
  need(thrown < 0.5, `A wall in the height map throws a car ${thrown.toFixed(1)} m up`);
  // a step under the wheels of one side at speed: it leans, but does not end on its doors
  let lean = 0;
  const step = (x, z) => (x < 0 && z > 30 && z < 45 ? 2 : 0);
  over(step, PROFILES.e36, 80, {}, c => (lean = Math.max(lean, Math.abs(c.roll))));
  need(lean > 0.1 && lean < 0.75, `Over a step on one side a car leans by ${lean.toFixed(2)}`);
  // off a quay: level until the edge, then down
  const quay = over(z => (z < 30 ? 2 : 0), PROFILES.e36, 60);
  need(quay.longest > 0.4 && quay.deep < 0.12, `Off an edge of 2 m a car falls for ${quay.longest.toFixed(2)} s and sinks in ${quay.deep.toFixed(2)} m`);
  const most = told.reduce((a, b) => (b.longest > a.longest ? b : a));
  return `${told.length} cars jump a hill, ${most.longest.toFixed(1)} s and ${most.high.toFixed(1)} m high at most`;
}
