// Street furniture for the photographed boulevard: signals, signs, planters.
import { Mesh, M, add, cross, mul, norm, rng } from './geom.mjs';
import { S, drawn } from './drawn.mjs';
const POLE = [.3, .31, .32], K = [.03, .032, .033];
const uv = r => (x, y) => [(r[0] + (x * .5 + .5) * r[2]) / 2048, (r[1] + (.5 - y * .5) * r[3]) / 2048];
const post = (m, h) => m.tube([0, 0, 0], [0, h, 0], .032, .032, 8, POLE, M.METAL);
export function face(m, id, y, s, round, z = .045) { const f = uv(S[id]), n = round ? 28 : 4, P = Array.from({ length: n }, (_, k) => { const a = k / n * 6.2832 + (round ? 0 : Math.PI / 4), q = round ? 1 : Math.SQRT2; return [Math.cos(a) * q, Math.sin(a) * q]; }); const c = m.vert([0, y, z], [0, 0, 1], f(0, 0), drawn(S[id]), M.SIGNTEX, [0, .05, 0, 0]), b = m.n; P.forEach(p => m.vert([p[0] * s, y + p[1] * s, z], [0, 0, 1], f(p[0] * .985, p[1] * .985), drawn(S[id]), M.SIGNTEX, [0, .05, 0, 0])); const d = m.vert([0, y, z - .012], [0, 0, -1], [0, 0], POLE, M.METAL), e = m.n; P.forEach(p => m.vert([p[0] * s, y + p[1] * s, z - .012], [0, 0, -1], [0, 0], POLE, M.METAL)); for (let k = 0; k < n; k++) { const j = (k + 1) % n; m.tri(c, b + k, b + j); m.tri(d, e + j, e + k); } }
export const signMesh = (ids) => { const m = new Mesh(); post(m, 2.2 + ids.length * .62); ids.forEach(([id, round], k) => face(m, id, 2.5 + k * .64, .3, round)); return m; };
/** phase: whose turn it is (tools/traffic/signals.mjs); it and the number of the lamp travel in the texture coordinates, because the game switches the lamps */
export function signalMesh(phase) { const m = new Mesh(); m.lathe([0, 0, 0], [[.1, 0], [.1, .5], [.057, .56], [.055, 3.55]], 10, POLE, M.METAL); m.box([-.15, 2.35, .06], [.3, .95, .2], K, M.METAL); m.box([-.21, 2.28, .05], [.42, 1.09, .015], K, M.METAL);
  [['g', [.05, 1, .45]], ['a', [1, .55, .08]], ['r', [1, .06, .03]]].forEach(([, c], i) => { const y = 2.51 + i * .3, t = new Mesh(); t.lathe([0, 0, 0], [[.1, 0], [.07, .018], [0, .024]], 18, c, M.SIGNAL); for (let q = 0; q < t.v.length; q += 14) { t.v[q + 6] = phase; t.v[q + 7] = i; } t.lathe([0, 0, 0], [[.118, 0], [.118, .13]], 14, K, M.METAL); for (let q = 0; q < t.v.length; q += 14) { const v = t.v.slice(q, q + 14); m.v.push(v[0], -v[2] + y, v[1] + .262, v[3], -v[5], v[4], ...v.slice(6)); } const b = m.n - t.n; m.i.push(...t.i.map(x => x + b)); }); if (!(phase & 1)) face(m, 'rs_priority', 3.75, .24, false); /* only the main road has priority when the lights are off */ return m; }
export function planterMesh() { const m = new Mesh(); m.lathe([0, 0, 0], [[.42, 0], [.6, .14], [.66, .34], [.62, .52], [.52, .56], [.48, .48], [0, .48]], 28, [.2, .195, .185], M.GRANITE); m.lathe([0, 0, 0], [[.66, .3], [.668, .33], [.66, .36]], 28, [.03, .03, .03], M.RUBBER); const r = rng(4); for (let k = 0; k < 46; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * .44, p = [Math.cos(a) * d, .48, Math.sin(a) * d], w = [Math.cos(a * 3) * .07, 0, Math.sin(a * 3) * .07], h = .12 + r() * .16; m.quad(add(p, mul(w, -1)), add(p, w), [p[0] + w[0] * .4, .48 + h, p[2] + w[2] * .4], [p[0] - w[0] * .4, .48 + h, p[2] - w[2] * .4], null, [.07 + r() * .05, .1 + r() * .05, .03], M.HEDGE, [0, 0, 0, 0], [0, 1, 0]); } return m; }
/** A flat plate readable from both sides of its post: centre height y, width w, height h, distance z from the post's axis. */
function plate(m, id, y, w, h, z) { const f = uv(S[id]), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const s of [1, -1]) { m.quad(...c.map(p => [p[0] * s * w / 2, y + p[1] * h / 2, z * s]), c.map(p => f(p[0] * .985, p[1] * .985)), drawn(S[id]), M.SIGNTEX, [0, .05, 0, 0]); m.box([-w / 2, y - h / 2, s > 0 ? z - .013 : -z + .001], [w, h, .012], POLE, M.METAL, undefined, s > 0 ? 'xXyYz' : 'xXyYZ'); } }
/** No entry, except for bicycles and service vehicles: the sign beside the Laima clock, as in a street picture. Disc and plates are 0.7 m wide, as on the real one. */
export function pedestrianSignMesh() {
  const m = new Mesh();
  post(m, 3.6);
  plate(m, 'rs_except_service', 2.5, .7, .357, .046);
  plate(m, 'rs_except_bicycles', 2.89, .7, .357, .046);
  face(m, 'rs_noentry', 3.44, .35, true);
  return m;
}
export const hasBusStop = name => !!S['bs_' + name];
/** A stop sign like those of Rīgas satiksme: bus plate, name plate, timetable at eye level. Names are the bs_ entries of signs.json. */
export function busStopMesh(name) { const m = new Mesh(); post(m, 3.24); plate(m, 'rs_busstop', 2.9, .6, .6, .046); if (name) plate(m, 'bs_' + name, 2.4, .6, .36, .046); plate(m, 'bs_timetable', 1.6, .4, .6, .046); if (name) plate(m, 'bs_' + name, 1.78, .38, .229, .06); return m; }
