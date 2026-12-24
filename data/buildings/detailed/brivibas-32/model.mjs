// Brīvības bulvāris 32, modelled from photographs (see data/photo-credits.json).
import { readFileSync } from 'node:fs';
import { Face } from '../../../../tools/face.mjs'; import { M, hex, mul } from '../../../../tools/geom.mjs'; import { shopfront, spread } from '../../../../tools/fronts.mjs';
const S = Object.fromEntries(JSON.parse(readFileSync(new URL('../../../../src/signs.json', import.meta.url))).map(s => [s.id, s.rect]));
const DARK = [.03, .032, .035], OCHRE = hex('#a8813f');

function nr32(f, pattern, o = {}) { // near-black stucco, ochre joinery, modern glazed ground floor under a studded steel canopy
  const W = hex('#4a4746'), T = hex('#5b5755'), eave = 18.6, E = o.end ?? 0; const g = pattern.map(p => p.length * 2.5), G = spread(f.L, g);
  const steel = hex('#48515c'); f.wall(0, 0, f.L, 5.5, DARK, M.METAL, undefined, 0);
  G.forEach(([a, b], i) => { const w = b - a, n = Math.max(2, Math.round(w / 2.4)); if (i === o.door) { shopfront(f, a, a + w * .3, 0, 4.45, 1, 3.2); shopfront(f, a + w * .72, b, 0, 4.45, 1, 3.2); f.box(a + w * .3, 3.1, a + w * .72, 4.45, -.02, .05, DARK, M.METAL); f.box(a + w * .3, 0, a + w * .33, 3.1, 0, .1, DARK, M.METAL); f.quad([a + w * .33, .1, .02], [a + w * .72, .1, .02], [a + w * .72, 3.1, .02], [a + w * .33, 3.1, .02], [[0, 0], [1, 0], [1, 1], [0, 1]], [w * .39 / 8, 3 / 8, .5], M.GLASS, [0, .4, 0, 0]); f.box(a + w * .52, .1, a + w * .535, 3.1, .02, .08, DARK, M.METAL); } else shopfront(f, a, b, 0, 4.45, n, 3.2); });
  f.box(-.75 * E, 4.5, f.L + .75 * E, 5.35, 0, 1.15, steel, M.METAL); f.box(-.7 * E, 4.36, f.L + .7 * E, 4.5, 0, 1.0, mul(steel, .5), M.METAL); // canopy with its scattered white studs
  let r = 11; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; for (let u = .1; u < f.L; u += .16) if (rnd() < .5) { const v = 4.72 + rnd() * .46, q = .045; f.quad([u, v - q, 1.156], [u + q, v, 1.156], [u, v + q, 1.156], [u - q, v, 1.156], null, [1, .97, .9], M.LAMP); }
  let done = 0; const bayW = f.L / pattern.join('').length;
  pattern.forEach((p, i) => { const pr = p.length === 3 ? .32 : 0, u0 = done * bayW, u1 = (done + p.length) * bayW; const h = new Face(f.m, f.P(u0, 0, pr).filter((_, k) => k !== 1), f.P(u1, 0, pr).filter((_, k) => k !== 1), f.y); h.seed = (i * .31 + .17) % 1;
    if (pr) for (const [u, s] of [[u0, 1], [u1, 0]]) { const A = [u, 5.35, s ? 0 : pr], B = [u, 5.35, s ? pr : 0]; f.quad(A, B, [u, eave, B[2]], [u, eave, A[2]], [[0, 5.35], [pr, 5.35], [pr, eave], [0, eave]], W, M.PLASTER); }
    for (let k = 0; k < p.length; k++) { const a = k * bayW, b = a + bayW, c = (a + b) / 2, w = 1.15, base = { col: W, mat: M.PLASTER }, F = { frame: OCHRE, dp: .3 };
      h.bay(a, b, 5.35, 9.75, base, { ...F, w, sill: 6.15, top: 8.15, rise: .575 }); h.ring(c, 8.15, w, .575, .16, .08, T); h.box(c - .12, 8.68, c + .12, 9.02, 0, .16, T); h.sill(c, w, 6.12, T);
      h.bay(a, b, 9.75, 13.55, base, { ...F, w, sill: 10.65, top: 12.55 }); h.trim(c, w, 10.65, 12.55, .15, .09, T); h.box(c - .95, 12.86, c + .95, 13.02, 0, .34, T); h.box(c - .85, 12.7, c + .85, 12.86, 0, .18, T); h.sill(c, w + .3, 10.62, T, .24);
      h.bay(a, b, 13.55, 17.1, base, { ...F, w: 1.1, sill: 14.35, top: 15.95 }); h.trim(c, 1.1, 14.35, 15.95, .16, .08, T); h.sill(c, 1.3, 14.32, T); }
    for (let k = 0; k <= p.length; k++) { const u = Math.min(h.L - .24, Math.max(.24, k * bayW)); h.pilaster(u, .42, 5.6, 9.15, .13, T); if (p.length === 3) h.pilaster(u, .36, 9.95, 13.3, .08, T); }
    h.cornice([[.05, 9.2], [.12, 9.45], [.12, 9.6], [.34, 9.75], [.36, 9.88], [0, 9.92]], T); h.cornice([[.04, 13.35], [.22, 13.5], [.24, 13.62], [0, 13.66]], T); h.cornice([[.05, 17.05], [.16, 17.25], [.16, 17.55], [.95, 17.95], [1.0, 18.25], [1.08, 18.55], [0, 18.6]], T);
    const nb = p.length * 2; for (let k = 0; k < nb; k++) h.bracket((k + .5) * h.L / nb, 16.65, 17.72, .16, .75, T); done += p.length; });
}

export default {
  id: 157400575, replaces: 'fronts', eave: 18.6, wall: hex('#4a4746'),
  fronts: [[[111.7, -92.2], [89, -65.7], f => { nr32(f, ['aaa', 'a', 'a', 'aaa', 'a', 'a', 'aaa', 'a'], { door: 6 }); f.decal(f.L - 9.6, .9, f.L - 6.6, 2.1, .13, S.donor, .5); f.decal(3, .9, 4.4, 2.3, .13, S.svaigs, .4); }], [[116, -90.4], [111.7, -92.2], f => { nr32(f, ['aa'], { end: 1 }); f.sign(f.L / 2 - 1.6, 5.42, f.L / 2 + 1.6, 5.42 + 3.2 * S.sakta[3] / S.sakta[2], 1.0, S.sakta, 1, .12, [.1, .11, .13]); }], [[138.5, -54.3], [116, -90.4], f => nr32(f, ['a', 'aaa', 'a', 'a', 'aaa', 'a', 'a', 'aaa', 'a', 'aa'], { door: 4 })]]
};
