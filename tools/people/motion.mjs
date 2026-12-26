// Turns motion capture of Microsoft Rocketbox into src/human/motion.bin: walks, runs and ways of standing on the joints of body.ts.
// Needs Node 22.18 or later, because it reads TypeScript.
// Usage: node tools/people/motion.mjs <folder of Microsoft-Rocketbox>, after skeleton.mjs; `idle` as second word makes only idle.bin, see idle.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import './ts.mjs';
import { load } from './fbx.mjs';
import { idle } from './idle.mjs';
import { add, dot, len, origin, scale, sub, unit, way } from './matrix.mjs';
import { WOMAN } from './skeleton.mjs';
const { DETAILS, NAMES, between, plain } = await import('../../src/human/rig.ts');

const root = fileURLToPath(new URL('../../', import.meta.url));
const [box, only] = process.argv.slice(2);
if (!box) throw new Error('Name the folder of Microsoft-Rocketbox');
/** name in the game: file, and for walks how it is used */
const GAITS = {
  m: ['walk_slow_02', 'walk_neutral_01', 'walk_neutral', 'walk_neutral_02', 'walk_cool_01', 'walk_cool_02', 'walk_fast_01', 'walk_fast_02'],
  f: ['walk_slow_02', 'walk_stroll_01', 'walk_neutral_03', 'walk_neutral', 'walk_neutral_02', 'walk_self-assured', 'walk_fast_01', 'walk_fast_03', 'walk_fast_02'],
};
const RUNS = { m: ['run_slow_01', 'run_neutral', 'run_fast_02'], f: ['run_slow_01', 'run_neutral', 'run_fast_01'] };
const STANDS = { m: ['idle_neutral_02', 'idle_look_around_03', 'idle_neutral_09'], f: ['idle_neutral_01', 'idle_neutral_02', 'idle_look_around_02'] };
const HOLDS = ['cell_phone_textmessage', 'umbrella_idle_01'];
/** pictures of one cycle of a walk, and of a second of standing */
const FRAMES = 32;
const RATE = 5;

// the joints of body.ts
const HEAD = 0;
const SH = 1;
const HI = 7;
const rigs = JSON.parse(readFileSync(join(root, 'src/human/rigs.json')));
const SEX = Object.fromEntries(
  [
    ['m', rigs.men, 1],
    ['f', rigs.women, 1 / WOMAN],
  ].map(([sex, R, k]) => {
    const [LA, LB, L1, L2, back, neck] = R.limbs;
    // when the sole is level, the toes are this much lower than the ankle
    const pitch = Math.atan2(-R.at[28], R.at[29]);
    return [sex, { LA, LB, L1, L2, back, neck, k, pitch, wide: [R.rest[3], R.rest[21]], over: R.at.slice(24, 27) }];
  }),
);
/** the sole: heel and ball, from the ankle; height of the ankle */
const HEEL = -0.05;
const BALL = 0.125;
const HIGH = 0.085;
const mid = (a, b) => scale(add(a, b), 0.5);

/** the axis across each foot, towards the left, seen from its bone: measured on somebody who stands */
const asides = {};
function asideOf(sex) {
  if (asides[sex]) return asides[sex];
  const a = read(sex, STANDS[sex][0], 'static');
  const world = a.world(a.start);
  return (asides[sex] = ['L', 'R'].map(s => {
    const m = world.get(`Bip01 ${s} Foot`);
    const f = sub(origin(world.get(`Bip01 ${s} Toe0`)), origin(m));
    const v = unit([f[2], 0, -f[0]]);
    return [0, 4, 8].map(c => (m[c] * v[0] + m[c + 1] * v[1] + m[c + 2] * v[2]) / unitOf(m));
  }));
}

