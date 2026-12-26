// The cast-iron poster column beside the Laima clock. Metres, y up from the pavement.
// By eye from photographs: every proportion, and the sixteen palmettes (they stand 22.5 degrees apart).
// Guessed: the size, from a shaft 1.2 m across; the photographs hold nothing to measure it by.
// The posters are the game's own designs, not those in the photographs.
import { M, add, hex, mul } from './geom.mjs';

/** its node in OpenStreetMap; other columns in the city look different */
export const ORNATE = 8792126283;
/** shaft, foot and highest point */
export const COLUMN = { r: 0.6, foot: 0.63, top: 4.03 };
/** posters: six round the shaft in two rows, bottom and top of each row */
export const ROWS = [
  [0.31, 1.25],
  [1.39, 2.33],
];
export const ROUND = 6;

const IRON = hex('#77746b'),
  DARK = hex('#5b5952'),
  FOOT = hex('#4d4d4b'),
  SETTS = hex('#8d877c'),
  SEG = 40,
  PALMETTES = 16,
  STEP = (2 * Math.PI) / PALMETTES;

/** outline of half a petal with a blunt end: how far along it, how wide there, and how high its ridge stands */
const LEAF = [
  [0, 0.2, 0.01],
  [0.8, 0.95, 0.022],
  [0.95, 0.75, 0.018],
  [1.02, 0.25, 0.004],
];

export function posterColumn(mesh, [x, y, z]) {
  const c = [x, y, z],
    turn = (prof, col, mat = M.METAL, seg = SEG) => mesh.lathe(c, prof, seg, col, mat);
  // a ring of setts, the foot, the shaft with the band between the two rows of posters
  turn([[0.82, -0.12], [0.82, 0.012], [0.6, 0.016]], SETTS, M.STONE);
  turn([[0.63, -0.1], [0.63, 0.235], [0.6, 0.26]], FOOT);
  turn([[0.6, 0.26], [0.6, 2.8]], IRON);
  turn([[0.6, 1.29], [0.622, 1.3], [0.622, 1.34], [0.6, 1.35]], FOOT);
  // the collar, the plain drum above it and the mouldings under the eaves
  turn([[0.6, 2.77], [0.612, 2.785], [0.632, 2.8], [0.632, 2.825], [0.612, 2.85], [0.612, 3.05]], IRON);
  turn([[0.612, 3.05], [0.59, 3.07], [0.59, 3.09], [0.625, 3.11], [0.64, 3.135]], IRON);
  turn([[0.64, 3.135], [0.65, 3.14], [0.65, 3.185], [0.7, 3.19]], DARK);
  turn([[0.7, 3.19], [0.735, 3.2], [0.735, 3.255], [0.75, 3.27], [0.76, 3.3], [0.72, 3.3]], IRON);
  // a row of beads in the shade under them
  const BEADS = 72;
  for (let k = 0; k < BEADS; k++) {
    const a = (k / BEADS) * 2 * Math.PI,
      at = (r, h, d) => [x + Math.cos(a + d) * r, y + h, z - Math.sin(a + d) * r],
      tip = at(0.682, 3.163, 0),
      P = [at(0.65, 3.143, -0.03), at(0.65, 3.143, 0.03), at(0.65, 3.183, 0.03), at(0.65, 3.183, -0.03)];
    P.forEach((p, i) => facet(mesh, p, P[(i + 1) % 4], tip, IRON));
  }
  // the low rim that the palmettes grow out of
  turn([[0.752, 3.3], [0.772, 3.36], [0.76, 3.372], [0.72, 3.345]], DARK);
  roof(mesh, c);
  for (let k = 0; k < PALMETTES; k++) {
    palmette(mesh, c, k * STEP, 0.092, 0.19, 9);
    palmette(mesh, c, (k + 0.5) * STEP, 0.05, 0.095, 5);
  }
  // the knob
  turn([[0.17, 3.585], [0.155, 3.6], [0.155, 3.63], [0.148, 3.64], [0.138, 3.68], [0.11, 3.72], [0.07, 3.75]], IRON, M.METAL, 24);
  turn([[0.07, 3.75], [0.058, 3.765], [0.058, 3.785], [0.09, 3.8], [0.118, 3.825], [0.128, 3.87]], IRON, M.METAL, 24);
  turn([[0.128, 3.87], [0.146, 3.875], [0.146, 3.895], [0.132, 3.9]], IRON, M.METAL, 24);
  const ball = Array.from({ length: 8 }, (_, k) => [0.13 * Math.cos((k / 7) * (Math.PI / 2)), 3.9 + 0.13 * Math.sin((k / 7) * (Math.PI / 2))]);
  turn(ball, IRON, M.METAL, 24);
}

