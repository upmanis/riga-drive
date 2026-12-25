// The page behind tools/draw-people.mjs: draws people of src/body.ts with src/people.wgsl into one picture, in the light of a bright day.
import common from '../src/common.wgsl?raw';
import model from '../src/scene/model.wgsl?raw';
import people from '../src/people.wgsl?raw';
import surface from '../src/scene/surface.wgsl?raw';
import { BONES, LOOKS, ME, act, bodyMesh, bones, figure, pose, type Act } from '../src/body';
import { Crowd, Person } from '../src/crowd';
import { POST } from '../src/guards';
import { lookAt, mul, ortho, persp, type V3 } from '../src/math';
import { FOLK, LOOK } from '../src/people';

interface Shot {
  who: number;
  v: number;
  phase: number;
  yaw: number;
  up: number;
  at: number;
  dist: number;
  fov: number;
  w: number;
  h: number;
  lod: number;
  has: '' | 'phone' | 'umbrella' | 'pockets';
  act: '' | Act | 'post';
  t: number;
  seed: number;
  time: number;
}
/** A light like that of the game, without the city: one sun with a shadow, a sky, a pavement. */
const LIGHT = `
@group(2) @binding(0) var tS: texture_depth_2d; @group(2) @binding(1) var sS2: sampler_comparison;
fn skyOf(d: vec3f) -> vec3f { return mix(vec3f(.30, .28, .25), mix(vec3f(.78, .84, .92), vec3f(.42, .58, .86), sat(d.y)), sst(-.25, .15, d.y)); }
fn shadeOf(w: vec3f, n: vec3f) -> f32 {
  let q = F.shadow[0] * vec4f(w + n * .006, 1.); let uv = q.xy * vec2f(.5, -.5) + .5; var s = 0.;
  for (var x = -2; x < 3; x++) { for (var y = -2; y < 3; y++) { s += textureSampleCompareLevel(tS, sS2, uv + vec2f(f32(x), f32(y)) * .0006, q.z - .0016); } }
  return s / 25.;
}
fn shade(i: VO, ff: bool) -> FO {
  let v = normalize(F.cam.xyz - i.w); var N = normalize(i.n); var T = vec3f(1., 0., 0.); if (abs(N.y) < .95) { T = normalize(cross(vec3f(0., 1., 0.), N)); }
  var s = Sf(i.c, .8, 0., N, vec3f(0.), 1., 0.); s = person(s, i, N, T, cross(N, T), 0., max(length(dpdx(i.w)), length(dpdy(i.w))));
  return FO(vec4f(tone(lit(s, i.w, N, v)), 1.), vec2f(0.));
}
fn lit(s: Sf, w: vec3f, N: vec3f, v: vec3f) -> vec3f {
  let sun = vec3f(1., .93, .82) * 2.7; let l = F.sun.xyz; let up = s.n.y * .5 + .5; let sh = shadeOf(w, N); let f0 = vec3f(.04);
  let h = normalize(v + l); let a = s.r * s.r; let nh = sat(dot(s.n, h)); let nl = sat(dot(s.n, l)); let a2 = a * a; let d = nh * nh * (a2 - 1.) + 1.;
  var c = s.a * skyOf(s.n) * mix(.35, .8, up) * s.ao + sun * sh * nl * (s.a + a2 / (PI * d * d) * .25 * (f0 + (1. - f0) * pow(1. - sat(dot(h, v)), 5.))) + s.em;
  c += /*SKIN*/vec3f(0.); let nv = sat(dot(s.n, v));
  return c + skyOf(reflect(-v, s.n)) * (f0 + (max(vec3f(1. - s.r), f0) - f0) * pow(1. - nv, 5.)) * (1. - max(s.r - .5, 0.) * 1.3) * s.ao;
}
fn tone(c: vec3f) -> vec3f { let x = c * .42; return pow(clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), vec3f(0.), vec3f(1.)), vec3f(1. / 2.2)); }
struct FO { @location(0) c: vec4f, @location(1) v: vec2f };
struct GO { @builtin(position) pos: vec4f, @location(0) w: vec3f };
@vertex fn vsG(@builtin(vertex_index) k: u32) -> GO { let p = vec3f(f32(k & 1u) * 80. - 40., 0., f32(k >> 1u) * 80. - 40.); return GO(V.m * vec4f(p, 1.), p); }
@fragment fn fsG(i: GO) -> FO {
  let q = fract(i.w.xz / .6); let g = min(min(q.x, 1. - q.x), min(q.y, 1. - q.y));
  let s = Sf(vec3f(.3, .29, .275) * mix(.6, 1., sst(.0, .012, g)), .9, 0., vec3f(0., 1., 0.), vec3f(0.), 1., 0.);
  let c = lit(s, i.w, s.n, normalize(F.cam.xyz - i.w)); return FO(vec4f(mix(tone(c), vec3f(.8, .84, .88), sst(4., 22., length(i.w.xz))), 1.), vec2f(0.));
}`;

