import type { World } from './world';
import type { V3 } from './math';
/** Grass blades and fallen leaves around the camera. The graphics card makes up every blade from its number (grass.wgsl); here is only decided which square metres get any, so nothing is loaded for them. */
const FAR = 26, LEAVES = 30 /* metres to which they are drawn, the same in grass.wgsl */, MOST = 4096, /** square metres up to this distance get this many blades at most; the shader thins them out evenly in between */ RINGS = [[6, 520], [12, 302], [19, 175], [FAR, 93]], LITTER = 30 /* leaves on a square metre at most */;
interface Run { leaf: boolean; n: number; first: number; count: number }
export class GrassDraw {
  /** set as soon as the city is there */ W!: World; private P: Record<string, GPURenderPipeline> = {}; private group: GPUBindGroup; private layout: GPUBindGroupLayout; private buf: GPUBuffer; private idx: GPUBuffer[]; private data = new ArrayBuffer(MOST * 16); private runs: Run[] = [];
  /** what is known about a square metre: 0 nothing grows, 1 grass; and its leaves, one byte per corner */ private known = new Map<number, [number, number]>(); private trees = new Map<number, number[]>();
  constructor(private d: GPUDevice, private module: GPUShaderModule, private scene: GPUBindGroupLayout, private depth: GPUBindGroupLayout, views: GPUBuffer, field: GPUTexture, land: GPUTexture, sampler: GPUSampler) {
    this.buf = d.createBuffer({ size: MOST * 16, usage: 136 });
    this.layout = d.createBindGroupLayout({ entries: [{ binding: 0, visibility: 1, buffer: { hasDynamicOffset: true } }, { binding: 5, visibility: 1, texture: {} }, { binding: 6, visibility: 1, texture: {} }, { binding: 7, visibility: 1, sampler: {} }, { binding: 8, visibility: 1, buffer: { type: 'read-only-storage' } }] });
    this.group = d.createBindGroup({ layout: this.layout, entries: [{ binding: 0, resource: { buffer: views, size: 64 } }, { binding: 5, resource: field.createView() }, { binding: 6, resource: land.createView() }, { binding: 7, resource: sampler }, { binding: 8, resource: { buffer: this.buf } }] });
    this.idx = [[RINGS[0][1], 5, [0, 1, 2, 2, 1, 3, 2, 3, 4]], [LITTER, 6, [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]]].map(([n, step, one]) => { const a = new Uint32Array(Array.from({ length: n as number }, (_, k) => (one as number[]).map(i => i + k * (step as number))).flat()), b = d.createBuffer({ size: a.byteLength, usage: 24 }); d.queue.writeBuffer(b, 0, a); return b; });
  }
  async init() {
    const d = this.d, module = this.module, lay = (g: GPUBindGroupLayout) => d.createPipelineLayout({ bindGroupLayouts: [g, this.layout] });
    await Promise.all(['Blade', 'Leaf'].flatMap(k => [
      d.createRenderPipelineAsync({ layout: lay(this.depth), vertex: { module, entryPoint: `vs${k}Depth` }, depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } }).then(p => { this.P['pre' + k] = p; }),
      d.createRenderPipelineAsync({ layout: lay(this.scene), vertex: { module, entryPoint: 'vs' + k }, fragment: { module, entryPoint: 'fs', constants: { REFL: 0, CAR: 0, ONLY: 40 }, targets: [{ format: 'rgba16float' }, { format: 'rg16float' }] }, depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'equal' } }).then(p => { this.P['main' + k] = p; })]));
  }
  /** The loaded tiles changed; `trees` holds x and z of every tree that stands now. */
  reset(trees: number[]) { this.known.clear(); this.trees.clear(); for (let i = 0; i < trees.length; i += 2) { const k = Math.floor(trees[i] / 8) * 8192 + Math.floor(trees[i + 1] / 8), l = this.trees.get(k); if (l) l.push(trees[i], trees[i + 1]); else this.trees.set(k, [trees[i], trees[i + 1]]); } }
  /** how thick leaves lie at a point: under trees, thinning out to 7 m from the trunk */
  private litter(x: number, z: number) { let s = 0; const a = Math.floor(x / 8), b = Math.floor(z / 8); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const l = this.trees.get(i * 8192 + j); if (l) for (let k = 0; k < l.length; k += 2) { const t = 1 - Math.hypot(l[k] - x, l[k + 1] - z) / 7; if (t > 0) s += t * t * (3 - 2 * t); } } return Math.round(Math.min(1, s * .75) * 255); }
  /** In the strip to the airport the field falls off four times as fast beside the grass, see tools/cover.mjs: there the corners of the square say more. */
  private rim(x: number, z: number) { return (z >= 2244 || x < -1496) && [0, 1].some(a => [0, 1].some(b => this.W.field(1, x + a, z + b) > 0)); }
  private look(x: number, z: number): [number, number] {
    const W = this.W; if (!W.here(x, z) || W.field(2, x + .5, z + .5) > .3) return [0, 0]; const green = (W.field(1, x + .5, z + .5) > -.9 || this.rim(x, z)) && (W.field(0, x + .5, z + .5) < .9 || W.field(1, x + .5, z + .5) > .1) ? 1 : 0;
    return [green, this.litter(x, z) + this.litter(x + 1, z) * 256 + this.litter(x, z + 1) * 65536 + this.litter(x + 1, z + 1) * 16777216]; }
  /** Chooses the square metres in view and draws them; the main step draws what the depth step chose. */
  draw(r: GPURenderPassEncoder, P: number[][], [ex, ey, ez]: V3, main: boolean, count: (tris: number) => void) {
    if (!main) { if (ey - this.W.land(ex, ez) > 40) { this.runs = []; return; } if (this.known.size > 40000) this.known.clear();
      const sides = P.map(q => { const l = Math.hypot(q[0], q[1], q[2]); return q.map(v => v / l); }), rings: number[][] = RINGS.map(() => []), dead: number[] = [], x0 = Math.floor(ex), z0 = Math.floor(ez);
      for (let x = x0 - LEAVES; x <= x0 + LEAVES; x++) for (let z = z0 - LEAVES; z <= z0 + LEAVES; z++) { const cx = x + .5, cz = z + .5, d = Math.max(0, Math.hypot(cx - ex, cz - ez) - .71); if (d > LEAVES) continue;
        const key = x * 65536 + z; let q = this.known.get(key); if (!q) this.known.set(key, q = this.look(x, z)); if (!q[0] && !q[1]) continue; const cy = this.W.land(cx, cz) + .1; if (sides.some(s => s[0] * cx + s[1] * cy + s[2] * cz + s[3] < -.85)) continue;
        if (q[0] && d < FAR) rings[RINGS.findIndex(g => d < g[0])].push(x, z); if (q[1]) dead.push(x, z, q[1]); }
      const F = new Float32Array(this.data), U = new Uint32Array(this.data); let n = 0; this.runs = []; const run = (leaf: boolean, most: number, l: number[], step: number) => { const first = n; for (let i = 0; i < l.length && n < MOST; i += step) { F[n * 4] = l[i]; F[n * 4 + 1] = l[i + 1]; U[n * 4 + 2] = leaf ? l[i + 2] : 0; n++; } if (n > first) this.runs.push({ leaf, n: most, first, count: n - first }); };
      rings.forEach((l, k) => run(false, RINGS[k][1], l, 2)); run(true, LITTER, dead, 3); if (n) this.d.queue.writeBuffer(this.buf, 0, this.data, 0, n * 16); }
    r.setBindGroup(1, this.group, [0]); for (const q of this.runs) { r.setPipeline(this.P[(main ? 'main' : 'pre') + (q.leaf ? 'Leaf' : 'Blade')]); r.setIndexBuffer(this.idx[+q.leaf], 'uint32'); const k = q.n * (q.leaf ? 12 : 9); r.drawIndexed(k, q.count, 0, 0, q.first); count(k / 3 * q.count); }
  }
}
