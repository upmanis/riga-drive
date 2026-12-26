// The trees of the city in fresh May leaf: broad crowns for parks, clipped limes for the streets, birches and spruces.
// A crown is a few round clumps. Each is covered with sprays of leaves (src/render/leaves.ts), flat pictures that take their light as if they were part of the clump, so that the crown looks full and round.
// All levels of detail share the clumps and differ in how many sprays cover them and how large those are: 0 near, 1 from some 40 m, 2 in the distance.
import { Mesh, M, add, cross, mul, norm, rng, sub } from './geom.mjs';

const BARK = [0.112, 0.098, 0.082],
  UP = [0, 1, 0],
  mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t),
  sat = v => Math.max(0, Math.min(1, v)),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  /** `n` directions spread evenly over a ball */
  ball = (n, turn = 0) =>
    Array.from({ length: n }, (_, k) => {
      const y = 1 - (2 * (k + 0.5)) / n,
        r = Math.sqrt(1 - y * y),
        a = k * 2.39996 + turn;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    });

/** One spray of leaves. p: its middle, grow: the direction it grows to, face: what it faces, s: its size, wide: its width where it is not a square, kind: which picture, look(q): normal and openness at a corner. */
function spray(m, p, grow, face, s, kind, colour, look, wide = s) {
  const right = norm(cross(grow, face)),
    up = norm(cross(face, right)),
    u = (kind & 1) / 2,
    v = (kind >> 1) / 2,
    at = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ],
    b = m.n;
  for (const [x, y] of at) {
    const q = add(p, add(mul(right, (x * wide) / 2), mul(up, (y * s) / 2))),
      [n, open] = look(q);
    m.vert(q, n, [u + (x + 1) / 4, v + (1 - y) / 4], colour, M.TWIG, [1, open]);
  }
  m.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
