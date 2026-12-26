import type { World } from './world'; import type { Geometry, Renderer } from './renderer'; import type { Unpacked } from './tile-worker';
/** metres from the car to the nearest edge of a tile: loaded within NEAR, dropped beyond DROP, shown in its simple version up to FAR. DROP leaves at most 6 tiles in a row, which is what the ground texture has room for. */
export const NEAR = 520, DROP = 630, FAR = 4000;
/** a tile in the world: [column, row], its place among the 36 loaded ones, its corner in metres and the file it comes from */
export interface Tile { key: string; i: number; j: number; slot: number; ox: number; oz: number; src: string }
export interface Region { u?: Unpacked; gpu?: Geometry; used: number }
/** a block of the list of files: which there are, each with its version */
interface List { tiles: Record<string, string>; far: Record<string, string>; used: number }
const home = (src: string) => src.split(',').map(Number) as [number, number];
/** Keeps the tiles around the car loaded. */
export class Stream {
  loaded = new Map<string, Tile>(); /** for the statistics */ busy = 0; waits = 0; worst = 0; private regions = new Map<string, Region>(); private ready_: { t: Tile; u: Unpacked }[] = []; private asked = new Set<string>(); private failed = new Map<string, number>(); private jobs = new Map<number, (u?: Unpacked, error?: string) => void>(); private n = 0; private next = 0; private at = [1e9, 1e9]; private farAt = ''; private dirty = true; /** a change among the loaded tiles or regions, and where the distance was last worked out */ private farDirty = true; private farFrom = [1e9, 1e9]; private half?: { t: Tile; u: Unpacked; gpu: Geometry };
  private pool = [0, 1].map(() => { const w = new Worker(new URL('./tile-worker.ts', import.meta.url), { type: 'module' }); w.onmessage = e => { const f = this.jobs.get(e.data.id); this.jobs.delete(e.data.id); f?.(e.data.u, e.data.error); }; w.onerror = e => { for (const [id, f] of [...this.jobs]) { this.jobs.delete(id); f(undefined, e.message || 'The tile loader stopped'); } }; return w; });
  constructor(private W: World, private R: Renderer) { for (const w of this.pool) w.postMessage({ reach: R.reach, look: W.head.signs }); }
  private fetch(url: string, ox: number, oz: number) { return new Promise<Unpacked>((ok, no) => { const id = this.n++; this.jobs.set(id, (u, e) => u ? ok(u) : no(new Error(e))); this.pool[this.next++ % this.pool.length].postMessage({ id, url: new URL(url, document.baseURI).href, ox, oz }); }); }
  private away(i: number, j: number, x: number, z: number) { const T = this.W.T, ox = this.W.head.origin[0] + i * T, oz = this.W.head.origin[1] + j * T; return Math.hypot(Math.max(ox - x, 0, x - ox - T), Math.max(oz - z, 0, z - oz - T)); }
  private lists = new Map<string, List>(); /** blocks on their way, or waiting to be asked for again */ private listing = new Set<string>();
  /** the file a tile comes from, undefined where there is none, null while its block of the list is on its way */
  private source(i: number, j: number) { const p = this.W.home(i, j); if (!p) return; const b = this.block(p[0], p[1]); if (!this.W.head.blocks[b]) return; const l = this.lists.get(b); if (!l) { this.list(b); return null; } l.used = performance.now(); const k = p[0] + ',' + p[1]; return l.tiles[k] ? k : undefined; }
  private block(i: number, j: number) { const n = this.W.head.block; return Math.floor(i / n) + ',' + Math.floor(j / n); }
  private list(b: string) {
    if (this.listing.has(b)) return; this.listing.add(b); const again = () => { this.listing.delete(b); this.dirty = this.farDirty = true; };
    fetch(`world/l_${b.replace(',', '_')}.json?v=${this.W.head.blocks[b]}`).then(r => { if (!r.ok) throw new Error(`Could not load the city (${r.status})`); return r.json(); }).then((l: Omit<List, 'used'>) => { this.lists.set(b, { ...l, used: performance.now() }); again(); }).catch(e => { console.warn(`List ${b}: ${e.message}`); setTimeout(again, 3000); });
  }
  /** tiles whose nearest edge is within r metres, nearest first, as far as the list is there */
  private around(x: number, z: number, r: number) { const { T, head: { origin: [X, Z] } } = this.W, l: { key: string; i: number; j: number; d: number; src: string }[] = []; for (let j = Math.floor((z - r - Z) / T); j <= (z + r - Z) / T; j++) for (let i = Math.floor((x - r - X) / T); i <= (x + r - X) / T; i++) { const src = this.source(i, j), d = src ? this.away(i, j, x, z) : 1e9; if (src && d <= r) l.push({ key: i + ',' + j, i, j, d, src }); } return l.sort((a, b) => a.d - b.d); }
  /** whether everything within r metres is there; r up to half a tile */
  ready(x: number, z: number, r = 9) { const { T, head: { origin: [X, Z] } } = this.W; for (const a of [-r, r]) for (const b of [-r, r]) { const i = Math.floor((x + a - X) / T), j = Math.floor((z + b - Z) / T); const src = this.source(i, j); if (src === null || src && !this.loaded.has(i + ',' + j)) return false; } return true; }
  private drop(t: Tile) { this.loaded.delete(t.key); this.W.dropTile(t); this.R.dropTile(t); this.dirty = this.farDirty = true; }
  /** Called every frame. Hands at most half a finished tile to the graphics card, first its geometry and signs and then the rest, so that no frame has much to do. */
  update(x: number, z: number) {
    const t0 = performance.now(), q = this.half, near = (t: Tile) => this.away(t.i, t.j, x, z) < DROP && !this.loaded.has(t.key);
    if (q) { this.half = undefined; this.asked.delete(q.t.key); if (near(q.t)) { for (const o of [...this.loaded.values()]) if (o.slot === q.t.slot) this.drop(o); this.W.addTile(q.t, q.u); this.R.addTile(q.t, q.u, q.gpu); this.loaded.set(q.t.key, q.t); this.dirty = this.farDirty = true; } else this.R.free(q.gpu); }
    else { const n = this.ready_.shift(); if (n && near(n.t)) this.half = { ...n, gpu: this.R.geometry(n.u) }; else if (n) this.asked.delete(n.t.key); }
    if (Math.hypot(x - this.at[0], z - this.at[1]) > 12 || this.dirty || this.failed.size) { this.at = [x, z]; for (const t of [...this.loaded.values()]) if (this.away(t.i, t.j, x, z) > DROP) this.drop(t);
      for (const { key, i, j, src } of this.around(x, z, NEAR)) { if (this.busy > 3) break; if (this.loaded.has(key) || this.asked.has(key) || (this.failed.get(key) ?? 0) > t0) continue; this.failed.delete(key); this.asked.add(key); this.busy++; const { T, head: H } = this.W, t: Tile = { key, i, j, slot: j % 6 * 6 + i % 6, ox: H.origin[0] + i * T, oz: H.origin[1] + j * T, src };
        this.fetch(`world/t_${src.replace(',', '_')}.pack?v=${this.lists.get(this.block(...home(src)))!.tiles[src]}`, t.ox, t.oz).then(u => { this.ready_.push({ t, u }); }, e => { this.asked.delete(key); this.failed.set(key, performance.now() + 3000); console.warn(`Tile ${src}: ${e.message}`); }).finally(() => { this.busy--; this.dirty = true; }); }
      this.dirty = false; if (this.farDirty || Math.hypot(x - this.farFrom[0], z - this.farFrom[1]) > 60) { this.farDirty = false; this.farFrom = [x, z]; this.distant(x, z); } }
    this.worst = Math.max(this.worst * .995, performance.now() - t0);
  }
  /** simple versions of everything that is not loaded in full */
  private distant(x: number, z: number) {
    const now = performance.now(), l: { key: string; ox: number; oz: number; r: Region; m: number[]; spare: boolean }[] = [], { T, head: H } = this.W; for (const { key, i, j, src } of this.around(x, z, FAR)) { const [a, b] = home(src).map(q => Math.floor(q / H.region)), k = a + ',' + b; let r = this.regions.get(k); if (!r) { this.regions.set(k, r = { used: now }); const q = r; this.busy++; this.fetch(`world/f_${a}_${b}.pack?v=${this.lists.get(this.block(...home(src)))!.far[k]}`, 0, 0).then(u => { q.u = u; q.gpu = this.R.geometry(u); this.farDirty = true; }, e => { this.regions.delete(k); console.warn(`Distance ${k}: ${e.message}`); }).finally(() => { this.busy--; this.dirty = true; }); } r.used = now; if (r.gpu) l.push({ key, ox: H.origin[0] + i * T, oz: H.origin[1] + j * T, r, m: r.u!.head.tiles![src], spare: this.loaded.has(key) }); }
    for (const [k, r] of this.regions) if (r.gpu && now - r.used > 1) { this.R.free(r.gpu); this.regions.delete(k); }
    for (const [b, q] of this.lists) if (now - q.used > 60000) this.lists.delete(b); // not needed for a minute
    const now_ = l.map(q => q.key + (q.spare ? '*' : '')).join(' '); if (now_ !== this.farAt) { this.farAt = now_; this.R.setFar(l.map(({ key, ox, oz, r, m, spare }) => ({ key, ox, oz, gpu: r.gpu!, m, spare }))); }
  }
  /** Loads what is needed to begin: the tiles next to the car and the distance. The rest follows while driving. */
  async start(x: number, z: number, progress: (f: number) => void) {
    const H = this.W.head; if (H.rim && !this.W.repeat) { const u = await this.fetch(`world/rim.pack?v=${H.rim}`, H.origin[0], H.origin[1]); this.R.addTile({ key: 'rim', i: 0, j: 0, slot: 36, ox: H.origin[0], oz: H.origin[1], src: 'rim' }, u); }
    const end = performance.now() + 60000; for (;;) { this.update(x, z); const want = this.around(x, z, 230), known = !this.listing.size, got = want.filter(q => this.loaded.has(q.key)).length, far = [...this.regions.values()], seen = far.filter(r => r.gpu).length; progress(known && want.length ? (got + seen) / (want.length + far.length) : 0); if (known && got === want.length && seen === far.length) return; if (performance.now() > end) throw new Error('Could not load the city (0)'); await new Promise(f => setTimeout(f, 8)); }
  }
}
