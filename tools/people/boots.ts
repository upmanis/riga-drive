import { SHOE, SOLE } from '../../src/human/cast';
import { clamp, mix } from '../../src/math';
import { Shape, sst, type Point } from './guard/shape';
/** The laced boots of police officers and of the honour guard, for avatars.mjs: the avatars have plain slippers there. They stand where a foot stood. */

/** where a foot is: the back of its heel on the ground, how it is turned (0 = forwards, to their left), its length and width, and which side */
export interface Foot {
  x: number;
  z: number;
  turn: number;
  long: number;
  wide: number;
  left: boolean;
}
/** Of the upper: how far along, half width and height, and tint. The cap over the toes lies on the rest. */
const UPPER = [
  [0.01, 0.34, 0.045, 0.9],
  [0.03, 0.55, 0.062, 1],
  [0.09, 0.66, 0.069, 1],
  [0.24, 0.69, 0.078, 1],
  [0.36, 0.73, 0.1, 1],
  [0.46, 0.83, 0.099, 1],
  [0.56, 0.92, 0.0845, 1],
  [0.66, 0.97, 0.0735, 1],
  [0.725, 0.97, 0.069, 0.5],
  [0.731, 1.0, 0.0725, 1.15],
  [0.79, 0.995, 0.07, 1.05],
  [0.88, 0.89, 0.0635, 1.05],
  [0.945, 0.68, 0.055, 1],
  [0.98, 0.42, 0.046, 1],
  [0.994, 0.14, 0.036, 0.9],
];
/** points round the upper and round the sole */ const ROUND = 12;
const OUTLINE = 26;
/** how thick the sole is under the toes, and how far the toes are lifted, m */ const THICK = 0.024;
const LIFT = 0.007;

