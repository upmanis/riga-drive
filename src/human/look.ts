// Where people look while they do something else: short looks aside, each person in their own time. The same question always has the same answer.
import { clamp } from '../math';

const chance = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const ease = (t: number) => t * t * (3 - 2 * t);
/** share of a second in which a head comes round */ const COMES = 0.32;

/** A look about every `every` seconds that lasts `long`: how far the head has come round for it, 0 to 1, and from 0 to 1 which look it is. */
export function glance(who: number, t: number, every: number, long: number): [number, number] {
  const q = t / every + (who % 1);
  const n = Math.floor(q);
  const s = (q - n) * every - chance(n + who * 3) * Math.max(0, every - long);
  if (s < 0 || s > long) return [0, 0];
  const e = Math.min(1, s / COMES, (long - s) / COMES);
  return [ease(e), chance(n * 7 + who + 0.5)];
}

/** a way in points a metre apart, and how far along it somebody is */
interface Way {
  path: { ux: number; uz: number }[];
  s: number;
  v: number;
  yaw: number;
}
/** how far ahead a driver or rider looks, m: at least, and more for each m/s */ const AHEAD = [5, 0.9];
/** how far the way turns within that distance, to the left, rad */
export function bends(c: Way): number {
  const q = c.path[Math.min(c.path.length - 1, Math.floor(c.s + AHEAD[0] + Math.max(0, c.v) * AHEAD[1]))];
  if (!q) return 0;
  const a = Math.atan2(q.ux, q.uz) - c.yaw;
  return clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1, 1);
}
