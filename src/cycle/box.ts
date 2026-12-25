// The box on a courier's back. It is part of him as long as he rides, walks or flies; the people of crowd.ts know nothing of it.
// Where he falls on it the straps give way: it comes off, tumbles over the road by itself (loose.ts) and stays there while he is about.
import { HEAD, HIL, HIR, SHL, SHR } from '../body';
import { DOWN } from '../rolling';
import { foot, type Body, type Shape } from '../loose';
import type { Person } from '../crowd';
import { clamp, cross, type M4, type V3 } from '../math';
import type { Vehicle } from '../traffic';
import type { World } from '../world';
import { backOf } from './afoot';

/** what came off, and whose it was */
export interface Shed {
  of: Vehicle;
  body: Body;
}

const DT = 1 / 120;
/** kg, with somebody's dinner in it */ const MASS = 5;
/** the fastest it spins as it comes off, rad/s */ const SPIN = 7;

/** how thick he is round the middle of his trunk, m */ const THICK = 0.13;
/** how fast it slips out from under him, m/s */ const SLIP = 0.9;

/** its middle in the model of the courier, half its size, and its axes there: across, up his back, out of it. As box() in tools/traffic/courier.mjs */
const LEAN = Math.hypot(0.86, 0.5);
const [UY, UZ] = [0.86 / LEAN, 0.5 / LEAN];
const MIDDLE: V3 = [0, 1 + UY * 0.335 + UZ * 0.325, -0.3 + UZ * 0.335 - UY * 0.325];
const HALF: V3 = [0.222, 0.232, 0.197];
export const CORNERS = [-1, 1].flatMap(a =>
  [-1, 1].flatMap(b =>
    [-1, 1].map((c): V3 => {
      const [x, u, o] = [a * HALF[0], b * HALF[1], c * HALF[2]];
      return [x, MIDDLE[1] + UY * u + UZ * o, MIDDLE[2] + UZ * u - UY * o];
    }),
  ),
);
const SHAPE: Shape = { com: MIDDLE, size: [HALF[0] * 2, HALF[1] * 2, HALF[2] * 2], reach: 0.5, pts: CORNERS };

const place = (m: M4, [x, y, z]: V3): V3 => [0, 1, 2].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]) as V3;

/** 120 times a second: takes it off whoever lies on it, and away once its courier is gone. */
export function shed(folk: Person[], W: World) {
  for (const p of folk) {
    if (p.box && !(p.here && p.guise === p.box.of)) {
      W.loose?.drop(p.box.body);
      p.box = null;
    }
    if (p.box && p.state === DOWN) slip(p, p.box.body);
    if (!p.here || !p.guise || p.box || p.state !== DOWN || !W.loose) continue;
    const now = backOf(p.J, p.guise);
    if (!CORNERS.some(q => under(W, place(now, q), p.y))) continue;
    // it goes on as it moved with his back
    const was = backOf(p.O, p.guise);
    const [a, b] = [place(was, MIDDLE), place(now, MIDDLE)];
    const v = [0, 1, 2].map(i => (b[i] - a[i]) / DT) as V3;
    const w: V3 = [0, 0, 0];
    for (const k of [0, 4, 8]) cross([was[k], was[k + 1], was[k + 2]], [now[k], now[k + 1], now[k + 2]]).forEach((q, i) => (w[i] += q / 2 / DT));
    const f = Math.min(1, SPIN / (Math.hypot(...w) || 1));
    const R = [0, 1, 2, 4, 5, 6, 8, 9, 10].map(k => now[k]);
    const v3 = v.map(q => clamp(q, -16, 16)) as V3;
    p.box = { of: p.guise, body: W.loose.toss([now[12], now[13], now[14]], R, v3, w.map(q => q * f) as V3, SHAPE, MASS) };
  }
}
/** How deep his trunk or head is in the box, m; 0 if they are apart. */
export function inside(J: Float32Array, b: Body) {
  const mid = (i: number, j: number) => [0, 1, 2].map(k => (J[i * 3 + k] + J[j * 3 + k]) / 2) as V3;
  const [hips, neck, head] = [mid(HIL, HIR), mid(SHL, SHR), mid(HEAD, HEAD)];
  const l = [0, 0.25, 0.5, 0.75, 1].map(t => hips.map((q, k) => q + (neck[k] - q) * t));
  let deep = 0;
  for (const q of [...l, head]) {
    const d = q.map((a, k) => a - b.p[k]);
    const off = HALF.map((h, k) => Math.max(0, Math.abs(d[0] * b.R[k * 3] + d[1] * b.R[k * 3 + 1] + d[2] * b.R[k * 3 + 2]) - h));
    deep = Math.max(deep, THICK - Math.hypot(...off));
  }
  return deep;
}
/** He and the box do not go through each other: it slips away to the side of him where it is already. */
function slip({ J }: Person, b: Body) {
  if (!inside(J, b)) return;
  const [x, z] = [0, 2].map(k => (J[HIL * 3 + k] + J[HIR * 3 + k]) / 2);
  const [tx, tz] = [(J[SHL * 3] + J[SHR * 3]) / 2 - x, (J[SHL * 3 + 2] + J[SHR * 3 + 2]) / 2 - z];
  const l = Math.hypot(tx, tz);
  if (l < 0.1) return; // upright
  const [nx, nz] = [tz / l, -tx / l];
  const side = (b.p[0] - x) * nx + (b.p[2] - z) * nz < 0 ? -1 : 1;
  const more = SLIP - (b.v[0] * nx + b.v[2] * nz) * side;
  b.asleep = false;
  b.still = 0;
  if (more <= 0) return;
  b.v[0] += nx * side * more;
  b.v[2] += nz * side * more;
}
const under = (W: World, [x, y, z]: V3, near: number) => y < W.groundH(x, z, near + 0.5);

/** where it lies, as the matrix of its model */
export function lying({ body: b }: Shed): M4 {
  const o = foot(b);
  const R = b.R;
  return new Float32Array([R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, ...o, 1]);
}