/** a bent branch, thinner towards its end */
function limb(m, from, to, r0, r1, sides, parts, sag, c = BARK) {
  const at = t => {
    const p = mix(from, to, t);
    p[1] += Math.sin(t * Math.PI) * sag;
    return p;
  };
  for (let k = 0; k < parts; k++) {
    const a = k / parts,
      b = (k + 1) / parts;
    m.tube(at(a), at(b), r0 + (r1 - r0) * a, r0 + (r1 - r0) * b, sides, c, M.BARK, [0, 0, 0, 0], a * 3);
  }
}
/** One round stem through `points`, each [place, radius], with bark that runs on without a seam. */
function stem(m, points, sides, c = BARK, v = 0) {
  const base = m.n,
    round = points[0][1] * 6.283;
  points.forEach(([p, r], k) => {
    const before = points[Math.max(0, k - 1)],
      after = points[Math.min(points.length - 1, k + 1)],
      d = norm(sub(after[0], before[0])),
      u = norm(cross(d, Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])),
      w = cross(u, d),
      steep = (before[1] - after[1]) / Math.max(0.01, Math.hypot(...sub(after[0], before[0])));
    if (k) v += Math.hypot(...sub(p, before[0]));
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * 6.2832,
        n = add(mul(u, Math.cos(a)), mul(w, Math.sin(a)));
      m.vert(add(p, mul(n, r)), norm(add(n, mul(d, steep))), [(j / sides) * round, v], c, M.BARK, [0, 0, 0, 0]);
    }
  });
  for (let k = 0; k + 1 < points.length; k++)
    for (let j = 0; j < sides; j++) {
      const a = base + k * (sides + 1) + j,
        b = a + sides + 1;
      m.i.push(a, b + 1, a + 1, a, b, b + 1);
    }
}
/** The wood of a tree as it grows: every clump of leaves hangs on the closest part of what is there already, so that boughs part into branches and these into twigs. A bough is as thick as all it carries. from, to: the middle stem */
function boughs(m, r, from, to, clumps, thick, lod) {
  const nodes = Array.from({ length: 6 }, (_, k) => {
    const p = mix(from, to, k / 5);
    if (k && k < 5) for (const j of [0, 2]) p[j] += (r() - 0.5) * 0.5;
    return { p, up: k - 1, load: 0 };
  });
  const far = q => Math.hypot(q.c[0] - from[0], (q.c[1] - from[1]) * 0.6, q.c[2] - from[2]);
  for (const q of [...clumps].sort((a, b) => far(a) - far(b))) {
    let at = 0,
      least = Infinity;
    nodes.forEach(({ p }, k) => {
      const d = sub(q.c, p),
        l = Math.hypot(...d),
        // a branch rises, or at least does not fall steeply
        cost = l * (1.9 - (1.45 * d[1]) / (l + 0.01));
      if (cost < least && l > 0.3) [least, at] = [cost, k];
    });
    const a = nodes[at].p,
      l = Math.hypot(...sub(q.c, a)),
      parts = Math.max(1, Math.min(4, Math.round(l / 0.9)));
    for (let k = 1; k <= parts; k++) {
      const t = k / parts,
        p = mix(a, q.c, t);
      p[1] -= Math.sin(t * Math.PI) * l * 0.1;
      if (k < parts) for (const j of [0, 1, 2]) p[j] += (r() - 0.5) * 0.28;
      nodes.push({ p, up: k === 1 ? at : nodes.length - 1, load: k === parts ? 1 : 0 });
    }
    if (!lod)
      for (let i = 0; i < 3; i++) {
        const a = r() * 6.28,
          e = add(q.c, [Math.cos(a) * q.r[0] * 0.8, (r() - 0.15) * q.r[1] * 0.9, Math.sin(a) * q.r[2] * 0.8]);
        nodes.push({ p: e, up: nodes.length - 1 - i, load: 0.2 });
      }
  }
  for (let k = nodes.length - 1; k > 0; k--) nodes[nodes[k].up].load += nodes[k].load;
  const all = nodes[0].load,
    radius = n => Math.max(0.007, thick * Math.pow(n.load / all, 0.46));
  // Each limb is one stem that runs on along the heaviest branch, so that it bends and gets thinner without a joint.
  const next = new Map();
  nodes.forEach((n, k) => {
    if (k && n.load > (nodes[next.get(n.up)]?.load ?? 0)) next.set(n.up, k);
  });
  // wood bends, it has no elbows
  for (let turn = 0; turn < 3; turn++)
    for (const [q, k] of next) {
      const before = nodes[nodes[q].up];
      if (!q || !before) continue;
      nodes[q].p = mix(nodes[q].p, mix(before.p, nodes[k].p, 0.5), 0.5);
    }
  for (let k = 0; k < nodes.length; k++) {
    if (k && next.get(nodes[k].up) === k) continue; // part of the limb below
    const line = k ? [nodes[k].up, k] : [0];
    while (next.has(line.at(-1))) line.push(next.get(line.at(-1)));
    const thickest = radius(nodes[line[1]]),
      points = [];
    for (const [j, q] of line.entries()) {
      // a side branch starts as thin as it is, inside the thicker one
      const R = k && !j ? thickest * 1.15 : radius(nodes[q]);
      if (lod && R < 0.022) break;
      points.push([nodes[q].p, R]);
    }
    if (points.length > 1) stem(m, points, lod ? 3 : thickest > 0.07 ? 7 : thickest > 0.025 ? 5 : 3, BARK, k * 0.7);
  }
}
/** clumps: { c: centre, r: half sizes }. Sprays over the outside of all of them together, darker where clumps meet and underneath. */
function cover(m, r, clumps, o, lod) {
  const { colour, kinds, size, share, lean = 0.75, hang = 0, low = 0 } = o,
    s0 = size * [1, 1.85, 2.7][lod],
    loose = lod ? lean : lean * 1.5 /* close by, sprays that all lie flat on their clump would show as scales */,
    middle = mul(
      clumps.reduce((s, q) => add(s, q.c), [0, 0, 0]),
      1 / clumps.length,
    ),
    inside = (p, q) => Math.hypot((p[0] - q.c[0]) / q.r[0], (p[1] - q.c[1]) / q.r[1], (p[2] - q.c[2]) / q.r[2]);
  const sprays = [];
  for (const q of clumps) {
    const [a, b, c] = q.r,
      area = 4.19 * (a * b + b * c + a * c),
      n = Math.max(lod === 2 ? 3 : 5, Math.round((area * share * [1, 0.8, 0.75][lod]) / (s0 * s0 * 0.5)));
    for (const d0 of ball(n, r() * 6)) {
      const d = norm(add(d0, [(r() - 0.5) * 0.4, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4])),
        stray = !hang && r() < 0.12 ? 0.08 : 0,
        t = [1.08, 0.88, 0.74][lod] - (hang ? 0.15 : 0) - r() * [0.55, 0.4, 0.3][lod] - s0 * 0.04 + stray * r(),
        p = [q.c[0] + d[0] * a * t, q.c[1] + d[1] * b * t, q.c[2] + d[2] * c * t],
        keen = r(),
        tone = 0.78 + r() * 0.44,
        /** every spray takes the light a little differently */ own = [(r() - 0.5) * 0.7, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7],
        young = r() * 0.22;
      if (clumps.some(k => k !== q && inside(p, k) < 0.74)) continue;
      const out = norm([d[0] / a, d[1] / b, d[2] / c]),
        face = norm(add(out, [(r() - 0.5) * 2 * loose, (r() - 0.5) * 2 * loose, (r() - 0.5) * 2 * loose])),
        grow = hang ? norm([out[0] * 0.25, -1, out[2] * 0.25]) : norm(add(out, [(r() - 0.5) * 0.9, 0.55 + r() * 0.5, (r() - 0.5) * 0.9])),
        look = e => {
          const near = norm([(e[0] - q.c[0]) / (a * a), (e[1] - q.c[1]) / (b * b), (e[2] - q.c[2]) / (c * c)]),
            whole = norm(sub(e, middle)),
            n = norm(add(add(add(mul(near, 0.42), mul(whole, 0.72)), own), [0, 0.18, 0]));
          let open = 0.5 + 0.5 * sat(n[1] * 0.7 + 0.55);
          for (const k of clumps) if (k !== q) open *= 0.45 + 0.55 * sat((inside(e, k) - 0.7) / 0.5);
          return [n, sat(open * (0.72 + 0.28 * sat(inside(e, q) * 1.6 - 0.6)))];
        };
      sprays.push(Object.assign([p, grow, face, s0 * (0.86 + keen * 0.3), kinds[(keen * 7.3 * kinds.length) % kinds.length | 0], [colour[0] * (tone + young), colour[1] * (tone + young * 0.5), colour[2] * tone], look], { of: q }));
    }
  }
  // a spray that hangs in the air with no others around it is left out, and so are the last few of a clump that lies inside its neighbours
  const near = s0 * 1.5,
    left = new Map();
  for (const it of sprays) left.set(it.of, (left.get(it.of) ?? 0) + 1);
  for (const it of sprays) {
    if (!lod && (left.get(it.of) < 7 || it[0][1] < low + 0.5)) continue;
    let n = 0;
    for (const o of sprays) if (o !== it && Math.hypot(...sub(o[0], it[0])) < near && ++n > 7) break;
    if (n > 7 || lod) spray(m, ...it);
  }
}