export async function draw(shots: Shot[]) {
  const ad = await navigator.gpu?.requestAdapter();
  if (!ad) throw new Error('This browser has no WebGPU here');
  const d = await ad.requestDevice(),
    errs: string[] = [];
  d.onuncapturederror = e => errs.push(e.error.message);
  const light = LIGHT.replace('/*SKIN*/vec3f(0.)', 'fleshLight(s, l, v, sun, sh)');
  const code = `${common}\n${model}\n${surface}\n${people}\n${light}`;
  const module = d.createShaderModule({ code }),
    FMT: GPUTextureFormat = 'rgba8unorm',
    S = 2048;
  const buf = (size: number, usage: number) => d.createBuffer({ size, usage: usage | 8 });
  const send = (b: GPUBuffer, at: number, a: Float32Array | Uint32Array) => d.queue.writeBuffer(b, at, a as Float32Array<ArrayBuffer>);
  const corner: GPUVertexBufferLayout[] = [
    {
      arrayStride: 32,
      attributes: [
        { shaderLocation: 0, offset: 0, format: 'float32x3' },
        { shaderLocation: 1, offset: 12, format: 'snorm8x4' },
        { shaderLocation: 2, offset: 16, format: 'float32x2' },
        { shaderLocation: 3, offset: 24, format: 'unorm8x4' },
        { shaderLocation: 4, offset: 28, format: 'unorm8x4' },
      ],
    },
    { arrayStride: 4, stepMode: 'instance', attributes: [{ shaderLocation: 5, offset: 0, format: 'uint32' }] },
  ];
  const entry = (binding: number, visibility: number, type: GPUBufferBindingType) => ({ binding, visibility, buffer: { type } });
  const g0 = d.createBindGroupLayout({ entries: [entry(0, 3, 'uniform')] });
  const g1 = d.createBindGroupLayout({ entries: [entry(0, 1, 'uniform'), entry(2, 1, 'read-only-storage'), entry(3, 3, 'read-only-storage')] });
  const g2 = d.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: 2, texture: { sampleType: 'depth' } },
      { binding: 1, visibility: 2, sampler: { type: 'comparison' } },
    ],
  });
  const lay = (l: GPUBindGroupLayout[]) => d.createPipelineLayout({ bindGroupLayouts: l });
  const targets: GPUColorTargetState[] = [{ format: FMT }, { format: 'rg16float', writeMask: 0 }];
  const main = (vs: string, fs: string, buffers: GPUVertexBufferLayout[], topology: GPUPrimitiveTopology) =>
    d.createRenderPipeline({
      layout: lay([g0, g1, g2]),
      vertex: { module, entryPoint: vs, buffers },
      fragment: { module, entryPoint: fs, targets },
      primitive: { topology },
      multisample: { count: 4 },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' },
    });
  const body = main('vsP', 'fsP', corner, 'triangle-list'),
    ground = main('vsG', 'fsG', [], 'triangle-strip');
  const deep = d.createRenderPipeline({
    layout: lay([g0, g1]),
    vertex: { module, entryPoint: 'vsPDepth', buffers: corner },
    depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' },
  });
  const frame = buf(65536, 64),
    view = buf(64, 64),
    sunView = buf(64, 64),
    B = buf(FOLK * BONES * 96, 128),
    L = buf(FOLK * LOOK * 4, 128),
    at = buf(4, 32);
  const shadow = d.createTexture({ size: [S, S], format: 'depth32float', usage: 20 });
  const G0 = d.createBindGroup({ layout: g0, entries: [{ binding: 0, resource: { buffer: frame } }] });
  const group1 = (v: GPUBuffer) =>
    d.createBindGroup({
      layout: g1,
      entries: [
        { binding: 0, resource: { buffer: v } },
        { binding: 2, resource: { buffer: B } },
        { binding: 3, resource: { buffer: L } },
      ],
    });
  const G1 = group1(view),
    G1s = group1(sunView);
  const G2 = d.createBindGroup({
    layout: g2,
    entries: [
      { binding: 0, resource: shadow.createView() },
      { binding: 1, resource: d.createSampler({ compare: 'less', magFilter: 'linear', minFilter: 'linear' }) },
    ],
  });
  // offsets in Frame, in numbers: four matrices, three of the shadow, 641 of moving parts, then rows of four
  const REST = 16 * (4 + 3 + 641),
    cols = Math.min(shots.length, Math.max(1, Math.floor(1980 / shots[0].w))),
    W = shots[0].w,
    H = shots[0].h;
  const cv = Object.assign(document.createElement('canvas'), { width: W * cols, height: H * Math.ceil(shots.length / cols) }),
    pen = cv.getContext('2d')!;
  let seed = 1;
  const world = { groundH: () => 0 } as never,
    crowd = new Crowd(
      world,
      {} as never,
      true,
      () => true,
      () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      },
    );
  for (const [n, s] of shots.entries()) {
    const p = Object.assign(new Person(), {
      variant: s.who,
      v: s.v,
      phase: s.phase,
      time: s.time,
      scale: s.who === ME ? 1 : LOOKS[s.who].woman ? 0.95 : 1.02,
    });
    if (s.has) p[s.has] = true;
    seed = s.seed * 7919;
    if (s.who === ME) crowd.wear(crowd.outfit);
    else (crowd as unknown as { dress(p: Person, k: number): void }).dress(p, 1);
    const look = crowd.view.looks.slice(s.who === ME ? 0 : LOOK, s.who === ME ? LOOK : LOOK * 2),
      mat = new Float32Array(BONES * 12);
    if (s.act === 'post') {
      p.umbrella = true;
      figure(p, POST, p.J, p.foot);
    } else if (s.act) act(p, s.act, s.t, p.J, p.foot);
    else pose(p, p.J, p.foot);
    bones(p, p.J, mat, 0, p.foot);
    send(B, 0, mat);
    send(B, FOLK * BONES * 48, mat);
    send(L, 0, look);
    send(at, 0, new Uint32Array([0]));
    const mesh = bodyMesh(s.who === ME ? crowd.view.me : LOOKS[s.who], s.lod),
      vb = buf(mesh.v.byteLength, 32),
      ib = buf(mesh.i.byteLength, 16);
    send(vb, 0, mesh.v);
    send(ib, 0, mesh.i);
    const mid: V3 = [0, s.at, 0],
      c = Math.cos(s.up),
      eye: V3 = [Math.sin(s.yaw) * c * s.dist, s.at + Math.sin(s.up) * s.dist, Math.cos(s.yaw) * c * s.dist];
    const a = s.yaw + 0.75,
      sun: V3 = [Math.sin(a) * 0.72, 0.62, Math.cos(a) * 0.72],
      sl = Math.hypot(...sun),
      F = new Float32Array(16384);
    const M = mul(persp(s.fov, W / H, 0.05), lookAt(eye, mid)),
      SM = mul(ortho(1.3, 0.1, 8), lookAt([sun[0] * 4, 0.9 + sun[1] * 4, sun[2] * 4], [0, 0.9, 0]));
    for (const k of [0, 32, 48]) F.set(M, k);
    F.set(SM, 64);
    F.set([...eye, s.time], REST);
    F.set([sun[0] / sl, sun[1] / sl, sun[2] / sl, 1], REST + 4);
    send(frame, 0, F);
    send(view, 0, M);
    send(sunView, 0, SM);
    const z = 2,
      tex = (format: GPUTextureFormat, sampleCount: number, usage: number) => d.createTexture({ size: [W * z, H * z], format, sampleCount, usage });
    const ms = tex(FMT, 4, 16),
      mv = tex('rg16float', 4, 16),
      mz = tex('depth32float', 4, 16),
      done = tex(FMT, 1, 17),
      row = Math.ceil((W * z * 4) / 256) * 256;
    const back = d.createBuffer({ size: row * H * z, usage: 9 }),
      q = d.createCommandEncoder();
    const put = (r: GPURenderPassEncoder) => {
      r.setVertexBuffer(0, vb);
      r.setVertexBuffer(1, at);
      r.setIndexBuffer(ib, 'uint32');
      r.drawIndexed(mesh.i.length);
    };
    const r1 = q.beginRenderPass({
      colorAttachments: [],
      depthStencilAttachment: { view: shadow.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' },
    });
    r1.setPipeline(deep);
    r1.setBindGroup(0, G0);
    r1.setBindGroup(1, G1s);
    put(r1);
    r1.end();
    const r2 = q.beginRenderPass({
      colorAttachments: [
        { view: ms.createView(), resolveTarget: done.createView(), loadOp: 'clear', storeOp: 'discard', clearValue: [0.8, 0.84, 0.88, 1] },
        { view: mv.createView(), loadOp: 'clear', storeOp: 'discard' },
      ],
      depthStencilAttachment: { view: mz.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' },
    });
    r2.setBindGroup(0, G0);
    r2.setBindGroup(1, G1);
    r2.setBindGroup(2, G2);
    r2.setPipeline(ground);
    r2.draw(4);
    r2.setPipeline(body);
    put(r2);
    r2.end();
    q.copyTextureToBuffer({ texture: done }, { buffer: back, bytesPerRow: row }, [W * z, H * z]);
    d.queue.submit([q.finish()]);
    await back.mapAsync(1);
    const px = new Uint8Array(back.getMappedRange()),
      im = new ImageData(W * z, H * z);
    for (let y = 0; y < H * z; y++) im.data.set(px.subarray(y * row, y * row + W * z * 4), y * W * z * 4);
    pen.drawImage(await createImageBitmap(im), (n % cols) * W, Math.floor(n / cols) * H, W, H);
  }
  if (errs.length) throw new Error(errs.join('\n'));
  return cv.toDataURL('image/png');
}
