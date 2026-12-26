// Ferrari Testarossa (1984 to 1991), after the factory's dimensions, a four-view drawing and photographs of front, sides and tail.
// Factory: 4485 long, 1976 wide, 1130 high, wheelbase 2550, overhangs 1080 and 845, track 1518 in front and 1660 behind, tyres 225/50 VR 16 and 255/50 VR 16.
// From the drawing: the nose 600 high, the belt 780, the tail 800, the strakes from 820 in front of the middle to the opening before the rear wheel.
// Guessed: the depth of the openings, the dish of the engine lid, the mirrors, and everything inside. Each axle has its own wheels, see testarossa-wheels.mjs.
// The skin is one net for half of the car, as in porsche911.mjs: rows from the sill up to the widest outline, then on along rays to the middle, where `top(x, z)`
// gives the height: the wedge of the front lid, the shoulders, the cabin with the windscreen, and the low engine lid between the buttresses. The five strakes
// are `fin` strips raised on the sides that run into the opening before the rear wheel; the buttresses are lofted on the deck; the engine lid is a `pit` with
// slats; the tail lamps lie behind black slats. Shut lines are `crease`s, soft folds in the paint without dark strips.
// The horse and the names are trademarks of Ferrari, in a simple drawing of our own; `BRANDS=0` leaves them off.
import earcut from 'earcut';
import { M, Mesh, Soup, MAT, add, box, cr, cross, curve, hex, mir, mix, mul, norm, plate, sat, smooth, sub, tube } from './kit.mjs';
import { cutFace, openDoors } from './doors.mjs';
import { clearCabin } from './clear.mjs';
import { SHOWN, letters } from './badges.mjs';
import { REAR as AXLE2, backWheel, calliper, frontCalliper, wheel } from './testarossa-wheels.mjs';
export { backWheel, frontCalliper, wheel };
export const SPEC = {
  id: 'testarossa', name: 'Testarossa', length: 4.485, width: 1.976, height: 1.13, front: 2.355, rear: 2.13, axle: 1.275, track: 1.518, wheelR: .316,
  back: { track: 1.66, wheelR: .331 }, mass: 1600,
};
/** pieces that move against the body: front wheels, rear wheels, front callipers */
export const PARTS = [['trw_', wheel], ['trb_', backWheel], ['trk_', frontCalliper]];
const AX = SPEC.axle, PAINT = MAT.paint(hex('#c8161d')), BLACK = MAT.black, DARK = MAT.dark,
  PLASTIC = [BLACK[0], [.032, .034, .037], [0, 0]], GLOSS = [MAT.lens[0], [.012, .013, .015], [0, 0]],
  RED = [MAT.tail[0], [.13, .006, .007], [0, 0]], FLOOR = .2;

