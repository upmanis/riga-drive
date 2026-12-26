import { clamp, mix, type V3 } from './math';
import { GUARD, LOOKS, VARIANTS } from './human/cast';
import { lifted } from './human/breath';
import { curve, ease } from './human/curve';
import { bear, steady, type Manner } from './human/manner';
import { LOOSE, move, strideOf } from './human/motion';
import type { Idle } from './human/idle';
import { AXES, HAND, PHONE, PLACE, RIG, UMBRELLA, draw, type Rig } from './human/rig';
import rigs from './human/rigs.json';
export { CIVIL, COURIER, GUARD, LOOKS, ME, POLICEMAN, POLICEWOMAN, VARIANTS, type Look } from './human/cast';
/** How the people of the city stand, walk, sit and fall: 15 joints for each, from which rig.ts works out the bones of their bodies. All are adults. Metres; a person looks towards +z, their left is +x. */
export const HEAD = 0, SHL = 1, SHR = 2, ELL = 3, ELR = 4, HAL = 5, HAR = 6, HIL = 7, HIR = 8, KNL = 9, KNR = 10, ANL = 11, ANR = 12, UMB = 13, TOP = 14;
export const JOINTS = 15, BONES = RIG, LODS = 3;
/** for each build: how men or women are made */
const RIGS: Rig[] = LOOKS.map(l => (l.woman ? rigs.women : rigs.men));
/** the joints of somebody who stands with the arms down */
export const REST = RIGS.map(r => Float32Array.from(r.rest));
/** for each build: upper arm and forearm, thigh and shin, hips to shoulders, shoulders to head */
export const LIMBS = RIGS.map(r => r.limbs);
if (LOOKS.length !== VARIANTS) throw new Error('The numbers in cast.ts do not fit its list');

