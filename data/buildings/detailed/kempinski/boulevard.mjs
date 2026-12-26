// Grand Hotel Kempinski Riga, the long front on Aspazijas bulvaris: two pavilions and the middle part with its giant pilasters, up to the parapet.
// Measured: ends of the pavilions (kinks of the map outline), roof edge 25.8 m; window axes, storeys and mouldings from a street photograph of July 2018
// taken at the Teatra iela crossing, by working out its camera. The middle wall stands about 0.9 m behind the pavilions, the seven bays of pilasters
// in front of it reach the outline again. Heights are good to about 0.2 m, places along the front to about 0.5 m.
// From photographs: shapes, colours, balconies, lanterns, the stone portal, the niches. The far pavilion is seen only from the side; it is built as the
// mirror image of the near one, which fits all that shows. Guessed: the 6 m of wall between each pavilion and the pilasters, hidden in every photograph,
// the doors inside the portals, and what is behind the tall windows. Left out: a small sign beside the portal, which could not be read.
import { Face } from '../../../../tools/face.mjs';
import { M, hex } from '../../../../tools/geom.mjs';
import * as K from './kit.mjs';

const { F, H, TRIM, PLINTH, PINK, hole } = K;
const STONE = hex('#c3b8ac'); // smooth pale stone of the ground floor in the middle
const GRANITE = hex('#4a3a34'); // portal
const BACK = 0.9; // the middle wall behind the outline

const CORNER = [3.31, 261.13]; // Teatra iela
const NEAR = [-8.37, 246.95]; // end of the pavilion at Teatra iela
const FAR = [-46.1, 200.66]; // start of the other pavilion
const END = [-57.65, 186.49];

const xz = p => [p[0], p[2]];
/** The same wall, d metres further out */
const shifted = (f, d) => new Face(f.m, xz(f.P(0, 0, d)), xz(f.P(f.L, 0, d)), f.y);

const AXES = [-5.2, -1.37, 1.37, 5.2];
const PORTAL = { half: 2.75, open: 2.1, top: 3.95, door: 3.42 };

function portal(f, c, lights) {
  const { half, open, top, door } = PORTAL;
  const box = (a, b, y0, y1, d0, d1, s) => f.box(a, y0, b, y1, d0, d1, GRANITE, M.GRANITE, undefined, s);
  box(c - half, c - open, 0, top, -0.7, 0.22, 'lr');
  box(c + open, c + half, 0, top, -0.7, 0.22, 'lr');
  box(c - open, c + open, door, top, -0.7, 0.22, 'b');
  box(c - half - 0.08, c + half + 0.08, top, top + 0.16, 0, 0.34, 'lrtb');
  f.quad([c - open, 0.02, 0.22], [c + open, 0.02, 0.22], [c + open, 0.02, -0.7], [c - open, 0.02, -0.7], null, GRANITE, M.GRANITE);
  const n = 4;
  const w = 2 * open / n;
  const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const bar = (a, b, y0, y1, s) => f.box(a, y0, b, y1, -0.7, -0.62, K.FRAME, M.METAL, undefined, s);
  for (let k = 0; k < n; k++) {
    const a = c - open + k * w;
    const b = a + w;
    f.quad([a, 0.02, -0.7], [b, 0.02, -0.7], [b, door, -0.7], [a, door, -0.7], uv, [w / 8, door / 8, 0.5], M.GLASS, [0, 0.21 + k * 0.17, 0, 0]);
    bar(a, a + 0.08, 0.02, door, 'r');
    bar(b - 0.08, b, 0.02, door, 'l');
    bar(a + 0.08, b - 0.08, 0.02, 0.3, 't');
    bar(a + 0.08, b - 0.08, 2.4, 2.5, 'tb');
  }
  for (const s of [-0.16, 0.16]) f.box(c + s - 0.02, 0.7, c + s + 0.02, 2, -0.62, -0.55, K.SILL, M.CHROME);
  const p = f.P(c, 3.2, 0.3);
  lights.push([p[0], p[1], p[2], 1.5]);
  for (const s of [-7, -3.35, 3.35, 7]) K.lantern(f, c + s, 4.15, lights);
}

