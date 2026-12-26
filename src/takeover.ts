import type { Person, Crowd } from './crowd'; import type { Vehicle, Traffic, Door } from './traffic'; import { from, seen, type Walker } from './walker'; import { profile, type Profile } from './vehicles'; import { clamp, mix } from './math';
import { Mate, seatX, type Crew } from './crew';
import { alighting, boarding, reaching, type Doorway } from './boarding';
import { seatedIn, wearIn } from './atwheel';
import { rowOf, type Row } from './cycle/rider';
/** seconds each part takes */
const OPEN = .5, REACH = .35, PULL = .7, TURN = .22, IN = .6, OUT = .6, SHUT = .34, LATE = 5 /* gives up when the door is not reached by then */, WIDE = [1.1, .95, .8, .65] /* how far a door opens, radians: as far as there is room */;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), soft = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** a car whose doors have no model of their own: everything goes as if it had */ export const NONE: Door = { hinge: [.82, .85], length: 1.05, handle: .8 };
/** where somebody stands to open or shut a door: beyond its end, so that it swings past them; from the car, to its side and in front */
const spot = (c: Vehicle, D: Door, side: number): [number, number] => [side * (c.hw + .45), D.hinge[1] - D.length - .12];
/** How far the door on this side can open, in radians; 0 if there is no room to stand beside it. */
export function room(c: Vehicle, side: number, walker: Walker, D = NONE) {
  const ok = (a: number, b: number) => walker.free(...from(c, a, b), c); if (!ok(...spot(c, D, side)) || !ok(side * (c.hw + .5), profile(c.spec.id).door[1])) return 0;
  return WIDE.find(a => ok(side * (D.hinge[0] + Math.sin(a) * (D.length - .2)), D.hinge[1] - Math.cos(a) * (D.length - .2))) ?? 0;
}
/** Getting into a car, or out of it, by one of its front doors. If somebody sits at the wheel, they are pulled out first. */
export class Takeover {
  private part: 'go' | 'open' | 'reach' | 'pull' | 'turn' | 'in' | 'close' | 'unlock' | 'out' | 'aside' | 'shut' = 'go'; private t = 0; private late = 0; private way: [number, number][] = []; private driver: Person | null = null; /** in a police car there are two */ private mate: Mate | null = null; /** they were seen in the car before */ private seated = false; private P: Profile; private D: Door; private at: [number, number, number] = [0, 0, 0]; /** across the other seat it takes longer */ private far: number;
  /** done: in the car, or standing beside it; or given up */ over: '' | 'in' | 'out' | 'no' = '';
  /** the side whose door could not be reached */ stuck = 0;
  /** side: 1 = by the driver's door on the left, -1 = by the other; wide: how far it opens */
  constructor(readonly car: Vehicle, private side: number, private wide: number, out: boolean, private walker: Walker, private crowd: Crowd, private traffic: Traffic, private sound: (what: 'door' | 'open') => void, private crew: Crew) {
    this.P = profile(car.spec.id); this.D = traffic.doors[car.spec.id] ?? NONE; this.far = side > 0 ? 1 : 1.4; car.held = true; if (out) { walker.put(...from(car, ...this.seat), car.yaw); this.pose('sit', 0); this.sits(); this.next('unlock'); this.sound('open'); return; }
    const [a, b] = seen(car, walker.x, walker.z), [x, z] = this.spot, gap = Math.abs(x); // round the car, by the shorter end, if the player stands on the wrong side
    if (a * side < car.hw * .6) { const ends = [car.zc + car.hl + .5, car.zc - car.hl - .5], end = ends[+(Math.abs(b - ends[0]) + Math.abs(z - ends[0]) > Math.abs(b - ends[1]) + Math.abs(z - ends[1]))]; if (Math.abs(b - car.zc) < car.hl) this.way.push([Math.sign(a || -side) * gap, end]); this.way.push([x, end]); } this.way.push([x, z]);
  }
  private get facing() { return this.car.yaw - this.side * Math.PI / 2; } private get seat(): [number, number] { return [seatX(this.P), this.P.door[1]]; } private get spot() { return spot(this.car, this.D, this.side); }
  private beside(gap: number, back = 0): [number, number] { return [this.side * (this.car.hw + gap), this.P.door[1] - back]; }
  private pose(kind: NonNullable<Person['act']>['kind'], t: number, p = this.crowd.me) { p.act = { kind, t: clamp(t, 0, 1), seat: this.P.door[2] }; }
  /** getting in or out by the door next to the wheel, see boarding.ts */ private move: ((t: number) => Row) | null = null;
  private get doorway(): Doorway { return { P: this.P, D: this.D, hw: this.car.hw }; }
  /** a pose seen from the car */
  private wear(row: Row) {
    const c = this.car, me = this.crowd.me;
    const { x, y, z, yaw } = c;
    this.walker.put(me.x, me.z, me.yaw);
    wearIn(me, row, { x, y, z, yaw });
  }
  private boards(t: number) {
    const { x, y, z, yaw } = this.car;
    const me = this.crowd.me;
    this.move ??= boarding(me, this.doorway, rowOf(me, { x, y, z, yaw }), this.swung);
    this.wear(this.move(clamp(t, 0, 1)));
  }
  private alights(t: number) {
    this.move ??= alighting(this.crowd.me, this.doorway, this.swung, true, true);
    this.wear(this.move(clamp(t, 0, 1)));
  }
  private sits() {
    if (this.side > 0) this.wear(seatedIn(this.crowd.me, this.P, 1));
  }
  /** Sitting, with a hand on the door: how far the hand has come and how far they lean out for it, and the same on the way back. */
  private reaches(hand: number, leans: number, back: number, up: number) {
    if (this.side > 0) this.wear(reaching(this.crowd.me, this.doorway, this.swung, Math.min(hand, back), Math.min(leans, up)));
    else this.pose('sit', 0);
  }
  /** a hand on the handle, wherever the door is */
  private grip(t: number) { const D = this.D, a = this.swung, r = D.length - .14, [x, z] = from(this.car, this.side * (D.hinge[0] + Math.sin(a) * r + .03 * Math.cos(a)), D.hinge[1] - Math.cos(a) * r + .03 * Math.sin(a)); this.pose('open', t); this.crowd.me.act!.grab = [x, this.car.y + D.handle, z]; }
  private get swung() { return this.car.open[+(this.side < 0)]; } private swing(t: number) { this.car.open[+(this.side < 0)] = this.wide * soft(t); }
  private root(a: [number, number], b: [number, number], ya: number, yb: number, t: number) { const k = soft(t); this.walker.put(...from(this.car, mix(a[0], b[0], k), mix(a[1], b[1], k)), wrap(ya + wrap(yb - ya) * k)); }
  private next(p: Takeover['part']) { this.part = p; this.t = 0; const w = this.walker; this.at = [...seen(this.car, w.x, w.z), w.yaw]; }
  /** walks there; true on arrival */
  private walk(dt: number, [a, b]: [number, number], near: number, run: boolean, top: number) { const w = this.walker, [x, z] = from(this.car, a, b), dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz); if (d < near) return true; w.step(dt, dx / Math.max(d, .4), dz / Math.max(d, .4), run, top); return false; }
  /** Stops halfway: the player stands where they are, and the door falls shut (Traffic.step). */
  cancel() { this.over = 'no'; this.car.held = false; this.crowd.me.act = null; const d = this.driver, m = this.mate;
    if (!d) return m?.rush();
    if (this.part === 'pull') {
      this.traffic.empty(this.car);
      this.letGo(d);
      return m?.rush();
    } // or not touched yet: they drive on
    this.driver = null;
    if (this.seated) return this.crew.give(this.car, !m ? [d] : this.side > 0 ? [d, m.who] : [m.who, d]);
    d.act = null;
    d.here = false;
  }
  /** Who sits in the car: in a police car two, and the one on this side is pulled out. */
  private meet() {
    const c = this.car, pair = this.crew.take(c);
    if (pair) {
      if (this.side < 0) pair.reverse();
      this.driver = pair[0];
      this.seated = true;
      if (pair[1]) this.mate = new Mate(pair[1], c, -this.side, this.crowd, this.walker, this.traffic, this.sound);
      return;
    }
    this.driver = this.crowd.driver();
    this.crowd.appear(this.driver, ...from(c, ...this.seat), c.yaw, c.y);
    this.pose('sit', 0, this.driver);
  }
  /** straight out to the side, and away from a door that is not wide open */
  private letGo(d: Person) { this.driver = null; d.act = null; const s = Math.sin(this.car.yaw), k = Math.cos(this.car.yaw), a = this.side * 1.9, f = this.wide > 1 ? 0 : -.5; this.crowd.release(d, a * k + f * s, -a * s + f * k); }
  step(dt: number) {
    if (this.over) return; const c = this.car, w = this.walker, start: [number, number] = [this.at[0], this.at[1]], me = this.crowd.me; this.t += dt;
    const m = this.mate;
    if (m && (this.part === 'pull' && !m.blocked || !this.driver)) m.step(dt);
    switch (this.part) {
      case 'go': { if ((this.late += dt) > LATE) { this.stuck = this.side; return this.cancel(); } const last = this.way.length === 1, [x, z] = from(c, ...this.way[0]), d = Math.hypot(x - w.x, z - w.z); if (!this.walk(dt, this.way[0], last ? .12 : .35, true, d > 1.2 || !last ? 3.2 : 1.8)) return; if (!last) { this.way.shift(); return; }
        if (Math.abs(wrap(this.facing - w.yaw)) > .5) { w.step(dt, Math.sin(this.facing) * .06, Math.cos(this.facing) * .06, false); return; } if (!c.driverless) this.meet(); this.next('open'); this.grip(0); this.sound('open'); return; }
      case 'open': { const t = this.t / OPEN; this.root(start, [this.spot[0] + this.side * .1, this.spot[1] - .04], this.at[2], this.facing, t); this.swing((t - .28) / .72); this.grip(t); if (t >= 1) { if (this.driver) this.next('reach'); else { this.next('turn'); this.t = TURN; } } return; }
      case 'reach': { const t = this.t / REACH; this.root(start, this.beside(.42, .12), this.at[2], this.facing, t); this.pose('reach', t); if (t >= 1) this.next('pull'); return; }
      case 'pull': { const t = this.t / PULL / (m ? 1 : this.far), d = this.driver!, k = soft(t), s = m ? [this.side * this.seat[0], this.seat[1]] : this.seat, [x, z] = from(c, mix(s[0], this.side * (c.hw + .62), k), s[1] + .1 * k); this.root(start, this.beside(1.15, .8), this.at[2], this.facing + this.side * .25, t); this.pose('pull', t); d.x = x; d.z = z; d.y = c.y; d.aboard = false; d.yaw = wrap(c.yaw + this.side * Math.PI / 2 * soft(t * 1.4)); this.pose('pulled', t, d); if (t >= 1) { this.traffic.empty(c); this.letGo(d); me.act = null; this.next('turn'); } return; }
      case 'turn': { me.act = null; if (this.t < TURN) return; if (m?.blocked && !m.out) { this.t = TURN; return; } if (this.walk(dt, this.beside(.45), .14, false, 2.2) || this.t > 1.6) this.next('in'); return; }
      case 'in': { const t = this.t / IN / this.far; if (this.side > 0) this.boards(t); else { this.root(start, this.seat, this.at[2], c.yaw, t); this.pose('in', t); } if (t >= 1) this.next('close'); return; }
      case 'close': { const t = this.t / SHUT; this.swing(1 - t); this.reaches(t / .45, t / .3, (1 - t) / .4, (1 - t) / .3); if (t >= 1 && (!m || m.done)) { c.open = [0, 0]; me.act = null; c.held = false; this.sound('door'); this.over = 'in'; } return; }
      case 'unlock': { const t = this.t / SHUT; this.swing(t); this.reaches(t / .5, t / .4, 1, (1 - t) / .4); if (t >= 1) this.next('out'); return; }
      case 'out': { const t = this.t / OUT / this.far; if (this.side > 0) this.alights(t); else { this.root(this.seat, this.beside(.45), c.yaw, this.facing + Math.PI, t); this.pose('out', t); } if (t >= 1) { me.act = null; this.next('aside'); } return; }
      case 'aside': { if (this.walk(dt, this.spot, .14, false, 2) || this.t > 1.4) this.next('shut'); return; }
      case 'shut': { const t = this.t / (SHUT + .12); this.root(start, this.spot, this.at[2], this.facing, t * 1.6); this.swing(1 - (t - .2) / .8); this.grip(t); if (t >= 1) { c.open = [0, 0]; me.act = null; c.held = false; this.sound('door'); this.over = 'out'; } }
    }
  }
}
