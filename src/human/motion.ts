import file from './motion.bin?url&inline';
import { clamp, mix } from '../math';
import { type Idle, settle } from './idle';
import { ARM, CALF, DETAILS, FOOT, FOREARM, HAND, SKULL, THIGH, TOE, plain } from './rig';
/** How people move: motion capture of men and women who walk, run and stand, made ready by tools/people/motion.mjs.
 *  Two walks are mixed for each speed. A foot on the ground is put where it has to be for that speed, so that it does not slide. */

/** a clip: `n` pictures from `at` on, WIDE numbers each */
interface Clip {
  name: string;
  at: number;
  n: number;
  /** m/s, and metres for a left and a right step */
  v: number;
  stride: number;
  /** when each foot comes down, for how much of the cycle it stays, and where the middle of its way over the ground is */
  feet: { on: number; share: number; x: number; z: number }[];
  /** seconds, for clips of standing people */
  time: number;
  /** ankle and way of the foot as it comes down and as it leaves, for left and right: 12 numbers each */
  edge: Float32Array;
  /** how far the hips move to the foot that stands, m */
  sway: number;
  /** and how high they are at most */
  high: number;
}
const POINTS = 39,
  TURNS = POINTS + 6,
  WIDE = TURNS + DETAILS * 4;
const bytes = Uint8Array.from(atob(file.slice(file.indexOf(',') + 1)), c => c.charCodeAt(0)),
  size = new DataView(bytes.buffer).getUint32(0, true),
  CLIPS = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + size))) as Clip[],
  RAW = new Int16Array(bytes.buffer, 4 + size),
  N = Float32Array.from(RAW, (v, i) => v / (i % WIDE < POINTS ? 10000 : 32000));
const clip = (name: string) => {
  const c = CLIPS.find(q => q.name === name);
  if (!c) throw new Error(`motion.bin has no ${name}`);
  return c;
};

/** ways to walk, from slow to running; everybody has one of them */
const RUN_M = ['m_run_slow_01', 'm_run_neutral', 'm_run_fast_02'],
  RUN_F = ['f_run_slow_01', 'f_run_neutral', 'f_run_fast_01'];
const WAYS = [
  [
    ['m_walk_slow_02', 'm_walk_neutral', 'm_walk_fast_02', ...RUN_M],
    ['m_walk_neutral_01', 'm_walk_neutral_02', 'm_walk_fast_02', ...RUN_M],
    ['m_walk_cool_01', 'm_walk_cool_02', 'm_walk_fast_01', 'm_walk_fast_02', ...RUN_M],
  ],
  [
    ['f_walk_slow_02', 'f_walk_neutral', 'f_walk_fast_02', ...RUN_F],
    ['f_walk_neutral_03', 'f_walk_neutral_02', 'f_walk_fast_03', ...RUN_F],
    ['f_walk_stroll_01', 'f_walk_self-assured', 'f_walk_fast_01', 'f_walk_fast_02', ...RUN_F],
  ],
].map(sex => sex.map(way => way.map(clip)));
const STANDS = [
  ['m_idle_neutral_02', 'm_idle_look_around_03', 'm_idle_neutral_09'],
  ['f_idle_neutral_01', 'f_idle_neutral_02', 'f_idle_look_around_02'],
].map(sex => sex.map(clip));
const PHONES = ['m_cell_phone_textmessage', 'f_cell_phone_textmessage'].map(clip),
  UMBRELLAS = ['m_umbrella_idle_01', 'f_umbrella_idle_01'].map(clip);
/** s, after which somebody who stands does it differently */ const IDLE = 13;
/** how much of the sprint is in the arms of a man at full speed */ const SPRINT = 0.25;
/** the player walks upright and quick */ export const MINE = 0;

// joints, as in body.ts
const HEAD = 0,
  SH = 1,
  EL = 3,
  HA = 5,
  HI = 7,
  KN = 9,
  AN = 11;
/** heel and ball of the foot, seen from the ankle, and how high the ankle is */
export const HEEL = -0.05,
  BALL = 0.125,
  HIGH = 0.085;
/** the ankle over a foot that stands at z and whose toes point up by `up` (a sine): it rolls over the heel, then over the ball */
export const roll = (z: number, up: number): [number, number] => {
  const b = up > 0 ? HEEL : BALL,
    C = Math.sqrt(Math.max(0, 1 - up * up));
  return [z + b - b * C - HIGH * up, HIGH * C - b * up];
};

