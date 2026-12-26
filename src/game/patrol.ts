import type { Person } from '../crowd';
import { POLICEMAN, POLICEWOMAN } from '../human/cast';
import { clamp } from '../math';
/** Police officers on foot: a few of the people on the pavements, two and two side by side, by day and by night. crowd.ts moves them like everybody else;
 *  here is what is different. They step out of the way of a car, but do not run from an accident. */

/** how many are around the player; they have the first places of those who walk */ export const PATROL = 4;
/** m, from the middle of the pavement to each of the two */ const ASIDE = 0.44;
/** m, beyond which one goes on alone */ const LOST = 14;

/** Makes an officer of somebody who was just put on a pavement. `first`: the one they walk with. */
export function enlist(p: Person, rnd: () => number, first: Person | null) {
  p.first = first;
  p.officer = true;
  p.variant = rnd() < 0.35 ? POLICEWOMAN : POLICEMAN;
  p.scale = p.variant === POLICEWOMAN ? 0.94 + rnd() * 0.05 : 0.97 + rnd() * 0.05;
  p.girth = 0.96 + rnd() * 0.12;
  p.pace = 1.12;
  p.nerve = 0.4;
  p.phone = p.rain = false;
  p.side = ASIDE;
  if (!first) return;
  Object.assign(p, { edge: first.edge, from: first.from, to: first.to, until: first.until, side: -ASIDE });
  // the other half of the pavement: `side` counts to the right of where they go
  const half = Math.min(first.edge.half, ASIDE) * 2;
  p.x = first.x + Math.cos(first.yaw) * half;
  p.z = first.z - Math.sin(first.yaw) * half;
  p.yaw = first.yaw;
  p.y = first.y;
}
/** whether p goes with the other one now */
export const together = (p: Person) => {
  const a = p.first;
  return !!a && a.here && a.officer && a.state < 2 && p.state < 2 && Math.hypot(a.x - p.x, a.z - p.z) < LOST;
};
/** The second one takes the way of the first. */
export function follow(p: Person) {
  const a = p.first!;
  p.edge = a.edge;
  p.from = a.from;
  p.to = a.to;
  p.state = a.state;
  p.since = Math.min(a.since, a.until);
  p.until = a.until;
  p.side = -ASIDE;
}
/** How fast the second one walks, to stay level: `ahead`: m that the first one is further on along the way. */
export function level(p: Person, ahead: number) {
  const v = p.first!.v;
  return v < 0.1 && ahead < 0.35 ? 0 : clamp(v + ahead * 0.9, 0, 1.75);
}