// ---------- joints to bones ----------
/** What the mesh needs to know about its person. `girth`: how stout, 1 = as modelled; `turn`: where the head looks, to their left. */
export interface Build {
  variant: number;
  scale: number;
  umbrella: boolean;
  phone: boolean;
  girth: number;
  turn: number;
  /** what motion capture knows beyond the joints, see rig.ts: as it is drawn, and as the pose wants it */ detail: Float32Array;
  wish: Float32Array;
  /** how far telephone and umbrella are raised, 0 to 1; not a number: as far as they will be */ raised: [number, number];
  /** how far the hands are closed, rad */ fists: number;
  /** how much they have breathed in, see breath.ts */ air?: number;
}
const FISTS: [number, number] = [0, 0], MADE = { scale: 1, girth: 1, turn: 0, grip: FISTS, air: 0 };
/** how fast wrists, back and head follow the pose, 1/s */ const FOLLOW = 40;
const upOf = (g: Build, k: 0 | 1) => (Number.isNaN(g.raised[k]) ? +(k ? g.umbrella : g.phone && !g.umbrella) : g.raised[k]);
/** Raises or lowers what they hold in dt seconds. */
export function raise(g: Gait, dt: number) {
  g.easy = mix(g.easy ?? g.v, g.v, Math.min(1, dt * 5));
  for (const k of [0, 1] as const) {
    const to = +(k ? g.umbrella : g.phone && !g.umbrella), is = upOf(g, k);
    const most = dt * (k ? 1.5 : 2.2);
    g.raised[k] = is + clamp(to - is, -most, most);
  }
}
/** Bone matrices (three rows each) that carry the mesh of this person to the joints J. Without `dt` the details of the pose are there at once. */
export function bones(g: Build, J: Float32Array, out: Float32Array, at: number, foot?: Float32Array, dt = 1) {
  const D = g.detail, W = g.wish, e = 1 - Math.exp(-dt * FOLLOW);
  for (let k = 0; k < D.length; k += 4) {
    const f = D[k] * W[k] + D[k + 1] * W[k + 1] + D[k + 2] * W[k + 2] + D[k + 3] * W[k + 3] < 0 ? -e : e;
    let l = 0;
    for (let m = k; m < k + 4; m++) {
      D[m] = D[m] * (1 - e) + W[m] * f;
      l += D[m] * D[m];
    }
    l = 1 / Math.sqrt(l || 1);
    for (let m = k; m < k + 4; m++) D[m] *= l;
  }
  const [phone, shade] = [ease(upOf(g, 0)), ease(upOf(g, 1))], rifle = g.variant === GUARD;
  MADE.scale = g.scale;
  MADE.girth = g.girth;
  MADE.turn = g.turn;
  FISTS[0] = Math.max(g.fists, rifle ? 0 : shade * 1.05);
  FISTS[1] = Math.max(g.fists, phone * 0.3);
  MADE.air = g.air ?? 0;
  // who lies on the ground has no shoulders to raise
  draw(RIGS[g.variant], MADE, foot && MADE.air ? lifted(J, MADE.air * g.scale) : J, foot, D, out, at);
  out.fill(0, at + UMBRELLA * 12, at + RIG * 12);
  if (g.umbrella && rifle) thing(out, at + UMBRELLA * 12, [J[UMB * 3], J[UMB * 3 + 1], J[UMB * 3 + 2]], stick(J), g.scale, true);
  else if (shade > 0.02) thing(out, at + UMBRELLA * 12, palm(0, g.scale, 0.085, 0.028), opened(stick(J), shade), g.scale * Math.min(1, shade * 4), true);
  if (phone > 0.02) {
    const h = (HAND + 1) * 9, v = (n: number, f = 1): V3 => [AXES[h + n] * f, AXES[h + n + 1] * f, AXES[h + n + 2] * f];
    thing(out, at + PHONE * 12, palm(1, g.scale, 0.115, 0.036), [v(0), v(3), v(6)], g.scale * Math.min(1, phone * 2), false);
  }
}
/** a place in the left (0) or right hand: along the fingers, and out of the palm */
function palm(s: 0 | 1, k: number, along: number, out: number): V3 {
  const h = (HAND + s) * 9, t = (HAND + s) * 3;
  return [0, 1, 2].map(r => PLACE[t + r] + (AXES[h + r] * along + AXES[h + 3 + r] * out) * k) as V3;
}
/** An umbrella comes up closed, as thin as this, and is then spread; it is closed again before it goes down. */
const CLOSED = 0.17;
const opened = ([x, y, z]: [V3, V3, V3], up: number): [V3, V3, V3] => {
  const wide = mix(CLOSED, 1, ease(clamp((up - 0.4) / 0.6, 0, 1)));
  return [x.map(q => q * wide) as V3, y, z.map(q => q * wide) as V3];
};
/** the axes of what is held upright */
function stick(J: Float32Array): [V3, V3, V3] {
  const d = (a: number, b: number): V3 => [0, 1, 2].map(r => J[a * 3 + r] - J[b * 3 + r]) as V3, unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const y = unit(d(TOP, UMB)), s = d(SHL, SHR), t = s[0] * y[0] + s[1] * y[1] + s[2] * y[2], x = unit([s[0] - y[0] * t, s[1] - y[1] * t, s[2] - y[2] * t]);

  return [x, y, [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]];
}
/** Puts a thing somewhere. An umbrella or rifle is modelled round the joint for it, a telephone round 0. */
function thing(out: Float32Array, o: number, p: V3, [x, y, z]: [V3, V3, V3], k: number, held: boolean) {
  for (let r = 0; r < 3; r++) out.set([x[r] * k, y[r] * k, z[r] * k, p[r] - (held ? (y[r] * 1 + z[r] * 0.4) * k : 0)], o + r * 4);
}