const wrap = (p: number) => p - Math.floor(p);
/** adds `share` of numbers a to b of a clip at the phase u, 0 to 1, to o */
function pick(c: Clip, u: number, a: number, b: number, share: number, o: Float32Array) {
  const f = wrap(u) * c.n,
    k = Math.floor(f) % c.n,
    t = f - Math.floor(f),
    i = c.at + k * WIDE,
    j = c.at + ((k + 1) % c.n) * WIDE;
  if (a < TURNS) for (let n = a; n < b; n++) o[n] += (N[i + n] * (1 - t) + N[j + n] * t) * share;
  else
    for (let n = a; n < b; n += 4) {
      // a turn and its opposite are the same: towards what is there already
      const flip = (p: number) => (N[p + n] * o[n] + N[p + n + 1] * o[n + 1] + N[p + n + 2] * o[n + 2] + N[p + n + 3] * o[n + 3] < 0 ? -1 : 1),
        p = (1 - t) * share,
        q = t * share;
      let s = p * flip(i);
      for (let m = 0; m < 4; m++) o[n + m] += N[i + n + m] * s;
      s = q * flip(j);
      for (let m = 0; m < 4; m++) o[n + m] += N[j + n + m] * s;
    }
}
const turn = (bone: number) => TURNS + bone * 4;
for (const c of CLIPS)
  if (c.feet)
    c.edge = Float32Array.from(
      [0, 1].flatMap(s =>
        [0, c.feet[s].share].flatMap(u => {
          const o = new Float32Array(WIDE);
          pick(c, c.feet[s].on + u, 0, TURNS, 1, o);
          return [...o.subarray((AN + s) * 3, (AN + s) * 3 + 3), ...o.subarray(POINTS + s * 3, POINTS + s * 3 + 3)];
        }),
      ),
    );

/** the middle of the time the left foot stands */
const middle = (c: Clip) => c.feet[0].on + c.feet[0].share / 2;
for (const c of CLIPS)
  if (c.feet) {
    // some recordings have had their way sideways taken out
    c.sway = 0;
    c.high = 0;
    for (let k = 0; k < c.n; k++) {
      const i = c.at + k * WIDE + HI * 3;
      c.sway += (((N[i] + N[i + 3]) / 2) * Math.cos(2 * Math.PI * (k / c.n - middle(c))) * 2) / c.n;
      c.high = Math.max(c.high, (N[i + 1] + N[i + 4]) / 2);
    }
  }
/** how far they should, walking and running */
const SWAY = [0.019, 0.009];

/** Below the slowest walk the steps become shorter, too. */
const SHORT = 0.42;
/** Which two clips make up a speed: the place in the list, and how much of the second. */
function gear(way: Clip[], v: number): [Clip, Clip, number] {
  let k = 0;
  while (k < way.length - 2 && v > way[k + 1].v) k++;
  return [way[k], way[k + 1], clamp((v - way[k].v) / (way[k + 1].v - way[k].v), 0, 1)];
}
const wayOf = (woman: boolean, way: number) => WAYS[+woman][way % 3];
/** whoever takes shorter steps than recorded does so walking, not running */
const reaches = (v: number, reach: number) => mix(reach, 1, clamp((v - 1.9) / 0.6, 0, 1));
/** the sine of the slope of a foot, `reach` times as steep */
const tipped = (up: number, reach: number) => (reach === 1 ? up : (up * reach) / Math.hypot(up * reach, Math.sqrt(Math.max(0, 1 - up * up))));
/** metres covered by a left and a right step of somebody 1.75 m tall who goes at v m/s; `reach`: how long their steps are, 1 = as recorded */
export function strideOf(v: number, woman: boolean, way: number, reach = 1) {
  const [a, b, t] = gear(wayOf(woman, way), v);
  // the fastest running of the men is a sprint: at the speeds here they take fewer and longer steps
  const long = woman ? 1 : 1 + 0.115 * clamp((v - 3) / 1.5, 0, 1);
  return long * reaches(v, reach) * mix(a.stride, b.stride, t) * (v < a.v ? mix(SHORT, 1, v / a.v) : v > b.v ? Math.sqrt(v / b.v) : 1);
}

/** the phase at which the left foot (0) or the right one (1) leaves the ground, walking */
export function leaves(foot: number, woman: boolean, way: number) {
  const { on, share } = wayOf(woman, way)[1].feet[foot];
  return wrap(on + share);
}

