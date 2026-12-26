// The player jumps out of a car that moves. How it ends follows from the speed over the ground: they run it off,
// or they fall, roll and slide, bleed, lie there for a while and limp.
import type { Person } from './crowd';
import { standUp, type World3 } from './cycle/mount';
import { curve } from './human/curve';
import { clamp, mix } from './math';
import { DOWN, Rolling, RUNS } from './rolling';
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

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** from the seat to flying, as rows of figure() in body.ts; heights are for a seat at .5 m */
const DIVE = curve([
  [0, 0, 0.5, 0, -0.22, 0, 0, 0.13, 0.205, 0.6, 0.15, -0.1, 0.205, 0.63, 0.1, 0.17, 0.93, 0.37, -0.17, 0.93, 0.37, 0, 0.5, 0, 0, 0.35],
  [0.4, 0, 0.54, 0, 0.4, 0, 0, 0.13, 0.26, 0.4, 0.1, -0.12, 0.26, 0.34, 0, 0.27, 1, 0.42, -0.25, 1.02, 0.34, 0.15, 0.6, 0, 0, 0.35],
  [0.72, 0, 0.68, 0.1, 0.7, 0, 0, 0.14, 0.24, 0.32, 0, -0.13, 0.24, -0.1, -0.4, 0.25, 1.1, 0.56, -0.25, 1.06, 0.52, 0.2, 0.7, 0, 0, 0.35],
  [1, 0, 0.84, 0.05, 0.95, 0.1, 0, 0.15, 0.42, 0.22, -0.2, -0.14, 0.34, -0.36, -0.9, 0.22, 1.2, 0.56, -0.2, 1.14, 0.58, 0.45, 0.7, 0.1, 0.1, 0.35],
]);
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
  private rolling: Rolling | null = null;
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
    this.rolling = new Rolling(crowd, me);
    walker.vx = vx;
    walker.vz = vz;
    this.part = 'fall';
    this.t = 0;
  }
  private fall(dt: number) {
    const { me } = this;
    const { W, walker } = this.X;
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
    [walker.vx, walker.vz] = this.rolling!.step(dt);
  }
  /** Stops halfway: the player is on their feet at once. */
  cancel() {
    this.wagon.held = false;
    Object.assign(this.me, { act: null, mine: true, state: 0, crouch: 0, limp: 0 });
    standUp(this.X);
    this.over = 'out';
  }
}
