// The siren of the police car: a wail that rises and falls, calculated like all other sounds. sound() in traffic.ts says who sounds it, audio.ts plays it.
import { clamp, type V3 } from './math';

/** a siren that sounds: where it is, how fast it moves, and whether the player drives the car */
export interface Siren {
  x: number;
  z: number;
  vx: number;
  vz: number;
  own: boolean;
}
/** seconds for one rise and fall */
const WAIL = 4.6;
const LOW = 620;
const HIGH = 1420;
/** metres after which it is no longer heard */
export const HEARD = 260;

/** One rise and fall, made so that its end runs into its beginning. The rise takes a third of the time. */
export function wail(sr: number): Float32Array<ArrayBuffer> {
  const n = Math.round(sr * WAIL);
  const pitch = (i: number) => {
    const p = i / n;
    const up = p < 0.35 ? p / 0.35 : (1 - p) / 0.65;
    return LOW * (HIGH / LOW) ** (0.5 - 0.5 * Math.cos(Math.PI * up));
  };
  let turns = 0;
  for (let i = 0; i < n; i++) turns += pitch(i) / sr;
  const whole = Math.round(turns) / turns; // a whole number of waves fits into the loop
  // the horn of the loudspeaker lets the middle through: bass is missing and the top is soft
  const horn = (f: number) => 1 / Math.sqrt(1 + (700 / f) ** 4) / Math.sqrt(1 + (f / 3200) ** 4);
  const out = new Float32Array(n);
  let phase = 0;
  let top = 1e-6;
  for (let i = 0; i < n; i++) {
    const f = pitch(i) * whole;
    phase += f / sr;
    let v = 0;
    for (let k = 1; k * f < Math.min(9000, sr / 2); k++) v += (Math.sin(2 * Math.PI * phase * k) * horn(k * f) * (k % 2 ? 1 : 0.35)) / k;
    out[i] = v;
    top = Math.max(top, Math.abs(v));
  }
  for (let i = 0; i < n; i++) out[i] *= 0.95 / top;
  return out;
}

/** How the siren reaches the listener: loudness, side (-1 left, 1 right), highest pitch let through, and how motion shifts it. `move`: speed of the listener, x and z. */
export function heard(s: Siren, eye: V3, at: V3, move: number[], inside: boolean) {
  if (s.own) return { gain: inside ? 0.1 : 0.16, pan: 0, cut: inside ? 1100 : 5000, rate: 1 };
  const x = s.x - eye[0];
  const z = s.z - eye[2];
  const d = Math.max(1, Math.hypot(x, z));
  const fx = at[0] - eye[0];
  const fz = at[2] - eye[2];
  const away = ((s.vx - move[0]) * x + (s.vz - move[1]) * z) / d;
  const fade = clamp(1 - d / HEARD, 0, 1);
  return {
    gain: ((0.28 * 32) / (32 + d)) * fade * (inside ? 0.55 : 1),
    pan: clamp((fz * x - fx * z) / (d * Math.max(0.01, Math.hypot(fx, fz))), -1, 1) * -0.7 || 0,
    cut: (inside ? 1300 : 6500) * (0.25 + 0.75 * fade),
    rate: clamp(340 / (340 + away), 0.85, 1.18),
  };
}
