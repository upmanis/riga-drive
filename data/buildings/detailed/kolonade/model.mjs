// The restaurant Kolonāde at Brīvības laukums 1, beside the Laima clock: a low red pavilion inside a colonnade of white Ionic columns, with its terrace.
// Measured: the walls are the OpenStreetMap outline (13.4 x 6 m, and the glass wing behind). The depth of the colonnade (1.45 m) and its pitch
//   (9 x 1.82 m along the front, 5 x 1.79 m along the sides) come from street pictures (data/photo-credits.json) set against that outline; the edge of the
//   roof on the map agrees within a few centimetres. Ridge 6 m, as in the scan of the city. Awnings: outlines of the map, heights from the pictures.
// Guessed: the wall at the back, the glass wing (only its roof line shows), the flat roofs beside it, and the far side of the terrace.
// The name belongs to its owner and is shown only because it is on the real building; `BRANDS=0 npm run cities` builds it without.
// Plan: u runs along the front from its north-eastern to its south-western corner, d out of the front towards the street; the wall is d = 0.
import { M, Mesh, add, hex, mul } from '../../../../tools/geom.mjs';
import { S } from '../../../../tools/drawn.mjs';
import { Face } from '../../../../tools/face.mjs';

const BRANDS = process.env.BRANDS !== '0';
const WHITE = hex('#e9e7e2'), CREAM = hex('#ebe5d8'), WINE = hex('#a4555b'), FRAME = hex('#e6e3dc'), CEILING = hex('#d9d5cc');
const ROOF = hex('#7d8783'), GUTTER = hex('#2b2e2f'), DARK = hex('#33363a'), AWNING = hex('#7c8288'), GOLD = hex('#c3a45c');
const PAVE = hex('#8f8a83'), WOOD = hex('#5a4030'), IRON = hex('#1f2022'), LEAF = [.09, .13, .05], PURPLE = [.07, .035, .05];

// outline on the map: north-eastern and south-western end of the front, and the corner behind the latter
const LEFT = [-55.414, 98.896], RIGHT = [-64.193, 109.076];
const L = Math.hypot(RIGHT[0] - LEFT[0], RIGHT[1] - LEFT[1]), D = 6.03;
const U = [(RIGHT[0] - LEFT[0]) / L, (RIGHT[1] - LEFT[1]) / L], N = [-U[1], U[0]];
const at = (u, d) => [LEFT[0] + U[0] * u + N[0] * d, LEFT[1] + U[1] * u + N[1] * d];

const PORCH = 1.45, COLUMN = 3.62, EAVE = 4.4, RIDGE = 6;
const WING = { a: 3.7, b: 9.84, back: -D - 7.68, h: 3.3 };
const AWNINGS = [
  [[-57.491, 119.2], [-60.696, 123.201], [-55.943, 127.002], [-52.737, 123.001]],
  [[-40.65, 108.843], [-37.597, 105.086], [-42.198, 101.352], [-45.258, 105.109]],
];

/** Front, right side, back, left side of a rectangle that lies e outside the walls, as faces seen from outside. */
const sides = (mesh, e, y = 0) => {
  const c = [at(-e, e), at(L + e, e), at(L + e, -D - e), at(-e, -D - e)];
  return c.map((p, i) => new Face(mesh, p, c[(i + 1) % 4], y));
};

/** A moulding all the way round, mitred at the corners. profile: [distance outside the walls, height], from the wall outwards or from bottom to top. */
function around(mesh, y, profile, col, mat) {
  const corner = (e, v, i) => {
    const [u, d] = [[-e, e], [L + e, e], [L + e, -D - e], [-e, -D - e]][i % 4], p = at(u, d);
    return [p[0], y + v, p[1]];
  };
  for (let k = 0; k + 1 < profile.length; k++) {
    const [[e, v], [E, V]] = [profile[k], profile[k + 1]], h = Math.hypot(E - e, V - v);
    for (let i = 0; i < 4; i++) {
      const w = (i % 2 ? D : L);
      mesh.quad(corner(e, v, i), corner(e, v, i + 1), corner(E, V, i + 1), corner(E, V, i),
        [[-e, v], [w + e, v], [w + E, v + h], [-E, v + h]], col, mat);
    }
  }
}