/** One pavilion on the wall f; corner: -1 or 1 = the side of f where the street corner is */
function pavilion(f, corner, lights) {
  const c = f.L / 2;
  const u0 = c - K.PORTICO.w / 2;
  const u1 = c + K.PORTICO.w / 2;
  const { half, top } = PORTAL;
  const outer = [AXES[0], AXES[3]];
  const inner = [AXES[1], AXES[2]];
  const all = k => AXES.map(a => hole(c + a, F[k]));
  K.rustic(f, 0, f.L, [...outer.map(a => hole(c + a, F[1])), ...all(2), [c - half, c + half, 0, top]], { l: 1, r: 1 });
  for (const a of outer) K.win(f, c + a, F[1]);
  for (const a of AXES) K.win(f, c + a, F[2]);
  portal(f, c, lights);

  const drop = ([b, t]) => [b - K.DOOR_DROP, t];
  const rows = [
    [F[3], F[3]],
    [drop(F[4]), drop(F[4])],
    [F[5], drop(F[5])],
    [F[6], [K.PORTICO.deck + 0.04, F[6][1]]],
  ];
  const holes = rows.flatMap(([o, i]) => [...outer.map(a => hole(c + a, o)), ...inner.map(a => hole(c + a, i))]);
  K.wall(f, 0, f.L, H.grey, H.eave, [...holes, ...all(7)]);
  rows.forEach(([o, i], k) => {
    for (const a of outer) K.win(f, c + a, o, { sill: k !== 1 });
    for (const a of inner) K.win(f, c + a, i, { sill: k === 0 });
  });
  for (const a of AXES) K.win(f, c + a, F[7], { surround: 0.2, sill: false });
  for (const a of outer) {
    K.balusters(f, c + a);
    K.ironBalcony(f, c + a, F[4][0] - K.DOOR_DROP - 0.02);
  }
  for (const a of K.portico(f, u0, u1)) {
    K.ironBalcony(f, a, F[4][0] - K.DOOR_DROP - 0.02, { d: 0.6 });
    K.ironBalcony(f, a, F[5][0] - K.DOOR_DROP - 0.02, { d: 0.6 });
  }
  for (const a of [-3, 0, 3]) K.atticPilaster(f, c + a);
  K.order(f, 0, f.L, { gaps: [[u0, u1]], doors: [[c - half, c + half]] });
  const street = c + corner * f.L / 2;
  const posts = [c - corner * 8.2, c - corner * 6, c - 3, c, c + 3, street - corner * 2.3, street - corner * 1.15];
  K.parapet(f, 0, f.L, posts);
}

const BAYS = 7;
const BAY = 6.84;
const ORDER = { half: 0.36, base: 7.5, top: 13.7, roof: 15.72 };

/** A giant pilaster of the upper storeys with its scroll capital; back = how deep its sides go */
function pilaster(q, c, back) {
  const { half, base, top } = ORDER;
  const box = (e, v0, v1, d, s) => q.box(c - half - e, v0, c + half + e, v1, -back, d, TRIM, M.PLASTER, undefined, s);
  box(0.06, base, base + 0.35, 0.06, 'lrt');
  box(0, base + 0.35, top - 0.5, 0, 'lr');
  box(0.05, top - 0.72, top - 0.66, 0.05, 'lrtb');
  box(0.02, top - 0.5, top - 0.14, 0.04, 'lrb');
  box(0.14, top - 0.14, top - 0.01, 0.14, 'lrtb');
  for (const s of [-1, 1]) {
    const u = c + s * (half + 0.02);
    const p = q.P(u, top - 0.27, -0.12);
    const r = q.P(u, top - 0.27, 0.12);
    q.m.tube(p, r, 0.13, 0.13, 8, TRIM, M.PLASTER);
    const rim = Array.from({ length: 9 }, (_, k) => [u + Math.cos(k * Math.PI / 4) * 0.13, top - 0.27 + Math.sin(k * Math.PI / 4) * 0.13, 0.12]);
    for (let k = 0; k < 8; k += 2) q.quad([u, top - 0.27, 0.12], rim[k], rim[k + 1], rim[k + 2], null, TRIM, M.PLASTER);
  }
}

/** Ground floor of one bay: tall window in a wide frame, small windows above. q lies on the outline, g on the stone 0.2 m behind it. */
function shopBay(g, a, b) {
  const c = (a + b) / 2;
  const W = 2.5;
  const top = 4.75;
  const small = [-2.33, -0.78, 0.78, 2.33].map(x => c + x);
  const holes = [[c - W / 2, c + W / 2, 0.62, top], ...small.map(x => hole(x, [6.02, 6.64], 0.56))];
  K.wall(g, a, b, 0, 6.9, holes, { col: STONE, mat: M.PLASTER });
  K.win(g, c, [0.62, top], { w: W, dp: 0.34, d: 0.12, surround: 0.36, transom: 3.5, kind: 2 });
  g.box(c - W / 2 - 0.46, top + 0.4, c + W / 2 + 0.46, top + 0.52, 0, 0.24, TRIM, M.PLASTER);
  g.box(c - W / 2 - 0.4, top + 0.18, c + W / 2 + 0.4, top + 0.24, 0.12, 0.17, TRIM, M.PLASTER, undefined, 'tb');
  for (const x of small) K.win(g, x, [6.02, 6.64], { w: 0.56, dp: 0.25, surround: 0, leaves: 1, sill: false });
  g.box(a, 0, b, 0.5, 0, 0.12, PLINTH, M.GRANITE, undefined, 't');
  K.run(g, [[0, 5.45], [0.06, 5.45], [0.06, 5.6], [0.16, 5.74], [0.16, 5.86], [0, 5.9]], a, b);
}

