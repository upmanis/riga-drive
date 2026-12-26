// Police officers on foot and breathing, part of tools/check-game.mjs: on a flat piece of ground of its own, with a net of straight paths.
const DT = 1 / 60,
  SIDE = 40;
/** paths round squares of 40 m */
function net() {
  const at = new Map(),
    all = [];
  const corner = (i, j) => at.get(`${i},${j}`) ?? at.set(`${i},${j}`, { x: i * SIDE, z: j * SIDE, out: [] }).get(`${i},${j}`);
  for (let i = -5; i < 5; i++)
    for (let j = -5; j < 5; j++)
      for (const [a, b] of [
        [corner(i, j), corner(i + 1, j)],
        [corner(i, j), corner(i, j + 1)],
      ]) {
        const e = { a, b, half: 1, cross: false, busy: 2 };
        a.out.push(e);
        b.out.push(e);
        all.push(e);
      }
  return all;
}

/** @param body src/body.ts */
export function patrol({ body, Crowd, Car, OWN, need }) {
  const { BONES, GUARD, POLICEMAN, POLICEWOMAN, CIVIL } = body,
    all = net();
  const flat = {
    head: { origin: [-5000, -5000], size: [10000, 10000], spawn: { x: 0, z: 0, yaw: 0 } },
    segs: [],
    circles: [],
    kinds: {},
    streets: { near: (x, z) => all.filter(e => Math.hypot((e.a.x + e.b.x) / 2 - x, (e.a.z + e.b.z) / 2 - z) < 30) },
    near: () => new Set(),
    groundH: () => 0,
    field: () => -1,
    here: () => true,
    spans: () => false,
    solid: (x, z) => [x, z],
    ray: () => 50,
  };
  const car = Object.assign(new Car(flat), { x: 3000, z: 3000 }),
    crowd = new Crowd(flat, car, true),
    folk = crowd.folk;
  crowd.focus = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0 };
  const count = bridge => {
    const test = new Crowd({ ...flat, spans: () => bridge }, car);
    test.focus = crowd.focus;
    for (let i = 0; i < 10; i++) test.frame(DT, [0, 2, 0], [0, 2, 9], 14, 0);
    return test.folk.slice(OWN).filter(p => p.here).length;
  };
  need(count(false) === 150 && count(true) === 45, 'Bridge paths should have 30% of the daytime street crowd');
  const frame = () => {
    crowd.step();
    crowd.step();
    crowd.frame(DT, [0, 2, 0], [0, 2, 9], 3, 0); // in the small hours, when few are out
  };
  frame();
  const police = () => folk.slice(OWN).filter(p => p.here && (p.variant === POLICEMAN || p.variant === POLICEWOMAN));
  need(police().length === 4, `${police().length} police officers walk around the player at night, not four`);
  need(folk.slice(OWN).some(p => p.here && p.variant < CIVIL), 'Nobody but the police is out');
  const four = police(),
    pairs = [0, 2].map(k => [four[k], four[k + 1]]),
    ways = new Set();
  let apart = 0,
    near = 0,
    far = 0,
    went = 0,
    met = 0,
    most = 0;
  /** s that the two have been in step, or the left foot of one with the right one of the other */
  const same = [0, 0];
  let longest = 0;
  const N = 100 / DT;
  for (let t = 0; t < N; t++) {
    const was = four.map(p => [p.x, p.z]);
    frame();
    for (const [a, b] of pairs) {
      // one who was left behind far away and whose companion came back elsewhere goes alone
      if (!a.here || !b.here || b.first !== a) continue;
      ways.add(a.edge);
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (t > 5 / DT) far = Math.max(far, d);
      near = Math.max(near, 0.35 - d);
      apart += +(d > 1.8) / N / 2;
      const step = a.v > 0.8 && b.v > 0.8 && Math.abs(Math.sin((a.phase - b.phase) * 2 * Math.PI)) < 0.2,
        k = +(a !== four[0]);
      same[k] = step ? same[k] + DT : 0;
      longest = Math.max(longest, same[k]);
      // whether one looks at the other: 1.05 rad is as far as a head turns for that, and 0.95 for any other look
      const at = (p, o) => {
        const w = Math.atan2(o.x - p.x, o.z - p.z) - p.yaw;
        return p.turn * Math.sign(Math.sin(w)) > 0.96;
      };
      met += +(at(a, b) || at(b, a)) / N / 2;
      most = Math.max(most, Math.abs(a.turn), Math.abs(b.turn));
    }
    four.forEach((p, k) => {
      if (p.here && Math.hypot(p.x - was[k][0], p.z - was[k][1]) < 0.2) went += Math.hypot(p.x - was[k][0], p.z - was[k][1]) / 4;
    });
  }
  need(ways.size > 3 && went > 60, `The officers walk only ${went.toFixed(0)} m in 100 s, on ${ways.size} paths`);
  need(apart < 0.1 && far < 5, `Two officers are apart for ${(apart * 100).toFixed(0)} % of the time, at most ${far.toFixed(1)} m`);
  need(longest < 2.5, `Two officers walk in step for ${longest.toFixed(1)} s`);
  need(met > 0.02 && met < 0.6, `Two officers look at each other ${(met * 100).toFixed(0)} % of the time`);
  need(most < 1.2, `An officer turns his head by ${most.toFixed(2)} rad`);
  need(near < 0.05, 'Two officers walk through each other');

  // how far the front of the chest moves while somebody stands: the third row of its bone, for a point 12 cm before the back
  const other = new Crowd(flat, car, false);
  other.focus = crowd.focus;
  const swell = (variant, more, seconds = 8) => {
    const k = 60,
      p = other.folk[k];
    other.appear(p, 0, 0, 0);
    Object.assign(p, { variant, breath: -1, air: 0, puff: 0, act: { kind: 'free', t: 0, row: ROW } }, more);
    let [low, high] = [9, -9];
    for (let t = 0; t < seconds; t += DT) {
      other.frame(DT, [0, 2, -10], [0, 2, 0], 14, 0);
      const o = (k * BONES + 3) * 12,
        // how long the bone makes a step to the front
        long = Math.hypot(...[0, 1, 2].map(r => Math.hypot(...other.view.bones.subarray(o + r * 4, o + r * 4 + 3))));
      if (t < 1) continue;
      low = Math.min(low, long);
      high = Math.max(high, long);
    }
    p.here = false;
    return ((high - low) / low) * 100;
  };
  const rest = [0, 9, GUARD, body.ME, body.COURIER].map(v => swell(v, {})),
    tired = swell(0, { puff: 1 }, 6),
    dead = swell(0, { dead: true });
  need(rest.every(v => v > 0.6 && v < 3), `The chests of people who stand widen by ${rest.map(v => v.toFixed(1)).join(', ')} %`);
  need(tired > rest[0] * 1.4, 'Somebody out of breath breathes no deeper');
  need(dead < 0.01, 'The dead breathe');
  const pair = `at most ${far.toFixed(1)} m apart and in step for ${longest.toFixed(1)} s, one looks at the other ${(met * 100).toFixed(0)} % of the time`;
  const chests = `chests widen by ${Math.min(...rest).toFixed(1)} %, out of breath ${tired.toFixed(1)} %`;
  return `four officers walk ${went.toFixed(0)} m in 100 s, two and two ${pair}; ${chests}`;
}
/** hands at the seams, see POST in guards.ts */
const ROW = [0, 0.927, 0, 0, 0, 0, 0.066, 0.085, 0, 0, -0.066, 0.085, 0, 0, 0.243, 0.872, 0.03, -0.262, 0.872, 0.085, 0, 0.12, 0, 0, 0.35, 1];
