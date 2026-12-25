// How a bicycle rides: one track, so it turns by leaning. The Car steps through here instead of its tyres when its profile has `cycle`.
import type { Car, Input } from '../car';
import { clamp, mix } from '../math';
import { WET } from '../vehicles';
import { BACK } from './profiles';
import type { World } from '../world';

/** what the rider does; the pose follows from it in rider.ts */
export class Rider {
  /** 0 riding, 1 standing with a foot on the road */ stand = 1;
  /** which foot: 1 left, -1 right */ side = 1;
  /** radians to the left, and per second; without what comes from standing on one foot */ lean = 0;
  tilting = 0;
  /** the handlebar follows the keys with a delay, -1 to 1 */ want = 0;
  /** turns of the pedals, rad/s */ cadence = 0;
  /** 0 to 1: how hard they pedal */ effort = 0;
  /** metres pushed along with the foot, for walking backwards */ paddled = 0;
  /** 0 to 1: how much the foot swings for that */ paddling = 0;
  /** about to get off: on this foot, if not 0 */ prefer = 0;
  /** the road under the foot that stands on it, from the wheels up; a step in it takes the foot a moment */ road = NaN;
  /** height of the front wheel a step ago */ kerb = NaN;
  /** seconds of pushing against something that does not give way */ blocked = 0;
  time = 0;
}
const G = 9.81;
/** how far it leans to the foot on the road */ export const REST = 0.2;
const TAU = Math.PI * 2;
const ahead = (a: number, period: number) => ((a % period) + period) % period;

