// How somebody sits in the front of a car: against the backrest, with the hands on the wheel, which they turn hand over hand,
// and the head where they are going.
import { LOOKS } from './body';
import type { Person } from './crowd';
import { axes } from './cycle/cycle';
import { hold, wear, type Ground, type Row } from './cycle/rider';
import { glance } from './human/look';
import { clamp, mix, type V3 } from './math';
import type { Profile } from './vehicles';

interface Place {
  wheel: V3;
  hips: number;
  beside: number;
  back: number;
  /** in a car so low that they lie more than sit: how much lower the head is than above a back at .3, and the least height of the ankles, m */
  low?: { head: number; feet: number };
}
/** Of each car: middle of the steering wheel; where the hips of the driver are, and of the one beside them, in z; trunk leaning back, rad.
 *  The wheels are those of `cabin` in tools/traffic/*.mjs and tools/car.mjs; hips are near the backrest, or as far from it as arms need. */
const PLACES: Record<string, Place> = {
  e36: { wheel: [0.34, 0.92, 0.22], hips: 0.01, beside: 0.01, back: 0.3 },
  octavia: { wheel: [0.37, 0.86, 0.47], hips: 0.08, beside: 0.04, back: 0.3 },
  corolla: { wheel: [0.38, 0.88, 0.4], hips: 0.05, beside: 0.05, back: 0.3 },
  bolt: { wheel: [0.37, 0.88, 0.42], hips: 0.06, beside: 0.06, back: 0.3 },
  xc60: { wheel: [0.42, 1.02, 0.53], hips: 0.14, beside: 0.12, back: 0.3 },
  model3: { wheel: [0.38, 0.86, 0.5], hips: 0.11, beside: 0.09, back: 0.3 },
  sprinter: { wheel: [0.58, 1.33, 1.1], hips: 0.69, beside: 0.66, back: 0.14 },
  vaz2106: { wheel: [0.34, 0.86, 0.28], hips: -0.11, beside: -0.19, back: 0.3 },
  porsche911: { wheel: [0.36, 0.8, 0.24], hips: -0.15, beside: -0.16, back: 0.3 },
  gclass: { wheel: [0.4, 1.27, 0.37], hips: 0.02, beside: 0.02, back: 0.3 },
  kairosv12: { wheel: [0.37, 0.74, 0.36], hips: 0.04, beside: 0.02, back: 0.55, low: { head: 0.055, feet: 0.2 } },
  superb: { wheel: [0.38, 0.88, 0.48], hips: 0.09, beside: 0.04, back: 0.3 },
};
/** how far up and how far ahead the rim goes for one metre along it, and its radius: like the models. The wheel of the van lies flatter */
const RIM: V3 = [0.93, 0.38, 0.185],
  FLAT_RIM: V3 = [0.53, 0.85, 0.205];
/** height of the seat for which the rows are made, and of the hips on it */
const SEAT = 0.52,
  HIPS = 0.53;
/** from the hips to the top of the head of a man and a woman who sit, and how far the roof of a car stays above that, m */
const SITS = [0.905, 0.82],
  CLEAR = 0.07;
/** where a hand holds the wheel while it goes straight, up from the middle, rad */ const HOME = 0.25;
/** turns of the steering wheel for one of the wheels on the road: less than in a real car, or the hands could not follow */ const RATIO = 6;
/** rad/s */ const QUICK = 4.5;
/** Turned this far, the hand that goes down and then the one that goes up let go and take hold again further back; then again and again. rad */
const GOES = [0.8, 1.45],
  AGAIN = 1.3,
  OVER = 0.6;
/** m, how far a hand is off the rim meanwhile */ const OFF = 0.05;

const ease = (t: number) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const STILL = [0, 0, 0];
/** what a car has that its people feel */
export interface Ride {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  steer: number;
  w: number;
  /** m/s, forwards */ go: number;
  /** m/s², forwards */ acc: number;
  /** how far the way bends within the next metres, to the left, rad */ bends: number;
}
/** what goes on from one picture to the next */
interface Now {
  time: number;
  wheel: number;
  sway: number;
  nod: number;
}
const now = new WeakMap<Person, Now>();

/** Where a hand is, seen from the middle of the wheel: how far round from where it holds it when it goes straight, and how far it is off the rim, 0 to 1.
 *  `wheel`: how far it is turned to the left; side 1 is the left hand. */
export function handOver(wheel: number, side: number): [number, number] {
  const far = Math.abs(wheel);
  const first = GOES[+(side * wheel < 0)];
  let back = 0;
  let off = 0;
  for (let k = first; k < far; k += AGAIN) {
    const e = ease((far - k) / OVER);
    back += e * AGAIN;
    off = 4 * e * (1 - e);
  }
  return [Math.sign(wheel) * (far - back), off];
}
/** a place on the steering wheel, seen from the car: `a` = 0 is its left, a quarter turn its top */
export function rim(id: string, a: number, off = 0): V3 {
  const [x, y, z] = (PLACES[id] ?? PLACES.octavia).wheel;
  const [up, on, r] = id === 'sprinter' ? FLAT_RIM : RIM;
  return [x + Math.cos(a) * r, y + Math.sin(a) * r * up + off * OFF * on, z + Math.sin(a) * r * on - off * OFF * up];
}
/** how high the ground of the rows is above that of the car: tall ones sink into the seat of a low one */
const raised = (p: Person, P: Profile) =>
  Math.min(P.door[2] - SEAT, P.tops.roof - CLEAR - (HIPS + SITS[+!!LOOKS[p.variant].woman] - (PLACES[P.id]?.low?.head ?? 0)) * p.scale);
