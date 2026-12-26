import { stride } from '../body';
import type { Person } from '../crowd';
import { clamp, mix } from '../math';
import { CIVIL, GUARD, LOOKS } from './cast';
import { axes, between, turned } from './rig';
/** Everybody's own way of walking, on top of the recordings in motion.ts: how long their steps are, how far each arm swings, how much hips and
 *  shoulders turn, how they hold their back, and what they do with their hands. Chosen once for each person who comes into the street. */

export const SWING = 0,
  /** hands folded behind the back */ BEHIND = 1,
  /** hands in the pockets */ POCKETS = 2;
export interface Manner {
  /** how long a step is, 1 = as recorded */
  reach: number;
  /** how far the arms swing, left and right, 1 = as recorded */
  arms: [number, number];
  /** how far hips and shoulders turn, and how far the trunk swings from side to side, 1 = as recorded */
  twist: number;
  sway: number;
  /** how far the back leans forwards, and the neck beyond that, rad */
  stoop: number;
  neck: number;
  /** m: how much further each foot stands from the middle, and how much lower the hips are because the knees stay bent */
  wide: number;
  sink: number;
  /** SWING, BEHIND or POCKETS */
  hands: number;
  /** how stout they are: hands have to go round it */
  girth: number;
  /** 0 to 1, so that no two people do the same at the same time */
  own: number;
}
/** a number between 0 and 1 that follows from another one */
const some = (v: number, k: number) => (((v * k) % 1) + 1) % 1;
/** how many of a hundred are old or tired, stroll, or are in a hurry; the others just walk */
const OLD = 0.1,
  STROLL = 0.28,
  HURRY = 0.85;

/** Gives somebody who was just made a pace and a manner that fit each other. They follow from their size and pace, so that they cost no further chance. */
export function mannerOf(p: Person) {
  const { woman } = LOOKS[p.variant],
    u = clamp((p.nimble - 1.05) / 0.6, 0, 0.999),
    own = some(p.scale, 7919),
    r = (k: number) => some(p.scale + p.girth, k),
    old = u < OLD,
    stroll = !old && u < STROLL,
    hurry = u >= HURRY,
    within = (a: number, b: number) => (u - a) / (b - a);
  if (old) p.pace = mix(0.82, 1, within(0, OLD));
  else if (stroll) p.pace = mix(0.95, 1.15, within(OLD, STROLL));
  else if (hurry) p.pace = mix(1.55, 1.78, within(HURRY, 1));
  else p.pace = mix(1.18, 1.5, within(STROLL, HURRY));
  if (p.phone && !hurry) p.pace *= 0.88;
  // short people are a little slower
  p.pace *= (1 + p.scale) / 2;
  // the women who were recorded take the long steps of a catwalk
  const m: Manner = {
    reach: (woman ? 0.86 + (p.way === 2 ? 0.05 : 0) + own * 0.09 : 0.94 + own * 0.1) * (old ? 0.92 : hurry ? 1.05 : 1),
    arms: [0, 0],
    twist: (woman ? 0.5 : 0.72) + r(3571) * 0.28,
    sway: woman ? 0.9 : p.way === 2 ? 0.45 : 0.8,
    stoop: old ? 0.07 + r(6011) * 0.07 : (r(6011) - 0.4) * 0.07 + (hurry ? 0.03 : 0),
    neck: old ? 0.12 : r(4637) * 0.09,
    wide: (woman ? 0.022 : 0.004) + (old ? 0.02 : 0) + Math.max(0, p.girth - 1) * 0.08,
    sink: old ? 0.02 : 0,
    hands: SWING,
    girth: p.girth,
    own,
  };
  const swing = (woman ? 0.7 : 0.85) * (old ? 0.6 : stroll ? 0.8 : hurry ? 1.2 : 1) * (0.8 + r(5147) * 0.4),
    // one arm always swings further than the other, with some people much further
    uneven = (r(8831) - 0.5) * 0.6;
  m.arms = [swing * (1 + uneven), swing * (1 - uneven)];
  if (!hurry && p.variant < CIVIL) {
    const h = r(2503);
    if ((old || stroll) && !p.phone && h < 0.35) m.hands = BEHIND;
    else if (!woman && h > 0.76) m.hands = POCKETS;
  }
  p.apart = m.reach;
  return p.variant === GUARD ? null : m;
}
/** m: whoever goes the same way within this distance is seen together */
export const BESIDE = 4;
/** Whether p, who is near o, steps at the same moment and should not: 1 = take shorter steps, -1 = longer ones. Only one of the two does it. */
export function echo(p: Person, o: Person) {
  if (p.nimble > o.nimble || p.v < 0.5 || o.v < 0.5 || Math.cos(p.yaw - o.yaw) < 0.9) return 0;
  // the left foot of one with the right foot of the other is in step, too
  if (Math.abs(Math.sin((p.phase - o.phase) * 2 * Math.PI)) > 0.55) return 0;
  // on the way it goes anyway, so that it is over soon
  return p.v / stride(p) > o.v / stride(o) ? 1 : -1;
}
/** Those who fell into step fall out of it again: over a second or so their steps get shorter or longer. */
export function unstep(p: Person, off: number, dt: number) {
  if (p.manner) p.manner.reach += (p.apart * (1 - 0.09 * off) - p.manner.reach) * Math.min(1, dt * 2);
}

