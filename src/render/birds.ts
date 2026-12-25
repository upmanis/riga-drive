// Draws the birds and their loose feathers, with buffers and pipelines of its own, as people.ts does for people.
import { BIRD_LODS, KINDS, birdMesh } from '../bird-model';
import { NOBODY, PLACES, POSE, type BirdView } from '../birds';
import type { V3 } from '../math';
import { D, HDR } from './types';

const FAR = [7, 24, 170]; /* metres to which each level of detail is drawn; a gull in the air is seen that far */
const MIRRORED = 45;
type Mode = 'pre' | 'main' | 'refl' | 'shadow';
interface Run {
  mesh: number;
  at: number;
  n: number;
}

export class BirdsDraw {
  private P: Record<string, GPURenderPipeline> = {};
  private layout: GPUBindGroupLayout;
  private group: GPUBindGroup;
  private poses: GPUBuffer;
  private v: GPUBuffer;
  private i: GPUBuffer;
  private order: GPUBuffer;
  private meshes: { v0: number; i0: number; n: number }[] = [];
  /** numbers of the birds to draw: a part for each step of a picture that shows them */ private list = new Uint32Array(PLACES * 5);
  private listN = 0;
  private seen: Run[] = [];
  private view?: BirdView;

  constructor(
    private d: GPUDevice,
    private module: GPUShaderModule,
    private scene: GPUBindGroupLayout,
    private depth: GPUBindGroupLayout,
    private corner: GPUVertexBufferLayout[],
    views: GPUBuffer,
  ) {
    const made = Array.from({ length: KINDS * BIRD_LODS }, (_, k) => birdMesh((k / BIRD_LODS) | 0, k % BIRD_LODS)),
      total = (f: (m: (typeof made)[number]) => number) => made.reduce((n, m) => n + f(m), 0),
      buf = (size: number, usage: number) => d.createBuffer({ size, usage: usage | GPUBufferUsage.COPY_DST });
    this.v = buf(
      total(m => m.v.byteLength),
      GPUBufferUsage.VERTEX,
    );
    this.i = buf(
      total(m => m.i.byteLength),
      GPUBufferUsage.INDEX,
    );
    let v0 = 0,
      i0 = 0;
    for (const { v, i } of made) {
      d.queue.writeBuffer(this.v, v0 * 32, v);
      d.queue.writeBuffer(this.i, i0 * 4, i);
      this.meshes.push({ v0, i0, n: i.length });
      v0 += v.length / 8;
      i0 += i.length;
    }
    this.poses = buf(PLACES * POSE * 4 * 2, GPUBufferUsage.STORAGE);
    this.order = buf(this.list.byteLength, GPUBufferUsage.VERTEX);
    this.layout = d.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { hasDynamicOffset: true } },
        { binding: 9, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
      ],
    });
    this.group = d.createBindGroup({
      layout: this.layout,
      entries: [
        { binding: 0, resource: { buffer: views, size: 64 } },
        { binding: 9, resource: { buffer: this.poses } },
      ],
    });
  }

  async init() {
    [this.P.pre, this.P.shadow, this.P.main] = await Promise.all([this.deep(false), this.deep(true), this.colour(false)]);
  }
  /** what draws birds in puddles, see Renderer.mirrors */
  async mirror() {
    this.P.refl = await this.colour(true);
  }
  private lay(first: GPUBindGroupLayout) {
    return this.d.createPipelineLayout({ bindGroupLayouts: [first, this.layout] });
  }
  private deep(shadow: boolean) {
    return this.d.createRenderPipelineAsync({
      layout: this.lay(this.depth),
      vertex: { module: this.module, entryPoint: 'vsBirdDepth', buffers: this.corner },
      depthStencil: {
        format: D,
        depthWriteEnabled: true,
        depthCompare: shadow ? 'less' : 'greater',
        ...(shadow ? { depthBias: 2, depthBiasSlopeScale: 2.2 } : {}),
      },
    });
  }
  private colour(refl: boolean) {
    return this.d.createRenderPipelineAsync({
      layout: this.lay(this.scene),
      vertex: { module: this.module, entryPoint: 'vsBird', buffers: this.corner },
      fragment: {
        module: this.module,
        entryPoint: 'fs',
        constants: { REFL: refl ? 1 : 0, CAR: 0, ONLY: 41 },
        targets: [{ format: HDR }, refl ? { format: 'rg16float', writeMask: 0 } : { format: 'rg16float' }],
      },
      depthStencil: { format: D, depthWriteEnabled: refl, depthCompare: refl ? 'greater' : 'equal' },
    });
  }

  /** Sends this picture's birds to the graphics card; call before drawing. */
  update(v: BirdView) {
    this.view = v;
    this.listN = 0;
    if (!v.n) return;
    this.d.queue.writeBuffer(this.poses, 0, v.pose, 0, v.n * POSE);
    this.d.queue.writeBuffer(this.poses, PLACES * POSE * 4, v.prev, 0, v.n * POSE);
  }

  draw(r: GPURenderPassEncoder, P: number[][], eye: V3, mode: Mode, slot: number, reach: number, count: (tris: number) => void) {
    /* the widest shadow map is redrawn too rarely for anything that moves */ if (!this.view || slot === 4) return;
    const runs = mode === 'main' ? this.seen : this.choose(P, eye, mode, slot, reach);
    /* the colour step shows exactly what the depth step drew */ if (mode === 'pre') this.seen = runs;
    if (!runs.length) return;
    r.setBindGroup(1, this.group, [slot * 256]);
    r.setPipeline(this.P[mode]);
    r.setVertexBuffer(0, this.v);
    r.setVertexBuffer(1, this.order);
    r.setIndexBuffer(this.i, 'uint32');
    for (const { mesh, at, n } of runs) {
      const m = this.meshes[mesh];
      r.drawIndexed(m.n, n, m.i0, m.v0, at);
      count((m.n / 3) * n);
    }
  }

  private choose(P: number[][], eye: V3, mode: Mode, slot: number, reach: number) {
    const { n, kind, pose } = this.view!,
      far = Math.min(reach, mode === 'refl' ? MIRRORED : mode === 'shadow' ? [40, 70][slot - 2] : FAR[2]),
      /* shadows and mirror images need less detail */ least = mode === 'pre' ? 0 : 1,
      planes = P.map(q => {
        const l = Math.hypot(q[0], q[1], q[2]);
        return q.map(v => v / l);
      }),
      by: number[][] = this.meshes.map(() => []);
    for (let k = 0; k < n; k++) {
      if (kind[k] === NOBODY) continue;
      const o = k * POSE,
        [x, y, z] = [pose[o], pose[o + 1] + 0.15, pose[o + 2]],
        d = Math.hypot(x - eye[0], y - eye[1], z - eye[2]);
      if (d > far || planes.some(q => q[0] * x + q[1] * y + q[2] * z + q[3] < -0.8)) continue;
      by[kind[k] * BIRD_LODS + Math.max(least, d < FAR[0] ? 0 : d < FAR[1] ? 1 : 2)].push(k);
    }
    const first = this.listN,
      runs: Run[] = [];
    by.forEach((l, mesh) => {
      if (!l.length || this.listN + l.length > this.list.length) return;
      this.list.set(l, this.listN);
      runs.push({ mesh, at: this.listN, n: l.length });
      this.listN += l.length;
    });
    if (runs.length) this.d.queue.writeBuffer(this.order, first * 4, this.list, first, this.listN - first);
    return runs;
  }
}
