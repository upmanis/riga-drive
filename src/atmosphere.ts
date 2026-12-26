// The colour of a clear sky, worked out from the air itself: sunlight scattered by air (blue) and haze (white around the sun) and swallowed by ozone, which makes
// the blue hour. The air is a round shell, so the sky goes on glowing when the sun is down. Follows S. Hillaire, "A Scalable and Production Ready Sky and
// Atmosphere Rendering Technique" (2020). It depends on the height of the sun alone and is a small picture, so it is worked out here and not for every pixel.
import type { V3 } from './math';

/** radii in kilometres */
const GROUND = 6360;
const TOP = 6450;
/** scattering and absorption per kilometre at sea level, red green blue */
const AIR: V3 = [0.0058, 0.01356, 0.0331];
const HAZE = 0.0036;
const HAZE_ALL = 0.004;
const OZONE: V3 = [0.00065, 0.00188, 0.000085];
const ALBEDO = 0.2;
const thin = (h: number) => Math.exp(-h / 8);
const low = (h: number) => Math.exp(-h / 1.2);
const layer = (h: number) => Math.max(0, 1 - Math.abs(h - 25) / 15);

/** size of the picture: across, the angle from the sun over the horizon, 0 to half a turn, once for the light of the air and once for that of the haze; up, the height */
export const WIDE = 64;
export const HIGH = 64;

/** how far a ray goes from r kilometres above the centre, cos m from straight up, until it leaves the air or hits the ground */
function reach(r: number, m: number): [far: number, hits: boolean] {
  const g = r * r * (m * m - 1) + GROUND * GROUND;
  if (m < 0 && g > 0) return [-r * m - Math.sqrt(g), true];
  return [-r * m + Math.sqrt(Math.max(0, r * r * (m * m - 1) + TOP * TOP)), false];
}

// How much sunlight arrives at a height, for every angle of the sun. The angle is spaced closely around the horizon.
const NH = 32;
const NM = 160;
const horizon = (r: number) => -Math.sqrt(Math.max(0, 1 - (GROUND / r) ** 2));
let through: Float32Array | undefined;
let again: Float32Array | undefined;
const heightOf = (i: number) => (i / (NH - 1)) ** 2 * (TOP - GROUND);

function table() {
  const t = new Float32Array(NH * NM * 3);
  for (let i = 0; i < NH; i++) {
    const r = GROUND + heightOf(i) + 0.001;
    for (let j = 0; j < NM; j++) {
      const x = (j / (NM - 1)) * 2 - 1;
      const m = Math.max(-1, Math.min(1, horizon(r) + Math.sign(x) * x * x * 1.1));
      const [far, hits] = reach(r, m);
      if (hits) continue;
      let a = 0;
      let b = 0;
      let c = 0;
      const n = 48;
      let from = 0;
      for (let k = 1; k <= n; k++) {
        const to = far * (k / n) ** 1.6;
        const s = (from + to) / 2;
        const h = Math.max(0, Math.sqrt(r * r + s * s + 2 * r * s * m) - GROUND);
        a += thin(h) * (to - from);
        b += low(h) * (to - from);
        c += layer(h) * (to - from);
        from = to;
      }
      for (let k = 0; k < 3; k++) t[(i * NM + j) * 3 + k] = Math.exp(-AIR[k] * a - HAZE_ALL * b - OZONE[k] * c);
    }
  }
  return t;
}
/** Reads the share of sunlight that arrives h kilometres up when the sun stands at cos m from straight up. */
function arrives(h: number, m: number, out: V3): V3 {
  const t = (through ??= table());
  const y = Math.sqrt(Math.min(1, Math.max(0, h / (TOP - GROUND)))) * (NH - 1);
  const e = (m - horizon(GROUND + h)) / 1.1;
  const x = Math.min(NM - 1.001, Math.max(0, (Math.sign(e) * Math.sqrt(Math.abs(e)) * 0.5 + 0.5) * (NM - 1)));
  const i = Math.min(NH - 2, y | 0);
  const j = x | 0;
  const v = y - i;
  const u = x - j;
  const o = (i * NM + j) * 3;
  const p = o + NM * 3;
  for (let k = 0; k < 3; k++) out[k] = (t[o + k] * (1 - u) + t[o + 3 + k] * u) * (1 - v) + (t[p + k] * (1 - u) + t[p + 3 + k] * u) * v;
  return out;
}
/** Sunlight (red, green, blue shares) that reaches a place h kilometres up. y: sine of the height of the sun. */
export const sunlight = (y: number, h = 0): V3 => arrives(h, y, [0, 0, 0]);

