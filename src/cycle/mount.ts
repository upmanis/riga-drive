// The player and a bicycle: getting on from beside it, after lifting it from the ground, pulling it out from
// between others or pushing a courier off; getting off; and being thrown off.
import type { Car } from '../car';
import type { Crowd } from '../crowd';
import { clamp, mix, type V3 } from '../math';
import type { Traffic, Vehicle } from '../traffic';
import type { Walker } from '../walker';
import type { World } from '../world';
import type { Bikes, Free, Offer } from './bikes';
import { unseat } from './afoot';
import { cycleOf } from './couriers';
import { axes, between as turned, PROPPED, type Cycle } from './cycle';
import { readied, REST, Rider } from './ride';
import * as R from './rider';
import type { Ground, Row } from './rider';

/** seconds each part takes */
const GRAB = 0.42;
const ON = 1.2;
const OFF = 1.05;
const BEND = 0.62;
const LIFT = 1.15;
const PROP = 0.55;
const LET = 0.3;
const HANDS = 0.32;
const PUSH = 0.3;
const TAKE_HOLD = 0.55;
const ROUND = 0.6;
/** m/s, pulling it out backwards */ const PULLS = 0.85;
/** gives up when it is not reached by then */ const LATE = 5;
/** below this much upright it is picked up from the ground, above it only taken by the handlebar */ const LIES = 0.72;

const ease = (t: number) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const part = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface World3 {
  W: World;
  walker: Walker;
  crowd: Crowd;
  traffic: Traffic;
  bikes: Bikes;
}
export interface Plan {
  offer: Offer;
  /** pull: out from between others by the saddle, draw: by the handlebar */ how: 'beside' | 'lift' | 'over' | 'pull' | 'draw';
  /** which side of it they get on from: 1 left */ side: number;
  /** places to walk to, seen from the bicycle */ way: [number, number][];
  /** metres it has to be pulled out first */ out: number;
}
/** Where it is and which way it points; for a courier, that of his bicycle. */
export function whereabouts(X: World3, o: Offer): { o: V3; R: number[] } {
  const c = o.courier && cycleOf(X.bikes, o.courier);
  return c ? { o: [c.x, c.y, c.z], R: c.R } : X.bikes.pose(o);
}
const groundOf = (W: World, at: { o: V3; R: number[] }): Ground => {
  const [x, y, z] = at.o;
  const r = at.R;
  const yaw = Math.abs(r[7]) < 0.9 ? Math.atan2(r[6], r[8]) : Math.atan2(-r[2], r[0]);
  return { x, y: W.groundH(x, z, y + 0.4), z, yaw };
};
/** How the player could get on this one from where they are, or null if there is no room. */
export function plan(X: World3, offer: Offer, not = ''): Plan | null {
  const at = whereabouts(X, offer);
  const G = groundOf(X.W, at);
  const box = offer.courier;
  const [px, , pz] = R.into(G, [X.walker.x, G.y, X.walker.z]);
  const ok = (a: number, b: number) => X.walker.free(...R.outof(G, a, b), box);
  /** nothing between two places; the first of them is not looked at */
  const clear = (p: [number, number], q: [number, number]) => {
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.3);
    for (let k = 1; k <= n; k++) if (!ok(mix(p[0], q[0], k / n), mix(p[1], q[1], k / n))) return false;
    return true;
  };
  const lies = at.R[4] < LIES;
  const top = Math.sign(at.R[3] * Math.cos(G.yaw) - at.R[5] * Math.sin(G.yaw)) || 1; // the side its handlebar lies on
  /** the way to a place, round whichever end is shorter if the bicycle is between */
  const route = (to: [number, number], wide: number): [number, number][] | null => {
    const from: [number, number] = [px, pz];
    const lo = lies ? Math.min(0, top * 1.05) - 0.3 : -0.42;
    const hi = lies ? Math.max(0, top * 1.05) + 0.3 : 0.42;
    const n = Math.ceil(Math.hypot(to[0] - px, to[1] - pz) / 0.1);
    let through = false;
    for (let k = 1; k < n; k++) {
      const a = mix(px, to[0], k / n);
      const b = mix(pz, to[1], k / n);
      if (a > lo && a < hi && Math.abs(b) < 1.05) through = true;
    }
    if (!through) return clear(from, to) ? [to] : null;
    const ends = [1.4, -1.4].sort((a, b) => Math.abs(pz - a) + Math.abs(to[1] - a) - Math.abs(pz - b) - Math.abs(to[1] - b));
    for (const e of ends) {
      const l: [number, number][] = [];
      if (Math.abs(pz) < 1.2) l.push([Math.abs(px) < wide ? Math.sign(px || 1) * wide : px, e]);
      l.push([to[0], e], to);
      if (l.every((p, i) => clear(i ? l[i - 1] : from, p))) return l;
    }
    return null;
  };
  const found: { p: Plan; cost: number }[] = [];
  const add = (how: Plan['how'], side: number, to: [number, number], more = 0, out = 0) => {
    if (not.includes(how + side)) return;
    const way = route(to, 0.8);
    if (!way) return;
    const far = way.reduce((d, p, i) => d + Math.hypot(p[0] - (i ? way[i - 1][0] : px), p[1] - (i ? way[i - 1][1] : pz)), 0);
    found.push({ p: { offer, how, side, way, out }, cost: far + more });
  };
  const beside = (s: number, z = 0) => ok(s * 0.6, z - 0.2) && ok(s * 0.55, z - 0.45);
  if (lies) {
    if (ok(top * 1.46, -0.13) && ok(top * 0.8, -0.2)) add('lift', top, [top * 1.58, -0.13]);
    if (ok(-top * 0.45, -0.15)) add('over', -top, [-top * 0.75, -0.1], 0.9);
  } else {
    const gap = box ? 0.95 : 0.66;
    for (const s of [1, -1]) if (beside(s) && ok(s * gap, -0.15)) add('beside', s, [s * gap, -0.15], s > 0 ? 0 : 0.35);
    if (!found.length && !box) {
      for (const e of [-1, 1]) {
        for (const d of [0.9, 1.35, 1.8]) {
          if (!clear([0, 1.3 * e], [0, (1.3 + d) * e])) break;
          const s = [1, -1].find(q => beside(q, d * e));
          if (!s) continue;
          add(e < 0 ? 'pull' : 'draw', s, [0, 1.45 * e], 0, d);
          break;
        }
      }
    }
  }
  return found.length ? found.reduce((a, b) => (b.cost < a.cost ? b : a)).p : null;
}

