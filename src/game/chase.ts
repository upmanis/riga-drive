// A police car that hunts the player: an ordinary car of the traffic whose officer drives it with the physics of the player's own car.
import { Car } from '../car';
import type { Place3 } from '../focus';
import type { Lane } from '../streets';
import type { Traffic, Vehicle } from '../traffic';
import { profile, type Profile } from '../vehicles';
import { unleant } from '../springs';
import type { World } from '../world';
import { Pilot, even, type Mover, type Point } from './pilot';

/** where a way leads: straight at the player, along the way the player took, or through the streets */
/** m: from this far behind it looks for a shorter way than the one the player took, and aims so many seconds ahead of them */
const SHORT = 45,
  AHEAD = 1.5;
/** a way that is shorter than this share of the trail is taken instead */
const CUT = 0.8;
/** out of sight and this far behind, m, for so many seconds: another car takes over from a street nearby, already at this speed, m/s */
const BEHIND = 70,
  SLOW = 3,
  ROLLS = 17;
/** where the player will be if they go on like this */
export const soon = (p: Place3, sec: number): Place3 => ({ x: p.x + p.vx * sec, y: p.y, z: p.z + p.vz * sec, yaw: p.yaw, vx: p.vx, vz: p.vz });
const long = (w: Point[]) => w.reduce((s, q, k) => (k ? s + Math.hypot(q[0] - w[k - 1][0], q[1] - w[k - 1][1]) : 0), 0);
export type Way = 'sight' | 'trail' | 'streets' | 'none';
/** metres around the place where the player was last seen in which it looks for them */
const AROUND = 110;
/** and how fast, m/s */
const LOOKS = 18;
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
/** a lane driven the wrong way counts as this many times as long */
const AGAINST = 2.5;
/** if the way that keeps to the lanes is this many times as long as the straight line, it looks for one that does not */
const DETOUR = 3;
/** somebody came the other way and it had to go back so often: it keeps to the lanes for so many seconds */
const BLOCKED = 2,
  LAWFUL = 25;
/** turning round counts as so many metres */
const TURN = 60;
const turned = (p: number[]) => {
  const q: number[] = [];
  for (let k = p.length - 2; k >= 0; k -= 2) q.push(p[k], p[k + 1]);
  return q;
};
/** a lane as it is driven here: `back` = against its direction */
interface Leg {
  id: string;
  p: number[];
  k: number;
  /** what follows: the lane, and the curve that leads there */
  next: () => { key: string; back: boolean; p: number[] }[];
}
/** The shortest way through the streets that are loaded, as a line from the lane nearest to one place to the lane nearest to another.
 * If the lanes do not lead there, as from a one-way street at the edge of what is loaded, it goes against their direction. */