/** Parks and wide streets: four crowns, of a lime, a dense maple, an old oak and an ash, which is the last to come into leaf. full: how much of it is leaves */
const BROAD = [
  { h: 14.2, w: 4.7, low: 3.4, n: 25, lump: 1.6, full: 0.72, leaf: [0.1, 0.146, 0.044] },
  { h: 16.4, w: 4.1, low: 3.4, n: 25, lump: 1.5, full: 0.8, leaf: [0.076, 0.12, 0.038] },
  { h: 13, w: 5.7, low: 3.3, n: 29, lump: 1.6, full: 0.6, leaf: [0.112, 0.143, 0.046] },
  { h: 15.6, w: 4.7, low: 4.2, n: 23, lump: 1.4, full: 0.52, leaf: [0.096, 0.136, 0.048] },
];
export function broadTree(k, lod) {
  const r = rng(k * 977 + 5),
    m = new Mesh(),
    B = BROAD[k],
    mid = (B.h + B.low) / 2,
    half = (B.h - B.low) / 2,
    fork = [(r() - 0.5) * 0.3, B.low * 0.86, (r() - 0.5) * 0.3],
    top = [fork[0] + (r() - 0.5) * 0.8, B.h - B.lump * 1.4, fork[2] + (r() - 0.5) * 0.8],
    clumps = [];
  for (const d of ball(B.n, r() * 6)) {
    const s = B.lump * (0.55 + r() * 0.8),
      wide = d[1] < 0 ? 1 : 1 - d[1] * 0.12; // widest a little below the middle
    clumps.push({
      c: [d[0] * (B.w - s * 0.85) * wide * (0.66 + r() * 0.36), mid - 0.2 + d[1] * (half - s * 0.7) + (r() - 0.5) * 0.9, d[2] * (B.w - s * 0.85) * wide * (0.66 + r() * 0.36)],
      r: [s * 1.12, s * 0.86, s * 1.12],
    });
  }
  // no tuft stands alone on a bare stick: each moves in until it touches its two closest neighbours
  for (const q of clumps) {
    const near = clumps.filter(p => p !== q).sort((a, b) => Math.hypot(...sub(a.c, q.c)) - Math.hypot(...sub(b.c, q.c)));
    for (const p of near.slice(0, 2).reverse()) {
      const l = Math.hypot(...sub(p.c, q.c)),
        most = (p.r[0] + q.r[0]) * 0.72;
      if (l > most) q.c = mix(p.c, q.c, most / l);
    }
  }
  clumps.push({ c: [0, mid, 0], r: [B.w * 0.42, half * 0.5, B.w * 0.42] });
  const n = [11, 5, 3][lod];
  if (lod) stem(m, [[[0, -0.2, 0], 0.27], [fork, 0.2]], n);
  else stem(m, [[[0, -0.25, 0], 0.46], [[0, 0.05, 0], 0.35], [[0, 0.3, 0], 0.285], [[0, 0.8, 0], 0.25], [mix([0, 0, 0], fork, 0.65), 0.225], [fork, 0.215]], n);
  if (lod === 2) stem(m, [[fork, 0.2], [top, 0.05]], 3);
  else boughs(m, rng(k * 131 + 3), fork, top, clumps.slice(0, -1), 0.215, lod);
  cover(m, r, clumps, { low: B.low, colour: B.leaf, kinds: [0, 0, 1], size: lod ? 1.25 : 0.84, share: B.full * (lod ? 1.1 : 0.92) }, lod);
  return m;
}