/** `lugs`: a coarse sole, as for the street; without them a thin one of leather */
export function boots(feet: Foot[], lugs: boolean) {
  const m = new Shape(ROUND, 1);
  for (const f of feet) {
    const [S, C] = [Math.sin(f.turn), Math.cos(f.turn)];
    const side = f.left ? 1 : -1;
    const half = f.wide / 2;
    const lift = (t: number) => LIFT * sst(0.72, 1, t);
    /** the outline turns in towards the big toe */
    const bow = (t: number) => half * (0.16 * sst(0.3, 0.68, t) - 0.3 * sst(0.72, 1, t));
    /** t: along the foot, out: to its outer side, m */
    const at = (t: number, out: number, y: number) => {
      const [u, w] = [t * f.long, (out + bow(t)) * side];
      return [f.x + S * u + C * w, y, f.z + C * u - S * w];
    };
    /** joins rings of points; at the right foot they run the other way */
    const closed = (rows: Point[][], slot: number, caps: boolean) => m.skin(f.left ? rows : rows.map(r => [...r].reverse()), slot, 0, 0, caps);
    /** the third number: in how many levels of detail it is seen, 0 = all */
    const point = (p: number[], t: number, till = 0): Point => ({ p, e: [0, 0, till], t });
    const under = lugs ? THICK : 0.015;

    const ring = ([t, w, top, tint]: number[]) => {
      const low = under - 0.004 + lift(t);
      return Array.from({ length: ROUND }, (_, k) => {
        const a = -(k / ROUND) * 2 * Math.PI;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        // steep at the sides, round above
        const x = Math.sign(c) * Math.abs(c) ** (s > 0 ? 0.8 : 0.45) * (s > 0 ? 1 - 0.1 * s : 1);
        const y = s > 0 ? 0.38 + 0.62 * s ** 0.9 : 0.38 * (1 + s);
        return point(at(t, x * w * half * 0.93, low + (top + lift(t) - low) * y), tint);
      });
    };
    closed(UPPER.map(ring), SHOE, true);

    /** half of the outline of the sole: a little beyond the upper */
    const edge = (t: number) => {
      const k = Math.max(1, UPPER.findIndex(r => r[0] >= t));
      const [a, b] = [UPPER[k - 1], UPPER[k]];
      return half * 0.93 * mix(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]), 0, 1)) + 0.0015;
    };
    const rows = lugs
      ? [[0, -0.003, 0.5], [0.001, -0.001, 0.8], [0.012, 0, 0.9], [0.0125, 0.0022, 1.15], [THICK, 0.003, 1.25], [THICK + 0.0015, -0.006, 0.9]]
      : [[0, -0.001, 0.6], [0.0135, 0, 0.8], [0.015, 0.0015, 1.1], [0.0165, -0.006, 0.8]];
    const ringOf = ([y, out, tint]: number[], n: number) =>
      Array.from({ length: OUTLINE }, (_, k) => {
        // more points at the toes and the heel, where it is round
        const a = -(k / OUTLINE) * 2 * Math.PI;
        const t = 0.5 + 0.5 * Math.cos(a);
        const w = edge(clamp(t, 0.012, 0.99)) * Math.sign(Math.sin(a) || 1) * (Math.abs(Math.sin(a)) < 1e-6 ? 0 : 1);
        const notch = lugs && n < 3 && k % 2 && Math.abs(Math.sin(a)) > 0.3 ? 0.0045 : 0;
        // the heel is a block, and before it the sole does not touch the ground
        const arch = n < 2 ? 0.011 * sst(0.27, 0.29, t) * sst(0.5, 0.4, t) : 0;
        const len = 1 + (2 * out) / f.long;
        return point(at(0.5 + (t - 0.5) * len, w + Math.sign(w) * (out - notch), y + lift(t) + arch), tint);
      });
    // sharp where it meets the ground and where the upper stands on it
    closed(rows.slice(0, 2).map((r, n) => ringOf(r, n)), SOLE, true);
    closed(rows.slice(1, -1).map((r, n) => ringOf(r, n + 1)), SOLE, false);
    closed(rows.slice(-2).map((r, n) => ringOf(r, rows.length - 2 + n)), SOLE, false);

    // the laces cross over the tongue, on two strips with the eyelets
    const top = (t: number) => {
      const k = UPPER.findIndex(r => r[0] > t);
      const [a, b] = [UPPER[k - 1], UPPER[k]];
      return mix(a[2], b[2], (t - a[0]) / (b[0] - a[0])) + lift(t);
    };
    /** a band over the upper from one place to another, `w` to each side */
    const band = (t0: number, x0: number, t1: number, x1: number, w: number, high: number, tint: number, parts: number, slot = SHOE, drop = 9) => {
      const L = Math.hypot((t1 - t0) * f.long, x1 - x0);
      const [dt, dx] = [((x1 - x0) / L) * w / f.long, (((t0 - t1) * f.long) / L) * w];
      const line = Array.from({ length: parts + 1 }, (_, k) => [mix(t0, t1, k / parts), mix(x0, x1, k / parts)]);
      const row = (q: number, up: number, shade: number) =>
        line.map(([t, x]) => point(at(t + dt * q, x + dx * q, top(t + dt * q) - drop * (x + dx * q) ** 2 + up), shade, 1));
      strip(m, [row(-1, -0.001, tint * 0.6), row(-0.6, high, tint), row(0.6, high, tint), row(1, -0.001, tint * 0.6)], slot);
    };
    for (const q of [-1, 1]) band(0.665, q * 0.0125, 0.4, q * 0.0165, 0.0048, 0.0022, 0.8, 3);
    for (let k = 0; k < 4; k++) {
      const [a, b] = [0.65 - k * 0.05, 0.61 - k * 0.05];
      for (const q of [-1, 1]) band(a, q * 0.0135, b, -q * 0.0145, 0.0026, 0.004 + (q > 0 ? 0.0008 : 0), 1.2, 2, SOLE);
    }
  }
  return m.pack();
}
/** an open skin through rows of points; its outside is above */
function strip(m: Shape, rows: Point[][], slot: number) {
  const [a, b, c] = [rows[0][0].p, rows[0][1].p, rows[1][0].p];
  const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  const n = rows[0].length;
  const s = m.c.length;
  for (const r of up > 0 ? rows : [...rows].reverse())
    for (const q of r) {
      m.p.push(...q.p);
      m.e.push(...q.e, slot);
      m.c.push(q.t);
      m.u.push(0, 0);
    }
  for (let r = 0; r + 1 < rows.length; r++)
    for (let k = 0; k + 1 < n; k++) {
      const o = s + r * n + k;
      m.i.push(o, o + 1, o + n + 1, o, o + n + 1, o + n);
    }
}
/** Where a foot is, from the triangles of an avatar's shoe: those near the ground tell how it lies. */
export function footOf(points: number[][], left: boolean): Foot {
  const low = points.filter(p => p[1] < Math.min(...points.map(q => q[1])) + 0.05);
  const n = low.length;
  const [x, z] = [0, 2].map(r => low.reduce((q, p) => q + p[r], 0) / n);
  const [a, b] = [low.reduce((q, p) => q + (p[0] - x) * (p[2] - z), 0), low.reduce((q, p) => q + (p[2] - z) ** 2 - (p[0] - x) ** 2, 0)];
  const turn = Math.atan2(2 * a, b) / 2;
  const [S, C] = [Math.sin(turn), Math.cos(turn)];
  const along = low.map(p => (p[0] - x) * S + (p[2] - z) * C);
  const across = low.map(p => (p[0] - x) * C - (p[2] - z) * S);
  const [a0, a1, c0, c1] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)];
  const c = (c0 + c1) / 2;
  return { x: x + S * a0 + C * c, z: z + C * a0 - S * c, turn, long: a1 - a0, wide: c1 - c0, left };
}