export function route(W: World, from: Place3, to: Place3, lawful = false): Point[] | null {
  const legal = find(W, from, to, false);
  if (legal && (lawful || legal.all < DETOUR * Math.hypot(to.x - from.x, to.z - from.z) + 80)) return legal.line;
  const wrong = find(W, from, to, true);
  return (legal && wrong && legal.all < wrong.all ? legal : (wrong ?? legal))?.line ?? null;
}
/** How far it is to drive to a place from the start of each lane, and where on it the place is, if it is on it. */
export function distances(W: World, to: Place3) {
  const { lanes } = W.streets,
    into = leading(lanes),
    far = new Map<Lane, number>(),
    at = new Map<Lane, number>(),
    open = new Map<string, number>();
  for (const e of [26, 90].map(m => stops(W, to, m, 0)).find(l => l.length) ?? []) {
    const s = along(lanes.get(e.key)!.p, 0, e.i);
    at.set(lanes.get(e.key)!, s);
    open.set(e.key, s + e.d * 2);
  }
  while (open.size) {
    let key = '',
      d = Infinity;
    for (const [k, v] of open) if (v < d) [key, d] = [k, v];
    open.delete(key);
    far.set(lanes.get(key)!, d);
    for (const n of into.get(key) ?? []) {
      const L = lanes.get(n.key)!,
        all = d + along(n.p) + along(L.p);
      if (!far.has(L) && all < (open.get(n.key) ?? Infinity)) open.set(n.key, all);
    }
  }
  /** from a place on a lane, s metres along it; 1e6: there is no way */
  return (L: Lane, s: number) => (s > (at.get(L) ?? Infinity) ? 1e6 : (far.get(L) ?? 1e6) - s);
}
/** the lanes that lead into each one */
function leading(lanes: Map<string, Lane>) {
  const into = new Map<string, { key: string; p: number[] }[]>();
  for (const [key, L] of lanes)
    for (const n of L.next) {
      const l = into.get(n.to);
      if (l) l.push({ key, p: n.p });
      else into.set(n.to, [{ key, p: n.p }]);
    }
  return into;
}
function find(W: World, from: Place3, to: Place3, wrong: boolean): { line: Point[]; all: number } | null {
  const { lanes } = W.streets,
    near = (p: Place3, turned: number) => [26, 90].map(m => stops(W, p, m, turned)).find(l => l.length) ?? [],
    ends = near(to, 0),
    starts = near(from, wrong ? 0 : 9);
  if (!ends.length || !starts.length) return null;
  /** the lanes that lead into each one */
  const into = wrong ? leading(lanes) : new Map<string, { key: string; p: number[] }[]>();
  const legs = new Map<string, Leg>(),
    leg = (key: string, back: boolean) => {
      const id = back ? `${key}<` : key;
      let l = legs.get(id);
      if (l) return l;
      const L = lanes.get(key)!;
      l = back
        ? { id, p: turned(L.p), k: AGAINST, next: () => (into.get(key) ?? []).map(n => ({ key: n.key, back, p: turned(n.p) })) }
        : { id, p: L.p, k: 1, next: () => L.next.filter(n => lanes.has(n.to)).map(n => ({ key: n.to, back, p: n.p })) };
      legs.set(id, l);
      return l;
    };
  const goals = new Map(ends.map(e => [e.key, e]));
  if (wrong) for (const e of ends) goals.set(`${e.key}<`, { ...e, i: lanes.get(e.key)!.p.length - 2 - e.i });
  /** the lane before, and the curve that leads on from it; null: it begins here */
  type Via = { id: string; p: number[] } | null;
  const done = new Map<string, { c: number; via: Via; i: number }>(),
    open = new Set<string>();
  let best = 1e9,
    goal: { id: string; via: Via; i: number } | null = null;
  /** Drives into a lane at corner i, having come c metres. */
  const enter = (l: Leg, i: number, c: number, via: Via) => {
    const e = goals.get(l.id);
    if (e && e.i >= i) {
      const all = c + along(l.p, i, e.i) * l.k + e.d * 2;
      if (all < best) [best, goal] = [all, { id: l.id, via, i }];
    }
    const all = c + along(l.p, i) * l.k;
    if (all >= (done.get(l.id)?.c ?? 1e9)) return;
    done.set(l.id, { c: all, via, i });
    open.add(l.id);
  };
  for (const s of starts) {
    const { p } = lanes.get(s.key)!,
      n = Math.min(s.i, p.length - 4),
      facing = Math.cos(Math.atan2(p[n + 2] - p[n], p[n + 3] - p[n + 1]) - from.yaw);
    enter(leg(s.key, false), s.i, s.d * 2 + (wrong ? (TURN * (1 - facing)) / 2 : 0), null);
    if (wrong) enter(leg(s.key, true), p.length - 2 - s.i, s.d * 2 + (TURN * (1 + facing)) / 2, null);
  }
  while (open.size) {
    let id = '',
      c = 1e9;
    for (const k of open) if (done.get(k)!.c < c) [id, c] = [k, done.get(k)!.c];
    open.delete(id);
    if (c > best) break;
    const l = legs.get(id)!;
    for (const n of l.next()) enter(leg(n.key, n.back), 0, c + along(n.p) * l.k, { id, p: n.p });
  }
  if (!goal) return null;
  const { id, via, i } = goal as { id: string; via: Via; i: number },
    parts = [legs.get(id)!.p.slice(i, goals.get(id)!.i + 2)];
  for (let v = via, n = 0; v && n < 300; n++) {
    const d = done.get(v.id)!;
    parts.unshift(legs.get(v.id)!.p.slice(d.i), v.p);
    v = d.via;
  }
  const flat = parts.flat();
  return { line: Array.from({ length: flat.length / 2 }, (_, k) => [flat[2 * k], flat[2 * k + 1]] as Point), all: best };
}

