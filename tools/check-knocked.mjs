// The part of `npm run check` about driving into a courier: he comes off his bicycle, rolls over the road, comes to rest
// lying, and gets up and runs, unless the blow was so hard that he stays there.
/** the joints of a body; the others are the umbrella */ const JOINTS = 13;
/** km/h, and which way he rides, in quarter turns from the way the car drives */
const BLOWS = [[12, 0], [20, 1], [50, 0], [50, 2]];
const FROM = ['behind', 'the side', 'the front'];

/** Radians the body has turned about its own length between two moments: shoulders against each other, seen along the trunk. */
function rolled(a, b) {
  const across = J => [0, 1, 2].map(q => J[3 + q] - J[6 + q]);
  const n = [0, 1, 2].map(q => b[3 + q] + b[6 + q] - b[21 + q] - b[24 + q]);
  const l = Math.hypot(...n) || 1;
  const [p, r] = [across(a), across(b)].map(s => {
    const d = (s[0] * n[0] + s[1] * n[1] + s[2] * n[2]) / l / l;
    return s.map((v, q) => v - n[q] * d);
  });
  const turn = [p[1] * r[2] - p[2] * r[1], p[2] * r[0] - p[0] * r[2], p[0] * r[1] - p[1] * r[0]];
  return Math.atan2((turn[0] * n[0] + turn[1] * n[1] + turn[2] * n[2]) / l, p[0] * r[0] + p[1] * r[1] + p[2] * r[2]);
}

/** How high the lowest corner of a courier's box is above the ground, m, as it is drawn. */
function boxAbove(p, { traffic, world, CORNERS }) {
  const view = traffic.view();
  const own = p.box ? p.box.body.p : [p.x, p.y, p.z]; // the renderer leaves out what has its place outside the picture
  const boxed = k => view.ids[k] === 'man' && view.parts[k][0][0] === 'tr_';
  const n = view.ids.findIndex((id, k) => boxed(k) && Math.hypot(view.at[k * 8] - own[0], view.at[k * 8 + 2] - own[2]) < 0.01);
  if (n < 0) return NaN;
  const m = view.mats[view.first[n]];
  const at = CORNERS.map(([x, y, z]) => [0, 1, 2].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]));
  return Math.min(...at.map(([x, y, z]) => y - world.groundH(x, z, p.y + 0.5)));
}

