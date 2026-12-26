// The body of somebody on, beside or bending over a bicycle. A pose is a row of numbers as in body.ts, seen from the bicycle's place on the road.
import { ANL, ANR, HAL, HAR, HEAD, HIL, HIR, LIMBS, ME, REST, SHL, SHR, bend } from '../body';
import { curve } from '../human/curve';
import type { Person } from '../crowd';
import { clamp, mix, type V3 } from '../math';
import type { World } from '../world';
import type { Cycle } from './cycle';
import type { Rider } from './ride';

/** a place on the road and a direction; rows are seen from here: +x to its left, +z ahead */
export interface Ground {
  x: number;
  y: number;
  z: number;
  yaw: number;
}
/** Hips x, y, z; trunk forwards, to the right, turned; left ankle x, y, z, toes up; right ankle; left wrist; right wrist;
 * head hanging; elbows out; knees out, left and right; which way they face. */
export type Row = number[];
/** the player's bones, see body.ts: the couriers have the same */ const [LA, LB, , , TRUNK] = LIMBS[ME];
const HANDS = 14;
export const FACE = 24;
/** how far elbows point backwards; less, and an arm that hangs down would lie in line with it and the elbow swing round */ const BACK = 0.8;
/** from the wrist to the middle of a closed hand */ const PALM = 0.085;
/** height of the ankle of a flat foot */ export const FLAT = 0.085;
const ease = (t: number) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export const into = (G: Ground, [x, y, z]: V3): V3 => {
  const s = Math.sin(G.yaw);
  const k = Math.cos(G.yaw);
  const dx = x - G.x;
  const dz = z - G.z;
  return [dx * k - dz * s, y - G.y, dx * s + dz * k];
};
export const outof = (G: Ground, x: number, z: number): [number, number] => {
  const s = Math.sin(G.yaw);
  const k = Math.cos(G.yaw);
  return [G.x + x * k + z * s, G.z - x * s + z * k];
};
export { curve };
/** the same pose on the other side */
export const mirror = (v: Row): Row => {
  const o = [-v[0], v[1], v[2], v[3], -v[4], -v[5]];
  o.push(-v[10], v[11], v[12], v[13], -v[6], v[7], v[8], v[9]);
  o.push(-v[17], v[18], v[19], -v[14], v[15], v[16]);
  o.push(v[20], v[21], v[23], v[22], -v[24]);
  return o;
};
/** where a shoulder is: side 1 is the left one */
function shoulder(v: Row, side: number): V3 {
  const w = REST[ME][SHL * 3] * side;
  const u = [-Math.sin(v[4]), Math.cos(v[3]) * Math.cos(v[4]), Math.sin(v[3]) * Math.cos(v[4])];
  // the shoulders stand square to the trunk, as in figure()
  const d = Math.cos(v[5]) * u[0] - Math.sin(v[5]) * u[2];
  const a = [Math.cos(v[5]) - u[0] * d, -u[1] * d, -Math.sin(v[5]) - u[2] * d];
  const l = w / Math.hypot(...a);
  const x = u[0] * TRUNK + a[0] * l;
  const z = u[2] * TRUNK + a[2] * l;
  const s = Math.sin(v[FACE]);
  const k = Math.cos(v[FACE]);
  return [v[0] + x * k + z * s, v[1] + u[1] * TRUNK + a[1] * l, v[2] - x * s + z * k];
}
const ARM = new Float32Array(9);
/** Closes a hand around a point, as far as `how` says. The palm lies in line with the forearm, so the wrist is that much nearer to the elbow. */
export function hold(v: Row, side: number, p: V3, how = 1) {
  const o = HANDS + (side > 0 ? 0 : 3);
  const q = shoulder(v, side);
  const s = Math.sin(v[FACE]);
  const k = Math.cos(v[FACE]);
  const out = side * v[21];
  const w: V3 = [...p];
  let from = q;
  for (let n = 0; n < 12; n++) {
    const d = [from[0] - w[0], from[1] - w[1], from[2] - w[2]];
    const l = Math.hypot(...d) || 1;
    for (let i = 0; i < 3; i++) w[i] = mix(w[i], p[i] + (d[i] / l) * PALM, n ? 0.7 : 1);
    ARM.set(q);
    ARM.set(w, 6);
    bend(ARM, 0, 1, 2, LA, LB, out * k - BACK * s, -0.8, -out * s - BACK * k); // as figure() does, turned the way they face
    from = [ARM[3], ARM[4], ARM[5]];
  }
  for (let i = 0; i < 3; i++) v[o + i] = mix(v[o + i], w[i], how);
}
/** Feet that stand low stand on whatever is there: a kerb, a slope. */
export function grounded(v: Row, G: Ground, W: World): Row {
  for (const o of [6, 10]) {
    const [x, z] = outof(G, v[o], v[o + 2]);
    v[o + 1] += (W.groundH(x, z, G.y) - G.y) * clamp(1.3 - v[o + 1] * 1.3, 0, 1);
  }
  return v;
}
/** the pose somebody has now */
export function rowOf(p: Person, G: Ground): Row {
  const J = p.J;
  const at = (k: number): V3 => into(G, [J[k * 3], J[k * 3 + 1], J[k * 3 + 2]]);
  const mid = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const h = mid(at(HIL), at(HIR));
  const s = mid(at(SHL), at(SHR));
  const face = wrap(p.yaw - G.yaw);
  const c = Math.cos(face);
  const q = Math.sin(face);
  const ux = (s[0] - h[0]) * c - (s[2] - h[2]) * q;
  const uz = (s[0] - h[0]) * q + (s[2] - h[2]) * c;
  const uy = s[1] - h[1];
  const l = Math.hypot(ux, uy, uz) || 1;
  const lean = Math.atan2(uz, uy);
  const head = at(HEAD);
  const nod = Math.atan2((head[0] - s[0]) * q + (head[2] - s[2]) * c - 0.02, head[1] - s[1]);
  const L = at(SHL);
  const R = at(SHR);
  const turned = wrap(Math.atan2(-(L[2] - R[2]), L[0] - R[0]) - face);
  const toes = (k: number) => Math.asin(clamp(p.foot[k * 3 + 1], -1, 1));
  const limbs = [...at(ANL), toes(0), ...at(ANR), toes(1), ...at(HAL), ...at(HAR)];
  return [...h, lean, -Math.asin(clamp(ux / l, -1, 1)), turned, ...limbs, (nod - lean) / 0.6, 0.5, 0, 0, face];
}
/** Puts the body there: the place under the hips is where they are for the rest of the game. */
export function wear(p: Person, v: Row, G: Ground) {
  const [x, z] = outof(G, v[0], v[2]);
  p.x = x;
  p.z = z;
  p.y = G.y;
  p.yaw = wrap(G.yaw + v[FACE]);
  if (p.act?.kind !== 'free') p.spot = [p.x, p.y, p.z, p.yaw]; // the crowd mixes the last pose into this one as seen from here
  const s = Math.sin(v[FACE]);
  const k = Math.cos(v[FACE]);
  const row = v.slice(0, FACE);
  row.push(BACK);
  row[0] = row[2] = 0;
  for (const o of [6, 10, 14, 17]) {
    const dx = v[o] - v[0];
    const dz = v[o + 2] - v[2];
    row[o] = dx * k - dz * s;
    row[o + 2] = dx * s + dz * k;
  }
  p.act = { kind: 'free', t: 0, row };
}
/** a place and its axes */ interface Frame3 {
  o: number[];
  R: number[];
}
export interface Tilt {
  from: Frame3;
  to: Frame3;
}
/** Carries a body from one place to another as if it were stiff: somebody who falls over together with the bicycle. */
export function carry(J: Float32Array, foot: Float32Array, { from: a, to: b }: Tilt) {
  const turned = (v: number[]) => {
    const l = [0, 3, 6].map(k => a.R[k] * v[0] + a.R[k + 1] * v[1] + a.R[k + 2] * v[2]);
    return [0, 1, 2].map(i => b.R[i] * l[0] + b.R[3 + i] * l[1] + b.R[6 + i] * l[2]);
  };
  for (let k = 0; k < J.length; k += 3) J.set(turned([0, 1, 2].map(i => J[k + i] - a.o[i])).map((v, i) => v + b.o[i]), k);
  for (const k of [0, 3]) foot.set(turned([foot[k], foot[k + 1], foot[k + 2]]), k);
}
/** From one pose to the next. Feet that change places are lifted, one after the other. */
export function between(a: Row, b: Row, t: number): Row {
  const e = ease(t);
  const v = a.map((n, i) => mix(n, b[i], e));
  v[FACE] = a[FACE] + wrap(b[FACE] - a[FACE]) * e;
  const far = [6, 10].map(o => Math.hypot(a[o] - b[o], a[o + 2] - b[o + 2]));
  for (const k of [0, 1]) {
    const o = 6 + k * 4;
    if (far[k] < 0.03) continue;
    const both = far[1 - k] > 0.03;
    const first = far[k] > far[1 - k] || (far[k] === far[1 - k] && !k);
    const u = both ? clamp(first ? t / 0.58 : (t - 0.42) / 0.58, 0, 1) : t;
    for (const j of [0, 2]) v[o + j] = mix(a[o + j], b[o + j], ease(u));
    v[o + 1] = mix(a[o + 1], b[o + 1], ease(u)) + Math.sin(Math.PI * u) * Math.min(0.09, far[k] * 0.35);
    v[o + 3] = mix(a[o + 3], b[o + 3], ease(u)) - Math.sin(Math.PI * u) * Math.min(0.4, far[k] * 1.2) * (1 - u);
  }
  return v;
}

