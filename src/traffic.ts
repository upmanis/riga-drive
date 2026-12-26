import { coast } from './coast';
import { hangs } from './springs';
import { calliper, partsOf, type Axle } from './axles';
import { topsOf, type Box } from './above';
import type { Car } from './car';
import type { Place3 } from './focus'; import { World } from './world'; import type { Lane } from './streets';
import { FLESH } from './impact'; import type { Trams } from './trams'; import type { CycleShape } from './cycle/cycle'; import { profile, type Profile } from './vehicles'; import { clamp, cross, mul, norm, type M4, type V3 } from './math';
export interface Spec { id: string; name: string; width: number; height: number; front: number; rear: number; axle: number; track: number; wheelR: number; mass: number; /** the rear axle, if its wheels are others than those in front */ back?: Axle; /** models that move against the body, and how many of each; four wheels if not given */ parts?: [string, number][]; /** a bicycle that can be ridden */ bike?: CycleShape; /** a rider on a bicycle: where his hips and shoulders are, see tools/traffic/courier.mjs */ cycle?: { hip: V3; arm: { shoulder: V3 } } }
const BODY: [string, number] = ['tr_', 1], DOORS: [string, number][] = [['trl_', 1], ['trr_', 1]];
/** the same numbers for a car that is not in the city file, such as the E36 */
const specOf = ({ id, body: B, a, b, tr, wr, tops }: Profile): Spec => ({ id, name: id, width: B.hw * 2, height: tops.roof, front: B.hl + B.zc, rear: B.hl - B.zc, axle: (a + b) / 2, track: tr * 2, wheelR: wr, mass: B.mass });
/** A front door: its axis, [x, z] for the left one; length; height of the handle. */ export interface Door { hinge: number[]; length: number; handle: number }
/** What the renderer needs: the matrices of each car (body, then its parts), its lamps and its outline. */
export interface TrafficView { ids: string[]; /** its first matrix */ first: number[]; /** the models, and how many of each; the body first */ parts: [string, number][][]; /** whose matrix it is */ owner: number[]; /** those with a shadow on the road, and headlights that light it */ lit: number[]; /** for each matrix, the colour of its paint or cloth, 0 to 255 each, or none for the model's own */ paint: (number[] | null)[]; mats: M4[]; /** see view() */ lamps: number[]; /** eight numbers each: x, y, z, yaw, half width, front, rear, and its state: 1 braking, 2 lights off, 4 lights on also by day */ at: number[]; /** the E36 where it stands without a driver; it has a model of its own, so it is not among the others */ e36: { mats: M4[]; pos: V3; yaw: number; brake: number; /** a door moves: drawn with open doorways */ open: boolean } | null; /** lit lamps of the traffic lights, one number per phase: 1 green, 2 amber, 4 red */ lights: number[]; /** four numbers for each police car with flashing lamps: x, y, z, yaw */ beacons: number[] }
/** anything that can be hit: an upright box with weight; zc = middle of the box, measured from the axles */
interface Body { tops?: Profile['tops']; x: number; y?: number; z: number; yaw: number; vx: number; vz: number; w: number; hw: number; hl: number; zc: number; mass: number; iz: number }
interface Point { x: number; z: number; v: number; /** direction of travel */ ux: number; uz: number; /** -1 left, 1 right, while turning off */ turn: number; /** phase of the traffic lights to stop at here */ stop?: number; /** it passes under a bridge somewhere near here */ under: boolean }
const SPARE = 6 /* cars without a driver besides the E36: the renderer has room for one more, the one being driven */, REACH = 260 /* metres from the player before a car is moved closer */, FAR = 240 /* the furthest a car is put */, START = 170 /* the same at the start and after a jump */, JUMP = 25 /* metres in one step that only a jump covers */, CLEAR = 200 /* from here on a car is too small for its appearing to be noticed */, LOOK = 3.2 /* seconds looked ahead for crossing traffic */, ACROSS = 30 /* metres from a stop line to the far side of a large junction */, WATCH = 2.5 /* and for the player on foot */, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Whether a row of vehicles, each standing behind the next, leads back to where it began. */
export function ring(o: Body | null, own: (o: Body) => boolean) { for (let k = 0; o && k < 24; k++) { if (own(o)) return true; o = (o as Vehicle).after ?? null; } return false; }
/** Traffic lights: 44 seconds in all. Each group has 16 s green (flashing at the end), 3 s amber, 2 s red for everybody and 1 s red with amber; junctions start at different times. */
export function lightsAt(time: number, phase: number) { const t = (time + (phase >> 1) * 11 + (phase & 1) * 22) % 44; return t < 13 ? 1 : t < 16 ? +(t % 1 < .5) : t < 19 ? 2 : t < 43 ? 4 : 6; }
/** The cars on the streets: model and paint. Twenty, and twenty couriers, are the most the renderer has room for (CARS there). */
/** This one has blue and red lamps on its roof. They are off until the player drives it and switches them on. It comes first in FLEET, so the others give way to it. */ const POLICE = 'superb';
const FLEET: [string, string?][] = [[POLICE], ['octavia'], ['corolla'], ['xc60'], ['model3'], ['sprinter'], ['corolla', '#d9dcdd'], ['porsche911'], ['sprinter', '#f0f1f1'], ['corolla', '#23436e'], ['bolt'], ['xc60', '#17181a'], ['model3', '#7d1218'], ['bolt'], ['gclass'], ['octavia'], ['vaz2106'], ['testarossa'], ['xc60', '#eceeee'], ['testarossa', '#131417']];
/** as many couriers on bicycles as there are cars */ const COURIERS = FLEET.length;
/** Colours of their turbans, jackets and bicycles. No two couriers of forty have the same turban and jacket. */
const TURBANS = ['#e8871e', '#1f3f8f', '#a3182c', '#e3b51f', '#f1ece0', '#0f6e74', '#c93a6f', '#5a2d82', '#20242b', '#7fb4d6'], JACKETS = ['#2b3038', '#8c2a24', '#23406b', '#c9b48c', '#3f5a35', '#d0d3d6', '#6b4a2e', '#c8741c'], BIKES = ['#24272b', '#b3201f', '#1f5fa8', '#e9eaea', '#d9a514', '#3c7f86', '#7a7f85'];
/** cloth is dyed in linear colours, paint is not: see vs() in scene.wgsl */ const rgb = (c: string) => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)), dye = (c: string) => rgb(c).map(v => Math.round(255 * (v / 255) ** 2.2));
/** metres a courier keeps to the right of the middle of the lane, and how far a car moves over to pass him */ const EDGE = .85, PASS = -1.15; /** a blow that kills a courier, m/s, as for people on foot (bruise in crowd.ts) */ const DEADLY = 6.2; /** turns of the wheel for one of the pedals */ const GEAR = 2.4;
/** a place where a car can be put: metres from the start of its lane */
interface Spot { lane: Lane; s: number; x: number; z: number }
export class Vehicle implements Body {
  /** how far its front doors are open, left and right, in radians */ open = [0, 0]; /** nobody at the wheel: it stands, can be pushed, and never drives by itself */ driverless = false; /** the driver has jumped out: it rolls on, see coast.ts */ rolling = false; /** one body of a tram: it follows the rails, whatever hits it, see trams.ts */ rails = false; /** the player has hold of its door: it stands still */ held = false;
  /** somebody else moves it, with the physics of the player's car, and its lamps flash: see game/chase.ts */ pilot: { step(dt: number): void } | null = null;
  /** the police car's physics, while it has them: it can fly */ flies: Car | null = null;
  /** heights of its bonnet, roof and boot, for what comes down on it */ tops: Profile['tops'];
  /** its pitch and roll without what braking and bends add, as in springs.ts */ leans: [number, number] | null = null;
  x = 0; z = 0; yaw = 0; vx = 0; vz = 0; w = 0; hw: number; hl: number; zc: number; mass: number; iz: number;
  /** without a driver: the matrices last shown, which it keeps while the ground around it is not loaded; seconds it has not moved; how much further its rear wheels have turned than its front ones */ shown: M4[] | null = null; calm = 0; lag = 0;
  y = 0; pitch = 0; roll = 0; v = 0; acc = 0; steer = 0; spin = 0; brake = false; /** seconds left of sliding and standing after a collision */ loose = 0; /** at a red light, or behind somebody who is */ wait = false; /** who it stands behind */ after: Body | null = null; dodge = 0; dodgeTo = 0; still = 0; push = 0; back = 0; /** seconds left of making room for a tram: first it goes back, then it waits */ yield = 0; goal = 0; blink = 0; lost = false; /** not on the streets: there is no loaded lane for it at the moment */ off = true;
  /** place of the left pedal, 0 at the top */ crank = 0; /** which courier he is */ slot = 0; /** how fast it turns, rad/s, and while he rolls without pedalling, how far it still has to go until the pedals are level; -1 when pedalling */ cadence = 0; rest = -1; /** 0 riding, 1 standing with his right foot on the road */ stand = 0; /** hit too hard by the player: he stays where he fell */ dead = false; /** the hardest blow, m/s; seconds he has been bleeding on one spot; blood left to smear while he slides */ hurt = 0; pool = 0; smear = 1; /** how far he has fallen over, 0 to 1, and to which side */ tip = 0; fell = 0; /** the most he rides, m/s */ top = 99; /** metres to the right of the lane's middle */ edge = 0; /** a courier's clothes */ jacket: number[] | null = null; turban: number[] | null = null; /** the courier it is passing */ passing: Vehicle | null = null;
  path: Point[] = []; lane!: Lane; /** place on the path, in metres; points are a metre apart */ s = 0;
  constructor(public spec: Spec, public rank: number, public paint: number[] | null = null) { this.hw = spec.width / 2; this.hl = (spec.front + spec.rear) / 2; this.zc = (spec.front - spec.rear) / 2; this.mass = spec.mass; this.iz = spec.mass * ((2 * this.hl) ** 2 + spec.width ** 2) / 12; this.tops = topsOf(spec.id, spec.height); if (spec.cycle) { this.edge = EDGE; this.top = 4.6 + rank * 7 % 10 * .16; this.crank = rank; } }
}
/** Other cars: they follow the lanes, keep their distance, give way, brake for the player and can be crashed into. */
export class Traffic {
  cars: Vehicle[] = []; /** those on the streets */ out: Vehicle[] = []; private think = 0; private near = new Set<number>(); private time = 0;
  /** the player's car struck a courier: how hard, where, and which way he is thrown; the blood is in crowd.ts */ struck: (c: Vehicle, v: number, x: number, z: number, nx: number, nz: number) => void = () => {};
  /** none: no cars on the streets, only those the player leaves there */
  constructor(private wld: World, private me: Car, private specs: Spec[] = [], private rnd: () => number = Math.random, none = false) { this.focus = me; me.above.others = () => this.roofs(me); if (none) return; this.cars = FLEET.flatMap(([id, c]) => { const s = specs.find(q => q.id === id); return s ? [{ s, c }] : []; }).map(({ s, c }, i) => new Vehicle(s, i, c ? rgb(c) : null)); const bike = specs.find(q => q.cycle); if (bike) for (let k = 0; k < COURIERS; k++) { const c = new Vehicle(bike, this.cars.length, rgb(BIKES[(k * 5 + (k / 10 | 0)) % BIKES.length])); c.slot = k; c.jacket = dye(JACKETS[k * 3 % JACKETS.length]); c.turban = dye(TURBANS[k % TURBANS.length]); this.cars.push(c); }
    this.usual = this.cars.map(({ spec, paint }) => ({ spec, paint }));
    for (const c of this.cars) this.place(c, true);
  }
  /** the player's car and a police car hit each other: how fast the player drove into it, m/s; less than 0 if they were driving away */
  rammed: (c: Vehicle, v: number) => void = () => {};
  /** what each of `cars` is when no more police than usual is about, by rank */
  private usual: { spec: Spec; paint: number[] | null }[] = [];
  /** Another car takes the place of this one, which nobody sees: a police car, or without `spec` the usual one. It comes onto the streets like all others. */
  trade(c: Vehicle, spec?: Spec) {
    const i = this.cars.indexOf(c),
      was = this.usual[c.rank];
    if (i < 0) return null;
    const n = (this.cars[i] = new Vehicle(spec ?? was.spec, c.rank, spec ? null : was.paint));
    c.off = true;
    c.pilot = c.flies = null;
    this.out = this.cars.filter(o => !o.off);
    return n;
  }
  /** a police car that is only there because the player is wanted */
  extra(c: Vehicle) {
    return c.spec.id === POLICE && this.usual[c.rank]?.spec.id !== POLICE;
  }
  /** a courier was knocked off his balance, by the player or by a car or tram: he falls off, see cycle/knocked.ts */
  felled: (c: Vehicle, player: boolean) => void = () => {};
  private set(c: Vehicle, off: boolean) { if (c.off === off) return; c.off = off; this.out = this.cars.filter(o => !o.off); }
  /** where the player is, driving or on foot */ focus: Place3;
  /** cars without a driver, which stay where they are */ left: Vehicle[] = [];
  /** the trams, if there are any */ trams: Trams | null = null; private get rail(): Vehicle[] { return this.trams ? this.trams.bodies : []; }
  /** seconds since the start: the clock of the traffic lights */ get clock() { return this.time; }
  /** everything on the streets that can be bumped into, without the car being driven */ solids(): Vehicle[] { return [...this.out, ...this.rail, ...this.left]; }
  /** The player gets out: the car they drove becomes one without a driver, in the same place, and `Car.on` false. */ leave(): Vehicle {
    this.alarm = false;
    const m = this.me, c = this.idle(m.profile, m.paint, m.x, m.z, m.yaw); c.y = m.y; c.pitch = m.pitch; c.roll = m.roll; c.vx = m.vx; c.vz = m.vz; c.w = m.w; c.v = m.speed; c.steer = m.steer; c.spin = m.spin; c.lag = m.spinR - m.spin; m.on = false; m.braking = m.reversing = false; m.hit = m.scrape = 0; m.hits.length = 0; this.shape(c); this.keep(c); return c; }
  /** The driver has been pulled out: this car no longer belongs to the traffic, which gets another one out of sight. */ empty(c: Vehicle) {
    const i = this.cars.indexOf(c); if (i < 0) return; this.cars[i] = new Vehicle(c.spec, c.rank, c.paint); this.out = this.cars.filter(o => !o.off); c.driverless = true; c.pilot = c.flies = null; c.brake = c.wait = c.lost = false; c.loose = c.blink = c.goal = c.acc = c.back = c.push = c.still = c.dodge = c.dodgeTo = c.calm = 0; c.path = []; c.passing = null; this.shape(c); this.keep(c); }
  /** A courier loses his bicycle: another in his clothes comes once he has gone, see cycle/afoot.ts. */
  unseat(c: Vehicle) {
    const i = this.cars.indexOf(c);
    if (i < 0) return;
    const n = this.cars[i] = new Vehicle(c.spec, c.rank, c.paint);
    n.slot = c.slot;
    n.jacket = c.jacket;
    n.turban = c.turban;
    c.off = true;
    this.out = this.cars.filter(o => !o.off);
  }
  /** he is about on foot, so there cannot be another one like him */
  private away(c: Vehicle) {
    return !!c.spec.cycle && this.folk.some(p => p.here && !p.aboard && p.guise?.slot === c.slot);
  }
  /** draws more than traffic: bicycles, and the boxes of couriers */ also: ((out: TrafficView) => void)[] = [];
  /** The player drives off in a car without a driver: it becomes the `Car`. */ take(c: Vehicle) {
    this.empty(c); this.left = this.left.filter(o => o !== c); c.held = c.rolling = false; const m = this.me; m.take(profile(c.spec.id), c.paint, c.x, c.z, c.yaw, c.y); m.y = c.y; m.pitch = c.pitch; m.roll = c.roll; m.steer = c.steer; m.spin = c.spin; m.spinR = c.spin + c.lag; }
  /** A parked car of the city becomes one without a driver. */ stand(id: string, paint: number[] | null, x: number, z: number, yaw: number, y: number): Vehicle { const c = this.idle(profile(id), paint, x, z, yaw, id); c.y = y; this.pose(c, 1, 1); this.shape(c); this.keep(c); return c; }
  /** The same only for the picture: it stays a parked car of the city, see game/nearcars.ts. */
  still(id: string, paint: number[] | null, x: number, z: number, yaw: number, y: number): Vehicle {
    const c = this.idle(profile(id), paint, x, z, yaw, id);
    c.y = y;
    this.pose(c, 1, 1);
    this.shape(c);
    return c;
  }
  shows: Vehicle[] = [];
  /** whether the ground around a place is loaded; without it a car without a driver neither moves nor changes */ ready: (x: number, z: number, r?: number) => boolean = () => true;
  /** headlights of the car being driven, 0 or 1 */ lamps = 0;
  private idle(p: Profile, paint: number[] | null, x: number, z: number, yaw: number, id = p.id) { const c = new Vehicle(this.specs.find(q => q.id === id) ?? specOf(p), 0, paint); if (id === p.id) c.iz = p.body.iz; c.driverless = true; c.off = false; c.x = x; c.z = z; c.yaw = yaw; return c; }
  private there(c: Vehicle) { return this.wld.here(c.x, c.z) && this.ready(c.x, c.z); }
  private shape(c: Vehicle) { const M: M4[] = []; this.models(c, M); return c.shown = M; }
  /** Adds a car to those that stand about. Of these there are at most SPARE besides the E36: the oldest goes that is far off and out of sight, or else the furthest. */
  private keep(c: Vehicle) {
    this.left.push(c); const f = this.focus, look = f.look ?? f.yaw; for (;;) { const l = this.left.filter(o => o.spec.id !== 'e36'); if (l.length <= SPARE) return; const free = l.filter(o => o !== c && !o.held).map(o => ({ o, dx: o.x - f.x, dz: o.z - f.z, d: Math.hypot(o.x - f.x, o.z - f.z) })); if (!free.length) return;
      const unseen = free.find(({ o, dx, dz, d }) => d > 80 && (!this.wld.here(o.x, o.z) || dx * Math.sin(look) + dz * Math.cos(look) < -.8 * d || this.wld.ray(f.x, f.z, dx / d, dz / d, d) < d - 6)), go = (unseen ?? free.reduce((a, b) => b.d > a.d ? b : a)).o; this.left = this.left.filter(o => o !== go); } }
  /** people on foot, whom drivers brake for; down = lying on the ground */ folk: { here: boolean; x: number; y: number; z: number; yaw: number; v: number; state: number; aboard?: boolean; guise?: Vehicle | null }[] = [];
  // ---------- the way ahead ----------
  private add(c: Vehicle, p: number[], v: number, turn: number, under = false, stop?: [number, number]) { const from = c.path.length; // a metre between points, so that a place on the path is simply its index
    let last = c.path.at(-1); for (let i = 0; i < p.length; i += 2) { const x = p[i], z = p[i + 1]; if (!last) { last = { x, z, v, ux: 0, uz: 1, turn, under }; c.path.push(last); continue; } for (let d = Math.hypot(x - last.x, z - last.z); d >= 1; d = Math.hypot(x - last.x, z - last.z)) { const ux: number = (x - last.x) / d, uz: number = (z - last.z) / d; last = { x: last.x + ux, z: last.z + uz, v, ux, uz, turn, under }; c.path.push(last); } } if (c.path.length > 1) { c.path[0].ux = c.path[1].ux; c.path[0].uz = c.path[1].uz; } if (stop) { const q = c.path[Math.min(c.path.length - 1, from + Math.floor(stop[0]))]; if (q) q.stop = stop[1]; } }
  /** seconds the player has been standing */ private parked = 0;
  /** whether something at height y is on the level of this lane, and not on the bridge above or in the street below */ private sameLevel(L: Lane, x: number, z: number, y = 0) { return Math.abs(this.wld.land(x, z, L.under ? -1e9 : undefined) - y) < 2.5; }
  private touches(L: Lane) { const p = L.p; for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i] - this.me.x, p[i + 1] - this.me.z) < 3.4 && this.sameLevel(L, p[i], p[i + 1], this.me.y)) return true; return false; } // drivers who can still choose go round a street that is blocked
  /** a car without a driver stands in the middle of the lane */ private shut(L: Lane) { const p = L.p; for (const o of this.left) for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i] - o.x, p[i + 1] - o.z) < 2 && (o.y === undefined || this.sameLevel(L, p[i], p[i + 1], o.y))) return true; return false; }
  private extend(c: Vehicle) {
    const had = c.path.length; while (c.path.length - c.s < 90) { const L = c.lane, ways = L.next.flatMap(n => { const to = this.wld.streets.lanes.get(n.to); return to ? [{ ...n, to }] : []; }); if (!ways.length) break; /* the city further on is not loaded yet */ const me = this.focus, far = Math.hypot(c.x - me.x, c.z - me.z) > 90, w = ways.map(n => { const p = n.to.p, d = Math.hypot(p[p.length - 2] - me.x, p[p.length - 1] - me.z); return (far ? Math.exp(-d / 45) + 1e-9 : 1) * (this.parked > 2 && this.touches(n.to) || this.shut(n.to) ? 1e-6 : 1); }); /* cars far away tend to turn towards the player, so that the streets around never stay empty */
      let r = this.rnd() * w.reduce((a, b) => a + b, 0), k = 0; while (k < w.length - 1 && (r -= w[k]) > 0) k++; const n = ways[k], to = n.to; this.add(c, n.p, Math.min(L.v, to.v), Math.abs(n.turn) > .5 ? Math.sign(n.turn) : 0, L.under || to.under); this.add(c, to.p, to.v, 0, to.under, to.stop); c.lane = to; }
    if (c.path.length === had) return;
    const cut = Math.floor(c.s) - 12; if (cut > 40) { c.path.splice(0, cut); c.s -= cut; }
    const P = c.path; for (let i = Math.max(2, Math.floor(c.s)); i < P.length - 2; i++) { const bend = Math.abs(wrap(Math.atan2(P[i + 2].ux, P[i + 2].uz) - Math.atan2(P[i - 1].ux, P[i - 1].uz))) / 3; P[i].v = Math.min(P[i].v, Math.max(2.4, Math.sqrt(2.3 / Math.max(bend, 1e-4)))); } for (let i = P.length - 2; i >= Math.floor(c.s); i--) P[i].v = Math.min(P[i].v, Math.sqrt(P[i + 1].v ** 2 + 2 * 1.9)); // slow down in time for bends
  }
  /** nothing to drive on ahead, because the city there is not loaded */
  private ends(c: Vehicle) { return c.path.length - c.s < 12; }
  private at(c: Vehicle, s: number, side = c.dodge): [number, number] { side += c.edge; const P = c.path, i = clamp(Math.floor(s), 0, P.length - 2), t = clamp(s - i, 0, 1), a = P[i], b = P[i + 1]; return [a.x + (b.x - a.x) * t - b.uz * side, a.z + (b.z - a.z) * t + b.ux * side]; } // side: metres to the right
  private start(c: Vehicle, L: Lane, from: number) { c.path = []; c.lane = L; this.add(c, L.p, L.v, 0, L.under, L.stop); c.s = clamp(from, 0, c.path.length - 1); c.passing = null; c.dodge = c.dodgeTo = c.still = c.push = c.back = c.yield = 0; c.lost = false; this.extend(c); }
  /** Places on a lane, ten metres apart, where a car can be put. Worked out once for each loaded lane. */ private spots = new WeakMap<Lane, Spot[]>();
  private spread(L: Lane) { let l = this.spots.get(L); if (l) return l; this.spots.set(L, l = []); let s = 0, due = 0; for (let i = 0; i + 3 < L.p.length; i += 2) { const x = L.p[i], z = L.p[i + 1], dx = L.p[i + 2] - x, dz = L.p[i + 3] - z, len = Math.hypot(dx, dz) || 1; for (; due < s + len; due += 10) if (!L.stop || due > L.stop[0] || due < L.stop[0] - 30) /* never right in front of a red light */ l.push({ lane: L, s: due, x: x + dx * (due - s) / len, z: z + dz * (due - s) / len }); s += len; } return l; }
  /** Puts a car on a free lane: at the start anywhere around the player, later only where the player cannot see it appear, and mostly up ahead when the player is moving. False: no such place now, the car stays as it was. */
  place(c: Vehicle, first = false, /** metres it would drive from there to the player: the shortest way wins, also from behind them; see game/chase.ts */ soon?: (L: Lane, s: number) => number) { if (this.away(c)) return false; const me = this.focus, fast = Math.hypot(me.vx, me.vz), ux = fast > 1 ? me.vx / fast : 0, uz = fast > 1 ? me.vz / fast : 0, lead = clamp((fast - 4) / 10, 0, 1), near = first ? 22 : soon ? 55 : 70 + fast, wide = first ? START : FAR; const found: { q: Spot; order: number; dx: number; dz: number; d: number }[] = [];
    for (const L of this.wld.streets.all) for (const q of this.spread(L)) { const dx = q.x - me.x, dz = q.z - me.z, d = Math.hypot(dx, dz); if (d < near || d > wide || !this.wld.here(q.x, q.z) || this.out.some(o => o !== c && Math.hypot(o.x - q.x, o.z - q.z) < (o.spec.cycle || c.spec.cycle ? 14 : 24)) || this.left.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 14) || this.rail.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 18)) continue; const ahead = (dx * ux + dz * uz) / d; if (!first && !soon && fast > 6 && ahead < 0) continue; /* it would be left behind at once */ found.push({ q, dx, dz, d, order: soon ? soon(L, q.s) * (1 - lead * ahead * .3) : this.rnd() - lead * ahead }); }
    found.sort((a, b) => a.order - b.order); let left = 24; const { path, lane, s, dodge, dodgeTo, still, push, back, lost } = c; // rays cost time: try a few now, others a tenth of a second later
    for (const { q, dx, dz, d } of found) { const back = soon && fast > 8 && d > 80 && (dx * ux + dz * uz) / d < -.8; /* nobody looks there */ if (!first && d < CLEAR && !back) { if (!left--) break; if (this.wld.ray(me.x, me.z, dx / d, dz / d, d) > d - 6) continue; }
      this.start(c, q.lane, q.s); if (this.ends(c)) continue; /* the city further on is not loaded */ const p = c.path[Math.floor(c.s)]; [c.x, c.z] = this.at(c, c.s); c.yaw = Math.atan2(p.ux, p.uz); c.v = Math.min(p.v * .8, c.top); c.tip = c.fell = c.stand = c.hurt = c.pool = 0; c.dead = false; c.smear = 1; c.rest = -1; c.cadence = c.v / c.spec.wheelR / GEAR; c.vx = p.ux * c.v; c.vz = p.uz * c.v; c.w = c.loose = c.steer = c.pitch = c.roll = 0; c.y = this.wld.groundH(c.x, c.z, q.lane.under ? -1e9 : undefined); this.set(c, false); return true; } Object.assign(c, { path, lane, s, dodge, dodgeTo, still, push, back, lost }); return false; }
  /** cars that may still be moved in this tenth of a second */ private moves = 0;
  /** Left behind: too far away, or behind a player who is driving off. Such a car is needed further on. */
  private behind(c: Vehicle) { const me = this.focus, far = Math.hypot(c.x - me.x, c.z - me.z), fast = Math.hypot(me.vx, me.vz); return far > REACH || fast > 6 && far > 90 && (c.x - me.x) * me.vx + (c.z - me.z) * me.vz < -.3 * far * fast && (c.vx * me.vx + c.vz * me.vz) / fast < fast - 2; }
  /** After a crash: the nearest lane that leads roughly the way the car now points. */
  private rejoin(c: Vehicle, turn = 1) { let best = 1e9, lane: Lane | undefined, from = 0; const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); this.wld.streets.all.forEach(L => { let s = 0; for (let i = 0; i + 3 < L.p.length; i += 2) { const x = L.p[i], z = L.p[i + 1], dx = L.p[i + 2] - x, dz = L.p[i + 3] - z, l = Math.hypot(dx, dz) || 1, q = Math.hypot(x - c.x, z - c.z) + 9 * (1 - turn * (dx * fx + dz * fz) / l); if (q < best && this.sameLevel(L, x, z, c.y)) { best = q; lane = L; from = s; } s += l; } }); if (turn < 0 && best > 6) return false; if (best > 45 || !lane) { c.lost = true; return false; } this.start(c, lane, from); return true; }
  // ---------- decisions, ten times a second ----------
  /** height of the car that asks: whoever is on a bridge above it or on the street below is not in its way */ private level = 0;
  private inside(b: Body, x: number, z: number, side: number, along: number) { if (b.y !== undefined && Math.abs(b.y - this.level) > 2.5) return false; const s = Math.sin(b.yaw), k = Math.cos(b.yaw), dx = x - b.x, dz = z - b.z; return Math.abs(dx * k - dz * s) < b.hw + side && Math.abs(dx * s + dz * k - b.zc) < b.hl + along; }
  /** the car being driven, if there is one */
  private player(): Body | null { const m = this.me; return !m.on ? null : { x: m.x, y: m.y, z: m.z, yaw: m.yaw, vx: m.vx, vz: m.vz, w: m.w, tops: m.profile.tops, ...m.body }; }
  /** what a car that flies can come down on around it: all cars but itself, parked ones too */
  roofs(c: Car): Box[] {
    const parked = (this.wld.parked?.near(c.x, c.z, 9) ?? []).map(p => {
      const { body, tops } = profile(p.id);
      return { x: p.x, y: p.y, z: p.z, yaw: p.yaw, vx: 0, vz: 0, hw: body.hw, hl: body.hl, zc: body.zc, tops, fixed: true };
    });
    const me = c === this.me ? null : this.player();
    return [...this.solids().filter(o => o.flies !== c && !o.spec.cycle), ...(me && !this.me.cycle ? [{ ...me, real: this.me }] : []), ...parked];
  }
  /** everything on the streets with an outline */ private all(me: Body | null): Body[] { return me ? [me, ...this.out, ...this.rail, ...this.left] : [...this.out, ...this.rail, ...this.left]; }
  private decide(c: Vehicle, me: Body | null) { this.level = c.y;
    if (this.ends(c)) { this.set(c, true); return; }
    const all = this.all(me), P = c.path, here = P[Math.floor(c.s)], f = c.spec.front; let v = Math.min(c.top, P[Math.min(P.length - 1, Math.floor(c.s + 1))].v); const reach = Math.min(P.length - 2 - c.s, 10 + c.v * 1.2 + c.v * c.v / 4), stopAt = (gap: number, speed = 0) => { v = Math.min(v, Math.sqrt(Math.max(0, speed * Math.abs(speed) + 2 * 2.6 * Math.max(0, gap)))); }; let blocked: Body | null = null; c.wait = false;
    for (let i = Math.max(0, Math.floor(c.s + f) - 1); i < Math.min(P.length, c.s + f + 45); i++) { const q = P[i]; if (q.stop === undefined) continue; const lit = lightsAt(this.time, q.stop), gap = i - c.s - f; if (lit & 4 || lit === 2 && gap > c.v * c.v / 6) { stopAt(gap - .4); c.wait = gap < 30; } else if (gap > -.8 && gap < c.v * c.v / 5 + 6 && this.full(c, i, all, me)) { stopAt(gap - .4); c.wait = true; } break; } // red, or amber with room left to brake; or green, but there is no room to get across
    for (const o of all) { if (o === c || Math.abs((o.y ?? c.y) - c.y) > 2.5 || Math.hypot(o.x - c.x, o.z - c.z) > reach + 12 + LOOK * Math.hypot(o.vx, o.vz)) continue; const mine = o === me;
      let gap = -1; for (let d = f * .5; d < reach + f; d += 1) { const [x, z] = this.at(c, c.s + d); if (this.inside(o, x, z, c.hw + .25, 0)) { gap = d - f; break; } } // something stands or drives on the lane ahead
      if (gap > -1) { const q = P[Math.min(P.length - 1, Math.floor(c.s + gap + f))], along = Math.max(0, o.vx * q.ux + o.vz * q.uz); stopAt(gap - 2.2 - c.v * .35, along); if (along < .5 && gap < 9) { blocked = o; if (!mine && (o as Vehicle).wait) c.wait = true; } continue; }
      const idle = (o as Vehicle).driverless; if (c.push > 0 || (idle ? Math.hypot(o.vx, o.vz) < .5 : !mine && ((o as Vehicle).rank > c.rank || ((o as Vehicle).wait || (o as Vehicle).rails && (o as Vehicle).after === c /* the tram stands because of it */) && (o as Vehicle).v < 1) && !(o as Vehicle).loose)) continue; // of two cars that would meet, one always goes first
      const go = Math.max(c.v, 2.5), fast = mine ? Math.hypot(o.vx, o.vz) : Math.max((o as Vehicle).v, 1.5); if (mine && fast < 1.5) continue;
      for (let t = .3; t < (mine ? 2 : LOOK); t += .3) { const d = go * t, [x, z] = this.at(c, c.s + d), oo = mine || idle /* it has no path */ || (o as Vehicle).pilot || (o as Vehicle).loose ? [o.x + o.vx * t, o.z + o.vz * t] : this.at(o as Vehicle, (o as Vehicle).s + fast * t); if ((o as Vehicle).rails ? !this.inside(o, x - oo[0] + o.x, z - oo[1] + o.z, c.hw + .3, c.hl + .6) /* too long for a circle */ : Math.hypot(oo[0] - x, oo[1] - z) > c.hl + 1.1) continue; const q = P[Math.min(P.length - 1, Math.floor(c.s + d))], same = (o.vx * q.ux + o.vz * q.uz) / (Math.hypot(o.vx, o.vz) || 1); if (Math.abs(same) > .85) { if (same > 0) continue; /* oncoming in its own lane */ if (Math.abs((oo[0] - x) * q.uz - (oo[1] - z) * q.ux) > 1.9) continue; } const room = d - f - 3.4; if (room > c.v * c.v / 9 - .5 && room > 0) stopAt(room); break; } }
    for (const p of this.folk) { if (!p.here || p.aboard || Math.abs(p.y - c.y) > 2.5 || Math.hypot(p.x - c.x, p.z - c.z) > reach + 6) continue; const nx = p.x + Math.sin(p.yaw) * p.v, nz = p.z + Math.cos(p.yaw) * p.v; for (let d = f + .3; d < reach + f; d += .8) { const [x, z] = this.at(c, c.s + d); if (Math.min(Math.hypot(p.x - x, p.z - z), Math.hypot(nx - x, nz - z)) > c.hw + .55) continue; stopAt(d - f - 1.6); if (p.v < .1 && p.state === 3) { if (d - f < 6) blocked = { x: p.x, z: p.z, yaw: 0, vx: 0, vz: 0, w: 0, hw: .8, hl: .8, zc: 0, mass: 70, iz: 10 }; } else if (d - f < 8) c.wait = true; break; } } // people on the road, or about to step in front
    const walker = this.folk[0]; if (walker?.here && !walker.aboard && Math.abs(walker.y - c.y) < 2.5 && walker.state !== 3 && c.back <= 0 && Math.hypot(walker.x - c.x, walker.z - c.z) < reach + 14) { // the player on foot is watched more closely: whoever will be on this lane within the next seconds is let across
      const sx = Math.sin(walker.yaw) * walker.v, sz = Math.cos(walker.yaw) * walker.v; let near = 1e9; for (let d = f - .5; d < reach + f; d += .8) { const [x, z] = this.at(c, c.s + d), px = walker.x - x, pz = walker.z - z, t = walker.v > .1 ? clamp(-(px * sx + pz * sz) / (walker.v * walker.v), 0, WATCH) : 0; if (Math.hypot(px + sx * t, pz + sz * t) < c.hw + .75) { near = d; break; } }
      if (near < 1e9) { const gap = near - f; stopAt(gap - 2.2); if (gap < 2.4) v = 0; if (gap < 14) c.wait = true; } }
    c.after = blocked; if (c.wait && ring(c.after, o => o === c)) c.wait = false; // they wait for each other, not for a light: one has to find a way
    // a courier ahead rides slower: move over and pass him, if there is road and nobody comes the other way
    if (!c.spec.cycle && !c.dodgeTo && c.back <= 0 && !c.wait) { const slow = this.out.find(o => o.spec.cycle && o.loose <= 0 && !o.wait && Math.hypot(o.x - c.x, o.z - c.z) < 26 && Math.cos(o.yaw - c.yaw) > .9 && (o.x - c.x) * Math.sin(c.yaw) + (o.z - c.z) * Math.cos(c.yaw) > f && this.ahead(c, o, 26)); if (slow) { const go = Math.max(c.v, 5); let ok = true; for (let d = 2; d < 46 && ok; d += 2) { const [x, z] = this.at(c, c.s + d, PASS), q = P[Math.min(P.length - 1, Math.floor(c.s + d))], t = d / go; ok = !q.turn && !(q.stop !== undefined && d < 30) && this.wld.field(0, x, z, c.y) > .8 && !all.some(o => o !== c && !(o as Vehicle).spec?.cycle && (this.inside(o, x, z, c.hw + .2, .5) || this.inside(o, x - o.vx * t, z - o.vz * t, c.hw + .2, 2))); } if (ok) { c.dodgeTo = PASS; c.passing = slow; } } }
    // around something that does not move: out to the left, or to the right, if there is road and nobody on it
    c.still = c.v < .4 && c.back <= 0 && !c.wait ? c.still + .1 : 0; c.push = Math.max(0, c.push - .1); if (blocked && c.still > (blocked === me ? 3 : 1.6) && !c.dodgeTo && Math.hypot(blocked.vx, blocked.vz) < .3) for (const side of [-2.7, 2.7, -3.4]) { let ok = true; for (let d = 2; d < 30 && ok; d += 1.5) { const [x, z] = this.at(c, c.s + d, side); ok = this.wld.field(0, x, z, c.y) > .8 && !all.some(o => o !== c && this.inside(o, x + o.vx * d * .3, z + o.vz * d * .3, c.hw + .15, .4)); } if (ok) { c.dodgeTo = side; if (!c.spec.cycle) c.back = 1.4; break; } }
    if (c.dodgeTo) { let free = true; for (let d = -7; d < 15; d += 1) { const [x, z] = this.at(c, c.s + d, 0); for (const o of all) if (o !== c && this.inside(o, x, z, c.hw + .3, .5)) free = false; } if (free) { c.dodgeTo = 0; c.passing = null; } v = Math.min(v, c.passing && c.passing.loose <= 0 ? 10 : 5); }
    // It stands in the way of a tram that stands in its way, perhaps with others in between: only the car can go back. Those behind it make room, see `drive`, and then it lets the tram go first
    const front = blocked as Vehicle | null; c.yield = Math.max(0, c.yield - .1);
    if (front && c.still > 2.5 && c.yield <= 0 && front.rails && ring(front, o => o === c)) c.yield = 7;
    if (c.yield > 4) c.back = Math.max(c.back, .25); else if (c.yield > 0) v = 0;
    if (c.still > 7 && c.push <= 0) { c.push = 3; } if (blocked && c.still > 9 && c.still < 9.15) this.rejoin(c, -1); // nobody gets past: turn round, if the street allows it
    c.goal = v; let turn = 0; for (let d = 0; d < 24; d += 2) turn ||= P[Math.min(P.length - 1, Math.floor(c.s + d))].turn; c.blink = c.dodgeTo ? Math.sign(c.dodgeTo) : turn || (here.turn ?? 0);
    const eye = this.focus, look = eye.look ?? eye.yaw, far = Math.hypot(c.x - eye.x, c.z - eye.z); if (this.behind(c)) { if (this.moves-- > 0) this.place(c); } else if (c.lost || c.still > 14) { const dx = c.x - eye.x, dz = c.z - eye.z; if (far > 30 && this.wld.ray(eye.x, eye.z, dx / far, dz / far, far) < far - 6 || far > 14 && c.still > 20 && dx * Math.sin(look) + dz * Math.cos(look) < -.8 * far /* behind the camera */) this.place(c); else if (c.lost) { c.lost = false; c.loose = 4; } }
  }
  /** Somebody stands on its way across the junction, whose stop line is point i of its path. Whoever drives in all the same stands in the way of the others, and in the end nobody gets out. A car without a driver does not count, because it stays: drivers go around it. */
  private full(c: Vehicle, i: number, all: Body[], me: Body | null) {
    const end = Math.min(c.path.length - 1, i + ACROSS + 2 * c.hl);
    for (const o of all) {
      const v = o as Vehicle;
      if (o === c || o === me || v.dead || v.driverless && !v.rails || Math.hypot(o.vx, o.vz) > 1 || Math.hypot(o.x - c.path[i].x, o.z - c.path[i].z) > end - i + o.hl) continue;
      for (let s = i + 1; s < end; s++) { const [x, z] = this.at(c, s, 0); if (this.inside(o, x, z, c.hw + .2, 0)) return true; }
    }
    return false;
  }
  /** whether b is on the way of a, up to `far` metres on */
  private ahead(a: Vehicle, b: Body, far: number) { for (let d = a.spec.front; d < far; d += 1) { const [x, z] = this.at(a, a.s + d); if (this.inside(b, x, z, a.hw + .25, 0)) return true; } return false; }
  // ---------- movement, 120 times a second ----------
  step(dt: number) {
    for (const l of [this.out, this.left]) for (const c of l) if (!c.held && (c.open[0] || c.open[1])) c.open = c.open.map(a => Math.max(0, a - dt * 4)); // a door left open falls shut
    this.time += dt; const on = this.cars.length > 0, me = this.player(); if (on) { this.arrive(); this.go(dt, me); this.trams?.step(dt, me); for (const t of this.rail) { const x = t.x, z = t.z, yaw = t.yaw, v = t.v, hit = (o: Body) => Math.hypot(t.x - o.x, t.z - o.z) < t.hl + o.hl + 2; if (me && hit(me)) this.crash(t, me, true); for (const o of [...this.out, ...this.left]) if (hit(o)) this.crash(o, t, false); if (Math.abs(t.v - v) > .15) this.trams!.struck(t); /* not for a car that only leans on it */ t.x = x; t.z = z; t.yaw = yaw; /* nothing pushes it off the rails */ } } if (!this.left.length) return;
    const near = this.left.filter(c => this.there(c)); for (const c of near) this.settle(c, dt); if (on) for (const c of this.out) for (const o of near) if (Math.hypot(c.x - o.x, c.z - o.z) < c.hl + o.hl + 1) this.crash(c, o, false);
    near.forEach((c, i) => { if (me && Math.hypot(c.x - me.x, c.z - me.z) < c.hl + me.hl + 1) this.crash(c, me, true); for (let k = i + 1; k < near.length; k++) { const o = near[k]; if (Math.hypot(c.x - o.x, c.z - o.z) < c.hl + o.hl + 1) this.crash(c, o, false); } });
  }
  /** the player has just jumped to another place, and the streets there are still to be filled */ private jumped = false; private lastX = NaN; private lastZ = NaN;
  /** After a jump all cars are far away. As at the start they are put anywhere around the player, also in sight, all at once and as soon as the city there is loaded. */
  private arrive() {
    const me = this.focus; if (Math.hypot(me.x - this.lastX, me.z - this.lastZ) > JUMP) this.jumped = true; this.lastX = me.x; this.lastZ = me.z; if (!this.jumped || !this.ready(me.x, me.z, this.wld.T / 2)) return; this.jumped = false;
    const gone = this.cars.filter(c => !c.held && !c.pilot && (c.off || !this.wld.here(c.x, c.z) || Math.hypot(c.x - me.x, c.z - me.z) > START)); for (const c of gone) this.set(c, true); for (const c of gone) this.place(c, true);
  }
  /** those with a driver, and the couriers */
  private go(dt: number, me: Body | null) {
    if ((this.think += dt) >= .1) { this.think = 0; this.moves = this.jumped ? 0 : 3; this.parked = me && Math.hypot(me.vx, me.vz) < .5 ? this.parked + .1 : 0; for (const c of this.cars) { if (c.pilot) continue; if (c.held && !c.off) c.goal = c.still = c.blink = 0; else if (c.off || !this.wld.here(c.x, c.z)) { if (this.away(c) || !(this.moves-- > 0 && this.place(c))) this.set(c, true); } else if (c.dead) { if (this.moves > 0 && this.behind(c)) { this.moves--; this.place(c); } } else if (c.loose <= 0) this.decide(c, me); } }
    for (const c of this.out) { if (c.pilot) { c.pilot.step(dt); continue; } const v0 = c.v; if (c.loose > 0) this.slide(c, dt); else if (c.held) this.hold(c, dt); else this.drive(c, dt); c.acc += (clamp((c.v - v0) / dt, -9, 9) - c.acc) * Math.min(1, dt * 7); c.brake = !c.dead && c.loose > 0 || c.acc < -.7 && c.v > .2 || c.v < .15 && c.goal < .5; c.spin += c.v / c.spec.wheelR * dt; if (c.spec.cycle) { this.pedal(c, dt); c.tip = clamp(c.tip + (c.dead ? 3.4 : c.fell && c.loose > .9 ? 2.6 : -1.3) * dt, 0, 1); if (!c.tip) c.fell = 0; } if (c.loose > 0 || c.back > 0 || Math.abs(c.dodge) > .5) this.walls(c);
      this.pose(c, Math.min(1, dt * 14), Math.min(1, dt * 9), c.loose <= 0); if (this.wld.field(2, c.x, c.z) > .6) c.lost = true, c.loose = Math.min(c.loose, .01); }
    for (const c of this.out) { if (me && Math.hypot(c.x - me.x, c.z - me.z) < c.hl + me.hl + 1) this.crash(c, me, true); for (const o of this.out) if (o.rank > c.rank && Math.hypot(c.x - o.x, c.z - o.z) < c.hl + o.hl + 1) this.crash(c, o, false); }
  }
  /** Height and lean follow the ground under the wheels: u, k = how much of the way in this step. calm: it drives on a street, which is never steep; the ground has a gap of a metre or two at the end of some bridges, and a car must not fall through it. Where its way does not pass under any bridge it stays on top, whatever its height. */
  private pose(c: Vehicle, u: number, k: number, calm = false) { const most = calm ? k / 9 * (.5 + c.v * .25) : 1e9, lean = calm ? .25 : 9, y = calm && c.path.length && !c.path[Math.min(c.path.length - 1, Math.floor(c.s))].under ? undefined : c.y; const g = (a: number, b: number) => this.wld.groundH(c.x + a * Math.cos(c.yaw) + b * Math.sin(c.yaw), c.z - a * Math.sin(c.yaw) + b * Math.cos(c.yaw), y), T = c.spec.track / 2, A = c.spec.axle, fl = g(T, A), fr = g(-T, A), rl = g(T, -A), rr = g(-T, -A); c.y += clamp(((fl + fr + rl + rr) / 4 - c.y) * u, -most, most); c.pitch += (clamp(Math.atan2((rl + rr - fl - fr) / 2, 2 * A), -lean, lean) - c.acc * .006 - c.pitch) * k; c.roll += ((c.spec.cycle ? -Math.atan(clamp(c.v * c.w, -5, 5) / 9.8) /* one track: the ground has no slope across it, and atan2 would make 90 degrees of a rounding error */ : clamp(Math.atan2((fl + rl - fr - rr) / 2, 2 * T), -lean, lean) + clamp(c.v * c.w, -8, 8) * .006) - c.roll) * k; }
  /** The player has hold of the door: it brakes, and then stands. */
  private hold(c: Vehicle, dt: number) { c.goal = 0; c.v -= clamp(c.v, -7.5 * dt, 7.5 * dt); c.w = c.v * Math.tan(c.steer) / (2 * c.spec.axle); c.yaw += c.w * dt; c.vx = Math.sin(c.yaw) * c.v; c.vz = Math.cos(c.yaw) * c.v; c.x += c.vx * dt; c.z += c.vz * dt; }
  /** A car without a driver: pushed, it slides until it stands, and goes nowhere by itself. */
  private settle(c: Vehicle, dt: number) {
    if (c.vx || c.vz || c.w) c.calm = 0; else if ((c.calm += dt) > 1) return; const { x, z } = c; if (!coast(c, dt)) this.rub(c, dt); if (this.wld.field(2, c.x, c.z, c.y) > .2 && this.wld.field(2, x, z) <= .2) { c.x = x; c.z = z; c.vx = c.vz = c.w = c.v = 0; } /* it stops at the edge of the canal */ this.walls(c); this.pose(c, Math.min(1, dt * 14), Math.min(1, dt * 9)); }
  /** A courier's feet: he pedals to keep his speed, lets the bicycle roll with level pedals to slow down, and puts a foot on the road when he stands. */
  private pedal(c: Vehicle, dt: number) { const down = c.v < .3 && c.loose <= 0 && !c.tip && (c.lost || c.goal < .3); c.stand = clamp(c.stand + (down ? 2.4 : -2.6) * dt, 0, 1); if (c.loose > 0) { c.cadence = 0; c.rest = -1; return; }
    if (c.rest < 0 && c.acc < -.6 && c.v > .3) { c.rest = (((Math.PI / 2 - c.crank) % Math.PI) + Math.PI) % Math.PI; if (c.rest < c.cadence * .17) c.rest += Math.PI; /* too near to stop there gently */ } else if (c.rest >= 0 && c.acc > -.15 && (c.goal > .3 || c.v < .05)) c.rest = -1;
    if (c.rest < 0) c.cadence += (Math.max(0, c.v) / c.spec.wheelR / GEAR - c.cadence) * Math.min(1, dt * 5); else { c.cadence = Math.min(c.cadence, c.rest * 6); c.rest -= c.cadence * dt; } c.crank = (c.crank + c.cadence * dt) % (2 * Math.PI); }
  private drive(c: Vehicle, dt: number) { this.level = c.y;
    if (c.lost) { c.v = c.vx = c.vz = 0; return; } const ahead = 2.6 + c.v * .42, P = c.path; c.dodge += clamp(c.dodgeTo - c.dodge, -dt * 1.5, dt * 1.5); if (c.path.length - c.s < 70) { this.extend(c); if (this.ends(c)) { this.set(c, true); return; } }
    { const i = Math.floor(c.s), q = P[Math.min(P.length - 1, i + 1)]; c.s = clamp(c.s + clamp((c.x - (P[i].x + (q.x - P[i].x) * (c.s - i))) * q.ux + (c.z - (P[i].z + (q.z - P[i].z) * (c.s - i))) * q.uz, -.5, .5), 0, P.length - 3); } const [x, z] = this.at(c, c.s + ahead), off = wrap(Math.atan2(x - c.x, z - c.z) - c.yaw), D = Math.max(1.5, Math.hypot(x - c.x, z - c.z)), wb = 2 * c.spec.axle;
    if (!c.spec.cycle && c.back <= 0 && Math.abs(off) > 1.15 && c.v < 1.5) c.back = 2.4; let want = c.goal, bend = clamp(2 * Math.sin(clamp(off, -1.5, 1.5)) / D, c.spec.cycle ? -.6 : -.21, c.spec.cycle ? .6 : .21); if (c.back > 0) { c.back -= dt; want = -1.6; bend = -Math.sign(off) * .18 * +(Math.abs(off) > .35); const bx = c.x - Math.sin(c.yaw) * (c.spec.rear + 1.2), bz = c.z - Math.cos(c.yaw) * (c.spec.rear + 1.2); const near = this.all(this.player()).filter(o => o !== c && this.inside(o, bx, bz, .9, .3)); if (c.yield > 4) for (const o of this.out) if (near.includes(o) && o.yield <= 0 && o.v < .5) o.yield = 7; if (this.wld.field(0, bx, bz, c.y) < .3 || near.length || this.folk[0]?.here && !this.folk[0].aboard && Math.abs(this.folk[0].y - c.y) < 2.5 && Math.hypot(this.folk[0].x - bx, this.folk[0].z - bz) < 1.6) c.back = 0; }
    const st = Math.atan(bend * wb); c.steer += clamp(st - c.steer, -dt * 1.6, dt * 1.6); c.v += clamp(want - c.v, -dt * (want < c.v - 3 ? 7.5 : 4), dt * (c.v < 8 ? 2.1 : 1.3)); if (want === 0 && c.v < .05) c.v = 0; c.w = c.v * Math.tan(c.steer) / wb; c.yaw += c.w * dt; c.vx = Math.sin(c.yaw) * c.v; c.vz = Math.cos(c.yaw) * c.v; c.x += c.vx * dt; c.z += c.vz * dt;
  }
  /** Pushed by a collision: all wheels braked, sliding until it stands; then the driver needs a moment. */
  private slide(c: Vehicle, dt: number) { const V = this.rub(c, dt); if (V < .3 && !c.dead) { c.loose -= dt; if (c.loose <= 0) { c.loose = c.v = c.vx = c.vz = c.w = 0; c.goal = c.hurt = c.pool = 0; c.smear = 1; this.rejoin(c); } } }
  /** One step of sliding on locked wheels. Returns how fast it was. */
  private rub(c: Vehicle, dt: number) { const V = Math.hypot(c.vx, c.vz), k = V > 0 ? Math.max(0, 1 - 6.2 * dt / V) : 0; c.vx *= k; c.vz *= k; c.w *= Math.max(0, 1 - 3.2 * dt); c.w = Math.abs(c.w) < 1.2 * dt ? 0 : c.w - Math.sign(c.w) * 1.2 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.yaw += c.w * dt; c.v = c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw); return V; }
  /** Walls and posts, as four circles along the car. */
  private walls(c: Vehicle) { const w = this.wld, S = w.segs, C = w.circles, s = Math.sin(c.yaw), k = Math.cos(c.yaw), r = c.hw, hit = (px: number, pz: number, nx: number, nz: number, deep: number) => { c.x += nx * deep; c.z += nz * deep; const rx = px - c.x, rz = pz - c.z, vn = (c.vx + c.w * rz) * nx + (c.vz - c.w * rx) * nz; if (vn >= 0) return; const rn = rz * nx - rx * nz, j = -vn * 1.2 / (1 / c.mass + rn * rn / c.iz); c.vx += nx * j / c.mass; c.vz += nz * j / c.mass; c.w += rn * j / c.iz; if (c.back > 0) c.back = 0; if (c.loose <= 0) c.v = c.vx * s + c.vz * k; };
    for (let q = 0; q < 4; q++) { const d = c.zc + (c.hl - r) * (q / 1.5 - 1), x = c.x + s * d, z = c.z + k * d; this.near.clear(); for (const i of w.near(w.segGrid, x, z, r, this.near, c.y)) { const o = i * 4, dx = S[o + 2] - S[o], dz = S[o + 3] - S[o + 1], t = clamp(((x - S[o]) * dx + (z - S[o + 1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), nx = x - S[o] - dx * t, nz = z - S[o + 1] - dz * t, l = Math.hypot(nx, nz); if (l < r && l > 1e-6) hit(x - nx / l * r, z - nz / l * r, nx / l, nz / l, r - l); }
      this.near.clear(); for (const i of w.near(w.cirGrid, x, z, r, this.near, c.y)) { const o = i * 3, nx = x - C[o], nz = z - C[o + 1], l = Math.hypot(nx, nz), R = r + C[o + 2]; if (l >= R || l <= 1e-6) continue; const v = -(c.vx * nx + c.vz * nz) / l, cost = c.spec.cycle ? 0 /* a bicycle breaks nothing */ : w.loose?.strike(i, v, -nx / l, -nz / l) ?? 0; if (!cost) hit(x - nx / l * r, z - nz / l * r, nx / l, nz / l, R - l); else { /* it gives way, and slows the car */ const dv = Math.min(cost / c.mass, v * .8); c.vx += nx / l * dv; c.vz += nz / l * dv; if (c.loose <= 0) c.v = c.vx * s + c.vz * k; } } } }
  /** Two boxes: the shallowest overlap decides the direction, then both share the blow by weight. */
  private crash(a: Vehicle, b: Body, player: boolean) {
    const high = b.y !== undefined && Math.abs(b.y - a.y) > 2.5;
    const up = [[player ? this.me : (b as Vehicle).flies, b, a], [a.flies, a, b]] as [Car | null, Body, Body][];
    const aloft = up.filter(([c]) => c && !c.cycle && c.above.aloft);
    // whoever is in the air may be above the other one, or come down on it; of two that fly, the upper one
    const top = aloft.length > 1 && aloft[1][0]!.y > aloft[0][0]!.y ? aloft[1] : aloft[0];
    if (top) {
      const [c, r, o] = top as [Car, Body, Body];
      const { on, hit } = c.above.meet(o as Box);
      const under = o instanceof Vehicle ? o : null;
      const rider = under ? under.spec.cycle : this.me.cycle;
      if ((on || hit) && rider) {
        // nobody lands on a rider: he is knocked over
        this.bump(a, b, player);
        if (!under) this.me.hit = Math.max(this.me.hit, -c.vy);
        return;
      }
      if (on) {
        Object.assign(c, { x: r.x, z: r.z, vx: r.vx, vz: r.vz, w: r.w });
        const fell = c.above.press(on, o as Box);
        Object.assign(r, { vx: c.vx, vz: c.vz, w: c.w });
        if (under) this.startle(under, fell);
        else Object.assign(this.me, { vx: o.vx, vz: o.vz, w: o.w });
        if (player && r === b) Object.assign(this.me, { vx: b.vx, vz: b.vz, w: b.w });
      }
      else if (under && c.above.floor === o) this.startle(under, 0);
      if (!hit) return;
      const { hl, zc } = o;
      const { vx, vz } = r;
      [o.hl, o.zc] = [(hit[1] - hit[0]) / 2, (hit[1] + hit[0]) / 2];
      this.bump(a, b, player);
      [o.hl, o.zc] = [hl, zc];
      c.above.trip(r.vx - vx, r.vz - vz, hit[2]);
      return;
    }
    if (high) return;
    this.bump(a, b, player);
  }
  /** something lies on this car: its driver stops */
  private startle(c: Vehicle, fell: number) {
    c.calm = 0;
    if (!c.driverless && !c.pilot) c.loose = Math.max(c.loose, 0.6 + Math.min(2.5, fell * 0.5));
  }
  private bump(a: Vehicle, b: Body, player: boolean) {
    this.level = (a.y + (b.y ?? a.y)) / 2;
    const ax = [Math.cos(a.yaw), -Math.sin(a.yaw)], az = [Math.sin(a.yaw), Math.cos(a.yaw)], bx = [Math.cos(b.yaw), -Math.sin(b.yaw)], bz = [Math.sin(b.yaw), Math.cos(b.yaw)], ca = [a.x + az[0] * a.zc, a.z + az[1] * a.zc], cb = [b.x + bz[0] * b.zc, b.z + bz[1] * b.zc], d = [ca[0] - cb[0], ca[1] - cb[1]], dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1]; let deep = 1e9, n = [0, 0];
    for (const q of [ax, az, bx, bz]) { const e = Math.abs(dot(ax, q)) * a.hw + Math.abs(dot(az, q)) * a.hl + Math.abs(dot(bx, q)) * b.hw + Math.abs(dot(bz, q)) * b.hl - Math.abs(dot(d, q)); if (e <= 0) return; if (e < deep) { deep = e; const s = Math.sign(dot(d, q)) || 1; n = [q[0] * s, q[1] * s]; } } // n points from b to a
    let px = 0, pz = 0, m = 0; const corners = (c: number[], x: number[], z: number[], o: Body, t: Body) => { for (const i of [-1, 1]) for (const j of [-1, 1]) { const X = c[0] + x[0] * o.hw * i + z[0] * o.hl * j, Z = c[1] + x[1] * o.hw * i + z[1] * o.hl * j; if (this.inside(t, X, Z, .02, .02)) { px += X; pz += Z; m++; } } }; corners(ca, ax, az, a, b); corners(cb, bx, bz, b, a); if (m) { px /= m; pz /= m; } else { px = (ca[0] + cb[0]) / 2; pz = (ca[1] + cb[1]) / 2; }
    for (const c of [player ? this.me : (b as Vehicle).flies, a.flies]) if (c) deep = c.above.aside(deep);
    const M = a.mass + b.mass, ka = b.mass / M, kb = a.mass / M; a.x += n[0] * deep * ka; a.z += n[1] * deep * ka; b.x -= n[0] * deep * kb; b.z -= n[1] * deep * kb; a.calm = 0; if (!player) (b as Vehicle).calm = 0; const ra = [px - a.x, pz - a.z], rb = [px - b.x, pz - b.z], rel = [a.vx + a.w * ra[1] - b.vx - b.w * rb[1], a.vz - a.w * ra[0] - b.vz + b.w * rb[0]], vn = dot(rel, n), T = [-n[1], n[0]], vt = dot(rel, T);
    if (player && vn < -2 && a.spec.id === POLICE && !a.driverless) this.rammed(a, b.vx * n[0] + b.vz * n[1]);
    if (vn < 0) { const arm = (r: number[], q: number[]) => r[1] * q[0] - r[0] * q[1], eff = (q: number[]) => 1 / a.mass + 1 / b.mass + arm(ra, q) ** 2 / a.iz + arm(rb, q) ** 2 / b.iz, j = -vn * 1.18 / eff(n), jt = clamp(-vt / eff(T), -j * .35, j * .35), J = [n[0] * j + T[0] * jt, n[1] * j + T[1] * jt], hard = -vn, side = (c: Body, s: number) => Math.sign((n[0] * Math.cos(c.yaw) - n[1] * Math.sin(c.yaw)) * s) || 1; a.vx += J[0] / a.mass; a.vz += J[1] / a.mass; a.w = clamp(a.w + arm(ra, J) / a.iz, -4, 4); b.vx -= J[0] / b.mass; b.vz -= J[1] / b.mass; b.w = clamp(b.w - arm(rb, J) / b.iz, -4, 4);
      const upset = (c: Vehicle, s: number, by: Body) => { if (c.driverless || c.pilot) { c.v = c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw); return; } if (c.spec.cycle && hard > 1.2) { c.fell ||= side(c, s); c.loose = Math.max(c.loose, 4.5); if (player || !(by as Vehicle).spec.cycle) this.felled(c, player); } /* knocked off his balance */ if (player && c.spec.cycle && hard > 2.2 && !this.me.cycle /* two bicycles only fall over */) { c.hurt = Math.max(c.hurt, hard); if (hard > DEADLY) { c.dead = true; c.wait = false; c.v = 0; } this.struck(c, hard, px, pz, n[0], n[1]); } if (hard > .5) c.loose = Math.max(c.loose, 1.2 + Math.min(2.5, hard * .4)); else if (c.loose <= 0) /* a car that only leans on it does not keep it from driving on */ c.v = c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw); }; upset(a, 1, b); if (!player) upset(b as Vehicle, -1, a);
      if (!player && hard > .6 && this.me.on && (a.driverless || (b as Vehicle).driverless)) { const q = this.me, d = Math.hypot(px - q.x, pz - q.z); if (d < 25 && q.hits.length < 8) q.hits.push({ v: hard * .4 * (1 - d / 25), kind: 1, side: clamp(-((px - q.x) * Math.cos(q.yaw) - (pz - q.z) * Math.sin(q.yaw)) / 6, -1, 1) }); } // heard from the wheel, not felt
      if (player) { const q = this.me, side = -((px - q.x) * Math.cos(q.yaw) - (pz - q.z) * Math.sin(q.yaw)) / q.body.hw; if (hard > .45 && q.hits.length < 8) q.hits.push({ v: hard, kind: 1, side: clamp(side, -1, 1) }); if (a.spec.cycle && hard > 2.2 && q.hits.length < 8) q.hits.push({ v: hard, kind: FLESH, side: clamp(side, -1, 1) }); q.hit = Math.max(q.hit, hard); } }
    if (player) { const q = this.me, along = Math.abs(vt); if (along > q.scrape) { q.scrape = along; q.scrapeKind = 1; } q.x = b.x; q.z = b.z; q.vx = b.vx; q.vz = b.vz; q.w = b.w; } }
  /** Matrices, lamps and outlines for the renderer: the traffic, then the car being driven, then those without a driver. The E36 has a model of its own and is not in these lists. Lamps: 1 braking, 2 left and 4 right indicator, 8 reversing, 16 lights off, 32 lights on also by day, 64 blue and red lamps flashing. */
  /** key H: the police car the player drives flashes its lamps and sounds its siren. All other police cars, in traffic or left behind, are dark and silent. */
  alarm = false;
  /** Is the siren heard now? */
  get siren() {
    return this.alarm && this.me.on && this.me.profile.id === POLICE;
  }
  view(): TrafficView { const out: TrafficView = { ids: [], first: [], parts: [], owner: [], lit: [], paint: [], mats: [], lamps: [], at: [], e36: null, lights: Array.from({ length: 8 }, (_, k) => lightsAt(this.time, k)), beacons: [] }, police = (id: string, x: number, y: number, z: number, yaw: number) => { if (id !== POLICE || !this.alarm) return 0; out.beacons.push(x, y, z, yaw); return 64; }, on = this.time * 1.45 % 1 < .5; for (const c of this.out) { if (c.spec.cycle) continue; /* cycle/couriers.ts draws them */ const j = out.ids.length; out.first.push(out.mats.length); out.parts.push(c.spec.parts ? [BODY, ...c.spec.parts] : partsOf(c.spec).shut);
      out.lit.push(j); const S = c.spec; out.ids.push(S.id); this.models(c, out.mats); this.hang(c, out, j); while (out.paint.length < out.mats.length) out.paint.push(c.paint); const both = c.loose > 0, turn = c.blink; out.lamps.push(+c.brake + (on && (both || turn < 0) ? 2 : 0) + (on && (both || turn > 0) ? 4 : 0) + (c.v < -.2 ? 8 : 0) + (c.pilot ? 64 : 0)); if (c.pilot) out.beacons.push(c.x, c.y, c.z, c.yaw); out.at.push(c.x, c.y, c.z, c.yaw, S.width / 2, S.front, S.rear, +c.brake); while (out.owner.length < out.mats.length) out.owner.push(j); }
    const add = (id: string, paint: number[] | null, mats: M4[], lamps: number, c: Vehicle | null, ...at: number[]) => { const j = out.ids.length; out.first.push(out.mats.length); out.parts.push(this.pieces(id).shut); out.lit.push(j); out.ids.push(id); out.mats.push(...mats); if (c) this.hang(c, out, j); else if (this.crewed(id) && id in this.doors) { out.parts[j] = this.pieces(id).open; this.doorsAt({ open: [0, 0], spec: { id } }, mats[0], out.mats); } while (out.paint.length < out.mats.length) out.paint.push(paint); out.lamps.push(lamps); out.at.push(...at); while (out.owner.length < out.mats.length) out.owner.push(j); };
    const m = this.me; if (m.on && m.profile.id !== 'e36' && !m.cycle) { const B = m.body, lit = this.lamps > 0; add(m.profile.id, m.paint, m.matrices(), +m.braking + (m.reversing ? 8 : 0) + (lit ? 32 : 16) + police(m.profile.id, m.x, m.y, m.z, m.yaw), null, m.x, m.y, m.z, m.yaw, B.hw, B.hl + B.zc, B.hl - B.zc, +m.braking + (lit ? 4 : 2)); }
    if (m.on && m.profile.id === 'e36') {
      const open = m.profile.id in this.doors;
      out.e36 = { mats: m.matrices(), pos: [m.x, m.y, m.z], yaw: m.yaw, brake: +m.braking, open };
      if (open) {
        const j = out.ids.length;
        out.first.push(out.mats.length);
        out.parts.push(DOORS);
        out.ids.push('e36');
        out.lamps.push(0);
        out.at.push(m.x, m.y, m.z, m.yaw, m.body.hw, m.body.hl + m.body.zc, m.body.hl - m.body.zc, 0);
        this.doorsAt({ open: [0, 0], spec: { id: 'e36' } }, out.e36.mats[0], out.mats);
        while (out.paint.length < out.mats.length) {
          out.paint.push(null);
          out.owner.push(j);
        }
      }
    }
    for (const c of this.left) { const S = c.spec, M = c.shown && !this.there(c) ? c.shown : this.shape(c); if (S.id === 'e36') { const open = this.ajar(c); out.e36 = { mats: M, pos: [c.x, c.y, c.z], yaw: c.yaw, brake: 0, open }; if (open) { const j = out.ids.length; out.first.push(out.mats.length); out.parts.push(DOORS); out.ids.push(S.id); out.lamps.push(0); out.at.push(c.x, c.y, c.z, c.yaw, c.hw, S.front, S.rear, 0); this.doorsAt(c, M[0], out.mats); while (out.paint.length < out.mats.length) { out.paint.push(null); out.owner.push(j); } } } else add(S.id, c.paint, M, 16, c, c.x, c.y, c.z, c.yaw, S.width / 2, S.front, S.rear, 2); } this.trams?.show(out); for (const f of this.also) f(out);
    for (const c of this.shows) {
      const S = c.spec;
      add(S.id, c.paint, c.shown!, 16, c, c.x, c.y, c.z, c.yaw, S.width / 2, S.front, S.rear, 0);
      out.lit.pop(); // the ground already has its shadow
    }
    return out; }
  /** where the front doors of each model hang */ doors: Record<string, Door> = {};
  private ajar(c: Vehicle) { return (this.crewed(c.spec.id) || c.open[0] + c.open[1] > 0) && c.spec.id in this.doors && this.there(c); }
  /** While a door moves, the car is drawn as a body with open doorways and two doors. Cars with clear windows always are, and by now that is every car. */
  private hang(c: Vehicle, out: TrafficView, j: number) { if (!this.ajar(c)) return; out.parts[j] = partsOf(c.spec).open; this.doorsAt(c, out.mats[out.first[j]], out.mats); }
  /** One can look into it: its windows are clear, and therefore it is always drawn with its cabin and doors, and with whoever sits in it. */
  crewed(id: string) { return !this.specs.find(s => s.id === id)?.cycle; }
  private pieces(id: string) { return partsOf(this.specs.find(s => s.id === id)); }
  /** how many sit in it: two officers, or one driver */
  seats(id: string) { return id === POLICE ? 2 : 1; }
  private doorsAt(c: { open: number[]; spec: { id: string } }, body: M4, out: M4[]) { const [hx, hz] = this.doors[c.spec.id].hinge; [1, -1].forEach((s, k) => { const S = Math.sin(c.open[k] * s), K = Math.cos(c.open[k] * s), x = s * hx; out.push(mul(body, new Float32Array([K, 0, S, 0, 0, 1, 0, 0, -S, 0, K, 0, x - x * K + hz * S, 0, hz - x * S - hz * K, 1]))); }); }
  /** body and four wheels, in the same order as Car.matrices */
  /** What a wheel stands on, or how low it hangs under a police car that flies. */
  private under(c: Vehicle, x: number, z: number, lx: number, lz: number) {
    const h = this.wld.groundH(x, z, c.y);
    return c.pilot && c.leans ? Math.max(h, hangs(c.y, c.leans, lx, lz)) : h;
  }
  private models(c: Vehicle, out: M4[]) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), cp = Math.cos(c.pitch), f: V3 = [s * cp, -Math.sin(c.pitch), k * cp], r0: V3 = [k, Math.sin(c.roll), -s], up = norm(cross(f, r0)), r = cross(up, f), S = c.spec, brakes: M4[] = []; out.push(new Float32Array([...r, 0, ...up, 0, ...f, 0, c.x, c.y, c.z, 1]));
    for (const [g, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const { track, wheelR } = z < 0 && S.back || S, lx = g * track / 2, lz = z * S.axle, x = c.x + lx * k + lz * s, q = c.z - lx * s + lz * k, y = c.yaw + (z > 0 ? c.steer : 0) + (g < 0 ? Math.PI : 0), a = (z < 0 ? (c.spin + c.lag) * S.wheelR / wheelR : c.spin) * g, sy = Math.sin(y), cy = Math.cos(y), sa = Math.sin(a), ca = Math.cos(a); out.push(new Float32Array([cy, 0, -sy, 0, sy * sa, ca, cy * sa, 0, sy * ca, -sa, cy * ca, 0, x, this.under(c, x, q, lx, lz) + wheelR, q, 1]));
      if (S.back && z > 0) brakes.push(calliper([x, out[out.length - 1][13], q], c.yaw + c.steer, g));
    }
    out.push(...brakes); }
}
/** what the list of assets in the admin pages shows, see admin/assets/catalogue.ts */
export { BIKES, FLEET, JACKETS, TURBANS, dye, rgb };
