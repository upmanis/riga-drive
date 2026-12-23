import { clamp } from './math'; import type { TrafficData } from './traffic'; import type { Loose } from './loose';
export interface MeshRef { v: number; nv: number; i: number; ni: number }
interface Head {
  origin: [number, number]; size: [number, number]; field: [number, number]; spawn: { x: number; z: number; yaw: number }; spawns?: Record<string, { x: number; z: number; yaw: number }>; kerb: number; /** heights above sea level in 1/unit m, one per step */ terrain: { x: number; z: number; step: number; w: number; h: number; unit: number; o: number }; monument: [number, number]; fields: number;
  world: MeshRef & { d?: number; tiles: number[][] }; meshes: Record<string, MeshRef[]>; instances: Record<string, { f: number; c: number; n: number }>;
  /** drawing distances of single models */ cfg?: Record<string, { far: number; mid: number; max: number; shadow?: boolean; trim?: boolean }>; kinds?: { segs: string; circles: string }; traffic?: TrafficData; segs: { o: number; n: number }; circles: { o: number; n: number }; lights: { o: number; n: number }; dense: { o: number; w: number; h: number };
}
const CELL = 8;
/** City data plus the ground and collision queries the car needs. */
export class World {
  segGrid = new Map<number, number[]>(); cirGrid = new Map<number, number[]>(); segs: Float32Array; circles: Float32Array; fields: Int8Array; terrain: Int16Array;
  constructor(public head: Head, public buf: ArrayBuffer, public base: number) {
    this.segs = new Float32Array(buf, base + head.segs.o, head.segs.n * 4); this.circles = new Float32Array(buf, base + head.circles.o, head.circles.n * 3); this.fields = new Int8Array(buf, base + head.fields, head.field[0] * head.field[1] * 4); this.terrain = new Int16Array(buf, base + head.terrain.o, head.terrain.w * head.terrain.h);
    const put = (g: Map<number, number[]>, x0: number, z0: number, x1: number, z1: number, i: number) => { for (let a = Math.floor(Math.min(x0, x1) / CELL); a <= Math.floor(Math.max(x0, x1) / CELL); a++) for (let b = Math.floor(Math.min(z0, z1) / CELL); b <= Math.floor(Math.max(z0, z1) / CELL); b++) { const k = a * 4096 + b; let l = g.get(k); if (!l) g.set(k, l = []); l.push(i); } };
    for (let i = 0; i < head.segs.n; i++) { const s = this.segs, o = i * 4; put(this.segGrid, s[o], s[o + 1], s[o + 2], s[o + 3], i); }
    for (let i = 0; i < head.circles.n; i++) { const c = this.circles, o = i * 3; put(this.cirGrid, c[o] - c[o + 2], c[o + 1] - c[o + 2], c[o] + c[o + 2], c[o + 1] + c[o + 2], i); }
  }
  static async load(url: string, progress: (f: number) => void): Promise<World> {
    const r = await fetch(url); if (!r.ok || !r.body) throw new Error(`Could not load the city (${r.status})`);
    const total = +(r.headers.get('content-length') || 0); let got = 0;
    const counted = r.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({ transform(c, k) { got += c.length; if (total) progress(Math.min(1, got / total)); k.enqueue(c); } }));
    let buf = await new Response(counted).arrayBuffer(); // some hosts gunzip for us, some do not
    if (new Uint8Array(buf, 0, 2).join() === '31,139') buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const d = new DataView(buf); if (d.getUint32(0, true) !== 0x41474952) throw new Error('City file is not valid'); const n = d.getUint32(4, true);
    return new World(JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), buf, 8 + n);
  }
  /** Signed distance in metres to a ground class (0 road, 1 grass, 2 water, 3 cobbles); positive inside, clamped to 4 m. */
  field(ch: number, x: number, z: number) {
    const [w, h] = this.head.field, u = clamp((x - this.head.origin[0]) * 2 - .5, 0, w - 1.001), v = clamp((z - this.head.origin[1]) * 2 - .5, 0, h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, f = this.fields, k = (j * w + i) * 4 + ch;
    return ((f[k] * (1 - a) + f[k + 4] * a) * (1 - b) + (f[k + w * 4] * (1 - a) + f[k + w * 4 + 4] * a) * b) * 4 / 127;
  }
  /** Height of the road surface above sea level; everything beside a road lies a kerb higher. */
  land(x: number, z: number) { const T = this.head.terrain, u = clamp((x - T.x) / T.step, 0, T.w - 1.001), v = clamp((z - T.z) / T.step, 0, T.h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * T.w + i, t = this.terrain; return ((t[k] * (1 - a) + t[k + 1] * a) * (1 - b) + (t[k + T.w] * (1 - a) + t[k + T.w + 1] * a) * b) / T.unit; }
  /** Mirrors groundH in tools/build-city.mjs; the kerb is ramped so wheels climb it. */
  groundH(x: number, z: number) { const t = clamp((this.field(0, x, z) + .12) / .24, 0, 1); return this.land(x, z) + this.head.kerb * (1 - t * t * (3 - 2 * t)); }
  /** signs and benches that can be knocked over */ loose?: Loose;
  /** Takes away a post that no longer stands. */
  drop(i: number) { const C = this.circles, o = i * 3; for (let a = Math.floor((C[o] - C[o + 2]) / CELL); a <= Math.floor((C[o] + C[o + 2]) / CELL); a++) for (let b = Math.floor((C[o + 1] - C[o + 2]) / CELL); b <= Math.floor((C[o + 1] + C[o + 2]) / CELL); b++) { const l = this.cirGrid.get(a * 4096 + b), k = l?.indexOf(i) ?? -1; if (k >= 0) l!.splice(k, 1); } }
  near(g: Map<number, number[]>, x: number, z: number, rad: number, out: Set<number>) { for (let a = Math.floor((x - rad) / CELL); a <= Math.floor((x + rad) / CELL); a++) for (let b = Math.floor((z - rad) / CELL); b <= Math.floor((z + rad) / CELL); b++) g.get(a * 4096 + b)?.forEach(i => out.add(i)); return out; }
  /** Whether a car fits here: on the road over its whole length and clear of walls and posts. */
  fits(x: number, z: number, yaw: number) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), S = this.segs, C = this.circles, clear = 1.2;
    for (const l of [-2, -1, 0, 1, 2]) { const px = x + fx * l, pz = z + fz * l; if (this.field(0, px, pz) < 1 || this.field(2, px, pz) > -.5) return false;
      for (const i of this.near(this.segGrid, px, pz, clear, new Set())) { const o = i * 4, ex = S[o + 2] - S[o], ez = S[o + 3] - S[o + 1], t = clamp(((px - S[o]) * ex + (pz - S[o + 1]) * ez) / (ex * ex + ez * ez || 1), 0, 1); if (Math.hypot(px - S[o] - ex * t, pz - S[o + 1] - ez * t) < clear) return false; }
      for (const i of this.near(this.cirGrid, px, pz, clear, new Set())) { const o = i * 3; if (Math.hypot(px - C[o], pz - C[o + 1]) < clear + C[o + 2]) return false; } }
    return true;
  }
  /** Distance along a 2D ray to the first wall, or max. */
  ray(x: number, z: number, dx: number, dz: number, max: number) {
    const set = new Set<number>(); for (let t = 0; t <= max; t += 4) this.near(this.segGrid, x + dx * t, z + dz * t, 4, set); let best = max; const s = this.segs;
    for (const i of set) { const o = i * 4, ex = s[o + 2] - s[o], ez = s[o + 3] - s[o + 1], d = dx * ez - dz * ex; if (Math.abs(d) < 1e-9) continue; const qx = s[o] - x, qz = s[o + 1] - z, t = (qx * ez - qz * ex) / d, u = (qx * dz - qz * dx) / d; if (t > 0 && t < best && u >= 0 && u <= 1) best = t; }
    return best;
  }
}
