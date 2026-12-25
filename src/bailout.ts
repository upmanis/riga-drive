// The player jumps out of a car that moves. How it ends follows from the speed over the ground: they run it off,
// or they fall, roll and slide, bleed, lie there for a while and limp.
import type { Person } from './crowd';
import { ANL, ANR, ELL, ELR, HAL, HAR, HEAD, HIL, HIR, KNL, KNR, SHL, SHR } from './body';
import { standUp, type World3 } from './cycle/mount';
import { curve } from './human/shape';
import { clamp, mix } from './math';
import type { Vehicle } from './traffic';
import { profile } from './vehicles';
import { from } from './walker';

/** seconds until the door is open, and for the leap; across the other seat it takes longer */
const OPEN = 0.3;
const LEAP = 0.55;
const ACROSS = 1.4;
/** radians the door opens */ const WIDE = 0.95;
/** metres from the side of the car at which they let go */ const CLEAR = 0.55;
/** upwards, as they push off, m/s */ const HOP = 0.5;
/** up to this speed over the ground they stay on their feet, m/s */ export const RUNS = 3.6;
/** still this fast, they roll and hold their arms over the head, m/s */ const ROLLS = 2.5;
/** hurt more than this they are out cold and hold nothing */ const LIMP = 9;
/** a trunk no higher than this lies, m */ const LOW = 0.28;
/** seconds after the leap in which they must lie down */ const LATEST = 9;
/** seconds between two marks the road leaves on the same joint */ const AGAIN = 0.14;
const DT = 1 / 120;

/** How badly the road hurts somebody who falls on it at this speed, m/s. As `hurt` in crowd.ts: from 3 on they bleed, from 5 on it runs into a pool. */
export const harm = (v: number) => (v <= RUNS ? 0 : 14 * (1 - Math.exp(-(v - 2) / 17)));

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** from the seat to flying, as rows of figure() in body.ts; heights are for a seat at .5 m */
const DIVE = curve([
  [0, 0, 0.5, 0, -0.22, 0, 0, 0.13, 0.205, 0.6, 0.15, -0.1, 0.205, 0.63, 0.1, 0.17, 0.93, 0.37, -0.17, 0.93, 0.37, 0, 0.5, 0, 0, 0.35],
  [0.4, 0, 0.54, 0, 0.4, 0, 0, 0.13, 0.26, 0.4, 0.1, -0.12, 0.26, 0.34, 0, 0.27, 1, 0.42, -0.25, 1.02, 0.34, 0.15, 0.6, 0, 0, 0.35],
  [0.72, 0, 0.68, 0.1, 0.7, 0, 0, 0.14, 0.24, 0.32, 0, -0.13, 0.24, -0.1, -0.4, 0.25, 1.1, 0.56, -0.25, 1.06, 0.52, 0.2, 0.7, 0, 0, 0.35],
  [1, 0, 0.84, 0.05, 0.95, 0.1, 0, 0.15, 0.42, 0.22, -0.2, -0.14, 0.34, -0.36, -0.9, 0.22, 1.2, 0.56, -0.2, 1.14, 0.58, 0.45, 0.7, 0.1, 0.1, 0.35],
]);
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

/** On which side they can jump: 1 left, -1 right, 0 on neither. There must be room beside the car where it will be by then. */
export function wayOut(X: World3, c: { x: number; z: number; yaw: number; vx: number; vz: number }, hw: number, seat: number): number {
  const ok = (side: number) =>
    [OPEN, OPEN + LEAP].every(t =>
      [CLEAR, CLEAR + 0.6].every(a => X.walker.free(...from({ x: c.x + c.vx * t, z: c.z + c.vz * t, yaw: c.yaw }, side * (hw + a), seat))),
    );
  return [1, -1].find(ok) ?? 0;
}

export class Bailout {
  over: '' | 'out' = '';
  readonly stuck = '';
  readonly free = null;
  private part: 'open' | 'leap' | 'fall' = 'open';
  private t = 0;
  /** they came to rest */ private rested = false;
  /** seconds since each joint was last grazed */ private grazed = SKIN.map(() => 9);
  /** speed over the ground when they let go, m/s */ speed = 0;

