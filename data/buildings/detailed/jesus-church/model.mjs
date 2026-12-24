// Jesus Church (Jēzus baznīca), Elijas iela 18: a wooden Lutheran church of 1818 to 1822 by C. F. Breitkreitz, an octagon with four short arms; the arm towards the street carries a columned porch and the tower.
// Measured: plan from the OpenStreetMap outline; heights from the state laser scan of 2016 (metres above the pavement): eaves 12.4, ridges of the arms 14.7 to 14.9, top of the octagon 19.7, tower platform 26, eaves of the lantern 33.4, dome 36.6.
//   Porch, tower, one side arm, windows and colours from open photographs (data/photo-credits.json).
// Guessed: the arm away from the street and the second side arm (drawn like the one that photos show), three windows in each slanting wall (trees hide them on the photos), the thickness of the porch, the cross.
// Plan coordinates: r to the right and t towards the street as seen by somebody in front of the porch, 0,0 = the middle of the octagon.
import { M, hex, mul } from '../../../../tools/geom.mjs'; import { Face } from '../../../../tools/face.mjs';
import { pierced, boards, sash, casing, hood, band, out, mutules, raking, loft, scaled, column, ionic, corinthian } from './kit.mjs';
const { cos, sin, PI, abs } = Math;
const O = [626.4, 1104.6], A = -6 * PI / 180, h = Math.SQRT1_2, at = (r, t) => { const x = -h * r - h * t, z = h * r - h * t; return [O[0] + x * cos(A) - z * sin(A), O[1] + x * sin(A) + z * cos(A)]; };
const WALL = hex('#7f786b'), JOINT = hex('#4f4a41'), CLAD = hex('#98968a'), SEAM = hex('#7e7c72'), CREAM = hex('#d9cbb2'), WHITE = hex('#e4dfd3'), DARK = hex('#38302b'), GREEN = hex('#74896a'), DOME = hex('#49705f'), STONE = hex('#8b857b'), IRON = hex('#2b2e2c'), BRASS = hex('#b59a5e'), DOOR = hex('#d6c7ac');
const B = 13.36, S = 6, E = 18.2, F = 26.9, WF = 23.3, FLOOR = 1.05, CEIL = 10, EAVE = 12.42;
const RING = [[-S, F], [S, F], [S, B], [B, S], [E, S], [E, -S], [B, -S], [S, -B], [S, -E], [-S, -E], [-S, -B], [-B, -S], [-E, -S], [-E, S], [-B, S], [-S, B]];
const LOWER = { w: 1.5, sill: 2.55, top: 6 }, UPPER = { w: 1.5, sill: 8.05, top: 9.55 };

