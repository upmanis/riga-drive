import { mix } from '../../../src/math';
import { LOWER } from '../../../src/human/cast';
import { bell, sst, type Ring, type Shape } from './shape';

/** One leg in its trousers: a full thigh that meets the other at the top, the knee, the calf set back from the shin, and cloth that gathers on the shoe. */
export function leg(m: Shape, lod: number, s: number, hi: number[], kn: number[], an: number[]) {
  const T = 7 + s,
    C = 9 + s,
    foot = 11 + s,
    best = lod === 0,
    first = m.c.length;
  const G = (y: number, rx: number, rz: number, f: number, a: number, b = a, w = 0, t = 1): Ring => {
    const up = y > kn[1],
      u = up ? (hi[1] - y) / (hi[1] - kn[1]) : (kn[1] - y) / (kn[1] - an[1]),
      A = up ? hi : kn,
      B = up ? kn : an,
      q = 1;
    return { c: [mix(A[0], B[0], u), y, mix(A[2], B[2], u) + f], r: [rx * q, rz * q], a, b, w, t };
  };
  const by = (a: number, _: number) => a,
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
      G(0.63, 0.068, 0.074, 0.002, T) /* the rest is hidden, and would only poke through */,
    ];
  m.loft(
    rows,
    LOWER,
    { seg: [20, 9, 5][lod], x: 0 },
  );
  // cloth: it stacks above the shoe, pulls behind the knee and hangs in long folds from the seat
  if (best)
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
        loose = 1;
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
