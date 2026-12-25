// The places where the game can start (src/game/start.ts), part of tools/check-game.mjs: at each the car must rest undisturbed and be able to drive away.
// They can be far apart, so each gets only the tiles around it.
const REACH = 100;

/** @param fetchTile brings one tile, @param all every tile of the city */
export async function tryStarts({ STARTS, world, Car, all, fetchTile, need }) {
  const T = world.T;
  for (const [name, at] of Object.entries(STARTS)) {
    const near = all.filter(t => Math.hypot(Math.max(t.ox - at.x, 0, at.x - t.ox - T), Math.max(t.oz - at.z, 0, at.z - t.oz - T)) <= REACH);
    need(near.length, `The start ${name} is outside the city`);
    for (const t of near) world.addTile(t, await fetchTile(t));
    world.head.spawn = at;
    const car = new Car(world),
      run = (sec, throttle) => {
        for (let k = 0; k < sec * 120; k++) car.step(1 / 120, { throttle, brake: 0, steer: 0, hand: false });
      },
      moved = () => Math.hypot(car.x - at.x, car.z - at.z);
    need(world.field(2, at.x, at.z) < 0, `The start ${name} is in the water`);
    run(1, 0);
    need(moved() < 0.1, `Something pushes the car away from the start ${name}`);
    need(Math.abs(car.y - world.groundH(car.x, car.z, car.y)) < 0.25, `The car does not rest on the ground at the start ${name}`);
    run(3, 1);
    need(moved() > 5, `The car cannot drive away from the start ${name}`);
    for (const t of near) world.dropTile(t);
  }
  return Object.keys(STARTS).length;
}
