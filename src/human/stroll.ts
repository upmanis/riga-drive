import type { Person } from '../crowd';
import { clamp } from '../math';
/** How people on the pavement turn, speed up and slow down: over a step or two, not from one picture to the next, and with the whole body. */

/** rad/s and rad/s²: walking, and running for their life */
const SPIN = [2.6, 8],
  WIND = [11, 48];
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Turns them towards a direction; answers how far off it is still, in radians. */
export function turn(p: Person, yaw: number, dt: number, runs: boolean) {
  const off = wrap(yaw - p.yaw),
    most = SPIN[+runs],
    wind = WIND[+runs],
    // no faster than they can stop in time
    want = Math.sign(off) * Math.min(most, Math.sqrt(1.4 * wind * Math.abs(off)), Math.abs(off) * 6);
  p.spin += clamp(want - p.spin, -wind * dt, wind * dt);
  p.yaw = wrap(p.yaw + p.spin * dt);
  return wrap(yaw - p.yaw);
}
/** Speeds up or slows down towards `want`, and leans into it. `now`: something is about to hit them, or they are at the edge of the road. */
export function gather(p: Person, want: number, dt: number, runs: boolean, now: boolean) {
  const v = p.v,
    slow = runs ? 6 : now ? 4 : 2.2,
    quick = runs ? 6 : 1.6;
  // the last bit of a stop is soft
  p.v += clamp(want - v, -dt * Math.min(slow, 0.7 + Math.abs(want - v) * 5), dt * quick);
  if (p.v < 0.02) p.v = 0;
  if (!p.v && !want) p.spin *= Math.exp(-dt * 9);
  const soft = Math.min(1, dt * 6);
  p.surge += (clamp(((p.v - v) / dt) * 0.02, -0.06, 0.09) - p.surge) * soft;
  p.bank += (clamp((p.spin * p.v) / 9.81, -0.13, 0.13) * 0.6 - p.bank) * soft;
}
/** Who is hurt puts less time on one leg: how fast the step goes now, for a phase of 0 to 1. */
export const hobble = (p: Person) => 1 + 0.34 * p.limp * Math.sin(p.phase * 2 * Math.PI);
/** How somebody of this size swings their arms and stoops: everybody a little differently, and the same each time. */
export function habit(scale: number): [number, number] {
  const some = (k: number) => (((scale * k) % 1) + 1) % 1;
  return [0.72 + some(7919) * 0.46, (some(104729) - 0.45) * 0.09];
}
