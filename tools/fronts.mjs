// What hand-modelled house fronts share: parts that several of them use, and the table of fronts that takes the place of plain walls.
// The table: map ID -> { h: height of the roof edge, col: colour of the other walls, walls: [[left, right, builder], ...] }.
import { readFileSync } from 'node:fs';
import { Face } from './face.mjs'; import { M } from './geom.mjs';
const S = Object.fromEntries(JSON.parse(readFileSync(new URL('../src/signs.json', import.meta.url))).map(s => [s.id, s.rect]));
const DARK = [.03, .032, .035];
/** Splits a width L by shares: [from, to] of each. */
export const spread = (L, w) => { const s = w.reduce((a, b) => a + b, 0), out = []; let u = 0; for (const x of w) { const d = x * L / s; out.push([u, u + d]); u += d; } return out; };
/** Which bays of a pattern such as 'AnnA' are accents. */
export const accents = (p) => [...p].map(c => c === 'A');
export const shopfront = (f, u0, u1, v0, v1, n, tr, frame = DARK, kind = 2, d = .02) => { const w = u1 - u0; f.wall(u0, v0, u1, v0 + .32, frame, M.METAL, undefined, d + .05); f.box(u0, v0 + .32, u1, v0 + .38, 0, d + .1, frame, M.METAL); const g0 = v0 + .38; f.seed = (f.seed * 5.7 + .31) % 1; for (let k = 0; k < n; k++) { const a = u0 + w * k / n, b = u0 + w * (k + 1) / n; f.quad([a, g0, d], [b, g0, d], [b, v1, d], [a, v1, d], [[0, 0], [1, 0], [1, 1], [0, 1]], [w / n / 8, (v1 - g0) / 8, kind / 4], M.GLASS, [0, (f.seed + k * .137) % 1, 0, 0]); } for (let k = 0; k <= n; k++) { const c = u0 + w * k / n; f.box(c - .045, g0, c + .045, v1, d, d + .09, frame, M.METAL); } if (tr) f.box(u0, tr - .05, u1, tr + .05, d, d + .1, frame, M.METAL); };
export const plate = (f, u, id) => f.sign(u - .2, 2.55, u + .2, 2.95, .03, S[id], .3, .03); // a house number, only for fronts that tools/signage.mjs leaves out
/** Builds the fronts of one building from the table H. put places a shared model. */
export function buildHero(mesh, id, y, H, put) { const h = H[id]; for (const [a, b, fn] of h.walls) { const f = new Face(mesh, a, b, y); f.put = put; fn(f); } }
/** Whether the wall from p to q lies behind one of its fronts. */
export const onHero = (id, p, q, H) => H[id]?.walls.some(([a, b]) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return [p, q].every(r => { const x = r[0] - a[0], z = r[1] - a[1], t = x * u[0] + z * u[1]; return t > -.6 && t < L + .6 && Math.abs(x * u[1] - z * u[0]) < 1.1; }); });
