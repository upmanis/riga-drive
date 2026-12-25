import type { World } from './world'; import { Vehicle, lightsAt, ring, type Spec, type Traffic, type TrafficView } from './traffic'; import { clamp, cross, norm, type M4, type V3 } from './math';
/** a tram line in one direction, as tools/trams.mjs writes it */
export interface Line { ref: string; to: string; /** a place every 2 m in fiftieths of a metre: the first as it is, then the change of the change */ p: number[]; /** from, to: parts below a bridge */ low: number[][]; /** metres from the start */ stops: number[]; /** [metres, phase] */ lights: number[][]; /** the line it goes on as at its terminus */ then?: number }
export interface TramInfo { spec: Spec; /** the colour of each advertisement; there is one tram for each */ films: number[][]; /** number of the display for each line and terminus */ routes: Record<string, number> }
/** the box of a body, as in traffic.ts */ type Box = Pick<Vehicle, 'x' | 'z' | 'yaw' | 'vx' | 'vz' | 'hw' | 'hl' | 'zc'> & { y?: number };
/** places every 2 m from the end of a tram to AHEAD: [x, z, direction x, direction z, bend] */ type Path = number[][];
/** a point every 2 m: place, direction, speed limit */
interface Track { x: Float64Array; z: Float64Array; v: Float64Array; /** how much it bends: 1 / radius */ bend: Float64Array; low: Uint8Array; n: number; line: Line; /** where the front stands at each stop */ halts: number[] }
const STEP = 2, PIVOT = 4.25, OVER = 3 /* as in tools/traffic/tram.mjs */, LONG = 6 * PIVOT + 2 * OVER, FAST = 11.5 /* m/s */, SPEED_UP = .95, BRAKE = 1.25, HARD = 2.8, SHARP = 2 /* for a light that has just changed */, SIDE = .75 /* m/s² felt in a bend */, STAND = 9 /* seconds at a stop */, PAST = 11 /* metres its front stands beyond the sign of the stop */,
  SEEN = 440 /* they are drawn up to 450 m */, NEAR = 45, REACH = 330 /* where one is put */, APART = 95 /* metres between two trams */, AHEAD = 46 /* metres in which it looks for other tracks */, CLEAR = 2.8 /* people wait this far from the middle of a track */, KINDS = ['a', 'b', 'c'];
