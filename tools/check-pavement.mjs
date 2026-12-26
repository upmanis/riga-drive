// How people on the pavement stop, turn round and get up again, part of tools/check-game.mjs: on a flat piece of ground of its own.
// A foot that stands may not slide, nobody turns like a gun on its turret, and whoever gets up keeps arms and legs as long as they are.
import { alarms } from './check-alarm.mjs';
const DT = 1 / 60,
  ANKLE = 33,
  SOLE = [-0.05, 0.125],
  /** joints at both ends of each bone, and which of LIMBS it is */ BONES = [[1, 3, 0], [2, 4, 0], [3, 5, 1], [4, 6, 1], [7, 9, 2], [8, 10, 2], [9, 11, 3], [10, 12, 3]];
const flat = {
  head: { origin: [-5000, -5000], size: [10000, 10000], spawn: { x: 0, z: 0, yaw: 0 } },
  segs: [],
  circles: [],
  kinds: {},
  streets: { near: () => undefined },
  near: () => new Set(),
  groundH: () => 0,
  field: () => -1,
  here: () => true,
  solid: (x, z) => [x, z],
  ray: () => 50,
};

/** @param body src/body.ts */
export function pavement({ body, Crowd, Car, clips, need }) {
  const { LIMBS, LOOKS, PLANT, pose } = body,
    woman = LOOKS.findIndex(l => l.woman);
  /** somebody at the first of these corners, on the way to the next */
  const put = (variant, path, more) => {
    const car = Object.assign(new Car(flat), { x: 500, z: 500 }),
      crowd = new Crowd(flat, car, false),
      p = crowd.folk[60],
      at = path.map(([x, z]) => ({ x, z, out: [] })),
      ways = at.slice(1).map((b, i) => ({ a: at[i], b, half: 1, cross: false, busy: 0 }));
    ways.forEach((e, i) => [at[i], at[i + 1]].forEach(c => c.out.push(e)));
    crowd.focus = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0 };
    Object.assign(p, { here: true, state: 0, since: 0, until: 99, edge: ways[0], from: at[0], to: at[1], x: at[0].x, z: at[0].z, y: 0, yaw: 0, v: 0 });
    Object.assign(p, { variant, scale: 1, side: 0, pace: 1.35, way: 0, time: 5, nerve: 0.3, phone: false, umbrella: false, fresh: true }, more);
    return { car, crowd, p };
  };
  const frame = crowd => {
    crowd.step();
    crowd.step();
    crowd.frame(DT, [0, 2, -10], [0, 2, 0], 14, 0);
  };
  let slid = 0,
    spin = 0,
    rose = 0,
    fast = 0;
  /** m that standing feet slide in so many seconds; both ends of a foot have to move, for it rolls */
  const slide = ({ crowd, p }, seconds) => {
    let old,
      sum = 0;
    for (let t = 0; t < seconds; t += DT) {
      const yaw = p.yaw;
      frame(crowd);
      const turned = Math.abs(Math.atan2(Math.sin(p.yaw - yaw), Math.cos(p.yaw - yaw))) / DT;
      spin = Math.max(spin, turned);
      const now = [0, 1].map(k => {
        const [x, y, z] = p.foot.subarray(k * 3, k * 3 + 3),
          l = Math.hypot(x, z);
        return SOLE.map(b => [x, y, z].map((f, j) => p.J[ANKLE + k * 3 + j] + f * b - [(-x / l) * y, l, (-z / l) * y][j] * 0.085));
      });
      const J = p.J.slice(),
        foot = p.foot.slice();
      pose(p, p.J, p.foot); // says which feet stand
      p.J.set(J);
      p.foot.set(foot);
      now.forEach((s, k) => {
        s.stands = PLANT[k * 3] > 0 && Math.min(s[0][1], s[1][1]) < 0.012;
        if (s.stands && old?.[k].stands) sum += Math.min(...[0, 1].map(e => Math.hypot(s[e][0] - old[k][e][0], s[e][2] - old[k][e][2])));
      });
      old = now;
    }
    return sum;
  };
  for (const variant of [0, woman])
    for (const phase of [0, 0.3, 0.6]) {
      const stops = put(variant, [[0, 0], [0, 60]], { phase });
      slide(stops, 3);
      Object.assign(stops.p, { state: 1, since: 0 });
      const round = put(variant, [[0, 0], [0, 4], [0.5, -60]], { phase });
      for (const [what, cm] of [['stops', slide(stops, 1.5) * 100], ['turns round', slide(round, 7) * 100]]) {
        slid = Math.max(slid, cm);
        need(cm < 30, `${LOOKS[variant].name} ${what} and slides ${cm.toFixed(0)} cm`);
      }
    }
  const { swift, met } = company({ put, frame, need, LOOKS });
  close({ put, frame, need, LOOKS });
  lowers({ put, frame, need, LOOKS, clips });
  need(spin < 2.8, `Somebody turns by ${spin.toFixed(1)} rad/s while they walk`);
  const arms = alarms({ put, frame, need, variants: [0, woman] });
  // knocked over from all sides
  for (const variant of [0, woman])
    for (const kmh of [12, 18])
      for (const yaw of [0, 1.57, 3.14]) {
        const { car, crowd, p } = put(variant, [[0, 0], [0, 60]], { state: 1 }),
          far = car.body.hl + car.body.zc + 0.6,
          [s, c] = [Math.sin(yaw), Math.cos(yaw)];
        Object.assign(car, { x: -s * far, z: -c * far, y: 0, yaw, vx: (s * kmh) / 3.6, vz: (c * kmh) / 3.6, on: true });
        let old = null;
        for (let t = 0; t < 14; t += DT) {
          car.x += car.vx * DT;
          car.z += car.vz * DT;
          car.vx *= 0.95;
          car.vz *= 0.95;
          frame(crowd);
          if (p.state === 3 && !p.asleep) arms.falling(p.J);
          if (p.state !== 4) {
            if (old) break;
            continue;
          }
          const J = p.J;
          for (const [a, b, l] of BONES) {
            const long = Math.hypot(...[0, 1, 2].map(k => J[a * 3 + k] - J[b * 3 + k])) / LIMBS[variant][l];
            need(long > 0.93 && long < 1.07, `Getting up, a bone is ${Math.round(long * 100)} % as long as it should be: ${LOOKS[variant].name}, joint ${a}`);
          }
          if (old) for (let j = 0; j < 39; j += 3) fast = Math.max(fast, Math.hypot(...[0, 1, 2].map(k => J[j + k] - old[j + k])) / DT);
          rose += !old;
          old = J.slice();
        }
      }
  arms.done();
  need(rose > 6, `Only ${rose} people got up again`);
  need(fast < 7, `Getting up, a joint jumps: ${fast.toFixed(1)} m/s`);
  const talk = `${met} pairs talk (hands up to ${swift.toFixed(1)} m/s)`;
  return `people on the pavement slide ${slid.toFixed(0)} cm at most when they stop or turn round, ${talk}, and ${rose} got up again in one piece`;
}

