// Parts the Nativity of Christ Cathedral is put together from: striped brick walls with arched holes, tracery windows, wavy cornices, columns, domes and crosses.
// A wall is a Face (flat) or a Round (a drum): u along the wall from left to right, v up, d out of the wall, metres.
import { M, mul, norm } from '../../../../tools/geom.mjs'; import { Face } from '../../../../tools/face.mjs';
const { PI, cos, sin, sqrt, hypot, min, max, abs, round, ceil } = Math;

/** A round wall. a0 = the angle where u = 0; angles grow to the right as seen from outside. at(x, z) turns plan coordinates into the map's. */
export class Round extends Face {
  constructor(mesh, at, c, R, y = 0) { super(mesh, [0, 0], [1, 0], y); this.at = at; this.c = c; this.R = R; this.L = 2 * PI * R; this.round = true; this.bend = R < 4 ? .32 : .2; /* the longest straight piece, as an angle */ this.seed = abs(c[0] * 3.7 + c[1] * 1.3 + R) % 1; }
  P(u, v, d) { const a = u / this.R, r = this.R + d, p = this.at(this.c[0] + sin(a) * r, this.c[1] + cos(a) * r); return [p[0], this.y + v, p[1]]; }
  N(u) { const o = this.P(u, 0, 0), q = this.P(u, 0, 1); return [q[0] - o[0], 0, q[2] - o[2]]; }
}
/** a piece of wall between two upright lines; on a drum with the shading of a round surface */
export function patch(F, a, b, c, d, col, mat, e) {
  if (!F.round) return F.quad(a, b, c, d, null, col, mat, e);
  const m = F.m, s = m.n; for (const p of [a, b, c, d]) m.vert(F.P(...p), F.N(p[0]), [p[0], p[1]], col, mat, e); m.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
}
export const arcPts = (c, y, w, rise, n) => Array.from({ length: n + 1 }, (_, k) => { const a = PI * (1 - k / n); return [c + cos(a) * w / 2, y + sin(a) * rise]; });
/** height of a line of points at u */
export const heightAt = (path, u) => { if (typeof path === 'number') return path; if (u <= path[0][0]) return path[0][1]; for (let i = 0; i + 1 < path.length; i++) if (u <= path[i + 1][0]) { const [a, b] = [path[i], path[i + 1]], t = (u - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * t; } return path.at(-1)[1]; };
/** a hole: c, w, sill, top (where the arch springs), rise; fan = height of the rays of brick round the arch */
export const hole = o => ({ rise: o.w / 2, n: 6, fan: .5, dp: .3, ...o });

/** wall from v0 up to `top` (a height or a line of points) with arched holes */
export function wall(F, u0, u1, v0, top, holes, col, mat = M.BRICK, d = 0) {
  const us = [u0, u1]; for (const h of holes) us.push(...arcPts(h.c, h.top, h.w, h.rise, h.n).map(p => p[0])); if (typeof top !== 'number') us.push(...top.map(p => p[0]));
  const l = us.filter(u => u >= u0 - 1e-6 && u <= u1 + 1e-6).sort((a, b) => a - b).filter((u, i, a) => !i || u - a[i - 1] > .004); l[0] = u0; l[l.length - 1] = u1; if (F.round) for (let i = l.length - 2; i >= 0; i--) { const n = ceil((l[i + 1] - l[i]) / F.R / F.bend), a = l[i], g = (l[i + 1] - a) / n; for (let k = n - 1; k > 0; k--) l.splice(i + 1, 0, a + g * k); }
  const cut = [[], F.round ? [] : [...new Set([...holes.flatMap(h => [h.sill, h.top + h.rise]), typeof top === 'number' ? top : min(...top.map(p => p[1]))])].sort((a, b) => a - b)].map(levels => {
    const out = [], add = (a, b, lo, hi) => { let [p, q] = lo; for (const v of levels) if (v > max(p, q) + .004 && v < min(...hi) - .004) { put(a, b, p, q, v, v); p = q = v; } put(a, b, p, q, ...hi); };
    const put = (a, b, p, q, y, z) => { const o = F.round ? 0 : out.findLast(o => abs(o[1] - a) < 1e-9 && o[2] === o[3] && p === q && o[4] === o[5] && y === z && o[2] === p && o[4] === y); if (o) o[1] = b; else out.push([a, b, p, q, y, z]); };
    for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], m = (a + b) / 2, t = u => heightAt(top, u); let lo = [v0, v0];
      for (const h of holes.filter(h => abs(m - h.c) < h.w / 2).sort((p, q) => p.sill - q.sill)) { if (h.sill > lo[0] + .004) add(a, b, lo, [h.sill, h.sill]); const y = u => h.top + h.rise * sqrt(max(0, 1 - ((u - h.c) / (h.w / 2)) ** 2)); lo = [y(a), y(b)]; }
      if (t(m) > (lo[0] + lo[1]) / 2 + .004) add(a, b, lo, [max(lo[0], t(a)), max(lo[1], t(b))]); }
    return out; }).sort((a, b) => a.length - b.length)[0];
  for (const [a, b, p, q, y, z] of cut) patch(F, [a, p, d], [b, q, d], [b, z, d], [a, y, d], col, mat);
}
const half = (h, v) => { const m = h.w / 2 + (h.jamb || 0), r = h.w / 2 + (h.jamb || 0) + h.fan; return v < h.sill - .02 || v > h.top + r ? 0 : v < h.top ? m : sqrt(max(0, r * r - (v - h.top) ** 2)); };
/** heights of the dark courses */
export const courses = (v0, v1) => { const o = []; for (let k = 0; ; k++) { const v = 2.66 + .6 * k; if (v > v1 - .1) return o; if (v > v0 + .04) o.push(v); } };
/** dark courses of brick, broken by the holes and the rays round them */
export function stripes(F, u0, u1, v0, v1, holes, col, d = .012, T = .125, lid) {
  if (F.round) d += F.R * F.bend ** 2 * .14; // pieces of a drum are straight: keep them clear of the wall
  for (const v of courses(v0, v1)) { let free = [[u0, u1]]; if (lid) { let a = u0, b = u1; while (a < b && heightAt(lid, a) < v + T) a += .1; while (b > a && heightAt(lid, b) < v + T) b -= .1; free = [[a, b]]; } for (const h of holes) { const s = half(h, v + T / 2); if (s) free = free.flatMap(([a, b]) => [[a, min(b, h.c - s)], [max(a, h.c + s), b]]); }
    for (const [a, b] of free) if (b - a > .07) { const n = F.round ? ceil((b - a) / F.R / F.bend) : 1; for (let k = 0; k < n; k++) patch(F, [a + (b - a) * k / n, v, d], [a + (b - a) * (k + 1) / n, v, d], [a + (b - a) * (k + 1) / n, v + T, d], [a + (b - a) * k / n, v + T, d], col, M.BRICK); } }
}
/** rays of dark brick round an arch: from r0 out to r1, or up to the line `lid` and between the edges u0 and u1 */
export function rays(F, c, y, r0, r1, n, col, o = {}) {
  const { lid, u0 = -1e9, u1 = 1e9, T = .13, d = .013 + (F.round ? F.R * F.bend ** 2 * .14 : 0), from = .06 } = o; for (let k = 0; k < n; k++) { const a = PI * (1 - from) - (PI * (1 - 2 * from)) * k / (n - 1), x = cos(a), z = sin(a); let r = r1;
    if (lid) { r = r0; while (r < 30) { const u = c + x * (r + .1), v = y + z * (r + .1); if (u < u0 || u > u1 || v > heightAt(lid, u) - .07) break; r += .05; } } if (r - r0 < .12) continue; const t = T / 2, p = (q, s) => [c + x * q + z * s, y + z * q - x * s, d]; F.quad(p(r0, t), p(r, t), p(r, -t), p(r0, -t), null, col, M.BRICK); }
}
/** inside faces of a hole */
export function reveal(F, h, col, mat = M.BRICK, open) { const l = h.c - h.w / 2, r = h.c + h.w / 2, p = arcPts(h.c, h.top, h.w, h.rise, h.n), D = -h.dp; F.quad([l, h.sill, 0], [l, h.sill, D], [l, h.top, D], [l, h.top, 0], null, col, mat); F.quad([r, h.sill, D], [r, h.sill, 0], [r, h.top, 0], [r, h.top, D], null, col, mat); if (!open) F.quad([l, h.sill, 0], [r, h.sill, 0], [r, h.sill, D], [l, h.sill, D], null, col, M.PLASTER); for (let i = 0; i + 1 < p.length; i++) F.quad([...p[i], D], [...p[i + 1], D], [...p[i + 1], 0], [...p[i], 0], null, col, mat); }
/** a flat piece that fills the shape of a hole at depth d */
export function fill(F, h, d, col, mat, e, uv) { const p = arcPts(h.c, h.top, h.w, h.rise, h.n), m = F.m, s = m.n, H = h.top + h.rise - h.sill, n = F.round ? F.N(h.c) : F.n, l = h.c - h.w / 2, V = q => m.vert(F.P(q[0], q[1], d), n, uv ? [(q[0] - l) / h.w, (q[1] - h.sill) / H] : q, col, mat, e); for (const q of [[l, h.sill], [l + h.w, h.sill], ...p.reverse()]) V(q); for (let i = 1; i + 1 < m.n - s; i++) m.i.push(s, s + i, s + i + 1); }
const nextSeed = F => F.seed = (F.seed * 7.31 + .377) % 1;
/** a stone screen with round panes, as in every window of the church */
export function tracery(F, h, col, cols, o = {}) {
  const D = -h.dp; fill(F, h, D, col, M.PLASTER); const s = nextSeed(F), l = h.c - h.w / 2, H = h.top + h.rise - h.sill, step = o.step || h.w * .9 / cols, r = step * .4, n = o.sides || 6, m = F.m, N = F.round ? F.N(h.c) : F.n, G = [h.w / 8, H / 8, 0];
  const disc = (u, v, r) => { const q = m.n; for (let k = 0; k < n; k++) { const a = (k + .5) / n * 2 * PI, x = u + cos(a) * r, y = v + sin(a) * r; m.vert(F.P(x, y, D + .014), N, [(x - l) / h.w, (y - h.sill) / H], G, M.GLASS, [0, s, 0, 0]); } for (let k = 1; k + 1 < n; k++) m.i.push(q, q + k, q + k + 1); };
  const top = h.top + h.rise, rows = Math.floor((H - .12) / step), y0 = h.sill + (H - rows * step) * .4 + step / 2, fits = (u, v, r) => v < h.top ? abs(u - h.c) + r < h.w / 2 : hypot((u - h.c) / (h.w / 2), (v - h.top) / h.rise) < 1 - r / (h.w / 2) * .95;
  for (let k = 0; k < rows; k++) { const v = y0 + k * step; let any = false; for (let i = 0; i < cols; i++) { const u = h.c + (i - (cols - 1) / 2) * step; if (fits(u, v, r)) { disc(u, v, r); any = true; } } if (!any && cols % 2 === 0 && fits(h.c, v - step * .1, r)) disc(h.c, v - step * .1, r); }
}
/** the lattice of crossing arcs in the lower windows of the bell tower */
export function lattice(F, h, col) { const s = nextSeed(F), H = h.top + h.rise - h.sill, D = -h.dp; fill(F, h, D, [h.w / 8, H / 8, 0], M.GLASS, [0, s, 0, 0], true); const l = h.c - h.w / 2 + .05, r = h.c + h.w / 2 - .05, n = max(2, round((H - .1) / h.w * 1.15)), t = .05, S = H / n, bar = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], L = hypot(x, y), p = [-y / L * t, x / L * t], g = D + .05; F.quad([a[0] - p[0], a[1] - p[1], g], [b[0] - p[0], b[1] - p[1], g], [b[0] + p[0], b[1] + p[1], g], [a[0] + p[0], a[1] + p[1], g], null, col, M.PLASTER); };
  for (let k = 0; k < n; k++) { const v = h.sill + k * S, w = v + S, up = min(w, h.top + h.rise * .75), q = (w - up) ? .22 : 0; for (const [a, b, c] of [[l, r, 1], [r, l, -1]]) { const e = b - c * q * h.w, mx = (a + e) / 2 - c * .09, my = (v + up) / 2 + .09; bar([a, v], [mx, my]); bar([mx, my], [e, up]); } if (k) bar([l, v], [r, v]); }
  F.box(l - .05, h.sill, l + .04, h.top, D, D + .08, col, M.PLASTER, undefined, 'r'); F.box(r - .04, h.sill, r + .05, h.top, D, D + .08, col, M.PLASTER, undefined, 'l'); F.ring(h.c, h.top, h.w - .16, h.rise - .08, .08, D + .08, col, M.PLASTER, undefined, D); }
