// Zigfrīda Annas Meierovica bulvāris 18, corner of Kaļķu iela: the 1864 house with McDonald's on the ground floor.
// Bays, storeys and colours were read by eye from open photographs (see data/photo-credits.json); every shape is modelled here.
// McDonald's, McCafé and the golden arches are trademarks of McDonald's Corporation, shown only because they are on the real building.
// `BRANDS=0 npm run cities` builds the same house without them.
import { readFileSync } from 'node:fs';
import { M, hex, mul } from '../../../../tools/geom.mjs'; import { drawn } from '../../../../tools/drawn.mjs'; import { shopfront, plate } from '../../../../tools/fronts.mjs'; import { carve } from '../../../../tools/described.mjs';
const BRANDS = process.env.BRANDS !== '0', S = Object.fromEntries(JSON.parse(readFileSync(new URL('../../../../src/signs.json', import.meta.url))).map(s => [s.id, s.rect]));
const WALL = hex('#c9b1a8'), TRIM = hex('#eee7d8'), SLATE = hex('#83838d'), BLUE = hex('#75838f'), FRAME = [.028, .02, .018], DARK = [.03, .032, .035], IRON = [.02, .021, .023], ROD = [0, .55, 0, 0];
const EAVE = 19.9, PIL = .74;

// ---- solid letters: every letter is made of broad strokes, given as middle lines in units of the capital height
const arc = (cx, cy, rx, ry, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, k) => { const a = (a0 + (a1 - a0) * k / n) * Math.PI / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const bowl = x => arc(x, .355, .2, .27, 0, 360, 24), T = .2; // small letters are .71 tall
const GLYPH = {
  M: [1.0, [[.1, 0], [.1, 1]], [[.14, .97], [.46, .06]], [[.46, .06], [.78, .97]], [[.82, 0], [.82, 1]]],
  c: [.62, arc(.3, .355, .2, .27, 48, 312, 18)], D: [.84, [[.1, 0], [.1, 1]], [[.1, .9], ...arc(.3, .5, .37, .4, 90, -90, 18), [.1, .1]]],
  o: [.65, bowl(.31)], n: [.64, [[.1, 0], [.1, .71]], [[.1, .42], ...arc(.3, .42, .2, .2, 180, 0, 12), [.5, 0]]],
  a: [.66, bowl(.31), [[.52, 0], [.52, .71]]], l: [.27, [[.12, 0], [.12, 1]]], d: [.66, bowl(.31), [[.52, 0], [.52, 1]]],
  "'": [.24, [[.12, .68], [.12, 1]]], s: [.56, [[.46, .55], ...arc(.27, .5, .16, .115, 40, 270, 12), ...arc(.27, .22, .17, .13, 90, -140, 12), [.07, .14]]]
};
const flat = id => { const [x, y, w, h] = S[id]; return [(x + w / 2) / 2048, (y + h / 2) / 2048]; };
/** a band of even or changing width along a line, standing d0..d1 off the wall */
function band(f, pts, w, d0, d1, ink, edge) {
  const uv = Array(4).fill(flat(ink)), W = typeof w === 'function' ? w : () => w, n = pts.length, side = pts.map((p, k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], loop = Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < 1e-4, A = loop && !k ? pts[n - 2] : a, B = loop && k === n - 1 ? pts[1] : b, x = B[0] - A[0], y = B[1] - A[1], l = Math.hypot(x, y) || 1, h = W(k / (n - 1)) / 2; return [[p[0] - y / l * h, p[1] + x / l * h], [p[0] + y / l * h, p[1] - x / l * h]]; });
  for (let k = 0; k + 1 < n; k++) { const [a, b] = side[k], [c, d] = side[k + 1]; f.quad([...b, d1], [...d, d1], [...c, d1], [...a, d1], uv, [1, 1, 1], M.SIGNTEX, ROD); f.quad([...c, d1], [...c, d0], [...a, d0], [...a, d1], null, edge, M.METAL); f.quad([...b, d1], [...b, d0], [...d, d0], [...d, d1], null, edge, M.METAL); }
  for (const [[a, b], s] of [[side[0], 1], [side[n - 1], -1]]) { const [p, q] = s > 0 ? [a, b] : [b, a]; f.quad([...p, d0], [...q, d0], [...q, d1], [...p, d1], null, edge, M.METAL); }
}
function word(f, text, c, v, h, d) { const gap = .035, W = [...text].reduce((s, g) => s + GLYPH[g][0] + gap, -gap) * h; let u = c - W / 2; f.box(u, v + h * .3, u + W, v + h * .34, d - .06, d, DARK, M.METAL); for (const g of text) { const [w, ...lines] = GLYPH[g]; for (const l of lines) band(f, l.map(([x, y]) => { const k = T / 2; return [u + x * h, v + (y === 0 ? 0 : y === 1 ? 1 : Math.min(1 - k, Math.max(k, y))) * h]; }), T * h, d, d + .09, 'mc_white', DARK); u += (w + gap) * h; } }
function arches(f, c, v, h, d0, d1) { const leg = h * .5, arch = x => Array.from({ length: 25 }, (_, k) => { const t = k / 24 * 2 - 1; return [x + Math.sign(t) * Math.pow(Math.abs(t), .62) * leg / 2, v + h * (1 - Math.pow(Math.abs(t), 2.6)) - h * .04]; }), w = t => h * (.085 + .075 * Math.abs(t * 2 - 1)); for (const s of [-1, 1]) band(f, arch(c + s * leg / 2), w, d0, d1, 'mc_gold', hex('#c98a08')); }

