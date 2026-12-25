import { mix } from '../math';
import type { Look } from '../body';
import { LOWER, SHOE, SKIN, SOLE, Shape, bell, sst, steps, type How, type Ring } from './shape';
/** Hands, legs and shoes. `d` is 1 on the left of the body and -1 on the right; places are joints of the rest pose. */

/** A loose hand: the palm looks at the thigh, the fingers are half bent, the little finger most, and the thumb lies beside the first. */
export function hand(m: Shape, at: number[], bone: number, d: number, woman: boolean, best: boolean, slot = SKIN /* or that of a glove */) {
  const k = woman ? 0.86 : 1,
    H = (x: number, y: number, z: number, rx: number, rz: number, t = 1): Ring => ({
      c: [at[0] - d * x * k, at[1] - y * k, at[2] + z * k + 0.004],
      r: [rx * k, rz * k],
      a: bone,
      t,
    });
  if (!best) {
    m.tube(
      [
        H(0, -0.03, 0, 0.02, 0.027),
        H(0, 0.03, 0.004, 0.0165, 0.034),
        H(0.002, 0.085, 0.005, 0.0145, 0.04),
        H(0.018, 0.125, 0.002, 0.013, 0.036),
        H(0.045, 0.146, 0, 0.007, 0.028),
      ],
      slot,
      [1, 0, 0],
      { seg: 7 },
    );
    return;
  }
  const palm = [
    H(0, -0.035, 0, 0.018, 0.021),
    H(0, -0.004, 0, 0.0185, 0.0235),
    H(0, 0.012, 0.001, 0.0178, 0.0265),
    H(0, 0.028, 0.003, 0.0165, 0.033),
    H(0.0005, 0.055, 0.005, 0.0158, 0.0395),
    H(0.001, 0.08, 0.004, 0.0142, 0.0415),
    H(0.003, 0.094, 0.003, 0.0105, 0.039),
  ];
  m.tube(palm, slot, [1, 0, 0], { seg: 12, square: 0.92 });
  const finger = (x: number, y: number, z: number, long: number, r: number, bend: number[], fan: number) => {
    // three bones, each bent further towards the palm
    const l = [0.46, 0.3, 0.24],
      out: Ring[] = [H(x, y - 0.014, z, r * 0.95, r, 0.92)];
    let a = 0;
    l.forEach((q, n) => {
      a += bend[n];
      const s = q * long,
        X = x + Math.sin(a) * s,
        Y = y + Math.cos(a) * s,
        Z = z + fan * s,
        f = 1 - 0.1 * n;
      out.push(
        H(mix(x, X, 0.12), mix(y, Y, 0.12), mix(z, Z, 0.12), r * f * 1.04, r * f * 1.04),
        H(mix(x, X, 0.55), mix(y, Y, 0.55), mix(z, Z, 0.55), r * f * 0.94, r * f * 0.94),
      );
      [x, y, z] = [X, Y, Z];
    });
    out.push(H(x, y, z, r * 0.62, r * 0.66), H(x + Math.sin(a) * 0.003, y + Math.cos(a) * 0.003, z, r * 0.2, r * 0.2));
    m.tube(out, slot, [0, 0, 1], { seg: 7 });
  };
  const row: [number, number, number, number, number][] = [
    [0.0285, 0.088, 0.074, 0.0086, 0.05],
    [0.0105, 0.091, 0.082, 0.0089, 0.01],
    [-0.0075, 0.089, 0.076, 0.0086, -0.02],
    [-0.0245, 0.083, 0.06, 0.0075, -0.06],
  ];
  row.forEach(([z, y, l, r, fan], n) => finger(0.003, y, z, l, r, [0.28 + n * 0.07, 0.5 + n * 0.07, 0.3 + n * 0.04], fan));
  m.tube(
    [
      H(0.003, 0.012, 0.02, 0.0115, 0.0125, 0.95),
      H(0.009, 0.036, 0.037, 0.0125, 0.0125),
      H(0.0155, 0.06, 0.046, 0.0102, 0.0105),
      H(0.02, 0.079, 0.047, 0.0096, 0.0098),
      H(0.0245, 0.096, 0.044, 0.0078, 0.0082),
      H(0.0265, 0.104, 0.042, 0.003, 0.003),
    ],
    slot,
    [1, 0, 0],
    { seg: 8 },
  );
}

