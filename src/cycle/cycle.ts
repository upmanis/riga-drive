// A bicycle that somebody can ride: its place, its moving parts and the points where a rider holds it. How it rides is in ride.ts, the rider in rider.ts.
import { clamp, cross, mul, norm, type M4, type V3 } from '../math';
import type { Spec } from '../traffic';

/** SPEC.bike of tools/traffic/bicycles.mjs */
export interface CycleShape {
  /** middle of the cranks: y, z; their length; how far out the pedals are; at which angle the cranks are modelled */
  hub: [number, number];
  crank: number;
  pedal: number;
  lead: number;
  /** what it steers around: a place on it and its direction */ head: [V3, V3];
  /** joints of a seated rider's hips, and top of the saddle: y, z */ hips: [number, number];
  saddle: [number, number];
  /** the left end of the handlebar */ grip: V3;
  /** where the leg it stands on is bolted to the frame */ leg: V3;
}
/** models of a bicycle after its frame, in the order of matrices() */
export const PIECES: [string, number][] = [
  ['trh_', 1],
  ['trw_', 1],
  ['trb_', 1],
  ['trc_', 1],
  ['tri_', 1],
];
/** how far it leans to its left on its leg, radians: the end of the leg is .19 m out and .022 m below the wheels, see tools/traffic/bicycles.mjs */
export const PROPPED = 0.115;

const turn = (a: number): V3 => [0, Math.cos(a), Math.sin(a)];

export class Cycle {
  /** the point on the road midway between the wheels */ x = 0;
  y = 0;
  z = 0;
  /** its axes in the world: to its left, up, forwards */ R = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  /** the handlebar, to the left */ steer = 0;
  /** turns of the wheels, radians */ front = 0;
  back = 0;
  /** place of the left pedal, 0 at the top */ crank = 0;
  /** the leg it stands on: 0 folded, 1 out */ leg = 0;
  readonly shape: CycleShape;

  constructor(
    readonly spec: Spec,
    readonly paint: number[] | null,
  ) {
    this.shape = spec.bike!;
  }
  /** which way it points, also when it lies on its side */
  get yaw() {
    const [, , , , , , x, y, z] = this.R;
    if (Math.abs(y) < 0.9) return Math.atan2(x, z);
    return Math.atan2(-this.R[2], this.R[0]);
  }
  /** Puts it upright: `lean` to its left, `pitch` nose down. */
  place(x: number, y: number, z: number, yaw: number, lean = 0, pitch = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.R = axes(yaw, lean, pitch);
  }
  /** a point of the frame, in the world */
  at(p: V3): V3 {
    const R = this.R;
    return [
      this.x + R[0] * p[0] + R[3] * p[1] + R[6] * p[2],
      this.y + R[1] * p[0] + R[4] * p[1] + R[7] * p[2],
      this.z + R[2] * p[0] + R[5] * p[1] + R[8] * p[2],
    ];
  }
  /** a direction, turned about the steering axis with the handlebar */
  private round(v: V3): V3 {
    const axis = this.shape.head[1];
    const a = clamp(this.steer, -1.1, 1.1);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const w = cross(axis, v);
    const l = (axis[0] * v[0] + axis[1] * v[1] + axis[2] * v[2]) * (1 - c);
    return [v[0] * c + w[0] * s + axis[0] * l, v[1] * c + w[1] * s + axis[1] * l, v[2] * c + w[2] * s + axis[2] * l];
  }
  /** a point on the handlebar or fork, as it is after steering, seen from the frame */
  steered(p: V3): V3 {
    const H = this.shape.head[0];
    const q = this.round([p[0] - H[0], p[1] - H[1], p[2] - H[2]]);
    return [q[0] + H[0], q[1] + H[1], q[2] + H[2]];
  }
  /** middle of a pedal, seen from the frame; side 1 is the left one */
  pedal(side: number): V3 {
    const { hub, crank, pedal } = this.shape;
    return [side * pedal, hub[0] + side * Math.cos(this.crank) * crank, hub[1] + side * Math.sin(this.crank) * crank];
  }
  /** frame, handlebar with the fork, front wheel, rear wheel, cranks, leg */
  matrices(): M4[] {
    const { hub, lead, leg } = this.shape;
    const { wheelR, axle } = this.spec;
    const R = this.R;
    const B = new Float32Array([R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, this.x, this.y, this.z, 1]);
    const put = (o: V3, y: V3, x: V3 = [1, 0, 0]) => mul(B, new Float32Array([...x, 0, ...y, 0, ...cross(x, y), 0, ...o, 1]));
    const left = this.round([1, 0, 0]);
    // folded, the leg points backwards and lies close to the wheel
    const f = 1 - this.leg;
    const a = 1.5 * f;
    const b = -0.36 * f;
    const lx: V3 = [Math.cos(b), Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a)];
    const ly: V3 = [-Math.sin(b), Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a)];
    return [
      B,
      put(this.steered([0, 0, 0]), this.round([0, 1, 0]), left),
      put(this.steered([0, wheelR, axle]), this.round(turn(this.front)), left),
      put([0, wheelR, -axle], turn(this.back)),
      put([0, ...hub], turn(this.crank - lead)),
      put(leg, ly, lx),
    ];
  }
}

/** Axes of something that points along yaw, leans to its left and has its nose down. */
export function axes(yaw: number, lean = 0, pitch = 0): number[] {
  const s = Math.sin(yaw);
  const k = Math.cos(yaw);
  const c = Math.cos(pitch);
  const f: V3 = [s * c, -Math.sin(pitch), k * c];
  const l = Math.cos(lean);
  const up = norm(cross(f, [k * l, -Math.sin(lean), -s * l]));
  return [...cross(up, f), ...up, ...f];
}
/** Turns one set of axes into another by the shortest way: t runs from 0 to 1. */
export function between(A: number[], B: number[], t: number): number[] {
  const p = quat(A);
  let q = quat(B);
  let d = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3];
  if (d < 0) {
    q = q.map(v => -v);
    d = -d;
  }
  const w = Math.acos(clamp(d, -1, 1));
  const s = Math.sin(w);
  const a = s < 1e-4 ? 1 - t : Math.sin((1 - t) * w) / s;
  const b = s < 1e-4 ? t : Math.sin(t * w) / s;
  const m = p.map((v, i) => v * a + q[i] * b);
  const l = Math.hypot(...m) || 1;
  const [x, y, z, r] = m.map(v => v / l);
  return [
    1 - 2 * (y * y + z * z),
    2 * (x * y + z * r),
    2 * (x * z - y * r),
    2 * (x * y - z * r),
    1 - 2 * (x * x + z * z),
    2 * (y * z + x * r),
    2 * (x * z + y * r),
    2 * (y * z - x * r),
    1 - 2 * (x * x + y * y),
  ];
}
function quat(R: number[]): number[] {
  const [a, b, c, d, e, f, g, h, i] = R;
  const t = a + e + i;
  let q: number[];
  if (t > 0) q = [f - h, g - c, b - d, 1 + t];
  else if (a > e && a > i) q = [1 + a - e - i, b + d, g + c, f - h];
  else if (e > i) q = [b + d, 1 + e - a - i, f + h, g - c];
  else q = [g + c, f + h, 1 + i - a - e, b - d];
  const l = Math.hypot(...q);
  return q.map(v => v / l);
}