/** louvred shutters of the belfry */
export function louvres(F, h, col) { const D = -h.dp; fill(F, h, D, mul(col, .62), M.PAINT); const n = round((h.top + h.rise * .55 - h.sill) / .29); for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const v = h.sill + .06 + k * .29, w = v > h.top ? sqrt(max(0, 1 - ((v + .24 - h.top) / h.rise) ** 2)) : 1, a = h.c + (s < 0 ? -(h.w / 2 - .05) * w : .04), b = h.c + (s < 0 ? -.04 : (h.w / 2 - .05) * w); F.quad([a, v, D + .1], [b, v, D + .1], [b, v + .24, D + .02], [a, v + .24, D + .02], null, col, M.PAINT); } F.box(h.c - .04, h.sill, h.c + .04, h.top + h.rise - .03, D, D + .12, col, M.PAINT, undefined, 'lr'); }

/** flat moulding round an arch: front and outer edge */
export function hoop(F, c, y, w, t, d, col, n = 6, flat) { const a = arcPts(c, y, w, w / 2, n), b = arcPts(c, y, w + 2 * t, w / 2 + t, n); for (let k = 0; k < n; k++) { F.quad([...a[k], d], [...a[k + 1], d], [...b[k + 1], d], [...b[k], d], null, col, M.PLASTER); if (!flat) F.quad([...b[k], d], [...b[k + 1], d], [...b[k + 1], 0], [...b[k], 0], null, col, M.PLASTER); } }
/** offset points of a line: n metres to its upper side */
const shift = (p, n) => p.map((q, i) => { const a = p[max(0, i - 1)], b = p[min(p.length - 1, i + 1)], e = (x, y) => { const l = hypot(y[0] - x[0], y[1] - x[1]) || 1; return [-(y[1] - x[1]) / l, (y[0] - x[0]) / l]; }, m = i ? e(a, q) : e(q, b), k = i < p.length - 1 ? e(q, b) : m, s = [m[0] + k[0], m[1] + k[1]], dd = max(.45, (s[0] * k[0] + s[1] * k[1])); return [q[0] + s[0] / dd * n, q[1] + s[1] / dd * n]; });
/** a moulding along a line of points. prof = [[d, n, colour and material of the band above], ...] from bottom to top; l, r: how much the ends grow with d (1 at a square outer corner); caps: 'l' or 'r', the end to close;
 *  under: another line for the lower mouldings, with as many points */
