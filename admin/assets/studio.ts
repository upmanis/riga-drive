// Draws one asset at a time with the programs of the game: the same shaders, paint, signs and light, but on an empty floor and without a city.
import common from '../../src/common.wgsl?raw';
import floorSrc from './floor.wgsl?raw';
import { NOBODY, PLACES, POSE } from '../../src/birds';
import { BloodMap } from '../../src/blood';
import { BONES, bones } from '../../src/body';
import { Person } from '../../src/crowd';
import { axes } from '../../src/cycle/cycle';
import { carry } from '../../src/cycle/rider';
import { daylight } from '../../src/daytime';
import { invert, lookAt, mul, norm, ortho, persp, planes, type M4, type V3 } from '../../src/math';
import { FOLK, LOOK, STAINS, type PeopleView } from '../../src/people';
import { RenderModels } from '../../src/render/models';
import { D, HDR, NEAR, OWN, SH, undo } from '../../src/render/types';
import { inWeather } from '../../src/weather';
import { FIELD, LAND } from '../../src/world';
import type { Library } from './library';
import { stand, type Part, type Scene } from './scene';

interface Model {
  v: GPUBuffer;
  i: GPUBuffer;
  n: number;
  /** a tree: how many of its indices are solid wood */ wood: number;
  tree: boolean;
  /** the wheel arches of the E36 and clear windows are cut out while drawing */ mask: boolean;
  pipeline: string;
  box: [V3, V3];
}
export interface Look3 {
  /** radians from the front, to its left */ turn: number;
  /** radians above the floor */ tilt: number;
  /** 1 = all of it fits */ zoom: number;
}
export type Light = 'day' | 'night';

const ROWS = 64 /* parts of one asset at most */,
  FOV = 0.42,
  /** where the sun stands: over the shoulder of whoever looks */ BESIDE = 0.75,
  /** pictures collected into one, while it turns and at rest */ QUICK = 5,
  FINE = 32,
  HOURS: Record<Light, number> = { day: 12, night: 22.5 },
  /** colour of floor and backdrop */ BACKDROP: Record<Light, V3> = { day: [1.05, 1.09, 1.14], night: [0.016, 0.017, 0.02] },
  /** brighter than a night in the game, where street lamps help */ BRIGHTER: Record<Light, number> = { day: 1, night: 2.6 },
  /** from these distances people and birds are drawn with each level of detail */ FROM = [5, 20, 60];
/** numbers in Frame, in rows of four after the matrices, see common.wgsl */
const AT = Object.fromEntries(
  ['cam', 'sun', 'sunCol', 'zenith', 'horizon', 'glow', 'par', 'res', 'world', 'car', 'carI', 'splits', 'out'].map((k, i) => [k, OWN * 16 + i * 4]),
);
const AFTER = OWN * 16 + 13 * 4 + NEAR * 8 + 8; /* behind the other cars and the traffic lights: mirror, rain, drift, focus, own */

const halton = (i: number, b: number) => {
  let r = 0;
  for (let q = 1 / b; i > 0; q /= b) {
    r += q * (i % b);
    i = Math.floor(i / b);
  }
  return r;
};
const around = (a: number): M4 => new Float32Array([Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1]);
const moved = (x: number, y: number, z: number): M4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);

/** the maps of the city, see programs.ts: format and size */
const MAPS: Partial<Record<GPUTextureFormat, number>> = { rgba8snorm: FIELD, rg8unorm: LAND, r8unorm: FIELD / 4 };

export class Studio extends RenderModels {
  private made = new Map<string, Promise<Model>>();
  private light: Light = 'day';
  private small: Record<string, GPURenderPipeline> = {};
  private own: Record<string, GPUBindGroup> = {};
  private rows!: GPUBuffer;
  private flock = { n: 0, kind: new Uint8Array(PLACES).fill(NOBODY), pose: new Float32Array(PLACES * POSE), prev: new Float32Array(PLACES * POSE) };
  private folk: PeopleView = {
    n: 0,
    at: new Float32Array(FOLK * 4),
    variant: new Uint8Array(FOLK),
    bones: new Float32Array(FOLK * BONES * 12),
    prev: new Float32Array(FOLK * BONES * 12),
    looks: new Float32Array(FOLK * LOOK),
    drops: new Float32Array(8),
    dropN: 0,
    stains: new Float32Array(STAINS),
    blood: new BloodMap(),
  };

