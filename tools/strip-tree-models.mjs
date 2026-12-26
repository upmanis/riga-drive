// The trees and bushes of the strip to the airport: pine, spruce and an evergreen bush from strip-conifers.mjs, birch and other broadleaved trees
// after the shapes of the city's own trees, and a bare bush. It is late April in the game, so all but the evergreens are bare.
// Each has three versions, because there are woods of them: near, from 30 m on, and from 95 m on, where one takes some 50 triangles.
// A name begins with `wood` so that it comes last in the list of names: the files of all other tiles hold numbers of that list, and stay as they were.
import { M, Mesh, add, cross, mul, norm, rng } from './geom.mjs';
import { treeMesh } from './props.mjs';
import { green, pine, spruce } from './strip-conifers.mjs';

const TINT = [1, 0, 0, 0]; // coloured by the single tree, see place()
const TAU = Math.PI * 2;
const on = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];

/** a spray of twigs, s metres long: with both, a crossed pair */
function spray(m, p, d, s, col, r, both, wide = 1) {
  const side = norm(cross(d, [r() - 0.5, r() - 0.5, r() - 0.5])),
    e = mul(d, s),
    up = norm(add(d, [0, 0.6, 0]));
  for (const q of both ? [side, cross(side, d)] : [side]) {
    const a = mul(q, s * 0.5 * wide),
      [b, c] = [add(p, mul(a, -1)), add(p, a)];
    m.quad(
      b,
      c,
      add(c, e),
      add(b, e),
      [
        [0, 1],
        [1, 1],
        [1, 0],
        [0, 0],
      ],
      col,
      M.TWIG,
      TINT,
      up,
    );
  }
}
const V = 14; // numbers of a corner, see Mesh
/** Keeps every nth spray of a bare tree and makes it larger instead, and of the wood only a plain trunk: for the distance */
function thin(from, nth, larger, high, thick, bark) {
  const m = new Mesh(),
    { v, i } = from,
    p = (o, k) => [0, 1, 2].map(j => v[(o + k) * V + j]);
  m.tube([0, -0.3, 0], [0, high, 0], thick, thick * 0.4, 3, bark, M.BARK, TINT);
  for (let t = 0, n = 0; t < i.length; t += 6) {
    const o = i[t];
    if (v[o * V + 11] !== M.TWIG) {
      t -= 3;
      continue;
    }
    if (n++ % nth) continue;
    const [a, b, , d] = [0, 1, 2, 3].map(k => p(o, k)),
      foot = mul(add(a, b), 0.5),
      wide = mul(add(b, mul(a, -1)), larger / 2),
      long = mul(add(d, mul(a, -1)), larger),
      start = add(foot, mul(long, -0.12)),
      [l, r] = [add(start, mul(wide, -1)), add(start, wide)];
    m.quad(
      l,
      r,
      add(r, long),
      add(l, long),
      [
        [0, 1],
        [1, 1],
        [1, 0],
        [0, 0],
      ],
      v.slice(o * V + 8, o * V + 11),
      M.TWIG,
      TINT,
      v.slice(o * V + 3, o * V + 6),
    );
  }
  return m;
}
/** One of the city's bare trees; its colours can be changed to those of a birch: white trunk, dark limbs, reddish twigs */
function bare(seed, lod, birch) {
  const m = treeMesh(seed, Math.min(1, lod));
  for (let o = 0; o < m.v.length; o += V) {
    m.v[o + 12] = 1; // coloured by the single tree
    if (!birch) continue;
    const twig = m.v[o + 11] === M.TWIG,
      [x, y, z] = m.v.slice(o, o + 3),
      trunk = Math.hypot(x, z) < 0.42 + y * 0.03 && y > 0.5;
    const col = twig ? [0.118, 0.08, 0.07] : trunk ? [0.36, 0.345, 0.315] : [0.15, 0.125, 0.11];
    for (let j = 0; j < 3; j++) m.v[o + 8 + j] = col[j];
  }
  return lod < 2 ? m : thin(m, 5, 1.7, 9, 0.2, birch ? [0.36, 0.345, 0.315] : [0.2, 0.17, 0.14]);
}

/** A bare bush of many stems. 2 m high, 2.4 m wide */
function bush(seed, lod) {
  const r = rng(seed * 193 + 3),
    m = new Mesh(),
    n = [13, 7, 4][lod];
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + r(),
      out = k / n,
      d = norm([Math.cos(a) * out, 0.75 + r() * 0.4, Math.sin(a) * out]);
    spray(m, on(a, out * 0.35, -0.08), d, (lod ? 2.1 : 1.8) + r() * 0.35, [0.125, 0.09, 0.066], r, !lod, 1.05);
  }
  return m;
}
/** kind: [shape, how many of it, height and width of the shape in metres, m of trunk radius per m of height] */
const SHAPES = {
  pine: [pine, 3, 20, 5.4, 0.0095],
  spruce: [spruce, 3, 16, 5, 0.0125],
  birch: [(s, l) => bare(s + 4, l, true), 2, 16.5, 11.5, 0.0095],
  leaf: [(s, l) => bare(s, l, false), 4, 16.5, 11.5, 0.0155],
  bush: [bush, 2, 2, 2.4, 0],
  green: [green, 2, 2, 1.6, 0],
};
const nameOf = (kind, k) => 'wood' + kind[0].toUpperCase() + kind.slice(1) + k;
const KIT = new Map(Object.entries(SHAPES).flatMap(([kind, [f, n]]) => Array.from({ length: n }, (_, k) => [nameOf(kind, k), [f, k, kind]])));
export const isWood = name => KIT.has(name);
export const woodModel = name => [0, 1, 2].map(lod => KIT.get(name)[0](KIT.get(name)[1], lod));
export const woodCfg = name =>
  /^(bush|green)$/.test(KIT.get(name)[2]) ? { tree: true, mask: true, far: 18, mid: 45, max: 260 } : { tree: true, mask: true, far: 30, mid: 95, max: 900 };

/** Puts one tree of tools/strip-trees.mjs where it stands: { kind, h, w } in metres. R: its own chance; circle(x, z, r): what cars run into. */
export function place({ x, y, z, kind, h, w }, R, put, circle) {
  const [, n, H, W, trunk] = SHAPES[kind],
    // two crowns grown together were measured as one: no conifer is so wide
    s = Math.min(w, h * ({ pine: 0.6, spruce: 0.45 }[kind] ?? 9)) / W,
    g = 0.72 + R() * 0.28;
  put(nameOf(kind, Math.floor(R() * n)), x, y, z, R() * TAU, [s, h / H, s], [g * (0.94 + R() * 0.06), g, g * (0.86 + R() * 0.14)]);
  if (trunk) circle(x, z, Math.min(0.4, 0.05 + h * trunk), 2);
}

// ---------- from more than half a kilometre away ----------
const FAR = { pine: [0.047, 0.06, 0.03], spruce: [0.031, 0.043, 0.023], birch: [0.15, 0.115, 0.095], leaf: [0.14, 0.108, 0.08] };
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
