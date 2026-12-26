// Which way the paving is laid: along the nearest street. Read by src/scene/paving.wgsl, through the uv of the ground.
import { CAR } from '../osm.mjs';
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

/** → (x, z) → [cos, sin] of the paving at a point */
export function laidAlong(roads, pts) {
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
