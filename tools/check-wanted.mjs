// Part of `npm run check`: when the police come after the player, and how it ends (src/game/wanted.ts). They come for a person hit, a police car
// rammed and a stolen car; they catch a player who stands, on foot too; and they give up on one they do not see.
export function wantedByPolice({ need, player, car, crowd, traffic, world, step, Wanted }) {
  const t0 = Date.now(),
    wanted = new Wanted({ W: world, car, player, crowd, traffic });
  let freed = 0,
    steps = 0;
  wanted.free = () => freed++;
  const wait = (sec, until = () => false) => {
    for (let k = 0; k < sec * 120; k++) {
      wanted.step(1 / 120);
      step({ hand: true });
      steps++;
      if (player.driving) car.vx = car.vz = car.w = 0;
      if (until()) return (k + 1) / 120;
    }
    return 0;
  };
  const start = () => {
      wanted.leave();
      const { x, z, yaw } = world.head.spawn;
      player.release(x, z, yaw);
      need(player.driving && car.on && car.profile.id === 'e36', 'The player let go by the police does not sit in their own car');
      need(wanted.state === 'calm' && !wanted.units.length, 'The police are still there after the end of a chase');
      wait(2);
    },
    police = () => traffic.cars.filter(c => c.spec.id === 'superb').length,
    usual = police(),
    many = traffic.cars.length;

  // nothing happens without a reason
  start();
  wait(3);
  need(wanted.state === 'calm', 'The police come after a player who has done nothing');
  crowd.hits++;
  wait(0.1);
  need(wanted.state === 'wanted' && wanted.level === 1, 'Nobody comes after a player who has hit somebody');
  need(wait(20, () => wanted.units.length === 1), 'No police car sets off');
  const { chase } = wanted.units[0];
  need(chase.far < 260, `The police car sets off ${chase.far.toFixed(0)} m away`);
  need(wanted.sirens[0] === chase.far, 'The police car after the player has no siren');
  // a player who stands is caught
  const arrest = wait(60, () => wanted.over);
  need(arrest, `The police do not catch a player who stands: ${chase.far.toFixed(0)} m away, ${wanted.held.toFixed(2)}`);
  need(wait(6, () => freed === 1) && wanted.state === 'calm', 'The player is not let go after being caught');
  need(!wanted.units.length && !traffic.view().beacons.length, 'The police go on after they have caught the player');

  // on foot: they get out and run
  start();
  player.use();
  need(wait(6, () => player.mode === 'foot'), 'The player does not get out');
  wanted.crime(1);
  let afoot = 0;
  const grabbed = wait(60, () => {
    afoot = Math.max(afoot, ...wanted.units.map(u => u.squad.afoot.length), 0);
    return wanted.over;
  });
  need(afoot === 2, `${afoot} officers get out of their car to run after the player, not 2`);
  need(grabbed, 'The officers do not catch a player who stands on foot');
  const { squad } = wanted.units[0],
    unit = squad.car;
  need(wait(6, () => freed === 2), 'The player on foot is not let go');
  need(!squad.out && !unit.driverless && player.crew.of(unit)?.length === 2, 'The officers are not back in their car');
  wait(0.5);
  need(player.crew.of(unit)?.every(p => p.aboard && !p.hunts), 'The officers do not sit in their car again');

  // they go back to the car by themselves when it is over
  start();
  player.use();
  wait(6, () => player.mode === 'foot');
  wanted.crime(1);
  need(wait(60, () => wanted.units[0]?.squad.afoot.length), 'The officers do not get out a second time');
  const empty = wanted.units[0];
  need(empty.car.driverless && !wanted.eyes(empty).includes(empty.car), 'The empty police car sees the player');
  wanted.end('escaped');
  need(wait(25, () => !wanted.units.length), 'The officers do not drive on when the player got away');
  need(!traffic.view().beacons.length, 'A police car still flashes its lamps when nobody is wanted');

  // the switch in the menu
  start();
  wanted.crime(1);
  need(wait(20, () => wanted.units.length), 'No police car sets off before the switch');
  wanted.turn(false);
  need(wait(25, () => !wanted.units.length) && wanted.state === 'calm', 'The police go on although the player has switched them off');
  wanted.crime(5);
  need(wanted.state === 'calm', 'The police come although the player has switched them off');
  wanted.turn(true);

  // on the roof of the player's car nobody gets out; it comes down before it joins the traffic again
  start();
  wanted.crime(1);
  need(wait(20, () => wanted.units.length), 'No police car sets off to land on the player');
  const lands = wanted.units[0];
  const over = { x: car.x, y: car.y + 2.2, z: car.z, yaw: car.yaw + 0.8, vx: 0, vz: 0, w: 0 };
  Object.assign(lands.car, over);
  Object.assign(lands.chase.car, over, { vy: 0 });
  lands.chase.car.springs.air = 1;
  const { above } = lands.chase.car;
  need(wait(1, () => above.perched), 'The police car falls through the car of the player');
  need(!lands.squad.out, 'Officers get out on the roof of a car');
  wanted.turn(false);
  let high = 0;
  const down = wait(25, () => {
    if (!wanted.units.length) return true;
    high = +above.aloft;
    return false;
  });
  need(down && !high, 'The police car does not come down from a roof before it drives on');
  wanted.turn(true);

  // out of sight they give up: the player is far away under nobody's eyes
  start();
  wanted.crime(1);
  need(wait(20, () => wanted.units.length), 'No police car sets off a third time');
  wanted.sees = () => false;
  wanted.hold = () => {};
  const hid = wait(60, () => wanted.state === 'hiding'),
    gone = wait(60, () => wanted.state === 'escaped' || wanted.over);
  need(hid && gone && wanted.state === 'escaped', 'The police do not give up on a player they do not see');
  delete wanted.sees;
  delete wanted.hold;
  need(wait(10, () => wanted.state === 'calm'), 'The page says for too long that the player got away');

  // worse deeds bring more cars, and afterwards they go
  start();
  for (let k = 0; k < 5; k++) {
    wanted.crime(1);
    wait(1.6);
  }
  need(wanted.level === 3, `After five deeds the level is ${wanted.level}, not 3`);
  wanted.hold = () => {};
  const three = wait(60, () => wanted.units.length === 3);
  need(three, `${wanted.units.length} police cars come after the player, not 3`);
  wait(15);
  need(traffic.cars.length === many, `There are ${traffic.cars.length} cars during a chase, not ${many}`);
  need(traffic.view().beacons.length === 12, 'Not all three police cars flash their lamps');
  delete wanted.hold;
  wanted.leave();
  need(police() === usual, `${police()} police cars are there after the cut, not ${usual}`);
  // those that came from outside also go by themselves, once nobody sees them
  need(wanted.backup.call() && police() > usual, 'No ordinary car makes room for another police car');
  const back = wait(60, () => police() === usual);
  need(back, `${police()} police cars stay on the streets, not ${usual}`);

  // a police car that is rammed, and one that is stolen
  start();
  const cop = traffic.out.find(c => c.spec.id === 'superb');
  need(cop, 'There is no police car to ram');
  traffic.rammed(cop, -3);
  need(wanted.state === 'calm', 'The player is wanted although a police car drove into them');
  traffic.rammed(cop, 5);
  need(wanted.state === 'wanted', 'Nobody minds that the player rams a police car');
  start();
  player.stole(cop);
  need(wanted.level === 2, 'Nobody minds that the player steals a police car');
  start();

  // caught on a bicycle: it stays behind, and somebody can take it again
  const { bikes } = player.riding.X,
    bike = bikes.adopt('bikeTown', null, { o: [car.x + 1.5, car.y, car.z], R: [1, 0, 0, 0, 1, 0, 0, 0, 1] });
  need(bike, 'There is no bicycle for the check');
  player.saddle(bike, 1, true);
  need(car.cycle && bike.held, 'The player does not ride the bicycle');
  start();
  need(!car.cycle && !bike.held, 'The bicycle does not stay behind when the police let the player go');
  world.loose?.drop(bike.body);
  bikes.list = bikes.list.filter(b => b !== bike);

  start();
  traffic.rammed = player.stole = () => {};
  // the street is as empty as before for whatever comes next
  traffic.left = [];
  player.vehicle = null;
  for (const c of traffic.out) if (Math.hypot(c.x - car.x, c.z - car.z) < 25) traffic.place(c);
  while (steps % 24) wait(1 / 120); // whatever comes next starts with a new picture
  const took = ((Date.now() - t0) / 1000).toFixed(1);
  return `caught after ${arrest.toFixed(0)} s in the car and ${grabbed.toFixed(0)} s on foot, three police cars after ${three.toFixed(0)} s (${took} s)`;
}
