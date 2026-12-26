// Retaining walls: where the map has one, the ground is flat up to the wall and goes on lower behind it.
// One height per metre cannot say that, it makes a ragged slope of every wall. So the heights on both sides are evened out here.
// From SPLIT metres on the squares under the wall get two heights, as at the edge of a bridge (T and low): tools/tile-ground.mjs cuts the ground there.
// tools/streets/retaining.mjs draws the walls. tools/fetch-terrain.mjs calls this last; `node tools/retaining.mjs` does the same to data/terrain.bin as it is.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { CAR, mergeOsm, readOsm } from './osm.mjs';
import { inPoly } from './geom.mjs';
import { PLACE as PL } from './places.mjs';
import { roadW } from './roads-width.mjs';

const LEAST = 0.5 /* a lower step needs no wall */,
  SPLIT = 1.8 /* whoever stands below must be more than UNDER (src/world.ts) lower than the top */,
  RAMP = 14 /* so far from a wall to the street that it holds up the ground is evened out */,
  AROUND = 130 /* only walls this close to a road bridge: they hold up its ramps */,
  BUMP = 7 /* metres: what is narrower is no pavement */,
  RAMPS = 45 /* so far from a bridge its ramp is looked at for them */,
  GAP = 17; /* so wide is a street that comes out between two walls */
const mix = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
/** the nearest point of the line a-b: [how far along, 0 to 1; metres away] */
function toLine(p, a, b) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return [t, Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1])];
}

/** The scan still holds the parapets beside the ramps of the bridges, as bumps in the pavement up to a metre high:
 *  whatever stands up there and is narrower than BUMP goes. Slopes and broad ground stay as they are. */
function level(T, { X, Z, W, D, low, NONE, decks, keep }) {
  const r = BUMP >> 1;
  let n = 0;
  for (const l of decks) {
    const size = Math.abs(l.reduce((s, p, i) => s + p[0] * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * p[1], 0)) / 2;
    if (size < 900) continue; // a footbridge has narrow banks, not ramps
    const xs = l.map(p => p[0]),
      zs = l.map(p => p[1]),
      x0 = Math.max(r, Math.floor(Math.min(...xs) - X - RAMPS)),
      x1 = Math.min(W - 1 - r, Math.ceil(Math.max(...xs) - X + RAMPS)),
      z0 = Math.max(r, Math.floor(Math.min(...zs) - Z - RAMPS)),
      z1 = Math.min(D - 1 - r, Math.ceil(Math.max(...zs) - Z + RAMPS)),
      w = x1 - x0 + 1,
      d = z1 - z0 + 1;
    if (w < 1 || d < 1) continue; // on another sheet of heights
    /** the least or the most of the BUMP values around each, along one line of the box and then across */
    const over = (from, pick) => {
      const line = (a, step, stop, k, at) => {
        let v = a[k];
        for (let q = Math.max(0, at - r); q <= Math.min(stop - 1, at + r); q++) v = pick(v, a[k + (q - at) * step]);
        return v;
      };
      const across = from.map((_, k) => line(from, 1, w, k, k % w));
      return across.map((_, k) => line(across, w, d, k, Math.floor(k / w)));
    };
    const ground = new Float64Array(w * d).map((_, k) => T[(z0 + Math.floor(k / w)) * W + x0 + (k % w)]),
      open = over(over(ground, Math.min), Math.max);
    ground.forEach((h, k) => {
      const x = x0 + (k % w),
        z = z0 + Math.floor(k / w),
        p = [x + X, z + Z];
      if (keep?.has(z * W + x) || low[z * W + x] !== NONE) return; // the edge of a deck stays as it is
      if (h - open[k] < 0.2 || h < 0.6 || inPoly(l, p[0], p[1])) return;
      if (!l.some((a, i) => toLine(p, a, l[(i + 1) % l.length])[1] < RAMPS)) return;
      T[z * W + x] = open[k];
      n++;
    });
  }
  return n;
}

/** T: the ground; low: what lies under and beside road bridges, NONE elsewhere. Both are grids of W x D metres from X, Z, and are changed.
 *  osm: see readOsm. two: keys of bridges with a level below.
 *  Returns the walls: [{ p, hi, lo, split, gate }]. p: points; seen from the first to the last the low side is on the right.
 *  hi and lo: height of the ground on both sides.
 *  split: is the ground cut from this point to the next. gate: width of a street that goes into the wall. */
