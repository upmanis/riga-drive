// Brīvības bulvāris 21, modelled from photographs (see data/photo-credits.json).
import { readFileSync } from 'node:fs';
import { M, hex, mul } from '../../../../tools/geom.mjs'; import { accents, shopfront, spread } from '../../../../tools/fronts.mjs';
const S = Object.fromEntries(JSON.parse(readFileSync(new URL('../../../../src/signs.json', import.meta.url))).map(s => [s.id, s.rect]));
const DARK = [.03, .032, .035];

function nr21(f, pat, o = {}) { // khaki stucco, aedicules with balconies, scroll-bracketed attic
  const W = hex('#b9a67c'), T = hex('#cfc09b'), G = hex('#8f8b7c'), FR = hex('#2c2622'), A = accents(pat), B = spread(f.L, A.map(() => 1)), names = o.names || [];
  B.forEach(([a, b], i) => { const c = (a + b) / 2, bw = b - a, ac = A[i], w = 1.18, pl = { col: W, mat: M.RUST, e: [0, 1, 0, 0] }; const far = i < B.length * (o.arches ?? .55);
    if (far) { f.bay(a, b, 0, 4.7, { col: T, mat: M.STONE }, { w: bw - .75, sill: .5, top: 2.85, rise: (bw - .75) / 2 * .85, frame: DARK, dp: .3, bars: 2, transom: 2.85, kind: 2 }); f.ring(c, 2.85, bw - .75, (bw - .75) / 2 * .85, .2, .1, mul(T, 1.05)); } else { f.wall(a, 0, b, 4.7, G, M.PLASTER); shopfront(f, a + .22, b - .22, 0, 3.3, 2, 2.7, DARK, 2, .03); }
    f.bay(a, b, 4.95, 8.75, { col: G, mat: M.PLASTER }, { w, sill: 5.75, top: 7.95, frame: FR, dp: .28, reveal: T }); f.trim(c, w, 5.75, 7.95, .2, .1, T); f.pilaster(a + .18, .34, 5.05, 8.55, .12, T); if (i === B.length - 1) f.pilaster(b - .18, .34, 5.05, 8.55, .12, T); f.sill(c, w + .2, 5.72, T);
    f.bay(a, b, 9.05, 13.2, pl, { w, sill: 9.95, top: 11.5, rise: w / 2, frame: FR, dp: .3, reveal: T }); f.ring(c, 11.5, w, w / 2, .15, .09, T); f.box(c - w / 2 - .15, 9.95, c - w / 2, 11.5, 0, .09, T); f.box(c + w / 2, 9.95, c + w / 2 + .15, 11.5, 0, .09, T); f.balusters(c - .62, c + .62, 9.15, 9.8, .1, T); f.box(c - .78, 9.8, c + .78, 9.94, 0, .2, T);
    if (ac) { for (const s of [-1, 1]) f.pilaster(c + s * 1.02, .3, 9.15, 12.35, .22, T); f.box(c - 1.3, 12.35, c + 1.3, 12.62, 0, .34, T); f.pediment(c, 2.75, 12.62, .62, .46, T); f.balustrade(c - 1.45, c + 1.45, 9.1, 0, 1.05, T); } else { for (const s of [-1, 1]) f.bracket(c + s * .74, 11.9, 12.42, .14, .22, T); f.pediment(c, 1.95, 12.42, .42, .32, T); }
    f.bay(a, b, 13.2, 16.9, pl, { w: 1.12, sill: 14.05, top: 15.85, frame: FR, dp: .28, reveal: T }); f.trim(c, 1.12, 14.05, 15.85, .19, .1, T, .08); f.box(c - .16, 15.85, c + .16, 16.3, 0, .2, T); f.sill(c, 1.4, 14.02, T, .22); f.box(c - .7, 13.72, c + .7, 13.9, 0, .1, T);
    f.bay(a, b, 17.45, 19.35, { col: T, mat: M.STONE }, { w: .92, sill: 17.75, top: 18.95, frame: FR, dp: .24, bars: 'cross' }); for (const s of [-1, 1]) f.bracket(c + s * .74, 17.55, 19.2, .2, .42, T); f.box(a + .06, 17.85, a + .5, 18.85, 0, .06, mul(W, .95)); f.box(b - .5, 17.85, b - .06, 18.85, 0, .06, mul(W, .95)); });
  f.cornice([[.04, 4.65], [.16, 4.75], [.18, 4.92], [0, 4.96]], T); f.cornice([[.05, 8.55], [.14, 8.7], [.28, 8.85], [.3, 9.02], [0, 9.06]], T); f.cornice([[.05, 16.8], [.12, 16.95], [.4, 17.2], [.44, 17.38], [0, 17.45]], T); f.dentils(16.88, 17.1, .06, .28, .34, .17, T); f.cornice([[.05, 19.25], [.14, 19.4], [.7, 19.75], [.78, 20.05], [0, 20.1]], T); f.dentils(19.32, 19.6, .1, .45, .55, .2, T);
  for (let u = .4; u < f.L; u += .75) f.shell(u, 20.12, .5, .42, .62, hex('#8d8f8c')); // antefixes along the gutter
  names.forEach(([i, id]) => { const [a, b] = B[i], c = (a + b) / 2, w = Math.min(2.7, b - a - .2), h = w * S[id][3] / S[id][2]; f.sign(c - w / 2, 3.72, c + w / 2, 3.72 + h, .02, S[id], .8, .12); }); if (o.num) f.pipe(.1, 0, 19.3); f.pipe(f.L * .54, 5, 19.3);
}

export default {
  id: 1462665, replaces: 'fronts', eave: 20, wall: hex('#b9a67c'),
  fronts: [[[54.1, -97.1], [80, -127.3], f => nr21(f, 'AnnnnAnnnnnnA', { arches: .6, num: 'n21', names: [[9, 'gramatas'], [10, 'apavi'], [12, 'optika']] })], [[80, -127.3], [80, -131.1], f => nr21(f, 'A', { arches: 0 })], [[80, -131.1], [58, -149.7], f => nr21(f, 'nnnnAnnnA', { arches: 0, names: [[1, 'audumi']] })]]
};
