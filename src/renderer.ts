// Draws a picture: the light and size of it, and all steps in their order. The rest of the renderer is in render/, see render/base.ts.
import { WATER_DROPS, fountainSeen } from './fountain';
import { photos } from './materials';
import type { World } from './world';
import { SignStore } from './signstore';
import { invert, lookAt, mul, norm, ortho, persp, type M4, type V3 } from './math';
import { BEACONS, type Mood, type View, type CarState, HDR, type Kind, D, SH, NEAR, DYN, OWN, INST, DROPS, SPLASHES, STREAK, LENS, MODELS } from './render/types';
import { cutBelow } from './render/mirror';
import { RenderPasses } from './render/passes';
export type { CarState, Geometry, Mood, View } from './render/types';

export class Renderer extends RenderPasses {
  protected sceneBG!: (ao: GPUTextureView, refl: GPUTextureView, gi: GPUTextureView) => GPUBindGroup;
  protected O = Object.fromEntries(
    ['cam', 'sun', 'sunCol', 'zenith', 'horizon', 'glow', 'par', 'res', 'world', 'car', 'carI', 'splits', 'out', 'traffic'].map((k, i) => [
      k,
      OWN * 16 + i * 4,
    ]),
  ) as Record<'cam' | 'sun' | 'sunCol' | 'zenith' | 'horizon' | 'glow' | 'par' | 'res' | 'world' | 'car' | 'carI' | 'splits' | 'out' | 'traffic', number>;
  protected lastEye?: V3;
  /** speed of the camera, for the slant of the rain */ protected drift: V3 = [0, 0, 0];
  protected seenAt = 0;
  /** seconds since the last picture */ private dt = 0;
  /** the time of the game, for the clocks in its streets */ hour = 0;
  /** the rest, once prepare() is done and the city is there */
  init(W: World) {
    const d = this.d,
      H = W.head,
      u8 = (o: number, n: number) => new Uint8Array(W.buf, W.base + o, n);
    this.W = this.grass.W = W;
    {
      const w = H.signs?.w ?? 8,
        h = H.signs?.h ?? 8;
      this.T.city = this.tex(w, h, 'rgba8unorm', H.signs ? 6 : 1, 1, 0x16);
      this.store = new SignStore(w, h);
      this.store.take(8, 8);
    } // street plates, house numbers, businesses, posters: painted tile by tile. The first corner stays dark, for signs without a place
    const gridB = (this.gridB = d.createBuffer({ size: 36 * 1024 * 16, usage: 136 })),
      lightB = (this.lightB = d.createBuffer({ size: 36 * Math.max(1, H.max.lights) * 16, usage: 136 })); // up to 8 strongest lamps per 8 m cell
    this.glints.lamps(lightB);
    const cfg: Record<string, Partial<Kind>> = {
      ...Object.fromEntries(Array.from({ length: 8 }, (_, k) => ['signal' + k, { max: 260 }])),
      planter: { max: 160 },
      sgNoEntry: { max: 200 },
      sgPedestrians: { max: 200 },
      sgNoStop: { max: 200 },
      sgOneway: { max: 200 },
      sgCross: { max: 200 },
      sgBus: { max: 200 },
      shop: { far: 90 },
      door: { max: 260 },
      lampMast: { max: 500 },
      lampHeritage: { max: 260 },
      bench: { max: 110, shadow: false },
      rail: { max: 260 },
      monument: { far: 45, mid: 190 },
      apsara: { far: 75 },
      kolColumn: { far: 45, max: 260 },
    };
    this.setup(W, cfg, u8);
    this.G.view = d.createBindGroup({
      layout: this.L.view,
      entries: [
        { binding: 0, resource: { buffer: this.vb, size: 64 } },
        { binding: 1, resource: { buffer: this.placed } },
      ],
    });
    this.sceneBG = (ao, refl, gi) =>
      d.createBindGroup({
        layout: this.L.scene,
        entries: [
          { binding: 0, resource: { buffer: this.ub } },
          { binding: 1, resource: this.S.r },
          { binding: 2, resource: this.S.c },
          { binding: 3, resource: this.S.s },
          ...[this.T.shadow.createView(), this.T.A.createView(), this.T.B.createView(), this.T.sky.createView(), this.T.field.createView(), ao, refl].map(
            (resource, k) => ({ binding: 4 + k, resource }),
          ),
          { binding: 11, resource: { buffer: gridB } },
          { binding: 12, resource: { buffer: lightB } },
          { binding: 13, resource: this.T.dense.createView() },
          { binding: 14, resource: this.T.twig.createView() },
          { binding: 15, resource: this.T.sign.createView() },
          { binding: 16, resource: gi },
          { binding: 17, resource: this.T.city.createView() },
          ...this.people.blood,
          { binding: 20, resource: this.T.land.createView() },
        ],
      });
    this.T.black = this.tex(1, 1, 'rgba8unorm', 1, 1, 6);
    this.G.refl = this.sceneBG(this.T.dummy.createView(), this.T.dummy.createView(), this.T.black.createView());
    this.mon = H.monument;
    this.fu.set([...H.origin, ...H.size], this.O.world);
  }
  /** photos in place of the painted surfaces, once they are here; see materials.ts */
  async photos() {
    const t = await photos(this.d, this.paint, 13),
      old = [this.T.A, this.T.B],
      V = (k: string) => this.T[k].createView();
    this.T.A = t.A;
    this.T.B = t.B;
    this.G.refl = this.sceneBG(V('dummy'), V('dummy'), V('black'));
    if (this.G.main) this.G.main = this.sceneBG(V('ao'), V('refl'), V('gi'));
    this.mirrorOld = true;
    old.forEach(o => o.destroy());
  }
  /** sunrise or sunset: shadow maps and bounced light are for something else from now on, though the picture hardly changes */ private turned = false;
  /** `smooth` keeps the picture collected so far, for light that changes little by little */
  setMood(m: Mood, smooth = false) {
    const sunlit = (q?: Mood) => !!q && q.sunI > 0 && q.shadow > 0;
    if (!smooth) {
      this.frame = 0;
      this.sky?.cut();
    } else if (sunlit(this.mood) !== sunlit(m)) this.turned = this.mirrorOld = true;
    this.mood = m;
    this.skyDirty = true;
  }
  protected resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2),
      cw = Math.max(1, Math.round(this.cv.clientWidth * dpr)),
      ch = Math.max(1, Math.round(this.cv.clientHeight * dpr));
    const w = Math.max(16, Math.round((cw * this.scale) / dpr) & ~1),
      h = Math.max(16, Math.round((ch * this.scale) / dpr) & ~1);
    const O = Math.max(this.scale, Math.min(this.out, dpr)),
      full = O <= this.scale * 1.02,
      ow = full ? w : Math.max(16, Math.round((cw * O) / dpr) & ~1),
      oh = full ? h : Math.max(16, Math.round((ch * O) / dpr) & ~1),
      again = ow !== this.ow || oh !== this.oh;
    if (w === this.w && h === this.h && !again) return;
    if (this.cv.width !== ow || this.cv.height !== oh) {
      this.cv.width = ow;
      this.cv.height = oh;
    }
    this.w = w;
    this.h = h;
    this.ow = ow;
    this.oh = oh;
    this.mirrorOld = true;
    if (again) this.frame = 0;
    for (const k of ['hdr', 'vel', 'depth', 'aoRaw', 'ao', 'refl', 'reflD', 'reflV', ...(again ? ['h0', 'h1'] : []), 'g0', 'g1', 'gi', 'z'])
      this.T[k]?.destroy();
    /* soft light needs no more points on a dense screen than on a normal one */ const dense = this.scale > 1.4,
      a = dense ? 3 : 2,
      b = dense ? 4 : 2,
      m = dense ? 3 : 2,
      z = dense ? 4 : 2;
    if (again) this.bloom.forEach(t => t.destroy());
    const T = this.T;
    T.hdr = this.tex(w, h, HDR);
    T.vel = this.tex(w, h, 'rg16float');
    T.depth = this.tex(w, h, D);
    T.z = this.tex(w / z, h / z, 'r32float');
    T.aoRaw = this.tex(w / a, h / a, 'r8unorm');
    T.ao = this.tex(w / a, h / a, 'r8unorm');
    T.refl = this.tex(w / m, h / m, HDR, 6);
    T.reflD = this.tex(w / m, h / m, D);
    T.reflV = this.tex(w / m, h / m, 'rg16float');
    if (again) {
      T.h0 = this.tex(ow, oh, HDR);
      T.h1 = this.tex(ow, oh, HDR);
    }
    for (const k of ['g0', 'g1', 'gi']) T[k] = this.tex(w / b, h / b, HDR);
    T.glare ??= this.tex(4, 4, HDR);
    if (again) this.bloom = [1, 2, 3, 4, 5, 6].map(k => this.tex(ow >> k, oh >> k, HDR));
    const bg = (...a: Parameters<Renderer['pe']>) => this.d.createBindGroup({ layout: this.L.post, entries: this.pe(...a) }),
      V = (t: GPUTexture) => t.createView();
    this.G.main = this.sceneBG(V(T.ao), V(T.refl), V(T.gi));
    for (const k of [0, 1]) {
      const o = V(k ? T.g0 : T.g1),
        n = V(k ? T.g1 : T.g0);
      this.G['bo' + k] = this.d.createBindGroup({
        layout: this.P.bouncefs.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.ub } },
          { binding: 1, resource: T.shadow.createView() },
          { binding: 2, resource: V(T.depth) },
          { binding: 3, resource: o },
          { binding: 4, resource: this.S.c },
        ],
      });
      this.G['bs' + k] = this.d.createBindGroup({ layout: this.P.bouncesoft.getBindGroupLayout(0), entries: [{ binding: 3, resource: n }] });
    }
    this.G.zdown = bg(V(T.dummy), V(T.dummy), V(T.dummy), V(T.depth));
    this.G.ssao = this.d.createBindGroup({ layout: this.L.raw, entries: this.pe(V(T.z), V(T.dummy), V(T.dummy), V(T.depth)) });
    this.G.blur = bg(V(T.aoRaw));
    this.G.taa0 = bg(V(T.hdr), V(T.h1), V(T.vel), V(T.depth));
    this.G.taa1 = bg(V(T.hdr), V(T.h0), V(T.vel), V(T.depth));
    for (const k of [0, 1]) {
      this.G['b' + k] = bg(V(k ? T.h1 : T.h0));
      this.G['f' + k] = bg(V(k ? T.h1 : T.h0), V(this.bloom[0]), V(T.glare));
    }
    this.G.rain = this.d.createBindGroup({ layout: this.L.rain, entries: this.pe(V(T.dummy), V(T.dummy), V(this.bloom[5]), V(T.depth)) });
    for (let k = 0; k < 6; k++) this.G['bl' + k] = bg(V(this.bloom[k]));
    this.G.adapt = bg(V(this.bloom[5]));
  }
  render(v: View, car: CarState, others = this.others) {
    this.others = others;
    const mats = [...car.mats, car.mats[0] /* a spare place */, ...others.mats];
    if (this.lastEye && Math.hypot(v.eye[0] - this.lastEye[0], v.eye[2] - this.lastEye[2]) > 5) {
      this.frame = 0;
      this.showAll();
      this.lastEye = v.eye;
    }
    {
      const dt = car.time - this.seenAt,
        p = this.lastEye ?? v.eye;
      if (dt > 0) this.drift = this.drift.map((q, k) => q + ((v.eye[k] - p[k]) / Math.max(dt, 0.004) - q) * Math.min(1, dt * 12)) as V3;
      this.seenAt = car.time;
      this.dt = Math.max(0, dt);
    }
    this.lastEye = v.eye; // a camera cut: drop the history
    this.resize();
    const d = this.d,
      M = this.mood,
      f = this.fu,
      O = this.O,
      w = this.w,
      h = this.h;
    this.tris = this.draws = 0;
    this.listN = MODELS;
    const view = lookAt(v.eye, v.at),
      proj = persp(v.fov, w / h, 0.12),
      vpNJ = mul(proj, view);
    const hal = (i: number, b: number) => {
        let r = 0,
          q = 1;
        while (i) {
          q /= b;
          r += q * (i % b);
          i = (i / b) | 0;
        }
        return r;
      },
      j = (this.frame % (this.ow > this.w ? 32 : 16)) + 1,
      pj = new Float32Array(proj);
    pj[8] = (-(hal(j, 2) - 0.5) * 2) / w;
    pj[9] = (-(hal(j, 3) - 0.5) * 2) / h;
    const vp = mul(pj, view),
      sd = norm(M.sun),
      top: V3 = M.sunI > 0 ? sd : norm([0.05, 1, 0.03]); /* without sun the maps look at the sky overhead */
    const mirror = this.mirrorDue(vpNJ);
    if (mirror) {
      this.plane = this.level(v, invert(vpNJ));
      this.mirrorVP = vpNJ;
    }
    const [nx, ny, nz, nd] = this.plane,
      mir = new Float32Array([
        1 - 2 * nx * nx,
        -2 * nx * ny,
        -2 * nx * nz,
        0,
        -2 * nx * ny,
        1 - 2 * ny * ny,
        -2 * ny * nz,
        0,
        -2 * nx * nz,
        -2 * ny * nz,
        1 - 2 * nz * nz,
        0,
        -2 * nd * nx,
        -2 * nd * ny,
        -2 * nd * nz,
        1,
      ]),
      flat = mul(vpNJ, mir),
      rvp = this.seenWater ? cutBelow(flat, this.seenWater.y + 0.01) : flat,
      floor = this.W.land(v.eye[0], v.eye[2]);
    const fwd = norm([v.at[0] - v.eye[0], v.at[1] - v.eye[1], v.at[2] - v.eye[2]]),
      every = [1, 3, 15] /* with the mirror on frames 0, 3, 6…, no two of the slow steps share a frame */,
      due = every.map((n, k) => M.shadow > 0 && (this.frame < 3 || this.turned || this.frame % n === k % n)),
      sv: M4[] = [15, 62, 230].map((r, k) => {
        if (!due[k] && this.sv[k]) return this.sv[k];
        const o = r * [0.75, 0.45, 0][k],
          c: V3 = [v.eye[0] + fwd[0] * o, floor, v.eye[2] + fwd[2] * o],
          vw = lookAt([c[0] + top[0] * 500, c[1] + top[1] * 500, c[2] + top[2] * 500], c),
          p = ortho(r, 1, 1000),
          m = mul(p, vw),
          tx = (m[12] * SH) / 2,
          ty = (m[13] * SH) / 2;
        m[12] += ((Math.round(tx) - tx) * 2) / SH;
        m[13] += ((Math.round(ty) - ty) * 2) / SH;
        return m;
      });
    this.sv = sv;
    f.set(vp, 0);
    f.set(invert(vp), 16);
    f.set(vpNJ, 32);
    f.set(this.prevVP ?? vpNJ, 48);
    sv.forEach((m, k) => f.set(m, 64 + k * 16));
    mats.forEach((m, k) => {
      const q = this.prevDyn[k];
      f.set(q && Math.hypot(q[12] - m[12], q[14] - m[14]) < 5 ? q : m, 112 + k * 16);
    });
    const beacons = Math.min(BEACONS, others.beacons.length / 4);
    f.fill(0, O.traffic, O.traffic + NEAR * 8);
    others.lit
      .map(j => ({ o: j * 8, d: Math.hypot(others.at[j * 8] - v.eye[0], others.at[j * 8 + 2] - v.eye[2]) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, NEAR)
      .forEach(({ o }, j) => f.set(others.at.slice(o, o + 8), O.traffic + j * 8));
    f.set(others.lights, O.traffic + NEAR * 8);
    f.set(this.plane, O.traffic + NEAR * 8 + 8);
    f.set(
      [M.rain, 1.1, -0.6, STREAK, ...this.drift, M.fill, ...car.focus, +others.at.some((s, k) => k % 8 === 7 && s >= 4), +car.own, M.sunI > 0 ? 0 : M.dome, v.lens ?? LENS, beacons],
      O.traffic + NEAR * 8 + 12,
    );
    f.set(others.beacons.slice(0, beacons * 4), O.traffic + NEAR * 8 + 28);
    f.set(this.mirrorVP, O.traffic + NEAR * 8 + 28 + BEACONS * 4);
    f[O.traffic + NEAR * 8 + 44 + BEACONS * 4] = this.hour;
    f.set([...v.eye, car.time], O.cam);
    f.set([...sd, M.sunI], O.sun);
    f.set([...M.sunCol, M.shadow], O.sunCol);
    f.set([...M.zenith, M.cloud], O.zenith);
    f.set([...M.horizon, M.haze], O.horizon);
    f.set([...M.glow, M.stars], O.glow);
    f.set([M.wet, M.lamps, M.lit, M.exposure], O.par);
    f.set([w, h, 1 / w, 1 / h], O.res);
    f.set([...car.pos, car.yaw], O.car);
    f.set([car.lights, car.brake, car.reverse, this.frame], O.carI);
    f.set([...this.mon, M.contrast ?? 1, M.colour ?? 1.28], O.splits);
    f.set([this.ow, this.oh, hal(j, 2) - 0.5, 0.5 - hal(j, 3)], O.out);
    d.queue.writeBuffer(this.ub, 0, f);
    const vb = new Float32Array(64 * 6);
    [vp, rvp, ...sv].forEach((m, k) => vb.set(m, k * 64));
    d.queue.writeBuffer(this.vb, 0, vb);
    const di = new Float32Array(16 * (DYN - 1)),
      du = new Uint8Array(di.buffer);
    mats.forEach((m, k) => {
      di.set([m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14]], k * 16);
      du.fill(255, k * 64 + 48, k * 64 + 52);
      {
        const c = k < 6 ? null : others.paint[k - 6];
        if (c) du.set(c, k * 64 + 48);
      }
      di[k * 16 + 13] = k < 6 ? 0 : others.lamps[others.owner[k - 6]];
      di[k * 16 + 14] = k + 1;
    });
    d.queue.writeBuffer(this.placed, INST, di);
    const e = d.createCommandEncoder(),
      V = (t: GPUTexture, m = 0) => t.createView({ baseMipLevel: m, mipLevelCount: 1 }),
      ts = this.ts && !this.ts.busy ? this.ts : undefined;
    if (this.sky.step(e, M, car.time, this.skyDirty)) this.mips(this.T.sky, 1, e);
    this.skyDirty = false;
    this.names = [];
    this.tq = ts?.q;
    if (M.shadow > 0)
      for (let k = 0; k < 3; k++) {
        if (!due[k]) continue;
        /* sun and city are static, so wide cascades refresh rarely */ const r = e.beginRenderPass({
          colorAttachments: [],
          depthStencilAttachment: {
            view: this.T.shadow.createView({ dimension: '2d', baseArrayLayer: k, arrayLayerCount: 1 }),
            depthClearValue: 1,
            depthLoadOp: 'clear',
            depthStoreOp: 'store',
          },
          timestampWrites: this.time('shadow' + k),
        });
        this.bundle(r, sv[k], v.eye, 'shadow', 2 + k, [70, 130, 320][k]);
        r.end();
      }
    {
      const r = e.beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: { view: V(this.T.depth), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' },
        timestampWrites: this.time('depth'),
      });
      this.bundle(r, vp, v.eye, 'pre', 0);
      r.end();
    }
    if (this.skip.has('hidden')) this.showAll();
    const answer = this.ask.busy || this.skip.has('hidden') ? undefined : this.askHidden(e, vp, v.eye);
    this.quad(e, this.fsq('zdown', 'r32float'), this.G.zdown, [V(this.T.z)]);
    this.quad(e, this.fsq('ssao', 'r8unorm', this.L.raw), this.G.ssao, [V(this.T.aoRaw)], 'ao');
    this.quad(e, this.fsq('blur', 'r8unorm'), this.G.blur, [V(this.T.ao)], 'aoBlur');
    if ((M.sunI > 0 || M.dome > 0) && M.shadow > 0) {
      const k = this.flip;
      this.quad(e, this.P.bouncefs, this.G['bo' + k], [V(k ? this.T.g1 : this.T.g0)], 'bounce');
      this.quad(e, this.P.bouncesoft, this.G['bs' + k], [V(this.T.gi)], 'bounceSoft');
    } else if (!this.frame || this.turned) e.beginRenderPass({ colorAttachments: [{ view: V(this.T.gi), loadOp: 'clear', storeOp: 'store' }] }).end();
    if (mirror) {
      this.mirrorOld = false;
      const r = e.beginRenderPass({
        colorAttachments: [
          { view: V(this.T.refl), loadOp: 'clear', storeOp: 'store' },
          { view: V(this.T.reflV), loadOp: 'clear', storeOp: 'discard' },
        ],
        depthStencilAttachment: { view: V(this.T.reflD), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' },
        timestampWrites: this.time('mirror'),
      });
      if (this.P.refl) {
        this.bundle(r, rvp, v.eye, 'refl', 1, this.seenWater?.wide ? 1500 : 260, 260);
        this.sky.behind(r, true);
        if (M.lamps > 0.01 && !this.skip.has('glints')) this.glints.draw(r, true, 1);
      }
      r.end();
      this.mips(this.T.refl, 1, e, 'downAll');
    }
    {
      const r = e.beginRenderPass({
        colorAttachments: [
          { view: V(this.T.hdr), loadOp: 'clear', storeOp: 'store' },
          { view: V(this.T.vel), loadOp: 'clear', storeOp: 'store' },
        ],
        depthStencilAttachment: { view: V(this.T.depth), depthReadOnly: true },
        timestampWrites: this.time('main'),
      });
      this.bundle(r, vp, v.eye, 'main', 0);
      this.sky.behind(r);
      if (M.lamps > 0.01 && !this.skip.has('glints')) this.glints.draw(r, false, 0);
      r.end();
    }
    const n = this.flip;
    this.quad(e, this.fsq(this.ow > this.w ? 'grow' : 'taa', HDR), n ? this.G.taa1 : this.G.taa0, [V(n ? this.T.h1 : this.T.h0)], 'taa');
    this.flip ^= 1;
    this.quad(e, this.fsq('down', HDR), this.G['b' + n], [V(this.bloom[0])], 'bloom');
    for (let k = 1; k < 6; k++) this.quad(e, this.fsq('down', HDR), this.G['bl' + (k - 1)], [V(this.bloom[k])]);
    for (let k = 5; k > 0; k--) {
      const r = e.beginRenderPass({ colorAttachments: [{ view: V(this.bloom[k - 1]), loadOp: 'load', storeOp: 'store' }] });
      r.setPipeline(this.P.upAdd);
      r.setBlendConstant([0.6, 0.6, 0.6, 1]);
      r.setBindGroup(0, this.G['bl' + k]);
      r.draw(3);
      r.end();
    }
    {
      const r = e.beginRenderPass({ colorAttachments: [{ view: V(this.T.glare), loadOp: 'load', storeOp: 'store' }] }),
        part = this.frame < 4 ? 1 : 1 - Math.exp(-this.dt * 3.5);
      r.setPipeline(this.P.adapt);
      r.setBlendConstant([part, part, part, part]);
      r.setBindGroup(0, this.G.adapt);
      r.draw(3);
      r.end();
    } // what the exposure goes by follows the picture within half a second, as an eye does
    this.quad(
      e,
      this.fsq('final_', this.fmt),
      this.G['f' + n],
      [this.ctx.getCurrentTexture().createView()],
      'final',
      r => {
        if (fountainSeen(v.eye) && !this.skip.has('fountain')) {
          r.setBindGroup(0, this.G.rain);
          r.setPipeline(this.P.jet);
          r.draw(4, WATER_DROPS);
        }
        if (M.rain > 0 && !this.skip.has('rain')) {
          r.setBindGroup(0, this.G.rain);
          r.setPipeline(this.P.rainDrop);
          r.draw(4, Math.ceil(DROPS * M.rain));
          r.setPipeline(this.P.rainSplash);
          r.draw(4, Math.ceil(SPLASHES * M.rain));
        }
        if (M.sunI > 0 && !this.skip.has('flare')) {
          r.setBindGroup(0, this.G.rain);
          r.setPipeline(this.P.flare);
          r.draw(3);
        }
        if (beacons && !this.skip.has('beacon')) {
          r.setBindGroup(0, this.G.rain);
          r.setPipeline(this.P.beacon);
          r.draw(4, beacons * 4);
        }
      },
    );
    this.tq = undefined;
    if (ts) {
      e.resolveQuerySet(ts.q, 0, this.names.length * 2, ts.r, 0);
      e.copyBufferToBuffer(ts.r, 0, ts.m, 0, 512);
    }
    d.queue.writeBuffer(this.order, 0, this.list, 0, this.listN);
    d.queue.submit([e.finish()]);
    answer?.();
    if (ts) {
      ts.busy = true;
      const names = this.names;
      ts.m.mapAsync(1).then(
        () => {
          const q = new BigInt64Array(ts.m.getMappedRange());
          let a = q[0],
            b = q[1];
          names.forEach((n, k) => {
            const ms = Number(q[k * 2 + 1] - q[k * 2]) / 1e6;
            if (q[k * 2] < a) a = q[k * 2];
            if (q[k * 2 + 1] > b) b = q[k * 2 + 1];
            if (ms >= 0 && ms < 500) this.prof[n] = n in this.prof ? this.prof[n] * 0.9 + ms * 0.1 : ms;
          });
          const ms = Number(b - a) / 1e6;
          if (ms > 0 && ms < 500) this.gpuMs = this.gpuMs ? this.gpuMs * 0.9 + ms * 0.1 : ms;
          ts.m.unmap();
          ts.busy = false;
        },
        () => {},
      );
    }
    this.prevVP = vpNJ;
    this.prevDyn = mats;
    this.frame++;
    this.turned = false;
  }
}