/** One leg in its trousers: a full thigh that meets the other at the top, the knee, the calf set back from the shin, and cloth that gathers on the shoe. */
export function leg(m: Shape, K: Look, lod: number, s: number, hi: number[], kn: number[], an: number[], long: boolean) {
  const T = 7 + s,
    C = 9 + s,
    foot = 11 + s,
    wide = K.leg ?? 1,
    woman = !!K.woman,
    slim = wide < 0.9 ? 1 : 0,
    best = lod === 0,
    first = m.c.length;
  const G = (y: number, rx: number, rz: number, f: number, a: number, b = a, w = 0, t = 1): Ring => {
    const up = y > kn[1],
      u = up ? (hi[1] - y) / (hi[1] - kn[1]) : (kn[1] - y) / (kn[1] - an[1]),
      A = up ? hi : kn,
      B = up ? kn : an,
      q = mix(1, wide, sst(0.85, 0.6, y));
    return { c: [mix(A[0], B[0], u), y, mix(A[2], B[2], u) + f], r: [rx * q * (woman ? 0.98 : 1), rz * q], a, b, w, t };
  };
  const by = (a: number, b: number) => mix(a, b, slim),
    rows: Ring[] = [
      G(by(0.05, 0.08), by(0.056, 0.034), by(0.071, 0.042), by(-0.008, 0.002), C, foot, 0.35, 0.8),
      G(0.1, by(0.0545, 0.036), by(0.0665, 0.044), by(-0.005, 0), C, foot, 0.12),
      G(0.17, by(0.0535, 0.043), by(0.061, 0.051), -0.006, C),
      G(0.24, by(0.055, 0.052), by(0.0635, 0.061), -0.011, C),
      G(0.31, by(0.0575, 0.0595), by(0.068, 0.07), -0.015, C),
      G(0.37, by(0.0575, 0.06), by(0.0685, 0.0705), -0.014, C),
      G(0.43, by(0.056, 0.0575), 0.065, -0.006, T, C, 0.85),
      G(0.465, 0.0575, 0.0655, 0.001, T, C, 0.68),
      G(0.5, 0.0595, 0.0665, 0.004, T, C, 0.5),
      G(0.535, 0.0605, 0.067, 0.004, T, C, 0.28),
      G(0.58, 0.0645, 0.0705, 0.003, T, C, 0.06),
      ...(long
        ? [G(0.63, 0.068, 0.074, 0.002, T)] /* the rest is hidden, and would only poke through */
        : [
            G(0.66, 0.0755, 0.082, 0.001, T),
            G(0.74, 0.0845, 0.0925, -0.003, T),
            G(0.8, 0.087, 0.0975, -0.007, 0, T, 0.93),
            G(0.855, 0.077, 0.099, -0.009, 0, T, 0.75),
            G(0.92, 0.062, 0.09, -0.008, 0, T, 0.35),
          ]),
    ];
  m.loft(
    rows.map((q, n) => (K.woman && n > 8 ? { ...q, r: [q.r[0] * 1.02, q.r[1] * 1.02] } : q)),
    LOWER,
    { seg: [20, 9, 5][lod], x: K.top === 'dress' ? 4 : 0 /* tights lie flat */ },
  );
  // cloth: it stacks above the shoe, pulls behind the knee and hangs in long folds from the seat
  if (best && K.top !== 'dress')
    for (let k = first; k < m.c.length; k++) {
      const o = k * 3,
        y = m.p[o + 1],
        u = y > kn[1] ? (hi[1] - y) / (hi[1] - kn[1]) : (kn[1] - y) / (kn[1] - an[1]),
        A = y > kn[1] ? hi : kn,
        B = y > kn[1] ? kn : an;
      const x = m.p[o] - mix(A[0], B[0], u),
        z = m.p[o + 2] - mix(A[2], B[2], u),
        l = Math.hypot(x, z) || 1,
        a = Math.atan2(x, z),
        loose = 1 - slim * 0.6;
      const f =
        loose *
          (0.0034 *
            bell(y - 0.12, 0.05) *
            Math.sin(y * 105 + 2.6 * Math.sin(a + s) + 1.3 * Math.sin(a * 2 + 1)) *
            (0.5 + 0.5 * Math.sin(a * 2 + s * 2)) +
            0.0022 * Math.sin(a * 3 + y * 9 + s * 2) * sst(0.62, 0.5, Math.abs(y - 0.35) + 0.3)) +
        0.0028 * bell(y - 0.5, 0.055) * (z < 0 ? 1 : 0.35) * Math.sin(y * 95 + 2.4 * Math.sin(a * 2 + s)) +
        0.0025 * bell(y - 0.75, 0.08) * Math.sin(y * 60 - Math.abs(a) * 3);
      m.p[o] += (x / l) * f;
      m.p[o + 2] += (z / l) * f;
    }
}

