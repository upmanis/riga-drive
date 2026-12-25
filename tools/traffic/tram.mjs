// The low-floor tram of Riga, Skoda 15T: three bodies on four bogies, 31.5 m long and 2.48 m wide. It drives one way only: all doors are on its right.
// Same axes as the cars: metres, +z forwards, +x its left, y up from the road. Each body stands on two pivots, 4.25 m before and behind its origin; src/trams.ts puts the pivots on the track.
// Each tram is wrapped in one advertisement: the film is PAINT that takes the tram's colour, `own` paint keeps white and blue. The pictures are `tram_ad…` and the displays `tram_rt…` in src/signs.json.
// Draw it with: node tools/traffic/preview.mjs tram out.png
import { readFileSync } from 'node:fs'; import { M, MAT, Mesh, Soup, box, hex, mix, mir, tube, wheelFrom } from './kit.mjs'; import { drawn } from '../drawn.mjs';
const LIST = JSON.parse(readFileSync(new URL('../../src/signs.json', import.meta.url))), rects = p => LIST.filter(s => s.id.startsWith(p));
/** metres from a body's origin to its pivots; from the outer pivot to the end of the tram; half a joint */ export const PIVOT = 4.25, OVER = 3, GAP = .3;
export const SPEC = { id: 'tram', name: 'Tram', length: 4 * PIVOT + 2 * PIVOT + 2 * OVER, width: 2.48, height: 3.62, front: PIVOT + OVER, rear: PIVOT, axle: .95, track: 1.55, wheelR: .3, mass: 14000 };
const own = c => { const [m, col] = MAT.paint(hex(c)); return [m, col, [0, 1]]; }; // [.., 1]: not covered by the film, see vs() in scene.wgsl
/** [.., .25]: as bright as the picture on it */ const FILM = [...MAT.paint(hex('#ffffff')).slice(0, 2), [0, .25]], WHITE = own('#f4f6f8'), BLUE = own('#1c48b0'), ROOF = own('#d5d9dc'), BLACK = [M.CHROME, [.016, .017, .019], [0, 0]], GLASS = MAT.glass, /** windows with the light of the cabin behind them, at night */ LIT = [M.TLAMP, [.085, .078, .064], [0, .7]], DARK = MAT.dark, GREY = MAT.grey, STEEL = [M.METAL, [.3, .3, .31], [0, 0]];
/** half width at height y */
const PROFILE = [[.2, 1.17], [.3, 1.2], [.62, 1.235], [1.12, 1.24], [2.7, 1.185], [3.0, 1.12], [3.18, 1.02], [3.32, .84], [3.4, .5], [3.42, 0]];
const wide = y => { if (y <= PROFILE[0][0]) return PROFILE[0][1]; const i = PROFILE.findIndex(p => p[0] >= y); if (i < 0) return 0; const [a, p] = PROFILE[i - 1], [b, q] = PROFILE[i]; return mix(p, q, (y - a) / (b - a)); };
/** where along the end of the tram a height reaches: the windscreen leans back, the bumper stands out */
const END = [[.2, .82], [.32, .95], [.6, 1], [1.02, .985], [1.2, .955], [2.0, .76], [2.72, .53], [3.0, .4], [3.18, .28], [3.32, .15], [3.4, .05], [3.42, 0]], TAIL = END.map(([y, k]) => [y, mix(k, k > .3 ? 1 : k, .45)]);
const reach = (T, y) => { const i = Math.max(1, T.findIndex(p => p[0] >= y)); const [a, p] = T[i - 1], [b, q] = T[i]; return mix(p, q, (y - a) / (b - a)); };
/** columns of each body's right and left side, [from, to, what], from the front; the rounded ends come on top */
const SIDES = {
  a: { z: [5.3, -PIVOT + GAP], right: [[5.2, 4.3, 'door1'], [4.1, 3.2, 'win'], [3.05, 1.75, 'door'], [1.55, -2.0, 'ad'], [-2.2, -3.5, 'door']], left: [[5.1, 3.9, 'win'], [3.8, 2.6, 'win'], [2.35, -2.25, 'ad'], [-2.5, -3.7, 'win']] },
  b: { z: [PIVOT - GAP, -PIVOT + GAP], right: [[3.5, 2.2, 'door'], [1.9, -1.65, 'ad'], [-1.95, -3.25, 'door']], left: [[3.8, 2.6, 'win'], [2.3, -2.3, 'ad'], [-2.6, -3.8, 'win']] },
  c: { z: [PIVOT - GAP, -5.3], right: [[3.5, 2.2, 'door'], [2.0, -1.55, 'ad'], [-1.75, -3.05, 'door'], [-3.2, -4.1, 'win'], [-4.2, -5.2, 'win']], left: [[3.7, 2.5, 'win'], [2.25, -2.35, 'ad'], [-2.6, -3.8, 'win'], [-3.9, -5.1, 'win']] },
};
/** one side, 1 left or -1 right */
function side(d, [z1, z0], cols, s) {
  const at = (z, y, o = 0) => [s * (wide(y) + o), y, z], q = (za, zb, ya, yb, mat, o = 0) => { const f = [at(za, ya, o), at(zb, ya, o), at(zb, yb, o), at(za, yb, o)]; d.quad(...(s > 0 ? f : f.reverse()), mat); }; // za in front of zb
  const row = (ys, mat, a = z1, b = z0) => { for (let i = 0; i + 1 < ys.length; i++) q(a, b, ys[i], ys[i + 1], mat); };
  row([.2, .3, .56], BLUE); q(z1, z0, .56, .62, WHITE); row([3.0, 3.18, 3.32, 3.4, 3.42], ROOF); let z = z1;
  const wall = (a, b) => { if (a - b < .01) return; q(a, b, .62, 1.12, FILM); q(a, b, 1.12, 2.7, BLACK); q(a, b, 2.7, 3.0, FILM); };
  for (const [a, b, what] of cols) { wall(z, a); z = b; if (what === 'ad') { row([.62, 1.12, 2.7, 3.0], FILM, a, b); continue; } if (what === 'win') { wall(a, b); q(a - .03, b + .03, 1.2, 2.62, LIT, .006); q(a - .03, b + .03, 2.22, 2.24, BLACK, .01); continue; }
    q(a, b, .62, 1.12, BLACK); q(a, b, 1.12, 2.7, BLACK); q(a, b, 2.7, 3.0, FILM); const n = what === 'door' ? 2 : 1; for (let k = 0; k < n; k++) { const A = mix(a, b, k / n) - .05, B = mix(a, b, (k + 1) / n) + .05; q(A, B, .5, .62, LIT, .008); q(A, B, .62, 1.12, LIT, .008); q(A, B, 1.12, 2.6, LIT, .008); const h = k ? A - .05 : B + .05; q(h + .015, h - .015, .95, 1.75, STEEL, .02); } q(a, b, .36, .4, STEEL, .012); }
  wall(z, z0);
}
/** the rounded front (dir 1) or rear (-1), from z0 outwards */
function end(d, z0, dir, T) {
  const L = OVER + PIVOT - 5.3, N = 12, P = (y, t, o = 0) => { const c = Math.cos(t), s = Math.sin(t), x = Math.sign(c) * Math.abs(c) ** .42 * (wide(y) + o), z = L * reach(T, y) * s ** .8 + o * s; return [x * dir, y, z0 + dir * z]; };
  const patch = (y0, y1, t0, t1, mat, o = 0, n = N) => { for (let k = 0; k < n; k++) { const a = mix(t0, t1, k / n), b = mix(t0, t1, (k + 1) / n); d.quad(P(y0, a, o), P(y1, a, o), P(y1, b, o), P(y0, b, o), mat); } };
  const all = (ys, mat) => { for (let i = 0; i + 1 < ys.length; i++) patch(ys[i], ys[i + 1], 0, Math.PI, mat, 0, 2 * N); }, H = Math.PI / 2;
  all([.2, .32, .5], BLUE); all([.5, .6, .8, 1.02], WHITE); all([1.02, 1.2, 1.6, 2.0, 2.4, 2.72, 3.0], BLACK); all([3.0, 3.18, 3.32, 3.4, 3.42], ROOF);
  for (const [a, b] of [[1.3, 1.65], [1.65, 2.0], [2.0, 2.36], [2.36, 2.66]]) patch(a, b, .32, Math.PI - .32, GLASS, .008, 2 * N); for (const s of [0, 1]) for (const [a, b] of [[1.3, 2.0], [2.0, 2.66]]) { const t = [.03, .26].map(v => s ? Math.PI - v : v).sort((p, q) => p - q); patch(a, b, ...t, GLASS, .008, 4); }
  for (const s of [-1, 1]) { const l = (a, b) => [H + s * a, H + s * b].sort((p, q) => p - q);
    if (dir > 0) { patch(.66, .9, ...l(.62, 1.05), BLACK, .008, 6); patch(.7, .86, ...l(.66, .82), MAT.head, .014, 3); patch(.7, .86, ...l(.86, .94), MAT.lens, .014, 2); patch(.7, .86, ...l(.96, 1.03), MAT.amber, .014, 2); patch(.61, .635, ...l(.6, 1.05), MAT.drl, .012, 6); }
    else { patch(.7, .84, ...l(.66, .86), MAT.tail, .012, 4); patch(.7, .84, ...l(.87, .95), MAT.brake, .012, 2); patch(.7, .84, ...l(.96, 1.04), MAT.amber, .012, 2); } }
  return { P, L };
}
const joint = (m, dir) => { const z = dir * (PIVOT - GAP), q = PROFILE.flatMap(([y], i) => i ? [[PROFILE[i - 1][0], y]] : []); for (const [a, b] of q) { const l = [[-wide(a), a, z], [wide(a), a, z], [wide(b), b, z], [-wide(b), b, z]]; m.quad(...(dir > 0 ? l : l.reverse()), null, DARK[1], DARK[0], DARK[2], [0, 0, dir]); } // the wall at the end of the body
  for (let k = 0; k < 4; k++) { const w = k % 2 ? 1.06 : 1.13, z = PIVOT - GAP + k * GAP / 4; box(m, [-w, .32, dir > 0 ? z : -z - GAP / 4], [2 * w, 2.75, GAP / 4], DARK); } };