/** a triangle whose corners go counter-clockwise seen from outside */
function facet(mesh, a, b, c, col) {
  const u = b.map((q, i) => q - a[i]),
    v = c.map((q, i) => q - a[i]),
    n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
    l = Math.hypot(...n) || 1,
    s = mesh.n;
  for (const p of [a, b, c]) mesh.vert(p, mul(n, 1 / l), [p[0] + p[2], p[1]], col, M.METAL);
  mesh.tri(s, s + 1, s + 2);
}

/** sixteen flat sheets that rise to the knob, with a raised strip over each seam */
function roof(mesh, [x, y, z]) {
  const at = (r, h, a) => [x + Math.cos(a) * r, y + h, z - Math.sin(a) * r],
    [R, H, r, h] = [0.74, 3.33, 0.16, 3.6];
  for (let k = 0; k < PALMETTES; k++) {
    const a = (k - 0.5) * STEP,
      b = a + STEP,
      w = 0.018;
    mesh.quad(at(R, H, a), at(R, H, b), at(r, h, b), at(r, h, a), [[0, 0], [0.29, 0], [0.18, 0.64], [0.11, 0.64]], IRON, M.METAL);
    const ridge = [at(R, H + 0.022, a), at(r, h + 0.022, a)];
    for (const s of [-1, 1]) {
      const low = [at(R, H, a + (s * w) / R), at(r, h, a + (s * w) / r)],
        P = s < 0 ? [low[0], ridge[0], ridge[1], low[1]] : [ridge[0], low[0], low[1], ridge[1]];
      mesh.quad(...P, undefined, IRON, M.METAL);
    }
  }
}

/** A fan of leaves standing on the eaves and leaning out. half: half its width, high: its height, n: how many leaves. */
function palmette(mesh, [x, y, z], a, half, high, n) {
  const out = [Math.cos(a), 0, -Math.sin(a)],
    side = [-Math.sin(a), 0, -Math.cos(a)],
    lean = 0.35,
    /* u to its left seen from its back, v upwards, d out of its face */
    at = (u, v, d) => add([x, y + 3.3 + v, z], add(mul(out, 0.755 + v * lean + d), mul(side, u))),
    rim = Array.from({ length: 11 }, (_, k) => {
      const t = (k / 10) * Math.PI;
      return [Math.cos(t) * half, high * (0.48 + 0.52 * Math.sin(t))];
    }),
    plate = [[half * 0.55, 0], ...rim, [-half * 0.55, 0]],
    mid = [0, high * 0.4];
  // the plate behind the leaves, seen from both sides and from its edge
  plate.forEach((p, i) => {
    const q = plate[(i + 1) % plate.length];
    facet(mesh, at(...p, 0), at(...q, 0), at(...mid, 0), DARK);
    facet(mesh, at(...q, -0.02), at(...p, -0.02), at(...mid, -0.02), IRON);
    facet(mesh, at(...p, -0.02), at(...q, -0.02), at(...q, 0), IRON);
    facet(mesh, at(...p, -0.02), at(...q, 0), at(...p, 0), IRON);
  });
  // the leaves spread from the foot, each with a ridge along its middle
  const from = [0, high * 0.16];
  for (let k = 0; k < n; k++) {
    const t = Math.PI * (-0.06 + (1.12 * k) / (n - 1)),
      tip = [Math.cos(t) * half, high * (0.48 + 0.52 * Math.sin(t))],
      d = [tip[0] - from[0], tip[1] - from[1]],
      l = Math.hypot(...d),
      w = (half * 1.12 * Math.PI) / (n - 1) / 2,
      on = (s, e, h) => at(from[0] + d[0] * s - (d[1] / l) * e * w, from[1] + d[1] * s + (d[0] / l) * e * w, h);
    for (let j = 0; j + 1 < LEAF.length; j++) {
      const [s0, w0, h0] = LEAF[j],
        [s1, w1, h1] = LEAF[j + 1],
        A = on(s0, 0, h0),
        B = on(s1, 0, h1);
      for (const e of [1, -1]) {
        const C = on(s0, w0 * e, 0.001),
          D = on(s1, w1 * e, 0.001);
        for (const T of [[A, B, D], [A, D, C]]) facet(mesh, ...(e > 0 ? T : T.toReversed()), IRON);
      }
    }
  }
  // the little boss they grow from
  const sixth = Math.PI / 3,
    boss = Array.from({ length: 6 }, (_, k) => at(Math.cos(k * sixth) * half * 0.24, high * (0.14 + 0.12 * Math.sin(k * sixth)), 0));
  boss.forEach((p, i) => facet(mesh, p, boss[(i + 1) % 6], at(0, high * 0.14, 0.026), IRON));
}
