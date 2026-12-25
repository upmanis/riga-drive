// Part of `npm run check`: the honour guard stands before the Freedom Monument, on its terrace, looking away from it, with the rifle upright.
// They get tiles and a crowd of their own, because the drive of the check may start far from there.
const REACH = 60;

/** @param fetchTile brings one tile, @param all every tile of the city */
export async function onPost({ need, world, all, fetchTile, Car, Crowd, Guards, GUARDS, OWN, GUARD }) {
  const [x, z] = world.head.monument,
    T = world.T,
    near = all.filter(t => Math.hypot(Math.max(t.ox - x, 0, x - t.ox - T), Math.max(t.oz - z, 0, z - t.oz - T)) <= REACH);
  for (const t of near) world.addTile(t, await fetchTile(t));
  const crowd = new Crowd(world, new Car(world), false),
    guards = new Guards(world, crowd),
    two = crowd.folk.slice(OWN - GUARDS, OWN),
    from = d => {
      crowd.focus = { x: x + d, y: 0, z, yaw: 0, vx: 0, vz: 0 };
      for (let k = 0; k < 3; k++) crowd.frame(1 / 30, [x + d, 2, z], [x, 2, z], 12, 0);
    };
  crowd.before = () => guards.stand();
  from(40);
  need(two.every(p => p.here && p.variant === GUARD), 'The honour guard is not at the Freedom Monument');
  for (const p of two) {
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw),
      dx = p.x - x,
      dz = p.z - z,
      side = Math.abs(dx * c - dz * s),
      ahead = dx * s + dz * c;
    need(side > 3 && side < 6.5 && ahead > 5.8 && ahead < 9.4, `A guard is not on the terrace: ${side.toFixed(1)} m aside, ${ahead.toFixed(1)} m ahead`);
    const [ux, uy, uz, tx, ty, tz] = p.J.slice(39, 45); // the ends of the rifle
    need(ty > uy && Math.hypot(tx - ux, tz - uz) < 0.01, 'The rifle of a guard leans');
    const soles = Math.min(p.J[11 * 3 + 1], p.J[12 * 3 + 1]) - p.y;
    need(Math.abs(soles - 0.085 * p.scale) < 0.01, `The feet of a guard are ${soles.toFixed(2)} m up`);
  }
  need(Math.abs(two[0].y - two[1].y) < 0.01 && two[0].scale === two[1].scale, 'The guards stand unevenly');
  from(200);
  need(!two.some(p => p.here), 'The honour guard stands there although the monument is far away');
  for (const t of near) world.dropTile(t);
  return 'two guards on post';
}
