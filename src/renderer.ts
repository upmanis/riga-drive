import type { Text } from './language';
import common from './common.wgsl?raw';
import sceneSrc from './scene.wgsl?raw';
import skySrc from './sky.wgsl?raw';
import texSrc from './texgen.wgsl?raw';
import postSrc from './post.wgsl?raw';
import bounceSrc from './bounce.wgsl?raw';
import rainSrc from './rain.wgsl?raw';
import peopleSrc from './people.wgsl?raw';
import { PeopleDraw } from './people';
import { photos } from './materials';
import roadSrc from './road.wgsl?raw';
import wallSrc from './wall.wgsl?raw';
import grassSrc from './grass.wgsl?raw';
import { GrassDraw } from './grass';
import { FIELD, LAND, type World } from './world';
import type { Tile } from './stream';
import type { Unpacked } from './tile-worker';
import type { TrafficView } from './traffic';
import { TALL, layerInks, paintSigns } from './signs';
import { inks, posterInks } from './citysigns';
import { SignStore, type Spot } from './signstore';
import { boxVisible, invert, lookAt, mul, norm, ortho, persp, planes, type M4, type V3 } from './math';
export interface Mood {
  name: Text;
  sun: V3;
  sunI: number;
  sunCol: V3;
  shadow: number;
  zenith: V3;
  cloud: number;
  horizon: V3;
  haze: number;
  glow: V3;
  stars: number;
  wet: number;
  /** how hard it rains, 0 to 1 */ rain: number;
  lamps: number;
  lit: number;
  /** how much the light of a covered sky is shaded by what stands around, 0 to 1; only without sun */ dome: number;
  exposure: number;
  contrast?: number;
  colour?: number;
}
export interface View {
  eye: V3;
  at: V3;
  fov: number;
  roll?: number;
}
export interface CarState {
  mats: M4[];
  pos: V3;
  yaw: number;
  lights: number;
  brake: number;
  reverse: number;
  time: number;
  /** where the player is */ focus: V3;
  /** somebody sits in it */ own: boolean;
}
const HDR: GPUTextureFormat = 'rgba16float',
  D: GPUTextureFormat = 'depth32float',
  SH = 2048,
  CARS =
    27 * 5 +
    4 * 2 +
    20 * 17 +
    8 *
      11 /* moving parts of other cars (5 each: twenty in traffic, six left behind, one driven, and two open doors on up to four of them) couriers (17 each) and trams (11 each, see trams.ts) at most; dynPrev in common.wgsl has 6 more */,
  NEAR = 8 /* of them, those that darken and light the road */,
  DYN =
    7 +
    CARS /* places kept for things that move: 0 is the city, 1 to 6 the player's car, then the body and the wheels, or other moving parts, of each other car */,
  OWN = 7 + DYN - 1 /* matrices at the start of the uniforms */,
  FU = 16 * 4 * OWN + 16 * (20 + NEAR * 2),
  INST = 64,
  DROPS = 16000 /* in the heaviest rain */,
  SPLASHES = 2200,
  STREAK = 1 / 32;
/** indices stored as differences to the one three places earlier */
const undo = (b: Uint8Array) => {
  const o = new Uint32Array(b.slice().buffer);
  for (let i = 3; i < o.length; i++) o[i] = (o[i] + o[i - 3]) >>> 0;
  return o;
};
/** Closest shape around the painted twigs, as texture coordinates: nothing outside it is dense enough to be drawn. */
const OUTLINE = [
  [0.022, 0],
  [0.133, 0.785],
  [0.492, 1],
  [0.508, 1],
  [1, 0.665],
  [1, 0],
];
/** `wood`: how many of a tree's indices are solid wood, which comes first */
interface Lod {
  i0: number;
  v0: number;
  n: number;
  wood: number;
}
/** a model and how it is drawn: full detail up to `far` metres, middle up to `mid`, simplest up to `max`; `facing` models lie flat on a wall and cannot be seen from behind it */
interface Kind {
  name: string;
  lods: Lod[];
  far: number;
  mid: number;
  max: number;
  mask: boolean;
  tree: boolean;
  shadow: boolean;
  trim?: boolean;
  facing: boolean;
  pipe: string;
  pick: Uint32Array[];
  got: number[];
  /** how many are loaded */ n: number;
  /** its finest version is not here yet */ rough: boolean;
}
/** geometry of one tile, or of a region of simple tiles, and the number under which its position is stored */
interface Part extends Geometry {
  at: number;
}
/** signs: the designs it shows */
export interface Geometry {
  v: GPUBuffer;
  i: GPUBuffer;
  signs: string[];
}
/** a 43 m square of the city: its piece of the city mesh, the models standing in it as [kind, first, number], and whether buildings in front hid all of it when last asked */
interface Cell {
  a: number[];
  b: number[];
  runs: number[][];
  mesh?: number[];
  hidden: boolean;
  part: Part;
  /** its number among the boxes that are asked for */ id: number;
}
/** the first numbers in the list of placed models: 0 stands still at the origin, up to DYN are the cars, then the 36 loaded tiles and the rim, then tiles in the distance */
const TILES = DYN,
  DIST = TILES + 37,
  FARS = 1200,
  MODELS = DIST + FARS;