// ---------- walking ----------
export interface Gait extends Build {
  x: number;
  y: number;
  z: number;
  yaw: number;
  v: number;
  phase: number;
  time: number;
  crouch: number;
  limp: number;
  /** the leg they spare when they limp: 1 = left, -1 = right */ lame?: number;
  /** which of the walks in motion.ts is theirs */ way: number;
  /** leaning forwards as they speed up and back as they brake, and into a turn, to their left; rad */ surge?: number;
  /** their own way of walking; without one, as recorded */ manner?: Manner | null;
  /** the speed that head and arms have got used to, m/s, see raise() */ easy?: number;
  bank?: number;
  /** what they do while they stand, see human/idle.ts */ idle?: Idle;
}
/** Set by pose() for each foot: whether it is on the ground, and the place it stands on, seen from the person: to the left, forwards. */
export const PLANT = new Float32Array(6);
/** metres covered by a left and a right step */
export const stride = (g: Pick<Gait, 'v' | 'scale' | 'variant' | 'way' | 'manner'>) => strideOf(g.v / g.scale, !!LOOKS[g.variant].woman, g.way, g.manner?.reach) * g.scale;
const P = new Float32Array(JOINTS * 3), GO = { v: 0, arms: 0, phase: 0, time: 0, woman: false, way: 0, reach: 1, phone: 0, umbrella: 0, idle: undefined as Idle | undefined };
/** Walking, running and standing, from motion capture. */
export function pose(g: Gait, J: Float32Array, foot: Float32Array) {
  const [LA, LB, L1, L2] = LIMBS[g.variant], c = g.crouch;
  GO.v = g.v / g.scale;
  GO.arms = Math.max(0.3, g.easy ?? g.v) / g.scale;
  GO.phase = g.phase;
  GO.time = g.time + g.scale * 90;
  GO.woman = !!LOOKS[g.variant].woman;
  GO.way = g.way;
  GO.reach = g.manner?.reach ?? 1;
  GO.idle = g.idle;
  GO.phone = ease(upOf(g, 0));
  GO.umbrella = g.variant === GUARD ? 0 : ease(upOf(g, 1));
  move(GO, P, foot, g.wish, PLANT);
  const go = clamp(g.v / 0.6, 0, 1), drop = 0.47 * c + g.limp * go * 0.034 * Math.max(0, Math.sin(g.phase * Math.PI * 2) * (g.lame ?? 1)), back = 0.1 * c, lean = c * 0.95 + (g.surge ?? 0) + (g.manner?.stoop ?? 0);
  if (g.manner) bear(g.manner, P, g.wish, PLANT, go, [1 - GO.umbrella, 1 - GO.phone], GO.arms, g.time, g.idle?.hands);
  if (lean || drop) {
    // the trunk leans from the hips, with head and arms
    const y = (P[HIL * 3 + 1] + P[HIR * 3 + 1]) / 2, z = (P[HIL * 3 + 2] + P[HIR * 3 + 2]) / 2, C = Math.cos(lean), S = Math.sin(lean);
    for (let o = 0; o < HIL * 3; o += 3) {
      const a = P[o + 1] - y, b = P[o + 2] - z;
      P[o + 1] = y - drop + a * C - b * S;
      P[o + 2] = z - back + a * S + b * C;
    }
  }
  if (g.manner && !c) steady(P, g.wish, RIGS[g.variant].into, go * (1 - GO.phone));
  for (const s of [0, 1]) {
    const h = (HIL + s) * 3, a = (ANL + s) * 3, side = s ? -1 : 1, apart = 0.07 * c * side, ahead = (s ? 0.16 : -0.2) * c;
    P[h + 1] -= drop;
    P[h + 2] -= back;
    P[a] += apart;
    P[a + 2] += ahead;
    PLANT[s * 3 + 1] += apart;
    PLANT[s * 3 + 2] += ahead;
    if (g.v < 0.12) PLANT[s * 3] = 1;
  }
  // knees and elbows stay on their side, with bones as long as they are
  for (const [a, m, b, l1, l2] of [[SHL, ELL, HAL, LA, LB], [SHR, ELR, HAR, LA, LB], [HIL, KNL, ANL, L1, L2], [HIR, KNR, ANR, L1, L2]]) {
    const leg = a >= HIL, o = m * 3, q = a * 3, e = b * 3;
    // where the joint lies beside the line from one end to the other: that way it bends
    const x = P[e] - P[q], y = P[e + 1] - P[q + 1], z = P[e + 2] - P[q + 2], t = ((P[o] - P[q]) * x + (P[o + 1] - P[q + 1]) * y + (P[o + 2] - P[q + 2]) * z) / (x * x + y * y + z * z || 1);
    bend(P, a, m, b, l1, l2, P[o] - P[q] - x * t, P[o + 1] - P[q + 1] - y * t, P[o + 2] - P[q + 2] - z * t + (leg ? 0.012 + 0.6 * c : 0));
  }
  const h = HAL * 3;
  P.set([P[h], P[h + 1] - 0.02, P[h + 2] + 0.03, P[h] - 0.05, P[h + 1] + 0.73, P[h + 2] - 0.06], UMB * 3);
  const C = Math.cos(g.yaw), S = Math.sin(g.yaw), roll = g.limp * Math.sin(g.phase * Math.PI * 2) * 0.034 * go + (g.bank ?? 0);
  for (let o = 0; o < JOINTS * 3; o += 3) {
    const x = (P[o] + Math.max(0, P[o + 1] - 0.1) * roll) * g.scale, z = P[o + 2] * g.scale;
    J[o] = g.x + x * C + z * S;
    J[o + 1] = g.y + P[o + 1] * g.scale;
    J[o + 2] = g.z - x * S + z * C;
  }
  for (const s of [0, 3]) {
    const x = foot[s], z = foot[s + 2];
    foot[s] = x * C + z * S;
    foot[s + 2] = -x * S + z * C;
  }
}
/** Nothing is known but the joints: wrists, back and head hang loose. */
export const loosen = (g: Build) => g.wish.set(LOOSE[+!!LOOKS[g.variant].woman]);

