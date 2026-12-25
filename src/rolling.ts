// How somebody who has been thrown on the road rolls and slides over it, on top of the fall in crowd.ts:
// the player who jumped out of a car (bailout.ts), and couriers knocked off their bicycles (cycle/knocked.ts).
import { ANL, ANR, ELL, ELR, HAL, HAR, HEAD, HIL, HIR, KNL, KNR, SHL, SHR } from './body';
import type { Crowd, Person } from './crowd';
import { clamp } from './math';

/** state of a person: on the ground, as in crowd.ts */ export const DOWN = 3;
/** up to this speed over the ground they stay on their feet, m/s */ export const RUNS = 3.6;
/** still this fast, they roll and hold their arms over the head, m/s */ const ROLLS = 2.5;
/** hurt more than this they are out cold and hold nothing */ const LIMP = 9;
/** a trunk no higher than this lies, m */ const LOW = 0.28;
/** seconds after the leap in which they must lie down */ const LATEST = 9;
/** seconds between two marks the road leaves on the same joint */ const AGAIN = 0.14;
/** how hard the road swings somebody across their way, rad/s² */ const SWING = 100;
/** how hard the road turns them over, rad/s²: the player, and a courier, who comes down flat from higher up */ const TURNING = [70, 160];
const DT = 1 / 120;

/** How badly the road hurts somebody who falls on it at this speed, m/s. As `hurt` in crowd.ts: from 3 on they bleed, from 5 on it runs into a pool. */
export const harm = (v: number) => (v <= RUNS ? 0 : 14 * (1 - Math.exp(-(v - 2) / 17)));

/** joints that touch the road, and may bleed */ const SKIN = [HEAD, SHL, SHR, ELL, ELR, HAL, HAR, HIL, HIR, KNL, KNR];
/** joint, joint, metres: how somebody rolls up while they tumble */
const TUCK = [
  [HAL, HEAD, 0.3],
  [HAR, HEAD, 0.3],
  [KNL, SHL, 0.55],
  [KNR, SHR, 0.55],
  [ANL, HIL, 0.55],
  [ANR, HIR, 0.55],
];

/** One person's way over the road, from the moment they were flung (Crowd.fling). */
export class Rolling {
  private t = 0;
  /** seconds since each joint was last grazed */ private grazed = SKIN.map(() => 9);
  constructor(
    private crowd: Crowd,
    private p: Person,
    /** whoever slides head or feet first is swung across their way, so that they roll */ private across = false,
  ) {}
  /** 120 times a second, before Crowd.step, while they are DOWN and not asleep. Returns the speed of the trunk over the ground. */
  step(dt: number): [number, number] {
    const { crowd, p } = this;
    const { J, O } = p;
    this.t += dt;
    let vx = 0;
    let vz = 0;
    for (const j of [SHL, SHR, HIL, HIR]) {
      vx += (J[j * 3] - O[j * 3]) / 4 / DT;
      vz += (J[j * 3 + 2] - O[j * 3 + 2]) / 4 / DT;
    }
    const v = Math.hypot(vx, vz);
    let down = 0;
    SKIN.forEach((j, n) => {
      const o = j * 3;
      this.grazed[n] += dt;
      if (p.since < 0.05 || J[o + 1] > p.floor[j] + 0.015) return;
      if (j !== HAL && j !== HAR) down++;
      const fast = Math.hypot(J[o] - O[o], J[o + 2] - O[o + 2]) / DT;
      const hard = Math.min(fast, v * 1.2);
      p.hurt = Math.max(p.hurt, harm(hard) * (j === HEAD ? 1.15 : 1));
      if (this.grazed[n] < AGAIN) return;
      this.grazed[n] = 0;
      crowd.graze(p, j, hard, vx, vz);
    });
    if (v < ROLLS && this.t < LATEST) {
      const high = Math.max(...[HEAD, SHL, SHR, HIL, HIR].map(j => J[j * 3 + 1] - p.floor[j]));
      if (high > LOW) {
        stretch(J, O, dt);
        p.calm = 0; // not at rest yet
      }
    }
    if (v < ROLLS || !down) return [vx, vz];
    if (p.hurt > 3) p.smear = Math.max(p.smear, Math.min(1, v / 11)); // as long as the road tears at them it does not dry up
    if (!p.dead && (p.hurt < LIMP || p.since < 0.5)) tuck(J, O, dt);
    if (this.across) swing(p, vx, vz, v, dt);
    roll(p, vx, vz, v, this.across ? TURNING[1] : TURNING[0]);
    return [vx, vz];
  }
}

