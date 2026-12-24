// The group in the gable of the National Museum of Art: Athena with wreath and spear, the arts beside her (August Volz, 1905).
// Modelled by eye after open photographs (data/photo-credits.json); metres, x = 0 is the middle of the gable, y = 0 its floor, z = 0 its back wall.
import { ell, ball, cap, box, curve, fan, U, move, mix, join, mesh } from '../../../../tools/sculpt.mjs';
const { PI } = Math, D = PI / 180, mid = (a, b, t = .5) => a.map((v, k) => mix(v, b[k], t));
/** a body from its joints, about 1.75 tall; robe wraps the legs in cloth, sh = half the shoulder line */
function body({ hip, chest, head, sh = [.18, 0, 0], knees, feet, elbows, hands, robe = 1, fem = 1, hair = .115 }) {
  const s = [chest.map((v, k) => v - sh[k]), chest.map((v, k) => v + sh[k])], n = mid(chest, head, .45), waist = mid(hip, chest, .5);
  const p = [cap(hip, waist, .16, .12), cap(waist, chest, .12, .15), cap(s[0], s[1], .072), cap(n, head, .055, .06), ell(...head, .09, .122, .11), ell(head[0], head[1] + .045, head[2] - .025, hair, .11, .125), ball(head[0], head[1] - .02, head[2] + .105, .026)];
  if (fem) for (const q of s) p.push(ball(mix(q[0], chest[0], .5), chest[1] - .06, chest[2] + .1, .066));
  for (const i of [0, 1]) p.push(cap(hip, knees[i], .12 + .025 * robe, .08 + .03 * robe), cap(knees[i], feet[i], .072 + .035 * robe, .05 + .04 * robe), ell(feet[i][0], feet[i][1], feet[i][2] + .05, .05, .04, .1), cap(s[i], elbows[i], .056, .045), cap(elbows[i], hands[i], .044, .034), ball(...hands[i], .045));
  if (robe) for (let k = 0; k < 6; k++) { const t = k / 5, a = mid(knees[0], knees[1], t), b = mid(feet[0], feet[1], t), c = mid(hip, a, .4); p.push(curve([[c[0], c[1], c[2] + .12], [a[0], a[1], a[2] + .1], [mix(a[0], b[0], .5), mix(a[1], b[1], .5), mix(a[2], b[2], .5) + .09], [b[0], b[1], b[2] + .04]], .03, .027, 3)); }
  return p;
}
const at = (parts, x, y, s, k = .025) => { const f = U(parts, k), g = move(f, x, y, .16, s); if (f.b) g.b = f.b.map((v, i) => v * s + [x, y, .16][i % 3]); return g; };
const stand = (dir, o = {}) => body({ hip: [0, .86, .03], chest: [.02 * dir, 1.3, .05], head: [.05 * dir, 1.63, .08], knees: [[-.08, .48, .1], [.1, .48, .13]], feet: [[-.12, .05, .06], [.13, .05, .08]], elbows: [[-.27, 1.06, .1], [.27, 1.06, .1]], hands: [[-.08, .98, .24], [.12, .96, .25]], ...o });
const athena = [body({ hip: [0, .84, .04], chest: [0, 1.28, .06], head: [0, 1.6, .1], sh: [.2, 0, 0], knees: [[-.1, .46, .12], [.11, .46, .16]], feet: [[-.15, .05, .08], [.15, .05, .1]], elbows: [[-.4, 1.24, .12], [.34, 1.06, .1]], hands: [[-.5, 1.62, .14], [.36, .82, .2]] }),
  ell(0, 1.69, .07, .125, .1, .14), curve([[0, 1.72, .2], [0, 1.87, .12], [0, 1.83, -.02], [0, 1.6, -.06]], .035, .04), curve([[-.2, 1.2, .16], [0, 1.08, .2], [.2, 1.2, .16]], .035), curve([[-.17, .98, .16], [.05, .78, .21], [.22, .5, .2]], .05, .04), curve([[-.3, 1.2, .08], [-.32, .8, .06], [-.27, .4, .05]], .06, .05), curve([[.28, 1.1, .06], [.3, .7, .05], [.27, .3, .05]], .06, .05)];
