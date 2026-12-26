// The trees and bushes of the strip to the airport: pine, spruce, birch, another broadleaved tree, and two kinds of bush. It is late April in the game, so
// all but
// the evergreens are bare, like the trees of the city in props.mjs.
// Each has three versions, because there are woods of them: near, from 30 m on, and from 95 m on, where one takes some 30 triangles.
// A name begins with `wood` so that it comes last in the list of names: the files of all other tiles hold numbers of that list, and stay as they were.
import { M, Mesh, add, cross, mul, norm, rng } from './geom.mjs';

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
/** a closed lump of needles or leaves: rings of [radius, height] between two tips, out of true by `rough`; star: how much every second corner is drawn in */
function lump(m, c, rings, n, lo, hi, col, r, rough = 0.25, star = 0) {
  const R = rings.map(([rad, y]) =>
      Array.from({ length: n }, (_, k) =>
        on(((k + r() * 0.5) / n) * TAU, rad * (1 - rough / 2 + r() * rough) * (1 - star * (k % 2)), y + (r() - 0.5) * rad * rough),
      ),
    ),
    mid = (lo + hi) / 2;
  const at = (p, dark) =>
    m.vert(add(c, p), norm([p[0], (p[1] - mid) * 1.3 + 0.25, p[2]]), [p[0] + p[2] * 0.6, p[1] + p[2] * 0.4], mul(col, dark), M.HEDGE, TINT);
  // darker below, where little light comes in
  const rows = R.map((l, k) => l.map(p => at(p, 0.62 + (0.38 * (k + 1)) / R.length)));
  const [a, b] = [at([0, lo, 0], 0.5), at([0, hi, 0], 1)];
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    m.tri(a, rows[0][k], rows[0][j]);
    for (let i = 0; i + 1 < rows.length; i++) {
      m.tri(rows[i][k], rows[i + 1][k], rows[i + 1][j]);
      m.tri(rows[i][k], rows[i + 1][j], rows[i][j]);
    }
    m.tri(rows.at(-1)[k], b, rows.at(-1)[j]);
  }
}

const PINE = [0.085, 0.118, 0.062];
/** Scots pine as it grows in a wood on sand: a tall bare trunk, grey below and orange above, and a flat dark crown. 20 m high, 5.4 m wide */
function pine(seed, lod) {
  const r = rng(seed * 331 + 17),
    m = new Mesh(),
    bend = [(r() - 0.5) * 0.9, (r() - 0.5) * 0.9],
    axis = y => [bend[0] * Math.sin((y / 20) * 3), y, bend[1] * Math.sin((y / 20) * 2.4)],
    cuts = lod === 2 ? [-0.3, 17] : lod ? [-0.3, 7, 18] : [-0.3, 3.5, 7.5, 12, 16, 19],
    rad = y => 0.19 * (1 - y / 24) + (y < 0 ? 0.05 : 0),
    bark = y => (y < 6 ? [0.2, 0.155, 0.125] : [0.4, 0.215, 0.115]);
  for (let k = 0; k + 1 < cuts.length; k++)
    m.tube(
      axis(cuts[k]),
      axis(cuts[k + 1]),
      rad(cuts[k]),
      rad(cuts[k + 1]),
      lod === 2 ? 3 : lod ? 4 : 7,
      lod === 2 ? [0.29, 0.18, 0.12] : bark((cuts[k] + cuts[k + 1]) / 2),
      M.BARK,
      [0, 0, 0, 0],
      cuts[k],
    );
  if (lod === 2) {
    // three jagged clouds, one above the other and a little beside it
    for (let k = 0; k < 3; k++)
      lump(m, add(axis(12.9 + k * 2.6), on(k * 2.4 + r(), k === 2 ? 0.2 : 0.6, 0)), [[2.7 - k * 0.4, 0]], 6, -1.7, 2.5, PINE, r, 0.45, 0.25);
    return m;
  }
  const n = lod ? 9 : 22;
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n,
      y = 11.6 + t * 7.3,
      out = (t < 0.7 ? 0.8 + r() * 1.1 : 0.2 + r() * 0.9) * (t < 0.2 ? 0.8 : 1),
      a = k * 2.4 + r() * 0.7,
      p = add(axis(y), on(a, out, 0)),
      w = (lod ? 1.6 : 1.05) + r() * 0.45;
    if (!lod && k % 2 === 0) m.tube(axis(y - 0.8), p, 0.055, 0.025, 3, bark(20), M.BARK);
    // a cloud of needles: a jagged dark lump, sprays standing out of it all round
    lump(m, p, [[w, 0]], lod ? 6 : 10, -w * 0.4, w * 0.75, PINE, r, 0.5, 0.42);
    for (let j = 0; j < (lod ? 1 : 4); j++) {
      const b = a + (j / 4) * TAU + r();
      spray(
        m,
        add(p, on(b, w * 0.2, -0.2)),
        norm([Math.cos(b), 0.1 + r() * 1.1, Math.sin(b)]),
        lod ? 2.3 : 1.35 + r() * 0.5,
        mul(PINE, 1.15),
        r,
        false,
        1.05,
      );
    }
  }
  // dead stubs below the crown
  if (!lod)
    for (let k = 0; k < 6; k++)
      m.tube(axis(6.5 + k * 0.8), add(axis(6.6 + k * 0.8), on(k * 2.1 + r(), 0.5 + r() * 0.7, 0.1)), 0.025, 0.01, 3, bark(0), M.BARK);
  return m;
}