type Play = Generator<void, 'in' | 'out' | 'no', number>;
/** What both ways, on and off, need: the pose, the bicycle, and time. */
abstract class Sequence {
  /** done: on the bicycle, standing beside it, or given up */ over: '' | 'in' | 'out' | 'no' = '';
  /** what could not be reached */ stuck = '';
  free: Free | null = null;
  protected G: Ground = { x: 0, y: 0, z: 0, yaw: 0 };
  protected row: Row = [];
  protected run!: Play;
  constructor(protected X: World3) {}
  step(dt: number) {
    if (this.over) return;
    const r = this.run.next(dt);
    if (r.done) this.over = r.value;
  }
  /** Stops halfway: whatever is in their hands falls. */
  cancel() {
    this.over = 'no';
    this.X.crowd.me.act = null;
    const b = this.free;
    if (b?.held) this.X.bikes.fall(b);
  }
  protected *clip(seconds: number, f: (t: number) => Row): Generator<void, void, number> {
    for (let t = 0; t < 1; ) {
      const dt = yield;
      t = Math.min(1, t + dt / seconds);
      this.show(f(t));
    }
  }
  protected show(row: Row) {
    row[R.FACE] = wrap(row[R.FACE]); // a pose is mixed number by number: no full turns
    this.row = row;
    const w = this.X.walker;
    R.wear(this.X.crowd.me, R.grounded([...row], this.G, this.X.W), this.G);
    this.X.crowd.me.v = 0;
    this.X.crowd.me.turn *= 0.95; // the head comes round to the bicycle
    w.vx = w.vz = 0;
  }
  /** seconds more for turning round to face this way */
  protected turn(face: number) {
    return 0.26 * Math.abs(wrap(face - this.row[R.FACE]));
  }
  /** a pose drawn for the left side, on this one */
  protected on(side: number, row: Row): Row {
    return side > 0 ? [...row] : R.mirror(row);
  }
  /** Upright on the ground of G, leaning to its left. */
  protected upright(c: Cycle, lean: number) {
    const { x, y, z, yaw } = this.G;
    const { pitch, h } = slope(this.X.W, c, x, y, z, yaw);
    c.place(x, h, z, yaw, lean, pitch);
  }
  protected at(c: Cycle, p: V3) {
    return R.into(this.G, c.at(p));
  }
  /** both hands on the handlebar */
  protected steering(row: Row, c: Cycle, how = 1): Row {
    const [x, y, z] = c.shape.grip;
    for (const s of [1, -1]) R.hold(row, s, this.at(c, c.steered([s * x, y + 0.012, z])), how);
    return row;
  }
  /** the player as they will sit on it, a foot on the road; leaves the bicycle in that place */
  protected sitting(c: Cycle, side: number, crank = readied(side)): Row {
    const r = new Rider();
    r.side = side;
    const was = c.crank;
    c.crank = crank;
    this.upright(c, side * REST);
    const row = R.seated(c, r, this.G, this.X.W);
    c.crank = was;
    return row;
  }
}
/** height and slope of the ground under both wheels */
export function slope(W: World, c: Cycle, x: number, y: number, z: number, yaw: number) {
  const a = c.spec.axle;
  const s = Math.sin(yaw);
  const k = Math.cos(yaw);
  const f = W.groundH(x + s * a, z + k * a, y);
  const b = W.groundH(x - s * a, z - k * a, y);
  return { h: (f + b) / 2, pitch: Math.atan2(b - f, 2 * a) };
}

