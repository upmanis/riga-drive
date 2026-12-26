// Grand Hotel Kempinski Riga: the main front to Teatra iela with the hotel entrance, and the end pavilion round the corner in Valnu iela.
// Measured: both walls from the city's map, roof edge 25.8 m. A street view of the whole front (picture of the owner) was straightened with the
// outline and two street photographs of July 2018: 12 axes, floors, piers, order, windows, parapet and lamps, all about 0.2 m exact.
// From photographs: everything on the front to Teatra iela except what is named below.
// Valnu iela: a panorama of August 2020 shows it only from the side: two bays between piers on consoles over floors 3 to 5, plain axes beside them,
// lanterns, tall openings below. Their exact axes and what fills the openings of the ground floor are guessed.
// Also guessed: the back wall of the western bay of the entrance, depths within about 0.15 m, how the flags hang.
// The name belongs to Kempinski Hotels; it is drawn by us and left out with BRANDS=0.
import { Face } from '../../../../tools/face.mjs';
import { M, hex, sub } from '../../../../tools/geom.mjs';
import * as kit from './kit.mjs';

const { DOOR_DROP, F, H, IRON, P, SURROUND, TRIM, atticPilaster, balusters, hole, ironBalcony, lantern, order, parapet, parts, run } = kit;
const { rustic, scroll, wall, win, wrap } = kit;
const BRANDS = process.env.BRANDS !== '0';
const xz = (f, u, d) => {
  const p = f.P(u, 0, d);
  return [p[0], p[2]];
};
// ---- the name in thin and thick strokes with serifs, letters 1 high
const THIN = .05;
const THICK = .14;
const box4 = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const slant = (x0, y0, x1, y1, w) => [[x0, y0], [x0 + w, y0], [x1 + w, y1], [x1, y1]];
const foot = (x, w, y) => box4(x - .07, y, x + w + .07, y + .045);
const stem = (x, w = THICK) => [box4(x, 0, x + w, 1), foot(x, w, 0), foot(x, w, .955)];
/** part of an oval, thick at its sides and thin above and below; angles in turns, 0 = right, .25 = top */
function oval(cx, cy, rx, ry, t0, t1, n = 14) {
  const out = [];
  const at = (t) => {
    const c = Math.cos(t * 2 * Math.PI);
    const s = Math.sin(t * 2 * Math.PI);
    const w = THIN + (THICK - THIN) * c * c;
    return [[cx + c * rx, cy + s * ry], [cx + c * (rx - w), cy + s * (ry - w)]];
  };
  for (let k = 0; k < n; k++) {
    const [a, b] = at(t0 + (t1 - t0) * k / n);
    const [c, d] = at(t0 + (t1 - t0) * (k + 1) / n);
    out.push([b, a, c, d]);
  }
  return out;
}
const bow = (x, y0, y1, r) => [
  box4(x, y0, x + .16, y0 + THIN),
  box4(x, y1 - THIN, x + .16, y1),
  ...oval(x + .16, (y0 + y1) / 2, r, (y1 - y0) / 2, -.25, .25, 8),
];
const GLYPHS = {
  G: [.86, [...oval(.44, .5, .44, .52, .1, .9), box4(.68, .03, .82, .42), foot(.68, THICK, .4)]],
  R: [.78, [...stem(.07), ...bow(.2, .47, 1, .34), slant(.62, 0, .34, .5, .16), box4(.6, 0, .84, .045)]],
  A: [.86, [slant(.1, 0, .4, 1, THIN), slant(.62, 0, .34, 1, .15), box4(.22, .32, .58, .37), foot(.08, .06, 0), foot(.62, .14, 0)]],
  N: [.86, [...stem(.08, THIN), slant(.68, 0, .08, 1, .15), box4(.76, 0, .81, 1), foot(.76, THIN, .955)]],
  D: [.84, [...stem(.07), box4(.2, 0, .36, THIN), box4(.2, .95, .36, 1), ...oval(.36, .5, .46, .5, -.25, .25, 10)]],
  H: [.88, [...stem(.07), ...stem(.67), box4(.2, .48, .68, .53)]],
  O: [.92, oval(.46, .5, .46, .52, 0, 1, 20)],
  T: [.72, [...stem(.29), box4(0, .95, .72, 1), box4(0, .8, .04, .96), box4(.68, .8, .72, .96)]],
  E: [.66, [...stem(.07), box4(.2, 0, .62, .05), box4(.2, .95, .6, 1), box4(.2, .48, .46, .53),
    box4(.58, .04, .62, .2), box4(.56, .8, .6, .96)]],
  L: [.64, [...stem(.07), box4(.2, 0, .62, .05), box4(.58, .04, .62, .22)]],
  K: [.84, [...stem(.07), slant(.2, .42, .6, 1, .07), slant(.62, 0, .3, .56, .16), box4(.6, 0, .86, .045), box4(.54, .955, .78, 1)]],
  M: [1.02, [...stem(.08, THIN), slant(.46, 0, .1, 1, .14), slant(.48, 0, .84, 1, THIN), ...stem(.82)]],
  P: [.7, [...stem(.07), ...bow(.2, .44, 1, .36)]],
  I: [.32, stem(.09)],
  S: [.6, [...oval(.3, .74, .28, .27, .08, .72, 9), ...oval(.3, .27, .3, .28, -.42, .24, 9)]],
};
const wide = (text, gap) => [...text].reduce((s, c) => s + GLYPHS[c][0] + gap, -gap);
function write(f, text, c, v, h, d, col, gap = .13) {
  let u = c - wide(text, gap) * h / 2;
  for (const ch of text) {
    for (const q of GLYPHS[ch][1]) {
      let p = q.map(([x, y]) => [u + x * h, v + y * h, d]);
      const turn = p.reduce((s, a, i) => s + a[0] * p[(i + 1) % 4][1] - p[(i + 1) % 4][0] * a[1], 0);
      if (turn < 0) p = p.reverse();
      f.quad(...p, null, col, M.GOLD);
    }
    u += (GLYPHS[ch][0] + gap) * h;
  }
}
// ---- the granite portico
const MID = 23.87;
const PIERS = [16.82, 20.35, 27.39, 30.92];
const PIER_W = .76;
const FRONT = .64;
const BACK = -.7;
const P0 = PIERS[0] - PIER_W / 2;
const P1 = PIERS[3] + PIER_W / 2;
const CENTRE = [18.55, 22.12, 25.62, 29.19];
const STEP = .13;
const BEAM = 6.3;
const GRANITE = hex('#7d6253');
const DARK = hex('#594a42');
const BLACK = hex('#1b1c1e');
const GOLD = hex('#d3b36a');
const stoneBox = (f, u0, v0, u1, v1, d0, d1, col, sides) => f.box(u0, v0, u1, v1, d0, d1, col, M.GRANITE, undefined, sides);
function pier(f, c) {
  const w = PIER_W / 2;
  stoneBox(f, c - w - .12, STEP, c + w + .12, .38, BACK, FRONT + .1, GRANITE, 'lrt');
  stoneBox(f, c - w - .06, .38, c + w + .06, .52, BACK, FRONT + .05, GRANITE, 'lrt');
  stoneBox(f, c - w, .52, c + w, BEAM - .26, BACK, FRONT, GRANITE, 'lr');
  stoneBox(f, c - w - .04, BEAM - .26, c + w + .04, BEAM - .16, BACK, FRONT + .04, DARK, 'lrb');
  stoneBox(f, c - w - .1, BEAM - .16, c + w + .1, BEAM, BACK, FRONT + .1, DARK, 'lrb');
}
function granitePortico(ctx, f) {
  const { mesh, ground, lights } = ctx;
  const flat = (v, u0, u1, d0, d1, col, up) => {
    const q = [[u0, v, d1], [u1, v, d1], [u1, v, d0], [u0, v, d0]];
    f.quad(...(up ? q : q.reverse()), [[u0, d1], [u1, d1], [u1, d0], [u0, d0]], col, M.GRANITE);
  };
  PIERS.forEach(c => pier(f, c));
  // one step up to the doors
  stoneBox(f, P0 - .2, 0, P1 + .2, STEP, 0, FRONT + .3, DARK, 'lrt');
  flat(STEP, P0, P1, BACK, 0, DARK, true);
  // back wall between the piers, seen from the street
  const b = new Face(mesh, xz(f, P0, BACK), xz(f, P1, BACK), ground);
  const at = (u) => u - P0;
  const doors = [[STEP, 2.95], [STEP, 2.95], [STEP, 3.45], [STEP, 3.45]];
  const wide = [1.4, 1.4, 1.6, 1.6];
  const holes = CENTRE.flatMap((c, k) => [hole(at(c), doors[k], wide[k]), hole(at(c), F[2])]);
  wall(b, 0, b.L, STEP, BEAM, holes, { col: hex('#b5aa9c'), mat: M.STONE });
  CENTRE.forEach((c, k) => {
    const u = at(c);
    const w = wide[k];
    win(b, u, F[2], { surround: .16 });
    win(b, u, doors[k], { w, surround: k < 2 ? .16 : 0, sill: false, transom: 2.35, kind: 2, col: k < 2 ? TRIM : DARK });
    if (k < 2) return;
    stoneBox(b, u - w / 2 - .32, STEP, u - w / 2, 3.45, 0, .12, DARK, 'lr');
    stoneBox(b, u + w / 2, STEP, u + w / 2 + .32, 3.45, 0, .12, DARK, 'lr');
    stoneBox(b, u - w / 2 - .32, 3.45, u + w / 2 + .32, 3.85, 0, .12, DARK, 'lrtb');
  });
  const m = at(MID);
  b.box(m - .4, STEP, m + .4, 5.5, 0, .16, TRIM, M.PLASTER, undefined, 'lr');
  b.box(m - .46, STEP, m + .46, .5, 0, .22, TRIM, M.PLASTER, undefined, 'lrt');
  b.box(m - .5, 5.5, m + .5, 5.75, 0, .26, TRIM, M.PLASTER, undefined, 'lrb');
  b.box(m - .42, 5.75, m + .42, BEAM, 0, .18, TRIM, M.PLASTER, undefined, 'lr');
  // ceiling, beam with a sunk line, frieze, cornice
  flat(BEAM, P0, P1, BACK, FRONT, TRIM, false);
  stoneBox(f, P0, BEAM, P1, BEAM + .24, 0, FRONT + .03, DARK, 'lrt');
  stoneBox(f, P0, BEAM + .24, P1, 7.3, 0, FRONT, DARK, 'lr');
  wrap(f, [[0, 7.2], [.08, 7.26], [.08, 7.36], [.24, 7.46], [.24, 7.62], [.32, 7.72], [.32, 7.78]], P0, P1, FRONT, { col: DARK, mat: M.GRANITE });
  if (BRANDS) {
    const say = (text, c) => write(f, text, c, 6.66, .43, FRONT + .03, GOLD, .08);
    say('GRAND', 18.85);
    say('HOTEL', 22.07);
    say('KEMPINSKI', 25.75);
    say('RIGA', 29.17);
  }
  for (const c of [PIERS[1], PIERS[2]]) {
    f.box(c - .27, 1.88, c + .27, 2.55, FRONT, FRONT + .04, BLACK, M.METAL);
    if (!BRANDS) continue;
    f.box(c - .06, 2.36, c + .06, 2.46, FRONT + .04, FRONT + .05, TRIM, M.PLASTER);
    f.box(c - .15, 2.24, c + .15, 2.27, FRONT + .04, FRONT + .05, TRIM, M.PLASTER);
    f.box(c - .11, 2.17, c + .11, 2.2, FRONT + .04, FRONT + .05, TRIM, M.PLASTER);
  }
  for (const c of [CENTRE[0], MID, CENTRE[3]]) {
    mesh.box(sub(f.P(c, BEAM - .06, 0), [.12, 0, .12]), [.24, .05, .24], [1, .9, .7], M.LAMP, undefined, 'xXzZy');
    lights.push([...f.P(c, BEAM - .6, .1), .8]);
  }
}
// ---- the pale order over it: floors 3 and 4
const ORDER = { w: .72, d: .64, top: 14.43, deck: 15.6 };
function capital(f, c, rich) {
  const { w, d, top } = ORDER;
  const b = (g, v0, v1, s = 'lrb') => f.box(c - w / 2 - g, v0, c + w / 2 + g, v1, 0, d + g, TRIM, M.PLASTER, undefined, s);
  if (!rich) {
    b(.05, top - .62, top - .55, 'lrtb');
    b(.05, top - .2, top - .12);
    b(.1, top - .12, top);
    f.box(c - .07, top - .45, c + .07, top - .31, d, d + .04, TRIM, M.PLASTER);
    return;
  }
  b(.04, top - .66, top - .6, 'lrtb');
  b(.13, top - .1, top);
  // two rows of leaves and the corner scrolls
  for (const [v0, v1, n, out] of [[top - .6, top - .36, 4, .1], [top - .4, top - .16, 3, .15]]) {
    for (let k = 0; k < n; k++) {
      const u = c - w / 2 + w * (k + .5) / n;
      scroll(f, u, w / n * .8, [[d, v0], [d + out * .4, v0 + .12], [d + out, v1 - .03], [d + out * .8, v1], [d, v1]]);
    }
  }
  for (const s of [-1, 1]) f.box(c + s * w / 2 - .09, top - .26, c + s * w / 2 + .09, top - .1, d - .08, d + .17, TRIM, M.PLASTER);
}
/** The inside of an opening sunk to depth e: back, sides, floor and, if asked, a flat top */
function sunk(f, u0, u1, v0, v1, e, col, lid) {
  const q = (...p) => f.quad(...p, null, col, M.PLASTER);
  q([u0, v0, -e], [u1, v0, -e], [u1, v1, -e], [u0, v1, -e]);
  q([u0, v0, 0], [u0, v0, -e], [u0, v1, -e], [u0, v1, 0]);
  q([u1, v0, -e], [u1, v0, 0], [u1, v1, 0], [u1, v1, -e]);
  q([u0, v0, 0], [u1, v0, 0], [u1, v0, -e], [u0, v0, -e]);
  if (lid) q([u0, v1, -e], [u1, v1, -e], [u1, v1, 0], [u0, v1, 0]);
}
const SPRING = 10.42;
function giantOrder(f) {
  const { w, d, top, deck } = ORDER;
  PIERS.forEach((c, k) => {
    f.box(c - w / 2 - .07, 7.78, c + w / 2 + .07, 8.05, 0, d + .06, TRIM, M.PLASTER, undefined, 'lrt');
    f.box(c - w / 2, 8.05, c + w / 2, top, 0, d, TRIM, M.PLASTER, undefined, 'lr');
    capital(f, c, k === 1 || k === 2);
  });
  const a = PIERS[0] - w / 2;
  const b = PIERS[3] + w / 2;
  wrap(f, [[0, top], [0, top + .16], [.03, top + .16], [.03, top + .32], [.07, top + .36], [.07, top + .4], [0, top + .4], [0, top + .62],
    [.12, top + .68], [.14, top + .78], [.42, top + .82], [.42, top + .98], [.5, deck - .05], [.5, deck]], a, b, d, { bottom: true });
  const n = 56;
  for (let k = 0; k < n; k++) {
    const u = a + (b - a) * (k + .5) / n;
    f.box(u - .06, top + .69, u + .06, top + .8, d + .1, d + .2, TRIM, M.PLASTER, undefined, 'lrb');
  }
  // arched niche in the middle and the sunk panel over it
  const shade = hex('#d2b398');
  sunk(f, MID - .45, MID + .45, 8.73, SPRING, .3, shade, false);
  const pts = f.arc(MID, SPRING, .9, .45, 10);
  for (let k = 0; k + 1 < pts.length; k++) {
    const [p, q] = [pts[k], pts[k + 1]];
    f.quad([p[0], SPRING, -.3], [q[0], SPRING, -.3], [...q, -.3], [...p, -.3], null, shade, M.PLASTER);
    f.quad([...p, -.3], [...q, -.3], [...q, 0], [...p, 0], null, shade, M.PLASTER);
    f.quad([...p, 0], [...q, 0], [q[0], 10.9, 0], [p[0], 10.9, 0], null, kit.PINK, kit.PINK_MAT);
  }
  sunk(f, MID - .3, MID + .3, 12.75, 13.9, .12, shade, true);
}
/** Window of floor 5 between two half columns under a pediment that is open in the middle */
function aedicule(f, c) {
  const { deck } = ORDER;
  const foot = 18.05;
  const e = 18.7;
  const t = (u0, v0, u1, v1, d0, d1, s) => f.box(u0, v0, u1, v1, d0, d1, TRIM, M.PLASTER, undefined, s);
  const q = (...p) => f.quad(...p, null, TRIM, M.PLASTER);
  for (const s of [-1, 1]) {
    const x = c + s * 1.12;
    t(x - .27, deck, x + .27, deck + .2, 0, .42, 'lrt');
    f.m.lathe(f.P(x, deck + .2, .2), [[.21, 0], [.21, .1], [.18, .14], [.155, 2.05], [.18, 2.1], [.21, 2.25]], 10, TRIM, M.PLASTER);
    t(x + s * .32 - .14, deck, x + s * .32 + .14, foot, 0, .12, 'lr');
    // entablature over the column with its own corner
    const a = Math.min(x - s * .27, x + s * .42);
    const b = Math.max(x - s * .27, x + s * .42);
    wrap(f, [[0, foot], [0, foot + .22], [.03, foot + .22], [.03, foot + .42], [.16, foot + .5], [.16, e]], a, b, .4, { bottom: true });
    // sloping half of the pediment
    const o = [c + s * 1.71, e + .005];
    const i = [c + s * .62, e + .62];
    const [l, r] = s < 0 ? [o, i] : [i, o];
    const k = .2;
    const d = .58;
    const up = ([u, v]) => [u, v + k];
    q([...l, d], [...r, d], [...up(r), d], [...up(l), d]);
    q([...up(l), d], [...up(r), d], [...up(r), 0], [...up(l), 0]);
    q([...l, 0], [...r, 0], [...r, d], [...l, d]);
    q([...l, 0], [...l, d], [...up(l), d], [...up(l), 0]);
    q([...r, d], [...r, 0], [...up(r), 0], [...up(r), d]);
    // the field under the slope and its side towards the gap
    const z = .36;
    const g = [i[0], e];
    if (s < 0) {
      q([...o, z], [...g, z], [...i, z], [...i, z]);
      q([...g, z], [...g, 0], [...i, 0], [...i, z]);
    } else {
      q([...g, z], [...o, z], [...i, z], [...i, z]);
      q([...g, 0], [...g, z], [...i, z], [...i, 0]);
    }
  }
  t(c - .9, foot + .05, c + .9, e, 0, .26, 'tb');
  t(c - .72, 17.72, c + .72, 17.82, 0, .16);
  t(c - .13, 17.82, c + .13, foot + .05, 0, .14, 'lr');
}
// ---- globes and flags on the wall
function globe(ctx, f, u, v) {
  const m = ctx.mesh;
  m.tube(f.P(u, v + .22, 0), f.P(u, v + .22, .2), .02, .02, 4, IRON, M.METAL);
  const c = f.P(u, v, .2);
  m.lathe(c, [[.07, .1], [.07, .2], [.02, .24]], 8, IRON, M.METAL);
  m.lathe(c, [[0, -.14], [.09, -.11], [.14, 0], [.1, .1]], 10, [1, .95, .86], M.LAMP);
  ctx.lights.push([...f.P(u, v, .35), .5]);
}
/** flag hanging from a slanting pole; bands: [share, colour] from the pole outwards */
function flag(ctx, f, u, v, lean, bands) {
  const from = [u, v, .1];
  const to = [u + lean, v + 1.8, 1.3];
  const at = (t) => from.map((x, i) => x + (to[i] - x) * t);
  ctx.mesh.tube(f.P(...from), f.P(...to), .022, .016, 5, hex('#3a2f26'), M.WOOD);
  let s = 0;
  const N = 3;
  for (const [share, col] of bands) {
    for (let j = 0; j < N; j++) {
      const a = s + share * j / N;
      const b = s + share * (j + 1) / N;
      const fold = (t) => .07 * Math.sin(t * 17);
      const row = (t, y) => {
        const p = at(.97 - t * .5);
        return [p[0] + fold(t) * (.3 + y) - lean * .3 * t * y, p[1] - y * (1.9 - .3 * t), p[2] - y * (.18 + .25 * (1 - t))];
      };
      for (let k = 0; k < 2; k++) {
        const q = [row(b, (k + 1) / 2), row(a, (k + 1) / 2), row(a, k / 2), row(b, k / 2)];
        // two sides, each moved a little along its own normal
        const e = q[1].map((x, i) => x - q[0][i]);
        const g = q[3].map((x, i) => x - q[0][i]);
        const n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
        const size = Math.hypot(...n);
        const side = (h) => q.map(r => r.map((x, i) => x + h * n[i] / size));
        f.quad(...side(.008), null, col, M.PAINT);
        f.quad(...side(-.008).reverse(), null, col, M.PAINT);
      }
    }
    s += share;
  }
}
function flagHolder(f, u) {
  f.box(u - .06, 3.62, u + .06, 4.35, 0, .06, IRON, M.METAL);
  f.box(u - .22, 3.92, u + .22, 4.02, .03, .14, IRON, M.METAL);
}
// ---- walls
const LEFT = [-33.76, 291.22];
const RIGHT = [3.31, 261.13];
const YARD = [-45.62, 276.47];
const NICHE = 1.04;
const SINK = .12;
const UNDER5 = F[5][0] - DOOR_DROP - .1;
const GATE = [.02, 3.2];
/** Plinth, band and ledge with their gaps; l = 1 when they turn round the left corner */
function lowRuns(f, l, doors, bands, ledges) {
  const strip = (prof, gaps, o) => parts(0, f.L, gaps).forEach(([a, b]) => run(f, prof, a, b, { ...o, l: a ? 0 : l, r: b < f.L ? 0 : 1 }));
  strip(P.plinth, doors, { col: kit.PLINTH, mat: M.GRANITE });
  strip(P.band, bands);
  strip(P.ledge, ledges);
}
/** Closes a window surround from below where it has no sill */
function under(f, c, v) {
  const w = .71 + SURROUND;
  f.quad([c - w, v, 0], [c + w, v, 0], [c + w, v, .075], [c - w, v, .075], null, TRIM, M.PLASTER);
}
const door = (k) => [F[k][0] - DOOR_DROP, F[k][1]];
/** Sunk panel over floors 3 and 4 with balusters, two windows and the balcony of floor 4. The wall needs the hole [c - NICHE, c + NICHE, H.band, top] */
function niche(f, c, top, w) {
  const a = c - NICHE;
  const b = c + NICHE;
  const v0 = H.band;
  const g = new Face(f.m, xz(f, a, -SINK), xz(f, b, -SINK), f.y);
  g.seed = (c * .377) % 1;
  const m = NICHE;
  wall(g, 0, 2 * m, v0, top, [hole(m, F[3]), hole(m, door(4))]);
  const side = [[0, v0], [SINK, v0], [SINK, top], [0, top]];
  f.quad([a, v0, 0], [a, v0, -SINK], [a, top, -SINK], [a, top, 0], side, kit.PINK, kit.PINK_MAT);
  f.quad([b, v0, -SINK], [b, v0, 0], [b, top, 0], [b, top, -SINK], side, kit.PINK, kit.PINK_MAT);
  f.quad([a, top, -SINK], [b, top, -SINK], [b, top, 0], [a, top, 0], null, kit.PINK, M.PLASTER);
  run(g, P.ledge, 0, 2 * m);
  balusters(g, m, w, { d: .22, v0: v0 - .05 });
  win(g, m, F[3], { sill: false });
  under(g, m, F[3][0]);
  win(g, m, door(4), { sill: false });
  ironBalcony(g, m, door(4)[0], { w, d: .6 });
}
function teatra(ctx) {
  const f = new Face(ctx.mesh, LEFT, RIGHT, ctx.ground);
  const L = f.L;
  const mir = (u) => [u, L - u];
  const plain = [4.7, 14.7].flatMap(mir);
  const pair = [8.6, 11.45].flatMap(mir);
  const inner = [CENTRE[1], CENTRE[2]];
  const outer = [CENTRE[0], CENTRE[3]];
  const all = [...plain, ...pair, ...CENTRE];
  const doorGap = pair.map(c => [c - .71 - SURROUND, c + .71 + SURROUND]);
  // grey storeys
  for (const [a, b] of [[0, P0], [P1, L]]) {
    const holes = [...pair.map(c => hole(c, GATE)), ...plain.map(c => hole(c, F[1])), ...[...plain, ...pair].map(c => hole(c, F[2]))];
    rustic(f, a, b, holes.filter(h => h[0] > a && h[1] < b), { l: a ? 0 : 1, r: b < L ? 0 : 1 });
  }
  for (const c of plain) {
    win(f, c, F[1], { sill: false });
    under(f, c, F[1][0]);
    under(f, c, F[3][0]);
  }
  for (const c of pair) win(f, c, GATE, { transom: 2.4, sill: false, kind: 2 });
  for (const c of [...plain, ...pair]) win(f, c, F[2]);
  // pale storeys
  const behind = ORDER.top + .3;
  const long6 = [F[5][1] + 1.3, F[6][1]];
  wall(f, 0, L, H.grey, H.eave, [
    [P0, P1, H.grey, H.band],
    ...pair.map(c => [c - NICHE, c + NICHE, H.band, UNDER5]),
    ...CENTRE.map(c => [c - NICHE, c + NICHE, H.band, behind]),
    [MID - .45, MID + .45, 8.73, 10.9],
    [MID - .3, MID + .3, 12.75, 13.9],
    ...plain.flatMap(c => [3, 4, 5, 6].map(k => hole(c, F[k]))),
    ...pair.flatMap(c => [hole(c, door(5)), hole(c, door(6))]),
    ...CENTRE.map(c => hole(c, F[5])),
    ...outer.map(c => hole(c, door(6))),
    ...inner.map(c => hole(c, long6)),
    ...all.map(c => hole(c, F[7])),
  ]);
  for (const c of plain) for (const k of [3, 4, 5, 6]) win(f, c, F[k], { sill: k > 3 });
  for (const c of pair) {
    niche(f, c, UNDER5, 1.95);
    for (const k of [5, 6]) {
      win(f, c, door(k), { sill: false });
      ironBalcony(f, c, door(k)[0]);
    }
  }
  for (const c of CENTRE) {
    niche(f, c, behind, 1.95);
    win(f, c, F[5], { sill: false });
    under(f, c, F[5][0]);
  }
  for (const c of outer) {
    win(f, c, door(6), { sill: false });
    ironBalcony(f, c, door(6)[0]);
  }
  for (const c of inner) {
    win(f, c, long6, { sill: false });
    aedicule(f, c);
  }
  for (const c of plain) win(f, c, F[7], { sill: false });
  for (const c of [...pair, ...CENTRE]) win(f, c, F[7], { sill: false, surround: .25, d: .06 });
  const attic = [7.17, 10.03, 12.95, 16.9, 20.35].flatMap(mir).concat(MID);
  for (const c of attic) atticPilaster(f, c);
  // mouldings
  lowRuns(f, 1, [...doorGap, [P0, P1]], [[P0, P1]], [...pair, ...CENTRE].map(c => [c - NICHE, c + NICHE]));
  order(f, 0, L, { l: 1, r: 1, foot: false });
  granitePortico(ctx, f);
  giantOrder(f);
  parapet(f, 0, L, [1.15, 2.3].flatMap(mir).concat(attic).sort((a, b) => a - b), { l: 1, r: 1 });
  for (const u of mir(P0 - .22)) f.m.tube(f.P(u, H.ledge, .1), f.P(u, H.architrave, .1), .06, .06, 6, TRIM, M.PLASTER);
  for (const u of [6.2, 12.85].flatMap(mir)) lantern(f, u, 3.6, ctx.lights);
  for (const u of pair) globe(ctx, f, u, 3.42);
  for (const u of mir(10.03)) flagHolder(f, u);
  const red = hex('#8c2233');
  const white = hex('#e9e6e0');
  const blue = hex('#2f55a4');
  flag(ctx, f, 9.88, 3.97, -.6, [[.4, red], [.2, white], [.4, red]]);
  flag(ctx, f, 10.18, 3.97, .4, [[.5, blue], [.5, white]]);
  flag(ctx, f, L - 10.03, 3.97, .45, [[1, hex('#23407f')]]);
  f.box(46.65, 2.76, 47.2, 2.92, .04, .07, hex('#27427d'), M.METAL);
}
function pavilion(ctx) {
  const f = new Face(ctx.mesh, YARD, LEFT, ctx.ground);
  const L = f.L;
  const u0 = (L - kit.PORTICO.w) / 2;
  const u1 = L - u0;
  const half = kit.PORTICO.pier / 2;
  const s = (u1 - u0 - 2 * half) / 2;
  const mid = [u0 + half + s / 2, u1 - half - s / 2];
  const plain = [1.95, L - 1.95];
  const all = [...plain, ...mid];
  rustic(f, 0, L, [...plain.map(c => hole(c, F[1])), ...mid.map(c => hole(c, GATE)), ...all.map(c => hole(c, F[2]))], { r: 1 });
  for (const c of plain) {
    win(f, c, F[1], { sill: false });
    under(f, c, F[1][0]);
    under(f, c, F[3][0]);
  }
  for (const c of mid) win(f, c, GATE, { transom: 2.4, sill: false, kind: 2 });
  for (const c of all) win(f, c, F[2]);
  wall(f, 0, L, H.grey, H.eave, [
    ...plain.flatMap(c => [3, 4, 5, 6].map(k => hole(c, F[k]))),
    ...mid.flatMap(c => [hole(c, F[3]), ...[4, 5, 6].map(k => hole(c, door(k)))]),
    ...all.map(c => hole(c, F[7])),
  ]);
  for (const c of plain) for (const k of [3, 4, 5, 6]) win(f, c, F[k], { sill: k > 3 });
  for (const c of mid) {
    win(f, c, F[3], { sill: false });
    under(f, c, F[3][0]);
    for (const k of [4, 5, 6]) win(f, c, door(k), { sill: false });
    for (const k of [4, 5]) ironBalcony(f, c, door(k)[0], { w: 1.9, d: .5 });
  }
  for (const c of all) win(f, c, F[7], { sill: false });
  for (const c of [3.7, L / 2, L - 3.7]) atticPilaster(f, c);
  parapet(f, 0, L, [1.15, 2.3, 7.05, L - 7.05, L - 2.3, L - 1.15], { l: 1, r: 1 });
  kit.portico(f, u0, u1, 2);
  // below, the wall runs on into the low wing; above it this block ends in a corner
  lowRuns(f, 0, mid.map(c => [c - .71 - SURROUND, c + .71 + SURROUND]), [[u0, u1]], [[u0, u1]]);
  order(f, 0, L, { l: 1, r: 1, foot: false });
  for (const u of [u0 + half, u1 - half]) lantern(f, u, 3.6, ctx.lights);
  for (const u of mid) globe(ctx, f, u, 3.42);
}
export function entrance(ctx) {
  teatra(ctx);
  pavilion(ctx);
}