const seatOf = (P: Profile) => P.seatX ?? P.body.hw - 0.4;

/** Somebody who sits in the car, as a row of cycle/rider.ts seen from it, in metres.
    side 1: at the wheel, which is turned by `wheel` to the left; -1: beside them.
 *  `moved`: the trunk forwards, to the right and turned, on top of how they sit; the hands stay on the wheel. */
export function seatedIn(p: Person, P: Profile, side: number, wheel = 0, moved = STILL): Row {
  const at = PLACES[P.id] ?? PLACES.octavia;
  const drives = side > 0;
  const k = p.scale;
  const y = raised(p, P);
  const x = side * seatOf(P);
  const z = drives ? at.hips : at.beside;
  // hands of the one beside them lie on the thighs, one foot further ahead than the other
  const row = [x, y + HIPS * k, z, -at.back + moved[0], moved[1], moved[2]] as Row;
  const feet = Math.max(y + 0.39 * k, at.low?.feet ?? 0);
  row.push(x + 0.12, feet, z + 0.67, 0.3, x - 0.1, feet, z + (drives ? 0.68 : 0.64), 0.25);
  row.push(x + 0.12, y + 0.7 * k, z + 0.26, x - 0.11, y + 0.7 * k, z + 0.29);
  row.push(at.back * 1.75 - moved[0], drives ? 0.5 : 0.6, 0, 0, 0);
  if (drives) {
    for (const s of [1, -1]) {
      const [round, off] = handOver(wheel, s);
      grip(row, p, s, rim(P.id, (s > 0 ? HOME : Math.PI - HOME) - round, off));
    }
  }
  return row;
}
/** Closes a hand round a place in the car, as hold() of cycle/rider.ts does, for a body of any size. */
export function grip(row: Row, p: Person, side: number, at: V3, how = 1) {
  const k = p.scale;
  const small = scaled(row, 1 / k);
  hold(small, side, [at[0] / k, at[1] / k, at[2] / k], how);
  const o = side > 0 ? 14 : 17;
  for (let i = 0; i < 3; i++) row[o + i] = small[o + i] * k;
}
/** the lengths in a row times k */
function scaled(row: Row, k: number): Row {
  const v = [...row];
  for (const o of [0, 6, 10, 14, 17]) for (let i = 0; i < 3; i++) v[o + i] *= k;
  return v;
}
/** Puts somebody there, in a pose seen from the car in metres. */
export function wearIn(p: Person, row: Row, G: Ground) {
  const k = p.scale;
  const small = [...row];
  for (const o of [6, 10, 14, 17]) for (const i of [0, 2]) small[o + i] = row[i] + (row[o + i] - row[i]) / k;
  for (const o of [1, 7, 11, 15, 18]) small[o] = row[o] / k;
  wear(p, small, G);
}
/** Once for each picture: somebody sits in the car as it is now. `mate`: they sit two and two and talk. */
export function sitIn(p: Person, c: Ride, P: Profile, side: number, mate = false) {
  let s = now.get(p);
  if (!s || p.fresh || p.time < s.time || p.time > s.time + 1) now.set(p, (s = { time: p.time, wheel: c.steer * RATIO, sway: 0, nod: 0 }));
  const dt = p.time - s.time;
  s.time = p.time;
  s.wheel += clamp(c.steer * RATIO - s.wheel, -QUICK * dt, QUICK * dt);
  const soft = Math.min(1, dt * 5);
  // they are pushed to the outside of a bend, and forwards when the car brakes
  s.sway += (clamp(c.go * c.w * 0.011, -0.07, 0.07) - s.sway) * soft;
  s.nod += (clamp(-c.acc * 0.012, -0.03, 0.08) - s.nod) * soft;
  const to = side > 0 ? looks(p, c, mate) : watches(p, c);
  p.turn += (to - p.turn) * Math.min(1, dt * 7);
  const row = seatedIn(p, P, side, s.wheel, [s.nod, s.sway, p.turn * 0.12]);
  const G = { x: c.x, y: c.y, z: c.z, yaw: c.yaw };
  wearIn(p, row, G);
  p.aboard = true;
  if (Math.abs(c.pitch) + Math.abs(c.roll) < 0.004) return;
  const o = [c.x, c.y, c.z];
  p.act!.tilt = { from: { o, R: axes(c.yaw) }, to: { o, R: axes(c.yaw, -c.roll, c.pitch) } };
}
/** The one at the wheel looks into the bend before the car is in it, now and then into a mirror, and about while the car stands. */
function looks(p: Person, c: Ride, mate: boolean): number {
  const who = p.scale * 90;
  const stands = Math.abs(c.go) < 0.4;
  const into = clamp(c.steer * 1.1 + c.bends * 0.55, -0.85, 0.85);
  const [e, which] = stands ? glance(who, p.time, 5.5, 2.2) : glance(who, p.time, 7.5, 0.9);
  // the mirror in the middle, on the left, on the right; a quick look at the one beside them
  const aside = stands ? mix(-0.9, 0.9, which) : which < 0.5 ? -0.42 : which < 0.85 ? 0.62 : mate ? -0.8 : -0.6;
  return mix(into, aside, e * clamp(1 - Math.abs(into) * 1.6, 0, 1));
}
/** The one beside them watches the street on both sides, and turns to the driver to say something. */
function watches(p: Person, c: Ride): number {
  const who = p.scale * 90 + 0.4;
  const [e, which] = glance(who, p.time, 6, 2.6);
  const about = clamp(c.bends * 0.4, -0.4, 0.4) + Math.sin(p.time * 0.37 + who) * 0.12;
  return mix(about, which < 0.4 ? 0.95 : which < 0.75 ? -0.85 : 0.35, e);
}
