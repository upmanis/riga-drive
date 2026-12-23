// Bolt taxi: Corolla Touring Sports hybrid (2019 on), the car most often offered to Bolt drivers in Riga. 4.65 x 1.79 x 1.435 m, wheelbase 2.70 m.
// The estate itself is built in corolla.mjs; here are its colour, lettering and roof sign. The name is a trademark of Bolt; `BRANDS=0 npm run cities` leaves it off.
import { MAT, hex, mix, mir } from './kit.mjs'; import { build } from './corolla.mjs'; import { roofSign } from './octavia.mjs';
const WHITE = MAT.paint(hex('#ffffff')), arc = (cx, cy, rx, ry, a, b, n) => Array.from({ length: n + 1 }, (_, k) => { const t = mix(a, b, k / n); return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; }), P = Math.PI;
/** The word as strips [outer edge, inner edge], capitals 1 high; strips meet but never overlap, so nothing flickers. */
const WORD = [
  [[[0, 0], [0, .5], [0, 1]], [[.21, 0], [.21, .5], [.21, 1]]], // B: stem and two bowls
  [[[.21, 1], ...arc(.38, .76, .25, .24, P / 2, -P / 2, 10), [.21, .52]], [[.21, .82], ...arc(.38, .76, .06, .06, P / 2, -P / 2, 10), [.21, .7]]],
  [[[.21, .52], ...arc(.4, .26, .28, .26, P / 2, -P / 2, 10), [.21, 0]], [[.21, .35], ...arc(.4, .26, .075, .08, P / 2, -P / 2, 10), [.21, .18]]],
  [arc(1.11, .37, .36, .385, 0, 2 * P, 26), arc(1.11, .37, .15, .17, 0, 2 * P, 26)], // o
  [[[1.56, 0], [1.56, .5], [1.56, 1.02]], [[1.77, 0], [1.77, .5], [1.77, 1.02]]], // l
  [[[1.98, 0], [1.98, .5], [1.98, .95]], [[2.19, 0], [2.19, .5], [2.19, .95]]], // t: stem and the two halves of its bar
  [[[1.86, .56], [1.86, .74]], [[1.98, .56], [1.98, .74]]], [[[2.19, .56], [2.19, .74]], [[2.33, .56], [2.33, .74]]],
], LONG = 2.33;
/** place(point) gives the corner on the skin; flip = on the car's right side */
function word(d, place, flip) {
  const face = (a, b, c, e) => { const u = b[0].map((v, j) => v - a[0][j]), w = c[0].map((v, j) => v - a[0][j]), n = a[1], up = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] > 0, q = (up ? [a, b, c, e] : [e, c, b, a]).map(p => p[0]); d.quad(...(flip ? q.map(mir).reverse() : q), WHITE); };
  for (const [A, B] of WORD) { const n = 3, at = A.map((a, i) => Array.from({ length: n + 1 }, (_, k) => place([mix(a[0], B[i][0], k / n), mix(a[1], B[i][1], k / n)]))); for (let i = 0; i + 1 < at.length; i++) for (let k = 0; k < n; k++) face(at[i][k], at[i][k + 1], at[i + 1][k + 1], at[i + 1][k]); }
}
const car = build({ id: 'bolt', name: 'Bolt taxi', colour: '#34d186', estate: true, extra({ d, S, R }) {
  if (process.env.BRANDS === '0') return;
  const H = .235, z = .235, y = .475, w = LONG * H / 2; // front doors; both sides read from left to right
  word(d, p => S([z + w - p[0] * H, y + p[1] * H], .0035), false); word(d, p => S([z - w + p[0] * H, y + p[1] * H], .0035), true);
  word(d, p => R([.42 - p[0] * .09, .655 + p[1] * .09], .0035), false); // tailgate, on the left
} });
export const { SPEC, wheel } = car;
export function body() { const m = car.body(); roofSign(m, hex('#f4f6f5'), -.033, -.25); return m; }
