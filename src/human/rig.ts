import { swell } from './breath';
/** The skeleton that is drawn: 32 bones, worked out for every picture from the 15 joints of body.ts, which walk, fall and sit.
 *  Each bone has a plain frame that follows from the joints alone. What motion capture knows beyond that (how a wrist hangs, how a back
 *  winds) is kept as a turn away from that frame, the `detail`, so that it stays right when the joints are moved: by a kerb, a car or a door. */

export const PELVIS = 0,
  SPINE = 1,
  SPINE1 = 2,
  CHEST = 3,
  NECK = 4,
  SKULL = 5,
  ARM = 6,
  FOREARM = 8,
  HAND = 10,
  THIGH = 12,
  CALF = 14,
  FOOT = 16,
  TOE = 18,
  /** bones with a detail of their own; pairs are left, right */ DETAILS = 20,
  CLAVICLE = 20,
  WRIST = 22,
  FINGERS = 24,
  TIPS = 26,
  THUMB = 28,
  UMBRELLA = 30,
  PHONE = 31,
  RIG = 32;
/** names in the avatars, for the bones above up to THUMB; `#` is the side */
export const NAMES = [
  ...['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'],
  ...'UpperArm Forearm Hand Thigh Calf Foot Toe0 Clavicle Forearm Finger2 Finger21 Finger0'.split(' ').map(n => `# ${n}`).flatMap(n => [
    n.replace('#', 'L'),
    n.replace('#', 'R'),
  ]),
];

// the joints, as in body.ts
const HEAD = 0,
  SH = 1,
  EL = 3,
  HA = 5,
  HI = 7,
  KN = 9,
  AN = 11;

type Nums = Float32Array | Float64Array | number[];
/** three axes, x y z of each, at place k */
export function axes(o: Nums, k: number, ux: number, uy: number, uz: number, sx: number, sy: number, sz: number) {
  let l = Math.hypot(ux, uy, uz) || 1;
  ux /= l;
  uy /= l;
  uz /= l;
  let d = ux * sx + uy * sy + uz * sz;
  sx -= ux * d;
  sy -= uy * d;
  sz -= uz * d;
  l = Math.hypot(sx, sy, sz);
  if (l < 1e-4) {
    sx = uy;
    sy = -ux;
    sz = 0;
    d = ux * sx + uy * sy;
    l = Math.hypot(sx, sy) || 1;
  }
  sx /= l;
  sy /= l;
  sz /= l;
  k *= 9;
  o[k] = sx;
  o[k + 1] = sy;
  o[k + 2] = sz;
  o[k + 3] = ux;
  o[k + 4] = uy;
  o[k + 5] = uz;
  o[k + 6] = sy * uz - sz * uy;
  o[k + 7] = sz * ux - sx * uz;
  o[k + 8] = sx * uy - sy * ux;
}

