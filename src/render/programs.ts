// Prepares the programs of the graphics card, the painted surfaces and the leaves, before the city is there.
import common from '../common.wgsl?raw';
import modelSrc from '../scene/model.wgsl?raw';
import lightSrc from '../scene/light.wgsl?raw';
import surfaceSrc from '../scene/surface.wgsl?raw';
import windowsSrc from '../scene/windows.wgsl?raw';
import lettersSrc from '../scene/letters.wgsl?raw';
import carSrc from '../scene/car.wgsl?raw';
import leavesSrc from '../scene/leaves.wgsl?raw';
import airfieldSrc from '../scene/airfield.wgsl?raw';
import stripSrc from '../scene/strip.wgsl?raw';
import streetSrc from '../scene/street.wgsl?raw';
import pavingSrc from '../scene/paving.wgsl?raw';
import waterSrc from '../scene/water.wgsl?raw';
import sceneSrc from '../scene.wgsl?raw';
import { SkyDraw } from './sky';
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
import { HDR, D, SH, TREE } from './types';
import { RenderBase } from './base';
import { BirdsDraw } from './birds';
import { Glints } from './glints';
import { SPRAYS, LEVELS } from './leaves';

export class RenderPrograms extends RenderBase {
  /** Prepares what draws the city in puddles and water. It can wait until the game runs; until then they stay dark, which looks more like wet asphalt than a reflection of the sky alone. */ mirrors!: () => Promise<void>;
  /** the materials that get programs of their own, as they are named in `P`: M for those seen from both sides, Only, and the number */
  protected alone(): string[] {
    return [];
  }
  protected paint!: (layer: number, size: number, to: GPUTextureView[]) => void;
  /** Everything that does not depend on the city, so that it can go on while the city is still on its way: textures, and above all the programs of the graphics card, which take seconds on a first visit. Call before init(). */
  async prepare(progress: (f: number) => void) {
    let done = 0;
    /** counts the slow steps: 8 shader modules, 27 pipelines, the sky, people, grass and birds */ const step = <T>(p: Promise<T>) =>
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
          pavingSrc,
          leavesSrc,
          streetSrc,
          waterSrc,
          sceneSrc,
          roadSrc,
          wallSrc,
          peopleSrc,
          grassSrc,
          birdSrc,
        ].join('\n'),
      }),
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
      dp = (mask: '' | 'Mask' | 'Twig' | 'Half', sh: boolean, from = -99, to = 1e5) =>
        d.createRenderPipelineAsync({
          layout: lay(this.L.depth),
          vertex: { module: scene, entryPoint: !mask ? 'vsDepth' : mask === 'Mask' ? 'vsMask' : 'vsTwig', buffers },
          fragment: mask
            ? {
                module: scene,
                entryPoint: mask === 'Mask' ? 'fsMask' : 'fsTwig',
                constants: mask === 'Mask' ? {} : { BOOST: mask === 'Half' ? 0.35 : sh ? -0.15 : 0, EDGES: sh ? 0 : 1, FROM: from, TO: to },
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
          constants: { REFL: refl ? 1 : 0, CAR: pipe === 'Car' ? 1 : 0, ONLY: pipe === 'Carved' ? 33 : pipe.startsWith('Only') ? +pipe.slice(4) : 99 },
          targets: refl ? [{ format: HDR }, { format: 'rg16float', writeMask: 0 }] : [{ format: HDR }, { format: 'rg16float' }],
        },
        primitive: { cullMode: cull },
        depthStencil: { format: D, depthWriteEnabled: refl, depthCompare: refl ? 'greater' : 'equal' },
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
          mp('back', false, 'Car'),
          mp('none', false, 'Car'),
          mp('back', false, 'Carved'),
          dp('Twig', false, -99, TREE[0]),
          dp('Twig', false, TREE[0], TREE[1]),
          dp('Twig', false, TREE[1]),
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
          this.P.mainCar,
          this.P.mainMCar,
          this.P.mainCarved,
          this.P.preT0,
          this.P.preT1,
          this.P.preT2,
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
          ['downAll', HDR],
          ['zdown', 'r32float'],
          ['ssao', 'r8unorm', this.L.raw],
          ['blur', 'r8unorm'],
          ['taa', HDR],
          ['grow', HDR],
          ['final_', this.fmt],
        ] as [string, GPUTextureFormat, GPUBindGroupLayout?][]
      ).map(([k, f, l]) => later(k + f, this.post(k, f, l))),
      later('upAdd', this.post('up', HDR, this.L.post, { color: { srcFactor: 'constant', dstFactor: 'one-minus-constant' }, alpha: {} })),
      later('adapt', this.post('copy', HDR, this.L.post, { color: { srcFactor: 'constant', dstFactor: 'one-minus-constant' }, alpha: {} })),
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
      // one after the other, as the game runs meanwhile: until they are ready, the programs for all materials stand in, see `ready` in passes.ts
      for (const k of this.alone())
        for (const [name, cull, mirror] of [['main', 'back', false], ['refl', 'front', true]] as const)
          this.P[name + k] = await mp(k.startsWith('M') ? 'none' : cull, mirror, k.replace('M', ''));
    };
    for (const m of [this.postMod, scene, texM, bounceM, flareM, beaconM, rainM, jetM])
      for (const g of (await step(m.getCompilationInfo())).messages)
        if (g.type === 'error') throw new Error(`Shader line ${g.lineNum}:${g.linePos} ${g.message}`);
    this.T.dummyD = this.tex(1, 1, D);
    this.T.dummy = this.tex(1, 1, 'rgba8unorm', 1, 1, 0x16);
    d.queue.writeTexture({ texture: this.T.dummy }, new Uint8Array([255, 255, 255, 255]), {}, [1, 1]);
    // procedural surface textures
    this.T.A = this.tex(1024, 1024, 'rgba8unorm', 11, 13);
    this.T.B = this.tex(1024, 1024, 'rgba8unorm', 11, 13);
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
      for (let l = 0; l < 13; l++)
        this.paint(
          l,
          1024,
          [this.T.A, this.T.B].map(t => t.createView({ dimension: '2d', baseArrayLayer: l, arrayLayerCount: 1, mipLevelCount: 1 })),
        );
      this.mips(this.T.A, 13);
      this.mips(this.T.B, 13);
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
    const leaves = this.leaves();
    leaves.catch(() => {}); // reported below
    this.sky = new SkyDraw(d, this.ub, common);
    this.T.sky = this.sky.all;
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
    this.glints = new Glints(d, this.ub, this.vb, common);
    await Promise.all([programs, leaves, this.glints.init(), ...[this.people.init(), this.grass.init(), this.birds.init(), this.sky.init(this.L.view)].map(step)]);
  }
  /** The sprays of leaves on the trees, painted in a worker while the programs are prepared. */
  protected leaves() {
    this.T.twig = this.tex(SPRAYS, SPRAYS, 'rgba8unorm', LEVELS, 1, 0x16);
    const w = new Worker(new URL('./leaves-worker.ts', import.meta.url), { type: 'module' });
    return new Promise<void>((done, fail) => {
      w.onmessage = ({ data }: MessageEvent<{ sizes: Uint8Array<ArrayBuffer>[]; outlines: number[][][] }>) => {
        data.sizes.forEach((a, mipLevel) => {
          const n = SPRAYS >> mipLevel;
          this.d.queue.writeTexture({ texture: this.T.twig, mipLevel }, a, { bytesPerRow: n * 4 }, [n, n]);
        });
        this.sprays = data.outlines;
        w.terminate();
        done();
      };
      w.onerror = e => fail(new Error('leaves: ' + e.message));
    });
  }
}
