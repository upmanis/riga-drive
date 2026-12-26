// Where exactly the kerb runs. The raster of tile-ground.mjs knows the edge of a road only to a quarter of a metre, which made kerbs wavy; here it is worked out from the lines of the map.
// Also the rounded corners where two streets meet.
import { CAR } from '../osm.mjs';
import { roadW } from '../roads-width.mjs';

/** the streets that have a kerb: living streets and paved yards are level with the pavement */
export const hasKerb = t => CAR.has(t.highway) && !t.tunnel && t.highway !== 'living_street' && !(t.highway === 'service' && /sett|cobble/.test(t.surface || ''));

/** Rounded corners: [{ poly, o, r, a, b }], the piece of road to add, the middle and radius of the arc, and the two directions between which it runs.
 *  free: is there room for a pavement here */
export function corners(roads, pts, free) {
  const at = new Map();
  for (const w of roads) {
    if (!hasKerb(w.tags) || w.tags.bridge) continue;
    const l = pts(w);
    if (l.length < 2 || l.length !== w.nodes.length) continue;
    w.nodes.forEach((n, i) => {
      for (const j of [i - 1, i + 1]) {
        const q = l[j];
        if (!q) continue;
        const d = Math.hypot(q[0] - l[i][0], q[1] - l[i][1]);
        if (d < 1) continue;
        if (!at.has(n)) at.set(n, { p: l[i], arms: [] });
        at.get(n).arms.push({ u: [(q[0] - l[i][0]) / d, (q[1] - l[i][1]) / d], h: roadW(w.tags) / 2, d, small: w.tags.highway === 'service' });
      }
    });
  }
  const out = [];
  for (const { p, arms } of at.values()) {
    if (arms.length < 3) continue;
    arms.forEach(a => (a.t = Math.atan2(a.u[1], a.u[0])));
    arms.sort((a, b) => a.t - b.t);
    arms.forEach((a, i) => {
      const b = arms[(i + 1) % arms.length],
        phi = (b.t - a.t + Math.PI * 2) % (Math.PI * 2);
      if (phi < 0.7 || phi > 2.45) return;
      // the edges that face each other meet at c = p + a.u * s + b.u * k
      const sin = Math.sin(phi),
        s = b.h / sin + (a.h * Math.cos(phi)) / sin,
        k = a.h / sin + (b.h * Math.cos(phi)) / sin,
        c = [p[0] + a.u[0] * s + b.u[0] * k, p[1] + a.u[1] * s + b.u[1] * k];
      for (const r of a.small || b.small ? [2, 1.2] : [6, 4.5, 3, 2]) {
        const t = r / Math.tan(phi / 2);
        if (s + t > a.d || k + t > b.d) continue;
        const A = [c[0] + a.u[0] * t, c[1] + a.u[1] * t],
          B = [c[0] + b.u[0] * t, c[1] + b.u[1] * t],
          m = [a.u[0] + b.u[0], a.u[1] + b.u[1]],
          ml = Math.hypot(...m),
          D = r / Math.sin(phi / 2),
          o = [c[0] + (m[0] / ml) * D, c[1] + (m[1] / ml) * D],
          arc = [];
        for (let q = 0; q <= 8; q++) {
          const x = A[0] + ((B[0] - A[0]) * q) / 8 - o[0],
            z = A[1] + ((B[1] - A[1]) * q) / 8 - o[1],
            l = Math.hypot(x, z);
          arc.push([o[0] + (x / l) * r, o[1] + (z / l) * r]);
        }
        const inwards = 1.6 / r;
        if (r > 1.2 && !arc.every(q => free(q[0] + (o[0] - q[0]) * inwards, q[1] + (o[1] - q[1]) * inwards))) continue;
        out.push({ poly: [c, ...arc], o, r, a: [A[0] - o[0], A[1] - o[1]], b: [B[0] - o[0], B[1] - o[1]] });
        break;
      }
    });
  }
  return out;
}

/** → (x, z) → metres inside the road, exact near its edges; undefined where no street is near */
export function exactEdge(roads, pts, arcs) {
  const G = 16,
    grid = new Map(),
    put = (lo, hi, it) => {
      for (let i = Math.floor(lo[0] / G); i <= Math.floor(hi[0] / G); i++)
        for (let j = Math.floor(lo[1] / G); j <= Math.floor(hi[1] / G); j++) {
          const k = i * 65536 + j;
          (grid.get(k) ?? grid.set(k, []).get(k)).push(it);
        }
    };
  for (const w of roads) {
    if (!hasKerb(w.tags)) continue;
    const l = pts(w),
      h = roadW(w.tags) / 2;
    for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]],
        L = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
      if (L < 1e-4) continue;
      const m = h + 2;
      put([Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m], [Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m], { a, dx: b[0] - a[0], dz: b[1] - a[1], L, h });
    }
  }
  for (const c of arcs) put([c.o[0] - c.r - 2, c.o[1] - c.r - 2], [c.o[0] + c.r + 2, c.o[1] + c.r + 2], c);
  return (x, z) => {
    let best;
    for (const s of grid.get(Math.floor(x / G) * 65536 + Math.floor(z / G)) ?? []) {
      let d;
      if (s.o) {
        const q = [x - s.o[0], z - s.o[1]],
          l = Math.hypot(...q);
        if (l > s.r + 1.5 || s.a[0] * q[1] - s.a[1] * q[0] > 0 !== s.a[0] * s.b[1] - s.a[1] * s.b[0] > 0) continue;
        if (q[0] * s.b[1] - q[1] * s.b[0] > 0 !== s.a[0] * s.b[1] - s.a[1] * s.b[0] > 0) continue;
        d = l - s.r;
      } else {
        const t = Math.max(0, Math.min(1, ((x - s.a[0]) * s.dx + (z - s.a[1]) * s.dz) / s.L));
        d = s.h - Math.hypot(x - s.a[0] - s.dx * t, z - s.a[1] - s.dz * t);
      }
      if (best === undefined || d > best) best = d;
    }
    return best;
  };
}
