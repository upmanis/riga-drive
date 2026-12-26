import { EXTRA, SHOE } from '../../src/human/cast';
import { Shape } from './guard/shape';
/** What police officers carry on the belt: holster, pouches, handcuffs, lamp and radio, and on the chest a microphone and a camera. For avatars.mjs. */

/** what lies on the clothes and moves with them, as the first bone of a point */ export const CLINGS = 2;
/** `around`: how far the clothes reach at an angle (0 in front, to their left) and a height; `close`: the same, exactly there; `at`: the middle of the belt */
export function duty(around: (a: number, y: number) => number, close: (a: number, y: number) => number, at: number) {
  const m = new Shape(8, 1);
  /** a point `out` from the clothes and `along` round the body */
  const place = (a: number, y: number, r: number, along: number, out: number): number[] => {
    const [s, c] = [Math.sin(a), Math.cos(a)];
    return [s * (r + out) + c * along, y, c * (r + out) - s * along];
  };
  /** something that hangs there: rows of height, half width, thickness, tint, and how far it is shifted round the body; till: in how many levels of detail
   *  it is seen, 0 = all */
  const thing = (a: number, rows: number[][], bone = 0, gap = 0, seg = 12, square = 0.35, slot = SHOE, till = bone ? 2 : 0) => {
    const most = bone ? 0 : Math.max(...rows.map(([y]) => around(a, y)));
    m.skin(
      rows.map(([y, w, d, t = 1, along = 0]) => {
        const r = (most || close(a, y)) + gap;
        return Array.from({ length: seg }, (_, k) => {
          const q = (k / seg) * 2 * Math.PI,
            [C, S] = [Math.cos(q), Math.sin(q)],
            x = Math.sign(C) * Math.abs(C) ** square * w,
            z = Math.sign(S) * Math.abs(S) ** square * d;
          return { p: place(a, y, r, along + x, d + z), e: [bone, bone, till], t };
        });
      }),
      slot,
    );
  };
  {
    const N = 28;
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
    // its buckle of steel, and the loops that hold it
    thing(0, [[at - 0.021, 0.027, 0.004], [at + 0.021, 0.027, 0.004]], 0, 0.007, 8, 0.35, EXTRA, 2);
    thing(0, [[at - 0.014, 0.019, 0.004], [at + 0.014, 0.019, 0.004]], 0, 0.009, 8, 0.35, SHOE, 2);
    for (const a of [-0.5, 0.32, 1.2, -1.95, 2.75]) thing(a, [[at - 0.027, 0.009, 0.004, 1.27], [at + 0.027, 0.009, 0.004, 1.27]], 0, 0.006, 6, 0.35, SHOE, 1);
  }
  /** a pouch with a flap over it and a press stud: half width, thickness, how far it hangs down */
  const pouch = (a: number, w: number, d: number, low: number) => {
    thing(a, [[at - low, w * 0.84, d * 0.8, 0.7], [at - low + 0.006, w * 0.95, d, 0.9], [at + 0.032, w, d, 0.9]], 0, 0.002, 6);
    thing(a, [
      [at - 0.004, w * 1.02, d + 0.0005, 0.6], [at - 0.003, w * 1.08, d + 0.0022, 1.27], [at + 0.03, w * 1.08, d + 0.002, 1.27],
      [at + 0.036, w * 0.95, d * 0.8, 1],
    ], 0, 0.002, 8, 0.35, SHOE, 2);
    thing(a, [[at + 0.002, 0.0038, 0.0012], [at + 0.0095, 0.0038, 0.0012]], 0, 0.002 + 2 * d + 0.0026, 6, 1, EXTRA, 1);
  };
  // the holster on the right, with the grip of the pistol and the strap over it
  thing(-1.5, [[at - 0.19, 0.016, 0.012, 0.8], [at - 0.18, 0.02, 0.015], [at - 0.06, 0.03, 0.018], [at + 0.012, 0.036, 0.019], [at + 0.02, 0.034, 0.017, 0.7]]);
  thing(-1.5, [
    [at, 0.018, 0.012, 1.2], [at + 0.05, 0.017, 0.012, 1.3, -0.016], [at + 0.078, 0.02, 0.013, 1.3, -0.026], [at + 0.083, 0.017, 0.01, 1.1, -0.027],
  ], 0, 0.006);
  thing(-1.5, [[at + 0.022, 0.021, 0.0165, 0.7, -0.006], [at + 0.036, 0.021, 0.0165, 0.7, -0.01]], 0, 0.002, 8, 0.35, SHOE, 2);
  // magazines, handcuffs, a lamp
  for (const a of [0.62, 0.86]) pouch(a, 0.017, 0.013, 0.055);
  pouch(-2.3, 0.032, 0.0155, 0.05);
  thing(2.3, [[at - 0.1, 0.012, 0.012, 0.7], [at + 0.02, 0.013, 0.013, 1.1], [at + 0.022, 0.019, 0.019, 1.2], [at + 0.05, 0.019, 0.019, 1.2]], 0, 0.002, 10, 1);
  // the radio on the left, with its aerial
  thing(1.55, [[at - 0.07, 0.024, 0.013, 0.9], [at - 0.065, 0.027, 0.016, 1.1], [at + 0.058, 0.027, 0.016, 1.1], [at + 0.064, 0.024, 0.013, 0.9]], 0, 0.002);
  thing(1.55, [[at + 0.055, 0.005, 0.005, 1, -0.016], [at + 0.13, 0.004, 0.004, 1, -0.018], [at + 0.135, 0.003, 0.003, 1, -0.018]], 0, 0.01, 6, 1);
  // its microphone hangs on the left of the chest, on a cord that runs down to it
  const [MA, MY] = [1.06, 1.418];
  thing(MA, [
    [MY - 0.036, 0.015, 0.009, 0.8], [MY - 0.03, 0.018, 0.0115, 1.1], [MY + 0.026, 0.021, 0.0125, 1.1], [MY + 0.034, 0.017, 0.009, 0.9],
  ], CLINGS, 0.001, 10);
  const slits = [MY - 0.008, MY + 0.004, MY + 0.016];
  for (const y of slits) thing(MA, [[y - 0.0018, 0.012, 0.001, 0.4], [y + 0.0018, 0.012, 0.001, 0.4]], CLINGS, 0.0255, 6, 0.35, EXTRA, 1);
  const cord = Array.from({ length: 10 }, (_, k) => {
    const t = k / 9;
    const a = MA - 0.04 + 0.4 * t ** 1.4;
    const y = MY - 0.034 + (at + 0.06 - MY + 0.034) * t;
    // it hangs a little loose
    const c = place(a, y, close(a, y), 0, 0.005 + 0.006 * Math.sin(Math.PI * t));
    return { c, r: [0.0032, 0.0032], a: CLINGS, w: 1 / 255, t: k % 2 ? 1.2 : 0.8 };
  });
  m.tube(cord, SHOE, [1, 0, 0], { seg: 4 });
  // and a small camera on the right, with its lens
  const [CA, CY] = [-0.42, 1.235];
  thing(CA, [
    [CY - 0.036, 0.02, 0.008, 0.8], [CY - 0.033, 0.0225, 0.01, 1.1], [CY + 0.033, 0.0225, 0.01, 1.1], [CY + 0.036, 0.02, 0.008, 0.8],
  ], CLINGS, 0.001, 10);
  thing(CA, [
    [CY + 0.008, 0.005, 0.002], [CY + 0.012, 0.0085, 0.002], [CY + 0.022, 0.0085, 0.002], [CY + 0.026, 0.005, 0.002],
  ], CLINGS, 0.0215, 8, 0.7, EXTRA, 1);
  thing(CA, [[CY + 0.012, 0.004, 0.002, 0.6], [CY + 0.022, 0.004, 0.002, 0.6]], CLINGS, 0.023, 8, 1, SHOE, 1);
  return m.pack();
}
