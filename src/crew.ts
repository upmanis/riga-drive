import { LOOKS } from './body';
import type { Car } from './car';
import type { Crowd, Person } from './crowd';
import { clamp } from './math';
import { room } from './takeover';
import type { Traffic, Vehicle } from './traffic';
import { profile, type Profile } from './vehicles';
import { from, type Walker } from './walker';

/** Those who sit in the cars, whose windows are all clear: one driver, or the two officers in every police car,
 * and what the second one does when the player pulls the first one out. */

/** the driver, on the left, and in a police car the officer beside them */
export type Pair = Person[];
/** rows of `figure` in body.ts, seen from the seat: at the wheel, and with the hands in the lap */
const DRIVES = [0, 0.53, -0.03, -0.2, 0, 0, 0.12, 0.39, 0.66, 0.3, -0.1, 0.39, 0.64, 0.2, 0.15, 0.95, 0.32, -0.15, 0.95, 0.32, 0.3, 0.5];
const RESTS = [0, 0.53, -0.03, -0.24, 0, 0, 0.13, 0.39, 0.62, 0.2, -0.13, 0.39, 0.66, 0.3, 0.11, 0.75, 0.2, -0.1, 0.75, 0.22, 0.32, 0.6];
/** height of the seat for which they are made */
const SEAT = 0.52;
/** from the hips to the top of the head of a man and a woman who sit, and how far the roof of a car stays above that, m */
const SITS = [0.917, 0.832],
  CLEAR = 0.07;
/** how far to the side of the car's middle somebody sits in front */
export const seatX = (P: Profile) => P.seatX ?? P.body.hw - 0.4;

export class Crew {
  /** null: they have been taken out of it */
  private pairs = new Map<Vehicle, Pair | null>();
  /** the player is shown at the wheel, because one can look into it */
  private shown = false;
  constructor(
    private traffic: Traffic,
    private crowd: Crowd,
    private car: Car,
    private driving: () => boolean,
  ) {}
  of(c: Vehicle) {
    return this.pairs.get(c) ?? null;
  }
  /** Hands both over: from now on somebody else moves them. */
  take(c: Vehicle) {
    const p = this.of(c);
    if (p) this.pairs.set(c, null);
    return p;
  }
  /** and back into their seats */
  give(c: Vehicle, p: Pair) {
    this.pairs.set(c, p);
  }
  /** Once for each picture: everybody sits where the cars are now. */
  sit() {
    const { traffic, crowd, car } = this,
      out = traffic.out.filter(c => traffic.crewed(c.spec.id) && !c.driverless && !c.off);
    for (const [c, pair] of this.pairs) {
      if (out.includes(c)) continue;
      for (const p of pair ?? []) p.here = p.mine = p.aboard = false;
      this.pairs.delete(c);
    }
    for (const c of out) {
      if (!this.pairs.has(c)) {
        const seats = traffic.seats(c.spec.id),
          police = seats > 1;
        const pair = [1, -1].slice(0, seats).flatMap(() => {
          const p = police ? crowd.officer() : crowd.driver();
          if (p) crowd.appear(p, c.x, c.z, c.yaw, c.y, police);
          return p ?? [];
        });
        if (pair.length < seats) {
          for (const p of pair) p.here = p.mine = false;
          continue; // the others are still running about
        }
        this.pairs.set(c, pair);
      }
      this.pairs.get(c)?.forEach((p, k) => this.put(p, c, profile(c.spec.id), k ? -1 : 1, c.steer));
    }
    const me = crowd.me,
      on = car.on && this.driving() && !car.cycle && traffic.crewed(car.profile.id);
    if (on) {
      if (!this.shown || !me.here) crowd.appear(me, car.x, car.z, car.yaw, car.y);
      this.put(me, car, car.profile, 1, car.steer);
    } else if (this.shown && this.driving() && !car.cycle) {
      me.here = me.aboard = false;
      me.act = null;
    }
    this.shown = on;
  }
  private put(p: Person, c: { x: number; y: number; z: number; yaw: number }, P: Profile, side: number, steer: number) {
    [p.x, p.z] = from(c, side * seatX(P), P.door[1]);
    const head = DRIVES[1] + SITS[+!!LOOKS[p.variant].woman];
    p.y = c.y + Math.min(P.door[2] - SEAT, P.tops.roof - CLEAR - head * p.scale); // tall ones sink into the seat of a low car
    p.yaw = c.yaw;
    p.aboard = true;
    const row = side > 0 ? [...DRIVES] : [...RESTS];
    row[5] = Math.sin(p.time * 0.37 + p.scale * 90) * 0.07; // they look about
    if (side > 0) {
      const a = clamp(steer * 1.6, -0.8, 0.8); // the hands go round with the wheel
      row[14] = 0.15 * Math.cos(a);
      row[15] = 0.93 + 0.15 * Math.sin(a);
      row[17] = -0.15 * Math.cos(a);
      row[18] = 0.93 - 0.15 * Math.sin(a);
    }
    p.act = { kind: 'free', t: 0, row };
  }
}

