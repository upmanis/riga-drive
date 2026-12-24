// The Laima clock (Laimas pulkstenis), Riga's meeting place, as rebuilt in 2017. Metres, y up; all four sides are alike except for the bronze plaque.
// Proportions were measured by eye from a photograph (see data/photo-credits.json); the height of 7.7 m is an estimate.
import { readFileSync } from 'node:fs'; import earcut from 'earcut'; import { Mesh, M, add, mul, norm } from './geom.mjs'; import { drawn } from './drawn.mjs';
const S = Object.fromEntries(JSON.parse(readFileSync(new URL('../src/signs.json', import.meta.url))).map(s => [s.id, s.rect]));
const BROWN = [.075, .031, .022], DARK = [.014, .012, .013], CREAM = [.86, .82, .7], RED = [.95, .05, .025], STEEL = [.62, .63, .65], BRONZE = [.16, .1, .05], WHITE = [1, 1, 1], GLOW = [0, .6, 0, 0];
const SIDES = [[[0, 0, 1], [1, 0, 0]], [[1, 0, 0], [0, 0, -1]], [[0, 0, -1], [-1, 0, 0]], [[-1, 0, 0], [0, 0, 1]]]; // outward normal, direction to the right
const COL = .31, Y0 = 1.38, BAND = .13, PANEL = .712, PW = .265; // half width of the column, its foot, height of a name band and of a letter panel, half width of a panel
const WORDS = ['lc_ledenes', 'lc_zefirs', 'lc_konfektes', 'lc_karameles', 'lc_sokolade', 'lc_anno']; // bottom to top

// Letters in panel coordinates: x from the middle, y from the bottom edge. `cut` = holes, `zig` = where the red zigzag tubes run.
const mirror = half => [...half, ...half.filter(p => p[0]).reverse().map(([x, y]) => [-x, y])];
const A = { out: mirror([[.061, .614], [.141, .467], [.112, .241], [.155, .241], [.155, .18], [.103, .18], [.097, .098], [.033, .098], [.03, .18]]), cut: [[[0, .503], [-.03, .467], [-.03, .241], [.03, .241], [.03, .467]]], zig: [-.049, .049] };
const LETTERS = [A, // bottom to top: A M I A L
  { out: mirror([[0, .514], [.062, .614], [.147, .614], [.178, .585], [.098, .098], [.03, .098], [.04, .435], [0, .357]]), cut: [], zig: [-.072, .072] },
  { out: mirror([[.062, .614], [.087, .585], [.041, .097]]), cut: [], zig: [0] }, A,
  { out: [[-.056, .614], [.064, .614], [.085, .585], [.056, .155], [.08, .155], [.085, .17], [.13, .17], [.126, .097], [-.031, .097], [-.085, .585]], cut: [], zig: [0] }];