export interface Goer {
  v: number;
  /** the speed that head and arms have got used to: they do not change from walking to running at once */
  arms: number;
  phase: number;
  time: number;
  woman: boolean;
  way: number;
  /** how long their steps are, see manner.ts */
  reach: number;
  /** 0 to 1: what they hold up is raised */
  phone: number;
  umbrella: number;
  /** what they do while they stand, see idle.ts */ idle?: Idle;
}
const W = new Float32Array(WIDE),
  S = new Float32Array(WIDE),
  H = new Float32Array(WIDE),
  FA = new Float32Array(180),
  FB = new Float32Array(180);
/** The joints (39 numbers, seen from the person, on level ground), both feet and the details of the bones of somebody who walks or stands.
 *  `plant`: for each foot whether it stands, and where, to the left and forwards. */
export function move(g: Goer, P: Float32Array, foot: Float32Array, detail: Float32Array, plant: Float32Array) {
  const go = clamp(g.v / 0.55, 0, 1),
    idle = g.time / IDLE,
    turns = Math.floor(idle);
  S.fill(0);
  if (go < 1) {
    // from time to time they stand differently
    const share = clamp(((idle - turns) * IDLE) / 0.9, 0, 1),
      e = share * share * (3 - 2 * share);
    for (const [k, part] of [
      [0, e],
      [-1, 1 - e],
    ]) {
      if (!part) continue;
      const list = STANDS[+g.woman],
        stand = list[(g.way + turns + k + 3) % 3];
      pick(stand, g.time / stand.time, 0, WIDE, part, S);
    }
  }
  if (go > 0) {
    const way = wayOf(g.woman, g.way),
      [a, b, t] = gear(way, g.v),
      far = strideOf(g.v, g.woman, g.way, g.reach),
      reach = Math.min(1, reaches(g.v, g.reach));
    W.fill(0);
    // trunk, head and arms
    const [c0, c1, q1] = gear(way, g.arms),
      calm = c1 === way.at(-1) && !g.woman ? q1 * SPRINT : q1;
    for (const [c, share] of [
      [c0, 1 - calm],
      [c1, calm],
    ] as const) {
      if (!share) continue;
      pick(c, g.phase, 0, KN * 3, share, W);
      pick(c, g.phase, turn(0), turn(THIGH), share, W);
    }
    const shift =
      (mix(SWAY[0], SWAY[1], clamp((g.v - 1.8) / 0.6, 0, 1)) - mix(c0.sway, c1.sway, calm)) *
      Math.cos(2 * Math.PI * (g.phase - mix(middle(a), middle(b), t)));
    // with short steps the hips do not come down as far between them
    const rise = reach < 1 ? (mix(c0.high, c1.high, calm) - (W[HI * 3 + 1] + W[HI * 3 + 4]) / 2) * (1 - reach * reach) : 0;
    for (let j = 0; j < KN; j++) {
      W[j * 3] += shift;
      W[j * 3 + 1] += rise;
    }
    // running, the elbows stay near the ribs
    const near = clamp((g.arms - 2.2) / 0.8, 0, 1) * 0.3;
    if (near)
      for (const s of [0, 1])
        for (const j of [EL, HA]) {
          const o = (SH + s) * 3;
          W[(j + s) * 3] = mix(W[(j + s) * 3], j === EL ? W[o] : W[o] * 0.7, near);
        }
    for (const s of [0, 1]) {
      const A = a.feet[s],
        B = b.feet[s],
        on = mix(A.on, B.on, t),
        share = mix(A.share, B.share, t),
        u = wrap(g.phase - on),
        down = u < share,
        k = (AN + s) * 3,
        d = POINTS + s * 3;
      // each leg keeps its own time, so that a foot that stands is mixed with one that stands
      for (const [c, f, part] of [
        [a, A, 1 - t],
        [b, B, t],
      ] as const) {
        if (!part) continue;
        const at = f.on + (down ? (u / share) * f.share : f.share + ((u - share) / (1 - share)) * (1 - f.share));
        pick(c, at, (KN + s) * 3, (KN + s) * 3 + 3, part, W);
        pick(c, at, k, k + 3, part, W);
        pick(c, at, d, d + 3, part, W);
        for (const bone of [THIGH, CALF, FOOT, TOE]) pick(c, at, turn(bone + s), turn(bone + s) + 4, part, W);
      }
      const x = mix(A.x, B.x, t),
        z = mix(A.z, B.z, t),
        /** where the ankle is while the foot goes back with the ground */ stands = (q: number, up: number) => roll(z + far * (share / 2 - q), up);
      // nor do heel and toes
      W[d + 1] *= reach;
      const up = Math.sin(Math.atan2(W[d + 1], Math.hypot(W[d], W[d + 2])));
      if (down) {
        [W[k + 2], W[k + 1]] = stands(u, up);
        W[k] = x;
      } else {
        // it leaves the ground and comes back to it without a jump
        const q = (u - share) / (1 - share),
          e = q * q * (3 - 2 * q),
          edge = (n: number) => mix(a.edge[s * 12 + n], b.edge[s * 12 + n], t),
          [z0, y0] = stands(share, tipped(edge(10), reach)),
          [z1, y1] = stands(0, tipped(edge(4), reach));
        W[k] += mix(x - edge(6), x - edge(0), e);
        W[k + 1] = Math.max(HIGH * 0.9, W[k + 1] + mix(y0 - edge(7), y1 - edge(1), e));
        W[k + 2] += mix(z0 - edge(8), z1 - edge(2), e);
      }
      if (g.reach !== 1) {
        // the knee goes along, or it would bend the wrong way
        const q = down ? 0 : (u - share) / (1 - share),
          n = (KN + s) * 3;
        W[n + 1] += rise / 2;
        W[n + 2] += ((far - strideOf(g.v, g.woman, g.way)) / 2) * share * (down ? 0.5 - u / share : q * q * (3 - 2 * q) - 0.5);
      }
      const at = (AN + s) * 3;
      plant[s * 3] = +down;
      plant[s * 3 + 1] = mix(S[at], x, go);
      plant[s * 3 + 2] = down ? mix(S[at + 2], z + far * (share / 2 - u), go) : 0;
    }
    if (go < 1) {
      for (let k = 0; k < WIDE; k++) if (k < TURNS) W[k] = mix(S[k], W[k], go);
      for (let k = TURNS; k < WIDE; k += 4) blend(W, k, S, k, W, k, go);
    }
  } else {
    W.set(S);
    for (const s of [0, 1]) {
      plant[s * 3] = 1;
      plant[s * 3 + 1] = S[(AN + s) * 3];
      plant[s * 3 + 2] = S[(AN + s) * 3 + 2];
    }
  }
  if (g.idle) settle(g.idle, go, W, plant);
  const phone = g.phone * (1 - (g.idle?.phone ?? 0));
  if (phone > 0) hold(PHONES[+g.woman], phone, 1, g.time);
  if (g.umbrella > 0) hold(UMBRELLAS[+g.woman], g.umbrella, 0, g.time);
  P.set(W.subarray(0, POINTS));
  foot.set(W.subarray(POINTS, TURNS));
  detail.set(W.subarray(TURNS));
}
/** o = the turn that is `far` of the way from b to a */
export function blend(a: Float32Array, i: number, b: Float32Array, j: number, o: Float32Array, k: number, far: number) {
  const f = a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2] + a[i + 3] * b[j + 3] < 0 ? far - 1 : 1 - far;
  for (let m = 0; m < 4; m++) o[k + m] = a[i + m] * far + b[j + m] * f;
}
/** The left arm (0) with an umbrella, or the right one (1) with a telephone and the head,
 *  as in a clip of somebody who stands and holds it; seen from the chest. */