/** Limes of the boulevards, clipped every year: a clean trunk and a crown like a box, a dome or an egg. e: how square it is */
const CLIPPED = [
  { h: 9.8, w: 2.75, low: 3, e: 7 },
  { h: 10.5, w: 2.8, low: 3.1, e: 3.4 },
  { h: 10.1, w: 2.6, low: 2.95, e: 5 },
];
export function limeTree(k, lod) {
  const r = rng(k * 613 + 9),
    m = new Mesh(),
    { h, w, low, e } = CLIPPED[k],
    mid = (h + low) / 2,
    half = (h - low) / 2,
    n = [10, 5, 3][lod],
    LIME = [0.092, 0.138, 0.042];
  if (lod) stem(m, [[[0, -0.2, 0], 0.25], [[0.03, low + 0.25, 0.02], 0.19]], n);
  else stem(m, [[[0, -0.25, 0], 0.4], [[0, 0.05, 0], 0.31], [[0, 0.3, 0], 0.25], [[0, 0.9, 0], 0.222], [[0.03, low + 0.25, 0.02], 0.2]], n);
  if (lod < 2)
    for (let j = 0, L = lod ? 5 : 8; j < L; j++) {
      const a = (j / L) * 6.283 + r() * 0.4,
        R = w * (0.5 + r() * 0.3),
        elbow = [Math.cos(a) * R * 0.7, low + 0.7 + r() * 0.5, Math.sin(a) * R * 0.7];
      limb(m, [0, low - 0.1 + r() * 0.3, 0], elbow, 0.11, 0.08, lod ? 3 : 5, lod ? 1 : 2, -0.12);
      limb(m, elbow, [Math.cos(a) * R, h - 1.2, Math.sin(a) * R], 0.075, 0.02, 3, lod ? 1 : 3, 0);
    }
  const s0 = 1.42 * [0.8, 1.8, 2.5][lod],
    area = 4 * (2 * w) * (2 * half) + 2 * (2 * w) ** 2,
    count = Math.round((area * 1.5) / (s0 * s0 * 0.5)),
    p6 = (x, y, z) => Math.pow(Math.pow(Math.abs(x), e) + Math.pow(Math.abs(y), e) + Math.pow(Math.abs(z), e), 1 / e);
  for (const d0 of ball(count, r() * 6)) {
    const d = norm(add(d0, [(r() - 0.5) * 0.24, (r() - 0.5) * 0.24, (r() - 0.5) * 0.24])),
      dip = 1 - r() * r() * 0.2 - (s0 * 0.1) / w,
      l = dip / p6(...d),
      p = [d[0] * l * w, mid + d[1] * l * half, d[2] * l * w],
      normal = q => {
        const x = q[0] / w,
          y = (q[1] - mid) / half,
          z = q[2] / w,
          f = v => Math.sign(v) * Math.pow(Math.abs(v), e * 0.6);
        return norm([f(x), f(y) * 0.8 + 0.14, f(z)]);
      },
      out = normal(p),
      tone = 0.84 + r() * 0.3,
      young = r() * 0.2,
      face = norm(add(out, [(r() - 0.5) * 1.1, (r() - 0.5) * 1.1, (r() - 0.5) * 1.1])),
      grow = norm(add(mul(out, 0.7), [(r() - 0.5) * 0.8, 0.7, (r() - 0.5) * 0.8]));
    if (Math.abs(dot(face, grow)) > 0.96) continue;
    spray(m, p, grow, face, s0 * (0.88 + r() * 0.26), r() < 0.65 ? 1 : 0, [LIME[0] * (tone + young), LIME[1] * (tone + young * 0.5), LIME[2] * tone], q => {
      const deep = p6(q[0] / w, (q[1] - mid) / half, q[2] / w),
        n = norm(add(normal(q), mul(norm(sub(q, [0, mid, 0])), 0.35))),
        low = sat((q[1] - (mid - half)) / 1.6);
      return [n, sat((0.38 + 0.62 * low) * (0.35 + 0.65 * sat((deep - 0.55) / 0.4)))];
    });
  }
  return m;
}

