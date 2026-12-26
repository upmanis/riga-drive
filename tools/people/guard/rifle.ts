import { SHOE } from '../../../src/human/cast';
import type { Ring, Shape } from './shape';
/** What the honour guard has besides a greatcoat: a belt, a rifle, and the mat they stand on. The buckle is painted, see `guard` in people.wgsl. */

export function belt(m: Shape, around: (y: number, off: number) => Ring) {
  const rows = [
    [1.054, 0.012],
    [1.055, 0.021],
    [1.1, 0.021],
    [1.101, 0.012],
  ];
  m.loft(
    rows.map(([y, off]) => around(y, off)),
    SHOE,
    { caps: false },
  );
}

/** An M16A1 with a bayonet, upright with its butt on the ground, and the mat. They move with the bone that carries umbrellas; `u`: its joint in the rest pose.
 *  Places are metres: x to the left, y up from the ground, z forwards, from the barrel. */
export function arms(m: Shape, u: number[], lod: number) {
  /** the ground and the barrel as seen from the joint: the hand is .872 up, the joint .02 below it and .03 before it, see POST in guards.ts */
  const X = u[0] + 0.035,
    Y = u[1] - 0.852,
    Z = u[2] - 0.022,
    fine = lod < 2,
    seg = [10, 8, 5][lod];
  const ring = ([y, z, w, d, t = 1]: number[]): Ring => ({ c: [X, Y + y, Z + z], r: [w, d], a: 13, t });
  /** upright pieces: height, how far forward, half width, half depth, tint */
  const post = (rows: number[][], square = 0.4) => m.loft(rows.map(ring), SHOE, { seg, square });
  /** pieces that stand out from it: the same numbers, but they are half width and half height */
  const out = (rows: number[][]) => m.tube(rows.map(ring), SHOE, [1, 0, 0], { seg, square: 0.4 });
  // butt, receiver, handguard, barrel with its flash hider
  post([
    [0, 0.045, 0.017, 0.06],
    [0.012, 0.045, 0.019, 0.063],
    [0.14, 0.028, 0.019, 0.044],
    [0.262, 0.01, 0.018, 0.026],
  ]);
  post([
    [0.255, 0.008, 0.015, 0.03, 1.25],
    [0.3, 0.012, 0.016, 0.036, 1.25],
    [0.43, 0.012, 0.016, 0.036, 1.25],
    [0.475, 0.002, 0.016, 0.026, 1.25],
  ]);
  post(
    [
      [0.472, 0, 0.026, 0.029],
      [0.5, 0, 0.026, 0.029],
      [0.765, 0, 0.021, 0.023],
      [0.78, 0, 0.014, 0.016],
    ],
    0.8,
  );
  post(
    [
      [0.77, 0, 0.0085, 0.0085, 1.2],
      [0.945, 0, 0.0085, 0.0085, 1.2],
      [0.947, 0, 0.011, 0.011, 1.2],
      [0.99, 0, 0.011, 0.011, 1.2],
    ],
    1,
  );
  // magazine and grip point forwards, away from the leg
  out([
    [0.4, 0.035, 0.011, 0.031, 1.2],
    [0.4, 0.1, 0.011, 0.031, 1.2],
    [0.407, 0.15, 0.011, 0.031, 1.2],
    [0.42, 0.195, 0.011, 0.031, 1.2],
  ]);
  out([
    [0.302, 0.035, 0.013, 0.02],
    [0.285, 0.08, 0.013, 0.02],
    [0.262, 0.13, 0.014, 0.022],
  ]);
  // the bayonet, under the muzzle
  post([
    [0.86, 0.024, 0.011, 0.013],
    [0.965, 0.024, 0.011, 0.013],
    [0.968, 0.024, 0.004, 0.011, 1.5],
    [1.1, 0.024, 0.003, 0.01, 1.5],
    [1.135, 0.024, 0.001, 0.002, 1.5],
  ]);
  if (fine) {
    // the carrying handle with the rear sight, the front sight, the trigger guard
    post([
      [0.3, -0.066, 0.008, 0.01],
      [0.31, -0.07, 0.008, 0.011],
      [0.455, -0.064, 0.008, 0.008],
    ]);
    for (const [y, r] of [
      [0.318, 0.018],
      [0.447, 0.012],
    ])
      out([
        [y, -0.068, 0.007, r],
        [y, -0.018, 0.009, r],
      ]);
    out([
      [0.79, -0.056, 0.004, 0.006],
      [0.8, -0.03, 0.005, 0.014],
      [0.8, 0.004, 0.008, 0.024],
    ]);
    post([
      [0.315, 0.075, 0.005, 0.002],
      [0.37, 0.075, 0.005, 0.002],
    ]);
  }
  // the mat: its middle is under the feet
  const mat = (y: number, r: number): Ring => ({ c: [u[0] + 0.262, Y + y, u[2] - 0.085 + 0.02], r: [0.44 - r, 0.33 - r], a: 13 });
  m.loft([mat(-0.014, 0), mat(-0.003, 0), mat(0, 0.004)], SHOE, { seg: 32, square: 0.12 });
}
