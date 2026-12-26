// Everything the player can do with a bicycle, for player.ts: which one E would take, riding it, getting off, falling off, and going back to it.
import type { Car, Input } from '../car';
import { glance } from '../human/look';
import { clamp, mix } from '../math';
import { profile } from '../vehicles';
import { seen } from '../walker';
import { show } from './afoot';
import * as couriers from './couriers';
import type { Free, Offer } from './bikes';
import { Dismount, Mount, plan, slope, Tumble, whereabouts, type World3 } from './mount';
import { Rider, sync } from './ride';
import { seated, wear } from './rider';

/** a blow that throws the rider off, m/s */ export const THROWN = 3.2;
/** the fastest at which E begins to stop, m/s */ const HOP = 5.5;

export class Riding {
  /** the one ridden last, to which R leads back */ last: Free | null = null;
  /** the player wants to get off */ private off = false;
  private now: Offer | null = null;
  /** seconds on it */ private since = 0;
  constructor(
    private X: World3,
    private car: Car,
    private sound: (what: 'grab' | 'lift') => void,
  ) {
    X.traffic.also.push(
      out => X.bikes.show(out),
      out => couriers.show(X, out),
      out => show(X.crowd.folk, out),
    );
  }
  /** Bicycles within reach: those of the street, those the player has had, and couriers who are slow or down. */
  offers(near: number, slow: number): Offer[] {
    const { walker: w, bikes, traffic } = this.X;
    const l = bikes.near(w.x, w.y, w.z, near);
    for (const c of traffic.out) {
      if (!c.spec.cycle || Math.abs(c.y - w.y) > 2 || Math.hypot(c.vx, c.vz) > slow || Math.hypot(c.x - w.x, c.z - w.z) > near + 2) continue;
      const [a, f] = seen(c, w.x, w.z);
      const lies = c.tip > 0.5;
      const far = Math.hypot(Math.max(0, Math.abs(a) - (lies ? 1.1 : c.hw)), Math.max(0, Math.abs(f) - c.hl));
      if (far < near) l.push({ courier: c, lies, far });
    }
    return l;
  }
  /** 0 straight in front of the player, 2 behind them */
  aside(o: Offer) {
    const w = this.X.walker;
    const [x, , z] = whereabouts(this.X, o).o;
    const [a, f] = seen(w, x, z);
    return 1 - f / (Math.hypot(a, f) || 1);
  }
  fits(o: Offer) {
    return !!plan(this.X, o);
  }
  mount(o: Offer, not = ''): Mount | null {
    const p = plan(this.X, o, not);
    this.now = o;
    return p && new Mount(this.X, p, this.sound);
  }
  again(not: string): Mount | null {
    return this.now && (this.now.courier ? !this.now.courier.off : this.X.bikes.still(this.now)) ? this.mount(this.now, not) : null;
  }
  /** The one to go back to at once, if it is still about: what the player is busy with, or the last one. */
  back(busy: Free | null | undefined): Free | null {
    const b = busy ?? this.last;
    if (!b || !this.X.bikes.list.includes(b)) return null;
    const c = b.cycle;
    return this.X.W.here(c.x, c.z) && this.X.W.field(2, c.x, c.z, c.y) < 0 ? b : null;
  }
  /** From now on the Car is this bicycle. */
  start(b: Free, side: number, cut = false) {
    const { bikes, crowd, W } = this.X;
    const { car } = this;
    const c = b.cycle;
    if (!b.held) bikes.take({ free: b, lies: false, far: 0 });
    const { yaw, crank, steer, front, back } = c;
    const g = slope(W, c, c.x, c.y, c.z, yaw);
    car.take(profile(c.spec.id), c.paint, c.x, c.z, yaw, c.y);
    car.cycle = c;
    const r = (car.rider = new Rider());
    r.side = side;
    car.y = g.h;
    car.pitch = g.pitch;
    car.roll = -side * 0.2;
    car.steer = steer;
    car.spin = front;
    car.spinR = back;
    c.crank = crank;
    c.leg = 0;
    sync(car);
    this.last = b;
    this.off = false;
    this.since = 0;
    const p = crowd.me;
    Object.assign(p, { here: true, mine: true, aboard: true, state: 0, v: 0, crouch: 0 });
    if (cut) p.fresh = true; // from somewhere else: nothing to move over from
    this.pose();
  }
  /** E while riding: brakes, puts a foot down where there is room, and gets off. */
  stop() {
    if (Math.abs(this.car.speed) > HOP) return;
    this.off = !this.off;
    if (!this.off) this.car.rider.prefer = 0;
  }
  steer(i: Input): Input {
    if (!this.off) return i;
    if (i.throttle > 0.5 && this.car.rider.stand < 0.5 && this.car.speed > 2) this.off = false; // they ride on
    return this.off ? { throttle: 0, brake: this.car.speed > 0.1 ? 0.75 : 0, steer: i.steer * clamp(this.car.speed / 2, 0, 1), hand: false } : i;
  }
  /** where there is room beside it to get off: 1 left, -1 right, 0 nowhere */
  private room() {
    const { car } = this;
    const s = Math.sin(car.yaw);
    const k = Math.cos(car.yaw);
    const ok = (side: number) =>
      [-0.45, -0.15].every(f => this.X.walker.free(car.x + side * 0.58 * k + f * s, car.z - side * 0.58 * s + f * k));
    /** between other bicycles there is room for legs, though not to walk: the player is moved out of them after */
    const tight = (side: number, most = 0.03) => {
      const x = car.x + side * 0.5 * k - 0.15 * s;
      const z = car.z - side * 0.5 * s - 0.15 * k;
      const [a, b] = this.X.W.solid(x, z, car.x, car.z, 0.12, undefined, car.y);
      return Math.hypot(a - x, b - z) < most && this.X.W.field(2, x, z, car.y) < -0.6;
    };
    const l = [car.rider.side, -car.rider.side];
    // put back by R into a full rack they squeeze out: without this they could never get off there
    return l.find(ok) ?? l.find(s => tight(s)) ?? l.find(s => tight(s, 0.2)) ?? l.find(s => tight(s, 0.45)) ?? 0;
  }
  /** After each step on the road: null, or what the player is doing instead now. */
  step(): Dismount | Tumble | null {
    const { car, X } = this;
    this.since += 1 / 120;
    this.pose();
    if (car.hit > THROWN && this.since > 0.4) return this.thrown();
    if (!this.off || Math.abs(car.speed) > 0.8) return null;
    const side = this.room();
    if (!side) {
      this.off = false;
      car.rider.prefer = 0;
      return null;
    }
    car.rider.prefer = side;
    if (Math.hypot(car.vx, car.vz) > 0.08 || car.rider.stand < 1 || car.rider.side !== side) return null;
    const b = this.last!;
    this.leave();
    return new Dismount(X, car, b, this.sound);
  }
  /** nobody drives the Car any more */
  private leave() {
    const { car, X } = this;
    this.off = false;
    X.crowd.me.aboard = false;
    car.on = car.braking = car.reversing = false;
    car.slip = car.scrape = 0;
    car.vx = car.vz = car.w = 0;
  }
  /** The player is somewhere else at once: the bicycle stays behind on the road. */
  drop() {
    const b = this.last;
    this.leave();
    this.X.crowd.me.here = false;
    if (b?.held) this.X.bikes.fall(b);
    this.last = null;
  }
  private thrown(): Tumble {
    const { car, X } = this;
    const b = this.last!;
    const s = Math.sin(car.yaw);
    const k = Math.cos(car.yaw);
    // they fly on as fast as it was before, or as whatever struck it
    const v = Math.hypot(car.vx, car.vz);
    const go = Math.max(0, this.before * 0.8);
    const fly: [number, number] = v > go ? [car.vx, car.vz] : [s * go, k * go];
    const spin = car.w;
    const [vx, vz] = [car.vx, car.vz];
    this.leave();
    X.bikes.fall(b, [vx * 0.8, 0.5, vz * 0.8]);
    if (b.body) b.body.w[1] += spin;
    return new Tumble(X, fly[0], fly[1]);
  }
  /** speed a moment ago: a blow has changed that of the Car already */ private before = 0;
  private pose() {
    const { car, X } = this;
    const c = car.cycle!;
    sync(car);
    if (car.hit < 1) this.before = car.speed;
    const G = { x: c.x, y: X.W.groundH(c.x, c.z, c.y), z: c.z, yaw: car.yaw };
    const { me } = X.crowd;
    // they look into the bend
    // and about while they stand
    const [e, which] = car.rider.stand === 1 ? glance(0.3, car.rider.time, 5, 2.4) : [0, 0];
    me.turn += (mix(clamp(c.steer * 0.8, -0.5, 0.5), which < 0.5 ? 0.8 : -0.8, e) - me.turn) * 0.04;
    wear(X.crowd.me, seated(c, car.rider, G, X.W, car.ax), G);
  }
}
