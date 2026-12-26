// Rear of the G 63: door with the spare wheel, bumper, lamps, aerial. See gclass.mjs.
import { MAT, box, plate } from './kit.mjs';
import { PAINT, BLACK, CHROME, ALLOY, PLASTIC, ZR, loop, xy, soft, rect, wide, back } from './gclass-lines.mjs';
import { emblem, flat, letters } from './badges.mjs';

/** cuts into the skin, before it is finished */
export const cuts = ({ k, c }) => {
  c.fill(xy, soft(wide(.62, .585, 1.3, 1.8), .06), BLACK, back).fill(xy, soft(wide(.59, .555, 1.33, 1.77), .05), MAT.glass, back);
};

/** the parts of their own */
export function tail({ m, s, pair, block, round, bumper }) {
  const plan = loop(.94, -2.4, 2, .1, .1, 6).slice(0, 9).map((p, i) => i < 8 ? p : [.94, -1.93, 1, 0]);
  const B = bumper(plan, [[.43, .12], [.445, .03], [.475, 0], [.72, 0], [.745, .01], [.755, .11]]);
  B.fill(xy, soft(rect(-.3, .525, .3, .7), .02), BLACK, back);
  B.into(m);
  box(m, [-.34, .425, -2.396], [.68, .05, .06], ALLOY);
  // ---- tail: spare wheel in its cover, lamps, high brake light ----
  const zs0 = -2.3;
  round(0, 1.03, zs0, -1, [[.2, 0], [.375, .03], [.387, .05], [.388, .225], [.378, .25], [.36, .262]], PAINT, 44);
  round(0, 1.03, zs0, -1, [[.36, .262], [.352, .272], [.335, .274], [.328, .266]], CHROME, 44);
  round(0, 1.03, zs0, -1, [[.328, .266], [.2, .28], [0, .284]], PAINT, 44);
  emblem(m, flat([0, 1.03, -2.5845], [0, 0, -1]), 'mercedes', .2);
  letters(m, flat([.7, 1.1, ZR - .001], [0, 0, -1]), 'G 63', .05, { side: 1 });
  letters(m, flat([-.7, 1.1, ZR - .001], [0, 0, -1]), 'AMG', .05, { side: -1, slant: .2 });
  for (const y of [.86, 1.12]) box(m, [-.875, y, -2.325], [.05, .075, .1], PLASTIC); // hinges of the rear door, on the right
  box(m, [.56, .99, -2.332], [.15, .035, .034], BLACK); // its handle
  for (const e of [1, -1]) {
    const lamp = (a, b, y, h, mat, d = .012) => box(m, [e > 0 ? a : -b, y, -2.4 - d], [b - a, h, .06], mat);
    lamp(.6, .85, .555, .135, BLACK, .004);
    lamp(.608, .842, .647, .035, MAT.tail);
    lamp(.608, .725, .563, .078, MAT.brake);
    lamp(.731, .79, .563, .078, MAT.amber);
    lamp(.796, .842, .563, .078, MAT.reverse);
  }
  box(m, [-.2, 1.858, -2.232], [.4, .022, .04], MAT.brake);
  box(m, [-.62, 1.886, -2.235], [1.24, .014, .07], PAINT);

  plate(m, 'gclass', [0, .612, -2.406], -1);
  for (const e of [1, -1]) s.quad([e * .018, 1.965, -1.95], [e * .018, 1.965, -1.78], [0, 1.972, -1.75], [0, 2.02, -1.94], PLASTIC);
  s.t.splice(-2, 2, ...s.t.slice(-2).map(({ p: [a, b, d], n, ...r }) => ({ ...r, p: [a, d, b], n: n.map(v => -v) }))); // the second side of the fin faces right
}
