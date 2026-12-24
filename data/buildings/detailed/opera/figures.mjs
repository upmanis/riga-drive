// Sculptures of the National Opera, modelled by eye after open photographs (data/photo-credits.json). Same format as the entries in carvings.mjs; opera.mjs adds them there. Import nothing here but sculpt.mjs.
// They stand 17 to 27 m above the street, so they are built for their outline: bodies and cloth, but only simple faces.
import { ell, ball, cap, box, curve, leaf, fan, U, move, mix, smin } from '../../../../tools/sculpt.mjs';
const { cos, sin, PI, hypot } = Math, D = PI / 180, mid = (a, b, t = .5) => a.map((v, k) => mix(v, b[k], t));

/** a body from its joints; `robe` wraps the legs in cloth. sh = half the shoulder line */
function body({ hip, chest, head, sh = [.17, 0, 0], knees, feet, elbows, hands, robe = 1, fem = 1 }) {
  const s = [chest.map((v, k) => v - sh[k]), chest.map((v, k) => v + sh[k])], n = mid(chest, head, .45), p = [cap(hip, mid(hip, chest, .55), .165, .125), cap(mid(hip, chest, .55), chest, .125, .15), cap(s[0], s[1], .07), cap(n, head, .055, .06), ell(...head, .098, .125, .115), ell(head[0], head[1] + .045, head[2] - .03, .118, .11, .13), ball(head[0], head[1] - .02, head[2] + .11, .028)];
  if (fem) p.push(ball(mid(s[0], chest, .55)[0], chest[1] - .06, chest[2] + .1, .068), ball(mid(s[1], chest, .55)[0], chest[1] - .06, chest[2] + .1, .068));
  for (const i of [0, 1]) p.push(cap(hip, knees[i], .125 + .02 * robe, .085 + .025 * robe), cap(knees[i], feet[i], .075 + .03 * robe, .05 + .03 * robe), ell(feet[i][0], feet[i][1], feet[i][2] + .05, .05, .04, .1), cap(s[i], elbows[i], .056, .046), cap(elbows[i], hands[i], .045, .034), ball(...hands[i], .045));
  if (robe) for (let k = 0; k < 5; k++) { const t = k / 4, a = mid(knees[0], knees[1], t), b = mid(feet[0], feet[1], t); p.push(curve([mid(hip, a, .4).map((v, j) => v + (j === 2 ? .11 : 0)), [a[0], a[1], a[2] + .09], [mix(a[0], b[0], .5), mix(a[1], b[1], .5) , mix(a[2], b[2], .5) + .08], [b[0], b[1], b[2] + .03]], .032, .026, 3)); }
  return p;
}
const wing = (x, y, z, a, L, s) => [0, 1, 2, 3, 4].map(i => leaf(x, y - i * .05, a - s * i * 13 * D, L * (1 - i * .11), .075, .06, z)).concat(cap([x, y, z], [x + cos(a) * L * .6, y + sin(a) * L * .6, z + .02], .06, .035));
/** joins separate groups and skips those far away: [f, x, y, radius] */
const groups = G => (x, y, z) => { let d = 1e3; for (const [f, a, b, r] of G) { const q = hypot(x - a, y - b) - r; if (q > d || q > .5) { d = smin(d, Math.max(q, .05), .01); continue; } d = smin(d, f(x, y, z), .012); } return d; };

// two seated muses back to back with a lyre between them, on the attic
const lyre = [fan(0, .06, 15 * D, 165 * D, 7, .3, .06, .06, .02), box(0, .05, 0, .3, .05, .16, .02), curve([[.03, .4, 0], [.2, .45, 0], [.27, .68, 0], [.17, .92, 0], [.2, 1.2, 0]], .062, .048), cap([0, 1.2, 0], [.24, 1.2, 0], .042), cap([0, .42, 0], [.1, .42, 0], .1), [0, .06, .12].map(x => cap([x, .5, .01], [x, 1.2, .01], .014)), ell(0, 1.29, 0, .13, .035, .05), ...[90, 18, 162, -54, 234].map(a => leaf(0, 1.43, a * D, .13, .035, .045))].flat(2);
const muse = body({ hip: [.98, .27, -.02], chest: [.78, .86, 0], head: [.76, 1.28, .05], sh: [.15, .02, .07], knees: [[1.42, .4, .2], [1.45, .24, .02]], feet: [[1.12, .1, .3], [1.05, .09, .2]], elbows: [[.56, 1.12, .12], [1.07, .66, .14]], hands: [[.6, 1.36, .16], [1.2, .44, .3]] });
const staff = [cap([.55, 1.5, .16], [1.24, .38, .33], .024), ball(.54, 1.53, .16, .06), curve([[.95, .8, -.12], [1.1, .5, -.17], [1.3, .3, -.16], [1.5, .12, -.12]], .1, .06)];

