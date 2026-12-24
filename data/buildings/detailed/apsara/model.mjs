// The Apsara tea house (now Tējo) by the canal, Krišjāņa Barona iela 2A: an eight-sided glass house of two storeys inside a frame of
// twin timber posts, under a slatted pagoda roof that floats above the building.
// Shapes, proportions and colours were read by eye from open photographs (see data/photo-credits.json), so expect small errors. The state shown
// is that of about 2013. The name was the sign of the real tea house; `BRANDS=0 npm run cities` builds it without the signs.
// Local metres: x east, y up, z south; the middle of the house is the origin. Angles: 0 = south, 90 = east, as Math.atan2(x, z).
import { readFileSync } from 'node:fs'; import { Mesh, M, hex, add, sub, mul, norm, cross, len, rng } from '../../../../tools/geom.mjs'; import { drawn } from '../../../../tools/drawn.mjs';
const S = Object.fromEntries(JSON.parse(readFileSync(new URL('../../../../src/signs.json', import.meta.url))).map(s => [s.id, s.rect])), BRANDS = process.env.BRANDS !== '0';
/** The middle of the regular octagon, measured from the mean of its mapped corners. */
const OFF = [.2, -.5];

const TIMBER = hex('#614638'), DARK = hex('#46332b'), SLAT = hex('#5c463b'), HIP = hex('#8f7a6b'), FRAME = hex('#bd7a45'), LEAD = hex('#4c4f52'), STEEL = [.72, .73, .74], RED = hex('#c9544d'), CREAM = hex('#e6d9bd'), STONE = hex('#7c766b'), COBBLE = hex('#5f5b56'), WHITE = [1, 1, 1];
const RG = 4.55, RP = 5.5, C8 = Math.cos(Math.PI / 8); // corners of the glass house and of the post ring
const GROUND = 2.45, FLOOR = 2.86, TRANSOM = 4.35, HEAD = 5.08, FASCIA = 5.46, EAVE = 6.15, TOP = 9.9; // heights of the storeys and the roof
const FACES = [22.5, 67.5, 112.5, 157.5, -157.5, -112.5, -67.5, -22.5], DOORS = 112.5, PATH = -22.5; // four folding doors towards Raiņa bulvāris, the everyday entrance on the canal path
const SIGNS = [112.5, -112.5], AWNINGS = [-112.5, -67.5, -22.5], BENCHES = [-112.5, -67.5];
const LIT = [22, 105, 140, 143, 148, 192, 211, 222].map(v => v / 255); // room numbers for which `window` in scene.wgsl switches the light on early in the evening
const rad = a => a * Math.PI / 180, at = (a, r, y) => [Math.sin(rad(a)) * r, y, Math.cos(rad(a)) * r];

