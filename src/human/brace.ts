import type { Person } from '../crowd';
import { ANL, ELL, HAL, HEAD, HIL, HIR, LIMBS, SHL, SHR, UMB, bend } from '../body';
import { clamp, cross, type V3 } from '../math';
import { holds, soreness } from './alarm';
/** What somebody does while they fall and lie there, on top of the weights and sticks of crowd.ts: as long as they are awake they put out their
 *  hands, keep the chin in and the legs together; no arm goes behind the back or through the ribs; and once they lie they feel for what hurts. */

/** m/s², the most that muscles give to a hand, a foot and the head */ const ARM = 70,
  LEG = 26,
  NECK = 45;
/** s, after which they let themselves fall: else somebody who leans on a car would never come to rest */ const TIRED = 3.2;
/** a hand ahead of the fall, m of the arm */ const OUT = 0.88;
/** how far behind the chest an elbow and a hand may go, m, and how much room the ribs take: to the side and to the front, m */
const BEHIND = [0.15, 0.3],
  RIBS = [0.17, 0.13];

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const middle = (J: Float32Array, a: number, b: number) => [0, 1, 2].map(k => (J[a * 3 + k] + J[b * 3 + k]) / 2) as V3;
const unit = (v: V3) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l] as V3;
};
/** up along the trunk, to their left, and the way it faces */
function trunk(J: Float32Array) {
  const h = middle(J, HIL, HIR),
    s = middle(J, SHL, SHR),
    u = unit([s[0] - h[0], s[1] - h[1], s[2] - h[2]]),
    a: V3 = [J[SHL * 3] - J[SHR * 3], J[SHL * 3 + 1] - J[SHR * 3 + 1], J[SHL * 3 + 2] - J[SHR * 3 + 2]],
    d = dot(a, u),
    l = unit([a[0] - u[0] * d, a[1] - u[1] * d, a[2] - u[2] * d]);
  return { h, s, u, l, f: cross(l, u) };
}

/** Muscles, for a step of dt: they change the speed that is kept in O, and push the trunk back as much as they pull. `kg`: weights of the joints. */
export function brace(p: Person, dt: number, floor: number, kg: number[]) {
  if (p.dead || p.since > TIRED) return;
  const { J, O } = p,
    { h, s, u, f, l } = trunk(J),
    high = Math.min(s[1], h[1]) - floor,
    awake = clamp(p.since / 0.12, 0, 1) * clamp(1.4 - p.hurt / 12, 0.35, 1) * clamp(TIRED - p.since, 0, 1) * clamp((high - 0.17) / 0.14, 0, 1);
  if (awake <= 0) return;
  const speed = (j: number) => [0, 1, 2].map(k => (J[j * 3 + k] - O[j * 3 + k]) / dt) as V3,
    chest = speed(SHL).map((v, k) => (v + speed(SHR)[k]) / 2) as V3,
    [, , L1, L2] = LIMBS[p.variant],
    arm = LIMBS[p.variant][0] + LIMBS[p.variant][1];
  /** pulls a joint towards a place that moves with the chest; `on`: the joints that hold against it */
  const pull = (j: number, to: V3, most: number, on: number[]) => {
    const v = speed(j),
      a = to.map((q, k) => (q - J[j * 3 + k]) * 190 - (v[k] - chest[k]) * 20) as V3,
      far = Math.hypot(...a),
      q = Math.min(1, most / (far || 1)) * awake * dt * dt * kg[j],
      all = on.reduce((m, n) => m + kg[n], 0);
    for (let k = 0; k < 3; k++) {
      O[j * 3 + k] -= (a[k] * q) / kg[j];
      for (const n of on) O[n * 3 + k] += (a[k] * q) / all;
    }
  };
  // the hands go where the ground will be: down, and ahead of the way they fly; behind the back they do not get
  const tilt = clamp((0.93 - u[1]) / 0.25, 0, 1),
    flat = Math.hypot(chest[0], chest[2]),
    ahead = Math.min(0.75, flat * 0.2) / (flat || 1);
  for (const k of [0, 1]) {
    const side = k ? -1 : 1,
      d: V3 = [chest[0] * ahead, -1, chest[2] * ahead],
      back = dot(d, f);
    // on their back they catch themselves beside the hips
    for (let q = 0; q < 3; q++) d[q] += f[q] * (Math.max(0, -0.45 - back) + 0.1) + l[q] * side * 0.28 - u[q] * Math.max(0, -back) * 0.6;
    const e = unit(d),
      o = (SHL + k) * 3,
      room = Math.max(0.3, Math.min(OUT * arm * p.scale, (J[o + 1] - floor) / Math.max(0.2, -e[1])));
    // still upright they only spread the arms
    const to = [0, 1, 2].map(q => J[o + q] + (e[q] * tilt + (l[q] * side * 0.75 + f[q] * 0.5 - (q === 1 ? 0.15 : 0)) * (1 - tilt)) * room) as V3;
    pull(HAL + k, to, ARM, [SHL, SHR]);
  }
  // the chin to the chest, the more so on the back
  const chin = 0.05 + clamp(f[1], 0, 1) * 0.1,
    neck = LIMBS[p.variant][5] * p.scale;
  pull(HEAD, s.map((v, q) => v + u[q] * neck + f[q] * chin) as V3, NECK, [SHL, SHR]);
  // legs half bent, not thrown about
  const leg = (L1 + L2) * p.scale;
  for (const k of [0, 1]) {
    const o = (HIL + k) * 3,
      bent = (k ? 0.3 : 0.14) + 0.1 * tilt;
    pull(ANL + k, [0, 1, 2].map(q => J[o + q] - u[q] * leg * 0.86 + f[q] * leg * bent) as V3, LEG, [HIL, HIR]);
  }
}

