import { clamp, cross, dot, norm } from '../math';
/** What bodies are built with: rings of points joined to skins, smooth curves and bumps. */
export const ease = (t: number) => t * t * (3 - 2 * t);
/** Smooth curve through the rows of a table whose first column rises. */
export const curve = (t: number[][]) => (x: number) => {
  let k = 0;
  while (k < t.length - 2 && x > t[k + 1][0]) k++;
  const a = t[k],
    b = t[k + 1],
    h = b[0] - a[0],
    u = clamp((x - a[0]) / h, 0, 1),
    p = t[k - 1] ?? a,
    q = t[k + 2] ?? b;
  return a.slice(1).map((v, j) => {
    const w = b[j + 1],
      m = p === a ? w - v : ((w - p[j + 1]) / (b[0] - p[0])) * h,
      n = q === b ? w - v : ((q[j + 1] - v) / (q[0] - a[0])) * h;
    return v + u * (m + u * (3 * (w - v) - 2 * m - n + u * (2 * (v - w) + m + n)));
  });
};
export const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n);

/** colour of a surface: chosen per person, or fixed */ export const SKIN = 0,
  HAIR = 1,
  UPPER = 2,
  LOWER = 3,
  SHOE = 4,
  EXTRA = 5,
  INNER = 6,
  SOLE = 7,
  SCREEN = 8,
  /** a second colour of the trousers: no part of the body, only painted */ TRIM = 8;
export type P3 = [number, number, number];
export const sst = (a: number, b: number, x: number) => ease(clamp((x - a) / (b - a), 0, 1)),
  bell = (x: number, s: number) => Math.exp((-x * x) / (s * s));
