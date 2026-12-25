// Porsche 911 Turbo S coupé, type 992.2 (2025 on), after Porsche's technical data (10/2025), press photographs of front and rear, and a four-view drawing
// of the 992.
// Porsche: 4551 long, 1900 wide, 2033 with mirrors, 1305 high, wheelbase 2450, track 1583 in front and 1588 behind, tyres 255/35 R20 and 325/30 R21.
// Each axle has its own wheels, see porsche-wheels.mjs.
// The skin is one net for half of the car. Its rows run from the sill to the outline seen from above, and on along rays to the middle of the car, where
// `top(x, z)`
// gives the height: wings, lids, windscreen, roof and rear window in one, joined softly. Windows, lamps and openings are cut into it, as in vaz2106.mjs;
// `pit` sinks an opening with its own walls and floor, `crease` draws the shut lines as soft folds in the paint, without dark strips.
// The crest and the names are trademarks of Porsche, in a simple drawing of our own; `BRANDS=0` leaves them off.
import earcut from 'earcut';
import { M, Mesh, Soup, MAT, add, box, cr, cross, curve, hex, mir, mix, mul, norm, plate, sat, smooth, sub, tube } from './kit.mjs';
import { cutFace, openDoors } from './doors.mjs';
import { clearCabin } from './clear.mjs';
import { SHOWN, flat, letters } from './badges.mjs';
import { REAR as AXLE2, backWheel, calliper, frontCalliper, wheel } from './porsche-wheels.mjs';
import { furnish } from './porsche-cabin.mjs';
export { backWheel, frontCalliper, wheel };
export const SPEC = {
  id: 'porsche911', name: '911 Turbo S', length: 4.551, width: 1.9, height: 1.305, front: 2.258, rear: 2.293, axle: 1.225, track: 1.583, wheelR: .343,
  back: { track: 1.588, wheelR: .364 }, mass: 1725,
};
/** pieces that move against the body: front wheels, rear wheels, front callipers */
export const PARTS = [['trw_', wheel], ['trb_', backWheel], ['trk_', frontCalliper]];
const AX = SPEC.axle, PAINT = MAT.paint(hex('#6f7c8c')), BLACK = MAT.black, DARK = MAT.dark,
  PLASTIC = [BLACK[0], [.032, .034, .037], [0, 0]], GLOSS = [MAT.lens[0], [.012, .013, .015], [0, 0]], SMOKE = [MAT.lens[0], [.05, .052, .056], [0, 0]],
  RED = [MAT.tail[0], [.13, .006, .007], [0, 0]], STEEL = [M.CHROME, [.5, .47, .43], [0, 0]], FLOOR = .2;

// ---- lines ----
/** outermost outline from above, rear centre to front centre: [x, z] */
const PLAN = cr([
  [0, -2.293], [.24, -2.28], [.4, -2.252], [.526, -2.213], [.62, -2.17], [.7, -2.115], [.775, -2.03], [.835, -1.93], [.886, -1.81], [.922, -1.68],
  [.943, -1.5], [.95, -1.3], [.95, -1.1], [.939, -.92], [.914, -.77], [.884, -.63], [.866, -.47], [.86, -.2], [.862, .1], [.872, .4], [.889, .65], [.91, .85],
  [.92, 1.05], [.924, 1.3], [.919, 1.5], [.9, 1.68], [.864, 1.83], [.802, 1.945], [.705, 2.04], [.575, 2.118], [.4, 2.195], [.2, 2.245], [0, 2.258],
], 2);
const across = (l, i) => {
  const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return i === 0 ? [0, -1] : i === l.length - 1 ? [0, 1] : [(b[1] - a[1]) / d, (a[0] - b[0]) / d];
};
const OUT = PLAN.map((_, i) => across(PLAN, i));
/** how far the side, the nose and the tail lie inside the outline at a height, below its widest place */
const tuck = curve([[.13, .07], [.17, .035], [.2, .016], [.25, .012], [.32, .016], [.42, .01], [.58, 0]]);
const nose = curve([[.15, .05], [.17, .022], [.19, .006], [.22, 0], [.3, .012], [.4, .004], [.47, 0]]);
const tail = curve([[.17, .11], [.2, .03], [.225, .002], [.27, .012], [.36, .016], [.4, .026], [.46, .026], [.55, .014], [.64, 0]]);
const inward = (y, n) => mix(tuck(Math.min(y, .58)), n > 0 ? nose(Math.min(y, .47)) : tail(Math.min(y, .64)), n * n);
/** the height at which the outline is widest, and how far the edge above it is rounded */
const base = curve([[-2.3, .64], [-1.9, .62], [-1.3, .59], [-.5, .57], [.6, .57], [1.3, .6], [1.7, .55], [2, .5], [2.26, .47]]);
const round = curve([[-2.3, .06], [-2.1, .09], [-1.8, .3], [-1.5, .4], [-1, .34], [-.5, .19], [.4, .18], [1.2, .21], [1.7, .2], [2, .13], [2.26, .05]]);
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
/** middle of the front lid, top of the wings, middle of the tail */
const LID = curve([[1, .885], [1.15, .853], [1.3, .817], [1.5, .762], [1.7, .7], [1.905, .636], [2.05, .583], [2.17, .546], [2.26, .525]]);
const WING = curve([[-2.2, .8], [-2.05, .82], [-1.9, .848], [-1.7, .874], [-1.5, .892], [-1.2, .9], [-.8, .895], [-.3, .888], [.6, .89], [.97, .886],
  [1.34, .846], [1.52, .813], [1.6, .776], [1.7, .706], [1.86, .592], [1.95, .553], [2.05, .528], [2.2, .505]]);
