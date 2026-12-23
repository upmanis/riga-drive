// Pitched roofs over any outline: the edge moves inwards step by step (a simple straight skeleton), each step is a strip of slope, what is left at the end is a flat cap.
// An edge of weight 0 does not move: there the wall simply goes up to the roof (gable or fire wall).
import { M, area, mul } from './geom.mjs';
const { min, max, hypot, abs } = Math, X = (a, b) => a[0] * b[1] - a[1] * b[0], dirs = r => r.map((p, i) => { const q = r[(i + 1) % r.length], l = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; });
const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), cross = (a, b, c, d) => side(a, b, c) * side(a, b, d) < -1e-9 && side(c, d, a) * side(c, d, b) < -1e-9;
/** Moves every edge i of a ring by d[i] to its inner side; null when the result folds over itself. */
export function shift(r, d, check = true) {
  const n = r.length, E = dirs(r), o = []; if (n < 3) return null;
  for (let i = 0; i < n; i++) { const h = (i + n - 1) % n, a = E[h], b = E[i], c = X(a, b), q = r[i], A = [q[0] - a[1] * d[h], q[1] + a[0] * d[h]], B = [q[0] - b[1] * d[i], q[1] + b[0] * d[i]]; if (abs(c) < .06) { if (a[0] * b[0] + a[1] * b[1] < 0) return null; o.push([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]); continue; } const t = X([B[0] - A[0], B[1] - A[1]], b) / c; o.push([A[0] + a[0] * t, A[1] + a[1] * t]); }
  if (!check) return o; for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((o[j][0] - o[i][0]) * E[i][0] + (o[j][1] - o[i][1]) * E[i][1] < -1e-6) return null; }
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if ((i || j < n - 1) && cross(o[i], o[(i + 1) % n], o[j], o[(j + 1) % n])) return null; return o;
}
function prune(r, w) { // drops edges that have shrunk to nothing and spikes of no width
  let go = true; r = [...r]; w = [...w]; while (go && r.length > 2) { go = false; for (let i = 0; i < r.length; i++) { const n = r.length, j = (i + 1) % n, h = (i + n - 1) % n, l = hypot(r[j][0] - r[i][0], r[j][1] - r[i][1]); if (l < .07) { r.splice(j, 1); w.splice(i, 1); if (j < i) { /* the first corner went: weights keep their edges */ } go = true; break; }
      const a = [r[i][0] - r[h][0], r[i][1] - r[h][1]], b = [r[j][0] - r[i][0], r[j][1] - r[i][1]], la = hypot(...a), lb = hypot(...b); if (a[0] * b[0] + a[1] * b[1] < -.985 * la * lb) { const k = la > lb ? w[h] : w[i]; r.splice(i, 1); w.splice(i, 1); w[(i + r.length - 1) % r.length] = k; go = true; break; } } } return [r, w];
}
/** Steps from distance 0 to at most D. knots: distances where the slope changes. */
function shrink(ring, weights, D, knots) {
  let r = ring, w = weights, d = 0; const S = [];
  for (let it = 0; it < 40 && d < D - 1e-4 && r.length > 2; it++) { const stop = min(D, ...knots.filter(k => k > d + 1e-4)); let s = stop - d, o = shift(r, w.map(v => v * s)); if (!o) { let lo = 0, hi = s; for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2; shift(r, w.map(v => v * m)) ? lo = m : hi = m; } s = lo; o = shift(r, w.map(v => v * s)) || r; } if (s > 1e-4) S.push({ a: r, b: o, d0: d, d1: d + s, w }); d += s; const n = r.length; [r, w] = prune(o, w); if (r.length < 3 || abs(area(r)) < .25) { r = []; break; } if (s < 1e-3 && r.length === n) break; }
  return { S, d, r };
}
/** prof: heights [[distance, height], ...]. Returns the height function. Mitres at the outside are up to the caller: ring already includes the overhang. */
export function pitched(mesh, rings, weights, y, { D = 8, height, mansard, col, mat, wall, cap }) {
  const minGap = rings.slice(1).reduce((m, h) => min(m, ...h.flatMap(p => rings[0].map((a, i) => { const b = rings[0][(i + 1) % rings[0].length], l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = max(0, min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)); return hypot(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1])); }))), 1e9); D = min(D, minGap * .46);
  let runs = rings.map((r, k) => shrink(r, weights[k], D, [])), d = rings.length > 1 ? min(...runs.map(q => q.d)) : runs[0].d; if (d < .7) return null;
  const k1 = mansard ? min(1.1, d * .4) : 0, h = height, H = mansard ? q => q < k1 ? h * .74 * q / k1 : h * .74 + h * .26 * (q - k1) / (d - k1) : q => h * q / d; runs = rings.map((r, k) => shrink(r, weights[k], d, mansard ? [k1] : []));
  for (const q of runs) for (const s of q.S) { let run = 0; const y0 = y + H(s.d0), y1 = y + H(s.d1 - 1e-7); for (let i = 0; i < s.a.length; i++) { const j = (i + 1) % s.a.length, [p0, p1, q0, q1] = [s.a[i], s.a[j], s.b[i], s.b[j]], L = hypot(p1[0] - p0[0], p1[1] - p0[1]); if (L < .02) continue; const e = [(p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L], u = p => run + (p[0] - p0[0]) * e[0] + (p[1] - p0[1]) * e[1], g = s.w[i] < .01, lay = hypot(y1 - y0, (s.d1 - s.d0) * s.w[i]) || .01, v0 = g ? y0 : hypot(H(s.d0), s.d0), P = (p, yy) => [p[0], yy, p[1]];
        const nx = e[1], nz = -e[0], N = g ? [nx, 0, nz] : (() => { const a = y1 - y0, b = s.d1 - s.d0, l = hypot(a, b) || 1; return [nx * a / l, b / l, nz * a / l]; })(); if (g && !wall) { run += L; continue; }
        mesh.quad(P(p1, y0), P(p0, y0), P(q0, y1), P(q1, y1), [[u(p1), v0], [u(p0), v0], [u(q0), v0 + lay], [u(q1), v0 + lay]], ...(g ? [wall.col, wall.mat, wall.e] : [col, mat, undefined]), N); run += L; } }
  const rest = runs.map(q => q.r).filter(r => r.length > 2), top = y + H(d - 1e-7); if (runs[0].r.length > 2) mesh.polygon([runs[0].r, ...rest.slice(1)], top, cap?.col || mul(col, .85), cap?.mat ?? mat);
  return { d, h, top, at: (x, z) => { let m = 1e9; rings.forEach((r, k) => r.forEach((a, i) => { if (weights[k][i] < .01) return; const b = r[(i + 1) % r.length], l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = max(0, min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l)); m = min(m, hypot(x - a[0] - t * (b[0] - a[0]), z - a[1] - t * (b[1] - a[1]))); })); return y + H(min(m, d - 1e-7)); }, slope: q => H(q) };
}
void M;