  static async open(library: Library, progress: (f: number) => void): Promise<Studio> {
    const ad = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
    if (!ad) throw new Error('This browser has no WebGPU, which the models need. Current versions of Chrome, Edge and Safari have it');
    const d = await ad.requestDevice();
    let said = 0;
    d.onuncapturederror = e => {
      if (said++ < 5) console.error('GPU:', e.error.message);
    };
    const s = new Studio(d, library);
    s.people.folder = '/assets/people/';
    await s.prepare(progress);
    s.furnish();
    return s;
  }
  readonly format: GPUTextureFormat;
  /** the graphics card is gone, for example after the computer slept */ readonly gone: Promise<unknown>;
  private constructor(
    readonly device: GPUDevice,
    private library: Library,
  ) {
    const format = navigator.gpu.getPreferredCanvasFormat();
    // every card has a canvas of its own, so the one of the game is never used
    super(device, null as unknown as GPUCanvasContext, null as unknown as HTMLCanvasElement, format);
    this.format = format;
    this.gone = device.lost;
  }
  /** Without a city its maps are a single point. */
  protected override tex(w: number, h: number, format: GPUTextureFormat, mips = 1, layers = 1, usage = 0x14) {
    // the size alone does not tell: a picture can be as wide as a map, but only maps are filled from outside (usage 6) in these formats
    const map = usage === 6 && MAPS[format] === w;
    return super.tex(map ? 1 : w, map ? 1 : h, format, mips, layers, usage);
  }
  setLight(l: Light) {
    this.light = l;
    this.skyDirty = true;
  }