/** A shoe: the outsole with its waist and a toe that lifts, the upper with a raised toe cap, tongue and collar. */
export function shoe(m: Shape, at: number[], bone: number, d: number, woman: boolean, lod: number, boots: boolean) {
  const w = woman ? 0.87 : 1,
    l = woman ? 0.92 : 1,
    best = lod === 0,
    fine = lod < 2,
    bow = (z: number) => 0.003 + 0.007 * sst(-0.02, 0.12, z) - 0.006 * sst(0.13, 0.2, z); // the outline turns in towards the big toe
  const F = (z: number, x: number, low: number, top: number, t = 1): Ring => ({
    c: [at[0] + d * bow(z), (low + top) / 2, at[2] + z * l],
    r: [x * w, (top - low) / 2],
    a: bone,
    t,
  });
  const upper = [
    F(-0.077, 0.013, 0.018, 0.044),
    F(-0.073, 0.023, 0.017, 0.056),
    F(-0.062, 0.03, 0.016, 0.071),
    F(-0.035, 0.034, 0.016, 0.092),
    F(-0.005, 0.035, 0.016, 0.104),
    F(0.022, 0.0355, 0.016, 0.101),
    F(0.045, 0.0365, 0.016, 0.089),
    F(0.075, 0.039, 0.016, 0.0735),
    F(0.105, 0.0415, 0.016, 0.0615),
    F(0.135, 0.0415, 0.017, 0.0535),
    F(0.16, 0.037, 0.018, 0.048),
    F(0.178, 0.0285, 0.019, 0.041),
    F(0.188, 0.016, 0.021, 0.034),
  ];
  m.tube(upper, SHOE, [1, 0, 0], { seg: [14, 9, 6][lod], square: 0.86, caps: true });
  if (!fine) return;
  const side: How = { seg: best ? 14 : 8, square: 0.62 },
    lift = (z: number) => 0.008 * sst(0.13, 0.2, z);
  const sole = (z: number, x: number, thick: number): Ring => F(z, x, lift(z), lift(z) + thick);
  m.tube(
    [
      sole(-0.084, 0.017, 0.026),
      sole(-0.076, 0.029, 0.028),
      sole(-0.055, 0.035, 0.028),
      sole(-0.01, 0.0345, 0.026),
      sole(0.04, 0.0375, 0.024),
      sole(0.09, 0.0435, 0.023),
      sole(0.13, 0.0445, 0.022),
      sole(0.162, 0.039, 0.022),
      sole(0.184, 0.028, 0.021),
      sole(0.196, 0.014, 0.018),
    ],
    SOLE,
    [1, 0, 0],
    side,
  );
  if (!best || boots) return;
  for (const z of steps(0.036, 0.092, 4)) {
    // laces
    const top = mix(0.0955, 0.068, (z - 0.036) / 0.056),
      W = 0.015 * w,
      X = at[0] + d * bow(z),
      Z = at[2] + z * l;
    m.tube(
      [
        [-W, -0.004],
        [-W * 0.5, 0.001],
        [0, 0.0022],
        [W * 0.5, 0.001],
        [W, -0.004],
      ].map(([x, y]) => ({ c: [X + x, top + y, Z], r: [0.0024, 0.0016], a: bone, t: 0.93 })),
      SOLE,
      [0, 0, 1],
      { seg: 5 },
    );
  }
}
