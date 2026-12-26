// The part of `npm run check` about jumping out of a car that moves: slowly the player stays on their feet, faster they
// fall, are hurt the more the faster it was, get up again and limp; the car rolls on.
/** the joints of a body; the others are the umbrella */ const JOINTS = 13;
/** km/h */ const SPEEDS = [9, 25, 50, 100];

export function jumpOut({ need, player, car, crowd, step }) {
  const me = crowd.me;
  const { J } = me;
  const told = [];
  let before = -1;
  for (const kmh of SPEEDS) {
    const v = kmh / 3.6;
    player.seat();
    car.reset(true);
    for (let k = 0; k < 60; k++) step();
    car.vx = Math.sin(car.yaw) * v;
    car.vz = Math.cos(car.yaw) * v;
    car.springs.air = 0.5;
    player.use();
    need(player.mode === 'drive', 'The player gets out of a car that flies');
    car.springs.air = 0;
    player.use();
    need(player.mode === 'busy', `The player does not jump out at ${kmh} km/h`);
    const wagon = player.vehicle;
    const from = [wagon.x, wagon.z];
    let last = null;
    let seconds = 0;
    let fell = false;
    let jerk = 0;
    let deep = 0;
    let x0 = 0;
    let z0 = 0;
    let slid = 0;
    let high = 0;
    for (; seconds < 25 && player.mode !== 'foot'; seconds += 1 / 120) {
      step();
      const now = Array.from(J.subarray(0, JOINTS * 3));
      need(now.every(Number.isFinite), `A joint is nowhere after a jump at ${kmh} km/h`);
      if (me.state === 3) {
        if (!fell) [x0, z0] = [me.x, me.z];
        fell = true;
        slid = Math.hypot(me.x - x0, me.z - z0);
        for (let j = 0; last && j < JOINTS * 3; j += 3) {
          jerk = Math.max(jerk, Math.hypot(now[j] - last[j], now[j + 1] - last[j + 1], now[j + 2] - last[j + 2]) * 120);
          deep = Math.max(deep, me.floor[j / 3] - now[j + 1]);
        }
        last = now;
        if (me.asleep) high = Math.max(...[0, 1, 2, 7, 8].map(j => now[j * 3 + 1] - me.floor[j]));
      }
    }
    need(player.mode === 'foot' && me.mine, `The player does not get up after a jump at ${kmh} km/h`);
    for (let k = 0; k < 240; k++) step();
    const rolled = Math.hypot(wagon.x - from[0], wagon.z - from[1]);
    need(rolled > v, `The empty car stops after ${rolled.toFixed(1)} m at ${kmh} km/h`);
    need(fell === kmh > 13, `At ${kmh} km/h the player ${fell ? 'falls' : 'does not fall'}`);
    need(jerk < v * 1.8 + 8, `A joint moves at ${jerk.toFixed(0)} m/s after a jump at ${kmh} km/h`);
    need(deep < 0.2, `The player sinks ${deep.toFixed(2)} m into the road at ${kmh} km/h`);
    need(high < 0.4, `The player does not lie down after a jump at ${kmh} km/h: ${high.toFixed(2)} m high`);
    need(me.hurt > before || !fell, `A jump at ${kmh} km/h hurts no more than a slower one`);
    need(kmh < 40 ? me.hurt < 6 : me.wounds > 0 && me.limp > 0.5, `At ${kmh} km/h: hurt ${me.hurt.toFixed(1)}, ${me.wounds} wounds`);
    before = me.hurt;
    told.push(fell ? `${kmh} km/h ${slid.toFixed(0)} m, hurt ${me.hurt.toFixed(1)}, ${me.wounds} wounds, up after ${seconds.toFixed(0)} s` : `${kmh} km/h on their feet`);
    if (process.env.TELL) console.log(told.at(-1), 'jerk', jerk.toFixed(1), 'deep', deep.toFixed(3), 'high', high.toFixed(2), 'limp', me.limp.toFixed(2), 'car', rolled.toFixed(0), 'pool', me.pool.toFixed(1));
  }
  player.seat();
  need(player.driving, 'The player does not get back to the wheel after a jump');
  return `jumps: ${told.join('; ')}`;
}
