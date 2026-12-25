// Avotu iela 27A: weathered wooden house of two floors, windows of the ground floor behind bars, those above closed with painted boards.
// Measured: plan from the OpenStreetMap outline; eaves 7.8 m and ridge 10.2 m from the laser scan of 2016. Windows and colours by eye from an open photograph of 2023 (data/photo-credits.json).
// Guessed: all sides but the one towards the street. The pictures on the boards are other people's work and are left out: the boards are plain white.
import { M, hex, mul } from '../../../../tools/geom.mjs';
import { ZINC, around, chimney, far, flat, front, grid, ledge, posts, roof } from '../stabu-87/kit.mjs';
const WALL = hex('#7b6b55'), TRIM = hex('#5b4e3f'), FRAME = hex('#4b4036'), WHITE = hex('#c8c6bd'), BASE = hex('#6d655c'), ROOF = hex('#5a5b5c');
const RING = [[1300.9, 27.6], [1302.5, 31.9], [1299, 33.4], [1301.8, 40.1], [1313.9, 35.7], [1307.6, 24.9]], E = 7.7, A = [1305, 31.5, 10.1], C = [1307.6, 30.9, 10.1], TOPS = [A, A, A, A, C, C];
function build(mesh, { ground, lo }) { const P = flat(mesh); P.y = ground; const low = (lo ?? 0) - ground - .1, S = { wall: WALL, trim: TRIM, frame: FRAME, mat: 'boards', step: .17, t: .1 };
  around(P, RING, (F, i) => { const L = F.L; if (i === 3) { const n = 4, cs = Array.from({ length: n }, (_, k) => 2 + (L - 3.6) * k / (n - 1)); front(F, E, low, grid(cs, { w: 1.05, sill: 4.75, top: 6.6, kind: 'blind', leaf: WHITE }, k => k === 2 ? {} : { w: 1.35, sill: 1.35, top: 2.95, bars: 1 }).concat([{ c: .85, w: .95, sill: .35, top: 2.75, kind: 'door', leaf: mul(TRIM, .8) }]), S); ledge(F, 3.55, .16, .1, TRIM); ledge(F, 3.9, .12, .2, TRIM); ledge(F, 4.25, .1, .08, TRIM); posts(F, .5, E - .2, .2, .06, TRIM); F.box(1.4, low, L, .45, 0, .08, BASE, M.GRANITE, undefined, 'lrt'); F.pipe(L - .35, .3, E - .2); ledge(F, E - .25, .25, .22, TRIM); }
    else { front(F, E, low, L > 5 ? grid([L * .3, L * .7], { w: 1, sill: 1.3, top: 2.9 }, { w: 1, sill: 4.75, top: 6.4 }) : [], S); F.box(0, low, L, .45, 0, .08, BASE, M.GRANITE, undefined, 'lrt'); } });
  roof(P, RING, E, TOPS, ROOF, M.ROOF_METAL, { over: .45 }); chimney(P, 1305.5, 31, 9.4, 11.6, hex('#8a6a55'), .45, -20); void ZINC;
  return { lights: [], shells: far(P, ground, RING, E, TOPS, WALL, ROOF) }; }
export default { id: 1558606512, replaces: 'building', ownFoot: true, build: ({ mesh, ...o }) => build(mesh, o) };
