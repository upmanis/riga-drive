// What every part of the renderer uses: its state, and small tools for buffers, textures and full-screen steps.
// The renderer is one class in layers, each file adding to the one before: base, programs, models, tiles, passes, and ../renderer.ts, which draws a picture.
import type { SkyDraw } from './sky';
import { PeopleDraw } from '../people';
import { GrassDraw } from '../grass';
import type { BirdsDraw } from './birds';
import type { Glints } from './glints';
import type { World } from '../world';
import type { M4 } from '../math';
import { type Mood, type Kind, type Part, type Cell, type Draw, FU, FARS } from './types';

export class RenderBase {
  /** people and blood, see people.ts */ people!: PeopleDraw;
  /** where the pictures of people are; the admin page has them elsewhere */ folder = 'people/';
  /** pigeons and gulls, see birds.ts */ birds!: BirdsDraw;
  /** drawn pixels and finished pixels per page pixel; when fewer are drawn, the rest is collected from earlier frames */ scale = 1;
  out = 1;
  w = 0;
  h = 0;
  ow = 0;
  oh = 0;
  gpuMs = 0;
  tris = 0;
  draws = 0;
  frame = 0;
  lost = '';
  /** average milliseconds and triangles of each drawing step */ prof: Record<string, number> = {};
  count: Record<string, number> = {};
  /** steps to leave out, for measuring */ skip = new Set<string>();
  /** the outlines of the four pictures of leaves, see leaves.ts */ protected sprays: number[][][] = [];
  protected names: string[] = [];
  protected tq?: GPUQuerySet;
  protected fu = new Float32Array(FU / 4);
  protected ub: GPUBuffer;
  protected vb: GPUBuffer;
  protected kinds: Kind[] = [];
  protected cells: Cell[] = [];
  protected parts = new Map<string, { part: Part; cells: Cell[]; runs: number[][]; water: number[][] }>();
  protected fars = new Map<string, Cell>();
  protected farFree: number[] = Array.from({ length: FARS }, (_, k) => FARS - 1 - k);
  protected gridB!: GPUBuffer;
  protected lightB!: GPUBuffer;
  protected W!: World;
  /** size of every kind of model, for the loader */ reach: number[][] = [];
  protected models!: { v: GPUBuffer; i: GPUBuffer };
  /** all placed models */ protected placed!: GPUBuffer;
  /** ball around each, x y z radius, and the direction its wall faces, x z */ protected spots = new Float32Array(0);
  /** numbers of the models to draw in this frame, one run per draw call */ protected order!: GPUBuffer;
  protected list = new Uint32Array(0);
  protected listN = 0;
  protected seen: Draw[] = [];
  protected ask!: { q: GPUQuerySet; r: GPUBuffer; m: GPUBuffer; box: GPUBuffer; busy: boolean; cut: number };
  protected prevVP?: M4;
  protected prevDyn: M4[] = [];
  protected mood!: Mood;
  protected skyDirty = true;
  protected sky!: SkyDraw;
  /** street lamps in the distance, see glints.ts */ protected glints!: Glints;
  protected P: Record<string, GPURenderPipeline> = {};
  protected L: Record<string, GPUBindGroupLayout> = {};
  protected T: Record<string, GPUTexture> = {};
  protected G: Record<string, GPUBindGroup> = {};
  protected S: Record<string, GPUSampler> = {};
  protected bloom: GPUTexture[] = [];
  protected mon: number[] = [0, 0];
  protected flip = 0;
  protected sv: M4[] = [];
  protected ts?: { q: GPUQuerySet; r: GPUBuffer; m: GPUBuffer; busy: boolean };
  constructor(
    protected d: GPUDevice,
    protected ctx: GPUCanvasContext,
    protected cv: HTMLCanvasElement,
    protected fmt: GPUTextureFormat,
  ) {
    this.ub = d.createBuffer({ size: FU, usage: 72 });
    this.vb = d.createBuffer({ size: 256 * 6, usage: 72 });
    if (d.features.has('timestamp-query'))
      this.ts = {
        q: d.createQuerySet({ type: 'timestamp', count: 64 }),
        r: d.createBuffer({ size: 512, usage: 516 }),
        m: d.createBuffer({ size: 512, usage: 9 }),
        busy: false,
      };
  }
  /** times one drawing step; steps beyond the 32nd are not timed */
  protected time(name: string): GPURenderPassTimestampWrites | undefined {
    const k = this.names.length;
    if (!this.tq || k > 31) return;
    this.names.push(name);
    return { querySet: this.tq, beginningOfPassWriteIndex: k * 2, endOfPassWriteIndex: k * 2 + 1 };
  }
  protected buf(data: ArrayBufferView, usage: number) {
    const b = this.d.createBuffer({ size: Math.ceil(data.byteLength / 4) * 4, usage: usage | 8, mappedAtCreation: true });
    new Uint8Array(b.getMappedRange()).set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    b.unmap();
    return b;
  }
  protected mips(t: GPUTexture, layers = 1, enc?: GPUCommandEncoder, how = 'down') {
    const e = enc ?? this.d.createCommandEncoder(),
      p = this.fsq(how, t.format);
    for (let l = 0; l < layers; l++)
      for (let m = 1; m < t.mipLevelCount; m++) {
        const g = this.d.createBindGroup({
          layout: this.L.post,
          entries: this.pe(t.createView({ dimension: '2d', baseArrayLayer: l, arrayLayerCount: 1, baseMipLevel: m - 1, mipLevelCount: 1 })),
        });
        this.quad(e, p, g, [t.createView({ dimension: '2d', baseArrayLayer: l, arrayLayerCount: 1, baseMipLevel: m, mipLevelCount: 1 })]);
      }
    if (!enc) this.d.queue.submit([e.finish()]);
  }
  protected pe(a: GPUTextureView, b = a, c = a, z?: GPUTextureView): GPUBindGroupEntry[] {
    return [
      { binding: 0, resource: { buffer: this.ub } },
      { binding: 1, resource: this.S.c },
      { binding: 2, resource: a },
      { binding: 3, resource: b },
      { binding: 4, resource: c },
      { binding: 5, resource: z ?? this.T.dummyD.createView() },
    ];
  }
  protected postMod!: GPUShaderModule;
  protected fsq(entry: string, format: GPUTextureFormat, lay = this.L.post) {
    return (this.P[entry + format] ??= this.d.createRenderPipeline(this.post(entry, format, lay)));
  }
  protected post(entry: string, format: GPUTextureFormat, lay = this.L.post, blend?: GPUBlendState): GPURenderPipelineDescriptor {
    return {
      layout: this.d.createPipelineLayout({ bindGroupLayouts: [lay] }),
      vertex: { module: this.postMod, entryPoint: entry === 'final_' ? 'vsFinal' : 'vs' },
      fragment: { module: this.postMod, entryPoint: entry, targets: [{ format, blend }] },
    };
  }
  protected quad(e: GPUCommandEncoder, p: GPURenderPipeline, g: GPUBindGroup, to: GPUTextureView[], name?: string, more?: (r: GPURenderPassEncoder) => void) {
    const ts = name ? this.time(name) : undefined;
    const r = e.beginRenderPass({
      colorAttachments: to.map(view => ({ view, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] })),
      timestampWrites: ts,
    });
    if (!name || !this.skip.has(name)) {
      r.setPipeline(p);
      r.setBindGroup(0, g);
      r.draw(3);
    }
    more?.(r);
    r.end();
  }
  protected tex(w: number, h: number, format: GPUTextureFormat, mipLevelCount = 1, layers = 1, usage = 0x14) {
    return this.d.createTexture({ size: [Math.max(1, w | 0), Math.max(1, h | 0), layers], format, mipLevelCount, usage });
  }
  protected grass!: GrassDraw;
  protected mirrorOld = true;
  protected water: number[][] = [];
}
