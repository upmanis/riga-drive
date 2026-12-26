// Chooses what one drawing step has to draw, asks what is hidden, and draws the city once for the camera, a shadow or the mirror.
import type { TrafficView } from '../traffic';
import { boxVisible, norm, planes, type M4, type V3 } from '../math';
import { BLEND, type View, type Lod, type Cell, type Draw } from './types';
import { seenWater, type SeenWater } from './mirror';
import { ALONE, OTHERS } from './sorted';
import { RenderTiles } from './tiles';

/** metres from which on the mirror image shows a tile in its simple version */
const PLAIN = 150;

export class RenderPasses extends RenderTiles {
  protected others: TrafficView = {
    ids: [],
    first: [],
    parts: [],
    owner: [],
    lit: [],
    paint: [],
    mats: [],
    lamps: [],
    at: [],
    e36: null,
    lights: [],
    beacons: [],
  };
  /** the plane of the mirror image: x y z of its normal, minus its distance from the origin */ protected plane = [0, 1, 0, 0];
  /** Chooses the models one step has to draw, each with the detail its own distance asks for, and lines them up in one draw call per model and detail. */
  protected choose(P: number[][], eye: V3, mode: 'pre' | 'refl' | 'shadow', slot: number, reach: number, trees = reach) {
    const [ex, , ez] = eye,
      refl = mode === 'refl',
      sh = mode === 'shadow',
      S = this.spots,
      off = this.kinds.map(k => this.skip.has(k.name) || (sh && !k.shadow) || (refl && (k.name === 'bench' || k.name === 'rail' || !!k.trim)));
    for (const k of this.kinds) k.got.fill(0);
    const [ax, ay, az, aw, bx, by, bz, bw, cx, cy, cz, cw, dx, dy, dz, dw] = P.flatMap(q => {
      const l = Math.hypot(q[0], q[1], q[2]);
      return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
    }); // the sides of the view
    for (const { a, b, runs, hidden, plain } of this.cells) {
      if (!runs.length || (hidden && !sh)) continue;
      const near = Math.hypot(Math.max(a[0] - ex, 0, ex - b[0]), Math.max(a[2] - ez, 0, ez - b[2]));
      if (near > trees || !boxVisible(P, a, b)) continue;
      for (const [n, from, count] of runs) {
        const k = this.kinds[n],
          max = Math.min(k.max, k.tree ? trees : refl && plain ? 0 : reach);
        if (off[n] || near > max) continue;
        const last = k.lods.length - 1,
          max2 = max * max,
          /* the shadow of a tree must not change its shape where one sees it well: the sharpest map shows none that comes from further away */
          far = refl ? -1 : sh ? (k.tree ? [48, 40, -1][slot - 2] : slot > 2 ? -1 : Math.min(25, k.far)) : k.far,
          mid = refl || sh ? (k.tree ? 90 : -1) : k.mid,
          far2 = far < 0 ? -1 : far * far,
          mid2 = mid < 0 ? -1 : mid * mid,
          soft = k.tree && !refl && !sh,
          far3 = soft ? (far - BLEND) ** 2 : 1e12,
          mid3 = soft ? (mid - BLEND) ** 2 : 1e12;
        for (let i = from, e = from + count; i < e; i++) {
          const o = i * 6,
            X = S[o],
            Y = S[o + 1],
            Z = S[o + 2],
            r = -S[o + 3],
            x = ex - X,
            z = ez - Z,
            q = x * x + z * z;
          if (
            q > max2 ||
            (!sh && x * S[o + 4] + z * S[o + 5] < -0.6) ||
            ax * X + ay * Y + az * Z + aw < r ||
            bx * X + by * Y + bz * Z + bw < r ||
            cx * X + cy * Y + cz * Z + cw < r ||
            dx * X + dy * Y + dz * Z + dw < r
          )
            continue;
          const l = q <= far2 && !k.rough ? 0 : Math.min(last, q <= mid2 ? 1 : 2);
          k.pick[l][k.got[l]++] = i;
          if (l < last && q > (l ? mid3 : far3)) k.pick[l + 1][k.got[l + 1]++] = i;
        }
      }
    }
    const out: Draw[] = [];
    for (const k of this.kinds)
      k.lods.forEach((l, j) => {
        const n = k.got[j];
        if (n) {
          out.push({ k, l, at: this.listN, n });
          this.list.set(k.pick[j].subarray(0, n), this.listN);
          this.listN += n;
        }
      });
    return out;
  }
  /** Asks which squares are hidden behind what the depth step drew. Squares close by or out of view always count as seen. */
  protected askHidden(e: GPUCommandEncoder, vp: M4, eye: V3) {
    const A = this.ask,
      B = this.boxes,
      P = planes(vp),
      asked: Cell[] = [];
    for (const c of this.cells) {
      const o = c.id * 6;
      if (Math.hypot(Math.max(B[o] - eye[0], 0, eye[0] - B[o + 3]), Math.max(B[o + 2] - eye[2], 0, eye[2] - B[o + 5])) < 4) continue;
      const s = B.subarray(o, o + 6);
      if (asked.length < A.q.count && boxVisible(P, s as unknown as number[], s.subarray(3) as unknown as number[])) asked.push(c);
    }
    const r = e.beginRenderPass({
      colorAttachments: [],
      depthStencilAttachment: { view: this.T.depth.createView(), depthReadOnly: true },
      occlusionQuerySet: A.q,
      timestampWrites: this.time('hidden'),
    });
    r.setPipeline(this.P.box);
    r.setBindGroup(0, this.G.depth);
    r.setBindGroup(1, this.G.view, [0]);
    r.setVertexBuffer(0, A.box);
    asked.forEach(({ id }, k) => {
      r.beginOcclusionQuery(k);
      r.draw(14, 1, 0, id);
      r.endOcclusionQuery();
    });
    r.end();
    e.resolveQuerySet(A.q, 0, asked.length, A.r, 0);
    e.copyBufferToBuffer(A.r, 0, A.m, 0, asked.length * 8);
    A.busy = true;
    const cut = A.cut;
    return () =>
      A.m.mapAsync(1).then(
        () => {
          const q = new Uint32Array(A.m.getMappedRange());
          if (cut === A.cut) {
            for (const c of this.cells) c.hidden = false;
            asked.forEach((c, k) => {
              c.hidden = !q[k * 2] && !q[k * 2 + 1];
            });
          }
          A.m.unmap();
          A.busy = false;
        },
        () => {},
      );
  }
  /** What the mirror image is made of: tiles that are some way off in their simple version, which has a fiftieth of the triangles. In water nobody can tell. */
  protected reflected(eye: V3) {
    const o: Cell[] = [];
    for (const [key, { cells }] of this.parts) {
      const f = this.fars.get(key),
        t = f?.mesh,
        plain = !!f?.spare && !!t && Math.hypot(Math.max(t[2] - eye[0], 0, eye[0] - t[5]), Math.max(t[4] - eye[2], 0, eye[2] - t[7])) > PLAIN;
      for (const c of cells) c.plain = plain;
      if (plain) o.push(f);
      else o.push(...cells);
    }
    for (const c of this.fars.values()) if (!c.spare) o.push(c);
    return o;
  }
  /** a program for one material, or the one for all as long as that is not there */
  private ready(name: string) {
    return this.P[name] ?? this.P[name.replace(/Only\d+$/, '')];
  }
  protected bundle(r: GPURenderPassEncoder, vp: M4, eye: V3, mode: 'pre' | 'main' | 'refl' | 'shadow', slot: number, reach = 1e9, models = reach) {
    const t0 = this.tris;
    const P = planes(vp),
      refl = mode === 'refl',
      sh = mode === 'shadow',
      [a, b] = mode === 'pre' ? ['pre', 'preM'] : mode === 'main' ? ['main', 'mainM'] : refl ? ['refl', 'reflM'] : ['sh', 'shM'];
    r.setBindGroup(0, mode === 'main' ? this.G.main : refl ? this.G.refl : this.G.depth);
    r.setBindGroup(1, this.G.view, [slot * 256]);
    if (this.skip.has(mode)) return;
    const near = (t: number[], o: number) => Math.hypot(Math.max(t[o] - eye[0], 0, eye[0] - t[o + 3]), Math.max(t[o + 2] - eye[2], 0, eye[2] - t[o + 5]));
    const vis = (t: number[]) => boxVisible(P, t.slice(2, 5), t.slice(5, 8));
    const colour = mode === 'main' || refl;
    r.setPipeline(this.P[a]);
    r.setVertexBuffer(1, this.order);
    let on: GPUBuffer | undefined;
    const sorted: Cell[] = [];
    for (const cell of refl ? this.reflected(eye) : this.cells) {
      const { mesh: t, hidden, part: p, groups } = cell;
      if (!t || (hidden && !sh) || near(t, 2) > reach || !vis(t)) continue;
      if (colour && groups) {
        sorted.push(cell);
        continue;
      }
      if (on !== p.v) {
        r.setVertexBuffer(0, (on = p.v));
        r.setIndexBuffer(p.i, 'uint32');
      }
      r.drawIndexed(t[1], 1, t[0], 0, p.at);
      this.draws++;
      this.tris += t[1] / 3;
    }
    for (const m of sorted.length ? [...ALONE, OTHERS] : []) {
      r.setPipeline(this.ready(m === OTHERS ? a : a + 'Only' + m));
      for (const { groups, part: p } of sorted)
        for (const [of, first, n] of groups!) {
          if (of !== m) continue;
          if (on !== p.v) {
            r.setVertexBuffer(0, (on = p.v));
            r.setIndexBuffer(p.i, 'uint32');
          }
          r.drawIndexed(n, 1, first, 0, p.at);
          this.draws++;
          this.tris += n / 3;
        }
    }
    const list = mode === 'main' ? this.seen : this.choose(P, eye, mode, slot, models, refl ? Math.min(reach, 900) : models);
    if (mode === 'pre') this.seen = list;
    /* the colour step shows exactly what the depth step drew */ r.setVertexBuffer(0, this.models.v);
    r.setIndexBuffer(this.models.i, 'uint32');
    const half = sh && slot === 2;
    /* the sharpest shadow map, redrawn every frame */ for (const mask of [false, true]) {
      let on = '';
      const pipe = (name: string) => {
        if (name !== on) r.setPipeline(this.ready((on = name)));
      };
      const draw = (l: Lod, count: number, at: number, from = 0, n = l.n) => {
        r.drawIndexed(n, count, l.i0 + from, l.v0, at);
        this.draws++;
        this.tris += (n / 3) * count;
      };
      for (const { k, l, at, n } of list)
        if (k.tree) {
          pipe(!mask ? a + (colour ? k.pipe : '') : colour ? a + 'MOnly19' : a + (half ? 'H' : 'T') + (sh ? '' : k.lods.indexOf(l)));
          if (mask) draw(l, n, at, l.wood, half && l === k.lods[0] ? l.half : l.n - l.wood);
          else draw(l, n, at, 0, l.wood);
        } else if (k.mask === mask) {
          pipe((mask ? b : a) + (colour ? k.pipe : ''));
          draw(l, n, at);
        }
      if (mask)
        for (const k of this.kinds.slice(-2))
          if (!this.skip.has(k.name)) {
            pipe(b + (colour ? k.pipe : ''));
            draw(
              ((k.name === 'carBody' && this.others.e36?.open && this.kinds.find(q => q.name === 'tro_e36')) || k).lods[0],
              k.name === 'wheel' ? 4 : 1,
              k.name === 'wheel' ? 2 : 1,
            );
          }
      if (!mask)
        this.others.ids.forEach((id, j) => {
          const o = j * 8,
            A = this.others.at,
            x = A[o],
            y = A[o + 1],
            z = A[o + 2],
            r = Math.max(4, A[o + 5], A[o + 6]),
            far = Math.hypot(x - eye[0], z - eye[2]);
          if (far > Math.min(models, 450) || !boxVisible(P, [x - r, y - 0.2, z - r], [x + r, y + (r > 4 ? 6 : 3), z + r])) return;
          let next = 7 + this.others.first[j];
          for (const [part, count] of this.others.parts[j]) {
            const n = part + id,
              first = next;
            next += count;
            const k = this.kinds.find(q => q.name === n);
            if (!k || this.skip.has('traffic')) continue;
            pipe((k.clear ? b : a) + (colour ? k.pipe : ''));
            draw(k.lods[0], count, first);
          }
        });
    }
    if (!this.skip.has('people')) {
      this.people.draw(r, P, eye, mode, slot, models, n => {
        this.draws++;
        this.tris += n;
      });
      r.setBindGroup(1, this.G.view, [slot * 256]); /* the sky follows */
    }
    if (!this.skip.has('birds')) {
      this.birds.draw(r, P, eye, mode, slot, models, n => {
        this.draws++;
        this.tris += n;
      });
      r.setBindGroup(1, this.G.view, [slot * 256]);
    }
    if (!refl && !sh && !this.skip.has('grass')) {
      this.grass.draw(r, P, eye, mode === 'main', n => {
        this.draws++;
        this.tris += n;
      });
      r.setBindGroup(1, this.G.view, [slot * 256]);
    }
    this.count[mode + (sh ? slot - 2 : '')] = this.tris - t0;
  }
  protected showAll() {
    this.ask.cut++;
    for (const c of this.cells) c.hidden = false;
  }
  /** the water in view, if the mirror image is made for it, see mirror.ts */ protected seenWater?: SeenWater;
  /** from the city to the picture, when the mirror image was last drawn */ protected mirrorVP: M4 = new Float32Array(16);
  /** The mirror image must be fresh on wet roads and in the dark, where the high exposure would show an old one. In daylight dry asphalt shows only a faint blur of it, so there every third frame is enough. So it is for water, whose shader looks up where things were in the picture back then, unless the view turns and new things come in from the side. */
  protected mirrorDue(vp: M4) {
    if (this.mirrorOld || this.mood.wet > 0.1 || this.frame < 3 || this.frame % 3 === 0) return true;
    if (!this.seenWater) return this.mood.exposure > 0.8;
    const m = this.mirrorVP;
    return Math.hypot(vp[3] - m[3], vp[7] - m[7], vp[11] - m[11]) > 0.02; // how far the direction of the view has turned
  }
  /** Lays the mirror on the water, if enough of it is in view, or else along the road in front of the camera. Where the ground differs from it, the shader shifts the image, see `mirrored` in scene.wgsl. */
  protected level({ eye, at }: View, ivp: M4) {
    const seen = seenWater(this.W, this.water, ivp, eye),
      enough = this.mood.wet > 0.1 ? 0.3 : 0.02; /* a dry road mirrors next to nothing, a wet one needs the image more than some water in the distance */
    this.seenWater = seen && seen.share > enough * (this.seenWater ? 0.6 : 1) /* it does not change its mind at once */ ? seen : undefined;
    if (this.seenWater) return [0, 1, 0, -this.seenWater.y];
    const W = this.W,
      l = Math.hypot(at[0] - eye[0], at[2] - eye[2]),
      fx = l > 0.01 ? (at[0] - eye[0]) / l : 0,
      fz = l > 0.01 ? (at[2] - eye[2]) / l : 1,
      mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length,
      tilt = (v: number) => Math.max(-0.08, Math.min(0.08, v)),
      H: number[][] = [];
    let dry = true;
    for (const d of [4, 10, 20, 34])
      H.push(
        [-4, 0, 4].map(s => {
          const x = eye[0] + fx * d - fz * s,
            z = eye[2] + fz * d + fx * s;
          if (W.field(2, x, z, eye[1]) > -3 || !W.here(x, z)) dry = false;
          return W.land(x, z, eye[1]);
        }),
      );
    if (!dry) {
      const y = W.land(eye[0], eye[2], eye[1]),
        h = W.field(2, eye[0], eye[2], eye[1]) > -3 ? Math.max(y, ...H.flat().filter(v => v < eye[1] - 0.3)) : y;
      return [0, 1, 0, -Math.min(h + 0.015, eye[1] - 0.2)];
    } // the bed of the canal says nothing about its surface
    const a = tilt((mean([...H[2], ...H[3]]) - mean([...H[0], ...H[1]])) / 20),
      b = tilt((mean(H.map(q => q[2])) - mean(H.map(q => q[0]))) / 8),
      n = norm([-(a * fx - b * fz), 1, -(a * fz + b * fx)]),
      d = -(n[0] * (eye[0] + fx * 17) + n[1] * (mean(H.flat()) + 0.015) + n[2] * (eye[2] + fz * 17));
    return [...n, d - Math.min(0, n[0] * eye[0] + n[1] * eye[1] + n[2] * eye[2] + d - 0.2) * 1];
  }
}
