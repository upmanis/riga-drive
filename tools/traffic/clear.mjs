// Clear windows: one sees the driver through them. The panes keep their colour, but only a share of their points is drawn (fsMask in
// src/scene/model.wgsl). openDoors() ends the cabin with a wall behind the front seats; here a back seat, a shelf and a lined shell take its place.
import earcut from 'earcut';
import { M } from '../geom.mjs';
import { cutFace } from './doors.mjs';
/** share of the points of a pane that are drawn */
export const TINT = 0.26;
const PANE = [0.02, 0.023, 0.025],
  TRIM = [M.RUBBER, [0.03, 0.031, 0.034], [0, 0]],
  CLOTH = [M.RUBBER, [0.05, 0.05, 0.054], [0, 0]],
  LIGHT = [M.RUBBER, [0.1, 0.098, 0.092], [0, 0]];
const near = (a, b) => Math.abs(a - b) < 1e-4;
/** Makes the panes of these meshes clear; ok: which corners may belong to one, because lamps and grilles can be of the same glass. */
export function clearPanes(meshes, ok) {
  for (const { v } of meshes)
    for (let k = 0; k < v.length; k += 14) {
      const glass = v[k + 11] === M.TGLASS || v[k + 11] === M.CARGLASS;
      if (glass && (v[k + 11] === M.CARGLASS || PANE.every((c, j) => near(v[k + 8 + j], c))) && ok(v[k], v[k + 1], v[k + 2])) v[k + 12] = TINT;
    }
}
/** an outline without the corners that hardly show: each would cut the faces behind it into more pieces */
function thin(l) {
  const far = (p, a, b) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return d < 1e-6 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / d;
  };
  const part = q => {
    let k = 0,
      most = 0.004;
    for (let i = 1; i + 1 < q.length; i++) {
      const d = far(q[i], q[0], q.at(-1));
      if (d > most) [k, most] = [i, d];
    }
    return k ? [...part(q.slice(0, k + 1)).slice(0, -1), ...part(q.slice(k))] : [q[0], q.at(-1)];
  };
  const half = l.length >> 1;
  return [...part(l.slice(0, half + 1)).slice(0, -1), ...part([...l.slice(half), l[0]]).slice(0, -1)];
}
/** the outer edges of the panes of a mesh, seen from the side or from the front, as triangles: [{ side, tris, v: its corners }] */
function panes(m, ok) {
  const id = new Map(),
    key = o => [0, 1, 2].map(j => Math.round(m.v[o + j] * 5e3)).join(),
    edges = new Map(),
    all = [];
  for (let k = 0; k < m.i.length; k += 3) {
    const o = m.i.slice(k, k + 3).map(i => i * 14);
    if (!o.every(a => m.v[a + 11] === M.TGLASS && near(m.v[a + 8], PANE[0]) && ok(m.v[a], m.v[a + 1], m.v[a + 2]))) continue;
    const q = o.map(key);
    q.forEach((a, j) => {
      id.set(a, m.v.slice(o[j], o[j] + 6));
      edges.set(a + '|' + q[(j + 1) % 3], [a, q[(j + 1) % 3]]);
    });
  }
  const next = new Map();
  for (const [k, [a, b]] of edges) if (!edges.has(b + '|' + a)) next.set(a, b);
  while (next.size) {
    const l = [];
    let a = next.keys().next().value;
    while (next.has(a)) {
      const b = next.get(a);
      next.delete(a);
      l.push(id.get(a));
      a = b;
    }
    const n = [0, 0, 0];
    l.forEach((p, i) => {
      const q = l[(i + 1) % l.length];
      for (let j = 0; j < 3; j++) n[j] += p[(j + 1) % 3] * q[(j + 2) % 3] - p[(j + 2) % 3] * q[(j + 1) % 3];
    });
    const size = Math.hypot(...n) || 1,
      side = Math.abs(n[0]) / size > 0.6,
      flat = thin(l.map(p => (side ? [p[2], p[1]] : [p[0], p[1]])));
    const t = earcut(flat.flat()),
      tris = [];
    for (let k = 0; k < t.length; k += 3) {
      const [p, q, r] = [flat[t[k]], flat[t[k + 1]], flat[t[k + 2]]],
        s = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
      if (Math.abs(s) > 1e-9) tris.push(s > 0 ? [p, q, r] : [p, r, q]);
    }
    if (tris.length) all.push({ side, tris, l, n: n.map(v => v / size) });
  }
  return all;
}
/** Some bodies have skin and trim behind their panes: opens them there. */
function openBehind(m, ok) {
  const P = panes(m, ok).map(p => {
      const lo = [0, 1, 2].map(j => Math.min(...p.l.map(v => v[j]))),
        hi = [0, 1, 2].map(j => Math.max(...p.l.map(v => v[j])));
      return { ...p, lo, hi };
    }),
    out = [];
  for (let k = 0; k < m.i.length; k += 3) {
    const t = m.i.slice(k, k + 3),
      f = t.map(i => m.v.slice(i * 14, i * 14 + 14)),
      c = [0, 1, 2].map(j => (f[0][j] + f[1][j] + f[2][j]) / 3);
    let left = f[0][11] === M.TGLASS || f[0][11] === M.CHROME ? null : [f];
    if (left)
      for (const p of P) {
        if (c.some((v, j) => v < p.lo[j] - 0.09 || v > p.hi[j] + 0.09)) continue;
        if (Math.abs(p.n[0] * f[0][3] + p.n[1] * f[0][4] + p.n[2] * f[0][5]) < 0.6) continue;
        left = left.flatMap(g => {
          const [inn, rest] = cutFace(g, p.tris, p.side ? v => [v[2], v[1]] : v => [v[0], v[1]]);
          return inn.length ? rest : [g];
        });
      }
    if (!left || (left.length === 1 && left[0] === f)) {
      out.push(...t);
      continue;
    }
    for (const g of left) {
      const s = m.n;
      for (const v of g) m.v.push(...v);
      for (let j = 1; j + 1 < g.length; j++) out.push(s, s + j, s + j + 1);
    }
  }
  m.i = out;
}
/**
 * d: what openDoors() returned; C: its cabin; R: { seat: [height, z] of the middle of the back seat, shelf: its height, end: z where the shelf meets
 * the back window, low: glass below this is no window, tight: how far the shelf stays inside the cabin's half width,
 * roof: [height, z, z] above and between which the glass is a dark roof,
 * cut: the panes lie on closed skin }; no seat: it has one, and the shelf begins behind it at z = from
 */