export function sweep(F, path, prof, col, o = {}) { const { l = 0, r = 0, mat = M.PLASTER, caps, under } = o, L = prof.map(([d, n]) => shift(under && n < -.65 ? under : path, n).map((p, i, a) => [p[0] + (i === 0 ? -l * d : i === a.length - 1 ? r * d : 0), p[1], d]));
  for (let k = 0; k + 1 < L.length; k++) for (let i = 0; i + 1 < path.length; i++) F.quad(L[k][i], L[k][i + 1], L[k + 1][i + 1], L[k + 1][i], null, prof[k][2] || col, prof[k][3] ?? mat);
  if (caps) for (const [i, s] of [caps === 'l' ? [0, 1] : [path.length - 1, 0]]) { for (let k = 0; k + 1 < L.length; k++) { const a = L[k][i], b = L[k + 1][i], z = q => [q[0], q[1], 0]; s ? F.quad(z(a), a, b, z(b), null, col, mat) : F.quad(a, z(a), z(b), b, null, col, mat); } } }
/** point s metres along a line, n above it */
const walk = path => { const S = [0]; for (let i = 0; i + 1 < path.length; i++) S.push(S[i] + hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1])); return { L: S.at(-1), at: (s, n) => { let i = 0; while (i < path.length - 2 && S[i + 1] < s) i++; const [a, b] = [path[i], path[i + 1]], l = S[i + 1] - S[i] || 1, t = (s - S[i]) / l, x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l; return [a[0] + (b[0] - a[0]) * t - y * n, a[1] + (b[1] - a[1]) * t + x * n]; } }; };
/** small blocks under a cornice; lite: only their sloping fronts, for the finer rows */
export function blocks(F, path, n0, n1, d0, d1, step, w, col, taper = 0, lite) { if (F.rear) { step *= 1.6; w *= 1.6; lite = 1; } const k = walk(path), N = max(1, round(k.L / step / (lite ? 1.4 : 1.15))); w *= lite ? 1.3 : 1.1; for (let i = 0; i < N; i++) { const s = (i + .5) * k.L / N, a = k.at(s - w / 2, n0), b = k.at(s + w / 2, n0), c = k.at(s + w / 2, n1), e = k.at(s - w / 2, n1), g = lite ? d0 + (d1 - d0) * .5 : d1 - taper; F.quad([...a, g], [...b, g], [...c, d1], [...e, d1], null, col, M.PLASTER); if (lite) continue; F.quad([...a, d0], [...b, d0], [...b, g], [...a, g], null, col, M.PLASTER); F.quad([...a, d0], [...a, g], [...e, d1], [...e, d0], null, col, M.PLASTER); F.quad([...b, g], [...b, d0], [...c, d0], [...c, d1], null, col, M.PLASTER); } }
/** a running scroll with leaves between two heights of a frieze */
export function scroll(F, path, n0, n1, d, col, step = 1.5) { if (F.rear) return; const k = walk(path), N = max(1, round(k.L / step)), P = k.L / N, m = (n0 + n1) / 2, A = (n1 - n0) * .3, t = .04, q = 4; for (let i = 0; i < N * q; i++) { const s0 = i * P / q, s1 = (i + 1) * P / q, y0 = m + A * sin(s0 / P * 2 * PI), y1 = m + A * sin(s1 / P * 2 * PI); F.quad([...k.at(s0, y0 - t), d], [...k.at(s1, y1 - t), d], [...k.at(s1, y1 + t), d], [...k.at(s0, y0 + t), d], null, col, M.PLASTER); }
  for (let i = 0; i < N * 2; i++) { const s = (i + .5) * P / 2, g = i % 2 ? 1 : -1, y = m + g * A * .55, w = P * .13, h = (n1 - n0) * .2; F.quad([...k.at(s - w, y), d + .01], [...k.at(s, y - h), d + .01], [...k.at(s + w, y), d + .01], [...k.at(s, y + h), d + .01], null, col, M.PLASTER); } }
