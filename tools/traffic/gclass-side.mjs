// Sides of the G 63: windows, wheel arches, running boards, strips, handles, mirrors, gutter. See gclass.mjs.
import { MAT, box, norm, tube } from './kit.mjs';
import { AX, PAINT, BLACK, DARK, CHROME, ALLOY, PLASTIC, W, HEAD, ROUND, ARCH, TOP, FRONT, REAR, LAST, zy, soft, rect, side } from './gclass-lines.mjs';
import { flat, letters } from './badges.mjs';

/** cuts into the skin, before it is finished */
export const cuts = ({ k, c }) => {
  for (const l of [[[.612, 1.25], [.45, 1.826], [-2.1, 1.826], [-2.14, 1.25]]]) c.fill(zy, l, BLACK, side);
  for (const l of [FRONT, REAR, LAST]) c.fill(zy, soft(l, .025), MAT.glass, side);
  for (const e of [1, -1]) k.fill(zy, [...ARCH, [.52, .3], [-.52, .3]].map(([z, y]) => [e * AX + z, y]), null, n => n[0] > .3);
};

/** the parts of their own */
export function flanks({ m, s, pair, block, round, bumper }) {
  // ---- wheel arches: flares, and dark liners behind them ----
  const LIP = [[0, .86], [0, .982], [.008, .991], [.03, .992], [.062, .984], [.1, .93], [.112, W - .012]];
  const out = ARCH.map((p, i) => { const a = ARCH[Math.max(0, i - 1)], b = ARCH[Math.min(ARCH.length - 1, i + 1)], n = norm([a[1] - b[1], b[0] - a[0], 0]); return [n[0], n[1]]; });
  for (const e of [1, -1]) {
    const z = e * AX, at = (i, [d, x]) => [x, ARCH[i][1] + out[i][1] * d, z + ARCH[i][0] + out[i][0] * d];
    for (let i = 0; i + 1 < ARCH.length; i++) {
      const o = [0, (out[i][1] + out[i + 1][1]) / 2, (out[i][0] + out[i + 1][0]) / 2];
      for (let j = 0; j + 1 < LIP.length; j++) {
        const [u, v] = [LIP[j], LIP[j + 1]];
        pair([at(i, u), at(i, v), at(i + 1, v), at(i + 1, u)], PAINT, j ? [.8, o[1] * j / 5, o[2] * j / 5] : [0, -o[1], -o[2]]);
      }
      pair([at(i, [0, .5]), at(i, [0, .86]), at(i + 1, [0, .86]), at(i + 1, [0, .5])], DARK, [0, -o[1], -o[2]]);
      pair([[.5, .4, z], at(i, [0, .5]), at(i + 1, [0, .5]), [.5, .4, z]], DARK, [1, 0, 0]);
    }
    for (const i of [0, ARCH.length - 1]) { // lower ends of the flares
      const f = LIP.map(q => at(i, q));
      for (let j = 1; j + 1 < f.length; j++) pair([f[0], f[j], f[j + 1], f[j + 1]], PAINT, [0, -1, 0]);
    }
  }
  box(m, [-.49, .4, -2.2], [.98, .1, 4.3], DARK);
  for (const [a, b] of [[-2.24, -1.96], [-.93, .93], [1.96, 2.1]]) box(m, [-.84, .4, a], [1.68, .06, b - a], DARK);

  // ---- running boards, with the exhausts in front of the rear wheels ----
  block([.8, .385, -.9], [.165, .05, 1.8], PLASTIC);
  block([.85, .4355, -.82], [.095, .004, 1.6], ALLOY, 'Y');
  for (const e of [1, -1]) for (const z of [-.83, -.71]) {
    tube(m, [e * .7, .345, z], [e * .955, .345, z], .038, CHROME, 14);
    tube(m, [e * .9, .345, z], [e * .957, .345, z], .031, DARK, 14);
  }

  // ---- strip along the side, handles, hinges, mirrors, gutter ----
  const strip = [[0, .996], [.018, 1.002], [.022, 1.012], [.022, 1.046], [.018, 1.056], [0, 1.062]];
  for (let j = 0; j + 1 < strip.length; j++) {
    const [a, b] = [strip[j], strip[j + 1]], P = ([d, y], z) => [W + d - .001, y, z];
    pair([P(a, -2.2), P(a, 2.0), P(b, 2.0), P(b, -2.2)], PLASTIC, [1, j - 2, 0]);
  }
  for (const z of [-2.2, 2.0]) pair([[W, .996, z], [W + .022, 1.012, z], [W + .022, 1.046, z], [W, 1.062, z]], PLASTIC, [0, 0, z]);
  block([W + .0205, 1.022, -2.18], [.003, .014, 4.16], ALLOY);
  for (const z of [-.255, -1.06]) {
    block([W - .008, 1.105, z], [.034, .034, .03], PAINT);
    block([W - .008, 1.105, z + .14], [.034, .034, .03], PAINT);
    block([W + .018, 1.108, z], [.014, .028, .17], PAINT);
  }
  for (const [z, l] of [[.645, .07], [-.335, .05]]) for (const y of [.75, 1.1]) block([W - .01, y, z - (l < .06 ? .025 : 0)], [.03, .07, l], PAINT);
  letters(m, flat([W + .002, .9, .76], [1, 0, 0]), 'V8 BITURBO', .022, { slant: .2 });
  letters(m, flat([-W - .002, .9, .76], [-1, 0, 0]), 'V8 BITURBO', .022, { slant: .2 });
  for (const e of [1, -1]) {
    // mirror: a rounded housing, open towards the driver
    tube(m, [e * .872, 1.262, .53], [e * .93, 1.272, .53], .02, BLACK, 8);
    const O = soft(rect(-.092, -.088, .092, .088), .04, 3), rim = [[1, 0], [1, .05], [.9, .085], [.6, .105], [0, .11]], C = [e * .985, 1.345, .485];
    for (let j = 0; j + 1 < rim.length; j++) for (let i = 0; i < O.length; i++) {
      const v = (q, [w, d]) => [C[0] + q[0] * w, C[1] + q[1] * w, C[2] + d], [a, b] = [O[i], O[(i + 1) % O.length]];
      s.quad(v(a, rim[j]), v(b, rim[j]), v(b, rim[j + 1]), v(a, rim[j + 1]), j ? PAINT : BLACK);
    }
    box(m, [C[0] - .092, C[1] - .088, C[2] - .002], [.184, .176, .004], BLACK);
    box(m, [C[0] - .08, C[1] - .076, C[2] - .004], [.16, .152, .003], CHROME, 'z');
    const G = TOP.slice(2, 13).map(([x, z, a, b]) => [e * (x + a * .008), HEAD - ROUND + .012, z + b * .004]);
    for (let i = 0; i + 1 < G.length; i++) tube(m, G[i], G[i + 1], .011, PLASTIC, 6);
  }
}
