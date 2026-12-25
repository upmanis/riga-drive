import { SHOE } from '../../src/human/cast';
import { Shape } from './guard/shape';
/** What police officers carry on the belt: holster, pouches, handcuffs, lamp and radio. For avatars.mjs. */

/** `around`: how far the clothes reach at an angle (0 in front, to their left) and a height; `at`: the middle of the belt; `strap`: they need a belt, too */
export function duty(around: (a: number, y: number) => number, at: number, strap: boolean) {
  const m = new Shape(8, 1);
  /** a point `out` from the clothes and `along` round the body */
  const place = (a: number, y: number, r: number, along: number, out: number): number[] => {
    const [s, c] = [Math.sin(a), Math.cos(a)];
    return [s * (r + out) + c * along, y, c * (r + out) - s * along];
  };
  /** something that hangs there: rows of height, half width, thickness, tint, and how far it is shifted round the body */
  const thing = (a: number, rows: number[][], bone = 0, gap = 0, seg = 12, square = 0.35) => {
    const r = Math.max(...rows.map(([y]) => around(a, y))) + gap;
    m.skin(
      rows.map(([y, w, d, t = 1, along = 0]) =>
        Array.from({ length: seg }, (_, k) => {
          const q = (k / seg) * 2 * Math.PI,
            [C, S] = [Math.cos(q), Math.sin(q)],
            x = Math.sign(C) * Math.abs(C) ** square * w,
            z = Math.sign(S) * Math.abs(S) ** square * d;
          return { p: place(a, y, r, along + x, d + z), e: [bone, bone, 0], t };
        }),
      ),
      SHOE,
    );
  };
  if (strap) {
    const N = 40;
    m.skin(
      [[-0.024, 0], [-0.022, 0.007], [0.022, 0.007], [0.024, 0]].map(([h, out]) =>
        Array.from({ length: N }, (_, k) => {
          const a = Math.PI / 2 - (k / N) * 2 * Math.PI;
          return { p: place(a, at + h, around(a, at), 0, out + 0.002), e: [0, 0, 0], t: 1 };
        }),
      ),
      SHOE,
      0,
      0,
      false,
    );
    thing(0, [[at - 0.022, 0.026, 0.004, 1.5], [at + 0.022, 0.026, 0.004, 1.5]], 0, 0.006);
  }
  // the holster on the right, with the grip of the pistol
  thing(-1.5, [[at - 0.19, 0.016, 0.012, 0.8], [at - 0.18, 0.02, 0.015], [at - 0.06, 0.03, 0.018], [at + 0.012, 0.036, 0.019], [at + 0.02, 0.034, 0.017, 0.7]]);
  thing(-1.5, [[at, 0.018, 0.012, 1.2], [at + 0.05, 0.017, 0.012, 1.3, -0.016], [at + 0.078, 0.02, 0.013, 1.3, -0.026], [at + 0.083, 0.017, 0.01, 1.1, -0.027]], 0, 0.006);
  // magazines, handcuffs, a lamp
  for (const a of [0.62, 0.86]) thing(a, [[at - 0.055, 0.015, 0.011, 0.8], [at - 0.05, 0.017, 0.013], [at + 0.03, 0.018, 0.013], [at + 0.036, 0.016, 0.011, 0.8]], 0, 0.002);
  thing(-2.3, [[at - 0.05, 0.026, 0.012, 0.8], [at - 0.044, 0.031, 0.015], [at + 0.03, 0.033, 0.016], [at + 0.037, 0.028, 0.012, 0.8]], 0, 0.002);
  thing(2.3, [[at - 0.1, 0.012, 0.012, 0.7], [at + 0.02, 0.013, 0.013, 1.1], [at + 0.022, 0.019, 0.019, 1.2], [at + 0.05, 0.019, 0.019, 1.2]], 0, 0.002, 10, 1);
  // the radio on the left, with its aerial
  thing(1.55, [[at - 0.07, 0.024, 0.013, 0.9], [at - 0.065, 0.027, 0.016, 1.1], [at + 0.058, 0.027, 0.016, 1.1], [at + 0.064, 0.024, 0.013, 0.9]], 0, 0.002);
  thing(1.55, [[at + 0.055, 0.005, 0.005, 1, -0.016], [at + 0.13, 0.004, 0.004, 1, -0.018], [at + 0.135, 0.003, 0.003, 1, -0.018]], 0, 0.01, 6, 1);
  return m.pack();
}
