// VAZ-2106 (1976 to 2006). The skin is one half of the car: a plan outline carried up from the sill to the shoulder, a deck for bonnet and boot, and a cabin
// between a loop at the waist and one at the roof. Windows, lamps and trim are cut into it, so nothing can flicker; `crease` draws the shut lines as soft folds
// in the paint, without dark strips. Chrome, bumpers, lamps and slats are parts of their own.
import earcut from 'earcut';
import { Mesh, Soup, MAT, box, cr, curve, hex, mir, mix, norm, plate, smooth, tube, wheelFrom } from './kit.mjs';
import { cutFace, openDoors } from './doors.mjs';
export const SPEC = {
  id: 'vaz2106', name: 'VAZ-2106', length: 4.166, width: 1.611, height: 1.44, front: 1.872, rear: 2.294, axle: 1.212, track: 1.345, wheelR: .288, mass: 1045,
};
const AX = SPEC.axle, WR = SPEC.wheelR, PAINT = MAT.paint(hex('#cdbb93')), BLACK = MAT.black, CHROME = MAT.chrome, RAIL = [CHROME[0], [.5, .51, .53], [0, 0]], FLOOR = .27;

// ---- lines ----
/** outermost outline from above, rear centre to front centre: [x, z] */
const PLAN = cr([
  [0, -2.232], [.35, -2.23], [.6, -2.222], [.7, -2.2], [.752, -2.13], [.772, -1.95], [.788, -1.6], [.799, -1], [.8055, -.3], [.8055, .3], [.8, .9],
  [.79, 1.4], [.776, 1.66], [.755, 1.75], [.7, 1.795], [.6, 1.81], [.3, 1.818], [0, 1.82],
], 5);
const across = (l, i) => {
  const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return i === 0 ? [0, -1] : i === l.length - 1 ? [0, 1] : [(b[1] - a[1]) / d, (a[0] - b[0]) / d];
};
const OUT = PLAN.map((_, i) => across(PLAN, i));
/** how far the side lies inside the outline at a height, up to the fold of the shoulder */
const tuck = curve([[.2, .05], [.3, .022], [.45, .005], [.6, 0], [.75, .005], [.9, .016]]);
/** height of the wings from the boot to the nose */
const wing = curve([[-2.23, .885], [-2.1, .9], [-1.5, .922], [-.6, .932], [.7, .93], [1.3, .902], [1.6, .88], [1.75, .862], [1.82, .835]]);
const deck = (x, z) => {
  const power = .012 * smooth(.4, .3, Math.abs(x)) * smooth(.8, 1.05, z) * smooth(1.82, 1.6, z);
  return wing(z) + .03 * (1 - (x / .76) ** 2) + power;
};
const LID = .045, FOLD = .034;
const lid = PLAN.map((p, i) => [Math.max(0, p[0] - OUT[i][0] * LID), p[1] - OUT[i][1] * LID]);
const FOOT = [
  [0, -1.5], [.3, -1.49], [.55, -1.46], [.66, -1.42], [.712, -1.33], [.732, -1.1], [.738, -.7], [.74, -.2], [.736, .3], [.724, .56], [.688, .68],
  [.6, .725], [.3, .772], [0, .785],
];
const HEAD = [
  [0, -1.05], [.28, -1.04], [.46, -1.02], [.525, -.99], [.562, -.92], [.577, -.8], [.587, -.5], [.59, -.2], [.584, .05], [.566, .17], [.535, .225],
  [.46, .25], [.25, .28], [0, .29],
];
const foot = cr(FOOT, 3), head = cr(HEAD, 3), roof = (x, z) => 1.44 - .05 * (Math.abs(x) / .585) ** 2.6 - .042 * Math.abs((z + .38) / .665) ** 2.6;

