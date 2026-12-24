// The little "Bridge of Love" in the park at Bastejkalns, over the mouth of the stream: a flat arch of pale concrete, forged railings hung with padlocks, four panelled posts with lanterns.
// From open photographs (data/photo-credits.json): the whole pattern of the railing (scrolls in the end panels, bars with collars, lyres on every second post, the ornament in the middle), the posts with two sunk panels and a fluted cap, the lip of the arch with the vault set back behind it, the locks. By comparison with people: posts 1.4 m, handrail 1 to 1.15 m.
// Guesses: the scrolls are drawn by eye; the size of the bars; how many locks hang there (it changes every year). The real pavement rises a little to the middle; the laser scan shows it level, so only the edge beam and the railing rise here (12 cm).
import { Side, basket, circle, farDeck, lantern, lineSides, locks, panelPost, smooth, spiral, stroke, vault } from '../canal-kit.mjs'; import { M } from '../../../tools/geom.mjs';
const PALE = [.5, .485, .44], INK = [.022, .025, .028], O = -.16, YS = .72, YC = 1.4, LIP = .32, POST = .46, HUMP = .12, { PI, cos, max, abs } = Math;
const curve = basket;
function railing(f, k) {
  const c = f.L / 2, R = c - POST - .27, hump = s => HUMP * max(0, 1 - ((s - c) / R) ** 2), Y0 = f.h(c), Y = s => Y0 + .06 + hump(s), put = (pts, w, d = w, ends = false) => stroke(f, Y, pts.map(p => [p[0] + c, p[1]]), w, d, O, INK, M.METAL, ends), bars = [];
  const H = u => .93 + .15 * (1 - (u / R) ** 2), line = (y, w, d) => put(Array.from({ length: 17 }, (_, i) => { const u = -R + 2 * R * i / 16; return [u, typeof y === 'function' ? y(u) : y]; }), w, d); if (!f.own(c)) return;
  for (let i = 0; i < 16; i++) { const u = -R + 2 * R * i / 16, v = u + R / 8; f.bar([c + u, Y(c + u) + H(u), O], [c + v, Y(c + v) + H(v), O], .032, INK, 6); }
  line(.8, .014, .035); line(.09, .014, .035);
  const post = (u, top = H(u)) => { put([[u, -.05], [u, top]], .03, .03); for (const y of [.36, .4, .62]) put([[u - .025, y], [u + .025, y]], .022, .05, true); }, bar = u => { bars.push(u); put([[u, .09], [u, .86]], .02, .02); for (const y of [.33, .66, .82]) put([[u - .018, y], [u + .018, y]], .018, .036, true); put([[u, .86], [u, .91]], .01, .01, true); };
  const a = R * .28, b = R * .54, d = R * .79; // posts, counted from the middle
  post(0, .98); for (const e of [1, -1]) {
    for (const u of [a, b, d, R - .02]) post(u * e); for (const [p, q] of [[a, b], [b, d]]) for (let i = 1; i < 5; i++) bar((p + (q - p) * i / 5) * e);
    for (const u of [a, b]) put([...smooth([[(u + .02) * e, .62], [(u - .03) * e, .5], [(u - .12) * e, .28], [(u - .13) * e, .1]], 3), ...spiral((u - .05) * e, .06, .08, e > 0 ? PI : 0, e * .62, 7, .5)], .026, .03); // lyres
    { const p = d, q = R - .02, w = q - p, X = t => (p + w * t) * e, S = -e; // end panel: a tall loop, a big bow with a scroll, a twisted bar, two stems
      put(circle(X(.72), .7, w * .2, 9, e > 0 ? -.4 : PI + .4, e > 0 ? PI + .3 : -.3), .02, .026); put(smooth([[X(.94), .68], [X(.8), .4], [X(.5), .22], [X(.15), .2], [X(.02), .36]], 4), .02, .026); put(spiral(X(.2), .42, w * .2, e > 0 ? PI : 0, S * .75, 9), .02, .026);
      put(smooth([[X(.72), .34], [X(.5), .56], [X(.24), .66], [X(.06), .62]], 4), .024, .024); put(spiral(X(.12), .54, .06, PI / 2, e * .7, 6), .016, .022); put(smooth([[X(.52), .7], [X(.7), .45], [X(.84), .28], [X(.86), .09]], 4), .018, .024); put(smooth([[X(.66), .36], [X(.72), .24], [X(.72), .09]], 3), .016, .022); put(spiral(X(.52), .16, .06, PI / 2, S * .9, 7), .016, .022); }
    put([...smooth([[0, .16], [.12 * e, .34], [a * .5 * e, .5], [a * .86 * e, .68]], 4), ...spiral(a * .62 * e, .72, a * .26, e > 0 ? -.2 : PI + .2, e * .8, 9)], .024, .03); // middle: two great scrolls that rise from the foot of the post
    put([...smooth([[0, .72], [.1 * e, .56], [a * .55 * e, .3], [a * .8 * e, .17]], 4), ...spiral(a * .6 * e, .2, a * .2, e > 0 ? 0 : PI, -e * .8, 7)], .02, .028); put(smooth([[0, .98], [.07 * e, .86], [.02 * e, .74]], 3), .018, .026); }
  // locks: stacked on the bars and under the upper rail, thickest in the middle
  const at = (u, y) => [c + u, Y(c + u) + y, O]; locks(f, 620, r => { const m = r(), q = r(), v = r(), u = (q - .5) * 2 * R * .97; if (m < .4) return at(bars[Math.floor(q * bars.length)], v < .5 ? .11 + v * .3 : .8 - (v - .5) * .5); if (m < .75) return at(u * (.4 + .6 * r()), .8 - v * .1); if (m < .87) return at(u, .1 + v * .04); const t = (q - .5) * 2 * a; return at(t, .35 + abs(t) / a * .35 + (v - .5) * .2); }, 41 + k);
}
function build(ctx) {
  const F = lineSides(ctx).map(s => new Side(ctx, ...s)), a = F[0].L / 2 - POST - .42, lip = { a, ys: YS, yc: YC, curve }, set = { a: a - .28, ys: YS - .1, yc: YC - .14, curve };
  F.forEach((f, k) => { const c = f.L / 2, Y0 = f.h(c), N = 24, at = i => -a * cos(PI * i / N), Y = curve(lip), Z = u => u <= -set.a || u >= set.a ? -1.2 : curve(set)(u), top = s => Y0 + .06 + HUMP * max(0, 1 - ((s - c) / (c - POST - .27)) ** 2), q = (...p) => f.quad(...p, null, PALE, M.PLASTER); if (!f.own(c)) return;
    for (let i = 0; i < N; i++) { const u = at(i), v = at(i + 1), s = c + u, t = c + v, yu = Y(u), yv = Y(v); f.wall(s, t, yu, top(s), PALE, M.PLASTER, .06, yv, top(t)); q([s, yu, -LIP], [t, yv, -LIP], [t, yv, .06], [s, yu, .06]); const zu = i ? Z(u) : -1.2, zv = i < N - 1 ? Z(v) : -1.2; f.wall(s, t, zu, yu, PALE, M.PLASTER, -LIP, zv, yv); // lip, then the wall of the vault set back behind it
      q([s, top(s), .06], [t, top(t), .06], [t, top(t), -LIP], [s, top(s), -LIP]); q([t, Y0 - .1, -LIP], [s, Y0 - .1, -LIP], [s, top(s), -LIP], [t, top(t), -LIP]); }
    for (const [p, e] of [[0, 0], [c + a, 1]]) { const p1 = e ? f.L : c - a; f.block(p, p1, -1.2, Y0 + .06, -POST - .1, .06, PALE, M.PLASTER, 'u'); }
    railing(f, k); for (const s of [POST - .02, f.L - POST + .02]) { const p = panelPost(f, s, -.16, { w: .4, h: 1.4, base: .26, over: .07, col: PALE.map(v => v * .9), small: true, flutes: true, below: .1 }); ctx.mesh.lathe(p, [[.15, 0], [.15, .05], [.09, .1], [.07, .32], [.085, .35], [.06, .4], [.05, .9], [.035, 1.75], [.05, 1.78], [.03, 1.85]], 8, INK, M.METAL); lantern(ctx.mesh, [p[0], p[1] + 1.92, p[2]]); ctx.light(p[0], p[1] + 2.15, p[2], .5); } });
  // the vault between the two lips
  const inset = F.map(f => { const o = -LIP - .04, p = f.A.at(0, o), q = f.A.at(f.L, o); return new Side(ctx, p, q); }); vault(inset[0], inset[1], { ...set, c: inset[0].L / 2 }, { ...set, c: inset[1].L / 2 }, { foot: -1.2, col: PALE.map(v => v * .8), wall: PALE.map(v => v * .7) });
}
function far(ctx) { const S = lineSides(ctx); farDeck(ctx, S, .22); for (const s of S) { const f = new Side({ ...ctx, mesh: ctx.far }, ...s); if (!f.own(f.L / 2)) continue; for (const [a, b] of [[0, 1], [f.L - 1, f.L]]) f.block(a, b, -1, f.h(f.L / 2), -.6, .04, PALE, M.FAR, 'u'); for (const s of [POST, f.L - POST]) f.block(s - .22, s + .22, f.h(s), f.h(s) + 1.4, -.38, .06, PALE, M.FAR, 'u'); } }
export default { soffit: false, sides: false, rails: false, lamps: false, build, far };