function teaHouse(lod = 0) {
  const m = new Mesh(), R = rng(2013);
  // block from a corner and three edges (right-handed); the grain of the wood runs along the longest edge
  const block = (o, a, b, c, col, mat = M.WOOD, skip = '') => {
    const L = [a, b, c].map(len), face = (p, u, v, lu, lv) => { const uv = lu >= lv ? [[0, 0], [lu, 0], [lu, lv], [0, lv]] : [[0, 0], [0, lu], [lv, lu], [lv, 0]]; m.quad(p, add(p, u), add(add(p, u), v), add(p, v), uv, col, mat); };
    if (!skip.includes('C')) face(add(o, c), a, b, L[0], L[1]); if (!skip.includes('c')) face(o, b, a, L[1], L[0]);
    if (!skip.includes('A')) face(add(o, a), b, c, L[1], L[2]); if (!skip.includes('a')) face(o, c, b, L[2], L[1]);
    if (!skip.includes('B')) face(add(o, b), c, a, L[2], L[0]); if (!skip.includes('b')) face(o, a, c, L[0], L[2]);
  };
  // beam between two points: w wide sideways, h deep in the plane of the beam and `up`
  const beam = (p, q, w, h, col, up = [0, 1, 0], mat = M.WOOD) => { const d = sub(q, p), s = norm(cross(d, up)), t = norm(cross(s, d)); block(add(add(p, mul(s, -w / 2)), mul(t, -h / 2)), mul(s, w), mul(t, h), mul(norm(d), -len(d)).map(v => -v), col, mat); };

  // ---- ground: a cobbled ring under the frame, edged with field stones on the lawn side
  { const ring = Array.from({ length: 32 }, (_, k) => { const p = at(k * 11.25, 6.15, 0); return [p[0], p[2]]; }); m.polygon([ring], .025, COBBLE, M.GRANITE); }
  if (!lod) for (let a = 178; a < 300; a += 4.6) { const w = .3 + R() * .16, h = .09 + R() * .08, p = at(a + R(), 6.12 + R() * .1, 0), n = at(a, 1, 0), u = [n[2], 0, -n[0]]; block(add(add(p, mul(u, -w / 2)), mul(n, -.12)), mul(u, w), [0, h, 0], mul(n, .2 + R() * .1), mul(STONE, .75 + R() * .4), M.GRANITE, 'b'); }

  // ---- the eight walls
  for (const a of FACES) {
    const n = at(a, 1, 0), u = [n[2], 0, -n[0]], D = RG * C8, W = RG * Math.sin(Math.PI / 8), P = (x, y, d) => add(add(mul(u, x), mul(n, D + d)), [0, y, 0]);
    const bar = (x, y, X, Y, d, e, c, mat) => block(P(x, y, d), mul(u, X - x), [0, Y - y, 0], mul(n, e - d), c, mat, d <= 0 ? 'c' : '');
    const pane = (x, y, X, Y, d, seed, look = .5) => m.quad(P(x, y, d), P(X, y, d), P(X, Y, d), P(x, Y, d), [[0, 0], [1, 0], [1, 1], [0, 1]], [(X - x) / 8, (Y - y) / 8, look], M.GLASS, [0, seed, 0, 0], n);
    const k = FACES.indexOf(a), seed = LIT[k], t = .032;
    pane(-W, .12, W, GROUND, .004, seed); pane(-W, GROUND, W, FLOOR, .004, seed, .8); pane(-W, FLOOR, W, HEAD, .004, LIT[(k + 3) % 8]);
    bar(-W, 0, W, .12, 0, .05, DARK); // sill
    const v = (x, y, Y, w = t, c = FRAME) => bar(x - w, y, x + w, Y, 0, .05, c), h = (y, w = t, x = -W, X = W) => bar(x, y - w, X, y + w, 0, .045, FRAME);
    v(0, FLOOR - .41, HEAD); for (const y of [GROUND, FLOOR, TRANSOM, HEAD - .03]) h(y);
    if (a === DOORS) { for (const x of [-1.62, -.815, 0, .815, 1.62]) v(x, .12, GROUND, x && Math.abs(x) < 1 ? .05 : .065); h(.2, .08, -1.62, 1.62); h(GROUND - .1, .05, -1.62, 1.62); if (!lod) for (const x of [-.09, .09]) bar(x - .012, .95, x + .012, 1.2, .05, .09, STEEL, M.CHROME); }
    else if (a === PATH) { v(0, .12, GROUND, .05); v(.95, .12, GROUND, .05); h(.2, .08, 0, .95); h(GROUND - .12, .05, 0, .95); h(.72, t, -W, 0); if (!lod) bar(.84, .95, .865, 1.2, .05, .09, STEEL, M.CHROME); }
    else { v(0, .12, GROUND); h(.72); }
    for (const s of [-1, 1]) { bar(s > 0 ? W - .13 : -W, .12, s > 0 ? W : -W + .13, HEAD, 0, .018, DARK); v(s * (W - .13), .12, HEAD, .026); } // corner posts stand just behind the glass
    // timber beam above the glass, lead flashing, then the low dark roof of the house itself
    const F = W + .12 * Math.tan(Math.PI / 8); bar(-F, HEAD, F, FASCIA, 0, .12, TIMBER); bar(-F - .02, FASCIA, F + .02, FASCIA + .05, -.1, .17, LEAD, M.METAL);
    const slope = (x0, r0, y0, x1, r1, y1, c, mat) => { const q = (x, r, y) => add(add(mul(u, x), mul(n, r)), [0, y, 0]); m.quad(q(-x0, r0, y0), q(x0, r0, y0), q(x1, r1, y1), q(-x1, r1, y1), [[0, 0], [1, 0], [1, 1], [0, 1]], c, mat); };
    slope(W, D, FASCIA + .05, .1, .25, 6.62, [.03, .028, .027], M.ROOF_METAL);
    if (!lod) for (const x of [-.5, 0, .5]) beam(add(mul(u, x * W * 1.9), add(mul(n, D), [0, FASCIA + .08, 0])), add(mul(u, x * .2), add(mul(n, .3), [0, 6.65, 0])), .06, .07, DARK);

    // ---- outside furniture of this side
    const post = RP * Math.sin(Math.PI / 8) - .24; // half the clear width between the posts
    if (AWNINGS.includes(a)) { const w = post - .1, A = [P(-w, 2.78, .07), P(w, 2.78, .07), P(w, 2.36, 1.42), P(-w, 2.36, 1.42)], edge = .07, up = norm(cross(sub(A[2], A[3]), sub(A[0], A[3]))), uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
      m.quad(A[3], A[2], A[1], A[0], uv, RED, M.RUBBER, undefined, up); m.quad(A[0], A[1], A[2], A[3], uv, mul(RED, .55), M.RUBBER, undefined, mul(up, -1));
      block(P(-w, 2.7, .02), mul(u, 2 * w), [0, .13, 0], mul(n, .1), CREAM, M.METAL); block(P(-w, 2.3, 1.4), mul(u, 2 * w), [0, edge, 0], mul(n, .05), CREAM, M.METAL);
      if (!lod) for (const s of [-1, 1]) beam(P(s * (w - .05), 2.68, .1), P(s * (w - .05), 2.31, 1.4), .035, .035, STEEL, [0, 1, 0], M.METAL); }
    if (BENCHES.includes(a)) { const w = post + .02; block(P(-w, .4, .36), mul(u, 2 * w), [0, .05, 0], mul(n, .5), DARK); block(P(-w, .3, .8), mul(u, 2 * w), [0, .1, 0], mul(n, .06), DARK);
      for (const x of [-w * .55, w * .55]) block(P(x - .04, 0, .5), mul(u, .08), [0, .4, 0], mul(n, .1), DARK);
      const N = lod ? 1 : 30, g = 2 * w / N, k = lod ? g : g * .6; for (let i = 0; i < N; i++) beam(P(-w + g * (i + .5), .42, .42), P(-w + g * (i + .5), .92, .17), k, .03, mul(TIMBER, .8 + R() * .3), n); }
    if (BRANDS && SIGNS.includes(a)) { const d = RP * C8 - D + .1, w = post - .01, y = 5.14, Y = 5.56, pic = (id, pts, dd) => { const [x, z, X, Z] = S[id], s = m.n; pts.forEach(([px, py, a1, b1]) => m.vert(P(px, py, dd), n, [(x + 2 + a1 * (X - 4)) / 2048, (z + 2 + b1 * (Z - 4)) / 2048], drawn(S[id]), M.SIGNTEX, [0, .1, 0, 0])); m.tri(s, s + 1, s + 2); m.tri(s, s + 2, s + 3); };
      block(P(-w, y, d - .05), mul(u, 2 * w), [0, Y - y, 0], mul(n, .05), hex('#b3202c'), M.METAL, 'C'); pic('ap_sign', [[-w, y, 0, 1], [w, y, 1, 1], [w, Y, 1, 0], [-w, Y, 0, 0]], d);
      const c = (y + Y) / 2, q = [[-.82, c, 0, .5], [0, c - .41, .5, 1], [.82, c, 1, .5], [0, c + .41, .5, 0]]; pic('ap_diamond', q, d + .05); q.forEach((p, i) => { const e = q[(i + 1) % 4]; m.quad(P(p[0], p[1], d), P(e[0], e[1], d), P(e[0], e[1], d + .05), P(p[0], p[1], d + .05), null, CREAM, M.METAL); });
      if (!lod) { const s = m.n, r = .11, o = c - .43; m.vert(P(0, o, d + .062), n, [0, 0], CREAM, M.METAL); for (let i = 0; i <= 20; i++) m.vert(P(Math.cos(i * Math.PI / 10) * r, o + Math.sin(i * Math.PI / 10) * r, d + .062), n, [0, 0], CREAM, M.METAL); for (let i = 1; i <= 20; i++) m.tri(s, s + i, s + i + 1); } }
  }

  // ---- the frame: twin posts at every corner, gripping two outriggers and a brace
  for (let k = 0; k < 8; k++) {
    const a = k * 45, n = at(a, 1, 0), u = [n[2], 0, -n[0]], Q = (r, y, s = 0) => add(add(mul(n, r), mul(u, s)), [0, y, 0]);
    for (const s of [-1, 1]) block(Q(RP - .15, 0, s * .125 - .055), mul(u, .11), [0, EAVE + .2, 0], mul(n, .3), TIMBER, M.WOOD, 'b');
    beam(Q(RG - .1, 5.26), Q(6.3, 5.26), .13, .24, TIMBER); beam(Q(RP - .3, 5.98), Q(6.2, 6.0), .13, .26, HIP); beam(Q(6.15, 6.0), Q(7.0, 6.22), .128, .21, HIP); // the tips turn up
    beam(Q(RP + .1, 4.72), Q(6.5, 6.0), .125, .15, TIMBER);
    if (!lod) for (const s of [-1, 1]) for (const [r, y] of [[RP - .07, 5.33], [RP + .07, 5.2], [RP - .07, 6.05], [RP + .07, 5.93]]) { const o = Q(r, y, s * .182), d = mul(u, s); m.tube(o, add(o, mul(d, .015)), .022, .016, 6, STEEL, M.METAL); } // bolts
  }
  if (BRANDS) { const n = at(-45, 1, 0), u = [n[2], 0, -n[0]], [x, z, w, h] = S.ap_2a, q = (s, y) => add(add(mul(n, RP + .16), mul(u, s)), [0, y, 0]), uv = (a, b) => [(x + a * w) / 2048, (z + b * h) / 2048]; m.quad(q(-.13, 3.75), q(.13, 3.75), q(.13, 4.1), q(-.13, 4.1), [uv(0, 1), uv(1, 1), uv(1, 0), uv(0, 0)], drawn(S.ap_2a), M.SIGNTEX, [0, .1, 0, 0]); }

  // ---- the pagoda roof: open slats on curved hips. r = distance of the corner from the middle, t = -1..1 along one side
  const RE = 5.42, height = r => EAVE + (TOP - EAVE) * Math.pow(Math.max(0, 1 - r / RE), 1.85), skin = (k, r, t, dy = 0) => { const p = at(k * 45, r, 0), q = at(k * 45 + 45, r, 0), f = (t + 1) / 2, sag = .17 * (r / RE) ** 2 * (1 - t * t); return [p[0] + (q[0] - p[0]) * f, height(r) - sag + dy, p[2] + (q[2] - p[2]) * f]; };
  const N = lod ? 9 : 26, parts = lod ? 1 : 4, share = lod ? .97 : .66; // seen from far away the gaps close
  for (let k = 0; k < 8; k++) for (let i = 0; i < N; i++) {
    const r0 = RE - (RE - .16) * i / N, r1 = r0 - (RE - .16) / N * share, c = mul(SLAT, .78 + R() * .4);
    for (let j = 0; j < parts; j++) { const s = -1 + 2 * j / parts, e = s + 2 / parts, L = r0 * .765 / parts, w = .13, uv = [[j * L, 0], [j * L + L, 0], [j * L + L, w], [j * L, w]], T = -.035;
      const a = skin(k, r0, s), b = skin(k, r0, e), C = skin(k, r1, e), d = skin(k, r1, s), dn = p => [p[0], p[1] + T, p[2]];
      m.quad(a, b, C, d, uv, c, M.WOOD); m.quad(dn(d), dn(C), dn(b), dn(a), uv, mul(c, .8), M.WOOD); if (!lod || !i) m.quad(dn(a), dn(b), b, a, uv, c, M.WOOD); if (!lod) { m.quad(d, C, dn(C), dn(d), uv, c, M.WOOD); } }
  }
  for (let k = 0; k < 8; k++) { const H = lod ? 4 : 10, r = i => RE + .04 - (RE - .02) * (i / H); // hips on top, rafters below
    for (let i = 0; i < H; i++) { beam(skin(k, r(i), -1, .04), skin(k, r(i + 1), -1, .04), .11, .1, HIP); if (!lod) beam(skin(k, r(i), 0, -.1), skin(k, r(i + 1), 0, -.1), .07, .12, DARK); }
    if (!lod) for (let j = 0; j < 4; j++) beam(skin(k, RE, -1 + j / 2, -.1), skin(k, RE, -.5 + j / 2, -.1), .09, .15, DARK); }
  m.lathe([0, TOP - .12, 0], [[.16, 0], [.13, .12], [.05, .24], [.035, .42], [0, .46]], lod ? 6 : 10, HIP, M.WOOD);

  // ---- the stove's steel flue beside the entrance, and flower boxes on the lawn towards the boulevard
  { const p = at(-37, 5.35, 0), q = at(-37, RG * C8 + .02, 0), seg = lod ? 6 : 14; q[1] = p[1] = 1.2; m.tube(q, p, .1, .1, seg, STEEL, M.CHROME); m.tube([p[0], .95, p[2]], [p[0], 7.7, p[2]], .1, .1, seg, STEEL, M.CHROME); m.lathe([p[0], 7.7, p[2]], [[.1, 0], [.15, .02], [.15, .08], [0, .2]], seg, STEEL, M.CHROME); if (!lod) for (const y of [2.6, 4.2, 5.8]) m.lathe([p[0], y, p[2]], [[.1, 0], [.112, .01], [.112, .05], [.1, .06]], seg, STEEL, M.CHROME); }
  for (let a = 48; a <= 170; a += 12.2) { const n = at(a, 1, 0), u = [n[2], 0, -n[0]], o = add(at(a, 6.35, 0), mul(u, -.66)); block(o, mul(u, 1.32), [0, .3, 0], mul(n, .36), mul(TIMBER, .85 + R() * .3), M.WOOD, 'b');
    if (lod) { block(add(o, add(mul(u, .04), add(mul(n, .04), [0, .3, 0]))), mul(u, 1.24), [0, .16, 0], mul(n, .28), [.07, .13, .04], M.HEDGE, 'b'); continue; }
    for (let i = 0; i < 9; i++) { const c = add(add(o, mul(u, .1 + i * .14)), add(mul(n, .1 + R() * .16), [0, .27, 0])), r = .1 + R() * .05; m.lathe(c, [[r * .8, 0], [r, r * .7], [r * .6, r * 1.4], [0, r * 1.6]], 6, [.07 + R() * .04, .13 + R() * .06, .04], M.HEDGE);
      if (R() < .6) for (let f = 0; f < 3; f++) { const g = add(c, [(R() - .5) * r * 1.3, r * 1.25, (R() - .5) * r * 1.3]); m.lathe(g, [[.028, 0], [.03, .02], [0, .04]], 5, R() < .6 ? hex('#b765b4') : hex('#f0e6ee'), M.RUBBER); } } }
  return m;
}

/** What a car runs into: the post ring, and the flower boxes outside it. Local [x, z] pairs, one per end of a wall. */
const teaHouseWalls = () => { const p = (a, r) => { const q = at(a, r, 0); return [q[0], q[2]]; }, out = []; for (let k = 0; k < 8; k++) out.push([p(k * 45, 5.75), p(k * 45 + 45, 5.75)]); const A = [42, 63, 84, 105, 126, 147, 176]; for (let k = 0; k + 1 < A.length; k++) out.push([p(A[k], 6.75), p(A[k + 1], 6.75)]); out.push([p(42, 5.75), p(42, 6.75)], [p(176, 6.75), p(176, 5.75)]); return out; };

export default {
  id: 160697136, replaces: 'building', meshes: () => ({ apsara: [teaHouse(), teaHouse(1)] }),
  place({ at: c, put, groundH }) { const x = c[0] + OFF[0], z = c[1] + OFF[1]; put('apsara', x, groundH(x, z), z, 0); return { walls: teaHouseWalls().map(([p, q]) => [[x + p[0], z + p[1]], [x + q[0], z + q[1]], 2]) }; }
};
