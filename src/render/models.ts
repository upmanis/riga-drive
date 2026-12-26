// The shared models of the city: one buffer for all, their levels of detail, and those that come later.
import type { World } from '../world';
import { norm } from '../math';
import { undo, type Lod, type Kind, INST, FARS, MODELS, QUERIES, TREE } from './types';
import { ALONE } from './sorted';
import { RenderPrograms } from './programs';

export class RenderModels extends RenderPrograms {
  protected asks = 0;
  protected boxes = new Float32Array(0);
  /** main pipelines come in versions built only for the materials a model uses */
  protected pipe(m: { v: number; nv: number }, u8: (o: number, n: number) => Uint8Array) {
    const a = u8(m.v, m.nv * 32),
      s = new Set<number>();
    for (let i = 27; i < a.length; i += 32) s.add(a[i]);
    return s.has(13) || s.has(15) ? 'Car' : s.size === 1 && s.has(33) ? 'Carved' : '';
  }
  /** the program for its only material, if a model has no other in any detail; of a tree, that of its wood */
  protected only(m: { v: number; nv: number }[], u8: (o: number, n: number) => Uint8Array, tree: boolean) {
    const s = new Set<number>();
    for (const { v, nv } of m) {
      const a = u8(v, nv * 32);
      for (let i = 27; i < a.length; i += 32) s.add(a[i]);
    }
    if (tree) s.delete(19);
    if (s.delete(40)) s.add(6); // the hands of a clock are drawn as metal, see HAND in scene/model.wgsl
    return s.size === 1 ? 'Only' + [...s][0] : '';
  }
  protected alone() {
    const models = this.kinds.filter(k => (k.tree || !k.mask) && k.pipe.startsWith('Only')).map(k => k.pipe);
    return [...new Set([...ALONE.map(m => 'Only' + m), 'MOnly19', ...models])];
  }
  /** Sorts a tree into solid wood, then every second spray of leaves, then the others. The sprays are squares, of which the shader would test and drop every empty pixel, so they are cut to the outline of the leaves. Near ones are also raised in the middle like a shallow bowl upside down, so that no side of them is only a line. */
  protected treeLod(v: Uint8Array, idx: Uint32Array, bowl: number) {
    const from = new Float32Array(v.slice().buffer),
      bytes = new Uint32Array(from.buffer),
      small = new Int8Array(from.buffer),
      nv = v.length / 32,
      solid: number[] = [],
      cards: number[] = [],
      keep: number[] = [],
      at = new Int32Array(nv).fill(-1);
    for (let k = 0; k < idx.length; k += 3)
      if (v[idx[k] * 32 + 27] !== 19)
        for (let j = 0; j < 3; j++) {
          const o = idx[k + j];
          if (at[o] < 0) {
            at[o] = keep.length;
            keep.push(o);
          }
          solid.push(at[o]);
        }
      else if (idx[k + 1] === idx[k] + 1) cards.push(idx[k]); // each square is corners 0 1 2, 0 2 3: lower left, lower right, upper right, upper left
    /** which of the four pictures a square shows */ const shape = (c: number) => this.sprays[(from[c * 8 + 4] >= 0.5 ? 1 : 0) + (from[(c + 2) * 8 + 5] >= 0.5 ? 2 : 0)],
      V = new Float32Array((keep.length + cards.reduce((s, c) => s + shape(c).length + (bowl ? 1 : 0), 0)) * 8),
      U = new Uint32Array(V.buffer),
      N = new Int8Array(V.buffer),
      O = new Uint8Array(V.buffer);
    keep.forEach((o, k) => U.set(bytes.subarray(o * 8, o * 8 + 8), k * 8));
    const leaves: number[][] = [[], []];
    let base = keep.length;
    cards.forEach((c, n) => {
      const rim = shape(c),
        middle = [0, 1].map(j => rim.reduce((s, q) => s + q[j], 0) / rim.length),
        cut = bowl ? [...rim, middle] : rim,
        side = (k: number) => [0, 1, 2].map(j => from[(c + k) * 8 + j] - from[c * 8 + j]),
        [a, b] = [side(1), side(3)],
        flat = norm([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]),
        right = norm([a[0], a[1], a[2]]),
        up = norm([b[0], b[1], b[2]]),
        long = Math.hypot(b[0], b[1], b[2]),
        outward = Math.sign([12, 13, 14].reduce((s, j, i) => s + small[c * 32 + j] * flat[i], 0)) || 1;
      cut.forEach(([x, y], k) => {
        const o = (base + k) * 8,
          mix = (a: ArrayLike<number>, step: number, j: number) => {
            const q = (i: number) => a[(c + i) * step + j];
            return (q(3) * (1 - x) + q(2) * x) * (1 - y) + (q(0) * (1 - x) + q(1) * x) * y;
          };
        U.set(bytes.subarray(c * 8, c * 8 + 8), o);
        for (const j of [0, 1, 2, 4, 5]) V[o + j] = mix(from, 8, j);
        for (const j of [12, 13, 14]) N[o * 4 + j] = Math.round(mix(small, 32, j));
        O[o * 4 + 29] = Math.round(mix(v, 32, 29));
        if (k === rim.length) for (const j of [0, 1, 2]) V[o + j] += flat[j] * outward * long * bowl;
        /** which way this corner of the picture faces, for vsTwig: its x and z, y is the rest */ const tip = bowl && k < rim.length ? 1.1 : 0,
          f = norm(flat.map((v, j) => v * outward + (right[j] * (x - middle[0]) + up[j] * (middle[1] - y)) * tip) as [number, number, number]),
          [fx, fz] = f[1] < 0 ? [-f[0], -f[2]] : [f[0], f[2]];
        O[o * 4 + 30] = Math.round((fx * 0.5 + 0.5) * 255);
        O[o * 4 + 31] = Math.round((fz * 0.5 + 0.5) * 255);
      });
      if (bowl) for (let k = 0; k < rim.length; k++) leaves[n & 1].push(base + rim.length, base + k, base + ((k + 1) % rim.length));
      else for (let k = 2; k < cut.length; k++) leaves[n & 1].push(base, base + k - 1, base + k);
      base += cut.length;
    });
    const i = new Uint32Array([...solid, ...leaves[0], ...leaves[1]]);
    return { v: V, i, wood: solid.length, half: leaves[0].length };
  }
  /** Puts all models into one buffer and makes room for the tiles. */
  protected setup(W: World, cfg: Record<string, Partial<Kind>>, u8: (o: number, n: number) => Uint8Array) {
    const H = W.head,
      names = [...H.names, ...Object.keys(H.meshes).filter(k => /^tr[a-z]?_/.test(k)), ...Object.keys(H.late?.meshes ?? {}), 'carBody', 'wheel'],
      /** what is drawn like a model that is not here yet */ like = (k: string) => (H.meshes[k] ? k : k.endsWith('_e36') ? 'carBody' : 'tr_' + k.slice(4)),
      vs: Uint8Array[] = [],
      is: Uint32Array[] = [];
    let v0 = 0,
      i0 = 0;
    const lod = (q: { v: number; nv: number; i: number; ni: number; d?: number }, tree: boolean, level: number): Lod => {
      let v = u8(q.v, q.nv * 32),
        i = q.d ? undo(u8(q.i, q.ni * 4)) : new Uint32Array(u8(q.i, q.ni * 4).slice().buffer),
        wood = 0,
        half = 0;
      if (tree) {
        const t = this.treeLod(v, i, level ? 0 : 0.2);
        v = new Uint8Array(t.v.buffer);
        i = t.i;
        wood = t.wood;
        half = t.half;
      }
      vs.push(v);
      is.push(i);
      const r = { i0, v0, n: i.length, wood, half };
      v0 += v.length / 32;
      i0 += i.length;
      return r;
    };
    const room = (q: { nv: number; ni: number }): Lod => {
      vs.push(new Uint8Array(q.nv * 32));
      is.push(new Uint32Array(q.ni));
      const r = { i0, v0, n: q.ni, wood: 0, half: 0 };
      v0 += q.nv;
      i0 += q.ni;
      return r;
    };
    this.kinds = names.map(k => {
      const tree = k.startsWith('tree') || !!H.cfg?.[k]?.tree,
        carved = k.startsWith('sc_'),
        car = k === 'carBody' || k === 'wheel',
        wall = /^(win(?!Quo)|shop|kShop)/.test(k);
      const q: Kind = {
        name: k,
        rough: !!H.fine?.meshes[k],
        lods: [...(H.fine?.meshes[k]?.map(room) ?? []), ...(H.meshes[k]?.map((m, level) => lod(m, tree, level)) ?? H.late!.meshes[k].map(room))],
        far: tree ? TREE[0] : carved ? 13 : 60,
        mid: tree ? TREE[1] : 28,
        max: carved ? 420 : k.startsWith('win') ? 650 : 900,
        mask: tree || car,
        clear: /^tr[olr]_/.test(k),
        tree,
        shadow: !k.startsWith('win') && k !== 'shop' && k !== 'door',
        facing: wall,
        pipe: this.pipe(H.meshes[like(k)][0], u8) || this.only(H.meshes[like(k)], u8, tree),
        pick: [],
        got: [],
        n: 0,
        ...cfg[k.split(':')[0]],
        ...H.cfg?.[k],
      };
      q.pick = q.lods.map(() => new Uint32Array(0));
      q.got = q.lods.map(() => 0);
      return q;
    });
    const V = new Uint8Array(v0 * 32),
      I = new Uint32Array(i0);
    let v1 = 0,
      i1 = 0;
    vs.forEach((v, k) => {
      V.set(v, v1);
      v1 += v.length;
      I.set(is[k], i1);
      i1 += is[k].length;
    });
    this.models = { v: this.buf(V, 32), i: this.buf(I, 16) };
    this.reach = names.map((k, n) => {
      const q = H.meshes[like(k)][0],
        p = new Float32Array(u8(q.v, q.nv * 32).slice().buffer),
        b = [0, 1e9, -1e9, 0];
      for (let i = 0; i < p.length; i += 8) {
        b[0] = Math.max(b[0], Math.abs(p[i]));
        b[1] = Math.min(b[1], p[i + 1]);
        b[2] = Math.max(b[2], p[i + 1]);
        b[3] = Math.max(b[3], Math.abs(p[i + 2]));
      }
      return [...b, +this.kinds[n].facing];
    });
    const d = this.d,
      total = MODELS + 37 * H.max.inst,
      n = 36 * H.max.cells + H.max.rim + FARS,
      most = Math.min(n, QUERIES);
    this.spots = new Float32Array(total * 6);
    this.placed = d.createBuffer({ size: total * INST, usage: 136 });
    d.queue.writeBuffer(this.placed, 0, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]));
    this.ask = {
      q: d.createQuerySet({ type: 'occlusion', count: most }),
      r: d.createBuffer({ size: most * 8, usage: 516 }),
      m: d.createBuffer({ size: most * 8, usage: 9 }),
      box: d.createBuffer({ size: n * 24, usage: 40 }),
      busy: false,
      cut: 0,
    };
    this.boxes = new Float32Array(n * 6);
    this.asks = n;
    this.list = new Uint32Array(MODELS + 37 * H.max.inst * 5);
    for (let k = 0; k < MODELS; k++) this.list[k] = k;
    this.order = d.createBuffer({ size: this.list.byteLength, usage: 40 });
  }
  /** Fills in a model that came later, see World.late. */
  fill(name: string, m: { v: number; nv: number; i: number; ni: number }, bytes: (o: number, n: number) => Uint8Array) {
    const k = this.kinds.find(k => k.name === name)!,
      l = k.lods[0],
      q = this.d.queue;
    q.writeBuffer(this.models.v, l.v0 * 32, bytes(m.v, m.nv * 32) as Uint8Array<ArrayBuffer>);
    q.writeBuffer(this.models.i, l.i0 * 4, undo(bytes(m.i, m.ni * 4)) as Uint32Array<ArrayBuffer>);
    k.rough = false;
  }
}
