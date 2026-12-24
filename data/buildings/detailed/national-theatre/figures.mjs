// Sculptures of the National Theatre, modelled by eye after open photographs (data/photo-credits.json): the two atlantes beside the middle door and the lyre with two masks on the gable.
// Same format as the entries in tools/carvings.mjs. Import nothing here but sculpt.mjs.
import { ell, ball, cap, box, ring, curve, leaf, U, move, smin, both } from '../../../../tools/sculpt.mjs';
const { cos, sin, PI } = Math, D = PI / 180, range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

/** head bowed forward; units of one head height, eyes at y = 0. beard: a full beard and long curls */
function head(beard) {
  const face = U([ell(0, .1, 0, .34, .4, .38), ell(0, -.2, .08, .26, .28, .28), cap([0, .06, .36], [0, -.13, .45], .04, .062), ell(.13, .07, .33, .11, .03, .05), ell(-.13, .07, .33, .11, .03, .05), ell(0, -.27, .33, .1, .03, .05), ell(0, -.43, .25, .09, .07, .08), cap([0, -.2, -.08], [0, -.8, -.16], .19, .24)], .05);
  const curls = range(34, i => { const a = i * 2.4, t = i / 34, r = .4 * Math.sqrt(t), y = .16 + .36 * Math.sqrt(1 - t * .9); return ball(cos(a) * r, y - (sin(a) > .4 ? 0 : .1 * t), sin(a) * r * 1.02 - .04, .085); });
  const chin = beard ? range(16, i => { const a = (i % 8 - 3.5) * .3, r = i < 8 ? .3 : .24, y = i < 8 ? -.36 : -.56; return ell(sin(a) * r, y - .08 * cos(a), cos(a) * r + .06, .07, .13, .07); }) : [];
  return both(.04, face, U([curls, chin], .03));
}
/** a naked man from his joints (1.8 m tall); limbs swell where the muscles are */
function man({ hip, chest, sh, elbows, hands, knees, feet }) {
  const mid = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), p = [];
  p.push(ell(hip[0], hip[1], hip[2], .175, .15, .13), cap(hip, chest, .14, .165), ell(...chest, .2, .17, .135), cap(sh[0], sh[1], .085)); // trunk
  for (const s of [-1, 1]) p.push(ell(chest[0] + s * .085, chest[1] + .03, chest[2] + .1, .09, .07, .05)); // breast
  for (let r = 0; r < 3; r++) for (const s of [-1, 1]) { const m = mid(chest, hip, .38 + r * .2); p.push(ell(m[0] + s * .042, m[1], m[2] + .125, .036, .034, .028)); }
  for (const i of [0, 1]) {
    p.push(ball(...sh[i], .1), cap(sh[i], elbows[i], .072, .052), ball(...mid(sh[i], elbows[i], .5), .073), cap(elbows[i], hands[i], .056, .036), ball(...mid(elbows[i], hands[i], .25), .06), ell(...hands[i], .05, .055, .05));
    const h = [hip[0] + (i ? .09 : -.09), hip[1] - .04, hip[2]]; p.push(cap(h, knees[i], .115, .07), ball(...mid(h, knees[i], .35), .112), cap(knees[i], feet[i], .066, .045), ball(...mid(knees[i], feet[i], .3).map((v, k) => v - (k === 2 ? .02 : 0)), .072), ell(feet[i][0], feet[i][1] - .02, feet[i][2] + .07, .05, .04, .12));
  }
  return U(p, .045);
}
const folds = (P, n, dx, r0, r1) => range(n, i => curve(P.map(([x, y, z], k) => [x + (i - (n - 1) / 2) * dx * (1 + k * .15), y - (i % 2) * .03, z + (i % 2 ? .035 : 0)]), r0, r1, 4));
const sash = (y, z) => [curve([[-.2, y + .02, z * .4], [-.1, y - .02, z], [.08, y - .05, z + .02], [.21, y + .03, z * .3]], .055, .05), curve([[-.2, y - .05, z * .4], [-.08, y - .11, z], [.1, y - .13, z], [.2, y - .04, z * .3]], .045)];

// left: a young man, one arm bent over his head
const young = both(.02, man({ hip: [.03, .93, 0], chest: [0, 1.36, .04], sh: [[-.21, 1.54, .04], [.2, 1.47, .04]], elbows: [[-.36, 1.76, .12], [.34, 1.2, .06]], hands: [[-.05, 1.8, .16], [.2, .93, .17]], knees: [[-.12, .5, .05], [.17, .52, .17]], feet: [[-.13, .07, 0], [.15, .07, .04]] }),
  move(head(false), .02, 1.63, .17, .27, .25, 0, .55), U([sash(.92, .15), folds([[.2, .9, .12], [.24, .55, .12], [.23, .1, .06]], 4, .045, .034, .03), folds([[.02, .86, .15], [0, .68, .17], [-.02, .5, .15]], 4, .04, .03, .022)], .03));