// ---------- at a car ----------
/** things done at a car: sitting at the wheel, holding the handle of a door, reaching for the driver, dragging them out, being dragged out, getting in and out */
export type Act = 'sit' | 'open' | 'reach' | 'pull' | 'pulled' | 'in' | 'out' | /** any pose, given as a row; see figure() */ 'free';
/** Bends a limb: joint m is set between a and b with bones l1 and l2, towards the pole (px, py, pz); b is drawn in if it is out of reach. */
export function bend(J: Float32Array, a: number, m: number, b: number, l1: number, l2: number, px: number, py: number, pz: number) {
  a *= 3; m *= 3; b *= 3; let x = J[b] - J[a], y = J[b + 1] - J[a + 1], z = J[b + 2] - J[a + 2]; const L = Math.hypot(x, y, z) || 1e-6, l = clamp(L, Math.abs(l1 - l2) + .06, (l1 + l2) * .998), q = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)); x /= L; y /= L; z /= L;
  const t = px * x + py * y + pz * z; px -= x * t; py -= y * t; pz -= z * t; const p = Math.hypot(px, py, pz) || 1; J[b] = J[a] + x * l; J[b + 1] = J[a + 1] + y * l; J[b + 2] = J[a + 2] + z * l; J[m] = J[a] + x * q + px / p * h; J[m + 1] = J[a + 1] + y * q + py / p * h; J[m + 2] = J[a + 2] + z * q + pz / p * h;
}
/** Gives all bones their length again after two poses have been mixed. */
export function mend(J: Float32Array, variant: number, k: number) {
  const [LA, LB, L1, L2, TR, NK] = LIMBS[variant];
  const R = REST[variant], v = (a: number, b: number, l: number, q = 1) => { a *= 3; b *= 3; const x = J[a] - J[b], y = J[a + 1] - J[b + 1], z = J[a + 2] - J[b + 2], f = l / (Math.hypot(x, y, z) || 1) * q; return [x * f, y * f, z * f]; }, mid = (a: number, b: number) => [0, 1, 2].map(j => (J[a * 3 + j] + J[b * 3 + j]) / 2);
  const h = mid(HIL, HIR), s = mid(SHL, SHR), l = TR * k / (Math.hypot(s[0] - h[0], s[1] - h[1], s[2] - h[2]) || 1), n = h.map((q, j) => q + (s[j] - q) * l), H = v(HIL, HIR, R[HIL * 3] * k), S = v(SHL, SHR, R[SHL * 3] * k), N = [0, 1, 2].map(j => J[j] - s[j]), f = Math.max(1, NK * k / (Math.hypot(N[0], N[1], N[2]) || 1));
  const pole = (a: number, m: number) => [0, 1, 2].map(j => J[m * 3 + j] - J[a * 3 + j]) as V3, E = [pole(SHL, ELL), pole(SHR, ELR), pole(HIL, KNL), pole(HIR, KNR)]; for (let j = 0; j < 3; j++) { J[j] = n[j] + N[j] * f; J[SHL * 3 + j] = n[j] + S[j]; J[SHR * 3 + j] = n[j] - S[j]; J[HIL * 3 + j] = h[j] + H[j]; J[HIR * 3 + j] = h[j] - H[j]; }
  bend(J, SHL, ELL, HAL, LA * k, LB * k, ...E[0]); bend(J, SHR, ELR, HAR, LA * k, LB * k, ...E[1]); bend(J, HIL, KNL, ANL, L1 * k, L2 * k, ...E[2]); bend(J, HIR, KNR, ANR, L1 * k, L2 * k, ...E[3]);
}
/** One pose in few numbers: hips x, y, z; trunk forwards, to the left, turned; left foot x, y, z, toes up; right foot; left hand x, y, z; right hand; how far the head hangs forwards; elbows outwards */
const SIT = [0, .5, 0, -.22, 0, 0, /**/ .13, .205, .6, .15, /**/ -.1, .205, .63, .1, /**/ .17, .93, .37, -.17, .93, .37, /**/ 0, .5], HOLD = [0, .86, .1, .5, 0, 0, /**/ .1, .085, .22, 0, /**/ -.12, .1, -.26, -.2, /**/ .13, 1.02, .72, -.13, 1.02, .72, /**/ .35, .7];
/** after the time: from standing to seated (the first row is put in front), */ const IN = [[.35, 0, .82, -.02, .38, 0, 0, .1, .085, .02, 0, -.13, .3, .22, .1, .25, 1.02, .2, -.22, 1.05, .32, .5, .5], [.7, 0, .57, 0, .38, 0, 0, .12, .25, .24, 0, -.1, .27, .56, .1, .2, .95, .36, -.18, .97, .42, .45, .5], [1, ...SIT]],
  /** reaching into the car, */ TAKE = [[.5, 0, .885, .05, .2, 0, 0, .1, .16, .14, .1, -.1, .09, -.12, -.1, .16, 1.12, .42, -.16, 1.1, .42, .2, .6], [1, ...HOLD]],
  /** one hand on the door, */ GRIP = [[1, 0, .875, .02, .16, 0, 0, .11, .085, .1, 0, -.12, .085, -.12, 0, .2, .84, .12, -.2, .84, .12, .2, .5]],
  /** leaning back and stepping backwards, */ PULL = curve([[0, ...HOLD], [.25, 0, .84, .02, .28, .03, 0, .12, .16, .3, .1, -.12, .085, -.14, 0, .13, 1.04, .58, -.13, 1.04, .58, .2, .7], [.5, 0, .81, -.03, .02, .03, 0, .12, .1, -.08, -.1, -.13, .1, .2, .15, .13, 1.06, .46, -.13, 1.06, .46, .05, .7], [.75, 0, .8, -.06, -.14, -.02, 0, .13, .085, .14, 0, -.13, .17, -.08, -.2, .13, 1.1, .4, -.13, 1.1, .4, .05, .7], [1, 0, .8, -.08, -.2, 0, 0, .13, .085, .26, .1, -.13, .09, -.3, -.1, .13, 1.15, .38, -.13, 1.15, .38, .1, .7]]),
  /** and dragged out by the collar, feet behind, arms in the air */ OUT = curve([[0, ...SIT], [.25, 0, .55, 0, .25, .06, .1, .13, .22, .5, .1, -.1, .24, .55, 0, .3, 1.05, .38, -.27, .95, .42, .25, .7], [.5, 0, .65, 0, .8, .12, .2, .13, .17, .26, -.1, -.1, .21, .28, -.3, .48, 1.06, .42, -.4, .84, .46, .55, .8], [.75, 0, .73, 0, .95, -.04, 0, .13, .13, .12, 0, -.1, .17, -.14, -.7, .55, 1.12, .56, -.5, 1.05, .6, .6, .9], [1, 0, .84, 0, .6, -.12, -.2, .14, .1, .24, .1, -.1, .175, -.4, -.8, .5, 1.52, .46, -.46, 1.4, .55, .2, .9]]);