/** Two who walk near each other: one stops, both talk face to face, do something with their hands, and go on. No joint may jump on the way. */
function company({ put, frame, need, LOOKS }) {
  const woman = LOOKS.findIndex(l => l.woman);
  let swift = 0,
    met = 0,
    moved = 0;
  for (const [a, b] of [[0, woman], [woman, 1], [2, 3], [woman + 1, woman + 2]])
    for (const seed of [0, 0.007, 0.012, 0.019, 0.031]) {
      const { crowd, p } = put(a, [[0, 0], [0, 60]], { scale: 1 + seed, until: 2 }),
        o = Object.assign(crowd.folk[61], { ...pick(p), variant: b, scale: 0.98 - seed, z: 2.5, side: 0.4, until: 99 });
      let old = null,
        reach = [0, 0];
      const mates = [0, 0];
      for (let t = 0; t < 60; t += DT) {
        frame(crowd);
        const J = p.J;
        if (p.mate === o && !p.comes) {
          const d = Math.hypot(o.x - p.x, o.z - p.z),
            off = Math.atan2(o.x - p.x, o.z - p.z) - p.yaw;
          mates[0]++;
          if (p.since > 9 && (d < 0.65 || d > 1.6 || Math.cos(off) < 0.6)) mates[1]++;
          const up = Math.max(J[16], J[19]);
          reach = [mates[0] === 1 ? up : Math.min(reach[0], up), Math.max(reach[1], up)];
        }
        if (old)
          for (let j = 0; j < 21; j += 3) {
            const v = Math.hypot(...[0, 1, 2].map(k => J[j + k] - old[j + k])) / DT;
            swift = Math.max(swift, v);
            need(v < 6.5, `${LOOKS[a].name} stands, talks or goes on, and joint ${j / 3} jumps: ${v.toFixed(1)} m/s`);
          }
        old = J.slice();
      }
      if (!mates[0]) continue;
      met++;
      moved = Math.max(moved, reach[1] - reach[0]);
      need(!mates[1], `${LOOKS[a].name} and ${LOOKS[b].name} talk, but not face to face`);
    }
  need(met > 3, `Only ${met} pairs of 20 talk with one another`);
  need(moved > 0.15, `Whoever talks raises their hands by ${(moved * 100).toFixed(0)} cm`);
  return { swift, met };
}
/** Somebody stops while another one comes towards them, or walks on: whoever talks stands neither in the other one nor far away. */
function close({ put, frame, need, LOOKS }) {
  const woman = LOOKS.findIndex(l => l.woman);
  let met = 0;
  for (const z of [3.2, 4.8, 5, 5.2, 5.5, 7])
    for (const side of [0, 0.4]) {
      const { crowd, p } = put(0, [[0, -60], [0, 60]], { scale: 1.019, girth: 1, until: 1.5, z: 0, v: 1.35 }),
        o = Object.assign(crowd.folk[61], { ...pick(p), variant: woman, scale: 0.961, girth: 1, x: side, z, side, yaw: Math.PI, until: 99 });
      [o.from, o.to] = [o.to, o.from];
      for (let t = 0; t < 12; t += DT) frame(crowd);
      if (p.mate !== o) continue;
      met++;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      need(d > 0.65 && d < 1.6, `${LOOKS[0].name} and ${LOOKS[woman].name} talk ${d.toFixed(2)} m from each other`);
    }
  need(met > 2, `Only ${met} of 12 talk with somebody who comes towards them`);
}
/** Somebody has a hand at the hair or the chin, or folded arms, and walks off: the arm comes down before the chest, and the elbow does not snap round. */
function lowers({ put, frame, need, LOOKS, clips }) {
  const woman = LOOKS.findIndex(l => l.woman);
  for (const variant of [0, woman])
    for (const [kind, clip] of ['hair', 'chin', 'fold'].flatMap(k => clips(k, !!variant).map(c => [k, c])))
      for (let from = 1.1; from < (clip.n - 1) / 5; from += 0.6) {
        const { crowd, p } = put(variant, [[0, 0], [0, 60]], { state: 1, until: 1, girth: 1, phase: 0.5 }),
          who = `${LOOKS[variant].name} walks off with a hand up (${kind})`;
        frame(crowd);
        p.idle.did = [{ clip, again: 0, t: from - 1.2, share: 1 }];
        let old = null;
        for (let t = 0; t < 2; t += DT) {
          frame(crowd);
          const J = p.J;
          if (old && t > 0.5)
            for (let j = 0; j < 21; j += 3) {
              const v = Math.hypot(...[0, 1, 2].map(k => J[j + k] - old[j + k])) / DT;
              need(v < 6.5, `${who}, and joint ${j / 3} jumps: ${v.toFixed(1)} m/s`);
            }
          old = J.slice();
          if (!p.idle.still || p.idle.still === 1) continue;
          // the hands, joints 5 and 6, against the line from between the hips, 7 and 8, to between the shoulders, 1 and 2
          const mid = (j, k) => (J[j + k] + J[j + 3 + k]) / 2;
          for (const h of [15, 18]) {
            const up = (J[h + 1] - mid(21, 1)) / (mid(3, 1) - mid(21, 1)),
              off = Math.hypot(...[0, 2].map(k => J[h + k] - mid(21, k) - (mid(3, k) - mid(21, k)) * up));
            need(up < 0 || up > 0.95 || off > 0.07, `${who}, and it goes through the chest`);
          }
        }
      }
}
/** what somebody else on the same path has in common with p */
const pick = ({ here, state, since, edge, from, to, x, y, yaw, v, pace, way, time, nerve, phone, umbrella, fresh }) => ({
  ...{ here, state, since, edge, from, to, x, y, yaw, v, pace, way, time, nerve, phone, umbrella, fresh },
});
