// How people walk, part of tools/check-game.mjs: every way of walking at every speed, one cycle each.
// No joint may jerk, a foot that stands may not slide, and no sole may sink into the ground.
const N = 240,
  /** the heel and the ball of a foot, seen from the ankle, and the height of the ankle, m */ SOLE = [-0.05, 0.125],
  HIGH = 0.085,
  ANKLE = 33;

/** @param body src/body.ts @param Person of src/crowd.ts */
export function gaits({ body, Person, need }) {
  const { LOOKS, PLANT, pose, stride } = body,
    woman = LOOKS.findIndex(l => l.woman);
  let jerk = 0,
    slide = 0;
  for (const variant of [0, woman])
    for (const way of [0, 1, 2])
      for (const v of [0.5, 1, 1.2, 1.4, 1.6, 1.9, 2.3, 3, 4.5]) {
        const p = Object.assign(new Person(), { variant, way, v, scale: 1, yaw: 0, time: 5 }),
          who = `${LOOKS[variant].name}, walk ${way}, ${v} m/s`,
          far = stride(p) / N,
          seen = [];
        let slid = 0,
          stood = 0;
        for (let n = 0; n < N + 2; n++) {
          p.phase = (n / N) % 1;
          pose(p, p.J, p.foot);
          need(p.J.every(Number.isFinite), `A joint is nowhere: ${who}`);
          const soles = [0, 1].map(k => {
            const [x, y, z] = p.foot.subarray(k * 3, k * 3 + 3),
              l = Math.hypot(x, z),
              up = [(-x / l) * y, l, (-z / l) * y];
            return SOLE.map(b => [x, y, z].map((f, j) => p.J[ANKLE + k * 3 + j] + f * b - up[j] * HIGH));
          });
          need(soles.flat().every(s => s[1] > -0.03), `A sole is in the ground: ${who}`);
          seen.push({ J: Float64Array.from(p.J), soles, down: [PLANT[0], PLANT[3]] });
          if (n < 1) continue;
          const [a, b] = seen.slice(-2);
          for (const k of [0, 1])
            if (a.down[k] && b.down[k]) {
              // the body stays where it is, so the ground goes back
              slid += Math.min(...[0, 1].map(e => Math.hypot(b.soles[k][e][0] - a.soles[k][e][0], b.soles[k][e][2] - a.soles[k][e][2] + far)));
              stood++;
            }
          if (n < 2) continue;
          const c = seen.at(-3);
          for (let j = 0; j < 39; j += 3) {
            const d = Math.hypot(...[0, 1, 2].map(r => b.J[j + r] - 2 * a.J[j + r] + c.J[j + r])) * 100;
            jerk = Math.max(jerk, d);
            need(d < 4, `A joint jerks by ${d.toFixed(1)} cm: ${who}, joint ${j / 3}`);
          }
        }
        need(stood > N / 5, `The feet are hardly ever on the ground: ${who}`);
        const rate = slid / stood / far;
        slide = Math.max(slide, rate);
        need(rate < 0.12, `Feet slide by ${(rate * 100).toFixed(0)} % of the way: ${who}`);
      }
  return `feet slide at most ${(slide * 100).toFixed(1)} % of the way, joints jerk ${jerk.toFixed(1)} cm`;
}