function hold(c: Clip, share: number, arm: 0 | 1, t: number) {
  H.fill(0);
  pick(c, t / c.time, 0, WIDE, 1, H);
  plain(H, undefined, 0, FA);
  plain(W, undefined, 0, FB);
  const C = 27,
    from = (n: number) => (H[SH * 3 + n] + H[SH * 3 + 3 + n]) / 2,
    to = (n: number) => (W[SH * 3 + n] + W[SH * 3 + 3 + n]) / 2;
  for (const j of arm ? [HEAD, EL + 1, HA + 1] : [EL, HA]) {
    const v = [0, 1, 2].map(n => H[j * 3 + n] - from(n)),
      q = [0, 1, 2].map(r => v[0] * FA[C + r * 3] + v[1] * FA[C + r * 3 + 1] + v[2] * FA[C + r * 3 + 2]);
    for (let n = 0; n < 3; n++) W[j * 3 + n] = mix(W[j * 3 + n], to(n) + q[0] * FB[C + n] + q[1] * FB[C + 3 + n] + q[2] * FB[C + 6 + n], share);
  }
  for (const b of arm ? [SKULL, ARM + 1, FOREARM + 1, HAND + 1] : [ARM, FOREARM, HAND]) blend(H, turn(b), W, turn(b), W, turn(b), share);
}
/** How the bones lie when somebody just stands: for all that no clip knows, like falling and sitting. */
export const LOOSE = [false, true].map(woman => {
  const o = new Float32Array(WIDE);
  pick(STANDS[+woman][0], 0, 0, WIDE, 1, o);
  return o.slice(TURNS);
});
