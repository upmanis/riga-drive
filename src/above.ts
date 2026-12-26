// A car in the air has an underside and what it meets has a top. It clears what is lower, comes down on what is under it, and drives into what
// is higher. On the road nothing of this counts: there everything that is solid stands in its way.
import type { Car } from './car';
import { clamp } from './math';
import { unleant } from './springs';
import { profile, PROFILES, type Profile } from './vehicles';

/** the lowest part of the body, metres above the road */ const ROOM = 0.2;
/** this far below the top of something it slides up onto it: bumper and floor are round at the edges */ const LIP = 0.12;
/** and with this much in the car, if it is this far from every side of it */ const SUNK = 0.3;
const FAR_IN = 0.45;
/** it is lifted off at most this much per step, metres */ const LIFT = 0.05;
/** seconds after a flight in which it is moved aside slowly */ const FRESH = 0.5;
/** share of its weight on the springs with which it stands on the road again */ const CARRIED = 0.9;
/** a wheel gets onto something this much higher than its lowest point */ const STEP = 0.25;
/** metal on metal or stone */ const RUBS = 0.35;
/** how much of its fall it bounces back */ const BOUNCE = 0.1;
/** as fast as a blow makes it turn over, rad/s */ const SPIN = 3;
/** seconds after a touch in which it still counts as lying on something */ const LIES = 0.1;
/** a blow that is heard, m/s */ const HEARD = 0.6;

/** slower than this it lies still, m/s; after so many seconds it works itself free, m/s² */ const CREEP = 1.5;
const PATIENCE = 1.5;
const FREES = 5;

type Tops = Profile['tops'];
/** anything with a roof that a car can land on */
export interface Box {
  x: number;
  y?: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  w?: number;
  hw: number;
  hl: number;
  zc: number;
  mass?: number;
  iz?: number;
  tops?: Tops;
  /** it stands in the city like a wall: a parked car */ fixed?: boolean;
  /** whose copy it is, if it is one */ real?: { vx: number; vz: number; w?: number };
}
/** a place under the car: x and z from its middle, and how deep the top of the other thing is in it */
interface Point {
  x: number;
  z: number;
  deep: number;
}
export interface Meeting {
  /** where it lies on the other one */ on: Point | null;
  /** what of the other one stands in its way: from, to along it, and the height of its top */ hit: [number, number, number] | null;
}

/** heights of the bonnet, roof and boot of a model; what has no such numbers is a box */
export const topsOf = (id: string, height: number): Tops =>
  id in PROFILES ? profile(id).tops : { bonnet: [1e9, height], roof: height, boot: [-1e9, height] };
const heightAt = (t: Tops, z: number) => (z > t.bonnet[0] ? t.bonnet[1] : z < t.boot[0] ? t.boot[1] : t.roof);

/** What belongs to one car: whether it is off the road, and all that lies under it. */
export class Above {
  /** the other cars around, also those that are parked; whoever steers the car says which */ others: () => Box[] = () => [];
  /** seconds left in which it counts as lying on something */ private lies = 0;
  private near: Box[] = [];
  /** seconds left in which it may be over something that it did not run into from the side */ private fresh = 0;
  /** how far it was moved aside in this step */ private moved = 0;
  /** how far it was lifted in this step */ private lifted = 0;
  /** seconds it has been lying still while somebody wants to drive on */ private stuck = 0;
  /** what its wheels stand on, if that is not the ground, and how many of them */ private on: Box | null = null;
  private wheels = 0;