class Tram {
  /** the track ahead: its line, and the one after it */ way: Track[] = []; /** place of its front on the first of them */ s = 0; v = 0; goal = 0; off = true; /** seconds left at the stop */ stand = 0; /** lights that are not green: does it stop? */ seen = new Map<number, boolean>(); /** the last stop it served */ served = -1; /** seconds it brakes after a collision */ shock = 0; brake = false; stuck = 0; /** held up by a car or a person, not by a light */ blocked = false;
  /** a tram that it is locked with, and for how many seconds more it takes no notice of it */ past: Tram | null = null; free = 0; /** seconds it has been standing */ still = 0; /** seconds it has been standing because of the same car */ jam = 0; /** seconds for which it pushes cars out of its way */ nudge = 0;
  y = [0, 0, 0, 0]; spin = 0; bodies: Vehicle[];
  constructor(public n: number, spec: Spec) { this.bodies = KINDS.map((k, i) => { const S = { ...spec, id: 'tram' + k, front: i ? PIVOT : PIVOT + OVER, rear: i < 2 ? PIVOT : PIVOT + OVER }, b = new Vehicle(S, -1); b.driverless = b.rails = true; b.off = false; return b; }); }
}
/** a car or bicycle of the traffic with somebody at the wheel */ const driven = (o: object) => o instanceof Vehicle && !o.driverless;
/** The trams: one for each advertisement. They run on the tracks of the map along the real lines, stop at their stops, and wait at the same traffic lights as the cars, on the same clock. Drivers give way to them; they brake for whoever is on the track. */
export class Trams {
  all: Tram[]; private tracks: Track[]; /** the bodies of those on the streets */ bodies: Vehicle[] = []; private think = 0; private lastX = NaN; private lastZ = NaN; private fresh = true; /** which tram of a pair goes first */ private first = new Map<number, Tram>(); /** what each tram has under it and ahead, for one round of decisions */ private paths = new Map<Tram, Path>();
  constructor(private W: World, private T: Traffic, lines: Line[], private info: TramInfo, private rnd: () => number = Math.random) { this.tracks = lines.map(unfold); this.all = info.films.map((_, n) => new Tram(n, info.spec)); }
  /** a place s metres along what the tram has ahead, and behind the end of the track straight on */
  private at(t: Tram, s: number): [number, number, boolean] { let k = 0; while (k + 1 < t.way.length && s > t.way[k].n * STEP) s -= t.way[k++].n * STEP; const w = t.way[k], i = clamp(Math.floor(s / STEP), 0, w.n - 1), f = s / STEP - i; return [w.x[i] + (w.x[i + 1] - w.x[i]) * f, w.z[i] + (w.z[i + 1] - w.z[i]) * f, !!w.low[i]]; }
  private limit(t: Tram, s: number) { let k = 0; while (k + 1 < t.way.length && s > t.way[k].n * STEP) s -= t.way[k++].n * STEP; const w = t.way[k]; return w.v[clamp(Math.round(s / STEP), 0, w.n)]; }
  private length(t: Tram) { return t.way.reduce((s, w) => s + w.n * STEP, 0); }
  /** after its last stop inside the map it goes back as the same line the other way */ private onward(t: Tram) { const next = t.way.at(-1)!.line.then; if (next !== undefined && this.length(t) - t.s < 90) t.way.push(this.tracks[next]); if (t.way.length > 1 && t.s - LONG - 5 > t.way[0].n * STEP) { t.s -= t.way[0].n * STEP; t.served = -1; t.seen.clear(); t.way.shift(); } }
  private inside(b: Box, x: number, z: number, side: number, along: number) { const s = Math.sin(b.yaw), k = Math.cos(b.yaw), dx = x - b.x, dz = z - b.z; return Math.abs(dx * k - dz * s) < b.hw + side && Math.abs(dx * s + dz * k - b.zc) < b.hl + along; }
  private list() { this.bodies = this.all.flatMap(t => t.off ? [] : t.bodies); }
  // ---------- where they are put ----------
  private hiddenFrom(x: number, z: number) { const f = this.T.focus, dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz); return d > SEEN || this.W.ray(f.x, f.z, dx / d, dz / d, d) < d - 8; }
  private unseen(points: (number | boolean)[][]) { return points.every(([x, z]) => this.hiddenFrom(x as number, z as number)); }
  /** Puts a tram on a free piece of track near the player: at the start and after a jump also in sight, later only out of it. */
  private place(t: Tram, first: boolean) {
    const f = this.T.focus, W = this.W, found: { w: Track; s: number; order: number }[] = [];
    for (const w of this.tracks) for (let s = LONG + 2; s < w.n * STEP - 20; s += 24) { const i = s / STEP | 0, d = Math.hypot(w.x[i] - f.x, w.z[i] - f.z); if (d > (first ? 260 : REACH) || d < NEAR || w.line.lights.some(([q]) => s - LONG < q + 24 && s > q - 20) /* not across a junction, nor so near to its light that it could not stop */) continue; found.push({ w, s, order: this.rnd() + d / 900 }); }
    found.sort((a, b) => a.order - b.order); let tries = first ? 60 : 8; const old = { way: t.way, s: t.s };
    for (const { w, s } of found) { if (!tries--) break; t.way = [w]; t.s = s; const pts = [0, 8, 16, 24, LONG].map(q => this.at(t, s - q));
      if (pts.some(([x, z]) => !W.here(x, z) || !this.T.ready(x, z) || Math.hypot(x - f.x, z - f.z) < 25) || this.all.some(o => o !== t && !o.off && o.bodies.some(b => pts.some(([x, z]) => Math.hypot(b.x - x, b.z - z) < (Math.cos(b.yaw - Math.atan2(pts[0][0] - pts[4][0], pts[0][1] - pts[4][1])) > .5 ? APART : 14)))) || [...this.T.out, ...this.T.left].some(c => pts.some(([x, z]) => Math.hypot(c.x - x, c.z - z) < 9)) || !first && !this.unseen(pts)) continue;
      t.off = false; t.seen.clear(); t.v = Math.min(5, this.limit(t, s)); t.stand = t.shock = t.stuck = t.still = t.free = t.jam = t.nudge = 0; this.paths.delete(t); t.blocked = false; t.served = w.halts.findLastIndex(q => q < s + 12); [0, 1, 2, 3].forEach(k => { const [x, z, low] = this.at(t, this.pivot(t, k)); t.y[k] = W.groundH(x, z, low ? -1e9 : undefined); }); this.pose(t, 1); this.list(); return true; }
    t.way = old.way; t.s = old.s; return false;
  }
  private pivot(t: Tram, k: number) { return t.s - OVER - k * 2 * PIVOT; }
  // ---------- decisions, ten times a second ----------
  private decide(t: Tram, me: Box | null) {
    this.onward(t); const reach = Math.max(14, t.v * t.v / 2 / BRAKE + 14); let v = FAST, held = false, behind = false, after: Box | null = null; const stopAt = (gap: number, a = BRAKE, along = 0) => { v = Math.min(v, Math.sqrt(Math.max(0, along * along + 2 * a * .85 * Math.max(0, gap)))); };
    for (let d = -LONG; d < reach; d += STEP) { const q = this.limit(t, t.s + d); v = Math.min(v, d > 0 ? Math.sqrt(q * q + 2 * BRAKE * .8 * d) : q); } // the whole tram has to be through the bend
    let base = 0; t.way.forEach((w, k) => {
      for (const [q, phase] of w.line.lights) { const gap = base + q - t.s; if (gap < -.8 || gap > reach + 6) continue; const lit = lightsAt(this.T.clock, phase); if (!(lit & 4 || lit === 2)) { t.seen.delete(q); continue; } t.seen.set(q, t.seen.get(q) || gap - .5 > t.v * t.v / 2 / SHARP); if (!t.seen.get(q)) continue; stopAt(gap - 1); if (gap < 25) held = true; } // the lights of the cars; when they change it decides once: it goes on only if it could not stop any more, or stops after all if something slows it down first
      w.halts.forEach((q, n) => { const no = k * 1000 + n; if (no <= t.served) return; const gap = base + Math.min(q, w.line.then === undefined ? 1e9 : w.n * STEP - 1) - t.s; if (gap < -6) { t.served = no; return; } if (gap > reach) return; stopAt(gap); if (gap < .8 && t.v < .3) { t.served = no; t.stand = STAND; } }); base += w.n * STEP; });
    if (t.stand > 0) { t.stand -= .1; v = 0; held = true; }
    // cars, the player, other trams and people on the track ahead
    t.blocked = false; const mine = new Set<unknown>(t.bodies), y = t.y[0], f = this.at(t, t.s), rest: Box[] = [...(me ? [me] : []), ...this.T.solids().filter(o => !mine.has(o) && !(t.nudge > 0 && driven(o)) && !(t.free > 0 && t.past!.bodies.includes(o as Vehicle)))].filter(o => Math.abs((o.y ?? y) - y) < 2.5 && Math.hypot(o.x - f[0], o.z - f[1]) < reach + 14);
    for (const o of rest) { const oncoming = (o as Vehicle).rails && Math.cos(o.yaw - t.bodies[0].yaw) < -.8, side = oncoming ? .9 /* it stays on its own track */ : 1.3; for (let d = 0; d < reach; d += 1) { const [x, z] = this.at(t, t.s + d); if (!this.inside(o, x, z, side, .2)) continue; const [a, b] = this.at(t, t.s + d + 1), along = Math.max(0, o.vx * (a - x) + o.vz * (b - z)); stopAt(d - 2.2, d < reach * .6 ? HARD * .7 : BRAKE, along); if (d < 14 && along < .5) { after = o; if ((o as Vehicle).rails || (o as Vehicle).wait && !ring(o as Vehicle, q => mine.has(q))) held = behind = true; else t.blocked = true; } break; } }
    for (const p of this.T.folk) { if (!p.here || p.aboard || Math.abs(p.y - y) > 2.5 || Math.hypot(p.x - f[0], p.z - f[1]) > reach + 2) continue; const nx = p.x + Math.sin(p.yaw) * p.v, nz = p.z + Math.cos(p.yaw) * p.v; for (let d = 0; d < reach; d += 1) { const [x, z] = this.at(t, t.s + d); if (Math.min(Math.hypot(p.x - x, p.z - z), Math.hypot(nx - x, nz - z)) < 1.55) { stopAt(d - 2, HARD * .7); if (d < 14) t.blocked = true; break; } } }
    for (const o of this.all) if (o !== t && !o.off && !(t.free > 0 && t.past === o) && Math.hypot(o.bodies[0].x - f[0], o.bodies[0].z - f[1]) < 90) { const gap = this.meets(t, o); if (gap !== null) { stopAt(gap - 5); if (gap < 14) { held = behind = true; after ??= o.bodies[0]; } } }
    // two trams that stand in each other's way, which the rules above should not allow: one goes on past the other
    t.still = t.v < .1 ? t.still + .1 : 0; t.free -= .1; if (t.still > 8 && t.free <= 0) { const o = this.all.find(o => o !== t && !o.off && o.bodies.includes(after as Vehicle)); if (o && t.n < o.n && o.still > 8 && t.bodies.includes(o.bodies[0].after as unknown as Vehicle)) { t.past = o; t.free = 15; } }
    // a car that gets away neither forwards nor back: after a while the tram pushes it aside at a walking pace
    t.jam = t.v < .1 && t.blocked && after && driven(after) && !(after as Vehicle).wait ? t.jam + .1 : 0; t.nudge = Math.max(0, t.nudge - .1); if (t.jam > 12) { t.jam = 0; t.nudge = 6; } if (t.nudge > 0) v = Math.min(v, .8);
    t.goal = t.shock > 0 ? 0 : v; for (const b of t.bodies) { b.after = after as Vehicle | null; b.wait = t.v < .6 && held && !t.blocked; }
    t.stuck = t.v < .2 && (t.blocked || behind) ? t.stuck + (t.blocked ? .1 : .03 /* the one in front may be at a light, then at a stop */) : 0;
  }
  private path(t: Tram): Path { let l = this.paths.get(t); if (!l) { l = []; const most = Math.min(AHEAD, this.length(t) - t.s); for (let d = -LONG; d < most; d += STEP) { let q = Math.max(0, t.s + d), k = 0; while (k + 1 < t.way.length && q > t.way[k].n * STEP) q -= t.way[k++].n * STEP; const w = t.way[k], i = clamp(q / STEP | 0, 0, w.n - 1), f = q / STEP - i, dx = w.x[i + 1] - w.x[i], dz = w.z[i + 1] - w.z[i], h = Math.hypot(dx, dz) || 1; l.push([w.x[i] + dx * f, w.z[i] + dz * f, dx / h, dz / h, w.bend[i]]); } this.paths.set(t, l); } return l; }
  /** Where two tracks come together or cross, or lie so close in a bend that the long bodies would touch: only one tram at a time, the one that is nearer or already there. Metres to that place if this one has to wait.
   *  Both trams look at the same pair of places, and the order stays as it is while the one that would have to wait instead could not stop any more. So never both of them go, and never both wait. */
  private meets(t: Tram, o: Tram): number | null {
    const [p, q] = t.n < o.n ? [t, o] : [o, t], key = p.n * 100 + q.n, P = this.path(p), Q = this.path(q); let d = 1e9, e = 1e9;
    P.forEach((a, i) => Q.forEach((b, j) => { const x = a[0] - b[0], z = a[1] - b[1]; if (x * x + z * z > 16 || i * STEP >= d && j * STEP >= e) return; const c = a[2] * b[2] + a[3] * b[3]; if (Math.hypot(x, z) > (c < -.8 ? 2.45 + 17 * Math.max(a[4], b[4]) /* in a bend the front swings out and the middle cuts in */ : 2.75)) return; d = Math.min(d, i * STEP); e = Math.min(e, j * STEP); }));
    d -= LONG; e -= LONG; if (d > 1e8 || d < 0 && e < 0) { this.first.delete(key); return null; }
    const near = d < 0 ? p : e < 0 ? q : d <= e ? p : q, old = this.first.get(key), [v, gap] = near === p ? [q.v, e] : [p.v, d]; // speed of the one that would wait, and how far it still has
    const go = !old || d < 0 || e < 0 || gap - 6 > v * v / 2 / BRAKE ? near : old; this.first.set(key, go); if (go === t) return null;
    const [m, l] = t === p ? [P, Q] : [Q, P], a = m[LONG / STEP | 0]; if (a && l.some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.3 && a[2] * b[2] + a[3] * b[3] > .8)) return null; // on the same track already, behind it: that is seen from the bodies
    return t === p ? d : e;
  }
  /** For people: is this place on the track just ahead of a tram that wants to go on? Then the way off the track and how far from its middle the place is, both to the side it lies on. */
  wants(x: number, y: number, z: number): { nx: number; nz: number; off: number } | null {
    if (this.T.hidden) return null; // switched off together with the cars: nobody steps aside for a tram that is not there
    for (const t of this.all) {
      if (t.off || t.v < 1 && !t.blocked && t.goal < .3 /* it waits for something else */ || Math.abs(t.y[0] - y) > 2.5) continue;
      const f = t.bodies[0]; if (Math.hypot(f.x - x, f.z - z) > AHEAD + 8) continue;
      const P = this.path(t), from = LONG / STEP | 0, to = Math.min(P.length, from + Math.ceil(Math.max(12, t.v * 4) / STEP));
      for (let i = from; i < to; i++) { const [a, b, ux, uz] = P[i], dx = x - a, dz = z - b, along = dx * ux + dz * uz; if (Math.abs(along) > STEP * .6) continue; const side = dx * uz - dz * ux, s = Math.sign(side) || 1; if (Math.abs(side) < CLEAR) return { nx: uz * s, nz: -ux * s, off: Math.abs(side) }; }
    }
    return null;
  }
  /** something hit this body, or it hit something */ struck(b: Vehicle) { const t = this.all.find(t => t.bodies.includes(b)); if (t) t.shock = 3; }
  // ---------- movement ----------
  step(dt: number, me: Box | null) {
    const f = this.T.focus; if (Math.hypot(f.x - this.lastX, f.z - this.lastZ) > 25) this.fresh = true; this.lastX = f.x; this.lastZ = f.z;
    if (this.fresh && this.T.ready(f.x, f.z, 128)) { this.fresh = false; const gone = this.all.filter(t => t.off || Math.hypot(t.bodies[1].x - f.x, t.bodies[1].z - f.z) > REACH); for (const t of gone) t.off = true; this.list(); for (const t of gone) this.place(t, true); }
    if ((this.think += dt) >= .1) { this.think = 0; this.paths.clear(); let moves = 1; for (const t of this.all) {
      if (!t.off) { const p = t.bodies.map(b => [b.x, b.z]), lost = p.some(([x, z]) => !this.W.here(x, z)) && t.s < this.length(t) || t.s - LONG > this.length(t), far = p.every(([x, z]) => Math.hypot(x - f.x, z - f.z) > SEEN); if (lost || far || t.stuck > 25 && this.unseen(p)) { t.off = true; this.list(); } else this.decide(t, me); }
      if (t.off && !this.fresh && moves > 0 && this.rnd() < .1) { moves--; this.place(t, false); } } }
    for (const t of this.all) if (!t.off) { t.shock = Math.max(0, t.shock - dt); const v0 = t.v; t.v += clamp(t.goal - t.v, -dt * (t.shock > 0 || t.goal < t.v - .5 ? HARD : BRAKE * 1.1), dt * SPEED_UP); if (t.goal < .05 && t.v < .06) t.v = 0; t.brake = t.v < v0 - .3 * dt || t.v < .1; t.s += t.v * dt; t.spin += t.v * dt / this.info.spec.wheelR; this.pose(t, Math.min(1, dt * 12)); }
  }
  /** The pivots are on the track, and each body reaches from one to the next. */
  private pose(t: Tram, u: number) {
    const P = [0, 1, 2, 3].map(k => { const s = this.pivot(t, k), [x, z, low] = this.at(t, s); if (this.W.here(x, z)) { const d = (this.W.groundH(x, z, low ? t.y[k] : undefined) - t.y[k]) * u, most = u / 12 * (.5 + t.v * .25); t.y[k] += clamp(d, -most, most); } return [x, z]; }); // no track is steep: at the end of some bridges the ground has a gap, which a tram must not fall into
    t.bodies.forEach((b, k) => { const [ax, az] = P[k], [bx, bz] = P[k + 1], yaw = Math.atan2(ax - bx, az - bz); b.x = (ax + bx) / 2; b.z = (az + bz) / 2; b.y = (t.y[k] + t.y[k + 1]) / 2; b.yaw = yaw; b.pitch = Math.atan2(t.y[k + 1] - t.y[k], 2 * PIVOT); b.v = t.v; b.vx = Math.sin(yaw) * t.v; b.vz = Math.cos(yaw) * t.v; b.w = 0; b.brake = t.brake; b.loose = 0; });
  }
  /** Adds them to what the renderer draws: bodies, pictures, display and bogies, eleven matrices for each tram. */
  show(out: TrafficView) {
    const f = this.T.focus, put = (id: string, part: string, mats: M4[], lamps: number, paint: number[] | null, at: number[], lit = false) => { const j = out.ids.length; out.ids.push(id); out.first.push(out.mats.length); out.parts.push([[part, mats.length]]); if (lit) out.lit.push(j); out.lamps.push(lamps); out.at.push(...at); for (const m of mats) { out.mats.push(m); out.paint.push(paint); out.owner.push(j); } };
    for (const t of this.all) { if (t.off || t.bodies.every(b => Math.hypot(b.x - f.x, b.z - f.z) > SEEN + 20)) continue; const line = (t.way[1] && t.s > t.way[0].n * STEP - 1 ? t.way[1] : t.way[0]).line;
      t.bodies.forEach((b, k) => { const S = b.spec, M = frame(b.x, b.y, b.z, b.yaw, b.pitch), at = [b.x, b.y, b.z, b.yaw, S.width / 2, S.front, S.rear, k === 1 ? 2 : +t.brake + (k ? .5 : .25)]; put(S.id, 'tr_', [M], +t.brake, this.info.films[t.n], at, true); put(`ad${t.n}${KINDS[k]}`, 'trx_', [M], 0, null, at); if (!k) { const r = this.info.routes[line.ref + ' ' + line.to]; if (r !== undefined) put('rt' + r, 'trx_', [M], 0, null, at); } });
      const m = t.bodies[1]; put('tram', 'trw_', [0, 1, 2, 3].map(k => { const s = this.pivot(t, k), [x, z] = this.at(t, s), [ax, az] = this.at(t, s + 1), [bx, bz] = this.at(t, s - 1); return frame(x, t.y[k], z, Math.atan2(ax - bx, az - bz), t.bodies[Math.min(k, 2)].pitch); }), 0, null, [m.x, m.y, m.z, m.yaw, 1.2, LONG / 2, LONG / 2, 2]); }
  }
}
const frame = (x: number, y: number, z: number, yaw: number, pitch: number): M4 => { const s = Math.sin(yaw), k = Math.cos(yaw), c = Math.cos(pitch), f: V3 = [s * c, -Math.sin(pitch), k * c], up = norm(cross(f, [k, 0, -s])), r = cross(up, f); return new Float32Array([...r, 0, ...up, 0, ...f, 0, x, y, z, 1]); };
/** The numbers of a line as places, and how fast each of them may be passed. */
function unfold(line: Line): Track {
  const q = [...line.p]; for (let i = 2; i < q.length; i++) q[i] += i < 4 ? q[i - 2] : 2 * q[i - 2] - q[i - 4]; const n = q.length / 2 - 1, x = new Float64Array(n + 1), z = new Float64Array(n + 1), v = new Float64Array(n + 1), bends = new Float64Array(n + 1), low = new Uint8Array(n + 1); for (let i = 0; i <= n; i++) { x[i] = q[i * 2] / 50; z[i] = q[i * 2 + 1] / 50; }
  for (const [a, b] of line.low) for (let i = a / STEP | 0; i <= b / STEP; i++) low[i] = 1;
  for (let i = 0; i <= n; i++) { const a = clamp(i - 3, 0, n - 6), b = a + 3, c = a + 6, u = Math.atan2(x[b] - x[a], z[b] - z[a]), w = Math.atan2(x[c] - x[b], z[c] - z[b]), bend = Math.abs(Math.atan2(Math.sin(w - u), Math.cos(w - u))) / (3 * STEP); bends[i] = bend; v[i] = Math.min(FAST, Math.max(3, Math.sqrt(SIDE / Math.max(bend, 1e-4)))); }
  // with a light just behind the stop people get in before the light: past it the tram would stand in the junction while the others have green
  const halts = line.stops.map(q => { const light = line.lights.find(([l]) => l > q - 2 && l < q + PAST + 2); return light ? light[0] - 1.5 : q + PAST; });
  return { x, z, v, bend: bends, low, n, line, halts };
}