export function retain({ T, low, NONE, X, Z, W, D, osm: { areas, roads, Wy, pts }, two }) {
  const cell = (x, z) => Math.min(D - 1, Math.max(0, Math.round(z - Z))) * W + Math.min(W - 1, Math.max(0, Math.round(x - X))),
    area = l => Math.abs(l.reduce((s, p, i) => s + p[0] * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * p[1], 0)) / 2,
    /* a footbridge in a park has banks, not ramps: the walls of Bastejkalns stay a planted hill */ decks = areas.filter(a => two.has(a.key)).map(a => a.rings[0]).filter(l => area(l) >= 900),
    bumps = level(T, { X, Z, W, D, low, NONE, decks }),
    was = Float64Array.from(T),
    nearDeck = (p, r) => decks.some(l => l.some((a, i) => toLine(p, a, l[(i + 1) % l.length])[1] < r)),
    ways = [...Wy.values()]
      .filter(w => w.tags.barrier === 'retaining_wall')
      .map(w => pts(w))
      .filter(l => l.length > 1 && dist(l[0], l.at(-1)) > 1 && l.some(p => nearDeck(p, AROUND)))
      .map(l => ({ l, gate: 0 })),
    streets = roads
      .filter(w => CAR.has(w.tags.highway) && w.tags.highway !== 'service')
      .map(w => ({ l: pts(w), r: roadW(w.tags) / 2, tunnel: !!w.tags.tunnel }))
      .filter(s => ways.some(({ l }) => s.l.some((a, i) => i && toLine(l[0], s.l[i - 1], a)[1] < 60)));

  const steps = roads.filter(w => w.tags.highway === 'steps').map(w => pts(w)),
    onSteps = p => steps.some(l => l.some((a, i) => i && toLine(p, l[i - 1], a)[1] < 2.5)),
    onDeck = p => decks.some(l => inPoly(l, p[0], p[1]));
  // Under and beside the bridges single points of the scan stick out of the banks: they take the height of what is around them.
  for (let k = 0; k < 2; k++) {
    const before = low.slice(),
      h = q => (before[q] === NONE ? T[q] : before[q]);
    for (let q = 2 * W + 2; q < before.length - 2 * W - 2; q++) {
      if (before[q] === NONE) continue;
      const l = [];
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) l.push(h(q + b * W + a));
      const mid = l.sort((a, b) => a - b)[12];
      if (Math.abs(before[q] - mid) > 1) low[q] = Math.min(mid, T[q]);
    }
  }
  // and holes in the ground above, at the very edge of a bridge, are filled
  for (let k = 0; k < 2; k++) {
    const before = Float64Array.from(T);
    for (let q = W + 1; q < T.length - W - 1; q++) {
      if (low[q] === NONE) continue;
      const l = [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1].map(d => before[q + d]).filter(h => h > before[q] + 1);
      if (l.length > 4) T[q] = l.sort((a, b) => a - b)[l.length >> 1];
    }
  }
  // a street that goes on in a tunnel between the end of one wall and the beginning of the next: the wall closes there
  for (const { l } of [...ways])
    for (const { l: m } of [...ways]) {
      const a = l.at(-1),
        b = m[0],
        L = dist(a, b);
      if (l === m || L > GAP || L < 3) continue;
      const road = streets.find(s => s.tunnel && [s.l[0], s.l.at(-1)].some(e => toLine(e, a, b)[1] < 4));
      if (road && !ways.some(w => w.gate && dist(w.l[0], a) < 0.1)) ways.push({ l: [a, b], gate: road.r * 2 });
    }
  /** the street closest to p on this side of the line a-b, not further than RAMP: [metres to its edge, its height] */
  const streetBy = (p, a, b) => {
    let best;
    for (const s of streets)
      for (let i = 1; !s.tunnel && i < s.l.length; i++) {
        const [t, d] = toLine(p, s.l[i - 1], s.l[i]);
        if (d - s.r > (best?.[0] ?? RAMP)) continue;
        const e = [mix(s.l[i - 1][0], s.l[i][0], t), mix(s.l[i - 1][1], s.l[i][1], t)];
        if ((b[1] - a[1]) * (e[0] - a[0]) - (b[0] - a[0]) * (e[1] - a[1]) > 0) best = [Math.max(0, d - s.r), was[cell(...e)]];
      }
    return best;
  };
  const onStreet = p => streets.some(s => !s.tunnel && s.l.some((a, i) => i && toLine(p, s.l[i - 1], a)[1] < s.r));

  const walls = [];
  for (const { l, gate } of ways) {
    const p = [l[0]];
    for (let i = 1; i < l.length; i++) {
      const n = Math.max(1, Math.round(dist(l[i - 1], l[i])));
      for (let k = 1; k <= n; k++) p.push([mix(l[i - 1][0], l[i][0], k / n), mix(l[i - 1][1], l[i][1], k / n)]);
    }
    /** Heights beside the wall, 1.5 to 3.5 metres from it; further where a street runs into it, as it climbs the slope there. to: 1 on the low side */
    const beside = (i, to, part, reach) => {
      const a = p[Math.max(0, i - 1)],
        b = p[Math.min(p.length - 1, i + 1)],
        L = dist(a, b) || 1,
        out = reach ?? (gate ? [5, 6, 7, 8, 9] : [1.5, 2, 2.5, 3, 3.5]),
        h = out.map(d => was[cell(p[i][0] - ((b[1] - a[1]) / L) * d * to, p[i][1] + ((b[0] - a[0]) / L) * d * to)]);
      return h.sort((u, v) => u - v)[part];
    };
    const even = h =>
        h.map((_, i) => {
          let s = 0,
            n = 0;
          for (let k = Math.max(0, i - 4); k <= Math.min(h.length - 1, i + 4); k++) {
            const w = 5 - Math.abs(k - i);
            s += h[k] * w;
            n += w;
          }
          return s / n;
        }),
      hi = even(
        p.map((q, i) => {
          const inner = beside(i, -1, 2, [4, 5, 6, 7, 8]) + 0.3 /* no higher than the pavement a few metres in, whatever stands at its edge */,
            h = Math.min(beside(i, -1, 3), inner),
            by = streetBy(q, p[Math.max(0, i - 1)], p[Math.min(p.length - 1, i + 1)]);
          return by && Math.abs(by[1] - h) < 2.5 ? Math.min(by[1] + 0.2, Math.max(by[1] - 0.3, h)) : h; // as high as the street that it holds up
        }),
      ),
      lo = even(p.map((_, i) => beside(i, 1, 1)));
    // pieces that hold something up, away from the water and the bridge itself
    const good = p.map((q, i) => hi[i] - lo[i] > LEAST && (lo[i] > 0.6 || nearDeck(q, 25)) && !onDeck(q));
    for (let from = 0; from < p.length; from++) {
      if (!good[from]) continue;
      let to = from;
      while (good[to + 1]) to++;
      if (to - from > 1) walls.push({ p: p.slice(from, to + 1), hi: hi.slice(from, to + 1), lo: lo.slice(from, to + 1), gate });
      from = to;
    }
  }
  const weight = w => w.hi.reduce((s, h, i) => s + h - w.lo[i], 0);
  walls.sort((a, b) => weight(b) - weight(a) || a.p[0][0] - b.p[0][0]);

  /** the nearest place on a wall: metres from it, more than nought on the high side, and the heights there */
  const at = (w, q) => {
    let best;
    for (let i = 1; i < w.p.length; i++) {
      const [a, b] = [w.p[i - 1], w.p[i]],
        [t, d] = toLine(q, a, b);
      if (best && d >= best.d) continue;
      best = { d, a, b, end: (i === 1 && t === 0) || (i === w.p.length - 1 && t === 1) };
      best.side = (b[1] - a[1]) * (q[0] - a[0]) - (b[0] - a[0]) * (q[1] - a[1]) > 0 ? 1 : -1;
      best.hi = mix(w.hi[i - 1], w.hi[i], t);
      best.lo = mix(w.lo[i - 1], w.lo[i], t);
    }
    return best;
  };
  const taken = new Map() /* cells that a wall needs as they are */,
    dist0 = new Map(); /* how close the nearest wall of a cell is */
  for (const w of walls) {
    // squares under the wall
    w.split = w.p.map(() => 0);
    for (let i = 0; i + 1 < w.p.length; i++) {
      if (Math.min(w.hi[i] - w.lo[i], w.hi[i + 1] - w.lo[i + 1]) < SPLIT) continue;
      const cells = new Set();
      for (let s = -0.1; s <= 1.1; s += 0.1) {
        const x = Math.floor(w.p[i][0] + (w.p[i + 1][0] - w.p[i][0]) * s - X),
          z = Math.floor(w.p[i][1] + (w.p[i + 1][1] - w.p[i][1]) * s - Z);
        for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) cells.add((z + b) * W + x + a);
      }
      if ([...cells].some(q => taken.has(q) && taken.get(q) !== w)) continue;
      w.split[i] = 1;
      for (const q of cells) taken.set(q, w);
    }
    const xs = w.p.map(p => p[0]),
      zs = w.p.map(p => p[1]);
    for (let z = Math.floor(Math.min(...zs) - Z - RAMP); z <= Math.max(...zs) - Z + RAMP; z++)
      for (let x = Math.floor(Math.min(...xs) - X - RAMP); x <= Math.max(...xs) - X + RAMP; x++) {
        const q = z * W + x,
          p = [x + X, z + Z],
          e = at(w, p),
          own = taken.get(q),
          deep = e.side > 0 ? RAMP : w.gate ? 8 : 5.5; /* so far the ground changes */
        if (e.d > deep || (own && own !== w) || (!own && dist0.get(q) < e.d) || onDeck(p)) continue;
        if (own === w) {
          T[q] = e.hi;
          low[q] = e.lo;
          continue;
        }
        if (e.end || (!w.gate && onStreet(p) && e.d > 1.2)) continue;
        dist0.set(q, e.d);
        if (e.d < 4 && low[q] !== NONE) low[q] = NONE; // left over from filling up to a bridge
        // the ground on the high side is even up to the street, or else flat for a metre, and on the low side it runs out evenly
        if (e.side > 0) {
          const by = streetBy(p, e.a, e.b),
            h = by && mix(e.hi, by[1], e.d / (e.d + by[0]));
          if (by && Math.abs(was[q] - h) < 3 && !onSteps(p)) T[q] = h;
          else if (was[q] < e.hi + 0.4) T[q] = mix(e.hi, was[q], (e.d - 1) / 2.5);
        } else T[q] = mix(e.lo, was[q], w.gate ? (e.d - 4) / 4 : (e.d - 1.5) / 4);
      }
  }
  // Where two walls meet, one can leave a ridge in the pavement of the other. It goes too, and the walls come down to the ground they hold.
  level(T, { X, Z, W, D, low, NONE, decks, keep: taken });
  for (const w of walls) {
    const top = w.p.map((p, i) => {
      const a = w.p[Math.max(0, i - 1)],
        b = w.p[Math.min(w.p.length - 1, i + 1)],
        L = dist(a, b) || 1,
        inside = [2, 3, 4].map(d => T[cell(p[0] + ((b[1] - a[1]) / L) * d, p[1] - ((b[0] - a[0]) / L) * d)]).sort((u, v) => u - v)[1];
      return Math.max(w.lo[i] + 0.1, Math.min(w.hi[i], inside + 0.12));
    });
    w.hi = top.map((h, i) => (top[Math.max(0, i - 1)] + h * 2 + top[Math.min(top.length - 1, i + 1)]) / 4);
  }
  for (const [q, w] of taken) T[q] = Math.min(T[q], at(w, [(q % W) + X, Math.floor(q / W) + Z]).hi);
  const short = v => Math.round(v * 100) / 100;
  return walls.map(({ p, hi, lo, split, gate }) => {
    const w = { p: p.map(q => q.map(short)), hi: hi.map(short), lo: lo.map(short), split };
    return gate ? { ...w, gate } : w;
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const at = new URL('../data/terrain.json', import.meta.url),
    bin = new URL('../data/terrain.bin', import.meta.url),
    H = JSON.parse(readFileSync(at)),
    raw = inflateRawSync(readFileSync(bin)),
    { x: X, z: Z, w: W, h: D } = H.near,
    n = W * D,
    NONE = -32768;
  if (H.walls) throw new Error('The ground at the walls is done already');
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
    spans = Object.values(JSON.parse(readFileSync(new URL('../data/bridges.json', import.meta.url)))),
    walls = retain({ T, low, NONE, X, Z, W, D, osm, two: new Set(spans.filter(b => !b.rail).flatMap(b => b.areas)) });
  for (const { p, hi, lo, split } of walls) {
    const high = Math.max(...hi.map((h, i) => h - lo[i])).toFixed(1);
    console.log(p[0].join(), p.at(-1).join(), 'high', high, 'cut', split.filter(Boolean).length + '/' + (p.length - 1));
  }
  const out = deflateRawSync(Buffer.concat([write(whole(T)), raw.subarray(n * 2, n * 2 + far), write(whole(low)), raw.subarray(n * 4 + far)]), { level: 9 });
  writeFileSync(bin, out);
  const list = walls.map(w => '  ' + JSON.stringify(w)).join(',\n'),
    text = JSON.stringify({ ...H, walls: 0 }, null, 1).replace('"walls": 0', '"walls": [\n' + list + '\n ]');
  writeFileSync(at, text + '\n');
  console.log('walls', walls.length, 'file', (out.length / 1e6).toFixed(2), 'MB');
}
