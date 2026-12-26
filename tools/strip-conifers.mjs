// Pine, spruce and the evergreen bush of the strip to the airport. Their needles are painted (src/render/needles.ts) and stand on cards, as the twigs of the
// city's bare trees do, so the sky shows between them. Each shape has one skeleton, and its three versions hang fewer and larger cards on it.
import { M, Mesh, add, cross, mul, norm, rng } from './geom.mjs';

const TINT = [1, 0, 0, 0]; // coloured by the single tree
const TAU = Math.PI * 2;
const on = (a, r, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const PINES = 1;
const SPRUCES = 2;

/**
 * One card of needles, growing from p along d, long and wide in metres.
 * flat: the direction its face looks to, as far as d allows; light: where its light comes from
 */
function card(m, page, p, d, long, wide, flat, col, light) {
  const side = norm(cross(d, flat)),
    a = mul(side, wide / 2),
    e = mul(d, long),
    [b, c] = [add(p, mul(a, -1)), add(p, a)],
    u = page;
  // the first corner tells the painting by its x, see treeLod
  m.quad(
    b,
    c,
    add(c, e),
    add(b, e),
    [
      [u, 1],
      [u + 1, 1],
      [u + 1, 0],
      [u, 0],
    ],
    col,
    M.TWIG,
    TINT,
    norm(light),
  );
}
const wild = r => [r() - 0.5, r() - 0.5, r() - 0.5];
const shade = (col, r, by = 0.3) => {
  const g = 1 - by / 2 + r() * by;
  return [col[0] * g * (0.9 + r() * 0.25), col[1] * g, col[2] * g * (0.85 + r() * 0.2)];
};

const PINE = [0.056, 0.071, 0.034];
/** Scots pine as it grows in a wood on sand: a tall bare trunk, grey below and orange above, and an open crown of a few crooked limbs. 20 m high, 5.4 m wide */
export function pine(seed, lod) {
  const r = rng(seed * 331 + 17),
    m = new Mesh(),
    bend = [(r() - 0.5) * 1.3, (r() - 0.5) * 1.3],
    axis = y => [bend[0] * Math.sin((y / 20) * 3.1), y, bend[1] * Math.sin((y / 20) * 2.4)],
    rad = y => 0.19 * (1 - y / 23) + (y < 0 ? 0.05 : 0),
    bark = y => mix([0.17, 0.135, 0.11], [0.36, 0.19, 0.1], Math.min(1, Math.max(0, (y - 6) / 5))),
    cuts = [
      [-0.3, 1, 4, 7, 9, 11, 13, 15, 17, 19],
      [-0.3, 7, 11, 18.4],
      [-0.3, 9, 18],
    ][lod];
  for (let k = 0; k + 1 < cuts.length; k++) {
    const [a, b] = [cuts[k], cuts[k + 1]];
    m.tube(axis(a), axis(b), rad(a), rad(b), [7, 4, 3][lod], bark((a + b) / 2), M.BARK, TINT, a);
  }
  // the limbs: long and nearly level in the lower crown, short and steep at the top, some places empty
  const limbs = Array.from({ length: 21 }, (_, k) => {
    const t = (k + r() * 0.8) / 21,
      y = 11 + t * 8,
      a = k * 2.4 + r() * 1.1,
      reach = (t < 0.15 ? 1.6 + t * 6 : 2.55 * Math.sqrt(1.03 - ((t - 0.15) / 0.87) ** 2)) * (0.62 + r() * 0.46),
      rise = 0.1 + t * 0.85 + r() * 0.25,
      from = axis(y),
      elbow = add(from, on(a, reach * 0.5, reach * 0.5 * rise * 0.7)),
      tip = add(elbow, on(a + (r() - 0.5) * 0.9, reach * 0.5, reach * 0.5 * (rise + 0.25)));
    return { t, y, a, reach, from, elbow, tip, chance: Array.from({ length: 64 }, r), shape: Array.from({ length: 4 }, () => wild(r)) };
  });
  const middle = axis(14.8);
  for (const [k, l] of limbs.entries()) {
    let at = 0;
    const c = () => l.chance[at++ % 64],
      out = norm(on(l.a, 1, 0.35));
    if (lod < 2) {
      const w = 0.035 + l.reach * 0.022;
      if (!lod) {
        m.tube(l.from, l.elbow, w, w * 0.75, 4, bark(16), M.BARK, TINT);
        m.tube(l.elbow, l.tip, w * 0.75, w * 0.3, 3, bark(14), M.BARK, TINT);
      } else if (k % 2 === 0) m.tube(l.from, l.tip, w, w * 0.4, 3, bark(16), M.BARK, TINT);
    }
    const put = (p, d, s, flat) =>
      card(
        m,
        PINES,
        p,
        norm(d),
        s,
        s,
        flat ?? add(wild(c), [0, 0.35, 0]),
        shade(PINE, c),
        add(add(mul(add(p, mul(middle, -1)), 0.3), [0, 0.55, 0]), mul(d, 0.3)),
      );
    if (lod === 2) {
      if (k % 5 < 3)
        put(mix(l.from, l.tip, 0.05), add(out, mul(l.shape[0], 0.5)), Math.max(2.4, l.reach * 1.3), on(l.a + 1.57 + l.shape[1][0], 1, l.shape[1][1]));
      continue;
    }
    if (lod === 1) {
      put(mix(l.from, l.elbow, 0.5), add(out, [0, 0.1, 0]), Math.max(2.1, l.reach * 1.05));
      put(l.elbow, add(add(out, mul(l.shape[1], 0.9)), [0, 0.35, 0]), 2);
      continue;
    }
    // side branches, each ending in a fan of sprays
    const n = l.reach > 1.5 ? 5 : 3;
    for (let j = 0; j < n; j++) {
      const s = 0.42 + (0.58 * j) / (n - 1),
        p = s < 0.5 ? mix(l.from, l.elbow, s * 2) : mix(l.elbow, l.tip, s * 2 - 1),
        b = l.a + (j === n - 1 ? 0 : (j % 2 ? 1 : -1) * (0.6 + c() * 0.7)),
        q = j === n - 1 ? p : add(p, on(b, 0.3 + c() * 0.45, 0.1 + c() * 0.25));
      if (q !== p && j < 3) m.tube(p, q, 0.022, 0.012, 3, bark(13), M.BARK, TINT);
      for (let f = 0; f < 4; f++) {
        const g = b + (f - 1.5) * 0.65 + (c() - 0.5) * 0.4;
        put(add(q, on(g, -0.12)), on(g, 1, 0.1 + c() * 0.85), 0.85 + c() * 0.5);
      }
    }
  }
  // the top, and dead stubs below the crown
  for (let k = 0; k < [8, 2, 1][lod]; k++) {
    const g = k * 2.4 + 0.5,
      s = [1.15, 1.9, 2.6][lod];
    card(m, PINES, axis(lod === 2 ? 17.6 : 18.4), norm(on(g, lod ? 0.25 : 0.55, 1)), s, s, on(g + 0.4, 1), shade(PINE, r), on(g, 0.5, 1));
  }
  if (!lod)
    for (let k = 0; k < 7; k++)
      m.tube(axis(6.5 + k * 0.65), add(axis(6.6 + k * 0.65), on(k * 2.1 + r(), 0.4 + r() * 0.9, 0.1 - r() * 0.2)), 0.022, 0.008, 3, bark(0), M.BARK, TINT);
  return m;
}

const SPRUCE = [0.036, 0.05, 0.026];
/** Norway spruce: whorls of boughs that hang and lift their tips again, down to the ground. 16 m high, 5 m wide */
export function spruce(seed, lod) {
  const r = rng(seed * 577 + 5),
    m = new Mesh(),
    H = 16,
    lean = (r() - 0.5) * 0.3,
    axis = y => [(lean * y) / H, y, 0];
  m.tube(axis(-0.3), axis([H - 0.6, H - 1, 6][lod]), 0.19, [0.02, 0.03, 0.12][lod], [6, 3, 3][lod], [0.14, 0.11, 0.095], M.BARK, TINT);
  // how far the boughs reach at a height, not the same all round
  const lop = [r() * TAU, r() * 0.14, r() * TAU, r() * 0.1],
    reach = (y, a) => 2.5 * (1 - y / H) ** 0.82 * (y < 1.4 ? 0.8 : 1) * (1 + lop[1] * Math.sin(a + lop[0]) + lop[3] * Math.sin(a * 2 + y * 0.8 + lop[2])),
    put = (p, d, long, wide, flat, col, light) => card(m, SPRUCES, p, norm(d), long, wide, flat, shade(col, r), light);
  const rows = [23, 9, 4][lod];
  for (let k = 0; k < rows; k++) {
    const t = (k + 0.15 + (lod ? 0 : r() * 0.5)) / rows,
      y = [0.5, 0.1, -0.7][lod] + t ** 0.86 * (H - 1.4),
      n = lod === 2 ? 3 : lod ? (t > 0.75 ? 4 : 5) : t > 0.8 ? 4 : 5,
      turn = k * 1.1 + r();
    for (let j = 0; j < n; j++) {
      const a = turn + ((j + (r() - 0.5) * 0.45) / n) * TAU,
        L = Math.max(0.35, reach(y, a) * (0.8 + r() * 0.36)),
        out = on(a, 1),
        side = on(a + Math.PI / 2, 1),
        light = add(mul(out, 0.8), [0, 0.6, 0]),
        droop = 0.12 + (1 - t) * 0.3 + r() * 0.12;
      if (lod === 2) {
        // a long bough hanging from high up, turned to be seen from the side
        const high = Math.min(H - 0.3, y + 5.4);
        put(axis(high), add(mul(out, L), [0, y - high, 0]), Math.hypot(L, high - y) * 1.08, 0.7 + L * 1.15, out, SPRUCE, light);
        continue;
      }
      if (lod) {
        const p = axis(y + L * 0.7 + 0.9);
        put(p, add(mul(out, L), [0, -L * (0.7 + droop * 0.6) - 0.7, 0]), L * 1.35 + 0.55, 0.55 + L * 0.95, add(out, [0, 0.5, 0]), SPRUCE, light);
        continue;
      }
      // out and down, then up at the tip
      const p = axis(y + L * 0.16),
        knee = add(axis(y), on(a, L * 0.58, -L * droop)),
        w = 0.5 + L * 0.42;
      put(add(p, on(a, 0.05)), add(knee, mul(p, -1)), L * 0.8, w, add([0, 1, 0], mul(side, (r() - 0.5) * 1.4)), mul(SPRUCE, 0.72), light);
      put(
        add(knee, on(a, -L * 0.22, L * 0.06)),
        add(out, [0, 0.1 - droop * 0.5, 0]),
        L * 0.66,
        w * 1.05,
        add([0, 1, 0], mul(side, (r() - 0.5) * 1.6)),
        SPRUCE,
        light,
      );
      if (L < 0.8) continue;
      // sprays that hang down from it, and one to each side
      for (const [s, long] of [
        [0.42, 0.5],
        [0.8, 0.42],
      ]) {
        const q = add(axis(y), on(a, L * s, -L * droop * (s < 0.6 ? 0.7 : 1) + 0.08));
        put(q, add(mul(out, 0.45), [0, -1, 0]), long + L * 0.16, w * 0.85, add(out, mul(side, (r() - 0.5) * 2.4)), mul(SPRUCE, 0.85), light);
      }
      if (L > 1.3) {
        const e = j % 2 ? 1 : -1;
        put(knee, add(add(mul(out, 0.7), mul(side, 0.8 * e)), [0, -0.12, 0]), L * 0.42, w * 0.7, [0, 1, 0], mul(SPRUCE, 1.08), light);
      }
    }
  }
  // the leader
  for (let k = 0; k < [3, 2, 1][lod]; k++) {
    const long = [1.5, 2.2, 4.6][lod];
    put(axis(H - long * 0.97), [0, 1, 0], long, [0.62, 0.95, 1.9][lod], on(k * 1.9 + seed, 1), SPRUCE, on(k * 1.9, 0.5, 1));
  }
  return m;
}

const GREEN = [0.048, 0.064, 0.028];
/** An evergreen bush: juniper, thuja, a young conifer. 2 m high, 1.6 m wide */
export function green(seed, lod) {
  const r = rng(seed * 401 + 7),
    m = new Mesh(),
    n = [46, 14, 6][lod];
  for (let k = 0; k < n; k++) {
    const t = k / n,
      a = k * 2.4 + r() * 0.7,
      out = on(a, 1),
      y = t * 1.25,
      R = 0.5 * Math.sqrt(1 - t * 0.85) * (0.8 + r() * 0.4),
      s = [0.72, 1.05, 1.35][lod] * (0.85 + r() * 0.3);
    card(
      m,
      SPRUCES,
      add(on(a, R * [0.55, 0.3, 0.1][lod]), [0, y * [1, 0.8, 0.45][lod] - 0.05, 0]),
      norm(add(mul(out, (0.75 - t * 0.45) * (lod === 2 ? 0.55 : 1)), [0, 0.8 + r() * 0.3, 0])),
      s,
      s * 0.85,
      add(out, mul(wild(r), 1.2)),
      shade(GREEN, r),
      add(out, [0, 0.8, 0]),
    );
  }
  return m;
}
