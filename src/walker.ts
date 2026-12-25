import type { World } from './world'; import type { Crowd } from './crowd'; import type { Place3 } from './focus'; import { stride } from './body'; import { MINE, leaves } from './human/motion'; import { hobble } from './human/stroll'; import { clamp } from './math';
/** what stands in the way: an upright box, zc = its middle in front of the middle of the axles */
export interface Box { x: number; y?: number; z: number; yaw: number; hw: number; hl: number; zc: number }
const WALK = 1.5, RUN = 4.5, R = .27 /* how much room the player needs */, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** a place given from a car, to its left and in front, as a place in the city */
export const from = (c: { x: number; z: number; yaw: number }, left: number, ahead: number): [number, number] => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); return [c.x + left * k + ahead * s, c.z - left * s + ahead * k]; };
/** the other way round */
export const seen = (c: { x: number; z: number; yaw: number }, x: number, z: number): [number, number] => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z; return [dx * k - dz * s, dx * s + dz * k]; };
/** metres from a place to the side of a car; 0 inside */
export const gap = (b: Box, x: number, z: number) => { const [a, l] = seen(b, x, z); return Math.hypot(Math.max(0, Math.abs(a) - b.hw), Math.max(0, Math.abs(l - b.zc) - b.hl)); };
/** The player on foot: person 0 of the crowd, moved here. */
export class Walker implements Place3 {
  vx = 0; vz = 0; look = 0; /** how fast they turn, rad/s */ private spin = 0; /** how hard they slow down now, m/s² */ private brake = 0; /** seconds on foot, for looking about */ private while = 0; /** metres walked since the last footstep was heard */ private since = 0; /** called at each footstep, with how loud, and whether on grass */ heard: (gain: number, grass: boolean) => void = () => {};
  constructor(private W: World, private crowd: Crowd, private boxes: () => Box[]) { }
  private get p() { return this.crowd.me; } get x() { return this.p.x; } get y() { return this.p.y; } get z() { return this.p.z; } get yaw() { return this.p.yaw; } get v() { return this.p.v; }
  /** whether somebody can stand here: no wall, car, water or edge of the map */
  free(x: number, z: number, but?: Box) { const [a, b] = this.W.solid(x, z, x, z, R, undefined, this.y); return Math.hypot(a - x, b - z) < .03 && this.W.here(x, z) && this.W.field(2, x, z, this.y) < -.6 && !this.boxes().some(o => o !== but && gap(o, x, z) < R); }
  /** they lie on the ground */ get down() { return this.p.state === 3; }
  /** how fast they can go, m/s: hurt, they limp */
  pace(run: boolean) { return run ? RUN * (1 - this.p.limp * .6) : WALK * (1 - this.p.limp * .4); }
  /** One step in the direction (dx, dz), which is 1 long at most. */
  step(dt: number, dx: number, dz: number, run: boolean, top = run ? RUN : WALK) {
    const p = this.p, W = this.W, l = Math.hypot(dx, dz), want = Math.min(1, l) * top; const yaw = p.yaw, v0 = p.v;
    if (l > .05 && p.v === 0) p.phase = (leaves(wrap(Math.atan2(dx, dz) - yaw) > 0 ? 0 : 1, false, MINE) + .8) % 1; // from standing, the foot on the side they turn to goes first
    { // turning begins and ends smoothly; the faster they run, the wider the turn
      const most = p.v > 2 ? 7 : p.v < .4 ? 6 : 9, turn = l > .05 ? clamp(wrap(Math.atan2(dx, dz) - yaw) * 12, -most, most) : 0;
      this.spin += clamp(turn - this.spin, -dt * 90, dt * 90);
      p.yaw = wrap(yaw + this.spin * dt);
    }
    const ahead = l > .05 ? Math.max(.1, Math.cos(wrap(Math.atan2(dx, dz) - p.yaw))) : 1; const less = p.v - want * ahead; this.brake = less > 0 ? Math.min(p.v > 2 ? 7.5 : 3.8, this.brake + dt * 40) : 0; p.v += clamp(-less, -dt * this.brake, dt * 6); if (p.v < .02) p.v = 0;
    let x = p.x + Math.sin(p.yaw) * p.v * dt, z = p.z + Math.cos(p.yaw) * p.v * dt; [x, z] = this.crowd.clear(x, z, R, p.y);
    for (const b of this.boxes()) { if (Math.abs(b.x - x) + Math.abs(b.z - z) > 7) continue; const [a, f] = seen(b, x, z), m = f - b.zc, qx = clamp(a, -b.hw, b.hw), qz = clamp(m, -b.hl, b.hl), ex = a - qx, ez = m - qz, e = Math.hypot(ex, ez); if (e >= R) continue; if (e > 1e-4) [x, z] = from(b, qx + ex / e * R, qz + ez / e * R + b.zc); else [x, z] = b.hw - Math.abs(a) < b.hl - Math.abs(m) ? from(b, (Math.sign(a) || 1) * (b.hw + R), f) : from(b, a, (Math.sign(m) || 1) * (b.hl + R) + b.zc); }
    [x, z] = W.solid(x, z, p.x, p.z, R, undefined, p.y); /* walls last: no car pushes anybody through one */ const dry = (a: number, b: number) => W.here(a, b) && W.field(2, a, b, p.y) < -.6; if (!dry(x, z)) { if (dry(x, p.z)) z = p.z; else if (dry(p.x, z)) x = p.x; else { x = p.x; z = p.z; } } // along the water, not into it
    const went = Math.hypot(x - p.x, z - p.z); this.vx = (x - p.x) / dt; this.vz = (z - p.z) / dt; if (went < p.v * dt * .5) p.v = Math.max(went / dt, p.v - dt * 20); p.x = x; p.z = z; this.sway(dt, (p.v - v0) / dt); p.y += (W.groundH(x, z, p.y) - p.y) * Math.min(1, dt * 14); const s = stride(p), before = p.phase; p.phase = (p.phase + went / s * hobble(p)) % 1;
    this.since += went; if (p.v > .3 && this.since > .3 && (Math.floor(before * 2) !== Math.floor(p.phase * 2))) { this.since = 0; this.heard(p.v > 2 ? 1 : .5, W.field(1, x, z, p.y) > 0); }
  }
  /** The body goes with the movement: it leans into speeding up, braking and turning, and the head looks where the camera does. */
  private sway(dt: number, a: number) {
    const p = this.p, soft = Math.min(1, dt * 7), off = wrap(this.look - p.yaw), idle = p.v < .1 ? 1 : 0;
    this.while += dt;
    p.surge += (clamp(a * .028, -.16, .15) - p.surge) * soft;
    p.bank += (clamp(this.spin * p.v / 9.81 * .55, -.2, .2) - p.bank) * soft;
    const glance = Math.sin(this.while * .43) * Math.abs(Math.sin(this.while * .19)) * .35 * idle;
    p.turn += ((Math.abs(off) > 2.2 ? 0 : clamp(off, -.95, .95) * (idle ? .85 : .6)) + glance - p.turn) * Math.min(1, dt * 5);
  }
  /** moved by a takeover: no walking */
  put(x: number, z: number, yaw: number) { const p = this.p; p.x = x; p.z = z; p.yaw = yaw; p.y = this.W.groundH(x, z, p.y); p.v = this.vx = this.vz = this.spin = p.surge = p.bank = p.turn = 0; }
}