// ---------- on it ----------
/** trunk forwards, and how much of that the head makes up for */
const SITS: Record<string, [number, number]> = { bikeTown: [0.36, 0.5], bikeSport: [0.86, 1.0], bikeCourier: [0.56, 0.7] };
/** the ankle is that much behind the pedal, rad */ const ANKLE = 0.45;
/** ankle above a shoe that stands on `p` with its ball, toes up by a */
const ankle = (p: V3, a: number, k = 1): V3 => {
  const s = Math.sin(a);
  const c = Math.cos(a);
  return [p[0], p[1] + 0.092 * c * k - 0.105 * s, p[2] - 0.092 * s * k - 0.105 * c];
};
/** a foot follows the ground by no more than this in one step of the game, m */ const STEPS = 1.5 / 120;
/** The rider as they sit there now: hips on the saddle, feet on the pedals or one on the road, hands on the handlebar. */
export function seated(c: Cycle, r: Rider, G: Ground, W: World, acc = 0): Row {
  const S = c.shape;
  const P = (p: V3) => into(G, c.at(p));
  const e = ease(r.stand);
  const [lean, up] = SITS[c.spec.id] ?? SITS.bikeTown;
  const R = c.R;
  const tilt = -Math.asin(clamp(R[1], -1, 1)); // to its right
  const nose = -Math.asin(clamp(R[7], -1, 1));
  const push = r.effort;
  const beat = Math.sin(c.crank);
  const hips = P([r.side * 0.05 * e + beat * 0.012 * push, S.hips[0] - 0.045 * e, S.hips[1] + 0.05 * e]);
  const trunk = lean + push * 0.07 + nose * 0.8 - 0.1 * e - clamp(acc * 0.02, -0.12, 0.08);
  const v = [...hips, trunk, tilt * 0.75 - beat * 0.04 * push, beat * 0.03 * push] as Row;
  for (const d of [1, -1]) {
    // the heel sinks while he pushes down, the toes point down while the pedal comes up behind
    const toe = -0.17 + 0.27 * d * Math.sin(c.crank - ANKLE);
    const on = P(ankle(c.pedal(d), toe));
    const q = d === r.side ? e : 0;
    if (!q) {
      v.push(...on, toe - nose);
      continue;
    }
    // walking backwards the foot pushes the road away and swings back again
    const step = (r.paddled / 0.56) % 1;
    const swing = ((step < 0.6 ? step / 0.6 : 1 - ease((step - 0.6) / 0.4)) * 0.3 - 0.1) * r.paddling;
    const lift = step > 0.6 ? Math.sin(((step - 0.6) / 0.4) * Math.PI) * 0.06 * r.paddling : 0;
    const x = d * 0.42;
    const z = -0.24 + swing;
    const [wx, wz] = outof(G, x, z);
    const road = clamp(W.groundH(wx, wz, G.y) - c.y, -0.2, 0.25);
    r.road = Number.isNaN(r.road) || q < 0.02 ? road : r.road + clamp(road - r.road, -STEPS, STEPS);
    const foot: V3 = [x, c.y + r.road - G.y + FLAT + lift, z];
    const way = Math.sin(Math.PI * q);
    v.push(mix(on[0], foot[0], q) + d * way * 0.1, mix(on[1], foot[1], q) + way * 0.03, mix(on[2], foot[2], q) - way * 0.05, mix(toe - nose, 0, q));
  }
  v.push(0, 0, 0, 0, 0, 0, -up * (lean + push * 0.05) * 1.3 - nose * 0.4, 0.55, 0.04, 0.04, 0);
  const look = clamp(c.steer * 0.25, -0.2, 0.2);
  v[5] += look;
  for (const d of [1, -1]) hold(v, d, P(c.steered([d * S.grip[0], S.grip[1] + 0.012, S.grip[2]])));
  return v;
}

