// Powder Tower (Pulvertornis), Smilšu iela 20: the round brick gun tower of 1650, today part of the Latvian War Museum. Metres, heights above the pavement; "bearing" = degrees clockwise from north, seen from the axis of the tower.
// Measured: plan and radius (7.45 m) from OpenStreetMap. Bearings and heights of all openings, of the seven cannonballs, the stone foot, the dentil course and the eaves were solved together from nine open photographs
//   (data/photo-credits.json), with the corners of the museum on the map as fixed points: good to about 2 degrees and 0.4 m. The flare of the roof was read off a distant photo; its height agrees with the 37 m on the map.
// Guessed: depth of the embrasures behind the reveals (1.1 m above, 0.5 m below), which rooms are glazed, the single stones of the foot, colours of the shaded sides, the exact pattern of the iron wall ties.
// Hardly seen in any photo: the foot between north-west and north-east (behind trees and the terrace) is a continuation of the visible foot. The south-west to north-west side stands inside the museum: plain wall, no openings; the
//   small window above the museum roof (bearing 240) is placed by eye from one aerial photo. The ivy of older photos is left out, it is gone in those of 2018 to 2024. The terrace steps and the glass city-map pillar next to the tower belong to the square, not to this model.
import { M, hex, mul, norm, rng } from '../../../../tools/geom.mjs';
const { PI, sin, cos, sqrt, max, min, abs, floor, hypot } = Math, D = PI / 180, clamp = (v, a, b) => max(a, min(b, v)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const N = 96, STEP = 360 / N, FOOT = 3.35, BAND = 20.7, TOP = 22.85, EAVE = 23.45, UVR = 44 / 360; // 44 m of brick round the tower: whole metres, so the courses close
const BRICK = hex('#a56a51'), PALE = hex('#b18467'), DARK = hex('#85523f'), RED = hex('#9f5542'), LOW = hex('#a15f4c'), SOOT = hex('#4e3029'), MORTAR = hex('#8f8472'), PLASTER = hex('#b3a792'), IRON = [.035, .034, .036], COPPER = hex('#668a79'), COPPER_DARK = hex('#3f5f54');
/** openings: b bearing, v sill, w and h of the opening, arch = part of the height that is arch, dp depth, in = size of the inner end, bars of the window */
const GUN = { w: 1.9, h: 1.12, arch: .62, dp: 1.1, in: .56 }, ROOM = { w: 1.45, h: 1.42, arch: .2, dp: .5, in: .94, bars: 3 };
const HOLES = [
  ...[104.5, 58.5, 13].map(b => ({ ...GUN, b, v: 21.52 })), { b: 240, v: 21.6, w: .7, h: .8, arch: .3, dp: .5, in: .8 }, // under the eaves
  ...[122.7, 81, 37.3].map(b => ({ ...GUN, b, v: 17.15 })), // below the dentil course
  { ...GUN, b: 59.5, v: 13.78, w: 1.8 }, { b: 145.8, v: 14.05, w: .34, h: .68, arch: 0, dp: .6, in: .9 },
  { ...GUN, b: 101.4, v: 10.6, w: 1.9, h: 1.42, arch: .55 }, { ...ROOM, b: 25.6, v: 10.3, w: 1.3 },
  { ...ROOM, b: 121.9, v: 7.7, shut: 1 }, { ...ROOM, b: 62.8, v: 7.5, w: 1.3, h: 1.45 },
  { ...ROOM, b: 108.6, v: 4.92 }, { ...ROOM, b: 171, v: 4.65, w: 1.15, h: 1.72, arch: .34 },
  { b: 177.6, v: 1.75, w: .42, h: .98, arch: .22, dp: .5, in: .9, foot: 1 }];
const BALLS = [[120.2, 15.1], [109.4, 15.15], [130.6, 13.5], [120.1, 13.55], [114.7, 12.75], [109.4, 12.2], [92, 11.6]];
/** height above the eaves and radius of the roof */
const ROOF = [[0, 7.72], [.32, 7.14], [.8, 6.42], [1.7, 5.36], [3.15, 4.12], [4.3, 3.36], [5.55, 2.7], [7.95, 1.66], [10.6, .66], [11.6, .3], [12.3, .13]];
const free = b => (b = (b % 360 + 360) % 360) > 328 || b < 187; // not covered by the museum
function radius(v, b) {
  const r = v < FOOT ? 7.42 - .1 * v / FOOT : 7.32 - .27 * clamp((v - FOOT) / (BAND - FOOT), 0, 1); b = (b % 360 + 360) % 360;
  return r + (7.4 - r) * sst(192, 206, b) * sst(318, 306, b) * sst(19.25, 18.45, v); // inside the museum the wall stands upright, so that no gap opens behind its roof
}
const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
const noise = (x, y, px) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g), h = (a, b) => hash(((a % px) + px) % px, b); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w; };

