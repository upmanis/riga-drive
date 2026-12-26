// The page behind tools/draw-people.mjs: draws people with src/people.ts and src/people.wgsl into one picture, in the light of a bright day.
import common from '../src/common.wgsl?raw';
import model from '../src/scene/model.wgsl?raw';
import people from '../src/people.wgsl?raw';
import surface from '../src/scene/surface.wgsl?raw';
import { BONES, LOOKS, ME, act, bones, figure, pose, type Act } from '../src/body';
import { Crowd, Person } from '../src/crowd';
import { riderOf, sit } from '../src/cycle/couriers';
import { Cycle } from '../src/cycle/cycle';
import { POST } from '../src/guards';
import { EYES, gaze } from '../src/human/gaze';
import { mannerOf, type Manner } from '../src/human/manner';
import { type Kind, clips } from '../src/human/idle';
import { begin, rising } from '../src/human/rise';
import { lookAt, mul, ortho, persp, type V3 } from '../src/math';
import { FOLK, LOOK, PeopleDraw, type PeopleView } from '../src/people';
import { Vehicle, type Spec } from '../src/traffic';
import { film, type Ground, type Leg } from './film';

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
  has: '' | 'phone' | 'umbrella';
  /** ride: a courier without his bicycle; phase is the turn of the cranks, t how far a foot is on the road */ act: '' | Act | 'post' | 'ride' | /** the player, steered along `legs`, after t seconds */ 'film' | /** getting up, t seconds after they lay on their back, or with phase 1 on their belly */ 'rise';
  t: number;
  seed: number;
  time: number;
  /** their own way of walking: the number they get theirs from, 0 to 1, from tired to in a hurry; nothing: as recorded; and what of it is to be otherwise */ own?: number;
  as?: object;
  /** what they do while they stand, see src/human/idle.ts, t seconds after they began; `#` and a number: which of those recordings */ does?: string;
  /** 1 = they stand, down to 0 = they have begun to walk again */ still?: number;
  /** where the head and the shoulders are turned, to their left, rad */ look?: [number, number];
  /** somebody who stands opposite: number, what they do, for how long */ mate?: [number, string, number];
  /** it is dark, and the player's car shines at them from this many metres, from the side of the camera; only what throws its light back is seen */
  night?: number;
  /** how far the eyes are closed, and turned aside and up; nothing: as at this time */
  eyes?: number[];
  legs?: Leg[];
  ground?: Ground;
  /** any pose, as `figure` in src/body.ts takes it, and how far the head is turned */ row?: number[];
  turn?: number;
  /** where they stand and which way they face: x, y, z, yaw */ spot?: number[];
  /** how far the umbrella is raised and opened, 0 to 1 */
  open?: number;
}
/** A light like that of the game, without the city: one sun with a shadow, a sky, a pavement. */
const LIGHT = `
@group(0) @binding(40) var tS: texture_depth_2d; @group(0) @binding(41) var sS2: sampler_comparison;
fn skyOf(d: vec3f) -> vec3f { return F.sun.w * mix(vec3f(.30, .28, .25), mix(vec3f(.78, .84, .92), vec3f(.42, .58, .86), sat(d.y)), sst(-.25, .15, d.y)); }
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
  let sun = vec3f(1., .93, .82) * 2.7 * F.sun.w; let l = F.sun.xyz; let up = s.n.y * .5 + .5; let sh = shadeOf(w, N); let f0 = vec3f(.04);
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
  let c = lit(s, i.w, s.n, normalize(F.cam.xyz - i.w)); return FO(vec4f(mix(tone(c), vec3f(.8, .84, .88) * F.sun.w, sst(4., 22., length(i.w.xz))), 1.), vec2f(0.));
}`;
/** makes the large picture small */
const SMALL = `
@group(0) @binding(0) var big: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) k: u32) -> @builtin(position) vec4f { return vec4f(f32(k & 1u) * 4. - 1., f32(k >> 1u) * 4. - 1., 0., 1.); }
@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f {
  var s = vec4f(0.);
  for (var y = 0u; y < ZOOMu; y++) { for (var x = 0u; x < ZOOMu; x++) { s += textureLoad(big, vec2u(p.xy) * ZOOMu + vec2u(x, y), 0); } }
  return vec4f(s.rgb / f32(ZOOMu * ZOOMu), 1.);
}`;