/** A birch: white stem, long thin branches, small leaves that hang. */
export function birchTree(k, lod) {
  const r = rng(k * 411 + 31),
    m = new Mesh(),
    H = 14.5,
    WHITE = [0.5, 0.49, 0.46],
    n = [8, 5, 3][lod],
    clumps = [];
  for (let j = 0; j < 13; j++) {
    const t = j / 12,
      a = j * 2.4 + r() * 0.6,
      R = 1.75 * Math.sin(Math.PI * (0.2 + 0.74 * t)) * (0.6 + r() * 0.6),
      s = (1.15 - 0.5 * t) * (0.8 + r() * 0.5);
    clumps.push({ c: [Math.cos(a) * R, 5.2 + t * 8.2, Math.sin(a) * R], r: [s, s * 1.9, s] });
  }
  let p = [0, -0.2, 0];
  for (let j = 0; j < (lod ? 2 : 6); j++) {
    const N = lod ? 2 : 6,
      t = (j + 1) / N,
      q = [Math.sin(t * 3) * 0.25, H * 0.93 * t, Math.sin(t * 5) * 0.12];
    m.tube(p, q, 0.17 * (1 - j / N) + 0.02, 0.17 * (1 - t) + 0.02, n, WHITE, M.BARK, [0, 0, 0, 0], p[1]);
    p = q;
  }
  if (lod < 2) for (const q of clumps) limb(m, [Math.sin(q.c[1] * 0.2) * 0.2, q.c[1] - 1.5, 0], add(q.c, [0, 0.5, 0]), 0.045, 0.015, 3, lod ? 1 : 3, 0.25, [0.1, 0.08, 0.07]);
  cover(m, r, clumps, { colour: [0.108, 0.155, 0.048], kinds: [2], size: 1.45, share: 0.6, lean: 0.45, hang: 1 }, lod);
  return m;
}

