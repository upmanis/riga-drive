// Facade modelling kit. A Face is a flat wall seen from the street: u runs left to right, v up, d outwards, all in metres.
import { M, add, mul } from './geom.mjs'; import { drawn } from './drawn.mjs';
export class Face {
  constructor(mesh, a, b, y = 0) { this.m = mesh; this.a = a; const dx = b[0] - a[0], dz = b[1] - a[1]; this.L = Math.hypot(dx, dz); this.ux = [dx / this.L, 0, dz / this.L]; this.n = [-this.ux[2], 0, this.ux[0]]; this.y = y; this.seed = Math.abs(a[0] * 7.13 + a[1] * 3.71) % 1; }
  P(u, v, d) { return [this.a[0] + this.ux[0] * u + this.n[0] * d, this.y + v, this.a[1] + this.ux[2] * u + this.n[2] * d]; }
  quad(a, b, c, d, uv, col, mat, e) { this.m.quad(this.P(...a), this.P(...b), this.P(...c), this.P(...d), uv || [a, b, c, d].map(p => [p[0], p[1]]), col, mat, e); }
  wall(u0, v0, u1, v1, col, mat, e, d = 0) { if (u1 - u0 > .005 && v1 - v0 > .005) this.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], null, col, mat, e); }
  box(u0, v0, u1, v1, d0, d1, col, mat = M.STONE, e, sides = 'lrtb') {
    this.wall(u0, v0, u1, v1, col, mat, e, d1); const D = d1 - d0, U = u1 - u0, V = v1 - v0;
    if (sides.includes('l')) this.quad([u0, v0, d0], [u0, v0, d1], [u0, v1, d1], [u0, v1, d0], [[0, v0], [D, v0], [D, v1], [0, v1]], col, mat, e);
    if (sides.includes('r')) this.quad([u1, v0, d1], [u1, v0, d0], [u1, v1, d0], [u1, v1, d1], [[0, v0], [D, v0], [D, v1], [0, v1]], col, mat, e);
    if (sides.includes('t')) this.quad([u0, v1, d1], [u1, v1, d1], [u1, v1, d0], [u0, v1, d0], [[u0, 0], [u1, 0], [u1, D], [u0, D]], col, mat, e);
    if (sides.includes('b')) this.quad([u0, v0, d0], [u1, v0, d0], [u1, v0, d1], [u0, v0, d1], [[u0, 0], [u1, 0], [u1, D], [u0, D]], col, mat, e); void V; void U;
  }
  // mouldings: profile is [[d, v], ...] from bottom to top
  cornice(prof, col, u0 = 0, u1 = this.L, mat = M.STONE) {
    for (let k = 0; k + 1 < prof.length; k++) { const [d0, v0] = prof[k], [d1, v1] = prof[k + 1]; const a = u0 - d0, b = u1 + d0, c = u1 + d1, e = u0 - d1, s = Math.hypot(d1 - d0, v1 - v0); this.quad([a, v0, d0], [b, v0, d0], [c, v1, d1], [e, v1, d1], [[a, 0], [b, 0], [c, s], [e, s]], col, mat);
      this.quad([u0, v0, 0], [a, v0, d0], [e, v1, d1], [u0, v1, 0], [[0, 0], [d0, 0], [d1, s], [0, s]], col, mat); this.quad([b, v0, d0], [u1, v0, 0], [u1, v1, 0], [c, v1, d1], [[0, 0], [d0, 0], [d1, s], [0, s]], col, mat); }
  }
  dentils(v0, v1, d0, d1, step, w, col, u0 = 0, u1 = this.L) { const n = Math.max(1, Math.round((u1 - u0) / step)); for (let k = 0; k < n; k++) { const c = u0 + (k + .5) * (u1 - u0) / n; this.box(c - w / 2, v0, c + w / 2, v1, d0, d1, col, M.STONE, undefined, 'lrb'); } }
  bracket(c, v0, v1, w, d, col) { const p = [[.04, v0], [d * .35, v0 + (v1 - v0) * .35], [d * .55, v0 + (v1 - v0) * .7], [d, v1 - .06], [d, v1]]; for (let k = 0; k + 1 < p.length; k++) { const [a, y] = p[k], [b, z] = p[k + 1]; this.quad([c - w / 2, y, a], [c + w / 2, y, a], [c + w / 2, z, b], [c - w / 2, z, b], null, col, M.STONE); this.quad([c - w / 2, y, 0], [c - w / 2, y, a], [c - w / 2, z, b], [c - w / 2, z, 0], null, col, M.STONE); this.quad([c + w / 2, y, a], [c + w / 2, y, 0], [c + w / 2, z, 0], [c + w / 2, z, b], null, col, M.STONE); } }
  arc(c, y, w, rise, n = 12) { return Array.from({ length: n + 1 }, (_, k) => { const a = Math.PI * (1 - k / n); return [c + Math.cos(a) * w / 2, y + Math.sin(a) * rise]; }); }
  ring(c, y, w, rise, t, d, col, mat = M.STONE, e, d0 = 0) { // moulding that follows an arch
    const a = this.arc(c, y, w, rise), b = this.arc(c, y, w + 2 * t, rise + t); let s = 0; for (let k = 0; k + 1 < a.length; k++) { const l = Math.hypot(b[k + 1][0] - b[k][0], b[k + 1][1] - b[k][1]); this.quad([...a[k], d], [...a[k + 1], d], [...b[k + 1], d], [...b[k], d], [[0, s], [0, s + l], [t, s + l], [t, s]], col, mat, e); this.quad([...b[k], d], [...b[k + 1], d], [...b[k + 1], d0], [...b[k], d0], null, col, mat, e); this.quad([...a[k], d0], [...a[k + 1], d0], [...a[k + 1], d], [...a[k], d], null, col, mat, e); s += l; }
  }
  // one wall bay with a real hole, reveal, frame and glass. o: c, w, sill, top (springing line), rise, dp, frame, bars, kind
  bay(u0, u1, v0, v1, wall, o) {
    const { c = (u0 + u1) / 2, w, sill, top, rise = 0, dp = .24, frame = [.05, .045, .04], bars = 'cross', kind = 0, col, mat, e } = { ...wall, ...o }; const l = c - w / 2, r = c + w / 2, rv = o.reveal || col, rm = o.reveal ? M.STONE : M.PLASTER;
    this.wall(u0, v0, l, v1, col, mat, e); this.wall(r, v0, u1, v1, col, mat, e); this.wall(l, v0, r, sill, col, mat, e);
    this.quad([l, sill, 0], [l, sill, -dp], [l, top, -dp], [l, top, 0], [[0, sill], [dp, sill], [dp, top], [0, top]], rv, rm); this.quad([r, sill, -dp], [r, sill, 0], [r, top, 0], [r, top, -dp], [[0, sill], [dp, sill], [dp, top], [0, top]], rv, rm); this.quad([l, sill, 0], [r, sill, 0], [r, sill, -dp], [l, sill, -dp], null, rv, M.STONE);
    const pts = rise ? this.arc(c, top, w, rise) : [[l, top], [r, top]];
    for (let k = 0; k + 1 < pts.length; k++) { const [a, b] = [pts[k], pts[k + 1]]; this.quad([...a, 0], [...b, 0], [b[0], v1, 0], [a[0], v1, 0], null, col, mat, e); this.quad([...a, -dp], [...b, -dp], [...b, 0], [...a, 0], null, rv, rm); }
    const H = top + rise - sill, s = (this.seed = (this.seed * 7.31 + .377 + c * .013) % 1); this.quad([l, sill, -dp], [r, sill, -dp], [r, top + rise, -dp], [l, top + rise, -dp], [[0, 0], [1, 0], [1, 1], [0, 1]], [w / 8, H / 8, kind / 4], M.GLASS, [0, s, 0, 0]);
    const f = (a, b, x, y, t = .07) => this.box(a, b, x, y, -dp, -dp + t, frame, M.WOOD), q = .065;
    f(l, sill, l + q, top); f(r - q, sill, r, top); f(l, sill, r, sill + q); if (rise) this.ring(c, top, w - .14, rise - .07, .08, -dp + .07, frame, M.WOOD, undefined, -dp); else f(l, top - q, r, top);
    if (bars === 'cross') { const t = sill + (top - sill) * (rise ? 1 : .68); f(c - .04, sill, c + .04, rise ? top + rise - .04 : top, .09); f(l, t - .035, r, t + .035, .09); } else if (bars > 0) { for (let k = 1; k < bars; k++) f(l + w * k / bars - .03, sill, l + w * k / bars + .03, top, .09); if (o.transom) f(l, o.transom - .035, r, o.transom + .035, .09); }
  }
  trim(c, w, sill, top, t, d, col, ears = 0) { this.box(c - w / 2 - t, sill, c - w / 2, top, 0, d, col); this.box(c + w / 2, sill, c + w / 2 + t, top, 0, d, col); this.box(c - w / 2 - t - ears, top, c + w / 2 + t + ears, top + t, 0, d * 1.15, col); }
  sill(c, w, v, col, d = .2) { this.box(c - w / 2 - .16, v - .11, c + w / 2 + .16, v, 0, d, col); }
  pediment(c, w, v, h, d, col) { this.box(c - w / 2, v, c + w / 2, v + .13, 0, d, col); const y = v + .13, a = w / 2, k = .13; this.m.vert; const T = (p, q, r2, dd, cc) => this.quad([...p, dd], [...q, dd], [...r2, dd], [...r2, dd], null, cc, M.STONE); T([c - a, y], [c + a, y], [c, y + h], d * .45, mul(col, .85));
    for (const s of [-1, 1]) { const e0 = [c + s * a, y], e1 = [c, y + h], f0 = [e0[0], y + k], f1 = [c, y + h + k * 1.15]; if (s < 0) { this.quad([...e0, d], [...e1, d], [...f1, d], [...f0, d], null, col, M.STONE); this.quad([...f0, d], [...f1, d], [...f1, 0], [...f0, 0], null, col, M.STONE); this.quad([...e0, d * .45], [...e1, d * .45], [...e1, d], [...e0, d], null, col, M.STONE); } else { this.quad([...e1, d], [...e0, d], [...f0, d], [...f1, d], null, col, M.STONE); this.quad([...f1, d], [...f0, d], [...f0, 0], [...f1, 0], null, col, M.STONE); this.quad([...e1, d * .45], [...e0, d * .45], [...e0, d], [...e1, d], null, col, M.STONE); } } }
  pilaster(c, w, v0, v1, d, col) { this.box(c - w / 2, v0, c + w / 2, v1, 0, d, col); this.box(c - w / 2 - .05, v0, c + w / 2 + .05, v0 + .25, 0, d + .05, col); this.box(c - w / 2 - .05, v1 - .3, c + w / 2 + .05, v1 - .22, 0, d + .05, col); this.box(c - w / 2 - .08, v1 - .14, c + w / 2 + .08, v1, 0, d + .09, col); }
  balusters(u0, u1, v0, v1, d, col) { const n = Math.max(2, Math.round((u1 - u0) / .24)), h = v1 - v0; for (let k = 0; k < n; k++) { const p = this.P(u0 + (k + .5) * (u1 - u0) / n, v0, d); this.m.lathe(p, [[.05, 0], [.075, h * .3], [.035, h * .62], [.05, h]], 6, col, M.STONE); } }
  balustrade(u0, u1, v0, d0, d1, col, H = .95) { // balcony slab, corner posts, rail
    this.box(u0, v0 - .22, u1, v0, 0, d1, col); this.box(u0 + .06, v0 - .34, u1 - .06, v0 - .22, 0, d1 - .1, col); for (const u of [u0 + .02, u1 - .24]) this.box(u, v0, u + .22, v0 + H, d1 - .24, d1 - .02, col); this.box(u0, v0 + H - .1, u1, v0 + H, d1 - .27, d1, col); this.balusters(u0 + .28, u1 - .28, v0, v0 + H - .1, d1 - .13, col);
    for (const u of [u0 + .02, u1 - .2]) { this.box(u, v0 + H - .1, u + .18, v0 + H, d0, d1 - .2, col); this.box(u + .02, v0, u + .16, v0 + H - .1, d0, d1 - .24, mul(col, .96)); }
    for (const u of [u0 + .3, u1 - .3]) this.bracket(u, v0 - 1, v0 - .34, .24, d1 * .8, col); }
  shell(c, y, w, rise, d, col) { // fluted relief that fills an arch head
    const n = 20, a = this.arc(c, y, w, rise, n); for (let k = 0; k < n; k++) { const z = k % 2 ? 1 : 0; this.quad([c, y + .04, d + .05], [...a[k + 1], d + .07 * (1 - z)], [...a[k], d + .07 * z], [...a[k], d + .07 * z], null, col, M.STONE); } this.box(c - w / 2, y - .1, c + w / 2, y + .02, d, d + .1, col); }
  sign(u0, v0, u1, v1, d, r, glow = 0, depth = .1, edge = [.05, .05, .055]) { this.box(u0, v0, u1, v1, d, d + depth - .004, edge, M.METAL); this.decal(u0, v0, u1, v1, d + depth, r, glow); }
  decal(u0, v0, u1, v1, d, r, glow = 0) { const S = 2048, [x, y, w, h] = r, p = .75; this.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], [[(x + p) / S, (y + h - p) / S], [(x + w - p) / S, (y + h - p) / S], [(x + w - p) / S, (y + p) / S], [(x + p) / S, (y + p) / S]], drawn(r), M.SIGNTEX, [0, glow, 0, 0]); }
  pipe(u, v0, v1, d = .12) { this.m.tube(this.P(u, v0, d), this.P(u, v1, d), .06, .06, 7, [.4, .41, .42], M.METAL); }
}
void add;
