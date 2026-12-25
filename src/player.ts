import type { Outfit } from './outfit'; import type { Car } from './car'; import type { Crowd } from './crowd'; import type { Traffic, Vehicle } from './traffic'; import type { World } from './world'; import type { ParkedCar } from './parked'; import { Focus } from './focus'; import { Takeover, room } from './takeover'; import { Walker, from, gap, seen, type Box } from './walker'; import { profile } from './vehicles';
const NEAR = 1.3 /* metres from a car at which it can be taken */, SLOW = 1.5 /* a car in traffic must be no faster, m/s */, STOP = 1 /* and the player's own when getting out */;
/** a car the player could get into now */
interface Target { car?: Vehicle; parked?: ParkedCar; /** somebody sits in it */ driver: boolean }
/** The player: at the wheel, on foot, or busy getting in or out. More things to do on foot begin in use(). */
export class Player {
  mode: 'drive' | 'foot' | 'busy' = 'drive'; walker: Walker; focus: Focus; /** the car last driven, to which R leads back */ vehicle: Vehicle | null = null; private doing: Takeover | null = null; /** what E would do on foot */ target: Target | null = null; private look = 0; private tried = false;
  /** the camera has to follow: a short way, or all at once */ moved: (cut: boolean) => void = () => {}; sound: (what: 'door' | 'open') => void = () => {};
  constructor(private W: World, private car: Car, private traffic: Traffic, private crowd: Crowd) { this.walker = new Walker(W, crowd, () => traffic.solids().filter(o => Math.abs(o.y - crowd.me.y) < 3) /* not those on the bridge overhead */); this.focus = new Focus(car); traffic.focus = crowd.focus = this.focus; }
  get driving() { return this.mode === 'drive'; }
  /** The key E: out of the car, or into the nearest one. */
  use() { if (this.mode === 'drive') this.leave(); else if (this.mode === 'foot') { this.look = 0; this.tried = false; this.aim(); if (this.target) this.enter(this.target); } }
  private leave() {
    const c = this.car, P = c.profile; if (Math.hypot(c.vx, c.vz) > STOP) return; this.crowd.me.y = c.y; const me = { x: c.x, z: c.z, yaw: c.yaw, ...P.body }, [hw, hl, zc] = [me.hw + .45, me.hl + .5, me.zc], ok = (a: number, b: number) => { const [x, z] = from(c, a, b); return this.walker.free(x, z, me); };
    const doors = [1, -1].filter(s => ok(s * hw, P.door[1])), spot = doors.length ? null : [[hw, hl + zc], [-hw, hl + zc], [hw, zc - hl], [-hw, zc - hl], [0, zc - hl], [0, zc + hl]].find(([a, b]) => ok(a, b)); if (!doors.length && !spot) return; // walled in on all sides
    const [x, z] = spot ? from(c, spot[0], spot[1]) : from(c, doors[0] * (P.body.hw - .4), P.door[1]), v = this.vehicle = this.traffic.leave(); this.crowd.appear(this.crowd.me, x, z, c.yaw, c.y); this.focus.of = this.walker; this.walker.put(x, z, c.yaw); this.mode = 'foot'; this.moved(false); const side = doors.map(s => [s, this.room(v, s)]).find(q => q[1]); if (spot || !side) { if (!spot) this.walker.put(...from(c, doors[0] * hw, P.door[1]), c.yaw); this.sound('door'); return; } this.mode = 'busy'; this.doing = new Takeover(v, side[0], side[1], true, this.walker, this.crowd, this.traffic, this.sound);
  }
  private room(c: Vehicle, side: number) { return room(c, side, this.walker, this.traffic.doors[c.spec.id]); }
  /** not: the side that has been tried in vain */
  private enter(t: Target, not = 0) {
    let c = t.car; if (!c) { const p = t.parked!; this.W.parked!.take(p); c = this.traffic.stand(p.id, p.paint, p.x, p.z, p.yaw, p.y); } const car = c, free = [1, -1].map(s => [s, this.room(car, s)]).filter(q => q[1] && q[0] !== not); this.target = null; if (!free.length) { if (not) return; if (c.driverless) this.seat(c, false); return; } // no room at either door: straight in, if nobody has to be pulled out
    this.mode = 'busy'; this.doing = new Takeover(c, free[0][0], free[0][1], false, this.walker, this.crowd, this.traffic, this.sound);
  }
  /** Puts the player at the wheel at once: of the car just entered, or of the one last driven. */
  seat(c: Vehicle | null = null, cut = true) {
    if (this.mode === 'drive') return; if (cut) this.doing?.cancel(); this.doing = null; const v = c ?? (this.vehicle && this.traffic.left.includes(this.vehicle) ? this.vehicle : this.traffic.left.find(q => q.spec.id === 'e36')); if (!v) return;
    this.crowd.me.here = false; this.crowd.me.act = null; this.target = null; this.vehicle = null; this.traffic.take(v); this.focus.of = this.car; this.mode = 'drive'; this.moved(cut);
  }
  /** Looks for the nearest car, rather one the player faces. */
  private aim() {
    const w = this.walker, near = (b: Box) => { const d = gap(b, w.x, w.z), [a, l] = seen(w, b.x, b.z); return d > NEAR ? 1e9 : d + .4 * (1 - l / (Math.hypot(a, l) || 1)); }; let best = 1e8; this.target = null; const offer = (b: Box, t: Target) => { const d = near(b); if (d < best) { best = d; this.target = t; } };
    for (const c of this.traffic.solids()) if (!c.spec.cycle && !c.rails && Math.abs(c.y - w.y) < 3 && Math.hypot(c.vx, c.vz) < SLOW) offer(c, { car: c, driver: !c.driverless }); for (const p of this.W.parked?.near(w.x, w.z, 6) ?? []) if (Math.abs(p.y - w.y) < 3) offer({ x: p.x, z: p.z, yaw: p.yaw, ...profile(p.id).body }, { parked: p, driver: false });
  }
  /** Changes the player's clothes, hair or build, see outfit.ts. */ wear(o: Outfit) { this.crowd.wear(o); }
  /** 120 times a second while not driving: `right` and `ahead` from the camera's point of view, which looks along `yaw`. */
  step(dt: number, right: number, ahead: number, run: boolean, yaw: number) {
    const w = this.walker; w.look = yaw; if (this.mode === 'busy') { const d = this.doing!; d.step(dt); if (d.over === 'in') { this.doing = null; this.seat(d.car, false); } else if (d.over) { this.doing = null; this.mode = 'foot'; if (d.stuck && !this.tried) { this.tried = true; this.enter({ car: d.car, driver: !d.car.driverless }, d.stuck); } } return; }
    const s = Math.sin(yaw), k = Math.cos(yaw), l = Math.max(1, Math.hypot(right, ahead)); w.step(dt, (s * ahead - k * right) / l, (k * ahead + s * right) / l, run); if ((this.look -= dt) <= 0) { this.look = .15; this.aim(); }
  }
}