/** the tail rises from its edge to the engine lid */
const tailed = (h, z, d, n) => z > -1.2 ? h : -soften(-h, -Math.min(.655 + 1.05 * d + (1 - n * n) * .5, 1.4), .03);
const deck = (x, z) => {
  const [d, at, n] = edge(x, z), mid = z > .9 ? LID(z) : z > 0 ? mix(.889, .885, z / .9) : .889;
  const rib = .007 * smooth(.285, .315, x) * smooth(2.1, 1.7, z) * smooth(.9, 1, z); // the lid is raised beside its middle
  let h = mix(mid + rib, WING(z), smooth(.33, .64, x));
  h = tailed(h, z, d, n);
  const b = base(at), r = round(at), s = sat(d / r);
  return b + (h - b) * Math.sqrt(1 - (1 - s) ** 2);
};
/** roof line, half width of the cabin at the waist, and its section from the middle (0) to the waist (1) */
const ROOF = curve([[-2.3, .75], [-2.1, .855], [-2, .895], [-1.905, .926], [-1.638, 1.009], [-1.4, 1.077], [-1.17, 1.146], [-.886, 1.227], [-.7, 1.264],
  [-.5, 1.291], [-.25, 1.305],
  [0, 1.293], [.2, 1.268], [.5, 1.2], [.8, 1.1], [1.1, .95]]);
const WAIST = curve([[-2, .53], [-1.85, .55], [-1.6, .6], [-1.35, .652], [-1.1, .698], [-.8, .734], [-.3, .754], [.2, .758], [.5, .746], [.65, .73],
  [1.1, .7]]);
const BOW = curve([[0, 1], [.3, .988], [.5, .965], [.6, .948], [.68, .92], [.74, .86], [.8, .74], [.87, .49], [.933, .24], [1, 0], [1.15, -.6]]);
/** windscreen: z of a height, bent back towards the pillars */
const screenZ = (x, y) => mix(.94, .2, (y - .892) / .35) - mix(.31, .19, sat((y - .89) / .35)) * (x / .7) ** 2;
const screen = (x, z) => {
  let lo = .6, hi = 1.6;
  for (let k = 0; k < 16; k++) screenZ(x, (lo + hi) / 2) > z ? lo = (lo + hi) / 2 : hi = (lo + hi) / 2;
  return lo;
};
const cabin = (x, z) => {
  const w = WAIST(z), belt = z < -1 ? mix(.885, .84, sat((-1 - z) / .9)) : .885,
    h = belt + (ROOF(z) - belt) * BOW(Math.min(1.15, x / w)) - Math.max(0, x / w - 1.15) * 1.5 - .12 * smooth(-1.93, -2.12, z);
  return z < -.1 ? h : -soften(-h, -screen(x, z), .014);
};
const top = (x, z) => {
  const b = deck(x, z);
  if (z > 1.1) return b;
  const h = soften(b, cabin(x, z), z < -.7 ? mix(.012, .05, sat((-.7 - z) / .5)) : .012);
  if (z > -1.7) return h;
  const [d, , n] = edge(x, z);
  return Math.max(b, tailed(h, z, d, n));
};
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
      const s = span(f.p.map(at)), t = on(f.p[0].slice(3), f) ? T.filter(q => meet(q[1], s)) : [];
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
const round2 = v => [Math.atan2(v[0], -1.1 - v[2]), v[1]];
const turn = (x, y) => Math.atan2(x, -1.1 - endZ(x, y, -1));
/** lower edge of the skin */
const sill = z => mix(.135, z > 0 ? .152 : .178, smooth(1.5, 2, Math.abs(z)));
const beside = n => n[0] > .3, before = n => n[2] > .12, behind = (n, f) => !f || f.p.every(v => v[2] < -1.3), above = n => n[1] > .3;
const ring = (z, y, r, a = 0, b = Math.PI * 2, n = 28) => Array.from({ length: n + (b - a < 6.28 ? 1 : 0) }, (_, k) => [
  z + Math.cos(a + (b - a) * k / n) * r, y + Math.sin(a + (b - a) * k / n) * r,
]);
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
const WINDOWS = cr([
  [.56, .893], [.468, .93], [.334, 1.01], [.184, 1.09], [.033, 1.152], [-.134, 1.188], [-.3, 1.196], [-.568, 1.168], [-.8, 1.119], [-1, 1.064],
    [-1.136, 1.014],
  [-1.19, .98], [-1.153, .949], [-1, .927], [-.5, .905], [0, .892], [.3, .889], [.56, .893],
], 2).slice(0, -1);
const PANE = [[.4, .905], [.43, .935], [.334, .995], [.184, 1.075], [.033, 1.136], [-.134, 1.172], [-.3, 1.18], [-.565, 1.154], [-.505, .92], [0, .905]];
const LAST = soft([[-.68, 1.13], [-.8, 1.102], [-1, 1.046], [-1.115, .995], [-1.09, .965], [-1, .945], [-.64, .927]], .02);
const DOOR = [[.62, .84], [.672, .77], [.695, .68], [.703, .51], [.688, .32], [.655, .256], [.58, .25], [-.2, .25], [-.334, .287], [-.45, .39],
  [-.528, .525], [-.565, .66],
  [-.575, .78], [-.545, .905], [-.59, 1.18], [-.3, 1.213], [-.134, 1.205], [.033, 1.169], [.184, 1.107], [.334, 1.028], [.468, .948], [.56, .897]];
