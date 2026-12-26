// Paints the sprays of leaves that the crowns of trees are made of: a square with four pictures, each a branch growing up from the middle of its lower edge.
// Red: brightness, half is average, near nothing is wood. Green and blue: how the leaf is tilted. Alpha: leaf or gap.
export const SPRAYS = 1024 /* pixels across the square */,
  LEVELS = 8;
const T = SPRAYS / 2;
interface Leaf {
  x: number;
  y: number;
  /** direction it points to */ a: number;
  long: number;
  wide: number;
  /** 0 a needle or willow leaf, 1 heart-shaped */ heart: number;
  shade: number;
  tx: number;
  ty: number;
}

/** `sizes`: the picture, the largest first. `outlines`: the closest shape with few corners around each of the four, in its own coordinates (y down); nothing outside it needs to be drawn. */
export function paintSprays() {
  const N = SPRAYS,
    C = new Float32Array(N * N * 4);
  let seed = 11;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    spread = (w: number) => (r() + r() - 1) * w;
  let ox = 0,
    oy = 0;
  /** lays colour over what is there */
  const put = (x: number, y: number, k: number, c0: number, c1: number, c2: number) => {
    if (x < ox + 3 || y < oy + 3 || x >= ox + T - 3 || y >= oy + T - 3) return;
    const o = (y * N + x) * 4,
      was = C[o + 3],
      a = k + was * (1 - k);
    C[o] = (c0 * k + C[o] * was * (1 - k)) / a;
    C[o + 1] = (c1 * k + C[o + 1] * was * (1 - k)) / a;
    C[o + 2] = (c2 * k + C[o + 2] * was * (1 - k)) / a;
    C[o + 3] = a;
  };
  /** the shade that a leaf throws on those under it */
  const dim = (x: number, y: number, k: number) => {
    if (x < ox + 3 || y < oy + 3 || x >= ox + T - 3 || y >= oy + T - 3) return;
    C[(y * N + x) * 4] *= 1 - k;
  };
  const leaf = (l: Leaf) => {
    const c = Math.cos(l.a),
      s = Math.sin(l.a),
      R = l.long * 0.55 + 2,
      X = ox + l.x,
      Y = oy + l.y;
    for (let y = Math.floor(Y - R - 3); l.heart && y <= Y + R + 5; y++)
      for (let x = Math.floor(X - R - 3); x <= X + R + 3; x++) {
        const u = ((x - X) * c + (y - Y - 2.5) * s) / (l.long / 2 + 3),
          v = (-(x - X) * s + (y - Y - 2.5) * c) / (l.wide / 2 + 3),
          d = u * u + v * v;
        if (d < 1) dim(x, y, Math.min(1, (1 - d) * 2.2) * 0.42);
      }
    for (let y = Math.floor(Y - R); y <= Y + R; y++)
      for (let x = Math.floor(X - R); x <= X + R; x++) {
        const u = ((x - X) * c + (y - Y) * s) / (l.long / 2),
          v = -(x - X) * s + (y - Y) * c;
        if (u < -1 || u > 1) continue;
        // broad near the stalk, drawn out to a point
        const q = 1 - u * u,
          w = (l.wide / 2) * (0.45 * Math.sqrt(q) + 0.55 * q) * (1 - 0.38 * u * l.heart) * (1 + 0.12 * l.heart),
          k = Math.min(1, Math.max(0, w - Math.abs(v) + 0.5));
        if (k <= 0) continue;
        const side = v / (w + 0.6),
          rib = Math.max(0, 1 - Math.abs(v) / 1.1) * 0.12 * l.heart,
          vein = l.heart * 0.05 * Math.sin((u * 5 + Math.abs(side) * 1.6) * 6.28);
        put(
          x,
          y,
          k,
          l.shade * (1 + rib + vein - 0.1 * side * side + 0.11 * l.heart * Math.sign(v)),
          0.5 + l.tx + -s * Math.sign(v) * 0.17,
          0.5 + l.ty - c * Math.sign(v) * 0.17,
        );
      }
  };
  /** deep and shallow notches, so that no crown ends in a smooth edge */
  const ragged = (a: number) => 0.78 + 0.11 * Math.sin(a * 7) + 0.09 * Math.sin(a * 13 + 1.3) + 0.05 * Math.sin(a * 23 + 4);
  /** leaves and twigs keep within a round shape, so that its corners can be cut off */
  const within = (x: number, y: number) => Math.hypot(x / T - 0.5, y / T - 0.5) < 0.46 * ragged(Math.atan2(y - T / 2, x - T / 2));
  const twig = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0) || 1,
      n = Math.ceil(L * 1.5);
    for (let k = 0; k <= n; k++) {
      const t = k / n,
        x = ox + x0 + (x1 - x0) * t,
        y = oy + y0 + (y1 - y0) * t,
        w = (w0 + (w1 - w0) * t) / 2;
      if (Math.abs(x - ox - T / 2) > T * 0.06 && !within(x - ox, y - oy)) return;
      for (let b = Math.floor(y - w - 1); b <= y + w + 1; b++)
        for (let a = Math.floor(x - w - 1); a <= x + w + 1; a++) {
          const d = Math.min(1, Math.max(0, w - Math.hypot(a - x, b - y) + 0.5));
          if (d > 0) put(a, b, d, 0.05, 0.5, 0.5);
        }
    }
  };
  /** a branch with side branches; calls back at every place where a leaf can grow */
  const branch = (x: number, y: number, a: number, long: number, w: number, k: number, bend: number, at: (x: number, y: number, a: number, k: number) => void) => {
    const n = Math.max(3, Math.round(long / 20));
    for (let i = 0; i < n; i++) {
      a += spread(0.13) + bend;
      const X = x + (Math.cos(a) * long) / n,
        Y = y + (Math.sin(a) * long) / n;
      if (w > 2.6) twig(x, y, X, Y, w * (1 - i / n) + 1, w * (1 - (i + 1) / n) + 1);
      x = X;
      y = Y;
      at(x, y, a, k);
      if (k && i) for (const q of [-1, 1]) if (r() < 0.9) branch(x, y, a + q * (0.55 + r() * 0.45), long * (0.56 - (0.3 * i) / n) * (0.8 + r() * 0.4), w * 0.5, k - 1, bend, at);
    }
  };
  /** Paints tufts of leaves one over the other, each dark at its bottom and light on top, so that they stand apart also where a single leaf is too small to be seen. n: how many tufts, bare: how many of them are left out, for the light to come through */
  const lay = (l: Leaf[], n: number, bare = 0) => {
    const tufts = Array.from({ length: n }, () => l[Math.floor(r() * l.length)]).map(q => ({ x: q.x, y: q.y, l: [] as Leaf[] }));
    for (const q of l) tufts.reduce((m, t) => (Math.hypot(t.x - q.x, t.y - q.y) < Math.hypot(m.x - q.x, m.y - q.y) ? t : m)).l.push(q);
    tufts.forEach((t, j) => {
      if (r() < bare) return;
      const high = 0.8 + (0.3 * j) / n + spread(0.08);
      // the outer leaves of a tuft lie lowest
      t.l.sort((p, q) => Math.hypot(q.x - t.x, q.y - t.y) - Math.hypot(p.x - t.x, p.y - t.y) + spread(24));
      t.l.forEach((q, k) => {
        q.shade *= high * (0.66 + (0.5 * k) / t.l.length);
        leaf(q);
      });
    });
  };
  const tilt = () => spread(0.26),
    round = (l: Leaf[]) => l.filter(q => within(q.x, q.y));

  // 0: broad leaves along open side branches
  {
    const l: Leaf[] = [];
    branch(T / 2, T - 4, -Math.PI / 2, T * 0.84, 7, 2, 0, (x, y, a, k) => {
      for (const q of k === 2 ? [] : r() < 0.15 ? [-1, 1] : r() < 0.22 ? [] : [r() < 0.5 ? -1 : 1]) {
        const b = a + q * (0.7 + r() * 0.7),
          s = 17 + r() * 11;
        l.push({ x: x + Math.cos(b) * s * 0.6, y: y + Math.sin(b) * s * 0.6, a: b + spread(0.5), long: s, wide: s * (0.62 + r() * 0.24), heart: 1, shade: 0.36 + r() * 0.34, tx: tilt(), ty: tilt() });
      }
    });
    lay(round(l), 150, 0.36);
  }
  // 1: a thick tuft, as on clipped limes
  ox = T;
  {
    const l: Leaf[] = [];
    for (let k = 0; k < 11; k++) {
      const a = -Math.PI / 2 + ((k / 10) * 2 - 1) * 1.25;
      branch(T / 2, T * 0.8, a, T * (0.4 + 0.24 * Math.cos(a + Math.PI / 2)) * (0.85 + r() * 0.3), 5, 1, 0, (x, y, a) => {
        if (r() < 0.2) return;
        const b = a + spread(2.2),
          s = 16 + r() * 11;
        l.push({ x: x + Math.cos(b) * s * 0.5, y: y + Math.sin(b) * s * 0.5, a: b, long: s, wide: s * (0.68 + r() * 0.24), heart: 1, shade: 0.36 + r() * 0.34, tx: tilt(), ty: tilt() });
      });
    }
    lay(round(l), 150, 0.32);
  }
  // 2: birch: small leaves on thin shoots that hang; up in the picture is down on the tree
  ox = 0;
  oy = T;
  {
    const l: Leaf[] = [];
    for (let k = 0; k < 24; k++) {
      const x = T * (0.5 + ((k / 23) * 2 - 1) * 0.42 + spread(0.03));
      branch(T / 2 + (x - T / 2) * 0.75, T * (0.97 - 0.3 * r()), -Math.PI / 2 + ((x / T) * 2 - 1) * 0.22, T * (0.45 + 0.4 * r()), 2.7, 0, 0, (x, y, a) => {
        for (const q of [-1, 1]) {
          const b = a + q * (0.6 + r() * 0.8),
            s = 14 + r() * 8;
          l.push({ x: x + Math.cos(b) * s * 0.7, y: y + Math.sin(b) * s * 0.7, a: b, long: s, wide: s * 0.72, heart: 0.9, shade: 0.42 + r() * 0.2, tx: tilt(), ty: tilt() });
        }
      });
    }
    lay(round(l), 44);
  }
  // 3: spruce: a flat branch with needles all along it
  ox = T;
  {
    const l: Leaf[] = [];
    /** needles on both sides of a twig */
    const fur = (x: number, y: number, a: number, long: number) => {
      twig(x, y, x + Math.cos(a) * long, y + Math.sin(a) * long, 3, 1);
      for (let d = 0; d < long + 8; d += 2.1)
        for (const q of [-1, 1]) {
          const b = a + q * (0.45 + r() * 0.4),
            s = 15 + r() * 8;
          l.push({
            x: x + Math.cos(a) * d + Math.cos(b) * s * 0.45,
            y: y + Math.sin(a) * d + Math.sin(b) * s * 0.45,
            a: b,
            long: s,
            wide: 4.2,
            heart: 0,
            shade: 0.36 + r() * 0.16 + (0.1 * d) / long,
            tx: q * 0.12,
            ty: tilt() * 0.5,
          });
        }
    };
    fur(T / 2, T - 4, -Math.PI / 2, T * 0.93);
    for (let k = 0; k < 13; k++)
      for (const q of [-1, 1]) {
        const t = (k + 0.5 + r() * 0.5) / 13,
          a = -Math.PI / 2 + q * (0.95 - 0.35 * t + spread(0.12)),
          long = T * 0.47 * Math.sin(Math.PI * (0.16 + 0.8 * t)) * (0.72 + r() * 0.36),
          x = T / 2,
          y = T * (0.96 - 0.8 * t);
        fur(x, y, a, long);
        if (long > 110) for (const p of [0.35, 0.62]) fur(x + Math.cos(a) * long * p, y + Math.sin(a) * long * p, a - q * 0.55, long * 0.36);
      }
    lay(l, 24);
  }
  const sizes = smaller(C);
  return { sizes, outlines: [0, 1, 2, 3].map(q => outline(sizes[0], q)) };
}
/** Makes the smaller sizes. A plain average makes trees thinner the further away they are, so the alpha of each picture is stretched until as much of it is leaf as in the largest size. */
function smaller(big: Float32Array) {
  const all: Float32Array[] = [big];
  let n = SPRAYS;
  for (let m = 1; m < LEVELS; m++) {
    const a = all[m - 1],
      h = n / 2,
      b = new Float32Array(h * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < h; x++) {
        const o = (y * h + x) * 4;
        let w = 0;
        for (const p of [y * 2 * n + x * 2, y * 2 * n + x * 2 + 1, (y * 2 + 1) * n + x * 2, (y * 2 + 1) * n + x * 2 + 1]) {
          const k = a[p * 4 + 3];
          w += k;
          for (let j = 0; j < 3; j++) b[o + j] += a[p * 4 + j] * k;
        }
        if (w > 0) for (let j = 0; j < 3; j++) b[o + j] /= w;
        b[o + 3] = w / 4;
      }
    all.push(b);
    n = h;
  }
  // gaps take the colour of the leaves around them, so that no dark rim shows
  for (let m = LEVELS - 1; m >= 0; m--) {
    const a = all[m],
      s = SPRAYS >> m,
      up = all[m + 1];
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const o = (y * s + x) * 4;
        if (a[o + 3] > 0.02) continue;
        const p = up ? ((y >> 1) * (s >> 1) + (x >> 1)) * 4 : -1;
        for (let j = 0; j < 3; j++) a[o + j] = up ? up[p + j] : 0.5;
      }
  }
  const count = (a: Float32Array, s: number, q: number, k: number) => {
    const h = s / 2,
      x0 = (q & 1) * h,
      y0 = (q >> 1) * h;
    let c = 0;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + h; x++) if (a[(y * s + x) * 4 + 3] * k > 0.5) c++;
    return c / (h * h);
  };
  const want = [0, 1, 2, 3].map(q => count(big, SPRAYS, q, 1));
  return all.map((a, m) => {
    const s = SPRAYS >> m,
      h = s / 2,
      out = new Uint8Array(s * s * 4),
      gain = want.map((w, q) => {
        if (!m) return 1;
        let lo = 0.5,
          hi = 4;
        for (let k = 0; k < 9; k++) {
          const mid = (lo + hi) / 2;
          if (count(a, s, q, mid) < w) lo = mid;
          else hi = mid;
        }
        return (lo + hi) / 2;
      });
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const o = (y * s + x) * 4,
          k = gain[(x >= h ? 1 : 0) + (y >= h ? 2 : 0)];
        for (let j = 0; j < 4; j++) out[o + j] = Math.min(255, Math.round(a[o + j] * (j === 3 ? k : 1) * 255));
      }
    return out;
  });
}
type P = [number, number];
/** The hull of picture q, of which the shortest sides are left out until few remain. */
function outline(a: Uint8Array, q: number): P[] {
  const pts: P[] = [];
  for (let y = 0; y < T; y += 4) {
    let l = -1,
      r = -1;
    for (let x = 0; x < T; x++)
      if (a[((y + (q >> 1) * T) * SPRAYS + x + (q & 1) * T) * 4 + 3] > 90) {
        if (l < 0) l = x;
        r = x;
      }
    if (l >= 0) pts.push([l - 2, y - 4], [r + 3, y - 4], [l - 2, y + 4], [r + 3, y + 4]);
  }
  const cross = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (l: P[]) => {
      const h: P[] = [];
      for (const p of l) {
        while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
        h.push(p);
      }
      h.pop();
      return h;
    },
    h = [...half(pts), ...half(pts.reverse())];
  while (h.length > 6) {
    // the side whose neighbours, drawn out until they meet, add the least
    let least = Infinity,
      at = -1,
      to: P = [0, 0];
    const n = h.length;
    for (let i = 0; i < n; i++) {
      const A = h[(i + n - 1) % n],
        B = h[i],
        C = h[(i + 1) % n],
        D = h[(i + 2) % n],
        u = [B[0] - A[0], B[1] - A[1]],
        v = [C[0] - D[0], C[1] - D[1]],
        den = u[0] * v[1] - u[1] * v[0];
      if (Math.abs(den) < 1e-6) continue;
      const t = ((D[0] - A[0]) * v[1] - (D[1] - A[1]) * v[0]) / den,
        p: P = [A[0] + u[0] * t, A[1] + u[1] * t];
      if (t < 1 || Math.min(...p) < 0 || Math.max(...p) > T) continue;
      const more = Math.abs(cross(B, p, C));
      if (more < least) [least, at, to] = [more, i, p];
    }
    if (at < 0) break;
    h[at] = to;
    h.splice((at + 1) % h.length, 1);
  }
  return h.map(p => p.map(v => Math.min(1, Math.max(0, v / T))) as P);
}
