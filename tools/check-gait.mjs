// How people walk, part of tools/check-game.mjs: every way of walking at every speed, one cycle each.
// No joint may jerk, a foot that stands may not slide, and no sole may sink into the ground; the same for the manners of src/human/manner.ts.
const N = 240,
  /** the heel and the ball of a foot, seen from the ankle, and the height of the ankle, m */ SOLE = [-0.05, 0.125],
  HIGH = 0.085,
  ANKLE = 33,
  /** steps in a minute that people take on a pavement */ STEPS = [84, 134];

/** @param body src/body.ts @param Person of src/crowd.ts @param mannerOf of src/human/manner.ts */
export function gaits({ body, Person, mannerOf, need }) {
  const { LOOKS, PLANT, pose, stride } = body,
    woman = LOOKS.findIndex(l => l.woman);
  let jerk = 0,
    slide = 0;
  // `nimble` decides the manner, from tired to in a hurry; without one, they walk as recorded
  const quickest = [];
  for (const nimble of [0, 1.06, 1.15, 1.35, 1.64]) {
    const cadence = [];
    for (const variant of [0, woman])
      for (const way of [0, 1, 2]) {
        if (!nimble) continue;
        const p = Object.assign(new Person(), { variant, way, nimble, scale: variant ? 0.95 : 1.02 });
        p.manner = mannerOf(p);
        p.v = p.pace;
        const steps = (p.v / stride(p)) * 120,
          told = `${steps.toFixed(0)} steps a minute at ${p.v.toFixed(2)} m/s`;
        cadence.push(steps);
        need(steps > STEPS[0] && steps < STEPS[1], `${LOOKS[variant].name}, walk ${way}, takes ${told}`);
      }
    if (nimble) quickest.push(cadence.reduce((a, b) => a + b) / cadence.length);
  }
  need(quickest.at(-1) > quickest[0] * 1.2, 'Somebody in a hurry steps hardly quicker than somebody tired');
  for (const [variant, nimble] of [0, woman].flatMap(k => [0, 1.06, 1.35, 1.64].map(n => [k, n])))
    for (const way of [0, 1, 2])
      for (const v of nimble ? [0.5, 0.9, 1.35, 1.7, 2.1, 2.5] : [0.5, 1, 1.2, 1.4, 1.6, 1.9, 2.3, 3, 4.5]) {
        const p = Object.assign(new Person(), { variant, way, v, scale: 1, yaw: 0, time: 5, nimble: nimble || 1.3 });
        if (nimble) p.manner = mannerOf(p);
        const
          who = `${LOOKS[variant].name}, walk ${way}, ${v} m/s${nimble ? `, manner ${nimble}` : ''}`,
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
  // two people do not swing their arms alike, and neither do the two arms of one
  const swing = [1, 0.97, 1.03].map(scale => mannerOf(Object.assign(new Person(), { scale, nimble: 1.35 })).arms).flat();
  need(new Set(swing.map(a => a.toFixed(3))).size === swing.length, 'People swing all their arms alike');
  const steps = quickest.map(q => q.toFixed(0)).join(', ');
  return `feet slide at most ${(slide * 100).toFixed(1)} % of the way, joints jerk ${jerk.toFixed(1)} cm; ${steps} steps a minute from tired to in a hurry`;
}