/** wheel arches: [z, y, radius], and the corners of their edge from the sill in front of the wheel over it to the sill behind */
const ARCHES = [[AX, .343, .379], [-AX, .364, .393]];
const archOf = ([z, y, r]) => {
  const leg = g => { const Z = z + g * r * 1.008, lo = sill(Z); return [0, .35, .7].map(t => [mix(Z, z + g * r, t), mix(lo, y, t)]); };
  const arc = Array.from({ length: 33 }, (_, k) => [z + Math.cos(k / 32 * Math.PI) * r, y + Math.sin(k / 32 * Math.PI) * r]);
  return [...leg(1), ...arc, ...leg(-1).reverse()];
};

// ---- badges ----
const FLAP = [M.RUBBER, [.03, .031, .034], [0, 0]], PIPE = [M.CHROME, [.36, .34, .31], [0, 0]];
const SILVER = [M.CHROME, [.62, .63, .65], [0, 0]], CHROME = MAT.chrome,
  ARM = [M.RUBBER, [.021, .022, .024], [0, 0]];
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
/** The crest in the simplest form that is still read as one: a shield in grey and black with a bar, quarters and a small shield; the horse is only a few
 *  strokes. */
const crest = (m, at, tall) => {
  const G = [M.CHROME, [.42, .4, .36], [0, 0]], D = [M.RUBBER, [.012, .012, .013], [0, 0]],
    half = [[0, -.5], [.16, -.43], [.29, -.3], [.36, -.12], [.38, .12], [.37, .5]];
  const shield = q => [...half.map(([x, y]) => [x * q, y * q]), ...[...half].slice(1).reverse().map(([x, y]) => [-x * q, y * q])],
    s = (l, dx = 0, dy = 0) => l.map(([x, y]) => [(x + dx) * tall, (y + dy) * tall]);
  inkFill(m, at, .002, s(shield(1)), G);
  inkFill(m, at, .003, s(shield(.93)), D);
  inkFill(m, at, .0036, s([[-.33, .33], [.33, .33], [.34, .46], [-.34, .46]]), G);
  inkFill(m, at, .0042, s([[-.27, .375], [.27, .375], [.27, .42], [-.27, .42]]), D); // the name, too small to read
  for (const g of [-1, 1]) {
    inkFill(m, at, .0036, s(g > 0 ? [[0, .02], [.33, .02], [.33, .31], [0, .31]] : [[-.3, -.24], [0, -.42], [0, 0], [-.33, 0]]), G);
    for (let i = 0; i < 2; i++) ink(m, at, .0036, s(g > 0 ? [[.05 + i * .11, -.36 + i * .13], [.05 + i * .11, 0]] : [[-.27 + i * .12, .06],
      [-.27 + i * .12, .29]]), .05 * tall, G); // stripes
    for (let i = 0; i < 3; i++) ink(m, at, .0042, s(g > 0 ? [[.17, .08 + i * .08], [.3, .11 + i * .08]] : [[-.29, -.03 - i * .07], [-.17, -.06 - i * .07]]),
      .025 * tall, D); // antlers
  }
  inkFill(m, at, .0048, s(shield(.4)), D);
  inkFill(m, at, .0054, s(shield(.34)), G);
  ink(m, at, .006, s([[-.04, -.1], [-.02, .02], [.03, .08], [.06, .05]]), .04 * tall, D);
};
/** "turbo S" as on the car: slanted, joined small letters */
const script = (m, at, tall) => {
  const L = [[.34, [[[.2, 1], [.1, .15], [.2, 0], [.34, .08]], [[0, .66], [.4, .7]]]],
    [.5, [[[.06, .62], [.02, .12], [.14, 0], [.36, .14]], [[.44, .62], [.36, .1], [.5, 0]]]],
    [.36, [[[.06, .62], [0, 0]], [[.04, .36], [.18, .58], [.36, .6]]]],
      [.5, [[[.12, 1], [.02, .1], [.16, 0], [.36, .08], [.44, .36], [.34, .58], [.14, .5]]]],
    [.62, [[[.26, .62], [.06, .46], [.04, .14], [.2, 0], [.4, .12], [.46, .42], [.26, .62]], [[.46, .42], [.62, .5]]]],
    [.8, [[[.82, .84], [.6, 1], [.36, .88], [.4, .64], [.62, .44], [.62, .16], [.4, 0], [.14, .12]]]]];
  const W = L.reduce((t, [w]) => t + w + .16, -.16);
  let x = -W / 2;
  for (const [w, l] of L) {
    for (const q of l) ink(m, at, .003, q.map(([a, b]) => [(x + a + b * .25) * tall * 1.5, b * tall]), .13 * tall, BLACK);
    x += w + .16;
  }
};