  // ---------- what every picture needs ----------
  private furnish() {
    const d = this.d,
      T = this.T;
    d.queue.writeTexture({ texture: T.land }, new Uint8Array([8, 8]), {}, [1, 1]); // the ground is at 0, see land() in light.wgsl
    d.queue.writeTexture({ texture: T.dense }, new Uint8Array([40]), {}, [1, 1]); // an open place
    T.black = this.tex(1, 1, 'rgba8unorm', 1, 1, 6);
    T.city = this.tex(8, 8, 'rgba8unorm', 1, 1, 6);
    const e = d.createCommandEncoder();
    for (let k = 0; k < 3; k++) this.shade(e, k).end(); // two of the three maps of the sun stay empty
    d.queue.submit([e.finish()]);
    this.placed = d.createBuffer({ size: ROWS * 64, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    this.rows = this.buf(
      Uint32Array.from({ length: ROWS }, (_, k) => k),
      GPUBufferUsage.VERTEX,
    );
    this.gridB = d.createBuffer({ size: 256, usage: GPUBufferUsage.STORAGE });
    this.lightB = d.createBuffer({ size: 256, usage: GPUBufferUsage.STORAGE });
    this.G.view = d.createBindGroup({
      layout: this.L.view,
      entries: [
        { binding: 0, resource: { buffer: this.vb, size: 64 } },
        { binding: 1, resource: { buffer: this.placed } },
      ],
    });
    const module = d.createShaderModule({ code: common + floorSrc }),
      lay = (g: GPUBindGroupLayout) => d.createPipelineLayout({ bindGroupLayouts: [g, this.L.view] }),
      primitive: GPUPrimitiveState = { topology: 'triangle-strip' };
    this.small.floorDepth = d.createRenderPipeline({
      layout: lay(this.L.depth),
      vertex: { module, entryPoint: 'vsFloor' },
      primitive,
      depthStencil: { format: D, depthWriteEnabled: true, depthCompare: 'greater' },
    });
    this.small.floor = d.createRenderPipeline({
      layout: lay(this.L.scene),
      vertex: { module, entryPoint: 'vsFloor' },
      fragment: { module, entryPoint: 'fsFloor', targets: [{ format: HDR }, { format: 'rg16float', writeMask: 0 }] },
      primitive,
      depthStencil: { format: D, depthWriteEnabled: false, depthCompare: 'equal' },
    });
    const part: GPUBlendComponent = { srcFactor: 'constant', dstFactor: 'one-minus-constant' };
    for (const [entryPoint, blend] of [['collect', { color: part, alpha: part }], ['release']] as [string, GPUBlendState?][])
      this.small[entryPoint] = d.createRenderPipeline({
        layout: 'auto',
        vertex: { module, entryPoint: 'vsAll' },
        fragment: { module, entryPoint, targets: [{ format: HDR, blend }] },
      });
  }
  /** textures for pictures of this size; nearly all cards have the same */
  private size(w: number, h: number) {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    const T = this.T,
      V = (k: string) => T[k].createView();
    for (const k of ['hdr', 'vel', 'depth', 'z', 'aoRaw', 'ao', 'sum', 'whole']) T[k]?.destroy();
    for (const k of ['hdr', 'sum', 'whole']) T[k] = this.tex(w, h, HDR);
    T.vel = this.tex(w, h, 'rg16float');
    T.depth = this.tex(w, h, D);
    T.z = this.tex(w / 2, h / 2, 'r32float');
    for (const k of ['aoRaw', 'ao']) T[k] = this.tex(w / 2, h / 2, 'r8unorm');
    const post = (...a: Parameters<Studio['pe']>) => this.d.createBindGroup({ layout: this.L.post, entries: this.pe(...a) });
    const from = (p: string, t: string) =>
      this.d.createBindGroup({ layout: this.small[p].getBindGroupLayout(0), entries: [{ binding: 1, resource: V(t) }] });
    this.own = {
      zdown: post(V('dummy'), V('dummy'), V('dummy'), V('depth')),
      ssao: this.d.createBindGroup({ layout: this.L.raw, entries: this.pe(V('z'), V('dummy'), V('dummy'), V('depth')) }),
      blur: post(V('aoRaw')),
      collect: from('collect', 'hdr'),
      release: from('release', 'sum'),
      /* no glow round lamps: the picture itself stands in for it, and white for the brightness of the whole */ final: post(V('whole'), V('whole'), V('dummy')),
    };
    const views = ['shadow', 'A', 'B', 'sky', 'field', 'ao', 'dummy'].map(V);
    this.G.main = this.d.createBindGroup({
      layout: this.L.scene,
      entries: [
        { binding: 0, resource: { buffer: this.ub } },
        { binding: 1, resource: this.S.r },
        { binding: 2, resource: this.S.c },
        { binding: 3, resource: this.S.s },
        ...views.map((resource, k) => ({ binding: 4 + k, resource })),
        { binding: 11, resource: { buffer: this.gridB } },
        { binding: 12, resource: { buffer: this.lightB } },
        { binding: 13, resource: V('dense') },
        { binding: 14, resource: V('twig') },
        { binding: 15, resource: V('sign') },
        { binding: 16, resource: V('black') },
        { binding: 17, resource: V('city') },
        ...this.people.blood,
        { binding: 20, resource: V('land') },
      ],
    });
  }

  // ---------- models ----------
  private model({ mesh, lod = 0 }: Part): Promise<Model> {
    const key = `${mesh}:${lod}`;
    let m = this.made.get(key);
    if (!m) {
      m = this.make(mesh, lod);
      this.made.set(key, m);
      m.catch(() => this.made.delete(key));
    }
    return m;
  }
  private async make(mesh: string, lod: number): Promise<Model> {
    const raw = await this.library.mesh(mesh, lod),
      tree = mesh.startsWith('tree');
    let v = raw.v,
      i = raw.steps ? undo(raw.i) : new Uint32Array(raw.i.slice().buffer),
      wood = 0;
    if (tree) {
      const t = this.treeLod(v, i, lod ? 0 : 0.2);
      v = new Uint8Array(t.v.buffer);
      i = t.i;
      wood = t.wood;
    }
    const at = new Float32Array(v.slice().buffer),
      box: [V3, V3] = [
        [1e9, 1e9, 1e9],
        [-1e9, -1e9, -1e9],
      ];
    for (let o = 0; o < at.length; o += 8)
      for (let j = 0; j < 3; j++) {
        box[0][j] = Math.min(box[0][j], at[o + j]);
        box[1][j] = Math.max(box[1][j], at[o + j]);
      }
    return {
      v: this.buf(v, GPUBufferUsage.VERTEX),
      i: this.buf(i, GPUBufferUsage.INDEX),
      n: i.length,
      wood,
      tree,
      mask: mesh === 'carBody' || mesh === 'wheel' || /^tr[olr]_/.test(mesh),
      pipeline: this.pipe({ v: 0, nv: v.length / 32 }, (o, n) => v.subarray(o, o + n)),
      box,
    };
  }
  /** Fetches what a scene needs. After that it can be drawn at once, from any side. */
  async load(s: Scene) {
    await Promise.all([...(s.parts ?? []).map(p => this.model(p)), s.person && this.people.loaded]);
  }

  // ---------- a picture ----------
  async draw(to: GPUCanvasContext, w: number, h: number, scene: Scene, look: Look3, quick: boolean, still: () => boolean = () => true) {
    const parts = scene.parts ?? [],
      models = await Promise.all(parts.map(p => this.model(p)));
    if (!still()) return;
    this.size(w, h);
    const M = (this.mood = inWeather(daylight(HOURS[this.light]), 0, 0)),
      sun = norm(M.sun),
      [low, high] = scene.box ?? boxOf(scene.fit ? [{ ...parts[0], mats: scene.fit }] : parts, models),
      way = Math.atan2(sun[0], sun[2]) + BESIDE,
      yaw = way - look.turn,
      mid: V3 = [(low[0] + high[0]) / 2, 0, (low[2] + high[2]) / 2],
      place = mul(around(yaw), moved(-mid[0], 0, -mid[2])),
      tall = high[1] - Math.min(0, low[1]),
      /* from every side it takes as much room, so that it does not grow and shrink while it turns */ wide = Math.hypot(high[0] - low[0], high[2] - low[2]) / 2,
      reach = Math.hypot(wide, tall / 2),
      tan = Math.tan(FOV / 2),
      far = (Math.max((tall / 2) * Math.cos(look.tilt) + wide * Math.sin(look.tilt), (wide * h) / w) / tan + wide * 0.25) / (0.9 * look.zoom),
      at: V3 = [0, tall / 2, 0],
      flat = Math.cos(look.tilt) * far,
      eye: V3 = [Math.sin(way) * flat, at[1] + Math.sin(look.tilt) * far, Math.cos(way) * flat],
      view = lookAt(eye, at),
      proj = persp(FOV, w / h, Math.max(0.02, far * 0.05)),
      vpNJ = mul(proj, view),
      top: V3 = M.sunI > 0 ? sun : norm([0.05, 1, 0.03]),
      /* the depth of this map decides how exact shadows are: small things need a shallow one */ deep = reach * 20,
      shade = mul(ortho(reach * 1.6, 0, deep * 2), lookAt([top[0] * deep, at[1] + top[1] * deep, top[2] * deep], at));
    this.lay(parts, place, !!scene.e36);
    this.living(scene, yaw);
    const f = this.fu.fill(0);
    f.set(vpNJ, 32);
    f.set(vpNJ, 48);
    f.set(shade, 64); // the other two stay 0: every place lies in the second map, which is empty
    f.set([...eye, 0], AT.cam);
    f.set([...sun, M.sunI], AT.sun);
    f.set([...M.sunCol, M.sunI > 0 ? M.shadow : 0], AT.sunCol);
    f.set([...M.zenith, M.cloud], AT.zenith);
    f.set([...M.horizon, 0], AT.horizon);
    f.set([...M.glow, M.stars], AT.glow);
    f.set([M.wet, M.lamps, M.lit, M.exposure * BRIGHTER[this.light]], AT.par);
    f.set([w, h, 1 / w, 1 / h], AT.res);
    f.set([-768, -768, 1536, 1536], AT.world);
    const E = scene.e36;
    f.set(E ? [place[12], place[13], place[14], yaw] : [0, -500, 0, 0], AT.car);
    f.set([E?.lights ?? 0, E?.brake ?? 0, E?.reverse ?? 0, 0], AT.carI);
    f.set([500, 500, M.contrast ?? 1, M.colour ?? 1.28], AT.splits);
    f.set([w, h, 0, 0], AT.out);
    f.set([0, 1, 0, 0, 0, 0, 0, 0, ...BACKDROP[this.light], 0, 0, 0, 0, 0, E ? 1 : 0, 0, 0, 0], AFTER);
    const q = this.d.queue;
    q.writeBuffer(this.ub, 0, f);
    q.writeBuffer(this.vb, 2 * 256, shade as Float32Array<ArrayBuffer>);
    const V = (k: string) => this.T[k].createView({ baseMipLevel: 0, mipLevelCount: 1 }),
      list = models.map((m, k) => ({ m, first: this.firsts[k], count: parts[k].mats.length })),
      detail = scene.person?.lod ?? scene.bird?.lod ?? 0;
    const N = quick ? QUICK : FINE;
    for (let k = 0; k < N; k++) {
      const pj = new Float32Array(proj);
      pj[8] = (-(halton(k + 1, 2) - 0.5) * 2) / w;
      pj[9] = (-(halton(k + 1, 3) - 0.5) * 2) / h;
      const vp = mul(pj, view);
      f.set(vp, 0);
      f.set(invert(vp), 16);
      f[AT.carI + 3] = k;
      q.writeBuffer(this.ub, 0, f, 0, 32);
      q.writeBuffer(this.ub, AT.carI * 4, f, AT.carI, 4);
      q.writeBuffer(this.vb, 0, vp as Float32Array<ArrayBuffer>);
      const e = this.d.createCommandEncoder();
      if (this.skyDirty) this.paintSky(e);
      if (!k) {
        const r = this.shade(e, 0);
        this.things(r, 'shadow', list, shade, detail);
        r.end();
      }
      {
        const r = e.beginRenderPass({
          colorAttachments: [],
          depthStencilAttachment: { view: V('depth'), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' },
        });
        this.things(r, 'pre', list, vp, detail);
        r.end();
      }
      this.quad(e, this.fsq('zdown', 'r32float'), this.own.zdown, [V('z')]);
      this.quad(e, this.fsq('ssao', 'r8unorm', this.L.raw), this.own.ssao, [V('aoRaw')]);
      this.quad(e, this.fsq('blur', 'r8unorm'), this.own.blur, [V('ao')]);
      {
        const [r0, g, b] = BACKDROP[this.light];
        const r = e.beginRenderPass({
          colorAttachments: [
            { view: V('hdr'), loadOp: 'clear', storeOp: 'store', clearValue: [r0, g, b, 1] },
            { view: V('vel'), loadOp: 'clear', storeOp: 'discard' },
          ],
          depthStencilAttachment: { view: V('depth'), depthReadOnly: true },
        });
        this.things(r, 'main', list, vp, detail);
        r.end();
      }
      const r = e.beginRenderPass({ colorAttachments: [{ view: V('sum'), loadOp: k ? 'load' : 'clear', storeOp: 'store' }] }),
        part = 1 / (k + 1);
      r.setPipeline(this.small.collect);
      r.setBindGroup(0, this.own.collect);
      r.setBlendConstant([part, part, part, part]);
      r.draw(3);
      r.end();
      if (k === N - 1) {
        this.quad(e, this.small.release, this.own.release, [V('whole')]);
        this.quad(e, this.fsq('final_', this.fmt), this.own.final, [to.getCurrentTexture().createView()]);
      }
      q.submit([e.finish()]);
    }
  }
  private paintSky(e: GPUCommandEncoder) {
    const p = this.P.skygen;
    this.quad(e, p, this.d.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: this.ub } }] }), [
      this.T.sky.createView({ baseMipLevel: 0, mipLevelCount: 1 }),
    ]);
    this.mips(this.T.sky, 1, e);
    this.skyDirty = false;
  }
  private shade(e: GPUCommandEncoder, k: number) {
    const view = this.T.shadow.createView({ dimension: '2d', baseArrayLayer: k, arrayLayerCount: 1 }),
      r = e.beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: { view, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' },
      });
    r.setViewport(0, 0, SH, SH, 0, 1);
    return r;
  }
  private firsts: number[] = [];
  /** Writes where the models stand, in the order of Placed in model.wgsl. */
  private lay(parts: Part[], place: M4, mine: boolean) {
    const f = new Float32Array(ROWS * 16),
      b = new Uint8Array(f.buffer);
    this.firsts = [];
    let k = 0;
    for (const p of parts) {
      this.firsts.push(k);
      for (const own of p.mats) {
        if (k === ROWS) throw new Error('An asset has too many parts');
        const m = mul(place, own);
        f.set([m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14]], k * 16);
        b.fill(255, k * 64 + 48, k * 64 + 52);
        if (p.paint) b.set(p.paint, k * 64 + 48);
        f[k * 16 + 13] = p.lamps ?? 0;
        f[k * 16 + 14] = mine ? 1 : p.moves ? 7 : 0;
        k++;
      }
    }
    this.d.queue.writeBuffer(this.placed, 0, f);
  }
  private living({ person, bird }: Scene, yaw: number) {
    const P = this.folk,
      B = this.flock;
    P.n = person ? 1 : 0;
    if (person) {
      const p = Object.assign(new Person(), person.pose);
      stand(p);
      // whatever is held or ridden turns with them, about the middle of the floor
      const o = [0, 0, 0];
      carry(p.J, p.foot, { from: { o, R: axes(0) }, to: { o, R: axes(yaw) } });
      p.yaw = yaw;
      bones(p, p.J, P.bones, 0, p.foot);
      P.at.set([0, 0.9, 0, 1]);
      P.variant[0] = p.variant;
      P.looks.fill(0, 0, LOOK);
      P.looks.set(person.colours);
    }
    this.people.update(P);
    B.n = bird ? 1 : 0;
    if (bird) {
      B.kind[0] = bird.kind;
      B.pose.set(bird.row);
      B.pose[3] = yaw + bird.row[3];
    }
    this.birds.update(B);
  }
  private things(r: GPURenderPassEncoder, mode: 'pre' | 'main' | 'shadow', list: { m: Model; first: number; count: number }[], vp: M4, detail: number) {
    const main = mode === 'main',
      slot = mode === 'shadow' ? 2 : 0,
      [plain, mask, twig] = main ? ['main', 'mainM', 'mainM'] : mode === 'pre' ? ['pre', 'preM', 'preT'] : ['sh', 'shM', 'shT'],
      groups = () => {
        r.setBindGroup(0, main ? this.G.main : this.G.depth);
        r.setBindGroup(1, this.G.view, [slot * 256]);
      };
    groups();
    r.setVertexBuffer(1, this.rows);
    for (const { m, first, count } of list) {
      r.setVertexBuffer(0, m.v);
      r.setIndexBuffer(m.i, 'uint32');
      const step = (name: string, from: number, n: number) => {
        r.setPipeline(this.P[name + (main ? m.pipeline : '')]);
        r.drawIndexed(n, count, from, 0, first);
      };
      if (m.tree) {
        step(plain, 0, m.wood);
        step(twig, m.wood, m.n - m.wood);
      } else step(m.mask ? mask : plain, 0, m.n);
    }
    const P = planes(vp),
      eye: V3 = [0, 0, FROM[detail]];
    this.people.draw(r, P, eye, mode, slot, 1e9, () => {});
    this.birds.draw(r, P, eye, mode, slot, 1e9, () => {});
    if (mode === 'shadow') return;
    groups();
    r.setPipeline(main ? this.small.floor : this.small.floorDepth);
    r.draw(4);
  }
}

/** lowest and highest corner of all models where they stand */
function boxOf(parts: Part[], models: Model[]): [V3, V3] {
  const low: V3 = [1e9, 1e9, 1e9],
    high: V3 = [-1e9, -1e9, -1e9];
  parts.forEach(({ mats }, k) => {
    const { box } = models[k];
    for (const m of mats)
      for (let c = 0; c < 8; c++) {
        const [x, y, z] = [box[c & 1][0], box[(c >> 1) & 1][1], box[c >> 2][2]];
        for (let j = 0; j < 3; j++) {
          const v = m[j] * x + m[4 + j] * y + m[8 + j] * z + m[12 + j];
          low[j] = Math.min(low[j], v);
          high[j] = Math.max(high[j], v);
        }
      }
  });
  return [low, high];
}
