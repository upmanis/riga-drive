// The part of `npm run check` about bicycles: one is taken from the street, ridden and left; its rider is thrown off
// and picks it up again; a courier loses his.
/** the joints a body is held together by; the others are the umbrella */ const JOINTS = 13;
/** metres a joint may move between two pictures: a jump is more */ const JUMP = 0.35;

/** What check-game.mjs has set up; step: one step of it, with a picture every other time. */
export function bicycles({ need, start, player, car, crowd, traffic, loose, bikes, world, step }) {
  const { walker } = player;
  const J = crowd.me.J;
  let last = null;
  let n = 0;
  const run = (seconds, input = {}, until = () => false) => {
    for (let k = 0; k < seconds * 120 && !until(); k++) {
      step(input);
      if (++n % 2) continue;
      const now = Array.from(J.subarray(0, JOINTS * 3));
      need(now.every(Number.isFinite), 'The player on a bicycle has a joint that is nowhere');
      for (let j = 0; last && j < JOINTS * 3; j += 3) {
        const far = Math.hypot(now[j] - last[j], now[j + 1] - last[j + 1], now[j + 2] - last[j + 2]);
        need(far < JUMP, `A joint of the player jumps ${far.toFixed(2)} m between two pictures, with a bicycle (${player.mode})`);
      }
      last = now;
    }
  };
  const put = (x, z, yaw, y) => {
    crowd.appear(crowd.me, x, z, yaw, y);
    walker.put(x, z, yaw);
    last = null;
  };
  /** stands at one side of it, or at the end if there is no room, and presses E */
  const take = (at, offered) => {
    for (const a of [Math.PI / 2, -Math.PI / 2, 0, Math.PI, 0.8, -0.8, 2.4, -2.4]) {
      const x = at.x + Math.sin(at.yaw + a) * 1.5;
      const z = at.z + Math.cos(at.yaw + a) * 1.5;
      if (!walker.free(x, z)) continue;
      put(x, z, at.yaw + a + Math.PI, at.y);
      player.aim();
      if (!player.target?.bike || !offered(player.target.bike)) continue; // something else is nearer
      player.use();
      if (player.mode === 'busy') return true;
    }
    return false;
  };
  const riding = () => player.driving && !!car.cycle;
  const getOff = what => {
    player.use();
    run(8, {}, () => player.mode === 'foot');
    need(player.mode === 'foot', `The player does not get off ${what}`);
    need(!bikes.list.some(b => b.held), 'A bicycle is still held by a player who walks');
  };

  // out of the car, and to a bicycle of the street
  car.vx = car.vz = 0;
  player.use();
  run(6, {}, () => player.mode === 'foot');
  need(player.mode === 'foot', 'The player does not get out of the car');
  const all = loose.bicycles(car.x, car.z, 400);
  if (all.length) {
    const count = all.length;
    need(all.slice(0, 12).some(b => take(b, o => o.street)), 'None of the bicycles in the street can be taken');
    run(16, {}, riding);
    need(riding(), 'The player does not get on a bicycle');
    need(loose.bicycles(car.x, car.z, 1e4).length >= count - 1, 'More than one bicycle went from the street');
    run(0.5);
    need(car.rider.stand === 1, 'Nobody holds a bicycle that stands still');
    getOff('one from the street');
    need(bikes.list.at(-1).stands, 'A bicycle that was left does not stand');
  }

  // on the road: speed, then thrown off, and up from the ground
  const { yaw } = start;
  const along = d => [start.x + Math.sin(yaw) * d, start.z + Math.cos(yaw) * d];
  const clear = d => [-1.5, 0, 1.5].every(a => walker.free(along(d)[0] + a * Math.cos(yaw), along(d)[1] - a * Math.sin(yaw)));
  const [x, z] = along([8, 12, 16, 20, 25, 30, -8, -12, -16].find(clear) ?? 8);
  const y = world.groundH(x, z);
  const b = bikes.adopt('bikeTown', null, { o: [x, y, z], R: [1, 0, 0, 0, 1, 0, 0, 0, 1] });
  b.cycle.place(x, y, z, yaw, 0);
  bikes.prop(b);
  need(take({ x, y, z, yaw }, o => o.free === b), 'A bicycle that stands on the road cannot be taken');
  run(16, {}, riding);
  need(riding(), 'The player does not get on a bicycle that stands on the road');
  run(4, { throttle: 1 });
  need(car.speed > 3, `A bicycle does ${(car.speed * 3.6).toFixed(0)} km/h after 4 s`);
  const top = car.speed;
  car.hit = 9;
  run(1 / 120);
  need(player.mode === 'busy', 'A hard blow does not throw the player off a bicycle');
  run(14, {}, () => player.mode === 'foot');
  need(player.mode === 'foot' && crowd.me.mine, 'The player does not get up after a fall from a bicycle');
  need(b.body, 'A bicycle stands after its rider was thrown off');
  run(2);
  const c = b.cycle;
  need(take({ x: c.x, y: c.y, z: c.z, yaw: c.yaw }, o => o.free === b && o.lies), 'A bicycle on the ground cannot be picked up');
  run(16, {}, riding);
  need(riding() && car.cycle === c && Math.abs(c.R[4]) > 0.9, 'The player does not get on a bicycle picked up from the ground');
  getOff('one picked up from the ground');

  // from under a courier
  const rider = traffic.out.find(v => v.spec.cycle && !v.off && v.tip < 0.1 && Math.hypot(v.x - car.x, v.z - car.z) < 300);
  if (rider) {
    rider.v = 0;
    if (take(rider, o => o.courier)) {
      run(16, {}, riding);
      need(riding() || player.mode === 'foot', 'The player is stuck with a courier');
      if (riding()) need(crowd.folk.some(p => p.here && p.guise && !p.aboard), 'A courier is gone together with his bicycle');
      const pushed = crowd.folk.find(p => p.here && p.guise && !p.aboard);
      if (riding()) run(1, { throttle: 1 });
      need(!pushed || (pushed.hurt < 3 && crowd.tyres.every(v => !v)), 'A courier bleeds although he was only pushed off');
      if (riding()) getOff("a courier's");
    }
  }
  return `a bicycle at ${(top * 3.6).toFixed(0)} km/h`;
}
