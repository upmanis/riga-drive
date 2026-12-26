import { BONES, LODS, ME, VARIANTS } from './body'; import { skins } from './human/skins'; import type { BloodMap } from './blood'; import { FACE as PHOTOS } from './human/cast'; import type { V3 } from './math';
export const FOLK = 256 /* people at most */, DROPS = 900, /** marks on the car, 16 x 4, see stains in scene.wgsl */ STAINS = 64, /** numbers per person: nine colours, then from WOUNDS on four wounds */ LOOK = 52, WOUNDS = 36;
/** place 0 is the player on foot, the next ones are the drivers: twenty at the wheel, and those who were pulled out */ export const PULLED = 27;
/** then police officers, in their cars and out of them, see crew.ts; everybody after them walks the streets */
export const OFFICERS = 8, /** and the last places before OWN: the honour guard, see guards.ts */ GUARDS = 2;
/** between them the bicycle couriers, on their bicycles or without: how many at most, and the first of them; see cycle/couriers.ts */ export const RIDERS = 20;
export const RIDER = 1 + PULLED + OFFICERS;
export const OWN = RIDER + RIDERS + GUARDS;
/** What the simulation hands over for each frame. */
export interface PeopleView { /** the player looks through their own eyes: their body only casts a shadow */ eyes?: boolean; /** places in use */ n: number; /** middle of each person, x y z, and 1 if there */ at: Float32Array; variant: Uint8Array; bones: Float32Array; prev: Float32Array; /** colours and wounds, LOOK numbers each */ looks: Float32Array; drops: Float32Array; dropN: number; stains: Float32Array; blood: BloodMap }
interface Run { variant: number; lod: number; at: number; n: number }
const FAR = [11, 34, 150] /* metres to which each level of detail is drawn */, /** as far as bicycles are drawn, which must not ride by themselves */ ROAD = 400;
/** share of these distances somebody has to be past them before they are drawn in another level of detail: who walks along just there would flicker */
const SLACK = 0.07;
/** a build: where its corners begin, and for each level of detail its triangles: solid ones, then those with holes (hair) */
interface Build { v0: number; lods: { i0: number; n: number; holes: number }[] }
/** corners in people.bin, 32 bytes each, as tools/people/avatars.mjs writes them: place, and what it is made of (slot * 256 + picture);
 *  normal and tint; place in the
 *  picture; four bones and their shares; then where it is on somebody who stands with the arms down */
