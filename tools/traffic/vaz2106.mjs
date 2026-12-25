// VAZ-2106 (1976 to 2006), after photographs of real ones.
// The skin is one half of the car: a plan outline carried up from the sill to the shoulder, a deck for bonnet and boot, and a cabin
// between a loop at the waist and one at the roof. Windows, lamps and trim are cut into it, so nothing can flicker; `crease` draws the shut lines as soft folds
// in the paint, without dark strips. Chrome, bumpers, lamps and slats are parts of their own.
import earcut from 'earcut';
import { M, Mesh, Soup, MAT, box, cr, curve, hex, mir, mix, norm, plate, smooth, tube, wheelFrom } from './kit.mjs';
import { cutFace, openDoors } from './doors.mjs';
export const SPEC = {
  id: 'vaz2106', name: 'VAZ-2106', length: 4.166, width: 1.611, height: 1.44, front: 1.872, rear: 2.294, axle: 1.212, track: 1.345, wheelR: .288, mass: 1045,
};
const AX = SPEC.axle, WR = SPEC.wheelR, PAINT = MAT.paint(hex('#cdbb93')), BLACK = MAT.black,
  CHROME = [MAT.chrome[0], [.74, .75, .76], [0, 0]], RAIL = [CHROME[0], [.5, .51, .53], [0, 0]],
  SHELL = [BLACK[0], [.17, .165, .14], [0, 0]] /* plastic round the lamps */, CAP = [BLACK[0], [.04, .042, .045], [0, 0]],
  SEAT = [BLACK[0], [.13, .05, .035], [0, 0]], FLOOR = .27;