/** One picture: joints in the lengths of the game, both feet, and the details of the bones */
function picture(world, sex) {
  const { LA, LB, L1, L2, back, neck: NECK, k, pitch, wide, over } = SEX[sex];
  const at = n => scale(origin(world.get(`Bip01 ${n}`)), k / 100);
  const P = n => ['L', 'R'].map(s => at(`${s} ${n}`));
  const [sh, el, ha, hi, kn, an, toe] = ['UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0'].map(P);
  const J = [];
  const set = (j, p) => p.forEach((q, i) => (J[j * 3 + i] = q));
  const hips = mid(...hi);
  const chest = add(hips, scale(unit(sub(mid(...sh), hips)), back));
  const [S, H] = wide;
  const across = (p, w) => scale(unit(sub(p[0], p[1])), w);
  const head = world.get('Bip01 Head');
  const neck = sub(add(at('Head'), scale(way(head, over), 1 / unitOf(head))), mid(...sh));
  set(HEAD, add(chest, scale(unit(neck), NECK)));
  const foot = [];
  for (const s of [0, 1]) {
    const d = s ? -1 : 1;
    const go = (from, a, b, l) => add(from, scale(unit(sub(b, a)), l));
    const A = add(chest, scale(across(sh, S), d));
    const B = go(A, sh[s], el[s], LA);
    const C = go(B, el[s], ha[s], LB);
    const D = add(hips, scale(across(hi, H), d));
    const E = go(D, hi[s], kn[s], L1);
    const F = go(E, kn[s], an[s], L2);
    [A, B, C, D, E, F].forEach((p, n) => set(1 + n * 2 + s, p));
    const f = sub(toe[s], an[s]);
    // which way the foot points is told by the axis across it, also while its toes hang straight down
    const a = way(world.get(`Bip01 ${s ? 'R' : 'L'} Foot`), asideOf(sex)[s]);
    const l = Math.hypot(a[0], a[2]) || 1;
    const [x, z] = [-a[2] / l, a[0] / l];
    const tip = Math.atan2(f[1], f[0] * x + f[2] * z) + pitch;
    foot.push(x * Math.cos(tip), Math.sin(tip), z * Math.cos(tip));
  }
  for (let j = 39; j < 45; j++) J.push(0);
  const F = new Float64Array(180);
  plain(J, foot, 0, F);
  const q = [];
  for (let b = 0; b < DETAILS; b++) {
    const m = world.get(`Bip01 ${NAMES[b]}`);
    const l = unitOf(m);
    q.push(...between(F, b * 9, [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]].map(v => v / l), 0));
  }
  return { J, foot, q };
}
const unitOf = m => len([m[0], m[1], m[2]]);
/** lowest point of a sole, and where it would stand were it flat: the foot rolls over the heel, then over the ball */
const sole = (P, s) => {
  const [x, y, z] = P.J.slice((11 + s) * 3, (11 + s) * 3 + 3);
  const S = P.foot[s * 3 + 1];
  const C = Math.sqrt(1 - S * S);
  const b = S > 0 ? HEEL : BALL;
  return { x, low: y - (HIGH * C - b * S), z: z - (b - b * C - HIGH * S) };
};

const clips = [];
const numbers = [];
const store = (clip, list) => {
  clips.push({ ...clip, at: numbers.length, n: list.length });
  let last = null;
  for (const { J, foot, q } of list) {
    const turn = q.map((v, i) => {
      const d = last ? dot(q.slice(i - (i % 4), i - (i % 4) + 3), last.slice(i - (i % 4), i - (i % 4) + 3)) + q[i - (i % 4) + 3] * last[i - (i % 4) + 3] : 1;
      return d < 0 ? -v : v;
    });
    last = turn;
    numbers.push(...J.slice(0, 39).map(v => v * 10000), ...foot.map(v => v * 32000), ...turn.map(v => v * 32000));
  }
};
const read = (sex, name, how) => load(join(box, `Assets/Animations/all_animations_max_motextr_${how}`, `${sex}_${name}.max.fbx`));
const lay = (list, dx, dy, dz) => {
  for (const { J } of list)
    for (let j = 0; j < 39; j += 3) {
      J[j] += dx;
      J[j + 1] += dy;
      J[j + 2] += dz;
    }
};

