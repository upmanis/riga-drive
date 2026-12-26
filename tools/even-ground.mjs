// Takes the ripple out of the heights beside the streets and on the lawns.
// The scan knows a height to a few centimetres. tools/fetch-terrain.mjs evens out the roads, but not what lies beside them, and a kerb runs between a cell of the road and one beside it:
// it rose and fell by three centimetres from metre to metre, which the eye reads as a crooked line. Here the first metre and a half beside a road carries on the slope of the road.
// Lawns get a smooth surface too: hills keep their shape, but not the folds that the light of the morning drew on them.
// tools/fetch-terrain.mjs calls this last. `node tools/even-ground.mjs` does the same to data/terrain.bin as it is, without the scan.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { CAR, isBuilding, mergeOsm, readOsm } from './osm.mjs';
import { inPoly } from './geom.mjs';
import { PLACE as PL } from './places.mjs';
import { roadW } from './roads-width.mjs';

const FAR = 7 /* metres beside a road that may change */,
  MOST = 0.4; /* a lawn moves no further than this */
const ss = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** T: the ground; low: what lies under and beside road bridges, NONE elsewhere. Both are grids of W x D metres from X, Z, and are changed. osm: see readOsm. two: keys of bridges with a level below. Returns how much changed. */
export function evenGround({ T, low, NONE, X, Z, W, D, osm: { areas, roads, Wy, pts }, two }) {
  const n = W * D,
    was = Float64Array.from(T);
  /** calls f(cell, distance) for the cells within r of a line */
  const beside = (l, r, f) => {
    for (let i = 0; i + 1 < l.length; i++) {
      const [p, q] = [l[i], l[i + 1]],
        dx = q[0] - p[0],
        dz = q[1] - p[1],
        L = dx * dx + dz * dz || 1;
      for (let z = Math.max(0, Math.ceil(Math.min(p[1], q[1]) - Z - r)); z <= Math.min(D - 1, Math.max(p[1], q[1]) - Z + r); z++)
        for (let x = Math.max(0, Math.ceil(Math.min(p[0], q[0]) - X - r)); x <= Math.min(W - 1, Math.max(p[0], q[0]) - X + r); x++) {
          const t = Math.min(1, Math.max(0, ((x + X - p[0]) * dx + (z + Z - p[1]) * dz) / L)),
            d = Math.hypot(x + X - p[0] - dx * t, z + Z - p[1] - dz * t);
          if (d <= r) f(z * W + x, d);
        }
    }
  };
  function inside(rings, f) {
    let lo = 1e9,
      hi = -1e9;
    for (const p of rings[0]) {
      lo = Math.min(lo, p[1]);
      hi = Math.max(hi, p[1]);
    }
    for (let y = Math.max(0, Math.ceil(lo - Z)); y <= Math.min(D - 1, hi - Z); y++) {
      const z = y + Z,
        xs = [];
      for (const r of rings)
        for (let i = 0, j = r.length - 1; i < r.length; j = i++)
          if (r[i][1] > z !== r[j][1] > z) xs.push(((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0] - X);
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(W - 1, xs[k + 1]); x++) f(y * W + x);
    }
  }
  const closed = r => [...r, r[0]];

  // ---------- ways onto bridges ----------
  // The outline of a bridge on the map misses a corner of the path here and there, and the scan then fell through to what lies below: a dip that is shorter than NARROW is filled up to its two sides.
  const NARROW = 8,
    step = 0.5,
    high = (x, z) => T[Math.min(D - 1, Math.max(0, Math.round(z - Z))) * W + Math.min(W - 1, Math.max(0, Math.round(x - X)))],
    decks = areas.filter(a => two.has(a.key)),
    walkable = roads.filter(w => !w.tags.tunnel && !w.tags.indoor && !/steps|proposed|construction/.test(w.tags.highway));
  let filled = 0;
  for (const w of walkable) {
    if (!w.tags.bridge || w.tags.bridge === 'no') continue;
    const l = pts(w);
    if (l.length < 2) continue;
    /** the piece of the map that carries on where the line ends */ const onward = (p, q, node) => {
      const L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1,
        turn = b => ((b[0] - p[0]) * (p[0] - q[0]) + (b[1] - p[1]) * (p[1] - q[1])) / L / (Math.hypot(b[0] - p[0], b[1] - p[1]) || 1);
      const next = walkable
        .filter(o => o !== w)
        .flatMap(o => (o.nodes[0] === node ? [pts(o)] : o.nodes.at(-1) === node ? [pts(o).toReversed()] : []))
        .filter(o => o.length > 1 && turn(o[1]) > 0.5)
        .sort((a, b) => turn(b[1]) - turn(a[1]))[0];
      return next ? next.slice(1) : [];
    };
    const line = [...onward(l[0], l[1], w.nodes[0]).toReversed(), ...l, ...onward(l.at(-1), l.at(-2), w.nodes.at(-1))],
      P = [];
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s < L; s += step) P.push([a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L]);
    }
    const h = P.map(p => high(...p)),
      n = NARROW / step,
      half = (CAR.has(w.tags.highway) ? roadW(w.tags) : +w.tags.width || (w.tags.highway === 'pedestrian' ? 5 : 2.6)) / 2 + 0.7;
    P.forEach((p, i) => {
      let up = -1e9;
      // the best of all level lines across the dip
      for (let k = Math.max(0, i - n); k <= i; k++) {
        const e = Math.min(P.length - 1, k + n);
        for (let m = i; m <= e; m++) if (m > k) up = Math.max(up, Math.min(h[k], h[m]));
      }
      const r = Math.ceil(half),
        end = [l[0], l.at(-1)].find(e => Math.hypot(e[0] - p[0], e[1] - p[1]) < 9);
      // Just beside the outline only the lower level is drawn. A way that comes off the bridge there needs solid ground.
      if (end && Math.abs(h[i] - high(...end)) < 0.7)
        for (let b = -r; b <= r; b++)
          for (let a = -r; a <= r; a++) {
            const x = Math.round(p[0] - X) + a,
              z = Math.round(p[1] - Z) + b,
              q = z * W + x;
            if (x < 0 || z < 0 || x >= W || z >= D || low[q] === NONE || T[q] - low[q] < 0.35 || Math.abs(T[q] - h[i]) > 0.5) continue;
            if (Math.hypot(x + X - p[0], z + Z - p[1]) > half || decks.some(d => inPoly(d.rings[0], x + X, z + Z))) continue;
            low[q] = T[q];
            filled++;
          }
      if (up - h[i] < 0.35) return;
      for (let b = -r; b <= r; b++)
        for (let a = -r; a <= r; a++) {
          const x = Math.round(p[0] - X) + a,
            z = Math.round(p[1] - Z) + b,
            q = z * W + x;
          if (x < 0 || z < 0 || x >= W || z >= D || Math.hypot(x + X - p[0], z + Z - p[1]) > half || up - T[q] < 0.35) continue;
          if (low[q] === NONE) low[q] = T[q];
          T[q] = up;
          was[q] = up;
          filled++;
        }
    });
  }

  // ---------- what is where ----------
  const deck = new Uint8Array(n) /* the ground of the map is a bridge here */,
    keep = new Float32Array(n).fill(1) /* how freely a lawn may move: nought at walls, houses, stairs and water */,
    wet = new Uint8Array(n),
    off = new Float32Array(n).fill(99); /* metres beside the nearest road, less than nought on it */
  for (let q = 0; q < n; q++) if (low[q] !== NONE && T[q] - low[q] > 0.3) deck[q] = 1;
  const guard = (l, r) =>
    beside(l, r + 2, (q, d) => {
      keep[q] = Math.min(keep[q], ss(r, r + 2, d));
    });
  for (const a of areas) {
    if (a.tags.natural === 'water') {
      inside(a.rings, q => {
        if (!deck[q]) wet[q] = 1;
      });
      for (const r of a.rings) guard(closed(r), 0.8);
    } else if (isBuilding(a) && a.tags.building !== 'roof') {
      inside(a.rings, q => (keep[q] = 0));
      guard(closed(a.rings[0]), 0.7);
    } else if (two.has(a.key)) guard(closed(a.rings[0]), 4);
  }
  for (const w of Wy.values()) if (/wall/.test(w.tags.barrier || '') || w.tags.highway === 'steps') guard(pts(w), 2);
  for (const w of roads) {
    const t = w.tags;
    if (!CAR.has(t.highway) || t.tunnel) continue;
    const h = roadW(t) / 2,
      up = !!t.bridge && t.bridge !== 'no';
    beside(pts(w), h + FAR + 1, (q, d) => {
      if (deck[q] && !up) return;
      off[q] = Math.min(off[q], d - h);
    });
  }

  /** The height at q of the plane that fits its surroundings best. good(k): does cell k count? */
  function plane(q, from, r, sd, good, ref) {
    const x = q % W,
      z = (q - x) / W;
    let s = 0,
      sx = 0,
      sz = 0,
      sxx = 0,
      sxz = 0,
      szz = 0,
      sh = 0,
      sxh = 0,
      szh = 0;
    for (let b = -r; b <= r; b++)
      for (let a = -r; a <= r; a++) {
        const k = q + b * W + a,
          d = a * a + b * b;
        if (d > r * r || x + a < 0 || x + a >= W || z + b < 0 || z + b >= D || !good(k)) continue;
        const h = from[k] - ref;
        if (Math.abs(h) > 0.35 + 0.22 * Math.sqrt(d)) continue; // another level
        const w = Math.exp(-d / (2 * sd * sd));
        s += w;
        sx += w * a;
        sz += w * b;
        sxx += w * a * a;
        sxz += w * a * b;
        szz += w * b * b;
        sh += w * h;
        sxh += w * a * h;
        szh += w * b * h;
      }
    if (s < 1.5) return undefined;
    sxx += 0.02 * s; // where only a narrow strip is known, its slope sideways is a guess: rather flat
    szz += 0.02 * s;
    const A = sxx - (sx * sx) / s,
      B = sxz - (sx * sz) / s,
      C = szz - (sz * sz) / s,
      P = sxh - (sx * sh) / s,
      Q = szh - (sz * sh) / s,
      det = A * C - B * B;
    if (det < 1e-9) return ref + sh / s;
    const gx = (P * C - Q * B) / det,
      gz = (Q * A - P * B) / det;
    return ref + (sh - gx * sx - gz * sz) / s;
  }

  // ---------- lawns, squares and paths ----------
  const free = q => !wet[q] && !deck[q],
    first = Float64Array.from(T);
  for (let q = 0; q < n; q++) {
    if (!free(q) || keep[q] <= 0) continue;
    const h = plane(q, was, 6, 2.6, free, was[q]);
    if (h === undefined) continue;
    const d = h - was[q];
    first[q] = was[q] + (Math.sign(d) * Math.min(Math.abs(d), MOST)) * keep[q];
  }

  // ---------- roads, and what lies beside them ----------
  let roadsChanged = 0;
  const on = q => off[q] < -0.2;
  for (let q = 0; q < n; q++) T[q] = first[q];
  for (let q = 0; q < n; q++) {
    if (off[q] >= FAR || wet[q]) continue;
    let ref = was[q];
    if (!on(q)) {
      // the nearest cell of the road on this level
      const x = q % W;
      let best = 1e9;
      for (let b = -8; b <= 8; b++)
        for (let a = -8; a <= 8; a++) {
          const k = q + b * W + a;
          if (k < 0 || k >= n || x + a < 0 || x + a >= W || !on(k) || deck[k] !== deck[q]) continue;
          const d = a * a + b * b;
          if (d < best && Math.abs(was[k] - was[q]) < 1.2) {
            best = d;
            ref = was[k];
          }
        }
      if (best > 1e8) continue;
    }
    const h = plane(q, was, 8, 3.2, k => on(k) && deck[k] === deck[q], ref);
    if (h === undefined) continue;
    const d = Math.abs(h - first[q]),
      t = off[q] < 0.8 ? ss(1.2, 0.7, d) : ss(FAR, 1.5, off[q]) * ss(0.6, 0.3, d);
    T[q] = first[q] + (h - first[q]) * t;
    if (Math.abs(T[q] - was[q]) > 0.01) roadsChanged++;
  }

  // ---------- the level below ----------
  let count = 0;
  for (let q = 0; q < n; q++) {
    if (Math.abs(T[q] - was[q]) > 0.01) count++;
    if (low[q] === NONE) continue;
    low[q] = Math.abs(was[q] - low[q]) < 0.02 ? T[q] : Math.min(low[q], T[q]);
  }
  return { count, roadsChanged, filled };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const at = new URL('../data/terrain.json', import.meta.url),
    bin = new URL('../data/terrain.bin', import.meta.url),
    H = JSON.parse(readFileSync(at)),
    raw = inflateRawSync(readFileSync(bin)),
    { x: X, z: Z, w: W, h: D } = H.near,
    n = W * D,
    NONE = -32768;
  if (H.even) throw new Error('The ground is even already');
  const read = from => {
      const d = new Int16Array(raw.buffer.slice(raw.byteOffset + from, raw.byteOffset + from + n * 2)),
        o = new Int16Array(n);
      for (let j = 0, k = 0; j < D; j++)
        for (let i = 0; i < W; i++, k++) o[k] = d[k] + (i && j ? o[k - 1] + o[k - W] - o[k - W - 1] : i ? o[k - 1] : j ? o[k - W] : 0);
      return o;
    },
    write = o => {
      const d = new Int16Array(n);
      for (let j = 0, k = 0; j < D; j++)
        for (let i = 0; i < W; i++, k++) d[k] = o[k] - (i && j ? o[k - 1] + o[k - W] - o[k - W - 1] : i ? o[k - 1] : j ? o[k - W] : 0);
      return Buffer.from(d.buffer);
    },
    far = H.far.w * H.far.h * 2,
    metres = o => Float64Array.from(o, v => (v === NONE ? NONE : v / H.unit)),
    whole = o => Int16Array.from(o, v => (v === NONE ? NONE : Math.max(-32767, Math.round(v * H.unit)))),
    T = metres(read(0)),
    low = metres(read(n * 2 + far)),
    osm = readOsm(mergeOsm(JSON.parse(readFileSync(new URL('../data/' + PL.osm, import.meta.url))).elements)),
    spans = Object.values(JSON.parse(readFileSync(new URL('../data/bridges.json', import.meta.url))));
  console.log(evenGround({ T, low, NONE, X, Z, W, D, osm, two: new Set(spans.filter(b => !b.rail).flatMap(b => b.areas)) }));
  const out = deflateRawSync(Buffer.concat([write(whole(T)), raw.subarray(n * 2, n * 2 + far), write(whole(low)), raw.subarray(n * 4 + far)]), { level: 9 });
  writeFileSync(bin, out);
  writeFileSync(at, JSON.stringify({ ...H, even: true }, null, 1) + '\n');
  console.log('file', (out.length / 1e6).toFixed(2), 'MB');
}
