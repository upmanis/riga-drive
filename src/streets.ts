import type { Tile } from './stream'; import type { StreetFile } from './tile-worker';
/** One right-hand lane between two junctions, in metres. `next`: the curves that lead on from its end, and the lanes there, which may be in a tile that is not loaded */
export interface Lane { v: number; /** passes under a bridge, or a way on from its end does */ under?: boolean; p: number[]; /** traffic lights: metres from the start, phase */ stop?: [number, number]; next: { to: string; turn: number; p: number[] }[] }
/** a point of the paths people walk on, and what leads away from it */
export interface Corner { x: number; z: number; out: Stretch[] }
export interface Stretch { a: Corner; b: Corner; half: number; /** crosses a road */ cross: boolean; busy: number }
const CELL = 16;
/** Lanes and footpaths of the loaded tiles, joined where one tile meets the next. */
export class Streets {
  lanes = new Map<string, Lane>(); /** the same as a list */ all: Lane[] = []; private corners = new Map<number, Corner>(); private grid = new Map<number, Stretch[]>(); private of = new Map<string, { lanes: string[]; walk: [Stretch, number, number, number[]][] }>();
  private cell(x: number, z: number) { return Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); }
  /** the stretches that touch the 16 m square of a point, or one a few squares further on */
  near(x: number, z: number, i = 0, j = 0) { return this.grid.get(this.cell(x + i * CELL, z + j * CELL)); }
  add(t: Tile, T: number, { lanes = [], walk }: StreetFile) {
    const mine: { lanes: string[]; walk: [Stretch, number, number, number[]][] } = { lanes: [], walk: [] }, at = (p: number[]) => p.map((v, k) => v / 20 + (k % 2 ? t.oz : t.ox)); this.of.set(t.key, mine);
    lanes.forEach((l, n) => { const k = `${t.i},${t.j}:${n}`; mine.lanes.push(k); this.lanes.set(k, { v: l.v, under: !!l.u, p: at(l.p), stop: l.stop, next: l.next.map(({ to: [i, j, n], turn, p }) => ({ to: `${t.i + i},${t.j + j}:${n}`, turn, p: at(p) })) }); }); this.all = [...this.lanes.values()];
    if (walk) { const corner = (n: number): [number, Corner] => { const x = walk.p[n * 2], z = walk.p[n * 2 + 1], k = (t.i * T * 10 + x) * 2 ** 24 + t.j * T * 10 + z; let c = this.corners.get(k); if (!c) this.corners.set(k, c = { x: t.ox + x / 10, z: t.oz + z / 10, out: [] }); return [k, c]; }; // the same point has the same number in every tile
      for (let e = 0; e < walk.e.length; e += 4) { const [ka, a] = corner(walk.e[e]), [kb, b] = corner(walk.e[e + 1]), f = walk.e[e + 3], s: Stretch = { a, b, half: walk.e[e + 2] / 10, cross: !!(f & 1), busy: f >> 1 }; a.out.push(s); b.out.push(s); const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, cells = new Set<number>(); for (let q = 0; q <= L; q += 4) cells.add(this.cell(a.x + (b.x - a.x) * q / L, a.z + (b.z - a.z) * q / L)); for (const c of cells) { const l = this.grid.get(c); if (l) l.push(s); else this.grid.set(c, [s]); } mine.walk.push([s, ka, kb, [...cells]]); } }
  }
  drop(key: string) {
    const o = this.of.get(key); if (!o) return; this.of.delete(key); for (const k of o.lanes) this.lanes.delete(k); this.all = [...this.lanes.values()]; const cut = (l: Stretch[] | undefined, s: Stretch) => { const n = l ? l.indexOf(s) : -1; if (n >= 0) l!.splice(n, 1); return !l?.length; };
    for (const [s, ka, kb, cells] of o.walk) { if (cut(s.a.out, s)) this.corners.delete(ka); if (cut(s.b.out, s)) this.corners.delete(kb); for (const c of cells) if (cut(this.grid.get(c), s)) this.grid.delete(c); }
  }
}
