// The cabin of the Porsche 911 (992.2), as in the press photographs: sports seats with head rests in one piece, dashboard with the curved instruments
// and the screen in the middle, sloping console with the short selector, wheel with three spokes. Metres, in the coordinates of the car.
import { parts } from './doors.mjs';
import { M, MAT, Soup, curve, mix, tube } from './kit.mjs';
const R = M.RUBBER, HIDE = [R, [.03, .031, .034], [0, 0]], SEAT = [R, [.075, .078, .085], [0, 0]], PANEL = [R, [.052, .054, .06], [0, 0]],
  CARPET = [R, [.014, .014, .015], [0, 0]], SILVER = [M.CHROME, [.34, .33, .31], [0, 0]], GLOSSY = [M.TLAMP, [.012, .013, .015], [0, 0]],
  TILE = [[.02, .1, .3], [.35, .03, .05], [.02, .24, .1], [.2, .21, .24], [.25, .12, .02]].map(c => [R, c, [0, 0]]), RED = [R, [.5, .015, .015], [0, 0]];
/** closed sections one after another, each a list of points; corners run so that the outside is seen */
const loft = (s, l, mat) => {
  for (let j = 0; j + 1 < l.length; j++) for (let i = 0; i < l[0].length; i++) {
    const n = (i + 1) % l[0].length;
    s.quad(l[j][i], l[j][n], l[j + 1][n], l[j + 1][i], typeof mat === 'function' ? mat(i, j) : mat);
  }
  const top = l.at(-1);
  for (let i = 1; i + 1 < top.length; i++) s.tri(top[0], top[i], top[i + 1], typeof mat === 'function' ? mat(-1, 0) : mat);
};
function seat(s, x, [, sy, sz]) {
  // cushion: raised at the sides, higher in front
  const cushion = [[.2, .19], [sy - .09, .235], [sy - .02, .25], [sy + .015, .235]].map(([y, w], k) => {
    const h = k === 3 ? 1 : 0, f = sz + .31, b = sz - .2;
    return [[-w, y, b], [-w, y + .015 * h, f - .04], [-w * .6, y - .01 * h, f], [w * .6, y - .01 * h, f],
      [w, y + .015 * h, f - .04], [w, y, b], [w * .6, y - .025 * h, b], [-w * .6, y - .025 * h, b]]
      .map(p => [p[0] + x, p[1], p[2]]);
  });
  loft(s, cushion, SEAT);
  // back and head rest: [height, half width, how far the sides stand forward, thickness]
  const back = [[sy - .04, .215, .03, .12], [sy + .12, .235, .055, .12], [sy + .28, .25, .06, .11], [sy + .4, .24, .045, .1], [sy + .47, .2, .025, .09],
    [sy + .53, .15, .01, .085], [sy + .6, .128, .006, .08], [sy + .67, .118, .004, .075], [sy + .715, .1, 0, .06], [sy + .735, .07, 0, .035]];
  loft(s, back.map(([y, w, side, d]) => {
    const z = sz - .13 - (y - sy) * .3;
    return [[-w * .62, y, z], [w * .62, y, z], [w * .84, y, z + side], [w, y, z + side * .5], [w * .92, y, z - d * .8], [w * .5, y, z - d], [-w * .5, y, z - d],
      [-w * .92, y, z - d * .8], [-w, y, z + side * .5], [-w * .84, y, z + side]].map(p => [p[0] + x, p[1], p[2]]);
  }), i => i === 0 ? PANEL : i > 3 && i < 7 ? HIDE : SEAT);
}
export function furnish(m, C) {
  const s = new Soup(), H = C.half, F = C.floor, quad = (a, b, c, d, mat) => s.quad(a, b, c, d, mat);
  const block = ([x, y, z], [X, Y, Z], mat) => m.box([x, y, z], [X - x, Y - y, Z - z], mat[1], mat[0], mat[2]);
  quad([-H, F, .95], [H, F, .95], [H, F, C.back], [-H, F, C.back], CARPET);
  // beside the feet, in front of the doors
  for (const g of [1, -1]) {
    const w = [[g * .74, F, .56], [g * .74, F, .95], [g * .74, .84, .95], [g * .74, .84, .56]];
    quad(...w, HIDE);
    quad(...w.reverse(), HIDE); // its other side shows beside the hinges
    const p = [[g * .84, F, .7], [g * .6, F, .7], [g * .6, .82, .7], [g * .79, .82, .7]]; // in front of the hinges
    quad(...(g > 0 ? p : p.reverse()), HIDE);
    const end = [[g * .8, F, .94], [g * .6, F, .94], [g * .6, .85, .94], [g * .8, .845, .94]]; // the bulkhead beside the dashboard
    quad(...(g > 0 ? end : end.reverse()), HIDE);
    const lid = [[g * .68, .836, .56], [g * .68, .836, .95], [g * .79, .82, .95], [g * .79, .82, .56]]; // from the dashboard to the wings
    quad(...(g > 0 ? lid : lid.reverse()), HIDE);
  }
  // the wall behind the seats, which clearCabin() takes away again
  const cloth = [R, [.05, .05, .054], [0, 0]];
  m.quad([-H, F, C.back], [H, F, C.back], [H, C.belt, C.back], [-H, C.belt, C.back], null, cloth[1], cloth[0], cloth[2]);
  m.quad([-H, C.belt, C.back], [H, C.belt, C.back], [C.top, C.roof, C.back], [-C.top, C.roof, C.back], null, cloth[1], cloth[0], cloth[2]);
  for (const g of [1, -1]) seat(s, g * C.seat[0], C.seat);

  // dashboard: one section, [z, height], with a hood over the instruments
  const [wx, wy, wz] = C.wheel;
  const SEC = [[.86, .835], [.7, .848], [.54, .85], [.47, .84], [.452, .824], [.475, .8], [.47, .715], [.43, .7], [.425, .672], [.5, .62], [.6, .42], [.72, F]];
  const X = [-H, -.56, -.4, -.26, -.18, -.14, 0, .14, .18, .24, .3, .36, .42, .48, .54, .6, H];
  const hood = curve([[.13, 0], [.2, .014], [.28, .034], [.36, .038], [.44, .034], [.52, .014], [.59, 0]]);
  const rise = x => x > .13 && x < .59 ? hood(x) : 0;
  const at = (x, [z, y], k) => [x, y + (k > 0 && k < 5 ? rise(x) : 0), z - (k > 1 && k < 5 ? rise(x) * .9 : 0)];
  for (let i = 0; i + 1 < X.length; i++) for (let k = 0; k + 1 < SEC.length; k++)
    quad(at(X[i + 1], SEC[k], k), at(X[i + 1], SEC[k + 1], k + 1), at(X[i], SEC[k + 1], k + 1), at(X[i], SEC[k], k), k === 6 || k === 7 ? PANEL : HIDE);
  for (const x of [-H, H]) for (const t of parts(SEC)) { // its ends
    const q = t.map(([z, y]) => [x, y, z]);
    s.tri(...q, HIDE);
    s.tri(...q.reverse(), HIDE);
  }
  const face = (x0, x1, y0, y1, z, mat) => m.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], null, mat[1], mat[0], mat[2]);
  face(-.135, .135, .713, .818, .462, GLOSSY); // screen
  for (let k = 0; k < 10; k++) { const x = .085 - (k % 5) * .043, y = k < 5 ? .772 : .732; face(x - .013, x + .013, y, y + .026, .4605, TILE[k % 5]); }
  face(wx - .16, wx + .16, .722, .83, .462, GLOSSY); // instruments
  for (const [x, r] of [[wx, .042], [wx + .09, .032], [wx - .09, .032]]) for (let k = 0; k < 14; k++) {
    const p = (a, q) => [x + Math.cos(a) * q, .776 + Math.sin(a) * q, .4605], a = 3.9 - k * .34, b = a - .25;
    m.quad(p(a, r), p(b, r), p(b, r - .004), p(a, r - .004), null, ...(k > 11 ? [RED[1], RED[0], RED[2]] : [[.5, .5, .5], R, [0, 0]]));
  }
  for (const g of [1, -1]) face(g * .068 - .055, g * .068 + .055, .63, .67, .418, MAT.dark); // air vents
  m.tube([-H + .05, .686, .4275], [-.16, .686, .4275], .004, .004, 5, SILVER[1], SILVER[0], SILVER[2]);
  m.lathe([0, .848, .56], [[.036, 0], [.034, .022], [.024, .034], [0, .038]], 14, HIDE[1], HIDE[0], HIDE[2]); // the clock on top

  // console: slopes back from the dashboard, silver edges, selector, cup holder, arm rest
  const top = [[.46, .64], [.25, .575], [0, .515], [-.12, .5], [-.44, .5]];
  for (let k = 0; k + 1 < top.length; k++) {
    const [[z, y], [Z, Y]] = [top[k], top[k + 1]];
    quad([-.095, y, z], [.095, y, z], [.095, Y, Z], [-.095, Y, Z], k < 3 ? GLOSSY : HIDE);
    for (const g of [1, -1]) {
      const f = [[g * .095, y + .004, z], [g * .118, y - .004, z], [g * .118, Y - .004, Z], [g * .095, Y + .004, Z]];
      const w = [[g * .118, y - .004, z], [g * .125, F, z], [g * .125, F, Z], [g * .118, Y - .004, Z]];
      quad(...(g > 0 ? f : f.reverse()), SILVER);
      quad(...(g > 0 ? w : w.reverse()), HIDE);
    }
  }
  block([-.07, .5, -.44], [.07, .56, -.16], SEAT);
  block([-.02, .575, .16], [.02, .59, .24], SILVER);
  block([-.016, .585, .185], [.016, .635, .215], GLOSSY);
  m.lathe([-.045, .52, -.03], [[.04, 0], [.042, .03], [.036, .032], [.033, .004], [0, .004]], 14, HIDE[1], HIDE[0], HIDE[2]);

  // steering wheel
  const r = .182, P = (a, q = r, d = 0) => [wx + Math.cos(a) * q, wy + Math.sin(a) * q * .93 + d * .38, wz + Math.sin(a) * q * .38 - d * .93], N = 28;
  for (let k = 0; k < N; k++) tube(m, P(k / N * Math.PI * 2), P((k + 1) / N * Math.PI * 2), .0155, HIDE, 7);
  const ring = (q, d) => Array.from({ length: 18 }, (_, k) => P(-k / 18 * Math.PI * 2, q, d));
  loft(s, [ring(.066, -.03), ring(.068, .005), ring(.058, .018), ring(.02, .024)], HIDE);
  for (const a of [0, Math.PI, Math.PI * 1.5]) for (const o of [-.014, .014]) {
    const q = [P(a, .055), P(a, .17)], side = [-Math.sin(a) * o, Math.cos(a) * o * .93, Math.cos(a) * o * .38];
    tube(m, q[0].map((v, i) => v + side[i]), q[1].map((v, i) => v + side[i] * .7), .008, SILVER, 6);
  }
  tube(m, P(5.3, .095, .0), P(5.3, .095, .016), .016, RED, 10); // drive mode switch
  tube(m, [wx, wy, wz], [wx, wy - .09, .47], .034, HIDE, 10);
  // the mirror inside, at the top of the windscreen, above the eyes of the driver
  block([-.105, 1.168, .212], [.105, 1.212, .23], GLOSSY);
  block([-.012, 1.2, .225], [.012, 1.225, .24], HIDE);
  s.into(m, 42);
}