/** one cross-section: centre, half width and depth, the two bones that move it and the share of the second, tint */
export interface Ring {
  c: number[];
  r: number[];
  a: number;
  b?: number;
  w?: number;
  t?: number;
  pull?: (x: number, z: number) => [number, number];
}
export interface How {
  seg?: number;
  /** below 1 the section is more like a box */ square?: number;
  /** left open in front, by this angle to each side */ gap?: (y: number) => number;
  /** for the shader */ x?: number;
  y?: number;
  caps?: boolean;
}
export interface Point {
  p: number[];
  e: number[];
  t: number;
}
export class Shape {
  p: number[] = [];
  e: number[] = [];
  c: number[] = [];
  u: number[] = [];
  i: number[] = [];
  /** normals that are known better than the triangles tell: point, normal, share */ known: number[][] = [];
  constructor(
    private seg: number,
    private every: number,
  ) {}
  /** Joins rings of points; they run so that the outside is outside when the rings go up. Ends get points of their own, so that hems stay sharp. */
  skin(rows: Point[][], slot: number, x = 0, y = 0, caps = true) {
    const n = rows[0].length,
      put = (q: Point) => {
        this.p.push(...q.p);
        this.e.push(...q.e, slot);
        this.c.push(q.t);
        this.u.push(x, y);
        return this.c.length - 1;
      },
      s = this.c.length;
    for (const r of rows) r.forEach(put);
    for (let r = 0; r + 1 < rows.length; r++)
      for (let k = 0; k < n; k++) {
        const m = (k + 1) % n,
          a = s + r * n;
        this.i.push(a + k, a + n + k, a + n + m, a + k, a + n + m, a + m);
      }
    if (caps)
      for (const end of [0, 1]) {
        const r = rows[end ? rows.length - 1 : 0],
          o = r.map(q => put({ ...q, t: q.t * 0.7 }));
        for (let k = 1; k + 1 < n; k++) end ? this.i.push(o[0], o[k + 1], o[k]) : this.i.push(o[0], o[k], o[k + 1]);
      }
  }
  private thin<T>(l: T[]) {
    return l.filter((_, k) => k === 0 || k === l.length - 1 || k % this.every === 0 || l.length < 5);
  }
  /** upright: every ring lies level */
  loft(rings: Ring[], slot: number, how: Partial<How> = {}) {
    const { seg = this.seg, square = 1, gap } = how,
      L = this.thin(rings);
    if (L.at(-1)!.c[1] < L[0].c[1]) L.reverse();
    this.skin(
      L.map(q => {
        const g = gap?.(q.c[1]) ?? 0,
          n = g ? seg - 2 : seg;
        return Array.from({ length: seg }, (_, k) => {
          const inner = k >= n,
            a = Math.PI / 2 + (g ? (inner ? (k === n ? -g : g) : g + (k / (n - 1)) * (Math.PI * 2 - 2 * g)) : (k / seg) * Math.PI * 2),
            C = Math.cos(a),
            S = Math.sin(a),
            x = Math.sign(C) * Math.abs(C) ** square,
            z = Math.sign(S) * Math.abs(S) ** square,
            m = inner ? 0.8 : 1,
            [b, w] = q.pull ? q.pull(x, z) : [q.b ?? q.a, q.w ?? 0];
          return {
            p: [q.c[0] + x * q.r[0] * m, q.c[1], q.c[2] + z * q.r[1] * m],
            e: [q.a, b, Math.round(w * 255)],
            t: (q.t ?? 1) * (inner ? 0.5 : g && (k === 0 || k === n - 1) ? 0.8 : 1),
          };
        });
      }),
      slot,
      how.x,
      how.y,
      how.caps,
    );
  }
  /** along a path: every ring stands square to it. r: half width along `ref`, and across it */
  tube(rings: Ring[], slot: number, ref: P3 = [1, 0, 0], how: Partial<How> = {}) {
    const { seg = this.seg, square = 1 } = how,
      L = this.thin(rings);
    this.skin(
      L.map((q, i) => {
        const a = L[Math.max(0, i - 1)].c,
          b = L[Math.min(L.length - 1, i + 1)].c,
          d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
          t = dot(ref, d),
          u = norm([ref[0] - d[0] * t, ref[1] - d[1] * t, ref[2] - d[2] * t]),
          v = cross(u, d);
        return Array.from({ length: seg }, (_, k) => {
          const A = (k / seg) * Math.PI * 2,
            C = Math.cos(A),
            S = Math.sin(A),
            x = Math.sign(C) * Math.abs(C) ** square * q.r[0],
            z = Math.sign(S) * Math.abs(S) ** square * q.r[1];
          return { p: [0, 1, 2].map(j => q.c[j] + u[j] * x + v[j] * z), e: [q.a, q.b ?? q.a, Math.round((q.w ?? 0) * 255)], t: q.t ?? 1 };
        });
      }),
      slot,
      how.x,
      how.y,
      how.caps,
    );
  }
  ball(c: number[], r: number[], bone: number, slot: number, t = 1, seg = 6, y = 0) {
    this.loft(
      [-1, -0.7, 0, 0.7, 1].map(h => ({
        c: [c[0], c[1] + h * r[1], c[2]],
        r: [r[0], r[2]].map(q => q * Math.sqrt(Math.max(0.002, 1 - h * h))),
        a: bone,
        t,
      })),
      slot,
      { seg, y },
    );
  }
  /** position, normal, what the shader draws, colour + material 36, bones + weight + slot: the layout of all other models */
  pack() {
    const n = this.p.length / 3,
      N = new Float32Array(n * 3),
      p = this.p;
    for (let k = 0; k < this.i.length; k += 3) {
      const a = this.i[k] * 3,
        b = this.i[k + 1] * 3,
        c = this.i[k + 2] * 3,
        ux = p[b] - p[a],
        uy = p[b + 1] - p[a + 1],
        uz = p[b + 2] - p[a + 2],
        vx = p[c] - p[a],
        vy = p[c + 1] - p[a + 1],
        vz = p[c + 2] - p[a + 2],
        x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx;
      N[a] += x;
      N[a + 1] += y;
      N[a + 2] += z;
      N[b] += x;
      N[b + 1] += y;
      N[b + 2] += z;
      N[c] += x;
      N[c + 1] += y;
      N[c + 2] += z;
    }
    for (const [k, x, y, z, w] of this.known) {
      const o = k * 3,
        l = (1 - w) / (Math.hypot(N[o], N[o + 1], N[o + 2]) || 1);
      N[o] = N[o] * l + x * w;
      N[o + 1] = N[o + 1] * l + y * w;
      N[o + 2] = N[o + 2] * l + z * w;
    }
    // cloth of one colour runs between the legs without a crease, although trunk and limbs are separate pieces;
    // and over the shoulders, where armhole() did not see to it
    for (const [slot, x0, y0, y1] of [...(this.known.length ? [] : [[UPPER, 0.1, 1.24, 1.47]]), [LOWER, 0, 0.72, 0.93]]) {
      const l: number[] = [];
      for (let k = 0; k < n; k++)
        if (this.e[k * 4 + 3] === slot && Math.abs(p[k * 3]) > x0 && p[k * 3 + 1] > y0 && p[k * 3 + 1] < y1) {
          const q = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1;
          for (let j = 0; j < 3; j++) N[k * 3 + j] /= q;
          l.push(k);
        }
      l.sort((a, b) => p[a * 3 + 1] - p[b * 3 + 1]);
      const soft = new Float32Array(l.length * 3),
        add = (i: number, k: number, w: number) => {
          soft[i * 3] += N[k] * w;
          soft[i * 3 + 1] += N[k + 1] * w;
          soft[i * 3 + 2] += N[k + 2] * w;
        };
      for (let i = 0; i < l.length; i++) {
        const a = l[i] * 3;
        add(i, a, 1);
        for (let j = i + 1; j < l.length; j++) {
          const b = l[j] * 3,
            y = p[b + 1] - p[a + 1];
          if (y > 0.06) break;
          const x = p[b] - p[a],
            z = p[b + 2] - p[a + 2],
            d = x * x + y * y + z * z;
          if (d > 0.0036 || N[a] * N[b] + N[a + 1] * N[b + 1] + N[a + 2] * N[b + 2] < 0) continue;
          const w = Math.exp(-d / 0.0009);
          add(i, b, w);
          add(j, a, w);
        }
      }
      l.forEach((k, i) => {
        for (let j = 0; j < 3; j++) N[k * 3 + j] = soft[i * 3 + j];
      });
    }
    const f = new Float32Array(n * 8),
      i8 = new Int8Array(f.buffer),
      u8 = new Uint8Array(f.buffer);
    for (let k = 0; k < n; k++) {
      const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1;
      for (let j = 0; j < 3; j++) {
        f[k * 8 + j] = p[k * 3 + j];
        i8[k * 32 + 12 + j] = Math.round((N[k * 3 + j] / l) * 127);
        u8[k * 32 + 24 + j] = Math.min(255, Math.round(this.c[k] * 200));
      }
      f[k * 8 + 4] = this.u[k * 2];
      f[k * 8 + 5] = this.u[k * 2 + 1];
      u8[k * 32 + 27] = 36;
      for (let j = 0; j < 4; j++) u8[k * 32 + 28 + j] = this.e[k * 4 + j];
    }
    return { v: f, i: new Uint32Array(this.i) };
  }
}