/** Keeps arms where shoulders let them be: not far behind the back, and not in the trunk. */
export function limits(J: Float32Array, scale: number) {
  const { h, s, u, l, f } = trunk(J),
    long = (s[0] - h[0]) * u[0] + (s[1] - h[1]) * u[1] + (s[2] - h[2]) * u[2];
  for (const k of [0, 1]) {
    const side = k ? -1 : 1;
    for (const [n, j] of [ELL + k, HAL + k].entries()) {
      const o = j * 3,
        d: V3 = [J[o] - h[0], J[o + 1] - h[1], J[o + 2] - h[2]];
      let front = dot(d, f),
        out = dot(d, l) * side;
      const [f0, o0] = [front, out],
        up = dot(d, u);
      if (front < -BEHIND[n] * scale) front = -BEHIND[n] * scale;
      if (up > -0.05 && up < long) {
        const a = out / (RIBS[0] * scale),
          b = front / (RIBS[1] * scale),
          q = Math.hypot(a, b);
        // out at their own side, or across the belly
        if (q < 1) {
          if (front > 0.04) front += (1 - q) * RIBS[1] * scale;
          else out += (1 - q) * RIBS[0] * scale;
        }
        if (front < 0.02 && out < 0) out += Math.min(0.03, -out);
      }
      const [x, y] = [(front - f0) * 0.5, (out - o0) * 0.5 * side];
      if (!x && !y) continue;
      for (let q = 0; q < 3; q++) J[o + q] += f[q] * x + l[q] * y;
    }
  }
}

/** s, for which they lie there so before they get up */ export const ACHES = 1.3;
/** Somebody alive who has come to rest moves slowly: a hand goes to what hurts, and a knee comes up. */
export function ache(p: Person, dt: number) {
  p.fright.held += dt;
  const { J } = p,
    k = p.scale,
    [LA, LB, L1, L2] = LIMBS[p.variant],
    e = 1 - Math.exp(-dt * 3),
    sore = soreness(p),
    { f } = trunk(J);
  const go = (a: number, to: V3, l1: number, l2: number, pole: V3) => {
    const o = (a + 4) * 3,
      m = (a + 2) * 3;
    // the lower joint keeps its height above the road
    for (let q = 0; q < 3; q++) J[o + q] += (to[q] - J[o + q]) * e;
    J[o + 1] = Math.max(J[o + 1], p.floor[a + 4]);
    const was = [0, 1, 2].map(q => J[m + q] - J[a * 3 + q] + pole[q] * e) as V3;
    bend(J, a, a + 2, a + 4, l1 * k, l2 * k, ...was);
    if (J[m + 1] < p.floor[a + 2]) J[m + 1] = p.floor[a + 2];
  };
  const [s, to] = holds(J, sore, k);
  go(SHL + s, to, LA, LB, [0, 0, 0]);
  if (f[1] < 0.35) return;
  // on their back
  const leg = HIL + (sore >= HIL && sore < UMB ? 1 - (sore % 2) : 1),
    hip = [J[leg * 3], J[leg * 3 + 1], J[leg * 3 + 2]] as V3,
    a = (leg + 4) * 3,
    d = [J[a] - hip[0], 0, J[a + 2] - hip[2]],
    far = Math.hypot(d[0], d[2]) || 1,
    near = Math.min(far, 0.58 * (L1 + L2) * k) / far;
  go(leg, [hip[0] + d[0] * near, p.floor[leg + 4], hip[2] + d[2] * near], L1, L2, [0, 0.4, 0]);
}
