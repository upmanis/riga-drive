// Prepares the programs of the graphics card, the painted surfaces and the twigs, before the city is there.
import { paintNeedles } from './needles';
import common from '../common.wgsl?raw';
import modelSrc from '../scene/model.wgsl?raw';
import lightSrc from '../scene/light.wgsl?raw';
import surfaceSrc from '../scene/surface.wgsl?raw';
import windowsSrc from '../scene/windows.wgsl?raw';
import lettersSrc from '../scene/letters.wgsl?raw';
import carSrc from '../scene/car.wgsl?raw';
import airfieldSrc from '../scene/airfield.wgsl?raw';
import stripSrc from '../scene/strip.wgsl?raw';
import streetSrc from '../scene/street.wgsl?raw';
import sceneSrc from '../scene.wgsl?raw';
import skySrc from '../sky.wgsl?raw';
import texSrc from '../texgen.wgsl?raw';
import postSrc from '../post.wgsl?raw';
import bounceSrc from '../bounce.wgsl?raw';
import rainSrc from '../rain.wgsl?raw';
import fountainSrc from '../fountain.wgsl?raw';
import { fountainPlan } from '../fountain';
import beaconSrc from '../beacon.wgsl?raw';
import flareSrc from '../flare.wgsl?raw';
import peopleSrc from '../people.wgsl?raw';
import roadSrc from '../road.wgsl?raw';
import wallSrc from '../wall.wgsl?raw';
import grassSrc from '../grass.wgsl?raw';
import birdSrc from '../birds.wgsl?raw';
import { PeopleDraw } from '../people';
import { GrassDraw } from '../grass';
import { FIELD, LAND } from '../world';
import { TALL, layerInks, paintSigns } from '../signs';
import { inks, posterInks } from '../citysigns';
import { HDR, D, SH } from './types';
import { RenderBase } from './base';
import { BirdsDraw } from './birds';

export class RenderPrograms extends RenderBase {
  /** Prepares what draws the city in puddles and water. It can wait until the game runs; until then they stay dark, which looks more like wet asphalt than a reflection of the sky alone. */ mirrors!: () => Promise<void>;
  protected paint!: (layer: number, size: number, to: GPUTextureView[]) => void;
  /** Everything that does not depend on the city, so that it can go on while the city is still on its way: textures, and above all the programs of the graphics card, which take seconds on a first visit. Call before init(). */
  async prepare(progress: (f: number) => void) {
    let done = 0;
    /** counts the slow steps: 9 shader modules, 30 pipelines, people, grass and birds */ const step = <T>(p: Promise<T>) =>
      p.then(v => {
        progress(++done / 39);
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
    const scene = d.createShaderModule({
        code: [
          common,
          inks(),
          layerInks(),
          posterInks(),
          modelSrc,
          lightSrc,
          surfaceSrc,
          windowsSrc,
          lettersSrc,
          airfieldSrc,
          stripSrc,
          carSrc,
          streetSrc,
          sceneSrc,
          roadSrc,
          wallSrc,
          peopleSrc,
          grassSrc,
          birdSrc,
        ].join('\n'),
      }),
      skyM = d.createShaderModule({ code: common + skySrc }),
      texM = d.createShaderModule({ code: common + texSrc }),
      bounceM = d.createShaderModule({ code: common + bounceSrc }),
      flareM = d.createShaderModule({ code: common + postSrc + flareSrc }),
      beaconM = d.createShaderModule({ code: common + postSrc + beaconSrc }),
      rainM = d.createShaderModule({ code: common + postSrc + rainSrc }),
      jetM = d.createShaderModule({ code: common + postSrc + rainSrc + fountainPlan() + '\n' + fountainSrc });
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
      later('flare', {
        layout: d.createPipelineLayout({ bindGroupLayouts: [this.L.rain] }),
        vertex: { module: flareM, entryPoint: 'vsFlare' },
        fragment: {
          module: flareM,
          entryPoint: 'fsFlare',
          targets: [{ format: this.fmt, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }],
        },
      }),
      later('beacon', {
        layout: d.createPipelineLayout({ bindGroupLayouts: [this.L.rain] }),
        vertex: { module: beaconM, entryPoint: 'vsBeacon' },
        fragment: {
          module: beaconM,
          entryPoint: 'fsBeacon',
          targets: [{ format: this.fmt, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }],
        },
        primitive: { topology: 'triangle-strip' },
      }),
      later('jet', {
        layout: d.createPipelineLayout({ bindGroupLayouts: [this.L.rain] }),
        vertex: { module: jetM, entryPoint: 'vsJet' },
        fragment: {
          module: jetM,
          entryPoint: 'fsJet',
          targets: [
            { format: this.fmt, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } },
          ],
        },
        primitive: { topology: 'triangle-strip' },
      }),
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
        this.birds.mirror(),
      ]);
      Object.assign(this.P, { refl, reflM, reflCar, reflMCar, reflCarved });
      this.mirrorOld = true;
    };
    for (const m of [this.postMod, scene, skyM, texM, bounceM, flareM, beaconM, rainM, jetM])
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
    const ads = new Worker(new URL('../sign-worker.ts', import.meta.url), { type: 'module' });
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
    this.people = new PeopleDraw(d, scene, this.L.scene, this.L.depth, this.vb);
    this.people.folder = this.folder;
    this.grass = new GrassDraw(d, scene, this.L.scene, this.L.depth, this.vb, this.T.field, this.T.land, this.S.r);
    this.birds = new BirdsDraw(d, scene, this.L.scene, this.L.depth, buffers, this.vb);
    await Promise.all([programs, ...[this.people.init(), this.grass.init(), this.birds.init()].map(step)]);
  }
  protected twigs() {
    // three squares side by side: fine winter branches, pine and spruce, drawn once to a texture; the shader dithers its alpha and the temporal filter
    // resolves it to thin twigs
    const N = 512,
      t = (this.T.twig = this.tex(N * 3, N, 'rgba8unorm', 8, 1, 0x16));
    let seed = 3;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const c = new OffscreenCanvas(N * 3, N),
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
    (['pine', 'spruce'] as const).forEach((kind, k) => {
      g.save();
      g.beginPath();
      g.rect(N * (k + 1), 0, N, N);
      g.clip();
      g.translate(N * (k + 1), 0);
      paintNeedles(kind, N, (x0, y0, x1, y1, w) => {
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      });
      g.restore();
    });
    let a = g.getImageData(0, 0, N * 3, N).data,
      n = N;
    for (let m = 0; m < 8; m++) {
      const w = n * 3;
      this.d.queue.writeTexture({ texture: t, mipLevel: m }, new Uint8Array(a), { bytesPerRow: w * 4 }, [w, n]);
      const h = n / 2,
        W = h * 3,
        b = new Uint8ClampedArray(W * h * 4);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < W; x++)
          for (let k = 0; k < 4; k++)
            b[(y * W + x) * 4 + k] =
              (a[(y * 2 * w + x * 2) * 4 + k] +
                a[(y * 2 * w + x * 2 + 1) * 4 + k] +
                a[((y * 2 + 1) * w + x * 2) * 4 + k] +
                a[((y * 2 + 1) * w + x * 2 + 1) * 4 + k]) /
              4;
      for (let i = 3; i < b.length; i += 4) b[i] = Math.min(255, b[i] * 1.06);
      a = b;
      n = h;
    }
  }
}