/** Getting on. */
export class Mount extends Sequence {
  /** which foot is on the road at the end */ readonly side: number;
  private courier: Vehicle | null;
  constructor(
    X: World3,
    private p: Plan,
    private sound: (what: 'grab' | 'lift') => void,
  ) {
    super(X);
    this.side = p.side;
    this.courier = p.offer.courier ?? null;
    if (this.courier) this.courier.held = true;
    this.run = this.play();
  }
  override cancel() {
    if (this.courier) this.courier.held = false;
    super.cancel();
  }
  private refresh() {
    this.G = groundOf(this.X.W, whereabouts(this.X, this.p.offer));
  }
  private *play(): Play {
    const { p, side: s } = this;
    if (!(yield* this.go())) {
      this.stuck = p.how + s;
      this.cancel();
      return 'no';
    }
    this.X.crowd.posed(this.X.crowd.me);
    this.row = R.rowOf(this.X.crowd.me, this.G);
    if (this.courier && p.how === 'beside') yield* this.shove(this.courier);
    else if (this.courier) this.free = unseat(this.X, this.courier, 0, 0);
    else this.free = this.X.bikes.take(p.offer);
    this.courier = null;
    const b = this.free;
    if (!b) {
      this.cancel();
      return 'no';
    }
    b.held = true;
    this.sound('grab');
    if (p.how === 'pull' || p.how === 'draw') yield* this.pull(b.cycle);
    if (p.how === 'lift' || p.how === 'over') yield* this.lift(b.cycle);
    yield* this.grab(b.cycle);
    yield* this.up(b.cycle);
    return 'in';
  }
  /** Walks there, and turns to it; false if that takes too long or it is gone. */
  private *go(): Generator<void, boolean, number> {
    const w = this.X.walker;
    const way = [...this.p.way];
    let late = 0;
    const c = this.courier;
    while (true) {
      const dt = yield;
      if (c) {
        if (c.off) return false;
        if (this.p.how !== 'beside') c.loose = Math.max(c.loose, 1); // he stays down until they are there
      } else if (!this.X.bikes.still(this.p.offer)) return false;
      this.refresh();
      if ((late += dt) > LATE) return false;
      const last = way.length === 1;
      const [x, z] = R.outof(this.G, ...way[0]);
      const dx = x - w.x;
      const dz = z - w.z;
      const d = Math.hypot(dx, dz);
      if (d > (last ? 0.12 : 0.35)) {
        w.step(dt, dx / Math.max(d, 0.4), dz / Math.max(d, 0.4), d > 1.4 || !last, d > 1.2 || !last ? 3.2 : 1.7);
        continue;
      }
      if (!last) {
        way.shift();
        continue;
      }
      // turns to it, and stands
      const f = this.G.yaw + (this.p.how === 'beside' && !c ? 0 : this.p.how === 'pull' ? 0 : this.p.how === 'draw' ? Math.PI : (-this.side * Math.PI) / 2);
      if (Math.abs(wrap(f - w.yaw)) > 1.75) w.step(dt, Math.sin(f) * 0.06, Math.cos(f) * 0.06, false);
      else if (w.v > 0.25) w.step(dt, 0, 0, false);
      else return true;
    }
  }
  /** Hands on the courier, and off he goes on the other side. */
  private *shove(c: Vehicle): Generator<void, void, number> {
    const s = this.side;
    const reach = this.on(s, R.REACH);
    const push = this.on(s, R.SHOVE);
    const from = this.row;
    yield* this.clip(HANDS + this.turn((-s * Math.PI) / 2), t => R.between(from, reach, t));
    yield* this.clip(PUSH * 0.45, t => reach.map((v, i) => mix(v, push[i], 0.45 * t * t)));
    this.refresh();
    const k = Math.cos(this.G.yaw);
    const n = Math.sin(this.G.yaw);
    this.free = unseat(this.X, c, -s * k * 2.3, s * n * 2.3);
    this.courier = null;
    const b = this.free?.cycle;
    const a = this.row;
    yield* this.clip(PUSH * 0.55 + 0.12, t => {
      // it tips after him, until a hand has it
      if (b) this.upright(b, mix(leanOf(b), -s * 0.12, 0.12));
      return a.map((v, i) => mix(v, push[i], 1 - (1 - t) * (1 - t)));
    });
  }
  /** Out of a row of others, walking backwards, by the saddle or the handlebar, and then round to its side. */
  private *pull(c: Cycle): Generator<void, void, number> {
    const s = this.side;
    const front = this.p.how === 'draw';
    const [y, z] = c.shape.saddle;
    const [gx, gy, gz] = c.shape.grip;
    const way = front ? 1 : -1;
    /** t: on the way round only the hand next to it keeps its hold, and slides along the handlebar */
    const seat = (row: Row, how: number, t = -1) => {
      for (const d of [1, -1]) {
        if (t >= 0 && d !== (front ? s : -s)) continue;
        const bar: V3 = [-d * gx * (1 - 1.2 * Math.max(0, t)), gy + 0.012, gz];
        R.hold(row, d, this.at(c, front ? bar : [d * 0.06, y - 0.03, z - 0.1]), how);
      }
      return row;
    };
    const grip = front ? R.BEFORE : R.BEHIND;
    const from = this.row;
    const lean = leanOf(c);
    yield* this.clip(TAKE_HOLD + this.turn(front ? Math.PI : 0) * 0.6, t => {
      this.upright(c, lean * (1 - part(t, 0.6, 1)));
      return R.between(from, seat([...grip], 1), t);
    });
    const start = { ...this.G };
    const far = this.p.out;
    let d = 0;
    let v = 0;
    while (d < far - 0.01) {
      const dt = yield;
      v = Math.min(v + 2.2 * dt, PULLS, Math.sqrt(2 * 2.2 * Math.max(0.0005, far - d)));
      d = Math.min(far, d + v * dt);
      [this.G.x, this.G.z] = R.outof(start, 0, way * d);
      this.G.y = this.X.W.groundH(this.G.x, this.G.z, start.y);
      c.front = c.front + (way * v * dt) / c.spec.wheelR;
      c.back = c.front;
      this.upright(c, Math.sin(d * 5) * 0.025);
      const row = [...grip];
      R.backwards(row, d);
      this.show(seat(row, 1));
    }
    const a = this.row;
    const round = this.on(s, front ? R.ROUND_BEFORE : R.ROUND);
    const lean0 = leanOf(c);
    yield* this.clip(ROUND, t => {
      this.upright(c, mix(lean0, s * 0.07, ease(t)));
      const row = R.between(a, round, t);
      if (front) row[21] += Math.sin(Math.PI * t) * 1.6; // the elbow goes round on the outside
      return seat(row, 1, ease(t));
    });
  }
  /** Bends down to it, takes hold and rights it over its wheels. */
  private *lift(c: Cycle): Generator<void, void, number> {
    const { G, side: s } = this;
    const over = this.p.how === 'over';
    const rows = (over ? R.FAR_SIDE : R.NEAR_SIDE).map(r => [r[0], ...this.on(s, r.slice(1))]);
    const move = R.curve(rows);
    const from = this.row;
    const o0: V3 = [c.x, c.y, c.z];
    const R0 = [...c.R];
    const { h, pitch } = slope(this.X.W, c, G.x, G.y, G.z, G.yaw);
    const up = axes(G.yaw, s * 0.09, pitch);
    const [gx, gy, gz] = c.shape.grip;
    const [sy, sz] = c.shape.saddle;
    /** one hand by the stem, the other on the saddle; from the side of the wheels first on the frame */
    const hands = (row: Row, how: number, u: number) => {
      const low = over ? 1 - part(u, 0.45, 0.95) : 0;
      const bar: V3 = [s * mix(gx * 0.45, gx, part(u, 0.7, 1)), mix(gy + 0.012, 0.56, low), mix(gz, 0.2, low)];
      const seat: V3 = [s * 0.05, mix(sy - 0.02, 0.5, low), mix(sz, -0.2, low)];
      R.hold(row, s, this.at(c, bar), how);
      R.hold(row, -s, this.at(c, seat), how);
      return row;
    };
    const down = rows[0].slice(1);
    yield* this.clip(BEND + this.turn((-s * Math.PI) / 2) * 0.6, t => {
      const row = R.between(from, down, t);
      return hands(row, part(t, 0.25, 1), 0);
    });
    this.sound('lift');
    const t0 = rows[0][0];
    yield* this.clip(LIFT, t => {
      const u = part(t, 0.1, 0.92);
      c.R = turned(R0, up, u);
      c.x = mix(o0[0], G.x, u);
      c.y = mix(o0[1], h, u);
      c.z = mix(o0[2], G.z, u);
      return hands(move(mix(t0, 1, t)), 1, t);
    });
  }
  /** Beside it with both hands on the handlebar. */
  private *grab(c: Cycle): Generator<void, void, number> {
    const s = this.side;
    const from = this.row;
    const lean = leanOf(c);
    const leg = c.leg;
    const { steer } = c;
    yield* this.clip(GRAB + this.turn(0), t => {
      this.upright(c, mix(lean, s * R.tiltOf(0)[0], ease(t)));
      c.leg = leg * (1 - part(t, 0.4, 1));
      c.steer = steer * (1 - ease(t));
      return R.between(from, this.steering(this.on(s, R.BESIDE), c), t);
    });
  }
  /** One leg over the saddle, and down on it. */
  private *up(c: Cycle): Generator<void, void, number> {
    const s = this.side;
    const from = this.row;
    const sit = this.sitting(c, s);
    const move = swinging(s, from, sit);
    const crank = c.crank;
    const turn = (((readied(s) - crank) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    yield* this.clip(ON, t => {
      const q = mix(t, ease(t), 0.7);
      this.upright(c, s * R.tiltOf(q)[0]);
      c.crank = crank + turn * part(q, 0.5, 0.97);
      return this.steering(move(q), c, 1);
    });
  }
}
/** the leg over the back, for either side */
function swinging(side: number, beside: Row, sitting: Row) {
  if (side > 0) return R.mounting(beside, sitting);
  const f = R.mounting(R.mirror(beside), R.mirror(sitting));
  return (t: number) => R.mirror(f(t));
}
const leanOf = (c: Cycle) => -Math.asin(clamp(c.R[1], -1, 1));

/** Getting off, once it stands: the same way back, and out with its leg. */
export class Dismount extends Sequence {
  constructor(
    X: World3,
    car: Car,
    free: Free,
    private sound: (what: 'grab' | 'lift') => void,
  ) {
    super(X);
    this.free = free;
    this.G = { x: car.x, y: X.W.groundH(car.x, car.z, car.y), z: car.z, yaw: car.yaw };
    this.run = this.play(car.rider.side);
  }
  private *play(s: number): Play {
    const c = this.free!.cycle;
    const lean = leanOf(c);
    const { steer } = c;
    const sit = this.sitting(c, s, c.crank);
    this.upright(c, lean);
    const beside = this.on(s, R.BESIDE);
    const move = swinging(s, beside, sit);
    yield* this.clip(OFF, t => {
      const q = 1 - mix(t, ease(t), 0.7);
      this.upright(c, mix(lean, s * R.tiltOf(q)[0], part(t, 0, 0.3)));
      c.steer = steer * (1 - ease(t));
      return this.steering(move(q), c, 1);
    });
    // it stands on its left, whichever side they are on; the foot next to it brings the leg down
    const a = this.row;
    const from = leanOf(c);
    const foot = s > 0 ? 10 : 6;
    yield* this.clip(PROP, t => {
      this.upright(c, mix(from, PROPPED, part(t, 0.55, 1)));
      c.leg = part(t, 0.25, 0.7);
      const row = R.between(a, beside, t);
      const kick = Math.sin(Math.PI * clamp(t / 0.85, 0, 1)) ** 2;
      row[foot] = mix(row[foot], s * 0.14, kick);
      row[foot + 1] += 0.1 * kick;
      row[foot + 2] = mix(row[foot + 2], -0.2, kick);
      return this.steering(row, c, 1);
    });
    this.sound('grab');
    const b = this.row;
    const rest = this.on(s, R.UPRIGHT);
    yield* this.clip(LET, t => R.between(b, rest, t));
    this.X.bikes.prop(this.free!);
    this.X.crowd.me.act = null;
    return 'out';
  }
}
/** Thrown off: the player falls, gets up again, and can walk. */
export class Tumble {
  over: '' | 'out' = '';
  readonly stuck = '';
  readonly free = null;
  constructor(
    private X: World3,
    vx: number,
    vz: number,
  ) {
    const v = Math.hypot(vx, vz);
    const f = v > 5.4 ? 5.4 / v : 1;
    X.crowd.release(X.crowd.me, vx * f, vz * f, false);
  }
  step() {
    if (this.X.crowd.me.mine) this.end();
  }
  cancel() {
    const p = this.X.crowd.me;
    Object.assign(p, { mine: true, state: 0, crouch: 0 });
    this.end();
  }
  private end() {
    this.X.crowd.me.limp = 0;
    this.over = 'out';
    standUp(this.X);
  }
}
/** After a fall: on their feet where there is room to stand, not in a wall and not in the canal. */
export function standUp({ crowd, walker, W }: World3) {
  const p = crowd.me;
  p.soft = p.leaving = false;
  const ring = (r: number) => Array.from({ length: r ? 12 : 1 }, (_, k) => [p.x + Math.sin(k / 1.91) * r, p.z + Math.cos(k / 1.91) * r]);
  const spot = [0, 0.4, 0.8, 1.3, 2, 3, 4.5, 6].flatMap(ring);
  const [x, z] = spot.find(q => walker.free(q[0], q[1])) ?? [p.x, p.z];
  if (Math.hypot(x - p.x, z - p.z) > 0.5 || W.field(2, p.x, p.z, p.y) > -0.6) p.fresh = true;
  walker.put(x, z, p.yaw);
}