// a winged spirit with a lion at the knee, on the tip of the gable
const genius = [U([body({ hip: [.04, 1.0, .02], chest: [0, 1.5, .03], head: [-.02, 1.9, .07], knees: [[-.16, .72, .3], [.2, .58, .18]], feet: [[-.12, .3, .2], [.12, .1, .2]], elbows: [[-.36, 1.78, .1], [.42, 1.34, .1]], hands: [[-.42, 2.14, .14], [.5, 1.05, .16]], robe: 0 }),
  wing(-.12, 1.52, -.12, 122 * D, .85, -1), wing(.12, 1.52, -.12, 62 * D, .85, 1), curve([[.15, 1.05, .1], [.4, .85, .1], [.48, .5, .06], [.42, .1, .04]], .13, .09), curve([[-.05, .9, .12], [.1, .5, .16], [.3, .12, .12]], .09, .07)], .03),
  U([ell(-.35, .5, -.05, .38, .23, .2), ball(-.68, .92, .08, .2), ball(-.7, .93, .1, .23), ell(-.8, .86, .22, .08, .08, .11), cap([-.55, .8, .04], [-.4, .5, 0], .2, .22), cap([-.6, .55, .1], [-.78, .32, .18], .08, .06), ell(.05, .06, 0, .5, .07, .3), cap([-.2, .4, .06], [-.15, .08, .06], .1, .08)], .06)];

// the relief in the gable: Apollo's circle, tall in the middle and lying down towards the corners
const P = {
  stand: body({ hip: [0, .82, .02], chest: [.02, 1.26, .04], head: [.0, 1.6, .08], knees: [[-.08, .46, .1], [.1, .46, .08]], feet: [[-.09, .05, .06], [.11, .05, .06]], elbows: [[-.32, 1.08, .1], [.34, 1.16, .12]], hands: [[-.28, .86, .18], [.4, 1.36, .16]] }),
  sit: body({ hip: [0, .42, .02], chest: [-.04, .92, .05], head: [-.04, 1.28, .09], knees: [[.32, .5, .16], [.24, .44, .1]], feet: [[.36, .06, .12], [.18, .06, .08]], elbows: [[-.28, .7, .1], [.24, .74, .13]], hands: [[-.3, .42, .12], [.4, .62, .18]] }),
  kneel: body({ hip: [0, .36, .02], chest: [.12, .8, .05], head: [.2, 1.12, .09], knees: [[.3, .12, .12], [.36, .42, .12]], feet: [[-.18, .07, .06], [.36, .06, .1]], elbows: [[-.1, .62, .1], [.42, .72, .13]], hands: [[-.2, .36, .12], [.62, .86, .14]], robe: 0, fem: 0 }),
  lie: body({ hip: [0, .2, .03], chest: [-.42, .52, .06], head: [-.56, .84, .1], sh: [.09, .13, .05], knees: [[.45, .36, .12], [.5, .2, .06]], feet: [[.86, .1, .1], [.98, .08, .06]], elbows: [[-.7, .3, .1], [-.2, .42, .14]], hands: [[-.52, .1, .14], [.1, .34, .18]] })
};
const place = (pose, x, s, dir = 1) => { const f = U(P[pose], .03); return [move((a, b, c) => f(a * dir, b, c), x, 0, 0, s), x + (pose === 'lie' ? .2 * dir * s : 0), .7 * s, (pose === 'lie' ? 1.35 : 1.05) * s]; };
const extra = (parts, x, y, r) => [U(parts, .02), x, y, r];
const tympanum = groups([
  // a low bank of rock and cloth ties the figures together
  extra([ell(0, .1, -.02, 1.6, .32, .13), ell(.95, .3, -.02, .75, .5, .09), ell(-.95, .3, -.02, .75, .5, .09), curve([[-1.5, .2, .06], [-.9, .5, .07], [-.4, .3, .08]], .06, .03), curve([[1.5, .2, .06], [1.0, .55, .07], [.45, .35, .08]], .06, .03)], 0, .2, 1.8), extra([ell(2.4, .08, -.02, 1.3, .24, .11), curve([[1.6, .5, .04], [2.1, .28, .08], [2.7, .3, .06]], .06, .035)], 2.4, .2, 1.4), extra([ell(-2.5, .08, -.02, 1.35, .24, .11), curve([[-1.6, .5, .04], [-2.2, .3, .08], [-2.8, .3, .06]], .06, .035)], -2.5, .2, 1.45),
  place('stand', .36, .86, -1), place('stand', -.4, .84, 1), place('stand', 1.08, .76, -1), place('stand', -1.06, .76, 1), place('sit', 1.78, .74, 1), place('sit', -1.74, .74, -1), place('sit', 2.5, .62, 1), place('sit', -2.42, .62, -1), place('kneel', 3.0, .5, 1), place('kneel', -3.1, .5, -1),
  place('stand', 0, .97), extra([curve([[.42, 1.0, .1], [.62, 1.12, .1], [.6, 1.38, .1]], .03), curve([[.42, 1.0, .1], [.34, 1.2, .1], [.4, 1.42, .1]], .03), cap([.38, 1.38, .1], [.62, 1.36, .1], .022), box(-.36, .4, .02, .1, .4, .1, .02)], .4, 1, .8),
  place('sit', .72, .84, 1), place('kneel', -.72, .84, -1), place('sit', -1.38, .8, 1), place('sit', 1.42, .8, -1), place('kneel', 2.02, .7, 1), place('sit', -2.08, .7, -1), place('kneel', -2.62, .62, -1), place('lie', 2.98, .7, 1), place('lie', -3.35, .58, -1),
  extra([ell(4.0, .13, .04, .28, .12, .1), curve([[3.6, .1, .05], [4.0, .2, .08], [4.4, .08, .04]], .05, .03), cap([.95, .85, .02], [.95, 1.12, .02], .035), ell(.95, 1.17, .02, .11, .05, .08)], 2.6, .5, 2.1), extra([ell(-4.05, .14, .05, .24, .13, .11), ell(-4.35, .1, .05, .1, .09, .09), curve([[-4.0, .22, .08], [-4.15, .36, .08], [-4.3, .3, .08]], .035, .02)], -4.15, .2, .5)
]);

