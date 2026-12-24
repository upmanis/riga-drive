// House of Science of the University of Latvia (Zinātņu māja), Jelgavas iela 3 in Torņakalns, 2019: seven storeys with rounded corners, wrapped in white bands that split and flow into each other, over two glazed storeys that stand back.
// The plan is the OpenStreetMap outline. One open photograph (data/photo-credits.json) shows the western side, its two corners and a part of the north side: the bands, the windows, the glazed top storey, the ribbons between the bands, the colours and the box on the roof.
// The heights come from that photograph, measured against the House of Nature next door, and can be a metre out. The building is younger than the laser scan of 2016.
// Guessed: the southern and eastern sides (built like the western one), the doors, the roof behind the edge, the exact path of the ribbons.
import { M, hex, mul, rng } from '../../../../tools/geom.mjs'; import { Face } from '../../../../tools/face.mjs';
const { min, max, round, hypot, sin, cos, PI } = Math;
const WHITE = hex('#e6e3dd'), WALL = hex('#a3917f'), FRAME = hex('#33363a'), DARK = hex('#2a2d30'), COLUMN = hex('#c9c6bf'), PLINTH = hex('#5d5d5b'), ROOF = hex('#77787a'), METAL = hex('#a9adb0'), SOFFIT = hex('#cfccc5');
const CORNERS = [[-943.1, 1690.75, 5], [-1002.9, 1690.6, 7], [-995.1, 1738.9, 5], [-943.15, 1738.6, 5]]; // north-east, north-west, south-west, south-east; radius of the rounding
const LEVELS = [8.8, 12.3, 15.8, 19.3, 22.7], TOP = [24.5, 26.1], PITCH = 1.8; // middle of the bands; roof edge

