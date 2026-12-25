// The bicycle couriers as they ride in traffic. Each is somebody of the crowd in a place of his own, who sits on a bicycle like the player does (rider.ts).
// Where he rides, pedals and stands is worked out in traffic.ts; here his body and his bicycle follow. Without the bicycle he is in afoot.ts.
import { COURIER } from '../body';
import type { Crowd, Person } from '../crowd';
import { clamp } from '../math';
import { EXTRA, UPPER } from '../human/cast';
import { LOOK, RIDER } from '../people';
import type { Traffic, TrafficView, Vehicle } from '../traffic';
import { on } from '../wardrobe';
import type { Bikes } from './bikes';
import type { Cycle } from './cycle';
import { Rider } from './ride';
import { seated, wear } from './rider';

export interface Street {
  crowd: Crowd;
  traffic: Traffic;
  bikes: Bikes;
}
/** how far he leans to the right when he stands on that foot, */ const LEAN = 0.22;
/** and from one pedal to the other */ const SWAY = 0.012;
/** a fall lays him down this far, rad, */ const FALL = 1.38;
/** and this high, on box and handlebar, m */ const LIES = 0.12;
/** further than this in one picture he was put somewhere else, m */ const JUMP = 4;

const ease = (t: number) => t * t * (3 - 2 * t);
interface Riding {
  cycle: Cycle;
  rider: Rider;
}
const riding = new WeakMap<Vehicle, Riding>();

/** he stands on his right foot */
export function riderOf(cycle: Cycle): Riding {
  const rider = new Rider();
  rider.side = -1;
  return { cycle, rider };
}
function of(bikes: Bikes, c: Vehicle) {
  let r = riding.get(c);
  if (r) return r;
  const cycle = bikes.make('bikeCourier', c.paint);
  if (!cycle) return null;
  r = riderOf(cycle);
  riding.set(c, r);
  return r;
}
/** Puts his bicycle where he is now; `down`: how far the two have fallen over, 0 to 1. */
function place(cycle: Cycle, c: Vehicle, down: number) {
  const roll = (c.roll + ease(c.stand) * LEAN + Math.sin(c.crank) * SWAY * Math.min(1, c.cadence / 3)) * (1 - down) - c.fell * down * FALL;
  cycle.place(c.x, c.y + down * LIES, c.z, c.yaw, -roll, c.pitch);
  cycle.crank = c.crank;
  cycle.steer = clamp(c.steer, -0.5, 0.5);
  cycle.front = cycle.back = c.spin;
}
/** his bicycle as it is now */
export function cycleOf(bikes: Bikes, c: Vehicle): Cycle | null {
  const r = of(bikes, c);
  if (r) place(r.cycle, c, ease(c.tip));
  return r && r.cycle;
}
/** The colours he has on: jacket and turban. */
export function clothe(L: Float32Array, o: number, jacket: number[], turban: number[]) {
  L.set(on(COURIER, 0, jacket.map(v => v / 255)), o + UPPER * 4);
  L.set([...turban.map(v => v / 255), 0], o + EXTRA * 4);
}
/** Seats him on his bicycle, in the pose he has now. */
export function seat({ crowd, bikes }: Street, c: Vehicle): Person | null {
  const r = of(bikes, c);
  if (!r) return null;
  const k = RIDER + c.slot;
  const p = crowd.folk[k];
  if (!p.here || !p.aboard || p.guise !== c) {
    crowd.appear(p, c.x, c.z, c.yaw, c.y);
    Object.assign(p, { variant: COURIER, scale: 1, girth: 1, aboard: true, guise: c });
    crowd.view.variant[k] = COURIER;
    clothe(crowd.view.looks, k * LOOK, c.jacket!, c.turban!);
  }
  if (Math.hypot(p.x - c.x, p.z - c.z) > JUMP) p.fresh = true;
  sit(p, c, r, bikes.W);
  p.v = c.v;
  return p;
}
/** Bends somebody into the pose of this courier. */
export function sit(p: Person, c: Vehicle, { cycle, rider }: Riding, W: Bikes['W']) {
  place(cycle, c, 0);
  rider.stand = c.stand;
  rider.effort = c.rest < 0 ? clamp(0.3 + c.acc * 0.4, 0, 1) * Math.min(1, c.cadence / 3) : 0;
  const G = { x: c.x, y: c.y, z: c.z, yaw: c.yaw };
  const row = seated(cycle, rider, G, W, c.acc);
  // he breathes, looks where he steers, and while he waits he looks about and moves his weight
  const t = p.time + c.slot * 7.3;
  const waits = ease(c.stand);
  row[0] += Math.sin(t * 0.7) * 0.01 * waits;
  row[3] += Math.sin(t * 1.6) * 0.012;
  p.turn = clamp(c.steer * 0.8, -0.5, 0.5) * (1 - waits) + Math.sin(t * 0.43) * Math.abs(Math.sin(t * 0.19)) * (0.12 + 0.55 * waits);
  wear(p, row, G);
  const down = ease(c.tip);
  if (!down) return;
  // he lies as he sat: he goes down together with the bicycle
  const from = { o: [cycle.x, cycle.y, cycle.z], R: cycle.R };
  place(cycle, c, down);
  p.act!.tilt = { from, to: { o: [cycle.x, cycle.y, cycle.z], R: cycle.R } };
}
/** Once for each picture, before the crowd. */
export function ride(X: Street) {
  const out = new Set<Vehicle>();
  for (const c of X.traffic.out) {
    if (!c.spec.cycle) continue;
    seat(X, c);
    out.add(c);
  }
  for (const p of X.crowd.folk) if (p.here && p.aboard && p.guise && !out.has(p.guise)) p.here = p.mine = false;
}
/** Draws the bicycles they ride. */
export function show({ traffic, bikes }: Omit<Street, 'crowd'>, out: TrafficView) {
  for (const c of traffic.out) {
    const b = c.spec.cycle && cycleOf(bikes, c);
    if (b) bikes.draw(b, out, +c.brake);
  }
}