// ---------- beside it: all of this is for its left side; mirror() gives the other ----------
/** feet stand here while the other leg swings over */ const POST = [0.42, FLAT, -0.24, 0];
/** wheeling it: beside the saddle, both hands on the handlebar */
export const BESIDE: Row = [0.43, 0.9, -0.17, 0.26, 0, -0.12, ...POST, 0.27, FLAT, -0.08, 0, 0.4, 1.1, 0.05, -0.1, 1.1, 0.05, 0.25, 0.45, 0, 0, 0];
/** The leg next to the bicycle goes over the back of it. After the time: hips; trunk; right foot; head, elbows, knee. */
const SWING: [number, V3, V3, number[], number[]][] = [
  [0.2, [0.43, 0.885, -0.24], [0.42, -0.06, -0.06], [0.33, 0.24, -0.6, -0.9], [0.1, 0.5, 0.1]],
  [0.4, [0.41, 0.9, -0.29], [0.7, -0.17, 0], [0.22, 0.84, -0.96, -0.95], [-0.15, 0.6, 0.55]],
  [0.56, [0.35, 0.93, -0.3], [0.74, -0.16, 0.04], [-0.1, 1.13, -0.86, -0.6], [-0.3, 0.6, 0.9]],
  [0.72, [0.24, 0.955, -0.31], [0.58, -0.05, 0.03], [-0.4, 0.8, -0.5, -0.25], [-0.25, 0.55, 0.7]],
  [0.87, [0.18, 0.965, -0.32], [0.42, 0.06, 0], [-0.27, 0.46, -0.16, -0.12], [-0.2, 0.55, 0.25]],
];
/** From standing beside it (0) to sitting on it with one foot still on the road (1), for the left side. */
export function mounting(beside: Row, sitting: Row): (t: number) => Row {
  const rows = SWING.map(([t, hips, trunk, foot, [hang, elbow, knee]]) => [
    t,
    ...hips,
    ...trunk,
    ...beside.slice(6, 10),
    ...foot,
    ...beside.slice(14, 20),
    hang,
    elbow,
    0,
    knee,
    0,
  ]);
  return curve([[0, ...beside], ...rows, [1, ...sitting]]);
}
/** how far the bicycle is tilted towards them meanwhile */ export const tiltOf = curve([
  [0, 0.09],
  [0.4, 0.15],
  [0.7, 0.13],
  [1, 0.2],
]);