for (const sex of only ? [] : ['m', 'f']) {
  for (const name of [...GAITS[sex], ...RUNS[sex]]) {
    const a = read(sex, name, 'xy');
    const T = a.end - a.start;
    const { k } = SEX[sex];
    const [p0, p1] = [a.start, a.end].map(t => origin(a.world(t).get('Bip01 Pelvis')));
    const S = ((p1[2] - p0[2]) * k) / 100;
    const many = 240;
    const take = t => {
      const u = ((t % 1) + 1) % 1;
      const P = picture(a.world(a.start + u * T), sex);
      for (let j = 2; j < 39; j += 3) P.J[j] -= u * S;
      return P;
    };
    const fine = Array.from({ length: many }, (_, n) => take(n / many));
    const mean = n => fine.reduce((q, P) => q + (P.J[HI * 3 + n] + P.J[HI * 3 + 3 + n]) / 2, 0) / many;
    const low = fine.map(P => Math.min(sole(P, 0).low, sole(P, 1).low));
    const floor = [...low].sort((x, y) => x - y)[Math.floor(many * 0.15)];
    // a foot is on the ground while it is low and goes backwards as fast as the ground does
    const steps = [0, 1].map(s => {
      const on = fine.map((P, n) => {
        const q = sole(P, s);
        const next = sole(fine[(n + 1) % many], s);
        const v = ((next.z - q.z) * many) / S;
        return q.low - floor < 0.03 && v < -0.45;
      });
      // the longest stretch, small gaps closed
      let best = [0, 0];
      for (let n = 0; n < many; n++) {
        if (on[(n + many - 1) % many] || !on[n]) continue;
        let l = 0;
        let gap = 0;
        for (let m = 0; m < many && gap < 8; m++) {
          if (on[(n + m) % many]) {
            l = m + 1;
            gap = 0;
          } else gap++;
        }
        if (l > best[1]) best = [n, l];
      }
      return best;
    });
    const zero = steps[0][0] / many;
    const list = Array.from({ length: FRAMES }, (_, n) => take(zero + n / FRAMES));
    lay([...list, ...fine], -mean(0), -floor, -mean(2));
    const feet = steps.map(([n, l], s) => {
      let z = 0;
      let x = 0;
      for (let m = 0; m < l; m++) {
        const q = sole(fine[(n + m) % many], s);
        z += (q.z + S * (m / many - l / many / 2)) / l;
        x += q.x / l;
      }
      return { on: (((n / many - zero) % 1) + 1) % 1, share: l / many, z, x };
    });
    const v = S / T;
    store({ name: `${sex}_${name}`, v, stride: S, feet }, list);
    const show = feet.map(f => `${f.on.toFixed(2)}+${f.share.toFixed(2)} z${f.z.toFixed(3)} x${f.x.toFixed(3)}`).join(' | ');
    console.log(`${sex}_${name}`.padEnd(22), v.toFixed(2), 'm/s stride', S.toFixed(2), show, 'hips', mean(1).toFixed(3));
  }
  const still = [];
  for (const name of [...STANDS[sex], ...HOLDS]) {
    const a = read(sex, name, 'static');
    const hold = HOLDS.includes(name);
    const T = a.end - a.start;
    const n = hold ? 1 : Math.round(T * RATE);
    const list = Array.from({ length: n }, (_, i) => picture(a.world(a.start + (hold ? 0.3 : i / n) * T), sex));
    const feet = [0, 1].map(s => sole(list[0], s));
    const turn = Math.atan2(list[0].J[HI * 3 + 2] - list[0].J[HI * 3 + 5], list[0].J[HI * 3] - list[0].J[HI * 3 + 3]);
    const x = list.reduce((q, P) => q + (P.J[HI * 3] + P.J[HI * 3 + 3]) / 2 / n, 0);
    const z = list.reduce((q, P) => q + (P.J[HI * 3 + 2] + P.J[HI * 3 + 5]) / 2 / n, 0);
    lay(list, -x, -Math.min(...feet.map(f => f.low)), -z);
    store({ name: `${sex}_${name}`, time: T }, list);
    if (!hold) still.push(...list);
    console.log(`${sex}_${name}`.padEnd(22), T.toFixed(1), 's', 'hips turned', ((turn * 180) / Math.PI).toFixed(0), feet.map(f => `${(f.x - x).toFixed(2)},${(f.z - z).toFixed(2)}`).join(' | '));
  }
}
idle({
  root,
  read,
  take: (a, sex, t) => picture(a.world(a.start + t), sex),
  /** as somebody who just stands was laid above: all of them begin with their feet on the same spot */
  stand(sex) {
    const a = read(sex, STANDS[sex][0], 'static');
    const n = Math.round((a.end - a.start) * RATE);
    const list = Array.from({ length: n }, (_, i) => picture(a.world(a.start + (i / n) * (a.end - a.start)), sex));
    const mean = k => list.reduce((q, P) => q + (P.J[HI * 3 + k] + P.J[HI * 3 + 3 + k]) / 2 / n, 0);
    return [mean(0), Math.min(sole(list[0], 0).low, sole(list[0], 1).low), mean(2)];
  },
});
if (only) process.exit();
const head = Buffer.from(JSON.stringify(clips));
const pad = Buffer.alloc((4 - (head.length % 4)) % 4, 32);
const size = Buffer.alloc(4);
size.writeUInt32LE(head.length + pad.length);
const body = Int16Array.from(numbers, v => Math.max(-32767, Math.min(32767, Math.round(v))));
writeFileSync(join(root, 'src/human/motion.bin'), Buffer.concat([size, head, pad, Buffer.from(body.buffer)]));
console.log(`src/human/motion.bin: ${clips.length} clips, ${Math.round((head.length + body.byteLength) / 1024)} kB`);
