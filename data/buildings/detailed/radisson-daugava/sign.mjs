// The lettering on the roof of the Radisson Blu Daugava, the same as on the Radisson Blu Latvija (../radisson/model.mjs): every letter is a few brush strokes, [x, y, width] in units of 1/432 of the word.
// Radisson Blu is a trademark of its owner, shown only because it is on the real building; model.mjs leaves it out with BRANDS=0.
import { M, hex } from '../../../../tools/geom.mjs';
const { hypot, max, min } = Math, INK = hex('#2b2a2c'), BLUE = hex('#1c46b4'), PANEL = hex('#7c7975'), WHITE = hex('#e9e7e3');
const WORD = [
  [[56, 73, 11], [40, 34, 14], [24, -8, 15], [12, -49, 7]], [[1, 76, 3], [26, 85, 10], [62, 81, 15], [88, 64, 15], [86, 42, 12], [64, 28, 10], [46, 23, 6]], [[52, 28, 7], [72, 6, 12], [92, -18, 14], [107, -38, 7]],
  [[129, 40, 6], [112, 31, 9], [101, 12, 10], [109, 0, 8], [126, 16, 7]], [[134, 42, 8], [129, 14, 10], [141, 3, 5]],
  [[188, 41, 6], [169, 33, 9], [157, 13, 10], [166, 2, 8], [184, 18, 7]], [[202, 102, 6], [205, 78, 11], [198, 42, 12], [192, 15, 10], [204, 5, 5]],
  [[233, 49, 8], [224, 27, 10], [221, 11, 9], [235, 10, 5]], [[241, 79, 6], [234, 64, 7]],
  ...[0, 36].map(o => [[279 + o, 56, 5], [266 + o, 49, 8], [266 + o, 34, 10], [273 + o, 20, 10], [262 + o, 9, 9], [246 + o, 13, 5]]),
  [[352, 48, 7], [338, 38, 9], [333, 18, 9], [343, 7, 8], [357, 20, 9], [361, 38, 8], [350, 48, 6]],
  [[377, 54, 7], [379, 32, 10], [374, 8, 9]], [[378, 27, 6], [393, 47, 9], [404, 42, 11], [411, 22, 11], [431, -2, 7]]];
const LINE = [[[64, -31, 3], [100, -22, 9], [160, -11, 12], [260, -4, 13], [348, -7, 11], [364, -9, 4]], [[367, -9, 7], [402, -13, 8]]];
const BLU = [[[454, 23, 4.6], [454, 47, 4.6]], [[452, 46, 4.4], [464, 46, 4.4], [469, 42, 4.6], [464, 36, 4.4], [453, 36, 4.4]], [[463, 36, 4.4], [471, 30, 4.8], [464, 24, 4.4], [452, 24, 4.4]], [[482, 48, 4.6], [482, 24, 4.6]], [[480, 24, 4.4], [497, 24, 4.4]], [[505, 48, 4.6], [505, 33, 4.6], [509, 25, 4.6], [515, 23.5, 4.6], [521, 25, 4.6], [525, 33, 4.6], [525, 48, 4.6]]];
export const bend = (p, n = 4) => { const o = []; for (let k = 0; k + 1 < p.length; k++) { const [a, b, c, d] = [p[max(0, k - 1)], p[k], p[k + 1], p[min(p.length - 1, k + 2)]]; for (let i = 0; i < n; i++) { const t = i / n; o.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } } o.push(p.at(-1)); return o; };
export function brush(f, pts, x, y, s, d0, d1, col, mat, e, open) { // open: the sign stands free and is seen from behind too
  const n = pts.length, q = pts.map((p, k) => { const a = pts[max(0, k - 1)], b = pts[min(n - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, h = p[2] / 2; return [[x + (p[0] - dy / l * h) * s, y + (p[1] + dx / l * h) * s], [x + (p[0] + dy / l * h) * s, y + (p[1] - dx / l * h) * s]]; });
  for (let k = 0; k + 1 < n; k++) { const [a, b] = q[k], [c, d] = q[k + 1]; f.quad([...b, d1], [...d, d1], [...c, d1], [...a, d1], null, col, mat, e); if (open) f.quad([...a, d0], [...c, d0], [...d, d0], [...b, d0], null, INK, M.METAL); f.quad([...c, d1], [...c, d0], [...a, d0], [...a, d1], null, INK, M.METAL); f.quad([...b, d1], [...b, d0], [...d, d0], [...d, d1], null, INK, M.METAL); }
  for (const [[a, b], t] of [[q[0], 1], [q[n - 1], -1]]) { const [i, j] = t > 0 ? [a, b] : [b, a]; f.quad([...i, d0], [...j, d0], [...j, d1], [...i, d1], null, INK, M.METAL); } }
/** the name with its blue line and square; x, y = left end and foot of the small letters, w = length of the word */
export function name(f, x, y, w, d, t, open) { const s = w / 432, glow = [0, 1, 0, 0]; for (const p of WORD) brush(f, bend(p), x, y, s, d, d + t, INK, M.METAL, undefined, open); for (const p of LINE) brush(f, bend(p), x, y, s, d - t * .4, d + t * .6, BLUE, M.SIGN, glow, open);
  const [a, b, c, e] = [x + 441 * s, y - 24 * s, x + 536 * s, y + 73 * s]; f.box(a, b, c, e, d - t * .6, d + t, BLUE, M.METAL); if (open) f.quad([c, b, d - t * .6], [a, b, d - t * .6], [a, e, d - t * .6], [c, e, d - t * .6], null, PANEL, M.METAL); f.wall(a, b, c, e, BLUE, M.SIGN, glow, d + t + .01); for (const p of BLU) brush(f, p.length > 4 ? bend(p) : p, x, y, s, d + t + .01, d + t + .05, WHITE, M.SIGN, glow); }