// ---- lines ----
/** outermost outline from above, rear centre to front centre: [x, z] */
const PLAN = cr([
  [0, -2.13], [.3, -2.126], [.55, -2.115], [.75, -2.095], [.86, -2.06], [.93, -2.01], [.965, -1.93], [.983, -1.8], [.988, -1.6], [.988, -1.2],
  [.985, -.95], [.97, -.7], [.95, -.5], [.93, -.3], [.915, -.1], [.905, .2], [.9, .5], [.9, .9], [.9, 1.3], [.897, 1.7], [.89, 1.95], [.875, 2.12],
  [.845, 2.23], [.79, 2.3], [.68, 2.337], [.5, 2.35], [.25, 2.355], [0, 2.355],
], 2);
const across = (l, i) => {
  const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return i === 0 ? [0, -1] : i === l.length - 1 ? [0, 1] : [(b[1] - a[1]) / d, (a[0] - b[0]) / d];
};
const OUT = PLAN.map((_, i) => across(PLAN, i));
/** how far the side, the nose and the tail lie inside the outline at a height, below its widest place */
const tuck = curve([[.17, .045], [.22, .02], [.28, .006], [.34, .001], [.4, 0]]);
const nose = curve([[.17, .1], [.22, .06], [.27, .03], [.31, .012], [.36, .003], [.45, 0]]);
const tail = curve([[.17, .14], [.22, .09], [.28, .05], [.33, .015], [.38, .003], [.45, 0]]);
const inward = (y, n) => mix(tuck(Math.min(y, .4)), (n > 0 ? nose : tail)(Math.min(y, .45)), n * n);
/** the height at which the outline is widest, how far inside it the deck begins, and how square the shoulder is */
const base = curve([[-2.13, .45], [-1.95, .43], [-1.6, .41], [-1, .4], [0, .4], [1.4, .4], [1.9, .41], [2.2, .43], [2.355, .45]]);
const round = curve([[-2.13, .06], [-2, .08], [-1.8, .1], [-1.2, .1], [-.6, .09], [0, .085], [.8, .085], [1.5, .08], [2, .065], [2.25, .05], [2.355, .045]]);
const square = curve([[-2.13, 2.2], [-1.9, 2.6], [-1.2, 2.9], [0, 2.9], [1.5, 2.8], [2.1, 2.3], [2.355, 2.1]]);
/** nearest place of the outline: how far away, its z, and how much it faces to the front or rear */
const edge = (x, z) => {
  let best = 9, at = 0, n = 0;
  for (let i = 0; i + 1 < PLAN.length; i++) {
    const [a, b] = [PLAN[i], PLAN[i + 1]], u = [b[0] - a[0], b[1] - a[1]], t = sat(((x - a[0]) * u[0] + (z - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2));
    const d = Math.hypot(x - a[0] - u[0] * t, z - a[1] - u[1] * t);
    if (d < best) [best, at, n] = [d, a[1] + u[1] * t, mix(OUT[i][1], OUT[i + 1][1], t)];
  }
  return [best, at, n];
};
const soften = (a, b, k) => (a + b + Math.sqrt((a - b) ** 2 + k * k)) / 2; // the higher one, with a fillet
/** height of the deck at its edge from the tail over the wings to the nose, and of the engine lid between the buttresses */
const WING = curve([[-2.13, .79], [-1.9, .805], [-1.2, .81], [-.6, .8], [0, .79], [.5, .78], [.92, .77], [1.3, .735], [1.7, .685], [2, .645], [2.25, .61],
  [2.355, .6]]);
const LID = curve([[-2.13, .8], [-1.9, .82], [-1.3, .86], [-.9, .885], [-.66, .9], [-.42, .92]]);
const midH = (x, z) => z > -.42 ? WING(z) : mix(LID(z), WING(z), smooth(.52, .56, x));
const deck = (x, z) => {
  const [d, at] = edge(x, z), H = midH(x, z), b = base(at), r = round(at), n = square(at), s = sat(d / r);
  return b + (H - b) * (1 - (1 - s) ** n) ** (1 / n);
};
/** roof line, half width of the cabin at the belt, its section from the middle (0) to the belt (1) in front and behind, and the rear window */
const ROOF = curve([[-.9, 1.09], [-.6, 1.105], [-.42, 1.11], [-.3, 1.12], [0, 1.125], [.3, 1.1], [.6, 1.02], [.95, .8]]);
const WAIST = curve([[-.9, .86], [-.4, .845], [0, .83], [.6, .82], [1, .8]]);
const BOWF = curve([[0, 1], [.4, .995], [.6, .975], [.7, .945], [.78, .89], [.85, .78], [.91, .56], [.96, .3], [1, 0], [1.15, -.6]]);
const BOWR = curve([[0, 1], [.6, .998], [.78, .985], [.86, .94], [.92, .82], [.96, .55], [1, 0], [1.15, -.6]]);
const bow = (u, z) => mix(BOWF(u), BOWR(u), smooth(.2, -.2, z));
const back = z => 1.1 + (z + .42) * .85;
/** windscreen: z of a height, bent back towards the pillars */
const screenZ = (x, y) => mix(.97, .33, (y - .78) / .32) - mix(.2, .11, sat((y - .78) / .32)) * (x / .78) ** 2;
const screen = (x, z) => {
  let lo = .5, hi = 1.5;
  for (let k = 0; k < 16; k++) screenZ(x, (lo + hi) / 2) > z ? lo = (lo + hi) / 2 : hi = (lo + hi) / 2;
  return lo;
};
const cabin = (x, z) => {
  const w = WAIST(z), belt = WING(z) - .004, u = x / w;
  let h = belt + (ROOF(z) - belt) * bow(Math.min(1.15, u), z) - Math.max(0, u - 1.15) * 1.5;
  if (z < -.25) h = -soften(-h, -back(z), .01);
  return z < 0 ? h : -soften(-h, -screen(x, z), .014);
};
const top = (x, z) => {
  const b = deck(x, z);
  return z > 1.05 ? b : soften(b, cabin(x, z), .012);
};
/** top edge of the buttresses from the roof down to the tail */
const SAIL = curve([[-2.08, .8], [-2, .81], [-1.7, .87], [-1.3, .95], [-.9, 1.02], [-.6, 1.065], [-.46, 1.08]]);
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
/** how far the fourth corner lies off the plane of the others */
const warp = ([a, b, c, d]) => { const n = norm(cross(sub(b, a), sub(c, a))), u = sub(d, a); return n[0] * u[0] + n[1] * u[1] + n[2] * u[2]; };
const middle = q => [0, 1].map(k => q.reduce((s, p) => s + p[k], 0) / q.length);
const turnOf = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const holds = (l, [u, v]) => l.reduce((s, a, i) => {
  const b = l[(i + 1) % l.length];
  return (a[1] > v) !== (b[1] > v) && u < a[0] + (v - a[1]) / (b[1] - a[1]) * (b[0] - a[0]) ? !s : s;
}, false);
/** whether the line from a to b runs through a convex face */
const cuts = (q, a, b) => {
  const w = area(q) < 0 ? -1 : 1;
  let [s, e] = [0, 1];
  for (let i = 0; i < q.length; i++) {
    const c = q[i], d = q[(i + 1) % q.length], u = turnOf(c, d, a) * w, v = turnOf(c, d, b) * w;
    if (u <= 0 && v <= 0) return false;
    if (u < 0) s = Math.max(s, u / (u - v));
    if (v < 0) e = Math.min(e, u / (u - v));
  }
  return e - s > 1e-9;
};
/** puts the pieces of one face together again where that leaves them convex, for fewer triangles */
const join = (l, at) => {
  const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-6;
  const straight = (r, m) => {
    const [a, b, c] = [r[(m + r.length - 1) % r.length], r[m], r[(m + 1) % r.length]], u = sub(b.slice(0, 3), a.slice(0, 3)),
      v = sub(c.slice(0, 3), b.slice(0, 3));
    return Math.hypot(...cross(u, v)) < 2e-5 * Math.hypot(...sub(c.slice(0, 3), a.slice(0, 3)));
  };
  const one = (a, b) => {
    for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
      const n = (i + 1) % a.length, k = (j + 1) % b.length;
      if (!same(a[i], b[k]) || !same(a[n], b[j])) continue;
      const r = [...a.slice(n), ...a.slice(0, n), ...[...b.slice(k), ...b.slice(0, k)].slice(1, -1)], w = Math.sign(area(r.map(at)));
      const bend = m => turnOf(at(r[(m + r.length - 1) % r.length]), at(r[m]), at(r[(m + 1) % r.length])) * w;
      const back = r.some((_, m) => { // the pieces also met along a second edge
        const [e, f, g] = [r[(m + r.length - 1) % r.length], r[m], r[(m + 1) % r.length]].map(at);
        return (f[0] - e[0]) * (g[0] - f[0]) + (f[1] - e[1]) * (g[1] - f[1]) < 0 && Math.abs(turnOf(e, f, g)) < 1e-7;
      });
      if (back || r.some((_, m) => bend(m) < -1e-10)) return null;
      for (let m = 0; m < r.length; m++) if (r.length > 3 && bend(m) < 1e-9 && straight(r, m)) r.splice(m--, 1);
      return r;
    }
    return null;
  };
  const o = [...l];
  for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) {
    const r = one(o[i], o[j]);
    if (r && r.length > 2) { o.splice(j, 1); o[i] = r; i = -1; break; }
  }
  return o;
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
  /** Gives everything inside an outline another material; null makes a hole. `on` picks the faces by their direction. */
  fill(at, outline, mat, on = () => true, turn = null, cut = null) {
    const T = parts(outline).map(t => [t, span(t)]), out = [];
    const all = this.f.flatMap(f => { // a warped face is cut as two flat ones
      const { p, mat } = f;
      if (p.length !== 4 || !meet(span(p.map(at)), span(outline)) || Math.abs(warp(p)) < 6e-4) return [f];
      return [{ p: [p[0], p[1], p[2]], mat }, { p: [p[0], p[2], p[3]], mat }];
    });
    for (const f of all) {
      const s = span(f.p.map(at)), nm = norm(f.p.reduce((a, v) => [a[0] + v[3], a[1] + v[4], a[2] + v[5]], [0, 0, 0])), t = on(nm, f) ? T.filter(q => meet(q[1], s)) : [];
      if (!t.length) { out.push(f); continue; }
      const q = f.p.map(at), whole = !outline.some((o, i) => cuts(q, o, outline[(i + 1) % outline.length]));
      const [a, b] = whole ? holds(outline, middle(q)) ? [[f.p], []] : [[], [f.p]] : cutFace(f.p, t.map(q => q[0]), at).map(l => join(l, at));
      if (!a.length) { out.push(f); continue; }
      for (const p of b) out.push({ p, mat: f.mat });
      cut?.push(...a);
      if (mat !== null) for (const p of a) out.push({ p: turn ? p.map(turn) : p, mat: mat ?? f.mat });
    }
    this.f = out;
    return this;
  }
  /** a shut line or a pressed edge: the paint turns in towards it from both sides, most of all at the line itself */
  crease(at, line, on, w = .006) {
    for (let k = 0; k + 1 < line.length; k++) {
      const [a, b] = [line[k], line[k + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(a[1] - b[1]) / l, (b[0] - a[0]) / l];
      for (const s of [1, -1]) {
        const o = [n[0] * w * s, n[1] * w * s], d = at === zy ? [0, -n[1] * s, -n[0] * s] : at === xy ? [-n[0] * s, -n[1] * s, 0] : [-n[0] * s, 0, -n[1] * s];
        const bend = v => {
          const q = at(v), far = Math.abs((q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]), g = Math.max(0, 1 - far / w) * 1.1;
          return [...v.slice(0, 3), ...norm([v[3] + d[0] * g, v[4] + d[1] * g, v[5] + d[2] * g])];
        };
        this.fill(at, [a, b, [b[0] + o[0], b[1] + o[1]], [a[0] + o[0], a[1] + o[1]]], undefined, on, bend);
      }
    }
    return this;
  }
  into(m) {
    for (const { p: raw, mat: [mat, col, e] } of this.f) for (const s of [1, -1]) {
      const known = raw.find(v => Math.hypot(v[3], v[4], v[5]) > .5); // the net has corners without a direction where its rays meet in the middle
      const p = raw.map(v => Math.hypot(v[3], v[4], v[5]) > .5 || !known ? v : [...v.slice(0, 3), ...known.slice(3)]);
      const q = p.map(v => m.vert([v[0] * s, v[1], v[2]], norm([v[3] * s, v[4], v[5]]), [v[2], v[1]], col, mat, e));
      if (s < 0) q.reverse();
      for (let k = 1; k + 1 < q.length; k++) m.tri(q[0], q[k], q[k + 1]);
    }
  }
}
/** an outline made wider by d */
const grow = (l, d) => {
  const q = area(l) > 0 ? l : [...l].reverse();
  return q.map((p, i) => {
    const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length], u = norm([p[0] - a[0], p[1] - a[1], 0]), v = norm([b[0] - p[0], b[1] - p[1], 0]);
    const n = [u[1] + v[1], -u[0] - v[0]], k = d / Math.max(.4, 1 + u[0] * v[0] + u[1] * v[1]);
    return [p[0] + n[0] * k, p[1] + n[1] * k];
  });
};
/** an outline with rounded corners */
const soft = (l, d, K = [0, .5, 1]) => l.flatMap((p, i) => {
  const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length], to = q => {
    const w = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(d, w * .45) / w;
    return [mix(p[0], q[0], k), mix(p[1], q[1], k)];
  };
  if (Math.abs(p[0]) < 1e-9 && (Math.abs(a[0]) < 1e-9 || Math.abs(b[0]) < 1e-9)) return [p]; // in the middle of the car
  const [u, v] = [to(a), to(b)], way = q => Math.atan2(q[1] - p[1], q[0] - p[0]);
  if (Math.cos(way(a) - way(b)) < -.9) return [p]; // nearly straight
  return K.map(k => [0, 1].map(j => u[j] * (1 - k) ** 2 + 2 * p[j] * k * (1 - k) + v[j] * k * k));
});
/** the tail unrolled round a line inside it: [angle from straight back, height] */
const round2 = v => [Math.atan2(v[0], -1 - v[2]), v[1]];
const turn = (x, y) => Math.atan2(x, -1 - endZ(x, y, -1));
/** lower edge of the skin */
const sill = z => mix(.17, .19, smooth(1.6, 2.1, Math.abs(z)));
const beside = n => n[0] > .3, before = n => n[2] > .12, behind = (n, f) => !f || f.p.every(v => v[2] < -1.3), above = n => n[1] > .3;
const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
/** half width of the side at a place */
const planX = z => {
  let i = 0;
  while (i + 2 < PLAN.length && PLAN[i + 1][1] < z) i++;
  const [a, b] = [PLAN[i], PLAN[i + 1]];
  return mix(a[0], b[0], sat((z - a[1]) / (b[1] - a[1])));
};
const sideX = (z, y) => {
  const w = planX(z), n = edge(w, z)[2];
  if (y <= base(z)) return w - inward(y, n) * Math.sqrt(1 - n * n);
  let lo = .3, hi = w;
  for (let k = 0; k < 18; k++) top((lo + hi) / 2, z) > y ? lo = (lo + hi) / 2 : hi = (lo + hi) / 2;
  return lo;
};
/** z of the front (e = 1) or the rear (-1) at a place seen from that end */
const endZ = (x, y, e) => {
  const X = Math.abs(x), l = e > 0 ? [...PLAN].reverse() : PLAN;
  let i = 0;
  while (i + 2 < l.length && l[i + 1][0] < X) i++;
  const z = mix(l[i][1], l[i + 1][1], sat((X - l[i][0]) / (l[i + 1][0] - l[i][0]))), n = edge(X, z)[2];
  if (y <= base(z)) return z - e * inward(y, n) * Math.max(.3, Math.abs(n));
  let lo = z - e * 1.1, hi = z;
  for (let k = 0; k < 20; k++) top(X, (lo + hi) / 2) > y ? lo = (lo + hi) / 2 : hi = (lo + hi) / 2;
  return lo;
};

