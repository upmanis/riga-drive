// The two officers of a police car that hunts the player: they get out when the player stands or is on foot, run after them, and go back when
// the player drives off. Until they are back the car stands without a driver, and the player can take it.
import { stride } from '../body';
import type { Crew } from '../crew';
import type { Crowd, Person } from '../crowd';
import { clamp } from '../math';
import { room } from '../takeover';
import type { Traffic, Vehicle } from '../traffic';
import { profile } from '../vehicles';
import { seatX } from '../crew';
import { from, seen, type Box, type Walker } from '../walker';
import type { World } from '../world';

export interface Street {
  W: World;
  crowd: Crowd;
  traffic: Traffic;
  crew: Crew;
  walker: Walker;
  /** the player's car, if they sit in one */
  own: () => Box | null;
  sound: (what: 'door' | 'open') => void;
}
/** seconds to open the door, to get out or in, and to shut it */
const OPEN = 0.4,
  OUT = 0.6,
  SHUT = 0.4;
/** m/s: a little faster than the player at first, slower once they are tired after so many seconds, and back to the car */
const FAST = 4.8,
  TIRED = 4,
  BREATH = 9,
  HOME = 3.4;
/** how much room an officer needs, m */
const R = 0.27;
/** seconds after which officers who do not reach their car are put into it */
const LATE = 20;
const soft = (t: number) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

interface Man {
  who: Person;
  /** where he sits, 1 at the wheel and -1 beside it, and the side by which he gets out */
  sits: number;
  side: number;
  wide: number;
  doing: 'wait' | 'out' | 'run' | 'home' | 'in' | 'seated';
  t: number;
  /** which way round something in his way he goes, 0: not decided */
  round: number;
  /** seconds he has been running */
  ran: number;
}
type Goal = { x: number; z: number; y: number };