export function knockOff({ need, car, crowd, traffic, bikes, world, box: { CORNERS, inside }, step: once }) {
  let steps = 0;
  const step = i => {
    once(i);
    steps++;
  };
  need(car.on, 'Nobody is at the wheel');
  const told = [];
  /** bicycles that fell because of the player */ const own = [];
  /** radians, after each fast blow: they differ, because no two falls are alike */ const rolls = [];
  for (const [kmh, side] of BLOWS) {
    const what = `at ${kmh} km/h from ${FROM[side]}`;
    const v = kmh / 3.6;
    car.reset(true);
    for (let k = 0; k < 60; k++) step();
    const c = traffic.out.find(o => o.spec.cycle && !o.dead && o.loose <= 0);
    need(c, 'There is no courier to drive into');
    const s = Math.sin(car.yaw);
    const n = Math.cos(car.yaw);
    const d = car.body.hl + car.body.zc + 1.3;
    const yaw = car.yaw + (side * Math.PI) / 2;
    Object.assign(c, { x: car.x + s * d, z: car.z + n * d, y: car.y, yaw, v: 0, vx: 0, vz: 0, w: 0, tip: 0, fell: 0 });
    c.held = true; // he waits there
    const count = bikes.list.length;
    car.vx = s * v;
    car.vz = n * v;
    let p;
    for (let k = 0; k < 120 && !p; k++) {
      step();
      p = crowd.folk.find(o => o.here && o.guise === c && !o.aboard);
    }
    need(p, `A courier stays on his bicycle when he is struck ${what}`);
    need(!traffic.out.includes(c), `A courier is there twice after a blow ${what}`);
    const b = bikes.list.at(-1);
    need(b?.body && (bikes.list.length > count || count > 6), `The bicycle does not fall ${what}`);
    own.push(b);
    const { J } = p;
    const from = [p.x, p.z];
    let last = null;
    let jerk = 0;
    let deep = 0;
    let turned = 0;
    let slid = 0;
    let high = 9;
    let seconds = 0;
    for (; seconds < 25 && p.state === 3 && !(p.dead && p.asleep); seconds += 1 / 120) {
      step({ brake: 1 });
      const now = Array.from(J.subarray(0, JOINTS * 3));
      need(now.every(Number.isFinite), `A joint is nowhere after a blow ${what}`);
      if (p.state !== 3) break;
      slid = Math.hypot(p.x - from[0], p.z - from[1]);
      if (last) turned += rolled(last, now);
      for (let j = 0; last && j < JOINTS * 3; j += 3) {
        jerk = Math.max(jerk, Math.hypot(now[j] - last[j], now[j + 1] - last[j + 1], now[j + 2] - last[j + 2]) * 120);
        deep = Math.max(deep, p.floor[j / 3] - now[j + 1]);
      }
      last = now;
      if (p.asleep) high = Math.max(...[0, 1, 2, 7, 8].map(j => now[j * 3 + 1] - p.floor[j]));
    }
    const line = `${kmh} km/h from ${FROM[side]} ${slid.toFixed(0)} m${p.dead ? ', stays down' : ''}`;
    if (process.env.TELL) {
      const apart = Math.hypot(b.cycle.x - p.x, b.cycle.z - p.z).toFixed(1);
      const more = { jerk, turned, high, seconds, hurt: p.hurt, apart: +apart, deep };
      console.log(line, ...Object.entries(more).map(([k, n]) => `${k} ${n.toFixed(1)}`));
    }
    need(p.dead ? p.asleep : p.state !== 3, `A courier neither gets up nor comes to rest ${what}`);
    need(high < 0.45, `A courier does not lie down ${what}: ${high.toFixed(2)} m high`);
    need(deep < 0.25, `A courier sinks ${deep.toFixed(2)} m into the road ${what}`);
    need(jerk < v * 2.2 + 10, `A joint moves at ${jerk.toFixed(0)} m/s ${what}`);
    if (kmh > 40) rolls.push(Math.abs(turned));
    need(kmh < 40 || slid > 4, `A courier stops after ${slid.toFixed(1)} m ${what}`);
    need(Math.abs(b.cycle.R[4]) < 0.6, `The bicycle does not lie down ${what}`);
    if (kmh <= 20) need(!p.dead, `A courier dies of a blow ${what}`);
    for (let k = 0; k < 480 && p.box && !p.box.body.asleep; k++) step({ brake: 1 });
    const above = boxAbove(p, { traffic, world, CORNERS });
    if (process.env.TELL) console.log(`  box ${p.box ? 'off' : 'on his back'}, ${(above * 100).toFixed(0)} cm above the ground`);
    need(above > -0.05, `The box of a courier is not drawn, or lies ${(-above * 100).toFixed(0)} cm deep in the road ${what}`);
    need(!p.box || inside(p.J, p.box.body) < 0.03, `A courier lies in his box ${what}`);
    need(!p.box || (p.box.body.asleep && above < 0.08), `The box of a courier does not come to rest on the road ${what}`);
    p.here = false;
    step();
    need(!p.box, 'The box stays when its courier is gone');
    told.push(line);
  }
  // struck by another car, he falls off too, and lives; the player's own bicycles stay, however many others fall
  car.reset(true);
  for (let k = 0; k < 60; k++) step();
  let died = 0;
  for (let n = 0; n < 9; n++) {
    const c = traffic.out.find(o => o.spec.cycle && !o.dead && o.loose <= 0);
    const o = traffic.out.find(q => !q.spec.cycle && q.loose <= 0);
    need(c && o, 'There is no courier or no car to drive into him');
    const s = Math.sin(car.yaw);
    const k = Math.cos(car.yaw);
    const at = d => ({ x: car.x + s * d, z: car.z + k * d, y: car.y, yaw: car.yaw, v: 0, w: 0 });
    Object.assign(o, at(12), { vx: s * 9, vz: k * 9, loose: 2 });
    Object.assign(c, at(12 + o.spec.front + 1.3), { vx: 0, vz: 0, tip: 0, fell: 0 });
    let p;
    for (let q = 0; q < 60 && !p; q++) {
      step({ brake: 1 });
      p = crowd.folk.find(f => f.here && f.guise === c && !f.aboard);
    }
    need(p, `A courier stays on his bicycle when another car strikes him, the ${n + 1}. time`);
    for (let q = 0; q < 240; q++) step({ brake: 1 });
    died += p.dead;
    p.here = false;
    o.x += 400; // out of the way
  }
  need(died <= 2, `${died} of 9 couriers die of a blow by another car: only one who slides into a wall or a lamp post may`);
  need(own.every(b => bikes.list.includes(b)), 'An accident of others takes away a bicycle that the player left');
  told.push('and by other cars');
  car.reset(true);
  while (steps % 4) step(); // whatever comes next starts with a new picture, as before
  need(rolls.reduce((a, b) => a + b, 0) > 4, `Couriers slide and do not roll: ${rolls.map(r => r.toFixed(1)).join(' and ')} rad`);
  return `couriers knocked off: ${told.join('; ')}`;
}
