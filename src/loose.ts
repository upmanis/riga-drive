import type { World } from './world';
import type { Renderer } from './renderer'; import type { Profile } from './vehicles';
import type { Tile } from './stream'; import type { TileFile } from './tile-worker';
import { clamp, cross, dot, type V3 } from './math'; import { KNOCKABLE, knockable, type Knockable, type Physics } from './knockable';
/** Sign posts, traffic lights, tall and old-style lamp posts, benches, bins and bicycles; how heavy each is stands in knockable.ts. They are solid until something drives into them, then small rigid bodies that fall, slide and can be pushed again. */
export interface Pusher { x: number; y: number; z: number; yaw: number; vx: number; vz: number; w: number; hw: number; hl: number; zc: number; /** heights of its bonnet, roof and boot, as in vehicles.ts; if not given, they follow from its length */ tops?: Tops; /** nobody drives it */ driverless?: boolean }
type Tops = Profile['tops']; const CAR: Tops = { bonnet: [.9, .85], roof: 1.38, boot: [-1.5, .95] }, VAN: Tops = { bonnet: [2.05, 1.28], roof: 2.61, boot: [-3.2, 2.61] }, topsOf = (c: Pusher) => c.tops ?? (c.hl > 2.6 ? VAN : CAR);
/** n: its number among the models of its tile */
interface Thing { kind: string; is: Knockable; k: Physics; tile: string; n: number; x: number; y: number; z: number; yaw: number; strain: number; /** its colour, 0 to 255 each */ paint: number[] }
/** a bicycle that stands or lies in the street; only one that stands has a number `i`, that of its collider */
export interface Found { i: number; body: Body | null; kind: string; paint: number[]; x: number; y: number; z: number; yaw: number }
/** `p` is the point it turns about, `c` the same point in the model: the foot while a post still holds in the ground, the centre of mass afterwards. `R` holds the model's axes in the world, one after another. */
export interface Body { t: Thing; held: boolean; im: number; I: V3; c: V3; com: V3; pts: V3[]; p: V3; v: V3; w: V3; R: number[]; still: number; age: number; asleep: boolean; fresh: boolean; reach: number; /** a bicycle the player had: it belongs to no tile, and cycle/bikes.ts draws it */ own?: boolean }
const DT = 1 / 120, G = 9.81, GRIP = .7;
/** things that stand free: centre of mass, size, how far they reach, and the points that touch the ground, walls and cars */
export interface Shape { com: V3; size: V3; reach: number; pts: V3[] }
const bench: V3[] = [], bin: V3[] = [], BIKE: Shape = { com: [0, .5, 0], size: [.45, 1, 1.7], reach: 1.1, pts: [[0, 0, .54], [0, 0, -.54], [0, .34, .87], [0, .34, -.87], [0, .66, .54], [0, .66, -.54], [.28, 1.05, .2], [-.28, 1.05, .2], [.06, .97, -.38], [-.06, .97, -.38], [.16, .12, -.05], [-.16, .44, -.05]] };
for (const x of [-.9, 0, .9]) bench.push([x, 0, -.22], [x, 0, .24], [x, .46, .24], [x, .46, -.2], [x, .9, -.32]); for (let k = 0; k < 6; k++) { const x = Math.cos(k * 1.0472), z = Math.sin(k * 1.0472); bin.push([x * .13, 0, z * .13], [x * .23, .5, z * .23], [x * .24, 1.05, z * .24]); }
const SHAPES: Partial<Record<Knockable, Shape>> = { bench: { com: [0, .42, -.05], size: [1.8, .9, .55], reach: 1.1, pts: bench }, bin: { com: [0, .5, 0], size: [.48, 1.1, .48], reach: .9, pts: bin }, bicycle: BIKE };
/** posts: the points of what sits at the top, on a post of height h; a plate on a sign, the box with the lamps, the arm of a street lamp, a lantern and the thick foot below it */
const plate = (h: number): V3[] => [h - .62, h].flatMap(y => [-.3, .3].map((x): V3 => [x, y, .045])), HEADS: Partial<Record<Knockable, (h: number) => V3[]>> = { trafficLight: h => [[0, h, .05], ...[2.3, 3.35].flatMap(y => [-.2, .2].flatMap((x): V3[] => [[x, y, .05], [x, y, .38]]))], lampPost: h => [[0, 8.1, 0], [0, 8.35, .85], [-.14, h, 1.6], [.14, h, 1.6], [-.14, h, 2.35], [.14, h, 2.35]], lanternPost: h => [[0, h, 0], ...[0, 1, 2, 3, 4, 5].flatMap((k): V3[] => [[.2, 0], [.2, .25], [.22, h - .35]].map(([r, y]): V3 => [Math.cos(k * 1.0472) * r, y, Math.sin(k * 1.0472) * r]))] };
/** how far in front of its post the light of a street lamp hangs, as in tools/steps/furnish.mjs */
const LIGHT: Partial<Record<Knockable, number>> = { lampPost: 1.95, lanternPost: 0 };
const out = (R: number[], a: V3): V3 => [R[0] * a[0] + R[3] * a[1] + R[6] * a[2], R[1] * a[0] + R[4] * a[1] + R[7] * a[2], R[2] * a[0] + R[5] * a[1] + R[8] * a[2]];
const into = (R: number[], a: V3): V3 => [R[0] * a[0] + R[1] * a[1] + R[2] * a[2], R[3] * a[0] + R[4] * a[1] + R[5] * a[2], R[6] * a[0] + R[7] * a[1] + R[8] * a[2]];
const sum = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** where a lying body's model has its origin: for a bicycle, the road between its wheels */
export const foot = (b: Body): V3 => sum(b.p, out(b.R, b.c), -1);
export class Loose {
  /** everything that was knocked over, also in tiles that are not loaded now */ bodies: Body[] = []; /** what still stands in the loaded tiles, by collider */ private things = new Map<number, Thing>(); /** lights of lamp posts that fell since the last picture */ private dark: number[][] = []; private tops: Record<string, number> = {}; private set = new Set<number>(); private loaded = new Set<string>();
  /** taken away by the player, by tile and number, also in tiles that are not loaded now; and those of them still in the picture */ private gone = new Set<string>();
  private hidden: Thing[] = [];
  constructor(private W: World) { const H = W.head; for (const kind of H.names) if (knockable(kind)) { const m = H.meshes[kind][0], q = new Float32Array(W.buf.slice(W.base + m.v, W.base + m.v + m.nv * 32)); let top = 0; for (let k = 1; k < q.length; k += 8) top = Math.max(top, q[k]); this.tops[kind] = top; } }
  /** The things of a tile that was just loaded. What was knocked over before stays down. */
  add(t: Tile, h: TileFile, buf: ArrayBuffer, base: number) {
    this.loaded.add(t.key); if (!h.n) return; const f = new Float32Array(buf, base + h.f, h.n * 7), U = new Uint8Array(buf, base + h.c, h.n * 4), C = new Float32Array(buf, base + h.circles, h.nc * 3), c0 = t.slot * this.W.head.max.circles, down = new Map(this.bodies.filter(b => !b.own && b.t.tile === t.key).map(b => [b.t.n, b]));
    for (const { r } of h.cells) for (let e = 0; e < r.length; e += 3) { const kind = this.W.head.names[r[e]], is = knockable(kind); if (!is) continue;
      for (let n = r[e + 1]; n < r[e + 1] + r[e + 2]; n++) { const o = n * 7; let i = 0; while (i < h.nc && Math.hypot(C[i * 3] - f[o], C[i * 3 + 1] - f[o + 2]) > .01) i++; if (i === h.nc) continue; // its post; the two are rounded a little differently
        const thing: Thing = { kind, is, k: KNOCKABLE[is], tile: t.key, n, x: f[o] + t.ox, y: f[o + 1], z: f[o + 2] + t.oz, yaw: f[o + 3], strain: 0, paint: [...U.subarray(n * 4, n * 4 + 3)] };
        if (this.gone.has(t.key + ':' + n)) {
          this.W.drop(c0 + i);
          this.hidden.push(thing);
          continue;
        }
        const b = down.get(n); if (b) { this.W.drop(c0 + i); b.fresh = true; } else this.things.set(c0 + i, thing); } }
  }
  remove(tile: string) { this.loaded.delete(tile); for (const [i, t] of this.things) if (t.tile === tile) this.things.delete(i); this.hidden = this.hidden.filter(t => t.tile !== tile); }
  // ---------- bicycles that the player takes and leaves, see cycle/bikes.ts ----------
  /** The bicycles within r metres that stand in the street or lie there and move no more. */
  bicycles(x: number, z: number, r: number): Found[] {
    const out: Found[] = [];
    for (const [i, t] of this.things) {
      if (t.is === 'bicycle' && Math.hypot(t.x - x, t.z - z) < r) out.push({ i, body: null, kind: t.kind, paint: t.paint, x: t.x, y: t.y, z: t.z, yaw: t.yaw });
    }
    for (const b of this.bodies) {
      if (b.own || b.t.is !== 'bicycle' || !this.loaded.has(b.t.tile) || Math.hypot(b.p[0] - x, b.p[2] - z) >= r) continue;
      const [a, c, d] = foot(b);
      out.push({ i: -1, body: b, kind: b.t.kind, paint: b.t.paint, x: a, y: c, z: d, yaw: 0 });
    }
    return out;
  }
  /** Takes one of them out of the street for good: neither drawn nor solid there any more. */
  lift(f: Found) {
    const t = f.body ? f.body.t : this.things.get(f.i);
    if (!t) return;
    if (f.body) this.bodies = this.bodies.filter(b => b !== f.body);
    else {
      this.things.delete(f.i);
      this.W.drop(f.i);
    }
    this.gone.add(t.tile + ':' + t.n);
    this.hidden.push(t);
  }
  /** Whether it is still where it was found. */
  has(f: Found) {
    return f.body ? this.bodies.includes(f.body) : this.things.has(f.i);
  }
  /** A bicycle, or something else of this shape and weight, falls from here: its place, axes, speed and spin. Whoever tosses it draws it. */
  toss(o: V3, R: number[], v: V3, w: V3, shape = BIKE, M: number = KNOCKABLE.bicycle.mass): Body {
    const k = KNOCKABLE.bicycle;
    const { size: [a, h, d], com, pts, reach } = shape;
    const t: Thing = { kind: '', is: 'bicycle', k, tile: '', n: -1, x: o[0], y: o[1], z: o[2], yaw: 0, strain: 0, paint: [] };
    const I: V3 = [M * (h * h + d * d) / 12, M * (a * a + d * d) / 12, M * (a * a + h * h) / 12];
    const p = sum(o, out(R, com));
    const b: Body = { t, held: false, im: 1 / M, I, c: com, com, pts, p, v, w, R: [...R], still: 0, age: 0, asleep: false, fresh: false, reach, own: true };
    this.bodies.push(b);
    return b;
  }
  drop(b: Body) {
    this.bodies = this.bodies.filter(o => o !== b);
  }
  /** Something moves into collider `i` at `v` m/s in the direction dx, dz. Returns the push (N s) it costs to bring the thing down, or 0 if it is solid or still holds. */
  strike(i: number, v: number, dx: number, dz: number, /** by a bicycle: it brings down only what is light and stands free */ light = false) {
    const t = this.things.get(i); if (!t || v <= 0 || light && (t.k.mass > 30 || 'fall' in t.k)) return 0; const k = t.k, M = k.mass; t.strain = k.shove ? t.strain + v : v; if (t.strain < k.breaksAt) return 0; this.things.delete(i); this.W.drop(i); const arm = LIGHT[t.is]; if (arm !== undefined) this.dark.push([t.x + Math.sin(t.yaw) * arm, t.z + Math.cos(t.yaw) * arm]);
    const side = Math.random() < .5 ? -1 : 1, C = Math.cos(t.yaw), S = Math.sin(t.yaw), R = [C, 0, -S, 0, 1, 0, S, 0, C], p: V3 = [t.x, t.y, t.z];
    const free = SHAPES[t.is]; if (!free) { const h = this.tops[t.kind], pts: V3[] = []; for (let y = 0; y < h - .6; y += .4) pts.push([0, y, 0]); pts.push(...(HEADS[t.is] ?? plate)(h)); const spin = clamp(v / .5, 1, Math.min(12, k.fall ?? 12)); this.bodies.push({ t, held: true, im: 0, I: [M * h * h / 3, M / 22, M * h * h / 3], c: [0, 0, 0], com: [0, h * .55, 0], pts, p, v: [0, 0, 0], w: [dz * spin, (Math.random() - .5) * 2, -dx * spin], R, still: 0, age: 0, asleep: false, fresh: true, reach: h }); }
    else { const { size: [a, b, d], com, pts, reach } = free; this.bodies.push({ t, held: false, im: 1 / M, I: [M * (b * b + d * d) / 12, M * (a * a + d * d) / 12, M * (a * a + b * b) / 12], c: com, com, pts, p: sum(p, out(R, com)), v: [(dx + dz * side * .45) * v * .6, Math.min(2.4, v * .2), (dz - dx * side * .45) * v * .6], w: [dz * Math.min(6, v * .4), side * Math.min(5, v * .25), -dx * Math.min(6, v * .4)], R, still: 0, age: 0, asleep: false, fresh: true, reach }); }
    return k.slows + M * v * .7;
  }
  /** Makes the point at `r` move along `n` at `want` m/s or more, seen from something moving at `u`; returns the push. */
  private push(b: Body, r: V3, n: V3, want: number, u: V3, most = 1e9, both = false) {
    const vel = sum(sum(b.v, cross(b.w, r)), u, -1), a = into(b.R, cross(r, n)), t = out(b.R, [a[0] / b.I[0], a[1] / b.I[1], a[2] / b.I[2]]), K = b.im + dot(cross(t, r), n); let j = (want - dot(vel, n)) / Math.max(K, 1e-4); j = clamp(j, both ? -most : 0, most); b.v = sum(b.v, n, j * b.im); b.w = sum(b.w, t, j); return j;
  }
  private touch(b: Body, r: V3, n: V3, deep: number, u: V3, grip: number, /** at most how fast it is pushed out, m/s */ most = 3) {
    const vn = dot(sum(sum(b.v, cross(b.w, r)), u, -1), n), j = this.push(b, r, n, Math.max(Math.min(most, deep * 14), vn < -1 ? -vn * .22 : 0), u); if (j <= 0) return 0; const vel = sum(sum(b.v, cross(b.w, r)), u, -1), s = sum(vel, n, -dot(vel, n)), l = Math.hypot(...s); if (l > 1e-4) this.push(b, r, [s[0] / l, s[1] / l, s[2] / l], 0, u, j * grip, true); return j;
  }
  /** Where a point is inside a car: outward direction and depth. Bonnet and boot are lower than the roof, and there is room below. */
  private inCar(c: Pusher, q: V3): { n: V3; deep: number } | null {
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = q[0] - c.x, dz = q[2] - c.z, x = dx * k - dz * s, z = dx * s + dz * k - c.zc, y = q[1] - c.y, ex = c.hw - Math.abs(x), ez = c.hl - Math.abs(z); if (ex <= 0 || ez <= 0 || y < .2) return null; const { bonnet, roof, boot } = topsOf(c), up = (z > bonnet[0] ? bonnet[1] : z < boot[0] ? boot[1] : roof) - y; if (up <= 0) return null;
    if (up < ex && up < ez) return { n: [0, 1, 0], deep: up }; const a = ex < ez ? Math.sign(x) || 1 : 0, f = a ? 0 : Math.sign(z) || 1; return { n: [a * k + f * s, 0, -a * s + f * k], deep: Math.min(ex, ez) };
  }
  /** One step of 1/120 s. Returns the push (N s) the first car gets back, if that is the player's. */
  step(cars: Pusher[], player = true) { let jx = 0, jz = 0;
    for (const b of this.bodies) { if (b.own ? !this.W.here(b.p[0], b.p[2]) : !this.loaded.has(b.t.tile)) continue;
      if (b.own) b.t.y = b.p[1];
      const close = cars.filter(c => Math.hypot(c.x - b.p[0], c.z - b.p[2]) < b.reach + Math.max(3.2, c.hl + .4)); if (b.asleep) { if (!close.some(c => Math.hypot(c.vx, c.vz) > .1 && b.pts.some(q => this.inCar(c, sum(b.p, out(b.R, sum(q, b.c, -1))))))) continue; b.asleep = false; b.still = b.age = 0; }
      b.age += DT; b.fresh = true; if (b.held) { const r = out(b.R, b.com); b.w = sum(b.w, this.turn(b, cross(r, [0, -b.t.k.mass * G * DT, 0]))); this.calm(b); } else b.v[1] -= G * DT;
      const arms = b.pts.map(q => out(b.R, sum(q, b.c, -1))); let down = false;
      for (const r of arms) for (const c of close) { const q = sum(b.p, r), h = this.inCar(c, q); if (h) { const j = this.touch(b, r, h.n, h.deep, [c.vx + c.w * (q[2] - c.z), 0, c.vz - c.w * (q[0] - c.x)], .3, c.driverless && Math.hypot(c.vx, c.vz) < .3 ? .3 /* a car that stands throws nothing */ : 3); if (b.held) this.calm(b); else if (player && c === cars[0]) { /* what it costs to break a post off is in strike */ jx -= h.n[0] * j; jz -= h.n[2] * j; } } }
      if (!b.held) { this.walls(b, arms); for (const r of arms) { const q = sum(b.p, r); if (q[1] > b.t.y + 3) continue; const deep = this.W.groundH(q[0], q[2], b.p[1] + .5) + .02 - q[1]; if (deep > 0) { down = true; this.touch(b, r, [0, 1, 0], Math.max(0, deep - .01), [0, 0, 0], GRIP); } } }
      const slow = Math.exp(-DT * (down ? 2.2 : b.held ? 1.2 : .25)); b.w = b.w.map(q => q * slow) as V3; b.p = sum(b.p, b.v, DT); this.spin(b);
      if (b.held && (b.R[4] < .3 || b.age > 4)) { // lying down: the foot breaks out of the ground
        const r = out(b.R, b.com), h = this.tops[b.t.kind], M = b.t.k.mass, i = M * h * h / 12; b.v = cross(b.w, r); const k = Math.min(.4, 6 / (Math.hypot(...b.v) || 1)); b.v = [b.v[0] * k, clamp(b.v[1] * k, -2, 1), b.v[2] * k]; b.w = b.w.map(q => q * .5) as V3; b.p = sum(b.p, r); b.c = b.com; b.im = 1 / M; b.I = [i, M / 22, i]; b.held = false; }
      const V = Math.hypot(...b.v), Q = Math.hypot(...b.w); b.still = !b.held && down && V < .12 && Q < .25 ? b.still + DT : 0; if (b.still > .4 || !b.held && b.age > 10 && V < .5) { b.asleep = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
    }
    return [jx, jz];
  }
  /** A post that still holds at its foot tips no faster than its row allows. */
  private calm(b: Body) { const l = Math.hypot(...b.w), most = b.t.k.fall ?? 14; if (l > most) b.w = b.w.map(q => q * most / l) as V3; }
  private turn(b: Body, L: V3): V3 { const a = into(b.R, L); return out(b.R, [a[0] / b.I[0], a[1] / b.I[1], a[2] / b.I[2]]); }
  private spin(b: Body) { const l = Math.hypot(...b.w); if (l < 1e-6) return; const n: V3 = [b.w[0] / l, b.w[1] / l, b.w[2] / l], c = Math.cos(l * DT), s = Math.sin(l * DT), rot = (a: V3): V3 => { const x = cross(n, a), d = dot(n, a) * (1 - c); return [a[0] * c + x[0] * s + n[0] * d, a[1] * c + x[1] * s + n[1] * d, a[2] * c + x[2] * s + n[2] * d]; }; let X = rot([b.R[0], b.R[1], b.R[2]]), Y = rot([b.R[3], b.R[4], b.R[5]]); const q = Math.hypot(...X); X = [X[0] / q, X[1] / q, X[2] / q]; Y = sum(Y, X, -dot(X, Y)); const e = Math.hypot(...Y); Y = [Y[0] / e, Y[1] / e, Y[2] / e]; b.R = [...X, ...Y, ...cross(X, Y)]; }
  /** Nothing goes through a wall: a point on the far side of one, seen from the middle, is pushed back. */
  private walls(b: Body, arms: V3[]) {
    if (Math.hypot(b.v[0], b.v[2]) + Math.hypot(...b.w) < .1) return; const S = this.W.segs; this.set.clear(); for (const i of this.W.near(this.W.segGrid, b.p[0], b.p[2], b.reach, this.set, b.p[1] + .5)) { const o = i * 4, ax = S[o] - b.p[0], az = S[o + 1] - b.p[2], ex = S[o + 2] - S[o], ez = S[o + 3] - S[o + 1], L = Math.hypot(ex, ez); if (L < .01) continue; let nx = -ez / L, nz = ex / L, d = -(ax * nx + az * nz); if (d < 0) { nx = -nx; nz = -nz; d = -d; }
      for (const r of arms) { const far = -(r[0] * nx + r[2] * nz) - d; if (far <= 0) continue; const f = d / (d + far), u = ((r[0] * f - ax) * ex + (r[2] * f - az) * ez) / (L * L); if (u >= 0 && u <= 1) this.touch(b, r, [nx, 0, nz], far, [0, 0, 0], .3); } }
  }
  /** Hands everything that moved to the renderer. */
  show(R: Renderer) {
    for (const t of this.hidden.splice(0)) R.move(t.tile, t.n, Array(12).fill(0), [t.x, t.y + .5, t.z], 0);
    for (const [x, z] of this.dark.splice(0)) R.unlight(x, z); for (const b of this.bodies) { if (b.own || !b.fresh || !this.loaded.has(b.t.tile)) continue; b.fresh = false; const m = b.R, o = sum(b.p, out(m, b.c), -1), mid = sum(o, out(m, b.com)); R.move(b.t.tile, b.t.n, [m[0], m[3], m[6], o[0], m[1], m[4], m[7], o[1], m[2], m[5], m[8], o[2]], mid, b.reach); } }
}
