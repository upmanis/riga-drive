import type { Person, Crowd } from './crowd'; import type { Vehicle, Traffic } from './traffic'; import { from, seen, type Walker } from './walker'; import { profile, type Profile } from './vehicles'; import { clamp, mix } from './math';
/** seconds each part takes */
const REACH = .4, PULL = .7, TURN = .22, IN = .6, OUT = .6, LATE = 5 /* gives up when the door is not reached by then */;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), soft = (t: number) => t * t * (3 - 2 * t);
/** Getting into a car, or out of it. If somebody sits at the wheel, they are pulled out first. */
export class Takeover {
  private part: 'go' | 'reach' | 'pull' | 'turn' | 'in' | 'out' = 'go'; private t = 0; private late = 0; private way: [number, number][] = []; private driver: Person | null = null; private P: Profile; private at: [number, number, number] = [0, 0, 0];
  /** done: in the car, or standing beside it; or given up */ over: '' | 'in' | 'out' | 'no' = '';
  /** side: 1 = by the driver's door on the left, -1 = by the other */
  constructor(readonly car: Vehicle, private side: number, out: boolean, private walker: Walker, private crowd: Crowd, private traffic: Traffic, private sound: (what: 'door' | 'open') => void) {
    this.P = profile(car.spec.id); if (out) { this.part = 'out'; this.sound('open'); this.pose('out', 0); this.root(this.seat, this.beside(.45), car.yaw, this.facing, 0); return; }
    car.held = true; const [a, b] = seen(car, walker.x, walker.z), z = this.P.door[1], far = car.hw + .5; // round the car, by the shorter end, if the player stands on the wrong side
    if (a * side < car.hw * .6) { const ends = [car.zc + car.hl + .5, car.zc - car.hl - .5], end = ends[+(Math.abs(b - ends[0]) + Math.abs(z - ends[0]) > Math.abs(b - ends[1]) + Math.abs(z - ends[1]))]; if (Math.abs(b - car.zc) < car.hl) this.way.push([Math.sign(a || -side) * far, end]); this.way.push([side * far, end]); } this.way.push([side * far, z]);
  }
  private get facing() { return this.car.yaw - this.side * Math.PI / 2; } private get seat(): [number, number] { return [this.side * (this.car.hw - .4), this.P.door[1]]; }
  private beside(gap: number, back = 0): [number, number] { return [this.side * (this.car.hw + gap), this.P.door[1] - back]; }
  private pose(kind: NonNullable<Person['act']>['kind'], t: number, p = this.crowd.me) { p.act = { kind, t: clamp(t, 0, 1), seat: this.P.door[2] }; }
  private root(a: [number, number], b: [number, number], ya: number, yb: number, t: number) { const k = soft(clamp(t, 0, 1)); this.walker.put(...from(this.car, mix(a[0], b[0], k), mix(a[1], b[1], k)), wrap(ya + wrap(yb - ya) * k)); }
  private next(p: Takeover['part']) { this.part = p; this.t = 0; const w = this.walker; this.at = [...seen(this.car, w.x, w.z), w.yaw]; }
  /** Stops halfway: the player stands where they are. */
  cancel() { this.over = 'no'; this.car.held = false; this.crowd.me.act = null; const d = this.driver; if (d) this.letGo(d); }
  private letGo(d: Person) { this.driver = null; d.act = null; const s = Math.sin(this.car.yaw), k = Math.cos(this.car.yaw), a = this.side * 1.9, f = 1.1; this.crowd.release(d, a * k + f * s, -a * s + f * k); }
  step(dt: number) {
    if (this.over) return; const c = this.car, w = this.walker, start: [number, number] = [this.at[0], this.at[1]]; this.t += dt;
    if (this.part === 'go') { if ((this.late += dt) > LATE) return this.cancel(); const [a, b] = this.way[0], [x, z] = from(c, a, b), dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz), last = this.way.length === 1; if (d < (last ? .12 : .35)) { if (!last) { this.way.shift(); return; } const off = wrap(this.facing - w.yaw); if (Math.abs(off) > .3) { w.step(dt, Math.sin(this.facing) * .06, Math.cos(this.facing) * .06, false); return; } if (c.driverless) { this.next('in'); this.sound('open'); } else { this.driver = this.crowd.driver(); const [sx, sz] = from(c, ...this.seat); this.crowd.appear(this.driver, sx, sz, c.yaw); this.pose('sit', 0, this.driver); this.next('reach'); this.sound('open'); } return; } w.step(dt, dx / Math.max(d, .4), dz / Math.max(d, .4), true, d > 1.2 || !last ? 3.2 : 1.8); return; }
    if (this.part === 'reach') { const t = this.t / REACH; this.root(start, this.beside(.42, .12), this.at[2], this.facing, t); this.pose('reach', t); if (t >= 1) this.next('pull'); return; }
    if (this.part === 'pull') { const t = this.t / PULL, d = this.driver!; this.root(start, this.beside(1.15, .6), this.at[2], this.facing + this.side * .25, t); this.pose('pull', t); const k = soft(clamp(t, 0, 1)), s = this.seat; const [x, z] = from(c, mix(s[0], this.side * (c.hw + .62), k), s[1] + .12 * k); d.x = x; d.z = z; d.yaw = wrap(c.yaw + this.side * Math.PI / 2 * soft(clamp(t * 1.4, 0, 1))); this.pose('pulled', t, d); if (t >= 1) { this.traffic.empty(c); this.letGo(d); this.crowd.me.act = null; this.next('turn'); } return; }
    if (this.part === 'turn') { const t = this.t / TURN; if (t < 1) return; const [x, z] = from(c, ...this.beside(.45)), dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz); if ((d < .14 || this.t > 1.6)) { this.next('in'); return; } w.step(dt, dx / Math.max(d, .35), dz / Math.max(d, .35), false, 2.2); return; }
    if (this.part === 'in') { const t = this.t / IN; this.root(start, this.seat, this.at[2], c.yaw, t); this.pose('in', t); if (t >= 1) { this.crowd.me.act = null; c.held = false; this.sound('door'); this.over = 'in'; } return; }
    const t = this.t / OUT; this.root(this.seat, this.beside(.45), c.yaw, this.facing + Math.PI, t); this.pose('out', t); if (t >= 1) { this.crowd.me.act = null; this.sound('door'); this.over = 'out'; }
  }
}
