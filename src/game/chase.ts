// A police car that hunts the player: an ordinary car of the traffic whose officer drives it with the physics of the player's own car.
import { Car } from '../car';
import type { Place3 } from '../focus';
import type { Traffic, Vehicle } from '../traffic';
import { profile, type Profile } from '../vehicles';
import { unleant } from '../springs';
import type { World } from '../world';
import { Pilot, even, type Mover, type Point } from './pilot';

/** where a way leads: straight at the player, along the way the player took, or through the streets */
export type Way = 'sight' | 'trail' | 'streets' | 'none';
/** metres between two places remembered of the player's way, and how many are kept */
const STEP = 2,
  KEPT = 400;
/** metres at which it drives straight at the player, if nothing is between them */
const SIGHT = 55;
/** metres at which it has lost touch: it goes on from a street nearer to the player */
const LOST = 230;
/** Engine against the real one when it is close, and what is added when it is 100 m behind; tyres get a fifth of that. So it comes back, but does not pass. */
export const EAGER = 1.1;
const CATCH = 0.9;

/** a place on a lane: which corner of it, and how badly it suits */
interface Stop {
  key: string;
  i: number;
  d: number;
}
/** metres along a lane between two of its corners */
const along = (p: number[], from = 0, to = p.length - 2) => {
  let s = 0;
  for (let k = from; k < to; k += 2) s += Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]);
  return s;
};
/** share of the grip its driver uses in bends */
const DARES = 0.86;
/** The lanes nearest to a place and on its level, at most six. turned: metres that a lane the other way counts as further. */
function stops(W: World, p: Place3, reach: number, turned: number) {
  const list: Stop[] = [];
  for (const [key, L] of W.streets.lanes) {
    let i = -1,
      d = reach;
    for (let k = 0; k + 1 < L.p.length; k += 2) {
      const q = Math.hypot(L.p[k] - p.x, L.p[k + 1] - p.z);
      if (q >= d) continue;
      const n = Math.min(k, L.p.length - 4),
        a = Math.atan2(L.p[n + 2] - L.p[n], L.p[n + 3] - L.p[n + 1]),
        e = q + turned * (1 - Math.cos(a - p.yaw));
      if (e < d && Math.abs(W.land(L.p[k], L.p[k + 1], L.under ? -1e9 : undefined) - p.y) < 2.5) [i, d] = [k, e];
    }
    if (i >= 0) list.push({ key, i, d });
  }
  return list.sort((a, b) => a.d - b.d).slice(0, 6);
}
/** The shortest way through the streets that are loaded, as a line from the lane nearest to one place to the lane nearest to another. */
export function route(W: World, from: Place3, to: Place3): Point[] | null {
  const { lanes } = W.streets,
    near = (p: Place3, turned: number) => [26, 90].map(m => stops(W, p, m, turned)).find(l => l.length) ?? [],
    ends = new Map(near(to, 0).map(e => [e.key, e])),
    starts = near(from, 9);
  if (!ends.size || !starts.length) return null;
  /** the lane before, and the curve that leads on from it; null: it begins here */
  type Via = { key: string; p: number[] } | null;
  const done = new Map<string, { c: number; via: Via; i: number }>(),
    open = new Set<string>();
  let best = 1e9,
    goal: { key: string; via: Via; i: number } | null = null;
  /** Drives into a lane at corner i, having come c metres. */
  const enter = (key: string, i: number, c: number, via: Via) => {
    const { p } = lanes.get(key)!,
      e = ends.get(key);
    if (e && e.i >= i) {
      const all = c + along(p, i, e.i) + e.d * 2;
      if (all < best) [best, goal] = [all, { key, via, i }];
    }
    const all = c + along(p, i);
    if (all >= (done.get(key)?.c ?? 1e9)) return;
    done.set(key, { c: all, via, i });
    open.add(key);
  };
  for (const s of starts) enter(s.key, s.i, s.d * 2, null);
  while (open.size) {
    let key = '',
      c = 1e9;
    for (const k of open) if (done.get(k)!.c < c) [key, c] = [k, done.get(k)!.c];
    open.delete(key);
    if (c > best) break;
    for (const n of lanes.get(key)!.next) if (lanes.has(n.to)) enter(n.to, 0, c + along(n.p), { key, p: n.p });
  }
  if (!goal) return null;
  const { key, via, i } = goal as { key: string; via: Via; i: number },
    parts = [lanes.get(key)!.p.slice(i, ends.get(key)!.i + 2)];
  for (let v = via, n = 0; v && n < 300; n++) {
    const d = done.get(v.key)!;
    parts.unshift(lanes.get(v.key)!.p.slice(d.i), v.p);
    v = d.via;
  }
  const flat = parts.flat();
  return Array.from({ length: flat.length / 2 }, (_, k) => [flat[2 * k], flat[2 * k + 1]] as Point);
}