// Light scattered more than once, taken as even in all directions. For 12 heights and 24 angles of the sun.
const MH = 12;
const MM = 24;
const angleOf = (j: number) => -0.45 + (j / (MM - 1)) ** 1.5 * 1.45;
function scattered() {
  const t = new Float32Array(MH * MM * 3);
  const s: V3 = [0, 0, 0];
  for (let i = 0; i < MH; i++)
    for (let j = 0; j < MM; j++) {
      const r = GROUND + (i / (MH - 1)) ** 2 * 60 + 0.01;
      const sy = angleOf(j);
      const sx = Math.sqrt(Math.max(0, 1 - sy * sy));
      const first = [0, 0, 0];
      const kept = [0, 0, 0];
      const D = 32;
      for (let d = 0; d < D; d++) {
        const y = 1 - (2 * (d + 0.5)) / D;
        const a = d * 2.39996;
        const x = Math.sqrt(1 - y * y) * Math.cos(a);
        const [far, hits] = reach(r, y);
        const T = [1, 1, 1];
        const n = 14;
        let from = 0;
        for (let k = 1; k <= n; k++) {
          const to = far * (k / n) ** 1.5;
          const at = (from + to) / 2;
          const step = to - from;
          from = to;
          const R = Math.sqrt(r * r + at * at + 2 * r * at * y);
          const h = Math.max(0, R - GROUND);
          arrives(h, ((r + at * y) * sy + at * x * sx) / R, s);
          for (let c = 0; c < 3; c++) {
            const sc = AIR[c] * thin(h) + HAZE * low(h);
            const ex = AIR[c] * thin(h) + HAZE_ALL * low(h) + OZONE[c] * layer(h);
            const q = ex > 1e-9 ? (T[c] * sc * (1 - Math.exp(-ex * step))) / ex : 0;
            first[c] += (q * s[c]) / (4 * Math.PI * D);
            kept[c] += q / D;
            T[c] *= Math.exp(-ex * step);
          }
        }
        if (hits) {
          const m = ((r + far * y) * sy + far * x * sx) / GROUND;
          arrives(0, m, s);
          for (let c = 0; c < 3; c++) first[c] += (T[c] * s[c] * Math.max(0, m) * ALBEDO) / (Math.PI * D);
        }
      }
      for (let c = 0; c < 3; c++) t[(i * MM + j) * 3 + c] = first[c] / (1 - kept[c]);
    }
  return t;
}
function moreThanOnce(h: number, m: number, out: V3): V3 {
  const t = (again ??= scattered());
  const y = Math.sqrt(Math.min(1, h / 60)) * (MH - 1);
  const x = Math.min(MM - 1.001, Math.max(0, (Math.max(0, m + 0.45) / 1.45) ** (1 / 1.5) * (MM - 1)));
  const i = Math.min(MH - 2, y | 0);
  const j = x | 0;
  const v = y - i;
  const u = x - j;
  const o = (i * MM + j) * 3;
  const p = o + MM * 3;
  for (let k = 0; k < 3; k++) out[k] = (t[o + k] * (1 - u) + t[o + 3 + k] * u) * (1 - v) + (t[p + k] * (1 - u) + t[p + 3 + k] * u) * v;
  return out;
}

/** One ray from the ground, for sunlight of strength 1: what the air sends (its own unevenness included), then what the haze would send if it were even. */
function ray(sun: number, up: number, along: number, out: number[]) {
  const r = GROUND + 0.05;
  const flat = Math.sqrt(1 - up * up);
  const side = Math.sqrt(Math.max(0, 1 - sun * sun));
  const [far] = reach(r, Math.max(up, 0));
  const c = up * sun + flat * side * along;
  const even = (3 / (16 * Math.PI)) * (1 + c * c);
  const T = [1, 1, 1];
  const s: V3 = [0, 0, 0];
  const m: V3 = [0, 0, 0];
  out.fill(0);
  const n = 26;
  let from = 0;
  for (let k = 1; k <= n; k++) {
    const to = far * (k / n) ** 2;
    const at = (from + to) / 2;
    const step = to - from;
    from = to;
    const R = Math.sqrt(r * r + at * at + 2 * r * at * up);
    const h = Math.max(0, R - GROUND);
    const mu = ((r + at * up) * sun + at * flat * along * side) / R;
    const a = thin(h);
    const b = low(h);
    const o = layer(h);
    arrives(h, mu, s);
    moreThanOnce(h, mu, m);
    for (let q = 0; q < 3; q++) {
      const ex = AIR[q] * a + HAZE_ALL * b + OZONE[q] * o;
      const go = Math.exp(-ex * step);
      const w = ex > 1e-9 ? (T[q] * (1 - go)) / ex : 0;
      out[q] += w * (AIR[q] * a * (s[q] * even + m[q]) + HAZE * b * m[q]);
      out[q + 3] += w * HAZE * b * s[q];
      T[q] *= go;
    }
  }
  return out;
}
/** Three numbers in one: nine bits each and a shared scale. */
function pack(r: number, g: number, b: number) {
  const top = Math.max(r, g, b, 1e-9);
  const e = Math.max(-15, Math.min(16, Math.floor(Math.log2(top)) + 1));
  const k = 2 ** (9 - e);
  const q = (v: number) => Math.min(511, Math.max(0, Math.round(v * k)));
  return (((e + 15) << 27) | (q(b) << 18) | (q(g) << 9) | q(r)) >>> 0;
}
/** colour of the blue hour, for a brightness of 1 */
const DUSK: V3 = [0.43, 1.05, 2.18];
/** and of haze by day */
const WHITE: V3 = [0.93, 1, 1.21];
const lightness = (r: number, g: number, b: number) => r * 0.2126 + g * 0.7152 + b * 0.0722 + 1e-12;
/** height above the horizon, 0 to 1 as a sine, of a row of the picture; close together near the horizon */
export const rowUp = (j: number) => ((j + 0.5) / HIGH) ** 2;

