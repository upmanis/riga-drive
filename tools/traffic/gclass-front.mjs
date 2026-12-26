// Front of the G 63: bonnet, bumper, grille, lamps, windscreen, wipers. See gclass.mjs.
import { MAT, box, mix, plate, tube } from './kit.mjs';
import { PAINT, BLACK, DARK, CHROME, ALLOY, PLASTIC, RIDGE, SCREEN, W, ZF, EDGE, FOOT, HEAD, ROUND, loop, xy, deck, soft, rect, wide, front } from './gclass-lines.mjs';
import { emblem, flat, letters } from './badges.mjs';

/** cuts into the skin, before it is finished */
export const cuts = ({ k, c }) => {
  k.fill(xy, rect(-.1, .785, .455, 1.165), null, front);
  c.fill(xy, soft(wide(.79, .705, 1.25, 1.835), .03), BLACK, front).fill(xy, soft(wide(.755, .68, 1.285, 1.81), .04), MAT.glass, front);
};

/** the parts of their own */
export function nose({ m, s, pair, block, round, bumper }) {
  // bonnet and wings
  const zs = [.68, .9, 1.2, 1.5, 1.8, 1.98, 2.02, 2.045, 2.06, 2.075, ZF - EDGE], xs = [...RIDGE.slice(0, 7).map(p => p[0]), .74, 9];
  const reach = z => { const d = z - (ZF - EDGE - .07); return W - EDGE - .07 + (d > 0 ? Math.sqrt(Math.max(0, .0049 - d * d)) : .07); };
  for (let i = 0; i + 1 < zs.length; i++) for (let j = 0; j + 1 < xs.length; j++) {
    const P = (z, x) => { const X = Math.min(x, reach(z)); return [X, deck(X, z), z]; };
    pair([P(zs[i], xs[j]), P(zs[i + 1], xs[j]), P(zs[i + 1], xs[j + 1]), P(zs[i], xs[j + 1])], PAINT, [0, 1, 0]);
  }
  block([.2, deck(.3, 1) - .01, .76], [.4, .016, .07], BLACK, 'Y'); // air inlet in front of the windscreen

  // ---- bumpers ----
  const plan = loop(.95, -2, 2.283, .1, .17, 7).slice(9).map((p, i) => i ? p : [.95, 1.93, 1, 0]);
  const F = bumper(plan, [[.375, .1], [.39, .035], [.43, .008], [.48, 0], [.725, 0], [.755, .008], [.775, .035], [.785, .16]]);
  F.fill(xy, soft(rect(-.42, .435, .42, .575), .03), DARK, n => n[2] > .4);
  F.fill(xy, soft([[.5, .435], [.83, .435], [.865, .7], [.5, .7]], .035), DARK, n => n[2] > .3);
  F.into(m);
  for (const x of [.56, .635, .71, .785]) block([x, .445, 2.19], [.012, .245, .085], PLASTIC);
  for (const y of [.475, .52]) box(m, [-.41, y, 2.276], [.82, .01, .008], PLASTIC);
  block([.5, .553, 2.2], [.3, .014, .083], ALLOY);
  box(m, [-.44, .372, 2.19], [.88, .034, .085], ALLOY); // protection under the nose

  // ---- face: grille with upright bars, round lamps ----
  box(m, [-.46, .78, 2.03], [.92, .39, .012], DARK, 'Z');
  for (let i = 0; i < 15; i++) {
    const x = (i - 7) * .0585;
    box(m, [x - .009, .795, 2.075], [.018, .36, .062], CHROME, 'xXZ');
  }
  for (const [y, h] of [[.777, .02], [1.151, .02]]) box(m, [-.468, y, 2.05], [.936, h, .096], BLACK);
  block([.448, .777, 2.05], [.02, .394, .096], BLACK);
  emblem(m, flat([0, .975, 2.147], [0, 0, 1]), 'mercedes', .2);
  box(m, [-.03, .945, 2.07], [.06, .06, .07], BLACK);
  letters(m, flat([-.315, .815, 2.139], [0, 0, 1]), 'AMG', .03, { slant: .2 });
  for (const e of [1, -1]) {
    const x = e * .648, y = .975, z = ZF;
    round(x, y, z, 1, [[.142, -.01], [.142, .016], [.134, .024], [.124, .022]], PAINT, 36);
    round(x, y, z, 1, [[.124, .022], [.12, .01], [.117, .01]], BLACK, 36);
    round(x, y, z, 1, [[.117, .012], [.114, .021], [.1, .023], [.097, .014]], MAT.drl, 36); // the ring that burns by day
    round(x, y, z, 1, [[.097, .012], [.06, .006], [0, .004]], [MAT.lens[0], [.1, .105, .112], [0, 0]], 30);
    for (const h of [-1, 1]) round(x, y + h * .043, z + .006, 1, [[.036, 0], [.034, .012], [.02, .018], [0, .02]], MAT.head, 18);
    box(m, [x - .092, y - .004, z + .006], [.184, .008, .012], CHROME);
    // indicators on top of the wings
    const X = e * .765, Y = deck(.765, 1.95);
    for (const [a, w, h, l, mat] of [[0, .043, .03, .1, BLACK], [.005, .037, .043, .088, MAT.amber]]) {
      box(m, [X - w, Y - .004, 1.95 - l + a], [w * 2, h, l * 2 - a], mat);
    }
  }

  // ---- plates ----
  box(m, [-.275, .592, 2.27], [.55, .126, .018], BLACK);
  plate(m, 'gclass', [0, .655, 2.29], 1);
  // wipers, aerial
  const pane = (x, t) => [x, mix(FOOT, HEAD - ROUND, t), mix(...SCREEN, t) + .014];
  for (const [a, b] of [[.62, .02], [-.04, -.62]]) {
    tube(m, pane(a, .045), pane(b, .1), .007, BLACK, 5);
    tube(m, pane(a, .02), pane((a + b) / 2, .07), .008, BLACK, 5);
  }
}