// ---- outlines on the side, [z, y] ----
/** all the glass with its black frames, the door window, the quarter window behind it, and the door along the middle of its gap */
const WINDOWS = [[.82, .78], [.52, .935], [.31, 1.07], [-.4, 1.077], [-.58, .78]];
const PANE = soft([[.76, .8], [.5, .925], [.34, 1.05], [-.2, 1.07], [-.23, .8]], .015);
const LAST = soft([[-.28, .8], [-.28, 1.072], [-.4, 1.06], [-.56, .8]], .012);
const DOOR = [[.82, .25], [.82, .78], [.78, .8], [.5, .94], [.3, 1.06], [-.22, 1.075], [-.25, .8], [-.28, .78], [-.28, .25]];
/** wheel arches: [z, y, radius], and the corners of their edge from the sill in front of the wheel over it to the sill behind */
const ARCHES = [[AX, .316, .355], [-AX, .331, .38]];
const archOf = ([z, y, r]) => {
  const leg = g => { const Z = z + g * r * 1.008, lo = sill(Z); return [0, .35, .7].map(t => [mix(Z, z + g * r, t), mix(lo, y, t)]); };
  const arc = Array.from({ length: 33 }, (_, k) => [z + Math.cos(k / 32 * Math.PI) * r, y + Math.sin(k / 32 * Math.PI) * r]);
  return [...leg(1), ...arc, ...leg(-1).reverse()];
};
/** the strakes: the lower and the upper edge of the band they fan out in, from the front of the door to the opening, and how far they stand out */
const STRAKE = { lo: curve([[-.58, .28], [.82, .375]]), hi: curve([[-.58, .665], [.82, .44]]), out: curve([[-.58, .03], [-.2, .024], [.5, .01], [.82, .001]]) };