/** One Ionic column: smooth shaft that tapers, scrolls to the left and right, square slab on top. Its front is +z. */
function column(lod) {
  const m = new Mesh(), seg = lod ? 8 : 20;
  m.lathe([0, 0, 0], lod ? [[.19, 0], [.158, 3.4]] : [[.19, 0], [.189, 1.1], [.178, 2.3], [.158, 3.22], [.172, 3.235], [.172, 3.265], [.158, 3.28], [.158, 3.36],
    [.205, 3.42]], seg, WHITE, M.PAINT);
  m.box([-.25, 3.54, -.21], [.5, COLUMN - 3.54, .42], WHITE, M.PAINT, undefined, 'xXyzZ');
  if (lod) {
    m.box([-.28, 3.36, -.18], [.56, .18, .36], WHITE, M.PAINT, undefined, 'xXyzZ');
    return m;
  }
  m.box([-.2, 3.42, -.185], [.4, .12, .37], WHITE, M.PAINT, undefined, 'yzZ');
  for (const s of [-1, 1]) {
    // a scroll lies along z: roll, end faces, and a raised eye on each
    const n = 14, c = [s * .205, 3.45], ring = (r, k) => [c[0] + Math.cos(k / n * 6.2832) * r, c[1] + Math.sin(k / n * 6.2832) * r];
    for (let k = 0; k < n; k++) {
      const [a, b] = [ring(.09, k), ring(.09, k + 1)];
      m.quad([...a, .2], [...a, -.2], [...b, -.2], [...b, .2], null, WHITE, M.PAINT);
    }
    for (const f of [-1, 1]) for (const [r, z, col] of [[.09, .2, WHITE], [.062, .206, mul(WHITE, .62)], [.045, .212, WHITE], [.018, .218, mul(WHITE, .6)]]) {
      const mid = m.vert([...c, f * z], [0, 0, f], [0, 0], col, M.PAINT), first = m.n;
      for (let k = 0; k < n; k++) m.vert([...ring(r, k), f * z], [0, 0, f], [0, 0], col, M.PAINT);
      for (let k = 0; k < n; k++) f > 0 ? m.tri(mid, first + k, first + (k + 1) % n) : m.tri(mid, first + (k + 1) % n, first + k);
    }
  }
  return m;
}

