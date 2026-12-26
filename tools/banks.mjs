// The shape of the ground where it meets open water.
// The scan measures the banks between bushes and boats and does not see the bed at all, so on a grid of one metre the waterline came out as a row of steps with bare pits behind them.
// Here every bank becomes one of two things: an even slope that meets the water exactly at the outline of the map, or, where a street, a path or a house stands too close
// for that, or where the scan saw a quay, level ground up to the edge, in front of which tools/streets/shore.mjs builds a wall.
// tools/fetch-terrain.mjs calls this last. `node tools/banks.mjs` does the same to data/terrain.bin as it is, without the scan.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { CAR, isBuilding, mergeOsm, readOsm } from './osm.mjs';
import { PLACE as PL } from './places.mjs';
import { roadW } from './roads-width.mjs';

const REACH = 14 /* metres of land beside the water that may change */,
  STEEP = 0.6 /* the steepest slope of grass, metres up per metre */,
  LIP = 0.1 /* how high the land begins above the water */,
  QUAY = 1.2 /* a river bank that is this high within two metres is a quay */,
  FINE = 2; /* cells per metre of the masks */
const ss = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** T: the ground; low: what lies under and beside road bridges, NONE elsewhere. Both are grids of W x D metres from X, Z, and are changed. osm: see readOsm. level: height of each water by its key. two: keys of bridges with a level below. Returns how much changed. */
export function shapeBanks({ T, low, NONE, X, Z, W, D, osm: { areas, roads, pts }, level, two }) {
  const FW = W * FINE,
    FD = D * FINE,
    mask = () => new Uint8Array(FW * FD),
    gx = x => (x - X + 0.5) * FINE,
    gz = z => (z - Z + 0.5) * FINE;
  function fill(m, rings, v = 1) {
    let lo = 1e9,
      hi = -1e9;
    for (const p of rings[0]) {
      lo = Math.min(lo, p[1]);
      hi = Math.max(hi, p[1]);
    }
    for (let y = Math.max(0, Math.ceil(gz(lo) - 0.5)); y <= Math.min(FD - 1, gz(hi)); y++) {
      const z = y + 0.5,
        xs = [];
      for (const r of rings)
        for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
          const a = gz(r[i][1]),
            b = gz(r[j][1]);
          if (a > z !== b > z) xs.push(gx(r[i][0]) + ((gx(r[j][0]) - gx(r[i][0])) * (z - a)) / (b - a));
        }
      xs.sort((a, b) => a - b);
      const at = v => Math.max(0, Math.min(FW, Math.round(v)));
      for (let k = 0; k + 1 < xs.length; k += 2) m.fill(v, y * FW + at(xs[k]), y * FW + at(xs[k + 1]));
    }
  }
  const stroke = (m, l, w) => {
    for (let i = 0; i + 1 < l.length; i++) {
      const [p, q] = [l[i], l[i + 1]],
        d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        a = ((-(q[1] - p[1]) / d) * w) / 2,
        b = (((q[0] - p[0]) / d) * w) / 2;
      fill(m, [
        [
          [p[0] + a, p[1] + b],
          [q[0] + a, q[1] + b],
          [q[0] - a, q[1] - b],
          [p[0] - a, p[1] - b],
        ],
      ]);
    }
  };

  // ---------- open water, and what must stay as it is ----------
  const wet = mask() /* which water, 1 + its number */,
    hard = mask() /* streets, paths, houses, bridges that lie on the ground */,
    waters = areas.filter(a => a.tags.natural === 'water' && level[a.key] !== undefined);
  if (waters.length > 254) throw new Error('too many waters for one byte');
  waters.forEach((a, k) => fill(wet, a.rings, k + 1));
  for (const a of areas) {
    const t = a.tags;
    if (isBuilding(a) && t.building !== 'roof') fill(hard, a.rings);
    else if (t.man_made === 'bridge' && !two.has(a.key)) fill(hard, a.rings);
    else if (t.highway === 'pedestrian' || t.highway === 'footway' || t['area:highway']) fill(hard, a.rings);
  }
  const deck = mask();
  for (const a of areas) if (two.has(a.key)) fill(deck, a.rings);
  for (const w of roads) {
    const t = w.tags,
      l = pts(w);
    if (l.length < 2 || t.tunnel || (t.surface === 'wood' && !t.bridge)) continue; // boards along the water lie on the slope
    const car = CAR.has(t.highway),
      wide = car ? roadW(t) + (t.bridge ? 6 : 1) : (+t.width || (t.highway === 'pedestrian' ? 5 : 2.6)) + (t.bridge ? 1 : 0.4);
    if (!t.bridge || !l.every(p => deck[Math.floor(gz(p[1])) * FW + Math.floor(gx(p[0]))])) stroke(hard, l, wide);
  }
  /** is there open water in this fine cell */ const open = q => wet[q] && !(hard[q] && !deck[q]);

  // ---------- distance to the edge of the water, and which water it is ----------
  const S = new Float32Array(W * D).fill(-99) /* metres inside the water */,
    of = new Uint8Array(W * D),
    edge = [];
  for (let j = 1; j < FD - 1; j++)
    for (let i = 1; i < FW - 1; i++) {
      const q = j * FW + i;
      if (!open(q)) continue;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (!open(q + b * FW + a)) edge.push([(i + 0.5 + a / 2) / FINE - 0.5, (j + 0.5 + b / 2) / FINE - 0.5, wet[q]]);
    }
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) if (open((j * FINE + 1) * FW + i * FINE + 1)) S[j * W + i] = 99;
  const best = new Float32Array(W * D).fill(REACH);
  /** is this cell on a deck, with another level below? */ const above = q => low[q] !== NONE && T[q] - low[q] > 0.3;
  // The street or square that meets a deck is as high as the deck. It is no bank, however close the water below is, and stays as it is; the lawn beside it is one.
  const way = (i, j) => {
    const q = (j * FINE + 1) * FW + i * FINE + 1;
    return hard[q] || deck[q];
  },
    /** not at its very edge: there the ground may drop behind the face of the abutment, but not in front of it */ within = (i, j) => way(i, j) && way(i - 1, j) && way(i + 1, j) && way(i, j - 1) && way(i, j + 1);
  const held = new Uint8Array(W * D);
  for (let j = 5; j < D - 5; j++)
    for (let i = 5; i < W - 5; i++) {
      const q = j * W + i;
      if (!above(q)) continue;
      for (let b = -5; b <= 5; b++)
        for (let a = -5; a <= 5; a++) {
          const k = q + b * W + a;
          if (a * a + b * b < 30 && !above(k) && Math.abs(T[k] - T[q]) < 0.7 && within(i + a, j + b)) held[k] = 1;
        }
    }
  for (const [x, z, k] of edge) {
    // the edge of the water under a deck shapes only what lies under it too
    const under = above(Math.round(z) * W + Math.round(x));
    for (let j = Math.max(0, Math.ceil(z - REACH)); j <= Math.min(D - 1, z + REACH); j++)
      for (let i = Math.max(0, Math.ceil(x - REACH)); i <= Math.min(W - 1, x + REACH); i++) {
        const d = Math.hypot(i - x, j - z),
          q = j * W + i;
        if (d < best[q] && (!under || above(q))) {
          best[q] = d;
          of[q] = k;
        }
      }
  }
  for (let q = 0; q < S.length; q++) if (S[q] > 0 && !of[q]) of[q] = wet[(Math.floor(q / W) * FINE + 1) * FW + (q % W) * FINE + 1];
  for (let q = 0; q < S.length; q++) if (best[q] < REACH) S[q] = S[q] > 0 ? best[q] : -best[q];
  const levels = waters.map(a => level[a.key]),
    river = waters.map(a => a.tags.water === 'river'),
    Y = q => levels[of[q] - 1],
    stays = q => hard[(Math.floor(q / W) * FINE + 1) * FW + (q % W) * FINE + 1] && !deck[(Math.floor(q / W) * FINE + 1) * FW + (q % W) * FINE + 1];

  // ---------- the ground itself, without the decks that have a level below ----------
  const G = Float32Array.from(T, (v, q) => (low[q] !== NONE ? low[q] : v)),
    was = G.slice(),
    land = q => S[q] <= 0;
  /** the bank without the bumps of the scan */ const calm = q => {
    let s = 0,
      n = 0;
    for (let b = -4; b <= 4; b++)
      for (let a = -4; a <= 4; a++) {
        const k = q + b * W + a;
        if (k < 0 || k >= G.length || !land(k)) continue;
        const w = Math.exp(-(a * a + b * b) / 7);
        s += was[k] * w;
        n += w;
      }
    return n ? s / n : was[q];
  };
  const list = [];
  for (let j = 6; j < D - 6; j++) for (let i = 6; i < W - 6; i++) if (of[j * W + i] && S[j * W + i] > -REACH) list.push(j * W + i);

  // where no slope fits: level ground up to a wall
  const wall = new Float32Array(W * D),
    seeds = [];
  for (const q of list) {
    const s = -S[q];
    if (s < 0) continue;
    const up = was[q] - Y(q);
    if (stays(q) ? s < 7 && up > LIP + 0.45 + STEEP * s : river[of[q] - 1] && s < 2 && up > QUAY) seeds.push(q);
  }
  for (const q of seeds) {
    const x = q % W,
      z = (q - x) / W;
    for (let b = -6; b <= 6; b++)
      for (let a = -6; a <= 6; a++) {
        const k = (z + b) * W + x + a;
        if (k >= 0 && k < wall.length) wall[k] = Math.max(wall[k], ss(6, 2.5, Math.hypot(a, b)));
      }
  }
  for (const q of list) {
    if (!land(q) || stays(q) || held[q]) continue;
    const s = -S[q],
      y = Y(q),
      even = was[q] + (calm(q) - was[q]) * ss(11, 5, s),
      cap = y + LIP + STEEP * s,
      floor = s < 1.5 ? y + LIP + 0.05 * s : y + LIP + 0.075 - STEEP * (s - 1.5),
      /* the slope runs out softly at its top */ over = even - cap,
      slope = over > 0.6 ? cap : over > -0.6 ? even - (over + 0.6) ** 2 / 2.4 : even,
      h = slope + (even - slope) * wall[q];
    G[q] = Math.max(floor, h);
  }
  // behind a wall the ground goes on level for two metres over the water, where nobody sees it: so it is as high as its edge right up to the wall
  const shore = G.slice();
  for (const q of list) {
    if (land(q) || held[q]) continue;
    const d = S[q],
      y = Y(q),
      bed = y - 0.42 * Math.min(d, 1) - 0.68 * Math.min(1, Math.max(0, d - 1) / 3);
    let s = 0,
      n = 0,
      stone = 0;
    if (d < 2.6)
      for (let b = -4; b <= 4; b++)
        for (let a = -4; a <= 4; a++) {
          const k = q + b * W + a;
          if (!land(k)) continue;
          const w = 1 / (a * a + b * b) ** 2;
          s += shore[k] * w;
          stone += wall[k] * w;
          n += w;
        }
    G[q] = n && stone / n > 0.4 && s / n > y + 0.45 ? s / n : bed;
  }

  let count = 0;
  for (const q of list) {
    if (held[q]) continue;
    if (Math.abs(G[q] - was[q]) > 0.02) count++;
    if (low[q] !== NONE) {
      if (Math.abs(T[q] - was[q]) < 0.3) T[q] = G[q];
      low[q] = Math.min(G[q], Math.max(T[q], was[q]));
    } else T[q] = G[q];
  }
  return { count, walls: seeds.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const at = new URL('../data/terrain.json', import.meta.url),
    bin = new URL('../data/terrain.bin', import.meta.url),
    H = JSON.parse(readFileSync(at)),
    raw = inflateRawSync(readFileSync(bin)),
    { x: X, z: Z, w: W, h: D } = H.near,
    n = W * D,
    NONE = -32768;
  if (H.banks) throw new Error('The banks have their shape already');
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
    low = metres(read(n * 2 + far));
  const osm = readOsm(mergeOsm(JSON.parse(readFileSync(new URL('../data/' + PL.osm, import.meta.url))).elements)),
    spans = Object.values(JSON.parse(readFileSync(new URL('../data/bridges.json', import.meta.url))));
  const two = new Set(spans.filter(b => !b.rail).flatMap(b => b.areas));
  console.log(shapeBanks({ T, low, NONE, X, Z, W, D, osm, level: H.water, two }));
  const out = deflateRawSync(Buffer.concat([write(whole(T)), raw.subarray(n * 2, n * 2 + far), write(whole(low)), raw.subarray(n * 4 + far)]), { level: 9 });
  if (process.argv[2]) writeFileSync(process.argv[2], Buffer.from(whole(T).buffer));
  else {
    writeFileSync(bin, out);
    writeFileSync(at, JSON.stringify({ ...H, banks: true }, null, 1) + '\n');
  }
  console.log('file', (out.length / 1e6).toFixed(2), 'MB');
}