/** Arched niche between the two windows of a bay on floor 3; r = half its width. The wall has a hole [c - r, c + r, v0, v1 + r + 0.05] for it. */
function niche(g, c, v0, v1, r) {
  const n = 8;
  const deep = 0.22;
  const arc = Array.from({ length: n + 1 }, (_, k) => [c - Math.cos(k * Math.PI / n) * r, v1 + Math.sin(k * Math.PI / n) * r]);
  const line = [[c - r, v0], ...arc, [c + r, v0]];
  for (let k = 0; k + 1 < line.length; k++) {
    const [p, q] = [line[k], line[k + 1]];
    g.quad([...p, 0], [...p, -deep], [...q, -deep], [...q, 0], null, TRIM, M.PLASTER);
  }
  for (let k = 0; k < n; k++) {
    const [p, q] = [arc[k], arc[k + 1]];
    const lid = v1 + r + 0.05;
    g.quad([...p, 0], [...q, 0], [q[0], lid, 0], [p[0], lid, 0], null, PINK, K.PINK_MAT);
    g.quad([p[0], v0, -deep], [q[0], v0, -deep], [...q, -deep], [...p, -deep], null, TRIM, M.PLASTER);
  }
  g.quad([c - r, v0, 0], [c + r, v0, 0], [c + r, v0, -deep], [c - r, v0, -deep], null, TRIM, M.PLASTER);
}

