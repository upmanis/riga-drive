// The player on foot, part of tools/check-game.mjs: gets out of the car, walks, runs in curves, stops and turns.
// A foot that stands must stay where it is, and all joints must move smoothly.
const DT = 1 / 120,
  ANKLE = [33, 36] /* where the ankles are in the joints */,
  HEAD = 0;

/** @param step moves the rest of the game by DT and, every fourth time, makes a picture */
export function walkAbout({ player, crowd, car, step, need }) {
  const me = crowd.me,
    feet = crowd.steps.feet,
    go = (sec, right, ahead, run, yaw, each) => {
      for (let k = 0; k < sec * 120; k++) {
        player.step(DT, right, ahead, run, yaw(k / 120));
        step();
        if (k % 4 === 3) each?.();
      }
    };
  car.reset(true);
  player.use();
  for (let k = 0; k < 8 * 120 && player.mode !== 'foot'; k++) {
    player.step(DT, 0, 0, false, car.yaw);
    step();
  }
  need(player.mode === 'foot', `The player does not get out of the car: ${player.mode}`);

  /** heel and ball of a foot: one of them carries, and may not move */
  const soles = () =>
    [0, 1].map(k => {
      const a = ANKLE[k],
        [fx, fy, fz] = me.foot.subarray(k * 3, k * 3 + 3),
        l = Math.hypot(fx, fz),
        up = [(-fx / l) * fy, l, (-fz / l) * fy];
      return [-0.05, 0.125].map(b => [fx, fy, fz].map((f, j) => me.J[a + j] + f * b - up[j] * 0.085));
    });
  let was = null,
    slid = 0,
    stood = 0,
    worst = 0,
    jump = 0,
    head = null;
  const look = () => {
    const now = soles(),
      down = feet.map(f => f.down && f.t < 0),
      h = [me.J[HEAD] - me.x, me.J[HEAD + 1] - me.y, me.J[HEAD + 2] - me.z];
    need(me.J.every(Number.isFinite) && me.foot.every(Number.isFinite), 'A joint of the player is nowhere');
    if (was) {
      for (const k of [0, 1])
        if (down[k] && was.down[k]) {
          const d = Math.min(...[0, 1].map(e => Math.hypot(now[k][e][0] - was.now[k][e][0], now[k][e][2] - was.now[k][e][2])));
          slid += d;
          worst = Math.max(worst, d);
          stood++;
        }
      jump = Math.max(jump, Math.hypot(...h.map((q, j) => q - head[j])));
    }
    was = { now, down };
    head = h;
  };
  const along = car.yaw,
    x = me.x,
    z = me.z;
  go(2.5, 0, 1, false, () => along, look);
  go(4, 0, 1, true, t => along + Math.sin(t * 2.5) * 1.2, look);
  const far = Math.hypot(me.x - x, me.z - z);
  go(1.5, 0, 0, false, () => along, look);
  go(1, 0, 1, false, () => along + 2.5, look);
  go(1.5, 0, 0, false, () => along, look);
  need(far > 6, `The player hardly gets anywhere on foot: ${far.toFixed(1)} m`);
  need(stood > 100, `The player's feet are hardly ever on the ground: ${stood} times`);
  const rate = (slid / stood) * 30; // m/s
  need(rate < 0.1, `The player's feet slide on the ground: ${(rate * 100).toFixed(1)} cm/s, at most ${(worst * 100).toFixed(1)} cm in a picture`);
  need(jump < 0.12, `The player's head jumps: ${(jump * 100).toFixed(1)} cm in a picture`);
  need(
    feet.every(f => Math.hypot(f.dx, f.dz) < 0.08 && Math.abs(f.turn) < 0.5),
    'After a stop the player does not set the feet right',
  );
  player.seat();
  need(player.driving, 'The player does not get back to the wheel');
  return `${far.toFixed(0)} m on foot, soles slide ${(rate * 100).toFixed(1)} cm/s, worst ${(worst * 100).toFixed(1)} cm, head ${(jump * 100).toFixed(1)} cm`;
}