export function ride(c: Car, W: World, dt: number, i: Input) {
  const P = c.profile;
  const C = P.cycle!;
  const b = c.cycle!;
  const r = c.rider;
  const s = Math.sin(c.yaw);
  const k = Math.cos(c.yaw);
  const wb = P.a + P.b;
  let u = c.vx * s + c.vz * k;
  let v = c.vx * k - c.vz * s;
  const was = u;
  const au = Math.abs(u);
  const ground = W.field(1, c.x, c.z, c.y) > 0 ? 2 : W.field(3, c.x, c.z, c.y) > 0 ? 1 : 0;
  const grip = 1 - WET[ground] * c.wet;
  const hf = W.groundH(c.x + s * P.a, c.z + k * P.a, c.y);
  const hb = W.groundH(c.x - s * P.b, c.z - k * P.b, c.y);
  const slope = clamp((hf - hb) / wb, -0.35, 0.35);
  r.time += dt;

  // forwards and backwards
  const go = i.throttle > 0 && u > -0.05;
  c.reversing = u < 0.15 && i.brake > 0 && !i.throttle;
  c.braking = (!c.reversing && i.brake > 0) || i.hand;
  let a = -Math.sign(u) * (au > 0.02 ? C.roll[ground] : 0) - C.drag * u * au - G * slope * 0.9;
  if (go) a += i.throttle * Math.min(C.start, C.power / P.body.mass / Math.max(u, 1)) * (1 - 0.55 * r.stand);
  if (c.reversing) a = u > -BACK * i.brake ? -1.8 : 0;
  const stop = (c.braking ? Math.max(i.brake * C.brake, i.hand ? C.brake * 0.8 : 0) * grip : 0) + (i.throttle > 0 && u <= -0.05 ? 3 : 0);
  u += a * dt;
  if (stop) u -= clamp(u, -stop * dt, stop * dt);
  if (!go && !c.reversing && (was * u < 0 || u < 0.25)) u -= clamp(u, -2.6 * dt, 2.6 * dt); // the foot holds it, also on a slope
  c.slip = i.hand && au > 1.5 ? 0.33 : i.brake > 0.9 && au > 5 ? 0.17 : 0;

  // the keys ask for a bend; the bicycle has to lean into it first
  r.want += clamp(i.steer - r.want, -dt * 3.4, dt * 3.4);
  const tight = Math.min(0.6, (G * Math.tan(C.lean[ground]) * grip) / Math.max(u * u, 0.01));
  const bend = r.want * tight * u;
  const L = Math.atan((u * bend) / G);
  r.tilting += ((L - r.lean) * 78 - r.tilting * 15.5) * dt;
  r.lean += r.tilting * dt;
  const fast = clamp((au - 1.4) / 1.8, 0, 1);
  const turning = mix(bend, (G * Math.tan(r.lean)) / Math.max(Math.abs(u), 1) * Math.sign(u || 1), fast);
  c.w += (turning - c.w) * Math.min(1, dt * 14);
  const wobble = Math.sin(r.time * 5.7) * 0.05 * clamp(1 - au / 2.8, 0, 1) * Math.min(1, au / 0.6) * (1 - r.stand);
  const bar = (au > 0.35 ? Math.atan((c.w * wb) / u) : r.want * 0.6) + wobble - r.tilting * 0.045 * fast; // it is steered out of the bend for a moment, to lean
  c.steer += (clamp(bar, -0.75, 0.75) - c.steer) * Math.min(1, dt * 16);

  // a push from the side is rubbed off by the tyres
  v *= Math.max(0, 1 - dt * (i.hand ? 5 : 13));
  c.vx = u * s + v * k;
  c.vz = u * k - v * s;
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  c.yaw += c.w * dt;
  c.spin += (u / P.wr) * dt;
  c.spinR += i.hand ? 0 : (u / P.wr) * dt;
  c.ax += (clamp((u - was) / dt, -9, 9) - c.ax) * Math.min(1, dt * 9);

  // over kerbs and slopes
  if (Math.abs(hf - r.kerb) > 0.045 && au > 1.5 && c.hits.length < 8) c.hits.push({ v: Math.min(1.6, au * 0.25), kind: 1, side: 0 });
  r.kerb = hf;
  const soft = 1 - Math.exp(-dt * 22);
  c.y += ((hf + hb) / 2 - c.y) * soft;
  c.pitch += (Math.atan2(hb - hf, wb) - c.pitch) * soft;

  feet(c, r, dt, u, go, i.throttle);
  const e = r.stand * r.stand * (3 - 2 * r.stand);
  c.roll = -mix(r.lean, r.side * REST, e);
  b.crank = ahead(b.crank + r.cadence * dt, TAU);
  c.collide();
  c.settled(dt, au);
  sync(c);
}
/** where the cranks wait while that foot is on the road: the other one a little in front of the top */
export const readied = (side: number) => (side > 0 ? 0.9 + Math.PI : 0.9);
/** Pedals turn while the rider pushes, and stop level; in a bend with the inner one up. */
function feet(c: Car, r: Rider, dt: number, u: number, go: boolean, push: number) {
  const b = c.cycle!;
  r.blocked = go && Math.abs(u) < 0.25 ? r.blocked + dt : 0;
  const down = (!go && u < 0.75) || u < -0.05 || r.blocked > 0.5;
  if (down && r.stand === 0) r.side = r.prefer || (r.lean < -0.03 ? -1 : 1);
  const other = down && r.prefer === -r.side; // on to the other foot
  r.stand = clamp(r.stand + (down && !other ? 3.2 : -2.8) * dt, 0, 1);
  r.paddling += ((u < -0.15 ? 1 : 0) - r.paddling) * Math.min(1, dt * 7);
  r.paddled = r.paddling < 0.01 ? 0 : r.paddled + Math.max(0, -u) * dt;
  r.effort += ((go ? clamp(push * (1.15 - u * 0.09), 0.25, 1) : 0) - r.effort) * Math.min(1, dt * 4);
  if (go && r.stand < 0.6) {
    const wheel = Math.max(u, 0.7) / c.profile.wr;
    r.cadence += (wheel / clamp(wheel / 7.4, 1.25, 3.2) - r.cadence) * Math.min(1, dt * 5);
    return;
  }
  // a quarter turn from the top is level; standing, the free foot waits a little in front of the top, ready to push
  let left: number;
  let round = TAU;
  if (r.stand > 0) left = ahead(readied(r.side) - b.crank, TAU);
  else if (Math.abs(r.lean) > 0.2) left = ahead((r.lean > 0 ? 0 : Math.PI) - b.crank, TAU);
  else left = ahead(Math.PI / 2 - b.crank, (round = Math.PI));
  if (left > round - 0.05) left = 0;
  r.cadence += (Math.min(4.5, left * 6) - r.cadence) * Math.min(1, dt * 12);
  r.cadence = Math.min(r.cadence, left / dt); // not past it, or they would go round once more
}
/** The bicycle goes where the Car is. */
export function sync(c: Car) {
  const b = c.cycle!;
  b.place(c.x, c.y, c.z, c.yaw, -c.roll, c.pitch);
  b.steer = c.steer;
  b.front = c.spin;
  b.back = c.spinR;
}