const roof = (m, z0, z1, h, w = .82) => { box(m, [-w, 3.3, z0], [2 * w, h, z1 - z0], ROOF); for (let z = z0 + .15; z < z1 - .1; z += .22) box(m, [-w - .006, 3.42, z], [2 * w + .012, h - .18, .06], GREY); };
export const bodies = {
  a() { const m = new Mesh(), d = new Soup(), S = SIDES.a; side(d, S.z, S.right, -1); side(d, S.z, S.left, 1); const { P } = end(d, 5.3, 1, END); d.into(m, 30); joint(m, -1); roof(m, 1.2, 4.2, .3); roof(m, -3.2, .4, .26);
    for (const s of [-1, 1]) { tube(m, [s * 1.14, 2.6, 5.75], [s * 1.36, 2.55, 6.05], .02, BLACK); box(m, [s * 1.38 - .06, 1.95, 6.0], [.12, .6, .1], BLACK); } // mirrors
    tube(m, [-.05, 1.28, 5.3 + 1.86], [.62, 1.98, 5.3 + 1.52], .012, BLACK, 5); return m; },
  b() { const m = new Mesh(), d = new Soup(), S = SIDES.b; side(d, S.z, S.right, -1); side(d, S.z, S.left, 1); d.into(m, 30); joint(m, 1); joint(m, -1); roof(m, -3.4, -.9, .28); roof(m, 2.2, 3.5, .22);
    // current collector: a lower arm, a wide upper frame, and the strip that slides along the wire at 5.7 m
    const base = 3.42; for (const x of [-.45, .45]) box(m, [x - .05, base, -.5], [.1, .16, 1.5], GREY); box(m, [-.5, base + .1, .7], [1, .1, .12], GREY); const K = [0, 4.55, -.62], T = [0, 5.6, .55]; tube(m, [0, base + .2, .76], K, .035, GREY); tube(m, [.12, base + .2, .5], [.08, 4.5, -.6], .014, GREY, 5);
    for (const x of [-.4, .4]) tube(m, [x * .25, K[1], K[2]], [x, T[1], T[2]], .02, GREY, 6); tube(m, [-.42, T[1], T[2]], [.42, T[1], T[2]], .018, GREY, 6); for (const z of [-.13, .13]) { tube(m, [-.55, 5.675, T[2] + z], [.55, 5.675, T[2] + z], .017, DARK, 6); for (const s of [-1, 1]) tube(m, [s * .55, 5.675, T[2] + z], [s * .8, 5.56, T[2] + z], .013, DARK, 5); } for (const x of [-.4, .4]) tube(m, [x, 5.65, T[2] - .13], [x, 5.65, T[2] + .13], .012, GREY, 5); return m; },
  c() { const m = new Mesh(), d = new Soup(), S = SIDES.c; side(d, S.z, S.right, -1); side(d, S.z, S.left, 1); end(d, -5.3, -1, TAIL); d.into(m, 30); joint(m, 1); roof(m, .2, 3.2, .3); roof(m, -4.2, -.8, .24); return m; },
};
/** four wheels and the frame between them, around the pivot */
export function bogie() { const m = new Mesh(), w = new Mesh(); w.lathe([0, 0, 0], [[.08, -.06], [.27, -.06], [.3, -.045], [.3, .05], [.25, .06], [.24, .035], [.1, .035], [.08, .06], [0, .06]], 20, STEEL[1], STEEL[0], STEEL[2]); const wheel = wheelFrom(w);
  for (const s of [1, -1]) for (const z of [SPEC.axle, -SPEC.axle]) { const n = m.n; for (let k = 0; k < wheel.v.length; k += 14) { const v = wheel.v.slice(k, k + 14); m.v.push(s * v[0] + s * .797, v[1] + SPEC.wheelR + .012, s * v[2] + z, s * v[3], v[4], s * v[5], ...v.slice(6)); } for (const i of wheel.i) m.i.push(i + n); }
  for (const s of [1, -1]) box(m, [s * .98 - .07, .26, -1.25], [.14, .2, 2.5], DARK); box(m, [-.9, .28, -.35], [1.8, .16, .7], DARK); return m; }