// ---- badges ----
const PIPE = [M.CHROME, [.36, .34, .31], [0, 0]], SILVER = [M.CHROME, [.62, .63, .65], [0, 0]], CHROME = MAT.chrome, ARM = [M.RUBBER, [.021, .022, .024], [0, 0]];
const inkFill = (m, at, h, l, [mat, col, e]) => {
  for (const t of parts(l)) {
    const q = t.map(([u, v]) => at(u, v, h)), n = norm(cross(sub(q[1], q[0]), sub(q[2], q[0]))), i = q.map(v => m.vert(v, n, [v[2], v[1]], col, mat, e));
    m.tri(...i);
  }
};
const ink = (m, at, h, l, w, mat) => {
  for (let i = 0; i + 1 < l.length; i++) {
    const [a, b] = [l[i], l[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(a[1] - b[1]) / d * w / 2, (b[0] - a[0]) / d * w / 2],
      e = [(b[0] - a[0]) / d * w * .3, (b[1] - a[1]) / d * w * .3];
    inkFill(m, at, h, [[a[0] - e[0] - n[0], a[1] - e[1] - n[1]], [b[0] + e[0] - n[0], b[1] + e[1] - n[1]], [b[0] + e[0] + n[0], b[1] + e[1] + n[1]],
      [a[0] - e[0] + n[0], a[1] - e[1] + n[1]]], mat);
  }
};
/** The shield in the simplest form that is still read as one: yellow, the three stripes above, and a horse of a few strokes. */
const shield = (m, at, tall) => {
  const Y = [M.RUBBER, hex('#f0c419'), [0, 0]], D = [M.RUBBER, [.012, .012, .013], [0, 0]], s = l => l.map(([x, y]) => [x * tall, y * tall]);
  inkFill(m, at, .002, s([[-.38, .6], [.38, .6], [.38, -.1], [.3, -.38], [0, -.52], [-.3, -.38], [-.38, -.1]]), D);
  inkFill(m, at, .003, s([[-.34, .56], [.34, .56], [.34, -.1], [.27, -.34], [0, -.47], [-.27, -.34], [-.34, -.1]]), Y);
  for (const [k, c] of [[0, '#2e8b3a'], [1, '#f2f2f0'], [2, '#c0272d']]) {
    inkFill(m, at, .0038, s([[-.34 + k * .2267, .46], [-.34 + (k + 1) * .2267, .46], [-.34 + (k + 1) * .2267, .56], [-.34 + k * .2267, .56]]), [M.RUBBER, hex(c), [0, 0]]);
  }
  const strokes = [[[-.04, -.3], [0, -.1], [.08, 0], [.1, .15], [.02, .25], [-.1, .3], [-.2, .22]], [[-.04, -.3], [-.15, -.15], [-.12, .05], [-.25, 0]],
    [[-.1, .1], [-.22, .12]], [[0, -.3], [.05, -.42]], [[-.04, -.3], [-.1, -.44]], [[.1, .15], [.22, 0], [.2, -.15]]];
  for (const l of strokes) ink(m, at, .0044, s(l), .05 * tall, D);
};

// ---- body ----
export function body() {
  const m = new Mesh(), s = new Soup(), k = new Skin();
  // ---- skin ----
  const LOW = 7, T = [0, .006, .02, .045, .08, .115, .15, .19, .23, .28, .34, .41, .5, .6, .72, .86, 1];
  const rows = Array.from({ length: LOW }, (_, j) => PLAN.map(([x, z], i) => {
    const lo = sill(z), y = lo + (base(z) - lo) * [0, .1, .22, .38, .56, .78, 1][j];
    const d = inward(y, OUT[i][1]);
    return [Math.max(0, x - OUT[i][0] * d), y, z - OUT[i][1] * d];
  })).concat(T.slice(1).map(t => PLAN.map(([x, z]) => {
    const X = x * (1 - t), Z = mix(z, z * .86, t);
    return [X, top(X, Z), Z];
  })));
  k.grid(rows, PAINT);
  /** the finished net, to find a place on it: position and normal */
  const net = k.f.map(({ p }) => p);
  const place = (at, on) => {
    const near = net.filter(p => on(p[0].slice(3), { p })).map(p => [p.map(at), p]).map(([q, p]) => [q, p, span(q)]);
    return ([u, v]) => {
      let best = null;
      for (const [q, p, b] of near) {
        if (u < b[0][0] - 1e-6 || u > b[0][1] + 1e-6 || v < b[1][0] - 1e-6 || v > b[1][1] + 1e-6) continue;
        for (const [i, j] of [[1, 2], [2, 3]]) {
          const w = area([q[0], q[i], q[j]]);
          if (Math.abs(w) < 1e-10) continue;
          const a = area([[u, v], q[i], q[j]]) / w, c = area([q[0], [u, v], q[j]]) / w, d = 1 - a - c;
          if (a > -1e-4 && c > -1e-4 && d > -1e-4) best = p[0].map((h, n) => h * a + p[i][n] * c + p[j][n] * d);
        }
        if (best) break;
      }
      if (!best) throw new Error('nothing at ' + u + ' ' + v);
      return best;
    };
  };
  const FRONT = place(xy, before), REAR = place(round2, behind), SIDE = place(zy, beside), TOP = place(xz, above);
  /** one view of the car: where a place on it is, `d` metres below the surface; `flip` if its outlines run clockwise seen from outside */
  const view = (at, on, find, way, flip) => ({ at, on, flip, way, p: (q, d = 0) => { const v = find(q); return way(v, d); } });
  const V = {
    front: view(xy, before, FRONT, (v, d) => [v[0], v[1], v[2] - d], false),
    rear: view(round2, behind, REAR, (v, d) => [v[0] - v[3] * d * (v[0] > .01 ? 1 : 0), v[1], v[2] - v[5] * d], true),
    side: view(zy, beside, SIDE, (v, d) => [v[0] - d, v[1], v[2]], true),
    top: view(xz, above, TOP, (v, d) => [v[0], v[1] - d, v[2]], true),
  };
  const dense = (l, d) => l.flatMap((p, i) => {
    const q = l[(i + 1) % l.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / d));
    return Array.from({ length: n }, (_, j) => [mix(p[0], q[0], j / n), mix(p[1], q[1], j / n)]);
  });
  const shrink = (l, d) => grow(l, -d).map(([u, v], i) => [Math.abs(l0(l, i)[0]) < 1e-6 ? 0 : u, v]);
  const l0 = (l, i) => (area(l) > 0 ? l : [...l].reverse())[i];
  const both = (a, b, c, mat, flip) => { const t = flip ? [a, c, b] : [a, b, c]; s.tri(...t, mat); s.tri(...t.map(mir).reverse(), mat); };
  /** An opening with walls and a floor: steps of [how far inside the outline, how deep, material of the wall down to there]. Outlines that start at the
   *  middle go across it. */
  const pit = (w, outline, steps, floor, step = .07, follow = false) => {
    const base0 = dense(area(outline) > 0 ? outline : [...outline].reverse(), step), [inner, deepest] = steps.at(-1), cut = [];
    if (follow) k.fill(w.at, shrink(base0, inner), null, w.on, null, cut); // the floor is as curved as the surface above it
    k.fill(w.at, outline, null, w.on);
    for (const f of cut) {
      const q = f.map(v => w.way(v, deepest));
      for (let i = 1; i + 1 < q.length; i++) both(q[0], q[i], q[i + 1], floor);
    }
    let a = base0, pa = a.map(q => w.p(q));
    for (const [inside, deep, mat] of steps) {
      const b = shrink(base0, inside), pb = b.map(q => w.p(q, deep));
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length;
        if (base0[i][0] < 1e-6 && base0[j][0] < 1e-6 && w !== V.side) continue;
        both(pa[i], pa[j], pb[j], mat, w.flip);
        both(pa[i], pb[j], pb[i], mat, w.flip);
      }
      [a, pa] = [b, pb];
    }
    if (floor && !follow) for (const t of parts(a)) both(...t.map(q => pa[a.findIndex(r => r[0] === q[0] && r[1] === q[1])]), floor, w.flip);
  };
  /** a flat piece lying d below the surface (above it if negative), with an edge down to e */
  const slab = (w, outline, d, mat, e = d + .01, step = .07) => {
    const l = dense(area(outline) > 0 ? outline : [...outline].reverse(), step), a = l.map(q => w.p(q, d)), b = l.map(q => w.p(q, e));
    for (const t of parts(l)) both(...t.map(q => a[l.findIndex(r => r[0] === q[0] && r[1] === q[1])]), mat, w.flip);
    for (let i = 0; i < l.length; i++) {
      const j = (i + 1) % l.length;
      if (l[i][0] < 1e-6 && l[j][0] < 1e-6 && w !== V.side) continue;
      both(a[i], b[i], b[j], mat, w.flip);
      both(a[i], b[j], a[j], mat, w.flip);
    }
  };
  /** a strake: a strip standing out from the side between two edges, closed at both ends, so that it can cross the opening behind the door */
  const fin = (yc, th, z0, z1, n = 20) => {
    const at = (t, up, out) => { const z = mix(z0, z1, t), c = yc(z), h = th(z) / 2; return V.side.p([z, c + up * h], out ? -STRAKE.out(z) : .001); };
    for (let i = 0; i < n; i++) {
      const [a, b] = [i / n, (i + 1) / n];
      s.both(at(a, -1, 1), at(b, -1, 1), at(b, 1, 1), at(a, 1, 1), PAINT);
      s.both(at(a, 1, 1), at(b, 1, 1), at(b, 1, 0), at(a, 1, 0), PAINT);
      s.both(at(a, -1, 0), at(b, -1, 0), at(b, -1, 1), at(a, -1, 1), PAINT);
    }
    s.both(at(0, -1, 0), at(0, -1, 1), at(0, 1, 1), at(0, 1, 0), PAINT);
    s.both(at(1, -1, 1), at(1, -1, 0), at(1, 1, 0), at(1, 1, 1), PAINT);
  };
  const LOWER = [PLASTIC[0], PLASTIC[1], [0, 0]], W2 = .007;

  // ---- glass ----
  const SCREEN = soft([[0, .955], [.35, .925], [.6, .85], [.76, .75], [.63, .27], [.35, .305], [0, .315]], .03);
  const PANEL = [[0, .925], [.33, .897], [.56, .83], [.7, .75], [.575, .32], [.33, .33], [0, .34]];
  const BACK = soft([[0, -.435], [.5, -.44], [.5, -.635], [0, -.635]], .03);
  k.fill(xz, SCREEN, BLACK, above).fill(xz, PANEL, MAT.glass, above).fill(xz, grow(BACK, .02), BLACK, above).fill(xz, BACK, MAT.glass, above);
  k.fill(zy, WINDOWS, BLACK, beside).fill(zy, PANE, MAT.glass, beside).fill(zy, LAST, MAT.glass, beside);

  // ---- front lid ----
  // the slot that lets the air out of the radiator, with four louvres; shut lines of the lid and of the lids over the headlamps, which stay down
  pit(V.top, soft([[0, 1.1], [.33, 1.1], [.33, 1.2], [0, 1.2]], .012), [[.004, .03, PAINT]], DARK, .05);
  for (let i = 0; i < 4; i++) slab(V.top, [[0, 1.115 + i * .022], [.31, 1.115 + i * .022], [.31, 1.121 + i * .022], [0, 1.121 + i * .022]], .012, PLASTIC, .03, .08);
  k.crease(xz, [[.18, 1.78], [.18, 2.27], [.8, 2.27], [.8, 1.78], [.18, 1.78]], above, W2);
  k.crease(xz, [[0, 2.2], [.18, 2.2]], above, W2);
  k.crease(xz, [[.18, 1.78], [.66, .98]], above, W2);
  k.crease(xz, [[0, .975], [.66, .975]], above, W2);

  // ---- front ----
  // the bumper's upper edge, all the way round to the wheel arch
  k.crease(xy, [[0, .565], [.88, .565]], before, W2);
  k.crease(zy, [[2.34, .565], [1.66, .565]], beside, W2);
  // lamps in the bumper: amber above, two white lamps below, in one black frame
  pit(V.front, soft(rect(.5, .372, .83, .5), .012), [[.004, .005, BLACK], [.007, .018, GLOSS]], GLOSS, .08);
  slab(V.front, soft(rect(.515, .455, .815, .492), .006), .012, [MAT.amber[0], [.3, .095, .012], MAT.amber[2]], .018, .08);
  for (const [a, b] of [[.515, .66], [.67, .815]]) slab(V.front, soft(rect(a, .38, b, .447), .006), .012, [MAT.head[0], [.42, .43, .45], MAT.head[2]], .018, .08);
  // the grille between them, with two bars across and upright slats
  pit(V.front, soft(rect(0, .352, .47, .505), .01), [[.004, .006, PAINT], [.008, .055, BLACK]], DARK, .08);
  for (const y of [.397, .452]) slab(V.front, rect(0, y - .004, .455, y + .004), .03, PLASTIC, .055, .1);
  for (const x of [.08, .16, .24, .32, .4]) slab(V.front, rect(x - .004, .36, x + .004, .5), .035, PLASTIC, .055, .1);
  // the black lip below, which goes on along the sills
  k.fill(xy, [[0, .1], [.95, .1], [.95, .2], [.9, .25], [.75, .295], [0, .3]], LOWER, before);
  k.fill(zy, [[-2.2, .1], [2.4, .1], [2.4, .27], [-2.2, .27]], PLASTIC, beside);

  // ---- rear ----
  // places are [x, height], or [z, height] round the corner on the side of the car
  const R = q => q[0] >= 0 ? [turn(q[0], q[1]), q[1]] : [Math.atan2(sideX(q[0], q[1]), -1 - q[0]), q[1]], at2 = l => l.map(R);
  // one black band across the whole tail: the lamps and the mesh lie in it, five slats before them
  pit(V.rear, at2([[0, .5], [.45, .5], [.8, .5], [.94, .5], [.94, .755], [.8, .755], [.45, .755], [0, .755]]), [[.004, .006, BLACK], [.008, .045, BLACK]], DARK, .08);
  slab(V.rear, at2(rect(.62, .525, .92, .74)), .03, MAT.tail, .045, .08);
  slab(V.rear, at2(rect(.5, .525, .62, .74)), .03, [MAT.amber[0], [.3, .095, .012], MAT.amber[2]], .045, .08);
  slab(V.rear, at2(rect(.44, .525, .5, .74)), .03, MAT.reverse, .045, .08);
  slab(V.rear, at2(rect(.62, .525, .92, .58)), .028, MAT.brake, .045, .08);
  for (let i = 0; i < 5; i++) slab(V.rear, at2(rect(0, .527 + i * .05, .935, .541 + i * .05)), .003, PLASTIC, .016, .08);
  // the painted bumper below the band, the black valance under it with the plate and the exhausts
  k.crease(xy, [[0, .495], [.9, .495]], behind, W2);
  k.crease(xy, [[0, .405], [.9, .405]], behind, W2);
  k.fill(round2, at2([[0, .1], [.95, .1], [.95, .4], [0, .4]]), PLASTIC, behind);
  pit(V.rear, at2(soft(rect(0, .22, .31, .345), .012)), [[.012, .02, PLASTIC]], PLASTIC, .07, true);
  pit(V.rear, at2(rect(.4, .205, .58, .29)), [[.004, .12, BLACK]], DARK, .08);
  const zt = REAR(R([.49, .247]))[2];
  for (const x of [.445, .535]) for (const g of [1, -1]) {
    tube(m, [g * x, .247, zt + .12], [g * x, .247, zt - .022], .031, PIPE, 12);
    tube(m, [g * x, .247, zt + .03], [g * x, .247, zt - .021], .027, DARK, 12);
    box(m, [g * x - .024, .223, zt + .025], [.048, .048, .006], DARK);
  }

  // ---- sides ----
  // the opening before the rear wheel that the strakes run into, the strakes, the shut lines of the door, its small handle
  pit(V.side, soft([[-.36, .27], [-.36, .665], [-.58, .665], [-.58, .27]], .015), [[.004, .012, PAINT], [.012, .14, BLACK]], DARK, .05);
  for (let i = 0; i < 5; i++) fin(z => mix(STRAKE.lo(z), STRAKE.hi(z), i / 4), z => mix(.014, .03, (.82 - z) / 1.4), .82, -.58);
  k.crease(zy, [[.82, .8], [.82, .27], [-.28, .27], [-.28, .8]], beside, W2);
  pit(V.side, soft(rect(-.2, .7, -.12, .74), .006), [[.003, .02, BLACK]], BLACK, .05);
  // wheel arches
  for (const A of ARCHES) { const l = archOf(A); k.fill(zy, [...l, [l.at(-1)[0], 0], [l[0][0], 0]], null, beside); }
  k.into(m);
  for (const A of ARCHES) {
    // the edge of the wing turns in round the wheel, then the dark liner; the edge follows the very corners that were cut
    const [z, y0, r] = A, l = archOf(A), X = l.map(p => SIDE([p[0], Math.max(p[1], sill(p[0]) + .002)])[0]);
    const v = (i, x, d = 0) => [x, y0 + (l[i][1] - y0) * (1 + d / r), z + (l[i][0] - z) * (1 + d / r)];
    for (let i = 0; i + 1 < l.length; i++) {
      const n = i + 1;
      s.both(v(i, X[i]), v(i, X[i] - .006, -.003), v(n, X[n] - .006, -.003), v(n, X[n]), PAINT);
      s.both(v(i, X[i] - .006, -.003), v(i, X[i] - .024, -.002), v(n, X[n] - .024, -.002), v(n, X[n] - .006, -.003), PAINT);
      s.both(v(i, X[i] - .024, -.002), v(i, X[i] - .03, .012), v(n, X[n] - .03, .012), v(n, X[n] - .024, -.002), DARK);
      s.both(v(i, X[i] - .03, .012), v(i, .5, .012), v(n, .5, .012), v(n, X[n] - .03, .012), DARK);
      s.both([.5, y0 - .1, z], v(n, .5, .012), v(i, .5, .012), [.5, y0 - .1, z], DARK);
    }
  }

  // ---- engine lid ----
  // sunk between the buttresses, black slats along it, the raised middle with its slot
  pit(V.top, [[0, -.68], [.52, -.68], [.52, -1.98], [0, -1.98]], [[.015, .03, PAINT]], DARK, .08, true);
  for (let i = 0; i < 14; i++) {
    const x = .018 + i * .036;
    slab(V.top, [[x - .005, -.7], [x + .005, -.7], [x + .005, -1.96], [x - .005, -1.96]], .006, PLASTIC, .03, .1);
  }
  {
    const z0 = -.9, z1 = -1.56, hi = (x, z) => top(x, z) + .06, lo = (x, z) => top(x, z) - .03;
    const B = [[0, lo(0, z0), z0], [.33, lo(.33, z0), z0], [.33, lo(.33, z1), z1], [0, lo(0, z1), z1]];
    const Tp = [[0, hi(0, z0 - .05), z0 - .05], [.29, hi(.29, z0 - .05), z0 - .05], [.29, hi(.29, z1 + .04), z1 + .04], [0, hi(0, z1 + .04), z1 + .04]];
    s.both(Tp[1], Tp[2], Tp[3], Tp[0], PAINT);
    s.both(B[1], B[2], Tp[2], Tp[1], PAINT);
    s.both(B[0], B[1], Tp[1], Tp[0], PAINT);
    s.both(B[2], B[3], Tp[3], Tp[2], PAINT);
    box(m, [-.09, hi(0, z1 + .06) - .002, z1 + .04], [.18, .006, .07], DARK);
  }
  // the buttresses: lofted along the deck from the roof to the tail, their outer face leaning in like the body below, the inner one down to the lid
  {
    const sec = z => { const ox = planX(z) - round(z) - .004, hb = WING(z) + .004, t = SAIL(z); return [[ox, hb, z - .06], [ox - .085, t, z], [.64, t, z], [.53, LID(z) - .025, z - .02]]; };
    const ZS = [];
    for (let z = -.46; z > -2.08; z -= .07) ZS.push(z);
    ZS.push(-2.08);
    let prev = sec(ZS[0]);
    both(prev[0], prev[1], prev[2], PAINT);
    both(prev[0], prev[2], prev[3], PAINT);
    for (const z of ZS.slice(1)) {
      const next = sec(z);
      for (let i = 0; i < 3; i++) s.both(prev[i], next[i], next[i + 1], prev[i + 1], PAINT);
      prev = next;
    }
  }
  // the rear brake callipers, in front of the axle and a little below it
  for (const g of [1, -1]) {
    const q = calliper(1, AXLE2, .56), b = m.n, c = Math.cos(.26), e = Math.sin(.26);
    const put = ([x, y, Z], w) => [g * x + w * g * SPEC.back.track / 2, g * y * c - Z * e + w * SPEC.back.wheelR, Z * c + g * y * e - w * AX];
    for (let k = 0; k < q.v.length; k += 14) {
      const u = q.v.slice(k, k + 14);
      m.v.push(...put(u.slice(0, 3), 1), ...put(u.slice(3, 6), 0), ...u.slice(6));
    }
    m.i.push(...q.i.map(i => i + b));
  }
  // underbody
  box(m, [-.55, .14, -1.95], [1.1, .09, 4.1], DARK);
  for (const g of [0, 1]) box(m, [g ? .55 : -.88, .145, -.85], [.33, .06, 1.7], DARK);
  for (const [z, w, y] of [[1.92, .84, .16], [-1.72, .9, .17]]) box(m, [-w, y, z], [2 * w, .22, .02], DARK);
  for (const [z0, z1] of [[1.94, 2.28], [-2.08, -1.7]]) box(m, [-.7, .16, z0], [1.4, .04, z1 - z0], DARK);

  // ---- mirrors ----
  // sections from the foot outwards: [x, rear and front end, lower and upper end]; a flat arm from the front of the door
  const shell2 = [[.905, .58, .74, .85, .915], [.93, .56, .76, .84, .925], [.98, .55, .77, .835, .93], [1.04, .56, .76, .84, .925], [1.08, .58, .74, .85, .915],
    [1.095, .61, .71, .865, .9]];
  const MR = 16, bend = (c, n) => Math.sign(c) * Math.abs(c) ** n;
  const on3 = ([x, z0, z1, y0, y1], i) => {
    const a = i / MR * Math.PI * 2, c = Math.cos(a), e = Math.sin(a);
    return [x, mix(y0, y1, .5 + .5 * bend(e, .85)), c < 0 ? mix(mix(z0, z1, .3), z0, bend(-c, .5)) : mix(mix(z0, z1, .3), z1, bend(c, .8))];
  };
  for (let j = 0; j + 1 < shell2.length; j++) for (let i = 0; i < MR; i++) {
    const [a, b] = [shell2[j], shell2[j + 1]], f = [on3(a, i), on3(b, i), on3(b, i + 1), on3(a, i + 1)];
    s.both(f[0], f[1], f[2], f[3], PAINT);
  }
  for (const [e, w] of [[shell2[0], 1], [shell2.at(-1), -1]]) for (let i = 1; i + 1 < MR; i++) {
    const f = [on3(e, 0), on3(e, i), on3(e, i + 1)];
    both(...(w > 0 ? f : f.reverse()), PAINT);
  }
  const mirrorGlass = soft([[.91, .855], [1.065, .855], [1.075, .905], [1.04, .918], [.91, .915]], .012, [0, .33, .67, 1]);
  for (const t of parts(mirrorGlass)) both(...t.map(([x, y]) => [x, y, .575]), CHROME, true);
  for (const g of [1, -1]) {
    box(m, [g > 0 ? .84 : -.96, .845, .63], [.12, .02, .06], BLACK);
    box(m, [g > 0 ? .83 : -.86, .8, .62], [.03, .05, .08], BLACK);
  }
  // wipers
  for (const [a, b] of [[.45, -.1], [-.05, -.6]]) {
    const at = (x, z) => { const X = Math.abs(x), Z = z - .3 * X * X; return [x, top(X, Z) + .012, Z]; };
    for (let i = 0; i < 4; i++) tube(m, at(mix(a, b, i / 4), mix(.9, .85, i / 4)), at(mix(a, b, (i + 1) / 4), mix(.9, .85, (i + 1) / 4)), .006, ARM, 5);
  }
  s.into(m, 38);

  // ---- plates and badges ----
  const zf = endZ(0, .43, 1) - .02, zr = REAR(R([0, .282]))[2] + .006;
  box(m, [-.268, .368, zf - .028], [.536, .124, .026], BLACK);
  plate(m, 'testarossa', [0, .43, zf], 1);
  box(m, [-.268, .22, zr], [.536, .124, .012], BLACK);
  plate(m, 'testarossa', [0, .282, zr - .004], -1);
  if (SHOWN) {
    const c = [0, top(0, 2.3) + .003, 2.3], n = norm([0, 1, .12]), r = [1, 0, 0], t = cross(n, r);
    shield(m, (u, v, h = 0) => add(c, add(mul(r, u), add(mul(t, v), mul(n, h)))), .05);
    const lid = [0, top(0, -2.045) + .006, -2.045];
    letters(m, (u, v, h = 0) => [lid[0] - u, lid[1] + h, lid[2] + v], 'Ferrari', .03, { bold: .2, slant: .3, gap: .14, mat: SILVER });
    const on = (y, cx) => (u, v, h) => { const x = cx - u, p = REAR(R([Math.abs(x), y + v])); return [x, y + v, p[2] - h]; };
    letters(m, on(.767, -.62), 'testarossa', .019, { bold: .2, gap: .1, mat: SILVER });
  }
  return m;
}

