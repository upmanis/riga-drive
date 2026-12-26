import type { Person } from '../crowd';
import { ANL, ELL, HAL, HEAD, HIL, HIR, JOINTS, KNL, SHL, SHR, figure, mend, pose } from '../body';
import { clamp, cross, mix, norm, type V3 } from '../math';
import { curve, ease } from './curve';
import { CALF, plain } from './rig';
/** Getting up from the ground: from the back they sit up first, from the belly they push themselves up on their hands; then both go
 *  over one knee and a crouch. Rows as for figure() in body.ts, seen from the place where they are going to stand. */

const KNEE = [0, 0.47, -0.12, 0.62, 0.03, 0, 0.12, 0.085, 0.17, 0, -0.11, 0.13, -0.42, -1.05, 0.15, 0.58, 0.22, -0.2, 0.5, 0.2, 0.35, 0.6];
const CROUCH = [0, 0.66, -0.05, 0.72, 0.02, 0, 0.12, 0.085, 0.13, 0, -0.12, 0.1, -0.14, -0.3, 0.17, 0.62, 0.27, -0.18, 0.56, 0.22, 0.3, 0.6];
/** seconds, then the row */
const BACK = curve([
  [0.55, 0, 0.13, -0.38, -0.28, 0, 0.1, 0.14, 0.085, 0.14, 0.1, -0.13, 0.085, 0.08, 0.1, 0.28, 0.1, -0.62, -0.3, 0.1, -0.58, 0.5, 0.5],
  [0.95, 0, 0.16, -0.34, 0.45, -0.05, -0.15, 0.14, 0.085, 0.16, 0, -0.17, 0.09, 0, -0.1, 0.16, 0.48, 0.08, -0.34, 0.1, -0.22, 0.4, 0.5],
  [1.3, 0, 0.32, -0.24, 0.62, -0.04, -0.08, 0.13, 0.085, 0.17, 0, -0.17, 0.12, -0.2, -0.7, 0.16, 0.52, 0.16, -0.32, 0.16, 0.02, 0.4, 0.6],
  [1.65, ...KNEE],
  [2.05, ...CROUCH],
]);
const FRONT = curve([
  [0.55, 0, 0.24, -0.34, 1.2, 0, 0, 0.12, 0.12, -1, -1.3, -0.12, 0.12, -1, -1.3, 0.24, 0.09, 0.12, -0.24, 0.09, 0.12, -0.5, 0.9],
  [0.95, 0, 0.47, -0.38, 1.3, 0, 0, 0.11, 0.12, -0.74, -1.2, -0.11, 0.12, -0.74, -1.2, 0.2, 0.09, 0.1, -0.2, 0.09, 0.1, -0.3, 0.6],
  [1.3, 0, 0.5, -0.26, 1.05, 0.04, 0, 0.13, 0.14, -0.14, -0.2, -0.11, 0.12, -0.55, -1.15, 0.18, 0.22, 0.2, -0.2, 0.1, 0.2, 0, 0.6],
  [1.65, ...KNEE],
  [2.05, ...CROUCH],
]);
/** seconds until they stand; how far the place where they stand is from their hips on the ground */
export const UP = 2.75,
  AHEAD = [0.38, 0.34];
const row = new Float32Array(JOINTS * 3),
  sole = new Float32Array(6),
  frames = new Float32Array(9 * 32);