// ---- lines ----
/** outermost outline from above, rear centre to front centre: [x, z] */
const PLAN = cr([
  [0, -2.222], [.35, -2.22], [.6, -2.212], [.7, -2.198], [.748, -2.162], [.768, -2.08], [.784, -1.88], [.794, -1.5], [.801, -1], [.8055, -.3],
  [.8055, .3], [.801, .9], [.793, 1.4], [.784, 1.62], [.773, 1.715], [.752, 1.765], [.712, 1.784], [.6, 1.792], [.3, 1.799], [0, 1.8],
], 5).filter((p, i, l) => { // straight pieces need few points
  if (!i || i === l.length - 1) return true;
  const way = k => Math.atan2(l[k + 1][0] - l[k][0], l[k + 1][1] - l[k][1]), bent = Math.abs(way(i) - way(i - 1));
  return Math.min(bent, Math.PI * 2 - bent) > .035 || i % 5 === 0;
});
const across = (l, i) => {
  const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return i === 0 ? [0, -1] : i === l.length - 1 ? [0, 1] : [(b[1] - a[1]) / d, (a[0] - b[0]) / d];
};
const OUT = PLAN.map((_, i) => across(PLAN, i));
/** how far the side lies inside the outline at a height, up to the fold of the shoulder */
const tuck = curve([[.2, .05], [.3, .022], [.45, .005], [.6, 0], [.75, .005], [.9, .016]]);
/** height of the wings from the boot to the nose */
const wing = curve([[-2.23, .885], [-2.1, .9], [-1.5, .922], [-.6, .932], [.7, .93], [1.3, .9], [1.6, .872], [1.75, .848], [1.82, .82]]);
const deck = (x, z) => {
  const power = .011 * (1 - smooth(.22, .4, Math.abs(x))) * smooth(.8, 1.1, z) * smooth(1.8, 1.6, z);
  return wing(z) + .03 * (1 - (x / .76) ** 2) + power;
};
const LID = .046, FOLD = .046;
const lid = PLAN.map((p, i) => [Math.max(0, p[0] - OUT[i][0] * LID), p[1] - OUT[i][1] * LID]);
/** the same without the points that lie a hair inside it, because `trim` needs a line that bulges everywhere */
const EDGE = lid.reduce((l, p) => {
  const turn = (a, b) => (b[0] - a[0]) * (p[1] - b[1]) - (b[1] - a[1]) * (p[0] - b[0]);
  while (l.length > 1 && turn(l.at(-2), l.at(-1)) <= 0) l.pop();
  return [...l, p];
}, []);
const FOOT = [
  [0, -1.5], [.3, -1.49], [.55, -1.465], [.66, -1.43], [.706, -1.34], [.722, -1.1], [.727, -.7], [.728, -.2], [.725, .3], [.714, .57], [.682, .69],
  [.6, .725], [.3, .772], [0, .785],
];
const HEAD = [
  [0, -1.05], [.28, -1.04], [.46, -1.02], [.53, -.99], [.57, -.92], [.587, -.8], [.598, -.5], [.601, -.2], [.595, .05], [.577, .17], [.543, .225],
  [.46, .25], [.25, .28], [0, .29],
];
const foot = cr(FOOT, 2), head = cr(HEAD, 2), roof = (x, z) => 1.44 - .05 * (Math.abs(x) / .597) ** 3 - .042 * Math.abs((z + .38) / .665) ** 2.6;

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
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[0].length; i++) 
      this.f.push({ p: [V[j][i], V[j + 1][i], V[j + 1][i + 1], V[j][i + 1]], mat });
    return this;
  }
  /** a height for each place, inside `edge` and outside `hole` */
  sheet(h, edge, hole, zs, mat) {
    const top = ([x, , z]) => {
      const e = .004, n = norm([(h(x - e, z) - h(x + e, z)) / 2 / e, 1, (h(x, z - e) - h(x, z + e)) / 2 / e]);
      return [x, h(x, z), z, ...n];
    };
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
/** an outline with rounded corners */
const soft = (l, d) => l.flatMap((p, i) => {
  const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length], to = q => {
    const w = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(d, w * .45) / w;
    return [mix(p[0], q[0], k), mix(p[1], q[1], k)];
  };
  const [u, v] = [to(a), to(b)];
  return [0, .33, .67, 1].map(k => [0, 1].map(j => u[j] * (1 - k) ** 2 + 2 * p[j] * k * (1 - k) + v[j] * k * k));
});
const QUARTER = soft([[.52, .985], [.345, .985], [.262, 1.236]], .012);
const PANE = soft([[.325, .985], [.243, 1.254], [.17, 1.325], [-.215, 1.342], [-.222, .985]], .018);
const FRONT = [[.52, .985], [.17, 1.325], [-.215, 1.342], [-.222, .985]], BACK = [[-.3, .985], [-.292, 1.342], [-.8, 1.328], [-.955, .985]];
const LAST = soft([[-.3, .985], [-.292, 1.342], [-.705, 1.331], [-.775, .985]], .018);
const CORNER = soft([[-.795, .985], [-.725, 1.33], [-.8, 1.328], [-.955, .985]], .015);
const VENT = [[-1.075, .985], [-1.05, 1.07], [-1.2, 1.07], [-1.245, .985]];
const DOOR = [[.63, .25], [-.262, .25], [-.258, 1.362], [.15, 1.35], [.56, .972], [.63, .9]];
const ARCH = [.333, .325], STRIP = .735, FOLDED = .53;

