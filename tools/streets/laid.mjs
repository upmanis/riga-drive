// Which way the paving is laid: along the nearest street, and on a square one way from end to end. Read by src/scene/paving.wgsl, through the uv of the ground.
import { CAR } from '../osm.mjs';
import { area, inPoly } from '../geom.mjs';
import { roadW } from '../roads-width.mjs';
const STEP = Math.PI / 120; // directions are rounded to 1.5 degrees, so that pieces of one street agree

/** the direction of each piece of a line; pieces that hardly bend share one. Only the direction within half a turn counts, as paving looks the same both ways round */
function directions(l) {
  const out = [];
  let from = 0,
    sum = [0, 0];
  const close = to => {
    const half = Math.PI,
      a = (((Math.round(Math.atan2(sum[1], sum[0]) / STEP) * STEP) % half) + half) % half,
      u = [Math.cos(a), Math.sin(a)].map(v => Math.round(v * 256) / 256);
    for (let k = from; k < to; k++) out[k] = u;
  };
  for (let i = 0; i + 1 < l.length; i++) {
    const d = [l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]],
      L = Math.hypot(...d),
      S = Math.hypot(...sum);
    if (S > 0 && L > 0.5 && (d[0] * sum[0] + d[1] * sum[1]) / L / S < 0.997) {
      close(i);
      from = i;
      sum = [0, 0];
    }
    sum[0] += d[0];
    sum[1] += d[1];
  }
  close(l.length - 1);
  return out;
}

const turnOf = a => [Math.cos(a), Math.sin(a)].map(v => Math.round(v * 256) / 256);
/** Squares and wide footways: [{ ring, box, size, u, slabs }]. Their paving follows the houses around them: most of the outline runs along it or square to it, and its courses go the long way. */
function squares(areas, roads, pts) {
  const out = [];
  // a square that the map draws only as lines: the box around them, along the longest
  const named = new Map();
  for (const w of roads) if (w.tags.highway === 'pedestrian' && /laukums/.test(w.tags.name ?? '')) named.set(w.tags.name, [...(named.get(w.tags.name) ?? []), pts(w)]);
  for (const lines of named.values()) {
    const all = lines.flat();
    if (all.length < 8) continue;
    let most = 0,
      d = [1, 0];
    for (const l of lines)
      for (let i = 0; i + 1 < l.length; i++) {
        const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]);
        if (L > most) {
          most = L;
          d = [(l[i + 1][0] - l[i][0]) / L, (l[i + 1][1] - l[i][1]) / L];
        }
      }
    const s = all.map(p => p[0] * d[0] + p[1] * d[1]),
      t = all.map(p => p[1] * d[0] - p[0] * d[1]),
      [s0, s1, t0, t1] = [Math.min(...s) - 12, Math.max(...s) + 12, Math.min(...t) - 12, Math.max(...t) + 12],
      at = (a, b) => [d[0] * a - d[1] * b, d[1] * a + d[0] * b],
      ring = [at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)],
      xs = ring.map(p => p[0]),
      zs = ring.map(p => p[1]),
      a = Math.round(((Math.atan2(d[1], d[0]) + Math.PI) % Math.PI) / STEP) * STEP;
    out.push({ ring, size: (s1 - s0) * (t1 - t0), box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], u: turnOf(a), slabs: true });
  }
  for (const { tags: t, rings } of areas) {
    if (t.footway === 'crossing' || !(/pedestrian|footway/.test(t.highway || '') || /footway|pedestrian/.test(t['area:highway'] || ''))) continue;
    const ring = rings[0],
      size = Math.abs(area(ring));
    if (size < 150) continue;
    let c = 0,
      s = 0;
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length],
        L = Math.hypot(q[0] - p[0], q[1] - p[1]),
        a = Math.atan2(q[1] - p[1], q[0] - p[0]) * 4;
      c += Math.cos(a) * L;
      s += Math.sin(a) * L;
    });
    const wide = a => {
        const d = ring.map(p => p[0] * Math.cos(a) + p[1] * Math.sin(a));
        return Math.max(...d) - Math.min(...d);
      },
      quarter = Math.PI / 2,
      a = (((Math.round(Math.atan2(s, c) / 4 / STEP) * STEP) % quarter) + quarter) % quarter;
    const xs = ring.map(p => p[0]),
      zs = ring.map(p => p[1]);
    out.push({ ring, size, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], u: turnOf(wide(a) >= wide(a + quarter) ? a : a + quarter), slabs: size > 1500 });
  }
  return out.sort((a, b) => b.size - a.size);
}

/** → (x, z) → [cos, sin] of the paving at a point; .slabs: a square, laid with large slabs of granite */
export function laidAlong(roads, pts, areas) {
  const plazas = squares(areas, roads, pts);
  for (const s of plazas) s.u.slabs = s.slabs;
  const G = 32,
    R = 24,
    grid = new Map(),
    known = new Map();
  for (const w of roads) {
    const h = w.tags.highway,
      car = CAR.has(h);
    if (!car && !/pedestrian|footway/.test(h || '')) continue;
    const l = pts(w);
    if (l.length < 2) continue;
    const u = directions(l),
      less = car ? roadW(w.tags) / 2 : -5; // a street counts from its kerb; a path only where no street is near
    for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]],
        it = { a, dx: b[0] - a[0], dz: b[1] - a[1], less, u: u[i] };
      it.L = it.dx ** 2 + it.dz ** 2;
      if (it.L < 0.01) continue;
      for (let x = Math.floor((Math.min(a[0], b[0]) - R) / G); x <= Math.floor((Math.max(a[0], b[0]) + R) / G); x++)
        for (let z = Math.floor((Math.min(a[1], b[1]) - R) / G); z <= Math.floor((Math.max(a[1], b[1]) + R) / G); z++) {
          const k = x * 65536 + z;
          (grid.get(k) ?? grid.set(k, []).get(k)).push(it);
        }
    }
  }
  return (x, z) => {
    const key = Math.round(x * 64) * 1e7 + Math.round(z * 64);
    let u = known.get(key);
    if (u) return u;
    const on = plazas.find(s => x > s.box[0] && x < s.box[2] && z > s.box[1] && z < s.box[3] && inPoly(s.ring, x, z));
    if (on) {
      known.set(key, on.u);
      return on.u;
    }
    let best = 1e9;
    u = [1, 0];
    for (const s of grid.get(Math.floor(x / G) * 65536 + Math.floor(z / G)) ?? []) {
      const t = Math.max(0, Math.min(1, ((x - s.a[0]) * s.dx + (z - s.a[1]) * s.dz) / s.L)),
        d = Math.hypot(x - s.a[0] - s.dx * t, z - s.a[1] - s.dz * t) - s.less;
      if (d < best - 1e-6) {
        best = d;
        u = s.u;
      }
    }
    known.set(key, u);
    return u;
  };
}