export class Squad {
  private men: Man[] = [];
  private home = 0;
  constructor(
    private X: Street,
    readonly car: Vehicle,
  ) {}
  /** Somebody is out of the car, or getting out or in. */
  get out() {
    return this.men.length > 0;
  }
  /** those who are on their feet */
  get afoot(): Person[] {
    return this.men.filter(m => m.doing === 'run').map(m => m.who);
  }
  /** Both get out. False: nobody sits in the car, or no door can be opened. */
  leave() {
    const { car: c, X } = this;
    if (this.out || c.held || !X.crew.of(c)) return false;
    const wide = (s: number) => room(c, s, X.walker, X.traffic.doors[c.spec.id]),
      doors = { left: wide(1), right: wide(-1) };
    if (!doors.left && !doors.right) return false;
    const pair = X.crew.take(c)!;
    this.men = pair.map((who, k) => {
      const sits = k ? -1 : 1,
        side = (sits > 0 ? doors.left : doors.right) ? sits : -sits;
      return { who, sits, side, wide: side > 0 ? doors.left : doors.right, doing: 'wait', t: side === sits ? 0 : -OUT, round: 0, ran: 0 };
    });
    c.driverless = true; // nobody is at the wheel: the player may get in
    this.home = 0;
    return true;
  }
  /** Back to the car. */
  back() {
    for (const m of this.men) if (m.doing === 'run') Object.assign(m, { doing: 'home', round: 0 });
  }
  /** At once back on their seats, when nobody looks. */
  recall() {
    for (const m of this.men) m.doing = 'seated';
    this.car.open[0] = this.car.open[1] = 0;
    this.sit();
  }
  /** The car is gone, or they are no longer wanted here: they go their own way. */
  disband() {
    for (const m of this.men) {
      if (!this.with(m)) continue;
      m.who.hunts = false;
      const a = Math.random() * 6.3;
      this.X.crowd.flee(m.who, Math.sin(a), Math.cos(a));
    }
    this.men = [];
  }
  /** Nobody has knocked him down: then the crowd has him, and he does not come back. */
  private with(m: Man) {
    return m.who.here && m.who.mine;
  }
  /** How far the nearest officer on foot is from a place, or from the side of a car. */
  near(p: Goal, box: Box | null) {
    let d = Infinity;
    for (const m of this.men) {
      if (m.doing !== 'run' || Math.abs(m.who.y - p.y) > 2.5) continue;
      d = Math.min(d, box ? beside(box, m.who.x, m.who.z) : Math.hypot(m.who.x - p.x, m.who.z - p.z));
    }
    return d;
  }
  /** goal: where the player is; way: where they have been, for when a house stands between. */
  step(dt: number, goal: Goal, way: readonly (readonly [number, number, number])[]) {
    if (!this.out) return;
    const lost = this.men.filter(m => !this.with(m));
    if (lost.length) this.men = this.men.filter(m => !lost.includes(m));
    if (!this.men.length) return;
    const going = this.men.some(m => m.doing === 'home' || m.doing === 'in');
    if (going) this.home += dt;
    for (const m of this.men) {
      m.t += dt;
      if (m.doing === 'wait') this.wait(m);
      else if (m.doing === 'out') this.leaving(m);
      else if (m.doing === 'run') this.run(m, dt, goal, way);
      else if (m.doing === 'home') this.walk(m, dt);
      else if (m.doing === 'in') this.entering(m);
    }
    if (this.home > LATE) for (const m of this.men) m.doing = 'seated';
    if (this.men.every(m => m.doing === 'seated')) this.sit();
  }
  private sit() {
    const { car: c, X } = this;
    for (const m of this.men) if (!this.with(m)) this.men = this.men.filter(o => o !== m);
    if (!this.men.length) return;
    // whoever is left drives
    const pair = [...this.men].sort((a, b) => b.sits - a.sits).map(m => m.who);
    for (const p of pair) Object.assign(p, { hunts: false, act: { kind: 'sit', t: 0, seat: this.P.door[2] } });
    this.men = [];
    c.driverless = false;
    X.crew.give(c, pair);
  }
  private get P() {
    return profile(this.car.spec.id);
  }
  private wait(m: Man) {
    const c = this.car;
    this.seat(m);
    if (m.t < 0) return;
    if (!m.round) {
      m.round = 1;
      this.X.sound('open');
    }
    c.open[+(m.side < 0)] = m.wide * soft(m.t / OPEN);
    if (m.t >= OPEN) Object.assign(m, { doing: 'out', t: 0, round: 0 });
  }
  /** on his seat, as crew.ts had put him */
  private seat(m: Man) {
    const c = this.car;
    [m.who.x, m.who.z] = from(c, m.sits * seatX(this.P), this.P.door[1]);
    m.who.yaw = c.yaw;
  }
  /** t: 0 on the seat, 1 beside the car */
  private between(m: Man, t: number, kind: 'in' | 'out') {
    const { car: c, P } = this,
      x = m.sits * seatX(P),
      k = soft(t);
    [m.who.x, m.who.z] = from(c, x + (m.side * (c.hw + 0.45) - x) * k, P.door[1]);
    m.who.yaw = c.yaw + ((m.side * Math.PI) / 2) * k;
    m.who.aboard = false;
    m.who.v = 0;
    m.who.act = { kind, t: clamp(kind === 'out' ? t : 1 - t, 0, 1), seat: P.door[2] };
    c.open[+(m.side < 0)] = m.wide;
  }
  private leaving(m: Man) {
    this.between(m, m.t / OUT, 'out');
    if (m.t < OUT) return;
    m.who.act = null;
    m.who.hunts = true;
    m.who.y = this.X.W.groundH(m.who.x, m.who.z, m.who.y);
    Object.assign(m, { doing: 'run', t: 0, ran: 0 });
  }
  private entering(m: Man) {
    const t = m.t / OUT;
    if (t <= 1) return this.between(m, 1 - t, 'in');
    this.seat(m);
    m.who.act = { kind: 'sit', t: 0, seat: this.P.door[2] };
    this.car.open[+(m.side < 0)] = m.wide * (1 - soft((m.t - OUT) / SHUT));
    if (m.t < OUT + SHUT) return;
    this.X.sound('door');
    m.doing = 'seated';
  }
  private run(m: Man, dt: number, goal: Goal, way: readonly (readonly [number, number, number])[]) {
    const { W, own } = { W: this.X.W, own: this.X.own() },
      p = m.who;
    m.ran += dt;
    let to: Goal = goal;
    const open = (x: number, z: number) => {
      const d = Math.hypot(x - p.x, z - p.z);
      return d < 0.5 || W.ray(p.x, p.z, (x - p.x) / d, (z - p.z) / d, d, p.y) >= d - 0.2;
    };
    if (!open(goal.x, goal.z))
      for (let i = way.length - 1; i > way.length - 40 && i >= 0; i--) {
        const [x, z, y] = way[i];
        if (Math.abs(y - p.y) > 3 || !open(x, z)) continue;
        to = { x, z, y };
        break;
      }
    // at a car: to its front doors, one on each side
    if (own && to === goal) {
      const [a] = seen(own, p.x, p.z),
        side = Math.abs(a) > own.hw ? Math.sign(a) : m.sits,
        [x, z] = from(own, side * (own.hw + 0.4), 0.1);
      to = { x, z, y: goal.y };
    }
    const d = Math.hypot(to.x - p.x, to.z - p.z),
      stop = to === goal ? 0.75 : own ? 0.15 : 0.5;
    this.go(m, dt, to, d < stop ? 0 : Math.min(m.ran < BREATH ? FAST : TIRED, 1 + d * 2.2));
    if (d < stop) p.yaw = wrap(p.yaw + clamp(wrap(Math.atan2(goal.x - p.x, goal.z - p.z) - p.yaw), -6 * dt, 6 * dt));
  }
  /** back to his door */
  private walk(m: Man, dt: number) {
    const [x, z] = from(this.car, m.side * (this.car.hw + 0.45), this.P.door[1]),
      p = m.who,
      d = Math.hypot(x - p.x, z - p.z);
    if (d < 0.25) {
      p.hunts = false;
      return void Object.assign(m, { doing: 'in', t: 0 });
    }
    this.go(m, dt, { x, z, y: p.y }, Math.min(HOME, 0.6 + d * 2));
  }
  /** One step on foot, round cars and people and along walls. */
  private go(m: Man, dt: number, to: Goal, top: number) {
    const { W, crowd, traffic } = this.X,
      p = m.who,
      own = this.X.own();
    let dx = to.x - p.x,
      dz = to.z - p.z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const level = traffic.solids().filter(o => Math.abs(o.y - p.y) < 2.5),
      boxes = [...level, ...(own ? [own] : [])].filter(b => Math.abs(b.x - p.x) + Math.abs(b.z - p.z) < 8);
    let clear = true;
    for (const b of boxes) {
      const [a, f] = seen(b, p.x, p.z),
        e = f - b.zc,
        qx = a - clamp(a, -b.hw, b.hw),
        qz = e - clamp(e, -b.hl, b.hl),
        q = Math.hypot(qx, qz);
      if (q > 0.6 || q < 1e-4) continue;
      const s = Math.sin(b.yaw),
        k = Math.cos(b.yaw),
        nx = (qx * k + qz * s) / q,
        nz = (-qx * s + qz * k) / q,
        into = dx * nx + dz * nz;
      if (into > -0.1 || l < q + 0.3) continue;
      clear = false;
      m.round ||= Math.sign(dx * -nz + dz * nx) || 1;
      dx = -nz * m.round + nx * (0.45 - q);
      dz = nx * m.round + nz * (0.45 - q);
    }
    if (clear) m.round = 0;
    const want = Math.atan2(dx, dz),
      off = wrap(want - p.yaw);
    if (top > 0) p.yaw = wrap(p.yaw + clamp(off, -9 * dt, 9 * dt));
    p.v += clamp(top * Math.max(0.15, Math.cos(off)) - p.v, -9 * dt, 6 * dt);
    if (p.v < 0.02) p.v = 0;
    let x = p.x + Math.sin(p.yaw) * p.v * dt,
      z = p.z + Math.cos(p.yaw) * p.v * dt;
    [x, z] = crowd.clear(x, z, R, p.y);
    for (const b of boxes) {
      if (beside(b, x, z) >= R) continue;
      const [a, f] = seen(b, x, z),
        e = f - b.zc;
      const sideways = b.hw - Math.abs(a) < b.hl - Math.abs(e);
      [x, z] = sideways ? from(b, (Math.sign(a) || 1) * (b.hw + R), f) : from(b, a, (Math.sign(e) || 1) * (b.hl + R) + b.zc);
    }
    [x, z] = W.solid(x, z, p.x, p.z, R, undefined, p.y);
    if (!W.here(x, z) || W.field(2, x, z, p.y) > -0.6) [x, z] = [p.x, p.z];
    const went = Math.hypot(x - p.x, z - p.z);
    if (went < p.v * dt * 0.4) p.v = Math.max(went / dt, p.v - 20 * dt);
    p.x = x;
    p.z = z;
    p.y += (W.groundH(x, z, p.y) - p.y) * Math.min(1, dt * 14);
    p.phase = (p.phase + went / stride(p)) % 1;
  }
}
/** metres from a place to the side of a car */
export function beside(b: Box, x: number, z: number) {
  const [a, f] = seen(b, x, z);
  return Math.hypot(Math.max(0, Math.abs(a) - b.hw), Math.max(0, Math.abs(f - b.zc) - b.hl));
}