  constructor(
    private X: World3,
    private wagon: Vehicle,
    private side: number,
    private sound: (what: 'open') => void,
  ) {
    wagon.held = true;
    wagon.rolling = true;
    this.carry(0);
    this.sound('open');
  }
  private get me(): Person {
    return this.X.crowd.me;
  }
  /** Goes with the car; t: how far they are out of it. */
  private carry(t: number) {
    const { wagon: c, side } = this;
    const { door } = profile(c.spec.id);
    const w = this.X.walker;
    const slow = Math.hypot(c.vx, c.vz) < RUNS;
    const k = 0.4 * t + 0.6 * t * t; // ever faster, so that they are in motion when they let go
    const [x, z] = from(c, mix(c.hw - 0.4, side * (c.hw + CLEAR), k), door[1] + 0.1 * k);
    // out of the door, but looking where the car goes
    const way = Math.atan2(c.vx, c.vz);
    const out = c.yaw + (side * Math.PI) / 2;
    const face = slow ? way : out + wrap(way - out) * 0.6;
    const turn = clamp(t * 1.5, 0, 1);
    w.put(x, z, wrap(c.yaw + wrap(face - c.yaw) * turn * turn * (3 - 2 * turn)));
    w.vx = c.vx;
    w.vz = c.vz;
    if (slow) {
      this.me.act = { kind: 'out', t, seat: door[2] };
      return;
    }
    const row = DIVE(t);
    const up = door[2] - 0.5;
    for (const i of [1, 7, 11, 15, 18]) row[i] += up * (1 - t);
    this.me.act = { kind: 'free', t, row };
  }
  step(dt: number) {
    if (this.over) return;
    this.t += dt;
    const { wagon: c } = this;
    if (this.part === 'open') {
      c.open[+(this.side < 0)] = WIDE * clamp(this.t / OPEN, 0, 1);
      this.carry(0);
      if (this.t < OPEN) return;
      this.part = 'leap';
      this.t = 0;
    } else if (this.part === 'leap') {
      const t = Math.min(1, this.t / (LEAP * (this.side > 0 ? 1 : ACROSS)));
      this.carry(t);
      if (t === 1) this.letGo();
    } else this.fall(dt);
  }
  private letGo() {
    const { wagon: c, side, me } = this;
    const { crowd, walker } = this.X;
    const away = ((CLEAR + 0.4) * 1.6) / LEAP;
    const vx = c.vx + side * away * Math.cos(c.yaw);
    const vz = c.vz - side * away * Math.sin(c.yaw);
    const v = (this.speed = Math.hypot(c.vx, c.vz));
    c.held = false; // the door falls shut, see Traffic.step
    if (v < RUNS) {
      me.act = null;
      me.v = v;
      this.over = 'out';
      return;
    }
    // the feet stay behind when they touch the road: head first, and a little round
    const l = Math.hypot(vx, vz);
    const roll = clamp(v * 0.22, 0.8, 3.5);
    crowd.fling(me, [vx, HOP, vz], [(vz / l) * roll, side * -1.2, (-vx / l) * roll], v > 6);
    walker.vx = vx;
    walker.vz = vz;
    this.part = 'fall';
    this.t = 0;
  }
  private fall(dt: number) {
    const { me } = this;
    const { W, walker, crowd } = this.X;
    me.dead = false; // the player always gets up again
    if (me.mine) {
      me.limp = clamp(me.hurt / 12, 0, 1);
      standUp(this.X);
      this.over = 'out';
      return;
    }
    me.y += (W.groundH(me.x, me.z, me.y) - me.y) * Math.min(1, dt * 14);
    if (me.state !== DOWN || me.asleep) {
      walker.vx = walker.vz = 0;
      // they lie there the longer, the worse it was
      if (me.asleep && !this.rested) me.since = 1.6;
      this.rested ||= me.asleep;
      return;
    }
    const { J, O } = me;
    let vx = 0;
    let vz = 0;
    for (const j of [SHL, SHR, HIL, HIR]) {
      vx += (J[j * 3] - O[j * 3]) / 4 / DT;
      vz += (J[j * 3 + 2] - O[j * 3 + 2]) / 4 / DT;
    }
    walker.vx = vx;
    walker.vz = vz;
    const v = Math.hypot(vx, vz);
    let down = 0;
    SKIN.forEach((j, n) => {
      const o = j * 3;
      this.grazed[n] += dt;
      if (me.since < 0.05 || J[o + 1] > me.floor[j] + 0.015) return;
      if (j !== HAL && j !== HAR) down++;
      const fast = Math.hypot(J[o] - O[o], J[o + 2] - O[o + 2]) / DT;
      const hard = Math.min(fast, v * 1.2);
      me.hurt = Math.max(me.hurt, harm(hard) * (j === HEAD ? 1.15 : 1));
      if (this.grazed[n] < AGAIN) return;
      this.grazed[n] = 0;
      crowd.graze(me, j, hard, vx, vz);
    });
    if (v < ROLLS && this.t < LATEST) {
      const high = Math.max(...[HEAD, SHL, SHR, HIL, HIR].map(j => J[j * 3 + 1] - me.floor[j]));
      if (high > LOW) {
        stretch(J, O, dt);
        me.calm = 0; // not at rest yet
      }
    }
    if (v < ROLLS || !down) return;
    if (me.hurt > 3) me.smear = Math.max(me.smear, Math.min(1, v / 11)); // as long as the road tears at them it does not dry up
    if (me.hurt < LIMP || me.since < 0.5) tuck(J, O, dt);
    roll(me, vx, vz, v);
  }
  /** Stops halfway: the player is on their feet at once. */
  cancel() {
    this.wagon.held = false;
    Object.assign(this.me, { act: null, mine: true, state: 0, crouch: 0, limp: 0 });
    standUp(this.X);
    this.over = 'out';
  }
}
/** state of a person: on the ground, as in crowd.ts */ const DOWN = 3;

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
function roll(p: Person, vx: number, vz: number, v: number) {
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
    const add = clamp(want - now, -70 * DT, 70 * DT) / 2;
    for (let q = 0; q < 3; q++) {
      O[i + q] -= side[q] * add * DT;
      O[j + q] += side[q] * add * DT;
    }
  }
}