/** upright leaves of the heavy cornice */
export function leaves(F, path, n0, n1, d, col, step = .42) { if (F.rear) step *= 2; const k = walk(path), N = max(1, round(k.L / step)); for (let i = 0; i < N; i++) { const s = (i + .5) * k.L / N, w = step * .36, h = n1 - n0; F.quad([...k.at(s, n0), d], [...k.at(s + w, n0 + h * .65), d + .08], [...k.at(s, n1), d + .02], [...k.at(s - w, n0 + h * .65), d + .08], null, col, M.PLASTER); } }

/** round column with base and capital, seen from all sides */
export function column(F, u, d, v0, v1, r, col, seg = 8, cap = r * 2.6) { const h = v1 - v0; F.m.lathe(F.P(u, v0, d), [[r * 1.4, 0], [r, r * 1.1], [r * .93, h - cap], [r * 1.45, h]], seg, col, M.PLASTER); }
/** column against a wall: only the half that shows. plain: without a base, for the drums high up */
export function shaft(F, u, d, v0, v1, r, col, plain) { if (plain && F.rear) return; const h = v1 - v0, cap = r * 2.6, prof = plain ? [[r, 0], [r, h - cap], [r * 1.6, h]] : [[r * 1.45, 0], [r, r * 1.1], [r * .95, h - cap], [r * 1.5, h]], n = plain ? 2 : 3, m = F.m, s = m.n, K = prof.length, o = F.P(u, 0, 0), q = F.P(u, 0, 1), z = [q[0] - o[0], q[2] - o[2]];
  for (let j = 0; j <= n; j++) { const a = (j / n - .5) * PI * 1.36, x = sin(a), y = cos(a), N = [x * z[1] + y * z[0], 0, -x * z[0] + y * z[1]]; for (const [R, t] of prof) { const p = F.P(u, v0 + t, d); m.vert([p[0] + N[0] * R, p[1], p[2] + N[2] * R], N, [a * r, t], col, M.PLASTER); } }
  for (let j = 0; j < n; j++) for (let k = 0; k + 1 < K; k++) { const p = s + j * K + k, q = p + K; m.i.push(p, q, q + 1, p, q + 1, p + 1); } }
