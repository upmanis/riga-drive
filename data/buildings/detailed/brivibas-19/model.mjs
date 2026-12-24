// Brīvības bulvāris 19, modelled from photographs (see data/photo-credits.json).
import { readFileSync } from 'node:fs';
import { M, hex } from '../../../../tools/geom.mjs'; import { accents, spread } from '../../../../tools/fronts.mjs';
const S = Object.fromEntries(JSON.parse(readFileSync(new URL('../../../../src/signs.json', import.meta.url))).map(s => [s.id, s.rect]));
const DARK = [.03, .032, .035];

function nr19(f, pat, o = {}) { // red brick between stone dressings, arcade below, metal mansard with round dormers
  const W = hex('#a15b45'), T = hex('#c5b195'), G = hex('#8a7b6c'), FR = hex('#2b2320'), Z = hex('#7c868b'), A = accents(pat), B = spread(f.L, A.map(() => 1)), names = o.names || [];
  B.forEach(([a, b], i) => { const c = (a + b) / 2, bw = b - a, ac = A[i], w = 1.12, br = ac ? { col: T, mat: M.RUST, e: [0, 1, 0, 0] } : { col: W, mat: M.BRICK };
    f.bay(a, b, 0, 4.7, { col: T, mat: M.RUST, e: [0, 1, 0, 0] }, { w: bw - .8, sill: .45, top: 2.75, rise: (bw - .8) / 2 * .9, frame: DARK, dp: .35, bars: 2, transom: 2.75, kind: 2 }); f.ring(c, 2.75, bw - .8, (bw - .8) / 2 * .9, .22, .11, T); f.box(c - .15, 3.72, c + .15, 4.25, 0, .22, T);
    f.bay(a, b, 4.95, 8.5, { col: G, mat: M.RUST, e: [0, 1, 0, 0] }, { w, sill: 5.6, top: 7.7, frame: FR, dp: .28 }); f.trim(c, w, 5.6, 7.7, .16, .08, T); f.sill(c, w + .1, 5.58, T);
    f.bay(a, b, 8.85, 12.95, br, { w, sill: 9.6, top: 11.35, rise: w / 2, frame: FR, dp: .3, reveal: T }); f.ring(c, 11.35, w, w / 2, .18, .1, T); for (const s of [-1, 1]) f.pilaster(c + s * (w / 2 + .17), .26, 9.6, 11.6, .13, T); f.sill(c, w + .6, 9.58, T, .24);
    if (ac) { f.pediment(c, 2.1, 12.25, .5, .36, T); f.balustrade(c - 1.3, c + 1.3, 8.95, 0, .95, T); } else { f.ring(c, 12.0, 1.5, .55, .14, .34, T); }
    f.bay(a, b, 12.95, 16.4, br, { w: 1.08, sill: 13.7, top: 15.6, frame: FR, dp: .28, reveal: T }); f.trim(c, 1.08, 13.7, 15.6, .17, .1, T); f.sill(c, 1.35, 13.67, T, .22); if (ac) for (const s of [-1, 1]) f.pilaster(c + s * 1.1, .32, 13.1, 16.2, .16, T);
    f.bay(a, b, 16.95, 19.4, br, { w: .95, sill: 17.35, top: 18.4, rise: .47, frame: FR, dp: .24, reveal: T }); f.ring(c, 18.4, .95, .47, .13, .08, T); for (const s of [-1, 1]) f.box(c + s * .95 - .14, 17.05, c + s * .95 + .14, 19.3, 0, .1, T);
    // dormer with a rounded zinc hood
    const y = 20.1, dw = 1.25; f.seed = (f.seed + .21) % 1; f.quad([c - dw / 2, y, -.35], [c + dw / 2, y, -.35], [c + dw / 2, y + 1.7, -.35], [c - dw / 2, y + 1.7, -.35], [[0, 0], [1, 0], [1, 1], [0, 1]], [dw / 8, 1.7 / 8, 0], M.GLASS, [0, f.seed, 0, 0]); f.ring(c, y + 1.08, dw - .12, .58, .2, -.28, Z, M.ROOF_METAL, undefined, -2.6); f.box(c - dw / 2 - .14, y - .1, c - dw / 2 + .06, y + 1.08, -2.4, -.28, Z, M.ROOF_METAL); f.box(c + dw / 2 - .06, y - .1, c + dw / 2 + .14, y + 1.08, -2.4, -.28, Z, M.ROOF_METAL); f.box(c - .035, y, c + .035, y + 1.6, -.35, -.29, FR, M.WOOD); });
  f.cornice([[.04, 4.65], [.16, 4.75], [.18, 4.92], [0, 4.96]], T); f.cornice([[.05, 8.4], [.14, 8.55], [.3, 8.7], [.32, 8.86], [0, 8.9]], T); f.cornice([[.05, 16.3], [.14, 16.45], [.5, 16.72], [.55, 16.9], [0, 16.96]], T); f.dentils(16.38, 16.62, .06, .34, .42, .2, T); f.cornice([[.05, 19.3], [.15, 19.45], [.45, 19.7], [.5, 20], [0, 20.05]], T);
  f.quad([0, 20.05, -.1], [f.L, 20.05, -.1], [f.L, 22.7, -1.9], [0, 22.7, -1.9], [[0, 0], [f.L, 0], [f.L, 3.2], [0, 3.2]], Z, M.ROOF_METAL); for (const [u, s] of [[0, 1], [f.L, 0]]) { const p = [u, 20.05, -.1], q = [u, 20.05, -1.9], r = [u, 22.7, -1.9]; s ? f.quad(q, p, r, r, null, Z, M.ROOF_METAL) : f.quad(p, q, r, r, null, Z, M.ROOF_METAL); }
  names.forEach(([i, id]) => { const [a, b] = B[i], c = (a + b) / 2, w = Math.min(2.3, b - a - .6), h = w * S[id][3] / S[id][2]; f.decal(c - w / 2, 1.2, c + w / 2, 1.2 + h, -.27, S[id], .8); }); if (o.num) f.pipe(f.L - .12, 0, 19.4);
}

export default {
  id: 103112026, replaces: 'fronts', eave: 20, wall: hex('#a15b45'),
  fronts: [[[28.1, -66.4], [54.1, -97.1], f => nr19(f, 'AAnnnnAnnnnAA', { num: 'n19', names: [[2, 'kafejnica'], [6, 'ziedi'], [9, 'suveniri']] })], [[11.3, -77.5], [24.8, -65.7], f => nr19(f, 'AnnnnA')], [[24.8, -65.7], [28.1, -66.4], f => nr19(f, 'A')]]
};