// ---- the front: groups of window bays between giant pilasters
function front(f, groups, o = {}) {
  const nb = groups.reduce((a, b) => a + b, 0), pw = o.pil || PIL, bw = (f.L - pw * (groups.length + 1)) / nb, base = { col: WALL, mat: M.PLASTER }, F = { frame: FRAME, dp: .26 }, P = [], G = []; let u = 0;
  for (const n of groups) { P.push(u + pw / 2); u += pw; G.push([u, u + n * bw, n]); u += n * bw; } P.push(u + pw / 2);
  // upper wall behind the pilasters
  for (const c of P) f.wall(c - pw / 2, 5.1, c + pw / 2, EAVE, WALL, M.PLASTER);
  G.forEach(([g0, , n], gi) => { for (let k = 0; k < n; k++) {
    const a = g0 + k * bw, b = a + bw, c = (a + b) / 2, mid = n > 1 ? k === (n - 1) / 2 : 0, w = 1.22, x = .27;
    // first floor: arched windows in a tall cream surround, ornament panel below
    f.bay(a, b, 5.1, 10, base, { ...F, w, sill: 6.12, top: 8.15, rise: w / 2 });
    f.box(c - w / 2 - x - .1, 5.1, c + w / 2 + x + .1, 5.24, 0, .13, TRIM); f.box(c - w / 2 - x - .1, 5.9, c + w / 2 + x + .1, 6.12, 0, .17, TRIM); for (const s of [-1, 1]) f.box(c + s * .7 - .17, 5.24, c + s * .7 + .17, 5.9, 0, .1, TRIM); f.wall(c - .53, 5.24, c + .53, 5.9, BLUE, M.PLASTER, undefined, .03); carve(f, 'scroll', c, 5.57, .98, .5, .03, .09, TRIM, 0);
    for (const s of [-1, 1]) { const q = c + s * (w / 2 + x / 2); f.box(q - x / 2, 6.12, q + x / 2, 7.92, 0, .1, TRIM); f.box(q - x / 2 - .03, 7.92, q + x / 2 + .03, 8.15, 0, .15, TRIM); carve(f, 'acanthus', q, 8.02, .27, .22, .15, .05, TRIM, 0);
      const r = w / 2 + .15, X = c + s * (w / 2 + x), pts = f.arc(c, 8.15, 2 * r, r, 16).filter(p => (p[0] - c) * s >= -1e-6); if (s < 0) pts.forEach((p, i) => i + 1 < pts.length && f.quad([p[0], p[1], .07], [pts[i + 1][0], pts[i + 1][1], .07], [pts[i + 1][0], 9.36, .07], [p[0], 9.36, .07], null, TRIM, M.STONE)); else pts.forEach((p, i) => i + 1 < pts.length && f.quad([p[0], p[1], .07], [pts[i + 1][0], pts[i + 1][1], .07], [pts[i + 1][0], 9.36, .07], [p[0], 9.36, .07], null, TRIM, M.STONE)); f.box(Math.min(X, c + s * r), 8.15, Math.max(X, c + s * r), 9.36, 0, .07, TRIM); carve(f, s < 0 ? 'scroll' : '~scroll', c + s * .62, 9.1, .4, .3, .07, .05, TRIM, 0); }
    f.ring(c, 8.15, w, w / 2, .15, .12, TRIM); carve(f, 'acanthus', c, 8.95, .3, .42, .1, .1, TRIM, 0); f.box(c - w / 2 - x - .02, 9.36, c + w / 2 + x + .02, 9.5, 0, .16, TRIM); f.box(c - w / 2 - x - .1, 9.5, c + w / 2 + x + .1, 9.6, 0, .28, TRIM); f.box(c - w / 2 - x - .1, 9.6, c + w / 2 + x + .1, 9.625, 0, .29, IRON, M.METAL);
    // second floor: straight hoods over a carved label, a crest on the middle bay
    f.bay(a, b, 10, 14.35, base, { ...F, w: 1.16, sill: 10.98, top: 13 }); f.trim(c, 1.16, 10.72, 13, .23, .09, TRIM); f.box(c - .81, 13.23, c + .81, 13.62, 0, .1, TRIM); carve(f, 'scroll', c, 13.42, 1.05, .3, .1, .05, TRIM, 0); f.box(c - .88, 13.62, c + .88, 13.72, 0, .2, TRIM); f.box(c - .96, 13.72, c + .96, 13.82, 0, .31, TRIM); f.box(c - .96, 13.82, c + .96, 13.845, 0, .32, IRON, M.METAL); if (mid) { carve(f, 'fanleaf', c, 14.02, .62, .36, .1, .12, TRIM, 0); for (const s of [-1, 1]) carve(f, 'acanthus', c + s * .82, 13.96, .24, .24, .1, .1, TRIM, 0); }
    // third floor: plain frames, sills on small drops
    f.bay(a, b, 14.35, 17.6, base, { ...F, w: 1.16, sill: 14.98, top: 16.8 }); f.trim(c, 1.16, 14.98, 16.8, .2, .08, TRIM); f.box(c - .92, 14.86, c + .92, 14.98, 0, .23, TRIM); f.box(c - .84, 14.76, c + .84, 14.86, 0, .14, TRIM); for (const s of [-1, 1]) { f.box(c + s * .7 - .09, 14.5, c + s * .7 + .09, 14.76, 0, .1, TRIM); carve(f, 'pendant', c + s * .7, 14.48, .16, .34, .06, .07, TRIM, 0); }
    // attic: a small square window between architrave and cornice
    f.bay(a, b, 17.6, 19.2, base, { ...F, w: .62, sill: 18.18, top: 18.72, dp: .3, bars: 0, kind: 1 }); f.trim(c, .62, 18.18, 18.72, .1, .05, TRIM); } });
  f.wall(0, 19.2, f.L, EAVE, WALL, M.PLASTER);
  // giant order: banded below, fluted with leafy capitals above
  for (const c of P) { const w = pw - .1, a = c - w / 2, b = c + w / 2; f.box(a - .05, 5.1, b + .05, 5.3, 0, .24, TRIM); f.box(a, 5.3, b, 5.9, 0, .18, TRIM); f.box(a - .05, 5.9, b + .05, 6.1, 0, .25, TRIM); const n = 9, h = 3.78 / n; for (let k = 0; k < n; k++) { f.box(a, 6.1 + k * h, b, 6.1 + (k + 1) * h - .045, 0, .16, TRIM); f.wall(a + .02, 6.1 + (k + 1) * h - .045, b - .02, 6.1 + (k + 1) * h, mul(TRIM, .6), M.STONE, undefined, .125); }
    f.box(a - .05, 10.72, b + .05, 10.95, 0, .22, TRIM); f.box(a - .02, 10.95, b + .02, 11.1, 0, .18, TRIM); f.box(a, 11.1, b, 16.75, 0, .11, TRIM); const fl = 5, q = (w - .1) / fl; for (let k = 0; k < fl; k++) f.box(a + .05 + k * q + .018, 11.25, a + .05 + (k + 1) * q - .018, 16.6, .1, .14, TRIM, M.STONE, undefined, 'lrt');
    f.box(a - .03, 16.75, b + .03, 16.84, 0, .17, TRIM); f.box(a, 16.84, b, 17.42, 0, .12, TRIM); carve(f, 'acanthus', c, 17.08, w * .8, .46, .12, .12, TRIM, 0); for (const s of [-1, 1]) { const e = c + s * (w / 2 - .04), R = f.arc(e, 17.3, .2, .1, 10); R.forEach((p, i) => i < 10 && f.quad([e, 17.3, .27], [...R[i + 1], .27], [...p, .27], [...p, .27], null, TRIM, M.STONE)); f.box(e - .1, 17.2, e + .1, 17.32, .1, .26, TRIM); } f.box(a - .1, 17.42, b + .1, 17.52, 0, .25, TRIM); }
  // carved belt between first and second floor, architrave, bracketed main cornice
  f.wall(0, 9.98, f.L, 10.5, BLUE, M.PLASTER, undefined, .13); f.cornice([[0, 9.84], [.17, 9.88], [.19, 9.98], [.13, 9.99]], TRIM); { const n = Math.round(f.L / .56), s = f.L / n; for (let k = 0; k < n; k++) carve(f, k % 2 ? 'acanthus' : 'fanleaf', (k + .5) * s, 10.24, k % 2 ? .42 : .66, .47, .13, .07, TRIM, 0); }
  f.cornice([[.13, 10.49], [.2, 10.53], [.34, 10.62], [.36, 10.7], [0, 10.73]], TRIM); f.cornice([[0, 10.73], [.36, 10.705], [.37, 10.715], [0, 10.75]], IRON, 0, f.L, M.METAL);
  f.cornice([[0, 17.5], [.16, 17.54], [.16, 17.76], [.26, 17.84], [.28, 17.92], [0, 17.94]], TRIM); f.cornice([[0, 19.0], [.1, 19.04], [.1, 19.2], [.16, 19.24], [.16, 19.4], [.62, 19.5], [.66, 19.64], [.78, 19.8], [.78, 19.88], [0, EAVE]], TRIM); f.dentils(19.05, 19.19, .1, .16, .19, .11, TRIM); { const n = Math.round(f.L / .52); for (let k = 0; k < n; k++) f.bracket((k + .5) * f.L / n, 19.2, 19.48, .15, .52, TRIM); }
  // the slate-grey ground floor
  f.cornice([[0, 4.62], [.1, 4.66], [.12, 4.82], [.3, 4.98], [.32, 5.08], [0, 5.12]], SLATE, 0, f.L, M.PLASTER); return { P, G, pw };
}
/** grey ground floor with openings: [left, right, bottom, top, fill]; piers can be grooved */
function base(f, holes, grooved = []) {
  let u = 0; const col = SLATE, slab = (a, b, v0, v1) => f.wall(a, v0, b, v1, col, M.PLASTER, undefined, 0);
  for (const [a, b, v0, v1, fill] of [...holes, [f.L, f.L, 0, 5.1]]) { slab(u, a, 0, 5.1); if (b > a) { slab(a, b, 0, v0); slab(a, b, v1, 5.1); const D = -.28; for (const [x, s] of [[a, 1], [b, -1]]) { const p = [x, v0, s > 0 ? 0 : D], q = [x, v0, s > 0 ? D : 0]; f.quad(p, q, [x, v1, q[2]], [x, v1, p[2]], null, col, M.PLASTER); } f.quad([a, v1, D], [b, v1, D], [b, v1, 0], [a, v1, 0], null, col, M.PLASTER); f.quad([a, v0, 0], [b, v0, 0], [b, v0, D], [a, v0, D], null, col, M.STONE); fill(a, b, v0, v1, D); } u = b; }
  u = 0; for (const [a, b, v0] of [...holes, [f.L, f.L, 0]]) { f.box(u, 0, a, .5, 0, .06, mul(col, .72), M.STONE); if (b > a && v0 > .4) f.box(a, 0, b, .5, 0, .06, mul(col, .72), M.STONE); u = b; }
  for (const [a, b] of grooved) for (let v = .5; v < 4.4; v += .41) f.box(a, v + .02, b, v + .39, 0, .035, col, M.PLASTER);
}
const glass = (f, n, tr) => (a, b, v0, v1, D) => shopfront(f, a, b, v0 - .02, v1, n, tr, FRAME, 2, D + .02);
const door = f => (a, b, v0, v1, D) => { const h = 2.55, m = (a + b) / 2, d = D + .02; f.quad([a, h, d], [b, h, d], [b, v1, d], [a, v1, d], [[0, 0], [1, 0], [1, 1], [0, 1]], [(b - a) / 8, (v1 - h) / 8, .5], M.GLASS, [0, .31, 0, 0]); f.box(a, h - .06, b, h + .06, d, d + .1, FRAME, M.METAL); for (const [x, y] of [[a, m], [m, b]]) { f.quad([x, v0, d], [y, v0, d], [y, h, d], [x, h, d], [[0, 0], [1, 0], [1, 1], [0, 1]], [(y - x) / 8, h / 8, .5], M.GLASS, [0, .72, 0, 0]); for (const e of [x, y - .09]) f.box(e, v0, e + .09, h, d, d + .08, FRAME, M.METAL); f.box(x, v0, y, v0 + .2, d, d + .08, FRAME, M.METAL); } for (const s of [-1, 1]) f.m.tube(f.P(m + s * .16, .85, d + .13), f.P(m + s * .16, 1.75, d + .13), .018, .018, 6, [.6, .6, .6], M.CHROME); f.box(a, v1 - .08, b, v1, d, d + .1, FRAME, M.METAL); };
/** a square sign on a bracket, seen from both ends of the street */
function blade(f, u, v, s, id, D = .25) { const t = .07; f.box(u - t, v, u + t, v + s, D, D + s, FRAME, M.METAL); for (const y of [v + .12, v + s - .12]) f.box(u - .02, y - .02, u + .02, y + .02, 0, D, IRON, M.METAL); const [x, y, w, h] = S[id], q = [[x + 1, y + h - 1], [x + w - 1, y + h - 1], [x + w - 1, y + 1], [x + 1, y + 1]].map(p => p.map(k => k / 2048)); for (const e of [-1, 1]) { const a = e < 0 ? D : D + s, b = e < 0 ? D + s : D, k = u + e * (t + .004); f.quad([k, v, a], [k, v, b], [k, v + s, b], [k, v + s, a], q, drawn(S[id]), M.SIGNTEX, [0, .6, 0, 0]); } }