// ---- cutting ----
const zy = v => [v[2], v[1]], xy = v => [v[0], v[1]], xz = v => [v[0], v[2]];
const area = l => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const parts = l => {
  const t = earcut(l.flat()), o = [];
  for (let i = 0; i < t.length; i += 3) {
    const q = [l[t[i]], l[t[i + 1]], l[t[i + 2]]];
    if (Math.abs(area(q)) > 1e-9) o.push(area(q) > 0 ? q : q.reverse());
  }
  return o;
};
const span = l => [0, 1].map(k => [Math.min(...l.map(p => p[k])), Math.max(...l.map(p => p[k]))]);
const meet = (a, b) => [0, 1].every(k => a[k][0] < b[k][1] && b[k][0] < a[k][1]);
/** Cuts a face [x, 0, z] along a loop that bulges outwards everywhere, from the rear round the side to the front: [what lies inside, the pieces outside] */
const trim = (face, loop) => {
  const l = loop.map(p => p.length > 2 ? xz(p) : p), out = [];
  let f = face;
  for (let k = 0; k + 1 < l.length && f; k++) {
    const [a, b] = [l[k], l[k + 1]], d = f.map(p => (b[0] - a[0]) * (p[2] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])), I = [], O = [];
    if (d.every(v => v >= -1e-9)) continue;
    f.forEach((p, i) => {
      const j = (i + 1) % f.length;
      if (d[i] >= 0) I.push(p);
      if (d[i] <= 0) O.push(p);
      if (d[i] * d[j] < 0) { const c = p.map((v, q) => mix(v, f[j][q], d[i] / (d[i] - d[j]))); I.push(c); O.push(c); }
    });
    if (O.length > 2) out.push(O);
    f = I.length > 2 ? I : null;
  }
  return [f, out];
};
/** Pieces of the skin: corners [x, y, z, normal], and a material. */
class Skin {
  constructor() { this.f = []; }
  /** rows of points from below to above, each from the rear to the front */
  grid(rows, mat) {
    const at = (j, i) => rows[Math.min(rows.length - 1, Math.max(0, j))][Math.min(rows[0].length - 1, Math.max(0, i))];
    const V = rows.map((r, j) => r.map((p, i) => {
      const u = at(j + 1, i).map((v, k) => v - at(j - 1, i)[k]), w = at(j, i + 1).map((v, k) => v - at(j, i - 1)[k]);
      const n = norm([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
      if (p[0] < 1e-6) n[0] = 0;
      return [...p, ...norm(n)];
    }));
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[0].length; i++) this.f.push({ p: [V[j][i], V[j + 1][i], V[j + 1][i + 1], V[j][i + 1]], mat });
    return this;
  }
  /** a height for each place, inside `edge` and outside `hole` */
  sheet(h, edge, hole, zs, mat) {
    const top = ([x, , z]) => { const e = .004, n = norm([(h(x - e, z) - h(x + e, z)) / 2 / e, 1, (h(x, z - e) - h(x, z + e)) / 2 / e]); return [x, h(x, z), z, ...n]; };
    for (let k = 0; k + 1 < zs.length; k++) for (let x = 0; x < .8; x += .08) {
      const cell = [[x, 0, zs[k]], [x, 0, zs[k + 1]], [x + .08, 0, zs[k + 1]], [x + .08, 0, zs[k]]], [inn] = trim(cell, edge);
      for (const g of inn ? hole ? trim(inn, hole)[1] : [inn] : []) this.f.push({ p: g.map(top), mat });
    }
    return this;
  }
  /** Gives everything inside an outline another material; null makes a hole. `on` picks the faces by their direction. */
  fill(at, outline, mat, on = () => true, turn = null) {
    const T = parts(outline).map(t => [t, span(t)]), out = [];
    for (const f of this.f) {
      const s = span(f.p.map(at)), t = on(f.p[0].slice(3), f) ? T.filter(q => meet(q[1], s)) : [];
      if (!t.length) { out.push(f); continue; }
      const [a, b] = cutFace(f.p, t.map(q => q[0]), at);
      if (!a.length) { out.push(f); continue; }
      for (const p of b) out.push({ p, mat: f.mat });
      if (mat !== null) for (const p of a) out.push({ p: turn ? p.map(turn) : p, mat: mat ?? f.mat });
    }
    this.f = out;
    return this;
  }
  /** a shut line: the paint turns in towards it from both sides */
  crease(at, line, on, w = .006) {
    for (let k = 0; k + 1 < line.length; k++) {
      const [a, b] = [line[k], line[k + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(a[1] - b[1]) / l, (b[0] - a[0]) / l];
      for (const s of [1, -1]) {
        const o = [n[0] * w * s, n[1] * w * s], d = at === zy ? [0, -n[1] * s, -n[0] * s] : at === xy ? [-n[0] * s, -n[1] * s, 0] : [-n[0] * s, 0, -n[1] * s];
        const bend = v => [...v.slice(0, 3), ...norm([v[3] + d[0] * 1.1, v[4] + d[1] * 1.1, v[5] + d[2] * 1.1])];
        this.fill(at, [a, b, [b[0] + o[0], b[1] + o[1]], [a[0] + o[0], a[1] + o[1]]], undefined, on, bend);
      }
    }
    return this;
  }
  into(m) {
    for (const { p, mat: [mat, col, e] } of this.f) for (const s of [1, -1]) {
      const q = p.map(v => m.vert([v[0] * s, v[1], v[2]], norm([v[3] * s, v[4], v[5]]), [v[2], v[1]], col, mat, e));
      if (s < 0) q.reverse();
      for (let k = 1; k + 1 < q.length; k++) m.tri(q[0], q[k], q[k + 1]);
    }
  }
}
const beside = n => n[0] > .5, before = n => n[2] > .4, behind = n => n[2] < -.4;
const ring = (z, y, r, a = 0, b = Math.PI * 2, n = 28) => Array.from({ length: n + (b - a < 6.28 ? 1 : 0) }, (_, k) => [
  z + Math.cos(a + (b - a) * k / n) * r, y + Math.sin(a + (b - a) * k / n) * r,
]);
const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
/** an outline made wider by d */
const grow = (l, d) => {
  const q = area(l) > 0 ? l : [...l].reverse();
  return q.map((p, i) => {
    const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length], u = norm([p[0] - a[0], p[1] - a[1], 0]), v = norm([b[0] - p[0], b[1] - p[1], 0]);
    const n = [u[1] + v[1], -u[0] - v[0]], k = d / Math.max(.4, 1 + u[0] * v[0] + u[1] * v[1]);
    return [p[0] + n[0] * k, p[1] + n[1] * k];
  });
};
/** half width of the side at a place, and how far forwards or back the ends reach */
const sideX = (z, y) => {
  let i = 1;
  while (PLAN[i + 1][1] < z) i++;
  const [a, b] = [PLAN[i], PLAN[i + 1]];
  return mix(a[0], b[0], (z - a[1]) / (b[1] - a[1])) - tuck(y);
};
const endZ = (x, y, s) => {
  const l = s > 0 ? [...PLAN].reverse() : PLAN;
  let i = 0;
  while (l[i + 1][0] < x) i++;
  return mix(l[i][1], l[i + 1][1], (x - l[i][0]) / (l[i + 1][0] - l[i][0])) - s * tuck(y);
};

// ---- outlines on the side, [z, y] ----
const QUARTER = [[.52, .985], [.335, .985], [.335, 1.19]], PANE = [[.315, .985], [.315, 1.212], [.17, 1.325], [-.215, 1.342], [-.222, .985]];
const FRONT = [[.52, .985], [.17, 1.325], [-.215, 1.342], [-.222, .985]], BACK = [[-.3, .985], [-.292, 1.342], [-.8, 1.328], [-.955, .985]];
const DOOR = [[.63, .25], [-.262, .25], [-.258, 1.362], [.15, 1.35], [.56, .972], [.63, .9]];
const ARCH = [.338, .328], SLOT = .505;

export function body() {
  const m = new Mesh(), s = new Soup(), k = new Skin(), c = new Skin() /* the cabin */, T = 11;
  // ---- skin ----
  const low = i => mix(.215, .27, smooth(1.55, 1.75, Math.abs(PLAN[i][1] + .2)));
  const side = Array.from({ length: T + 1 }, (_, j) => PLAN.map((p, i) => {
    const y = mix(low(i), deck(lid[i][0], lid[i][1]) - FOLD, j / T), d = tuck(Math.min(.9, y));
    return [Math.max(0, p[0] - OUT[i][0] * d), y, p[1] - OUT[i][1] * d];
  }));
  k.grid(side, PAINT);
  k.grid([side[T], lid.map(([x, z], i) => { const a = side[T][i]; return [mix(a[0], x, .35), mix(a[1], deck(x, z), .72), mix(a[2], z, .35)]; }), lid.map(([x, z]) => [x, deck(x, z), z])], PAINT);
  const zs = [-2.19, -2.12, -2.02, -1.88, -1.72, -1.55, -1.4, -1.2, -.8, -.3, .2, .5, .64, .74, .85, 1, 1.15, 1.3, 1.45, 1.56, 1.64, 1.7, 1.75, 1.78];
  k.sheet(deck, lid, foot.map(([x, z]) => [x * .985, z < -.4 ? z + .012 : z - .012]), zs, PAINT);
  const W = 7, cab = Array.from({ length: W + 1 }, (_, j) => foot.map(([x, z], i) => {
    const t = j / W, [X, Z] = head[i], b = .02 * Math.sin(Math.PI * t), n = across(foot, i);
    return [Math.max(0, mix(x, X, t) + n[0] * b), mix(deck(x, z) - .004, roof(X, Z), t), mix(z, Z, t) + n[1] * b];
  }));
  c.grid(cab, PAINT);
  c.sheet(roof, head, null, [-1.06, -1, -.9, -.75, -.55, -.35, -.15, .02, .14, .22, .3], PAINT);
  // windows, each with a bright frame round it
  c.fill(zy, grow(FRONT, .015), CHROME, beside).fill(zy, grow(BACK, .015), CHROME, beside);
  c.fill(zy, QUARTER, MAT.glass, beside).fill(zy, PANE, MAT.glass, beside).fill(zy, BACK, MAT.glass, beside);
  c.fill(zy, [[-1.045, 1.03], [-1.01, 1.23], [-1.055, 1.23], [-1.115, 1.03]], BLACK, beside);
  const SCREEN = [[-.1, .99], [.3, .986], [.6, .975], [.5, 1.33], [.44, 1.348], [.35, 1.36], [.2, 1.368], [-.1, 1.372]];
  const HATCH = [[-.1, .985], [.3, .98], [.575, .968], [.47, 1.32], [.41, 1.335], [.32, 1.345], [.18, 1.352], [-.1, 1.355]];
  for (const [l, f] of [[SCREEN, before], [HATCH, behind]]) c.fill(xy, grow(l, .024), BLACK, f).fill(xy, grow(l, .012), CHROME, f).fill(xy, l, MAT.glass, f);
  // wheel arches
  k.fill(zy, ring(AX, WR, ARCH[0]), null, n => n[0] > .3).fill(zy, ring(-AX, WR, ARCH[1]), null, n => n[0] > .3);
  // face: black panel with a bright frame, four round lamps in it
  const face = rect(-.1, .585, .655, .782), stern = rect(.345, .622, .69, .782);
  k.fill(xy, face, BLACK, before);
  k.fill(xy, rect(.3, .318, .42, .334), MAT.dark, before).fill(xy, rect(.3, .35, .42, .366), MAT.dark, before); // air slots beside the plate
  k.fill(xy, stern, BLACK, behind);
  // air inlet in front of the windscreen
  k.fill(xz, rect(.12, .84, .5, .875), BLACK, n => n[1] > .8);
  // shut lines
  const low1 = n => n[0] > .35;
  for (const q of [k, c]) q.crease(zy, [[.63, .955], [.63, .255], [-.262, .255], [-.258, 1.362], [.15, 1.35], [.56, .972], [.63, .9]], low1);
  for (const q of [k, c]) q.crease(zy, [[-.262, .255], [-.84, .255], ...ring(-AX, WR, ARCH[1] + .045, .1, 1.02, 7), [-1.02, .8], [-1.02, .97], [-.835, 1.345], [-.258, 1.362]], low1);
  k.crease(xz, [[.69, .8], [.69, 1.3], [.672, 1.79]], n => n[1] > .3).crease(xz, [[.645, -1.53], [.64, -2.2]], n => n[1] > .3);
  k.crease(xy, [[0, .812], [.672, .808], [.672, .86]], before);
  k.crease(xy, [[0, .855], [.64, .85]], behind).crease(xz, [[0, -1.555], [.645, -1.53]], n => n[1] > .3);
  k.into(m);
  c.into(m);

  // ---- arches and underbody ----
  for (const [z, r] of [[AX, ARCH[0]], [-AX, ARCH[1]]]) {
    const a = ring(z, WR, r, -.27, Math.PI + .27, 18), X = p => sideX(p[0], Math.max(.215, p[1]));
    for (let i = 0; i < 18; i++) {
      const [p, q] = [a[i], a[i + 1]], v = (l, x, d = 0) => [x, WR + (l[1] - WR) * (1 - d), z + (l[0] - z) * (1 - d)];
      s.both(v(p, X(p)), v(p, X(p) - .022), v(q, X(q) - .022), v(q, X(q)), PAINT);
      s.both(v(p, X(p) - .022), v(p, .42), v(q, .42), v(q, X(q) - .022), MAT.dark);
      s.both([.42, WR - .1, z], v(q, .42), v(p, .42), [.42, WR - .1, z], MAT.dark);
    }
  }
  box(m, [-.42, .2, -2.12], [.84, .2, 3.82], MAT.dark);
  for (const [a, b, w] of [[-2.1, -1.52, .7], [-.9, .89, .735], [1.53, 1.7, .7]]) {
    for (const g of [0, 1]) box(m, [g ? .41 : -w, .216, a], [w - .41, .075, b - a], MAT.dark);
  }
  tube(m, [-.42, .235, -1.9], [-.42, .225, -2.27], .021, MAT.grey, 10);
  for (let i = 0; i < 10; i++) {
    const at = a => [-.42 + Math.cos(a) * .0212, .225 + Math.sin(a) * .0212, -2.2705];
    s.tri([-.42, .225, -2.2705], at((i + 1) * Math.PI / 5), at(i * Math.PI / 5), MAT.dark);
  }
  for (const [a, b] of [[-1.98, -1.52], [1.53, 1.62]]) for (const g of [0, 1]) box(m, [g ? .7 : -.745, .216, a], [.045, .075, b - a], MAT.dark);

  // ---- bumpers: a chrome blade with a rubber strip, and black ends ----
  const blade = (l, reach, first) => {
    const n = l.length, at = (i, [d, y]) => { const [p, o] = l[i], e = reach(p); return [Math.max(0, p[0] + o[0] * (e + d)), y, p[1] + o[1] * (e + d)]; };
    const S = [[-.03, .418], [-.004, .414], [.006, .43], [.006, .443], [.012, .445], [.012, .477], [.006, .479], [.006, .492], [-.004, .508], [-.03, .504]];
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j < S.length; j++) {
      const a = S[j], b = S[(j + 1) % S.length], end = l[first ? i + 1 : i][0][0] > .735;
      s.both(at(i, a), at(i, b), at(i + 1, b), at(i + 1, a), end || j >= 3 && j < 6 ? BLACK : CHROME);
    }
    const c = S.map(q => at(first ? n - 1 : 0, q));
    for (let j = 1; j + 1 < c.length; j++) {
      const t = first ? [c[0], c[j], c[j + 1]] : [c[0], c[j + 1], c[j]];
      s.tri(...t, BLACK);
      s.tri(...t.map(mir).reverse(), BLACK);
    }
  };
  const all = PLAN.map((p, i) => [p, OUT[i]]);
  blade(all.filter(([p]) => p[1] > 1.585), p => mix(.022, .04, smooth(.78, .7, p[0])), false);
  blade(all.filter(([p]) => p[1] < -1.62), p => mix(.022, .05, smooth(.78, .7, p[0])), true);

