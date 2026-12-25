// The sound of the fountain in front of the Riga Congress Centre, calculated like that of the rain: falling water, single splashes, and bubbles in the pool.
import plan from './fountain.json';
import { clamp, type V3 } from './math';
import { drops, level, wash } from './rainsound';

/** seconds until the loop repeats */
export const LONG = 6.7;
/** metres from the rim after which it is no longer heard */
const REACH = 90;

/** One side of the stereo loop. Its end runs on into its beginning. */
export function falling(sr: number): Float32Array<ArrayBuffer> {
  const hiss = wash(sr, LONG),
    splashes = drops(sr, LONG, 420, 700, 3600, 0.006),
    bubbles = drops(sr, LONG, 70, 240, 700, 0.02),
    n = hiss.length,
    turn = (2 * Math.PI) / n,
    start = Math.random() * 2 * Math.PI,
    out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    // the water never falls quite evenly: whole numbers of waves, so that they fit the loop
    const swell = 1 + 0.12 * Math.sin(5 * turn * i + start) + 0.08 * Math.sin(13 * turn * i + start * 2);
    out[i] = (hiss[i] * 0.75 + splashes[i] * 0.55) * swell + bubbles[i] * 0.4;
  }
  return level(out, 0.1);
}

/** How the fountain reaches the listener: loudness, side (-1 left, 1 right) and highest pitch let through; nothing where it is not heard. */
export function fountainHeard(eye: V3, at: V3, inside: boolean) {
  const x = plan.middle[0] - eye[0],
    z = plan.middle[1] - eye[2],
    d = Math.hypot(x, z),
    rim = Math.max(0, Math.hypot(d, eye[1] - plan.rim.top) - plan.rim.outer);
  if (rim >= REACH) return null;
  const fx = at[0] - eye[0],
    fz = at[2] - eye[2],
    fade = 1 - rim / REACH,
    side = (fz * x - fx * z) / (Math.max(0.01, d) * Math.max(0.01, Math.hypot(fx, fz)));
  return {
    gain: ((0.8 * 9) / (9 + rim)) * fade * (inside ? 0.5 : 1),
    /* it is wide: close by it is heard from all sides */ pan: clamp(side, -1, 1) * -0.7 * clamp(d / 25, 0, 1) || 0,
    cut: inside ? 1300 : 3000 + 11000 * fade ** 2,
  };
}
