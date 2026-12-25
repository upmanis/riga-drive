// Plates and signs on brackets that lacplesa-43, lacplesa-47 and caka-39 have in common.
import { M, hex, mul } from '../../../../tools/geom.mjs';
import { drawn } from '../../../../tools/drawn.mjs';

/** A metal plate with a thin border line near its edge; the lettering r fills the inside. */
export function framed(f, [u0, v0, u1, v1], d, ground, line, r) {
  f.box(u0, v0, u1, v1, d, d + .02, ground, M.METAL);
  f.wall(u0 + .012, v0 + .012, u1 - .012, v1 - .012, line, M.METAL, undefined, d + .024);
  f.decal(u0 + .02, v0 + .02, u1 - .02, v1 - .02, d + .028, r);
}
/** A round plate of radius r. back: colour of the back, for one that hangs free. */
export function disc(f, u, v, r, d, col, back) {
  for (let k = 0; k < 10; k++) { // strips from side to side
    const a = -Math.PI / 2 + k * Math.PI / 10, b = a + Math.PI / 10, x0 = Math.cos(a) * r, x1 = Math.cos(b) * r;
    const y0 = v + Math.sin(a) * r, y1 = v + Math.sin(b) * r;
    f.quad([u - x0, y0, d], [u + x0, y0, d], [u + x1, y1, d], [u - x1, y1, d], null, col, M.METAL);
    if (back) f.quad([u + x0, y0, d - .02], [u - x0, y0, d - .02], [u - x1, y1, d - .02], [u + x1, y1, d - .02], null, back, M.METAL);
  }
}
/** "No entry": red with a white rim and bar. */
export function noEntry(f, u, v, r, d) {
  const white = hex('#e8e8e6');
  disc(f, u, v, r, d - .005, white, hex('#7f8588'));
  disc(f, u, v, r * .93, d, hex('#b3202a'));
  f.box(u - r * .73, v - r * .17, u + r * .73, v + r * .17, d, d + .008, white, M.METAL);
}
/** The painted sign r on a board that stands square to the wall, on both sides. u0, u1: its two faces; d0, d1: from the wall outwards. */
export function onBoth(f, u0, u1, v0, v1, d0, d1, r) {
  const S = 2048, p = .75, [x, y, w, h] = r, l = (x + p) / S, q = (x + w - p) / S, t = (y + p) / S, b = (y + h - p) / S, uv = [[l, b], [q, b], [q, t], [l, t]];
  f.quad([u1, v0, d1], [u1, v0, d0], [u1, v1, d0], [u1, v1, d1], uv, drawn(r), M.SIGNTEX, [0, 0, 0, 0]);
  f.quad([u0, v0, d0], [u0, v0, d1], [u0, v1, d1], [u0, v1, d0], uv, drawn(r), M.SIGNTEX, [0, 0, 0, 0]);
}
/** Dormer with a gable. c: middle, w: width, v0 to v1: its window, d: how far it stands out. */
export function dormer(f, c, w, v0, v1, d, col, frame) {
  const post = w * .19, g = d - .12, l = c - w / 2 + post, r = c + w / 2 - post;
  f.box(c - w / 2, v0 - .1, l, v1 + .12, 0, d, col, M.PLASTER);
  f.box(r, v0 - .1, c + w / 2, v1 + .12, 0, d, col, M.PLASTER);
  f.box(l, v1, r, v1 + .12, 0, d, col, M.PLASTER);
  f.box(l, v0 - .1, r, v0, 0, d + .04, col, M.PLASTER);
  for (const u of [c - w / 2 + post / 2, c + w / 2 - post / 2]) f.box(u - post * .28, v0 + .1, u + post * .28, v1 - .12, d, d + .03, mul(col, 1.08), M.PLASTER);
  f.box(c - w / 2 - .06, v1 + .12, c + w / 2 + .06, v1 + .34, 0, d + .05, col, M.PLASTER);
  f.seed = (f.seed * 5.3 + .29) % 1;
  f.quad([l, v0, g], [r, v0, g], [r, v1, g], [l, v1, g], [[0, 0], [1, 0], [1, 1], [0, 1]], [.12, .23, 0], M.GLASS, [0, f.seed, 0, 0]);
  f.box(c - .03, v0, c + .03, v1, g, g + .05, frame, M.WOOD);
  f.box(l, v0 + (v1 - v0) * .62, r, v0 + (v1 - v0) * .62 + .06, g, g + .05, frame, M.WOOD);
  f.pediment(c, w + .5, v1 + .34, .45, d + .22, col);
}