export function clearCabin(d, C, R) {
  const { open } = d,
    B = C.back,
    T = C.trim ?? TRIM,
    H = C.half - (R.tight ?? 0),
    belt = C.belt ?? C.wheel[1],
    end = open.i.length,
    at = (i, k) => open.v[i * 14 + k],
    keep = [];
  const wall = f => f.every(i => Math.abs(at(i, 2) - B) < 0.02 && Math.abs(at(i, 5)) > 0.9 && near(at(i, 8), (C.cloth ?? CLOTH)[1][0]));
  const skin = [];
  for (let k = 0; k < end; k += 3) {
    const f = open.i.slice(k, k + 3);
    if (wall(f)) continue;
    keep.push(...f);
    const lamp = at(f[0], 11) === M.TLAMP && f.every(i => at(i, 2) < B); // it would shine into the car
    if (lamp || (f.some(i => at(i, 2) < B + 0.02) && f.every(i => at(i, 2) > R.end - 0.25) && f.some(i => at(i, 1) > R.shelf + 0.03))) skin.push(f);
  }
  open.i = keep;
  // the shell from behind, a little further in
  const met = new Map();
  for (const f of skin) {
    const glass = [M.TGLASS, M.CARGLASS].includes(at(f[0], 11)) && (at(f[0], 11) === M.CARGLASS || near(at(f[0], 8), PANE[0]));
    if (at(f[0], 11) === M.RUBBER || at(f[0], 11) === M.CHROME) continue;
    if (glass) continue;
    const put = i => {
      if (met.has(i)) return met.get(i);
      const p = open.v.slice(i * 14, i * 14 + 6),
        q = [0, 1, 2].map(j => p[j] - p[j + 3] * 0.02);
      const n = open.vert(q, [-p[3], -p[4], -p[5]], [q[2], q[1]], (C.lining ?? LIGHT)[1], (C.lining ?? LIGHT)[0], [0, 0]);
      met.set(i, n);
      return n;
    };
    open.tri(put(f[0]), put(f[2]), put(f[1]));
  }
  const quad = (a, b, c, e, mat) => open.quad(a, b, c, e, null, mat[1], mat[0], mat[2]);
  const box = (o, s, mat) => open.box(o, s, mat[1], mat[0], mat[2]);
  const ok = (x, h, zz) => h > (R.low ?? belt - 0.06) && zz < C.dash + 1.4;
  if (R.cut) for (const m of [d.open, d.left, d.right]) openBehind(m, ok);
  const [y, z] = R.seat ?? [0, R.from + 0.42],
    c = C.cloth ?? CLOTH,
    top = R.shelf + 0.02,
    back = z - 0.42;
  if (R.seat) {
    box([-H, C.floor, z - 0.25], [2 * H, y - C.floor, 0.5], c); // back seat
    for (const [a, w] of [[-H, H - 0.012], [0.012, H - 0.012]]) {
      const p = (x, h, s) => [x, h, z - 0.2 - (h - y) * 0.3 - s];
      quad(p(a, y - 0.05, 0), p(a + w, y - 0.05, 0), p(a + w, top, 0), p(a, top, 0), c);
      quad(p(a, top, 0), p(a + w, top, 0), p(a + w, top, 0.1), p(a, top, 0.1), c);
    }
    for (const x of [-0.36, 0.36]) box([x - 0.12, top, back - 0.03], [0.24, 0.13, 0.07], c); // head rests
  }
  quad([-H, R.shelf, back + 0.06], [H, R.shelf, back + 0.06], [H, R.shelf, R.end], [-H, R.shelf, R.end], T);
  for (const s of [1, -1]) {
    const w = [[s * H, C.floor, B + 0.01], [s * H, C.floor, back], [s * H, R.shelf, back], [s * H, R.shelf, B + 0.01]];
    if (s > 0) quad(...w, T);
    else quad(w[1], w[0], w[3], w[2], T);
  }
  quad([-H, C.floor, B + 0.01], [H, C.floor, B + 0.01], [H, C.floor, z - 0.25], [-H, C.floor, z - 0.25], T);
  clearPanes([d.open, d.left, d.right], ok);
  if (R.roof)
    for (let k = 0; k < open.v.length; k += 14) {
      const [, h, zz] = open.v.slice(k, k + 3);
      if (open.v[k + 12] === TINT && open.v[k + 11] === M.TGLASS && h > R.roof[0] && zz < R.roof[1] && zz > R.roof[2]) open.v[k + 12] = 0.9;
    }
  return d;
}
