import type { World } from './world'; import type { Crowd } from './crowd'; import type { Place3 } from './focus'; import { stride } from './body'; import { clamp } from './math';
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
  vx = 0; vz = 0; look = 0; /** metres walked since the last footstep was heard */ private since = 0; /** called at each footstep, with how loud, and whether on grass */ heard: (gain: number, grass: boolean) => void = () => {};
  constructor(private W: World, private crowd: Crowd, private boxes: () => Box[]) { }
  private get p() { return this.crowd.me; } get x() { return this.p.x; } get y() { return this.p.y; } get z() { return this.p.z; } get yaw() { return this.p.yaw; } get v() { return this.p.v; }
  /** whether somebody can stand here: no wall, car, water or edge of the map */
  free(x: number, z: number, but?: Box) { const [a, b] = this.W.solid(x, z, x, z, R, undefined, this.y); return Math.hypot(a - x, b - z) < .03 && this.W.here(x, z) && this.W.field(2, x, z, this.y) < -.6 && !this.boxes().some(o => o !== but && gap(o, x, z) < R); }
  /** One step in the direction (dx, dz), which is 1 long at most. */
  step(dt: number, dx: number, dz: number, run: boolean, top = run ? RUN : WALK) {
    const p = this.p, W = this.W, l = Math.hypot(dx, dz), want = Math.min(1, l) * top; if (l > .05) { const off = wrap(Math.atan2(dx, dz) - p.yaw), most = (p.v > 2 ? 8 : 11) * dt; p.yaw = wrap(p.yaw + clamp(off, -most, most)); }
    const ahead = l > .05 ? Math.max(.1, Math.cos(wrap(Math.atan2(dx, dz) - p.yaw))) : 1; p.v += clamp(want * ahead - p.v, -dt * 9, dt * 6); if (p.v < .02) p.v = 0;
    let x = p.x + Math.sin(p.yaw) * p.v * dt, z = p.z + Math.cos(p.yaw) * p.v * dt; [x, z] = this.crowd.clear(x, z, R, p.y);
    for (const b of this.boxes()) { if (Math.abs(b.x - x) + Math.abs(b.z - z) > 7) continue; const [a, f] = seen(b, x, z), m = f - b.zc, qx = clamp(a, -b.hw, b.hw), qz = clamp(m, -b.hl, b.hl), ex = a - qx, ez = m - qz, e = Math.hypot(ex, ez); if (e >= R) continue; if (e > 1e-4) [x, z] = from(b, qx + ex / e * R, qz + ez / e * R + b.zc); else [x, z] = b.hw - Math.abs(a) < b.hl - Math.abs(m) ? from(b, (Math.sign(a) || 1) * (b.hw + R), f) : from(b, a, (Math.sign(m) || 1) * (b.hl + R) + b.zc); }
    [x, z] = W.solid(x, z, p.x, p.z, R, undefined, p.y); /* walls last: no car pushes anybody through one */ const dry = (a: number, b: number) => W.here(a, b) && W.field(2, a, b, p.y) < -.6; if (!dry(x, z)) { if (dry(x, p.z)) z = p.z; else if (dry(p.x, z)) x = p.x; else { x = p.x; z = p.z; } } // along the water, not into it
    const went = Math.hypot(x - p.x, z - p.z); this.vx = (x - p.x) / dt; this.vz = (z - p.z) / dt; if (went < p.v * dt * .5) p.v = Math.max(went / dt, p.v - dt * 20); p.x = x; p.z = z; p.y += (W.groundH(x, z, p.y) - p.y) * Math.min(1, dt * 14); const s = stride(p.v / p.scale, p.scale), before = p.phase; p.phase = (p.phase + went / s) % 1;
    this.since += went; if (p.v > .3 && this.since > .3 && (Math.floor(before * 2) !== Math.floor(p.phase * 2))) { this.since = 0; this.heard(p.v > 2 ? 1 : .5, W.field(1, x, z, p.y) > 0); }
  }
  /** moved by a takeover: no walking */
  put(x: number, z: number, yaw: number) { const p = this.p; p.x = x; p.z = z; p.yaw = yaw; p.y = this.W.groundH(x, z, p.y); p.v = this.vx = this.vz = 0; }
}
