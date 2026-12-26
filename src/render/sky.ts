// The sky: when its picture of the clouds is painted, where the wind has carried them since, and what colours sun, air and city give it. See sky.wgsl, clouds.wgsl.
import skySrc from '../sky.wgsl?raw';
import cloudSrc from '../clouds.wgsl?raw';
import { HIGH, WIDE, clearSky, sunlight } from '../atmosphere';
import { clamp, mix, norm, type V3 } from '../math';
import { HDR, D, type Mood } from './types';

/** size of the picture of the clouds: once around, and from the horizon to straight up. Three of them: one fades out, one fades in, one is being painted */
const W = 4096;
const H = 640;
/** frames in which a new picture is painted, a strip in each: usually, and while weather or hour change */
const CALM = 480;
const HASTE = 80;
/** metres per second, east and south; the rain slants the same way, see render() */
const WIND: [number, number] = [7.4, -4];
/** where in the endless pattern of clouds the game begins */
const START: [number, number] = [0, 0];
/** frames after which light and reflections follow the clouds */
const FOLLOW = 40;
/** brightness of sunlight above the air, in the units of daytime.ts */
const FULL = 20;
const lum = (c: number[]) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
const scale = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];
const blend = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** what a picture of the clouds was painted for */
interface Made {
  wind: [number, number];
  key: number[];
}

export class SkyDraw {
  /** everything around, for light and reflections */ readonly all: GPUTexture;
  private look: GPUBuffer;
  private how: GPUBuffer;
  private air: GPUTexture;
  private clouds: GPUTexture;
  private grain: GPUTexture;
  private group!: GPUBindGroup;
  private paint!: { p: GPURenderPipeline; g: GPUBindGroup };
  private draw: { view?: GPURenderPipeline; mirror?: GPURenderPipeline; all?: GPURenderPipeline } = {};
  private made: (Made | undefined)[] = [];
  /** the pictures that fade out, fade in and are being painted */ private order = [0, 1, 2];
  /** how far the third is painted, in points from the left */ private at = 0;
  private wait = 0;
  private sunY = 9;
  private gain = FULL;
  private jump = true;
  private f = new Float32Array(40);