// ---- front doors, see doors.mjs ----
export const DOORS = {
  outline: DOOR, window: PANE, mirror: { z: [.53, .8], y: [.79, .95], x: .9 },
  // the black arm of the mirror reaches into the door: a part of its own, not the skin of the door
  also: f => f.every(v => v[11] === BLACK[0] && v[8] === BLACK[1][0] && v[1] > .79 && v[1] < .95 && v[2] > .6 && v[2] < .8 && Math.abs(v[0]) > .8),
  hinge: [.86, .8], paint: PAINT, thick: .055, jamb: .07, min: .3,
  cabin: { floor: FLOOR, roof: 1.08, dash: .55, back: -.52, half: .76, top: .52, belt: .78, front: 1, gap: .006,
    seat: [.36, .25, -.08], wheel: [.36, .66, .32], wide: .85,
    // only faces that look outwards, above the belt, and not the buttresses: the walls of cut openings would be pushed out through the paint
    line: f => f.every(v => v[1] > .74 && v[2] < 1 && v[2] > -.95 && !(v[2] < -.42 && Math.abs(v[0]) > .55) && v[3] * v[0] + v[4] * (v[1] - .5) > .2 * Math.hypot(v[0], v[1] - .5))
      && f[0][11] !== M.TLAMP && f[0][8] !== ARM[1][0] },
};
export const doors = () => clearCabin(openDoors(body(), DOORS), DOORS.cabin, { from: -.6, shelf: .8, end: -.64 });
