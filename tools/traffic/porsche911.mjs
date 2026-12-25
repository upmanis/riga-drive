// Porsche 911 Turbo S coupé, type 992.2 (2025 on), after Porsche's technical data (10/2025), press photographs of front and rear, and a four-view drawing
// of the 992.
// Porsche: 4551 long, 1900 wide, 2033 with mirrors, 1305 high, wheelbase 2450, track 1583 in front and 1588 behind, tyres 255/35 R20 and 325/30 R21.
// The format has one track and one wheel for both axles: both are the mean here, so the front wheels are 10 mm too high and the rear ones 10 mm too low.
// The skin is one net for half of the car. Its rows run from the sill to the outline seen from above, and on along rays to the middle of the car, where
// `top(x, z)`
// gives the height: wings, lids, windscreen, roof and rear window in one, joined softly. Windows, lamps and openings are cut into it, as in vaz2106.mjs;
// `pit` sinks an opening with its own walls and floor, `crease` draws the shut lines as soft folds in the paint, without dark strips.
// The crest and the names are trademarks of Porsche, in a simple drawing of our own; `BRANDS=0` leaves them off.
import earcut from 'earcut';
import { M, Mesh, Soup, MAT, add, box, cr, cross, curve, hex, mir, mix, mul, norm, plate, sat, smooth, sub, tube, wheelFrom } from './kit.mjs';
import { cutFace, openDoors } from './doors.mjs';
import { clearCabin } from './clear.mjs';
import { SHOWN, flat, letters } from './badges.mjs';
export const SPEC = {
  id: 'porsche911', name: '911 Turbo S', length: 4.551, width: 1.9, height: 1.305, front: 2.258, rear: 2.293, axle: 1.225, track: 1.5855, wheelR: .3535,
    mass: 1725,
};
const AX = SPEC.axle, WR = SPEC.wheelR, PAINT = MAT.paint(hex('#6f7c8c')), BLACK = MAT.black, DARK = MAT.dark,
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
    for (const { p, mat: [mat, col, e] } of this.f) for (const s of [1, -1]) {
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
const ARCH = [.388, .396];

// ---- badges ----
const SILVER = [M.CHROME, [.62, .63, .65], [0, 0]], SLAT = [M.METAL, [.05, .052, .056], [0, 0]], CHROME = MAT.chrome,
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
  pit(V.front, oval(.7, .697, .129, .124, 28), [[.004, .004, GLOSS], [.018, -.004, GLOSS], [.024, .004, CHROME], [.034, .05, SMOKE]], GLOSS, .2);
  for (const [x, y, e] of [[.648, .757, .05], [.745, .752, .05], [.648, .697, .05], [.745, .694, .05]]) {
    slab(V.front, [[x - .034, y - .0065], [x + .034, y - .0065], [x + .034, y + .0065], [x - .034, y + .0065]], .02, MAT.drl, .045, .2);
    slab(V.front, soft([[x - .039, y - .021], [x + .039, y - .021], [x + .039, y - .009], [x - .039, y - .009]], .005), .032,
      [MAT.head[0], [.2, .205, .215], MAT.head[2]], .05, .2);
  }
  for (const y of [.79, .612]) slab(V.front, [[.692, y - .014], [.7, y - .02], [.708, y - .014], [.7, y + .02]], .026, MAT.lens, .045, .2);
  slab(V.front, [[.685, .665], [.71, .665], [.71, .775], [.685, .775]], .036, SMOKE, .05, .2);
  // air intakes with five upright flaps
  const INTAKE = soft([[.747, .475], [.505, .447], [.452, .412], [.454, .286], [.512, .231], [.56, .229], [.8, .243], [.806, .275], [.795, .437]], .02);
  pit(V.front, INTAKE, [[.007, .01, PAINT], [.012, .03, BLACK], [.02, .12, BLACK]], MAT.dark);
  for (let i = 0; i < 5; i++) {
    const x = .497 + i * .0625, y0 = .262 - i * .001, y1 = .402 + i * .009, S = [[-.022, .062], [-.012, .034], [.006, .026], [.026, .052]];
    const at = ([d, h], y) => [x + d + (y - .33) * .06, y, FRONT([.62 + (x - .62) * .9, .34])[2] - h + (y - .33) * .05];
    for (let j = 0; j < 3; j++) s.both(at(S[j], y0), at(S[j + 1], y0), at(S[j + 1], y1), at(S[j], y1), SLAT);
    s.both(at(S[0], y1), at(S[1], y1), at(S[2], y1), at(S[3], y1), SLAT);
  }
  slab(V.front, soft([[.735, .43], [.785, .428], [.782, .462], [.745, .462]], .008), .012, GLOSS, .04, .2);
  // opening in the middle, under the plate
  pit(V.front, [[0, .24], [.335, .24], [.348, .255], [.348, .355], [.335, .368], [0, .368]], [[.005, .008, PAINT], [.008, .09, BLACK]], MAT.dark);
  for (let i = 0; i < 7; i++) slab(V.front, [[0, .254 + i * .0155], [.285, .254 + i * .0155], [.285, .2565 + i * .0155], [0, .2565 + i * .0155]], .06,
    PLASTIC, .08, .15);
  slab(V.front, [[.285, .246], [.295, .246], [.295, .362], [.285, .362]], .035, BLACK, .085, .2);
  // black lip under the painted one
  k.fill(xy, [[0, .1], [.95, .1], [.95, .19], [.86, .19], [.62, .183], [0, .198]], LOWER, before);
  // fender lamps
  slab(V.side, soft([[1.51, .572], [1.7, .553], [1.695, .575], [1.52, .598]], .008), -.003, SMOKE, .01, .06);
  // shut lines of lid and bumper, air scoop
  const down = (x, y) => [x, endZ(x, y, 1)], W2 = .007;
  k.crease(xz, [[0, 2.128], [.2, 2.12], [.35, 2.098], [.39, 2.07], down(.465, .668), down(.5, .738), down(.606, .834), [.7, .98], [.725, .8], [.72, .66]],
    above, W2);
  k.crease(xz, [[.275, 1.98], [.312, 1.3], [.33, .93]], above, .02);
  k.crease(xy, [[.38, .557], [.55, .561], [.7, .566], [.84, .568]], before, W2);
  k.crease(xy, [[.822, .53], [.7, .513], [.58, .497], [.464, .482], [.425, .44]], before, .012);

  // ---- rear ----
  const R = q => [turn(q[0], q[1]), q[1]], at2 = l => l.map(R);
  // lamps: a black band all the way across, the light strip in it, name on black below
  pit(V.rear, at2([[0, .69], [.3, .688], [.5, .684], [.68, .679], [.77, .68], [.815, .688], [.825, .708], [.8, .73], [.76, .743], [.68, .755], [.4, .772],
    [0, .78]]),
    [[.003, .008, GLOSS], [.004, .022, GLOSS]], GLOSS, .1, true);
  /** a strip along the tail between two lines [x, y], d below the surface, with edges down to the floor */
  const strip = (x0, x1, low, high, d, mat) => {
    const n = Math.ceil((x1 - x0) / .08), [lo, hi] = [curve(low), curve(high)];
    const at = (i, y, e) => { const x = mix(x0, x1, i / n); return V.rear.p(R([x, y(x)]), e); };
    for (let i = 0; i < n; i++) {
      s.both(at(i + 1, lo, d), at(i, lo, d), at(i, hi, d), at(i + 1, hi, d), mat);
      s.both(at(i, hi, .023), at(i + 1, hi, .023), at(i + 1, hi, d), at(i, hi, d), mat);
      s.both(at(i + 1, lo, .023), at(i, lo, .023), at(i, lo, d), at(i + 1, lo, d), mat);
    }
  };
  strip(0, .805, [[0, .747], [.4, .742], [.681, .727], [.805, .714]], [[0, .764], [.4, .757], [.681, .739], [.805, .721]], .006, MAT.tail);
  strip(.62, .805, [[.62, .712], [.805, .701]], [[.62, .721], [.805, .709]], .012, MAT.brake);
  strip(0, .6, [[0, .728], [.4, .723], [.6, .712]], [[0, .737], [.4, .731], [.6, .718]], .01, PLASTIC);
  strip(.36, .57, [[.36, .694], [.57, .69]], [[.36, .707], [.57, .702]], .012, MAT.reverse);
  strip(.6, .8, [[.6, .688], [.8, .688]], [[.6, .702], [.8, .696]], .012, MAT.amber);
  // the hollow for the plate
  pit(V.rear, at2(soft([[0, .43], [.44, .43], [.43, .597], [0, .605]], .012)), [[.012, .018, PAINT]], PAINT, .07, true);
  // reflectors
  pit(V.rear, at2([[.583, .463], [.61, .42], [.82, .42], [.81, .463]]), [[.003, .006, BLACK]], RED, .07, true);
  // black lower part with the diffuser, painted edge round it
  k.fill(round2, at2([[0, .16], [.44, .16], [.46, .216], [.62, .226], [.79, .232], [.865, .27], [.89, .47], [.86, .49], [.83, .43], [.78, .404],
    [0, .408]]), PLASTIC, behind);
  pit(V.rear, at2(soft([[.024, .222], [.428, .222], [.382, .37], [.024, .37]], .02)), [[.008, .03, PLASTIC], [.016, .09, BLACK]], MAT.dark);
  for (const x of [.12, .22, .32]) slab(V.rear, at2([[x, .235], [x + .008, .235], [x + .006, .35], [x, .35]]), .05, PLASTIC, .1);
  // exhaust: two pipes in one bright frame on each side
  const pipe = d => soft([[.49 - d, .256 - d], [.58, .256 - d], [.597, .264 - d], [.614, .256 - d], [.703 + d, .256 - d], [.703 + d, .356 + d],
    [.614, .356 + d], [.597, .346 + d], [.58, .356 + d], [.49 - d, .356 + d]], .028);
  pit(V.rear, at2(pipe(.014)), [[.004, .02, BLACK], [.006, .05, BLACK]], MAT.dark);
  const O = pipe(0), zp = -2.262 + .02;
  for (const [p, q] of [[[0, .09], [0, -.022]], [[0, -.022], [.007, -.024]], [[.007, -.024], [.01, .09]]]) for (let i = 0; i < O.length; i++) {
    const at = (c, [d, z]) => [mix(c[0], .597, d / .12), mix(c[1], .306, d / .05), zp + z + (c[0] - .49) * .22], a = O[i], b = O[(i + 1) % O.length],
      w = area(O) > 0;
    const f = [at(a, p), at(a, q), at(b, q), at(b, p)];
    s.both(...(w ? f : f.reverse()), STEEL);
  }
  for (const x of [.545, .65]) for (let i = 0; i < 16; i++) {
    const at = (a, r, z) => [x + Math.cos(a) * r, .306 + Math.sin(a) * r, zp + z], a = i / 16 * Math.PI * 2, b = (i + 1) / 16 * Math.PI * 2;
    s.both(at(b, .042, .03), at(a, .042, .03), at(a, .04, .09), at(b, .04, .09), MAT.grey);
    both(at(b, .04, .088), at(a, .04, .088), [x, .306, zp + .088], MAT.dark, true);
  }
  s.both([.7, .25, zp + .086], [.49, .25, zp + .086], [.49, .36, zp + .086], [.7, .36, zp + .086], MAT.dark);
  // three slots at the outer end
  for (const x of [.762, .787, .81]) pit(V.rear, at2([[x, .27], [x + .01, .27], [x + .01, .355], [x, .35]]), [[.001, .015, BLACK]], MAT.dark, .2);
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
  pit(V.side, soft([[-.515, .682], [-.27, .682], [-.27, .722], [-.5, .722]], .016), [[.003, .004, BLACK]], null, .1);
  slab(V.side, soft([[-.511, .686], [-.274, .686], [-.274, .718], [-.497, .718]], .014), .002, PAINT, .02, .1);
  // wheel arches
  k.fill(zy, ring(AX, WR, ARCH[0], 0, Math.PI * 2, 32), null, beside).fill(zy, ring(-AX, WR, ARCH[1], 0, Math.PI * 2, 32), null, beside);
  k.into(m);
  for (const [z, r] of [[AX, ARCH[0]], [-AX, ARCH[1]]]) {
    const n = 22, a = ring(z, WR, r, -Math.PI * 3 / 16, Math.PI * 19 / 16, n), low = (Z, y) => Math.max(sill(Z) + .003, y),
      X = p => SIDE([p[0], low(...p)])[0];
    for (let i = 0; i < n; i++) {
      const [p, q] = [a[i], a[i + 1]], v = (l, x, d = 0) => [x, low(l[0], WR + (l[1] - WR) * (1 - d)), z + (l[0] - z) * (1 - d)];
      s.both(v(p, X(p)), v(p, X(p) - .02, .012), v(q, X(q) - .02, .012), v(q, X(q)), PAINT);
      s.both(v(p, X(p) - .02, .012), v(p, .5), v(q, .5), v(q, X(q) - .02, .012), MAT.dark);
      s.both([.5, WR - .1, z], v(q, .5), v(p, .5), [.5, WR - .1, z], MAT.dark);
    }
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
  box(m, [-.232, .908, -2.157], [.464, .012, .02], MAT.brake);

  // ---- mirrors ----
  const rim = [[.0, .05], [.55, .042], [.85, .022], [1, -.01], [1, -.05], [.93, -.056]],
    MO = soft([[.83, .918], [.99, .932], [1.012, .955], [.995, .99], [.86, .992], [.828, .97]], .016, [0, .33, .67, 1]);
  const mid = [.92, .955];
  for (let j = 0; j + 1 < rim.length; j++) for (let i = 0; i < MO.length; i++) {
    const [a, b] = [MO[i], MO[(i + 1) % MO.length]], v = (q, [w, d]) => [mix(mid[0], q[0], w), mix(mid[1], q[1], w), .33 + d - (q[0] - .83) * .3];
    s.both(v(a, rim[j]), v(a, rim[j + 1]), v(b, rim[j + 1]), v(b, rim[j]), PAINT);
  }
  for (const [d, mat, g] of [[-.054, BLACK, .97], [-.0555, CHROME, .86]]) {
    const v = q => [mix(mid[0], q[0], g), mix(mid[1], q[1], g), .33 + d - (q[0] - .83) * .3];
    for (const t of parts(MO)) both(...t.map(v), mat, true);
  }
  for (const g of [-1, 1]) {
    tube(m, [g * .74, .868, .4], [g * .84, .9, .33], .017, ARM, 8);
    tube(m, [g * .83, .905, .33], [g * .97, .918, .29], .016, ARM, 8);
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

export function wheel() { // 21 inch centre-lock wheel, dark, five pairs of forked spokes
  const NARROW = 0.88; // of the mean of the front and rear tyre: wider ones would stick out of the front wings
  const t = new Mesh(), L = (p, n, [mat, col, e]) => t.lathe([0, 0, 0], p, n, col, mat, e), RIM = [M.CHROME, [.13, .135, .145], [0, 0]],
    CAP = [M.CHROME, [.3, .3, .31], [0, 0]];
  L([
    [.262, -.13], [.285, -.142], [.318, -.143], [WR - .004, -.128], [WR, -.116], [WR, -.052], [WR - .005, -.049], [WR - .005, -.04], [WR, -.037], [WR, -.004],
    [WR - .005, -.001], [WR - .005, .008], [WR, .011], [WR, .048], [WR - .005, .051], [WR - .005, .06], [WR, .063], [WR, .116], [WR - .004, .128],
      [.318, .143], [.285, .142], [.268, .13],
  ], 44, MAT.tyre);
  L([[.27, .13], [.27, .137], [.264, .139], [.257, .134], [.25, .11], [.243, .06], [.24, -.13]], 44, RIM);
  L([[.205, .008], [.2, .018], [.105, .018], [.1, .03], [.06, .03]], 32, [M.METAL, [.2, .2, .205], [0, 0]]); // brake disc
  L([[.24, -.03], [0, -.03]], 24, MAT.dark);
  const q = (a, b, c, d) => t.quad(a, b, c, d, null, RIM[1], RIM[0], RIM[2]),
    step = [[.045, .075, 0], [.1, .088, .004], [.17, .104, .012], [.215, .118, .02], [.252, .128, .03]];
  for (let n = 0; n < 10; n++) for (const g of [-1, 1]) {
    const a = n / 10 * Math.PI * 2, w = .0075, P = (r, o, y) => [Math.cos(a) * r - Math.sin(a) * o, y, Math.sin(a) * r + Math.cos(a) * o];
    for (let i = 0; i + 1 < step.length; i++) {
      const [r, y, o] = step[i], [R, Y, O] = step[i + 1], c = o * g * 1.15, C = O * g * 1.15;
      q(P(r, c - w, y), P(r, c + w, y), P(R, C + w, Y), P(R, C - w, Y));
      q(P(r, c + w, y), P(r, c + w * 1.3, y - .035), P(R, C + w * 1.3, Y - .035), P(R, C + w, Y));
      q(P(r, c - w * 1.3, y - .035), P(r, c - w, y), P(R, C - w, Y), P(R, C - w * 1.3, Y - .035));
    }
  }
  L([[.07, .04], [.066, .078], [.056, .09], [.044, .094]], 28, RIM);
  L([[.044, .09], [.042, .104], [.034, .108], [.031, .1], [0, .1]], 24, CAP); // centre lock
  for (let n = 0; n < 6; n++) {
    const a = n / 6 * Math.PI * 2, P = (r, o, y) => [Math.cos(a) * r - Math.sin(a) * o, y, Math.sin(a) * r + Math.cos(a) * o];
    t.quad(P(.033, -.006, .1085), P(.033, .006, .1085), P(.043, .006, .1045), P(.043, -.006, .1045), null, MAT.dark[1], MAT.dark[0], MAT.dark[2]);
  }
  for (let k = 1; k < t.v.length; k += 14) t.v[k] *= NARROW;
  return wheelFrom(t);
}

// ---- front doors, see doors.mjs ----
export const DOORS = {
  outline: DOOR, window: PANE, mirror: { z: [.2, .46], y: [.84, 1.02], x: .775 }, hinge: [.85, .66], paint: PAINT, thick: .06, jamb: .07,
  cabin: { floor: FLOOR, roof: 1.25, dash: .42, back: -.72, half: .7, top: .5, belt: .88, front: .9, seat: [.36, .42, -.14], wheel: [.36, .8, .24], wide: .8,
    line: f => f.every(v => v[1] > .8 && v[2] < .95) && f[0][11] !== M.TLAMP && f[0][8] !== ARM[1][0] },
};
export const doors = () => clearCabin(openDoors(body(), DOORS), DOORS.cabin, { seat: [.46, -.62], shelf: .84, end: -1.5 });