/** `what`: a kind of idle.ts, and after `#` which of its recordings */
function doing(p: Person, what: string, t: number, still: number) {
  const [kind, nth = 0] = what.split('#');
  p.idle.did = [{ clip: clips(kind as Kind, !!LOOKS[p.variant].woman)[+nth], again: 0, t, share: 1 }];
  p.idle.still = still;
}

export async function draw(shots: Shot[], /** of a courier */ bicycle: Spec) {
  const ad = await navigator.gpu?.requestAdapter();
  if (!ad) throw new Error('This browser has no WebGPU here');
  const packed = 'texture-compression-bc',
    d = await ad.requestDevice({ requiredFeatures: ad.features.has(packed) ? [packed] : [] }),
    errs: string[] = [];
  d.onuncapturederror = e => errs.push(e.error.message);
  const light = LIGHT.replace('/*SKIN*/vec3f(0.)', 'fleshLight(s, l, v, sun, sh)');
  const code = `${common}\n${model}\n${surface}\n${people}\n${light}`;
  const module = d.createShaderModule({ code });
  for (const m of (await module.getCompilationInfo()).messages) if (m.type === 'error') throw new Error(`${m.message}: ${code.split('\n')[m.lineNum - 1]}`);
  const HDR: GPUTextureFormat = 'rgba16float',
    S = 2048,
    Z = 3;
  const buf = (size: number, usage: number) => d.createBuffer({ size, usage: usage | 8 });
  const send = (b: GPUBuffer, at: number, a: Float32Array | Uint32Array) => d.queue.writeBuffer(b, at, a as Float32Array<ArrayBuffer>);
  const frame = buf(65536, 64),
    views = buf(256 * 5, 64),
    shadow = d.createTexture({ size: [S, S], format: 'depth32float', usage: 20 });
  const base: GPUBindGroupLayoutEntry[] = [
      { binding: 0, visibility: 3, buffer: {} },
      { binding: 1, visibility: 2, sampler: {} },
    ],
    given: GPUBindGroupEntry[] = [
      { binding: 0, resource: { buffer: frame } },
      { binding: 1, resource: d.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 }) },
    ];
  const deep = d.createBindGroupLayout({ entries: base }),
    scene = d.createBindGroupLayout({
      entries: [
        ...base,
        { binding: 40, visibility: 2, texture: { sampleType: 'depth' } },
        { binding: 41, visibility: 2, sampler: { type: 'comparison' } },
      ],
    });
  const G0 = d.createBindGroup({ layout: deep, entries: given }),
    G1 = d.createBindGroup({
      layout: scene,
      entries: [
        ...given,
        { binding: 40, resource: shadow.createView() },
        { binding: 41, resource: d.createSampler({ compare: 'less', magFilter: 'linear', minFilter: 'linear' }) },
      ],
    });
  const eyes = d.createBindGroupLayout({ entries: [{ binding: 0, visibility: 1, buffer: { hasDynamicOffset: true } }] }),
    G2 = d.createBindGroup({ layout: eyes, entries: [{ binding: 0, resource: { buffer: views, size: 64 } }] });
  const ground = d.createRenderPipeline({
      layout: d.createPipelineLayout({ bindGroupLayouts: [scene, eyes] }),
      vertex: { module, entryPoint: 'vsG' },
      fragment: { module, entryPoint: 'fsG', targets: [{ format: HDR }, { format: 'rg16float', writeMask: 0 }] },
      primitive: { topology: 'triangle-strip' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'greater' },
    }),
    less = d.createShaderModule({ code: SMALL.replaceAll('ZOOM', String(Z)) }),
    small = d.createRenderPipeline({
      layout: 'auto',
      vertex: { module: less, entryPoint: 'vs' },
      fragment: { module: less, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] },
    });
  const D = new PeopleDraw(d, module, scene, deep, views);
  await D.init([...new Set(shots.flatMap(s => (s.mate ? [s.who, s.mate[0]] : [s.who])))]);
  await D.loaded;
  // offsets in Frame, in numbers: four matrices, three of the shadow, those of moving parts, then rows of four
  // where the matrices of the frame end: common.wgsl knows how many there are
  const REST = 16 * (4 + 3 + Number(/dynPrev: array<mat4x4f, (\d+)>/.exec(common)![1])),
    cols = Math.min(shots.length, Math.max(1, Math.floor(1990 / shots[0].w))),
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
    if (s.own !== undefined) {
      p.nimble = 1.05 + s.own * 0.6;
      p.manner = Object.assign(mannerOf(p) ?? {}, s.as) as Manner;
    }
    if (s.does) doing(p, s.does, s.t, s.still ?? 1);
    if (s.look) [p.turn, p.idle.twist] = s.look;
    if (s.open !== undefined) p.raised[1] = s.open;
    seed = s.seed * 7919;
    if (s.who === ME) crowd.wear(crowd.outfit);
    else (crowd as unknown as { dress(p: Person, k: number): void }).dress(p, 1);
    const V = crowd.view as PeopleView,
      looks = V.looks.slice(s.who === ME ? 0 : LOOK, s.who === ME ? LOOK : LOOK * 2);
    V.looks.set(looks, 0);
    gaze(s.seed, s.time, false, V.looks, EYES);
    if (s.eyes) V.looks.set(s.eyes, EYES);
    V.variant[0] = s.who;
    V.at.set([0, 0.9, 0, 1]);
    V.n = 1;
    p.turn = s.turn ?? 0;
    if (s.row) {
      [p.x, p.y, p.z, p.yaw] = s.spot ?? [0, 0, 0, 0];
      figure(p, s.row, p.J, p.foot);
      p.fists = 0.9;
    } else if (s.act === 'post') {
      p.umbrella = true;
      figure(p, POST, p.J, p.foot);
    } else if (s.act === 'ride') {
      const c = Object.assign(new Vehicle(bicycle, 0), { crank: s.phase * 2 * Math.PI, stand: s.t, cadence: s.v, rest: s.t ? 0 : -1 });
      sit(p, c, riderOf(new Cycle(c.spec, null)), world);
      figure(p, p.act!.row!, p.J, p.foot);
    } else if (s.act === 'rise') {
      pose(p, p.J, p.foot);
      const lies = s.phase ? 1 : -1;
      for (let o = 0; o < p.J.length; o += 3) [p.J[o + 1], p.J[o + 2]] = [0.12 - p.J[o + 2] * lies * 0.6, (p.J[o + 1] - 1) * lies];
      begin(
        p,
        (x, z) => [x, z],
        () => 0,
      );
      rising(p, s.t, () => 0);
      V.at.set([p.x, 0.9, p.z, 1]);
    } else if (s.act && s.act !== 'film') act(p, s.act, s.t, p.J, p.foot);
    else pose(p, p.J, p.foot);
    if (s.act && s.act !== 'rise') p.fists = 0.9;
    if (s.act === 'film') {
      const { crowd: c, walker: w } = film(s.legs!, s.ground, t => t >= s.t);
      V.bones.set(c.view.bones.subarray(0, BONES * 12));
      for (let b = 0; b < BONES; b++) {
        V.bones[b * 12 + 3] -= w.x;
        V.bones[b * 12 + 11] -= w.z;
      }
    } else bones(p, p.J, V.bones, 0, p.foot);
    if (s.mate) {
      const [variant, does, t] = s.mate,
        o = Object.assign(new Person(), { variant, time: s.time, z: 1.12, yaw: Math.PI, scale: LOOKS[variant].woman ? 0.95 : 1.02 });
      doing(o, does, t, 1);
      (crowd as unknown as { dress(p: Person, k: number): void }).dress(o, 1);
      gaze(s.seed + 9, s.time, false, V.looks, LOOK + EYES);
      V.variant[1] = variant;
      V.at.set([0, 0.9, 1.12, 1], 4);
      V.n = 2;
      pose(o, o.J, o.foot);
      bones(o, o.J, V.bones, BONES * 12, o.foot);
    }
    V.prev.set(V.bones.subarray(0, 2 * BONES * 12));
    D.update(V);
    const ahead = s.mate ? 0.56 : 0,
      mid: V3 = [0, s.at, ahead],
      c = Math.cos(s.up),
      eye: V3 = [Math.sin(s.yaw) * c * s.dist, s.at + Math.sin(s.up) * s.dist, Math.cos(s.yaw) * c * s.dist + ahead];
    const a = s.yaw + 0.75,
      sun: V3 = [Math.sin(a) * 0.72, 0.62, Math.cos(a) * 0.72],
      sl = Math.hypot(...sun),
      F = new Float32Array(16384);
    const M = mul(persp(s.fov, W / H, 0.05), lookAt(eye, mid)),
      SM = mul(ortho(1.3, 0.1, 8), lookAt([sun[0] * 4, 0.9 + sun[1] * 4, sun[2] * 4 + ahead], [0, 0.9, ahead]));
    for (const k of [0, 32, 48]) F.set(M, k);
    F.set(SM, 64);
    F.set([...eye, s.time], REST);
    F.set([sun[0] / sl, sun[1] / sl, sun[2] / sl, s.night ? 0.05 : 1], REST + 4);
    if (s.night) {
      F.set([Math.sin(s.yaw) * (s.night + 2), 0, Math.cos(s.yaw) * (s.night + 2), s.yaw + Math.PI], REST + 36);
      F.set([1], REST + 40);
    }
    send(frame, 0, F);
    send(views, 0, M);
    send(views, 512, SM);
    const tex = (format: GPUTextureFormat, usage: number, z = Z) => d.createTexture({ size: [W * z, H * z], format, usage });
    const big = tex(HDR, 20),
      way = tex('rg16float', 16),
      far = tex('depth32float', 16).createView(),
      done = tex('rgba8unorm', 17, 1),
      row = Math.ceil((W * 4) / 256) * 256;
    const back = d.createBuffer({ size: row * H, usage: 9 }),
      q = d.createCommandEncoder(),
      from: V3 = [0, 0, [0, 20, 50][s.lod]],
      none = () => {};
    const only = (view: GPUTextureView, depthClearValue: number) =>
      q.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view, depthClearValue, depthLoadOp: 'clear', depthStoreOp: 'store' } });
    const r1 = only(shadow.createView(), 1);
    r1.setBindGroup(0, G0);
    D.draw(r1, [], from, 'shadow', 2, 1e9, none);
    r1.end();
    const r2 = only(far, 0);
    r2.setBindGroup(0, G0);
    D.draw(r2, [], from, 'pre', 0, 1e9, none);
    r2.end();
    const r3 = q.beginRenderPass({
      colorAttachments: [
        { view: big.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0.8, 0.84, 0.88, 1] },
        { view: way.createView(), loadOp: 'clear', storeOp: 'discard' },
      ],
      depthStencilAttachment: { view: far, depthLoadOp: 'load', depthStoreOp: 'discard' },
    });
    r3.setBindGroup(0, G1);
    D.draw(r3, [], from, 'main', 0, 1e9, none);
    r3.setBindGroup(1, G2, [0]);
    r3.setPipeline(ground);
    r3.draw(4);
    r3.end();
    const r4 = q.beginRenderPass({ colorAttachments: [{ view: done.createView(), loadOp: 'clear', storeOp: 'store' }] });
    r4.setPipeline(small);
    r4.setBindGroup(0, d.createBindGroup({ layout: small.getBindGroupLayout(0), entries: [{ binding: 0, resource: big.createView() }] }));
    r4.draw(3);
    r4.end();
    q.copyTextureToBuffer({ texture: done }, { buffer: back, bytesPerRow: row }, [W, H]);
    d.queue.submit([q.finish()]);
    await back.mapAsync(1);
    const px = new Uint8Array(back.getMappedRange()),
      im = new ImageData(W, H);
    for (let y = 0; y < H; y++) im.data.set(px.subarray(y * row, y * row + W * 4), y * W * 4);
    pen.drawImage(await createImageBitmap(im), (n % cols) * W, Math.floor(n / cols) * H, W, H);
  }
  if (errs.length) throw new Error(errs.join('\n'));
  return cv.toDataURL('image/png');
}
