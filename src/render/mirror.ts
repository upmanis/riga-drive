// Which water the camera sees, so that the mirror image can be made for its surface and not for the road.
import type { World } from '../world';
import type { M4, V3 } from '../math';

/** Boxes around open water, see tile-worker.ts: x, lowest ground, z, x, highest ground, z, level of the water */
export type Waters = number[][];

const ACROSS = [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9],
  DOWN = [-0.95, -0.7, -0.45, -0.25, -0.1, 0.02];

const WAYS = [
  [1, 0],
  [0.7, 0.7],
  [0, 1],
  [0.7, -0.7],
];

export interface SeenWater {
  /** level of the water that fills most of the picture */ y: number;
  /** how much of the lower part of the picture it fills, 0 to 1 */ share: number;
  /** is it as wide as a river? Then what stands far away shows in it */ wide: boolean;
}

/** Looks along some lines through the picture for the first ground or water they meet. ivp: from the picture back to the city. */
export function seenWater(W: World, waters: Waters, ivp: M4, eye: V3): SeenWater | undefined {
  if (!waters.length) return undefined;
  const levels = new Map<number, { n: number; far: number; at: number[] }>();
  let all = 0;
  for (const v of DOWN)
    for (const u of ACROSS) {
      const p = [0, 1, 2, 3].map(r => ivp[r] * u + ivp[4 + r] * v + ivp[8 + r] * 0.5 + ivp[12 + r]),
        d = [p[0] / p[3] - eye[0], p[1] / p[3] - eye[1], p[2] / p[3] - eye[2]],
        l = Math.hypot(d[0], d[1], d[2]);
      if (d[1] / l > -0.004) continue;
      all++;
      for (let s = 2; s < 420; s *= 1.18) {
        const x = eye[0] + (d[0] / l) * s,
          y = eye[1] + (d[1] / l) * s,
          z = eye[2] + (d[2] / l) * s;
        if (!W.here(x, z)) break;
        const w = W.field(2, x, z, y) > 0.2 ? waters.find(b => x >= b[0] && x <= b[3] && z >= b[2] && z <= b[5]) : undefined;
        if (w ? y > w[6] : y > W.land(x, z, y)) continue;
        if (w) {
          const t = levels.get(w[6]) ?? { n: 0, far: 0, at: [] };
          t.n++;
          if (s > t.far) {
            t.far = s;
            t.at = [x, z];
          }
          levels.set(w[6], t);
        }
        break;
      }
    }
  let best: SeenWater | undefined;
  let at: number[] = [];
  for (const [y, t] of levels)
    if (y < eye[1] - 0.15 && (!best || t.n / all > best.share)) {
      best = { y, share: t.n / all, wide: false };
      at = t.at;
    }
  if (best) best.wide = across(W, at, best.y) > 90;
  return best;
}
/** how many metres of water lie around a spot in the narrowest of four directions */
function across(W: World, [x, z]: number[], y: number) {
  let least = Infinity;
  for (const [a, b] of WAYS) {
    let sum = 0;
    for (const side of [-1, 1]) {
      let s = 8;
      while (s < 100 && W.here(x + a * s * side, z + b * s * side) && W.field(2, x + a * s * side, z + b * s * side, y) > 0.2) s += 8;
      sum += s;
    }
    least = Math.min(least, sum);
  }
  return least;
}

/** Changes how a projection counts depth, so that nothing below a level plane is drawn: what lies under the water would stand in front of what it mirrors. m: from the city, already mirrored, to the picture. */
export function cutBelow(m: M4, y: number): M4 {
  const K = 0.12 /* only what rises above the surface eight times as high as it is far away is lost */,
    o = new Float32Array(m);
  // depth is 1 at the surface and becomes less above it: 1 - K * height / distance
  for (let c = 0; c < 4; c++) o[c * 4 + 2] = m[c * 4 + 3];
  o[6] -= K;
  o[14] += K * y;
  return o;
}