// ---- body ----
export function body() {
  const m = new Mesh(), s = new Soup(), k = new Skin(), N = PLAN.length;
  // ---- skin ----
  const LOW = 8, T = [0, .006, .02, .045, .08, .115, .15, .185, .22, .255, .29, .33, .38, .44, .52, .62, .74, .87, 1];
  const rows = Array.from({ length: LOW }, (_, j) => PLAN.map(([x, z], i) => {
    const lo = sill(z), y = lo + (base(z) - lo) * [0, .07, .15, .27, .43, .62, .82, 1][j];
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
  const shrink = (l, d) => grow(l, -d).map(([u, v], i, a) => [Math.abs(l0(l, i)[0]) < 1e-6 ? 0 : u, v]);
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
  const oval = (x, y, a, b, n = 28) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * a, y + Math.sin(i / n * Math.PI * 2) * b]);
  const LOWER = [PLASTIC[0], PLASTIC[1], [0, 0]];

  // ---- glass ----
  const SCREEN = soft([[0, 1], [.3, .95], [.55, .82], [.712, .655], [.553, .152], [.4, .176], [0, .2]], .03);
  const PANEL = [[0, .868], [.3, .822], [.52, .705], [.655, .575], [.516, .185], [.4, .203], [0, .226]];
  const BACK = soft([[0, -.9], [.5, -.905], [.462, -1.95], [0, -1.965]], .05), HATCH = soft([[0, -.938], [.455, -.943], [.428, -1.56], [0, -1.575]], .05);
  k.fill(xz, SCREEN, BLACK, above).fill(xz, PANEL, MAT.glass, above).fill(xz, BACK, BLACK, above).fill(xz, HATCH, MAT.glass, above);
  k.fill(zy, WINDOWS, BLACK, beside).fill(zy, PANE, MAT.glass, beside).fill(zy, LAST, MAT.glass, beside);
  // slats over the engine
  pit(V.top, [[0, -1.72], [.43, -1.72], [.425, -1.925], [0, -1.935]], [[0, .03, BLACK]], MAT.dark, .1);
  for (let i = 0; i < 9; i++) {
    const x = .024 + i * .047;
    slab(V.top, [[x - .004, -1.725], [x + .004, -1.725], [x + .004, -1.92], [x - .004, -1.92]], .003, PLASTIC, .03, .1);
  }

  // ---- front ----
  // headlamps: black ring, dark bowl, four light points
  pit(V.front, oval(.7, .697, .129, .124, 28), [[.004, .004, GLOSS], [.018, -.004, GLOSS], [.022, .004, CHROME], [.03, .045, GLOSS]], GLOSS, .2);
  for (const [x, y] of [[.646, .757], [.748, .752], [.646, .69], [.748, .687]]) {
    slab(V.front, [[x - .036, y - .006], [x + .036, y - .006], [x + .036, y + .006], [x - .036, y + .006]], .018, MAT.drl, .045, .2);
    slab(V.front, soft([[x - .038, y - .046], [x + .038, y - .046], [x + .038, y - .009], [x - .038, y - .009]], .008), .034, SMOKE, .05, .2);
    slab(V.front, oval(x, y - .027, .0145, .0145, 12), .031, [MAT.head[0], [.3, .31, .33], MAT.head[2]], .04, .2);
  }
  // air intakes with five upright flaps
  const INTAKE = soft([[.747, .475], [.505, .447], [.452, .412], [.454, .286], [.512, .231], [.56, .229], [.8, .243], [.806, .275], [.795, .437]], .02);
  pit(V.front, INTAKE, [[.007, .01, PAINT], [.012, .03, BLACK], [.02, .12, BLACK]], MAT.dark);
  for (let i = 0; i < 5; i++) {
    const x = .466 + i * .0655, y0 = .25 + (i === 0 ? .012 : 0), y1 = [.408, .43, .441, .45, .428][i], lean = y => (y - .33) * .05;
    const across = [[0, .1], [.002, .05], [.01, .036], [.05, .034], [.0605, .044], [.0625, .09]];
    const up = [[y0, .1], [y0 + .003, .02], [y0 + .012, 0], [y1 - .014, 0], [y1, .022], [y1, .09]];
    const at = ([dx, d], [y, e]) => V.front.p([Math.min(.79, x + dx + lean(y)), y], d + e);
    for (let j = 0; j + 1 < across.length; j++) for (let n = 0; n + 1 < up.length; n++) {
      s.both(at(across[j], up[n]), at(across[j + 1], up[n]), at(across[j + 1], up[n + 1]), at(across[j], up[n + 1]), FLAP);
    }
  }
  slab(V.front, soft([[.735, .43], [.785, .428], [.782, .462], [.745, .462]], .008), .012, GLOSS, .04, .2);
  // opening in the middle, under the plate
  pit(V.front, [[0, .24], [.335, .24], [.348, .255], [.348, .355], [.335, .368], [0, .368]], [[.005, .008, PAINT], [.008, .09, BLACK]], MAT.dark);
  for (let i = 0; i < 7; i++) slab(V.front, [[0, .254 + i * .0155], [.285, .254 + i * .0155], [.285, .2565 + i * .0155], [0, .2565 + i * .0155]], .06,
    PLASTIC, .08, .15);
  slab(V.front, [[.285, .246], [.295, .246], [.295, .362], [.285, .362]], .035, BLACK, .085, .2);
  slab(V.front, soft([[0, .258], [.062, .258], [.062, .352], [0, .352]], .008), .03, FLAP, .07, .2); // radar, with the front camera beside it
  slab(V.front, oval(.036, .322, .013, .013, 12), .026, GLOSS, .035, .2);
  for (const [x, y] of [[.33, .47], [.835, .47]]) slab(V.front, oval(x, y, .0085, .0085, 10), -.0008, PLASTIC, .002, .2); // parking sensors
  // black lip under the painted one
  k.fill(xy, [[0, .1], [.88, .1], [.88, .14], [.8, .162], [.62, .183], [0, .198]], LOWER, before);
  // fender lamps
  pit(V.side, soft([[1.532, .574], [1.72, .562], [1.725, .576], [1.54, .604]], .006), [[.0015, .003, BLACK]], GLOSS, .04, true);
  // shut lines of lid and bumper, air scoop
  const down = (x, y) => [x, endZ(x, y, 1)], W2 = .007;
  k.crease(xz, [[0, 2.128], [.2, 2.12], [.35, 2.098], [.39, 2.07], down(.465, .668), down(.5, .738), down(.606, .834), [.7, .98], [.725, .8], [.72, .66]],
    above, W2);
  k.crease(xz, [[.275, 1.98], [.312, 1.3], [.33, .93]], above, .02);
  k.crease(xy, [[.38, .557], [.55, .561], [.7, .566], [.84, .568]], before, W2);
  k.crease(xy, [[.822, .53], [.7, .513], [.58, .497], [.464, .482], [.425, .44]], before, .012);

  // ---- rear ----
  // places are [x, height], or [z, height] round the corner on the side of the car
  const R = q => q[0] >= 0 ? [turn(q[0], q[1]), q[1]] : [Math.atan2(sideX(q[0], q[1]), -1.1 - q[0]), q[1]], at2 = l => l.map(R);
  // lamps: a black band all the way across that ends in a point on the side, the light strip in it, name on black below
  pit(V.rear, at2([[0, .69], [.3, .688], [.5, .684], [.66, .682], [.77, .69], [-1.93, .708], [-1.82, .73], [-1.715, .756], [-1.82, .761], [-1.95, .761],
    [.76, .758], [.68, .762], [.4, .774], [0, .78]]),
    [[.003, .008, GLOSS], [.004, .022, GLOSS]], GLOSS, .06, true);
  /** a strip along the tail between two lines, d below the surface, with edges down to the floor */
  const strip = (low, high, d, mat) => {
    const [a, b] = [at2(low), at2(high)], [lo, hi] = [curve(a), curve(b)];
    const u0 = a[0][0], u1 = Math.min(a.at(-1)[0], b.at(-1)[0]), n = Math.ceil((u1 - u0) / .05);
    const at = (i, y, e) => { const u = mix(u0, u1, i / n); return V.rear.p([u, y(u)], e); };
    for (let i = 0; i < n; i++) {
      s.both(at(i + 1, lo, d), at(i, lo, d), at(i, hi, d), at(i + 1, hi, d), mat);
      s.both(at(i, hi, .023), at(i + 1, hi, .023), at(i + 1, hi, d), at(i, hi, d), mat);
      s.both(at(i + 1, lo, .023), at(i, lo, .023), at(i, lo, d), at(i + 1, lo, d), mat);
    }
  };
  strip([[0, .744], [.4, .739], [.68, .728], [.78, .727], [-1.83, .738]], [[0, .757], [.4, .752], [.68, .74], [.78, .738], [-1.83, .744]], .005, MAT.tail);
  strip([[0, .7615], [.4, .756], [.68, .7445], [.77, .742]], [[0, .7645], [.4, .759], [.68, .7475], [.77, .744]], .01, MAT.tail);
  strip([[.6, .712], [.78, .712], [-1.9, .722]], [[.6, .72], [.78, .72], [-1.9, .727]], .01, MAT.brake);
  strip([[0, .728], [.4, .723], [.58, .713]], [[0, .736], [.4, .73], [.58, .718]], .012, PLASTIC);
  strip([[.36, .695], [.57, .691]], [[.36, .706], [.57, .702]], .01, MAT.reverse);
  strip([[.59, .691], [.76, .698], [-1.93, .714]], [[.59, .702], [.76, .706], [-1.93, .717]], .01, [MAT.amber[0], [.3, .095, .012], MAT.amber[2]]);
  // the hollow for the plate
  pit(V.rear, at2(soft([[0, .43], [.44, .43], [.43, .597], [0, .605]], .012)), [[.012, .018, PAINT]], PAINT, .07, true);
  // reflectors
  pit(V.rear, at2(soft([[.6, .439], [.8, .438], [-1.92, .441], [-1.905, .452], [-1.91, .474], [.8, .48], [.632, .478]], .012)), [[.003, .006, BLACK]], RED, .06,
    true);
  // black lower part with the diffuser, painted edge below it; it reaches round the corner and ends in a blade that lets the air out
  k.fill(round2, at2([[0, .16], [.44, .16], [.46, .216], [.62, .226], [.79, .236], [-1.95, .247], [-1.875, .268], [-1.852, .31], [-1.86, .43], [-1.876, .51],
    [-1.985, .598], [-1.915, .53], [-1.89, .47], [-1.9, .43], [.8, .428], [.59, .425], [0, .408]]), PLASTIC, behind);
  pit(V.rear, at2(soft([[.024, .222], [.428, .222], [.382, .37], [.024, .37]], .02)), [[.008, .03, PLASTIC], [.016, .09, BLACK]], MAT.dark);
  for (const x of [.12, .22, .32]) slab(V.rear, at2([[x, .235], [x + .008, .235], [x + .006, .35], [x, .35]]), .05, PLASTIC, .1);
  // exhaust: two pipes in one bright frame on each side
  const pipe = d => {
    const pinch = x => .01 * Math.exp(-(((x - .597) / .02) ** 2)), X = [.52, .55, .57, .583, .597, .611, .624, .644, .673];
    const corner = (x, y, a) => [0, 1, 2, 3].map(i => [x + Math.cos(a + i * Math.PI / 6) * (.028 + d), y + Math.sin(a + i * Math.PI / 6) * (.028 + d)]);
    return [...corner(.518, .284, Math.PI), ...X.map(x => [x, .256 - d + pinch(x)]), ...corner(.676, .284, Math.PI * 1.5), ...corner(.676, .328, 0),
      ...X.map(x => [x, .356 + d - pinch(x)]).reverse(), ...corner(.518, .328, Math.PI / 2)];
  };
  pit(V.rear, at2(pipe(.017)), [[.004, .014, PLASTIC], [.006, .06, BLACK]], MAT.dark, .2);
  const O = [pipe(0), pipe(-.003), pipe(-.009), pipe(-.011)], zp = REAR(R([.597, .306]))[2] + .02;
  const frame = [[0, .05, 0, -.012, PIPE], [0, -.012, 1, -.016, PIPE], [1, -.016, 2, -.016, PIPE], [2, -.016, 3, -.01, PIPE], [3, -.01, 3, .09, MAT.dark]];
  for (const [i, a, j, b, mat] of frame) {
    for (let n = 0; n < O[0].length; n++) {
      const at = (l, z, q) => { const c = O[l][q % O[0].length]; return [c[0], c[1], REAR(R(c))[2] + z + .004]; };
      s.both(at(i, a, n), at(j, b, n), at(j, b, n + 1), at(i, a, n + 1), mat);
    }
  }
  for (const x of [.545, .65]) for (let i = 0; i < 16; i++) {
    const at = (a, r, z) => [x + Math.cos(a) * r, .306 + Math.sin(a) * r, zp + z + (x - .597) * .3], a = i / 16 * Math.PI * 2, b = (i + 1) / 16 * Math.PI * 2;
    s.both(at(a, .044, .02), at(a, .04, .02), at(b, .04, .02), at(b, .044, .02), MAT.black);
    s.both(at(a, .04, .02), at(a, .038, .08), at(b, .038, .08), at(b, .04, .02), MAT.black);
    both(at(b, .038, .078), at(a, .038, .078), at(0, 0, .078), MAT.dark, true);
  }
  // four slots round the corner
  for (const z of [-2.0, -1.965, -1.93, -1.897])
    pit(V.rear, at2([[z, .285], [z + .011, .285], [z + .011, .385], [z, .375]]), [[.002, .008, PLASTIC]], MAT.dark, .2);
  for (const x of [.36, .7]) slab(V.rear, at2(oval(x, .535, .0085, .0085, 10)), -.0008, PLASTIC, .002, .2); // parking sensors
  // shut line of the engine lid
  k.crease(xz, [[.475, -1.7], [.494, -1.93], [.6, -2.02], [.69, -2.075]], above, W2);

  // ---- sides ----
  // air intake for the engine in the hip
  pit(V.side, soft([[-.958, .82], [-.838, .635], [-.8, .59], [-.75, .565], [-.742, .59], [-.79, .74], [-.81, .785], [-.845, .81]], .012),
    [[.004, .012, PAINT], [.01, .07, BLACK]], MAT.dark, .05);
  slab(V.side, [[-.93, .8], [-.8, .61], [-.79, .615], [-.915, .805]], .03, PLASTIC, .07);
  k.crease(zy, [DOOR.at(-1), ...DOOR.slice(0, DOOR.findIndex(p => p[1] > 1))], beside, W2);
  k.crease(zy, [[.79, .235], [-.76, .235]], beside, .012);
  k.fill(zy, [[-.95, .1], [.95, .1], [.95, .172], [-.95, .172]], PLASTIC, beside);
  // handle, flush with the door
  const pill = d => [...ring(-.3, .7, .022 + d, -Math.PI / 2, Math.PI / 2, 7), ...ring(-.49, .7, .019 + d, Math.PI / 2, Math.PI * 1.5, 7)];
  pit(V.side, pill(.004), [[.003, .006, PAINT], [.0045, .012, BLACK]], BLACK, .1);
  slab(V.side, pill(-.001), 0, PAINT, .012, .1);
  // round flap over the tank, only in the right wing: a rim that hardly stands out
  for (let i = 0; i < 28; i++) {
    const at = (a, r, d) => { const p = SIDE([.915 + Math.cos(a) * .088 * r, .772 + Math.sin(a) * .05 * r]); return add(p.slice(0, 3), mul(p.slice(3), d)); };
    const a = i / 28 * Math.PI * 2, b = (i + 1) / 28 * Math.PI * 2, q = [[1.05, -.0004], [1, .0008], [.94, -.0004]];
    for (let j = 0; j < 2; j++) s.quad(...[at(a, ...q[j]), at(b, ...q[j]), at(b, ...q[j + 1]), at(a, ...q[j + 1])].map(mir), PAINT);
  }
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
      s.both(v(i, X[i] - .024, -.002), v(i, X[i] - .03, .012), v(n, X[n] - .03, .012), v(n, X[n] - .024, -.002), MAT.dark);
      s.both(v(i, X[i] - .03, .012), v(i, .5, .012), v(n, .5, .012), v(n, X[n] - .03, .012), MAT.dark);
      s.both([.5, y0 - .1, z], v(n, .5, .012), v(i, .5, .012), [.5, y0 - .1, z], MAT.dark);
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
  box(m, [-.5, .14, -2.05], [1, .09, 4.05], MAT.dark);
  for (const g of [0, 1]) box(m, [g ? .49 : -.83, .136, -.83], [.34, .06, 1.67], MAT.dark);
  for (const [z, w, y] of [[1.64, .8, .165], [-1.68, .84, .185]]) box(m, [-w, y, z], [2 * w, .3, .02], MAT.dark);
  for (const [z0, z1] of [[1.66, 1.98], [-2.04, -1.68]]) box(m, [-.62, .185, z0], [1.24, .05, z1 - z0], MAT.dark);

  // ---- wing on the engine lid ----
  const wing = curve([[0, .948], [.237, .942], [.436, .927], [.601, .902], [.665, .874]]),
    nose2 = curve([[0, -1.935], [.45, -1.93], [.6, -1.95], [.665, -2.01]]), end2 = curve([[0, -2.17], [.45, -2.155], [.6, -2.12], [.665, -2.06]]);
  const X = [0, .12, .24, .36, .46, .54, .6, .64, .665], S = [[0, .004], [.12, .014], [.45, .018], [.85, .008], [1, 0], [1, -.006], [.85, -.014],
    [.4, -.012], [.1, -.006]];
  const at3 = (x, [t, h]) => [x, wing(x) + h * (x > .63 ? .5 : 1) + (t - 1) * .012, mix(nose2(x), end2(x), t)];
  for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j < S.length; j++) {
    const n = (j + 1) % S.length;
    s.both(at3(X[i], S[j]), at3(X[i + 1], S[j]), at3(X[i + 1], S[n]), at3(X[i], S[n]), PAINT);
  }
  const tip = S.map(q => at3(.665, q));
  for (let j = 1; j + 1 < tip.length; j++) both(tip[0], tip[j + 1], tip[j], PAINT);
  // the raised end of the lid it rests on, with the third brake lamp
  const duck = [[-1.95, .012], [-2.1, .012], [-2.135, .012], [-2.15, .03], [-2.13, .055], [-2.105, .085], [-2.098, .13]],
    q3 = (x, [z, d]) => [x, x > .48 ? top(x, z) - .02 : Math.max(wing(Math.min(x, .47)) - d, top(x, z) - .02), z + (x > .4 ? (x - .4) * .5 : 0)];
  const XD = [0, .16, .32, .42, .47, .5];
  for (let i = 0; i + 1 < XD.length; i++) for (let j = 0; j + 1 < duck.length; j++) s.both(q3(XD[i], duck[j]), q3(XD[i + 1], duck[j]),
    q3(XD[i + 1], duck[j + 1]), q3(XD[i], duck[j + 1]), PAINT);
  // it reaches far into the lid: clearCabin() lines the shell 20 mm further in, and that must not come out at the face of the lamp
  box(m, [-.232, .909, -2.164], [.464, .011, .045], MAT.brake);

  // ---- mirrors ----
  // sections from the foot outwards: [x, rear and front end, lower and upper end]
  const shell2 = [[.812, .31, .37, .925, .96],
    [.82, .262, .408, .908, .975], [.845, .24, .438, .9, .987], [.89, .234, .45, .899, .994], [.94, .238, .44, .904, .992],
    [.98, .25, .41, .915, .982], [1.004, .268, .375, .93, .968], [1.0135, .29, .345, .942, .956]];
  const MR = 16, bend = (c, n) => Math.sign(c) * Math.abs(c) ** n; // blunt behind, pointed in front
  const on3 = ([x, z0, z1, y0, y1], i) => {
    const a = i / MR * Math.PI * 2, c = Math.cos(a), e = Math.sin(a);
    return [x, mix(y0, y1, .5 + .5 * bend(e, .85)), c < 0 ? mix(mix(z0, z1, .28), z0, bend(-c, .35)) : mix(mix(z0, z1, .28), z1, bend(c, .9))];
  };
  for (let j = 0; j + 1 < shell2.length; j++) for (let i = 0; i < MR; i++) {
    const [a, b] = [shell2[j], shell2[j + 1]], f = [on3(a, i), on3(b, i), on3(b, i + 1), on3(a, i + 1)], low = i >= 9 && i < 15;
    s.both(f[0], f[1], f[2], f[3], low ? GLOSS : PAINT);
  }
  for (const [e, w] of [[shell2[0], 1], [shell2.at(-1), -1]]) for (let i = 1; i + 1 < MR; i++) {
    const f = [on3(e, 0), on3(e, i), on3(e, i + 1)];
    both(...(w > 0 ? f.reverse() : f), PAINT);
  }
  // the glass, and the foot on the door
  const mirrorGlass = soft([[.832, .916], [.985, .926], [.992, .966], [.96, .982], [.85, .977]], .014, [0, .33, .67, 1]);
  for (const t of parts(mirrorGlass)) both(...t.map(([x, y]) => [x, y, .228 + Math.max(0, x - .9) * .13]), CHROME, true);
  const foot = [[.72, .39, .055, .862, .014], [.775, .375, .045, .882, .013], [.82, .352, .04, .905, .012], [.85, .345, .04, .915, .01]];
  for (let j = 0; j + 1 < foot.length; j++) for (let i = 0; i < 10; i++) {
    const at = ([x, z, l, y, h], n) => [x, y + Math.sin(n / 10 * Math.PI * 2) * h, z + Math.cos(n / 10 * Math.PI * 2) * l];
    s.both(at(foot[j], i), at(foot[j + 1], i), at(foot[j + 1], i + 1), at(foot[j], i + 1), GLOSS);
  }
  // wipers
  for (const [a, b] of [[.42, -.16], [-.1, -.62]]) {
    const at = (x, z) => { const X = Math.abs(x), Z = z - .42 * X * X; return [x, top(X, Z) + .012, Z]; };
    for (let i = 0; i < 4; i++) tube(m, at(mix(a, b, i / 4), mix(.93, .9, i / 4)), at(mix(a, b, (i + 1) / 4), mix(.93, .9, (i + 1) / 4)), .006, ARM, 5);
  }
  s.into(m, 38);

  // ---- plates and badges ----
  const zf = SPEC.front + .008, zr = REAR(R([0, .5]))[2] + .004;
  box(m, [-.268, .362, zf - .03], [.536, .13, .026], BLACK);
  plate(m, 'porsche911', [0, .427, zf], 1);
  box(m, [-.268, .446, zr - .0], [.536, .128, .012], BLACK);
  plate(m, 'porsche911', [0, .51, zr - .004], -1);
  if (SHOWN) {
    const c = [0, top(0, 2.01) + .002, 2.01], sl = (top(0, 1.965) - top(0, 2.055)) / .09;
    crest(m, flat(c, [0, 1, sl], [0, sl, -1]), .062);
    const on = (y, out) => (u, v, h) => { const p = REAR(R([Math.abs(u), y + v])); return [-u, y + v, p[2] - h - out]; };
    letters(m, on(.7, -.013), 'PORSCHE', .024, { wide: .55, bold: .2, mat: SILVER });
    script(m, on(.65, 0), .026);
  }
  return m;
}