interface Draw {
  k: Kind;
  l: Lod;
  at: number;
  n: number;
}
export class Renderer {
  /** people and blood, see people.ts */ people!: PeopleDraw;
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
  private names: string[] = [];
  private tq?: GPUQuerySet;
  private fu = new Float32Array(FU / 4);
  private ub: GPUBuffer;
  private vb: GPUBuffer;
  private kinds: Kind[] = [];
  private cells: Cell[] = [];
  private parts = new Map<string, { part: Part; cells: Cell[]; runs: number[][]; water: number[][] }>();
  private fars = new Map<string, Cell>();
  private farFree: number[] = Array.from({ length: FARS }, (_, k) => FARS - 1 - k);
  private gridB!: GPUBuffer;
  private lightB!: GPUBuffer;
  private W!: World;
  /** size of every kind of model, for the loader */ reach: number[][] = [];
  private models!: { v: GPUBuffer; i: GPUBuffer };
  /** all placed models */ private placed!: GPUBuffer;
  /** ball around each, x y z radius, and the direction its wall faces, x z */ private spots = new Float32Array(0);
  /** numbers of the models to draw in this frame, one run per draw call */ private order!: GPUBuffer;
  private list = new Uint32Array(0);
  private listN = 0;
  private seen: Draw[] = [];
  private ask!: { q: GPUQuerySet; r: GPUBuffer; m: GPUBuffer; box: GPUBuffer; busy: boolean; cut: number };
  private prevVP?: M4;
  private prevDyn: M4[] = [];
  private mood!: Mood;
  private skyDirty = true;
  private P: Record<string, GPURenderPipeline> = {};
  private L: Record<string, GPUBindGroupLayout> = {};
  private T: Record<string, GPUTexture> = {};
  private G: Record<string, GPUBindGroup> = {};
  private S: Record<string, GPUSampler> = {};
  private bloom: GPUTexture[] = [];
  private mon: number[] = [0, 0];
  private flip = 0;
  private sv: M4[] = [];
  private ts?: { q: GPUQuerySet; r: GPUBuffer; m: GPUBuffer; busy: boolean };
  constructor(
    private d: GPUDevice,
    private ctx: GPUCanvasContext,
    private cv: HTMLCanvasElement,
    private fmt: GPUTextureFormat,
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
  private time(name: string): GPURenderPassTimestampWrites | undefined {
    const k = this.names.length;
    if (!this.tq || k > 31) return;
    this.names.push(name);
    return { querySet: this.tq, beginningOfPassWriteIndex: k * 2, endOfPassWriteIndex: k * 2 + 1 };
  }
  private buf(data: ArrayBufferView, usage: number) {
    const b = this.d.createBuffer({ size: Math.ceil(data.byteLength / 4) * 4, usage: usage | 8, mappedAtCreation: true });
    new Uint8Array(b.getMappedRange()).set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    b.unmap();
    return b;
  }
  private mips(t: GPUTexture, layers = 1, enc?: GPUCommandEncoder) {
    const e = enc ?? this.d.createCommandEncoder(),
      p = this.fsq('down', t.format);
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
  private pe(a: GPUTextureView, b = a, c = a, z?: GPUTextureView): GPUBindGroupEntry[] {
    return [
      { binding: 0, resource: { buffer: this.ub } },
      { binding: 1, resource: this.S.c },
      { binding: 2, resource: a },
      { binding: 3, resource: b },
      { binding: 4, resource: c },
      { binding: 5, resource: z ?? this.T.dummyD.createView() },
    ];
  }
  private postMod!: GPUShaderModule;
  private fsq(entry: string, format: GPUTextureFormat, lay = this.L.post) {
    return (this.P[entry + format] ??= this.d.createRenderPipeline(this.post(entry, format, lay)));
  }
  private post(entry: string, format: GPUTextureFormat, lay = this.L.post, blend?: GPUBlendState): GPURenderPipelineDescriptor {
    return {
      layout: this.d.createPipelineLayout({ bindGroupLayouts: [lay] }),
      vertex: { module: this.postMod, entryPoint: entry === 'final_' ? 'vsFinal' : 'vs' },
      fragment: { module: this.postMod, entryPoint: entry, targets: [{ format, blend }] },
    };
  }
  private quad(e: GPUCommandEncoder, p: GPURenderPipeline, g: GPUBindGroup, to: GPUTextureView[], name?: string, more?: (r: GPURenderPassEncoder) => void) {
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
  private tex(w: number, h: number, format: GPUTextureFormat, mipLevelCount = 1, layers = 1, usage = 0x14) {
    return this.d.createTexture({ size: [Math.max(1, w | 0), Math.max(1, h | 0), layers], format, mipLevelCount, usage });
  }
  /** Everything that does not depend on the city, so that it can go on while the city is still on its way: textures, and above all the programs of the graphics card, which take seconds on a first visit. Call before init(). */
  async prepare(progress: (f: number) => void) {
    let done = 0;
    /** counts the slow steps: 6 shader modules, 28 pipelines, people and grass */ const step = <T>(p: Promise<T>) =>
      p.then(v => {
        progress(++done / 36);
        return v;
      });
    const d = this.d;
    this.S.r = d.createSampler({
      addressModeU: 'repeat',
      addressModeV: 'repeat',
      magFilter: 'linear',
      minFilter: 'linear',
      mipmapFilter: 'linear',
      maxAnisotropy: 8,
    });
    this.S.c = d.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' });
    this.S.s = d.createSampler({ compare: 'less-equal', magFilter: 'linear', minFilter: 'linear' });
    const vis = 3,
      tx = (binding: number, sampleType: GPUTextureSampleType = 'float', viewDimension: GPUTextureViewDimension = '2d'): GPUBindGroupLayoutEntry => ({
        binding,
        visibility: 2,
        texture: { sampleType, viewDimension },
      }),
      ub = (binding: number, dyn = false): GPUBindGroupLayoutEntry => ({ binding, visibility: vis, buffer: { hasDynamicOffset: dyn } }),
      sm = (binding: number, type: GPUSamplerBindingType = 'filtering'): GPUBindGroupLayoutEntry => ({ binding, visibility: 2, sampler: { type } }),
      ro = (binding: number): GPUBindGroupLayoutEntry => ({ binding, visibility: 2, buffer: { type: 'read-only-storage' } });
    this.L.scene = d.createBindGroupLayout({
      entries: [
        ub(0),
        sm(1),
        sm(2),
        sm(3, 'comparison'),
        tx(4, 'depth', '2d-array'),
        tx(5, 'float', '2d-array'),
        tx(6, 'float', '2d-array'),
        tx(7),
        tx(8),
        tx(9),
        tx(10),
        ro(11),
        ro(12),
        tx(13),
        tx(14),
        tx(15),
        tx(16),
        tx(17),
        tx(18),
        { binding: 19, visibility: 3, buffer: {} },
        tx(20),
      ],
    });
    this.L.depth = d.createBindGroupLayout({ entries: [ub(0), sm(1), tx(14)] });
    this.L.view = d.createBindGroupLayout({ entries: [ub(0, true), { binding: 1, visibility: 1, buffer: { type: 'read-only-storage' } }] });
    this.L.post = d.createBindGroupLayout({ entries: [ub(0), { ...sm(1), visibility: 3 }, tx(2), tx(3), { ...tx(4), visibility: 3 }, tx(5, 'depth')] });
    this.L.rain = d.createBindGroupLayout({
      entries: [ub(0), { ...sm(1), visibility: 3 }, tx(2), tx(3), { ...tx(4), visibility: 3 }, { ...tx(5, 'depth'), visibility: 3 }],
    });
    this.L.raw = d.createBindGroupLayout({ entries: [ub(0), sm(1), tx(2, 'unfilterable-float'), tx(3), tx(4), tx(5, 'depth')] });
    this.postMod = d.createShaderModule({ code: common + postSrc });
    const scene = d.createShaderModule({ code: common + inks() + layerInks() + posterInks() + sceneSrc + roadSrc + wallSrc + peopleSrc + grassSrc }),
      skyM = d.createShaderModule({ code: common + skySrc }),
      texM = d.createShaderModule({ code: common + texSrc }),
      bounceM = d.createShaderModule({ code: common + bounceSrc }),
      rainM = d.createShaderModule({ code: common + postSrc + rainSrc });
    const attr = (shaderLocation: number, offset: number, format: GPUVertexFormat): GPUVertexAttribute => ({ shaderLocation, offset, format });
    const buffers: GPUVertexBufferLayout[] = [
      {
        arrayStride: 32,
        attributes: [attr(0, 0, 'float32x3'), attr(1, 12, 'snorm8x4'), attr(2, 16, 'float32x2'), attr(3, 24, 'unorm8x4'), attr(4, 28, 'unorm8x4')],
      },
      { arrayStride: 4, stepMode: 'instance', attributes: [attr(5, 0, 'uint32')] },
    ];
    const lay = (g: GPUBindGroupLayout) => d.createPipelineLayout({ bindGroupLayouts: [g, this.L.view] }),
      dp = (mask: '' | 'Mask' | 'Twig' | 'Half', sh: boolean) =>
        d.createRenderPipelineAsync({
          layout: lay(this.L.depth),
          vertex: { module: scene, entryPoint: !mask ? 'vsDepth' : mask === 'Mask' ? 'vsMask' : 'vsTwig', buffers },
          fragment: mask
            ? {
                module: scene,
                entryPoint: mask === 'Mask' ? 'fsMask' : 'fsTwig',
                constants: mask === 'Mask' ? {} : { BOOST: mask === 'Half' ? 0.4 : 0 },
                targets: [],
              }
            : undefined,
          primitive: { cullMode: mask || sh ? 'none' : 'back' },
          depthStencil: {
            format: D,
            depthWriteEnabled: true,
            depthCompare: sh ? 'less' : 'greater',
            ...(sh ? { depthBias: 2, depthBiasSlopeScale: 2.2 } : {}),
          },
        });
    const mp = (cull: GPUCullMode, refl: boolean, pipe = '') =>
      d.createRenderPipelineAsync({
        layout: lay(this.L.scene),
        vertex: { module: scene, entryPoint: 'vs', buffers },
        fragment: {
          module: scene,
          entryPoint: 'fs',
          constants: { REFL: refl ? 1 : 0, CAR: pipe === 'Car' ? 1 : 0, ONLY: pipe === 'Carved' ? 33 : 99 },
          targets: refl ? [{ format: HDR }, { format: 'rg16float', writeMask: 0 }] : [{ format: HDR }, { format: 'rg16float' }],
        },
        primitive: { cullMode: cull },
        depthStencil: { format: D, depthWriteEnabled: refl, depthCompare: refl ? 'greater' : 'equal' },
      });
    const sp = (refl: boolean) =>
      d.createRenderPipelineAsync({
        layout: lay(this.L.scene),
        vertex: { module: scene, entryPoint: 'vsSky' },
        fragment: {
          module: scene,
          entryPoint: 'fsSky',
          constants: { REFL: refl ? 1 : 0 },
          targets: [{ format: HDR }, { format: 'rg16float', writeMask: refl ? 0 : 15 }],
        },
        depthStencil: { format: D, depthWriteEnabled: false, depthCompare: 'equal' },
      });
    const later = (name: string, how: GPURenderPipelineDescriptor) =>
      step(d.createRenderPipelineAsync(how)).then(p => {
        this.P[name] = p;
      });
    // The programs first, and all at once: the browser prepares several at a time while the pictures below are painted.
    const programs = Promise.all([
      Promise.all(
        [
          dp('', false),
          dp('Mask', false),
          dp('', true),
          dp('Mask', true),
          mp('back', false),
          mp('none', false),
          sp(false),
          sp(true),
          mp('back', false, 'Car'),
          mp('none', false, 'Car'),
          mp('back', false, 'Carved'),
          dp('Twig', false),
          dp('Twig', true),
          dp('Half', true),
        ].map(step),
      ).then(l => {
        [
          this.P.pre,
          this.P.preM,
          this.P.sh,
          this.P.shM,
          this.P.main,
          this.P.mainM,
          this.P.sky,
          this.P.skyR,
          this.P.mainCar,
          this.P.mainMCar,
          this.P.mainCarved,
          this.P.preT,
          this.P.shT,
          this.P.shH,
        ] = l;
      }),
      step(
        d.createRenderPipelineAsync({
          layout: lay(this.L.depth),
          vertex: {
            module: scene,
            entryPoint: 'vsBox',
            buffers: [{ arrayStride: 24, stepMode: 'instance', attributes: [attr(0, 0, 'float32x3'), attr(1, 12, 'float32x3')] }],
          },
          primitive: { topology: 'triangle-strip' },
          depthStencil: { format: D, depthWriteEnabled: false, depthCompare: 'greater-equal' },
        }),
      ).then(p => {
        this.P.box = p;
      }),
      later('skygen', { layout: 'auto', vertex: { module: skyM, entryPoint: 'vs' }, fragment: { module: skyM, entryPoint: 'fs', targets: [{ format: HDR }] } }),
      ...['fs', 'soft'].map(k =>
        later('bounce' + k, {
          layout: 'auto',
          vertex: { module: bounceM, entryPoint: 'vs' },
          fragment: { module: bounceM, entryPoint: k, targets: [{ format: HDR }] },
        }),
      ),
      ...['Drop', 'Splash'].map(k =>
        later('rain' + k, {
          layout: d.createPipelineLayout({ bindGroupLayouts: [this.L.rain] }),
          vertex: { module: rainM, entryPoint: 'vs' + k },
          fragment: {
            module: rainM,
            entryPoint: 'fs' + k,
            targets: [
              { format: this.fmt, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } },
            ],
          },
          primitive: { topology: 'triangle-strip' },
        }),
      ),
      ...(
        [
          ['down', HDR],
          ['zdown', 'r32float'],
          ['ssao', 'r8unorm', this.L.raw],
          ['blur', 'r8unorm'],
          ['taa', HDR],
          ['grow', HDR],
          ['final_', this.fmt],
        ] as [string, GPUTextureFormat, GPUBindGroupLayout?][]
      ).map(([k, f, l]) => later(k + f, this.post(k, f, l))),
      later('upAdd', this.post('up', HDR, this.L.post, { color: { srcFactor: 'constant', dstFactor: 'one-minus-constant' }, alpha: {} })),
    ]);
    programs.catch(() => {}); // reported below
    this.mirrors = async () => {
      const [refl, reflM, reflCar, reflMCar, reflCarved] = await Promise.all([
        mp('front', true),
        mp('none', true),
        mp('front', true, 'Car'),
        mp('none', true, 'Car'),
        mp('front', true, 'Carved'),
        this.people.mirror(),
      ]);
      Object.assign(this.P, { refl, reflM, reflCar, reflMCar, reflCarved });
      this.mirrorOld = true;
    };
    for (const m of [this.postMod, scene, skyM, texM, bounceM, rainM])
      for (const g of (await step(m.getCompilationInfo())).messages)
        if (g.type === 'error') throw new Error(`Shader line ${g.lineNum}:${g.linePos} ${g.message}`);
    this.T.dummyD = this.tex(1, 1, D);
    this.T.dummy = this.tex(1, 1, 'rgba8unorm', 1, 1, 0x16);
    d.queue.writeTexture({ texture: this.T.dummy }, new Uint8Array([255, 255, 255, 255]), {}, [1, 1]);
    // procedural surface textures
    this.T.A = this.tex(1024, 1024, 'rgba8unorm', 11, 12);
    this.T.B = this.tex(1024, 1024, 'rgba8unorm', 11, 12);
    {
      const p = d.createRenderPipeline({
        layout: 'auto',
        vertex: { module: texM, entryPoint: 'vs' },
        fragment: { module: texM, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }, { format: 'rgba8unorm' }] },
      });
      this.paint = (l, size, to) => {
        const b = d.createBuffer({ size: 16, usage: 72 }),
          a = new ArrayBuffer(16);
        new Uint32Array(a)[0] = l;
        new Float32Array(a)[1] = 1 / size;
        d.queue.writeBuffer(b, 0, a);
        const e = d.createCommandEncoder();
        this.quad(e, p, d.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: b } }] }), to);
        d.queue.submit([e.finish()]);
      };
      for (let l = 0; l < 12; l++)
        this.paint(
          l,
          1024,
          [this.T.A, this.T.B].map(t => t.createView({ dimension: '2d', baseArrayLayer: l, arrayLayerCount: 1, mipLevelCount: 1 })),
        );
      this.mips(this.T.A, 12);
      this.mips(this.T.B, 12);
    }
    this.T.sign = this.tex(2048, TALL, 'rgba8unorm', 9, 1, 0x16);
    d.queue.copyExternalImageToTexture({ source: paintSigns() }, { texture: this.T.sign }, [2048, TALL]);
    this.mips(this.T.sign);
    const ads = new Worker(new URL('./sign-worker.ts', import.meta.url), { type: 'module' });
    ads.onmessage = e => {
      if (!e.data) {
        this.mips(this.T.sign);
        ads.terminate();
        return;
      }
      const [x, y, w, h, b] = e.data;
      d.queue.writeTexture({ texture: this.T.sign, origin: [x, y] }, b, { bytesPerRow: w * 4 }, [w, h]);
    };
    ads.onerror = e => console.warn('advertisements on trams: ' + e.message); // trams have plain sides until these are painted
    this.twigs();
    this.T.sky = this.tex(2048, 1024, HDR, 10);
    this.T.shadow = this.tex(SH, SH, D, 1, 3);
    this.G.depth = d.createBindGroup({
      layout: this.L.depth,
      entries: [
        { binding: 0, resource: { buffer: this.ub } },
        { binding: 1, resource: this.S.r },
        { binding: 14, resource: this.T.twig.createView() },
      ],
    });
    this.T.field = this.tex(FIELD, FIELD, 'rgba8snorm', 1, 1, 6);
    this.T.land = this.tex(LAND, LAND, 'rg8unorm', 1, 1, 6);
    this.T.dense = this.tex(FIELD / 4, FIELD / 4, 'r8unorm', 1, 1, 6); // all are filled tile by tile
    this.people = new PeopleDraw(d, scene, this.L.scene, this.L.depth, buffers, this.vb);
    this.grass = new GrassDraw(d, scene, this.L.scene, this.L.depth, this.vb, this.T.field, this.T.land, this.S.r);
    await Promise.all([programs, ...[this.people.init(), this.grass.init()].map(step)]);
  }
  /** the rest, once prepare() is done and the city is there */
  init(W: World) {
    const d = this.d,
      H = W.head,
      u8 = (o: number, n: number) => new Uint8Array(W.buf, W.base + o, n);
    this.W = this.grass.W = W;
    {
      const w = H.signs?.w ?? 8,
        h = H.signs?.h ?? 8;
      this.T.city = this.tex(w, h, 'rgba8unorm', H.signs ? 6 : 1, 1, 0x16);
      this.store = new SignStore(w, h);
      this.store.take(8, 8);
    } // street plates, house numbers, businesses, posters: painted tile by tile. The first corner stays dark, for signs without a place
    const gridB = (this.gridB = d.createBuffer({ size: 36 * 1024 * 16, usage: 136 })),
      lightB = (this.lightB = d.createBuffer({ size: 36 * Math.max(1, H.max.lights) * 16, usage: 136 })); // up to 8 strongest lamps per 8 m cell
    const cfg: Record<string, Partial<Kind>> = {
      ...Object.fromEntries(Array.from({ length: 8 }, (_, k) => ['signal' + k, { max: 260 }])),
      planter: { max: 160 },
      sgNoEntry: { max: 200 },
      sgNoStop: { max: 200 },
      sgOneway: { max: 200 },
      sgCross: { max: 200 },
      sgBus: { max: 200 },
      shop: { far: 90 },
      door: { max: 260 },
      lampMast: { max: 500 },
      lampHeritage: { max: 260 },
      bench: { max: 110, shadow: false },
      rail: { max: 260 },
      monument: { far: 45, mid: 190 },
      apsara: { far: 75 },
    };
    this.setup(W, cfg, u8);
    this.G.view = d.createBindGroup({
      layout: this.L.view,
      entries: [
        { binding: 0, resource: { buffer: this.vb, size: 64 } },
        { binding: 1, resource: { buffer: this.placed } },
      ],
    });
    this.sceneBG = (ao, refl, gi) =>
      d.createBindGroup({
        layout: this.L.scene,
        entries: [
          { binding: 0, resource: { buffer: this.ub } },
          { binding: 1, resource: this.S.r },
          { binding: 2, resource: this.S.c },
          { binding: 3, resource: this.S.s },
          ...[this.T.shadow.createView(), this.T.A.createView(), this.T.B.createView(), this.T.sky.createView(), this.T.field.createView(), ao, refl].map(
            (resource, k) => ({ binding: 4 + k, resource }),
          ),
          { binding: 11, resource: { buffer: gridB } },
          { binding: 12, resource: { buffer: lightB } },
          { binding: 13, resource: this.T.dense.createView() },
          { binding: 14, resource: this.T.twig.createView() },
          { binding: 15, resource: this.T.sign.createView() },
          { binding: 16, resource: gi },
          { binding: 17, resource: this.T.city.createView() },
          ...this.people.blood,
          { binding: 20, resource: this.T.land.createView() },
        ],
      });
    this.T.black = this.tex(1, 1, 'rgba8unorm', 1, 1, 6);
    this.G.refl = this.sceneBG(this.T.dummy.createView(), this.T.dummy.createView(), this.T.black.createView());
    this.mon = H.monument;
    this.fu.set([...H.origin, ...H.size], this.O.world);
  }
  /** Prepares what draws the city in puddles and water. It can wait until the game runs; until then they stay dark, which looks more like wet asphalt than a reflection of the sky alone. */ mirrors!: () => Promise<void>;
  private paint!: (layer: number, size: number, to: GPUTextureView[]) => void;
  /** photos in place of the painted surfaces, once they are here; see materials.ts */
  async photos() {
    const t = await photos(this.d, this.paint, 12),
      old = [this.T.A, this.T.B],
      V = (k: string) => this.T[k].createView();
    this.T.A = t.A;
    this.T.B = t.B;
    this.G.refl = this.sceneBG(V('dummy'), V('dummy'), V('black'));
    if (this.G.main) this.G.main = this.sceneBG(V('ao'), V('refl'), V('gi'));
    this.mirrorOld = true;
    old.forEach(o => o.destroy());
  }
  private sceneBG!: (ao: GPUTextureView, refl: GPUTextureView, gi: GPUTextureView) => GPUBindGroup;
  private O = Object.fromEntries(
    ['cam', 'sun', 'sunCol', 'zenith', 'horizon', 'glow', 'par', 'res', 'world', 'car', 'carI', 'splits', 'out', 'traffic'].map((k, i) => [
      k,
      OWN * 16 + i * 4,
    ]),
  ) as Record<'cam' | 'sun' | 'sunCol' | 'zenith' | 'horizon' | 'glow' | 'par' | 'res' | 'world' | 'car' | 'carI' | 'splits' | 'out' | 'traffic', number>;
  /** Sorts a tree into solid wood, then the first spray of every crossed pair of twigs, then the second. The sprays are squares, of which the shader would test and drop every empty pixel, so they are cut to the outline of the twigs. */
  private treeLod(v: Uint8Array, idx: Uint32Array) {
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
      U = new Uint32Array(V.buffer);
    keep.forEach((o, k) => U.set(bytes.subarray(o * 8, o * 8 + 8), k * 8));
    const twigs: number[][] = [[], []];
    cards.forEach((c, n) => {
      const base = keep.length + n * K,
        P = (k: number, j: number) => from[(c + k) * 8 + j];
      OUTLINE.forEach(([x, y], k) => {
        const o = (base + k) * 8;
        U.set(bytes.subarray(c * 8, c * 8 + 8), o);
        for (let j = 0; j < 3; j++) V[o + j] = P(3, j) + (P(2, j) - P(3, j)) * x + (P(0, j) - P(3, j)) * y;
        V[o + 4] = x;
        V[o + 5] = y;
      });
      for (let k = 2; k < K; k++) twigs[n & 1].push(base, base + k - 1, base + k);
    });
    const i = new Uint32Array([...solid, ...twigs[0], ...twigs[1]]);
    return { v: V, i, wood: solid.length };
  }
  /** Puts all models into one buffer and makes room for the tiles. */
  private setup(W: World, cfg: Record<string, Partial<Kind>>, u8: (o: number, n: number) => Uint8Array) {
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
      const tree = k.startsWith('tree'),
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
      n = 36 * H.max.cells + H.max.rim + FARS;
    this.spots = new Float32Array(total * 6);
    this.placed = d.createBuffer({ size: total * INST, usage: 136 });
    d.queue.writeBuffer(this.placed, 0, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]));
    this.ask = {
      q: d.createQuerySet({ type: 'occlusion', count: n }),
      r: d.createBuffer({ size: n * 8, usage: 516 }),
      m: d.createBuffer({ size: n * 8, usage: 9 }),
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
  private asks = 0;
  /** where a tile, near or far, stands */
  private stand(at: number, x: number, z: number) {
    this.d.queue.writeBuffer(this.placed, at * INST, new Float32Array([1, 0, 0, x, 0, 1, 0, 0, 0, 0, 1, z, 0, 0, 0, 0]));
  }
  private bound({ a, b, mesh: t, id }: Cell) {
    const B = this.boxes,
      o = id * 6;
    for (let j = 0; j < 3; j++) {
      const m = j === 1 ? 1 : 5;
      /* a margin, because the answer comes a few frames late */ B[o + j] = Math.min(a[j], t ? t[2 + j] : 1e9) - m;
      B[o + 3 + j] = Math.max(b[j], t ? t[5 + j] : -1e9) + m;
    }
  }
  private refresh() {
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
  /** the signs of all loaded tiles, each design once, and their places in one picture */ private signs = new Map<string, { at: Spot; used: number }>();
  private store!: SignStore;
  /** Finds a place for each design of a tile, copies the new ones there and points the tile's corners at them. */
  private hang(u: Unpacked) {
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
  /** main pipelines come in versions built only for the materials a model uses */
  private pipe(m: { v: number; nv: number }, u8: (o: number, n: number) => Uint8Array) {
    const a = u8(m.v, m.nv * 32),
      s = new Set<number>();
    for (let i = 27; i < a.length; i += 32) s.add(a[i]);
    return s.has(13) || s.has(15) ? 'Car' : s.size === 1 && s.has(33) ? 'Carved' : '';
  }
  private lastEye?: V3;
  private water: number[][] = [];
  private mirrorOld = true;
  /** The mirror image must be fresh on wet roads, near water and in the dark, where the high exposure would show an old one. In daylight dry asphalt shows only a faint blur of it, so there every third frame is enough. */
  private mirrorDue(vp: M4, eye: V3) {
    if (this.mirrorOld || this.mood.wet > 0.1 || this.mood.exposure > 0.8 || this.frame < 3 || this.frame % 3 === 0) return true;
    const P = planes(vp),
      reach = 16 * Math.max(2, eye[1] - this.W.land(eye[0], eye[2], eye[1])); /* 32 m from the driving cameras; further off, it cannot be told apart */
    return this.water.some(
      b => Math.hypot(Math.max(b[0] - eye[0], 0, eye[0] - b[3]), Math.max(b[2] - eye[2], 0, eye[2] - b[5])) < reach && boxVisible(P, b, b.slice(3)),
    );
  }
  /** the plane of the mirror image: x y z of its normal, minus its distance from the origin */ private plane = [0, 1, 0, 0];
  /** Lays the mirror along the road in front of the camera. Where the ground differs from it, the shader shifts the image, see `mirrored` in scene.wgsl. */
  private level({ eye, at }: View) {
    const W = this.W,
      l = Math.hypot(at[0] - eye[0], at[2] - eye[2]),
      fx = l > 0.01 ? (at[0] - eye[0]) / l : 0,
      fz = l > 0.01 ? (at[2] - eye[2]) / l : 1,
      mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length,
      tilt = (v: number) => Math.max(-0.08, Math.min(0.08, v)),
      H: number[][] = [];
    let dry = true;
    for (const d of [4, 10, 20, 34])
      H.push(
        [-4, 0, 4].map(s => {
          const x = eye[0] + fx * d - fz * s,
            z = eye[2] + fz * d + fx * s;
          if (W.field(2, x, z, eye[1]) > -3 || !W.here(x, z)) dry = false;
          return W.land(x, z, eye[1]);
        }),
      );
    if (!dry) {
      const y = W.land(eye[0], eye[2], eye[1]),
        h = W.field(2, eye[0], eye[2], eye[1]) > -3 ? Math.max(y, ...H.flat().filter(v => v < eye[1] - 0.3)) : y;
      return [0, 1, 0, -Math.min(h + 0.015, eye[1] - 0.2)];
    } // the bed of the canal says nothing about its surface
    const a = tilt((mean([...H[2], ...H[3]]) - mean([...H[0], ...H[1]])) / 20),
      b = tilt((mean(H.map(q => q[2])) - mean(H.map(q => q[0]))) / 8),
      n = norm([-(a * fx - b * fz), 1, -(a * fz + b * fx)]),
      d = -(n[0] * (eye[0] + fx * 17) + n[1] * (mean(H.flat()) + 0.015) + n[2] * (eye[2] + fz * 17));
    return [...n, d - Math.min(0, n[0] * eye[0] + n[1] * eye[1] + n[2] * eye[2] + d - 0.2) * 1];
  }
  private twigs() {
    // fine winter branches, drawn once to a texture; the shader dithers its alpha and the temporal filter resolves it to thin twigs
    const N = 512,
      t = (this.T.twig = this.tex(N, N, 'rgba8unorm', 8, 1, 0x16));
    let seed = 3;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const c = new OffscreenCanvas(N, N),
      g = c.getContext('2d', { willReadFrequently: true })!;
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    const grow = (x: number, y: number, a: number, l: number, w: number, k: number) => {
      let px = x,
        py = y;
      for (let s = 0; s < 6; s++) {
        a += (r() - 0.5) * 0.3;
        const nx = px + (Math.cos(a) * l) / 6,
          ny = py + (Math.sin(a) * l) / 6;
        g.lineWidth = w * (1 - s / 8);
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(nx, ny);
        g.stroke();
        px = nx;
        py = ny;
        if (k) for (const q of [-1, 1]) if (r() < 0.85) grow(px, py, a + q * (0.45 + r() * 0.4), l * (0.36 + r() * 0.22), w * 0.58, k - 1);
      }
    };
    grow(N / 2, N, -Math.PI / 2, N * 0.72, 5.5, 3);
    let a = g.getImageData(0, 0, N, N).data,
      n = N;
    for (let m = 0; m < 8; m++) {
      this.d.queue.writeTexture({ texture: t, mipLevel: m }, new Uint8Array(a), { bytesPerRow: n * 4 }, [n, n]);
      const h = n / 2,
        b = new Uint8ClampedArray(h * h * 4);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < h; x++)
          for (let k = 0; k < 4; k++)
            b[(y * h + x) * 4 + k] =
              (a[(y * 2 * n + x * 2) * 4 + k] +
                a[(y * 2 * n + x * 2 + 1) * 4 + k] +
                a[((y * 2 + 1) * n + x * 2) * 4 + k] +
                a[((y * 2 + 1) * n + x * 2 + 1) * 4 + k]) /
              4;
      for (let i = 3; i < b.length; i += 4) b[i] = Math.min(255, b[i] * 1.06);
      a = b;
      n = h;
    }
  }
  /** `smooth` keeps the picture collected so far, for light that changes little by little; sunrise and sunset still start afresh, because shadows and bounced light switch on or off there */
  setMood(m: Mood, smooth = false) {
    const sunlit = (q?: Mood) => !!q && q.sunI > 0 && q.shadow > 0;
    if (!smooth || sunlit(this.mood) !== sunlit(m)) this.frame = 0;
    this.mood = m;
    this.skyDirty = true;
  }
  private resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2),
      cw = Math.max(1, Math.round(this.cv.clientWidth * dpr)),
      ch = Math.max(1, Math.round(this.cv.clientHeight * dpr));
    const w = Math.max(16, Math.round((cw * this.scale) / dpr) & ~1),
      h = Math.max(16, Math.round((ch * this.scale) / dpr) & ~1);
    const O = Math.max(this.scale, Math.min(this.out, dpr)),
      full = O <= this.scale * 1.02,
      ow = full ? w : Math.max(16, Math.round((cw * O) / dpr) & ~1),
      oh = full ? h : Math.max(16, Math.round((ch * O) / dpr) & ~1),
      again = ow !== this.ow || oh !== this.oh;
    if (w === this.w && h === this.h && !again) return;
    if (this.cv.width !== ow || this.cv.height !== oh) {
      this.cv.width = ow;
      this.cv.height = oh;
    }
    this.w = w;
    this.h = h;
    this.ow = ow;
    this.oh = oh;
    this.mirrorOld = true;
    if (again) this.frame = 0;
    for (const k of ['hdr', 'vel', 'depth', 'aoRaw', 'ao', 'refl', 'reflD', 'reflV', ...(again ? ['h0', 'h1'] : []), 'g0', 'g1', 'gi', 'z'])
      this.T[k]?.destroy();
    /* soft light needs no more points on a dense screen than on a normal one */ const dense = this.scale > 1.4,
      a = dense ? 3 : 2,
      b = dense ? 4 : 2,
      m = dense ? 3 : 2,
      z = dense ? 4 : 2;
    if (again) this.bloom.forEach(t => t.destroy());
    const T = this.T;
    T.hdr = this.tex(w, h, HDR);
    T.vel = this.tex(w, h, 'rg16float');
    T.depth = this.tex(w, h, D);
    T.z = this.tex(w / z, h / z, 'r32float');
    T.aoRaw = this.tex(w / a, h / a, 'r8unorm');
    T.ao = this.tex(w / a, h / a, 'r8unorm');
    T.refl = this.tex(w / m, h / m, HDR, 6);
    T.reflD = this.tex(w / m, h / m, D);
    T.reflV = this.tex(w / m, h / m, 'rg16float');
    if (again) {
      T.h0 = this.tex(ow, oh, HDR);
      T.h1 = this.tex(ow, oh, HDR);
    }
    for (const k of ['g0', 'g1', 'gi']) T[k] = this.tex(w / b, h / b, HDR);
    if (again) this.bloom = [1, 2, 3, 4, 5, 6].map(k => this.tex(ow >> k, oh >> k, HDR));
    const bg = (...a: Parameters<Renderer['pe']>) => this.d.createBindGroup({ layout: this.L.post, entries: this.pe(...a) }),
      V = (t: GPUTexture) => t.createView();
    this.G.main = this.sceneBG(V(T.ao), V(T.refl), V(T.gi));
    for (const k of [0, 1]) {
      const o = V(k ? T.g0 : T.g1),
        n = V(k ? T.g1 : T.g0);
      this.G['bo' + k] = this.d.createBindGroup({
        layout: this.P.bouncefs.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.ub } },
          { binding: 1, resource: T.shadow.createView() },
          { binding: 2, resource: V(T.depth) },
          { binding: 3, resource: o },
          { binding: 4, resource: this.S.c },
        ],
      });
      this.G['bs' + k] = this.d.createBindGroup({ layout: this.P.bouncesoft.getBindGroupLayout(0), entries: [{ binding: 3, resource: n }] });
    }
    this.G.zdown = bg(V(T.dummy), V(T.dummy), V(T.dummy), V(T.depth));
    this.G.ssao = this.d.createBindGroup({ layout: this.L.raw, entries: this.pe(V(T.z), V(T.dummy), V(T.dummy), V(T.depth)) });
    this.G.blur = bg(V(T.aoRaw));
    this.G.taa0 = bg(V(T.hdr), V(T.h1), V(T.vel), V(T.depth));
    this.G.taa1 = bg(V(T.hdr), V(T.h0), V(T.vel), V(T.depth));
    for (const k of [0, 1]) {
      this.G['b' + k] = bg(V(k ? T.h1 : T.h0));
      this.G['f' + k] = bg(V(k ? T.h1 : T.h0), V(this.bloom[0]), V(this.bloom[5]));
    }
    this.G.rain = this.d.createBindGroup({ layout: this.L.rain, entries: this.pe(V(T.dummy), V(T.dummy), V(this.bloom[5]), V(T.depth)) });
    for (let k = 0; k < 6; k++) this.G['bl' + k] = bg(V(this.bloom[k]));
  }
  /** Chooses the models one step has to draw, each with the detail its own distance asks for, and lines them up in one draw call per model and detail. */
  private choose(P: number[][], eye: V3, mode: 'pre' | 'refl' | 'shadow', slot: number, reach: number) {
    const [ex, , ez] = eye,
      refl = mode === 'refl',
      sh = mode === 'shadow',
      S = this.spots,
      off = this.kinds.map(k => this.skip.has(k.name) || (sh && !k.shadow) || (refl && (k.name === 'bench' || k.name === 'rail' || !!k.trim)));
    for (const k of this.kinds) k.got.fill(0);
    const [ax, ay, az, aw, bx, by, bz, bw, cx, cy, cz, cw, dx, dy, dz, dw] = P.flatMap(q => {
      const l = Math.hypot(q[0], q[1], q[2]);
      return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
    }); // the sides of the view
    for (const { a, b, runs, hidden } of this.cells) {
      if (!runs.length || (hidden && !sh)) continue;
      const near = Math.hypot(Math.max(a[0] - ex, 0, ex - b[0]), Math.max(a[2] - ez, 0, ez - b[2]));
      if (near > reach || !boxVisible(P, a, b)) continue;
      for (const [n, from, count] of runs) {
        const k = this.kinds[n],
          max = Math.min(k.max, reach);
        if (off[n] || near > max) continue;
        const last = k.lods.length - 1,
          max2 = max * max,
          far = refl ? -1 : sh ? (slot > 2 ? -1 : Math.min(25, k.far)) : k.far,
          mid = refl || sh ? -1 : k.mid,
          far2 = far < 0 ? -1 : far * far,
          mid2 = mid < 0 ? -1 : mid * mid;
        for (let i = from, e = from + count; i < e; i++) {
          const o = i * 6,
            X = S[o],
            Y = S[o + 1],
            Z = S[o + 2],
            r = -S[o + 3],
            x = ex - X,
            z = ez - Z,
            q = x * x + z * z;
          if (
            q > max2 ||
            (!sh && x * S[o + 4] + z * S[o + 5] < -0.6) ||
            ax * X + ay * Y + az * Z + aw < r ||
            bx * X + by * Y + bz * Z + bw < r ||
            cx * X + cy * Y + cz * Z + cw < r ||
            dx * X + dy * Y + dz * Z + dw < r
          )
            continue;
          const l = q <= far2 && !k.rough ? 0 : Math.min(last, q <= mid2 ? 1 : 2);
          k.pick[l][k.got[l]++] = i;
        }
      }
    }
    const out: Draw[] = [];
    for (const k of this.kinds)
      k.lods.forEach((l, j) => {
        const n = k.got[j];
        if (n) {
          out.push({ k, l, at: this.listN, n });
          this.list.set(k.pick[j].subarray(0, n), this.listN);
          this.listN += n;
        }
      });
    return out;
  }
  /** Puts model n of a loaded tile somewhere else: three rows of its matrix, and the ball around it. */
  /** street lamps that were knocked over, x and z of their light: they stay dark, also in the tiles around and when a tile comes back */ private snuffed: number[][] =
    [];
  private lit = new Map<string, { at: number; L: Float32Array<ArrayBuffer> }>();
  unlight(x: number, z: number) {
    this.snuffed.push([x, z]);
    for (const { at, L } of this.lit.values()) if (this.douse(L)) this.d.queue.writeBuffer(this.lightB, at, L);
  }
  private douse(L: Float32Array) {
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
  private boxes = new Float32Array(0);
  /** Asks which squares are hidden behind what the depth step drew. Squares close by or out of view always count as seen. */
  private askHidden(e: GPUCommandEncoder, vp: M4, eye: V3) {
    const A = this.ask,
      B = this.boxes,
      P = planes(vp),
      asked: Cell[] = [];
    for (const c of this.cells) {
      const o = c.id * 6;
      if (Math.hypot(Math.max(B[o] - eye[0], 0, eye[0] - B[o + 3]), Math.max(B[o + 2] - eye[2], 0, eye[2] - B[o + 5])) < 4) continue;
      const s = B.subarray(o, o + 6);
      if (boxVisible(P, s as unknown as number[], s.subarray(3) as unknown as number[])) asked.push(c);
    }
    const r = e.beginRenderPass({
      colorAttachments: [],
      depthStencilAttachment: { view: this.T.depth.createView(), depthReadOnly: true },
      occlusionQuerySet: A.q,
      timestampWrites: this.time('hidden'),
    });
    r.setPipeline(this.P.box);
    r.setBindGroup(0, this.G.depth);
    r.setBindGroup(1, this.G.view, [0]);
    r.setVertexBuffer(0, A.box);
    for (const { id: k } of asked) {
      r.beginOcclusionQuery(k);
      r.draw(14, 1, 0, k);
      r.endOcclusionQuery();
    }
    r.end();
    e.resolveQuerySet(A.q, 0, this.asks, A.r, 0);
    e.copyBufferToBuffer(A.r, 0, A.m, 0, this.asks * 8);
    A.busy = true;
    const cut = A.cut;
    return () =>
      A.m.mapAsync(1).then(
        () => {
          const q = new Uint32Array(A.m.getMappedRange());
          if (cut === A.cut) {
            for (const c of this.cells) c.hidden = false;
            for (const c of asked) c.hidden = !q[c.id * 2] && !q[c.id * 2 + 1];
          }
          A.m.unmap();
          A.busy = false;
        },
        () => {},
      );
  }
  private bundle(r: GPURenderPassEncoder, vp: M4, eye: V3, mode: 'pre' | 'main' | 'refl' | 'shadow', slot: number, reach = 1e9) {
    const t0 = this.tris;
    const P = planes(vp),
      refl = mode === 'refl',
      sh = mode === 'shadow',
      [a, b] = mode === 'pre' ? ['pre', 'preM'] : mode === 'main' ? ['main', 'mainM'] : refl ? ['refl', 'reflM'] : ['sh', 'shM'];
    r.setBindGroup(0, mode === 'main' ? this.G.main : refl ? this.G.refl : this.G.depth);
    r.setBindGroup(1, this.G.view, [slot * 256]);
    if (this.skip.has(mode)) return;
    const near = (t: number[], o: number) => Math.hypot(Math.max(t[o] - eye[0], 0, eye[0] - t[o + 3]), Math.max(t[o + 2] - eye[2], 0, eye[2] - t[o + 5]));
    const vis = (t: number[]) => boxVisible(P, t.slice(2, 5), t.slice(5, 8));
    r.setPipeline(this.P[a]);
    r.setVertexBuffer(1, this.order);
    let on: GPUBuffer | undefined;
    for (const { mesh: t, hidden, part: p } of this.cells) {
      if (!t || (hidden && !sh) || near(t, 2) > reach || !vis(t)) continue;
      if (on !== p.v) {
        r.setVertexBuffer(0, (on = p.v));
        r.setIndexBuffer(p.i, 'uint32');
      }
      r.drawIndexed(t[1], 1, t[0], 0, p.at);
      this.draws++;
      this.tris += t[1] / 3;
    }
    const list = mode === 'main' ? this.seen : this.choose(P, eye, mode, slot, reach);
    if (mode === 'pre') this.seen = list;
    /* the colour step shows exactly what the depth step drew */ r.setVertexBuffer(0, this.models.v);
    r.setIndexBuffer(this.models.i, 'uint32');
    const colour = mode === 'main' || refl,
      half = sh && slot === 2;
    /* the sharpest shadow map, redrawn every frame */ for (const mask of [false, true]) {
      let on = '';
      const pipe = (name: string) => {
        if (name !== on) r.setPipeline(this.P[(on = name)]);
      };
      const draw = (l: Lod, count: number, at: number, from = 0, n = l.n) => {
        r.drawIndexed(n, count, l.i0 + from, l.v0, at);
        this.draws++;
        this.tris += (n / 3) * count;
      };
      for (const { k, l, at, n } of list)
        if (k.tree) {
          pipe(!mask ? a + (colour ? k.pipe : '') : colour ? b + k.pipe : a + (half ? 'H' : 'T'));
          if (mask) draw(l, n, at, l.wood, half && l === k.lods[0] ? (l.n - l.wood) / 2 : l.n - l.wood);
          else draw(l, n, at, 0, l.wood);
        } else if (k.mask === mask) {
          pipe((mask ? b : a) + (colour ? k.pipe : ''));
          draw(l, n, at);
        }
      if (mask)
        for (const k of this.kinds.slice(-2))
          if (!this.skip.has(k.name)) {
            pipe(b + (colour ? k.pipe : ''));
            draw(
              ((k.name === 'carBody' && this.others.e36?.open && this.kinds.find(q => q.name === 'tro_e36')) || k).lods[0],
              k.name === 'wheel' ? 4 : 1,
              k.name === 'wheel' ? 2 : 1,
            );
          }
      if (!mask)
        this.others.ids.forEach((id, j) => {
          const o = j * 8,
            A = this.others.at,
            x = A[o],
            y = A[o + 1],
            z = A[o + 2],
            r = Math.max(4, A[o + 5], A[o + 6]),
            far = Math.hypot(x - eye[0], z - eye[2]);
          if (far > Math.min(reach, 450) || !boxVisible(P, [x - r, y - 0.2, z - r], [x + r, y + (r > 4 ? 6 : 3), z + r])) return;
          let next = 7 + this.others.first[j];
          for (const [part, count] of this.others.parts[j]) {
            const n = part + id,
              first = next;
            next += count;
            const k = this.kinds.find(q => q.name === n);
            if (!k || this.skip.has('traffic')) continue;
            pipe(a + (colour ? k.pipe : ''));
            draw(k.lods[0], count, first);
          }
        });
    }
    if (!this.skip.has('people')) {
      this.people.draw(r, P, eye, mode, slot, reach, n => {
        this.draws++;
        this.tris += n;
      });
      r.setBindGroup(1, this.G.view, [slot * 256]); /* the sky follows */
    }
    if (!refl && !sh && !this.skip.has('grass')) {
      this.grass.draw(r, P, eye, mode === 'main', n => {
        this.draws++;
        this.tris += n;
      });
      r.setBindGroup(1, this.G.view, [slot * 256]);
    }
    this.count[mode + (sh ? slot - 2 : '')] = this.tris - t0;
  }
  private grass!: GrassDraw;
  private showAll() {
    this.ask.cut++;
    for (const c of this.cells) c.hidden = false;
  }
  private others: TrafficView = { ids: [], first: [], parts: [], owner: [], lit: [], paint: [], mats: [], hurt: [], lamps: [], at: [], e36: null, lights: [] };
  /** speed of the camera, for the slant of the rain */ private drift: V3 = [0, 0, 0];
  private seenAt = 0;
  render(v: View, car: CarState, others = this.others) {
    this.others = others;
    const mats = [...car.mats, car.mats[0] /* a spare place */, ...others.mats];
    if (this.lastEye && Math.hypot(v.eye[0] - this.lastEye[0], v.eye[2] - this.lastEye[2]) > 5) {
      this.frame = 0;
      this.showAll();
      this.lastEye = v.eye;
    }
    {
      const dt = car.time - this.seenAt,
        p = this.lastEye ?? v.eye;
      if (dt > 0) this.drift = this.drift.map((q, k) => q + ((v.eye[k] - p[k]) / Math.max(dt, 0.004) - q) * Math.min(1, dt * 12)) as V3;
      this.seenAt = car.time;
    }
    this.lastEye = v.eye; // a camera cut: drop the history
    this.resize();
    const d = this.d,
      M = this.mood,
      f = this.fu,
      O = this.O,
      w = this.w,
      h = this.h;
    this.tris = this.draws = 0;
    this.listN = MODELS;
    const view = lookAt(v.eye, v.at),
      proj = persp(v.fov, w / h, 0.12),
      vpNJ = mul(proj, view);
    const hal = (i: number, b: number) => {
        let r = 0,
          q = 1;
        while (i) {
          q /= b;
          r += q * (i % b);
          i = (i / b) | 0;
        }
        return r;
      },
      j = (this.frame % (this.ow > this.w ? 32 : 16)) + 1,
      pj = new Float32Array(proj);
    pj[8] = (-(hal(j, 2) - 0.5) * 2) / w;
    pj[9] = (-(hal(j, 3) - 0.5) * 2) / h;
    const vp = mul(pj, view),
      sd = norm(M.sun),
      top: V3 = M.sunI > 0 ? sd : norm([0.05, 1, 0.03]); /* without sun the maps look at the sky overhead */
    const mirror = this.mirrorDue(vpNJ, v.eye);
    if (mirror) this.plane = this.level(v);
    const [nx, ny, nz, nd] = this.plane,
      mir = new Float32Array([
        1 - 2 * nx * nx,
        -2 * nx * ny,
        -2 * nx * nz,
        0,
        -2 * nx * ny,
        1 - 2 * ny * ny,
        -2 * ny * nz,
        0,
        -2 * nx * nz,
        -2 * ny * nz,
        1 - 2 * nz * nz,
        0,
        -2 * nd * nx,
        -2 * nd * ny,
        -2 * nd * nz,
        1,
      ]),
      rvp = mul(vpNJ, mir),
      floor = this.W.land(v.eye[0], v.eye[2]);
    const fwd = norm([v.at[0] - v.eye[0], v.at[1] - v.eye[1], v.at[2] - v.eye[2]]),
      every = [1, 3, 15] /* with the mirror on frames 0, 3, 6…, no two of the slow steps share a frame */,
      due = every.map((n, k) => M.shadow > 0 && (this.frame < 3 || this.frame % n === k % n)),
      sv: M4[] = [15, 62, 230].map((r, k) => {
        if (!due[k] && this.sv[k]) return this.sv[k];
        const o = r * [0.75, 0.45, 0][k],
          c: V3 = [v.eye[0] + fwd[0] * o, floor, v.eye[2] + fwd[2] * o],
          vw = lookAt([c[0] + top[0] * 500, c[1] + top[1] * 500, c[2] + top[2] * 500], c),
          p = ortho(r, 1, 1000),
          m = mul(p, vw),
          tx = (m[12] * SH) / 2,
          ty = (m[13] * SH) / 2;
        m[12] += ((Math.round(tx) - tx) * 2) / SH;
        m[13] += ((Math.round(ty) - ty) * 2) / SH;
        return m;
      });
    this.sv = sv;
    f.set(vp, 0);
    f.set(invert(vp), 16);
    f.set(vpNJ, 32);
    f.set(this.prevVP ?? vpNJ, 48);
    sv.forEach((m, k) => f.set(m, 64 + k * 16));
    mats.forEach((m, k) => {
      const q = this.prevDyn[k];
      f.set(q && Math.hypot(q[12] - m[12], q[14] - m[14]) < 5 ? q : m, 112 + k * 16);
    });
    f.fill(0, O.traffic, O.traffic + NEAR * 8);
    others.lit
      .map(j => ({ o: j * 8, d: Math.hypot(others.at[j * 8] - v.eye[0], others.at[j * 8 + 2] - v.eye[2]) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, NEAR)
      .forEach(({ o }, j) => f.set(others.at.slice(o, o + 8), O.traffic + j * 8));
    f.set(others.lights, O.traffic + NEAR * 8);
    f.set(this.plane, O.traffic + NEAR * 8 + 8);
    f.set(
      [M.rain, 1.1, -0.6, STREAK, ...this.drift, 0, ...car.focus, +others.at.some((s, k) => k % 8 === 7 && s >= 4), +car.own, M.sunI > 0 ? 0 : M.dome, 0, 0],
      O.traffic + NEAR * 8 + 12,
    );
    f.set([...v.eye, car.time], O.cam);
    f.set([...sd, M.sunI], O.sun);
    f.set([...M.sunCol, M.shadow], O.sunCol);
    f.set([...M.zenith, M.cloud], O.zenith);
    f.set([...M.horizon, M.haze], O.horizon);
    f.set([...M.glow, M.stars], O.glow);
    f.set([M.wet, M.lamps, M.lit, M.exposure], O.par);
    f.set([w, h, 1 / w, 1 / h], O.res);
    f.set([...car.pos, car.yaw], O.car);
    f.set([car.lights, car.brake, car.reverse, this.frame], O.carI);
    f.set([...this.mon, M.contrast ?? 1, M.colour ?? 1.28], O.splits);
    f.set([this.ow, this.oh, hal(j, 2) - 0.5, 0.5 - hal(j, 3)], O.out);
    d.queue.writeBuffer(this.ub, 0, f);
    const vb = new Float32Array(64 * 6);
    [vp, rvp, ...sv].forEach((m, k) => vb.set(m, k * 64));
    d.queue.writeBuffer(this.vb, 0, vb);
    const di = new Float32Array(16 * (DYN - 1)),
      du = new Uint8Array(di.buffer);
    mats.forEach((m, k) => {
      di.set([m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14]], k * 16);
      du.fill(255, k * 64 + 48, k * 64 + 52);
      {
        const c = k < 6 ? null : others.paint[k - 6];
        if (c) du.set(c, k * 64 + 48);
      }
      di[k * 16 + 13] = k < 6 ? 0 : others.lamps[others.owner[k - 6]];
      di[k * 16 + 14] = k + 1;
      di[k * 16 + 15] = k < 6 ? 0 : -(others.hurt[k - 6] ?? 0);
    });
    d.queue.writeBuffer(this.placed, INST, di);
    const e = d.createCommandEncoder(),
      V = (t: GPUTexture, m = 0) => t.createView({ baseMipLevel: m, mipLevelCount: 1 }),
      ts = this.ts && !this.ts.busy ? this.ts : undefined;
    if (this.skyDirty) {
      this.quad(
        e,
        this.P.skygen,
        d.createBindGroup({ layout: this.P.skygen.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: this.ub } }] }),
        [V(this.T.sky)],
      );
      this.mips(this.T.sky, 1, e);
      this.skyDirty = false;
    }
    this.names = [];
    this.tq = ts?.q;
    if (M.shadow > 0)
      for (let k = 0; k < 3; k++) {
        if (!due[k]) continue;
        /* sun and city are static, so wide cascades refresh rarely */ const r = e.beginRenderPass({
          colorAttachments: [],
          depthStencilAttachment: {
            view: this.T.shadow.createView({ dimension: '2d', baseArrayLayer: k, arrayLayerCount: 1 }),
            depthClearValue: 1,
            depthLoadOp: 'clear',
            depthStoreOp: 'store',
          },
          timestampWrites: this.time('shadow' + k),
        });
        this.bundle(r, sv[k], v.eye, 'shadow', 2 + k, [70, 130, 320][k]);
        r.end();
      }
    {
      const r = e.beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: { view: V(this.T.depth), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' },
        timestampWrites: this.time('depth'),
      });
      this.bundle(r, vp, v.eye, 'pre', 0);
      r.end();
    }
    if (this.skip.has('hidden')) this.showAll();
    const answer = this.ask.busy || this.skip.has('hidden') ? undefined : this.askHidden(e, vp, v.eye);
    this.quad(e, this.fsq('zdown', 'r32float'), this.G.zdown, [V(this.T.z)]);
    this.quad(e, this.fsq('ssao', 'r8unorm', this.L.raw), this.G.ssao, [V(this.T.aoRaw)], 'ao');
    this.quad(e, this.fsq('blur', 'r8unorm'), this.G.blur, [V(this.T.ao)], 'aoBlur');
    if ((M.sunI > 0 || M.dome > 0) && M.shadow > 0) {
      const k = this.flip;
      this.quad(e, this.P.bouncefs, this.G['bo' + k], [V(k ? this.T.g1 : this.T.g0)], 'bounce');
      this.quad(e, this.P.bouncesoft, this.G['bs' + k], [V(this.T.gi)], 'bounceSoft');
    } else if (!this.frame) e.beginRenderPass({ colorAttachments: [{ view: V(this.T.gi), loadOp: 'clear', storeOp: 'store' }] }).end();
    if (mirror) {
      this.mirrorOld = false;
      const r = e.beginRenderPass({
        colorAttachments: [
          { view: V(this.T.refl), loadOp: 'clear', storeOp: 'store' },
          { view: V(this.T.reflV), loadOp: 'clear', storeOp: 'discard' },
        ],
        depthStencilAttachment: { view: V(this.T.reflD), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' },
        timestampWrites: this.time('mirror'),
      });
      if (this.P.refl) {
        this.bundle(r, rvp, v.eye, 'refl', 1, 260);
        r.setPipeline(this.P.skyR);
        r.draw(3);
      }
      r.end();
      this.mips(this.T.refl, 1, e);
    }
    {
      const r = e.beginRenderPass({
        colorAttachments: [
          { view: V(this.T.hdr), loadOp: 'clear', storeOp: 'store' },
          { view: V(this.T.vel), loadOp: 'clear', storeOp: 'store' },
        ],
        depthStencilAttachment: { view: V(this.T.depth), depthReadOnly: true },
        timestampWrites: this.time('main'),
      });
      this.bundle(r, vp, v.eye, 'main', 0);
      r.setPipeline(this.P.sky);
      r.draw(3);
      r.end();
    }
    const n = this.flip;
    this.quad(e, this.fsq(this.ow > this.w ? 'grow' : 'taa', HDR), n ? this.G.taa1 : this.G.taa0, [V(n ? this.T.h1 : this.T.h0)], 'taa');
    this.flip ^= 1;
    this.quad(e, this.fsq('down', HDR), this.G['b' + n], [V(this.bloom[0])], 'bloom');
    for (let k = 1; k < 6; k++) this.quad(e, this.fsq('down', HDR), this.G['bl' + (k - 1)], [V(this.bloom[k])]);
    for (let k = 5; k > 0; k--) {
      const r = e.beginRenderPass({ colorAttachments: [{ view: V(this.bloom[k - 1]), loadOp: 'load', storeOp: 'store' }] });
      r.setPipeline(this.P.upAdd);
      r.setBlendConstant([0.6, 0.6, 0.6, 1]);
      r.setBindGroup(0, this.G['bl' + k]);
      r.draw(3);
      r.end();
    }
    this.quad(
      e,
      this.fsq('final_', this.fmt),
      this.G['f' + n],
      [this.ctx.getCurrentTexture().createView()],
      'final',
      M.rain > 0 && !this.skip.has('rain')
        ? r => {
            r.setBindGroup(0, this.G.rain);
            r.setPipeline(this.P.rainDrop);
            r.draw(4, Math.ceil(DROPS * M.rain));
            r.setPipeline(this.P.rainSplash);
            r.draw(4, Math.ceil(SPLASHES * M.rain));
          }
        : undefined,
    );
    this.tq = undefined;
    if (ts) {
      e.resolveQuerySet(ts.q, 0, this.names.length * 2, ts.r, 0);
      e.copyBufferToBuffer(ts.r, 0, ts.m, 0, 512);
    }
    d.queue.writeBuffer(this.order, 0, this.list, 0, this.listN);
    d.queue.submit([e.finish()]);
    answer?.();
    if (ts) {
      ts.busy = true;
      const names = this.names;
      ts.m.mapAsync(1).then(
        () => {
          const q = new BigInt64Array(ts.m.getMappedRange());
          let a = q[0],
            b = q[1];
          names.forEach((n, k) => {
            const ms = Number(q[k * 2 + 1] - q[k * 2]) / 1e6;
            if (q[k * 2] < a) a = q[k * 2];
            if (q[k * 2 + 1] > b) b = q[k * 2 + 1];
            if (ms >= 0 && ms < 500) this.prof[n] = n in this.prof ? this.prof[n] * 0.9 + ms * 0.1 : ms;
          });
          const ms = Number(b - a) / 1e6;
          if (ms > 0 && ms < 500) this.gpuMs = this.gpuMs ? this.gpuMs * 0.9 + ms * 0.1 : ms;
          ts.m.unmap();
          ts.busy = false;
        },
        () => {},
      );
    }
    this.prevVP = vpNJ;
    this.prevDyn = mats;
    this.frame++;
  }
}
