// Wheel, tyre and brake disc of the G 63. See gclass.mjs.
import { M, Mesh, MAT, wheelFrom } from './kit.mjs';
import { WR, DARK, ALLOY } from './gclass-lines.mjs';

export function wheel() { // 22 inch, five double spokes, black with bright faces
  const t = new Mesh(), L = (p, n, [mat, col, e]) => t.lathe([0, 0, 0], p, n, col, mat, e), R = WR, RIM = [M.METAL, [.05, .052, .056], [0, 0]];
  L([
    [.262, -.13], [.31, -.146], [.36, -.142], [.386, -.126], [R, -.1], [R, -.05], [R - .007, -.046], [R - .007, -.036], [R, -.032], [R, .032],
    [R - .007, .036], [R - .007, .046], [R, .05], [R, .1], [.386, .126], [.36, .142], [.31, .146], [.288, .138], [.282, .126],
  ], 48, MAT.tyre);
  L([[.283, .126], [.281, .136], [.272, .135], [.264, .115]], 48, ALLOY);
  L([[.264, .115], [.256, .04], [.254, -.08]], 48, RIM);
  L([[.256, -.04], [0, -.04]], 24, DARK);
  L([[.2, -.012], [.2, .012], [.09, .012]], 32, MAT.grey); // brake disc
  L([[.07, .02], [.068, .085], [.058, .095], [.036, .097], [.033, .101], [0, .102]], 24, RIM);
  for (let g = 0; g < 5; g++) for (const h of [-1, 1]) {
    const b = g / 5 * Math.PI * 2 + Math.PI / 2, d = [Math.cos(b), Math.sin(b)], n = [-d[1], d[0]];
    const S = [[.045, .02, .018, .09], [.11, .03, .017, .098], [.18, .045, .017, .108], [.235, .062, .02, .116], [.268, .075, .026, .122]];
    const p = (j, q, dy) => { const [r, o, w, y] = S[j], v = h * o + q * w; return [d[0] * r + n[0] * v, y + dy, d[1] * r + n[1] * v]; };
    const Q = (a, b, c, e, mat) => t.quad(a, b, c, e, null, mat[1], mat[0], mat[2]);
    for (let j = 0; j + 1 < S.length; j++) {
      Q(p(j, .7, 0), p(j + 1, .7, 0), p(j + 1, -.7, 0), p(j, -.7, 0), ALLOY);
      Q(p(j, 1, -.01), p(j + 1, 1, -.01), p(j + 1, .7, 0), p(j, .7, 0), RIM);
      Q(p(j, -.7, 0), p(j + 1, -.7, 0), p(j + 1, -1, -.01), p(j, -1, -.01), RIM);
      Q(p(j, 1, -.055), p(j + 1, 1, -.055), p(j + 1, 1, -.01), p(j, 1, -.01), RIM);
      Q(p(j, -1, -.01), p(j + 1, -1, -.01), p(j + 1, -1, -.055), p(j, -1, -.055), RIM);
    }
  }
  return wheelFrom(t);
}