  constructor(private car: Car) {}
  reset() {
    this.lies = this.stuck = this.fresh = this.moved = 0;
    this.near = [];
    this.on = null;
  }
  /** it lies or stands on something that is not the ground */
  get perched() {
    return this.lies > 0;
  }
  get aloft() {
    // one axle on the road and the rest on a wall, for as long as the springs do not carry it
    const { air, load } = this.car.springs;
    return air > 0 || this.perched || (this.fresh > 0 && load < CARRIED);
  }
  /** Once per step, before anything else. way: 1 to drive forwards, -1 back. */
  begin(dt: number, way: number) {
    this.lifted = this.moved = 0;
    this.fresh = this.aloft ? FRESH : Math.max(0, this.fresh - dt);
    this.on = null;
    const c = this.car;
    const still = this.perched && way && c.springs.load < 1 && Math.hypot(c.vx, c.vz) < CREEP;
    const longer = Math.min(3 * PATIENCE, this.stuck + dt);
    this.stuck = still ? longer : this.perched && way ? Math.max(0, this.stuck - dt) : 0;
    const along = (c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw)) * way;
    if (this.stuck > PATIENCE && along < 2 * CREEP) {
      // no wheel moves it, so it would lie there for ever: it works itself free
      const push = way * FREES * Math.min(3, this.stuck / PATIENCE) * dt;
      c.vx += Math.sin(c.yaw) * push;
      c.vz += Math.cos(c.yaw) * push;
    }
    this.lies = Math.max(0, this.lies - dt);
    const { x, z } = this.car;
    this.near = this.aloft ? this.others().filter(o => Math.hypot(o.x - x, o.z - z) < o.hl + 5) : [];
  }
  /** the cars it could come down on in this step */
  get boxes() {
    return this.near;
  }
  /** Height of the ground under a wheel at x, z, whose lowest point is at y: the roof of another car, if it is over one.
   *  stands: not only to draw it. */
  wheel(x: number, z: number, y: number, ground: number, stands: boolean) {
    let h = ground;
    for (const o of this.near) {
      const [a, b] = into(o, x, z);
      if (Math.abs(a) > o.hw || Math.abs(b - o.zc) > o.hl) continue;
      const top = roof(o, b);
      if (top > h && top < y + STEP) {
        h = top;
        if (stands && y < top) {
          this.lies = LIES;
          this.wheels = this.on === o ? this.wheels + 1 : 1;
          this.on = o;
        }
      }
    }
    return h;
  }
  /** It has to go so far aside, out of something. If it came from above it does that bit by bit, and does not leap out. How far now? */
  aside(deep: number) {
    if (!this.fresh) return deep;
    const { vx, vz, w, body } = this.car;
    const most = LIFT + (Math.hypot(vx, vz) + Math.abs(w) * body.hl) / 120 - this.moved;
    const go = clamp(most, 0, deep);
    if (go < deep) this.fresh = FRESH;
    this.moved += go;
    return go;
  }
  /** the car on whose roof its wheels stand */
  get floor() {
    return this.on;
  }
  /** The roof its wheels stand on moves: the tyres hold on to that and not to the road. Speed of that roof under the car. */
  carried(): [number, number] {
    const o = this.on;
    if (!o || this.car.springs.air) return [0, 0];
    const w = o.w ?? 0;
    const part = this.wheels / 4;
    return [(o.vx + w * (this.car.z - o.z)) * part, (o.vz - w * (this.car.x - o.x)) * part];
  }
  /** What the tyres did to the car they do to that roof the other way round: this much more speed for the car. */
  pushed(dx: number, dz: number) {
    const o = this.on;
    if (!o?.mass) return;
    const mass = (this.car.body.mass * this.wheels) / 4;
    const to = o.real ?? o;
    to.vx -= (dx * mass) / o.mass;
    to.vz -= (dz * mass) / o.mass;
    to.w = (to.w ?? 0) - (((this.car.z - o.z) * dx - (this.car.x - o.x) * dz) * mass) / o.iz!;
  }
  /** Height of the underside at a place under the car. */
  low(x: number, z: number) {
    const [pitch, roll] = unleant(this.car);
    return this.car.y + ROOM + x * Math.sin(roll) - z * Math.sin(pitch);
  }
  /** Something with its top at this height reaches under the car here: null if the car clears it, a depth if it lies on it, else it is in the way. */
  over(top: number, x: number, z: number): Point | null | 'hit' {
    // it did not come in from the side if it is so far under the car
    const { hw, hl, zc } = this.car.body;
    const inside = Math.min(hw - Math.abs(x), hl - Math.abs(z - zc)) > FAR_IN;
    if (!this.aloft && !inside) return 'hit';
    const deep = top - this.low(x, z);
    if (deep <= 0) return null;
    if (deep < LIP + Math.max(0, -this.car.vy) / 120) return { x, z, deep };
    return deep < SUNK && (inside || this.perched) ? { x, z, deep } : 'hit';
  }
  /** The car over, on or against another one. */
  meet(o: Box): Meeting {
    const { hw, hl, zc } = this.car.body;
    const got: Meeting = { on: null, hit: null };
    if (o.y! + ROOM > this.car.y + this.car.profile.tops.roof) return got; // it is on a bridge overhead
    let least = 1e9;
    const at = (x: number, z: number, top: number) => {
      const p = this.over(top, x, z);
      if (p === 'hit') least = Math.min(least, this.low(x, z));
      else if (p && p.deep > (got.on?.deep ?? 0)) got.on = p;
    };
    const s = Math.sin(this.car.yaw);
    const k = Math.cos(this.car.yaw);
    // places under this car that are over the other one
    for (let i = -1; i <= 1; i++) {
      for (let j = -4; j <= 4; j++) {
        const x = i * hw;
        const z = zc + (j / 4) * hl;
        const [a, b] = into(o, this.car.x + x * k + z * s, this.car.z - x * s + z * k);
        if (Math.abs(a) <= o.hw && Math.abs(b - o.zc) <= o.hl) at(x, z, roof(o, b));
      }
    }
    // corners and edges of the other one that are under this car
    const S = Math.sin(o.yaw);
    const K = Math.cos(o.yaw);
    const t = o.tops!;
    for (const b of [o.zc - o.hl, t.boot[0], t.bonnet[0], o.zc + o.hl]) {
      if (Math.abs(b - o.zc) > o.hl + 1e-6) continue;
      for (const a of [-o.hw, 0, o.hw]) {
        const [x, z] = into(this.car, o.x + a * K + b * S, o.z - a * S + b * K);
        if (Math.abs(x) <= hw && Math.abs(z - zc) <= hl) at(x, z, roof(o, b));
      }
    }
    if (least < 1e9) got.hit = part(o, least);
    return got;
  }
  /** Parked cars around: comes down on them, and returns those in its way, as four corners and the height of the top. */
  parked(first: boolean) {
    const out: [number[][], number][] = [];
    for (const o of this.near) {
      if (!o.fixed) continue;
      const { on, hit } = this.meet(o);
      if (on && first) this.press(on);
      if (!hit) continue;
      const s = Math.sin(o.yaw);
      const k = Math.cos(o.yaw);
      const at = (a: number, b: number) => [o.x + a * k + b * s, o.z - a * s + b * k];
      out.push([[at(o.hw, hit[1]), at(-o.hw, hit[1]), at(-o.hw, hit[0]), at(o.hw, hit[0])], hit[2]]);
    }
    return out;
  }
  /** It lies on something at this place: that carries it there, brakes it and turns it. o: what it lies on, if that can move. */
  press(p: Point, o?: Box) {
    const c = this.car;
    const { mass, iz } = c.body;
    const { pitch: ip, roll: ir } = this.turns;
    const s = Math.sin(c.yaw);
    const k = Math.cos(c.yaw);
    const lay = this.perched;
    this.lies = LIES;
    const up = Math.max(0, Math.min(p.deep, LIFT) - this.lifted);
    c.y += up;
    this.lifted += up;
    const falls = -(c.vy + p.x * c.vr - p.z * c.vp);
    if (falls <= 0) return 0;
    const j = (falls * (1 + (falls > 1 ? BOUNCE : 0))) / (1 / mass + (p.x * p.x) / ir + (p.z * p.z) / ip);
    c.vy += j / mass;
    c.vr = clamp(c.vr + (p.x * j) / ir, -SPIN, SPIN);
    c.vp = clamp(c.vp - (p.z * j) / ip, -SPIN, SPIN);
    // it slides down to where it leans
    const [pitch, roll] = unleant(c);
    const ahead = (j * Math.sin(pitch)) / mass;
    const aside = (-j * Math.sin(roll)) / mass;
    // and rubs, which takes the other one along
    const rx = p.x * k + p.z * s;
    const rz = -p.x * s + p.z * k;
    const qx = o ? c.x + rx - o.x : 0;
    const qz = o ? c.z + rz - o.z : 0;
    const ux = c.vx + c.w * rz - (o ? o.vx + (o.w ?? 0) * qz : 0);
    const uz = c.vz - c.w * rx - (o ? o.vz - (o.w ?? 0) * qx : 0);
    const slides = [ahead * s + aside * k, ahead * k - aside * s];
    c.vx += slides[0];
    c.vz += slides[1];
    if (o?.mass) {
      o.vx -= (slides[0] * mass) / o.mass;
      o.vz -= (slides[1] * mass) / o.mass;
      o.w = (o.w ?? 0) - ((qz * slides[0] - qx * slides[1]) * mass) / o.iz!;
    }
    const u = Math.hypot(ux, uz);
    const rubs = this.stuck > PATIENCE ? RUBS * 0.2 : RUBS;
    if (u > 1e-4) {
      const [tx, tz] = [ux / u, uz / u];
      const arm = rz * tx - rx * tz;
      const oar = qz * tx - qx * tz;
      const f = Math.min(rubs * j, u / (1 / mass + arm ** 2 / iz + (o?.mass ? 1 / o.mass + oar ** 2 / o.iz! : 0)));
      c.vx -= (tx * f) / mass;
      c.vz -= (tz * f) / mass;
      c.w -= (arm * f) / iz;
      if (o?.mass) {
        o.vx += (tx * f) / o.mass;
        o.vz += (tz * f) / o.mass;
        o.w = (o.w ?? 0) + (oar * f) / o.iz!;
      }
      if (u > c.scrape) {
        c.scrape = u;
        c.scrapeKind = 1;
      }
    }
    if (falls > (lay ? 2 * HEARD : HEARD)) {
      c.hit = Math.max(c.hit, falls);
      if (c.hits.length < 8) c.hits.push({ v: falls, kind: 1, side: clamp(-p.x / c.body.hw, -1, 1) });
    }
    return falls;
  }
  /** A blow from the side by something with its top at this height changed its speed by so much: in the air that also turns it over. */
  trip(dx: number, dz: number, top: number) {
    const c = this.car;
    if (!c.springs.air) return;
    const [low, high] = [c.y + ROOM, c.y + c.profile.tops.bonnet[1]];
    const height = (low + clamp(top, low, high)) / 2; // the middle of what touches
    const { pitch: ip, roll: ir } = this.turns;
    const m = c.body.mass * (c.y + c.profile.cg - height);
    const s = Math.sin(c.yaw);
    const k = Math.cos(c.yaw);
    c.vp = clamp(c.vp - ((dx * s + dz * k) * m) / ip, -SPIN, SPIN);
    c.vr = clamp(c.vr + ((dx * k - dz * s) * m) / ir, -SPIN, SPIN);
  }
  /** how hard it is to turn it over, forwards and sideways */
  private get turns() {
    const { mass, iz, hw } = this.car.body;
    return { pitch: iz, roll: (mass * ((2 * hw) ** 2 + 1.4 ** 2)) / 12 };
  }
}
/** a point as seen from a car: towards its left side, and forwards from between its axles */
const into = (o: { x: number; z: number; yaw: number }, x: number, z: number): [number, number] => {
  const s = Math.sin(o.yaw);
  const k = Math.cos(o.yaw);
  const dx = x - o.x;
  const dz = z - o.z;
  return [dx * k - dz * s, dx * s + dz * k];
};
const roof = (o: Box, z: number) => o.y! + heightAt(o.tops!, z);
/** the part of a car that is higher than this: from, to, and its top; its bonnet can lie below a car that hits its cabin */
function part(o: Box, low: number): [number, number, number] {
  const { bonnet, boot, roof: top } = o.tops!;
  const [a, b] = [o.zc - o.hl, o.zc + o.hl];
  const from = o.y! + boot[1] > low + LIP ? a : clamp(boot[0], a, b);
  const to = o.y! + bonnet[1] > low + LIP ? b : clamp(bonnet[0], a, b);
  return [from, to, o.y! + top];
}