/** a picture from src/signs.json laid on a surface; at(u, v) with u to the right and v upwards, both 0 to 1 */
function picture(m, { rect: [x, y, w, h] }, at, nx, ny, glow = 0) { const k = 2048, col = drawn([x, y]), g = (i, j) => at(i / nx, j / ny), uv = (i, j) => [(x + w * i / nx) / k, (y + h * (1 - j / ny)) / k]; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) m.quad(g(i, j), g(i + 1, j), g(i + 1, j + 1), g(i, j + 1), [uv(i, j), uv(i + 1, j), uv(i + 1, j + 1), uv(i, j + 1)], col, M.SIGNTEX, [0, glow]); }
/** the picture of an advertisement on both sides of one body */
function advert(sign, k) { const m = new Mesh(), S = SIDES[k], ratio = sign.rect[2] / sign.rect[3]; for (const [cols, s] of [[S.left, 1], [S.right, -1]]) { const [z1, z0] = cols.find(c => c[2] === 'ad'), W = z1 - z0, H = Math.min(W / ratio, 2.05), y0 = .7 + (2.15 - H) / 2; picture(m, sign, (u, v) => { const y = y0 + H * v; return [s * (wide(y) + .008), y, s > 0 ? mix(z1, z0, u) : mix(z0, z1, u)]; }, 1, 4); } return m; }
/** line and terminus, above the windscreen */
function display(sign) { const m = new Mesh(), { P } = end(new Soup(), 5.3, 1, END), H = Math.PI / 2, T = [], S = [0]; for (let i = 0; i <= 80; i++) { T.push(P(2.54, H + mix(.66, -.66, i / 80), .016)); if (i) S.push(S[i - 1] + Math.hypot(T[i][0] - T[i - 1][0], T[i][2] - T[i - 1][2])); } // letters keep their width around the curve
  const angle = u => { const s = u * S[80]; let i = 0; while (i < 79 && S[i + 1] < s) i++; return H + mix(.66, -.66, (i + (s - S[i]) / (S[i + 1] - S[i])) / 80); }; picture(m, sign, (u, v) => P(2.44 + .2 * v, angle(u), .016), 16, 1, .5); return m; }