/** The plain frames of the first 20 bones. `foot`: the way both feet point; without them they hang from the shins. `turn`: of the head, to their left. */
export function plain(J: Nums, foot: Nums | undefined, turn: number, o: Nums) {
  const mid = (a: number, k: number) => (J[a * 3 + k] + J[a * 3 + 3 + k]) / 2,
    line = (a: number, k: number) => J[a * 3 + k] - J[a * 3 + 3 + k];
  const ux = mid(SH, 0) - mid(HI, 0),
    uy = mid(SH, 1) - mid(HI, 1),
    uz = mid(SH, 2) - mid(HI, 2);
  /** along the spine, but upright on the line through both hips or both shoulders */
  const upon = (k: number, a: number) => {
    const x = line(a, 0),
      y = line(a, 1),
      z = line(a, 2),
      q = (0.85 * (ux * x + uy * y + uz * z)) / (x * x + y * y + z * z || 1);
    axes(o, k, ux - x * q, uy - y * q, uz - z * q, x, y, z);
  };
  upon(PELVIS, HI);
  upon(CHEST, SH);
  const P = PELVIS * 9,
    C = CHEST * 9,
    between = (k: number, t: number) => {
      const m = (n: number) => o[P + n] * (1 - t) + o[C + n] * t;
      axes(o, k, m(3), m(4), m(5), m(0), m(1), m(2));
    };
  between(SPINE, 0.3);
  between(SPINE1, 0.65);
  for (const [k, part] of [
    [NECK, 0.4],
    [SKULL, 1],
  ]) {
    const c = Math.cos(turn * part),
      s = Math.sin(turn * part),
      x = (n: number) => o[C + n] * c - o[C + 6 + n] * s;
    axes(o, k, J[HEAD * 3] - mid(SH, 0), J[HEAD * 3 + 1] - mid(SH, 1), J[HEAD * 3 + 2] - mid(SH, 2), x(0), x(1), x(2));
  }
  for (const s of [0, 1]) {
    const limb = (k: number, a: number, b: number, from: number) => {
      const i = (a + s) * 3,
        j = (b + s) * 3;
      axes(o, k + s, J[i] - J[j], J[i + 1] - J[j + 1], J[i + 2] - J[j + 2], o[from], o[from + 1], o[from + 2]);
    };
    limb(ARM, SH, EL, C);
    limb(FOREARM, EL, HA, C);
    limb(HAND, EL, HA, C);
    limb(THIGH, HI, KN, P);
    limb(CALF, KN, AN, P);
    const f = (CALF + s) * 9,
      d = s * 3;
    let x = o[f + 6] - o[f + 3] * 0.45,
      y = o[f + 7] - o[f + 4] * 0.45,
      z = o[f + 8] - o[f + 5] * 0.45;
    if (foot) {
      x = foot[d];
      y = foot[d + 1];
      z = foot[d + 2];
    }
    const [a, b, c] = [o[f], o[f + 1], o[f + 2]];
    axes(o, FOOT + s, y * c - z * b, z * a - x * c, x * b - y * a, a, b, c);
    axes(o, TOE + s, y * c - z * b, z * a - x * c, x * b - y * a, a, b, c);
  }
}

/** o = the axes at a[i], turned by the quaternion at q[j] */
export function turned(a: Nums, i: number, q: Nums, j: number, o: Nums, k: number) {
  const x = q[j],
    y = q[j + 1],
    z = q[j + 2],
    w = q[j + 3];
  const m = [
    1 - 2 * (y * y + z * z),
    2 * (x * y + z * w),
    2 * (x * z - y * w),
    2 * (x * y - z * w),
    1 - 2 * (x * x + z * z),
    2 * (y * z + x * w),
    2 * (x * z + y * w),
    2 * (y * z - x * w),
    1 - 2 * (x * x + y * y),
  ];
  const A = a.slice(i, i + 9);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[k + c * 3 + r] = A[r] * m[c * 3] + A[3 + r] * m[c * 3 + 1] + A[6 + r] * m[c * 3 + 2];
}
/** the turn that leads from the axes a to the axes b, seen from a */
export function between(a: Nums, i: number, b: Nums, j: number): number[] {
  const m: number[] = [];
  for (let c = 0; c < 3; c++)
    for (let r = 0; r < 3; r++) {
      const [k, l] = [i + r * 3, j + c * 3];
      m.push(a[k] * b[l] + a[k + 1] * b[l + 1] + a[k + 2] * b[l + 2]);
    }
  const t = m[0] + m[4] + m[8];
  let q: number[];
  if (t > 0) q = [m[5] - m[7], m[6] - m[2], m[1] - m[3], 1 + t];
  else if (m[0] > m[4] && m[0] > m[8]) q = [1 + m[0] - m[4] - m[8], m[3] + m[1], m[6] + m[2], m[5] - m[7]];
  else if (m[4] > m[8]) q = [m[3] + m[1], 1 + m[4] - m[0] - m[8], m[7] + m[5], m[6] - m[2]];
  else q = [m[6] + m[2], m[7] + m[5], 1 + m[8] - m[0] - m[4], m[1] - m[3]];
  const l = Math.hypot(...q);
  return q.map(v => v / l);
}

