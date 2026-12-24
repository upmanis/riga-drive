// Brīvības bulvāris 30, modelled from photographs (see data/photo-credits.json).
import { readFileSync } from 'node:fs';
import { M, hex } from '../../../../tools/geom.mjs'; import { shopfront, spread } from '../../../../tools/fronts.mjs';
const S = Object.fromEntries(JSON.parse(readFileSync(new URL('../../../../src/signs.json', import.meta.url))).map(s => [s.id, s.rect]));
const CHAR = hex('#37383a'), DARK = [.03, .032, .035], IRON = [.03, .03, .032];

function nr30(f) { // white rusticated blockwork, shell reliefs in the window arches, charcoal shop floor
  const W = hex('#cfcac0'), T = hex('#d8d1c2'), FR = hex('#3a3430'), B = spread(f.L, [4, 2, 2, 2, 2, 2, 2, 2, 3.3]);
  f.wall(0, 0, B[0][0] + .45, 5, CHAR, M.PLASTER); const [g0, g1] = [.75, 3.55]; f.bay(.45, 3.85, 0, 5, { col: CHAR, mat: M.PLASTER }, { w: g1 - g0, sill: .02, top: 4.0, dp: 1.1, frame: DARK, kind: 3, bars: 2 });
  for (let k = 0; k < 13; k++) f.box(g0, .15 + k * .29, g1, .175 + k * .29, -.5, -.47, IRON, M.METAL); for (let k = 0; k < 15; k++) f.box(g0 + k * .2, .02, g0 + k * .2 + .025, 4, -.53, -.5, IRON, M.METAL); // carriage gate
  f.wall(3.85, 0, f.L, 5, CHAR, M.PLASTER); const shops = [[4.2, 10.6, 'street', 3], [10.8, 14.1, 'marika', 2], [14.5, 20.6, 'mamo', 4]];
  for (const [a, b, id, n] of shops) { shopfront(f, a, b, 0, 3.35, n, 2.75, DARK, 2, .03); f.sign(a - .05, 3.62, b + .05, 3.62 + (b - a + .1) * S[id][3] / S[id][2], .02, S[id], .9, .14); }
  f.decal(4.4, .5, 6.1, 1.25, .045, S.stripe, .2); f.box(4.2, 3.2, 10.6, 3.32, .03, .5, DARK, M.METAL); 
  f.cornice([[.04, 5], [.1, 5.1], [.1, 5.42], [.3, 5.55], [.34, 5.72], [0, 5.78]], T); f.box(0, 5.78, f.L, 6.05, 0, .06, T);
  B.forEach(([a, b], i) => { const wide = i === 0 || i === 8, w = wide ? 1.75 : 1.02, c = (a + b) / 2, base = { col: W, mat: M.RUST, e: [0, 0, 0, 0] }, r = w / 2;
    f.bay(a, b, 6.05, 10, base, { w, sill: 6.3, top: 8.15, frame: FR, dp: .3, reveal: T }); f.shell(c, 8.25, w, r * .92, .0, T); f.ring(c, 8.25, w, r * .92, .36, .07, W, M.RUST, [0, 1, 0, 0]); f.box(c - w / 2 - .06, 8.12, c + w / 2 + .06, 8.27, 0, .1, T);
    f.bay(a, b, 10.55, 13.65, base, { w, sill: 10.75, top: 11.95, frame: FR, dp: .3, reveal: T }); f.shell(c, 12.05, w, r * .85, .0, T); f.ring(c, 12.05, w, r * .85, .34, .07, W, M.RUST, [0, 1, 0, 0]); f.box(c - w / 2 - .06, 11.93, c + w / 2 + .06, 12.07, 0, .1, T);
    f.bay(a, b, 13.95, 14.95, { col: W, mat: M.PLASTER }, { w: w * .95, sill: 14.15, top: 14.75, frame: FR, dp: .2, bars: 2 }); });
  f.cornice([[.05, 9.95], [.1, 10.1], [.1, 10.3], [.3, 10.42], [.32, 10.55], [0, 10.6]], T); f.cornice([[.04, 13.6], [.16, 13.72], [.18, 13.88], [0, 13.95]], T); f.cornice([[.05, 14.9], [.14, 15.05], [.5, 15.3], [.56, 15.5], [0, 15.56]], T); f.dentils(14.98, 15.16, .05, .3, .5, .22, T);
  const c = (B[0][0] + B[0][1]) / 2; f.box(c - 1.75, 5.85, c + 1.75, 6.05, 0, 1.25, T); f.box(c - 1.65, 6.05, c + 1.65, 6.95, 1.05, 1.2, W); f.box(c - 1.75, 6.95, c + 1.75, 7.07, .98, 1.27, T); for (const s of [-1, 1]) { f.box(c + s * 1.6 - .15, 6.05, c + s * 1.6 + .15, 7.15, 1, 1.27, T); f.box(c + s * 1.62 - .07, 6.05, c + s * 1.62 + .07, 6.95, 0, 1.05, W); f.bracket(c + s * 1.35, 4.75, 5.85, .3, 1.05, T); }
  f.pipe(.12, 0, 15); f.pipe(f.L - .1, 0, 15);
}

export default {
  id: 157400574, replaces: 'fronts', eave: 15.5, wall: hex('#cfcac0'),
  fronts: [[[89.3, -65], [75.4, -48.9], nr30]]
};
