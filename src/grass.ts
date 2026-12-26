import type { World } from './world';
import type { V3 } from './math';
/** Grass blades and flowers around the camera. The graphics card makes up every blade from its number (grass.wgsl); here is only decided which square metres get any, so nothing is loaded for them. */
const FAR = 26, FLOWERS = 22 /* metres to which they are drawn, the same in grass.wgsl */, MOST = 4096, /** square metres up to this distance get this many blades at most; the shader thins them out evenly in between */ RINGS = [[6, 520], [12, 302], [19, 175], [FAR, 93]], MANY = 26 /* flowers on a square metre at most */;
interface Run { flower: boolean; n: number; first: number; count: number }
export class GrassDraw {
  /** set as soon as the city is there */ W!: World; private P: Record<string, GPURenderPipeline> = {}; private group: GPUBindGroup; private layout: GPUBindGroupLayout; private buf: GPUBuffer; private idx: GPUBuffer[]; private data = new ArrayBuffer(MOST * 8); private runs: Run[] = [];
  /** does grass grow on this square metre? */ private known = new Map<number, boolean>();
  constructor(private d: GPUDevice, private module: GPUShaderModule, private scene: GPUBindGroupLayout, private depth: GPUBindGroupLayout, views: GPUBuffer, field: GPUTexture, land: GPUTexture, sampler: GPUSampler) {
    this.buf = d.createBuffer({ size: MOST * 8, usage: 136 });
    this.layout = d.createBindGroupLayout({ entries: [{ binding: 0, visibility: 1, buffer: { hasDynamicOffset: true } }, { binding: 5, visibility: 1, texture: {} }, { binding: 6, visibility: 1, texture: {} }, { binding: 7, visibility: 1, sampler: {} }, { binding: 8, visibility: 1, buffer: { type: 'read-only-storage' } }] });
    this.group = d.createBindGroup({ layout: this.layout, entries: [{ binding: 0, resource: { buffer: views, size: 64 } }, { binding: 5, resource: field.createView() }, { binding: 6, resource: land.createView() }, { binding: 7, resource: sampler }, { binding: 8, resource: { buffer: this.buf } }] });
    this.idx = [[RINGS[0][1], 5, [0, 1, 2, 2, 1, 3, 2, 3, 4]], [MANY, 6, [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]]].map(([n, step, one]) => { const a = new Uint32Array(Array.from({ length: n as number }, (_, k) => (one as number[]).map(i => i + k * (step as number))).flat()), b = d.createBuffer({ size: a.byteLength, usage: 24 }); d.queue.writeBuffer(b, 0, a); return b; });
  }
  async init() {
    const d = this.d, module = this.module, lay = (g: GPUBindGroupLayout) => d.createPipelineLayout({ bindGroupLayouts: [g, this.layout] });
    await Promise.all(['Blade', 'Flower'].flatMap(k => [
      d.createRenderPipelineAsync({ layout: lay(this.depth), vertex: { module, entryPoint: `vs${k}Depth` }, depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } }).then(p => { this.P['pre' + k] = p; }),
      d.createRenderPipelineAsync({ layout: lay(this.scene), vertex: { module, entryPoint: 'vs' + k }, fragment: { module, entryPoint: 'fs', constants: { REFL: 0, CAR: 0, ONLY: 40 }, targets: [{ format: 'rgba16float' }, { format: 'rg16float' }] }, depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'equal' } }).then(p => { this.P['main' + k] = p; })]));
  }
  /** The loaded tiles changed. */
  reset() { this.known.clear(); }
  private look(x: number, z: number) {
    const W = this.W;
    if (!W.here(x, z) || W.field(2, x + .5, z + .5) > .3) return false;
    const green = W.field(1, x + .5, z + .5);
    return (green > -.9 || this.rim(x, z)) && (W.field(0, x + .5, z + .5) < .9 || green > .1); // on the airfield grass grows on what counts as road
  }
  /** In the strip to the airport the field falls off four times as fast beside the grass, see tools/cover.mjs: there the corners of the square say more. */
  private rim(x: number, z: number) { return (z >= 2244 || x < -1496) && [0, 1].some(a => [0, 1].some(b => this.W.field(1, x + a, z + b) > 0)); }
  /** Chooses the square metres in view and draws them; the main step draws what the depth step chose. */
  draw(r: GPURenderPassEncoder, P: number[][], [ex, ey, ez]: V3, main: boolean, count: (tris: number) => void) {
    if (!main) { if (ey - this.W.land(ex, ez) > 40) { this.runs = []; return; } if (this.known.size > 40000) this.known.clear();
      const sides = P.map(q => { const l = Math.hypot(q[0], q[1], q[2]); return q.map(v => v / l); }), rings: number[][] = RINGS.map(() => []), flowers: number[] = [], x0 = Math.floor(ex), z0 = Math.floor(ez);
      for (let x = x0 - FAR; x <= x0 + FAR; x++) for (let z = z0 - FAR; z <= z0 + FAR; z++) { const cx = x + .5, cz = z + .5, d = Math.max(0, Math.hypot(cx - ex, cz - ez) - .71); if (d >= FAR) continue;
        const key = x * 65536 + z; let q = this.known.get(key); if (q === undefined) this.known.set(key, q = this.look(x, z)); if (!q) continue; const cy = this.W.land(cx, cz) + .1; if (sides.some(s => s[0] * cx + s[1] * cy + s[2] * cz + s[3] < -.85)) continue;
        rings[RINGS.findIndex(g => d < g[0])].push(x, z); if (d < FLOWERS) flowers.push(x, z); }
      const F = new Float32Array(this.data); let n = 0; this.runs = []; const run = (flower: boolean, most: number, l: number[]) => { const first = n; for (let i = 0; i < l.length && n < MOST; i += 2) { F[n * 2] = l[i]; F[n * 2 + 1] = l[i + 1]; n++; } if (n > first) this.runs.push({ flower, n: most, first, count: n - first }); };
      rings.forEach((l, k) => run(false, RINGS[k][1], l)); run(true, MANY, flowers); if (n) this.d.queue.writeBuffer(this.buf, 0, this.data, 0, n * 8); }
    r.setBindGroup(1, this.group, [0]); for (const q of this.runs) { r.setPipeline(this.P[(main ? 'main' : 'pre') + (q.flower ? 'Flower' : 'Blade')]); r.setIndexBuffer(this.idx[+q.flower], 'uint32'); const k = q.n * (q.flower ? 12 : 9); r.drawIndexed(k, q.count, 0, 0, q.first); count(k / 3 * q.count); }
  }
}
