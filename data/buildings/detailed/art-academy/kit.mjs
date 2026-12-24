// Gothic brickwork for the Art Academy: flat shapes with real holes, pointed arches, tracery, lattice, copings and pinnacles, all drawn on a Face
// (u along the wall, v up, d out of it). Outlines run counter-clockwise as seen from the street.
import { M, Mesh, hex } from '../../../../tools/geom.mjs'; import { Face } from '../../../../tools/face.mjs';
const { PI, sin, cos, atan2, hypot, max, min, round, floor } = Math;
export const C = { BRICK: hex('#a4553c'), DEEP: hex('#8b4631'), GLAZED: hex('#46372f'), GREY: hex('#77766f'), CREAM: hex('#e9dfc9'), SAND: hex('#c9bd9f'), WHITE: hex('#e6e4dc'), STONE: hex('#6a625d'), SILL: hex('#4a413d'), FRAME: hex('#35261e'), ROOF: hex('#66776d'), GUTTER: hex('#39413d'), COPPER: hex('#7fa594'), LEAD: hex('#575256'), PALE: hex('#b9ab98'), DARK: [.02, .02, .022] };
export const lerp = (a, b, t) => a + (b - a) * t, steps = (a, b, n) => Array.from({ length: n + 1 }, (_, k) => lerp(a, b, k / n));
export const rect = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
export const circle = (c, v, r, n = 16) => Array.from({ length: n }, (_, k) => [c + cos(k / n * 2 * PI) * r, v + sin(k / n * 2 * PI) * r]);
/** the curve of an arch from right to left; p: pointed, otherwise a flat round arch. n pieces on each side */
export function curve(c, w, top, h, p, n = 4) {
  const a = w / 2, out = []; if (h < .02) return [[c + a, top], [c - a, top]];
  if (p) { const R = (a * a + h * h) / (2 * a), o = a - R, e = atan2(h, -o); for (let k = 0; k <= n; k++) { const t = e * k / n; out.push([c + o + cos(t) * R, top + sin(t) * R]); } out[n] = [c, top + h]; for (let k = n - 1; k >= 0; k--) out.push([2 * c - out[k][0], out[k][1]]); return out; }
  const R = (a * a + h * h) / (2 * h), y = top + h - R, e = Math.asin(min(1, a / R)); for (let k = 0; k <= 2 * n; k++) { const t = e * (1 - k / n); out.push([c + sin(t) * R, y + cos(t) * R]); } return out;
}
/** an opening: sill, jambs and arch */
export const arch = (c, w, sill, top, h, p = 0, n = 4) => [[c - w / 2, sill], [c + w / 2, sill], ...curve(c, w, top, h, p, n)];
export const loop = r => [...r.slice(1), r[0]]; // from the right end of the sill round to the left
const lengths = q => { const s = [0]; for (let k = 1; k < q.length; k++) s.push(s[k - 1] + hypot(q[k][0] - q[k - 1][0], q[k][1] - q[k - 1][1])); return s; };
const along = (q, s, t) => { const x = t * s.at(-1); let k = 1; while (k < s.length - 1 && s[k] < x) k++; const f = (x - s[k - 1]) / (s[k] - s[k - 1] || 1); return [lerp(q[k - 1][0], q[k][0], f), lerp(q[k - 1][1], q[k][1], f)]; };

