import type { Person } from '../crowd';
import { ELL, HAL, HEAD, HIL, HIR, JOINTS, LIMBS, SHL, SHR, UMB, bend } from '../body';
import { clamp, mix, type V3 } from '../math';
import { ease } from './curve';
/** What people do with head, arms and trunk when a car comes at them or somebody is run over near by: they look, flinch with the hands up,
 *  look back over the shoulder while they run, and afterwards hold what hurts. It is laid over the pose of the walk; where they go does not change. */

const FLEE = 2,
  RISE = 4;
/** seconds of a flinch: until the hands are up, until they come down, and until the arms run along */ const FLINCH = [0.13, 0.42, 0.95];
/** rad: how far the head turns, and how far the shoulders help it */ const HEAD_TURN = 1.05,
  TWIST = 0.42;
/** seconds between two looks back while they run, and how long one takes */ const EVERY = 2.7,
  LOOK = 0.75;
/** seconds for which they go on holding what hurts once they stand */ const HOLD = 14;
/** m/s, how fast somebody steps back from what frightens them */ const BACK = 1.05;
/** the place that hurts when it is the trunk */ export const RIBS = UMB;

export interface Fright {
  /** where it comes from */ x: number;
  z: number;
  /** seconds since they saw it */ age: number;
  /** 0 to 1: how much they look there, and to which side */ look: number;
  side: number;
  /** leaning forwards while they speed up, rad, and the speed of the last picture */ lean: number;
  v: number;
  /** stepping back: 0 = no, 1 = as soon as they stand still, 2 = they do */ back: 0 | 1 | 2;
  /** the joint that hurts, -1 = nothing, and the seconds for which they have held it */ sore: number;
  held: number;
}
const NONE: Fright = { x: 0, z: 0, age: 99, look: 0, side: 1, lean: 0, v: 0, back: 0, sore: -1, held: 0 };
export const fright = (): Fright => ({ ...NONE });
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** a number from 0 to 1 that belongs to somebody */
const own = (p: Person, k: number) => (p.scale * k) % 1;
/** rad, from the way they face to what frightens them; to their left */
const towards = (p: Person) => wrap(Math.atan2(p.fright.x - p.x, p.fright.z - p.z) - p.yaw);

/** Something frightens them, from there. `steps`: there is time to step back from it. */
export function startle(p: Person, x: number, z: number, steps: boolean) {
  const A = p.fright;
  if (A.age < 1.5) return;
  Object.assign(A, { x, z, age: -0.16 * own(p, 7919), side: 0 });
  A.back = steps && p.since < 0 && p.limp < 0.2 && Math.abs(towards(p)) < 1.1 ? 1 : 0;
  // a step or two takes a little longer
  if (A.back) p.since = Math.min(p.since, -0.25) - 0.5;
}
/** Whether they step back now; `p.v` is then how fast. */
export function yields(p: Person) {
  const A = p.fright;
  if (!A.back) return false;
  if (p.state !== FLEE || (p.v === 0 && p.since > -0.16)) A.back = 0;
  else if (p.v === 0) A.back = 2;
  return A.back === 2;
}
/** and how fast they want to */
export const backwards = (p: Person) => (p.since < -0.16 ? BACK : 0);