/** Lifting one that lies on its left side, handlebar and saddle towards them. Hands are put where they hold it.
 * After the time: hips; trunk; feet; head, elbows, knees; which way they face. */
export const NEAR_SIDE: Row[] = [
  [0.3, 1.5, 0.53, -0.13, 1.05, 0, 0, 1.31, FLAT, 0.06, 0, 1.31, FLAT, -0.33, 0, 1, 0.2, 0, 1, 0.2, -0.3, -0.35, 0.4, 0.22, 0.22, -1.57],
  [0.4, 1.49, 0.52, -0.13, 1.07, 0, 0, 1.31, FLAT, 0.06, 0, 1.31, FLAT, -0.33, 0, 1, 0.2, 0, 1, 0.2, -0.3, -0.35, 0.4, 0.22, 0.22, -1.57],
  [0.57, 1.35, 0.74, -0.13, 0.8, 0, 0, 1.24, FLAT + 0.03, 0.06, -0.2, 1.31, FLAT, -0.33, 0, 1, 0.2, 0, 1, 0.2, -0.3, -0.15, 0.45, 0.15, 0.15, -1.5],
  [0.74, 1, 0.87, -0.14, 0.42, 0, 0, 0.82, FLAT, 0, 0, 1.15, FLAT + 0.05, -0.32, -0.5, 1, 0.2, 0, 1, 0.2, -0.3, 0.1, 0.5, 0.05, 0.05, -1.25],
  [0.88, 0.68, 0.9, -0.15, 0.26, 0, 0, 0.74, FLAT, -0.02, 0, 0.62, FLAT + 0.07, -0.3, -0.2, 1, 0.2, 0, 1, 0.2, -0.3, 0.2, 0.5, 0, 0, -0.9],
  [1, 0.53, 0.9, -0.16, 0.24, 0, 0, 0.72, FLAT, -0.04, -0.1, 0.42, FLAT, -0.3, 0, 1, 0.2, 0, 1, 0.2, -0.3, 0.2, 0.5, 0, 0, -0.75],
];
/** The same from the side of its wheels, with no room on the other: over them, by the frame first. */
export const FAR_SIDE: Row[] = [
  [0.3, 0.27, 0.52, -0.05, 1.18, 0, 0, 0.1, FLAT, 0.17, 0, 0.1, FLAT, -0.27, 0, -0.5, 0.2, 0.12, -0.5, 0.2, -0.2, -0.3, 0.4, 0.25, 0.25, -1.57],
  [0.4, 0.27, 0.5, -0.05, 1.2, 0, 0, 0.1, FLAT, 0.17, 0, 0.1, FLAT, -0.27, 0, -0.5, 0.2, 0.12, -0.5, 0.2, -0.2, -0.3, 0.4, 0.25, 0.25, -1.57],
  [0.6, 0.42, 0.74, -0.09, 0.8, 0, 0, 0.16, FLAT, 0.15, 0, 0.36, FLAT + 0.05, -0.28, -0.4, -0.5, 0.2, 0.12, -0.5, 0.2, -0.2, -0.1, 0.45, 0.12, 0.12, -1.5],
  [0.78, 0.5, 0.88, -0.13, 0.42, 0, 0, 0.36, FLAT + 0.05, 0.08, -0.4, 0.44, FLAT, -0.29, 0, -0.5, 0.2, 0.12, -0.5, 0.2, -0.2, 0.1, 0.5, 0.05, 0.05, -1.2],
  [1, 0.5, 0.9, -0.16, 0.24, 0, 0, 0.66, FLAT, -0.04, 0, 0.42, FLAT, -0.3, 0, -0.5, 0.2, 0.12, -0.5, 0.2, -0.2, 0.2, 0.5, 0, 0, -0.75],
];
/** Behind it, bent over the rear wheel with both hands on the saddle, to pull it out from between others */
export const BEHIND: Row = [0, 0.85, -1.29, 0.98, 0, 0, 0.13, FLAT, -1.08, 0, -0.13, FLAT, -1.16, 0, 0.1, 1, -0.6, -0.1, 1, -0.6, -0.5, 0.6, 0.12, 0.12, 0];
/** on the way from there to its side */
export const ROUND: Row = [0.5, 0.9, -0.86, 0.34, 0, 0.15, 0.64, FLAT, -0.62, 0, 0.38, FLAT, -1, 0, 0.62, 0.95, -0.55, 0.1, 1, -0.5, 0, 0.5, 0, 0, 0.1];
/** The same from its front end, by the handlebar */
export const BEFORE: Row = [0, 0.85, 1.17, 1, 0, 0, -0.15, FLAT, 1, 0, 0.15, FLAT, 1.07, 0, -0.25, 1.1, 0.3, 0.25, 1.1, 0.3, -0.5, 0.6, 0.12, 0.12, Math.PI];
export const ROUND_BEFORE: Row = [0.6, 0.9, 0.46, 0.3, 0, 0.1, 0.66, FLAT, 0.62, 0, 0.7, FLAT, 0.3, 0, 0.2, 1.05, 0.2, 0.68, 0.92, 0.1, 0, 0.5, 0, 0, -1.7];
/** standing beside it, hands off */
export const UPRIGHT: Row = [0.45, 0.9, -0.17, 0.05, 0, 0, 0.55, FLAT, -0.14, 0, 0.36, FLAT, -0.2, 0, 0.72, 0.86, -0.08, 0.24, 0.88, -0.05, 0, 0.4, 0, 0, 0];
/** Feet of somebody who walks backwards: d metres so far, in steps of `length`. */
export function backwards(v: Row, d: number, length = 0.36) {
  const way = Math.cos(v[FACE]) > 0 ? -1 : 1;
  for (const k of [0, 1]) {
    const o = 6 + k * 4;
    const p = (d / (2 * length) + 0.25 + k * 0.5) % 1;
    const at = p < 0.5 ? 0.5 - p * 2 : ease((p - 0.5) * 2) - 0.5;
    const soft = Math.min(1, d * 5);
    v[o + 2] += way * at * length * soft;
    if (p >= 0.5) v[o + 1] += Math.sin((p - 0.5) * TAU) * 0.07 * soft;
  }
}
const TAU = Math.PI * 2;
/** Beside a courier who stands: hands on his shoulders, */
export const REACH: Row = [0.74, 0.9, -0.12, 0.2, 0, 0, 0.72, FLAT, 0.05, 0, 0.8, FLAT, -0.3, 0, 0.25, 1.4, 0.1, 0.25, 1.4, -0.2, -0.05, 0.6, 0, 0, -1.57];
/** feet a step apart */ const APART = [0.42, FLAT, 0.05, 0, 0.8, FLAT + 0.02, -0.3, -0.35];
/** and arms straight, a step after him. */
export const SHOVE: Row = [0.57, 0.87, -0.12, 0.42, 0, 0, ...APART, 0, 1.36, 0.08, 0, 1.36, -0.22, -0.2, 0.5, 0, 0, -1.57];
