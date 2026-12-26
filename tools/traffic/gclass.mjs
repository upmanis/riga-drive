// Mercedes-AMG G 63, type W465 (2024 on): the shell, and all areas put together. Sizes, sources and method are at the top of gclass-lines.mjs.
import { mix, norm, smooth } from './kit.mjs';
import { PAINT, BELT, EDGE, FOOT, HEAD, ROUND, BODY, LID, CABIN, TOP, deck } from './gclass-lines.mjs';
import { workshop } from './gclass-lines.mjs';
import * as Front from './gclass-front.mjs';
import * as Rear from './gclass-rear.mjs';
import * as Side from './gclass-side.mjs';
import { DOORS, doorsOf } from './gclass-cabin.mjs';
export { SPEC } from './gclass-lines.mjs';
export { wheel } from './gclass-wheels.mjs';
export { DOORS };

export function body() {
  const shop = workshop(), { m, s, k, c } = shop;
  // ---- skin ----
  /** an outline with more points on its straight runs: at the rear, along the side, in front; given as parts of their length */
  const finer = (l, r, g, f) => {
    const n = l.length, cut = { 0: r, [n / 2 - 1]: g, [n - 2]: f };
    return l.flatMap((p, i) => [p, ...(cut[i] ?? []).map(t => p.map((v, c) => mix(v, l[i + 1][c], t)))]);
  };
  // the side leans in above the strip; the softly pressed line there is in the shading only, so that the edges of the doors stay straight
  const up = (y, d = 0, ny = 0) => BODY.map(([x, z, a, b]) => {
    const e = d || .006 * Math.max(0, y - 1.062) / (BELT - 1.062);
    return [Math.max(0, x - a * e), y, z - b * e, ...norm([a, y > 1.062 ? mix(.04, ny, a) : ny, b])];
  });
  k.shell([up(.42, .02, -.15), up(.56), up(1.062), up(1.076, 0, .3), up(1.09, 0, .02), up(BELT, 0, .06)], PAINT);
  const [z0, z1] = [LID[6][1], LID[7][1]];
  const run = [.3, .4, .5, .6, .68, .9, 1.2, 1.5, 1.8, 1.98, 2.02, 2.045].filter(z => z < z1 - .004).map(z => (z - z0) / (z1 - z0));
  const [B, L] = [BODY, LID].map(l => finer(l, [], run, [])), 
    top = (x, z) => mix(BELT + EDGE, deck(x, Math.max(.68, z)), smooth(.3, .68, z)); // rises gently to the bonnet
  const shoulder = Array.from({ length: 5 }, (_, j) => {
    const a = j / 4 * Math.PI / 2;
    return B.map(([x, z, p, q], i) => {
      const [X, Z] = L[i], t = 1 - Math.cos(a), x0 = Math.max(0, x - p * .006), z0 = z - q * .006;
      return [mix(x0, X, t), mix(BELT, top(X, Z), Math.sin(a)), mix(z0, Z, t), ...norm([p * Math.cos(a), Math.sin(a) + .06, q * Math.cos(a)])];
    });
  });
  // it goes on a little below the bonnet, so that no gap opens between the two
  shoulder.push(L.map(([x, z, p, q]) => [Math.max(0, x - p * .03), top(x, z) - .003, z - q * .03, 0, 1, 0]));
  k.shell(shoulder, PAINT);
  // cabin: upright panes, then the round edge of the roof
  const lean = CABIN.map(([x, z, a, b], i) => {
    const u = [TOP[i][0] - x, HEAD - ROUND - FOOT, TOP[i][1] - z], n = [a, 0, b], h = (n[0] * u[0] + n[2] * u[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2);
    return norm([n[0] - u[0] * h, -u[1] * h, n[2] - u[2] * h]);
  });
  const crown = (x, z) => HEAD + .042 + .029 * (1 - (x / .7) ** 2) - .012 * ((z + .85) / 1.35) ** 2;
  c.shell([CABIN.map(([x, z], i) => [x, FOOT - .004, z, ...lean[i]]), TOP.map(([x, z], i) => [x, HEAD - ROUND, z, ...lean[i]])], PAINT);
  // edge and roof share their points; the roof is slightly domed
  const X6 = [0, 1, 2, 3, 4, 5, 6].map(i => i / 6), Z8 = [1, 2, 3, 4, 5, 6, 7].map(i => i / 8), inner = X6.slice(1, 6);
  const T = finer(TOP, inner, Z8, inner), N = finer(lean, inner, Z8, inner);
  const dome = (x, z) => norm([.118 * x, 1, .0132 * (z + .85)]), eave = T.map(([x, z, a, b]) => [Math.max(0, x - a * ROUND), z - b * ROUND]);
  c.shell(Array.from({ length: 7 }, (_, j) => T.map(([x, z, a, b], i) => {
    const t = j / 6 * Math.PI / 2, d = ROUND * (1 - Math.cos(t)), C = Math.cos(t), S = Math.sin(t), u = dome(...eave[i]);
    return [Math.max(0, x - a * d), mix(HEAD - ROUND, crown(...eave[i]), S), z - b * d, ...norm([0, 1, 2].map(k => N[i][k] * C + u[k] * S))];
  })), PAINT);
  const at = (x, z) => [x, crown(x, z), z, ...dome(x, z)];
  for (let i = 0; i + 1 < eave.length; i++) for (let j = 0; j < 6; j++) {
    const [[x, z], [X, Z]] = [eave[i], eave[i + 1]];
    if (Z - z > .001) c.f.push({ p: [at(x * X6[j], z), at(X * X6[j], Z), at(X * X6[j + 1], Z), at(x * X6[j + 1], z)], mat: PAINT });
  }
  for (const part of [Front, Rear, Side]) part.cuts(shop);
  k.into(m);
  c.into(m);
  Front.nose(shop);
  Rear.tail(shop);
  Side.flanks(shop);
  s.into(m, 36);

  return m;
}
export const doors = () => doorsOf(body());
