import { CAR, World } from './world';
import { Above } from './above';
import { calliper } from './axles';
import type { Hit } from './impact';
import { clamp, cross, norm, type M4, type V3 } from './math';
export interface Input { throttle: number; brake: number; steer: number; hand: boolean }
import { E36, WET, type Profile } from './vehicles';
import type { Cycle } from './cycle/cycle';
import { ride, Rider } from './cycle/ride';
import { hangs, Springs, unleant } from './springs';
const G = 9.81;
/** The one vehicle that is being driven; its numbers come from vehicles.ts. Planar rigid body with slip-angle tyres and load transfer, plus sprung ride height, pitch and roll. */
export const EDGE = 5; // the car is stopped this many metres inside the end of the map
export class Car {
  /** how wet the streets are, 0 to 1, as in weather.ts */ wet = 0;
  x = 0; z = 0; yaw = 0; vx = 0; vz = 0; w = 0; y = 0; vy = 0; pitch = 0; roll = 0; vp = 0; vr = 0; steer = 0; spin = 0; spinR = 0; ax = 0; ay = 0; rpm = 900; gear = 1; slip = 0; hit = 0; braking = false; reversing = false; wetT = 0; shiftT = 0; safe: number[] = []; hits: Hit[] = []; scrape = 0; scrapeKind = 0; // for the sounds: new collisions, and speed along whatever the body is touching
  /** what is being driven */ profile: Profile = E36; /** its colour, 0 to 255 each, or none for the model's own */ paint: number[] | null = null; /** somebody is at the wheel; if not, there is no such car at the moment, and everybody ignores it */ on = true;
  private contacts = new Set<number>(); private safeT = 0;
  /** the bicycle being ridden, if it is one, and what its rider does */ cycle: Cycle | null = null;
  rider = new Rider();
  /** what carries the body, and whether it flies */ springs = new Springs();
  /** what it flies over and comes down on */ above = new Above(this);
  constructor(private wld: World) { this.reset(true); }
  /** size and weight, as others meet it */ get body() { return this.profile.body; }
  /** Changes into another vehicle that stands at this place. */
  take(p: Profile, paint: number[] | null, x: number, z: number, yaw: number, y?: number) { this.cycle = null; this.profile = p; this.paint = paint; this.ax = this.ay = this.spin = this.spinR = this.slip = this.hit = this.scrape = this.shiftT = 0; this.rpm = p.idle; this.hits.length = 0; this.braking = this.reversing = false; this.teleport(x, z, yaw, y); this.settle(); this.on = true; }
  /** Rests on the ground under the four wheels at once, instead of dropping into place. */
  private settle() { const { a, b, tr, pitchSpan, rollSpan } = this.profile, s = Math.sin(this.yaw), c = Math.cos(this.yaw), [fl, fr, rl, rr] = [[-tr, a], [tr, a], [-tr, -b], [tr, -b]].map(([x, z]) => this.wld.groundH(this.x + x * c + z * s, this.z - x * s + z * c, this.y)); this.y = (fl + fr + rl + rr) / 4; this.pitch = Math.atan2((rl + rr - fl - fr) / 2, pitchSpan); this.roll = Math.atan2((fr + rr - fl - rl) / 2, rollSpan); }
  get speed() { return this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw); }
  reset(home = false) { const s = this.wld.head.spawn; this.put(home || !this.safe.length ? [s.x, s.z, s.yaw] : this.safe); }
  /** Jump to another place; from then on that is also where "back to the road" leads. */
  teleport(x: number, z: number, yaw: number, y?: number) { this.safe = y === undefined ? [x, z, yaw] : [x, z, yaw, y]; this.safeT = 0; this.put(this.safe); }
  private put(p: number[]) { [this.x, this.z, this.yaw] = p; const y = p[3]; /* under a bridge, if that is where the car was */ this.vx = this.vz = this.w = this.vy = this.vp = this.vr = this.pitch = this.roll = this.steer = this.wetT = 0; this.gear = 1; this.y = this.wld.groundH(this.x, this.z, y); this.springs.reset(); this.above.reset(); }
  step(dt: number, i: Input) {
    if (!this.on) return; // nobody in it
    if (this.cycle) return ride(this, this.wld, dt, i);
    const P = this.profile, { a: A, b: B, tr: TR, wr: WR, cg: CG } = P, { mass: MASS, iz: IZ } = P.body;
    const LA = P.ahead ? (A + B) * (1 - P.ahead) : A, LB = A + B - LA; // from the centre of mass to the axles
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); const [rideX, rideZ] = this.rides(dt, i); let u = (this.vx - rideX) * s + (this.vz - rideZ) * c, v = (this.vx - rideX) * c - (this.vz - rideZ) * s; // u forward, v towards local +x
    const au = Math.abs(u), lock = P.lock / (1 + (au / P.lockAt) ** 1.5) + P.lockLeast; this.steer += clamp(i.steer * lock - this.steer, -dt * P.lockRate, dt * P.lockRate);
    // surface grip under the car
    const grass = this.wld.field(1, this.x, this.z, this.y) > 0, sett = this.wld.field(3, this.x, this.z, this.y) > 0, ground = grass ? 2 : sett ? 1 : 0, mu = P.grip[ground] * (1 - WET[ground] * this.wet);
    let drive = 0, brake = 0; this.reversing = u < .5 && i.brake > 0 && i.throttle === 0; this.braking = !this.reversing && i.brake > 0 || i.hand;
    const ratios = P.gears, ratio = ratios[this.gear - 1] * P.final; this.rpm = Math.max(P.idle, Math.min(P.limit, au / WR * ratio * 9.549)) + (i.throttle && au < 4 ? P.launch * i.throttle * (1 - au / 4) : 0);
    this.shiftT -= dt; if (this.shiftT <= 0) { if (this.rpm > P.up && this.gear < ratios.length) { this.gear++; this.shiftT = P.shiftUp; } else if (this.rpm < P.down && this.gear > 1) { this.gear--; this.shiftT = P.shiftDown; } }
    const tq = P.torque(this.rpm); if (i.throttle) { if (u < -1) brake = i.throttle * 12000; else drive = i.throttle * tq * ratio * P.efficiency / WR * (this.shiftT > 0 ? .25 : 1); } if (i.brake) { if (this.reversing) drive = u > -P.reverse[1] ? -i.brake * P.reverse[0] : 0; else brake = i.brake * P.brake; }
    const Fz = MASS * G, dl = this.ax * MASS * CG / (A + B); let Nf = Math.max(500, Fz * LB / (A + B) - dl), Nr = Math.max(500, Fz * LA / (A + B) + dl); const k = Math.max(au, 2.2), sg = u < -.3 ? -1 : 1;
    Nf = Math.max(1, Nf * this.springs.front);
    Nr = Math.max(1, Nr * this.springs.rear);
    const onRoad = this.springs.load;
    if (this.springs.air) this.rpm += (P.limit - this.rpm) * i.throttle * Math.min(1, this.springs.air * 4); // nothing holds the wheels back
    const af = Math.atan2(v + LA * this.w, k) - this.steer * sg, ar = Math.atan2(v - LB * this.w, k), tyre = (a: number, N: number, m: number, C: number) => -m * N * Math.sin(1.45 * Math.atan(C * a));
    if (P.traction) drive = Math.min(drive, P.traction * mu * Math.min(P.front ? Nf / P.front : 1e9, P.front < 1 ? Nr / (1 - P.front) : 1e9)) * (1 - .8 * clamp((Math.abs(ar) - .12) / .15, 0, 1)); // traction control; it also takes power away while the tail slides
    const lim = (f: number, m: number) => clamp(f, -m, m), tyreRoll = au > .05 ? Math.sign(u) : 0; let Xf = -tyreRoll * brake * P.brakeFront + drive * P.front, Xr = -tyreRoll * brake * (P.id === 'e36' ? .38 : 1 - P.brakeFront) + drive * (1 - P.front); if (i.hand) Xr = -tyreRoll * mu * Nr * .8; Xf = lim(Xf, mu * Nf); Xr = lim(Xr, mu * Nr);
    const rem = (X: number, N: number) => Math.sqrt(Math.max(.06, 1 - (X / (mu * N)) ** 2)); let Yf = tyre(af, Nf, mu, P.stiff[0]) * rem(Xf, Nf), Yr = tyre(ar, Nr, mu * P.rear, P.stiff[1]) * (i.hand ? P.hand : rem(Xr, Nr));
    const fade = clamp(au / 2.2 + Math.abs(v), 0, 1); const cs = Math.cos(this.steer), sn = Math.sin(this.steer); this.slip = Math.max(Math.abs(ar) * clamp(au / 5, 0, 1), i.hand && au > 3 ? .4 : 0, brake > P.brake * .9 && au > 6 ? .2 : 0);
    let Fu = Xf * cs - Yf * sn + Xr - P.drag * u * au - (grass ? P.rollGrass : P.roll) * tyreRoll * onRoad, Fv = Yf * cs + Xf * sn + Yr; let Mz = LA * (Yf * cs + Xf * sn) - LB * Yr;
    { const out = i.hand || this.w * v > 0 ? 0 : clamp((Math.atan2(Math.abs(v), au) - .3) / .5, 0, 1), most = mu * G / Math.max(au, 4) * (1.15 - out * 1.15) /* with the handbrake off, a wide slide may not grow: the car straightens */, over = this.w - clamp(this.w, -most, most); Mz -= over * IZ * P.calm * onRoad; } // turning faster than the tyres could hold is a slide: calm it, so the tail steps out but does not spin round
    const g = this.wld, wheel = (lx: number, lz: number) => this.under(this.x + lx * c + lz * s, this.z - lx * s + lz * c, lx, lz, true); const hfl = wheel(-TR, A), hfr = wheel(TR, A), hrl = wheel(-TR, -B), hrr = wheel(TR, -B);
    Fu -= onRoad * MASS * G * clamp(((hfl + hfr) - (hrl + hrr)) / P.along, -.6, .6); Fv -= onRoad * MASS * G * clamp(((hfr + hrr) - (hfl + hrl)) / P.across, -.6, .6) * .6;
    const au2 = Fu / MASS, av2 = Fv / MASS; this.ax += (clamp(au2, -11, 11) - this.ax) * Math.min(1, dt * 9); this.ay += (clamp(av2, -11, 11) - this.ay) * Math.min(1, dt * 9);
    const u0 = u; u += (au2 + v * this.w * 0) * dt; v += av2 * dt; this.w += Mz / IZ * dt; if (!drive && Math.abs(u) < .25 && (brake || !i.throttle)) u *= 1 - Math.min(1, dt * 8); if (!drive && (u0 * u < 0 || !i.throttle && Math.abs(u) < .06)) u = 0; /* a parked car stays where it is, also on a slope */
    if (fade < 1) { const kill = Math.min(1, dt * 9 * (1 - fade)) * onRoad; v *= 1 - kill; if (!u && Math.abs(v) < .03) v = 0; this.w += ((u * Math.tan(this.steer) / (A + B)) - this.w) * kill; }
    const wasX = this.vx, wasZ = this.vz; this.vx = u * s + v * c + rideX; this.vz = u * c - v * s + rideZ; this.above.pushed(this.vx - wasX, this.vz - wasZ); this.x += this.vx * dt; this.z += this.vz * dt; this.yaw += this.w * dt; this.spin += u / WR * dt; this.spinR += (i.hand ? 0 : u / WR) * dt;
    // sprung body
    this.springs.step(this, g, dt, [hfl, hfr, hrl, hrr]);
    this.collide(); this.settled(dt, au);
  }
  /** what came before this step under its wheels, and how fast that moves: a roof can, the road cannot */
  private rides(dt: number, i: Input) {
    const last = this.above.carried();
    this.above.begin(dt, i.throttle ? 1 : i.brake ? -1 : 0);
    return last;
  }
  /** what a wheel stands on, or would: the ground, or the roof of another car */
  private under(x: number, z: number, lx: number, lz: number, stands: boolean) {
    const h = this.wld.groundH(x, z, this.y);
    return this.above.boxes.length ? this.above.wheel(x, z, hangs(this.y, unleant(this), lx, lz), h, stands) : h;
  }
  /** After each step: not off the map, not into the canal, and where to come back to. */
  settled(dt: number, au: number) {
    const g = this.wld;
    const O = g.head.origin, S = g.head.size, m = EDGE; if (this.x < O[0] + m || this.x > O[0] + S[0] - m || this.z < O[1] + m || this.z > O[1] + S[1] - m) { this.x = clamp(this.x, O[0] + m, O[0] + S[0] - m); this.z = clamp(this.z, O[1] + m, O[1] + S[1] - m); this.vx *= .5; this.vz *= .5; }
    this.wetT = !this.above.aloft && g.field(2, this.x, this.z, this.y) > .4 ? this.wetT + dt : 0; if (this.wetT > .9) this.reset(); // drove into the canal
    this.safeT += dt; if (this.safeT > 1 && !this.above.aloft && g.field(0, this.x, this.z, this.y) > 1.5 && au < 25 && this.slip < .15) { this.safe = [this.x, this.z, this.yaw, this.y]; this.safeT = 0; } this.hit *= Math.exp(-dt * 6); this.scrape *= Math.exp(-dt * 11);
  }
  /** The height of a wall or post that the car touches at these places, seen from above; -Infinity if it clears it, or comes down on it. */
  private stops(of: 'segs' | 'circles', i: number, places: number[][], first: boolean) {
    const W = this.wld, A = this.above, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    if (W.high[of][i] === CAR) return A.aloft ? -Infinity : Infinity; // then Above.parked() has its shape
    let on = null, high = -Infinity;
    for (const [x, z] of places) {
      const top = W.top(of, i, this.x + x * c + z * s, this.z - x * s + z * c, this.y);
      const p = A.over(top, x, z);
      if (p === 'hit') high = Math.max(high, top);
      else if (p && !(on && on.deep > p.deep)) on = p;
    }
    if (high > -Infinity || !on || !first) return high;
    // a bench or a bin gives way under it
    const fast = Math.hypot(this.vx, this.vz), fell = Math.max(0, -this.vy);
    const cost = of === 'circles' && fell > 0 ? W.loose?.strike(i, fell, fast > 1 ? this.vx / fast : s, fast > 1 ? this.vz / fast : c) ?? 0 : 0;
    if (cost) this.vy += Math.min(cost / this.body.mass, fell * 0.8);
    else A.press(on);
    return high;
  }
  collide() { // oriented box against walls and posts, resolved with impulses
    const { hw: HW, hl: HL, zc: ZC, mass: MASS, iz: IZ } = this.body, far = Math.max(2.6, Math.hypot(HW, HL + Math.abs(ZC)) + .1), g = this.wld; for (let it = 0; it < 3; it++) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); let best = 0, post = -1, kind = 0, side = 0, nx = 0, nz = 0, px = 0, pz = 0; const S = g.segs, C = g.circles, K = g.kinds; let now = 0, which = -1, top = Infinity, edge = Infinity;
      const loc = (x: number, z: number) => { const dx = x - this.x, dz = z - this.z; return [dx * c - dz * s, dx * s + dz * c - ZC]; }, test = (d: number, lnx: number, lnz: number, lx: number, lz: number) => { if (d > best) { best = d; post = which; kind = now; edge = top; side = -lx / HW; nx = lnx * c + lnz * s; nz = -lnx * s + lnz * c; px = lx * c + (lz + ZC) * s; pz = -lx * s + (lz + ZC) * c; } };
      this.contacts.clear(); g.near(g.segGrid, this.x, this.z, far, this.contacts, this.y);
      const wall = (a: number[], b: number[], i: number) => { let t0 = 0, t1 = 1; const dx = b[0] - a[0], dz = b[1] - a[1]; let out = false; for (const [p, q] of [[-dx, a[0] + HW], [dx, HW - a[0]], [-dz, a[1] + HL], [dz, HL - a[1]]]) { if (Math.abs(p) < 1e-9) { if (q < 0) out = true; continue; } const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } if (out || t0 >= t1) return;
        if (i >= 0 && (top = this.stops('segs', i, [t0, (t0 + t1) / 2, t1].map(t => [a[0] + dx * t, a[1] + dz * t + ZC]), !it)) === -Infinity) return;
        const L = Math.hypot(dx, dz) || 1; let n = [dz / L, -dx / L]; const side = a[0] * n[0] + a[1] * n[1]; if (side > 0) n = [-n[0], -n[1]]; const depthWall = HW * Math.abs(n[0]) + HL * Math.abs(n[1]) - Math.abs(side); const mid = (t0 + t1) / 2, mx = a[0] + dx * mid, mz = a[1] + dz * mid; const ex = HW - Math.abs(mx), ez = HL - Math.abs(mz); // wall end poking into the box: push out along the nearest box face instead
        if (Math.min(ex, ez) < depthWall && (t0 <= 0 || t1 >= 1)) ex < ez ? test(ex, -Math.sign(mx), 0, mx, mz) : test(ez, 0, -Math.sign(mz), mx, mz); else test(depthWall, n[0], n[1], clamp(mx, -HW, HW), clamp(mz, -HL, HL)); };
      for (const i of this.contacts) { now = K.segs[i]; const o = i * 4; wall(loc(S[o], S[o + 1]), loc(S[o + 2], S[o + 3]), i); }
      now = 1;
      for (const [r, t] of this.above.parked(!it)) { top = t; r.forEach((p, q) => wall(loc(p[0], p[1]), loc(r[(q + 1) % 4][0], r[(q + 1) % 4][1]), -1)); }
      this.contacts.clear(); g.near(g.cirGrid, this.x, this.z, far, this.contacts, this.y);
      for (const i of this.contacts) { now = K.circles[i]; which = i; const o = i * 3, p = loc(C[o], C[o + 1]), r = C[o + 2], qx = clamp(p[0], -HW, HW), qz = clamp(p[1], -HL, HL), dx = qx - p[0], dz = qz - p[1], d = Math.hypot(dx, dz); if (d >= r) continue; if ((top = this.stops('circles', i, [[qx, qz + ZC]], !it)) === -Infinity) continue; if (d > 1e-6) test(r - d, dx / d, dz / d, qx, qz); else { const ex = HW - Math.abs(qx), ez = HL - Math.abs(qz); ex < ez ? test(ex + r, -Math.sign(qx) || 1, 0, qx, qz) : test(ez + r, 0, -Math.sign(qz) || 1, qx, qz); } }
      if (best <= 0) break; const cvx = this.vx + this.w * pz, cvz = this.vz - this.w * px, vn = cvx * nx + cvz * nz, rn = pz * nx - px * nz;
      { const cost = post < 0 ? 0 : g.loose?.strike(post, -vn, -nx, -nz, !!this.cycle) ?? 0; if (cost) { const j = Math.min(cost, -vn * .8 / (1 / MASS + rn * rn / IZ)); this.vx += nx * j / MASS; this.vz += nz * j / MASS; this.w += rn * j / IZ; this.hit = Math.max(this.hit, -vn * .4, j / MASS); if (this.hits.length < 8) this.hits.push({ v: Math.max(Math.min(5.5, -vn * .5), j / MASS), kind, side }); continue; } } // a sign, bench or lamp post gives way; the heavier it is, the harder it shakes and sounds
      if (this.cycle) best = Math.min(best, 0.02); // so narrow that a wall can reach far into it: it slides out over some steps
      best = this.above.aside(best); this.x += nx * best; this.z += nz * best; const along = Math.abs(cvz * nx - cvx * nz); if (along > this.scrape) { this.scrape = along; this.scrapeKind = kind; } if (vn < -.45 && this.hits.length < 8) this.hits.push({ v: -vn, kind, side }); if (vn >= 0) continue;
      const j = -vn * 1.22 / (1 / MASS + rn * rn / IZ), tx = -nz, tz = nx, vt = cvx * tx + cvz * tz, rt = pz * tx - px * tz, jt = clamp(-vt / (1 / MASS + rt * rt / IZ), -j * .35, j * .35); this.vx += (nx * j + tx * jt) / MASS; this.vz += (nz * j + tz * jt) / MASS; this.w += (rn * j + rt * jt) / IZ; this.w = clamp(this.w, -3.5, 3.5); this.hit = Math.max(this.hit, -vn);
      this.above.trip((nx * j + tx * jt) / MASS, (nz * j + tz * jt) / MASS, edge); }
  }
  /** Body and wheel transforms as column-major matrices, then the front callipers if one can see them. */
  matrices(): M4[] {
    const { a: A, b: B, tr: TR, wr: WR, back } = this.profile, RT = back ? back.track / 2 : TR, RR = back?.wheelR ?? WR, brakes: M4[] = [];
    const still = unleant(this);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), f: V3 = [s * cp, -sp, c * cp], r0: V3 = [c, Math.sin(this.roll), -s], up = norm(cross(f, r0)), r = cross(up, f);
    const body = new Float32Array([...r, 0, ...up, 0, ...f, 0, this.x, this.y, this.z, 1]), out = [body];
    for (const [lx, lz, st] of [[TR, A, 1], [-TR, A, 1], [RT, -B, 0], [-RT, -B, 0]]) { const wx = this.x + lx * c + lz * s, wz = this.z - lx * s + lz * c, wy = Math.max(this.under(wx, wz, lx, lz, false), hangs(this.y, still, lx, lz)) + (st ? WR : RR), y = this.yaw + (st ? this.steer : 0) + (lx < 0 ? Math.PI : 0), a = (st ? this.spin : this.spinR * WR / RR) * (lx < 0 ? -1 : 1), S = Math.sin(y), C = Math.cos(y), ca = Math.cos(a), sa = Math.sin(a), X: V3 = [C, 0, -S], F: V3 = [S, 0, C]; out.push(new Float32Array([...X, 0, F[0] * sa, ca, F[2] * sa, 0, F[0] * ca, -sa, F[2] * ca, 0, wx, wy, wz, 1]));
      if (back && st) brakes.push(calliper([wx, wy, wz], this.yaw + this.steer, Math.sign(lx))); }
    return [...out, ...brakes];
  }
}