function build(mesh, { ground, lo = 0 }) {
  const lights = [], low = Math.min(-.5, lo - ground - .4), face = (a, b) => new Face(mesh, at(...a), at(...b), ground), V = (p, v) => { const q = at(...p); return [q[0], ground + v, q[1]]; };
  const big = (f, c, hooded) => { const o = { c, ...LOWER, hood: hooded ? .7 : 0 }; return { o, draw() { sash(f, o, CREAM, { rows: [[.2], [.4], [.62, 1], [.81]], cols: 4 }); casing(f, o, CREAM); if (hooded) hood(f, c, o.w + .75, o.top + .42, .42, CREAM); } }; }, small = (f, c) => { const o = { c, ...UPPER }; return { o, draw() { sash(f, o, CREAM, { rows: [[.5]], cols: 2 }); casing(f, o, CREAM); } }; };
  /** boarded wall with windows and a stone foot */
  const wall = (f, items) => { const H = items.map(i => i.o); pierced(f, 0, low, f.L, CEIL, H, WALL, M.WOOD); boards(f, 0, FLOOR + .1, f.L, CEIL - .1, H.filter(o => !o.bare), .42, JOINT); items.forEach(i => i.draw());  };
  /** double door with a glazed light above it; wheel: the round tracery of the side door */
  const door = (f, c, wheel) => { const o = { c, w: 1.9, sill: FLOOR, top: 6.05 }, l = c - .95, r = c + .95, dp = .3, sp = wheel ? 4.35 : 4.95; return { o, draw() {
    f.quad([l, o.sill, 0], [l, o.sill, -dp], [l, o.top, -dp], [l, o.top, 0], null, CREAM, M.WOOD); f.quad([r, o.sill, -dp], [r, o.sill, 0], [r, o.top, 0], [r, o.top, -dp], null, CREAM, M.WOOD); f.quad([l, o.top, -dp], [r, o.top, -dp], [r, o.top, 0], [l, o.top, 0], null, CREAM, M.WOOD); f.quad([l, o.sill, 0], [r, o.sill, 0], [r, o.sill, -dp], [l, o.sill, -dp], null, STONE, M.GRANITE);
    f.wall(l, o.sill, r, sp, DOOR, M.WOOD, undefined, -dp); f.box(l, sp, r, sp + .16, -dp, -.06, CREAM, M.WOOD); f.dentils(sp - .09, sp, -dp, -.12, .11, .055, CREAM, l, r);
    for (const s of [-1, 1]) { const a = s < 0 ? l + .06 : c + .03, b = s < 0 ? c - .03 : r - .06, P = (y0, y1) => { f.box(a + .13, y0, b - .13, y1, -dp, -dp + .035, mul(DOOR, .93), M.WOOD); f.box(a + .2, y0 + .07, b - .2, y1 - .07, -dp, -dp + .06, DOOR, M.WOOD); }; f.box(a, o.sill + .02, a + .1, sp, -dp, -dp + .05, DOOR, M.WOOD); f.box(b - .1, o.sill + .02, b, sp, -dp, -dp + .05, DOOR, M.WOOD); P(o.sill + .15, o.sill + 1.05); P(o.sill + 1.2, sp - .6); P(sp - .5, sp - .14); }
    f.box(c - .035, o.sill, c + .035, sp, -dp, -dp + .075, mul(DOOR, .9), M.WOOD); f.box(c + .1, o.sill + 1.05, c + .15, o.sill + 1.35, -dp, -dp + .1, DARK, M.METAL);
    const y = sp + .16, H = o.top - y, z = -dp + .02; f.quad([l, y, z], [r, y, z], [r, o.top, z], [l, o.top, z], [[0, 0], [1, 0], [1, 1], [0, 1]], [1.9 / 8, H / 8, 0], M.GLASS, [0, .43, 0, 0]);
    const line = (a, b, t = .018) => { const x = b[0] - a[0], q = b[1] - a[1], n = Math.hypot(x, q), e = -q / n * t, g = x / n * t; f.quad([a[0] - e, a[1] - g, z + .03], [b[0] - e, b[1] - g, z + .03], [b[0] + e, b[1] + g, z + .03], [a[0] + e, a[1] + g, z + .03], null, CREAM, M.WOOD); }, arc = (x, yy, R, a0, a1, n) => { for (let k = 0; k < n; k++) { const p = i => { const a = a0 + (a1 - a0) * i / n; return [x + cos(a) * R, yy + sin(a) * R]; }; line(p(k), p(k + 1)); } };
    if (wheel) { const m = y + H / 2, R = H * .44; arc(c, m, R, 0, 2 * PI, 16); arc(c, m, R * .28, 0, 2 * PI, 8); for (let k = 0; k < 8; k++) { const a = k * PI / 4; line([c + cos(a) * R * .28, m + sin(a) * R * .28], [c + cos(a) * R, m + sin(a) * R]); } for (const s of [-.62, .62]) line([c + s, y], [c + s, o.top]); line([l, m], [c - R, m]); line([c + R, m], [r, m]); }
    else { arc(c, y + .06, H * .82, 0, PI, 10); arc(c, y + .06, H * .3, 0, PI, 6); for (let k = 1; k < 6; k++) { const a = k * PI / 6; line([c + cos(a) * H * .3, y + .06 + sin(a) * H * .3], [c + cos(a) * H * .82, y + .06 + sin(a) * H * .82]); } arc(l, y, H * .5, 0, PI / 2, 4); arc(r, y, H * .5, PI / 2, PI, 4); }
    f.box(l - .22, o.sill, l, o.top, 0, .08, CREAM, M.WOOD, undefined, 'l'); f.box(r, o.sill, r + .22, o.top, 0, .08, CREAM, M.WOOD, undefined, 'r'); f.box(l - .22, o.top, r + .22, o.top + .24, 0, .08, CREAM, M.WOOD, undefined, 'lrt'); f.box(l - .32, o.top + .24, r + .32, o.top + .32, 0, .2, CREAM, M.WOOD); } }; };

  // ---------- walls ----------
  for (let i = 1; i < 16; i++) { const a = RING[i], b = RING[(i + 1) % 16], front = i === 1 || i === 15;
    if (front) { const f = face(i === 1 ? [S, WF] : a, i === 1 ? b : [-S, WF]); wall(f, []); f.pipe(i === 1 ? f.L - .5 : .5, .3, 11.6, .14); continue; }
    const f = face(a, b), L = f.L; if (L < 6) { wall(f, []); continue; }
    if (L < 11) { const c = [-3.2, 0, 3.2].map(x => L / 2 + x); wall(f, c.flatMap(c => [big(f, c, true), small(f, c)])); continue; }
    const c = [-3.55, 0, 3.55].map(x => S + x); wall(f, [big(f, c[0]), door(f, S, true), big(f, c[2]), ...c.map(c => small(f, c))]); // the gable ends of the arms
    for (const x of [-5.35, -1.85, 1.85, 5.35]) { const u = S + x; f.box(u - .62, low, u + .62, .95, 0, .5, STONE, M.GRANITE); f.box(u - .58, .95, u + .58, 1.12, 0, .44, mul(STONE, 1.1), M.STONE); f.box(u - .52, 1.12, u + .52, 1.25, 0, .36, mul(STONE, 1.1), M.STONE); f.box(u - .43, 1.25, u + .43, CEIL - .5, 0, .24, WHITE, M.WOOD, undefined, 'lr'); ionic(f, u, .12, CEIL - .02, .42, DARK, true); }
    for (let k = 0; k < 4; k++) f.box(S - 1.22, low, S + 1.22, FLOOR - .02 - k * .26, 0, .55 + k * .3, STONE, M.GRANITE); }
  { const f = face([-S, WF], [S, WF]), c = [2.4, 6, 9.6]; wall(f, [big(f, c[0]), door(f, 6), big(f, c[2]), ...c.map(x => small(f, x))]); }
  band(mesh, at, ground, [[S, WF], ...RING.slice(2), [-S, WF]], [[.09, low], [.09, .82], [0, .9]], STONE, M.GRANITE);

  // ---------- porch ----------
  const front = face([-S, F], [S, F]), COL = [-5.35, -1.78, 1.78, 5.35];
  mesh.quad(V([-S, F], CEIL), V([-S, WF], CEIL), V([S, WF], CEIL), V([S, F], CEIL), [[0, 0], [3.6, 0], [3.6, 12], [0, 12]], mul(CREAM, .92), M.WOOD);
  mesh.quad(V([-S, F - 1.35], FLOOR), V([S, F - 1.35], FLOOR), V([S, WF], FLOOR), V([-S, WF], FLOOR), [[0, 0], [12, 0], [12, 2], [0, 2]], mul(STONE, 1.05), M.GRANITE);
  for (const s of [-1, 1]) { const f = s > 0 ? face([S, F - 1.35], [S, WF]) : face([-S, WF], [-S, F - 1.35]); f.wall(0, low, f.L, FLOOR, STONE, M.GRANITE); }
  for (let k = 0; k < 4; k++) front.box(.6, low, 11.4, FLOOR - .21 * (k + 1), -1.36, -1.35 + .32 * (k + 1), mul(STONE, 1 + .04 * (k % 2)), M.GRANITE, undefined, 'lrt');
  front.wall(.6, FLOOR - .21, 11.4, FLOOR, STONE, M.GRANITE, undefined, -1.35);
  for (const x of COL) { const u = x + 6; front.box(u - .78, low, u + .78, FLOOR, -1.4, .16, STONE, M.GRANITE); column(mesh, front.P(u, FLOOR, -.62), .53, CEIL - FLOOR - .34, WHITE, 18, mul(STONE, 1.15)); ionic(front, u, -.62, CEIL - .005, .47, DARK); }
  lights.push([...V([0, F - 2], 9.4), .35]);

  // ---------- beams and cornice all round ----------
  band(mesh, at, ground, RING, [[0, CEIL], [.07, CEIL], [.07, CEIL + .24], [.11, CEIL + .24], [.11, CEIL + .44], [.24, CEIL + .5], [.24, CEIL + .58], [0, CEIL + .62], [0, 11.5, CREAM], [.1, 11.62], [.16, 11.86], [1.02, 11.86], [1.02, 12.1], [1.18, 12.18], [1.18, 12.34, GREEN, M.ROOF_METAL], [0, EAVE + .1]].map(([d, v, c, m], i) => [d, v, c || (i < 7 ? CREAM : i === 7 ? WALL : CREAM), m]), CREAM, M.WOOD, true);
  for (let i = 0; i < 16; i++) { const f = face(RING[i], RING[(i + 1) % 16]), L = f.L; mutules(f, L < 11 ? .9 : .1, L - (L < 11 ? .9 : .1), 11.66, 11.87, .12, .86, .62, .2, CREAM); }

  // ---------- roofs ----------
  const OCT = [[-S, B], [S, B], [B, S], [B, -S], [S, -B], [-S, -B], [-B, -S], [-B, S]];
  loft(mesh, at, ground, [[out(OCT, 1.16, true), 12.36], [out(OCT, -1.4, true), 13.18], [scaled(OCT, [0, 0], .001).map(() => [0, 0]), 19.72]], GREEN, M.ROOF_METAL);
  mesh.lathe(V([0, 0], 19.45), [[.3, 0], [.22, .35], [.03, .7]], 8, GREEN, M.ROOF_METAL);
  const arm = (T, end, ridge) => { const W = 7.16, P = (r, t, v) => V(T(r, t), v), X = end + 1.155; for (const s of [-1, 1]) { const q = [P(s * W, X, 12.36), P(s * W, 8, 12.36), P(0, 8, ridge), P(0, X, ridge)], uv = [[0, 0], [end - 7, 0], [end - 7, 7.6], [0, 7.6]]; s > 0 ? mesh.quad(...q, uv, GREEN, M.ROOF_METAL) : mesh.quad(q[1], q[0], q[3], q[2], uv, GREEN, M.ROOF_METAL); }
    const f = face(T(-W, end), T(W, end)), m = f.m, n = m.n, c = W, k = 6.2 / W, y = EAVE; for (const p of [[c - W * k, y], [c + W * k, y], [c, 12.36 + (ridge - 12.36) - .5]]) m.vert(f.P(p[0], p[1], .02), f.n, p, WALL, M.WOOD); m.i.push(n, n + 1, n + 2); raking(f, c, 7.1, 12.36 + (ridge - 12.36) * .06 / 7.16, (ridge - 12.36) * 7.1 / 7.16, 1.15, CREAM, .66); };
  arm((r, t) => [r, t], F, 14.92); arm((r, t) => [t, -r], E, 14.7); arm((r, t) => [-r, -t], E, 14.7); arm((r, t) => [-t, r], E, 14.7);

  // ---------- tower ----------
  const TC = 18.3, sq = a => [[-a, TC + a], [a, TC + a], [a, TC - a], [-a, TC - a]], block = (a, v0, v1, col, mat, top = true) => { const q = sq(a); for (let i = 0; i < 4; i++) { const f = face(q[i], q[(i + 1) % 4]); f.wall(0, v0, f.L, v1, col, mat); } if (top) mesh.quad(...q.map(p => V(p, v1)), [[0, 0], [2 * a, 0], [2 * a, 2 * a], [0, 2 * a]], col, mat); };
  for (const [a, v] of [[5.9, 13.75], [5.35, 14.25], [4.8, 14.75]]) block(a, 12.6, v, mul(CLAD, 1.05), M.PAINT);
  const Q = 4.1, N = 2.4, DP = 1, V0 = 16.35, V1 = 24.05;
  for (let i = 0; i < 4; i++) { const q = sq(Q), f = face(q[i], q[(i + 1) % 4]), c = Q, L = 2 * Q;
    f.box(-.1, 13, L + .1, 16.15, 0, .1, CLAD, M.PAINT, undefined, ''); for (let u = .35; u < L; u += .75) f.box(u - .03, 14.7, u + .03, 16.15, .1, .13, SEAM, M.PAINT, undefined, 'lr');
    for (const [a, b] of [[0, c - N], [c + N, L]]) { f.wall(a, V0, b, V1, CLAD, M.PAINT); for (let v = V0 + .72; v < V1 - .2; v += .72) f.wall(a, v - .02, b, v + .02, SEAM, M.PAINT, undefined, .008); }
    f.quad([c - N, V0, 0], [c - N, V0, -DP], [c - N, V1, -DP], [c - N, V1, 0], null, mul(CLAD, .8), M.PAINT); f.quad([c + N, V0, -DP], [c + N, V0, 0], [c + N, V1, 0], [c + N, V1, -DP], null, mul(CLAD, .8), M.PAINT); f.quad([c - N, V0, 0], [c + N, V0, 0], [c + N, V0, -DP], [c - N, V0, -DP], null, CLAD, M.PAINT); f.quad([c - N, V1, -DP], [c + N, V1, -DP], [c + N, V1, 0], [c - N, V1, 0], null, CREAM, M.WOOD);
    const g = new Face(mesh, [f.P(0, 0, -DP)[0], f.P(0, 0, -DP)[2]], [f.P(L, 0, -DP)[0], f.P(L, 0, -DP)[2]], ground), w = { c, w: 1.3, sill: 21.75, top: 23.05 }; g.seed = .13 + i * .21; pierced(g, c - N, V0, c + N, V1, [w], CLAD, M.PAINT); sash(g, w, CREAM, { rows: [[.5]], cols: 4 }); g.box(c - .75, 21.63, c + .75, 21.75, 0, .1, CREAM, M.WOOD);
    for (const u of [c - 1.35, c + 1.35]) g.box(u - .025, V0, u + .025, V1, 0, .03, SEAM, M.PAINT, undefined, 'lr');
    // the blind arch: a boarded door below, a fan light above
    const y = 19.55, R = .88; g.ring(c, y, 2 * R, R, .24, .12, CREAM, M.WOOD); g.box(c - .14, y + R - .02, c + .14, y + R + .4, 0, .17, CREAM, M.WOOD); g.box(c - N, y - .22, c - R + .02, y, 0, .1, CREAM, M.WOOD, undefined, 'tb'); g.box(c + R - .02, y - .22, c + N, y, 0, .1, CREAM, M.WOOD, undefined, 'tb'); g.box(c - R, y - .3, c + R, y - .02, 0, .08, CREAM, M.WOOD, undefined, 'tb'); g.box(c - R, V0, c + R, y - .3, 0, .045, mul(CLAD, .9), M.PAINT); g.box(c - .02, V0, c + .02, y - .3, .045, .07, SEAM, M.PAINT);
    { const n = 10, p = g.arc(c, y, 2 * R, R, n), b = mesh.n; for (const z of [[c, y], ...[...p].reverse()]) mesh.vert(g.P(z[0], z[1], .02), g.n, [(z[0] - c) / 2 / R + .5, (z[1] - y) / R], [2 * R / 8, R / 8, 0], M.GLASS, [0, .3 + i * .17, 0, 0]); for (let k = 1; k <= n; k++) mesh.i.push(b, b + k, b + k + 1); for (let k = 1; k < 6; k++) { const a = k * PI / 6, e = [cos(a), sin(a)]; g.quad([c + e[0] * .24 + e[1] * .02, y + e[1] * .24 - e[0] * .02, .04], [c + e[0] * R + e[1] * .02, y + e[1] * R - e[0] * .02, .04], [c + e[0] * R - e[1] * .02, y + e[1] * R + e[0] * .02, .04], [c + e[0] * .24 - e[1] * .02, y + e[1] * .24 + e[0] * .02, .04], null, CREAM, M.WOOD); } g.ring(c, y, .44, .22, .05, .045, CREAM, M.WOOD, undefined, .02); }
    for (const s of [-1, 1]) { const u = c + s * 1.75, p = f.P(u, V0, -.5); f.box(u - .52, V0, u + .52, V0 + .1, -.99, -.02, WHITE, M.STONE); column(mesh, [p[0], p[1] + .1, p[2]], .4, V1 - V0 - 1, WHITE, 14); corinthian(mesh, [p[0], ground + V1 - .92, p[2]], .4, .82, WHITE); f.box(u - .54, V1 - .12, u + .54, V1 - .002, -.99, -.02, WHITE, M.PLASTER, undefined, 'lrb'); } }
  band(mesh, at, ground, sq(Q), [[.1, 16.15], [.2, 16.2], [.2, 16.3], [0, 16.36]], CREAM, M.WOOD, true);
  band(mesh, at, ground, sq(Q), [[0, V1], [.05, V1], [.05, 24.2], [.12, 24.25], [.12, 24.33], [0, 24.36, CLAD, M.PAINT], [0, 25.02], [.08, 25.05], [.12, 25.3], [.34, 25.34], [.5, 25.5], [.5, 25.72], [.64, 25.86], [.64, 25.98, CLAD, M.PAINT], [-.8, 26.06]], CREAM, M.WOOD, true);
  { const q = sq(Q); for (let i = 0; i < 4; i++) { const f = face(q[i], q[(i + 1) % 4]); f.dentils(25.1, 25.31, .04, .3, .24, .13, CREAM, -.1, f.L + .1); } mesh.quad(...sq(3.3).map(p => V(p, 26.06)), null, CLAD, M.ROOF_METAL);
    const e = sq(3.95), T = (a, b, r) => mesh.tube(a, b, r, r, 4, IRON, M.METAL); for (let i = 0; i < 4; i++) { const f = face(e[i], e[(i + 1) % 4]), L = f.L, n = 18; for (const v of [26.18, 26.8, 26.98]) f.box(0, v - .018, L, v + .018, -.018, .018, IRON, M.METAL); for (const v of [26.18, 26.8, 26.98]) { const b = face(e[(i + 1) % 4], e[i]); b.wall(0, v - .018, L, v + .018, IRON, M.METAL, undefined, .018); } for (let k = 0; k <= n; k++) { const u = L * k / n; T(f.P(u, 25.95, 0), f.P(u, 26.98, 0), k % 6 ? .011 : .025); } } }

  // ---------- lantern ----------
  const oct = (a, b) => [[-b, a], [b, a], [a, b], [a, -b], [b, -a], [-b, -a], [-a, -b], [-a, b]].map(([x, y]) => [x, TC + y]), OC = oct(2.75, 1.42);
  for (let i = 0; i < 8; i++) { const f = face(OC[i], OC[(i + 1) % 8]), c = f.L / 2, main = i % 2 === 0, w = { c, w: .95, sill: 30.35, top: 31.5 }; f.seed = .1 + i * .11; pierced(f, 0, 26, f.L, 32.6, main ? [] : [w], CLAD, M.PAINT); for (let u = c % .47; u < f.L; u += .47) if (!main || abs(u - c) > .86) for (const [a, b] of main || abs(u - c) > .6 ? [[26, 31.75]] : [[26, 30.2]]) f.box(u - .022, a, u + .022, b, 0, .03, SEAM, M.PAINT, undefined, 'lr');
    if (!main) { sash(f, w, WHITE, { rows: [[.33], [.66]], cols: 4, dp: .1 }); f.box(c - .56, 30.24, c + .56, 30.35, 0, .07, CREAM, M.WOOD); f.box(0, 31.75, f.L, 31.87, 0, .09, CREAM, M.WOOD); continue; }
    f.box(c - .82, 26.06, c + .82, 28.95, 0, .05, mul(CLAD, .92), M.PAINT); f.box(c - .02, 26.06, c + .02, 28.95, .05, .07, SEAM, M.PAINT); f.box(c - 1, 26.06, c - .82, 28.95, 0, .08, CREAM, M.WOOD, undefined, 'lr'); f.box(c + .82, 26.06, c + 1, 28.95, 0, .08, CREAM, M.WOOD, undefined, 'lr'); hood(f, c, 2.45, 29.32, .5, CREAM, .34, CLAD);
    f.ring(c, 31.75, 1.36, .5, .12, .09, CREAM, M.WOOD); f.box(0, 31.75, c - .79, 31.87, 0, .09, CREAM, M.WOOD); f.box(c + .79, 31.75, f.L, 31.87, 0, .09, CREAM, M.WOOD); }
  band(mesh, at, ground, OC, [[0, 32.6, CREAM], [.06, 32.62], [.12, 32.9], [.42, 33], [.42, 33.2], [.56, 33.3], [.56, 33.42, DOME, M.COPPER], [.04, 33.5]], CREAM, M.WOOD, true);
  { const c = [0, TC], D = Array.from({ length: 8 }, (_, k) => { const a = k / 7 * PI / 2; return [k === 7 ? OC.map(() => c) : scaled(OC, c, cos(a) * 1.01), 33.49 + sin(a) * 3.1]; }); loft(mesh, at, ground, D, DOME, M.COPPER);
    for (let i = 0; i < 8; i++) for (let k = 0; k < 6; k++) mesh.tube(V(D[k][0][i], D[k][1]), V(k === 5 ? scaled(OC, c, .06)[i] : D[k + 1][0][i], D[k + 1][1]), .035, .035, 4, mul(DOME, 1.15), M.COPPER);
    const p = V(c, 36.5); mesh.lathe(p, [[.3, 0], [.26, .16], [.1, .26], [.075, .7], [.13, .78], [.06, .88], [.05, 1.2]], 8, BRASS, M.METAL); const f = face([-1, TC], [1, TC]), b = face([1, TC], [-1, TC]), bar = (u0, v0, u1, v1) => { f.box(1 + u0, v0, 1 + u1, v1, -.035, .035, BRASS, M.GOLD); b.wall(1 - u1, v0, 1 - u0, v1, BRASS, M.GOLD, undefined, .035); }; bar(-.05, 37.6, .05, 39.3); bar(-.62, 38.55, -.05, 38.66); bar(.05, 38.55, .62, 38.66);
    for (const [x, y] of [[0, 39.36], [-.68, 38.6], [.68, 38.6]]) for (const [dx, dy] of [[-.1, 0], [.1, 0], [0, y > 39 ? .1 : -.1], [0, .1]]) { const o = f.P(1 + x + dx, y + dy - .07, 0); mesh.lathe(o, [[.01, 0], [.07, .07], [.01, .14]], 6, BRASS, M.GOLD); }
    for (let k = 0; k < 8; k++) { const a = PI / 4 * k + PI / 8; mesh.tube(f.P(1, 38.6, 0), f.P(1 + cos(a) * .3, 38.6 + sin(a) * .3, 0), .018, .008, 4, BRASS, M.GOLD); } }

  const g = ground, rect = (a, b, c, d) => [at(a, d), at(b, d), at(b, c), at(a, c)], w = mul(WALL, .95);
  const shells = [{ r: OCT.map(p => at(...p)), y0: 0, y1: g + 12.4, top: g + 19.7, wall: w, roof: GREEN, point: true }, ...[rect(-S, S, B - 3, F), rect(B - 3, E, -S, S), rect(-S, S, -E, 3 - B), rect(-E, 3 - B, -S, S)].map(r => ({ r, y0: 0, y1: g + 12.4, top: g + 14.4, wall: w, roof: GREEN })), { r: sq(Q).map(p => at(...p)), y0: g + 12, y1: g + 26, top: g + 26, wall: CLAD, roof: CLAD }, { r: OC.map(p => at(...p)), y0: g + 26, y1: g + 33.4, top: g + 36.6, wall: CLAD, roof: DOME }];
  return { lights, shells };
}
export default { id: 87926206, replaces: 'building', build: c => build(c.mesh, c) };
