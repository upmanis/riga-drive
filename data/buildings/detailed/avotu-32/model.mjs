// Avotu iela 32: long house of one floor, salmon plaster over a grey foot, large shop windows; a pub.
// Measured: plan from the OpenStreetMap outline; eaves 4.2 m and ridge 6 m from the laser scan of 2016. Windows and colours by eye from an open photograph of 2025 (data/photo-credits.json).
// Guessed: the sides towards the yard. The pub's name and pictures on the walls are left out; the game puts the shop signs up itself.
import { M, hex, mul } from '../../../../tools/geom.mjs';
import { panel } from '../old-gertrude/kit.mjs';
import { around, far, flat, front, ledge, roof } from '../stabu-87/kit.mjs';
import { sheet } from '../st-francis/kit.mjs';
const WALL = hex('#c58b7b'), BASE = hex('#6f665f'), FRAME = hex('#c9c6bd'), DARK = hex('#54504c'), ROOF = hex('#6d757c'), IRON = [.05, .05, .055];
const RING = [[1311.3, 47.6], [1339, 37.1], [1342.25, 44.9], [1345.5, 52.7], [1340.35, 54.6], [1337.1, 50.6], [1334.6, 44.4], [1326.7, 47.3], [1327.9, 50.4], [1315, 55.3]], E = 4.05;
function build(mesh, { ground, lo }) { const P = flat(mesh); P.y = ground; const low = (lo ?? 0) - ground - .1, lights = [], S = { wall: WALL, trim: WALL, frame: FRAME, mat: 'plaster', t: 0, dp: .16 };
  const A = [1313.15, 51.45, 5.9], B = [1326.9, 46.22, 5.9], C = [1340.62, 41, 5.9], D = [1342.6, 52.6, 5.9], TOPS = [A, C, C, D, D, C, C, B, B, A];
  around(P, RING, (F, i) => { const L = F.L; if (i === 0) { const q = [[2.3, 1.9], [3.65, .85, 1], [5, 1.8], [7.7, 1.3], [10.6, 1.05], [12.7, 1.1, 1], [14.6, 1], [16.4, .95], [19, .95], [20.9, .95], [23.6, .95], [27.3, .95]].map(([c, w, d]) => d ? { c, w, sill: .3, top: 3, kind: 'door', leaf: hex('#c5c5bf') } : { c, w, sill: .85, top: 3, kind: 'shop', cols: 1, rows: 2 }); front(F, E, low, q, S); let u = 0; for (const d of q.filter(x => x.kind === 'door')) { F.box(u, low, d.c - d.w / 2, .72, 0, .05, BASE, M.PLASTER, undefined, 'lrt'); u = d.c + d.w / 2; F.box(d.c - .7, low, d.c + .7, .28, 0, .6, hex('#7d776d'), M.GRANITE); } F.box(u, low, L, .72, 0, .05, BASE, M.PLASTER, undefined, 'lrt'); for (const d of q) if (d.kind !== 'door') F.box(d.c - d.w / 2 - .06, .77, d.c + d.w / 2 + .06, .85, 0, .14, DARK, M.PAINT);
        ledge(F, 3.4, .1, .08, WALL, { mat: M.PLASTER }); ledge(F, 3.5, .18, .16, mul(WALL, .95), { mat: M.PLASTER }); ledge(F, 3.68, .36, .28, WALL, { mat: M.PLASTER }); F.pipe(12, .3, 3.8); for (const u of [6.45, 17.7]) { F.box(u - .05, 2.75, u + .05, 2.95, 0, .35, IRON, M.METAL); lights.push([...F.P(u, 2.7, .4), .2]); } }
    else { front(F, E, low, L > 5 && i !== 9 && i !== 1 ? [{ c: L / 2, w: 1.1, sill: 1.2, top: 2.7 }] : [], S); F.box(0, low, L, .72, 0, .05, BASE, M.PLASTER, undefined, 'lrt'); } });
  roof(P, RING, E, TOPS, ROOF, M.ROOF_METAL, { over: .3, open: [1, 9] });
  // upright gables at both ends of the long part, each with its strip of metal
  for (const [a, b, m] of [[RING[9], RING[0], A], [RING[1], RING[2], C]]) { const F = P.face(a, b), s = F.n[0] * (m[0] - 1327) > 0, n = s ? F : P.face(b, a), h = n.L / 2; panel(n, [[0, E - .1], [n.L, E - .1], [n.L, E + .05], [h, 6.05], [0, E + .05]], [], .02, WALL, M.PLASTER); for (const p of [a, b]) { const o = [n.n[0] * .08, n.n[2] * .08], k = [-n.n[0] * .5, -n.n[2] * .5]; sheet(P, [[p[0] + o[0], p[1] + o[1], E + .12], [m[0] + o[0], m[1] + o[1], 6.12], [m[0] + k[0], m[1] + k[1], 6.12], [p[0] + k[0], p[1] + k[1], E + .12]], [m[0], m[1], 2], mul(ROOF, .8)); sheet(P, [[p[0] + o[0], p[1] + o[1], E - .06], [m[0] + o[0], m[1] + o[1], 5.94], [m[0] + o[0], m[1] + o[1], 6.12], [p[0] + o[0], p[1] + o[1], E + .12]], [1327, 46, 5], mul(ROOF, .8)); } }
  return { lights, shells: far(P, ground, RING, E, TOPS, WALL, ROOF) }; }
export default { id: 165899229, replaces: 'building', ownFoot: true, build: ({ mesh, ...o }) => build(mesh, o) };
