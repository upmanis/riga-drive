// Mercedes-AMG G 63, type W465 (2024 on): the shell, and all areas put together. Sizes, sources and method are at the top of gclass-lines.mjs.
import { MAT, mix, norm } from './kit.mjs';
import { PAINT, BELT, EDGE, FOOT, HEAD, ROUND, SCREEN, BODY, LID, CABIN, TOP, loop, deck } from './gclass-lines.mjs';
import * as Front from './gclass-front.mjs';
import * as Rear from './gclass-rear.mjs';
import * as Side from './gclass-side.mjs';
import { workshop } from './gclass-lines.mjs';
import { DOORS, doorsOf } from './gclass-cabin.mjs';
export { SPEC } from './gclass-lines.mjs';
export { wheel } from './gclass-wheels.mjs';
export { DOORS };

export function body() {
  const shop = workshop(), { m, s, k, c } = shop;
  // ---- skin ----
  const up = (l, y, d = 0, ny = 0) => l.map(([x, z, a, b]) => [Math.max(0, x - a * d), y, z - b * d, ...norm([a, ny, b])]);
  k.shell([up(BODY, .42, .02, -.15), up(BODY, .56), up(BODY, 1.06), up(BODY, BELT, .006, .06)], PAINT);
  const shoulder = Array.from({ length: 5 }, (_, j) => {
    const a = j / 4 * Math.PI / 2;
    return BODY.map(([x, z, p, q], i) => {
      const [X, Z] = LID[i], t = 1 - Math.cos(a), hi = Z > SCREEN[0] ? deck(X, Z) : BELT + EDGE;
      const x0 = Math.max(0, x - p * .006), z0 = z - q * .006;
      return [mix(x0, X, t), mix(BELT, hi, Math.sin(a)), mix(z0, Z, t), ...norm([p * Math.cos(a), Math.sin(a) + .06, q * Math.cos(a)])];
    });
  });
  k.shell(shoulder, PAINT);
  // cabin: upright panes, then the round edge of the roof
  const lean = CABIN.map(([x, z, a, b], i) => {
    const u = [TOP[i][0] - x, HEAD - ROUND - FOOT, TOP[i][1] - z], n = [a, 0, b], h = (n[0] * u[0] + n[2] * u[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2);
    return norm([n[0] - u[0] * h, -u[1] * h, n[2] - u[2] * h]);
  });
  const crown = (x, z) => HEAD + .042 + .029 * (1 - (x / .7) ** 2) - .012 * ((z + .85) / 1.35) ** 2;
  c.shell([CABIN.map(([x, z], i) => [x, FOOT - .004, z, ...lean[i]]), TOP.map(([x, z], i) => [x, HEAD - ROUND, z, ...lean[i]])], PAINT);
  c.shell(Array.from({ length: 6 }, (_, j) => TOP.map(([x, z, a, b], i) => {
    const t = j / 5 * Math.PI / 2, d = ROUND * (1 - Math.cos(t)), X = Math.max(0, x - a * d), Z = z - b * d;
    return [X, mix(HEAD - ROUND, crown(Math.max(0, x - a * ROUND), z - b * ROUND), Math.sin(t)), Z,
      ...norm([lean[i][0] * Math.cos(t), lean[i][1] * Math.cos(t) + Math.sin(t), lean[i][2] * Math.cos(t)])];
  })), PAINT);
  const cap = loop(.745 - ROUND, -2.205 + ROUND, SCREEN[1] - ROUND, .001, .001, 5), roofN = (x, z) => norm([.083 * x / .49 * .7, 1, .024 * (z + .85) / 1.82]);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) { // the roof itself, slightly domed
    const X = q => cap[8][0] * q / 6, Z = q => mix(-2.205 + ROUND, SCREEN[1] - ROUND, q / 8), P = (a, b) => [X(a), crown(X(a), Z(b)), Z(b), ...roofN(X(a), Z(b))];
    c.f.push({ p: [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)], mat: PAINT });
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