/** surface of revolution with soft shading; a0, a1: part of the turn, angles as on a Round */
export function dome(m, at, c, y, prof, seg, col, mat, a0 = 0, a1 = 2 * PI) { const s = m.n, K = prof.length, nr = prof.map((_, k) => { const a = prof[max(0, k - 1)], b = prof[min(K - 1, k + 1)]; return norm([b[1] - a[1], a[0] - b[0], 0]); }), o = at(0, 0); let l = 0; const len = prof.map((p, k) => l += k ? hypot(p[0] - prof[k - 1][0], p[1] - prof[k - 1][1]) : 0);
  for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg, w = at(sin(a), cos(a)), n = [w[0] - o[0], w[1] - o[1]]; prof.forEach(([r, h], k) => { const p = at(c[0] + sin(a) * r, c[1] + cos(a) * r); m.vert([p[0], y + h, p[1]], [n[0] * nr[k][0], nr[k][1], n[1] * nr[k][0]], [a * prof[0][0], len[k]], col, mat); }); }
  for (let j = 0; j < seg; j++) for (let k = 0; k + 1 < K; k++) { const p = s + j * K + k, q = p + K; m.i.push(p, q, q + 1, p, q + 1, p + 1); } }
/** raised ribs on a dome; flat: only a strip */
export function ribs(m, at, c, y, prof, n, w, h, col, mat, a0 = 0, a1 = 2 * PI, off = .5, flat) { const V = (a, r, y1, s) => { const p = at(c[0] + sin(a) * r + cos(a) * s, c[1] + cos(a) * r - sin(a) * s); return [p[0], y + y1, p[1]]; };
  for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + off) / n; for (let k = 0; k + 1 < prof.length; k++) { const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], l = hypot(r1 - r0, y1 - y0), x = (y1 - y0) / l * h, z = (r0 - r1) / l * h, W0 = min(w, r0 * .11), W1 = min(w, r1 * .11), T = (s, e) => V(a, (e ? r1 : r0) + x, (e ? y1 : y0) + z, s * (e ? W1 : W0)), B = (s, e) => V(a, e ? r1 : r0, e ? y1 : y0, s * (e ? W1 : W0) * 1.5); if (flat) { m.quad(T(-1, 0), T(1, 0), T(1, 1), T(-1, 1), null, col, mat); continue; } m.quad(B(-1, 0), T(0, 0), T(0, 1), B(-1, 1), null, col, mat); m.quad(T(0, 0), B(1, 0), B(1, 1), T(0, 1), null, col, mat); } } }
