// The tiles of the city on the graphics card: added, dropped, shown simply in the distance; their signs, and lamps and things that were knocked over.
import type { Tile } from '../stream';
import type { Unpacked } from '../tile-worker';
import { SignStore, type Spot } from '../signstore';
import type { V3 } from '../math';
import { type Part, type Geometry, type Cell, TILES, INST, DIST, FARS, MODELS } from './types';
import { RenderModels } from './models';

export class RenderTiles extends RenderModels {
  /** the signs of all loaded tiles, each design once, and their places in one picture */ protected signs = new Map<string, { at: Spot; used: number }>();
  protected store!: SignStore;
  /** Puts model n of a loaded tile somewhere else: three rows of its matrix, and the ball around it. */
  /** street lamps that were knocked over, x and z of their light: they stay dark, also in the tiles around and when a tile comes back */ protected snuffed: number[][] =
    [];
  protected lit = new Map<string, { at: number; L: Float32Array<ArrayBuffer> }>();
  /** where a tile, near or far, stands */
  protected stand(at: number, x: number, z: number) {
    this.d.queue.writeBuffer(this.placed, at * INST, new Float32Array([1, 0, 0, x, 0, 1, 0, 0, 0, 0, 1, z, 0, 0, 0, 0]));
  }
  protected bound({ a, b, mesh: t, id }: Cell) {
    const B = this.boxes,
      o = id * 6;
    for (let j = 0; j < 3; j++) {
      const m = j === 1 ? 1 : 5;
      /* a margin, because the answer comes a few frames late */ B[o + j] = Math.min(a[j], t ? t[2 + j] : 1e9) - m;
      B[o + 3 + j] = Math.max(b[j], t ? t[5 + j] : -1e9) + m;
    }
  }
  protected refresh() {
    this.cells = [...[...this.parts.values()].flatMap(p => p.cells), ...this.fars.values()];
    this.water = [...this.parts.values()].flatMap(p => p.water);
    const trees: number[] = [];
    for (const c of this.cells)
      for (const [n, first, count] of c.runs)
        if (this.kinds[n].tree) for (let i = first; i < first + count; i++) trees.push(this.spots[i * 6], this.spots[i * 6 + 2]);
    this.grass?.reset(trees);
  }
  /** the geometry and signs of a tile, on their way to the graphics card one frame before the rest of it */
  geometry(u: Unpacked): Geometry {
    const h = u.head,
      signs = this.hang(u);
    return { signs, v: this.buf(new Uint8Array(u.buf, u.base + h.v, h.nv * 32), 32), i: this.buf(new Uint8Array(u.buf, u.base + h.i, h.ni * 4), 16) };
  }
  /** gives back what geometry() made */
  free(g: Geometry) {
    g.v.destroy();
    g.i.destroy();
    for (const k of g.signs) {
      const s = this.signs.get(k);
      if (s && !--s.used) {
        this.signs.delete(k);
        this.store.give(s.at);
      }
    }
  }
  /** Finds a place for each design of a tile, copies the new ones there and points the tile's corners at them. */
  protected hang(u: Unpacked) {
    const S = u.head.signs,
      d = this.d;
    if (!S || !u.art) return [];
    const keys: string[] = [],
      fresh: { r: number[]; at: Spot }[] = [],
      E = 4;
    /* border of the sign's own colour */ let lost = 0;
    const to = S.list.map(({ r, ...o }) => {
      const k = JSON.stringify(o) + r[2] + 'x' + r[3];
      let s = this.signs.get(k);
      if (!s) {
        const at = this.store.take(r[2] + 2 * E, r[3] + 2 * E);
        if (!at) {
          lost++;
          return null;
        }
        this.signs.set(k, (s = { at, used: 0 }));
        fresh.push({ r, at });
      }
      s.used++;
      keys.push(k);
      return [(s.at.x + E - r[0]) / 256, (s.at.y + E - r[1]) / 256];
    });
    if (lost) console.warn(`No room for ${lost} signs`);
    const V = new Float32Array(u.buf, u.base + u.head.v + S.v0 * 32, S.n * 8),
      of = new Uint16Array(u.buf, u.base + S.of, S.n);
    for (let i = 0; i < S.n; i++) {
      if (of[i] === 65535) continue;
      const q = to[of[i]],
        o = i * 8 + 4;
      if (q) {
        V[o] += q[0];
        V[o + 1] += q[1];
      } else V[o] = V[o + 1] = 4 / 256;
    }
    if (fresh.length) {
      const T = this.T.city,
        from = this.tex(S.w, S.h, 'rgba8unorm', 1, 1, 0x13);
      d.queue.copyExternalImageToTexture({ source: u.art }, { texture: from }, [S.w, S.h]);
      const e = d.createCommandEncoder();
      for (const { r, at } of fresh)
        e.copyTextureToTexture({ texture: from, origin: [r[0] - E, r[1] - E] }, { texture: T, origin: [at.x, at.y] }, [at.w, at.h]);
      const p = this.fsq('down', T.format);
      for (let m = 1; m < T.mipLevelCount; m++) {
        const lev = (k: number) => T.createView({ baseMipLevel: k, mipLevelCount: 1 }),
          W = T.width >> m,
          H = T.height >> m,
          q = e.beginRenderPass({ colorAttachments: [{ view: lev(m), loadOp: 'load', storeOp: 'store' }] });
        q.setPipeline(p);
        q.setBindGroup(0, d.createBindGroup({ layout: this.L.post, entries: this.pe(lev(m - 1)) })); // the smaller copies, only where something new is
        for (const { at } of fresh) {
          const x = at.x >> m,
            y = at.y >> m;
          q.setScissorRect(x, y, Math.min(W, Math.ceil((at.x + at.w) / 2 ** m)) - x, Math.min(H, Math.ceil((at.y + at.h) / 2 ** m)) - y);
          q.draw(3);
        }
        q.end();
      }
      d.queue.submit([e.finish()]);
      from.destroy();
    }
    u.art.close();
    return keys;
  }
  addTile(t: Tile, u: Unpacked, gpu = this.geometry(u)) {
    const q = this.d.queue,
      H = this.W.head,
      h = u.head,
      M = H.max,
      bytes = (o: number, n: number) => new Uint8Array(u.buf, u.base + o, n),
      part: Part = { ...gpu, at: TILES + t.slot },
      from = MODELS + t.slot * M.inst,
      id = t.slot * M.cells;
    this.stand(part.at, t.ox, t.oz);
    if (h.n) {
      q.writeBuffer(this.placed, from * INST, u.placed as Float32Array<ArrayBuffer>);
      this.spots.set(u.spots, from * 6);
    }
    const runs: number[][] = [],
      cells = u.cells.map((c, k): Cell => {
        const r = c.runs.map(([n, first, count]) => [n, first + from, count]);
        runs.push(...r);
        const cell = { ...c, runs: r, hidden: false, part, id: id + k };
        this.bound(cell);
        return cell;
      });
    q.writeBuffer(this.ask.box, id * 24, this.boxes, id * 6, cells.length * 6);
    for (const [n, , count] of runs) {
      const k = this.kinds[n];
      k.n += count;
      if (k.pick[0].length < k.n) k.pick = k.lods.map(() => new Uint32Array(Math.ceil(k.n * 1.5) + 16));
    }
    if (t.slot < 36) {
      const x = t.slot % 6,
        z = Math.floor(t.slot / 6);
      q.writeTexture({ texture: this.T.field, origin: [x * 512, z * 512] }, bytes(h.fields, 1 << 20), { bytesPerRow: 2048 }, [512, 512]);
      const l = new Uint16Array(new Int16Array(u.buf, u.base + h.land, 65536));
      for (let k = 0; k < 65536; k++) l[k] += 2048;
      /* 8 m up, so that no height is negative */ q.writeTexture({ texture: this.T.land, origin: [x * 256, z * 256] }, l, { bytesPerRow: 512 }, [256, 256]);
      q.writeTexture({ texture: this.T.dense, origin: [x * 128, z * 128] }, bytes(h.dense, 16384), { bytesPerRow: 128 }, [128, 128]);
      const L = new Float32Array(u.buf, u.base + h.lights, h.nl * 4),
        g = new Uint16Array(u.buf, u.base + h.grid, 8192),
        l0 = t.slot * M.lights;
      for (let k = 0; k < L.length; k += 4) {
        L[k] += t.ox;
        L[k + 2] += t.oz;
      }
      for (let k = 0; k < g.length; k++) if (g[k]) g[k] += l0;
      if (h.nl) {
        const own = L.slice();
        this.douse(own);
        this.lit.set(t.key, { at: l0 * 16, L: own });
        q.writeBuffer(this.lightB, l0 * 16, own);
      }
      q.writeBuffer(this.gridB, t.slot * 16384, g);
    }
    this.parts.set(t.key, { part, cells, runs, water: u.water });
    this.refresh();
  }
  dropTile(t: Tile) {
    const p = this.parts.get(t.key);
    if (!p) return;
    this.free(p.part);
    this.lit.delete(t.key);
    for (const [n, , count] of p.runs) this.kinds[n].n -= count;
    this.parts.delete(t.key);
    const q = this.d.queue;
    q.writeBuffer(this.gridB, t.slot * 16384, new Uint8Array(16384));
    q.writeTexture(
      { texture: this.T.dense, origin: [(t.slot % 6) * 128, Math.floor(t.slot / 6) * 128] },
      new Uint8Array(16384),
      { bytesPerRow: 128 },
      [128, 128],
    );
    this.refresh();
  }
  /** Shows exactly these tiles in their simple version. m: first index, number of indices, bounds from the tile's corner. */
  setFar(l: { key: string; ox: number; oz: number; gpu: Geometry; m: number[] }[]) {
    const id0 = this.asks - FARS,
      want = new Set(l.map(q => q.key));
    for (const [k, c] of this.fars)
      if (!want.has(k)) {
        this.farFree.push(c.id - id0);
        this.fars.delete(k);
      }
    for (const { key, ox, oz, gpu, m } of l) {
      const old = this.fars.get(key);
      if (old && old.part.v === gpu.v) continue;
      const n = old ? old.id - id0 : this.farFree.pop();
      if (n === undefined) break;
      const at = DIST + n,
        cell: Cell = {
          a: [1e9, 1e9, 1e9],
          b: [-1e9, -1e9, -1e9],
          runs: [],
          mesh: m.map((v, k) => (k === 2 || k === 5 ? v + ox : k === 4 || k === 7 ? v + oz : v)),
          hidden: false,
          part: { ...gpu, at },
          id: id0 + n,
        };
      this.stand(at, ox, oz);
      this.bound(cell);
      this.d.queue.writeBuffer(this.ask.box, cell.id * 24, this.boxes, cell.id * 6, 6);
      this.fars.set(key, cell);
    }
    this.refresh();
  }
  unlight(x: number, z: number) {
    this.snuffed.push([x, z]);
    for (const { at, L } of this.lit.values()) if (this.douse(L)) this.d.queue.writeBuffer(this.lightB, at, L);
  }
  protected douse(L: Float32Array) {
    let n = 0;
    for (let k = 0; k < L.length; k += 4)
      if (L[k + 1] > -1e3 && this.snuffed.some(([x, z]) => Math.hypot(x - L[k], z - L[k + 2]) < 0.1)) {
        L[k + 1] = -1e4;
        /* too deep to reach anything */ n++;
      }
    return n;
  }
  move(key: string, n: number, m: number[], [x, y, z]: V3, r: number) {
    const p = this.parts.get(key);
    if (!p) return;
    const at = MODELS + (p.part.at - TILES) * this.W.head.max.inst + n;
    this.d.queue.writeBuffer(this.placed, at * INST, new Float32Array(m));
    this.d.queue.writeBuffer(this.placed, at * INST + 60, new Float32Array([1])); /* its lamps are out */
    this.spots.set([x, y, z, r], at * 6);
    const c = p.cells.find(c => c.runs.some(([, first, count]) => at >= first && at < first + count));
    if (!c) return;
    [x, y, z].forEach((q, j) => {
      c.a[j] = Math.min(c.a[j], q - r);
      c.b[j] = Math.max(c.b[j], q + r);
    });
    this.bound(c);
    this.d.queue.writeBuffer(this.ask.box, c.id * 24, this.boxes, c.id * 6, 6);
  }
}