const point = (J: Float32Array, j: number) => [J[j * 3], J[j * 3 + 1], J[j * 3 + 2]] as V3;
const middle = (J: Float32Array, a: number, b: number, t = 0.5) => [0, 1, 2].map(k => mix(J[a * 3 + k], J[b * 3 + k], t)) as V3;
const add = (a: V3, b: V3, f: number) => a.map((v, k) => v + b[k] * f) as V3;
/** Leans trunk, head and arms from the hips towards the direction (x, z), rad. */
function lean(J: Float32Array, x: number, z: number, a: number) {
  if (Math.abs(a) < 1e-4) return;
  const o = middle(J, HIL, HIR),
    C = Math.cos(a),
    S = Math.sin(a);
  for (let j = 0; j < JOINTS; j++) {
    if (j >= HIL && j < UMB) continue;
    const k = j * 3,
      y = J[k + 1] - o[1],
      d = (J[k] - o[0]) * x + (J[k + 2] - o[2]) * z,
      e = d * C + y * S - d;
    J[k] += x * e;
    J[k + 1] += y * C - d * S - y;
    J[k + 2] += z * e;
  }
}
/** Turns shoulders and arms about the spine, to their left. */
function twist(J: Float32Array, a: number) {
  if (Math.abs(a) < 1e-4) return;
  const o = middle(J, SHL, SHR),
    C = Math.cos(a),
    S = Math.sin(a);
  for (let j = SHL; j < HIL; j++) {
    const k = j * 3,
      x = J[k] - o[0],
      z = J[k + 2] - o[2];
    J[k] = o[0] + x * C + z * S;
    J[k + 2] = o[2] - x * S + z * C;
  }
}
/** Brings a hand `far` of the way to a place; the elbow stays low. */
export function hand(p: Person, J: Float32Array, s: number, to: V3, far: number) {
  if (far < 1e-3) return;
  const [LA, LB] = LIMBS[p.variant],
    a = (SHL + s) * 3,
    b = (ELL + s) * 3,
    c = (HAL + s) * 3,
    out = point(J, SHL + s).map((v, k) => v - J[(SHR - s) * 3 + k]);
  for (let k = 0; k < 3; k++) J[c + k] = mix(J[c + k], to[k], far);
  const pole = [0, 1, 2].map(k => mix(J[b + k] - J[a + k], out[k] * 0.55 - (k === 1 ? 0.3 : 0), far * 0.7));
  bend(J, SHL + s, ELL + s, HAL + s, LA * p.scale, LB * p.scale, pole[0], pole[1], pole[2]);
}
/** The way the trunk faces, and up along it. */
function trunk(J: Float32Array): [V3, V3, V3] {
  const hips = middle(J, HIL, HIR),
    up = middle(J, SHL, SHR).map((v, k) => v - hips[k]) as V3,
    left = [0, 1, 2].map(k => J[SHL * 3 + k] - J[SHR * 3 + k]) as V3,
    unit = (v: V3) => v.map(q => q / (Math.hypot(...v) || 1)) as V3,
    u = unit(up),
    d = left[0] * u[0] + left[1] * u[1] + left[2] * u[2],
    l = unit(add(left, u, -d));
  return [[l[1] * u[2] - l[2] * u[1], l[2] * u[0] - l[0] * u[2], l[0] * u[1] - l[1] * u[0]], u, l];
}
/** Which hand holds a place that hurts, and where its wrist is then. */
export function holds(J: Float32Array, sore: number, k: number): [number, V3] {
  const [f, u, l] = trunk(J),
    arm = sore >= SHL && sore < HIL,
    s = sore >= SHL && sore < UMB ? 1 - (sore % 2) : 0,
    side = s ? -1 : 1;
  if (sore === HEAD) return [s, add(add(add(point(J, HEAD), l, side * 0.17 * k), f, 0.02 * k), u, -0.06 * k)];
  if (arm) return [1 - s, add(add(middle(J, SHL + s, ELL + s, 0.72), f, 0.085 * k), l, -side * 0.07 * k)];
  if (sore === RIBS) return [s, add(add(middle(J, SHL + s, HIL + s, 0.62), f, 0.12 * k), l, side * 0.02 * k)];
  // the hip or the thigh: the wrist is above it
  return [s, add(add(add(point(J, HIL + s), u, 0.09 * k), f, 0.12 * k), l, side * 0.1 * k)];
}
/** What hurts somebody who limps and was never struck by anything that is known. */
export const soreness = (p: Person) => (p.fright.sore < 0 ? HIL + +(own(p, 104729) < 0.5) : p.fright.sore);
/** the leg they spare: 1 = left, -1 = right */
export const lame = (p: Person) => {
  const j = soreness(p);
  return j >= HIL && j < UMB && j % 2 === 0 ? -1 : 1;
};