export const ADS = rects('tram_ad'), ROUTES = rects('tram_rt_');
/** the models for the game: bodies tr_trama to tr_tramc, bogie trw_tram, advertisement n on body k trx_ad<n><k>, display trx_rt<n> */
export const tramParts = () => [...Object.entries(bodies).map(([k, f]) => ['tr_tram' + k, f()]), ['trw_tram', bogie()], ...ADS.flatMap((s, n) => ['a', 'b', 'c'].map(k => [`trx_ad${n}${k}`, advert(s, k)])), ...ROUTES.map((s, n) => ['trx_rt' + n, display(s)])];
/** what the game knows about them: the colour of each film, 0 to 255, and which display belongs to which line */
export const tramInfo = () => ({ spec: SPEC, films: ADS.map(s => [1, 3, 5].map(k => parseInt(s.bg.slice(k, k + 2), 16))), routes: Object.fromEntries(ROUTES.map((s, n) => [s.id.slice(8), n])) });
/** the whole tram in a row with its film, for preview.mjs */
export const whole = () => { const m = new Mesh(), film = hex(ADS[0].bg).map(v => v * .45), put = (q, z, tint) => { const n = m.n; for (let k = 0; k < q.v.length; k += 14) { const v = q.v.slice(k, k + 14); v[2] += z; if (tint && v[11] === M.PAINT && v[13] < .5) v.splice(8, 3, ...film); m.v.push(...v); } for (const i of q.i) m.i.push(i + n); }; ['a', 'b', 'c'].forEach((k, i) => { put(bodies[k](), (1 - i) * 2 * PIVOT, true); put(advert(ADS[0], k), (1 - i) * 2 * PIVOT); }); for (let i = 0; i < 4; i++) put(bogie(), (1.5 - i) * 2 * PIVOT); put(display(ROUTES[0]), 2 * PIVOT); return m; };
export const body = whole, wheel = () => new Mesh();
