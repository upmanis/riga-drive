// A car whose driver has jumped out: it rolls on by itself until it has lost its speed or something stops it.
import type { Vehicle } from './traffic';
import { clamp } from './math';

/** what the engine and the road take off its speed, m/s² */ const SLOWS = 1.1;
/** and what the air does, per metre */ const AIR = 0.0006;
/** the grip that keeps it from moving sideways, m/s² */ const GRIP = 6.2;
/** below this it stands, m/s */ const STANDS = 0.4;
/** turned this much faster than its wheels steer, rad/s, it slides instead */ const SPUN = 1.6;

/** One step of rolling. False: it does not roll (any more), and slides to a stop like any other car that is pushed. */
export function coast(c: Vehicle, dt: number): boolean {
  if (!c.rolling) return false;
  const s = Math.sin(c.yaw);
  const k = Math.cos(c.yaw);
  let ahead = c.vx * s + c.vz * k;
  let aside = c.vx * k - c.vz * s;
  const turn = (ahead * Math.tan(c.steer)) / (2 * c.spec.axle);
  // no faster round a bend than the tyres hold
  const most = GRIP / Math.max(Math.abs(ahead), 1);
  const want = clamp(turn, -most, most);
  if (Math.abs(ahead) < STANDS || Math.abs(c.w - want) > SPUN) {
    c.rolling = false;
    return false;
  }
  ahead -= Math.sign(ahead) * Math.min(Math.abs(ahead), (SLOWS + AIR * ahead * ahead) * dt);
  aside -= clamp(aside, -GRIP * dt, GRIP * dt);
  c.steer *= Math.exp(-dt * 0.9); // the wheels straighten once nobody holds them
  c.w += (want - c.w) * Math.min(1, dt * 6);
  c.yaw += c.w * dt;
  const S = Math.sin(c.yaw);
  const K = Math.cos(c.yaw);
  c.vx = ahead * S + aside * K;
  c.vz = ahead * K - aside * S;
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  c.v = ahead;
  c.spin += (ahead / c.spec.wheelR) * dt;
  return true;
}