export class Gothic {
  constructor(mesh) { this.m = mesh; this.s = .213; }
  next() { return this.s = (this.s * 7.31 + .377) % 1; }
  /** a flat shape; rings: the outline, then the holes */
  poly(f, rings, d, col, mat = M.BRICK) {
    const t = new Mesh(), m = this.m, s = m.n; t.polygon(rings.map(r => r.map(([u, v]) => [u, -v])), 0, col, mat);
    for (let i = 0; i < t.v.length; i += 14) { const u = t.v[i], v = -t.v[i + 2]; m.vert(f.P(u, v, d), f.n, [u, v], col, mat); } for (const i of t.i) m.i.push(i + s);
  }
  /** the thickness of a shape between depths a (behind) and b (in front); inside: the sides of a hole */
  rim(f, r, a, b, col, mat = M.BRICK, inside = false, open = false) { const q = inside ? [...r].reverse() : r, n = q.length - (open ? 1 : 0); let s = 0; for (let k = 0; k < n; k++) { const p = q[k], o = q[(k + 1) % q.length], l = hypot(o[0] - p[0], o[1] - p[1]); if (l < .004) continue; f.quad([...p, a], [...o, a], [...o, b], [...p, b], [[s, 0], [s + l, 0], [s + l, b - a], [s, b - a]], col, mat); s += l; } }
  /** the back of a shape, for what is seen against the sky */
  back(f, ring, d, col = C.DEEP, mat = M.BRICK) { const q = new Face(this.m, [f.P(f.L, 0, d)[0], f.P(f.L, 0, d)[2]], [f.P(0, 0, d)[0], f.P(0, 0, d)[2]], f.y); this.poly(q, [ring.map(([u, v]) => [f.L - u, v]).reverse()], 0, col, mat); }
  slab(f, rings, a, b, col, mat = M.BRICK) { this.poly(f, rings, b, col, mat); this.rim(f, rings[0], a, b, col, mat); for (const h of rings.slice(1)) this.rim(f, h, a, b, col, mat, true); }
  /** a sunk field: the sides of the hole and its back */
  sunk(f, r, depth, col = C.CREAM, mat = M.PLASTER, d = 0) { this.rim(f, r, d - depth, d, C.BRICK, M.BRICK, true); this.poly(f, [r], d - depth, col, mat); }
  /** a band along an open line, from q to its wider twin o; dark: only every second piece, like the glazed bricks round the windows */
  band(f, q, o, d, col, n = 0, mat = M.BRICK) {
    if (!n) { for (let k = 0; k + 1 < q.length; k++) f.quad([...q[k + 1], d], [...q[k], d], [...o[k], d], [...o[k + 1], d], null, col, mat); return; }
    const a = lengths(q), b = lengths(o); for (let k = 0; k < n; k += 2) { const t = k / n, e = (k + 1) / n; f.quad([...along(q, a, e), d], [...along(q, a, t), d], [...along(o, b, t), d], [...along(o, b, e), d], null, col, mat); }
  }
  glass(f, u0, v0, u1, v1, d, kind = 0, mirror = 0) { f.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], [[0, 0], [1, 0], [1, 1], [0, 1]], [min(1, (u1 - u0) / 8), min(1, (v1 - v0) / 8), kind / 4], M.GLASS, [mirror, this.next(), 0, 0]); }
  bar(f, u0, v0, u1, v1, d, col = C.FRAME, sides = '') { f.box(u0, v0, u1, v1, d, d + .06, col, M.WOOD, undefined, sides); }
  /**
   * A window in moulded brick. Returns the hole for the wall. c, w, sill, top (where the arch begins), h (rise); p: pointed hood above a flat-arched window;
   * t: width of the moulding; lite: fewer pieces for the back of the house; n: uprights + 1; cross: heights of the bars, 0..1
   */
  window(f, o) {
    const { c, w, sill, top, h = .3, p = 0, ph = .95, t = .2, lite = false, n = 3, cross = [.36, .74], tym = C.CREAM, kind = 0, fine = false } = o, q = fine ? 3 : 2, D1 = .14, D2 = lite ? .26 : .36;
    const out = p ? arch(c, w + 2 * t, sill, top, ph, 1, q + 1) : arch(c, w + 2 * t, sill, top, h + t, 0, q), inn = arch(c, w, sill, top, h, 0, q), l = c - w / 2, r = c + w / 2, H = top + h;
    if (lite) { this.rim(f, out, -D2, 0, C.DEEP, M.BRICK, true); this.glass(f, l - t, sill, r + t, H + t + (p ? ph : 0), -D2, kind); }
    else {
      this.rim(f, loop(out), -D1, 0, C.DEEP, M.BRICK, true, true); this.poly(f, [[...out.slice(0, 1), [l, sill], ...inn.slice(2).reverse(), [r, sill], ...out.slice(1)]], -D1, C.BRICK); this.rim(f, [...inn.slice(1), inn[0]], -D2, -D1, C.DEEP, M.BRICK, true, true);
      const a = arch(c, w, sill, top, p ? ph - t * 1.2 : h, p, q + 1), b = arch(c, w + 2 * t - .04, sill, top, p ? ph - .02 : h + t - .02, p, q + 1); this.band(f, [...a.slice(1), a[0]], [...b.slice(1), b[0]], -D1 + .012, C.GLAZED, round((2 * (H - sill) + w) / (fine ? .4 : .5)) | 1);
      if (p) { const e = curve(c, w - .08, top + h * .2, ph - t - .1, 1, q + 1), g = curve(c, w - .08, top + .13, h, 0, q); this.poly(f, [[...e, ...g.reverse()]], -D1 + .015, tym, M.PLASTER); }
      this.glass(f, l, sill, r, H, -D2, kind); this.band(f, curve(c, w + 2 * t, top, p ? ph : h + t, p, q + 1), curve(c, w + 2 * t + .16, top, (p ? ph : h + t) + .11, p, q + 1), .014, C.GLAZED); }
    const hi = u => { const x = min(1, Math.abs(u - c) / (w / 2)); return top + h * (1 - x * x); }, d = -D2 + .004; for (let k = 0; k <= n; k++) { const u = lerp(l + .035, r - .035, k / n); this.bar(f, u - .035, sill, u + .035, hi(u), d); }
    for (const k of cross) this.bar(f, l, lerp(sill, H, k) - .035, r, lerp(sill, H, k) + .035, d + .008); this.bar(f, l, sill, r, sill + .07, d + .008);
    // sloping sill of dark glazed tiles
    const x0 = c - w / 2 - t, x1 = c + w / 2 + t, y = sill - (fine ? .3 : 0); if (fine) f.wall(x0, y - .2, x1, sill - .02, C.SILL, M.ROOF_TILE, undefined, .09); f.quad([x0, sill - (fine ? .02 : .22), .1], [x1, sill - (fine ? .02 : .22), .1], [x1, sill + .04, -D1], [x0, sill + .04, -D1], null, C.SILL, M.ROOF_TILE); f.box(x0 - .04, y - .3, x1 + .04, y - .2, 0, .1, C.SILL, M.BRICK, undefined, 'lrb');
    return out;
  }
  /** two or three lights under one flat brick arch, with plaster above them and brick posts between */
  group(f, o) {
    const { c, w, sill, top, h = .45, n = 2, lh = .55, p = 1, tym = C.CREAM, t = .22, kind = 0 } = o, D = .2, out = arch(c, w + 2 * t, sill, top, h + t, 0, 4), post = .2, s = (w - post * (n - 1)) / n, holes = [];
    for (let k = 0; k < n; k++) holes.push([c - w / 2 + s / 2 + k * (s + post), top - (n === 3 && k === 1 ? 0 : .12)]);
    const L = holes.map(([x, y]) => arch(x, s, sill + .01, y - lh * .55, lh, p, 3)); this.rim(f, out, -D, 0, C.DEEP, M.BRICK, true); const edge = arch(c, w + 2 * t, sill, top, h + t, 0, 4); this.poly(f, [edge, ...L], -D, C.BRICK); for (const a of L) this.rim(f, a, -D - .22, -D, C.DEEP, M.BRICK, true);
    const lid = [...curve(c, w, top - .1, h, 0, 4)], low = top - .3; if (tym) { const pts = [...lid]; pts.push([c - w / 2, low]); for (let k = 0; k < n; k++) { const e = curve(holes[k][0], s + .12, holes[k][1] - lh * .55, lh + .09, p, 3).reverse().filter(q => q[1] > low); pts.push([e[0][0], low], ...e, [e.at(-1)[0], low]); } pts.push([c + w / 2, low]); this.poly(f, [pts], -D + .014, tym, M.PLASTER); }
    const a = arch(c, w, sill, top, h, 0, 4), b = arch(c, w + 2 * t - .04, sill, top, h + t - .02, 0, 4); this.band(f, [...a.slice(1), a[0]], [...b.slice(1), b[0]], -D + .026, C.GLAZED, round((2 * (top - sill) + w) / .3) | 1); this.band(f, curve(c, w + 2 * t, top, h + t, 0, 4), curve(c, w + 2 * t + .18, top, h + t + .12, 0, 4), .014, C.GLAZED);
    for (const [x, y] of holes) { const l = x - s / 2, r = x + s / 2, d = -D - .216; this.glass(f, l, sill, r, y + lh * .5, d - .004, kind); for (const u of [l + .03, x, r - .03]) this.bar(f, u - .03, sill, u + .03, u === x ? y + lh * .4 : y - lh * .5, d); for (const k of [.36, .72]) this.bar(f, l, lerp(sill, y, k) - .03, r, lerp(sill, y, k) + .03, d + .008); }
    const x0 = c - w / 2 - t, x1 = c + w / 2 + t; f.quad([x0, sill - .22, .1], [x1, sill - .22, .1], [x1, sill + .04, -D], [x0, sill + .04, -D], null, C.SILL, M.ROOF_TILE); f.box(x0 - .04, sill - .3, x1 + .04, sill - .2, 0, .1, C.SILL, M.BRICK, undefined, 'lrb'); return out;
  }
  /** a great window of the hall: lights: [centre, width, top, rise], eyes: [u, v, radius] */
  tracery(f, c, w, sill, top, h, lights, eyes, t = .4) {
    const D = .3, out = arch(c, w + 2 * t, sill, top, h + t * 1.25, 1, 5), inn = arch(c, w, sill, top, h, 1, 5), D2 = .52; this.rim(f, loop(out), -D * .5, 0, C.DEEP, M.BRICK, true, true); const mid = arch(c, w + t, sill, top, h + t * .62, 1, 5);
    this.band(f, loop(mid), loop(out), -D * .5, C.BRICK); this.band(f, loop(mid), loop(out), -D * .5 + .012, C.GLAZED, round((2 * (top - sill) + 2 * h) / .34) | 1); this.rim(f, loop(mid), -D, -D * .5, C.DEEP, M.BRICK, true, true); this.band(f, loop(inn), loop(mid), -D, C.BRICK); this.rim(f, loop(inn), -D2, -D, C.DEEP, M.BRICK, true, true);
    const holes = [...lights.map(([x, s, y, r]) => arch(x, s, sill + .02, y, r, 1, 3)), ...eyes.map(e => circle(...e, 14))]; this.poly(f, [inn, ...holes], -D - .1, C.DEEP); for (const q of holes) this.rim(f, q, -D2, -D - .1, C.DEEP, M.BRICK, true);
    for (const e of eyes) { const a = circle(e[0], e[1], e[2], 14), b = circle(e[0], e[1], e[2] + .09, 14); this.band(f, [...a, a[0]], [...b, b[0]], -D - .06, C.BRICK); this.rim(f, b, -D - .1, -D - .06, C.BRICK); }
    this.glass(f, c - w / 2, sill, c + w / 2, top + h, -D2, 2, .35); for (const [x, s, y] of lights) { for (const v of [sill + (y - sill) * .33, sill + (y - sill) * .64, y - .12]) this.bar(f, x - s / 2, v - .03, x + s / 2, v + .03, -D2 + .004); }
    // white stone capitals where the arches begin
    const us = [c - w / 2, ...lights.slice(1).map(([x, s], k) => (x - s / 2 + lights[k][0] + lights[k][1] / 2) / 2), c + w / 2]; us.forEach((u, k) => { const e = k === 0 || k === us.length - 1 ? .2 : .15; f.box(u - e, top - .2, u + e, top - .02, -D - .1, -D + .05, C.WHITE, M.PLASTER); }); return out;
  }
  /** openwork of glazed brick: slanting bars cut to the outline r */
  lattice(f, r, pitch, width, d, col = C.GLAZED, mat = M.BRICK) {
    const k = Math.SQRT1_2; for (const s of [1, -1]) { const key = ([u, v]) => (u * s + v) * k, ks = r.map(key), lo = floor(min(...ks) / pitch); // lines u*s + v = const
      for (let i = lo; i * pitch < max(...ks); i++) { const q = (i + .5) * pitch, hit = []; r.forEach((p, j) => { const o = r[(j + 1) % r.length], a = key(p) - q, b = key(o) - q; if (a * b < 0) { const t = a / (a - b); hit.push([lerp(p[0], o[0], t), lerp(p[1], o[1], t)]); } }); hit.sort((a, b) => a[0] - b[0]);
        for (let j = 0; j + 1 < hit.length; j += 2) { const [a, b] = [hit[j], hit[j + 1]]; if (b[0] - a[0] < .05) continue; const n = [-(b[1] - a[1]), b[0] - a[0]], l = hypot(...n), e = [n[0] / l * width / 2, n[1] / l * width / 2], z = d + (s > 0 ? 0 : .011); f.quad([a[0] - e[0], a[1] - e[1], z], [b[0] - e[0], b[1] - e[1], z], [b[0] + e[0], b[1] + e[1], z], [a[0] + e[0], a[1] + e[1], z], null, col, mat); } } }
  }
  /** toothed white corner stones; side 1: the corner is on the left of the wall, -1: on the right */
  quoins(f, u, side, v0, v1, gaps = 1, wide = .52) { let v = v0 + .1, k = 0; while (v + .2 < v1) { const run = 6 + floor(this.next() * 6); for (let i = 0; i < run && v + .2 < v1; i++, k++) { const w = k % 2 ? .3 : wide + (k % 4) * .06; f.box(side > 0 ? u : u - w, v, side > 0 ? u + w : u, v + .185, 0, .016, C.WHITE, M.PLASTER, undefined, ''); v += .2; } if (gaps) v += .42; } }
  /** pointed arches on corbels with plaster behind, a row of diamonds, and the gutter */
  frieze(f, u0, u1, v, gutter = true) {
    const n = max(2, round((u1 - u0) / .7)), s = (u1 - u0) / n, V = v - 1.52; f.wall(u0, V + .2, u1, V + .56, C.CREAM, M.PLASTER, undefined, .012); const p = [[u0, V + .62], [u0, V + .2]]; for (let k = 0; k < n; k++) { const a = u0 + k * s; p.push([a + .08, V + .2], [a + s * .2, V + .38], [a + s / 2, V + .53], [a + s * .8, V + .38], [a + s - .08, V + .2]); } p.push([u1, V + .2], [u1, V + .62]); this.poly(f, [p], .1, C.GLAZED); this.rim(f, p.slice(1, -1), .012, .1, C.DEEP, M.BRICK, false, true);
    f.box(u0, V + .62, u1, V + 1.1, 0, .14, C.DEEP, M.BRICK); const m = max(2, round((u1 - u0) / .44)), q = (u1 - u0) / m; for (let k = 0; k < m; k++) { const c = u0 + (k + .5) * q; f.quad([c, V + .72, .152], [c + .12, V + .86, .152], [c, V + 1, .152], [c - .12, V + .86, .152], null, C.SAND, M.PLASTER); }
    f.box(u0, V + 1.1, u1, V + 1.32, 0, .24, C.BRICK, M.BRICK); if (gutter) f.box(u0, V + 1.32, u1, V + 1.52, 0, .46, C.GUTTER, M.METAL); }
  /** a dark band with light tendrils, simplified to a row of leaves */
  scroll(f, u0, u1, v0, v1, d = .06) { f.box(u0, v0, u1, v1, 0, d, C.GLAZED, M.BRICK); const n = round((u1 - u0) / .3), s = (u1 - u0) / n, m = (v0 + v1) / 2, h = (v1 - v0) * .3; for (let k = 0; k < n; k++) { const c = u0 + (k + .5) * s, e = k % 2 ? 1 : -1; f.quad([c - .1, m - h * e, d + .011], [c + .02, m - h * .5, d + .011], [c + .1, m + h * e, d + .011], [c - .02, m + h * .5, d + .011], null, C.GREY, M.BRICK); } }
  string(f, u0, u1, v, d = .1, h = .2) { f.quad([u0, v, d], [u1, v, d], [u1, v + h * .7, 0], [u0, v + h * .7, 0], null, C.SILL, M.ROOF_TILE); f.box(u0, v - h, u1, v, 0, d, C.DEEP, M.BRICK, undefined, 'lrb'); }
  /** copper cap with a needle and ball on the point (u, v, d) of a wall */
  tip(p, r, h, rod = .8, seg = 5) { this.m.lathe(p, [[r * .6, -.17], [r * 1.25, -.16], [r * 1.25, .012]], seg, C.GLAZED, M.BRICK); this.m.lathe(p, [[r * 1.25, .012], [r * .5, h * .42], [.05, h]], seg, C.COPPER, M.ROOF_METAL); if (rod) { this.m.tube([p[0], p[1] + h, p[2]], [p[0], p[1] + h + rod, p[2]], .022, .012, 3, C.COPPER, M.METAL); this.m.lathe([p[0], p[1] + h + .06, p[2]], [[0, -.07], [.08, 0], [0, .07]], 4, C.COPPER, M.METAL); } }
  /** a square brick pier standing out of the wall, with its copper tip */
  pier(f, c, w, v0, v1, d0, d1, o = {}) { const { rod = .8, h = .75, back = true } = o; f.box(c - w / 2, v0, c + w / 2, v1, d0, d1, C.BRICK, M.BRICK); if (back) f.quad([c + w / 2, v0, d0], [c - w / 2, v0, d0], [c - w / 2, v1, d0], [c + w / 2, v1, d0], null, C.BRICK, M.BRICK); this.tip(f.P(c, v1 + .15, (d0 + d1) / 2), w * .56, h, rod); }
  /** brick piers with small caps and a rail, as on the turrets */
  crown(f, u0, u1, v, h = .95, pitch = 1.05, back = true) { const n = max(2, round((u1 - u0) / pitch)), s = (u1 - u0 - .3) / n, a = -.3, b = .1; f.box(u0, v - .3, u1, v, 0, .14, C.GLAZED, M.BRICK); f.box(u0, v, u1, v + .22, a, b, C.BRICK, M.BRICK, undefined, 't'); f.box(u0, v + h - .24, u1, v + h, a, b, C.BRICK, M.BRICK); if (back) { f.quad([u1, v + h - .24, a], [u0, v + h - .24, a], [u0, v + h, a], [u1, v + h, a], null, C.BRICK, M.BRICK); f.quad([u1, v - .2, a], [u0, v - .2, a], [u0, v + .22, a], [u1, v + .22, a], null, C.BRICK, M.BRICK); }
    for (let k = 0; k <= n; k++) { const c = u0 + .15 + k * s; f.box(c - .15, v + .2, c + .15, v + h + .02, a - .01, b + .02, C.BRICK, M.BRICK, undefined, 'lrt'); const y = v + h + .02, p = [[c - .17, y, a], [c - .17, y, b + .03], [c + .17, y, b + .03], [c + .17, y, a]], t = [c, y + .36, (a + b) / 2]; for (let i = 0; i < 4; i++) f.quad(p[i], p[(i + 1) % 4], t, t, null, C.DEEP, M.BRICK); } }
  /** white tracery gablet of the balcony, from the ledge v up */
  gablet(f, c, w, v, d, thick = true) {
    const W = C.WHITE, P = M.PLASTER, b = (a, e, t, x = .05) => { const n = [-(e[1] - a[1]), e[0] - a[0]], l = hypot(...n), k = [n[0] / l * t / 2, n[1] / l * t / 2], r = [[a[0] - k[0], a[1] - k[1]], [e[0] - k[0], e[1] - k[1]], [e[0] + k[0], e[1] + k[1]], [a[0] + k[0], a[1] + k[1]]]; for (const [z, q] of [[d + x, r]]) f.quad(...q.map(y => [...y, z]), null, W, P); f.quad(...[r[1], r[0], r[3], r[2]].map(y => [...y, d - x]), null, W, P); if (!thick) return; f.quad([...r[3], d + x], [...r[2], d + x], [...r[2], d - x], [...r[3], d - x], null, W, P); f.quad([...r[1], d + x], [...r[0], d + x], [...r[0], d - x], [...r[1], d - x], null, W, P); };
    const top = v + 1.02, h = w / 2; b([c - h, v], [c, top], .1); b([c, top], [c + h, v], .1); b([c, top - .04], [c, top + .36], .07); b([c - .13, top + .2], [c + .13, top + .2], .08); for (const s of [-1, 1]) { for (const t of [.3, .62]) b([c + s * h * (1 - t), v + t * 1.02 + .02], [c + s * (h * (1 - t) + .13), v + t * 1.02 + .13], .08, .04); b([c + s * h * .82, v + .1], [c + s * h * .3, v + .36], .07, .035); b([c + s * h * .3, v + .36], [c, v + .16], .07, .035); b([c + s * .02, v + .7], [c + s * .17, v + .42], .06, .035); } }
  spike(f, c, v, d) { for (const [w, a, b] of [[.13, 0, .5], [.2, .3, .38]]) f.box(c - w / 2, v + a, c + w / 2, v + b, d - w / 2, d + w / 2, C.WHITE, M.PLASTER); const t = [c, v + .95, d]; for (const s of [1, -1]) { f.quad([c - .08 * s, v + .5, d + .07 * s], [c + .08 * s, v + .5, d + .07 * s], t, t, null, C.WHITE, M.PLASTER); f.quad([c + .08 * s, v + .5, d + .07 * s], [c + .08 * s, v + .5, d - .07 * s], t, t, null, C.WHITE, M.PLASTER); } }
}
