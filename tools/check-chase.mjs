// Part of `npm run check`: a police car hunts the player. It flashes its lamps, comes near a player who stands, does not push them about, and
// afterwards drives on like everybody else. If the player takes it, the hunt is over. How well it drives in a long chase: tools/check-chase-far.mjs.
export function hunted({ need, player, car, traffic, world, step, Chase }) {
  const t0 = Date.now();
  let steps = 0;
  const wait = (sec, until = () => false) => {
    for (let k = 0; k < sec * 120; k++) {
      step({ hand: true });
      steps++;
      if (until()) return true;
    }
    return false;
  };
  const dark = () => !traffic.view().beacons.length;
  const find = () => traffic.out.find(c => c.spec.id === 'superb' && !c.driverless);
  car.reset(true);
  const chase = new Chase(world, traffic, car);
  need(dark(), 'A police car flashes its lamps although it hunts nobody');
  // from a street further away, out of sight
  const away = () => {
    const c = find();
    return c && traffic.place(c) && Math.hypot(c.x - car.x, c.z - car.z) > 60;
  };
  need(wait(20, away), 'There is no place for a police car further away');
  need(chase.start(), 'No police car comes after the player');
  const unit = chase.unit,
    from = chase.far;
  need(traffic.view().beacons.length === 4, 'The police car that hunts the player does not flash its lamps');
  need(wait(60, () => chase.far < 14), `The police car stays ${chase.far.toFixed(0)} m away from a player who stands`);
  wait(4);
  const at = [car.x, car.z];
  wait(3);
  need(chase.far < 16 && Math.abs(unit.v) < 1.5, `The police car does not stop beside the player but ${chase.far.toFixed(0)} m away`);
  need(Math.hypot(car.x - at[0], car.z - at[1]) < 0.5, 'The police car pushes a player who stands');
  chase.stop();
  need(dark() && !chase.unit && !unit.pilot, 'The police car goes on with the hunt after its end');
  // the player takes it
  need(wait(20, () => chase.start()), 'The police car does not come a second time');
  traffic.empty(chase.unit);
  wait(0.1);
  need(dark(), 'The police car still flashes its lamps when the player has taken it');
  chase.stop();
  need(wait(20, find), 'No other police car comes after the player has taken one');
  need(chase.start() && chase.unit === find(), 'No second police car can hunt the player');
  // the switch in the menu
  chase.stop();
  const switched = on => wait(20, () => (chase.keep(on), chase.on === on));
  need(switched(true) && !dark(), 'No police car comes although the player wants the chase');
  // it lies on the roof of a player who stands: it gets off, and only then gives up
  const { on } = car;
  car.on = true;
  Object.assign(chase.car, { x: car.x, y: car.y + 2.2, z: car.z, yaw: car.yaw + 0.8, vx: 0, vy: 0, vz: 0, w: 0 });
  Object.assign(chase.unit, { x: car.x, y: car.y + 2.2, z: car.z, yaw: car.yaw + 0.8, vx: 0, vz: 0, w: 0 });
  chase.car.springs.air = 1;
  need(wait(1, () => chase.car.above.perched), 'The police car falls through the car of the player');
  need(switched(false) && dark(), 'The police car goes on although the player has switched the chase off');
  car.on = on;
  traffic.left = traffic.left.filter(c => c.spec.id !== 'superb');
  player.vehicle = null;
  car.reset(true);
  while (steps % 4) wait(1 / 120); // whatever comes next starts with a new picture
  return `the police car reached the player from ${from.toFixed(0)} m (${((Date.now() - t0) / 1000).toFixed(1)} s)`;
}