/** Casing, glazing bars and glass of one window in the hole that wall() left. door: glass leaf below, down to the floor. hatch: small serving window. */
const HALF = .62, SILL = .66, HEAD = 3.4, DEEP = .14;
function window(f, c, { door = false, hatch = false } = {}) {
  const foot = door ? .02 : SILL, l = c - HALF, r = c + HALF, s = f.seed = (f.seed * 7.31 + .377 + c * .013) % 1;
  const TRANSOM = 2.1, SIDE = .2, POST = .075, a = l + SIDE + POST, b = r - SIDE - POST;
  // glass, then the reveal
  f.quad([l, foot, -DEEP], [r, foot, -DEEP], [r, HEAD, -DEEP], [l, HEAD, -DEEP], [[0, 0], [1, 0], [1, 1], [0, 1]], [HALF / 4, (HEAD - foot) / 8, .5], M.GLASS, [0, s, 0, 0]);
  f.quad([l, foot, 0], [l, foot, -DEEP], [l, HEAD, -DEEP], [l, HEAD, 0], null, FRAME, M.PLASTER);
  f.quad([r, foot, -DEEP], [r, foot, 0], [r, HEAD, 0], [r, HEAD, -DEEP], null, FRAME, M.PLASTER);
  f.quad([l, HEAD, -DEEP], [r, HEAD, -DEEP], [r, HEAD, 0], [l, HEAD, 0], null, FRAME, M.PLASTER);
  f.quad([l, foot, 0], [r, foot, 0], [r, foot, -DEEP], [l, foot, -DEEP], null, FRAME, M.PLASTER);
  const bar = (x, y, X, Y, d = .07) => f.box(x, y, X, Y, -DEEP, -DEEP + d, FRAME, M.PLASTER);
  const thin = (x, y, X, Y) => f.wall(x, y, X, Y, FRAME, M.PLASTER, undefined, -DEEP + .025);
  // frame, posts beside the middle part, transom
  bar(l, foot, l + .05, HEAD);
  bar(r - .05, foot, r, HEAD);
  bar(l + .05, HEAD - .05, r - .05, HEAD);
  bar(a - POST, foot, a, HEAD - .05, .1);
  bar(b, foot, b + POST, HEAD - .05, .1);
  bar(l + .05, TRANSOM - .06, a - POST, TRANSOM + .06, .09);
  bar(b + POST, TRANSOM - .06, r - .05, TRANSOM + .06, .09);
  bar(a, TRANSOM - .06, b, TRANSOM + .06, .11);
  // above: four by three panes in the middle, three in each side light
  const up = (HEAD - .05 - TRANSOM - .06) / 3;
  for (let k = 1; k < 4; k++) thin(a + (b - a) * k / 4 - .013, TRANSOM + .06, a + (b - a) * k / 4 + .013, HEAD - .05);
  for (let k = 1; k < 3; k++) for (const [x, X] of [[l + .05, a - POST], [a, b], [b + POST, r - .05]]) thin(x, TRANSOM + .06 + up * k - .013, X, TRANSOM + .06 + up * k + .013);
  // below: four panes in each side light, one large pane in the middle
  const low = (TRANSOM - .06 - foot) / 4;
  for (let k = 1; k < 4; k++) for (const [x, X] of [[l + .05, a - POST], [b + POST, r - .05]]) thin(x, foot + low * k - .013, X, foot + low * k + .013);
  if (door) {
    bar(a, foot, a + .09, TRANSOM - .06, .06);
    bar(b - .09, foot, b, TRANSOM - .06, .06);
    bar(a + .09, foot, b - .09, foot + .22, .06);
    bar(a + .09, TRANSOM - .16, b - .09, TRANSOM - .06, .06);
    f.box(b - .065, .95, b - .035, 1.25, -DEEP + .06, -DEEP + .1, [.7, .7, .7], M.CHROME);
  } else {
    bar(l + .05, foot, r - .05, foot + .05);
    if (hatch) {
      bar(a + .08, foot + .1, a + .13, 1.75, .06);
      bar(b - .13, foot + .1, b - .08, 1.75, .06);
      for (const y of [foot + .1, 1.18, 1.7]) bar(a + .13, y, b - .13, y + .05, .06);
    }
  }
  // casing on the wall, sill, and the shaped crown above
  f.box(l - .1, foot, l, HEAD + .1, 0, .04, WHITE, M.PLASTER);
  f.box(r, foot, r + .1, HEAD + .1, 0, .04, WHITE, M.PLASTER);
  f.box(l, HEAD, r, HEAD + .1, 0, .04, WHITE, M.PLASTER);
  if (!door) f.box(l - .13, foot - .1, r + .13, foot, 0, .08, WHITE, M.PLASTER);
  f.box(c - .27, HEAD + .1, c + .27, HEAD + .16, 0, .05, WHITE, M.PLASTER, undefined, 'lrt');
  f.box(c - .17, HEAD + .16, c + .17, HEAD + .22, 0, .055, WHITE, M.PLASTER, undefined, 'lrt');
  f.box(c - .06, HEAD + .02, c + .06, HEAD + .27, .05, .075, WHITE, M.PLASTER, undefined, 'lrt');
}

/** Red wall from u0 to u1 with windows at the places in list: [middle, options]. */
function wall(f, u0, u1, list, top) {
  let u = u0;
  for (const [c, o = {}] of list) {
    const foot = o.door ? .02 : SILL;
    f.wall(u, 0, c - HALF, top, WINE, M.PLASTER);
    f.wall(c - HALF, 0, c + HALF, foot, WINE, M.PLASTER);
    f.wall(c - HALF, HEAD, c + HALF, top, WINE, M.PLASTER);
    window(f, c, o);
    u = c + HALF;
  }
  f.wall(u, 0, u1, top, WINE, M.PLASTER);
}