const youth = body({ hip: [-.12, .3, .05], chest: [.1, .78, .08], head: [.24, 1.1, .12], sh: [.14, .03, .06], knees: [[.32, .52, .12], [.26, .12, .2]], feet: [[.34, .06, .1], [-.3, .07, .14]], elbows: [[-.02, .52, .22], [.4, .66, .16]], hands: [[.36, .44, .26], [.68, .5, .18]], robe: 0, fem: 0 });
const sage = body({ hip: [0, .5, .06], chest: [-.05, 1.0, .1], head: [-.16, 1.34, .16], sh: [.2, .02, 0], knees: [[-.28, .56, .3], [.08, .52, .32]], feet: [[-.42, .06, .24], [.02, .06, .28]], elbows: [[-.32, .84, .2], [.32, .8, .12]], hands: [[-.3, .64, .32], [.44, .5, .16]], fem: 0, hair: .12 });
const parts = [
  at(athena, 0, .22, 1.98), at(stand(1, { elbows: [[-.24, 1.05, .16], [.24, 1.02, .1]], hands: [[-.02, 1.1, .24], [.42, .82, .16]] }), -2.0, 0, 1.86), at(stand(1, { hands: [[.02, 1.34, .22], [.1, 1.1, .22]] }), -2.62, .06, 1.78), at(youth, -3.55, 0, 1.72), at(stand(-1, { hands: [[-.3, .92, .26], [-.06, .88, .27]], head: [-.06, 1.63, .08] }), 2.2, 0, 1.84), at(sage, 3.45, 0, 1.72),
  U([box(-.86, .75, .16, .2, .75, .16, .02), box(-.86, 1.5, .16, .25, .06, .2, .01), ball(-.86, 1.72, .18, .17), box(.9, .75, .16, .2, .75, .16, .02), box(.9, 1.5, .16, .25, .06, .2, .01), ball(.9, 1.72, .18, .17), box(0, .11, .2, 1.15, .12, .32, .02)], .01), // pedestals with globes
  U([box(1.62, 1.72, .5, .32, .14, .17, .02), box(1.62, 1.92, .5, .36, .04, .2, .01), box(1.55, 2.02, .06, .32, 1.0, .06, .01), box(1.55, 3.05, .08, .42, .06, .1, .01)], .01), // model of a temple, and the building behind it
  U([ell(-4.75, .75, .2, .3, .5, .24), cap([-4.75, 1.15, .2], [-4.75, 1.4, .2], .12, .16), cap([-4.75, .05, .2], [-4.75, .3, .2], .17, .1), curve([[-4.95, 1.35, .2], [-5.1, 1.15, .2], [-4.98, .95, .22]], .035), curve([[-4.55, 1.35, .2], [-4.4, 1.15, .2], [-4.52, .95, .22]], .035)], .02), // amphora
  U([cap([-2.83, .05, .35], [-2.83, .5, .35], .12, .16), ell(-2.83, .75, .35, .2, .24, .18), cap([-2.83, .95, .35], [-2.83, 1.12, .35], .1, .07)], .02), // the vessel the youth holds
  U([box(4.72, .22, .2, .4, .24, .2, .02), cap([4.72, .45, .2], [4.72, .85, .22], .2, .14), ell(4.72, 1.08, .26, .2, .27, .22), ell(4.72, 1.2, .2, .25, .22, .23), ell(4.72, .88, .36, .15, .17, .11), ball(4.72, 1.06, .48, .045)], .03), // bust
  U([fan(-5.35, .05, 20 * D, 150 * D, 6, .75, .09, .07, .04), fan(5.45, .05, 30 * D, 160 * D, 6, .75, .09, .07, .04)].flat(), .01),
  U([curve([[-1.35, 1.5, .1], [-1.5, 2.2, .06], [-1.3, 2.75, .04]], .2, .08), curve([[-3.2, .5, .1], [-3.5, .1, .16], [-4.2, .08, .14]], .13, .08)], .03)
];
export const group = cell => mesh(join(.02, ...parts), [-6.3, 6.3, .02, 4.35, .02, .98], cell);