export function laimaClock(lod) {
  const m = new Mesh(), slab = (w, y, Y, c, faces = 'xXYzZ', mat = M.METAL) => m.box([-w, y, -w], [2 * w, Y - y, 2 * w], c, mat, undefined, faces);
  // a square block whose sides lean in; normals follow the slope
  const taper = (w, y, W, Y, c) => SIDES.forEach(([n, u]) => { const P = (r, s, h) => add(add(mul(n, r), mul(u, s * r)), [0, h, 0]); m.quad(P(w, -1, y), P(w, 1, y), P(W, 1, Y), P(W, -1, Y), null, c, M.METAL, undefined, norm(add(n, [0, (w - W) / (Y - y), 0]))); });

  // pedestal
  slab(.52, -.1, .1, BROWN); taper(.52, .1, .43, .16, BROWN); taper(.42, .16, .4, 1.17, BROWN); slab(.415, 1.17, 1.2, BROWN, 'xXyYzZ'); slab(.375, 1.2, 1.33, BROWN); taper(.375, 1.33, COL, Y0, BROWN);
  const top = Y0 + 6 * BAND + 5 * PANEL; slab(COL - .012, Y0, top, BROWN, 'xXzZ');
  // stepped collar, screen box, clock box, ribbed crown
  slab(.35, top, top + .03, DARK, 'xXyYzZ'); slab(.385, top + .03, top + .08, DARK, 'xXyYzZ'); const led = top + .08; slab(.43, led, led + .6, DARK, 'xXyYzZ');
  slab(.41, led + .6, led + .64, DARK, 'xXzZ'); const box = led + .64; slab(.475, box, box + .96, DARK, 'xXyYzZ'); const crown = box + .94; slab(.52, crown, crown + .3, DARK, 'xXyYzZ'); taper(.52, crown + .3, .1, crown + .36, DARK); slab(.1, crown + .3, crown + .36, DARK, 'Y');

  SIDES.forEach(([n, u], side) => {
    const P = (x, y, d) => add(add(mul(u, x), mul(n, d)), [0, y, 0]);
    const plate = (x, y, X, Y, d, c, mat, e, uv) => m.quad(P(x, y, d), P(X, y, d), P(X, Y, d), P(x, Y, d), uv, c, mat, e, n);
    const block = (x, y, X, Y, d, D, c) => { plate(x, y, X, Y, D, c, M.METAL); m.quad(P(X, y, D), P(X, y, d), P(X, Y, d), P(X, Y, D), null, c, M.METAL, undefined, u); m.quad(P(x, y, d), P(x, y, D), P(x, Y, D), P(x, Y, d), null, c, M.METAL, undefined, mul(u, -1)); m.quad(P(x, Y, D), P(X, Y, D), P(X, Y, d), P(x, Y, d), null, c, M.METAL, undefined, [0, 1, 0]); m.quad(P(x, y, d), P(X, y, d), P(X, y, D), P(x, y, D), null, c, M.METAL, undefined, [0, -1, 0]); };
    const picture = (id, x, y, X, Y, d, e) => { const [a, b, w, h] = S[id], L = (a + 2) / 2048, R = (a + w - 2) / 2048, T = (b + 2) / 2048, B = (b + h - 2) / 2048; plate(x, y, X, Y, d, drawn(S[id]), M.SIGNTEX, e, [[L, B], [R, B], [R, T], [L, T]]); };

    // corner posts and name bands stand in front of the lit panels
    block(-COL, Y0, -PW, top, COL - .012, COL, BROWN); block(PW, Y0, COL, top, COL - .012, COL, BROWN);
    WORDS.forEach((id, k) => { const y = Y0 + k * (BAND + PANEL); block(-PW, y, PW, y + BAND, COL - .012, COL - .001, BROWN);
      if (!k && side === 0) block(-PW + .012, y + .012, PW - .012, y + BAND - .012, COL - .001, COL + .006, BRONZE); else picture(id, -PW, y + .003, PW, y + BAND - .003, COL + .001, [0, .25, 0, 0]); });

    LETTERS.forEach((l, k) => { const y = Y0 + BAND + k * (BAND + PANEL), back = COL - .01, front = lod ? COL - .006 : COL + .008; plate(-PW, y, PW, y + PANEL, back, CREAM, M.SIGN, [0, 1, 0, 0]);
      const rings = [l.out, ...l.cut], flat = rings.flat(), holes = l.cut.map((_, i) => rings.slice(0, i + 1).flat().length), s = m.n; flat.forEach(p => m.vert(P(p[0], y + p[1], front), n, p, BROWN, M.METAL));
      const t = earcut(flat.flat(), holes); for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [flat[t[i]], flat[t[i + 1]], flat[t[i + 2]]], left = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0; m.tri(s + t[i], s + t[left ? i + 1 : i + 2], s + t[left ? i + 2 : i + 1]); }
      if (lod) return;
      rings.forEach((r, hole) => { const area = r.reduce((q, p, i) => { const w = r[(i + 1) % r.length]; return q + p[0] * w[1] - w[0] * p[1]; }, 0), o = (area > 0) === !hole ? r : [...r].reverse(); // solid on the left of every edge
        o.forEach((p, i) => { const q = o[(i + 1) % o.length]; m.quad(P(p[0], y + p[1], back), P(q[0], y + q[1], back), P(q[0], y + q[1], front), P(p[0], y + p[1], front), null, BROWN, M.METAL, undefined, norm(add(mul(u, q[1] - p[1]), [0, p[0] - q[0], 0]))); }); });
      for (const x of l.zig) { const N = 30, a = .102, b = .608, at = i => [x + (i % 2 ? .008 : -.008), y + a + (b - a) * i / N], w = .006; for (let i = 0; i < N; i++) { const [p, q] = [at(i), at(i + 1)]; m.quad(P(p[0] - w, p[1], front + .003), P(p[0] + w, p[1], front + .003), P(q[0] + w, q[1], front + .003), P(q[0] - w, q[1], front + .003), null, RED, M.SIGN, [0, 1, 0, 0], n); } } });

    picture('lc_screen', -.415, led + .015, .415, led + .585, .433, GLOW);

    // dial: enamel disc in a steel ring, raised hands at ten past ten
    const c = box + .48, R = .385, seg = lod ? 20 : 48, [a, b, w, h] = S.lc_dial, face = .482, uv = (x, y) => [(a + (x * .5 + .5) * w) / 2048, (b + (.5 - y * .5) * h) / 2048], mid = m.vert(P(0, c, face), n, uv(0, 0), drawn(S.lc_dial), M.SIGNTEX, GLOW), rim = m.n, ang = k => k / seg * Math.PI * 2;
    for (let k = 0; k < seg; k++) m.vert(P(Math.cos(ang(k)) * R, c + Math.sin(ang(k)) * R, face), n, uv(Math.cos(ang(k)) * .985, Math.sin(ang(k)) * .985), drawn(S.lc_dial), M.SIGNTEX, GLOW); for (let k = 0; k < seg; k++) m.tri(mid, rim + k, rim + (k + 1) % seg);
    const ring = (r0, d0, r1, d1) => { const s = m.n, L = Math.hypot(r1 - r0, d1 - d0), nr = (d0 - d1) / L, nd = (r1 - r0) / L; for (let k = 0; k <= seg; k++) { const x = Math.cos(ang(k)), y = Math.sin(ang(k)), N = norm(add(add(mul(u, x * nr), [0, y * nr, 0]), mul(n, nd))); m.vert(P(x * r0, c + y * r0, d0), N, [0, 0], STEEL, M.METAL); m.vert(P(x * r1, c + y * r1, d1), N, [0, 0], STEEL, M.METAL); } for (let k = 0; k < seg; k++) { const q = s + k * 2; m.tri(q, q + 1, q + 3); m.tri(q, q + 3, q + 2); } };
    ring(R - .008, face, R, .515); ring(R, .515, R + .022, .515); ring(R + .022, .515, R + .03, .474);
    const hand = (t, L, w0, w1, d) => { const s = Math.sin(t), k = Math.cos(t), H = (x, y) => P(x * k + y * s, c - x * s + y * k, d); m.quad(H(-w0, -.06), H(w0, -.06), H(w1, L), H(-w1, L), null, DARK, M.METAL, undefined, n); };
    hand((10 + 10 / 60) / 12 * Math.PI * 2, .2, .013, .011, .49); hand(10 / 60 * Math.PI * 2, .295, .009, .006, .496);
    if (!lod) for (let k = 0; k < 12; k++) { const g = q => P(Math.cos(q / 12 * 6.2832) * .02, c + Math.sin(q / 12 * 6.2832) * .02, .499), s = m.n; m.vert(P(0, c, .501), n, [0, 0], DARK, M.METAL); m.vert(g(k), n, [0, 0], DARK, M.METAL); m.vert(g(k + 1), n, [0, 0], DARK, M.METAL); m.tri(s, s + 1, s + 2); }

    if (!lod) for (let k = 0; k < 20; k++) { const x = -.507 + k * 1.014 / 19; block(x - .013, crown + .02, x + .013, crown + .285, .52, .538, DARK); }
  });
  return m;
}