export function body() {
  const m = new Mesh(), s = new Soup(), k = new Skin(), c = new Skin() /* the cabin */, T = 7;
  // ---- skin ----
  const low = i => mix(.215, .29, smooth(1.5, 1.8, Math.abs(PLAN[i][1] + .2)));
  const side = Array.from({ length: T + 1 }, (_, j) => PLAN.map((p, i) => {
    const y = mix(low(i), deck(lid[i][0], lid[i][1]) - FOLD, j / T), d = tuck(Math.min(.9, y));
    return [Math.max(0, p[0] - OUT[i][0] * d), y, p[1] - OUT[i][1] * d];
  }));
  k.grid(side, PAINT);
  k.grid(Array.from({ length: 5 }, (_, j) => lid.map(([x, z], i) => { // the shoulder: a quarter round
    const a = side[T][i], u = 1 - Math.cos(j / 4 * Math.PI / 2), v = Math.sin(j / 4 * Math.PI / 2);
    return [mix(a[0], x, u), mix(a[1], deck(x, z), v), mix(a[2], z, u)];
  })), PAINT);
  const zs = [-2.19, -2.12, -2.02, -1.88, -1.72, -1.55, -1.4, -1.2, -.8, -.3, .2, .5, .64, .74, .85, 1, 1.15, 1.3, 1.45, 1.56, 1.64, 1.7, 1.75, 1.78];
  k.sheet(deck, EDGE, foot.map(([x, z]) => [x * .985, z < -.4 ? z + .012 : z - .012]), zs, PAINT);
  k.grid([lid.map(([x, z]) => [x, deck(x, z) - .001, z]), lid.map(([x, z]) => [x * .96, deck(x, z) - .003, z * .97])], PAINT); // under the joint
  const W = 4, cab = Array.from({ length: W + 1 }, (_, j) => foot.map(([x, z], i) => {
    const t = j / W, [X, Z] = head[i], b = .02 * Math.sin(Math.PI * t), n = across(foot, i);
    return [Math.max(0, mix(x, X, t) + n[0] * b), mix(deck(x, z) - .004, roof(X, Z), t), mix(z, Z, t) + n[1] * b];
  }));
  c.grid(cab, PAINT);
  c.grid([head.map(([x, z]) => [x, roof(x, z) - .001, z]), head.map(([x, z]) => [x * .95, roof(x, z) - .004, z < 0 ? z + .05 : z - .05])], PAINT);
  c.sheet(roof, head, null, [-1.06, -1, -.9, -.75, -.55, -.35, -.15, .02, .14, .22, .3], PAINT);
  // windows, each with a bright frame round it
  c.fill(zy, grow(FRONT, .015), CHROME, beside).fill(zy, grow(BACK, .015), CHROME, beside);
  c.fill(zy, QUARTER, MAT.glass, beside).fill(zy, PANE, MAT.glass, beside).fill(zy, LAST, MAT.glass, beside).fill(zy, CORNER, MAT.glass, beside);
  c.fill(zy, VENT, BLACK, beside);
  const wide = l => [...l, ...[...l].reverse().map(([x, y]) => [-x, y])];
  const SCREEN = soft(wide([[.612, .972], [.507, 1.337], [.25, 1.366]]), .05), HATCH = soft(wide([[.585, .966], [.482, 1.322], [.25, 1.35]]), .05);
  for (const [l, f] of [[SCREEN, before], [HATCH, behind]]) c.fill(xy, grow(l, .024), BLACK, f).fill(xy, grow(l, .012), CHROME, f).fill(xy, l, MAT.glass, f);
  // wheel arches
  k.fill(zy, ring(AX, WR, ARCH[0]), null, n => n[0] > .3).fill(zy, ring(-AX, WR, ARCH[1]), null, n => n[0] > .3);
  // the face is a hole with grille and lamps set into it; air slots under it
  k.fill(xy, rect(-.1, .56, .718, .772), null, before).fill(xy, soft(rect(.03, .498, .29, .528), .01), MAT.dark, before);
  // air inlet in front of the windscreen
  k.fill(xz, soft(rect(.13, .845, .47, .9), .015), MAT.dark, n => n[1] > .8);
  // shut lines
  const low1 = n => n[0] > .35;
  for (const q of [k, c]) q.crease(zy, [[.63, .955], [.63, .255], [-.262, .255], [-.258, 1.362], [.15, 1.35], [.56, .972], [.63, .9]], low1);
  const rear = [[-.262, .255], [-.84, .255], ...ring(-AX, WR, ARCH[1] + .045, .1, 1.02, 7), [-1.02, .8], [-1.02, .97], [-.835, 1.345], [-.258, 1.362]];
  for (const q of [k, c]) q.crease(zy, rear, low1);
  k.crease(xz, [[.668, .8], [.668, 1.3], [.655, 1.79]], n => n[1] > .3).crease(xz, [[.64, -1.53], [.635, -2.2]], n => n[1] > .3);
  k.crease(xz, [[0, -1.555], [.64, -1.53]], n => n[1] > .3);
  for (const l of [[[.875, FOLDED], [-.885, FOLDED]], [[-1.54, FOLDED], [-2.12, FOLDED]]]) k.crease(zy, l, low1, .009); // the pressed line along the side
  k.into(m);
  c.into(m);

  // ---- arches and underbody ----
  for (const [z, r] of [[AX, ARCH[0]], [-AX, ARCH[1]]]) {
    const a = ring(z, WR, r, -.27, Math.PI + .27, 18), X = p => sideX(p[0], Math.max(.215, p[1]));
    for (let i = 0; i < 18; i++) {
      const [p, q] = [a[i], a[i + 1]], v = (l, x, d = 0) => [x, WR + (l[1] - WR) * (1 - d), z + (l[0] - z) * (1 - d)];
      s.both(v(p, X(p)), v(p, X(p) - .022), v(q, X(q) - .022), v(q, X(q)), PAINT);
      s.both(v(p, X(p) - .022), v(p, .42), v(q, .42), v(q, X(q) - .022), MAT.dark);
      const out = (l, d, x) => {
        const [Z, Y] = [z + (l[0] - z) * (1 + d / r), WR + (l[1] - WR) * (1 + d / r)];
        return [sideX(Z, Math.max(.215, Y)) + x, Y, Z];
      };
      const lip = [[0, -.004], [.002, .008], [.012, .012], [.03, .009], [.052, -.001]]; // the flare round the wheel
      for (let j = 0; j < 4; j++) s.both(out(q, ...lip[j]), out(q, ...lip[j + 1]), out(p, ...lip[j + 1]), out(p, ...lip[j]), PAINT);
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

  // ---- bumpers: a chrome blade, rubber ends and rubber horns ----
  /** a section [outwards, height] drawn along a piece of the outline, closed at both ends */
  const sweep = (l, S, mat) => {
    const at = (i, [d, y]) => { const [p, o] = l[i]; return [Math.max(0, p[0] + o[0] * d * .45), y, p[1] + o[1] * d]; }, n = l.length;
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j < S.length; j++) {
      const a = S[j], b = S[(j + 1) % S.length];
      s.both(at(i, a), at(i, b), at(i + 1, b), at(i + 1, a), mat);
    }
    for (const [i, end] of [[0, 0], [n - 1, 1]]) {
      if (l[i][0][0] < .01) continue;
      const c = S.map(q => at(i, q));
      for (let j = 1; j + 1 < c.length; j++) {
        const f = end ? [c[0], c[j], c[j + 1]] : [c[0], c[j + 1], c[j]];
        s.tri(...f, mat);
        s.tri(...f.map(mir).reverse(), mat);
      }
    }
  };
  const all = PLAN.map((p, i) => [p, OUT[i]]), up = (S, y) => S.map(([d, h]) => [d, h + y]);
  const BLADE = [[.012, -.045], [.03, -.055], [.041, -.046], [.047, -.028], [.049, 0], [.046, .026], [.038, .043], [.026, .051], [.008, .05]];
  const END = [[.006, -.05], [.034, -.062], [.05, -.046], [.058, -.014], [.056, .022], [.044, .052], [.03, .06], [.004, .058]];
  const HORN = [[.02, -.078], [.058, -.08], [.069, -.068], [.0715, -.03], [.0715, .03], [.066, .062], [.052, .076], [.02, .078]];
  for (const [e, y, x] of [[1, .413, .385], [-1, .43, .43]]) {
    const side = all.filter(([p]) => p[1] * e > 0);
    sweep(side.filter(([p]) => p[0] < .752 && (e > 0 ? p[1] > 1.74 : p[1] < -2.1)), up(BLADE, y), CHROME);
    sweep(side.filter(([p]) => e > 0 ? p[1] > 1.56 && p[0] > .69 : p[1] < -1.72 && p[0] > .69), up(END, y), CAP);
    const z = q => endZ(q, y, e), pt = (q, [d, h]) => [q, y + h, z(x) + e * d], a = x - .036, b = x + .036;
    for (let j = 0; j < HORN.length; j++) {
      const [u, v] = [HORN[j], HORN[(j + 1) % HORN.length]], f = [pt(a, u), pt(b, u), pt(b, v), pt(a, v)];
      s.both(...(e > 0 ? f : f.reverse()), CAP);
      if (j > 0 && j + 1 < HORN.length) for (const [q, g] of [[a, -1], [b, 1]]) {
        const w = [pt(q, HORN[0]), pt(q, u), pt(q, v)], o = g * e > 0 ? w.reverse() : w;
        s.tri(...o, CAP);
        s.tri(...o.map(mir).reverse(), CAP);
      }
    }
  }

  // ---- lamps and grille ----
  const round = (x, y, z, prof, mat, seg = 24) => {
    const t = new Mesh();
    t.lathe([0, 0, 0], prof, seg, mat[1], mat[0], mat[2]);
    const n = m.n;
    for (let i = 0; i < t.v.length; i += 14) {
      m.v.push(x + t.v[i], y - t.v[i + 2], z + t.v[i + 1], t.v[i + 3], -t.v[i + 5], t.v[i + 4], ...t.v.slice(i + 6, i + 14));
    }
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
  /** a bright moulding along a line on the nose or the tail */
  const mould = (e, l, R = .008, mat = CHROME) => {
    for (const g of [-1, 1]) for (let i = 0; i + 1 < l.length; i++) {
      const at = ([x, y]) => [g * x, y, endZ(x, y, e) + e * .003];
      tube(m, at(l[i]), at(l[i + 1]), R, mat, 6);
    }
  };
  /** half of a frame with a rounded corner, from the middle above to the middle below */
  const half = (x, y0, y1, R) => [
    [0, y1], [x * .5, y1], ...[0, 1, 2, 3, 4].map(k => [x - R + Math.sin(k / 4 * Math.PI / 2) * R, y1 - R + Math.cos(k / 4 * Math.PI / 2) * R]),
    ...[0, 1, 2, 3, 4].map(k => [x - R + Math.cos(k / 4 * Math.PI / 2) * R, y0 + R - Math.sin(k / 4 * Math.PI / 2) * R]), [x * .5, y0], [0, y0],
  ];
  /** a headlamp: bright bowl with upright flutes, and the light in its middle */
  const lamp = (x, y, z) => {
    const N = 24, P = (r, d, a) => [x + Math.cos(a) * r, y + Math.sin(a) * r, z + d], R = [[.0705, .004], [.062, -.008], [.05, -.017], [.036, -.02]];
    for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2, c = (a + b) / 2, w = i % 2 ? .1 : -.1;
      const n = norm([-Math.cos(c) * .5 + w, -Math.sin(c) * .5 + .12, 1]);
      m.quad(P(...R[j], a), P(...R[j], b), P(...R[j + 1], b), P(...R[j + 1], a), null, j ? [.5, .51, .53] : [.68, .69, .71], CHROME[0], [0, 0], n);
    }
    round(x, y, z - .021, [[.0365, .001], [.021, .002]], CHROME, 16);
    round(x, y, z - .021, [[.021, .002], [.017, .009], [0, .012]], [MAT.head[0], [.16, .165, .17], MAT.head[2]], 14);
    round(x, y, z, [[.079, -.02], [.079, .004], [.0765, .009], [.072, .009], [.0705, .003]], CHROME, 24);
  };
  const screw = (x, y, z, e, R = .007) => {
    if (e > 0) round(x, y, z, [[R, -.004], [R, .003], [0, .0045]], CHROME, 8);
    else box(m, [x - R * .8, y - R * .8, z - .004], [R * 1.6, R * 1.6, .008], CHROME);
  };
  // face: chrome frame, a bright mesh before a dark ground, and lamps in moulded plastic shells
  const N = (x, y, d) => [x, y, endZ(x, .666, 1) + d];
  mould(1, half(.725, .553, .779, .02), .0085);
  s.both(N(0, .56, -.055), N(.337, .56, -.055), N(.337, .772, -.055), N(0, .772, -.055), MAT.dark);
  s.both(N(0, .56, .002), N(.337, .56, .002), N(.337, .56, -.055), N(0, .56, -.055), BLACK);
  s.both(N(0, .772, -.055), N(.337, .772, -.055), N(.337, .772, .002), N(0, .772, .002), BLACK);
  s.both(N(.337, .56, -.055), N(.337, .56, .002), N(.337, .772, .002), N(.337, .772, -.055), BLACK);
  for (let i = 0; i < 9; i++) box(m, [-.336, .577 + i * .0222, endZ(.2, .666, 1) - .016], [.672, .005, .016], CHROME, 'yYZ');
  for (let i = 0; i < 14; i++) for (const g of [-1, 1]) {
    box(m, [g * (.0125 + i * .0245) - .0022, .561, endZ(.2, .666, 1) - .026], [.0044, .21, .02], RAIL, 'xXZ');
  }
  box(m, [-.006, .553, endZ(0, .666, 1) - .012], [.012, .226, .02], CHROME);
  for (const [x0, x1] of [[.337, .527], [.527, .718]]) {
    const cx = (x0 + x1) / 2, cy = .666, K = 32, edge = a => {
      const u = Math.cos(a), v = Math.sin(a), q = Math.min((x1 - x0) / 2 / Math.max(1e-6, Math.abs(u)), .106 / Math.max(1e-6, Math.abs(v)));
      return N(cx + u * q, cy + v * q, -.002);
    }, z = endZ(cx, cy, 1);
    const at = (a, R, d) => [cx + Math.cos(a) * R, cy + Math.sin(a) * R, z + d];
    const square = Math.atan2(.106, (x1 - x0) / 2), corners = [square, Math.PI - square, Math.PI + square, Math.PI * 2 - square];
    const turn = [...Array.from({ length: K }, (_, i) => (i + .5) / K * Math.PI * 2), ...corners].sort((a, b) => a - b);
    for (let i = 0; i < turn.length; i++) {
      const [a, b] = [turn[i], turn[(i + 1) % turn.length]];
      s.both(edge(a), edge(b), at(b, .0855, -.03), at(a, .0855, -.03), SHELL);
      s.both(at(a, .0855, -.03), at(b, .0855, -.03), at(b, .0775, -.05), at(a, .0775, -.05), MAT.dark);
    }
    for (const g of [-1, 1]) lamp(g * cx, cy, z - .026);
  }
  // indicators between the lamps and the bumper: white inside, amber outside
  pad(1, [.548, .474, .757, .545], .012, BLACK, 5);
  pad(1, [.556, .481, .635, .538], .021, MAT.lens, 7, .002);
  pad(1, [.637, .481, .75, .538], .021, MAT.amber, 11, .002);
  // tail: chrome frame round the panel, bright edge of the lid, lock
  mould(-1, half(.722, .528, .812, .04), .007);
  mould(-1, [[0, .834], [.35, .834], [.69, .832]], .0065);
  round(0, .862, endZ(0, .862, -1) + .02, [[.001, -.05], [.013, -.05], [.015, -.044], [.015, 0]], CHROME, 16);
  // tail lamps: amber outside, then a block of red with a white window; a dark cover towards the plate
  pad(-1, [.386, .592, .712, .746], .012, BLACK, 5);
  pad(-1, [.345, .598, .394, .74], .034, CAP, 2);
  pad(-1, [.625, .6, .704, .738], .026, MAT.amber, 8, .0015);
  pad(-1, [.396, .6, .486, .738], .026, [BLACK[0], [.3, .012, .01], [0, 0]], 9, .0015); // only throws light back
  pad(-1, [.488, .698, .623, .738], .026, MAT.brake, 13, .0015);
  pad(-1, [.488, .649, .623, .696], .026, MAT.reverse, 13, .0015);
  pad(-1, [.488, .6, .623, .647], .026, MAT.tail, 13, .0015);
  for (const g of [-1, 1]) box(m, [g * .31 - .012, .69, endZ(.31, .7, -1) - .03], [.024, .03, .03], CAP); // lamps beside the plate
  // towing eyes, mud flaps, washer jets, pivots of the wipers, aerial
  for (const z of [1.72, -2.13]) {
    for (const x of [.355, .395]) box(m, [x, .182, z - .02], [.008, .05, .04], MAT.grey);
    box(m, [.355, .174, z - .02], [.048, .009, .04], MAT.grey);
  }
  for (const g of [-1, 1]) {
    box(m, [g > 0 ? .56 : -.74, .125, -1.585], [.18, .16, .008], BLACK);
    box(m, [g * .3 - .01, deck(.3, .95) - .002, .94], [.02, .01, .018], BLACK);
    for (let i = 0; i < 5; i++) {
      const at = x => [g * x, deck(x, .85) + .001, .853 + i * .0098];
      tube(m, at(.14), at(.46), .0028, BLACK, 4);
    }
  }
  for (const x of [.34, -.22]) box(m, [x - .013, deck(x, .79) - .006, .787], [.026, .022, .026], BLACK);
  tube(m, [-.735, .9, .93], [-.735, .95, .925], .011, BLACK, 8);
  tube(m, [-.735, .945, .925], [-.735, 1.62, .72], .0025, CHROME, 5);
  // ---- trim along the side, handles, repeaters ----
  for (const [a, b, h, w] of [[-2.04, 1.655, STRIP, .0085], [-.862, .855, .232, .008]]) {
    const n = Math.ceil((b - a) / .2), S = [[0, -w], [.006, -w * .6], [.007, 0], [.0045, w * .6], [0, w]];
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
      const P = (q, [d, y]) => { const z = mix(a, b, q / n); return [sideX(z, h) + d, h + y, z]; };
      s.both(P(i, S[j]), P(i, S[j + 1]), P(i + 1, S[j + 1]), P(i + 1, S[j]), CHROME);
    }
  }
  for (const g of [-1, 1]) {
    const on = (z, y, d, h, w, l, q) => { const x = sideX(z, y); box(m, [g > 0 ? x + d : -x - d - w, y - h / 2, z - l / 2], [w, h, l], q); };
    for (const z of [-.17, -.9]) {
      on(z, .798, -.004, .044, .006, .135, CHROME);
      on(z, .79, -.002, .022, .0055, .118, BLACK);
      on(z, .805, .004, .022, .019, .128, CHROME);
    }
    on(1.69, STRIP, -.004, .04, .009, .078, BLACK);
    on(1.69, STRIP, -.003, .032, .015, .07, MAT.amber);
    for (let i = 0; i < 5; i++) {
      const y = .994 + i * .016, x = .7075 - (y - .985) * .3, a = [-1.08, -1.232].map(z => z + (y - .985) * .4);
      tube(m, [g * (x + .008), y, a[0]], [g * (x - .004), y, a[1]], .0035, MAT.grey, 5);
    }
    // mirrors
    tube(m, [g * .738, .935, .5], [g * .742, .952, .5], .017, BLACK, 10);
    tube(m, [g * .742, .95, .5], [g * .8, 1.02, .462], .006, BLACK, 8);
    const O = soft(rect(-.075, -.043, .075, .043), .022), rim = [[1, 0], [1, .018], [.82, .036], [.4, .044]];
    for (let j = 0; j + 1 < rim.length; j++) for (let i = 0; i < O.length; i++) {
      const v = (q, [w, d]) => [g * .84 + q[0] * w, 1.03 + q[1] * w, .425 + d], [a, b] = [O[i], O[(i + 1) % O.length]];
      s.quad(v(a, rim[j]), v(b, rim[j]), v(b, rim[j + 1]), v(a, rim[j + 1]), BLACK);
    }
    box(m, [g * .84 - .034, .996, .455], [.068, .068, .013], BLACK, 'Z');
    box(m, [g * .84 - .07, .992, .4245], [.14, .076, .004], BLACK);
    box(m, [g * .84 - .064, .997, .4235], [.128, .066, .003], CHROME, 'z');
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
  const zf = endZ(0, .41, 1) + .058, zr = endZ(0, .672, -1) - .014;
  box(m, [-.27, .348, zf - .012], [.54, .124, .009], BLACK);
  plate(m, 'vaz2106', [0, .41, zf], 1);
  box(m, [-.27, .612, zr + .004], [.54, .12, .02], BLACK);
  plate(m, 'vaz2106', [0, .672, zr], -1);
  for (const g of [-1, 1]) {
    screw(g * .2, .453, zf + .001, 1, .006);
    screw(g * .2, .715, zr - .001, -1, .006);
  }
  return m;
}

export function wheel() { // 13 inch steel wheel, silver, with slots, a black cap and a 175/70 tyre
  const t = new Mesh(), L = (p, n, [mat, col, e]) => t.lathe([0, 0, 0], p, n, col, mat, e), STEEL = [M.METAL, [.5, .51, .52], [0, 0]];
  L([
    [.165, -.082], [.23, -.09], [.268, -.084], [WR, -.064], [WR, -.024], [WR - .005, -.021], [WR - .005, -.015], [WR, -.012], [WR, .012],
    [WR - .005, .015], [WR - .005, .021], [WR, .024], [WR, .064], [.27, .083], [.235, .09], [.195, .087], [.182, .078],
  ], 40, MAT.tyre);
  L([[.183, .078], [.18, .085], [.173, .083], [.166, .06], [.158, .038], [.15, .034], [.125, .046], [.1, .052], [.075, .047], [.062, .046]], 40, STEEL);
  L([[.165, -.05], [0, -.05]], 20, MAT.dark);
  L([[.096, .05], [.094, .062], [.084, .073], [.066, .08], [.045, .083], [.032, .083]], 28, CHROME);
  L([[.032, .08], [.031, .089], [.024, .092], [0, .093]], 18, BLACK);
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2, w = .009, P = (r, q, y) => [Math.cos(a) * r - Math.sin(a) * q, y, Math.sin(a) * r + Math.cos(a) * q];
    t.quad(P(.118, -w, .0505), P(.118, w, .0505), P(.146, w * 1.3, .038), P(.146, -w * 1.3, .038), null, MAT.dark[1], MAT.dark[0], MAT.dark[2]);
  }
  return wheelFrom(t);
}