// joints, as in body.ts
const HEAD = 0,
  SH = 1,
  EL = 3,
  HA = 5,
  HI = 7,
  KN = 9,
  AN = 11,
  /** the numbers of its detail */ SKULL = 5 * 4;
/** the skull as it was recorded, seen from the person */
const WAS = new Float32Array(9),
  HIPS = new Float32Array(6),
  A = new Float32Array(18),
  NOW = new Float32Array(9);
const mid = (P: Float32Array, a: number, k: number) => (P[a * 3 + k] + P[a * 3 + 3 + k]) / 2;
/** what turns with the hips, and with the shoulders */
const LEGS = [HI],
  ARMS = [SH, EL, HA];
/** the plain frame of the skull, as rig.ts works it out */
function skull(P: Float32Array, o: Float32Array) {
  const ux = mid(P, SH, 0) - mid(P, HI, 0),
    uy = mid(P, SH, 1) - mid(P, HI, 1),
    uz = mid(P, SH, 2) - mid(P, HI, 2),
    x = P[SH * 3] - P[SH * 3 + 3],
    y = P[SH * 3 + 1] - P[SH * 3 + 4],
    z = P[SH * 3 + 2] - P[SH * 3 + 5],
    q = (0.85 * (ux * x + uy * y + uz * z)) / (x * x + y * y + z * z || 1);
  axes(A, 0, ux - x * q, uy - y * q, uz - z * q, x, y, z);
  axes(o, 0, P[0] - mid(P, SH, 0), P[1] - mid(P, SH, 1), P[2] - mid(P, SH, 2), A[0], A[1], A[2]);
}
/** turns the line between a pair of joints about the vertical, and with it `also`: pairs, itself among them */
function wind(P: Float32Array, a: number, share: number, also: number[]) {
  if (share === 1) return;
  const x = P[a * 3] - P[a * 3 + 3],
    z = P[a * 3 + 2] - P[a * 3 + 5],
    by = Math.atan2(z, x) * (share - 1),
    C = Math.cos(by),
    S = Math.sin(by),
    mx = mid(P, a, 0),
    mz = mid(P, a, 2);
  for (const j of also)
    for (let o = j * 3; o < j * 3 + 6; o += 3) {
      const dx = P[o] - mx,
        dz = P[o + 2] - mz;
      P[o] = mx + dx * C - dz * S;
      P[o + 2] = mz + dx * S + dz * C;
    }
}
/** where wrists and elbows are, for the left: from the middle of the hips; elbows from the shoulder. Outwards, up, forwards */
const PLACES = [
  [],
  [0.05, 0.075, -0.165, 0.1, -0.24, -0.13],
  [0.158, 0.03, 0.012, 0.125, -0.25, -0.09],
];

/** Right after move(): the joints P take on the manner. `go`: 0 stands, 1 walks; `arms`: how free the left and the right one are; `v`: speed;
 *  `busy`: how much the hands do something else, see idle.ts. */
