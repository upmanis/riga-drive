// The signs of Galerija Centrs, shared by all its parts: the mark of three bars with GC, the upright name, and lines of letters with figures.
// Drawn by eye after street pictures of 2018 to 2026. Name and mark belong to their owner and are shown because they are on the real building.
// Nothing here is drawn with BRANDS=0. Heights and widths in metres on a wall f (Face): u to the right, v up, d0 to d1 out of the wall.
import { BRANDS, M, letters, mul, widthOf } from './kit.mjs';

const { PI, cos, hypot, sin } = Math;

/** A wall seen through another pair of axes: at(x, y) gives u and v. For turned or stretched letters. */
export const mapped = (f, at) => ({
  quad: (a, b, c, d, uv, col, mat, e) => f.quad(...[a, b, c, d].map(p => [...at(p[0], p[1]), p[2]]), uv, col, mat, e),
});

/** Figures, a full stop and H, which the shared alphabet lacks: width and strokes in units of their height */
const FIGURES = {
  1: [0.24, [0, 0.8, 0.2, 1, 0.2, 0]],
  3: [0.52, [0, 0.88, 0.14, 1, 0.38, 1, 0.5, 0.86, 0.5, 0.64, 0.36, 0.53, 0.52, 0.4, 0.52, 0.14, 0.38, 0, 0.14, 0, 0, 0.12]],
  8: [0.54, [0.14, 0.53, 0, 0.66, 0, 0.88, 0.14, 1, 0.4, 1, 0.54, 0.88, 0.54, 0.66, 0.4, 0.53, 0.14, 0.53, 0, 0.4, 0, 0.13, 0.14, 0, 0.4, 0,
    0.54, 0.13, 0.54, 0.4, 0.4, 0.53]],
  9: [0.54, [0.54, 0.6, 0.42, 0.46, 0.14, 0.46, 0, 0.6, 0, 0.86, 0.14, 1, 0.4, 1, 0.54, 0.86, 0.54, 0.16, 0.4, 0, 0.08, 0]],
  H: [0.58, [0, 0, 0, 1, 0, 0.52, 0.58, 0.52, 0.58, 1, 0.58, 0]],
  '.': [0.06, [0, 0.04, 0.05, 0.04]],
};

/** Line of width w through points [u, v, u, v, ...], front at d1, sides back to d0 if it is thick enough to show them */
export function stroke(f, p, w, d0, d1, col) {
  for (let k = 0; k + 3 < p.length; k += 2) {
    const l = hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]) || 1;
    const x = (p[k + 2] - p[k]) / l * w / 2;
    const y = (p[k + 3] - p[k + 1]) / l * w / 2;
    const e = d1 - (k / 2 % 2) * 0.004;
    const c = [
      [p[k] - x * 0.9 + y, p[k + 1] - y * 0.9 - x], [p[k + 2] + x * 0.9 + y, p[k + 3] + y * 0.9 - x],
      [p[k + 2] + x * 0.9 - y, p[k + 3] + y * 0.9 + x], [p[k] - x * 0.9 - y, p[k + 1] - y * 0.9 + x],
    ];
    f.quad(...c.map(q => [...q, e]), null, col, M.METAL);
    for (let i = 0; i < 4 && d0 < d1 - 0.03; i++) {
      const a = c[i];
      const b = c[(i + 1) % 4];
      f.quad([...a, d0], [...b, d0], [...b, e], [...a, e], null, mul(col, 0.8), M.METAL);
    }
  }
}

const GAP = 0.2;
const wide = (c, h) => (FIGURES[c] ? FIGURES[c][0] * h : widthOf(c, h));
export const lengthOf = (text, h) => [...text].reduce((s, c) => s + wide(c, h) + GAP * h, -GAP * h);

/** Line of capitals and figures of height h from u on, foot at v; wt is the width of a stroke in letter heights */
export function write(f, text, u, v, h, d0, d1, col, wt = 0.13) {
  if (!BRANDS) return;
  for (const c of text) {
    if (FIGURES[c]) stroke(f, FIGURES[c][1].map((q, k) => (k % 2 ? v : u) + q * h), wt * h, d0, d1, col);
    else letters(f, c, u, v, h, d0, d1, col, { wt });
    u += wide(c, h) + GAP * h;
  }
}

/** The mark: three upright bars, w from the middle of the first to the middle of the last, each t wide */
export function bars(f, c, v, w, t, h, d0, d1, col) {
  if (!BRANDS) return;
  for (let k = -1; k < 2; k++) f.box(c + k * w / 2 - t / 2, v, c + k * w / 2 + t / 2, v + h, d0, d1, col, M.METAL);
}

/** Open round letter with a thick left side and thin ends, the middle at u and v; r half its height */
function crescent(f, u, v, r, from, to, d0, d1, col) {
  const n = 18;
  const outer = a => [u + cos(a) * r * 1.16, v + sin(a) * r];
  const inner = a => [u + r * 0.05 + cos(a) * r * 0.88, v + sin(a) * r * 0.9];
  const ring = Array.from({ length: n + 1 }, (_, k) => from + (to - from) * k / n).map(a => [outer(a), inner(a)]);
  const side = mul(col, 0.8);
  for (let k = 0; k < n; k++) {
    const [[a, b], [c, d]] = [ring[k], ring[k + 1]];
    f.quad([...b, d1], [...a, d1], [...c, d1], [...d, d1], null, col, M.METAL);
    f.quad([...a, d0], [...c, d0], [...c, d1], [...a, d1], null, side, M.METAL);
    f.quad([...d, d0], [...b, d0], [...b, d1], [...d, d1], null, side, M.METAL);
  }
}

/** GC with the three bars above it: c is the middle, v the foot of the letters, h their height. Reaches 3.35 h up and 1.35 h to each side. */
export function gcSign(f, c, v, h, d0, d1, col) {
  if (!BRANDS) return;
  const r = h / 2;
  const mid = v + r;
  for (const [u, end] of [[c - h * 0.7, 1.86], [c + h * 0.7, 1.8]]) crescent(f, u, mid, r, PI * 0.22, PI * end, d0, d1, col);
  const g = c - h * 0.7 + r * 0.98;
  f.box(g - h * 0.07, v + h * 0.06, g + h * 0.07, v + h * 0.46, d0, d1 + 0.012, col, M.METAL);
  f.box(g - h * 0.17, v + h * 0.42, g + h * 0.15, v + h * 0.47, d0, d1 + 0.024, col, M.METAL);
  for (const [u, s] of [[c - h * 0.7, 1], [c + h * 0.7, 1]]) {
    const e = u + cos(PI * 0.22) * r * 1.14;
    f.box(e - h * 0.03, mid + r * 0.5, e + h * 0.03 * s, mid + r * 0.9, d0, d1 + 0.012, col, M.METAL);
  }
  bars(f, c, v + h * 1.75, h * 0.94, h * 0.22, h * 1.6, d0, d1, col);
}

/** The name GALERIJA CENTRS read from below, with the three bars at its foot: u is the middle, v the foot, h the height of a capital.
 * It is 12.7 h tall. */
export function uprightSign(f, u, v, h, d0, d1, col) {
  if (!BRANDS) return;
  bars(f, u, v, h * 0.78, h * 0.2, h * 1.9, d0, d1, col);
  const foot = v + h * 2.4;
  write(mapped(f, (x, y) => [u + h / 2 - y, foot + x + y * 0.14]), 'GALERIJA CENTRS', 0, 0, h, d0, d1, col, 0.13);
}
