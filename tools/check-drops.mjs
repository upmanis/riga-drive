// The part of `npm run check` about the ground beside bridges: a car that drives at the side or the end of a ramp from below stops there and is not lifted
// onto it at once, one at the top is not held back, and the roads of data/ground-repairs.json are even. Loads only the tiles around those places.
const DT = 1 / 120;
/** x, z, height and direction [east, south] of a car on the ground that drives at a wall: Salu tilts, Akmens tilts, Vanšu tilts, Eksporta iela */
const SIDES = [
  ['a ramp of Salu tilts', 965, 1412, 1.54, 0.7, 0.7],
  ['a ramp of Salu tilts', 1025, 1417, 1.93, 0, 1],
  ['Salu tilts at Krasta iela', 877, 1550, 2.46, -0.7, 0.7],
  ['Salu tilts on Zaķusala', 456, 2015, 2.1, -1, 0],
  ['Akmens tilts', -530, 599, 1.46, 0.7, -0.7],
  ['the ramp of Vanšu tilts', -1371, 133, 3.67, -1, 0],
  ['the bridge of Eksporta iela', -939, -657, -0.85, 0.7, 0.7],
];
/** the same for a car on a ramp that drives at its edge */ const TOP = [1007, 1396, 7.7, 0.7, -0.7];
/** roads that the laser scan had wrong */
const EVEN = [
  ['Brīvības iela 95', [[1110, -1016], [1144, -1038]]],
  ['Kuģu iela at Akmens tilts', [[-928, 993], [-931.5, 976], [-932.5, 967], [-931, 954]]],
  ['the loop of Kuģu iela', [[-984, 960], [-994, 962], [-1005, 962]]],
];

export async function groundSteps({ need, world, all, fetchTile, Car }) {
  const around = async (x, z) => {
    const T = world.T,
      tiles = all.filter(t => Math.max(t.ox - x, x - t.ox - T, t.oz - z, z - t.oz - T) < 24);
    for (const t of tiles) world.addTile(t, await fetchTile(t));
    return () => tiles.forEach(t => world.dropTile(t));
  };
  for (const [name, x, z, y, a, b] of SIDES) {
    const leave = await around(x, z),
      car = new Car(world),
      yaw = Math.atan2(a, b);
    // 5 m back, so that no part of the car is in the wall to begin with
    Object.assign(car, { x: x - a * 5, z: z - b * 5, y, yaw, vx: a * 6, vz: b * 6 });
    let most = 0;
    for (let k = 0; k < 3 / DT; k++) {
      const was = car.y;
      car.step(DT, { throttle: 0.3, brake: 0, steer: 0, hand: false });
      most = Math.max(most, car.y - was);
    }
    if (process.env.TELL)
      console.log(name, 'most', most.toFixed(3), 'ends', (car.y - y).toFixed(2), 'm higher after', Math.hypot(car.x - x, car.z - z).toFixed(1));
    need(car.y - y < 1, `At ${name} (${x}, ${z}) a car from below is lifted ${(car.y - y).toFixed(1)} m`);
    leave();
  }
  { // from the top it goes over the edge of a ramp without a railing
    const [x, z, y, a, b] = TOP,
      leave = await around(x, z),
      car = new Car(world);
    Object.assign(car, { x, z, y, yaw: Math.atan2(a, b), vx: a * 8, vz: b * 8 });
    for (let k = 0; k < 2 / DT; k++) car.step(DT, { throttle: 0.5, brake: 0, steer: 0, hand: false });
    if (process.env.TELL) console.log('from the top', (car.y - y).toFixed(2), Math.hypot(car.x - x, car.z - z).toFixed(1));
    need(car.y < y - 2, `A car at the top of a ramp (${x}, ${z}) cannot drive over its edge`);
    leave();
  }
  for (const [name, line] of EVEN) {
    const leave = await around(...line[0]);
    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]],
        L = Math.hypot(q[0] - p[0], q[1] - p[1]),
        at = s => world.land(p[0] + ((q[0] - p[0]) * s) / L, p[1] + ((q[1] - p[1]) * s) / L);
      for (let s = 0; s + 1 <= L; s += 0.5) {
        const step = Math.abs(at(s + 1) - at(s));
        need(step < 0.2, `The road ${name} has a step of ${step.toFixed(1)} m`);
      }
    }
    leave();
  }
  return `cars stop at ${SIDES.length} walls of bridges, ${EVEN.length} roads are even`;
}
