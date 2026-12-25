import type { World } from './world'; import type { Renderer } from './renderer'; import type { Tile } from './stream'; import type { TileFile } from './tile-worker';
/** a parked car of the city; id as in SPEC of tools/traffic. x, z: the middle between its axles; paint: 0 to 255 each, or none for a model with colours of its own; n: its number among the models of its tile */
export interface ParkedCar { id: string; x: number; y: number; z: number; yaw: number; paint: number[] | null; tile: string; n: number; /** its place in the tile, as Renderer.move takes it */ home: number[] }
interface Known extends ParkedCar { y: number }
const NAME = 'pk_', CUT = .22 /* its corners are cut off, as in tools/street-objects.mjs */, TIGHT = .03 /* metres its walls may lie beside where they are expected: the car is placed to 1/256 m, its walls exactly, and the next car can stand 0.2 m away */;
/** The parked cars of the loaded tiles. Works like loose.ts: a car that was taken is gone from its place, also when its tile is loaded again. */
export class Parked {
  /** by tile */ private cars = new Map<string, Known[]>(); /** taken, also in tiles that are not loaded now */ private gone = new Map<string, Known>(); /** taken, but still in the picture */ private seen: Known[] = [];
  constructor(private world: World) { }
  /** called by World.addTile and dropTile */
  addTile(t: Tile, { head: h, placed: F }: { head: TileFile; placed: Float32Array }) {
    const names = this.world.head.names, U = new Uint8Array(F.buffer, F.byteOffset), here: Known[] = [];
    for (const { r } of h.cells ?? []) for (let e = 0; e < r.length; e += 3) { const kind = names[r[e]]; if (!kind.startsWith(NAME)) continue;
      for (let n = r[e + 1]; n < r[e + 1] + r[e + 2]; n++) { const o = n * 16, tint = [...U.subarray(o * 4 + 48, o * 4 + 51)], c: Known = { id: kind.slice(NAME.length), x: F[o + 3], y: F[o + 7], z: F[o + 11], yaw: Math.atan2(F[o + 2], F[o]), paint: tint.every(v => v === 255) ? null : tint, tile: t.key, n, home: [...F.subarray(o, o + 12)] }; if (this.gone.has(t.key + ':' + n)) this.seen.push(c); else here.push(c); } }
    this.cars.set(t.key, here); const T = this.world.T; for (const c of this.gone.values()) if (c.x > t.ox - 8 && c.x < t.ox + T + 8 && c.z > t.oz - 8 && c.z < t.oz + T + 8) this.open(c); // its walls can lie in the tile next to its own
  }
  remove(tile: string) { this.cars.delete(tile); this.seen = this.seen.filter(c => c.tile !== tile); }
  has(c: ParkedCar) {
    return this.cars.get(c.tile)?.includes(c) ?? false;
  }
  /** parked cars within r metres of a place */
  near(x: number, z: number, r: number): ParkedCar[] { const out: ParkedCar[] = []; for (const l of this.cars.values()) for (const c of l) if (Math.hypot(c.x - x, c.z - z) < r) out.push(c); return out; }
  /** Takes it out of the city: neither drawn nor solid any more. */
  take({ tile, n }: ParkedCar) { const l = this.cars.get(tile), i = l?.findIndex(c => c.n === n) ?? -1; if (i < 0) return; const [c] = l!.splice(i, 1); this.gone.set(tile + ':' + n, c); this.seen.push(c); this.open(c); }
  /** Takes away the eight pieces of wall around a car. */
  private open(c: Known) {
    const W = this.world, S = W.segs, q = W.head.traffic?.cars.find(q => q.id === c.id); if (!q) return; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), hw = q.width / 2, f = q.front, b = -q.rear, P = [[hw, f - CUT * 2], [hw - CUT, f], [CUT - hw, f], [-hw, f - CUT * 2], [-hw, b + CUT], [CUT - hw, b], [hw - CUT, b], [hw, b + CUT]].map(([l, a]) => [c.x + k * l + s * a, c.z - s * l + k * a]);
    for (const i of W.near(W.segGrid, c.x, c.z, 4, new Set())) { const o = i * 4; if (P.some((p, j) => { const e = P[(j + 1) % 8]; return Math.hypot(S[o] - p[0], S[o + 1] - p[1]) < TIGHT && Math.hypot(S[o + 2] - e[0], S[o + 3] - e[1]) < TIGHT; })) W.dropSeg(i); }
  }
  /** once per picture: hides what was taken since */
  show(R: Renderer) { for (const c of this.seen.splice(0)) R.move(c.tile, c.n, Array(12).fill(0), [c.x, c.y + .7, c.z], 0); }
}
