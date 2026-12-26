// How the player on foot moves, part of tools/check-game.mjs: starts, stops, turns on the spot, walks over kerbs and waits, on a flat piece of ground.
// Turning takes steps and the head goes first, a stop comes to rest soon and without stamping, and none of it holds up the controls.
const ANKLE = [33, 36],
  SOLE = [-0.05, 0.125],
  /** all joints a jump could be seen at: head, shoulders, elbows, hands, hips, knees, ankles */ SEEN = 13;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** @param film of tools/film.ts */
export function afoot({ film, need }) {
  const cm = v => (v * 100).toFixed(1);
  const shot = (p, k) => {
    const [x, y, z] = p.foot.subarray(k * 3, k * 3 + 3),
      l = Math.hypot(x, z),
      up = [(-x / l) * y, l, (-z / l) * y];
    return SOLE.map(b => [x, y, z].map((f, j) => p.J[ANKLE[k] + j] + f * b - up[j] * 0.085));
  };
  /** what is seen of him: `from` seconds on */
  const watch = (legs, from, ground) => {
    const all = [];
    film(legs, ground, (t, w, c) => {
      if (t < from) return;
      const p = c.me,
        hips = Math.atan2(-(p.J[23] - p.J[26]), p.J[21] - p.J[24]),
        chest = Math.atan2(-(p.J[5] - p.J[8]), p.J[3] - p.J[6]);
      const soles = [0, 1].map(k => shot(p, k));
      all.push({ t: t - from, v: p.v, yaw: p.yaw, J: Float64Array.from(p.J), at: [p.x, p.y, p.z], hips, look: chest + p.turn, soles });
    });
    return all;
  };
  /** how high the lower end of a sole is */
  const low = (s, k) => Math.min(...s.soles[k].map(q => q[1]));

  // turning round on the spot
  const round = watch([[1, 0, 0], [1.5, 0, -1]], 1),
    ahead = Math.max(...round.map(s => Math.abs(wrap(s.look - s.hips)))),
    there = round.find(s => Math.abs(s.yaw) > 2.8)?.t ?? 9,
    turning = round.filter(s => s.t <= there),
    lifted = [0, 1].map(k => Math.max(...turning.map(s => low(s, k))));
  need(ahead > 0.6, `The player turns round like a gun on its turret: the head is only ${ahead.toFixed(2)} rad ahead of the hips`);
  need(Math.min(...lifted) > 0.02, `The player turns round without lifting both feet: ${lifted.map(cm)} cm`);
  need(there < 0.62, `The player takes ${there.toFixed(2)} s to turn round`);
  const quick = watch([[1, 0, 0], [1, 0, 1]], 1).find(s => s.v > 1.4)?.t ?? 9;
  need(quick < 0.3, `The player takes ${quick.toFixed(2)} s to start walking`);

  // coming to a stop, at any moment of a step
  let rest = 0,
    stamp = 0;
  for (const run of [0, 1])
    for (let n = 0; n < 8; n++) {
      const go = 2 + n * (run ? 0.09 : 0.14),
        all = watch([[go, 0, 1, run], [2, 0, 0]], go),
        halt = all.findIndex(s => s.v === 0),
        end = all[halt].t;
      for (const k of [0, 1]) {
        const last = all.findLast((s, i) => i && Math.hypot(...[0, 1, 2].map(j => s.J[ANKLE[k] + j] - all[i - 1].J[ANKLE[k] + j])) > 0.0015);
        rest = Math.max(rest, last.t - end);
        // a foot that is almost on the ground is not lifted again to come down where it was
        const a = all.slice(halt),
          [from, to] = [a[0], a.at(-1)].map(q => q.soles[k][0]);
        if (low(a[0], k) < 0.03 && Math.hypot(from[0] - to[0], from[2] - to[2]) < 0.04) stamp = Math.max(stamp, ...a.map(q => low(q, k) - low(a[0], k)));
      }
    }
  need(rest < 0.62, `The player's feet come to rest only ${rest.toFixed(2)} s after a stop`);
  need(stamp < 0.03, `The player stamps on the spot after a stop: ${cm(stamp)} cm`);

  // no joint jerks, whatever the player does
  let jerk = 0,
    above = 0;
  const many = [[1, 0, 1], [1, 1, 0, 1], [1, 0, -1, 1], [0.4, 0, 0], [0.3, -1, 0], [0.5, 0, 0]],
    more = [[0.7, 0, 1, 1], [0.8, 0, 1], [0.6, -1, -1, 1], [1, 0, 0], [0.8, 0, 1, 0, 2.5]],
    seen = watch([...many, ...more], 0);
  for (let i = 2; i < seen.length; i++)
    for (let j = 0; j < SEEN; j++) {
      const [a, b, c] = [seen[i - 2], seen[i - 1], seen[i]].map(s => [0, 1, 2].map(r => s.J[j * 3 + r] - s.at[r]));
      const d = Math.hypot(...[0, 1, 2].map(r => a[r] - 2 * b[r] + c[r]));
      if (j < 7) above = Math.max(above, d);
      else jerk = Math.max(jerk, d);
    }
  need(jerk < 0.11, `A foot or knee of the player jerks by ${cm(jerk)} cm in a picture`);
  need(above < 0.07, `The upper body of the player jerks by ${cm(above)} cm in a picture`);

  // over a kerb: soles stay out of the stone
  let deep = 0;
  for (const run of [0, 1])
    for (const high of [0.14, -0.14])
      for (let n = 0; n < 5; n++) {
        const at = 1.5 + n * 0.17;
        for (const s of watch([[2, 0, 1, run]], 0.5, { kerb: [at, high] }))
          for (const [, y, z] of s.soles.flat()) deep = Math.max(deep, (z < at ? 0 : high) - y);
      }
  need(deep < 0.12, `The player's soles go ${cm(deep)} cm into a kerb`);

  // waiting: the hips go from one leg to the other
  const waits = watch([[40, 0, 0]], 5),
    hip = waits.map(s => (s.J[21] + s.J[24]) / 2),
    sway = Math.max(...hip) - Math.min(...hip);
  need(sway > 0.05, `The player waits like a statue: the hips move by ${cm(sway)} cm`);
  return (
    `turns round in ${there.toFixed(2)} s with the head ${ahead.toFixed(2)} rad ahead, feet ${lifted.map(cm).join(' and ')} cm up; rests ` +
    `${rest.toFixed(2)} s after a stop, stamps ${cm(stamp)} cm; ` +
    `jerks ${cm(above)} cm above and ${cm(jerk)} cm below the hips; sinks ${cm(deep)} cm into a kerb; sways ${cm(sway)} cm`
  );
}