/** Somebody who lies there begins to get up. `room`: how far they can be moved, as World.solid tells. */
export function begin(p: Person, room: (x: number, z: number, fx: number, fz: number) => readonly number[], ground: (x: number, z: number) => number) {
  const J = p.J,
    mid = (a: number, b: number): V3 => [0, 1, 2].map(k => (J[a * 3 + k] + J[b * 3 + k]) / 2) as V3,
    hips = mid(HIL, HIR),
    chest = mid(SHL, SHR),
    up = chest.map((v, k) => v - hips[k]) as V3,
    left = [0, 1, 2].map(k => J[SHL * 3 + k] - J[SHR * 3 + k] + J[HIL * 3 + k] - J[HIR * 3 + k]) as V3;
  p.S.set(J);
  p.back = cross(left, up)[1] > 0;
  const s = p.back ? -1 : 1;
  p.yaw = Math.atan2(up[0] * s, up[2] * s);
  const far = AHEAD[p.back ? 0 : 1] * p.scale,
    [x, z] = room(hips[0] + Math.sin(p.yaw) * far, hips[2] + Math.cos(p.yaw) * far, hips[0], hips[2]);
  p.lay = [hips[0], hips[2], x, z];
  p.x = hips[0];
  p.z = hips[2];
  p.y = ground(p.x, p.z);
  // the feet go on pointing as they did while somebody lay there
  plain(J, undefined, 0, frames);
  for (const k of [0, 1]) {
    const f = (CALF + k) * 9;
    p.soles.set(norm([0, 1, 2].map(j => frames[f + 6 + j] - frames[f + 3 + j] * 0.45) as V3), k * 3);
  }
}
/** The way from b to c in one pose, and the same in another: turned from one to the other, as a bone turns, not straight through its joint. */
function between(b: V3[], c: V3[], t: number): V3 {
  const u = [0, 1, 2].map(k => c[0][k] - b[0][k]) as V3,
    v = [0, 1, 2].map(k => c[1][k] - b[1][k]) as V3,
    [l, m] = [Math.hypot(...u) || 1e-6, Math.hypot(...v) || 1e-6],
    w = Math.acos(clamp((u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / l / m, -0.9999, 0.9999)),
    [p, q] = [Math.sin((1 - t) * w) / Math.sin(w) / l, Math.sin(t * w) / Math.sin(w) / m],
    long = mix(l, m, t);
  return [0, 1, 2].map(k => (u[k] * p + v[k] * q) * long) as V3;
}
/** B becomes the pose t of the way from A to B, with every bone as long as it is. */
function over(A: Float32Array, B: Float32Array, t: number) {
  const joint = (J: Float32Array, j: number) => [J[j * 3], J[j * 3 + 1], J[j * 3 + 2]] as V3,
    mid = (J: Float32Array, a: number, b: number) => joint(J, a).map((v, k) => (v + J[b * 3 + k]) / 2) as V3,
    hips = [mid(A, HIL, HIR), mid(B, HIL, HIR)],
    chest = [mid(A, SHL, SHR), mid(B, SHL, SHR)],
    at = (j: number) => [joint(A, j), joint(B, j)],
    add = (a: V3, b: V3, s = 1) => a.map((v, k) => v + b[k] * s) as V3,
    H = hips[0].map((v, k) => mix(v, hips[1][k], t)) as V3,
    C = add(H, between(hips, chest, t)),
    pelvis = between(at(HIR), at(HIL), t),
    girdle = between(at(SHR), at(SHL), t),
    out: [number, V3][] = [[HEAD, add(C, between(chest, at(HEAD), t))]];
  for (const k of [0, 1])
    for (const [from, a, b, c, w] of [
      [C, SHL, ELL, HAL, girdle],
      [H, HIL, KNL, ANL, pelvis],
    ] as [V3, number, number, number, V3][]) {
      const p = add(from, w, k ? -0.5 : 0.5),
        q = add(p, between(at(a + k), at(b + k), t)),
        e = add(q, between(at(b + k), at(c + k), t));
      out.push([a + k, p], [b + k, q], [c + k, e]);
    }
  for (const [j, p] of out) B.set(p, j * 3);
}
/** The pose t seconds after that. */
export function rising(p: Person, t: number, ground: (x: number, z: number) => number) {
  const { J, S, foot, soles } = p,
    [x0, z0, x1, z1] = p.lay,
    go = ease(clamp(t / 1.6, 0, 1));
  p.x = x1;
  p.z = z1;
  p.y = ground(x1, z1);
  p.crouch = 0;
  const stand = ease(clamp((t - 2.05) / (UP - 2.05), 0, 1));
  figure(p, (p.back ? BACK : FRONT)(t), J, foot);
  if (stand > 0) {
    row.set(J);
    sole.set(foot);
    pose(p, J, foot);
    for (let j = 0; j < J.length; j++) J[j] = mix(row[j], J[j], stand);
    for (let j = 0; j < 6; j++) foot[j] = mix(sole[j], foot[j], stand);
  }
  const a = ease(clamp(t / 0.7, 0, 1));
  if (a < 1) {
    over(S, J, a);
    for (let j = 0; j < 6; j++) foot[j] = mix(soles[j], foot[j], a);
  }
  if (stand > 0 && stand < 1) mend(J, p.variant, p.scale);
  // where they are goes along with them
  p.x = mix(x0, x1, go);
  p.z = mix(z0, z1, go);
}
