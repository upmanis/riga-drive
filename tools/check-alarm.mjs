// What people do when something frightens or hurts them, part of tools/check-pavement.mjs: they raise their hands and step back, look over the
// shoulder while they run, keep their arms in front of the back while they fall, and hold what hurts when they walk off.
const DT = 1 / 60;
const [SHL, SHR, HAL, HIL, HIR] = [1, 2, 5, 7, 8];
const at = (J, j) => [J[j * 3], J[j * 3 + 1], J[j * 3 + 2]];
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** m that a joint is in front of the back, and beside the spine */
function placed(J, j) {
  const mid = (a, b) => at(J, a).map((v, k) => (v + J[b * 3 + k]) / 2),
    h = mid(HIL, HIR),
    unit = v => v.map(q => q / (Math.hypot(...v) || 1)),
    u = unit(mid(SHL, SHR).map((v, k) => v - h[k])),
    l = at(J, SHL).map((v, k) => v - J[SHR * 3 + k]),
    f = unit([l[1] * u[2] - l[2] * u[1], l[2] * u[0] - l[0] * u[2], l[0] * u[1] - l[1] * u[0]]);
  return at(J, j).reduce((s, v, k) => s + (v - h[k]) * f[k], 0);
}

/** @param put somebody on the pavement @param frame one picture, both from check-pavement.mjs */
export function alarms({ put, frame, need, variants }) {
  let fast = 0,
    back = 9;
  for (const variant of variants) {
    // somebody is run over in front of them
    const { crowd, p } = put(variant, [[0, 0], [0, 60]], { v: 1.3 });
    for (let k = 0; k < 20; k++) frame(crowd);
    const z = p.z,
      J = p.J;
    crowd.scare = [p.x, p.z + 4, 8];
    let up = 0,
      least = z,
      looks = 0,
      old = J.slice(),
      most = z;
    for (let t = 0; t < 5; t += DT) {
      frame(crowd);
      if (t < 0.6) up = Math.max(up, Math.min(J[HAL * 3 + 1], J[HAL * 3 + 4]) - p.y);
      if (t < 0.9) [most, least] = [Math.max(most, p.z), p.z];
      if (t > 1.5) looks = Math.max(looks, Math.abs(p.turn));
      for (let j = 0; j < 33; j += 3) fast = Math.max(fast, gap(old.subarray(j, j + 3), J.subarray(j, j + 3)) / DT);
      old = J.slice();
    }
    need(up > 1.05, `Nobody raises their hands in fright: ${up.toFixed(2)} m`);
    need(looks > 0.7, `Nobody looks back while they run: ${looks.toFixed(2)} rad`);
    back = Math.min(back, most - least);
    // and somebody who was hurt at the left leg
    const hurt = put(variant, [[0, 0], [0, 60]], { limp: 0.8 });
    frame(hurt.crowd);
    hurt.p.fright.sore = HIL;
    for (let k = 0; k < 90; k++) frame(hurt.crowd);
    const far = gap(at(hurt.p.J, HAL), at(hurt.p.J, HIL));
    need(far < 0.24, `Somebody who limps does not hold the leg: the hand is ${far.toFixed(2)} m away`);
  }
  need(back > 0.15, `Nobody steps back from an accident: ${back.toFixed(2)} m`);
  need(fast < 13, `A joint jumps in fright: ${fast.toFixed(1)} m/s`);
  // arms while they fall
  let [behind, all] = [0, 0];
  return {
    falling: J => {
      for (const j of [HAL, HAL + 1]) {
        all++;
        behind += placed(J, j) < -0.33;
      }
    },
    done: () => need(all > 500 && behind < all * 0.03, `Falling, people have a hand behind their back ${Math.round((100 * behind) / all)} % of the time`),
  };
}
