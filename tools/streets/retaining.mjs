// Retaining walls beside the ramps of the bridges: a face of cut stone, a coping of granite, and a railing where it is high.
// The ground on both sides comes from tools/retaining.mjs.
import { M } from '../geom.mjs';
import { KERB } from '../shared.mjs';
import { WALLS } from '../terrain.mjs';

const UP = 0.14 /* the coping stands above the pavement */,
  THICK = 0.24,
  OUT = 0.1 /* and over the face of the wall */,
  IN = 0.42 /* and reaches so far back */,
  SLAB = 1.6 /* length of its stones */,
  HIGH = 1.1 /* from here on a railing */,
  FACE = [0.27, 0.255, 0.225],
  FOOT = [0.15, 0.142, 0.122] /* damp and dirt near the ground */,
  GRANITE = [0.22, 0.213, 0.196],
  IRON = [0.05, 0.055, 0.055],
  DARK = [0.012, 0.012, 0.013];

const lines = WALLS.map(w => {
  const xs = w.p.map(p => p[0]),
    zs = w.p.map(p => p[1]);
  return { ...w, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
});
/** The walls near a box [x, z, w, h]: the ground is cut under them.
 *  Returns a function: { d, hi, lo } of the nearest one, d metres from it, more than nought on the high side,
 *  and the heights there; undefined further away than 3 m. */
export function cutBeside([x0, z0, w, h]) {
  const near = [];
  for (const { p, hi, lo, box } of lines) {
    if (box[0] > x0 + w + 12 || box[2] < x0 - 12 || box[1] > z0 + h + 12 || box[3] < z0 - 12) continue;
    for (let i = 0; i + 1 < p.length; i++) near.push([p[i], p[i + 1], !i, i + 2 === p.length, hi, lo, i]);
  }
  if (!near.length) return null;
  return (x, z) => {
    let best = 3,
      out;
    for (const [a, b, first, last, hi, lo, i] of near) {
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        L = Math.hypot(dx, dz) || 1,
        s = ((x - a[0]) * dx + (z - a[1]) * dz) / L,
        t = Math.min(last ? L + 0.3 : L, Math.max(first ? -0.3 : 0, s)), // the first and the last piece run on a little
        k = Math.min(1, Math.max(0, s / L)),
        d = Math.hypot(a[0] + (dx * t) / L - x, a[1] + (dz * t) / L - z);
      if (d >= best - 1e-9) continue;
      best = d;
      const side = dz * (x - a[0]) - dx * (z - a[1]) < 0 ? -1 : 1;
      out = { d: d * side, hi: hi[i] + (hi[i + 1] - hi[i]) * k, lo: lo[i] + (lo[i + 1] - lo[i]) * k };
    }
    return out;
  };
}

/** tile: what the parts of a tile share, see buildTile in ../build-city.mjs */
export function retaining({ mesh, own, segs, kind, addSeg }) {
  for (const { p, hi, lo, gate } of lines) {
    let u = 0,
      from = null;
    const at = p.map((q, i) => {
      const a = p[Math.max(0, i - 1)],
        b = p[Math.min(p.length - 1, i + 1)],
        n = (r, s) => {
          const L = Math.hypot(s[0] - r[0], s[1] - r[1]) || 1;
          return [-(s[1] - r[1]) / L, (s[0] - r[0]) / L]; // to the low side
        },
        [m, k] = [n(a, i ? q : b), n(i + 1 < p.length ? q : a, b)],
        c = Math.max(0.5, 1 + m[0] * k[0] + m[1] * k[1]);
      if (i) u += Math.hypot(q[0] - a[0], q[1] - a[1]);
      return { q, u, n: [(m[0] + k[0]) / c, (m[1] + k[1]) / c], top: hi[i] + KERB + UP, lo: lo[i], drop: hi[i] - lo[i] };
    });
    const pt = (e, d, y) => [e.q[0] + e.n[0] * d, y, e.q[1] + e.n[1] * d];
    for (let i = 0; i + 1 < at.length; i++) {
      const [a, b] = [at[i], at[i + 1]];
      if (!own([(a.q[0] + b.q[0]) / 2, (a.q[1] + b.q[1]) / 2])) continue;
      const L = b.u - a.u,
        n = [(a.q[1] - b.q[1]) / L, 0, (b.q[0] - a.q[0]) / L],
        back = [-n[0], 0, -n[2]];
      // one strip along the wall between two edges, each [metres to the low side, height at a point, colour, v]
      const strip = (e, f, normal, m, along) => {
        const s = mesh.n;
        for (const [o, [d, y, c, v]] of [[a, e], [b, e], [b, f], [a, f]]) mesh.vert(pt(o, d, y(o)), normal, [o.u * along, v], c, m);
        mesh.tri(s, s + 1, s + 2);
        mesh.tri(s, s + 2, s + 3);
      };
      const top = e => e.top,
        under = e => e.top - THICK,
        foot = e => Math.min(e.lo + 0.35, e.top - THICK);
      strip([OUT, under, GRANITE, 0.2], [OUT, top, GRANITE, 0.2 + THICK], n, M.KERB, 1 / SLAB);
      strip([OUT, top, GRANITE, 0.2], [-IN, top, GRANITE, 0.2 + OUT + IN], [0, 1, 0], M.KERB, 1 / SLAB);
      strip([-IN, top, GRANITE, 0.2], [-IN, e => e.top - UP - 0.3, GRANITE, 0.64], back, M.KERB, 1 / SLAB);
      strip([0, foot, FACE, 0.35], [0, under, FACE, Math.max(0.36, a.drop)], n, M.STONE, 1);
      strip([0, e => e.lo - 0.6, FOOT, -0.6], [0, foot, FACE, 0.35], n, M.STONE, 1);
      // both ends are closed
      for (const [e, on, dir] of [[a, i === 0, -1], [b, i + 2 === at.length, 1]]) {
        if (!on) continue;
        const f = [n[2] * dir, 0, -n[0] * dir],
          q = [pt(e, OUT, e.lo - 0.6), pt(e, -IN, e.lo - 0.6), pt(e, -IN, e.top), pt(e, OUT, e.top)],
          uv = [[0, 0], [OUT + IN, 0], [OUT + IN, e.drop + 0.6], [0, e.drop + 0.6]];
        if (dir > 0) mesh.quad(...q, uv, FACE, M.STONE, undefined, f);
        else mesh.quad(q[1], q[0], q[3], q[2], [uv[1], uv[0], uv[3], uv[2]], FACE, M.STONE, undefined, f);
      }
      // one collider for each straight piece
      const bend = !from || Math.abs((from[0] - a.q[0]) * n[0] + (from[1] - a.q[1]) * n[2]) > 0.02 || Math.hypot(b.q[0] - from[0], b.q[1] - from[1]) > 24;
      if (bend) from = a.q;
      const next = at[i + 2],
        on = next && own([(b.q[0] + next.q[0]) / 2, (b.q[1] + next.q[1]) / 2]) && Math.abs((next.q[0] - b.q[0]) * n[0] + (next.q[1] - b.q[1]) * n[2]) < 0.02;
      if (!on || Math.hypot(b.q[0] - from[0], b.q[1] - from[1]) > 23) {
        addSeg(from, b.q);
        kind(segs, 0);
        from = null;
      }
      if (Math.min(a.drop, b.drop) < HIGH) continue;
      for (const [y, r] of [[0.12, 0.018], [0.98, 0.032]]) mesh.tube(pt(a, -0.16, a.top + y), pt(b, -0.16, b.top + y), r, r, 6, IRON, M.METAL);
      const N = Math.max(1, Math.round(L / 0.14));
      for (let k = 0; k < N; k++) {
        const t = k / N,
          [x, y, z] = pt(a, -0.16, a.top).map((v, j) => v + (pt(b, -0.16, b.top)[j] - v) * t),
          post = k === 0 && i % 2 === 0,
          r = post ? 0.03 : 0.009;
        mesh.box([x - r, y, z - r], [2 * r, post ? 1.02 : 0.98, 2 * r], IRON, M.METAL, undefined, 'xXzZ');
      }
    }
    // the street that goes on in a tunnel: the game has none, so it ends in the dark behind the opening
    if (!gate) continue;
    const m = at[Math.floor(at.length / 2)];
    if (!own(m.q)) continue;
    const W = Math.min(gate + 1.2, m.u * 2 - 1) / 2,
      along = [-m.n[1], m.n[0]],
      n = [m.n[0], 0, m.n[1]],
      e = (s, y, d) => [m.q[0] - along[0] * s + m.n[0] * d, y, m.q[1] - along[1] * s + m.n[1] * d],
      high = m.top - THICK - 0.12,
      frame = (s0, s1, y0, y1, d, c, k) => {
        const uv = [[s0, y0], [s1, y0], [s1, y1], [s0, y1]];
        mesh.quad(...uv.map(([s, y]) => e(s, y, d)), uv, c, k, undefined, n);
      };
    frame(-W, W, m.lo - 0.3, high, 0.03, DARK, M.STONE);
    for (const s of [-W - 0.4, W]) frame(s, s + 0.4, m.lo - 0.3, high + 0.1, 0.06, GRANITE, M.STONE);
  }
}