  // ---- lamps and grille ----
  const round = (x, y, z, prof, mat, seg = 24) => {
    const t = new Mesh();
    t.lathe([0, 0, 0], prof, seg, mat[1], mat[0], mat[2]);
    const n = m.n;
    for (let i = 0; i < t.v.length; i += 14) m.v.push(x + t.v[i], y - t.v[i + 2], z + t.v[i + 1], t.v[i + 3], -t.v[i + 5], t.v[i + 4], ...t.v.slice(i + 6, i + 14));
    for (const i of t.i) m.i.push(n + i);
  };
  /** a raised piece on the nose (e = 1) or the tail (-1), from corner to corner, h thick, with n upright ribs moulded into it */
  const pad = (e, [x0, y0, x1, y1], h, mat, n = 1, rib = 0) => {
    const at = (x, y, d) => [x, y, endZ(x, y, e) + e * d], q = (a, b, c, d) => e > 0 ? s.both(a, b, c, d, mat) : s.both(d, c, b, a, mat);
    const X = Array.from({ length: (rib ? 2 : 1) * n + 1 }, (_, i, l = (rib ? 2 : 1) * n) => [mix(x0, x1, i / l), rib && i % 2 ? h + rib : h]);
    for (let i = 0; i + 1 < X.length; i++) {
      const [[a, u], [b, v]] = [X[i], X[i + 1]];
      q(at(a, y0, u), at(b, y0, v), at(b, y1, v), at(a, y1, u));
      q(at(a, y1, u), at(b, y1, v), at(b, y1, -.004), at(a, y1, -.004));
      q(at(a, y0, -.004), at(b, y0, -.004), at(b, y0, v), at(a, y0, u));
    }
    q(at(x1, y0, h), at(x1, y0, -.004), at(x1, y1, -.004), at(x1, y1, h));
    if (x0 > 0) q(at(x0, y0, -.004), at(x0, y0, h), at(x0, y1, h), at(x0, y1, -.004));
  };
  const frame = (e, [x0, y0, x1, y1], w, h, mat, n = 3) => {
    pad(e, [Math.max(0, x0 - w), y1, x1 + w, y1 + w], h, mat, n);
    pad(e, [Math.max(0, x0 - w), y0 - w, x1 + w, y0], h, mat, n);
    pad(e, [x1, y0, x1 + w, y1], h, mat);
    if (x0 > 0) pad(e, [x0 - w, y0, x0, y1], h, mat);
  };
  /** the glass of a headlamp: domed, with upright flutes */
  const lens = (x, y, z, R) => {
    const C = 18, D = 5, at = (i, j) => {
      const u = Math.sin((i / C - .5) * Math.PI) * R, v = (j / D * 2 - 1) * Math.sqrt(Math.max(0, R * R - u * u));
      return [x + u, y + v, z + .013 * (1 - (u * u + v * v) / R / R) + (i % 2 ? .0022 : 0)];
    };
    for (let i = 0; i < C; i++) for (let j = 0; j < D; j++) {
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], [, col, e] = MAT.head;
      m.quad(...(i ? q : [q[1], q[2], q[3], q[0]]), null, col, MAT.head[0], e);
    }
  };
  const screw = (x, y, z, e, R = .007) => {
    if (e > 0) round(x, y, z, [[R, -.004], [R, .003], [0, .0045]], CHROME, 8);
    else box(m, [x - R * .8, y - R * .8, z - .004], [R * 1.6, R * 1.6, .008], CHROME);
  };
  // the bright frame of the face, black surrounds of the lamps, and the strip between lamps and grille
  frame(1, [0, .585, .655, .782], .011, .014, CHROME, 5);
  frame(1, [.312, .594, .648, .773], .006, .009, BLACK);
  pad(1, [.479, .6, .483, .767], .007, MAT.grey);
  // side lamps and indicators under the bumper
  frame(1, [.45, .328, .645, .385], .006, .012, BLACK);
  pad(1, [.45, .328, .527, .385], .009, MAT.lens, 5, .003);
  pad(1, [.531, .328, .645, .385], .009, MAT.amber, 7, .003);
  // tail lamps: amber outside, then red, white inside; each with ribs, in a bright frame
  frame(-1, [.345, .622, .69, .782], .012, .016, CHROME);
  pad(-1, [.59, .632, .682, .772], .011, MAT.amber, 6, .003);
  pad(-1, [.445, .632, .584, .697], .011, MAT.tail, 8, .003);
  pad(-1, [.445, .703, .584, .772], .011, MAT.brake, 8, .003);
  pad(-1, [.354, .632, .439, .772], .011, MAT.reverse, 6, .003);
  // boot: lip of the lid, bright strip under it, lock; lamps over the plate
  pad(-1, [0, .826, .63, .834], .006, CHROME, 5);
  round(0, .8, endZ(0, .8, -1) - .008, [[.001, -.004], [.014, -.004], [.014, .01]], CHROME, 14);
  for (const g of [-1, 1]) {
    box(m, [g * .16 - .035, .772, endZ(.16, .78, -1) - .03], [.07, .018, .034], CHROME);
    box(m, [g * .16 - .025, .768, endZ(.16, .78, -1) - .026], [.05, .005, .024], MAT.lens);
  }
  pad(-1, [.3, .345, .56, .375], .005, PAINT, 3); // pressed rib in the apron
  // towing eyes, mud flaps, washer jets, pivots of the wipers, aerial
  for (const z of [1.72, -2.13]) {
    for (const x of [.355, .395]) box(m, [x, .182, z - .02], [.008, .05, .04], MAT.grey);
    box(m, [.355, .174, z - .02], [.048, .009, .04], MAT.grey);
  }
  for (const g of [-1, 1]) {
    box(m, [g > 0 ? .56 : -.74, .125, -1.585], [.18, .16, .008], BLACK);
    box(m, [g * .23 - .012, deck(.23, .92) - .002, .91], [.024, .012, .022], BLACK);
  }
  for (const x of [.34, -.22]) box(m, [x - .013, deck(x, .79) - .006, .787], [.026, .022, .026], BLACK);
  tube(m, [-.735, .9, .93], [-.735, .95, .925], .011, BLACK, 8);
  tube(m, [-.735, .945, .925], [-.735, 1.62, .72], .0025, CHROME, 5);
  for (const g of [-1, 1]) for (const x of [.397, .565]) {
    const z = endZ(x, .683, 1) - .006;
    round(g * x, .683, z, [[.081, -.01], [.081, .014], [.076, .019], [.07, .016], [.068, .004]], CHROME);
    round(g * x, .683, z, [[.0695, .003], [.069, .013], [.0635, .0135]], CHROME);
    lens(g * x, .683, z + .006, .0685);
  }
  for (let x = 0; x < .3; x += .0215) for (const g of x ? [-1, 1] : [1]) box(m, [g * x - .003, .594, endZ(x, .68, 1) - .006], [.006, .178, .015], MAT.grey, 'xXZ');
  for (const y of [.636, .683, .73]) box(m, [-.302, y - .003, endZ(.3, .68, 1)], [.604, .006, .014], CHROME);
  for (const g of [-1, 1]) box(m, [g > 0 ? .302 : -.308, .588, endZ(.3, .68, 1) - .006], [.006, .19, .02], CHROME);

  // ---- trim along the side, handles, repeaters ----
  for (const [a, b] of [[-.92, .9]]) {
    const n = Math.ceil((b - a) / .2), S = [[0, -.011], [.008, -.007], [.008, .007], [0, .011]];
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
      const P = (q, [d, y]) => { const z = mix(a, b, q / n); return [sideX(z, SLOT) + d, SLOT + y, z]; };
      s.both(P(i, S[j]), P(i, S[j + 1]), P(i + 1, S[j + 1]), P(i + 1, S[j]), j === 1 ? BLACK : CHROME);
    }
  }
  for (const g of [-1, 1]) {
    const on = (z, y, d, h, w, l, q) => { const x = sideX(z, y); box(m, [g > 0 ? x + d : -x - d - w, y - h / 2, z - l / 2], [w, h, l], q); };
    for (const z of [-.17, -.9]) {
      on(z, .815, -.004, .034, .007, .15, BLACK);
      on(z, .818, .014, .02, .01, .14, CHROME);
      on(z - .062, .818, 0, .02, .02, .016, CHROME);
      on(z + .062, .818, 0, .02, .02, .016, CHROME);
    }
    on(1.63, .665, -.003, .026, .014, .05, MAT.amber);
    for (let i = 0; i < 5; i++) box(m, [g > 0 ? .69 - i * .013 : -.7 + i * .013, 1.05 + i * .038, -1.09 + i * .008], [.01, .008, .06], MAT.grey);
    // mirrors
    tube(m, [g * .735, .965, .475], [g * .79, 1.0, .465], .008, CHROME, 8);
    box(m, [g > 0 ? .77 : -.88, .985, .435], [.11, .075, .035], BLACK);
    box(m, [g > 0 ? .776 : -.874, .991, .432], [.098, .063, .004], CHROME);
    // gutter over the doors, down the windscreen pillar
    const L = head.filter(p => p[0] > .5), G = L.map(([x, z]) => [g * (x + .006), roof(x, z) - .003, z]);
    for (let i = 0; i + 1 < G.length; i++) tube(m, G[i], G[i + 1], .008, RAIL, 6);
  }
  // wipers
  for (const [a, b] of [[.36, -.12], [-.2, -.6]]) {
    const at = (x, t) => { const y = mix(deck(0, .78), 1.37, t), z = mix(.795 - .13 * Math.abs(x / .6) ** 3, .3, t); return [x, y, z + .022]; };
    tube(m, at(a, .02), at((a + b) / 2, .11), .006, BLACK, 6);
    tube(m, at(a - .03, .1), at(b, .13), .006, BLACK, 6);
  }
  s.into(m, 40);

  // ---- plates ----
  const zf = endZ(0, .345, 1) + .02, zr = endZ(0, .7, -1) - .014;
  box(m, [-.27, .285, zf - .04], [.54, .12, .036], BLACK);
  plate(m, 'vaz2106', [0, .345, zf], 1);
  box(m, [-.27, .64, zr + .004], [.54, .12, .02], BLACK);
  plate(m, 'vaz2106', [0, .7, zr], -1);
  for (const g of [-1, 1]) {
    screw(g * .2, .388, zf + .001, 1, .006);
    screw(g * .2, .743, zr - .001, -1, .006);
  }
  return m;
}

