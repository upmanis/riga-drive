// Hand-modelled props. Each returns a Mesh in local space (metres, y up, facing +z).
import { Mesh, M, add, mul, norm, cross, hex, rng } from './geom.mjs';
const W = [1, 1, 1];
export function windowMesh(kind, lod) { // unit is real metres for a 1.15 x 2.0 window; instance scale stretches it. Origin: bottom centre on the wall plane.
  const m = new Mesh(), w = .575, h = 2.0, T = [1, 1, 1], tr = [1, 0, 0, 0]; // ext.x=1 => tinted by instance colour
  const glassZ = lod ? .03 : .015;
  m.quad([-w, 0, glassZ], [w, 0, glassZ], [w, h, glassZ], [-w, h, glassZ], [[0, 0], [1, 0], [1, 1], [0, 1]], W, M.WINDOW, [0, 0, 0, 0]);
  if (lod) { m.quad([-w - .14, -.14, .012], [w + .14, -.14, .012], [w + .14, h + .16, .012], [-w - .14, h + .16, .012], [[0, 0], [1.4, 0], [1.4, 2.3], [0, 2.3]], T, M.STONE, tr); return m; }
  const F = [.86, .85, .82], fr = (x, y, sx, sy, d = .05) => m.box([x, y, .012], [sx, sy, d], F, M.WOOD, [0, 0, 0, 0], 'xXyYZ');
  fr(-w, 0, .06, h); fr(w - .06, 0, .06, h); fr(-w, h - .06, 2 * w, .06); fr(-w, 0, 2 * w, .07);
  if (kind !== 'modern') { fr(-.035, 0, .07, h, .06); fr(-w, h * .68, 2 * w, .06, .06); }
  const s = (x, y, sx, sy, d) => m.box([x, y, 0], [sx, sy, d], T, M.STONE, tr, 'xXyYZ');
  if (kind === 'modern') { s(-w - .05, -.05, 2 * w + .1, .05, .09); return m; }
  s(-w - .14, -.02, .14, h + .14, .12); s(w, -.02, .14, h + .14, .12); s(-w, h, 2 * w, .12, .12);
  s(-w - .2, -.14, 2 * w + .4, .12, .2);
  if (kind === 'pediment') { // triangular pediment on a lintel
    s(-w - .22, h + .2, 2 * w + .44, .1, .22);
    const y = h + .3, a = w + .24, d = .2, t = .34;
    m.quad([-a, y, d], [a, y, d], [0, y + t, d], [0, y + t, d], null, T, M.STONE, tr, [0, 0, 1]);
    m.quad([a, y, d], [a, y, 0], [0, y + t, 0], [0, y + t, d], null, T, M.STONE, tr);
    m.quad([-a, y, 0], [-a, y, d], [0, y + t, d], [0, y + t, 0], null, T, M.STONE, tr);
  } else if (kind === 'lintel') { s(-w - .2, h + .18, 2 * w + .4, .13, .24); s(-.12, h + .02, .24, .2, .18); s(-w - .1, -.3, .14, .17, .13); s(w - .04, -.3, .14, .17, .13); }
  return m;
}
export function shopMesh(lod) { // 2.6 wide x 3.0 tall shopfront
  const m = new Mesh(), w = 1.3, h = 3, D = [.07, .075, .08];
  m.quad([-w, .45, .02], [w, .45, .02], [w, h - .55, .02], [-w, h - .55, .02], [[0, 0], [1, 0], [1, 1], [0, 1]], W, M.WINDOW, [0, 1, 0, 0]);
  m.box([-w, 0, 0], [2 * w, .45, .06], D, M.METAL, [0, 0, 0, 0], 'xXYZ');
  m.box([-w, h - .55, 0], [2 * w, .5, .1], W, M.SIGN, [1, 0, 0, 0], 'xXyYZ');
  if (!lod) for (const x of [-w, -.03, w - .06]) m.box([x, .45, 0], [.06, h - 1, .07], D, M.METAL, [0, 0, 0, 0], 'xXZ');
  return m;
}
export function doorMesh() {
  const m = new Mesh(), D = [.16, .09, .05], S = [1, 1, 1], t = [1, 0, 0, 0];
  m.box([-.7, 0, 0], [1.4, 2.4, .04], D, M.WOOD, [0, 0, 0, 0], 'Z');
  for (const x of [-.62, .06]) for (const y of [.2, 1.1]) m.box([x, y, .04], [.56, y > 1 ? 1.15 : .75, .03], mul(D, 1.25), M.WOOD, [0, 0, 0, 0], 'xXyYZ');
  m.quad([-.7, 2.45, .03], [.7, 2.45, .03], [.7, 2.95, .03], [-.7, 2.95, .03], [[0, 0], [1, 0], [1, .3], [0, .3]], S, M.WINDOW, [0, 0, 0, 0]);
  m.box([-.95, 0, 0], [.25, 3.1, .2], S, M.STONE, t, 'xXYZ'); m.box([.7, 0, 0], [.25, 3.1, .2], S, M.STONE, t, 'xXYZ'); m.box([-1.1, 3.05, 0], [2.2, .22, .4], S, M.STONE, t, 'xXyYZ');
  return m;
}
export function treeMesh(seed, lod) { // bare winter lime tree, ~13 m
  const r = rng(seed * 977 + 5), m = new Mesh(), B = [.2, .17, .14]; let cards = 0;
  const card = (p, d, s) => { // two crossed twig sprays
    const side = norm(cross(d, [r() - .5, r() - .5, r() - .5])), up = cross(side, d);
    for (const q of lod ? [side] : [side, up]) { const a = mul(q, s * .5), e = mul(d, s); m.quad(add(p, mul(a, -1)), add(p, a), add(add(p, a), e), add(add(p, mul(a, -1)), e), [[0, 1], [1, 1], [1, 0], [0, 0]], [.115, .092, .075], M.TWIG, [0, 0, 0, 0], norm(add(d, [0, .6, 0]))); cards++; }
  };
  const grow = (p, d, L, rad, lvl) => {
    const segs = lvl === 0 ? 4 : lvl === 1 ? 3 : 2, sides = lod ? (lvl ? 3 : 4) : [8, 5, 4, 3][lvl]; let q = p, dir = d, R = rad;
    for (let s = 0; s < segs; s++) {
      dir = norm(add(dir, [(r() - .5) * .28, lvl ? .1 : .05, (r() - .5) * .28])); const e = add(q, mul(dir, L / segs)), R2 = rad * (1 - (s + 1) / segs * (lvl === 0 ? .45 : .65));
      if (!(lod && lvl > 1)) m.tube(q, e, R, R2, sides, B, M.BARK, [0, 0, 0, 0], s * L / segs);
      if (lvl < 3 && !(lvl === 0 && s < 1)) {
        const kids = lvl === 0 ? 3 : lvl === 1 ? 2 : 2;
        for (let k = 0; k < kids; k++) {
          const t = r(), a = r() * 6.283, side = norm(cross(dir, [Math.cos(a), .3, Math.sin(a)])), nd = norm(add(mul(dir, .55 + r() * .3), mul(side, .75)));
          const at = add(q, mul(dir, L / segs * (.4 + t * .6)));
          if (lvl === 2 || (lod && lvl === 1)) card(at, nd, lod ? 3.4 : 2.1); else grow(at, nd, L * (lvl === 0 ? .62 : .55) * (.8 + r() * .4), R2 * .55, lvl + 1);
        }
      }
      q = e; R = R2;
    }
    card(q, dir, lod ? 3.2 : 2.2);
  };
  grow([0, -.2, 0], [0, 1, 0], 8.6, .2, 0); return m;
}
export function lampMesh(kind) {
  const m = new Mesh(), D = [.045, .05, .05];
  if (kind === 'heritage') { // cast-iron post with a glazed lantern
    m.lathe([0, 0, 0], [[.2, 0], [.2, .25], [.13, .35], [.13, .8], [.09, .9], [.06, 1], [.045, 3.3], [.09, 3.35], [.05, 3.45]], 10, D, M.METAL);
    m.lathe([0, 0, 0], [[.1, 3.45], [.17, 3.9]], 6, [1, .78, .48], M.LAMP); m.lathe([0, 0, 0], [[.22, 3.9], [.05, 4.1], [.02, 4.25]], 6, D, M.METAL);
  } else { // street mast, arm reaches +z
    m.lathe([0, 0, 0], [[.12, 0], [.12, .9], [.075, 1], [.05, 8.2]], 8, D, M.METAL); m.tube([0, 8.1, 0], [0, 8.6, 1.7], .035, .03, 6, D, M.METAL);
    m.box([-.14, 8.53, 1.6], [.28, .1, .75], D, M.METAL); m.quad([-.11, 8.525, 1.65], [.11, 8.525, 1.65], [.11, 8.525, 2.3], [-.11, 8.525, 2.3], null, [1, .8, .52], M.LAMP, [0, 0, 0, 0], [0, -1, 0]);
  }
  return m;
}
export function benchMesh() {
  const m = new Mesh(), w = [.3, .17, .08], D = [.05, .055, .055];
  for (let k = 0; k < 4; k++) m.box([-.9, .43, -.2 + k * .115], [1.8, .035, .09], w, M.WOOD); for (let k = 0; k < 3; k++) m.box([-.9, .56 + k * .12, -.27 - k * .025], [1.8, .09, .03], w, M.WOOD);
  for (const x of [-.75, .7]) { m.box([x, 0, -.22], [.05, .43, .05], D, M.METAL); m.box([x, 0, .2], [.05, .43, .05], D, M.METAL); m.box([x, .4, -.3], [.05, .5, .04], D, M.METAL); } return m;
}
export function bollardMesh() { const m = new Mesh(); m.lathe([0, 0, 0], [[.08, 0], [.07, .75], [.09, .8], [.05, .9], [0, .93]], 8, [.05, .05, .055], M.METAL); return m; }
export function laimaClock() { // the Laima clock: square brown pillar with four white dials
  const m = new Mesh(), b = [.2, .1, .06]; m.box([-.75, 0, -.75], [1.5, .35, 1.5], [.3, .29, .28], M.GRANITE); m.box([-.5, .35, -.5], [1, 5, 1], b, M.PAINT); m.box([-.68, 5.35, -.68], [1.36, 1.5, 1.36], b, M.PAINT); m.box([-.8, 6.85, -.8], [1.6, .16, 1.6], b, M.PAINT);
  for (const [n, u] of [[[0, 0, 1], [1, 0, 0]], [[0, 0, -1], [-1, 0, 0]], [[1, 0, 0], [0, 0, -1]], [[-1, 0, 0], [0, 0, 1]]]) { const c = add([0, 6.1, 0], mul(n, .69)), a = mul(u, .6); const P = (s, t) => add(add(c, mul(a, s)), [0, t * .6, 0]); m.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), [[-1, -1], [1, -1], [1, 1], [-1, 1]], W, M.CLOCK, [0, 0, 0, 0], n);
    const c2 = add([0, 3.4, 0], mul(n, .51)), Q = (s, t) => add(add(c2, mul(u, s * .36)), [0, t * 1.5, 0]); m.quad(Q(-1, -1), Q(1, -1), Q(1, 1), Q(-1, 1), null, [.93, .85, .68], M.SIGN, [0, 1, 0, 0], n); }
  return m;
}
export function monument() { // Freedom Monument, 42.7 m. Faces +z here (south-west side is rotated on placement).
  const m = new Mesh(), G = [.23, .155, .13], T = hex('#b9b3a6'), C = [.33, .5, .42];
  for (let k = 0; k < 4; k++) m.lathe([0, 0, 0], [[13.5 - k * .5, k * .17], [13.5 - k * .5, (k + 1) * .17], [k === 3 ? 0 : 13 - k * .5, (k + 1) * .17]], 48, [.27, .2, .175], M.GRANITE);
  const y0 = .68, blk = (w, h, d, y, col = G, mat = M.GRANITE) => { m.box([-w / 2, y, -d / 2], [w, h, d], col, mat); };
  blk(11, 1, 11, y0); blk(9.6, 3.2, 9.6, y0 + 1); blk(10, .35, 10, y0 + 4.2);
  // four corner groups, abstracted as stepped granite figures
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * 3.9, z = sz * 3.9, y = y0 + 4.55; m.box([x - 1.1, y, z - 1.1], [2.2, 1.2, 2.2], G, M.GRANITE);
    for (const [dx, dz, h] of [[-.5, -.4, 2.7], [.5, -.35, 2.3], [0, .5, 3.1]]) { m.lathe([x + dx, y + 1.2, z + dz], [[.52, 0], [.48, h * .35], [.55, h * .62], [.42, h * .76], [.16, h * .8], [.24, h * .86], [.24, h * .95], [0, h]], 10, G, M.GRANITE); } }
  blk(6, 5.4, 6, y0 + 4.55, T, M.STONE); blk(6.5, .4, 6.5, y0 + 9.95, T, M.STONE); blk(4.6, 2.2, 4.6, y0 + 10.35, T, M.STONE); blk(4.9, .3, 4.9, y0 + 12.55, T, M.STONE);
  for (const [n, u] of [[[0, 0, 1], [1, 0, 0]], [[0, 0, -1], [-1, 0, 0]], [[1, 0, 0], [0, 0, -1]], [[-1, 0, 0], [0, 0, 1]]]) for (let k = 0; k < 5; k++) { const c = add(mul(n, 3.1), mul(u, -2 + k)); m.lathe([c[0], y0 + 5.6, c[2]], [[.36, 0], [.32, 1], [.4, 1.9], [.3, 2.4], [.13, 2.5], [.19, 2.7], [.19, 2.95], [0, 3.1]], 8, T, M.STONE); }
  const b = y0 + 12.85, t = b + 18.6, wa = 1.35, wb = .95; // tapered obelisk
  for (const [n, u] of [[[0, 0, 1], [1, 0, 0]], [[0, 0, -1], [-1, 0, 0]], [[1, 0, 0], [0, 0, -1]], [[-1, 0, 0], [0, 0, 1]]]) { const P = (w, s, y) => add(add(mul(n, w), mul(u, s * w)), [0, y, 0]); m.quad(P(wa, -1, b), P(wa, 1, b), P(wb, 1, t), P(wb, -1, t), [[0, 0], [2.7, 0], [2.4, 18.6], [.4, 18.6]], T, M.STONE); m.quad(P(wa + .07, -.22, b), P(wa + .07, .22, b), P(wb + .07, .22, t), P(wb + .07, -.22, t), [[0, 0], [.5, 0], [.5, 18], [0, 18]], mul(T, .82), M.STONE); }
  m.box([-1.2, t, -1.2], [2.4, .5, 2.4], T, M.STONE); m.lathe([0, t + .5, 0], [[.95, 0], [.8, .25]], 16, C, M.COPPER);
  const f = t + .75; m.lathe([0, f, 0], [[.92, 0], [.8, .8], [.62, 2.4], [.5, 3.6], [.6, 4.4], [.62, 4.9], [.42, 5.3], [.17, 5.45], [.17, 5.6]], 18, C, M.COPPER, [0, 0, 0, 0], 1, .72); m.lathe([0, f + 5.55, 0], [[.08, 0], [.27, .16], [.31, .38], [.25, .62], [0, .76]], 12, C, M.COPPER);
  for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; m.tube([Math.cos(a) * .86, f, Math.sin(a) * .62], [Math.cos(a) * .5, f + 3.5, Math.sin(a) * .36], .09, .05, 5, C, M.COPPER); }
  for (const s of [-1, 1]) { m.tube([s * .5, f + 4.95, 0], [s * .72, f + 6.2, .05], .16, .12, 8, C, M.COPPER); m.tube([s * .72, f + 6.2, .05], [s * .3, f + 7.55, .05], .12, .08, 8, C, M.COPPER); }
  for (const [x, y] of [[-.42, 8], [0, 8.25], [.42, 8]]) for (const s of [-1, 1]) { const c = [x, f + y, .05 + s * .07]; for (let k = 0; k < 5; k++) { const A = q => { const R = q % 2 ? .13 : .33, a = Math.PI / 2 + q * Math.PI / 5; return [x + Math.cos(a) * R, f + y + Math.sin(a) * R, .05]; }; const p0 = A(k * 2 - 1), p1 = A(k * 2), p2 = A(k * 2 + 1); s > 0 ? m.quad(c, p0, p1, p1, null, [1, .72, .25], M.GOLD) : m.quad(c, p1, p0, p0, null, [1, .72, .25], M.GOLD); s > 0 ? m.quad(c, p1, p2, p2, null, [1, .72, .25], M.GOLD) : m.quad(c, p2, p1, p1, null, [1, .72, .25], M.GOLD); } }
  // fix normals of the star facets (degenerate quads)
  return m;
}