/** Glass wall in dark frames, panes about 1.2 m wide, with one rail. */
function glazed(f, u0, u1, v0, v1, frame = DARK, rail = 2.2, step = 1.2) {
  const n = Math.max(1, Math.round((u1 - u0) / step)), w = (u1 - u0) / n;
  for (let k = 0; k < n; k++) {
    const a = u0 + k * w, s = f.seed = (f.seed * 7.31 + .377 + k * .11) % 1;
    f.quad([a, v0, 0], [a + w, v0, 0], [a + w, v1, 0], [a, v1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [w / 8, (v1 - v0) / 8, .5], M.GLASS, [0, s, 0, 0]);
    f.box(a - .03, v0, a + .03, v1, 0, .06, frame, M.METAL, undefined, 'lr');
  }
  f.box(u1 - .03, v0, u1 + .03, v1, 0, .06, frame, M.METAL, undefined, 'lr');
  for (const y of [v0, rail, v1 - .1]) f.box(u0, y, u1, y + (y === rail ? .05 : .1), 0, .05, frame, M.METAL, undefined, 'tb');
}

/** Name and lines on the frieze (front: undefined = the back, without any): ids of src/signs.json, middle as part of the length, width and foot of the picture. */
function lettering(f, front) {
  if (!BRANDS) return;
  // the ground of the letters covers the whole frieze, or their pictures would show as darker patches
  const [gx, gy] = S.kol_name;
  f.decal(0, COLUMN, f.L, 4, .006, [gx + 1, gy + 1, 4, 4]);
  if (front === undefined) return;
  const y = 3.68, put = (id, c, w) => {
    const r = S[id], h = w * r[3] / r[2];
    f.decal(c - w / 2, y + .13 - h / 2, c + w / 2, y + .13 + h / 2, .016, r);
  };
  const m = f.L / 2;
  put('kol_name', m, 3.2);
  for (const s of [-1, 1]) for (const v of [.075, .155]) f.wall(m + s * 2.02 - .2, y + v, m + s * 2.02 + .2, y + v + .028, GOLD, M.PAINT, undefined, .016);
  put(front ? 'kol_our' : 'kol_musu', m - 3.05, 1.2);
  put(front ? 'kol_musu' : 'kol_our', m + 3.05, 1.2);
  if (!front) return;
  put('kol_wine', 2.15, 2.85);
  put('kol_vina', f.L - 2.1, 2.65);
}

/** Flower box on a black stand, the plants grown over it. */
function planter(mesh, u, d, ground, seed) {
  const f = new Face(mesh, at(u - .55, d - .2), at(u + .55, d - .2), ground), leaf = (x, y, z, w, h, col) => {
    for (const a of [0, 1.05, 2.1]) {
      const p = f.P(x, y, z), e = [Math.cos(a + seed) * w, 0, Math.sin(a + seed) * w], q = [Math.cos(a * 2 + x * 40) * .13, h, Math.sin(a * 2 + x * 40) * .13];
      const c = [add(p, mul(e, -1)), add(p, e), add(add(p, q), mul(e, .25)), add(add(p, q), mul(e, -.25))];
      mesh.quad(...c, null, col, M.HEDGE, undefined, [0, 1, 0]);
      mesh.quad(c[1], c[0], c[3], c[2], null, col, M.HEDGE, undefined, [0, 1, 0]);
    }
  };
  f.box(0, .5, 1.1, .78, 0, .4, WOOD, M.WOOD);
  f.quad([1.1, .5, 0], [0, .5, 0], [0, .78, 0], [1.1, .78, 0], null, WOOD, M.WOOD);
  for (const x of [.04, 1.03]) for (const z of [.02, .35]) f.box(x, 0, x + .03, .5, z, z + .03, IRON, M.METAL, undefined, 'lr');
  for (const z of [.02, .35]) f.box(.07, .14, 1.03, .17, z, z + .03, IRON, M.METAL, undefined, 'tb');
  for (let k = 0; k < 30; k++) {
    const tall = k % 3 === 1, h = tall ? .4 + (k * 13 % 7) * .045 : .16 + (k * 5 % 6) * .03;
    leaf(.06 + k * .034, .74, .06 + (k * 7 % 9) * .035, tall ? .022 : .045, h, tall ? PURPLE : mul(LEAF, .8 + (k % 4) * .15));
  }
}

/** Menu in a glazed frame on a stand, a wine barrel beside it. */
function menu(mesh, u, d, ground) {
  const f = new Face(mesh, at(u - .3, d), at(u + .3, d), ground), c = f.P(.62, 0, -.45);
  f.box(.27, 0, .33, .95, -.03, .03, IRON, M.METAL);
  f.box(.08, 0, .52, .03, -.18, .18, IRON, M.METAL);
  const p = [[-.02, .93, .12], [.62, .93, .12], [.62, 1.42, -.1], [-.02, 1.42, -.1]], q = p.map(([x, y, z], i) => [x + (i % 3 ? -.035 : .035), y + (i < 2 ? .035 : -.035), z + .004]);
  f.quad(...p, null, IRON, M.METAL);
  f.quad(...[1, 0, 3, 2].map(i => p[i]), null, IRON, M.METAL);
  f.quad(...q, null, hex('#e8ecec'), M.PAINT);
  mesh.lathe(c, [[.25, 0], [.31, .28], [.33, .45], [.31, .62], [.25, .9]], 14, WOOD, M.WOOD);
  mesh.lathe(c, [[.25, .88], [0, .885]], 14, mul(WOOD, .8), M.WOOD);
  for (const y of [.1, .27, .6, .77]) mesh.lathe(c, [[.29 + (y > .2 && y < .7 ? .03 : 0), y], [.29 + (y > .2 && y < .7 ? .03 : 0), y + .04]], 14, IRON, M.METAL);
}

/** An awning over its outline on the map: hipped cloth on white posts, tables under it. */
function awning(mesh, ring, ground) {
  const mid = [0, 1].map(k => ring.reduce((s, p) => s + p[k], 0) / 4), grow = (p, e) => { const l = Math.hypot(p[0] - mid[0], p[1] - mid[1]); return mid.map((m, k) => m + (p[k] - m) * (1 + e / l)); };
  const low = ring.map(p => grow(p, .4)), y = ground + 2.35, top = ground + 3.4;
  // the ridge runs along the longer sides
  const long = Math.hypot(ring[1][0] - ring[0][0], ring[1][1] - ring[0][1]) > Math.hypot(ring[2][0] - ring[1][0], ring[2][1] - ring[1][1]) ? 0 : 1;
  const half = k => [0, 1].map(i => (ring[k][i] + ring[(k + 1) % 4][i]) / 2), [a, b] = [half(long + 1), half((long + 3) % 4)];
  const ridge = [[a, .22], [b, .22]].map(([p, t]) => p.map((v, i) => v + (mid[i] - v) * t * 2)), V = (p, h) => [p[0], h, p[1]];
  for (let k = 0; k < 4; k++) {
    // corners run anticlockwise on the map: seen from outside, the next corner is on the right
    const p = low[k], q = low[(k + 1) % 4], [s, r] = k === long ? [ridge[0], ridge[1]] : k === (long + 2) % 4 ? [ridge[1], ridge[0]] : k === long + 1 ? [ridge[0], ridge[0]] : [ridge[1], ridge[1]];
    const cloth = [V(p, y), V(q, y), V(s, top), V(r, top)], n = nrm(cloth[0], cloth[1], cloth[2]), w = Math.hypot(p[0] - q[0], p[1] - q[1]);
    mesh.quad(...cloth, [[0, 0], [w, 0], [w, 2], [0, 2]], AWNING, M.PAINT, undefined, n);
    mesh.quad(cloth[1], cloth[0], cloth[3], cloth[2], null, mul(AWNING, .55), M.PAINT, undefined, mul(n, -1));
    const f = new Face(mesh, p, q, y - .16);
    f.box(0, 0, f.L, .17, -.02, 0, mul(AWNING, .85), M.PAINT, undefined, '');
    const post = grow(ring[k], -.15);
    mesh.box([post[0] - .06, ground, post[1] - .06], [.12, 2.4, .12], WHITE, M.METAL, undefined, 'xXzZ');
  }
  const e = [[ring[1][0] - ring[0][0], ring[1][1] - ring[0][1]], [ring[3][0] - ring[0][0], ring[3][1] - ring[0][1]]];
  for (const s of [.2, .5, .8]) for (const t of [.27, .73]) table(mesh, ring[0][0] + e[0][0] * s + e[1][0] * t, ring[0][1] + e[0][1] * s + e[1][1] * t, ground);
}
const nrm = (a, b, c) => {
  const [u, v] = [b, c].map(p => p.map((q, i) => q - a[i])), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
  return n.map(q => q / l);
};

/** Dark table with two chairs. */
function table(mesh, x, z, y) {
  mesh.box([x - .4, y + .7, z - .4], [.8, .04, .8], IRON, M.WOOD, undefined, 'xXYzZ');
  mesh.box([x - .04, y, z - .04], [.08, .7, .08], IRON, M.METAL, undefined, 'xXzZ');
  for (const s of [-1, 1]) {
    const c = x + s * .72;
    mesh.box([c - .22, y + .4, z - .22], [.44, .06, .44], DARK, M.RUBBER);
    mesh.box([s > 0 ? c + .18 : c - .22, y + .46, z - .22], [.04, .42, .44], DARK, M.RUBBER);
    for (const p of [-.2, .17]) for (const q of [-.2, .17]) mesh.box([c + p, y, z + q], [.03, .4, .03], IRON, M.METAL, undefined, 'xXzZ');
  }
}

/** The low white wall round the terrace: a line of points on the map, the outside on its left. */
function lowWall(mesh, line, lo, ground, walls) {
  const T = .15, side = line.map((p, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [-(b[1] - a[1]) / l * T, (b[0] - a[0]) / l * T];
  }), off = (i, s) => [line[i][0] + side[i][0] * s, line[i][1] + side[i][1] * s];
  const h = ground + .62;
  for (let i = 0; i + 1 < line.length; i++) {
    for (const s of [1, -1]) {
      const f = s > 0 ? new Face(mesh, off(i, 1), off(i + 1, 1)) : new Face(mesh, off(i + 1, -1), off(i, -1));
      f.wall(0, lo, f.L, h, WHITE, M.PLASTER);
      f.box(0, h, f.L, h + .06, -T, .03, CREAM, M.PLASTER, undefined, 'tb');
    }
    walls.push([line[i], line[i + 1], 0]);
  }
  for (const [i, j] of [[0, 1], [line.length - 1, line.length - 2]]) {
    const f = i ? new Face(mesh, off(i, 1), off(i, -1)) : new Face(mesh, off(i, -1), off(i, 1));
    f.wall(0, lo, f.L, h + .06, WHITE, M.PLASTER);
    void j;
  }
}

function build({ mesh, put, ground: g, lo = -.3 }) {
  const lights = [], walls = [], circles = [];
  const TOP = 3.72;
  // floor under the colonnade
  const floor = [at(-PORCH - .3, PORCH + .3), at(L + PORCH + .3, PORCH + .3), at(L + PORCH + .3, -D - PORCH), at(-PORCH - .3, -D - PORCH)];
  mesh.polygon([floor], g + .015, PAVE, M.GRANITE);
  for (const f of sides(mesh, PORCH + .3)) f.wall(0, lo, f.L, g + .015, PAVE, M.GRANITE);

  // ---- walls: seven bays in front, the door in the middle
  const [front, right, back, left] = sides(mesh, 0, g), pitch = 1.87;
  wall(front, 0, L, Array.from({ length: 7 }, (_, k) => [L / 2 + (k - 3) * pitch, k === 3 ? { door: true } : { hatch: !k }]), TOP);
  // the sides: two windows, then glass up to the back
  wall(right, 0, 3.7, [[.95], [2.75]], TOP);
  glazed(right, 3.7, D, 0, TOP);
  wall(left, D - 3.7, D, [[D - 2.75], [D - .95]], TOP);
  glazed(left, 0, D - 3.7, 0, TOP);
  // the back, which runs the other way: a window on each side of the glass wing
  wall(back, 0, L - WING.b, [[(L - WING.b) / 2]], TOP);
  wall(back, L - WING.a, L, [[L - WING.a / 2]], TOP);
  back.wall(L - WING.b, WING.h - .1, L - WING.a, TOP, WINE, M.PLASTER);

  // ---- colonnade: 10 columns in front, 6 on each side, 3 at the back as far as the wing
  const e = PORCH, stepU = (L + 2 * e) / 9, stepD = (D + 2 * e) / 5, columns = [];
  for (let k = 0; k < 10; k++) {
    columns.push([-e + k * stepU, e, 0]);
    if (k < 3 || k > 6) columns.push([-e + k * stepU, -D - e, 2]);
  }
  for (let k = 1; k < 5; k++) columns.push([L + e, e - k * stepD, 1], [-e, e - k * stepD, 3]);
  const yaw = Math.atan2(N[0], N[1]);
  for (const [u, d, side] of columns) {
    const p = at(u, d);
    put('kolColumn', p[0], g + .01, p[1], yaw - side * Math.PI / 2);
    circles.push([p[0], p[1], .2]);
  }

  // ---- ceiling, beam with the frieze, cornice, gutter and the hipped roof
  around(mesh, g, [[0, TOP], [e - .17, TOP]], CEILING, M.PLASTER);
  around(mesh, g, [[e - .17, TOP], [e - .17, COLUMN], [e + .17, COLUMN], [e + .17, 4.0]], CREAM, M.PAINT);
  around(mesh, g, [[e + .17, 4.0], [e + .22, 4.02], [e + .22, 4.07], [e + .5, 4.1], [e + .5, 4.2], [e + .56, 4.24], [e + .58, 4.33]], WHITE, M.PAINT);
  around(mesh, g, [[e + .58, 4.33], [e + .66, 4.33], [e + .66, EAVE], [e + .6, EAVE]], GUTTER, M.METAL);
  const E = e + .64, half = D / 2 + E, P = (u, d, y) => { const q = at(u, d); return [q[0], g + y, q[1]]; };
  const y0 = EAVE - .02, C = [[-E, E], [L + E, E], [L + E, -D - E], [-E, -D - E]], R = [[-E + half, -D / 2], [L + E - half, -D / 2]], slope = Math.hypot(half, RIDGE - y0);
  const eave = i => P(...C[i % 4], y0), ridge = k => P(...R[k], RIDGE), long = L + 2 * E;
  for (const [i, a, b] of [[0, 1, 0], [2, 0, 1]]) mesh.quad(eave(i), eave(i + 1), ridge(a), ridge(b), [[0, 0], [long, 0], [long - half, slope], [half, slope]], ROOF, M.ROOF_METAL);
  for (const [i, k] of [[1, 1], [3, 0]]) mesh.quad(eave(i), eave(i + 1), ridge(k), ridge(k), [[0, 0], [2 * half, 0], [half, slope], [half, slope]], ROOF, M.ROOF_METAL);
  mesh.tube(ridge(0), ridge(1), .05, .05, 6, GUTTER, M.METAL);
  for (let i = 0; i < 4; i++) mesh.tube(eave(i), ridge(i === 1 || i === 2 ? 1 : 0), .04, .04, 6, mul(ROOF, .75), M.METAL);
  for (const [u, d, y] of [[L * .53, -1.6, 5.5], [L + .3, -D / 2, 4.95]]) { // two vents
    const p = P(u, d, y);
    mesh.box([p[0] - .13, p[1] - .4, p[2] - .13], [.26, .72, .26], GUTTER, M.METAL, undefined, 'xXzZ');
    mesh.box([p[0] - .18, p[1] + .32, p[2] - .18], [.36, .06, .36], GUTTER, M.METAL);
  }
  const frieze = sides(mesh, e + .17, g);
  frieze.forEach((f, k) => lettering(f, k === 2 ? undefined : !k));
  // a small spotlight over every column of the three open sides
  [[0, 10, stepU], [1, 6, stepD], [3, 6, stepD]].forEach(([k, n, s]) => {
    for (let i = 0; i < n; i++) frieze[k].box(.17 + i * s - .035, 3.66, .17 + i * s + .035, 3.73, 0, .1, IRON, M.METAL);
  });
  for (const k of [1, 4.5, 8]) { const p = P(-e + stepU * k, .75, 3.45); lights.push([...p, .6]); }

  // ---- what stands between the columns
  for (const k of [3, 5, 7]) planter(mesh, L + e - stepU * (k - .5), e, g + .015, k);
  for (const k of [.5, 8.5]) menu(mesh, -e + stepU * k, e - .15, g + .015);

  // ---- glass wing behind
  const w = [[WING.b, -D], [WING.b, WING.back], [WING.a, WING.back], [WING.a, -D]], roof = [];
  for (let i = 0; i < 3; i++) {
    const f = new Face(mesh, at(...w[i]), at(...w[i + 1]), g);
    f.box(0, lo - g, f.L, .3, -.05, .04, WHITE, M.PLASTER, undefined, 't');
    glazed(f, 0, f.L, .3, WING.h, DARK, 2.3);
  }
  for (const [u, d] of [[WING.a - .3, -D - 1.9], [WING.b + .3, -D - 1.9], [WING.b + .3, WING.back - .3], [WING.a - .3, WING.back - .3]]) roof.push(at(u, d));
  // it begins under the eaves of the pavilion, low enough to pass below them
  roof[0] = at(WING.a - .3, -D + .02);
  roof[1] = at(WING.b + .3, -D + .02);
  slab(mesh, roof, g + WING.h, .16, GUTTER);
  lights.push([...P(L / 2, WING.back + 3.5, 2.8), .5]);

  // ---- light flat roofs between the pavilion, the wing and the awnings, screens of glass at the street end, lamps on strings
  const near = [[AWNINGS[0][0], AWNINGS[0][3], WING.b + .3, L + e], [AWNINGS[1][3], AWNINGS[1][0], WING.a - .3, -e]];
  near.forEach(([p, q, u, corner], k) => {
    const post = at(corner, -D - e - .25), inner = at(u, -D - e - .25), end = at(u, WING.back - .3), ring = [post, p, q, end, inner];
    slab(mesh, ring, g + 3.02, .1, mul(DARK, 1.6));
    const f = k ? new Face(mesh, p, post, g) : new Face(mesh, post, p, g);
    glazed(f, .15, f.L - .1, .62, 3.02, WHITE, 2.3, 1.7);
    for (const t of [.35, .65]) table(mesh, inner[0] + (q[0] - inner[0]) * t + (p[0] - q[0]) * .3, inner[1] + (q[1] - inner[1]) * t + (p[1] - q[1]) * .3, g + .015);
    lights.push([(inner[0] + p[0]) / 2, g + 2.7, (inner[1] + p[1]) / 2, .5]);
    // the string runs from the last column over the edge of the awning
    const [a, b] = [k ? AWNINGS[1][2] : AWNINGS[0][1], p], line = [post, b, a];
    for (let s = 0; s < 2; s++) {
      const [c, d] = [line[s], line[s + 1]], at2 = t => [c[0] + (d[0] - c[0]) * t, g + 3.25 - .8 * t * (1 - t), c[1] + (d[1] - c[1]) * t];
      for (let i = 0; i < 6; i++) mesh.tube(at2(i / 6), at2((i + 1) / 6), .008, .008, 3, IRON, M.RUBBER);
      for (let i = 0; i < 6; i++) mesh.lathe(add(at2((i + .5) / 6), [0, -.11, 0]), [[0, 0], [.035, .035], [.03, .07], [.012, .1]], 6, hex('#ffd58a'), M.SIGN, [0, 1, 0, 0]);
    }
  });
  for (const a of AWNINGS) awning(mesh, a, g);

  // ---- the low wall round the terrace, open towards the park between the awnings
  const out = (ring, i, d) => { const m = [0, 1].map(k => ring.reduce((s, p) => s + p[k], 0) / 4), l = Math.hypot(ring[i][0] - m[0], ring[i][1] - m[1]); return ring[i].map((v, k) => v + (v - m[k]) / l * d); };
  lowWall(mesh, [at(L + e, -D - e - .35), out(AWNINGS[0], 0, .1), out(AWNINGS[0], 1, .6), out(AWNINGS[0], 2, .6)].reverse(), lo, g, walls);
  lowWall(mesh, [at(-e, -D - e - .35), out(AWNINGS[1], 3, .1), out(AWNINGS[1], 2, .6), out(AWNINGS[1], 1, .6)], lo, g, walls);

  const body = [at(-e, e), at(L + e, e), at(L + e, -D - e), at(-e, -D - e)], brow = [at(-E, E), at(L + E, E), at(L + E, -D - E), at(-E, -D - E)];
  return { lights, walls, circles, shells: [
    { r: body, y0: 0, y1: g + COLUMN, top: g + COLUMN, wall: [.42, .25, .25], roof: ROOF },
    { r: brow, y0: g + COLUMN, y1: g + EAVE, top: g + EAVE, wall: CREAM, roof: ROOF },
    { r: [at(1.5, -1), at(L - 1.5, -1), at(L - 1.5, -D + 1), at(1.5, -D + 1)], y0: g + EAVE, y1: g + 5.5, top: g + 5.5, wall: ROOF, roof: ROOF },
    { r: w.map(p => at(...p)), y0: 0, y1: g + WING.h, top: g + WING.h, wall: DARK, roof: GUTTER },
    ...AWNINGS.map(r => ({ r, y0: g + 2.3, y1: g + 3, top: g + 3, wall: AWNING, roof: AWNING })),
  ] };
}

/** Flat roof of thickness t over a ring of the map, seen from above and from below. */
function slab(mesh, ring, y, t, col) {
  let a = 0;
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; });
  const r = a > 0 ? [...ring] : [...ring].reverse(), first = mesh.i.length;
  mesh.polygon([r], y, mul(col, .8), M.PAINT);
  // the same from below: turn the triangles and their normals over
  for (let i = first; i < mesh.i.length; i += 3) [mesh.i[i + 1], mesh.i[i + 2]] = [mesh.i[i + 2], mesh.i[i + 1]];
  for (let k = mesh.n - r.length; k < mesh.n; k++) mesh.v[k * 14 + 4] = -1;
  mesh.polygon([r], y + t, col, M.METAL);
  r.forEach((p, i) => { const f = new Face(mesh, r[(i + 1) % r.length], p, y); f.wall(0, 0, f.L, t, col, M.METAL); });
}

export default {
  id: 88020091, parts: [13717068, 1023163297, 1023163298], /* the roof over the whole terrace, and its two awnings */ replaces: 'building',
  meshes: () => ({ kolColumn: [column(), column(1)] }), build,
};