export function wheel() { // 13 inch steel wheel, silver, with slots, a black cap and a 175/70 tyre
  const t = new Mesh(), L = (p, n, [mat, col, e]) => t.lathe([0, 0, 0], p, n, col, mat, e), STEEL = [MAT.alloy[0], [.4, .41, .43], [0, 0]];
  L([
    [.165, -.082], [.23, -.09], [.268, -.084], [WR, -.064], [WR, -.024], [WR - .005, -.021], [WR - .005, -.015], [WR, -.012], [WR, .012],
    [WR - .005, .015], [WR - .005, .021], [WR, .024], [WR, .064], [.27, .083], [.235, .09], [.195, .087], [.182, .078],
  ], 40, MAT.tyre);
  L([[.183, .078], [.18, .085], [.173, .083], [.166, .06], [.158, .038], [.15, .034], [.125, .046], [.1, .052], [.075, .047], [.062, .046]], 40, STEEL);
  L([[.165, -.05], [0, -.05]], 20, MAT.dark);
  L([[.05, .046], [.047, .066], [.038, .073], [0, .075]], 20, BLACK);
  L([[.064, .044], [.05, .05]], 20, CHROME);
  for (let k = 0; k < 4; k++) {
    const a = (k + .5) / 4 * Math.PI * 2;
    t.lathe([Math.cos(a) * .078, 0, Math.sin(a) * .078], [[.009, .044], [.009, .062], [0, .064]], 6, CHROME[1], CHROME[0], CHROME[2]);
  }
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2, w = .009, P = (r, q, y) => [Math.cos(a) * r - Math.sin(a) * q, y, Math.sin(a) * r + Math.cos(a) * q];
    t.quad(P(.118, -w, .0505), P(.118, w, .0505), P(.146, w * 1.3, .038), P(.146, -w * 1.3, .038), null, MAT.dark[1], MAT.dark[0], MAT.dark[2]);
  }
  return wheelFrom(t);
}

