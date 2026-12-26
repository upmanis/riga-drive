import type { Person } from '../crowd';
import { POLICEMAN, POLICEWOMAN } from '../human/cast';
import { mannerOf } from '../human/manner';
import { glance } from '../human/look';
import { clamp } from '../math';
/** Police officers on foot: a few of the people on the pavements, two and two side by side, by day and by night. crowd.ts moves them like everybody else;
 *  here is what is different. They step out of the way of a car, but do not run from an accident. */

/** how many are around the player; they have the first places of those who walk */ export const PATROL = 4;
/** m, from the middle of the pavement to each of the two */ const ASIDE = 0.44;
/** m, beyond which one goes on alone */ const LOST = 14;

/** the second one of the first */ const mates = new WeakMap<Person, Person>();
/** how far a head turns towards somebody who walks beside, rad; the eyes do the rest */ const ASIDE_LOOK = 1.05;
/** m, the least from the middle of one to the middle of the other */ const CLEAR = 0.36;

/** Makes an officer of somebody who was just put on a pavement. `first`: the one they walk with. */
export function enlist(p: Person, rnd: () => number, first: Person | null) {
  p.first = first;
  p.officer = true;
  p.variant = rnd() < 0.35 ? POLICEWOMAN : POLICEMAN;
  p.scale = p.variant === POLICEWOMAN ? 0.94 + rnd() * 0.05 : 0.97 + rnd() * 0.05;
  p.girth = 0.96 + rnd() * 0.12;
  p.nimble = 1.12;
  p.nerve = 0.4;
  p.phone = p.rain = false;
  p.side = ASIDE;
  p.way = +!!first;
  p.manner = mannerOf(p);
  p.pace = 1.12;
  if (p.manner) {
    // they patrol, upright; the second one's steps are of another length
    p.manner.stoop = 0;
    p.apart = p.manner.reach *= first ? 0.95 : 1.02;
  }
  if (!first) return;
  mates.set(first, p);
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
  // whatever pushes them, they do not go through each other
  const d = Math.hypot(p.x - a.x, p.z - a.z);
  if (d > CLEAR || d < 1e-3) return;
  p.x = a.x + ((p.x - a.x) * CLEAR) / d;
  p.z = a.z + ((p.z - a.z) * CLEAR) / d;
}
/** How fast the second one walks, to stay level: `ahead`: m that the first one is further on along the way. */
export function level(p: Person, ahead: number) {
  const v = p.first!.v;
  return v < 0.1 && ahead < 0.35 ? 0 : clamp(v + ahead * 0.9, 0, 1.75);
}
/** Which way an officer looks, to the left, rad: over the street from side to side, and now and then one says something to the other, who looks back. */
export function watch(p: Person): number {
  const o = p.first ?? mates.get(p);
  const lead = p.first ?? p;
  const stands = p.v < 0.1;
  if (o?.here && (together(p) || (o.first === p && together(o)))) {
    // both go by one clock; who begins looks longer
    const t = lead.time;
    const every = stands ? 7 : 13;
    const [says, which] = glance(lead.scale * 90, t, every, 3.4);
    const begins = which < 0.5 === (p === lead);
    const e = begins ? says : says * glance(lead.scale * 90, t - 0.7, every, 3.4)[0] * +(which < 0.35 || which > 0.6);
    if (e > 0.3) {
      const a = Math.atan2(o.x - p.x, o.z - p.z) - p.yaw;
      return clamp(Math.atan2(Math.sin(a), Math.cos(a)), -ASIDE_LOOK, ASIDE_LOOK);
    }
  }
  const [e, which] = glance(p.scale * 170, p.time, stands ? 4.5 : 6, 2);
  return e * (which < 0.5 ? -1 : 1) * (0.45 + Math.abs(which - 0.5)) * (stands ? 1 : 0.8);
}