const Body: GPUVertexBufferLayout[] = [
  {
    arrayStride: 32,
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'snorm16x4' },
      { shaderLocation: 1, offset: 8, format: 'snorm8x4' },
      { shaderLocation: 2, offset: 12, format: 'unorm16x2' },
      { shaderLocation: 3, offset: 16, format: 'uint8x4' },
      { shaderLocation: 4, offset: 20, format: 'unorm8x4' },
      { shaderLocation: 6, offset: 24, format: 'snorm16x4' },
    ],
  },
  { arrayStride: 4, stepMode: 'instance', attributes: [{ shaderLocation: 5, offset: 0, format: 'uint32' }] },
];
type Mode = 'pre' | 'main' | 'refl' | 'shadow';
/** Draws people, flying drops and the blood picture, with buffers and pipelines of its own so that the city's stay as they are. */
export class PeopleDraw {
  /** what the city needs to show blood */ readonly blood: GPUBindGroupEntry[];
  /** where bodies and pictures are, seen from the page */ folder = 'people/';
  /** when everybody can be seen; until then those whose pictures are missing are left out */ loaded: Promise<void> = Promise.resolve();
  /** the pictures each build still waits for; none before the bodies are here */ private missing: (Set<number> | undefined)[] = [];
  private P: Record<string, GPURenderPipeline> = {};
  private group: GPUBindGroup;
  private layout: GPUBindGroupLayout;
  private B: Record<string, GPUBuffer> = {};
  private tex: GPUTexture;
  private builds: Build[] = [];
  private list = new Uint32Array(FOLK * 5);
  private listN = 0;
  private seen: Run[] = [];
  /** the level of detail each was drawn in last */ private was = new Uint8Array(FOLK);
  private view?: PeopleView;
  constructor(
    private d: GPUDevice,
    private module: GPUShaderModule,
    private scene: GPUBindGroupLayout,
    private depth: GPUBindGroupLayout,
    private views: GPUBuffer,
  ) {
    const buf = (size: number, usage: number) => d.createBuffer({ size, usage: usage | 8 }),
      B = this.B;
    B.bones = buf(FOLK * BONES * 48 * 2, 128);
    B.folk = buf(FOLK * LOOK * 4, 128);
    B.drops = buf(DROPS * 32, 128);
    B.stains = buf(STAINS * 4, 64);
    B.list = buf(this.list.byteLength, 32);
    this.tex = d.createTexture({ size: [2048, 2048], format: 'r8unorm', usage: 6 });
    this.blood = [
      { binding: 18, resource: this.tex.createView() },
      { binding: 19, resource: { buffer: B.stains } },
    ];
    this.layout = d.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: 1, buffer: { hasDynamicOffset: true } },
        ...[2, 3, 4].map(binding => ({ binding, visibility: binding === 3 ? 3 : 1, buffer: { type: 'read-only-storage' as const } })),
        ...[5, 6].map(binding => ({ binding, visibility: 2, texture: { viewDimension: '2d-array' as const } })),
      ],
    });
    const none = d.createTexture({ size: [1, 1, 2], format: 'rgba8unorm', usage: 6 }).createView({ dimension: '2d-array' });
    this.group = this.with([none, none]);
  }
  private with(pictures: GPUTextureView[]) {
    const { bones, folk, drops } = this.B;
    return this.d.createBindGroup({
      layout: this.layout,
      entries: [
        { binding: 0, resource: { buffer: this.views, size: 64 } },
        ...[bones, folk, drops].map((buffer, k) => ({ binding: 2 + k, resource: { buffer } })),
        ...pictures.map((resource, k) => ({ binding: 5 + k, resource })),
      ],
    });
  }
  /** The bodies, then the pictures: first those of the player. */
  private async load(only?: number[]) {
    const r = await fetch(`${this.folder}people.bin`);
    if (!r.ok || !r.body) throw new Error(`Could not load the people (${r.status})`);
    let bytes = new Uint8Array(await r.arrayBuffer());
    // some servers send it unpacked already
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
      const plain = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      bytes = new Uint8Array(await new Response(plain).arrayBuffer());
    }
    const size = new DataView(bytes.buffer).getUint32(0, true),
      { points, people, pictures } = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + size))) as { points: number; people: Build[]; pictures: string[] },
      corners = bytes.subarray(4 + size, 4 + size + points * 32),
      triangles = bytes.subarray(4 + size + points * 32),
      code = new Int16Array(corners.slice().buffer);
    if (people.length !== VARIANTS) throw new Error('people.bin does not fit cast.ts: run tools/people/avatars.mjs');
    this.B.v = this.d.createBuffer({ size: corners.byteLength, usage: 0x28 });
    this.B.i = this.d.createBuffer({ size: (triangles.byteLength + 3) & ~3, usage: 0x18 });
    this.d.queue.writeBuffer(this.B.v, 0, corners);
    this.d.queue.writeBuffer(this.B.i, 0, triangles, 0, triangles.byteLength & ~3);
    const S = skins(this.d, pictures, this.folder);
    this.group = this.with(S.views);
    this.builds = people;
    this.missing = people.map((p, k) => {
      const l = new Set<number>();
      for (let v = p.v0; v < (people[k + 1]?.v0 ?? points); v++) if (code[v * 16 + 3] >= PHOTOS * 256) l.add(code[v * 16 + 3] & 255);
      return l;
    });
    await S.load([...new Set((only ?? [ME, ...people.keys()]).flatMap(k => [...this.missing[k]!]))], l => this.missing.forEach(m => m?.delete(l)));
  }
  private main!: (vertex: string, refl?: boolean) => Promise<GPURenderPipeline>;
  /** what draws people in puddles, see Renderer.mirrors */
  async mirror() {
    this.P.refl = await this.main('vsP', true);
  }
  /** `only`: builds whose pictures are needed, for tools that show just some */
  async init(only?: number[]) {
    this.loaded = this.load(only);
    this.loaded.catch(e => console.warn('people: ' + (e as Error).message)); // the game goes on without them
    const { d, module } = this,
      HDR: GPUTextureFormat = 'rgba16float',
      lay = (g: GPUBindGroupLayout) => d.createPipelineLayout({ bindGroupLayouts: [g, this.layout] }),
      deep = (entryPoint: string, sh = false, holes = false) =>
        d.createRenderPipelineAsync({
          layout: lay(this.depth),
          vertex: { module, entryPoint, buffers: entryPoint === 'vsDropDepth' ? [] : Body },
          ...(holes ? { fragment: { module, entryPoint: 'fsPHoles', targets: [] } } : {}),
          depthStencil: {
            format: 'depth32float',
            depthWriteEnabled: true,
            depthCompare: sh ? 'less' : 'greater',
            ...(sh ? { depthBias: 2, depthBiasSlopeScale: 2.2 } : {}),
          },
        });
    const main = (this.main = (entryPoint, refl = false) =>
      d.createRenderPipelineAsync({
        layout: lay(this.scene),
        vertex: { module, entryPoint, buffers: entryPoint === 'vsP' ? Body : [] },
        fragment: {
          module,
          entryPoint: 'fsP',
          constants: { REFL: refl ? 1 : 0, CAR: 0, ONLY: 36 },
          targets: refl ? [{ format: HDR }, { format: 'rg16float', writeMask: 0 }] : [{ format: HDR }, { format: 'rg16float' }],
        },
        depthStencil: { format: 'depth32float', depthWriteEnabled: refl, depthCompare: refl ? 'greater' : 'equal' },
      }));
    const P = this.P;
    [P.pre, P.shadow, P.preH, P.shadowH, P.main, P.preD, P.mainD] = await Promise.all([
      deep('vsPDepth'),
      deep('vsPDepth', true),
      deep('vsPHoles', false, true),
      deep('vsPHoles', true, true),
      main('vsP'),
      deep('vsDropDepth'),
      main('vsDrop'),
    ]);
  }
  /** Sends this frame's people to the graphics card; call before drawing. */
  update(v: PeopleView) {
    const q = this.d.queue,
      B = this.B,
      n = v.n,
      put = (b: GPUBuffer, o: number, a: Float32Array, count: number) => {
        if (count) q.writeBuffer(b, o, a as Float32Array<ArrayBuffer>, 0, count);
      };
    this.view = v;
    this.listN = 0;
    put(B.bones, 0, v.bones, n * BONES * 12);
    put(B.bones, FOLK * BONES * 48, v.prev, n * BONES * 12);
    put(B.folk, 0, v.looks, n * LOOK);
    put(B.drops, 0, v.drops, v.dropN * 8);
    put(B.stains, 0, v.stains, STAINS);
    v.blood.send(this.d, this.tex);
  }
  private level(k: number, d: number) {
    const far = (l: number) => FAR[l] * (this.was[k] > l ? 1 - SLACK : 1 + SLACK);
    return (this.was[k] = d < far(0) ? 0 : d < far(1) ? 1 : 2);
  }
  /** Who is drawn in this picture, and how finely. */
  private choose(v: PeopleView, P: number[][], eye: V3, mode: Mode, slot: number, reach: number): Run[] {
    const by: number[][] = Array.from({ length: VARIANTS * LODS }, () => []),
      planes = P.map(q => {
        const l = Math.hypot(q[0], q[1], q[2]);
        return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
      });
    for (let k = 0; k < v.n; k++) {
      const [x, y, z, here] = v.at.subarray(k * 4, k * 4 + 4);
      if (!here || (k === 0 && v.eyes && mode === 'pre') /* 'main' draws what 'pre' found */ || this.missing[v.variant[k]]?.size !== 0) continue;
      const d = Math.hypot(x - eye[0], z - eye[2]);
      if (d > Math.min(reach, mode === 'refl' ? 60 : k >= RIDER && k < RIDER + RIDERS ? ROAD : FAR[2]) || planes.some(q => q[0] * x + q[1] * y + q[2] * z + q[3] < -1.5)) continue;
      const l = mode === 'shadow' ? (slot === 2 && d < 14 ? 1 : 2) : mode === 'refl' ? (d < 14 ? 1 : 2) : this.level(k, d);
      by[v.variant[k] * LODS + l].push(k);
    }
    const runs: Run[] = [];
    by.forEach((l, k) => {
      if (!l.length || this.listN + l.length > this.list.length) return;
      this.list.set(l, this.listN);
      runs.push({ variant: Math.floor(k / LODS), lod: k % LODS, at: this.listN, n: l.length });
      this.listN += l.length;
    });
    if (runs.length) this.d.queue.writeBuffer(this.B.list, runs[0].at * 4, this.list, runs[0].at, this.listN - runs[0].at);
    if (mode === 'pre') this.seen = runs;
    return runs;
  }
  draw(r: GPURenderPassEncoder, P: number[][], eye: V3, mode: Mode, slot: number, reach: number, count: (tris: number) => void) {
    const v = this.view;
    if (!v || slot === 4) return; // the widest shadow map is redrawn too rarely for anything that moves
    const runs = mode === 'main' ? this.seen : this.choose(v, P, eye, mode, slot, reach),
      split = mode === 'pre' || mode === 'shadow';
    r.setBindGroup(1, this.group, [slot * 256]);
    if (runs.length) {
      r.setVertexBuffer(0, this.B.v);
      r.setVertexBuffer(1, this.B.list);
      r.setIndexBuffer(this.B.i, 'uint16');
      for (const holes of split ? [false, true] : [false]) {
        r.setPipeline(this.P[mode + (holes ? 'H' : '')]);
        for (const q of runs) {
          const { v0, lods } = this.builds[q.variant],
            m = lods[q.lod],
            n = holes ? m.holes : split ? m.n : m.n + m.holes;
          if (!n) continue;
          r.drawIndexed(n, q.n, m.i0 + (holes ? m.n : 0), v0, q.at);
          count((n / 3) * q.n);
        }
      }
    }
    if (v.dropN && (mode === 'pre' || mode === 'main')) {
      r.setPipeline(this.P[mode + 'D']);
      r.draw(24, v.dropN);
      count(8 * v.dropN);
    }
  }
}