const SPRUCE = [0.06, 0.092, 0.052];
/** Norway spruce: a cone of hanging boughs, down to the ground. 16 m high, 5 m wide */
function spruce(seed, lod) {
  const r = rng(seed * 577 + 5),
    m = new Mesh(),
    H = 16;
  m.tube([0, -0.3, 0], [0, lod === 2 ? 1.5 : 9, 0], 0.2, lod === 2 ? 0.19 : 0.1, lod ? 3 : 6, [0.17, 0.13, 0.11], M.BARK);
  const tiers = [11, 6, 3][lod],
    n = [9, 6, 5][lod],
    deep = [2.4, 3.9, 6.8][lod];
  for (let k = 0; k < tiers; k++) {
    const t = k / tiers,
      y = 0.9 + t * (H - 1.6),
      w = 2.5 * (1 - t) ** 0.85 * (0.88 + r() * 0.2) + 0.12,
      top = Math.min(H, y + deep * (1 - t * 0.45)),
      turn = r() * TAU;
    // a star of boughs with dark gaps between, closed below
    const ring = Array.from({ length: n * 2 }, (_, j) =>
      on(turn + (j / n / 2) * TAU, w * (j % 2 ? (lod === 2 ? 0.8 : 0.6) : 0.9 + r() * 0.18), y + (j % 2 ? 0.35 : -0.15 * w)),
    );
    const v = (p, c, up) => m.vert(p, norm([p[0] / w, up, p[2] / w]), [p[0] + p[2] * 0.6, p[1] * 0.8], mul(SPRUCE, c), M.HEDGE, TINT),
      tip = v([0, top, 0], 1.1, 1),
      under = v([0, y + 0.5, 0], 0.3, -1),
      e = ring.map((p, j) => v(p, j % 2 ? 0.55 : 1.15, 0.5)),
      u = lod === 2 ? null : ring.map(p => v(p, 0.4, -0.6));
    for (let j = 0; j < e.length; j++) {
      const i = (j + 1) % e.length;
      m.tri(tip, e[i], e[j]);
      if (u) m.tri(under, u[j], u[i]);
    }
    if (lod < 2)
      for (let j = 0; j < n; j += lod ? 2 : 1) {
        const p = ring[j * 2],
          d = norm([p[0], -0.18 * w, p[2]]);
        spray(
          m,
          mul(add(p, [0, 0.25 * w, 0]), 1).map((c, i) => (i === 1 ? c : c * 0.55)),
          d,
          w * 0.62 + 0.25,
          mul(SPRUCE, 1.25),
          r,
          false,
          1.1,
        );
      }
  }
  return m;
}

/**
 * A bare tree. o: high and wide, trunk: its colour and thickness, clean: height of the first branch, rise: how steeply branches go up, hang: how much
 * the twigs hang, twig: their colour
 */
