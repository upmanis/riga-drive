// Shared parts for the cars in traffic. The format they follow is in docs/traffic-car-format.md.
import { readFileSync } from 'node:fs';
import { Mesh, M, add, cross, norm, sub } from '../geom.mjs'; import { drawn } from '../drawn.mjs';
export { Mesh, M, add, cross, mul, norm, sub, hex } from '../geom.mjs';
const signs = Object.fromEntries(JSON.parse(readFileSync(new URL('../../src/signs.json', import.meta.url))).map(s => [s.id, s.rect]));
export const sat = v => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, mixv = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** x mirrored: right side from left side */
export const mir = p => [-p[0], p[1], p[2]];
/** smooth line through control points of any dimension, n steps per span */
export const cr = (p, n) => { const out = []; for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k < n; k++) { const t = k / n, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; out.push(b.map((_, j) => b[j] + .5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j]))))); } out.push([...p.at(-1)]); return out; };
/** smooth function through [position, value] pairs, sorted by position */
export const curve = t => { const n = t.length, d = t.slice(1).map((q, i) => (q[1] - t[i][1]) / (q[0] - t[i][0])), m = t.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : (d[i - 1] + d[i]) / 2);
  return z => { if (z <= t[0][0]) return t[0][1]; if (z >= t[n - 1][0]) return t[n - 1][1]; let i = 0; while (z > t[i + 1][0]) i++; const h = t[i + 1][0] - t[i][0], k = (z - t[i][0]) / h, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * t[i][1] + (k3 - 2 * k2 + k) * h * m[i] + (3 * k2 - 2 * k3) * t[i + 1][1] + (k3 - k2) * h * m[i + 1]; }; };
/** what a surface is made of: [material, colour, extra]. Colours are linear (use hex('#rrggbb') for screen colours) */
export const MAT = {
  /** Sunlight in the game shows a surface about twice as bright as its colour, so paint is stored darker: hex() is then the shade seen on the car on a sunny day */
  paint: c => [M.PAINT, c.map(v => v * .45), [0, 0]],
  glass: [M.TGLASS, [.02, .023, .025], [0, 0]], black: [M.RUBBER, [.02, .021, .023], [0, 0]], dark: [M.RUBBER, [.008, .008, .009], [0, 0]], grey: [M.METAL, [.09, .092, .096], [0, 0]], alloy: [M.CHROME, [.5, .51, .53], [0, 0]], chrome: [M.CHROME, [.56, .57, .59], [0, 0]], tyre: [M.RUBBER, [.022, .022, .024], [0, 0]],
  /** lamps: clear housing, light source, daytime strip, tail lamp, brake lamp, amber indicator, white reversing lamp, lit roof sign */
  lens: [M.TLAMP, [.3, .31, .33], [0, 0]], head: [M.TLAMP, [.75, .77, .8], [0, .1]], drl: [M.TLAMP, [.8, .82, .85], [0, .2]], tail: [M.TLAMP, [.36, .009, .008], [0, .3]], brake: [M.TLAMP, [.36, .009, .008], [0, .4]], amber: [M.TLAMP, [.6, .17, .01], [0, .5]], reverse: [M.TLAMP, [.5, .5, .5], [0, .6]], sign: c => [M.TLAMP, c, [0, .7]],
};
/** Triangles whose normals are smoothed afterwards, except across folds sharper than `deg`. Corners run counter-clockwise seen from outside. */
export class Soup {
  constructor() { this.t = []; }
  tri(a, b, c, [mat, col, e]) { const n = cross(sub(b, a), sub(c, a)); if (Math.hypot(...n) > 1e-9) this.t.push({ p: [a, b, c], n, mat, col, e }); }
  quad(a, b, c, d, mat) { this.tri(a, b, c, mat); this.tri(a, c, d, mat); }
  /** the same quad on both sides of the car */
  both(a, b, c, d, mat) { this.quad(a, b, c, d, mat); this.quad(mir(b), mir(a), mir(d), mir(c), mat); }
  into(m, deg = 34) { const key = p => p.map(v => Math.round(v * 2e3)).join(), map = new Map(), lim = Math.cos(deg * Math.PI / 180); for (const t of this.t) { t.u = norm(t.n); for (const p of t.p) { const k = key(p); let l = map.get(k); if (!l) map.set(k, l = []); l.push(t); } } const seen = new Map();
    for (const t of this.t) { const ix = t.p.map(p => { let n = [0, 0, 0]; for (const o of map.get(key(p))) if (o.u[0] * t.u[0] + o.u[1] * t.u[1] + o.u[2] * t.u[2] > lim) n = add(n, o.n); n = norm(n); const k = key(p) + '|' + n.map(v => Math.round(v * 60)).join() + '|' + t.mat + t.col + t.e; let i = seen.get(k); if (i === undefined) seen.set(k, i = m.vert(p, n, [p[2], p[1]], t.col, t.mat, t.e)); return i; }); m.tri(...ix); } }
}
/** box from its smallest corner */
export const box = (m, o, s, [mat, col, e]) => m.box(o, s, col, mat, e);
export const tube = (m, a, b, r, [mat, col, e], seg = 8) => m.tube(a, b, r, r, seg, col, mat, e);
/** Number plate 520 x 112 mm. c = middle of its face, dir = 1 facing forwards, -1 backwards, lean = how far its top edge is set back in metres. */
export const plate = (m, id, c, dir, lean = 0) => { const [x, y, w, h] = signs['plate_' + id], k = 2048, uv = [[x / k, (y + h) / k], [(x + w) / k, (y + h) / k], [(x + w) / k, y / k], [x / k, y / k]], W = .26 * dir, H = .056, q = (s, t, o = 0) => [c[0] + s * W, c[1] + t * H, c[2] - dir * lean * (t + 1) / 2 + dir * o];
  m.quad(q(-1.04, -1.12, -.004), q(1.04, -1.12, -.004), q(1.04, 1.12, -.004), q(-1.04, 1.12, -.004), null, MAT.black[1], M.RUBBER, [0, 0]); m.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), uv, drawn(signs['plate_' + id]), M.SIGNTEX, [0, dir < 0 ? .06 : 0]); };
/** Turns a mesh made with lathe() around y into a wheel: axle along x, outer face +x. */
export const wheelFrom = t => { const m = new Mesh(); for (let k = 0; k < t.v.length; k += 14) { const v = t.v.slice(k, k + 14); m.v.push(v[1], -v[0], v[2], v[4], -v[3], v[5], ...v.slice(6)); } m.i = t.i; return m; };