  constructor(
    private d: GPUDevice,
    private frame: GPUBuffer,
    private common: string,
  ) {
    const tex = (size: number[], format: GPUTextureFormat, usage: number, dimension: GPUTextureDimension = '2d', mipLevelCount = 1) =>
      d.createTexture({ size, format, usage, dimension, mipLevelCount });
    this.look = d.createBuffer({ size: this.f.byteLength, usage: 72 });
    this.how = d.createBuffer({ size: 48, usage: 72 });
    this.all = tex([2048, 1024], HDR, 0x14, '2d', 10);
    this.air = tex([WIDE * 2, HIGH], 'rgb9e5ufloat', 6);
    this.clouds = tex([W, H, 3], 'rgba8unorm', 0x14);
    this.grain = tex([64, 64, 64], 'rgba8unorm', 0x0c, '3d');
  }
  /** Prepares the programs and makes the noise the clouds are cut from. Returns them for the check of mistakes. */
  modules!: GPUShaderModule[];
  async init(view: GPUBindGroupLayout) {
    const d = this.d,
      sky = d.createShaderModule({ code: this.common + skySrc }),
      cloud = d.createShaderModule({ code: this.common + cloudSrc });
    this.modules = [sky, cloud];
    const layout = d.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: 3, buffer: {} },
        { binding: 1, visibility: 2, buffer: {} },
        { binding: 2, visibility: 2, texture: {} },
        { binding: 3, visibility: 2, texture: { viewDimension: '2d-array' } },
        { binding: 4, visibility: 2, sampler: {} },
      ],
    });
    this.group = d.createBindGroup({
      layout,
      entries: [
        { binding: 0, resource: { buffer: this.frame } },
        { binding: 1, resource: { buffer: this.look } },
        { binding: 2, resource: this.air.createView() },
        { binding: 3, resource: this.clouds.createView() },
        { binding: 4, resource: d.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat' }) },
      ],
    });
    const behind = (refl: boolean) =>
      d.createRenderPipelineAsync({
        layout: d.createPipelineLayout({ bindGroupLayouts: [layout, view] }),
        vertex: { module: sky, entryPoint: 'vs' },
        fragment: {
          module: sky,
          entryPoint: 'view',
          constants: { REFL: refl ? 1 : 0 },
          targets: [{ format: HDR }, { format: 'rg16float', writeMask: refl ? 0 : 15 }],
        },
        depthStencil: { format: D, depthWriteEnabled: false, depthCompare: 'equal' },
      });
    const [front, mirror, all, paint, noise] = await Promise.all([
      behind(false),
      behind(true),
      d.createRenderPipelineAsync({
        layout: d.createPipelineLayout({ bindGroupLayouts: [layout] }),
        vertex: { module: sky, entryPoint: 'vs' },
        fragment: { module: sky, entryPoint: 'all', targets: [{ format: HDR }] },
      }),
      d.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module: cloud, entryPoint: 'vs' },
        fragment: { module: cloud, entryPoint: 'paint', targets: [{ format: 'rgba8unorm' }] },
      }),
      d.createComputePipelineAsync({ layout: 'auto', compute: { module: cloud, entryPoint: 'noise' } }),
    ]);
    this.draw = { view: front, mirror, all };
    this.paint = {
      p: paint,
      g: d.createBindGroup({
        layout: paint.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.how } },
          { binding: 1, resource: this.grain.createView() },
          {
            binding: 2,
            resource: d.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' }),
          },
        ],
      }),
    };
    const e = d.createCommandEncoder(),
      c = e.beginComputePass();
    c.setPipeline(noise);
    c.setBindGroup(0, d.createBindGroup({ layout: noise.getBindGroupLayout(0), entries: [{ binding: 3, resource: this.grain.createView() }] }));
    c.dispatchWorkgroups(16, 16, 16);
    c.end();
    d.queue.submit([e.finish()]);
  }
  /** Another light altogether: the clouds do not fade over, they are painted at once. */
  cut() {
    this.jump = true;
  }
  /** Draws the sky wherever the pass has nothing yet. */
  behind(r: GPURenderPassEncoder, mirror = false) {
    const p = mirror ? this.draw.mirror : this.draw.view;
    if (!p) return;
    r.setPipeline(p);
    r.setBindGroup(0, this.group);
    r.draw(3);
  }
  /** One frame of work: a strip of clouds, and now and then the picture of the whole sky. Returns whether that one was drawn. */
  step(e: GPUCommandEncoder, m: Mood, time: number, dirty: boolean) {
    const wind: [number, number] = [START[0] - WIND[0] * time, START[1] - WIND[1] * time];
    this.clear(m);
    this.strip(e, m, wind);
    this.wait--;
    this.write(m, wind);
    if (!dirty && !this.jump && this.wait > 0) return false;
    this.wait = FOLLOW;
    this.jump = false;
    const r = e.beginRenderPass({
      colorAttachments: [{ view: this.all.createView({ baseMipLevel: 0, mipLevelCount: 1 }), loadOp: 'clear', storeOp: 'store' }],
    });
    r.setPipeline(this.draw.all!);
    r.setBindGroup(0, this.group);
    r.draw(3);
    r.end();
    return true;
  }
  /** The air, when the sun has moved. By day its brightness is that of nature; at dusk it falls more slowly, as the eye sees it: `level` is that of the horizon. */
  private clear(m: Mood) {
    const y = m.sun[1];
    if (Math.abs(y - this.sunY) < 0.0008) return;
    this.sunY = y;
    const { data } = clearSky(y, (_, horizon) => (this.gain = Math.min(1e6, m.level / Math.max(lum(horizon), 1e-9))));
    this.d.queue.writeTexture({ texture: this.air }, data, { bytesPerRow: WIDE * 8 }, [WIDE * 2, HIGH]);
  }
  private strip(e: GPUCommandEncoder, m: Mood, wind: [number, number]) {
    const { made, order } = this;
    const key = [...m.sun, m.cloud, m.closed];
    const off = (q?: Made) => (q ? Math.hypot(...q.key.map((v, k) => v - key[k])) : 1);
    if (this.jump) {
      this.at = 0;
      this.turn(0, 0);
      this.part(e, wind, 0, 0, W, key);
      made[0] = { wind, key };
      return;
    }
    if (!this.at) made[order[2]] = { wind, key };
    const now = made[order[2]]!;
    const pace = off(made[order[1]]) > 0.012 || off(now) > 0.012 ? HASTE : CALM;
    const to = Math.min(W, this.at + Math.ceil(W / pace));
    this.part(e, now.wind, order[2], this.at, to, now.key);
    this.at = to;
    if (to < W) return;
    this.at = 0;
    this.turn(order[1], order[2]);
  }
  /** From now on `a` fades out and `b` fades in, and the one that is left gets painted. */
  private turn(a: number, b: number) {
    this.order = [a, b, [0, 1, 2].find(k => k !== a && k !== b)!];
  }
  private part(e: GPUCommandEncoder, wind: [number, number], layer: number, from: number, to: number, key: number[]) {
    const [x, y, z, cover, closed] = key;
    const light: V3 = norm([x * (1 - closed), y * (1 - closed) + closed, z * (1 - closed)]);
    const clears = clamp(1.6 - closed * 3, 0, 1) * clamp(y * 20, 0, 1);
    this.d.queue.writeBuffer(this.how, 0, new Float32Array([...light, closed, ...wind, cover, clears, W, H, 0, 0]));
    const r = e.beginRenderPass({
      colorAttachments: [{ view: this.clouds.createView({ dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 }), loadOp: 'load', storeOp: 'store' }],
    });
    r.setScissorRect(from, 0, to - from, H);
    r.setPipeline(this.paint.p);
    r.setBindGroup(0, this.paint.g);
    r.draw(3);
    r.end();
  }
  private write(m: Mood, wind: [number, number]) {
    const y = m.sun[1],
      [a, b] = this.order,
      A = this.made[a]!,
      B = this.made[b]!,
      f = this.f,
      closed = m.closed;
    const strong = Math.min(this.gain, FULL * 1.5) / Math.PI;
    const soft = (c: V3): V3 => blend(c, scale([1, 0.97, 0.96], lum(c)), 0.55 * clamp(1.4 - y * 4, 0, 1)); // less gaudy than nature at sunset
    const direct = scale(soft(sunlight(y, 1.6)), strong * 1.08);
    const dull = scale(m.horizon, 1.25);
    const night = m.lamps * 0.75;
    const ground = lum(m.sunCol) * m.sunI * Math.max(0, y) * 0.1;
    f.set([...m.sun, clamp(y * 30 + 0.3, 0, 1) * 30], 0);
    f.set([...blend(direct, dull, closed ** 0.7), closed], 4);
    f.set([...scale(soft(sunlight(y, 9)), strong * 0.42), m.haze], 8);
    f.set([...blend(m.zenith, m.horizon, 0.45), 1], 12);
    f.set([...blend(scale(m.horizon, 0.24), [ground, ground * 0.97, ground * 0.9], 0.4), a], 16);
    f.set([...m.horizon, b], 20);
    f.set([...m.zenith, this.at / W], 24);
    f.set([0.02 * night, 0.0172 * night, 0.0138 * night, m.stars], 28);
    f.set([...m.moon, m.moonI], 32);
    f.set([wind[0] - A.wind[0], wind[1] - A.wind[1], wind[0] - B.wind[0], wind[1] - B.wind[1]], 36);
    this.d.queue.writeBuffer(this.look, 0, f);
  }
}
