// Mercedes-AMG G 63, type W465 (2024 on): the shell, and all areas put together. Sizes, sources and method are at the top of gclass-lines.mjs.
import { mix, norm, smooth } from './kit.mjs';
import { SPEC, PAINT, W, ZR, BELT, EDGE, FOOT, HEAD, ROUND, SCREEN, BODY, LID, TOP, loop, deck } from './gclass-lines.mjs';
import { workshop } from './gclass-lines.mjs';
import * as Front from './gclass-front.mjs';
import * as Rear from './gclass-rear.mjs';
import * as Side from './gclass-side.mjs';
import { FOLD, SHUT, skinAt, tilt } from './gclass-side.mjs';
import { backWheel, frontCalliper, rearCalliper, wheel } from './gclass-wheels.mjs';
import { DOORS, doorsOf } from './gclass-cabin.mjs';
export { SPEC } from './gclass-lines.mjs';
export { backWheel, frontCalliper, wheel };
/** pieces that move against the body: front wheels, rear wheels, front callipers */
export const PARTS = [['trw_', wheel], ['trb_', backWheel], ['trk_', frontCalliper]];
export { DOORS };

export function body() {
  const shop = workshop(), { m, s, k, c } = shop;
  // ---- skin ----
  /** an outline with more points on its straight runs: at the rear, along the side, in front; given as parts of their length */
  const finer = (l, r, g, f) => {
    const n = l.length, cut = { 0: r, [n / 2 - 1]: g, [n - 2]: f };
    return l.flatMap((p, i) => [p, ...(cut[i] ?? []).map(t => p.map((v, c) => mix(v, l[i + 1][c], t)))]);
  };
  // the sides: a fold low down at .845, then flush up to the fold below the windows; nose and tail lean in a little above
  const up = (y, d = 0, ny = 0) => BODY.map(([x, z, a, b]) => {
    const e = mix(.006 * Math.max(0, y - 1.062) / (BELT - 1.062), W - skinAt(y), a * a);
    return [Math.max(0, x - a * (d || e)), y, z - b * (d || e), ...norm([a, ny * (d ? 1 : a) + (y > 1.062 ? .04 * (1 - a) : 0), b])];
  });
  const [F0, F1] = FOLD;
  k.shell([up(.42, .02, -.15), up(.553), up(F0), up(mix(F0, F1, .25), 0, .4), up(mix(F0, F1, .75), 0, .4), up(F1), up(BELT)], PAINT);
  // the outline on which the cabin stands: flush at the sides, a ledge at the rear, and in front the wings
  const side = z => mix(W - SHUT, W - EDGE, smooth(.6, .84, z)), foot = loop(W - SHUT, ZR + EDGE, SCREEN[0], .05, .05);
  const [z0, z1] = [LID[6][1], LID[7][1]];
  const run = [.3, .4, .5, .6, .66, .72, .78, .84, .95, 1.2, 1.5, 1.8, 1.98, 2.02, 2.045].filter(z => z < z1 - .004).map(z => (z - z0) / (z1 - z0));
  const [B, L] = [BODY, LID.map((p, i) => i < 7 ? foot[i] : p)].map(l => finer(l, [], run, []));
  const top = (x, z) => mix(BELT + EDGE, deck(x, Math.max(.68, z)), smooth(.3, .68, z)); // rises gently to the bonnet
  for (const p of L) if (p[2] === 1 && p[1] < z1) p[0] = side(p[1]);
  const shoulder = Array.from({ length: 5 }, (_, j) => {
    const a = j / 4 * Math.PI / 2, C = Math.cos(a), S = Math.sin(a);
    return B.map(([x, z, p, q], i) => {
      const [X, Z] = L[i], t = 1 - C, e = mix(.006, W - skinAt(BELT), p * p), x0 = Math.max(0, x - p * e), z0 = z - q * e;
      const w = Math.hypot(x0 - X, z0 - Z) || EDGE;
      const n = p === 1 && w < .008 ? tilt(BELT + EDGE * S) : norm([p * C * EDGE, S * (i && i + 1 < B.length ? w : EDGE) + .002, q * C * EDGE]);
      return [mix(x0, X, t), mix(BELT, top(X, Z), S), mix(z0, Z, t), ...n];
    });
  });
  // it goes on a little below the bonnet, so that no gap opens between the two
  shoulder.push(L.map(([x, z, p, q]) => [Math.max(0, x - p * .03), top(x, z) - .003, z - q * .03, 0, 1, 0]));
  k.shell(shoulder, PAINT);
  // cabin: upright panes, then the round edge of the roof
  const lean = foot.map(([x, z, a, b], i) => {
    const u = [TOP[i][0] - x, HEAD - ROUND - FOOT, TOP[i][1] - z], n = [a, 0, b], h = (n[0] * u[0] + n[2] * u[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2);
    return norm([n[0] - u[0] * h, -u[1] * h, n[2] - u[2] * h]);
  });
  const crown = (x, z) => HEAD + .042 + .029 * (1 - (x / .7) ** 2) - .012 * ((z + .85) / 1.35) ** 2;
  c.shell([foot.map(([x, z], i) => [x, FOOT - .004, z, ...lean[i]]), TOP.map(([x, z], i) => [x, HEAD - ROUND, z, ...lean[i]])], PAINT);
  // edge and roof share their points; the roof is slightly domed
  const X6 = [0, 1, 2, 3, 4, 5, 6].map(i => i / 6), Z8 = [1, 2, 3, 4, 5, 6, 7].map(i => i / 8), inner = X6.slice(1, 6);
  const T = finer(TOP, inner, Z8, inner), N = finer(lean, inner, Z8, inner);
  const dome = (x, z) => norm([.118 * x, 1, .0132 * (z + .85)]), eave = T.map(([x, z, a, b]) => [Math.max(0, x - a * ROUND), z - b * ROUND]);
  // how far inside the wall, and how much of the way up to the roof: straight up to the gutter, then a soft round edge
  const RISE = [[0, 0], [.009, .44], [.012, .74], [.019, .86], [.033, .955], [.06, 1]];
  c.shell(RISE.map(([d, h], j) => T.map(([x, z, a, b], i) => {
    const u = dome(...eave[i]), S = [0, 0, .35, .7, .93, 1][j], C = 1 - S;
    return [Math.max(0, x - a * d), mix(HEAD - ROUND, crown(...eave[i]), h), z - b * d, ...norm([0, 1, 2].map(k => N[i][k] * C + u[k] * S))];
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
  // the rear callipers do not turn with a wheel, so they belong to the body; the right one is mirrored
  const q = rearCalliper();
  for (const e of [1, -1]) {
    const n = m.n;
    for (let i = 0; i < q.v.length; i += 14) {
      const v = q.v.slice(i, i + 14);
      m.v.push(e * (v[0] + SPEC.track / 2), v[1] + SPEC.wheelR, v[2] - SPEC.axle, e * v[3], ...v.slice(4));
    }
    for (let i = 0; i < q.i.length; i += 3) {
      const [a, b, d] = q.i.slice(i, i + 3);
      m.i.push(n + a, n + (e > 0 ? b : d), n + (e > 0 ? d : b));
    }
  }
  return m;
}
export const doors = () => doorsOf(body());
