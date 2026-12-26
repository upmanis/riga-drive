// Shared by the buildings of the airport: a frame of its own for each building, flat walls round it, glass walls and roofs. Heights are metres above sea level.
import { M, cross, mul, sub } from '../../../../tools/geom.mjs';
import { Face } from '../../../../tools/face.mjs';
import { pane, range } from '../central-station/kit.mjs';
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Frame of a building: u runs from its corner O along the direction U, v to the left of it as seen when one looks along u from above with north up.
 * base: height that the game sets the model on */
export class Frame {
  constructor(mesh, O, U, base) {
    this.mesh = mesh;
    this.O = O;
    this.U = U;
    this.base = base;
  }
  at(u, v) {
    const { O, U } = this;
    return [O[0] + U[0] * u + U[1] * v, O[1] + U[1] * u - U[0] * v];
  }
  P(u, v, y) {
    const p = this.at(u, v);
    return [p[0], y - this.base, p[1]];
  }
  /** wall from a to b, both [u, v]; from left to right as seen from outside */
  face(a, b) {
    return new Face(this.mesh, this.at(...a), this.at(...b), -this.base);
  }
  /** the four walls of a block, each seen from outside: e looks to +v, w to -v, s to +u, n to -u */
  sides(u0, u1, v0, v1) {
    return { e: this.face([u1, v1], [u0, v1]), w: this.face([u0, v0], [u1, v0]), s: this.face([u1, v0], [u1, v1]), n: this.face([u0, v1], [u0, v0]) };
  }
  /** Four corners [u, v, y] in order round the plate, turned so that it is seen from the side of hint, a direction [u, v, y] */
  plate(c, hint, col, mat, { uv, ext } = {}) {
    const p = c.map(q => this.P(...q));
    const h = sub(this.P(...hint), this.P(0, 0, 0));
    const t = uv ?? c.map(q => [q[0], q[1] + q[2]]);
    const seen = dot(cross(sub(p[1], p[0]), sub(p[3], p[0])), h) > 0;
    if (seen) this.mesh.quad(...p, t, col, mat, ext);
    else this.mesh.quad(p[0], p[3], p[2], p[1], [t[0], t[3], t[2], t[1]], col, mat, ext);
  }
  /** flat roof over a ring of [u, v] */
  flat(ring, y, col, mat = M.ROOF_FLAT) {
    const h = typeof y === 'function' ? y : () => y;
    const back = new Map(ring.map(q => [this.at(...q).join(), h(...q) - this.base]));
    this.mesh.polygon([ring.map(q => this.at(...q))], (x, z) => back.get([x, z].join()), col, mat);
  }
  rect(u0, u1, v0, v1, y, col, mat) {
    this.flat([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], y, col, mat);
  }
  /** underside of a flat plate */
  under(u0, u1, v0, v1, y, col, mat = M.PLASTER) {
    this.plate([[u0, v0, y], [u1, v0, y], [u1, v1, y], [u0, v1, y]], [0, 0, -1], col, mat);
  }
  /** closed block. sides: which of n e s w, t(op) and b(ottom) it needs */
  block(u0, u1, v0, v1, y0, y1, col, mat = M.METAL, sides = 'neswt') {
    const f = this.sides(u0, u1, v0, v1);
    for (const k of 'nesw') if (sides.includes(k)) f[k].wall(0, y0, f[k].L, y1, col, mat);
    if (sides.includes('t')) this.rect(u0, u1, v0, v1, y1, col, mat);
    if (sides.includes('b')) this.under(u0, u1, v0, v1, y0, col, mat);
  }
  /** pane of a glass roof, or of a leaning wall */
  glass(c, hint, { mirror = .6, kind = 0, seed = .3 } = {}) {
    const l = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const size = [Math.min(1, l(c[0], c[1]) / 8), Math.min(1, l(c[1], c[2]) / 8), kind / 4];
    this.plate(c, hint, size, M.GLASS, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]], ext: [mirror, seed % 1, 0, 0] });
  }
  /** edge of a roof: a metal cap round the ring of the walls, which are given as faces */
  cap(faces, y, col, { h = .35, out = .14, back = .4 } = {}) {
    for (const f of faces) f.box(-out, y - h, f.L + out, y + .12, -back, out, col, M.METAL, undefined, 'lrtb');
    // its back, towards the roof
    for (const f of faces) f.quad([f.L, y - h, -back], [0, y - h, -back], [0, y + .12, -back], [f.L, y + .12, -back], null, mul(col, .8), M.METAL);
  }
}
/** Glass wall between two heights: panes about step wide, the lines vs across, slim uprights in front, every big-th one deep. kind(i, k) as in pane */
export function glazed(f, u0, u1, vs, { step = 2.4, col, d = 0, mirror = .6, kind = () => 0, big = 0, deep = .28, t = .07 } = {}) {
  const n = Math.max(1, Math.round((u1 - u0) / step));
  const us = range(u0, u1, n);
  for (let i = 0; i < n; i++) for (let k = 0; k + 1 < vs.length; k++) pane(f, us[i], vs[k], us[i + 1], vs[k + 1], d, kind(i, k), mirror);
  us.forEach((u, i) => {
    const out = big && i % big === 0 ? deep : .07;
    f.box(u - t / 2, vs[0], u + t / 2, vs.at(-1), d, d + out, col, M.METAL, undefined, 'lr');
  });
  for (const v of vs) f.box(u0, v - t / 2, u1, v + t / 2, d, d + .055, col, M.METAL, undefined, 'tb');
}
/** Metal panels with open joints: one plate, thin dark lines on it */
export function panels(f, u0, u1, v0, v1, col, { step = 3, rows = 1, d = 0, line = mul(col, .45), mat = M.METAL } = {}) {
  f.wall(u0, v0, u1, v1, col, mat, undefined, d);
  const n = Math.max(1, Math.round((u1 - u0) / step));
  for (const u of range(u0, u1, n).slice(1, -1)) f.wall(u - .015, v0, u + .015, v1, line, mat, undefined, d + .006);
  for (const v of range(v0, v1, rows).slice(1, -1)) f.wall(u0, v - .015, u1, v + .015, line, mat, undefined, d + .006);
}
/** Entrance: a box of glass with sliding doors, lit inside. c: its middle. Returns the point for its lamp */
export function doors(f, c, v, { w = 5, h = 3, out = 2.2, d = 0, col }) {
  const [a, b] = [c - w / 2, c + w / 2];
  f.box(a - .1, v + h, b + .1, v + h + .3, d, d + out + .1, col, M.METAL);
  for (const s of [a, c, b]) f.box(s - .05, v, s + .05, v + h, d + out - .1, d + out, col, M.METAL, undefined, 'lr');
  const n = Math.max(2, Math.round(w / 1.2));
  const us = range(a, b, n);
  for (let i = 0; i < n; i++) {
    pane(f, us[i], v + .03, us[i + 1], v + h, d + out - .06, 2, .15);
    f.box(us[i] - .025, v, us[i] + .025, v + h, d + out - .06, d + out - .02, col, M.METAL, undefined, 'lr');
  }
  // the glazed cheeks
  for (const [u, s] of [[a, -1], [b, 1]]) {
    const q = [[u, v, d], [u, v, d + out], [u, v + h, d + out], [u, v + h, d]];
    f.quad(...(s < 0 ? q : [q[1], q[0], q[3], q[2]]), [[0, 0], [1, 0], [1, 1], [0, 1]], [out / 8, h / 8, .5], M.GLASS, [.15, .4, 0, 0]);
  }
  return f.P(c, v + h - .2, d + out + .8);
}