export interface Clear {
  /** the picture, as rgb9e5ufloat, for sunlight of strength 1 times `gain` */ data: Uint32Array<ArrayBuffer>;
  /** colour overhead and mean colour just above the horizon, for sunlight of strength 1 */ zenith: V3;
  horizon: V3;
}
/** The clear sky under a sun whose height has the sine y. gain(zenith, horizon) says how much brighter than for sunlight of strength 1 it is stored. */
export function clearSky(y: number, gain: (zenith: V3, horizon: V3) => number): Clear {
  const q = [0, 0, 0, 0, 0, 0];
  const all = new Float32Array(WIDE * 2 * HIGH * 3);
  for (let j = 0; j < HIGH; j++)
    for (let i = 0; i < WIDE; i++) {
      ray(y, rowUp(j), Math.cos((i / (WIDE - 1)) * Math.PI), q);
      for (let k = 0; k < 3; k++) {
        all[(j * WIDE * 2 + i) * 3 + k] = q[k];
        all[(j * WIDE * 2 + WIDE + i) * 3 + k] = q[k + 3];
      }
    }
  const mean = (j: number): V3 => {
    const c: V3 = [0, 0, 0];
    for (let i = 0; i < WIDE; i++)
      for (let k = 0; k < 3; k++) c[k] += (all[(j * WIDE * 2 + i) * 3 + k] + all[(j * WIDE * 2 + WIDE + i) * 3 + k] * 0.06) / WIDE;
    return c;
  };
  const zenith = mean(HIGH - 1);
  const horizon = mean(Math.floor(HIGH * 0.28));
  const g = gain(zenith, horizon);
  // Near the horizon the air over a city by the sea is a little whiter than clean air. At dusk the light that went far through ozone is bluer than so few steps
  // along a ray can tell: a push towards the blue hour, most overhead and away from the sun; and the eye sees the glow and the dark side less far apart.
  const blue = Math.min(1, Math.max(0, (0.1 - y) / 0.16));
  const middle = lightness(horizon[0], horizon[1], horizon[2]);
  for (let j = 0; j < HIGH; j++) {
    const up = rowUp(j);
    const high = Math.min(1, up / 0.45);
    const white = 0.4 * Math.exp(-up * 9) * (1 - blue);
    for (let i = 0; i < WIDE * 2; i++) {
      const away = ((i % WIDE) / (WIDE - 1)) ** 0.7;
      const t = blue * 0.85 * (1 - (1 - away * 0.8) * (1 - 0.35 * blue) * (1 - high * (2 - high)));
      const o = (j * WIDE * 2 + i) * 3;
      const l = lightness(all[o], all[o + 1], all[o + 2]);
      const even = i < WIDE ? (l / middle) ** (-0.4 * blue) : 1 - 0.5 * blue;
      for (let k = 0; k < 3; k++) all[o + k] = (all[o + k] * (1 - t - white) + l * DUSK[k] * t + l * WHITE[k] * white) * even;
    }
  }
  const data = new Uint32Array(WIDE * 2 * HIGH);
  for (let i = 0; i < data.length; i++) data[i] = pack(all[i * 3] * g, all[i * 3 + 1] * g, all[i * 3 + 2] * g);
  return { data, zenith, horizon };
}