export class Chase {
  /** the police car, null while nobody is after the player */
  unit: Vehicle | null = null;
  way: Way = 'none';
  /** how often it had to be put on another street */
  rescues = 0;
  readonly car: Car;
  readonly pilot: Pilot;
  /** where the player has been, and at what height */
  private trail: [number, number, number][] = [];
  private wait = 0;
  private since = 0;
  private tried = 0;
  /** seconds it has not got anywhere */
  private idle = 0;
  /** seconds until the way through the streets is looked for again */
  private age = 0;

  constructor(
    private W: World,
    private traffic: Traffic,
    /** the player's car, which knows how wet the streets are */
    private me: Car,
    private eager = EAGER,
  ) {
    this.car = new Car(W);
    this.car.above.others = () => traffic.roofs(this.car);
    this.pilot = new Pilot(this.car, W, () => this.movers(), DARES);
    this.kind = { ...profile('superb'), torque: rpm => profile('superb').torque(rpm) * this.power };
  }
  private kind: Profile;
  private power = 1;
  /** Sends the police car of the traffic after the player. False: there is none on the streets now. */
  start() {
    const c = this.traffic.out.find(o => o.spec.id === 'superb' && !o.driverless && !o.held);
    if (this.on || !c) return this.on;
    this.unit = c;
    this.trail = [];
    this.wait = this.since = this.tried = this.idle = this.age = 0;
    this.board(c);
    c.pilot = { step: dt => this.drive(dt) };
    c.flies = this.car;
    return true;
  }
  /** With every step: while it is wanted, a police car comes as soon as there is one, and another one if the player takes it. */
  keep(wanted: boolean) {
    if (this.on === wanted) return;
    if (wanted) this.start();
    else if (!this.car.above.aloft) this.stop(); // the traffic cannot fly: it lands first
  }
  /** Is somebody after the player? Not any more once the player has taken the car. */
  get on() {
    if (this.unit && !this.unit.pilot) {
      this.unit = null;
      this.way = 'none';
    }
    return !!this.unit;
  }
  /** It gives up and goes on as part of the traffic. */
  stop() {
    const c = this.on && this.unit;
    if (!c) return;
    this.unit = null;
    this.way = 'none';
    c.pilot = c.flies = null;
    c.loose = 0.1; // it stops, and finds the nearest lane
  }
  /** metres to the player */
  get far() {
    const p = this.traffic.focus,
      c = this.on && this.unit;
    return c ? Math.hypot(p.x - c.x, p.z - c.z) : Infinity;
  }
  private board(c: Vehicle) {
    const { car } = this,
      { vx, vz } = c;
    car.take(this.kind, null, c.x, c.z, c.yaw, c.y);
    car.vx = vx;
    car.vz = vz;
    this.pilot.clear();
    c.wait = false; // or those behind it would wait as at a red light
    c.after = null;
    c.back = c.yield = c.push = c.still = c.dodge = c.dodgeTo = 0;
  }
  /** One step of the physics, called by the traffic in place of its own. */
  private drive(dt: number) {
    const { unit: c, car, pilot, traffic } = this,
      p = traffic.focus;
    if (!c) return;
    // whatever has pushed the car of the traffic has pushed this one
    Object.assign(car, { x: c.x, z: c.z, vx: c.vx, vz: c.vz, w: c.w, wet: this.me.wet });
    this.remember(p);
    this.since += dt;
    if ((this.wait -= dt) <= 0) {
      this.wait += 0.2;
      this.idle = Math.abs(c.v) < 1 && this.far > 12 ? this.idle + 0.2 : 0;
      if ((this.far > LOST || !this.W.here(c.x, c.z) || (this.idle > 4 && this.hidden(p))) && this.move(c)) return;
      const behind = Math.min(1, Math.max(0, (this.far - 20) / 80));
      this.power = this.eager + CATCH * behind;
      this.kind.grip = profile('superb').grip.map(g => g * (1 + 0.2 * behind)) as Profile['grip'];
      this.plan(p);
    }
    if (!this.W.here(c.x, c.z)) return; // the ground under it is gone: it waits for another place
    const v = Math.hypot(p.vx, p.vz),
      most = this.way === 'sight' ? Math.max(0, v + Math.min(15, (this.far - 7) * 0.8)) : this.way === 'none' || c.held ? 0 : 60,
      i = pilot.step(dt, most);
    // on a wall or a roof there is nothing to wait for: it gets off
    const off = car.above.perched && Math.hypot(car.vx, car.vz) < 3;
    car.step(dt, off ? { throttle: 1, brake: 0, steer: 0, hand: false } : i);
    car.hits.length = 0;
    const v0 = c.v;
    Object.assign(c, { x: car.x, y: car.y, z: car.z, yaw: car.yaw, pitch: car.pitch, roll: car.roll, leans: unleant(car) });
    Object.assign(c, { vx: car.vx, vz: car.vz, w: car.w, v: car.speed, steer: car.steer, spin: car.spin, lag: car.spinR - car.spin });
    c.acc += ((c.v - v0) / dt - c.acc) * Math.min(1, dt * 7);
    c.brake = car.braking;
    c.blink = c.loose = 0;
  }
  /** Out of touch: it goes on from a street the player cannot see. */
  private move(c: Vehicle) {
    if (this.since - this.tried < 0.5) return false;
    this.tried = this.since;
    if (!this.traffic.place(c)) return false;
    this.rescues++;
    this.idle = 0;
    this.board(c);
    this.plan(this.traffic.focus);
    return true;
  }
  /** The player cannot see it: a wall is between them, or it is far off. */
  private hidden(p: Place3) {
    return this.far > 90 || !this.open(p.x, p.z);
  }
  private remember(p: Place3) {
    const l = this.trail.at(-1);
    if (l && Math.hypot(p.x - l[0], p.z - l[1]) < STEP) return;
    if (l && Math.hypot(p.x - l[0], p.z - l[1]) > 25) this.trail = []; // the player has jumped to another place
    this.trail.push([p.x, p.z, p.y]);
    if (this.trail.length > KEPT) this.trail.shift();
  }
  private plan(p: Place3) {
    const { car, trail, W } = this,
      me: Point = [car.x, car.z];
    this.age -= 0.2;
    if (this.sees(p)) {
      const t = Math.min(0.8, this.far / 40);
      this.way = 'sight';
      return this.pilot.follow(even([me, [p.x + p.vx * t, p.z + p.vz * t], [p.x + p.vx * (t + 1), p.z + p.vz * (t + 1)]]));
    }
    // the latest place on the player's way that is close by: rounds that the player has turned are left out
    let i = trail.length - 1;
    while (i >= 0 && !this.joins(trail[i])) i--;
    if (i >= 0) {
      this.way = 'trail';
      return this.pilot.follow(even([...trail.slice(Math.max(0, i - 3)).map(([x, z]): Point => [x, z]), [p.x, p.z]]));
    }
    if (this.way === 'streets' && this.age > 0) return;
    this.age = 0.6;
    const line = route(W, car, p);
    this.way = line ? 'streets' : 'none';
    this.pilot.follow(even(line ?? []));
  }
  /** a place on the player's way from which this car can follow it */
  private joins([x, z, y]: [number, number, number]) {
    const { car } = this;
    return Math.hypot(x - car.x, z - car.z) < 9 && Math.abs(y - car.y) < 2.5 && this.open(x, z);
  }
  /** nothing solid between the car and a place */
  private open(x: number, z: number) {
    const { car, W } = this,
      dx = x - car.x,
      dz = z - car.z,
      l = Math.hypot(dx, dz);
    return l < 1 || W.ray(car.x, car.z, dx / l, dz / l, l, car.y) >= l - 0.1;
  }
  /** The player is near, on the same level, and a car fits through between them. */
  private sees(p: Place3) {
    const { car, W, far } = this;
    if (far > SIGHT || Math.abs(p.y - car.y) > 2.5) return false;
    const ux = (p.x - car.x) / (far || 1),
      uz = (p.z - car.z) / (far || 1);
    for (const s of [-1, 1]) if (far > 3 && W.ray(car.x + uz * s, car.z - ux * s, ux, uz, far, car.y) < far - 1.5) return false;
    // a tree or a post in between also counts: it would drive against it again and again
    for (let d = 3; d < far - 3; d += 1.5) if (this.pilot.wall(car.x + ux * d, car.z + uz * d)) return false;
    return true;
  }
  /** everybody it goes around, all but the player */
  private movers(): Mover[] {
    const { traffic, unit } = this,
      cars = traffic.solids().filter(o => o !== unit),
      folk = traffic.folk.slice(1).filter(p => p.here && !p.aboard);
    return [
      ...cars.map(o => ({
        x: o.x + Math.sin(o.yaw) * o.zc,
        y: o.y,
        z: o.z + Math.cos(o.yaw) * o.zc,
        vx: o.vx,
        vz: o.vz,
        r: o.hw,
        long: o.hl,
        yaw: o.yaw,
      })),
      ...folk.map(p => ({ x: p.x, y: p.y, z: p.z, vx: Math.sin(p.yaw) * p.v, vz: Math.cos(p.yaw) * p.v, r: 0.35 })),
    ];
  }
}
