// The shared models of the city: one buffer for all, their levels of detail, and those that come later.
import type { World } from '../world';
import { undo, OUTLINE, type Lod, type Kind, INST, FARS, MODELS, QUERIES } from './types';
import { NEEDLE_OUTLINES } from './needles';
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
  /** Sorts a tree into solid wood, then the first spray of every crossed pair of twigs, then the second. The sprays are squares, of which the shader would test and drop every empty pixel, so they are cut to the outline of the twigs. */
  protected treeLod(v: Uint8Array, idx: Uint32Array) {
    const from = new Float32Array(v.slice().buffer),
      bytes = new Uint32Array(from.buffer),
      nv = v.length / 32,
      solid: number[] = [],
      cards: number[] = [],
      K = OUTLINE.length,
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
      else if (idx[k + 1] === idx[k] + 1) cards.push(idx[k]); // each square is corners 0 1 2, 0 2 3
    const V = new Float32Array((keep.length + cards.length * K) * 8),
      U = new Uint32Array(V.buffer),
      B = new Uint8Array(V.buffer);
    keep.forEach((o, k) => U.set(bytes.subarray(o * 8, o * 8 + 8), k * 8));
    const twigs: number[][] = [[], []];
    cards.forEach((c, n) => {
      const base = keep.length + n * K,
        P = (k: number, j: number) => from[(c + k) * 8 + j],
        page = Math.round(P(0, 4)); // 0: bare twigs, else needles
      (page ? NEEDLE_OUTLINES[page] : OUTLINE).forEach(([x, y], k) => {
        const o = (base + k) * 8;
        U.set(bytes.subarray(c * 8, c * 8 + 8), o);
        for (let j = 0; j < 3; j++) V[o + j] = P(3, j) + (P(2, j) - P(3, j)) * x + (P(0, j) - P(3, j)) * y;
        V[o + 4] = (page + x) / 3;
        V[o + 5] = y;
        // needles are darker inside the crown and lighter at the tips
        if (page) for (let j = 0; j < 3; j++) B[o * 4 + 24 + j] = Math.min(255, B[o * 4 + 24 + j] * (1.22 - 0.6 * y));
      });
      for (let k = 2; k < K; k++) twigs[n & 1].push(base, base + k - 1, base + k);
    });
    const i = new Uint32Array([...solid, ...twigs[0], ...twigs[1]]);
    return { v: V, i, wood: solid.length };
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
    const lod = (q: { v: number; nv: number; i: number; ni: number; d?: number }, tree: boolean): Lod => {
      let v = u8(q.v, q.nv * 32),
        i = q.d ? undo(u8(q.i, q.ni * 4)) : new Uint32Array(u8(q.i, q.ni * 4).slice().buffer),
        wood = 0;
      if (tree) {
        const t = this.treeLod(v, i);
        v = new Uint8Array(t.v.buffer);
        i = t.i;
        wood = t.wood;
      }
      vs.push(v);
      is.push(i);
      const r = { i0, v0, n: i.length, wood };
      v0 += v.length / 32;
      i0 += i.length;
      return r;
    };
    const room = (q: { nv: number; ni: number }): Lod => {
      vs.push(new Uint8Array(q.nv * 32));
      is.push(new Uint32Array(q.ni));
      const r = { i0, v0, n: q.ni, wood: 0 };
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
        lods: [...(H.fine?.meshes[k]?.map(room) ?? []), ...(H.meshes[k]?.map(m => lod(m, tree)) ?? H.late!.meshes[k].map(room))],
        far: tree ? 42 : carved ? 13 : 60,
        mid: 28,
        max: carved ? 420 : k.startsWith('win') ? 650 : 900,
        mask: tree || car,
        clear: /^tr[olr]_/.test(k),
        tree,
        shadow: !k.startsWith('win') && k !== 'shop' && k !== 'door',
        facing: wall,
        pipe: this.pipe(H.meshes[like(k)][0], u8),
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