export function bear(m: Manner, P: Float32Array, wish: Float32Array, plant: Float32Array, go: number, arms: [number, number], v: number, time: number, busy = 0) {
  skull(P, NOW);
  turned(NOW, 0, wish, SKULL, WAS, 0);
  // whoever runs moves as recorded
  const calm = go * (1 - clamp((v - 1.9) / 0.7, 0, 1));
  for (let k = 0; k < 6; k++) HIPS[k] = P[HI * 3 + k];
  wind(P, HI, mix(1, m.twist, calm), LEGS);
  wind(P, SH, mix(1, m.twist * (m.hands ? 0.7 : 1), calm), ARMS);
  // the trunk swings less from side to side than the hips
  const hx = mid(P, HI, 0),
    dx = (mid(P, SH, 0) - hx) * (m.sway - 1) * calm,
    nx = (P[0] - mid(P, SH, 0)) * (m.sway - 1) * calm;
  P[HEAD * 3] += dx + nx;
  for (let j = SH; j < HI; j++) P[j * 3] += dx;
  for (let j = 0; j < KN; j++) P[j * 3 + 1] -= m.sink * calm;
  // the neck
  {
    const [y, z] = [P[1] - mid(P, SH, 1), P[2] - mid(P, SH, 2)],
      C = Math.cos(m.neck),
      S = Math.sin(m.neck);
    P[1] = mid(P, SH, 1) + y * C - z * S;
    P[2] = mid(P, SH, 2) + y * S + z * C;
  }
  for (const s of [0, 1]) {
    const d = s ? -1 : 1,
      out = m.wide * calm * d,
      o = (SH + s) * 3,
      e = (EL + s) * 3,
      h = (HA + s) * 3,
      free = arms[s];
    // the knee goes half as far as hip and ankle together
    for (let q = 0; q < 3; q++) P[(KN + s) * 3 + q] += (P[(HI + s) * 3 + q] - HIPS[s * 3 + q] + (q ? 0 : out)) / 2;
    P[(AN + s) * 3] += out;
    plant[s * 3 + 1] += out;
    if (!free) continue;
    // the arm swings about the shoulder, now a little more and now a little less
    const now = m.arms[s] * (1 + 0.14 * Math.sin(time * 0.41 + m.own * 40 + s * 2)),
      at = Math.atan2(P[h + 2] - P[o + 2], P[o + 1] - P[h + 1]),
      by = (at - 0.12) * (now - 1) * calm * free,
      C = Math.cos(by),
      S = Math.sin(by);
    for (let j = e; j <= h; j += h - e) {
      const y = P[j + 1] - P[o + 1],
        z = P[j + 2] - P[o + 2];
      P[j + 1] = P[o + 1] + y * C + z * S;
      P[j + 2] = P[o + 2] + z * C - y * S;
    }
    const held = m.hands ? free * (1 - clamp((v - 1.9) / 0.5, 0, 1)) * (1 - busy) : 0;
    if (!held) continue;
    const [x, y, z, ex, ey, ez] = PLACES[m.hands];
    // folded, the left hand holds the right wrist
    P[h] = mix(P[h], hx + (x * d - (m.hands === BEHIND && s ? 0.02 : 0)) * m.girth, held);
    P[h + 1] = mix(P[h + 1], mid(P, HI, 1) + y - (m.hands === BEHIND && s ? 0.03 : 0), held);
    P[h + 2] = mix(P[h + 2], mid(P, HI, 2) + z * m.girth, held);
    P[e] = mix(P[e], P[o] + ex * d, held);
    P[e + 1] = mix(P[e + 1], P[o + 1] + ey, held);
    P[e + 2] = mix(P[e + 2], P[o + 2] + ez, held);
  }
}
/** The head stays level and steady, whatever the back does. `into`: of the rig, see rig.ts; `share`: 0 leaves it as recorded, seen from the street. */
export function steady(P: Float32Array, wish: Float32Array, into: number[], share: number) {
  const k = 1 - 0.6 * share,
    // the mesh looks straight ahead: towards that
    to = (axis: number, r: number) => WAS[axis * 3 + r] * k + into[SKULL * 3 + axis * 4 + r] * (1 - k);
  axes(A, 1, to(1, 0), to(1, 1), to(1, 2), to(0, 0), to(0, 1), to(0, 2));
  skull(P, NOW);
  wish.set(between(NOW, 0, A, 9), SKULL);
}
