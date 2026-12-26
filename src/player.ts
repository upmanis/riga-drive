import { Guards } from './guards';
import { ride } from './cycle/couriers';
import type { Outfit } from './outfit'; import type { Car } from './car'; import type { Crowd } from './crowd'; import type { Traffic, Vehicle } from './traffic'; import type { World } from './world'; import type { ParkedCar } from './parked'; import { Focus } from './focus'; import type { Input } from './car'; import type { Bikes, Free, Offer } from './cycle/bikes'; import { Riding } from './cycle/riding'; import type { Dismount, Mount, Tumble } from './cycle/mount'; import { Bailout, wayOut } from './bailout'; import { Takeover, room } from './takeover'; import { Crew, seatX } from './crew'; import { Walker, from, gap, seen, type Box } from './walker'; import { profile } from './vehicles';
const NEAR = 1.3 /* metres from a car at which it can be taken */, SLOW = 1.5 /* a car in traffic must be no faster, m/s */, STOP = 1 /* and the player's own when getting out; faster, they jump */, HEALS = .015 /* of a limp, a second */;
/** a car the player could get into now */
interface Target { car?: Vehicle; parked?: ParkedCar; /** somebody sits in it */ driver: boolean; /** or a bicycle */ bike?: Offer }
/** The player: at the wheel, on foot, or busy getting in or out. More things to do on foot begin in use(). */
export class Player {
  mode: 'drive' | 'foot' | 'busy' = 'drive'; walker: Walker; focus: Focus; /** the car last driven, to which R leads back */ vehicle: Vehicle | null = null; private doing: Takeover | Mount | Dismount | Tumble | Bailout | null = null; /** what E would do on foot */ target: Target | null = null; private look = 0; private tried = false;
  /** the camera has to follow: a short way, or all at once */ moved: (cut: boolean) => void = () => {}; sound: (what: 'door' | 'open' | 'grab' | 'lift') => void = () => {};
  /** cars the player has driven before */ private known = new WeakSet<Vehicle>();
  /** the player drives off in a car that is not theirs */ stole: (c: Vehicle) => void = () => {};
  /** everything about bicycles */ riding: Riding;
  /** the officers in police cars */ crew: Crew;
  constructor(private W: World, private car: Car, private traffic: Traffic, private crowd: Crowd, private bikes: Bikes) { this.walker = new Walker(W, crowd, () => [...traffic.solids(), ...bikes.boxes()].filter(o => Math.abs(o.y - crowd.me.y) < 3) /* not those on the bridge overhead */); this.riding = new Riding({ W, walker: this.walker, crowd, traffic, bikes }, car, what => this.sound(what)); this.focus = new Focus(car); traffic.focus = crowd.focus = this.focus;
    this.crew = new Crew(traffic, crowd, car, () => this.driving);
    const guards = new Guards(W, crowd);
    crowd.before = () => {
      this.crew.sit();
      guards.stand();
      ride({ crowd, traffic, bikes });
    };
  }
  get driving() { return this.mode === 'drive'; }
  /** The key E: out of the car, or into the nearest one. */
  use() { if (this.mode === 'drive') this.leave(); else if (this.mode === 'foot') { this.look = 0; this.tried = false; this.aim(); if (this.target) this.enter(this.target); } }
  private leave() {
    if (this.car.cycle) return this.riding.stop();
    if (this.car.springs.air > 0.1 || this.car.above.perched) return; // not in the air, nor on top of another car: an empty car keeps to the road
    const c = this.car, P = c.profile; if (Math.hypot(c.vx, c.vz) > STOP) return this.bail(); this.crowd.me.y = c.y; const me = { x: c.x, z: c.z, yaw: c.yaw, ...P.body }, [hw, hl, zc] = [me.hw + .45, me.hl + .5, me.zc], ok = (a: number, b: number) => { const [x, z] = from(c, a, b); return this.walker.free(x, z, me); };
    const doors = [1, -1].filter(s => ok(s * hw, P.door[1])), spot = doors.length ? null : [[hw, hl + zc], [-hw, hl + zc], [hw, zc - hl], [-hw, zc - hl], [0, zc - hl], [0, zc + hl]].find(([a, b]) => ok(a, b)); if (!doors.length && !spot) return; // walled in on all sides
    this.riding.last = null; const [x, z] = spot ? from(c, spot[0], spot[1]) : from(c, doors[0] * seatX(P), P.door[1]), v = this.vehicle = this.traffic.leave(); this.known.add(v); this.crowd.appear(this.crowd.me, x, z, c.yaw, c.y); this.focus.of = this.walker; this.walker.put(x, z, c.yaw); this.mode = 'foot'; this.moved(false); const side = doors.map(s => [s, this.room(v, s)]).find(q => q[1]); if (spot || !side) { if (!spot) this.walker.put(...from(c, doors[0] * hw, P.door[1]), c.yaw); this.sound('door'); return; } this.mode = 'busy'; this.doing = new Takeover(v, side[0], side[1], true, this.walker, this.crowd, this.traffic, this.sound, this.crew);
  }
  /** Out of a car that moves, see bailout.ts. */
  private bail() {
    const c = this.car, P = c.profile, was = this.crowd.me.y;
    this.crowd.me.y = c.y;
    const X = { W: this.W, walker: this.walker, crowd: this.crowd, traffic: this.traffic, bikes: this.bikes };
    const side = wayOut(X, c, P.body.hw, P.door[1]);
    if (!side) { // a wall or a car on both sides
      this.crowd.me.y = was;
      return;
    }
    this.riding.last = null;
    const v = this.vehicle = this.traffic.leave();
    this.known.add(v);
    this.crowd.appear(this.crowd.me, c.x, c.z, c.yaw, c.y);
    this.focus.of = this.walker;
    this.mode = 'busy';
    this.doing = new Bailout(X, v, side, this.sound);
    this.moved(false);
  }
  private room(c: Vehicle, side: number) { return room(c, side, this.walker, this.traffic.doors[c.spec.id]); }
  /** not: the side that has been tried in vain */
  private enter(t: Target, not = 0) {
    if (t.bike) {
      const m = this.riding.mount(t.bike);
      this.target = null;
      if (!m) return;
      this.mode = 'busy';
      this.doing = m;
      return;
    }
    let c = t.car; if (!c) { const p = t.parked!; this.W.parked!.take(p); c = this.traffic.stand(p.id, p.paint, p.x, p.z, p.yaw, p.y); } const car = c, free = [1, -1].map(s => [s, this.room(car, s)]).filter(q => q[1] && q[0] !== not); this.target = null; if (!free.length) { if (not) return; if (c.driverless) this.seat(c, false); return; } // no room at either door: straight in, if nobody has to be pulled out
    this.mode = 'busy'; this.doing = new Takeover(c, free[0][0], free[0][1], false, this.walker, this.crowd, this.traffic, this.sound, this.crew);
  }
  /** Tries another way to the same bicycle. */
  private again(not: string) {
    const m = this.riding.again(not);
    if (!m) return;
    this.mode = 'busy';
    this.doing = m;
  }
  /** Puts the player at the wheel at once: of the car just entered, or of the one last driven. */
  seat(c: Vehicle | null = null, cut = true) {
    if (this.mode === 'drive') return;
    const busy = this.doing;
    if (cut) busy?.cancel();
    const b = c ? null : this.riding.back(busy && 'free' in busy ? busy.free : null);
    if (b) return this.saddle(b, 1, cut);
    this.doing = null; const v = c ?? (this.vehicle && this.traffic.left.includes(this.vehicle) ? this.vehicle : this.traffic.left.find(q => q.spec.id === 'e36')); if (!v) { this.mode = 'foot'; return; }
    this.crowd.me.here = false; this.crowd.me.act = null; this.target = null; this.vehicle = null; this.riding.last = null; this.traffic.take(v); this.focus.of = this.car; this.mode = 'drive'; this.moved(cut);
    if (!cut && v.spec.id !== 'e36' && !this.known.has(v)) this.stole(v);
  }
  /** The police let the player go: at this place, in their own car. */
  release(x: number, z: number, yaw: number) {
    this.seat();
    if (this.car.cycle) this.riding.drop();
    this.traffic.alarm = false;
    this.traffic.left = this.traffic.left.filter(c => c.spec.id !== 'e36');
    this.vehicle = this.riding.last = null;
    this.focus.of = this.car;
    this.mode = 'drive';
    this.car.take(profile('e36'), null, x, z, yaw);
    this.moved(true);
  }
  /** Rides off on a bicycle, with this foot on the road first. */
  private saddle(b: Free, side: number, cut: boolean) {
    this.doing = this.target = this.vehicle = null;
    this.riding.start(b, side, cut);
    this.focus.of = this.car;
    this.mode = 'drive';
    this.moved(cut);
  }
  /** What the Car is told to do: the player's keys, unless they are getting off a bicycle. */
  steer(i: Input): Input {
    return this.car.cycle ? this.riding.steer(i) : i;
  }
  /** After each step of the Car: on a bicycle the body goes with it, until they stand to get off or are thrown. */
  carried() {
    if (this.mode !== 'drive' || !this.car.cycle) return;
    const next = this.riding.step();
    if (!next) return;
    this.focus.of = this.walker;
    this.mode = 'busy';
    this.doing = next;
    this.moved(false);
  }
  /** Looks for the nearest car, rather one the player faces. */
  private aim() {
    const w = this.walker, near = (b: Box) => { const d = gap(b, w.x, w.z), [a, l] = seen(w, b.x, b.z); return d > NEAR ? 1e9 : d + .4 * (1 - l / (Math.hypot(a, l) || 1)); }; let best = 1e8; this.target = null; const offer = (b: Box, t: Target) => { const d = near(b); if (d < best) { best = d; this.target = t; } };
    for (const c of this.traffic.solids()) if (!c.spec.cycle && !c.rails && Math.abs(c.y - w.y) < 3 && Math.hypot(c.vx, c.vz) < SLOW) offer(c, { car: c, driver: !c.driverless }); for (const p of this.W.parked?.near(w.x, w.z, 6) ?? []) if (Math.abs(p.y - w.y) < 3) offer({ x: p.x, z: p.z, yaw: p.yaw, ...profile(p.id).body }, { parked: p, driver: false });
    for (const o of this.riding.offers(NEAR, SLOW)) {
      if (o.far + 0.4 * this.riding.aside(o) >= best || !this.riding.fits(o)) continue;
      best = o.far + 0.4 * this.riding.aside(o);
      this.target = { bike: o, driver: !!o.courier };
    }
  }
  /** Changes the player's clothes, hair or build, see outfit.ts. */ wear(o: Outfit) { this.crowd.wear(o); }
  /** 120 times a second while not driving: `right` and `ahead` from the camera's point of view, which looks along `yaw`. */
  step(dt: number, right: number, ahead: number, run: boolean, yaw: number) {
    const w = this.walker; w.look = yaw; if (this.mode === 'busy') { const d = this.doing!; d.step(dt); if (d.over === 'in') { this.doing = null; if ('car' in d) this.seat(d.car, false); else this.saddle(d.free!, 'side' in d ? d.side : 1, false); } else if (d.over) { this.doing = null; this.mode = 'foot'; if (d.stuck && !this.tried) { this.tried = true; if ('car' in d) this.enter({ car: d.car, driver: !d.car.driverless }, +d.stuck); else this.again(d.stuck); } } return; }
    const s = Math.sin(yaw), k = Math.cos(yaw), l = Math.max(1, Math.hypot(right, ahead)); w.step(dt, (s * ahead - k * right) / l, (k * ahead + s * right) / l, run, w.pace(run)); this.crowd.me.limp = Math.max(0, this.crowd.me.limp - dt * HEALS); if ((this.look -= dt) <= 0) { this.look = .15; this.aim(); }
  }
}