function bare(seed, lod, o) {
  const r = rng(seed * 811 + 29),
    m = new Mesh(),
    { H, W, clean, rise } = o,
    lean = [(r() - 0.5) * 0.06, (r() - 0.5) * 0.06],
    axis = y => [lean[0] * y + Math.sin(y * 0.5 + seed) * 0.08, y, lean[1] * y + Math.cos(y * 0.4 + seed) * 0.08],
    top = H * 0.88,
    thick = y => o.thick * (1 - y / H) ** 0.8 + 0.015,
    // how far the crown reaches at a height: widest a little below its middle
    reach = y => {
      const t = (y - clean) / (H - clean);
      return (W / 2) * Math.sqrt(Math.max(0, 1 - ((t - 0.42) / 0.62) ** 2));
    },
    cuts = lod === 2 ? [-0.3, H * 0.72] : lod ? [-0.3, H * 0.4, top] : [-0.3, 0.5, H * 0.2, H * 0.42, H * 0.66, top];
  for (let k = 0; k + 1 < cuts.length; k++)
    m.tube(
      axis(cuts[k]),
      axis(cuts[k + 1]),
      thick(cuts[k]) + (cuts[k] < 0 ? 0.06 : 0),
      thick(cuts[k + 1]),
      [7, 4, 3][lod],
      cuts[k] < 0.3 && !lod ? o.foot : o.trunk,
      M.BARK,
      [0, 0, 0, 0],
      cuts[k],
    );
  const n = [13, 9, 9][lod];
  for (let k = 0; k < n; k++) {
    const y = clean + ((k + 0.3) / n) * (top - clean),
      a = k * 2.4 + r() * 0.8,
      R = Math.max(0.8, reach(Math.min(H * 0.97, y + W * 0.5 * rise * 0.6))) * (0.8 + r() * 0.25),
      d = norm([Math.cos(a), rise + (y / H) * 0.5, Math.sin(a)]),
      L = R / Math.hypot(d[0], d[2]),
      from = axis(y),
      tip = add(from, mul(d, L * 0.72)),
      elbow = add(add(from, mul(d, L * 0.36)), [0, -0.05 * L, 0]),
      th = thick(y) * 0.5;
    if (lod === 2) {
      spray(m, add(from, mul(d, L * 0.1)), d, L * 1.1, o.twig, r, false, 1.25);
      continue;
    }
    m.tube(from, elbow, th, th * 0.7, lod ? 3 : 4, o.limb, M.BARK);
    m.tube(elbow, tip, th * 0.7, th * 0.3, 3, o.limb, M.BARK);
    const kids = lod ? 3 : 7;
    for (let j = 0; j < kids; j++) {
      const t = 0.25 + (0.75 * (j + r())) / kids,
        p = t < 0.5 ? add(from, mul(add(elbow, mul(from, -1)), t * 2)) : add(elbow, mul(add(tip, mul(elbow, -1)), t * 2 - 1)),
        b = a + (j % 2 ? 1 : -1) * (0.35 + r() * 0.8),
        q = norm([Math.cos(b), rise * 0.8 + r() * 0.6 - o.hang * t, Math.sin(b)]),
        s = (lod ? 0.52 : 0.34) * W * (0.6 + r() * 0.35);
      spray(m, p, q, s, o.twig, r, !lod);
    }
    spray(m, tip, norm(add(d, [0, 0.1 - o.hang * 0.6, 0])), W * (lod ? 0.36 : 0.26), o.twig, r, !lod);
  }
  spray(m, axis(top - 0.3), [0, 1, 0], H * (lod === 2 ? 0.3 : 0.13) + 0.3, o.twig, r, lod < 2, 0.7);
  return m;
}
const LEAF = {
  H: 15,
  W: 8.6,
  clean: 2.7,
  rise: 0.75,
  hang: 0,
  thick: 0.23,
  trunk: [0.2, 0.17, 0.14],
  foot: [0.17, 0.15, 0.12],
  limb: [0.17, 0.14, 0.115],
  twig: [0.115, 0.092, 0.075],
};
const BIRCH = {
  H: 18,
  W: 5.6,
  clean: 4.6,
  rise: 1.15,
  hang: 0.9,
  thick: 0.145,
  trunk: [0.38, 0.365, 0.33],
  foot: [0.2, 0.18, 0.16],
  limb: [0.24, 0.2, 0.18],
  twig: [0.125, 0.078, 0.068],
};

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
/** An evergreen bush: juniper, thuja, a young conifer. 2 m high, 1.6 m wide */
function green(seed, lod) {
  const r = rng(seed * 401 + 7),
    m = new Mesh(),
    C = [0.082, 0.112, 0.05];
  lump(
    m,
    [0, 0, 0],
    lod === 2
      ? [
          [0.68, 0],
          [0.62, 1.1],
        ]
      : [
          [0.62, 0],
          [0.78, 0.6],
          [0.52, 1.4],
        ],
    [9, 7, 5][lod],
    -0.1,
    1.95,
    C,
    r,
    0.25,
  );
  if (!lod)
    for (let k = 0; k < 12; k++)
      spray(m, on(k * 2.4, 0.45, 0.2 + (k / 12) * 1.3), norm([Math.cos(k * 2.4), 1.1, Math.sin(k * 2.4)]), 0.62, mul(C, 1.15), r, false);
  return m;
}

/** kind: [shape, how many of it, height and width of the shape in metres, m of trunk radius per m of height] */
const SHAPES = {
  pine: [pine, 3, 20, 5.4, 0.0095],
  spruce: [spruce, 2, 16, 5, 0.0125],
  birch: [(s, l) => bare(s, l, BIRCH), 2, 18, 5.6, 0.0095],
  leaf: [(s, l) => bare(s + 10, l, LEAF), 3, 15, 8.6, 0.0155],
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
    s = w / W,
    g = 0.72 + R() * 0.28;
  put(nameOf(kind, Math.floor(R() * n)), x, y, z, R() * TAU, [s, h / H, s], [g * (0.94 + R() * 0.06), g, g * (0.86 + R() * 0.14)]);
  if (trunk) circle(x, z, Math.min(0.4, 0.05 + h * trunk), 2);
}

// ---------- from more than half a kilometre away ----------
const FAR = { pine: [0.062, 0.082, 0.047], spruce: [0.05, 0.072, 0.043], birch: [0.15, 0.115, 0.095], leaf: [0.14, 0.108, 0.08] };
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