// ---- front doors, see doors.mjs ----
export const DOORS = {
  outline: DOOR, window: FRONT, mirror: { z: [.38, .56], y: [.945, 1.14], x: .734 },
  hinge: [.76, .6], paint: PAINT, thick: .05, jamb: .05 /* no more: the pillar is thin */,
  cabin: { floor: FLOOR, roof: 1.37, dash: .42, back: -1.45, cloth: SEAT, half: .68, top: .52, belt: .95, front: .86,
    seat: [.34, .5, -.1], wheel: [.34, .86, .28],
    // not the gutter, the handles, the slats and other rubber: they lie outside the shell
    line: f => f.every(v => v[1] < .94 && v[2] < -.4) ? false : f.every(v => v[1] < .7 && Math.abs(v[3]) < .6) ? false /* the edge of the wheel arch */
      : f[0][11] === BLACK[0] ? f.every(v => v[1] > .95 && v[2] > 0 && Math.abs(v[0]) < .63) /* seal of the windscreen */
      : f[0][11] === CHROME[0] ? f[0][8] !== RAIL[1][0] && f.every(v => v[1] > .95 && Math.abs(v[0]) < .752) : f[0][11] !== MAT.grey[0] },
  more: ({ open }) => {
    const L = foot.filter(p => p[1] > .1), F = [...L.map(([x, z]) => [-x, z]), ...[...L].reverse()];
    const q = (a, b, c, d) => open.quad(a, b, c, d, null, BLACK[1], BLACK[0], BLACK[2]);
    for (let i = 0; i + 1 < F.length; i++) { // top of the dashboard, up to the foot of the windscreen
      const [a, b] = [F[i], F[i + 1]], up = ([x, z]) => [x * .985, deck(x, z) + .03, z - .035], low = ([x, z]) => [x * .985, .862, Math.min(z - .04, .6)];
      q(low(b), low(a), up(a), up(b));
      q(low(a), low(b), up(b), up(a));
    }
    for (const g of [0, 1]) box(open, [g ? .65 : -.76, .218, -.86], [.11, .053, 1.58], BLACK); // step from the sill to the floor
    box(open, [.29, .815, .255], [.1, .09, .035], BLACK);
    for (const g of [0, 1]) box(open, [g ? .7 : -.72, FLOOR, -.86], [.02, .67, .59], BLACK); // back doors inside
    box(open, [-.66, FLOOR, -.86], [1.32, .22, .44], SEAT); // back seat, and the shelf behind it
    for (const x of [-.65, .01]) box(open, [x, .49, -.99], [.64, .44, .15], SEAT);
    box(open, [-.66, .925, -1.3], [1.32, .02, .35], BLACK);
    box(open, [-.54, .925, -1.43], [1.08, .02, .13], BLACK);
    tube(open, [0, 1.345, .27], [0, 1.29, .24], .006, BLACK, 6); // mirror
    box(open, [-.105, 1.245, .215], [.21, .055, .022], BLACK);
    for (const [x, w] of [[.34, .1], [.34, .035]]) box(open, [x - w, .9, .5], [w * 2, .012, .02], BLACK);
  },
};
const TINT = .26;
/** Its windows are clear, so the wall that closes other cabins behind the front seats is left out above the shelf. */
export const doors = () => {
  const d = openDoors(body(), DOORS), pane = MAT.glass, { open } = d, B = DOORS.cabin.back, at = (i, k) => open.v[i * 14 + k], i = [];
  for (let k = 0; k < open.i.length; k += 3) {
    const f = open.i.slice(k, k + 3);
    if (!f.every(v => Math.abs(at(v, 2) - B) < 1e-6 && at(v, 5) > .9)) i.push(...f);
  }
  open.i = i;
  for (const { v } of [d.open, d.left, d.right]) for (let k = 0; k < v.length; k += 14) if (v[k + 11] === pane[0] && v[k + 8] === pane[1][0]) v[k + 12] = TINT;
  return d;
};