// right: a bearded man with the load on his neck and shoulders
const old = both(.02, man({ hip: [-.03, .92, 0], chest: [.02, 1.36, .06], sh: [[-.2, 1.5, .06], [.23, 1.58, .04]], elbows: [[-.34, 1.2, .12], [.43, 1.34, .1]], hands: [[-.1, .9, .2], [.23, 1.05, .17]], knees: [[-.16, .52, .17], [.12, .5, .05]], feet: [[-.15, .07, .04], [.13, .07, 0]] }),
  move(head(true), -.09, 1.6, .2, .28, -.3, 0, .6), U([sash(.88, .15), folds([[-.18, .86, .14], [-.23, .5, .13], [-.22, .1, .07]], 4, .045, .034, .03), folds([[.04, .82, .15], [.05, .64, .17], [.04, .46, .15]], 4, .04, .03, .022)], .03));
const block = U([box(0, .02, .02, .34, .04, .2, .01)], .01);

// the lyre: two curved arms, a mask looking out on either side
const horn = U([curve([[0, .1, 0], [.2, .13, 0], [.38, .36, 0], [.37, .66, 0], [.27, .98, 0], [.24, 1.24, 0], [.31, 1.5, 0]], .1, .045), box(0, .03, 0, .95, .07, .2, .02), ell(0, .16, .05, .12, .09, .12)], .02, true);
const mask = U([ell(.62, .4, 0, .24, .27, .2), ell(.76, .3, 0, .13, .18, .15), cap([.86, .5, 0], [.93, .4, 0], .035, .055), ell(.86, .54, 0, .05, .035, .13), ell(.88, .29, 0, .045, .025, .07), ell(.87, .23, 0, .045, .028, .065), ell(.82, .14, 0, .07, .055, .07), cap([.6, .3, 0], [.56, .08, 0], .15, .2),
  ...range(22, i => { const a = (75 + (i % 11) * 17) * D, r = i < 11 ? .27 : .2, z = i < 11 ? .07 : .17; return [ball(.6 + cos(a) * r, .43 + sin(a) * r * 1.05, z, .075), ball(.6 + cos(a) * r, .43 + sin(a) * r * 1.05, -z, .075)]; }).flat()], .03, true);

// the crown and crossed keys of the arms of Riga
const key = U([cap([-.24, -.2, .03], [.26, .13, .03], .022), ...[[-.3, -.2], [-.24, -.27], [-.28, -.25]].map(([x, y]) => ring(x, y, .03, .045, .017)), box(.21, .02, .03, .05, .035, .016, .004, 34 * D), box(.28, .07, .03, .035, .035, .016, .004, 34 * D)], .008);
const crown = U([ring(0, .2, .03, .001, .02), curve([[-.17, .2, .03], [0, .165, .09], [.17, .2, .03]], .03), ...[-2, -1, 0, 1, 2].map(k => curve([[k * .075, .2, .05], [k * .1, .31, .07], [k * .03, .39, .04]], .022, .016)), ball(0, .42, .04, .032), ...[-2, -1, 0, 1, 2].map(k => leaf(k * .07, .22, (90 - k * 10) * D, .12, .03, .03, .06))], .012);

export default {
  ntyoung: { f: (x, y, z) => smin(young(x, y, z), block(x, y, z), .02), box: [-.52, .5, -.02, 1.98, -.18, .48], cell: .0165, keep: 1, free: 1, size: [1, 1.96, .6] },
  ntold: { f: (x, y, z) => smin(old(x, y, z), block(x, y, z), .02), box: [-.5, .55, -.02, 1.98, -.18, .5], cell: .0165, keep: 1, free: 1, size: [1, 1.96, .6] },
  ntlyre: { f: (x, y, z) => smin(horn(x, y, z), mask(x, y, z), .02), box: [-1.02, 1.02, -.05, 1.58, -.3, .3], cell: .019, keep: 1, free: 1, size: [2, 1.6, .55] },
  ntkeys: { f: (x, y, z) => Math.min(key(x, y, z), key(-x, y, z), crown(x, y, z)), box: [-.38, .38, -.34, .48, -.02, .15], cell: .0095, keep: 1, size: [.74, .8, .14] }
};
