// The railway to Tukums over the Mārupīte and the path beside it: one span of 20 m for two tracks.
// Measured in the laser scan: outline, deck (10.2 m) and the banks, which run down under both ends to 4.8 m. The map says that it is a beam bridge.
// Guesses, as no open picture shows it: steel girders 1.3 m deep under a concrete trough, low concrete ends, plain railings.
import { M } from '../../../tools/geom.mjs';
import { CONCRETE, SOOT, WORN, along, fence, railFar, railPlain } from '../railway-bridge/parts.mjs';

const LINE = [
  [-2548.05, 2768.55],
  [-2527.75, 2771.85],
];
const HALF = 4.4;
const GIRDERS = [-3.6, -1.2, 1.2, 3.6];

export default {
  sides: false,
  soffit: false,
  rails: false,
  lamps: false,
  build(ctx) {
    const { mesh: m, own } = ctx;
    const X = ctx.axis(LINE);
    const A = along(X);
    const L = X.L;
    if (!own(X.at(L / 2, 0))) return;
    const top = ctx.top(...X.at(L / 2, 0));
    // both ends, down into the banks
    A.box(m, -0.5, 1.5, -HALF, HALF, 6, top - 0.36, CONCRETE, M.PLASTER, 'blre');
    A.box(m, L - 1.5, L + 0.5, -HALF, HALF, 6, top - 0.36, CONCRETE, M.PLASTER, 'blre');
    for (const d of GIRDERS) {
      const col = Math.abs(d) > 3 ? WORN : SOOT;
      A.box(m, 1, L - 1, d - 0.03, d + 0.03, top - 1.6, top - 0.36, col, M.METAL, 'lr');
      A.box(m, 1, L - 1, d - 0.2, d + 0.2, top - 1.65, top - 1.6, col, M.METAL, 'blrt');
      // stiffeners
      const out = Math.sign(d) * 0.18;
      for (let s = 2.5; s < L - 2; s += 1.6) {
        A.box(m, s, s + 0.03, Math.min(d, d + out), Math.max(d, d + out), top - 1.6, top - 0.36, col, M.METAL, 'lrse');
      }
    }
    // the trough that holds the ballast
    A.box(m, -0.5, L + 0.5, -HALF, HALF, top - 0.36, top - 0.04, CONCRETE, M.PLASTER, 'blrse');
    for (const g of [-1, 1]) {
      const [a, b] = [g * (HALF - 0.05), g * (HALF + 0.15)].sort((p, q) => p - q);
      A.box(m, -0.5, L + 0.5, a, b, top - 0.4, top + 0.3, CONCRETE, M.PLASTER, 'btlrse');
      const [p, q] = [-0.4, L + 0.4].map(s => {
        const w = X.at(s, g * (HALF + 0.05));
        return [w[0], top + 0.25, w[1]];
      });
      if (g > 0) railPlain(m, q, p);
      else railPlain(m, p, q);
    }
    const corners = [
      [-0.5, -HALF],
      [1.5, -HALF],
      [1.5, HALF],
      [-0.5, HALF],
    ];
    for (const from of [0, L - 1]) fence(ctx, corners.map(([s, d]) => X.at(from + s, d)), 1, top - 0.4);
  },
  far(ctx) {
    const X = ctx.axis(LINE);
    const A = along(X);
    if (!ctx.own(X.at(X.L / 2, 0))) return;
    A.box(ctx.far, -0.5, X.L + 0.5, -HALF, HALF, 8.6, 10.2, WORN, M.FAR, 'blr');
    for (const d of [-HALF, HALF]) {
      const [p, q] = [0, X.L].map(s => {
        const w = X.at(s, d);
        return [w[0], 10.3, w[1]];
      });
      railFar(ctx.far, p, q);
    }
  },
};