/** the outline moved outwards by d: straight sides and rounded corners, from the north-east round to the west */
function outline(d) {
  const n = CORNERS.length, side = CORNERS.map((p, i) => { const q = CORNERS[(i + 1) % n], l = hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }), out = [];
  CORNERS.forEach(([x, z, r], i) => { const a = side[(i + n - 1) % n], b = side[i], na = [-a[1], a[0]], nb = [-b[1], b[0]], k = 1 + na[0] * nb[0] + na[1] * nb[1], c = [x - (na[0] + nb[0]) * r / k, z - (na[1] + nb[1]) * r / k], g = Math.atan2(na[1], na[0]); let s = Math.atan2(nb[1], nb[0]) - g; while (s > PI) s -= 2 * PI; while (s < -PI) s += 2 * PI; const m = 9; for (let j = 0; j <= m; j++) { const t = g + s * j / m; out.push({ p: [c[0] + cos(t) * (r + d), c[1] + sin(t) * (r + d)], corner: i, last: j === m }); } });
  return out;
}
function house(mesh, ground) {
  const lights = [], rand = rng(2019), lerp = (a, b, t) => a + (b - a) * t, V = (p, v) => [p[0], ground + v, p[1]];
  const N = outline(0).length, each = (d, fn) => { const o = outline(d); for (let i = 0; i < N; i++) { const a = o[i], b = o[(i + 1) % N]; fn(new Face(mesh, a.p, b.p, ground), a.last, a.corner, i); } };
  /** a strip between two rings: [distance, height] below and above */
  const strip = (a, b, col, mat = M.PLASTER) => { const p = outline(a[0]), q = outline(b[0]); for (let i = 0; i < N; i++) { const j = (i + 1) % N; mesh.quad(V(p[i].p, a[1]), V(p[j].p, a[1]), V(q[j].p, b[1]), V(q[i].p, b[1]), null, col, mat); } };
  const pane = (f, u0, v0, u1, v1, d = 0, kind = 0, mirror = .2) => f.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], [[0, 0], [1, 0], [1, 1], [0, 1]], [min(1, (u1 - u0) / 8), min(1, (v1 - v0) / 8), kind / 4], M.GLASS, [mirror, kind === 2 ? .37 : rand(), 0, 0]);
  const glazed = (d, v0, v1, kind, step, bar) => each(d, (f, straight) => { const n = straight ? round(f.L / step) : 1; for (let i = 0; i < n; i++) { const a = f.L * i / n, b = f.L * (i + 1) / n; bar ? (pane(f, a, v0, b, bar, 0, kind), pane(f, a, bar, b, v1, 0, kind), f.box(a, bar - .04, b, bar + .04, 0, .08, FRAME, M.METAL, undefined, 'tb')) : pane(f, a, v0, b, v1, 0, kind); if (straight || i === 0) f.box(max(0, a - .035), v0, a + .035, v1, 0, .1, FRAME, M.METAL, undefined, 'lr'); } });

  // two glazed storeys that stand back, with round columns
  strip([-3, 0], [-3, .3], PLINTH); glazed(-3.02, .3, 4.1, 2, 1.9, 2.7); strip([-3.1, 4.1], [-.2, 4.1], SOFFIT); strip([-.2, 4.1], [0, 4.2], WHITE); strip([0, 4.2], [.02, 4.9], WHITE); strip([.02, 4.9], [-1.9, 4.95], METAL, M.METAL); glazed(-1.8, 4.95, 8.3, 2, 1.7, 7.1); 
  { const o = outline(-.95); for (let i = 0; i < N; i++) { const a = o[i].p, b = o[(i + 1) % N].p, l = hypot(b[0] - a[0], b[1] - a[1]); if (l < 5) { if (i % 10 === 4) mesh.tube(V(a, 0), V(a, 4.15), .26, .26, 10, COLUMN, M.PLASTER), mesh.tube(V(a, 4.9), V(a, 8.35), .24, .24, 10, COLUMN, M.PLASTER); continue; } const n = round(l / 6.4); for (let k = 0; k <= n; k++) { const p = [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]; mesh.tube(V(p, 0), V(p, 4.15), .26, .26, 10, COLUMN, M.PLASTER); mesh.tube(V(p, 4.9), V(p, 8.35), .24, .24, 10, COLUMN, M.PLASTER); if (k < n) lights.push([lerp(a[0], b[0], (k + .5) / n), ground + 3.9, lerp(a[1], b[1], (k + .5) / n), .4]); } } }
  // railing of the lower gallery
  { const o = outline(-.12); for (let i = 0; i < N; i++) { const a = o[i].p, b = o[(i + 1) % N].p, l = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(l / 1.6)); for (const [v, t] of [[5.95, .035], [5.65, .012], [5.42, .012], [5.19, .012]]) mesh.tube(V(a, v), V(b, v), t, t, 4, METAL, M.METAL); for (let k = 0; k < n; k++) { const p = [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]; mesh.tube(V(p, 4.92), V(p, 5.95), .025, .025, 4, METAL, M.METAL); } } }

  // four storeys of narrow windows in brown cladding; the south-western corner and its opposite are glazed
  strip([-1.9, 8.3], [.3, 8.3], SOFFIT);
  LEVELS.slice(0, 4).forEach((mid, r) => { const v0 = mid + .4, v1 = LEVELS[r + 1] - .4; each(0, (f, straight, corner, i) => { const w = { col: WALL, mat: M.METAL };
    if (!straight) { if (corner === 1 || corner === 0) { i % 2 ? f.bay(0, f.L, v0, v1, w, { w: f.L - .16, sill: v0 + .55, top: v0 + 2.35, dp: .16, bars: 0, frame: FRAME }) : f.wall(0, v0, f.L, v1, WALL, M.METAL); } else { pane(f, 0, v0, f.L, v1); f.box(0, v0, .06, v1, 0, .1, FRAME, M.METAL, undefined, 'lr'); } return; }
    const glass = corner === 1 ? [f.L - 4.2, f.L] : corner === 2 ? [0, 4.2] : null, a0 = glass?.[0] === 0 ? 4.2 : 0, a1 = glass && glass[0] ? glass[0] : f.L, n = round((a1 - a0) / PITCH); for (let k = 0; k < n; k++) { const a = lerp(a0, a1, k / n), b = lerp(a0, a1, (k + 1) / n), c = (a + b) / 2 + (rand() - .5) * .34; f.bay(a, b, v0, v1, w, { c, w: .92, sill: v0 + .55, top: v0 + 2.35, dp: .2, bars: 0, frame: FRAME, kind: 0 }); }
    if (glass) for (let k = 0; k < 3; k++) { const a = lerp(...glass, k / 3), b = lerp(...glass, (k + 1) / 3); pane(f, a, v0, b, v1, -.05); f.box(a, v0, a + .07, v1, -.05, .06, FRAME, M.METAL, undefined, 'lr'); f.box(a, v0 + .9, b, v0 + .97, -.05, .05, FRAME, M.METAL, undefined, 'tb'); } }); });

  // the white bands: thick, slightly hollow under the lower edge; every second one stands out more
  const band = (lo, hi, out, col = WHITE) => { strip([-.02, lo + .16], [out - .12, lo], mul(col, .93)); strip([out - .12, lo], [out, lo + .3], col); strip([out, lo + .3], [out - .06, hi - .08], col); strip([out - .06, hi - .08], [out - .18, hi], col); strip([out - .18, hi], [-.02, hi + .03], col); };
  LEVELS.forEach((v, i) => band(v - .62, v + .62, i % 2 ? .72 : .95));
  // ribbons that leave one band and flow into the next: [side, from, to (metres along the side), band at the start, band at the end]
  const ribbon = (f, u0, u1, a, b, wide = .95) => { const m = 26, at = t => { const s = t * t * (3 - 2 * t); return [lerp(u0, u1, t), lerp(a, b, s)]; }, h = t => .16 + wide * .5 * (1 - sin(t * PI)) + .16, d = t => .62 + .16 * sin(t * PI), P = (t, s, z) => { const [u, v] = at(t); return [u, v + s * h(t), z]; }; for (let k = 0; k < m; k++) { const t = k / m, q = (k + 1) / m; f.quad(P(t, -1, d(t)), P(q, -1, d(q)), P(q, 1, d(q)), P(t, 1, d(t)), null, WHITE, M.PLASTER); f.quad(P(t, 1, d(t)), P(q, 1, d(q)), P(q, 1, 0), P(t, 1, 0), null, WHITE, M.PLASTER); f.quad(P(t, -1, 0), P(q, -1, 0), P(q, -1, d(q)), P(t, -1, d(t)), null, mul(WHITE, .9), M.PLASTER); } };
  each(0, (f, straight, corner) => { if (!straight) return; if (corner === 1) { ribbon(f, 5, 14, LEVELS[2], LEVELS[3]); ribbon(f, 12, 30, LEVELS[2], LEVELS[1]); } if (corner === 2) { ribbon(f, 9, 27, LEVELS[1], LEVELS[2]); ribbon(f, 27, 41, LEVELS[4], LEVELS[3]); } if (corner === 3) ribbon(f, 11, 29, LEVELS[3], LEVELS[2]); if (corner === 0) { ribbon(f, 8, 24, LEVELS[2], LEVELS[1]); ribbon(f, 28, 45, LEVELS[3], LEVELS[4]); } });

  // glazed top storey behind a railing, roof edge
  strip([0, LEVELS[4] + .63], [-1.6, LEVELS[4] + .6], ROOF, M.ROOF_FLAT); glazed(-1.5, LEVELS[4] + .6, TOP[0] + .15, 0, 1.6); strip([-1.55, TOP[0] + .1], [.3, TOP[0] + .1], SOFFIT);
  strip([.3, TOP[0] + .1], [.62, TOP[0]], mul(WHITE, .93)); strip([.62, TOP[0]], [.8, TOP[0] + .3], WHITE); strip([.8, TOP[0] + .3], [.72, TOP[1] - .1], WHITE); strip([.72, TOP[1] - .1], [.6, TOP[1]], WHITE); strip([.6, TOP[1]], [-.2, TOP[1]], WHITE); strip([-.2, TOP[1]], [-.25, TOP[1] - .9], WHITE);
  mesh.polygon([outline(-.24).map(o => o.p)], ground + TOP[1] - .88, ROOF, M.ROOF_FLAT);
  // plant room with glass louvres, ducts, lightning rods
  const R = TOP[1] - .88, box = (x, z, a, b, h, col, mat = M.METAL) => mesh.box([x - a, ground + R - .02, z - b], [2 * a, h, 2 * b], col, mat, undefined, 'xXYzZ'); box(-985, 1712, 6, 13, 3.1, METAL); box(-985, 1712, 6.25, 13.25, .5, DARK); box(-985, 1712, 6.3, 13.3, .25, WHITE);
  for (const [a, b] of [[[-991, 1699], [-991, 1725]], [[-979, 1725], [-979, 1699]], [[-979, 1699], [-991, 1699]], [[-991, 1725], [-979, 1725]]]) { const f = new Face(mesh, a, b, ground), n = round(f.L / 1.5); for (let k = 0; k < n; k++) { const u = f.L * k / n; pane(f, u + .06, R + .7, u + f.L / n - .06, R + 2.75, .03, 4, .3); } f.box(-.1, R + 2.85, f.L + .1, R + 3.075, 0, .14, WHITE, M.METAL); }
  box(-960, 1705, 5, 3.5, 2.2, METAL); box(-957, 1722, 3, 5, 1.8, METAL); box(-969, 1728, 2.4, 1.6, 1.4, METAL); for (const [x, z] of [[-972, 1706], [-972, 1710], [-968, 1716]]) mesh.lathe(V([x, z], R), [[.6, 0], [.6, 1.3], [.75, 1.35], [.75, 1.6], [0, 1.65]], 12, METAL, M.METAL);
  for (const [x, z] of [[-1000, 1694], [-998, 1712], [-993, 1735], [-970, 1692], [-946, 1694], [-946, 1735], [-970, 1736]]) mesh.tube(V([x, z], R), V([x, z], R + 3.4), .04, .025, 5, METAL, M.METAL);

  // doors in steel frames: the eastern side to the street, and the northern side to the House of Nature
  each(-3.02, (f, straight, corner) => { if (!straight || corner > 0 && corner < 3) return; const u = corner === 3 ? f.L * .5 : f.L * .3; f.box(u - 2, 0, u + 2, 2.95, .02, .5, METAL, M.METAL); for (const [a, b] of [[-1.85, -.95], [-.9, 0], [.05, .9], [.95, 1.85]]) { pane(f, u + a, .06, u + b, 2.7, .53, 2, .1); const h = a < 0 ? b - .12 : a + .08; f.box(u + h, .9, u + h + .04, 1.7, .53, .6, METAL, M.METAL); } f.box(u - 2.6, 3, u + 2.6, 3.16, .02, 2.2, WHITE, M.METAL); });

  const ring = outline(.3).map(o => o.p), low = outline(-1.8).map(o => o.p), wall = hex('#c3b8aa');
  return { lights, shells: [{ r: low, y0: 0, y1: 8.2, top: 8.2, wall: hex('#474b4e'), roof: ROOF }, { r: ring, y0: 8.2, y1: TOP[1], top: TOP[1], wall, roof: ROOF }, { r: [[-991, 1699], [-991, 1725], [-979, 1725], [-979, 1699]], y0: TOP[1] - 1, y1: R + 3.1, top: R + 3.1, wall: METAL, roof: ROOF }] };
}
export default { id: 1050505004, replaces: 'building', build: ({ mesh, ground }) => house(mesh, ground) };