export class Chase {
  /** the police car, null while nobody is after the player */
  unit: Vehicle | null = null;
  way: Way = 'none';
  /** The police know where the player is. If not, it drives to the place where they were last seen and looks around there. */
  knows = true;
  /** it stands: its officers are out, or about to get out */
  halt = false;
  /** seconds ahead of the player at which it tries to get in their way; 0: it comes from behind */
  lead = 0;
  /** seconds it has been standing */
  stood = 0;
  /** where it believes the player to be, or looks for them now */
  private guess: Place3 | null = null;
  private looking = false;
  /** seconds it has been far behind */
  private late = 0;
  /** how often it had been blocked when it last thought about that, and until when it keeps to the lanes */
  private jams = 0;
  private lawful = 0;
  /** how often it had to be put on another street */
  rescues = 0;
  readonly car: Car;
  readonly pilot: Pilot;
  /** where the player has been, and at what height */
  trail: [number, number, number][] = [];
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
  /** Sends a police car after the player, this one or any. False: there is none on the streets now. */
  start(c = this.traffic.out.find(o => o.spec.id === 'superb' && !o.driverless && !o.held && !o.pilot)) {
    if (this.on || !c) return this.on;
    this.unit = c;
    this.trail = [];
    this.wait = this.late = this.since = this.tried = this.idle = this.age = this.stood = 0;
    this.knows = true;
    this.jams = this.pilot.jams;
    this.lawful = 0;
    this.halt = this.looking = false;
    this.guess = null;
    this.board(c);
    c.pilot = { step: dt => this.drive(dt) };
    c.flies = this.car;
    return true;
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
    const { unit: c, car, pilot } = this,
      p = this.target();
    if (!c) return;
    // whatever has pushed the car of the traffic has pushed this one
    Object.assign(car, { x: c.x, z: c.z, vx: c.vx, vz: c.vz, w: c.w, wet: this.me.wet });
    if (this.knows) this.remember(p);
    this.stood = Math.abs(c.v) < 0.8 ? this.stood + dt : 0;
    this.since += dt;
    if ((this.wait -= dt) <= 0) {
      this.wait += 0.2;
      this.late = this.far > BEHIND ? this.late + 0.2 : 0;
      this.idle = Math.abs(c.v) < 1 && this.far > 12 && !this.halt && !c.held ? this.idle + 0.2 : 0;
      if (this.idle > 1) this.makeWay(c);
      const lost =
        this.far > LOST ||
        (this.late > SLOW && this.hidden(p)) ||
        !this.W.here(c.x, c.z) ||
        (this.idle > 4 && this.hidden(p));
      if (this.knows && !this.halt && lost && this.move()) return;
      const behind = Math.min(1, Math.max(0, (this.far - 20) / 80));
      this.power = this.eager + CATCH * behind;
      this.kind.grip = profile('superb').grip.map(g => g * (1 + 0.2 * behind)) as Profile['grip'];
      this.plan(p);
    }
    if (!this.W.here(c.x, c.z)) return; // the ground under it is gone: it waits for another place
    const v = Math.hypot(p.vx, p.vz),
      most = this.way === 'sight' ? Math.max(0, v + Math.min(15, (this.far - 7) * 0.8)) : this.way === 'none' ? 0 : this.knows ? 60 : LOOKS,
      i = pilot.step(dt, c.held || this.halt ? 0 : most);
    // on a wall or a roof there is nothing to wait for: it gets off
    const off = car.above.perched && !c.held && Math.hypot(car.vx, car.vz) < 3;
    car.step(dt, off ? { throttle: 1, brake: 0, steer: 0, hand: false } : i);
    car.hits.length = 0;
    const v0 = c.v;
    Object.assign(c, { x: car.x, y: car.y, z: car.z, yaw: car.yaw, pitch: car.pitch, roll: car.roll, leans: unleant(car) });
    Object.assign(c, { vx: car.vx, vz: car.vz, w: car.w, v: car.speed, steer: car.steer, spin: car.spin, lag: car.spinR - car.spin });
    c.acc += ((c.v - v0) / dt - c.acc) * Math.min(1, dt * 7);
    c.brake = car.braking;
    c.blink = c.loose = 0;
  }
  /** Whoever stands with the nose at a police car that cannot get on drives back a little. */
  private makeWay(c: Vehicle) {
    for (const o of this.traffic.out) {
      const dx = c.x - o.x,
        dz = c.z - o.z,
        d = Math.hypot(dx, dz);
      if (o === c || o.pilot || o.driverless || o.spec.cycle || o.back > 0 || d > 7 || Math.abs(o.y - c.y) > 2.5) continue;
      if (dx * Math.sin(o.yaw) + dz * Math.cos(o.yaw) > d * 0.4) o.back = 1.8;
    }
  }
  /** Out of touch: it goes on from a street the player cannot see. */
  move() {
    const c = this.on && this.unit;
    if (!c || this.since - this.tried < 0.5) return false;
    this.tried = this.since;
    if (!this.traffic.place(c, false, distances(this.W, soon(this.traffic.focus, 1)))) return false;
    this.rescues++;
    this.idle = this.late = 0;
    // it has been on its way for a while
    c.vx = Math.sin(c.yaw) * ROLLS;
    c.vz = Math.cos(c.yaw) * ROLLS;
    this.board(c);
    this.plan(this.traffic.focus);
    return true;
  }
  /** Where the player is, or where it goes to look for them. */
  private target(): Place3 {
    const p = this.traffic.focus;
    if (this.knows || !this.guess) {
      this.looking = false;
      return (this.guess = soon(p, this.knows ? 0 : 3));
    }
    const { guess: g, car } = this;
    g.vx = g.vz = 0;
    if (Math.hypot(g.x - car.x, g.z - car.z) > 14 && this.way !== 'none') return g;
    // nobody here: on to another street nearby
    const [x, z] = this.looking ? [this.from[0], this.from[1]] : (this.from = [g.x, g.z]),
      { all } = this.W.streets;
    for (let n = 0; n < 12; n++) {
      const l = all[Math.floor(Math.random() * all.length)]?.p;
      if (!l || Math.hypot(l[0] - x, l[1] - z) > AROUND || Math.hypot(l[0] - car.x, l[1] - car.z) < 25) continue;
      this.looking = true;
      this.age = 0;
      return (this.guess = { ...g, x: l[0], z: l[1], y: this.W.land(l[0], l[1]) });
    }
    return g;
  }
  private from: Point = [0, 0];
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
    if (this.knows && this.sees(p)) {
      const t = Math.min(0.8, this.far / 40);
      this.way = 'sight';
      return this.pilot.follow(even([me, [p.x + p.vx * t, p.z + p.vz * t], [p.x + p.vx * (t + 1), p.z + p.vz * (t + 1)]]));
    }
    // the latest place on the player's way that is close by: rounds that the player has turned are left out
    const behind = this.knows && this.far > SHORT,
      again = this.age <= 0;
    if (behind && !again && this.way === 'streets') return;
    let i = this.looking ? -1 : trail.length - 1;
    while (i >= 0 && !this.joins(trail[i])) i--;
    const after = i < 0 ? null : [...trail.slice(Math.max(0, i - 3)).map(([x, z]): Point => [x, z]), [p.x, p.z] as Point];
    if (after && !(behind && again)) {
      this.way = 'trail';
      return this.pilot.follow(even(after));
    }
    if (this.way === 'streets' && !again) return;
    this.age = 0.6 + Math.random() * 0.4;
    if (this.pilot.jams >= this.jams + BLOCKED) [this.jams, this.lawful] = [this.pilot.jams, this.since + LAWFUL];
    const lawful = this.since < this.lawful;
    // to where the player will be, and not all the way round after them if there is a shorter one
    const line = (behind && route(W, car, soon(p, Math.min(AHEAD, this.far / 50) + this.lead), lawful)) || route(W, car, p, lawful);
    if (after && (!line || long(after) * CUT < long(line))) {
      this.way = 'trail';
      return this.pilot.follow(even(after));
    }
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
