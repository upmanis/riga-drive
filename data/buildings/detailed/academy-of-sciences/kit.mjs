// Parts of the Academy of Sciences: walls with rows of windows, clustered half-round shafts, mouldings that bend round them, clay reliefs.
// A front F has P(x, v, d): x from left to right, v up, d outwards, and tone(v), the colour of the tiles at a height.
import { M, mul, norm } from '../../../../tools/geom.mjs';
const { PI, cos, sin, hypot, max, min, round, ceil } = Math, UV = 1.5; // the tiles are smaller than the blocks of the stone material

/** Line along a wall in x and d, round its shafts. list: { c middle, r radius, w half width of the flat step behind it, s depth of that step, e: 'l' or 'r' at an outer corner } */
export function pilasters(x0, x1, d, list, n = 3) {
  const p = []; const add = (x, y, q) => { const l = p.at(-1); if (!l || hypot(l[0] - x, l[1] - y) > .004) p.push([x, y, q]); };
  if (list[0]?.e !== 'l') add(x0, d); else add(x0 - list[0].s, d + list[0].s);
  for (const { c, r, w, s, e } of list) { if (e !== 'l') { add(c - w, d); add(c - w, d + s); } if (r > .05) for (let i = 0; i <= n; i++) { const a = PI * (1 - i / n); add(c + cos(a) * r, d + s + sin(a) * r * .95, 1); } if (e !== 'r') { add(c + w, d + s); add(c + w, d); } }
  if (list.at(-1)?.e !== 'r') add(x1, d); else add(x1 + list.at(-1).s, d + list.at(-1).s); return p;
}
const flatWall = (a, b, d) => Math.abs(a[1] - d) < .003 && Math.abs(b[1] - d) < .003;
/** The shafts of such a line between two heights, in pieces of slightly different colour. The wall between them is left to grid(). */
export function shafts(F, p, d, v0, v1, piece) {
  const n = max(1, round((v1 - v0) / piece)), m = F.m; let s = 0;
  for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], L = hypot(b[0] - a[0], b[1] - a[1]); s += L; if (flatWall(a, b, d) || L < .02) continue; const step = !(a[2] && b[2]), k = step ? max(1, ceil(n / 2)) : n;
    const N = (x, y) => { const o = F.P(0, 0, 0), q = F.P(x, 0, y); return norm([q[0] - o[0], 0, q[2] - o[2]]); }, face = N(-(b[1] - a[1]) / L, (b[0] - a[0]) / L);
    const na = face, nb = face;
    for (let j = 0; j < k; j++) { const y0 = v0 + (v1 - v0) * j / k, y1 = v0 + (v1 - v0) * (j + 1) / k, c = tint(F, i * 7 + j * 13, y0), q = m.n; m.vert(F.P(a[0], y0, a[1]), na, [(s - L) * UV, y0 * UV], c, M.STONE); m.vert(F.P(b[0], y0, b[1]), nb, [s * UV, y0 * UV], c, M.STONE); m.vert(F.P(b[0], y1, b[1]), nb, [s * UV, y1 * UV], c, M.STONE); m.vert(F.P(a[0], y1, a[1]), na, [(s - L) * UV, y1 * UV], c, M.STONE); m.i.push(q, q + 1, q + 2, q, q + 2, q + 3); } }
}
const tint = (F, k, v) => F.tone(v);
/** A moulding along a line. prof: [[out, up], ...] from bottom to top. ends: for the left and the right end 'o' outer corner, 'i' inner corner, 'b' cut off straight */
export function band(F, p, v, prof, col, mat = M.STONE, ends = 'oo') {
  const pts = p.map(q => [q[0], q[1]]), n = pts.length, ghost = (q, e) => e === 'o' ? [q[0], q[1] - 1] : e === 'i' ? [q[0], q[1] + 1] : null, before = ghost(pts[0], ends[0]), after = ghost(pts[n - 1], ends[1]);
  const nr = (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const dir = pts.map((q, i) => { const a = i ? nr(pts[i - 1], q) : before ? nr(before, q) : nr(q, pts[1]), b = i < n - 1 ? nr(q, pts[i + 1]) : after ? nr(q, after) : a, s = [a[0] + b[0], a[1] + b[1]], k = max(.4, s[0] * b[0] + s[1] * b[1]); return [s[0] / k, s[1] / k]; });
  const V = (i, o, y) => F.P(pts[i][0] + dir[i][0] * o, v + y, pts[i][1] + dir[i][1] * o); let s = 0;
  for (let i = 0; i + 1 < n; i++) { const L = hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); let h = 0; for (let k = 0; k + 1 < prof.length; k++) { const [a, y] = prof[k], [b, z] = prof[k + 1], l = hypot(b - a, z - y); F.m.quad(V(i, a, y), V(i + 1, a, y), V(i + 1, b, z), V(i, b, z), [[s * UV, h * UV], [(s + L) * UV, h * UV], [(s + L) * UV, (h + l) * UV], [s * UV, (h + l) * UV]], col, mat); h += l; } s += L; }
  for (const [i, e] of [[0, ends[0]], [n - 1, ends[1]]]) if (e === 'c') for (let k = 0; k + 1 < prof.length; k++) { const q = [F.P(pts[i][0], v + prof[k][1], pts[i][1] - 1.6), V(i, ...prof[k]), V(i, ...prof[k + 1]), F.P(pts[i][0], v + prof[k + 1][1], pts[i][1] - 1.6)]; F.m.quad(...(i ? [q[1], q[0], q[3], q[2]] : q), null, col, mat); }
}
/** closes the tops of the shafts of a line, and with it the gap behind a coping */
export function lids(F, p, d, v, col) { let run = []; const end = () => { if (run.length > 2) { const a = run[0], b = run.at(-1), m = F.m, s = m.n; m.vert(F.P((a[0] + b[0]) / 2, v, d - .02), [0, 1, 0], [0, 0], col, M.STONE); for (const q of run) m.vert(F.P(q[0], v, q[1]), [0, 1, 0], [q[0], q[1]], col, M.STONE); for (let i = 1; i < run.length; i++) m.i.push(s, s + i, s + i + 1); } run = []; }; p.forEach((q, i) => { const n = p[i + 1]; run.push(q); if (!n || flatWall(q, n, d)) end(); }); }
/** Wall of a Face from v0 to v1 with columns of windows: { c, w, rows: [[sill, top], ...], lights, fine, deep }. fine: frames with depth */
export function grid(f, v0, v1, cols, tone, iron) {
  const q = (a, b, y, z) => { if (b - a < .01 || z - y < .01) return; f.quad([a, y, 0], [b, y, 0], [b, z, 0], [a, z, 0], [[a, y], [b, y], [b, z], [a, z]].map(p => [p[0] * UV, p[1] * UV]), tone(y), M.STONE); };
  const strip = (a, b) => { if (b - a < .01) return; const n = max(1, round((v1 - v0) / 3.45)); for (let i = 0; i < n; i++) q(a, b, v0 + (v1 - v0) * i / n, v0 + (v1 - v0) * (i + 1) / n); };
  let u = 0; for (const o of cols) { const l = o.c - o.w / 2, r = o.c + o.w / 2; strip(u, l); u = r; let v = v0; for (const [a, b] of o.rows) { if (b <= v0 || a >= v1) continue; q(l, r, v, a); opening(f, l, r, a, b, o, tone(a), iron); v = b; } q(l, r, v, v1); } strip(u, f.L);
}
let seed = .37;
function opening(f, l, r, a, b, o, col, iron) {
  const D = -.3, w = r - l, h = b - a; seed = (seed * 7.31 + .377) % 1; const rv = mul(col, .8);
  f.quad([l, a, 0], [l, a, D], [l, b, D], [l, b, 0], null, rv, M.PLASTER); f.quad([r, a, D], [r, a, 0], [r, b, 0], [r, b, D], null, rv, M.PLASTER); f.quad([l, a, 0], [r, a, 0], [r, a, D], [l, a, D], null, rv, M.PLASTER); f.quad([l, b, D], [r, b, D], [r, b, 0], [l, b, 0], null, rv, M.PLASTER);
  f.quad([l, a, D], [r, a, D], [r, b, D], [l, b, D], [[0, 0], [1, 0], [1, 1], [0, 1]], [w / 8, h / 8, 0], M.GLASS, [0, (seed + f.a[0] * .13 + a * .071) % 1, 0, 0]);
  const t = .075, d = D + (o.fine ? .09 : .03), bar = o.fine ? (x0, y0, x1, y1, s) => f.box(x0, y0, x1, y1, D, d, iron, M.METAL, undefined, s) : (x0, y0, x1, y1) => f.wall(x0, y0, x1, y1, iron, M.METAL, undefined, d);
  bar(l, a, l + t, b, 'r'); bar(r - t, a, r, b, 'l'); bar(l + t, a, r - t, a + t, 't'); bar(l + t, b - t, r - t, b, 'b'); const m = (l + r) / 2; if (o.lights > 1) bar(m - .05, a + t, m + .05, b - t, 'lr'); const y = a + h * (h > 2.4 ? .76 : .68), x = o.lights > 1 ? [[l + t, m - .05], [m + .05, r - t]] : [[l + t, r - t]]; for (const [p, q] of x) { bar(p, y, q, y + .07, 'tb'); if (h > 2.4) bar(p, a + h * .18, q, a + h * .18 + .07, 'tb'); }
  if (o.fine) f.box(l - .06, a - .1, r + .06, a - .005, 0, .1, mul(iron, 1.6), M.METAL); else f.wall(l - .04, a - .1, r + .04, a - .01, mul(iron, 1.6), M.METAL, undefined, .03);
}
/** a clay relief: a wheel with petals in a square, crossed lines in the corners */
export function relief(f, c, v0, v1, w, red, deep, fine) {
  if (!fine) { const m = (v0 + v1) / 2, R = min(v1 - v0, w) * .4, a = f.m; f.wall(c - w / 2, v0, c + w / 2, v1, deep, M.PLASTER, undefined, .015); const s = a.n; for (let i = 0; i < 8; i++) a.vert(f.P(c + cos(i / 4 * PI) * R, m + sin(i / 4 * PI) * R, .04), f.n, [0, 0], red, M.PLASTER); for (let i = 1; i < 7; i++) a.i.push(s, s + i, s + i + 1); const d = (x, y, p, q, col, z) => f.quad([x - p, y, z], [x, y - q, z], [x + p, y, z], [x, y + q, z], null, col, M.PLASTER); d(c, m, R * .75, R * .2, deep, .05); d(c, m, R * .2, R * .75, deep, .055); const g = w / 2 - R, k = min(g * .42, (v1 - v0) * .4); if (k > .08) for (const e of [-1, 1]) d(c + e * (w / 2 - g * .5), m, k, (v1 - v0) * .36, red, .04); return; }
  const m = (v0 + v1) / 2, h = v1 - v0, R = min(h, w) * .42, l = c - w / 2, r = c + w / 2, N = fine ? 12 : 8, at = (i, q) => [c + cos(i / N * 2 * PI) * q, m + sin(i / N * 2 * PI) * q];
  f.wall(l, v0, r, v1, deep, M.PLASTER, undefined, .015); const T = (a, b, d, e, col) => f.quad([...a, d], [...b, e], [...b, e], [...a, d], null, col, M.PLASTER); void T;
  if (fine) { const b = .06; f.box(l, v0, r, v0 + b, .015, .06, red, M.PLASTER, undefined, 't'); f.box(l, v1 - b, r, v1, .015, .06, red, M.PLASTER, undefined, 'b'); f.box(l, v0 + b, l + b, v1 - b, .015, .06, red, M.PLASTER, undefined, 'r'); f.box(r - b, v0 + b, r, v1 - b, .015, .06, red, M.PLASTER, undefined, 'l'); }
  const R1 = R * .84; for (let i = 0; i < N; i++) { const a = at(i, R1), b = at(i + 1, R1), p = at(i + 1, R), q = at(i, R); f.quad([...q, .055], [...p, .055], [...b, .055], [...a, .055], null, red, M.PLASTER); if (fine) f.quad([...q, .015], [...p, .015], [...p, .055], [...q, .055], null, deep, M.PLASTER); const x = at(i + .5, R1 * .92), y = at(i + .05, R1 * .5), z = at(i + .95, R1 * .5), o = at(i + .5, R1 * .16); f.quad([...o, .06], [...y, .035], [...x, .05], [...z, .035], null, red, M.PLASTER); }
  { const g = (w / 2 - R * .55) * .5, s = h * .5 * .42; for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = c + a * (w / 2 - g * .75), y = m + b * (h / 2 - s * .62), k = min(g, s) * .75; f.quad([x - k, y, .04], [x, y - k, .04], [x + k, y, .04], [x, y + k, .04], null, red, M.PLASTER); } }
}
/** a red panel of crossed bars */
export function lattice(f, c, w, v0, v1, red, deep) { const l = c - w / 2; f.wall(l, v0, l + w, v1, deep, M.PLASTER, undefined, .012); const nx = 2, ny = max(1, round((v1 - v0) / (w / nx))), g = w / nx, h = (v1 - v0) / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = l + (i + .5) * g, y = v0 + (j + .5) * h; for (const [a, b] of [[1, 0], [0, 1]]) { const t = .045; f.quad(...[[-g / 2, a ? -h / 2 : h / 2], [g / 2, a ? h / 2 : -h / 2]].flatMap(([p, q], e) => e ? [[x + p, y + q - t, .035], [x + p, y + q + t, .035]] : [[x + p, y + q + t, .035], [x + p, y + q - t, .035]]).sort(() => 0).map((_, k, z) => z[[1, 2, 3, 0][k]]), null, red, M.PLASTER); void b; } } }
/** the dark eight-sided vessels on the corners */
export const bicone = (m, p, r, h, col) => m.lathe(p, [[r * .3, 0], [r * .34, h * .12], [r * .2, h * .22], [r, h * .6], [r * .95, h * .66], [r * .3, h * .94], [r * .12, h]], 8, col, M.METAL);
