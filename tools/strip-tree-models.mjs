// The trees and bushes of the strip to the airport: each stands where the laser scan has it and has its height and width, see strip-trees.mjs.
// Their shapes are those of the city's own trees, in the same May leaf, see trees.mjs.
import { M, norm } from './geom.mjs';

const TAU = Math.PI * 2;
/** kind: [model, how many of it, height and width of the model in metres, metres of trunk radius for each metre of height] */
const SHAPES = {
  pine: ['treePine', 2, 19.5, 5.6, 0.0095],
  spruce: ['treeFir', 2, 12.5, 5.2, 0.0125],
  birch: ['treeBirch', 1, 14.8, 5.2, 0.0095],
  leaf: ['tree', 4, 14.8, 9.4, 0.0155],
  bush: ['treeBush', 2, 1.8, 2.3, 0],
  green: ['treeBush', 2, 1.8, 2.3, 0],
};
/** no crown is wider than this for each metre of its height: two that grew together were measured as one */
const WIDEST = { pine: 0.45, spruce: 0.45, birch: 0.5, leaf: 0.95 };

/** Puts one tree of tools/strip-trees.mjs where it stands: { kind, h, w } in metres. R: its own chance; circle(x, z, r): what cars run into. */
export function place({ x, y, z, kind, h, w }, R, put, circle) {
  const [name, n, H, W, trunk] = SHAPES[kind],
    s = Math.min(w, h * (WIDEST[kind] ?? 9)) / W,
    hue = R(),
    light = R(),
    dark = kind === 'green' ? 0.6 : 1;
  const tint = [0.84 + 0.16 * hue, 0.9 + 0.1 * light, 0.78 + 0.22 * (1 - hue)].map(v => v * (0.8 + 0.2 * light) * dark);
  put(name + Math.floor(R() * n), x, y, z, R() * TAU, [s, h / H, s], tint);
  if (trunk) circle(x, z, Math.min(0.4, 0.05 + h * trunk), 2);
}

// ---------- from more than half a kilometre away ----------
const FAR = { pine: [0.04, 0.06, 0.028], spruce: [0.02, 0.034, 0.014], birch: [0.062, 0.092, 0.032], leaf: [0.052, 0.082, 0.027] };
/** Single trees become a body of six faces; in a wood, one body stands for all trees in a square of 13 m. */
export function farWood(far, trees) {
  const S = 13,
    squares = new Map();
  const body = (x, z, foot, belly, top, w, col, n) => {
    const at = Array.from({ length: n }, (_, k) => [Math.cos((k / n) * TAU + x), Math.sin((k / n) * TAU + x)]),
      v = p => far.vert(p, norm([p[0] - x, (p[1] - belly) * 0.6 + 1, p[2] - z]), [0, 0], col, M.FAR),
      a = v([x, top, z]),
      b = v([x, foot, z]),
      l = at.map(([c, s]) => v([x + c * w, belly, z + s * w]));
    for (let k = 0; k < n; k++) {
      far.tri(l[(k + 1) % n], l[k], a);
      far.tri(l[k], l[(k + 1) % n], b);
    }
  };
  for (const t of trees) {
    if (!FAR[t.kind] || t.h < 5) continue;
    if (!t.inner) {
      const crown = t.kind === 'pine' ? 0.5 : t.kind === 'spruce' ? 0.04 : 0.2;
      body(t.x, t.z, t.y + t.h * crown, t.y + t.h * (t.kind === 'spruce' ? 0.2 : (crown + 1) / 2), t.y + t.h * 0.98, t.w / 2.2, FAR[t.kind], 3);
      continue;
    }
    const k = Math.floor(t.x / S) + ',' + Math.floor(t.z / S);
    (squares.get(k) ?? squares.set(k, []).get(k)).push(t);
  }
  for (const l of squares.values()) {
    const mean = f => l.reduce((s, t) => s + f(t), 0) / l.length,
      y = mean(t => t.y),
      h = mean(t => t.h),
      col = [0, 1, 2].map(k => mean(t => FAR[t.kind][k]));
    body(
      mean(t => t.x),
      mean(t => t.z),
      y + h * 0.3,
      y + h * 0.75,
      y + h,
      l.length > 2 ? S * 0.62 : S * 0.45,
      col,
      4,
    );
  }
}