// ---- front doors, see doors.mjs ----
export const DOORS = {
  outline: DOOR, window: PANE, mirror: { z: [.2, .47], y: [.84, 1.02], x: .775 },
  // the foot of the mirror reaches into the door: a part of its own, not the skin of the door
  also: f => f.every(v => v[8] === GLOSS[1][0] && v[11] === GLOSS[0] && v[1] > .84 && v[2] > .2 && v[2] < .47),
  hinge: [.85, .66], paint: PAINT, thick: .06, jamb: .07,
  cabin: { floor: FLOOR, roof: 1.25, dash: .42, back: -.72, half: .7, top: .5, belt: .88, front: 1.06, gap: .006,
    seat: [.36, .42, -.14], wheel: [.36, .8, .24], wide: .8, furnish,
    // only faces that look outwards: the walls of cut openings would be pushed out through the paint
    line: f => f.every(v => v[1] > .8 && v[2] < 1.06 && v[3] * v[0] + v[4] * (v[1] - .6) > .2 * Math.hypot(v[0], v[1] - .6)) && f[0][11] !== M.TLAMP && f[0][8] !== ARM[1][0] },
};
export const doors = () => clearCabin(openDoors(body(), DOORS), DOORS.cabin, { seat: [.46, -.62], shelf: .84, end: -1.5 });