/** seconds: until they understand, to open the door, to get out, and the door falls shut behind them */
const REACT = 0.15,
  OPEN = 0.45,
  OUT = 0.95,
  SHUT = 0.45;
const soft = (t: number) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

/** The officer whom the player does not pull out: opens the door on their own side, gets out and runs away. */
export class Mate {
  private t = 0;
  private heard = false;
  /** how far their door opens; 0: there is no room on their side, so they follow the first one out */
  private wide: number;
  /** side of the car on which they get out */
  private side: number;
  /** they are out of the car */ out = false;
  /** and their door is shut */ done = false;
  constructor(
    readonly who: Person,
    private car: Vehicle,
    /** where they sit */ private sits: number,
    private crowd: Crowd,
    walker: Walker,
    traffic: Traffic,
    private sound: (what: 'door' | 'open') => void,
  ) {
    this.wide = room(car, sits, walker, traffic.doors[car.spec.id]);
    this.side = this.wide ? sits : -sits;
  }
  /** they need the player's door: the player has to let them by */
  get blocked() {
    return !this.wide;
  }
  step(dt: number) {
    if (this.done) return;
    this.t += dt;
    const { car: c, who: p } = this,
      P = profile(c.spec.id),
      open = this.wide ? OPEN : 0,
      t = this.t - REACT - open;
    if (this.wide && !this.out && this.t > REACT) {
      if (!this.heard) this.sound('open');
      this.heard = true;
      c.open[+(this.sits < 0)] = this.wide * soft((this.t - REACT) / OPEN);
    }
    if (!this.out && t > 0) {
      const long = this.wide ? OUT : OUT * 1.4,
        k = soft(t / long / 0.7),
        x = this.sits * seatX(P);
      [p.x, p.z] = from(c, x + (this.side * (c.hw + 0.45) - x) * k, P.door[1]);
      p.yaw = c.yaw + ((this.side * Math.PI) / 2) * k;
      // first out from under the roof, then up
      p.act = { kind: 'out', t: clamp((t / long - 0.22) / 0.78, 0, 1), seat: P.door[2] };
      if (t >= long) this.run();
    } else if (this.out) {
      const s = (t - OUT - 0.25) / SHUT;
      if (this.wide) c.open[+(this.sits < 0)] = this.wide * (1 - soft(s));
      if (this.wide && s < 1) return;
      if (this.wide) this.sound('door');
      this.done = true;
    }
  }
  private run() {
    const { car: c, side } = this,
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      a = side * 0.8,
      b = this.wide ? -0.6 : 0.6; // on the player's side the player stands behind the door
    this.out = true;
    this.crowd.flee(this.who, a * k + b * s, b * k - a * s);
  }
  /** The player gave up halfway: they are out at once, and the door falls shut by itself (Traffic.step). */
  rush() {
    if (this.out) return;
    const { car: c, who: p } = this;
    [p.x, p.z] = from(c, this.side * (c.hw + 0.45), profile(c.spec.id).door[1]);
    p.yaw = c.yaw + (this.side * Math.PI) / 2;
    this.run();
  }
}
