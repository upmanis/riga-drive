// The former World Trade Centre, Elizabetes iela 2, built in 1974 as the seat of the Central Committee: a tower with three arms on a low base.
// Measured: the outlines (OpenStreetMap), and all heights in the airborne laser scan of 2016 (LĢIA): base 5.3 m, east wing 9.2 m, arms 29.5 m, round core 31.6 m above the pavement.
// GUESSED, as no openly licensed photograph shows the building clearly: nine floors, windows, colours, entrance and everything else on the walls.
import { M, area, hex, mul, rng } from '../../../../tools/geom.mjs'; import { Face } from '../../../../tools/face.mjs';
const { min, max, round, hypot } = Math, WALL = hex('#d3cec2'), TRIM = hex('#e0dcd2'), DARK = hex('#8f8b83'), BASE = hex('#7a7772'), FRAME = hex('#3a3d3f'), ROOF = hex('#6a6a69'), METAL = hex('#a2a5a6');
const TOWER = [[-652.2, -695.3], [-664.2, -697.6], [-661.5, -713.2], [-657.3, -731.2], [-658.3, -735.4], [-660.2, -738.3], [-673.6, -751.3], [-687.6, -763.8], [-679.1, -773.4], [-664.1, -760.3], [-651.3, -750.1], [-648.4, -747.9], [-644.6, -747.5], [-641.4, -747.6], [-627.2, -752.5], [-613.9, -757], [-608.9, -758.7], [-604.9, -748.3], [-622.8, -741.5], [-638.7, -736.2], [-642.2, -733.9], [-644, -730.6], [-648.7, -711.3]];
const WING = [[-618.7, -704.3], [-613.3, -711], [-621.5, -737.3], [-627.1, -735.4], [-633.4, -731.9], [-638.9, -726.6], [-642.2, -720.7], [-644.6, -714.6], [-645.7, -710.6]];
const CORE = [[-645.2, -742.9], [-644.3, -741.4], [-644, -739.6], [-644.3, -737.9], [-645.2, -736.4], [-646.6, -735.2], [-648.2, -734.6], [-650, -734.6], [-651.6, -735.1], [-652.9, -736.1], [-653.8, -737.4], [-654.3, -739], [-654.2, -740.6], [-653.7, -742.2], [-652.7, -743.5], [-651.3, -744.4], [-649.8, -744.8], [-648.1, -744.7], [-646.5, -744.1]];
const LOW = 5.3, HIGH = 9.2, TOP = 29.5, CROWN = 31.6, turn = r => area(r) * area([[0, 0], [-10, 0], [-10, 10], [0, 10]]) > 0 ? r : [...r].reverse();
function centre({ mesh, ground, rings }) {
  const lights = [], rand = rng(1974), sides = (r, fn) => r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if (hypot(q[0] - p[0], q[1] - p[1]) > .3) fn(new Face(mesh, p, q, ground)); });
  const glass = (f, u0, v0, u1, v1, d, kind = 0) => f.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], [[0, 0], [1, 0], [1, 1], [0, 1]], [min(1, (u1 - u0) / 8), min(1, (v1 - v0) / 8), kind / 4], M.GLASS, [.15, kind === 2 ? .37 : rand(), 0, 0]);
  /** one floor of regular windows set 22 cm back, between piers */
  function floor(f, v, h, step, wide, sill, head, col) {
    const n = round(f.L / step), w = f.L / max(1, n), D = -.22; if (f.L < 2.2) { f.wall(0, v, f.L, v + h, col, M.STONE); return; }
    for (let k = 0; k < n; k++) { const a = k * w, b = a + w, l = a + (w - wide) / 2, r = l + wide, y0 = v + sill, y1 = v + head; f.wall(a, v, l, v + h, TRIM, M.PLASTER); f.wall(r, v, b, v + h, TRIM, M.PLASTER); f.wall(l, v, r, y0, col, M.PLASTER); f.wall(l, y1, r, v + h, col, M.PLASTER);
      f.quad([l, y0, 0], [l, y0, D], [l, y1, D], [l, y1, 0], null, TRIM, M.PLASTER); f.quad([r, y0, D], [r, y0, 0], [r, y1, 0], [r, y1, D], null, TRIM, M.PLASTER); f.quad([l, y0, 0], [r, y0, 0], [r, y0, D], [l, y0, D], null, METAL, M.METAL); f.quad([l, y1, D], [r, y1, D], [r, y1, 0], [l, y1, 0], null, TRIM, M.PLASTER);
      glass(f, l, y0, r, y1, D); f.box(l, y0, l + .06, y1, D, D + .06, FRAME, M.METAL); f.box(r - .06, y0, r, y1, D, D + .06, FRAME, M.METAL); f.box(l, y0, r, y0 + .06, D, D + .06, FRAME, M.METAL); f.box(l, y1 - .06, r, y1, D, D + .06, FRAME, M.METAL); f.box(l + wide * .5 - .03, y0, l + wide * .5 + .03, y1, D, D + .06, FRAME, M.METAL); }
  }
  /** a flat roof behind a low wall */
  function lid(r, y) { mesh.polygon([r], ground + y - .45, ROOF, M.ROOF_FLAT); sides(r, f => { f.box(-.12, y - .16, f.L + .12, y, -.3, .12, METAL, M.METAL); f.quad([f.L, y - .46, -.28], [0, y - .46, -.28], [0, y - .15, -.28], [f.L, y - .15, -.28], null, DARK, M.PLASTER); }); }
  const base = turn(rings[0]), tower = turn(TOWER), wing = turn(WING), core = turn(CORE);
  sides(base, f => { f.wall(0, 0, f.L, .5, BASE, M.GRANITE); floor(f, .5, LOW - .5, 3.6, 2.7, .4, 3.6, WALL); }); lid(base, LOW);
  sides(wing, f => { f.wall(0, LOW - .5, f.L, LOW, WALL, M.PLASTER); floor(f, LOW, HIGH - LOW, 3.6, 2.7, .8, 3, WALL); }); lid(wing, HIGH);
  const n = 8, h = (TOP - .9 - LOW) / n; sides(tower, f => { f.wall(0, LOW - .5, f.L, LOW, WALL, M.PLASTER); for (let k = 0; k < n; k++) floor(f, LOW + k * h, h, 2.6, 1.7, .85, 2.55, DARK); f.wall(0, TOP - .9, f.L, TOP, TRIM, M.PLASTER); }); lid(tower, TOP);
  sides(core, f => f.wall(0, TOP - .5, f.L, CROWN, DARK, M.METAL)); mesh.polygon([core], ground + CROWN, ROOF, M.ROOF_FLAT);
  return { lights, shells: [{ r: base, y0: 0, y1: LOW, top: LOW, wall: mul(WALL, .8), roof: ROOF }, { r: wing, y0: LOW, y1: HIGH, top: HIGH, wall: mul(WALL, .8), roof: ROOF }, { r: tower, y0: LOW, y1: TOP, top: TOP, wall: mul(WALL, .8), roof: ROOF }, { r: core, y0: TOP, y1: CROWN, top: CROWN, wall: DARK, roof: ROOF }] };
}
export default { id: 87775654, replaces: 'building', build: centre };