/** Spruces: whorls of branches, shorter towards the top, tips hanging a little. */
const FIR = [
  { h: 13.5, w: 2.7, low: 1.1 },
  { h: 10.5, w: 2.45, low: 0.8 },
];
export function firTree(k, lod) {
  const r = rng(k * 271 + 77),
    m = new Mesh(),
    { h, w, low } = FIR[k],
    rows = [16, 11][lod];
  m.tube([0, -0.2, 0], [0, h * 0.96, 0], 0.21, 0.03, [7, 4, 3][lod], [0.07, 0.05, 0.04], M.BARK);
  if (lod === 2) {
    // from afar the picture of one branch, its stem up, passes for the whole tree
    for (let j = 0; j < 3; j++) {
      const a = j * 1.047 + 0.3,
        look = q => [norm([q[0] * 0.5, 0.55, q[2] * 0.5]), 0.35 + 0.65 * sat(Math.hypot(q[0], q[2]) / w)];
      spray(m, [0, (h + low) / 2 - 0.4, 0], [0, -1, 0], [Math.cos(a), 0, Math.sin(a)], (h - low) * 1.12, 3, [0.036, 0.062, 0.022], look, w * 2.35);
    }
    return m;
  }
  for (let j = 0; j < rows; j++) {
    const t = Math.pow((j + 0.3) / rows, 0.8),
      y = low + 0.45 + (h - low - 0.9) * t,
      L = w * 1.12 * Math.pow(1 - t, 0.9) + 0.32,
      n = Math.max(lod ? 3 : 4, Math.round([9, 6][lod] * (1 - t * 0.55)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + j * 1.1 + r() * 0.35,
        d = [Math.cos(a), 0, Math.sin(a)],
        side = [-d[2], 0, d[0]],
        long = L * (0.85 + r() * 0.3),
        s = Math.max(long * 1.08, (lod ? 1.9 : 1.35) * (1 - t * 0.2)),
        drop = -0.12 - 0.38 * (1 - t) - r() * 0.12,
        grow = norm(add(d, [0, drop, 0])),
        tone = 0.8 + r() * 0.4,
        c = [0.036 * tone, 0.062 * tone, 0.022 * tone],
        p = add([0, y + 0.25, 0], mul(grow, s * (0.3 + 0.08 * (1 - t)))),
        look = q => {
          const R = Math.hypot(q[0], q[2]),
            edge = w * Math.pow(sat(1 - (q[1] - low) / (h - low)), 0.82) + 0.3;
          return [norm(add(mul(d, 0.85), [q[0] * 0.15, 0.5, q[2] * 0.15])), sat(0.16 + 0.84 * sat(R / edge) ** 1.3)];
        };
      // the branch, and under it a curtain of the twigs that hang from it
      spray(m, p, grow, norm(add(UP, mul(side, (r() - 0.5) * 0.9))), s, 3, c, look);
      spray(m, add(p, [0, -s * 0.1, 0]), grow, norm(add(side, [0, (r() - 0.5) * 0.9, 0])), s * 0.92, 3, mul(c, 0.85), look);
    }
  }
  spray(m, [0, h - 0.75, 0], [0, -1, 0], [1, 0, 0.2], 2.3, 3, [0.042, 0.07, 0.024], () => [norm([0, 0.8, 0.3]), 1], 1.2);
  spray(m, [0, h - 0.75, 0], [0, -1, 0], [-0.2, 0, 1], 2.3, 3, [0.042, 0.07, 0.024], () => [norm([0.3, 0.8, 0]), 1], 1.2);
  return m;
}

/** Pines of the dry woods: a bare trunk, reddish towards the top, and a flat open crown of a few tufts high up. */
const PINE = [
  { h: 20, w: 2.5, low: 11.5, n: 13 },
  { h: 18.5, w: 2.8, low: 9, n: 15 },
];
export function pineTree(k, lod) {
  const r = rng(k * 353 + 19),
    m = new Mesh(),
    { h, w, low, n } = PINE[k],
    red = [0.23, 0.115, 0.06],
    clumps = [];
  for (let j = 0; j < n; j++) {
    const t = (j + 0.4) / n,
      a = j * 2.4 + r() * 0.7,
      R = w * Math.sin(Math.PI * (0.22 + 0.7 * t)) * (0.45 + r() * 0.4),
      s = (1.15 - 0.35 * t) * (0.85 + r() * 0.4);
    clumps.push({ c: [Math.cos(a) * R, low + (h - low - 0.9) * t, Math.sin(a) * R], r: [s * 1.25, s * 0.72, s * 1.25] });
  }
  const sides = [8, 5, 3][lod],
    bend = (r() - 0.5) * 0.5,
    at = y => [Math.sin((y / h) * 2.6) * bend, y, Math.sin((y / h) * 3.4) * bend * 0.6];
  stem(m, [[at(-0.25), 0.27], [at(low * 0.45), 0.2]], sides, [0.12, 0.088, 0.07]);
  stem(m, [[at(low * 0.45), 0.2], [at(low), 0.155], [at(h * 0.8), 0.085], [at(h * 0.96), 0.03]], sides, red, low * 0.45);
  if (!lod) for (const q of clumps) limb(m, at(q.c[1] - 0.5), q.c, 0.05, 0.018, 4, 2, 0.12, red);
  cover(m, r, clumps, { low: low - 1.5, colour: [0.05, 0.078, 0.034], kinds: [3], size: 1.15, share: 0.85, lean: 0.9 }, lod);
  return m;
}
/** A bush of the verges, 2 m high */
export function bush(k, lod) {
  const r = rng(k * 193 + 3),
    m = new Mesh(),
    clumps = Array.from({ length: 6 }, (_, j) => {
      const a = j * 2.4 + r(),
        R = j ? 0.55 + r() * 0.2 : 0,
        s = 0.6 + r() * 0.2;
      return { c: [Math.cos(a) * R, 0.75 + r() * 0.5, Math.sin(a) * R], r: [s, s * 1.05, s] };
    });
  cover(m, r, clumps, { colour: [0.086, 0.13, 0.042], kinds: [0, 1], size: 0.62, share: 0.7 }, lod);
  return m;
}

/** every kind of tree with its levels of detail */
export function trees() {
  const all = {},
    put = (name, n, f) => {
      for (let k = 0; k < n; k++) all[name + k] = [0, 1, 2].map(lod => f(k, lod));
    };
  put('tree', 4, broadTree);
  put('treeLime', 3, limeTree);
  put('treeBirch', 1, birchTree);
  put('treeFir', 2, firTree);
  put('treePine', 2, pineTree);
  put('treeBush', 2, bush);
  return all;
}
