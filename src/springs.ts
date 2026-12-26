// How the body of a car stands on its wheels, and what happens when the road falls away under it: over the brow of a hill, off a ramp or a quay.
// Springs only push. While both axles stand on the road they carry the car as tuned in vehicles.ts (heave, pitching, rolling); once the road
// drops faster than the car can fall, they carry nothing: it flies on with the speed it had upwards, turns about its middle, and lands.
import type { Car } from './car';
import { FLESH } from './impact';
import { clamp, mix } from './math';
import type { World } from './world';

const G = 9.81;
/** metres a wheel hangs below its place when nothing carries it */ export const HANG = 0.1;
/** metres the body can sink onto its wheels */ const STOP = 0.09;
/** over the last metres of its way down a wheel gradually stops carrying */ const LAST = 0.04;
/** the most one axle carries, against its share of the car at rest */ const MOST = 16;
/** steepest rise that can throw a car up, m per m: what is steeper is a wall in the height map and only lifts it */ const STEEP = 0.35;
/** the springs throw it up at most this much faster than the road climbs, m/s */ const KICK = 1;
/** seconds over which the tyres even out bumps in the height map */ const EVEN = 0.05;
/** in the air the nose slowly turns to where the car flies, per second twice, and turning dies down, per second */ const NOSE = 1.6;
const CALM = 0.8;
/** and it comes level sideways, so that it lands on its wheels, not on its doors */ const LEVEL = 5;
/** furthest that it tips over, radians */ const TIP = 0.7;
/** a landing slower than this is not heard or felt, m/s */ const SOFT = 1.2;

export class Springs {
  /** how much of its weight each axle carries, 0 to 1: that much grip its tyres have */ front = 1;
  rear = 1;
  /** seconds without any wheel on the road */ air = 0;
  /** upward speed of the road under each axle, and its height a step ago */ private rise = [0, 0];
  private was = [NaN, NaN];

  /** the car was put somewhere, and stands */
  reset() {
    this.front = this.rear = 1;
    this.air = 0;
    this.rise = [0, 0];
    this.was = [NaN, NaN];
  }
  /** how much of the car's weight is on the road */
  get load() {
    return (this.front + this.rear) / 2;
  }
  /** The road under an axle goes up or down this fast. Kerbs do not count: the springs swallow them. */
  private climbs(k: 0 | 1, y: number, v: number, dt: number) {
    const step = (y - this.was[k]) / dt,
      now = Math.abs(step) <= STEEP * v ? step : 0; // NaN, as after a reset: none
    this.was[k] = y;
    return (this.rise[k] += (now - this.rise[k]) * Math.min(1, dt / EVEN));
  }
  /** Height, pitch and roll of the body over the ground under its four wheels: front and rear, each at -x and +x. */
  step(c: Car, W: World, dt: number, [fa, fb, ra, rb]: number[]) {
    const P = c.profile,
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      v = Math.hypot(c.vx, c.vz),
      road = (z: number) => W.land(c.x + z * s, c.z + z * k, c.y);
    const hf = (fa + fb) / 2,
      hr = (ra + rb) / 2,
      up = [this.climbs(0, road(P.a), v, dt), this.climbs(1, road(-P.b), v, dt)],
      climb = (up[0] + up[1]) / 2,
      tip = Math.sin(unleant(c)[0]),
      yf = c.y - tip * P.a,
      yr = c.y + tip * P.b;
    // which axles reach the ground
    const reach = (y: number, h: number) => clamp((HANG - (y - h)) / LAST, 0, 1),
      onF = reach(yf, hf),
      onR = reach(yr, hr),
      both = Math.min(onF, onR);
    // what they carry, in m/s²: together as tuned, or each for itself
    const [K, D] = P.heave,
      ground = (hf + hr) / 2,
      all = Math.max(0, G + (ground - c.y) * K - (c.vy - climb) * D),
      own = (on: number, h: number, y: number, vy: number, rise: number) =>
        on * clamp((G + (h - y) * K - (vy - rise) * D) / 2, 0, (MOST * G) / 2),
      F = mix(own(onF, hf, yf, c.vy - c.vp * P.a, up[0]), all / 2, both),
      R = mix(own(onR, hr, yr, c.vy + c.vp * P.b, up[1]), all / 2, both);
    if (onF || onR) {
      if (this.air > 0.1) this.lands(c, climb - c.vy);
      this.air = 0;
    } else this.air += dt;
    c.vy += (F + R - G) * dt;
    if (F + R > G) c.vy = Math.min(c.vy, Math.max(climb, 0) + KICK);
    c.y += c.vy * dt;
    if (c.y < ground - STOP) {
      c.y = ground - STOP;
      c.vy = Math.max(climb, c.vy);
    }
    // the slope and the forces turn the body; with one axle on the road that one lifts its end, in the air nothing does
    const slope = Math.atan2(hr - hf, P.pitchSpan) - c.ax * P.dive,
      bank = Math.atan2((fb + rb - fa - ra) / 2, P.rollSpan) + c.ay * P.lean,
      spring = (to: number, x: number, vel: number, [K, D]: number[]) => (to - x) * K - vel * D,
      free = ((R * P.b - F * P.a) * P.body.mass) / P.body.iz + (Math.atan2(-c.vy, Math.max(v, 5)) - c.pitch) * NOSE - c.vp * CALM;
    c.vp += mix(free, spring(slope, c.pitch, c.vp, P.pitching), both) * dt;
    c.pitch += c.vp * dt;
    if (Math.abs(c.pitch) > TIP) {
      c.pitch = clamp(c.pitch, -TIP, TIP);
      c.vp = 0;
    }
    c.vr += mix(-c.roll * LEVEL - c.vr * CALM * 3, spring(bank, c.roll, c.vr, P.rolling), Math.max(onF, onR)) * dt;
    c.roll += c.vr * dt;
    if (Math.abs(c.roll) > TIP) {
      c.roll = clamp(c.roll, -TIP, TIP);
      c.vr = 0;
    }
    const soon = Math.min(1, dt / EVEN);
    this.front += (clamp((F * 2.5) / G, 0, 1) - this.front) * soon;
    this.rear += (clamp((R * 2.5) / G, 0, 1) - this.rear) * soon;
  }
  /** Down again, at this speed: a dull thud, and the picture shakes. */
  private lands(c: Car, fell: number) {
    if (fell < SOFT) return;
    c.hit = Math.max(c.hit, fell * 1.5);
    if (c.hits.length < 8) c.hits.push({ v: Math.min(2.3, fell * 0.6), kind: FLESH /* the dullest there is: no metal folds */, side: 0 });
  }
}
/** Pitch and roll without what braking and bends add: that leans the body on its springs, but does not lift a wheel. */
export const unleant = (c: Car): [number, number] => [c.pitch + c.ax * c.profile.dive, c.roll - c.ay * c.profile.lean];
/** How low a wheel at this place under the car can hang. */
export const hangs = (y: number, [pitch, roll]: [number, number], lx: number, lz: number) =>
  y + lx * Math.sin(roll) - lz * Math.sin(pitch) - HANG;