// a winged lion lying on each corner of the gable, looking outwards (to the right here)
const lion = U([ell(-.12, .34, 0, .62, .23, .2), ell(.36, .48, 0, .25, .32, .21), cap([.42, .66, 0], [.56, .92, 0], .2, .16), ell(.64, 1.02, 0, .17, .16, .14), ell(.8, .97, 0, .1, .08, .085), ell(.78, .9, 0, .08, .04, .06), ...[-1, 1].flatMap(s => [cap([.42, .34, s * .15], [.55, .09, s * .15], .09, .075), cap([.55, .09, s * .15], [.98, .07, s * .15], .075, .065), ell(1.0, .07, s * .15, .09, .06, .075), ell(-.52, .27, s * .15, .25, .23, .12), cap([-.5, .08, s * .2], [-.12, .07, s * .22], .07, .06), ball(.6, 1.17, s * .09, .04)]), ...Array.from({ length: 9 }, (_, i) => { const a = (150 + i * 22) * D; return curve([[.52 + cos(a) * .1, .98 + sin(a) * .1, .1], [.48 + cos(a) * .22, .94 + sin(a) * .24, .13], [.44 + cos(a) * .27, .84 + sin(a) * .3, .1]], .045, .025, 3); }), curve([[-.7, .3, 0], [-.95, .2, .06], [-.92, .06, .2], [-.6, .05, .32]], .045, .03)], .035);
const pinions = U([-1, 1].flatMap(s => [...Array.from({ length: 7 }, (_, i) => leaf(.24 - i * .05, .6 - i * .015, (112 + i * 10) * D, .86 - i * .05, .075, .04, s * (.2 + i * .004))), cap([.32, .5, s * .19], [.0, 1.02, s * .2], .08, .04)]), .014);
const griffin = (x, y, z) => smin(lion(x, y, z), pinions(x, y, z), .02);

export default {
  opgriffin: { f: griffin, box: [-1.04, 1.12, -.01, 1.5, -.42, .42], cell: .021, free: 1, keep: 1, twin: 1, size: [2.1, 1.45, .8] },
  opmuses: { f: U([lyre, muse, staff], .02, true), box: [-1.66, 1.66, -.01, 1.62, -.4, .5], cell: .022, free: 1, keep: 1, size: [3.3, 1.6, .8] },
  opgenius: { f: (x, y, z) => smin(genius[0](x, y, z), genius[1](x, y, z), .03), box: [-1.02, .82, -.01, 2.42, -.36, .52], cell: .022, free: 1, keep: 1, size: [1.8, 2.4, .8] },
  optympanum: { f: tympanum, box: [-4.6, 4.6, -.01, 1.72, -.02, .42], cell: .026, keep: 1, size: [9.2, 1.72, .4] }
};