/** Right after the pose of somebody who stands, walks or gets up. */
export function alarm(p: Person, dt: number) {
  const A = p.fright,
    J = p.J,
    k = p.scale;
  if (p.fresh) Object.assign(A, NONE);
  A.age += dt;
  const flees = p.state === FLEE && !p.mine,
    sees = p.state < FLEE && !p.mine && p.seen > 0.04,
    soft = (rate: number) => Math.min(1, dt * rate);

  if (!flees && !sees && A.look < 0.01 && Math.abs(A.lean) < 0.002 && A.age > FLINCH[2] && p.limp < 0.15) {
    A.v = p.v;
    A.held = 0;
    return;
  }
  const neck = middle(J, SHL, SHR).map((v, n) => J[n] - v) as V3;

  // the head: to the car, and back over the shoulder now and then
  const angle = towards(p),
    beat = (A.age + own(p, 7919) * 1.2) % EVERY,
    looks = sees || (flees && A.age > 0 && (A.age < 0.55 || (A.age > 1 && beat < LOOK)));
  if (looks && (A.look < 0.05 || !A.side)) A.side = Math.sign(angle) || 1;
  A.look += (+looks - A.look) * soft(looks ? 11 : 6);
  if (A.look > 0.01) {
    // behind them it stays the shoulder they began with
    const off = Math.abs(angle) > 2 ? A.side * Math.PI : angle;
    p.turn += (clamp(off, -HEAD_TURN, HEAD_TURN) - p.turn) * Math.min(1, dt * 16) * A.look;
    twist(J, clamp(off * 0.3, -TWIST, TWIST) * A.look);
  }

  // whoever runs off throws the body forwards; and they stoop a little as long as they are afraid
  const gain = dt ? (p.v - A.v) / dt : 0,
    runs = flees && p.limp <= 0.2;
  A.v = p.v;
  A.lean += ((runs && !A.back ? 0.05 + clamp(gain * 0.045, -0.05, 0.24) : 0) - A.lean) * soft(9);
  lean(J, Math.sin(p.yaw), Math.cos(p.yaw), A.lean);

  // the flinch
  const [up, stay, over] = FLINCH,
    t = A.age,
    w = p.mine || t <= 0 || t >= over ? 0 : ease(t < up ? t / up : clamp((over - t) / (over - stay), 0, 1)) * (0.7 + 0.3 * own(p, 5381));
  if (w > 0) {
    const a = p.yaw + angle,
      [x, z] = [Math.sin(a), Math.cos(a)],
      front = ease(clamp((Math.cos(angle) + 0.45) / 0.8, 0, 1)),
      [sx, sz] = [Math.sin(p.yaw), Math.cos(p.yaw)],
      high = own(p, 3571) * 0.16 - 0.08;
    lean(J, -x, -z, 0.14 * w);
    p.fists = mix(p.fists, 0.1, w);
    for (const j of [SHL, SHR]) J[j * 3 + 1] += 0.03 * w * k;
    J[1] -= 0.012 * w * k;
    const chest = middle(J, SHL, SHR);
    for (const s of [0, 1]) {
      const free = 1 - Math.min(1, p.raised[1 - s] || 0),
        side = s ? -1 : 1,
        shield: V3 = [chest[0] + (x * 0.36 + sz * side * 0.15) * k, chest[1] + (high + s * 0.05) * k, chest[2] + (z * 0.36 - sx * side * 0.15) * k],
        // from behind: elbows in, hands before the chest
        duck: V3 = [chest[0] + (sx * 0.24 + sz * side * 0.17) * k, chest[1] - 0.05 * k, chest[2] + (sz * 0.24 - sx * side * 0.17) * k];
      hand(p, J, s, shield.map((v, n) => mix(duck[n], v, front)) as V3, w * free);
    }
  }

  // the head stays upright over a trunk that leans, and the neck bends the way they look
  if (A.look > 0.01 || w > 0) {
    const a = p.turn * A.look,
      [C, S] = [Math.cos(a), Math.sin(a)],
      now = middle(J, SHL, SHR);
    J[0] += (now[0] + neck[0] * C + neck[2] * S - J[0]) * 0.7;
    J[2] += (now[2] + neck[2] * C - neck[0] * S - J[2]) * 0.7;
  }

  // what hurts
  if (p.limp < 0.15 || p.soft) {
    A.held = 0;
    return;
  }
  const risen = p.state === RISE ? clamp((p.since - 1.9) / 0.7, 0, 1) : 1;
  if (p.state !== RISE) A.held += dt;
  const h = ease(risen) * ease(clamp((p.limp - 0.15) / 0.12, 0, 1)) * ease(clamp((HOLD - A.held) / 1.5, 0, 1)) * (1 - w);
  if (h <= 0) return;
  const sore = soreness(p),
    side = (p.lame = lame(p));
  p.fists = mix(p.fists, 0.3, h);
  // bent over it
  lean(J, Math.sin(p.yaw), Math.cos(p.yaw), 0.2 * h);
  lean(J, Math.cos(p.yaw) * side, -Math.sin(p.yaw) * side, 0.05 * h);
  J[1] -= 0.012 * h * k;
  if (sore >= SHL && sore < HIL) {
    // the arm is carried before the belly
    const s = 1 - (sore % 2),
      [f, , l] = trunk(J);
    const belly = middle(J, SHL, SHR).map((v, n) => mix(v, (J[HIL * 3 + n] + J[HIR * 3 + n]) / 2, 0.55)) as V3;
    hand(p, J, s, add(add(belly, f, 0.19 * k), l, (s ? -1 : 1) * 0.03 * k), h);
  }
  const [s, to] = holds(J, sore, k);
  hand(p, J, s, to, h * (1 - Math.min(1, p.raised[1 - s] || 0)));
}