function middle(w, q) {
  const { half, base, top, roof } = ORDER;
  const c = w.L / 2;
  const a0 = c - BAY * BAYS / 2 - half;
  const a1 = c + BAY * BAYS / 2 + half;
  const axes = Array.from({ length: 16 }, (_, k) => c + (k - 7.5) * BAY / 2);
  const between = axes.slice(1).map((u, k) => (u + axes[k]) / 2);
  const ends = [axes[0], axes[15]];

  // pavement between the outline and the wall behind it
  for (const [p, r] of [[0, a0], [a1, w.L]]) {
    w.quad([p, 0.02, BACK], [r, 0.02, BACK], [r, 0.02, 0], [p, 0.02, 0], [[p, 0], [r, 0], [r, BACK], [p, BACK]], hex('#8f8b85'), M.STONE);
  }

  // the plain pieces beside the pilasters
  const side = ends.flatMap(u => [1, 2, 3, 4].map(k => hole(u, F[k])));
  for (const [p, r] of [[0, a0], [a1, w.L]]) {
    K.rustic(w, p, r, side);
    K.wall(w, p, r, H.grey, roof, side);
  }
  for (const u of ends) for (const k of [1, 2, 3, 4]) K.win(w, u, F[k]);

  // floors 5 to 7 above the entablature
  const door = [F[6][0] - 0.65, F[6][1]];
  const holes = axes.flatMap(u => [hole(u, F[5]), hole(u, door), hole(u, F[7])]);
  K.wall(w, 0, w.L, roof, H.eave, holes);
  for (const u of axes) {
    K.win(w, u, F[5], { sill: false });
    K.win(w, u, door, { sill: false });
    K.win(w, u, F[7], { surround: 0.2, sill: false });
    K.ironBalcony(w, u, door[0] - 0.02);
  }
  for (const u of between) K.atticPilaster(w, u, 0.5);
  for (const k of [2, 8, 12]) w.m.tube(w.P(between[k], roof, 0.1), w.P(between[k], 21.2, 0.1), 0.06, 0.06, 6, TRIM, M.METAL);
  K.order(w, 0, w.L, { l: -1, r: -1, foot: false });
  K.parapet(w, 0, w.L, between, { l: -1, r: -1 });
  for (const [p, r, l, m] of [[0, a0, -1, 0], [a1, w.L, 0, -1]]) {
    K.run(w, K.P.plinth, p, r, { l, r: m, col: PLINTH, mat: M.GRANITE });
    K.run(w, K.P.band, p, r, { l, r: m });
    K.run(w, K.P.ledge, p, r, { l, r: m });
  }

  // ground floor: pilasters 0.2 m before the stone, up to the outline
  const lines = Array.from({ length: BAYS + 1 }, (_, k) => c + (k - BAYS / 2) * BAY);
  const last = lines.length - 1;
  lines.forEach((u, k) => {
    const back = k === 0 || k === last ? BACK : 0.2;
    const box = (e, v0, v1, d, s, col = TRIM, mat = M.PLASTER) => q.box(u - half - e, v0, u + half + e, v1, -back, d, col, mat, undefined, s);
    box(0.08, 0, 0.55, 0.06, 'lrt', PLINTH, M.GRANITE);
    box(0.05, 0.55, 0.95, 0.05, 'lrt');
    box(0, 0.95, 6.9, 0, 'lr');
    box(0.05, 5.1, 5.18, 0.05, 'lrtb');
    box(0.06, 5.45, 5.62, 0.06, 'lrb');
    box(0.14, 5.62, 5.88, 0.14, 'lrtb');
  });
  const stone = shifted(q, -0.2);
  for (let k = 0; k < BAYS; k++) shopBay(stone, lines[k] + half, lines[k + 1] - half);

  // the cornice above it, a little further out over each pilaster
  const prof = [[0, 6.8], [0.08, 6.84], [0.08, 6.95], [0.3, 7.12], [0.42, 7.14], [0.42, 7.3], [0.5, 7.42], [0, base]];
  K.wrap(w, prof, a0, a1, BACK - 0.1, { bottom: true });
  for (const u of lines) K.wrap(q, prof.map(([d, v]) => [d, v + 0.012]), u - half, u + half, 0.03, { top: false });

  // floors 3 and 4 between the giant pilasters
  const g = shifted(q, -0.5);
  const inner = axes.slice(1, 15);
  const f4 = [F[4][0] - K.DOOR_DROP, 13.5];
  const R = 0.36;
  const N = [F[3][0], 9.95];
  const middles = lines.slice(0, BAYS).map(u => u + BAY / 2);
  const cut = middles.map(u => [u - R, u + R, N[0], N[1] + R + 0.05]);
  K.wall(g, a0 + 0.1, a1 - 0.1, base, top, [...inner.flatMap(u => [hole(u, F[3]), hole(u, f4)]), ...cut]);
  for (const u of middles) niche(g, u, N[0], N[1], R);
  for (const u of inner) {
    K.win(g, u, F[3], { sill: false });
    K.win(g, u, f4, { sill: false, surround: 0.1 });
    K.ironBalcony(g, u, f4[0] - 0.02, { d: 0.5 });
    g.box(u - 0.9, base, u + 0.9, F[3][0] - 0.12, 0, 0.36, TRIM, M.PLASTER, undefined, 'lr');
    g.box(u - 0.98, F[3][0] - 0.12, u + 0.98, F[3][0] - 0.02, 0, 0.44, K.SILL, M.METAL);
    g.box(u - 0.24, base + 0.42, u + 0.24, base + 0.86, 0.36, 0.41, PINK, M.PLASTER);
  }
  lines.forEach((u, k) => pilaster(q, u, k === 0 || k === last ? BACK : 0.5));

  // the entablature, with its dentils
  const low = [[0, top], [0, top + 0.35], [0.05, top + 0.35], [0.05, top + 0.72], [0.14, top + 0.82], [0.14, top + 1.18]];
  const high = [[0.32, top + 1.36], [0.32, top + 1.5], [0.56, top + 1.6], [0.56, top + 1.78], [0.66, roof - 0.06], [0, roof]];
  K.wrap(w, [...low, ...high], a0, a1, BACK, { bottom: true });
  const n = Math.round((a1 - a0) / 0.42);
  for (let k = 0; k < n; k++) {
    const u = a0 + (a1 - a0) * (k + 0.5) / n;
    q.box(u - 0.1, top + 0.98, u + 0.1, top + 1.18, 0.14, 0.24, TRIM, M.PLASTER, undefined, 'lb');
  }
}

export function boulevard(ctx) {
  const { mesh, ground } = ctx;
  pavilion(new Face(mesh, CORNER, NEAR, ground), -1, ctx.lights);
  pavilion(new Face(mesh, FAR, END, ground), 1, ctx.lights);
  const line = new Face(mesh, NEAR, FAR, ground);
  const wall = shifted(line, -BACK);
  middle(wall, line);
  const a = xz(wall.P(0, 0, 0));
  const b = xz(wall.P(wall.L, 0, 0));
  for (const [p, q, l, r] of [[NEAR, a, 1, -1], [b, FAR, -1, 1]]) {
    const f = new Face(mesh, p, q, ground);
    K.rustic(f, 0, f.L, [], { l: Math.max(0, l), r: Math.max(0, r) });
    K.wall(f, 0, f.L, H.grey, H.eave);
    K.order(f, 0, f.L, { l, r });
    K.parapet(f, 0, f.L, [], { l, r });
  }
}