function boulevard(f) { // left end is the corner
  const { G } = front(f, [1, 3, 1, 3, 1]), [a, b, c, d, e] = G, x = .25;
  base(f, [[a[0] - .1, a[1] + .1, .55, 3.75, glass(f, 2, 2.75)], [b[0] - x, b[1] + x - .1, .55, 3.6, glass(f, 5, 2.5)], [c[0] - .1, c[1] + .9, .02, 3.15, door(f)], [d[0] + 1.6, d[0] + 3, .9, 3.1, glass(f, 1)], [d[0] + 3.9, d[1] - .2, .9, 3.1, glass(f, 3)], [e[0] + .1, e[1] - .1, .02, 3.1, door(f)]], [[.02, a[0] - .12], [a[1] + .12, b[0] - x - .1]]);
  f.pipe(b[0] - x - .05, 0, 17.4, .2); f.pipe(d[1] + PIL / 2, 0, 17.4, .22); plate(f, a[1] + .33, 'n18');
  f.sign(c[0] + .1, 3.5, c[0] + 2.5, 4.05, .02, S.hotel, .7, .12); f.sign(d[0] + 4.3, 3.5, d[0] + 6.3, 4.0, .02, S.ziedi || S.kafejnica, .4);
  if (BRANDS) { word(f, "McDonald's", (b[0] + b[1]) / 2 - .4, 3.82, .62, .08); f.sign(a[0] + .15, 3.9, a[1] - .15, 4.5, .02, S.mc_cafe, .7, .05); blade(f, a[1] + .52, 2.95, .95, 'mc_cafeb'); f.decal(a[0] + .1, .98, a[0] + 1.15, 2.3, -.17, S.mc_poster, .5); }
}
function kalku(f) { // right end is the corner
  const { G } = front(f, [1, 5, 1]), [a, b, c] = G;
  base(f, [[a[0], a[1], .55, 3.6, glass(f, 2, 2.6)], [b[0], b[0] + 3.3, .55, 3.6, glass(f, 3, 2.5)], [b[0] + 3.9, b[0] + 6.1, .02, 3.6, door(f)], [b[0] + 6.7, b[1] + .1, .55, 3.6, glass(f, 5, 2.5)], [c[0] - .1, c[1] + .1, .55, 3.75, glass(f, 2, 2.75)]], [[c[1] + .12, f.L - .02], [b[1] + .14, c[0] - .12]]);
  f.pipe(b[1] + .3, 0, 17.4, .2);
  if (BRANDS) { word(f, "McDonald's", b[0] + 9, 3.82, .62, .08); blade(f, b[1] + .42, 2.85, 1.05, 'mc_arches'); f.decal(c[0], .98, c[0] + 1.05, 2.3, -.17, S.mc_poster, .5); f.sign(b[0] + .3, 3.85, b[0] + 2.7, 4.45, .02, S.mc_cafe, .7, .05); }
}
function corner(f) { // one bay wide: entrance, and a balcony that carries the arches
  const { G } = front(f, [1], { pil: .62 }), [a, b] = G[0], u0 = a - .25, u1 = b + .25; base(f, [[a - .1, b + .1, .02, 3.7, door(f)]], [[.02, a - .12], [b + .12, f.L - .02]]);
  f.box(u0 - .1, 4.98, u1 + .1, 5.2, 0, 1.15, TRIM); f.box(u0, 4.86, u1, 4.98, 0, 1.02, TRIM); for (const u of [u0 + .2, u1 - .2]) f.bracket(u, 4.1, 4.86, .22, .95, TRIM);
  const H = 6.1, D = 1.08; for (const y of [5.28, H - .12]) { f.box(u0, y, u1, y + .035, D - .035, D, IRON, M.METAL); for (const u of [u0, u1 - .035]) f.box(u, y, u + .035, y + .035, 0, D, IRON, M.METAL); } f.box(u0 - .02, H - .03, u1 + .02, H + .02, D - .06, D + .02, IRON, M.METAL); for (let u = u0; u <= u1 + .001; u += (u1 - u0) / 18) f.box(u - .009, 5.2, u + .009, H, D - .027, D - .009, IRON, M.METAL); for (const u of [u0, u1]) for (let d = .1; d < D; d += .13) f.box(u - .009, 5.2, u + .009, H, d, d + .018, IRON, M.METAL);
  if (BRANDS) arches(f, f.L / 2, 5.3, 1.75, D + .06, D + .24);
}
/** Painted mouldings have no stone joints. */
const painted = fn => f => { const v = f.m.v, n0 = v.length; fn(f); for (let i = n0 + 11; i < v.length; i += 14) if (v[i] === M.STONE) v[i] = M.PLASTER; };
export default {
  id: 93867577, replaces: 'fronts', ownSigns: true, eave: EAVE,
  fronts: [[[-114.6, 116.6], [-132, 95.7], painted(boulevard)], [[-114.8, 119.8], [-114.6, 116.6], painted(corner)], [[-128.2, 135.8], [-114.8, 119.8], painted(kalku)]]
};