/** gilt neck, ball and three-barred cross; the bars run across the church, the lower one is higher on the left as seen from the boulevard */
export function crossOn(m, at, c, y, H, col, r = H * .085, simple) { const o = at(...c), p = [o[0], y, o[1]]; m.lathe(p, [[r * 1.7, -.04], [r * 1.1, r * .5], [r * .55, r * 1.3]], 8, col, M.GOLD); const b = r * 2.3; m.lathe(p, Array.from({ length: 6 }, (_, k) => [max(.01, r * sin(PI * k / 5)), b - r * cos(PI * k / 5)]), 8, col, M.GOLD);
  const y0 = b + r * .9, h = H - y0, t = h * .032, w = h * .3, q = at(0, 1), z = at(0, 0), F = new Face(m, [o[0] + q[0] - z[0], o[1] + q[1] - z[1]], [o[0] - q[0] + z[0], o[1] - q[1] + z[1]], y), B = (a, e, w) => { for (const [f, g] of [[F, 1], [new Face(m, F.P(2, 0, 0).filter((_, i) => i !== 1), F.a, y), -1]]) { const P = ([u, v], d) => [1 + g * u, v, d], x = e[0] - a[0], yy = e[1] - a[1], l = hypot(x, yy), nx = -yy / l * w, ny = x / l * w, A = [a[0] - nx, a[1] - ny], C = [e[0] - nx, e[1] - ny], D = [e[0] + nx, e[1] + ny], E = [a[0] + nx, a[1] + ny], c4 = g > 0 ? [A, C, D, E] : [C, A, E, D]; f.quad(...c4.map(p => P(p, t)), null, col, M.GOLD); f.quad(P(c4[3], t), P(c4[2], t), P(c4[2], 0), P(c4[3], 0), null, col, M.GOLD); f.quad(P(c4[0], 0), P(c4[1], 0), P(c4[1], t), P(c4[0], t), null, col, M.GOLD); f.quad(P(c4[1], t), P(c4[1], 0), P(c4[2], 0), P(c4[2], t), null, col, M.GOLD); f.quad(P(c4[0], 0), P(c4[0], t), P(c4[3], t), P(c4[3], 0), null, col, M.GOLD); } };
  B([0, y0], [0, H], t); if (simple) return B([-w * .8, y0 + h * .62], [w * .8, y0 + h * .62], t); B([-w, y0 + h * .66], [w, y0 + h * .66], t * .98); B([-w * .5, y0 + h * .85], [w * .5, y0 + h * .85], t * .98); B([-w * .52, y0 + h * .33], [w * .52, y0 + h * .2], t * .98); }