/** What the bodies of men, or of women, need to be moved; made by tools/people/skeleton.mjs. Lengths are for somebody of scale 1. */
export interface Rig {
  /** upper arm and forearm, thigh and shin, hips to shoulders, shoulders to head */
  limbs: number[];
  /** where the 15 joints of body.ts are on somebody who stands with the arms down */
  rest: number[];
  /** and in the mesh, whose arms are spread */
  mesh: number[];
  /** for each of the first 30 bones, 12 numbers: from the mesh into the bone, three rows */
  into: number[];
  /** places seen from the middle of the hips (pelvis, spine, spine1) or of the shoulders (spine1, chest, neck, both clavicles), then the
   *  joint of the head seen from its bone, then the toes seen from the foot, left and right: x y z each */
  at: number[];
  /** how a clavicle lies against the chest, and which way it points there: left, right; 4 + 3 numbers each */
  collar: number[];
  /** how far the hands of the mesh are turned about the forearms, rad */
  wrist: number[];
  /** fingers, their tips and thumbs, left and right, seen from the hand (tips: from the fingers): place, then turn; 7 numbers each */
  digits: number[];
  /** height of the ankle above the joint of body.ts */
  heel: number;
}
export interface Hold {
  scale: number;
  girth: number;
  turn: number;
  /** how much they have breathed in, see breath.ts */ air?: number;
  /** how far the fingers are bent beyond hanging loose, left and right, rad */ grip?: [number, number];
}

const F = new Float32Array(20 * 9),
  R = new Float32Array(30 * 9),
  T = new Float32Array(30 * 3),
  Q = new Float32Array(4);

