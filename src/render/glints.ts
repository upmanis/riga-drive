// Draws the street lamps in the distance as spots of light, see glints.wgsl.
import src from '../glints.wgsl?raw';
import { D, HDR } from './types';

export class Glints {
  private pipes: Record<'main' | 'mirror', GPURenderPipeline | undefined> = { main: undefined, mirror: undefined };
  private layout: GPUBindGroupLayout;
  private group?: GPUBindGroup;
  private many = 0;
  constructor(
    private d: GPUDevice,
    private frame: GPUBuffer,
    private views: GPUBuffer,
    private common: string,
  ) {
    this.layout = d.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: 3, buffer: {} },
        { binding: 1, visibility: 1, buffer: { hasDynamicOffset: true } },
        { binding: 2, visibility: 1, buffer: { type: 'read-only-storage' } },
      ],
    });
  }
  /** Prepares the programs; `half`: how many times smaller the mirror image is than the picture */
  async init(half = 2) {
    const d = this.d,
      module = d.createShaderModule({ code: this.common + src }),
      add: GPUBlendState = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } };
    const pipe = (mirror: boolean) =>
      d.createRenderPipelineAsync({
        layout: d.createPipelineLayout({ bindGroupLayouts: [this.layout] }),
        vertex: { module, entryPoint: 'vs', constants: { HALF: mirror ? half : 1 } },
        fragment: { module, entryPoint: 'fs', targets: [{ format: HDR, blend: add }, { format: 'rg16float', writeMask: 0 }] },
        primitive: { topology: 'triangle-strip' },
        depthStencil: { format: D, depthWriteEnabled: false, depthCompare: 'greater' },
      });
    [this.pipes.main, this.pipes.mirror] = await Promise.all([pipe(false), pipe(true)]);
  }
  /** the lamps of all loaded tiles */
  lamps(lights: GPUBuffer) {
    this.many = lights.size / 16;
    this.group = this.d.createBindGroup({
      layout: this.layout,
      entries: [
        { binding: 0, resource: { buffer: this.frame } },
        { binding: 1, resource: { buffer: this.views, size: 64 } },
        { binding: 2, resource: { buffer: lights } },
      ],
    });
  }
  /** slot: whose view it is, as in `bundle` in passes.ts */
  draw(r: GPURenderPassEncoder, mirror: boolean, slot: number) {
    const p = mirror ? this.pipes.mirror : this.pipes.main;
    if (!p || !this.group) return;
    r.setPipeline(p);
    r.setBindGroup(0, this.group, [slot * 256]);
    r.draw(4, this.many);
  }
}