// ---- front doors, see doors.mjs ----
export const DOORS = {
  outline: DOOR, window: FRONT, mirror: { z: [.38, .56], y: [.945, 1.14], x: .734 }, hinge: [.76, .6], paint: PAINT, thick: .05, jamb: .05 /* no more: the pillar is thin */,
  cabin: { floor: FLOOR, roof: 1.37, dash: .42, back: -.872, half: .68, top: .52, belt: .95, front: .74, seat: [.34, .5, -.1], wheel: [.34, .86, .28],
    // not the gutter, the handles, the slats and other rubber: they lie outside the shell
    line: f => f.every(v => v[1] < .7 && Math.abs(v[3]) < .6) ? false /* the edge of the wheel arch */
      : f[0][11] === BLACK[0] ? f.every(v => v[1] > .95 && v[2] > 0 && Math.abs(v[0]) < .63) /* seal of the windscreen */
      : f[0][11] === CHROME[0] ? f[0][8] !== RAIL[1][0] && f.every(v => v[1] > .95 && Math.abs(v[0]) < .752) : f[0][11] !== MAT.grey[0] },
  more: ({ open }) => {
    const L = foot.filter(p => p[1] > .3), F = [...L.map(([x, z]) => [-x, z]), ...[...L].reverse()], q = (a, b, c, d) => open.quad(a, b, c, d, null, BLACK[1], BLACK[0], BLACK[2]);
    for (let i = 0; i + 1 < F.length; i++) { // top of the dashboard, up to the foot of the windscreen
      const [a, b] = [F[i], F[i + 1]], up = ([x, z]) => [x * .985, deck(x, z) + .03, z - .035], low = ([x, z]) => [x * .93, .862, Math.min(z - .04, .6)];
      q(low(b), low(a), up(a), up(b));
      q(low(a), low(b), up(b), up(a));
    }
    for (const g of [0, 1]) box(open, [g ? .65 : -.76, .218, -.872], [.11, .053, 1.59], BLACK); // step from the sill to the floor
    box(open, [.29, .815, .255], [.1, .09, .035], BLACK);
  },
};
export const doors = () => openDoors(body(), DOORS);