/** the axes and places of the bones that `draw` worked out last */
export { R as AXES, T as PLACE };
/** The matrices, three rows each, that carry the mesh of an avatar to the joints J. */
export function draw(rig: Rig, g: Hold, J: Nums, foot: Nums | undefined, detail: Nums, out: Float32Array, at: number) {
  const k = g.scale,
    { at: A, digits: D, collar: L } = rig;
  plain(J, foot, g.turn, F);
  for (let b = 0; b < DETAILS; b++) turned(F, b * 9, detail, b * 4, R, b * 9);
  const mid = (a: number, r: number) => (J[a * 3 + r] + J[a * 3 + 3 + r]) / 2;
  /** o = base + axes * offset */
  const put = (b: number, x: number, y: number, z: number, M: Nums, m: number, O: Nums, o: number) => {
    const u = O[o] * k,
      v = O[o + 1] * k,
      w = O[o + 2] * k;
    T[b * 3] = x + M[m] * u + M[m + 3] * v + M[m + 6] * w;
    T[b * 3 + 1] = y + M[m + 1] * u + M[m + 4] * v + M[m + 7] * w;
    T[b * 3 + 2] = z + M[m + 2] * u + M[m + 5] * v + M[m + 8] * w;
  };
  const hips = (b: number, o: number) => put(b, mid(HI, 0), mid(HI, 1), mid(HI, 2), F, PELVIS * 9, A, o * 3),
    neck = (b: number, o: number) => put(b, mid(SH, 0), mid(SH, 1), mid(SH, 2), F, CHEST * 9, A, o * 3);
  hips(PELVIS, 0);
  hips(SPINE, 1);
  hips(SPINE1, 2);
  const low = T.slice(SPINE1 * 3, SPINE1 * 3 + 3);
  neck(SPINE1, 3);
  for (let r = 0; r < 3; r++) T[SPINE1 * 3 + r] = (T[SPINE1 * 3 + r] + low[r]) / 2;
  neck(CHEST, 4);
  neck(NECK, 5);
  neck(CLAVICLE, 6);
  neck(CLAVICLE + 1, 7);
  // the head hangs from its joint; how it lies in its bone is known from the mesh
  {
    const s = SKULL * 9,
      o = 8 * 3;
    for (let r = 0; r < 3; r++) T[SKULL * 3 + r] = J[r] - (R[s + r] * A[o] + R[s + 3 + r] * A[o + 1] + R[s + 6 + r] * A[o + 2]) * k;
  }
  for (const s of [0, 1]) {
    for (const [b, j] of [
      [ARM, SH],
      [FOREARM, EL],
      [HAND, HA],
      [THIGH, HI],
      [CALF, KN],
      [FOOT, AN],
    ])
      for (let r = 0; r < 3; r++) T[(b + s) * 3 + r] = J[(j + s) * 3 + r];
    const f = (FOOT + s) * 9;
    for (let r = 0; r < 3; r++) T[(FOOT + s) * 3 + r] += F[f + 3 + r] * rig.heel * k;
    put(TOE + s, T[(FOOT + s) * 3], T[(FOOT + s) * 3 + 1], T[(FOOT + s) * 3 + 2], F, f, A, (9 + s) * 3);

    // the clavicle points at the shoulder
    const c = (CLAVICLE + s) * 9,
      l = s * 7;
    turned(F, CHEST * 9, L, l, R, c);
    const to = [0, 1, 2].map(r => J[(SH + s) * 3 + r] - T[(CLAVICLE + s) * 3 + r]),
      n = Math.hypot(...to) || 1,
      was = [0, 1, 2].map(r => F[CHEST * 9 + r] * L[l + 4] + F[CHEST * 9 + 3 + r] * L[l + 5] + F[CHEST * 9 + 6 + r] * L[l + 6]);
    arc(was, to[0] / n, to[1] / n, to[2] / n, R, c);

    // the wrist: turned as far about the forearm as the hand
    const a = (FOREARM + s) * 9,
      h = (HAND + s) * 9,
      q = between(R, a, R, h),
      off = 2 * Math.atan2(q[0], q[3]) - rig.wrist[s],
      half = Math.atan2(Math.sin(off), Math.cos(off)) / 2;
    Q[0] = Math.sin(half);
    Q[1] = Q[2] = 0;
    Q[3] = Math.cos(half);
    turned(R, a, Q, 0, R, (WRIST + s) * 9);
    for (let r = 0; r < 3; r++) T[(WRIST + s) * 3 + r] = T[(FOREARM + s) * 3 + r];

    const bent = g.grip?.[s] ?? 0;
    for (const [b, from, share] of [
      [FINGERS, HAND, 1],
      [TIPS, FINGERS, 1.2],
      [THUMB, HAND, 0.35],
    ]) {
      const d = (b - FINGERS + s) * 7,
        i = (from + s) * 9,
        t = (from + s) * 3,
        o = (b + s) * 9;
      put(b + s, T[t], T[t + 1], T[t + 2], R, i, D, d);
      turned(R, i, D, d + 3, R, o);
      if (!bent) continue;
      Q[0] = Q[1] = 0;
      Q[2] = Math.sin((bent * share) / 2);
      Q[3] = Math.cos((bent * share) / 2);
      turned(R, o, Q, 0, R, o);
    }
  }
  const N = rig.into,
    air = g.air ?? 0;
  for (let b = 0; b < 30; b++) {
    const i = b * 12,
      o = at + i,
      m = b * 9,
      wide = b <= CHEST ? g.girth : b >= THIGH && b < FOOT ? 1 + (g.girth - 1) * 0.6 : b >= ARM && b < FOREARM ? 1 + (g.girth - 1) * 0.5 : 1;
    for (let r = 0; r < 3; r++) {
      const x = R[m + r] * k,
        y = R[m + 3 + r] * k * wide * (b <= CHEST ? swell(b, air, false) : 1),
        z = R[m + 6 + r] * k * wide * (b <= CHEST ? swell(b, air, true) : 1);
      for (let c = 0; c < 4; c++) out[o + r * 4 + c] = x * N[i + c] + y * N[i + 4 + c] + z * N[i + 8 + c] + (c === 3 ? T[b * 3 + r] : 0);
    }
  }
}
/** Turns the axes at o the shortest way that brings the direction a onto (x, y, z). */
function arc(a: number[], x: number, y: number, z: number, o: Nums, at: number) {
  const [p, q, s] = a,
    vx = q * z - s * y,
    vy = s * x - p * z,
    vz = p * y - q * x,
    c = p * x + q * y + s * z,
    f = 1 / (1 + Math.max(c, -0.9));
  for (let n = 0; n < 3; n++) {
    const i = at + n * 3,
      [X, Y, Z] = [o[i], o[i + 1], o[i + 2]],
      d = (vx * X + vy * Y + vz * Z) * f;
    o[i] = X * c + vy * Z - vz * Y + vx * d;
    o[i + 1] = Y * c + vz * X - vx * Z + vy * d;
    o[i + 2] = Z * c + vx * Y - vy * X + vz * d;
  }
}