/** Like pose(), for one of these; t runs from 0 to 1. The place is that of the hips on the ground, which standing is also that of the feet; seated, the feet are .6 m in front of it. `seat`: height of the hips on the seat; `grab`: where the hands hold on, a place in the world. */
export function act(g: Gait, kind: Act, t: number, J: Float32Array, foot: Float32Array, seat = .5, grab?: V3) {
  t = clamp(t, 0, 1); if (kind === 'out') { kind = 'in'; t = 1 - t; } const up = seat / g.scale - .5; let v: number[], high = 0, hold = 0, wide = 0;
  if (kind === 'in' || kind === 'reach' || kind === 'open') { pose(g, J, foot); /* starts from however they stand */ const a = (k: number) => P[k], m = (a: number, b: number, k: number) => (P[a * 3 + k] + P[b * 3 + k]) / 2, stand = [0, m(HIL, HIR, 0), m(HIL, HIR, 1), m(HIL, HIR, 2), Math.asin(clamp((m(SHL, SHR, 2) - m(HIL, HIR, 2)) / LIMBS[g.variant][4], -1, 1)), 0, 0, ...[ANL, ANR].flatMap(k => [a(k * 3), a(k * 3 + 1), a(k * 3 + 2), 0]), ...[HAL, HAR].flatMap(k => [a(k * 3), a(k * 3 + 1), a(k * 3 + 2)]), 0, .5]; v = curve([stand, ...(kind === 'in' ? IN : kind === 'open' ? GRIP : TAKE)])(kind === 'in' ? t : ease(t)); if (kind === 'in') high = ease(t); else if (kind === 'open') hold = ease(clamp(t * 2, 0, 1)); else { hold = ease(clamp(t * 2 - 1, 0, 1)); wide = hold; } }
  else if (kind === 'pull') { v = PULL(t); hold = 1; wide = 1 - ease(t); } else if (kind === 'pulled') { v = OUT(t); high = 1 - ease(t); } else { v = SIT; high = 1; }
  const lift = up * (kind === 'in' || kind === 'pulled' || kind === 'sit' ? high : wide);
  const C = Math.cos(g.yaw), S = Math.sin(g.yaw), q = [...v];
  q[1] += up * high;
  for (const s of [0, 1]) {
    const d = s ? -1 : 1, h = 14 + s * 3;
    q[7 + s * 4] = Math.max(.085, v[7 + s * 4] + up * high);
    q[h + 1] += lift;
    if (!grab || !hold) continue;
    const X = grab[0] - g.x, Z = grab[2] - g.z, k = g.scale, a = (X * C - Z * S) / k;
    if (kind === 'open' && a * d <= 0 && (a || !s)) continue;
    q[h] = mix(q[h], a + (kind === 'open' ? 0 : d * .12), hold);
    q[h + 1] = mix(q[h + 1], (grab[1] - g.y) / k + .02, hold);
    q[h + 2] = mix(q[h + 2], (X * S + Z * C) / k - (kind === 'open' ? .03 : .1), hold);
  }
  figure(g, q, J, foot);
}
/** m; more only looks as if they sat down */ const SINK = .07;
/** The joints of one pose, given as a row like SIT, with the hands and feet where they are to be. Four more numbers may follow: how far each knee points outwards, the elbows backwards, and how upright the right hand holds an umbrella or a rifle, 1 = quite. */
export function figure(g: Gait, v: number[], J: Float32Array, foot: Float32Array) {
  const [LA, LB, L1, L2, TR, NK] = LIMBS[g.variant];
  loosen(g);
  const C = Math.cos(g.yaw), S = Math.sin(g.yaw), [hx, , hz, lean, side, turn] = v, R = REST[g.variant], set = (k: number, x: number, y: number, z: number) => { P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; };
  const hw = R[HIL * 3], sw = R[SHL * 3], cs = Math.cos(side), ux = -Math.sin(side), uy = Math.cos(lean) * cs, uz = Math.sin(lean) * cs;
  let low = 0; // the rows are for legs of one length: hips sink until shorter ones reach the ground or the pedal
  for (const s of [0, 1]) { const f = 6 + s * 4, flat = Math.hypot(v[f] - hx - (s ? -hw : hw), v[f + 2] - hz), far = (L1 + L2) * .995; if (flat < far) low = Math.max(low, v[1] - v[f + 1] - Math.sqrt(far * far - flat * flat)); }
  const y0 = v[1] - Math.min(low, SINK), sy = y0 + uy * TR;
  let ax = Math.cos(turn), ay = 0, az = -Math.sin(turn); { const d = ax * ux + az * uz; ax -= ux * d; ay -= uy * d; az -= uz * d; const l = Math.hypot(ax, ay, az); ax /= l; ay /= l; az /= l; } // the shoulders stand square to the trunk
  for (const s of [0, 1]) { const d = s ? -1 : 1, f = 6 + s * 4, h = 14 + s * 3; set(HIL + s, hx + d * hw, y0, hz); set(ANL + s, v[f], v[f + 1], v[f + 2]); const out = v[22 + s] ?? 0; bend(P, HIL + s, KNL + s, ANL + s, L1, L2, d * (.18 + out), .5 - out * .5, 1 - out * .6); foot[s * 3] = d * .1; foot[s * 3 + 1] = Math.sin(v[f + 3]); foot[s * 3 + 2] = Math.cos(v[f + 3]);
    set(SHL + s, hx + ux * TR + ax * sw * d, sy + ay * sw * d, hz + uz * TR + az * sw * d); set(HAL + s, v[h], v[h + 1], v[h + 2]); bend(P, SHL + s, ELL + s, HAL + s, LA, LB, d * v[21], -.8, -(v[24] ?? .35)); }
  const n = lean + v[20] * .6; set(HEAD, hx + ux * TR - Math.sin(side * .6) * NK, sy + Math.cos(n) * NK, hz + uz * TR + Math.sin(n) * NK + .02); const h = HAR * 3; set(UMB, P[h], P[h + 1] - .02, P[h + 2] + .03); const tip = 1 - (v[25] ?? 0); set(TOP, P[h] + .04 * tip, P[h + 1] + .73, P[h + 2] + .03 - .09 * tip);
  for (let k = 0; k < JOINTS; k++) { const o = k * 3, x = P[o] * g.scale, z = P[o + 2] * g.scale; J[o] = g.x + x * C + z * S; J[o + 1] = g.y + P[o + 1] * g.scale; J[o + 2] = g.z - x * S + z * C; } for (const s of [0, 3]) { const x = foot[s], z = foot[s + 2]; foot[s] = x * C + z * S; foot[s + 2] = -x * S + z * C; }
}