function build(mesh, { ground, rings, lo = -.9 }) {
  const deep = min(0, lo - ground); // the pavement slopes away: the stone foot goes on down to the lowest ground
  const xs = rings[0].map(p => p[0]), zs = rings[0].map(p => p[1]), cx = (min(...xs) + max(...xs)) / 2, cz = (min(...zs) + max(...zs)) / 2, upper = rng(1650), lower = rng(1651); let R = upper;
  // t = degrees to the right as seen from the street (= minus the bearing). Every point lies on the 96-sided wall, so pieces that end between its corners still meet it without a crack.
  const dir = t => [-sin(t * D), -cos(t * D)], facet = t => { const o = ((t % STEP) + STEP) % STEP - STEP / 2; return cos(STEP / 2 * D) / cos(o * D); };
  const at = (t, v, out = 0) => { const [x, z] = dir(t), r = radius(v, -t) * facet(t) + out; return [cx + x * r, ground + v, cz + z * r]; };
  const nrm = (t, k = .015) => { const [x, z] = dir(t); return norm([x, k, z]); };
  function tint(t, v) { // patches of different brick, weather and repairs
    const b = ((-t % 360) + 360) % 360, u = b / 360, n = noise(u * 16, v * .42, 16), m = noise(u * 30, v * .8 + 40, 30), l = noise(u * 9, v * .4 + 9, 9);
    if (v < FOOT - .001) return mul(MORTAR, .85 + .3 * m);
    let c = mix(BRICK, PALE, .6 * sst(.45, .9, n)); c = mix(c, DARK, .5 * sst(.45, .9, l) * sst(20, 8, v)); c = mix(c, LOW, .8 * sst(6.6, 5.9, v)); c = mix(c, PALE, .4 * sst(BAND - .3, BAND + .2, v)); c = mix(c, RED, .85 * sst(205, 209, b) * sst(324, 320, b)); return mul(c, .9 + .2 * m);
  }
  const wallQuad = (t0, t1, a0, a1, b1, b0, foot) => { // from t0 to t1; heights a below, b above, at both ends
    const q = (t, v) => { const c = foot ? mul(MORTAR, .85 + .3 * noise(((-t % 360) + 360) / 6 % 60, v * 1.5 + 40, 60)) : tint(t, max(v, FOOT)); return mesh.vert(at(t, v), nrm(t), [t * UVR, v], c, foot ? M.PLASTER : M.BRICK); };
    if (a0 >= b0 - 1e-6 && a1 >= b1 - 1e-6) return; const i = [q(t0, a0), q(t1, a1), q(t1, b1), q(t0, b0)]; if (abs(a1 - b1) > 1e-6) mesh.tri(i[0], i[1], i[2]); if (abs(a0 - b0) > 1e-6) mesh.tri(i[0], i[2], i[3]); };

  // ---------- the wall, in rings; a ring with openings leaves cells free for them ----------
  const grid = (a, b) => { const o = []; for (let k = floor(a / STEP) + 1; k * STEP < b - 1e-6; k++) if (k * STEP > a + 1e-6) o.push(k * STEP); return o; };
  const holes = HOLES.map((h, k) => { const deg = 1 / (radius(h.v, h.b) * D), hw = h.w / 2 * deg; return { ...h, k, t: -h.b, deg, hw, c0: -h.b - hw - 2.2, c1: -h.b + hw + 2.2 }; });
  const levels = [0, 1.45, 3.0, FOOT, 4.45, 6.75, 7.3, 9.3, 10.15, 12.3, 12.95, 13.6, 15.2, 16.0, 16.95, 18.45, 19.25, BAND, 21.35, TOP + .02];
  const rowsOf = h => { const a = levels.filter(l => l <= h.v - .04).pop(), b = levels.find(l => l >= h.v + h.h + .04); return [a, b]; };
  for (const h of holes) [h.y0, h.y1] = rowsOf(h);
  for (let k = 0; k + 1 < levels.length; k++) { const v0 = levels[k], v1 = levels[k + 1], here = holes.filter(h => h.y0 < v1 - 1e-6 && h.y1 > v0 + 1e-6).sort((a, b) => a.c0 - b.c0), foot = v1 <= FOOT + 1e-6;
    const ts = [...Array.from({ length: N + 1 }, (_, i) => -360 + i * STEP), ...here.flatMap(h => [h.c0, h.c1])].sort((a, b) => a - b).filter((t, i, a) => !i || t - a[i - 1] > 1e-5);
    for (let i = 0; i + 1 < ts.length; i++) { const m = (ts[i] + ts[i + 1]) / 2; if (!here.some(h => m > h.c0 && m < h.c1)) wallQuad(ts[i], ts[i + 1], v0, v0, v1, v1, foot || (v0 === 18.45 && m > -318 && m < -207)); } } // a strip of plaster runs above the museum roof

  if (deep < 0) for (let i = 0; i < N; i++) wallQuad(-360 + i * STEP, -360 + (i + 1) * STEP, deep, deep, 0, 0, true);

  // ---------- openings: wall round them, brick arch, splayed reveal, window ----------
  let seed = .291; const next = () => seed = (seed * 7.31 + .377) % 1;
  /** height of the arch over the sill at x = -1..1: half an ellipse on upright jambs */
  const arch = (h, x) => h.h * (1 - h.arch) + h.h * h.arch * sqrt(max(0, 1 - x * x));
  function voussoirs(t, v, hw, h, tk = .27) { // one ring of bricks on end; the uv lies along the ring, so the bricks point to the middle
    const n = 14, deg = 1 / (radius(v, -t) * D), p = []; let s = 0;
    for (let i = 0; i <= n; i++) { const a = PI * (1 - i / n), x = cos(a), y = v + h.h * (1 - h.arch) + h.h * h.arch * sin(a), ry = max(.2, h.h * h.arch), l = hypot(cos(a) / (hw / deg), sin(a) / ry), nx = cos(a) / (hw / deg) / l, ny = sin(a) / ry / l; p.push([[t + x * hw, y], [t + x * hw + nx * tk * deg, y + max(0, ny) * tk]]); }
    for (let i = 0; i < n; i++) { const [a, b] = p[i], [c, d] = p[i + 1], L = hypot((d[0] - b[0]) / deg, d[1] - b[1]), col = mul(mix(tint(t, v + 1), RED, .35), .92 + .16 * R()), e = .022, P = q => at(q[0], q[1], e), W = q => at(q[0], q[1], -.02);
      mesh.quad(P(a), P(c), P(d), P(b), [[0, s], [0, s + L], [tk, s + L], [tk, s]], col, M.BRICK, undefined, nrm(t)); mesh.quad(P(b), P(d), W(d), W(b), null, mul(col, .8), M.BRICK); s += L; }
  }
  for (const h of holes) {
    const { t, hw, deg, c0, c1, y0, y1, v } = h, n = h.arch ? 10 : 1, inner = grid(t - hw, t + hw), foot = !!h.foot;
    const xs = [...Array.from({ length: n + 1 }, (_, i) => t - hw * cos(PI * i / n)), ...inner].sort((a, b) => a - b).filter((q, i, a) => !i || q - a[i - 1] > 1e-4), side = (a, b) => { const q = [a, ...grid(a, b), b]; for (let i = 0; i + 1 < q.length; i++) wallQuad(q[i], q[i + 1], y0, y0, y1, y1, foot); };
    side(c0, t - hw); side(t + hw, c1); const Y = q => v + arch(h, clamp((q - t) / hw, -1, 1));
    for (let i = 0; i + 1 < xs.length; i++) { wallQuad(xs[i], xs[i + 1], y0, y0, v, v, foot); wallQuad(xs[i], xs[i + 1], Y(xs[i]), Y(xs[i + 1]), y1, y1, foot); }
    // reveal: from the outline in the curved wall to a smaller, flat outline further in
    const [ox, oz] = dir(t), rx = oz, rz = -ox, base = radius(v, h.b) - h.dp, IN = (q, y) => { const x = (q - t) / deg * h.in, yy = v + (y - v) * (h.dp > 1 ? .78 : .97) + (h.dp > 1 ? .1 : .015); return [cx + ox * base + rx * x, ground + yy, cz + oz * base + rz * x]; };
    const outline = [[t - hw, v], ...xs.map(q => [q, Y(q)]), [t + hw, v]], grey = h.dp > 1 && h.b > 95 && v > 15, rc = grey ? mul(PLASTER, .62) : mul(mix(BRICK, DARK, .35), .85), rm = grey ? M.PLASTER : M.BRICK; let s = 0;
    for (let i = 0; i + 1 < outline.length; i++) { const a = outline[i], b = outline[i + 1], L = hypot((b[0] - a[0]) / deg, b[1] - a[1]); if (L < 1e-5) continue; mesh.quad(IN(...a), IN(...b), at(...b), at(...a), [[0, s], [0, s + L], [h.dp, s + L], [h.dp, s]], rc, rm); s += L; }
    for (let i = 0; i + 1 < xs.length; i++) mesh.quad(at(xs[i], v), at(xs[i + 1], v), IN(xs[i + 1], v), IN(xs[i], v), [[xs[i] / deg, 0], [xs[i + 1] / deg, 0], [xs[i + 1] / deg, h.dp], [xs[i] / deg, h.dp]], mul(rc, .9), rm);
    // the window at the inner end: fan of glass, frame and bars just in front of it
    const W = h.w * h.in, H = IN(t, v + h.h)[1] - IN(t, v)[1], sill = IN(t, v)[1], nn = [ox, 0, oz], sd = next(), gc = [min(1, W / 8), min(1, H / 8), h.dp > 1 || h.w < .6 ? 0 : .02];
    const gv = p => mesh.vert(p, nn, [((p[0] - cx) * rx + (p[2] - cz) * rz) / W + .5, (p[1] - sill) / H], gc, M.GLASS, [0, sd, 0, 0]);
    for (let i = 0; i + 1 < xs.length; i++) { const a = gv(IN(xs[i], v)), b = gv(IN(xs[i + 1], v)), c = gv(IN(xs[i + 1], Y(xs[i + 1]))), d = gv(IN(xs[i], Y(xs[i]))); mesh.tri(a, b, c); mesh.tri(a, c, d); }
    const P = (x, y, d) => [cx + ox * (base + d) + rx * x, sill + y, cz + oz * (base + d) + rz * x], bar = (x0, y0b, x1, y1b, d = .05, col = IRON) => { mesh.quad(P(x0, y0b, d), P(x1, y0b, d), P(x1, y1b, d), P(x0, y1b, d), null, col, M.METAL); mesh.quad(P(x0, y0b, 0), P(x0, y0b, d), P(x0, y1b, d), P(x0, y1b, 0), null, col, M.METAL); mesh.quad(P(x1, y0b, d), P(x1, y0b, 0), P(x1, y1b, 0), P(x1, y1b, d), null, col, M.METAL); mesh.quad(P(x0, y1b, d), P(x1, y1b, d), P(x1, y1b, 0), P(x0, y1b, 0), null, col, M.METAL); };
    const head = x => (arch(h, clamp(x / (W / 2), -1, 1)) / h.h) * H - .01;
    if (h.bars) { const m = h.bars; bar(-W / 2, 0, W / 2, .07); bar(-W / 2, 0, -W / 2 + .06, head(-W / 2)); bar(W / 2 - .06, 0, W / 2, head(W / 2)); for (let i = 1; i < m; i++) { const x = -W / 2 + W * i / m; bar(x - .022, .07, x + .022, head(abs(x) + .022), .04); } for (const y of [.36, .7]) bar(-W / 2 + .06, H * y - .02, W / 2 - .06, H * y + .02, .034); }
    else if (h.dp > 1) bar(-.025, 0, .025, H - .02);
    if (h.shut) { const c = hex('#3f4b52'); bar(-W / 2 + .02, .02, -.012, H * .72, .1, c); bar(.012, .02, W / 2 - .02, H * .72, .1, c); }
    // metal lip on the sill, a little proud of the wall
    if (!foot && h.w > .6) { const lip = [t - hw - .05 * deg, ...inner, t + hw + .05 * deg]; for (let i = 0; i + 1 < lip.length; i++) { const [a, b] = [lip[i], lip[i + 1]], e = .06; mesh.quad(at(a, v - .035, e), at(b, v - .035, e), at(b, v + .015, e), at(a, v + .015, e), null, IRON, M.METAL); mesh.quad(at(a, v + .015, e), at(b, v + .015, e), at(b, v + .015, -.12), at(a, v + .015, -.12), null, IRON, M.METAL); mesh.quad(at(a, v - .035, -.01), at(b, v - .035, -.01), at(b, v - .035, e), at(a, v - .035, e), null, IRON, M.METAL); } }
    if (h.arch && !foot) voussoirs(t, v, hw, h);
  }
  { const g = { ...GUN }, t = -151; voussoirs(t, 21.52, g.w / 2 / (radius(21.5, 151) * D), g); } // a walled-up gun port: only its arch is left

  // ---------- small things on the wall ----------
  for (const [b, v] of BALLS) { const p = at(-b, v, .03); mesh.lathe(p, [[0, -.1], [.07, -.071], [.1, 0], [.07, .071], [0, .1]], 8, [.045, .042, .042], M.METAL); }
  const slab = (t0, t1, v0, v1, d, col, mat, d0 = -.02, lean = 0) => { const A = (t, v, o) => at(t + lean * (v - v0), v, o), a = A(t0, v0, d), b = A(t1, v0, d), c = A(t1, v1, d), e = A(t0, v1, d), a0 = A(t0, v0, d0), b0 = A(t1, v0, d0), c0 = A(t1, v1, d0), e0 = A(t0, v1, d0), w = (t1 - t0) * UVR, uv = [[0, 0], [w, 0], [w, v1 - v0], [0, v1 - v0]];
    mesh.quad(a, b, c, e, uv, col, mat); mesh.quad(a0, a, e, e0, null, col, mat); mesh.quad(b, b0, c0, c, null, col, mat); mesh.quad(e, c, c0, e0, null, col, mat); mesh.quad(a0, b0, b, a, null, col, mat); };
  for (let b = -26; b < 186; b += 10.5) { const t = -b + (R() - .5) * 3, v = 19.35 + (R() - .5) * .5; if (holes.some(h => t > h.c0 - 1 && t < h.c1 + 1 && v + .5 > h.v && v < h.v + h.h + .4)) continue; slab(t - .16, t + .16, v, v + .5, .035, SOOT, M.METAL, -.02, R() < .4 ? 1.6 : -.2); } // iron ties of the floor beams
  { const p = hex('#a59c88'); slab(-136.6, -132.4, 2.42, 2.98, .115, p, M.PLASTER); slab(-131.9, -128.2, 2.46, 2.96, .11, mul(p, .93), M.PLASTER); } // two dressed slabs in the foot
  slab(-174.4, -171.2, 1.72, 2.76, .17, [.05, .052, .056], M.METAL, .1); for (const v of [1.95, 2.5]) slab(-176.0, -174.2, v, v + .06, .15, IRON, M.METAL, .02); // the iron shutter, folded back

  // ---------- dentil course and cornice ----------
  const ring = (prof, seg, colour, mat, flip = 0) => { let acc = 0; for (let k = 0; k + 1 < prof.length; k++) { const [r0, v0] = prof[k], [r1, v1] = prof[k + 1], l = hypot(r1 - r0, v1 - v0), ny = (r0 - r1) / l, nr = (v1 - v0) / l, s = mesh.n; for (let j = 0; j <= seg; j++) { const t = -360 + j * 360 / seg, [x, z] = dir(t), n = [x * nr, ny, z * nr], c = typeof colour === 'function' ? colour(t, k) : colour, u = t * UVR; for (const [r, v, a] of [[r0, v0, acc], [r1, v1, acc + l]]) mesh.vert([cx + x * r, ground + v, cz + z * r], n, flip === k + 1 ? [a, u] : [u, a], c, mat); } for (let j = 0; j < seg; j++) { const a = s + j * 2; mesh.i.push(a, a + 2, a + 3, a, a + 3, a + 1); } acc += l; } };
  const rw = 7.05, dent = (t, k) => mul(mix(SOOT, DARK, .3 + .4 * noise(((-t % 360) + 360) / 10, k + 3, 36)), 1);
  ring([[rw - .02, 20.47], [rw + .035, 20.47], [rw + .035, 20.52]], N, dent, M.BRICK); ring([[rw + .02, 20.52], [rw + .02, 20.605], [rw + .06, 20.605], [rw + .06, 20.64], [rw + .02, 20.64], [rw + .02, 20.725], [rw + .055, 20.725], [rw + .055, 20.78], [rw - .02, 20.8]], N, dent, M.BRICK);
  const n = 216; for (let k = 0; k < n; k++) for (const [v, o] of [[20.522, 0], [20.642, .5]]) { const t = -(k + o) * 360 / n; if (!free(-t) && (-t % 360) > 215) continue; const h = .52, A = (tt, vv, r) => { const [x, z] = dir(tt); return [cx + x * r, ground + vv, cz + z * r]; }, a = t - h, b = t + h, r1 = rw + .085, r0 = rw + .015, c = mul(mix(SOOT, BRICK, .25 + .45 * R()), .95), w = v + .082;
    mesh.quad(A(a, v, r1), A(b, v, r1), A(b, w, r1), A(a, w, r1), null, c, M.PLASTER); mesh.quad(A(a, v, r0), A(a, v, r1), A(a, w, r1), A(a, w, r0), null, c, M.PLASTER); mesh.quad(A(b, v, r1), A(b, v, r0), A(b, w, r0), A(b, w, r1), null, c, M.PLASTER); mesh.quad(A(a, v, r0), A(b, v, r0), A(b, v, r1), A(a, v, r1), null, c, M.PLASTER); }
  const corn = (t, k) => mul(mix(DARK, k % 3 ? RED : BRICK, .35 + .4 * noise(((-t % 360) + 360) / 10, k * 1.7 + 11, 36)), .85);
  ring([[rw - .02, TOP], [rw + .07, TOP], [rw + .07, TOP + .08], [rw + .13, TOP + .08], [rw + .13, TOP + .3], [rw + .2, TOP + .32], [rw + .29, TOP + .4], [rw + .29, TOP + .47], [rw + .4, TOP + .47], [rw + .42, EAVE - .02], [rw + .55, EAVE - .02]], N, corn, M.BRICK, 4);

  // ---------- the copper roof ----------
  const SEG = 48, rise = v => { for (let k = 1; k < ROOF.length; k++) if (v <= ROOF[k][0]) { const a = ROOF[k - 1], b = ROOF[k]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]); } return ROOF.at(-1)[1]; }, Q = (t, v, out = 0) => { const [x, z] = dir(t), r = rise(v) + out; return [cx + x * r, ground + EAVE + .045 + v, cz + z * r]; };
  ring([[7.585, EAVE - .02], [7.73, EAVE - .03], [7.73, EAVE + .047]], N, COPPER_DARK, M.METAL); // the drip edge
  const slope = v => { const a = rise(max(0, v - .15)), b = rise(min(12.3, v + .15)), l = hypot(b - a, .3); return [.3 / l, (a - b) / l]; }, cols = i => { const h = hash(i % 48, 5); return mul(mix(COPPER, h > .5 ? hex('#80a594') : COPPER_DARK, .12 + .3 * hash(i % 48, 8)), .92 + .16 * h); };
  for (let k = 0; k + 1 < ROOF.length; k++) { const v0 = ROOF[k][0], v1 = ROOF[k + 1][0], S = SEG, half = k < 6 ? 1 : 2; // higher up every other seam has ended
    for (let i = 0; i < S; i++) { const t0 = -360 + i * 360 / S, t1 = t0 + 360 / S, i2 = i - i % half, c = mul(mix(cols(i2), COPPER_DARK, .5 * sst(6, 12, v0) + .15 * hash(i2, k)), .92 + .14 * hash(i2 + 3, k * 2 + 1)), s = mesh.n;
      for (const [t, v, u] of [[t0, v0, half > 1 && i % 2 ? .6 : .3], [t1, v0, half > 1 && !(i % 2) ? .6 : .9], [t1, v1, half > 1 && !(i % 2) ? .6 : .9], [t0, v1, half > 1 && i % 2 ? .6 : .3]]) { const [x, z] = dir(t), [a, b] = slope(v); mesh.vert(Q(t, v), norm([x * a, b, z * a]), [u, v + hash(i2, 77) * 3], c, M.COPPER); } mesh.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
      // the standing seam on the left edge of the panel
      const w = .028, e = .055, sc = mul(COPPER_DARK, .8 + .3 * hash(i, 4)), L = v => w / max(.2, rise(v)) / D, a0 = Q(t0 - L(v0), v0), b0 = Q(t0, v0 + e * .6, e), c0 = Q(t0 + L(v0), v0), a1 = Q(t0 - L(v1), v1), b1 = Q(t0, min(12.3, v1 + e * .6), e), c1 = Q(t0 + L(v1), v1); if (k < ROOF.length - 2 && !(i % half)) { mesh.quad(a0, b0, b1, a1, null, sc, M.METAL); mesh.quad(b0, c0, c1, b1, null, sc, M.METAL); } } }
  const tip = EAVE + .045 + 12.3, C = [cx, ground, cz]; mesh.lathe(C, [[.19, tip - .12], [.2, tip - .04], [.12, tip], [.09, tip + .2]], 12, COPPER_DARK, M.METAL);
  mesh.lathe([cx, ground + tip + .42, cz], Array.from({ length: 9 }, (_, k) => [.25 * sin(PI * k / 8), -.25 * cos(PI * k / 8)]), 16, hex('#d9a63c'), M.GOLD);
  mesh.lathe(C, [[.05, tip + .66], [.045, tip + .84], [.1, tip + .88], [.1, tip + .93], [.035, tip + .97], [.03, tip + 1.1], [.07, tip + 1.13], [.07, tip + 1.18], [.02, tip + 1.22], [0, tip + 1.42]], 8, IRON, M.METAL);
  for (let k = 0; k < 4; k++) { const a = k * PI / 2 + .4, q = (r, y) => [cx + cos(a) * r, ground + tip + y, cz + sin(a) * r]; mesh.tube(q(.1, .02), q(.34, -.06), .014, .014, 4, IRON, M.METAL); mesh.tube(q(.34, -.06), q(.42, .06), .014, .01, 4, IRON, M.METAL); } // small hooks under the ball

  // ---------- the foot of broken limestone: single stones in the mortar, up to a ragged edge over the first bricks ----------
  const TONES = ['#c0b59d', '#b5aa92', '#cabfa8', '#a59b86', '#b8b19f', '#aba38f', '#9a988a'].map(hex), blocked = holes.filter(h => h.foot);
  const T1 = 31, T0 = -186.5, wave = (t, v) => v < .1 || v > FOOT - .1 ? 0 : .2 * (noise((t + 360) / 6, v * .9, 60) - .5); // the courses wander
  function stone(t0, t1, v0, v1, last) {
    if (blocked.some(h => t1 > h.t - h.hw - .3 && t0 < h.t + h.hw + .3 && v1 > h.v - .1 && v0 < h.v + h.h + .1) || (t1 > -136.4 && t0 < -128.6 && v1 > 2.46 && v0 < 2.94)) return;
    const j = a => (R() - .5) * a, lift = last ? .16 * R() : 0, g = .07, V = (t, v) => max(v + wave(t, v), deep - .05), q = [[t0 + g + j(.7), v0 + .01 + j(.07)], [t1 - g + j(.7), v0 + .01 + j(.07)], [t1 - g + j(.8), v1 - .01 + j(.09) + lift], [t0 + g + j(.8), v1 - .01 + j(.09) + lift]].map(p => [p[0], V(...p)]), m = [0, 1].map(k => (q[0][k] + q[1][k] + q[2][k] + q[3][k]) / 4 + j(.05)), f = .5 + .24 * R(), d = .03 + .055 * R();
    const col = mul(R() < .014 ? RED : TONES[floor(R() * TONES.length)], (.84 + .26 * R()) * (.8 + .2 * sst(0, .9, v0 + .2 * R()))), O = q.map(p => at(p[0], p[1], -.012)), I = q.map(p => at(m[0] + (p[0] - m[0]) * f, m[1] + (p[1] - m[1]) * f, d + j(.04))), uq = q.map(p => [p[0] * UVR, p[1]]);
    mesh.quad(I[0], I[1], I[2], I[3], uq, col, M.PLASTER); for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; mesh.quad(O[k], O[l], I[l], I[k], [uq[k], uq[l], uq[l], uq[k]], col, M.PLASTER); }
  }
  const course = (v, hgt, last) => {
    for (let t = T0 + R() * 1.5; t < T1 - .8;) { const w = min((.2 + .18 * R() + .34 * R() * R()) * 7.8, T1 - t), t1 = t + w, c = v + hgt * (.38 + .24 * R()); if (R() < .16 && w > 2) { stone(t, t1, v, c); stone(t, t1, c, v + hgt, last); } else if (!last || R() > .1) stone(t, t1, v, v + hgt, last); t = t1; } };
  for (let v = -.02; v < FOOT - .1;) { let hgt = .2 + .14 * R(); if (v + hgt > FOOT - .14) hgt = FOOT + .01 - v; course(v, hgt, v + hgt > FOOT - .1); v += hgt; }
  R = lower; for (let v = -.02; v > deep;) { const hgt = .2 + .14 * R(); v -= hgt; course(v, hgt); } // below the pavement

  const circle = r => Array.from({ length: 24 }, (_, k) => [cx + cos(k * PI / 12) * r, cz + sin(k * PI / 12) * r]), wall = mul(BRICK, .92), roof = hex('#6f9a87');
  return { lights: [], walls: [], circles: [], shells: [{ r: circle(7.3), y1: EAVE, top: EAVE + 7.2, wall, roof, point: 1 }, { r: circle(2.75), y0: EAVE + 4.6, y1: EAVE + 5.4, top: EAVE + 12.8, wall: roof, roof, point: 1 }] };
}
const powderTower = { id: 45018613, build };

export default { id: powderTower.id, replaces: 'building', ownFoot: true, build: ({ mesh, ...rest }) => powderTower.build(mesh, rest) };
