// Part of `npm run check`: two officers sit in every police car, and when the player takes it, one is pulled out and the other gets out by the
// door on their own side and runs away. Tried from both sides, and given up halfway. Its lamps and siren are off until the player switches them on.
/** the inside of the roof of the police car, m */ const ROOF = 1.42;

export function police({ officers, need, player, car, crowd, traffic, step: once, Horn }) {
  const t0 = Date.now();
  let pressed = false;
  const horn = new Horn(car, player, traffic, () => pressed);
  const alarm = () => traffic.siren && traffic.view().beacons.length === 4;
  const quiet = () => !traffic.siren && !traffic.view().beacons.length;
  pressed = true;
  need(horn.kind === 'beep' && horn.beeps, 'The horn of an ordinary car does not sound');
  pressed = false;
  need(!horn.beeps, 'The horn sounds although nobody presses it');
  let steps = 0;
  const step = () => {
    steps++;
    once();
  };
  const seen = (c, p) => {
    const s = Math.sin(c.yaw),
      k = Math.cos(c.yaw);
    return [(p.x - c.x) * k - (p.z - c.z) * s, (p.x - c.x) * s + (p.z - c.z) * k];
  };
  const wait = (sec, until) => {
    for (let k = 0; k < sec * 120; k++) {
      step();
      if (until()) return true;
    }
    return false;
  };
  const crewed = () => traffic.out.find(c => c.spec.id === 'superb' && player.crew.of(c));
  /** the police car stands where the player's car was, and the player beside it */
  const meet = side => {
    car.reset(true);
    need(wait(40, crewed), 'No officers sit in a police car');
    const at = { x: car.x, y: car.y, z: car.z, yaw: car.yaw };
    player.use();
    need(wait(8, () => player.mode === 'foot'), 'The player does not get out');
    need(horn.kind === 'none' && quiet(), 'The lamps or the siren stay on when the player gets out');
    const c = crewed();
    traffic.left = [];
    Object.assign(c, at, { held: true, v: 0, vx: 0, vz: 0, w: 0, loose: 0 });
    for (let k = 0; k < 8; k++) step(); // they are seated once for each picture
    const pair = [...player.crew.of(c)];
    pair.forEach((p, k) => {
      const [a, b] = seen(c, p);
      need(p.here && p.aboard && officers.includes(p.variant), 'Somebody else than an officer sits in the police car');
      // from the joint of the head to its top: 0.17 m
      need(p.J[1] + 0.17 * p.scale < c.y + ROOF, 'The head of an officer is in the roof');
      need(Math.abs(a - (k ? -0.38 : 0.38)) < 0.1 && Math.abs(b) < 0.5, `An officer sits beside the seat: ${a.toFixed(2)}, ${b.toFixed(2)}`);
      const head = p.J[1] - c.y;
      need(head > 1 && head < 1.3, `The head of an officer is ${head.toFixed(2)} m above the road`);
    });
    const s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      a = side * (c.hw + 0.7);
    player.walker.put(c.x + a * k, c.z - a * s, c.yaw - (side * Math.PI) / 2);
    c.held = false;
    player.use();
    need(player.mode === 'busy', 'The player cannot take the police car');
    return { c, pair };
  };
  for (const side of [1, -1]) {
    const { c, pair } = meet(side),
      [first, mate] = side > 0 ? pair : [pair[1], pair[0]],
      other = +(side > 0);
    let opened = 0,
      way = 0;
    const inside = wait(12, () => {
      opened = Math.max(opened, c.open[other]);
      if (!mate.aboard && !way) way = Math.sign(seen(c, mate)[0]);
      return player.driving;
    });
    need(inside && car.profile.id === 'superb', 'The player does not get into the police car');
    need(!first.mine && !mate.mine, 'An officer is still held when the player sits at the wheel');
    need(opened > 0.5, 'The second officer does not open the door');
    need(way === -side, 'The second officer gets out on the wrong side');
    need(horn.kind === 'police' && quiet(), 'The lamps or the siren are on before the player switches them on');
    horn.press();
    need(alarm() && !horn.beeps, 'The key H does not switch on the lamps and the siren of the police car');
    horn.press();
    need(quiet(), 'The key H does not switch off the lamps and the siren');
    horn.press(); // still on when the player leaves this car, see below
    for (let k = 0; k < 8; k++) step();
    need(crowd.me.here && crowd.me.aboard, 'Nobody is seen at the wheel of the police car');
    // one who was thrown out lies for 2.2 s at most and needs 2 s to get up
    need(wait(5, () => mate.state === 2), `The second officer does not get up: state ${mate.state}`);
    const from = [mate.x, mate.z];
    wait(3, () => false);
    const ran = Math.hypot(mate.x - from[0], mate.z - from[1]);
    need(ran > 5 && mate.state === 2, `The second officer does not run away: ${ran.toFixed(1)} m in 3 s, state ${mate.state}`);
  }
  // the windows of a VAZ-2106 are clear too: one driver sits in it, and is the one who is pulled out
  {
    car.reset(true);
    const old = () => traffic.out.find(c => c.spec.id === 'vaz2106' && player.crew.of(c));
    need(wait(40, old), 'Nobody sits in the VAZ-2106');
    const at = { x: car.x, y: car.y, z: car.z, yaw: car.yaw };
    player.use();
    need(wait(8, () => player.mode === 'foot'), 'The player does not get out');
    const c = old();
    traffic.left = [];
    Object.assign(c, at, { held: true, v: 0, vx: 0, vz: 0, w: 0, loose: 0 });
    for (let k = 0; k < 8; k++) step();
    const sits = player.crew.of(c),
      [a, b] = seen(c, sits[0]),
      head = sits[0].J[1] - c.y;
    need(sits.length === 1 && sits[0].variant < 18, 'Not one ordinary driver sits in the VAZ-2106');
    const fits = Math.abs(a - 0.34) < 0.1 && Math.abs(b) < 0.5 && head > 0.95 && head < 1.3;
    need(fits, `The driver of the VAZ-2106 sits wrong: ${a.toFixed(2)}, ${b.toFixed(2)}, ${head.toFixed(2)}`);
    const s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      d = c.hw + 0.7;
    player.walker.put(c.x + d * k, c.z - d * s, c.yaw - Math.PI / 2);
    c.held = false;
    player.use();
    need(wait(12, () => player.driving) && car.profile.id === 'vaz2106', 'The player does not get into the VAZ-2106');
    need(!sits[0].mine && !sits[0].aboard, 'The driver of the VAZ-2106 is not pulled out');
    for (let k = 0; k < 8; k++) step();
    need(crowd.me.here && crowd.me.aboard, 'Nobody is seen at the wheel of the VAZ-2106');
  }
  // one can look into every car: each has its own driver, who sits below the roof
  {
    const cars = traffic.out.filter(c => !c.spec.cycle && !c.driverless),
      sit = cars.map(c => player.crew.of(c)),
      all = sit.flat();
    need(cars.length && sit.every((l, k) => l?.length === (cars[k].spec.id === 'superb' ? 2 : 1)), 'Nobody sits in one of the cars');
    need(new Set(all).size === all.length && all.every(p => p.here && p.aboard), 'One driver sits in two cars');
    sit.forEach(([p], k) => {
      const c = cars[k],
        room = c.spec.height - (p.J[1] + 0.1 - c.y);
      need(room > 0.03 && room < (c.spec.id === 'sprinter' ? 1.5 : 0.4), `The driver of ${c.spec.id} has ${room.toFixed(2)} m above them`);
    });
  }
  const { c, pair } = meet(1);
  need(wait(6, () => c.open[0] > 0.3), 'The door of the police car does not open');
  player.doing.cancel();
  player.doing = null;
  player.mode = 'foot';
  for (let k = 0; k < 8; k++) step();
  need(player.crew.of(c)?.every((p, k) => p === pair[k] && p.here && p.aboard), 'The officers do not stay when the player gives up');
  wait(1, () => false);
  car.reset(true);
  while (steps % 4) step(); // whatever comes next starts with a new picture, as before
  return `both officers leave the police car (${((Date.now() - t0) / 1000).toFixed(1)} s)`;
}