/** Muscles: arms over the head and knees up. Where a joint was moves with it, so that this adds hardly any speed. */
function tuck(J: Float32Array, O: Float32Array, dt: number) {
  for (const [a, b, far] of TUCK) {
    const i = a * 3;
    const j = b * 3;
    const d = [0, 1, 2].map(q => J[j + q] - J[i + q]);
    const l = Math.hypot(...d) || 1;
    if (l <= far) continue;
    const f = ((l - far) / l) * Math.min(1, dt * 5);
    for (let q = 0; q < 3; q++) {
      J[i + q] += d[q] * f;
      O[i + q] += d[q] * f * 0.9;
    }
  }
}
/** All strength gone: somebody who still kneels or sits folds out flat, head one way and feet the other. */
function stretch(J: Float32Array, O: Float32Array, dt: number) {
  const x = J[HEAD * 3] - (J[ANL * 3] + J[ANR * 3]) / 2;
  const z = J[HEAD * 3 + 2] - (J[ANL * 3 + 2] + J[ANR * 3 + 2]) / 2;
  const l = Math.hypot(x, z);
  const [ux, uz] = l > 0.05 ? [x / l, z / l] : [1, 0];
  const push = 16 * dt * dt;
  for (const [j, way] of [
    [HEAD, 1],
    [SHL, 1],
    [SHR, 1],
    [KNL, -1],
    [KNR, -1],
    [ANL, -1.4],
    [ANR, -1.4],
  ]) {
    O[j * 3] -= ux * push * way;
    O[j * 3 + 2] -= uz * push * way;
  }
  for (const j of [HIL, HIR]) O[j * 3 + 1] += push * 0.5;
}
/** The trunk has no thickness for the physics, and would slide along flat. The road turns it over instead, as fast as the speed allows. */
function roll(p: Person, vx: number, vz: number, v: number, turning: number) {
  const { J, O } = p;
  const at = (a: number, b: number, q: number) => (J[a * 3 + q] + J[b * 3 + q]) / 2;
  const trunk = [0, 1, 2].map(q => at(SHL, SHR, q) - at(HIL, HIR, q));
  const l = Math.hypot(...trunk) || 1;
  const axis = [vz / v, 0, -vx / v]; // over which something rolls that moves this way
  const across = (trunk[0] * axis[0] + trunk[2] * axis[2]) / l;
  const want = clamp(v * 1.1, 0, 9) * across * Math.abs(across); // along the trunk
  for (const [a, b] of [
    [SHL, SHR],
    [HIL, HIR],
  ]) {
    const i = a * 3;
    const j = b * 3;
    const r = [0, 1, 2].map(q => J[i + q] - J[j + q]);
    const u = [0, 1, 2].map(q => (J[i + q] - O[i + q] - J[j + q] + O[j + q]) / DT);
    const n = trunk.map(q => q / l);
    const side = [n[1] * r[2] - n[2] * r[1], n[2] * r[0] - n[0] * r[2], n[0] * r[1] - n[1] * r[0]];
    const width = side[0] ** 2 + side[1] ** 2 + side[2] ** 2 || 1;
    const now = (u[0] * side[0] + u[1] * side[1] + u[2] * side[2]) / width;
    const add = clamp(want - now, -turning * DT, turning * DT) / 2;
    for (let q = 0; q < 3; q++) {
      O[i + q] -= side[q] * add * DT;
      O[j + q] += side[q] * add * DT;
    }
  }
}
/** Turns the trunk across its way, as seen from above, the shorter way round. */
function swing(p: Person, vx: number, vz: number, v: number, dt: number) {
  const { J, O } = p;
  const at = (a: number, b: number, q: number) => (J[a * 3 + q] + J[b * 3 + q]) / 2;
  const x = at(SHL, SHR, 0) - at(HIL, HIR, 0);
  const z = at(SHL, SHR, 2) - at(HIL, HIR, 2);
  const l = Math.hypot(x, z);
  if (l < 0.15) return; // upright
  const ahead = (x * vx + z * vz) / l / v;
  const side = Math.sign(x * vz - z * vx) || 1;
  const turn = side * ahead * SWING * dt * DT; // radians in one step, more in each
  const mx = (at(SHL, SHR, 0) + at(HIL, HIR, 0)) / 2;
  const mz = (at(SHL, SHR, 2) + at(HIL, HIR, 2)) / 2;
  for (let o = 0; o < J.length; o += 3) {
    O[o] -= turn * (J[o + 2] - mz);
    O[o + 2] += turn * (J[o] - mx);
  }
}
