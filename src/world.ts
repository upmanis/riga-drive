import { Bounds, type Box } from './bounds'; import { clamp } from './math'; import { openPack, type Unpacked } from './tile-worker'; import type { Tile } from './stream'; import type { Look } from './citysigns'; import { Streets } from './streets'; import type { Door, Spec } from './traffic'; import type { Line, TramInfo } from './trams'; import type { Loose } from './loose'; import { Parked } from './parked';
export interface MeshRef { v: number; nv: number; i: number; ni: number; d?: number }
interface Late { v: string; meshes: Record<string, MeshRef[]> }
interface Head {
  origin: [number, number]; size: [number, number]; /** the parts of the map; without them it is one rectangle */ boxes?: Box[]; spawn: { x: number; z: number; yaw: number }; spawns?: Record<string, { x: number; z: number; yaw: number }>; kerb: number; /** height steps per metre */ unit: number; monument: [number, number];
  /** metres per tile, tiles per side of a distant region, per side of a block of the list of files, and the blocks there are, each with its version */ tile: number; region: number; block: number; blocks: Record<string, string>; rim: string; /** the most that one tile holds */ max: { inst: number; cells: number; segs: number; circles: number; lights: number; rim: number };
  names: string[]; meshes: Record<string, MeshRef[]>; signs?: Look; /** the other cars */ traffic?: { cars: Spec[]; /** front doors of each model that has them */ doors?: Record<string, Door>; tram?: TramInfo }; /** the tram lines, see tools/trams.mjs */ trams?: Line[];
  /** models that come after the start, from doors.pack: `v` is its version, the places are those in that file */ late?: Late; /** the finest version of a model, from monument.pack; `meshes` above has the simpler ones, drawn until it is here */ fine?: Late;
  /** drawing distances of single models */ cfg?: Record<string, { far: number; mid: number; max: number; shadow?: boolean; trim?: boolean; tree?: boolean }>;
}
/** in `high`: the wall around a parked car, whose shape says how high it is */ export const CAR = 35;
const CELL = 8; /** a car or a person this far below the deck of a bridge is under it, not on it */ export const UNDER = 1.6;
/** ground points along one side of the loaded square of 6 x 6 tiles; a tile always lies at its own place in it, counted round and round */
export const FIELD = 3072; /** the same for the heights */ export const LAND = 1536; const NONE = -32768;
/** City data plus the ground and collision queries the car needs. */
export class World {
  segGrid = new Map<number, number[]>(); cirGrid = new Map<number, number[]>(); segs: Float32Array; circles: Float32Array; kinds: { segs: Uint8Array; circles: Uint8Array };
  /** how high they stand over the ground, in tenths of a metre: 0 as high as a house, CAR a parked car */ high: { segs: Uint8Array; circles: Uint8Array };
  fields = new Int8Array(FIELD * FIELD * 4); /** height of the road surface above sea level, one point per metre, laid out like the fields */ terrain = new Int16Array(LAND * LAND); T: number; private put_ = new Map<string, [Map<number, number[]>, number, number][]>(); private period: [number, number]; /** lanes and footpaths */ streets = new Streets(); private there = new Set<number>(); /** where the map ends */ bounds: Bounds;
  /** What lies under the bridges, by tile: height of the ground there, one point per metre (NONE where no deck is above), and metres inside a road, two points per metre */ private low = new Map<number, { land: Int16Array; road: Int8Array }>(); /** walls and posts that only count on a deck (1) or only under it (2), and the height of that deck */ private levels = { segs: new Map<number, [number, number]>(), circles: new Map<number, [number, number]>() };
  /** repeat: for tests, the city set down again and again in both directions */
  constructor(public head: Head, public buf: ArrayBuffer, public base: number, public repeat?: [number, number]) {
    const m = head.max; this.T = head.tile; this.segs = new Float32Array(36 * m.segs * 4); this.circles = new Float32Array(36 * m.circles * 3); this.kinds = { segs: new Uint8Array(36 * m.segs), circles: new Uint8Array(36 * m.circles) };
    this.high = { segs: new Uint8Array(36 * m.segs), circles: new Uint8Array(36 * m.circles) };
    this.period = [Math.floor(head.size[0] / this.T), Math.floor(head.size[1] / this.T)]; if (repeat) { const s = this.period.map(n => n * this.T); head.origin = [head.origin[0] - (repeat[0] >> 1) * s[0], head.origin[1] - (repeat[1] >> 1) * s[1]]; head.size = [s[0] * repeat[0], s[1] * repeat[1]]; } this.bounds = new Bounds(!repeat && head.boxes || [[...head.origin, ...head.size]], this.T);
  }
  static async load(url: string, progress: (f: number) => void, repeat?: [number, number]): Promise<World> {
    const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok || !r.body) throw new Error(`Could not load the city (${r.status})`);
    const total = r.headers.get('content-encoding') ? 0 : +(r.headers.get('content-length') || 0), size = total || 14e6; let got = 0; // a server that compresses the file does not say how large it is unpacked: then count towards roughly its size
    const counted = r.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({ transform(c, k) { got += c.length; progress(Math.min(total ? 1 : .98, got / size)); k.enqueue(c); } }));
    const p = await openPack(await new Response(counted).arrayBuffer()); progress(1); return new World(p.head as Head, p.buf, p.base, repeat);
  }
  /** Fetches the models that can wait: cars with open doors (until they are here, doors stay shut), or the finest version of the monument (until then the next one is drawn). */
  async late(what: 'doors' | 'monument', put: (name: string, m: MeshRef, bytes: (o: number, n: number) => Uint8Array) => void) {
    const L = what === 'doors' ? this.head.late : this.head.fine; if (!L) return false; const r = await fetch(`world/${what}.pack?v=${L.v}`); if (!r.ok) throw new Error(`Could not load the ${what} (${r.status})`);
    const p = await openPack(await r.arrayBuffer(), true);
    for (const [k, [m]] of Object.entries(L.meshes)) put(k, m, (o, n) => new Uint8Array(p.buf, p.base + o, n)); return true;
  }
  /** where a tile of the world is in the files: the same place, unless the city is repeated */
  home(i: number, j: number): [number, number] | undefined { if (this.repeat) { const [a, b] = this.period; if (i < 0 || j < 0 || i >= a * this.repeat[0] || j >= b * this.repeat[1]) return; i %= a; j %= b; } return [i, j]; }
  addTile(t: Tile, u: Unpacked) { const { head: h, buf, base } = u;
    const put: [Map<number, number[]>, number, number][] = [], M = this.head.max, add = (g: Map<number, number[]>, x0: number, z0: number, x1: number, z1: number, i: number) => { for (let a = Math.floor(Math.min(x0, x1) / CELL); a <= Math.floor(Math.max(x0, x1) / CELL); a++) for (let b = Math.floor(Math.min(z0, z1) / CELL); b <= Math.floor(Math.max(z0, z1) / CELL); b++) { const k = a * 4096 + b; let l = g.get(k); if (!l) g.set(k, l = []); l.push(i); put.push([g, k, i]); } };
    const s = new Float32Array(buf, base + h.segs, h.ns * 4), S = this.segs, s0 = t.slot * M.segs; for (let k = 0; k < h.ns; k++) { const o = (s0 + k) * 4; for (let j = 0; j < 4; j++) S[o + j] = s[k * 4 + j] + (j % 2 ? t.oz : t.ox); this.kinds.segs[s0 + k] = +h.segK[k]; this.high.segs[s0 + k] = parseInt(h.segH?.[k] ?? '0', 36); add(this.segGrid, S[o], S[o + 1], S[o + 2], S[o + 3], s0 + k); }
    const c = new Float32Array(buf, base + h.circles, h.nc * 3), C = this.circles, c0 = t.slot * M.circles; for (let k = 0; k < h.nc; k++) { const o = (c0 + k) * 3, r = c[k * 3 + 2]; C[o] = c[k * 3] + t.ox; C[o + 1] = c[k * 3 + 1] + t.oz; C[o + 2] = r; this.kinds.circles[c0 + k] = +h.cirK[k]; this.high.circles[c0 + k] = parseInt(h.cirH?.[k] ?? '0', 36); add(this.cirGrid, C[o] - r, C[o + 1] - r, C[o] + r, C[o + 1] + r, c0 + k); }
    const f = new Int8Array(buf, base + h.fields, 512 * 512 * 4), x = t.slot % 6 * 512, z = Math.floor(t.slot / 6) * 512; for (let j = 0; j < 512; j++) this.fields.set(f.subarray(j * 2048, j * 2048 + 2048), ((z + j) * FIELD + x) * 4); const l = new Int16Array(buf, base + h.land, 256 * 256); for (let j = 0; j < 256; j++) this.terrain.set(l.subarray(j * 256, j * 256 + 256), (z / 2 + j) * LAND + x / 2); this.put_.set(t.key, put); this.loose?.add(t, h, buf, base); this.parked.addTile(t, u); this.streets.add(t, this.T, h); this.there.add(t.i * 65536 + t.j);
    if (h.low !== undefined) this.low.set(t.i * 65536 + t.j, { land: new Int16Array(buf, base + h.low, 256 * 256), road: new Int8Array(buf, base + h.lowRoad!, 512 * 512) }); for (const [k, v, y] of h.segL ?? []) this.levels.segs.set(s0 + k, [v, y]); for (const [k, v, y] of h.cirL ?? []) this.levels.circles.set(c0 + k, [v, y]);
  }
  dropTile(t: Tile) { for (const [g, k, i] of this.put_.get(t.key) ?? []) { const l = g.get(k); if (!l) continue; const n = l.indexOf(i); if (n >= 0) l.splice(n, 1); if (!l.length) g.delete(k); } this.put_.delete(t.key); this.loose?.remove(t.key); this.parked.remove(t.key); this.streets.drop(t.key); this.there.delete(t.i * 65536 + t.j); this.low.delete(t.i * 65536 + t.j); const M = this.head.max; for (const [m, n] of [[this.levels.segs, M.segs], [this.levels.circles, M.circles]] as const) for (const k of [...m.keys()]) if (Math.floor(k / n) === t.slot) m.delete(k); }
  /** whether the tile with this point is loaded: only there is the ground known */
  here(x: number, z: number) { const [X, Z] = this.head.origin; return this.there.has(Math.floor((x - X) / this.T) * 65536 + Math.floor((z - Z) / this.T)); }
  /** The ground under a bridge for something at height y: undefined unless a deck is above it. A square metre along the edge of a deck is only partly below it; its other corners take the ground beside the bridge, so that nobody is lifted onto the deck there. */
  private below(x: number, z: number, y: number | undefined) {
    if (y === undefined || !this.low.size) return; const { origin: [X, Z] } = this.head, T = this.T, u = x - X, v = z - Z, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; if (i % T !== T - 1 && j % T !== T - 1 && !this.low.has(Math.floor(i / T) * 65536 + Math.floor(j / T))) return;
    let any = false, top = -1e9, low = 1e9; const at = (i: number, j: number) => { const t = this.low.get(Math.floor(i / T) * 65536 + Math.floor(j / T)), l = t ? t.land[(j - Math.floor(j / T) * T) * T + i - Math.floor(i / T) * T] : NONE; const up = this.land(X + i, Z + j); if (up > top) top = up; if (l === NONE) return up > y + UNDER ? NaN : up; any = true; low = Math.min(low, l / this.head.unit); return l / this.head.unit; };
    // the outermost metre of some decks has no ground of its own: whoever comes from below must not climb it like a wall
    const [p, q, r, s] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)].map(h => (Number.isNaN(h) ? low : h));
    return any && y < top - UNDER ? (p * (1 - a) + q * a) * (1 - b) + (r * (1 - a) + s * a) * b : undefined;
  }
  /** The walk map excludes paths under bridges. Match its deck clearance in tools/terrain.mjs. */
  spans(x: number, z: number) {
    const lower = this.below(x, z, -Infinity);
    return lower !== undefined && this.land(x, z) - lower > 1.5;
  }
  private lowRoad(x: number, z: number) { const { origin: [X, Z] } = this.head, u = (x - X) * 2 - .5, v = (z - Z) * 2 - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, S = this.T * 2, at = (i: number, j: number) => { const t = this.low.get(Math.floor(i / S) * 65536 + Math.floor(j / S)); return t ? t.road[(j - Math.floor(j / S) * S) * S + i - Math.floor(i / S) * S] : -127; }; return ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b) * 4 / 127; }
  /** Signed distance in metres to a ground class (0 road, 1 grass, 2 water, 3 cobbles); positive inside, clamped to 4 m. y: height of whoever asks, to tell a bridge from the street under it. */
  field(ch: number, x: number, z: number, y?: number) {
    const deep = this.below(x, z, y); if (deep !== undefined) return ch === 0 ? this.lowRoad(x, z) : -4;
    const { origin: [X, Z], size: [W, H] } = this.head, u = clamp((x - X) * 2 - .5, 0, W * 2 - 1.001), v = clamp((z - Z) * 2 - .5, 0, H * 2 - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, f = this.fields, i0 = i % FIELD, i1 = (i + 1) % FIELD, j0 = j % FIELD * FIELD, j1 = (j + 1) % FIELD * FIELD;
    return ((f[(j0 + i0) * 4 + ch] * (1 - a) + f[(j0 + i1) * 4 + ch] * a) * (1 - b) + (f[(j1 + i0) * 4 + ch] * (1 - a) + f[(j1 + i1) * 4 + ch] * a) * b) * 4 / 127;
  }
  /** Height of the road surface above sea level; everything beside a road lies a kerb higher. */
  land(x: number, z: number, y?: number): number {
    const deep = this.below(x, z, y); if (deep !== undefined) return deep;
    const { origin: [X, Z], size: [W, H] } = this.head, u = clamp(x - X, 0, W - .001), v = clamp(z - Z, 0, H - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, t = this.terrain, i0 = i % LAND, i1 = (i + 1) % LAND, j0 = j % LAND * LAND, j1 = (j + 1) % LAND * LAND;
    return ((t[j0 + i0] * (1 - a) + t[j0 + i1] * a) * (1 - b) + (t[j1 + i0] * (1 - a) + t[j1 + i1] * a) * b) / this.head.unit;
  }
  /** Height of the top of a wall or post where it is touched, or Infinity. */
  top(of: 'segs' | 'circles', i: number, x: number, z: number, y: number) {
    const h = this.high[of][i];
    if (!h) return Infinity;
    const l = this.levels[of].get(i);
    if (l?.[0] === 1) return l[1] + h / 10;
    // at a quay a wall stands on the highest ground around, as deckY in tools/streets/walls.mjs
    const quay = of === 'segs' && this.field(2, x, z, y) > -3.9;
    let foot = this.groundH(x, z, y);
    if (quay) for (const [a, b] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) foot = Math.max(foot, this.land(x + a, z + b, y) + this.head.kerb);
    return foot + h / 10;
  }
  /** Mirrors groundH in tools/shared.mjs; the kerb is ramped so wheels climb it. */
  groundH(x: number, z: number, y?: number) { const t = clamp((this.field(0, x, z, y) + .12) / .24, 0, 1); return this.land(x, z, y) + this.head.kerb * (1 - t * t * (3 - 2 * t)); }
  /** signs and benches that can be knocked over */ loose?: Loose; /** cars that stand at the kerb and can be taken */ parked = new Parked(this);
  /** Takes away a piece of wall. */
  dropSeg(i: number) { const S = this.segs, o = i * 4, at = (a: number) => Math.floor(a / CELL); for (let a = at(Math.min(S[o], S[o + 2])); a <= at(Math.max(S[o], S[o + 2])); a++) for (let b = at(Math.min(S[o + 1], S[o + 3])); b <= at(Math.max(S[o + 1], S[o + 3])); b++) { const k = a * 4096 + b, l = this.segGrid.get(k), n = l?.indexOf(i) ?? -1; if (n >= 0) { l!.splice(n, 1); if (!l!.length) this.segGrid.delete(k); } } }
  /** Takes away a post that no longer stands. */
  drop(i: number) { const C = this.circles, o = i * 3; for (let a = Math.floor((C[o] - C[o + 2]) / CELL); a <= Math.floor((C[o] + C[o + 2]) / CELL); a++) for (let b = Math.floor((C[o + 1] - C[o + 2]) / CELL); b <= Math.floor((C[o + 1] + C[o + 2]) / CELL); b++) { const l = this.cirGrid.get(a * 4096 + b), k = l?.indexOf(i) ?? -1; if (k >= 0) l!.splice(k, 1); } }
  near(g: Map<number, number[]>, x: number, z: number, rad: number, out: Set<number>, y?: number) { for (let a = Math.floor((x - rad) / CELL); a <= Math.floor((x + rad) / CELL); a++) for (let b = Math.floor((z - rad) / CELL); b <= Math.floor((z + rad) / CELL); b++) g.get(a * 4096 + b)?.forEach(i => out.add(i)); const L = g === this.segGrid ? this.levels.segs : this.levels.circles; if (L.size && y !== undefined) for (const i of out) { const l = L.get(i); if (l && l[0] === (y < l[1] - UNDER ? 1 : 2)) out.delete(i); } return out; }
  /** Keeps a round thing of radius r out of walls and posts; (ox, oz) is where it was, y how high it is, to tell a bridge from the street under it. */
  solid(x: number, z: number, ox: number, oz: number, r: number, near?: Set<number>, y = 1e9): [number, number] {
    const W = this, S = W.segs, C = W.circles; let set = near; if (!set) { this.round.clear(); set = W.near(W.segGrid, x, z, r + .2, this.round, y); }
    for (const i of set) { const o = i * 4, ex = S[o + 2] - S[o], ez = S[o + 3] - S[o + 1], L2 = ex * ex + ez * ez; if (L2 < 1e-6) continue; const L = Math.sqrt(L2), nx = ez / L, nz = -ex / L, a = (ox - S[o]) * nx + (oz - S[o + 1]) * nz, b = (x - S[o]) * nx + (z - S[o + 1]) * nz, t = ((x - S[o]) * ex + (z - S[o + 1]) * ez) / L2; if (t > -.01 && t < 1.01) { const s = a >= 0 ? 1 : -1; if (b * s < r && Math.abs(a) < 2.5 && b * s > -2.5 && (b * s > -r || a * b < 0)) { x += nx * (r * s - b); z += nz * (r * s - b); } } else { const c = t < 0 ? 0 : 2, qx = x - S[o + c], qz = z - S[o + c + 1], q = Math.hypot(qx, qz); if (q < r && q > 1e-5) { x += qx / q * (r - q); z += qz / q * (r - q); } } }
    if (!near) { this.round.clear(); for (const i of W.near(W.cirGrid, x, z, r + .2, this.round, y)) { const o = i * 3, qx = x - C[o], qz = z - C[o + 1], q = Math.hypot(qx, qz), R = r + C[o + 2]; if (q < R && q > 1e-5) { x += qx / q * (R - q) + qz / q * (R - q) * .5; z += qz / q * (R - q) - qx / q * (R - q) * .5; } } } return [x, z];
  }
  private round = new Set<number>();
  /** Whether a car fits here: on the road over its whole length and clear of walls and posts. */
  fits(x: number, z: number, yaw: number, /** half its length */ half = 2.217) {
    const ends = half > 2.3 ? half - .2 : 2;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), S = this.segs, C = this.circles, clear = 1.2;
    for (const l of [-ends, -ends / 2, 0, ends / 2, ends]) { const px = x + fx * l, pz = z + fz * l; if (this.field(0, px, pz) < 1 || this.field(2, px, pz) > -.5) return false;
      for (const i of this.near(this.segGrid, px, pz, clear, new Set(), 1e9)) { const o = i * 4, ex = S[o + 2] - S[o], ez = S[o + 3] - S[o + 1], t = clamp(((px - S[o]) * ex + (pz - S[o + 1]) * ez) / (ex * ex + ez * ez || 1), 0, 1); if (Math.hypot(px - S[o] - ex * t, pz - S[o + 1] - ez * t) < clear) return false; }
      for (const i of this.near(this.cirGrid, px, pz, clear, new Set(), 1e9)) { const o = i * 3; if (Math.hypot(px - C[o], pz - C[o + 1]) < clear + C[o + 2]) return false; } }
    return true;
  }
  /** Distance along a 2D ray to the first wall, or max. */
  ray(x: number, z: number, dx: number, dz: number, max: number, y?: number) {
    const set = new Set<number>(); for (let t = 0; t <= max; t += 4) this.near(this.segGrid, x + dx * t, z + dz * t, 4, set, y); let best = max; const s = this.segs;
    for (const i of set) { const o = i * 4, ex = s[o + 2] - s[o], ez = s[o + 3] - s[o + 1], d = dx * ez - dz * ex; if (Math.abs(d) < 1e-9) continue; const qx = s[o] - x, qz = s[o + 1] - z, t = (qx * ez - qz * ex) / d, u = (qx * dz - qz * dx) / d; if (t > 0 && t < best && u >= 0 && u <= 1) best = t; }
    return best;
  }
}
