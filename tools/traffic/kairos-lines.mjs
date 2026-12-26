// Shared lines and tools of the Kairos V12 (kairosv12.mjs): an invented car of the eighties, drawn for this game and after no real one.
// The skin is half a car. `outline` is its shape from above; the belt goes round it from the sill up to the shoulder, the deck lies inside it, and the cabin
// stands on the deck. All three are functions, so that corners and directions are exact and the paint reflects without dents. Windows, lamps and openings
// are cut into the skin; `pit` sinks an opening with walls and a floor, `crease` turns the paint in towards a shut line.
import { M, Mesh, Soup, MAT, cross, hex, mir, mix, norm, sat, smooth, sub } from './kit.mjs';
import { cutFace, parts } from './doors.mjs';

export const SPEC = {
  id: 'kairosv12', name: 'Kairos V12', length: 4.36, width: 1.94, height: 1.12, front: 2.23, rear: 2.13, axle: 1.3, track: 1.6, wheelR: .318,
  back: { track: 1.6, wheelR: .336 }, mass: 1490,
};
export const AX = SPEC.axle, PAINT = MAT.paint(hex('#a80f14')), BLACK = MAT.black, DARK = MAT.dark, CHROME = MAT.chrome, ALLOY = MAT.alloy;
export const PLASTIC = [M.RUBBER, [.026, .027, .029], [0, 0]], GLOSS = [M.TLAMP, [.011, .012, .014], [0, 0]], SATIN = [M.METAL, [.03, .031, .034], [0, 0]];
export const STEEL = [M.CHROME, [.42, .415, .405], [0, 0]], SILVER = [M.CHROME, [.62, .63, .65], [0, 0]];

// ---- curves ----
/** a line through [position, value] pairs whose bend changes evenly (natural cubic spline): highlights run along it without a kink */
export const flow = t => {
  const n = t.length, h = t.slice(1).map((p, i) => p[0] - t[i][0]), d = t.slice(1).map((p, i) => (p[1] - t[i][1]) / h[i]), c = [0], u = [0],
    s = Array(n).fill(0);
  for (let i = 1; i + 1 < n; i++) {
    const w = 2 * (h[i - 1] + h[i]) - h[i - 1] * c[i - 1];
    c[i] = h[i] / w;
    u[i] = (6 * (d[i] - d[i - 1]) - h[i - 1] * u[i - 1]) / w;
  }
  for (let i = n - 2; i > 0; i--) s[i] = u[i] - c[i] * s[i + 1];
  return z => {
    let i = 0;
    while (i + 2 < n && z > t[i + 1][0]) i++;
    const x = z - t[i][0], a = t[i][1], b = d[i] - h[i] * (2 * s[i] + s[i + 1]) / 6;
    if (z < t[0][0]) return a + b * x;
    if (z > t[n - 1][0]) return t[n - 1][1] + (d[n - 2] + h[n - 2] * s[n - 2] / 6) * (z - t[n - 1][0]);
    return a + x * (b + x * (s[i] / 2 + x * (s[i + 1] - s[i]) / (6 * h[i])));
  };
};
/** the larger of two, with a round corner k wide */
const larger = (a, b, k) => Math.max(a, b) + Math.max(k - Math.abs(a - b), 0) ** 3 / (6 * k * k);

// ---- shape from above ----
/** half width of the body, and its ends at a distance from the middle */
const HALF = flow([[-2.13, .925], [-1.8, .955], [-1.4, .9705], [-1, .966], [-.5, .948], [0, .936], [.5, .934], [.9, .938], [1.3, .941], [1.7, .931], [2.23,
  .9]]);
const FRONT_END = x => SPEC.front - .085 * Math.abs(x / .8) ** 2.4, REAR_END = x => .034 * (x / .8) ** 2 - SPEC.rear;
const CORNER = { front: .3, rear: .13 };
/** a closed shape from above, given by how far a place lies inside it: half of it as a function of 0 (middle behind) to 5 (middle in front) */
const round = (half, front, rear, kf, kr, ax, xf, xr, zf, zr) => {
  const f = (x, z) => larger(x - half(z), z > ax ? z - front(x) : rear(x) - z, z > ax ? kf : kr);
  const find = (x, z, a, b) => {
    let lo = 0, hi = 1.2;
    for (let i = 0; i < 34; i++) {
      const t = (lo + hi) / 2;
      f(x + a * t, z + b * t) < 0 ? lo = t : hi = t;
    }
    return [x + a * lo, z + b * lo];
  };
  return t => {
    if (t <= 1) return find(xr * t, zr, 0, -1);
    if (t < 2) return find(xr, zr, Math.sin((t - 1) * Math.PI / 2), -Math.cos((t - 1) * Math.PI / 2));
    if (t <= 3) return find(Math.min(xr, xf), mix(zr, zf, t - 2), 1, 0);
    if (t < 4) return find(xf, zf, Math.cos((t - 3) * Math.PI / 2), Math.sin((t - 3) * Math.PI / 2));
    return find(xf * (5 - t), zf, 0, 1);
  };
};
/** a place on such a shape, and the direction it faces: [x, z, nx, nz] */
const faced = shape => t => {
  const e = 1e-3, a = shape(Math.max(0, t - e)), b = shape(Math.min(5, t + e)), p = shape(t), d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (t < e) return [0, p[1], 0, -1];
  if (t > 5 - e) return [0, p[1], 0, 1];
  return [...p, (b[1] - a[1]) / d, (a[0] - b[0]) / d];
};
export const outline = faced(round(HALF, FRONT_END, REAR_END, CORNER.front, CORNER.rear, 0, .7, .82, 1.93, -1.98));

// ---- heights ----
/** the shoulder, and the middle of the bonnet and of the tail */
export const SHOULDER = flow([[-2.13, .862], [-1.8, .876], [-1.3, .882], [-.8, .869], [-.2, .846], [.4, .82], [.9, .787], [1.3, .737], [1.7, .659], [2,
  .583], [2.23, .518]]);
const MIDDLE = flow([[-2.13, .876], [-1.8, .893], [-1.2, .915], [-.6, .93], [.2, .9], [.9, .82], [1.3, .748], [1.7, .665], [2, .592], [2.23, .53]]);
/** the raised spine: half its width, and how high it stands */
export const SPINE = z => mix(.115, .43, smooth(2.35, .85, z)) + .13 * smooth(.5, -.5, z);
export const PROUD = z => .013 * smooth(.2, .5, z);
const EASE = .012;
export const top = (x, z) => {
  const u = x / HALF(z), wide = 1 - mix(smooth(.56, .86, u), smooth(.3, .98, u), smooth(-.5, .8, z)), a = SHOULDER(z);
  const hollow = .012 * Math.sin(Math.PI * sat((u - .35) / .6)) ** 2 * smooth(.6, 1.1, z) * smooth(2.25, 1.7, z);
  const lip = .024 * smooth(-1.88, -2.12, z) ** 2;
  return a + (MIDDLE(z) - a) * wide - hollow + lip + PROUD(z) * (1 - smooth(-EASE, EASE, x - SPINE(z)));
};
const upward = (x, z, h = top) => {
  const e = 2e-3;
  return norm([x < 1e-6 ? 0 : (h(x - e, z) - h(x + e, z)) / 2 / e, 1, (h(x, z - e) - h(x, z + e)) / 2 / e]);
};
/** lower edge of the skin */
export const sill = z => z > 1.3 ? mix(.2, .172, smooth(1.6, 2, z)) : z < -1.3 ? mix(.2, .27, smooth(-1.6, -2.1, z)) : .2;
/** how far the belt lies inside the outline at a height: at the sides, in front, behind */
const WIDEST = z => z > .8 ? mix(.52, .41, smooth(.8, 2.1, z)) : .52;
const lean = (y, low, high, a, b, w) => y < w ? a * ((w - y) / (w - low)) ** 2 : b * ((y - w) / (high - w)) ** 2;
const inward = (y, z, n) => {
  const w = WIDEST(z), h = SHOULDER(z), side = lean(y, .2, h, .03, mix(.02, .026, smooth(-1.2, -.2, z)), w);
  return mix(side, n > 0 ? lean(y, .17, h, .045, .026, w) : lean(y, .3, .9, .012, .004, .55), n * n);
};
const EDGE = .026, edgeAt = n => n < 0 ? mix(EDGE, .013, n * n) : EDGE; // crisper across the tail
/** the belt: a place of the outline at a height */
const belt = (t, y) => {
  const [x, z, a, b] = outline(t), spine = b > .5 ? PROUD(z) * (1 - smooth(-EASE, EASE, x - SPINE(z))) * smooth(.4, .46, y) : 0, d = inward(y, z, b) - spine;
  return [Math.max(0, x - a * d), y, z - b * d];
};

/** the flank at a place seen from the side: [x, y, z, normal], `d` of (z, y) metres deeper than the belt */
export const flank = (z, y, d = () => 0) => {
  const at = (z, y) => {
    let [lo, hi] = [1.6, 3.4];
    for (let i = 0; i < 26; i++) {
      const t = (lo + hi) / 2;
      belt(t, y)[2] < z ? lo = t : hi = t;
    }
    return belt((lo + hi) / 2, y)[0] - d(z, y);
  };
  const e = 1e-3;
  return [at(z, y), y, z, ...norm([1, (at(z, y - e) - at(z, y + e)) / 2 / e, (at(z - e, y) - at(z + e, y)) / 2 / e])];
};

// ---- cabin ----
/** the same shape with even steps: 0 to 1 from the middle behind to the corner, to 2 along the side, to 3 from the front corner to the middle */
const even = shape => {
  const lines = [[0, 1.5], [1.5, 3.5], [3.5, 5]].map(([a, b]) => {
    const l = [[0, a]];
    for (let i = 1; i <= 200; i++) {
      const t = mix(a, b, i / 200), p = shape(t), q = shape(mix(a, b, (i - 1) / 200));
      l.push([l.at(-1)[0] + Math.hypot(p[0] - q[0], p[1] - q[1]), t]);
    }
    return l;
  });
  return t => {
    const k = Math.min(2, Math.floor(t)), l = lines[k], d = (t - k) * l.at(-1)[0];
    let i = 0;
    while (i < 199 && l[i + 1][0] < d) i++;
    return shape(mix(l[i][1], l[i + 1][1], sat((d - l[i][0]) / (l[i + 1][0] - l[i][0]))));
  };
};
const FOOT = even(faced(round(z => mix(.762, .775, smooth(.6, -.4, z)), x => 1.03 - .4 * (x / .75) ** 2, x => .03 * (x / .7) ** 2 - .695, .1, .05, .1, .655,
  .665, .504, -.57)));
const HEAD = even(faced(round(() => .592, x => .235 - .07 * (x / .55) ** 2, x => .035 * (x / .55) ** 2 - .59, .07, .05, -.1, .482, .482, .044, -.46)));
export const RIM = x => 1.12 - .045 * (x / .6) ** 2;
export const roof = (x, z) => RIM(x) - .1 * (z + .14) ** 2 - .012 * smooth(-.1, .3, z);

// ---- cutting ----
export const zy = v => [v[2], v[1]], xy = v => [v[0], v[1]], xz = v => [v[0], v[2]];
export const area = l => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const span = l => [0, 1].map(k => [Math.min(...l.map(p => p[k])), Math.max(...l.map(p => p[k]))]);
const meet = (a, b) => [0, 1].every(k => a[k][0] < b[k][1] && b[k][0] < a[k][1]);
const turnOf = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const middle = q => [0, 1].map(k => q.reduce((s, p) => s + p[k], 0) / q.length);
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
  const one = (a, b) => {
    for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
      const n = (i + 1) % a.length, k = (j + 1) % b.length;
      if (!same(a[i], b[k]) || !same(a[n], b[j])) continue;
      const r = [...a.slice(n), ...a.slice(0, n), ...[...b.slice(k), ...b.slice(0, k)].slice(1, -1)], w = Math.sign(area(r.map(at)));
      const at3 = m => [r[(m + r.length - 1) % r.length], r[m], r[(m + 1) % r.length]].map(at), bend = m => turnOf(...at3(m)) * w;
      const back = r.some((_, m) => {
        const [e, f, g] = at3(m);
        return (f[0] - e[0]) * (g[0] - f[0]) + (f[1] - e[1]) * (g[1] - f[1]) < 0 && Math.abs(turnOf(e, f, g)) < 1e-7;
      });
      if (back || r.some((_, m) => bend(m) < -1e-10)) return null;
      for (let m = 0; m < r.length; m++) {
        const [a3, b3, c3] = [r[(m + r.length - 1) % r.length], r[m], r[(m + 1) % r.length]].map(v => v.slice(0, 3)), u = sub(b3, a3), v = sub(c3, b3);
        if (r.length > 3 && bend(m) < 1e-9 && Math.hypot(...cross(u, v)) < 2e-5 * Math.hypot(...sub(c3, a3))) r.splice(m--, 1);
      }
      return r;
    }
    return null;
  };
  const o = [...l];
  for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) {
    const r = one(o[i], o[j]);
    if (r && r.length > 2) {
      o.splice(j, 1);
      o[i] = r;
      i = -1;
      break;
    }
  }
  return o;
};
/** the corners of a face, begun so that the line across it joins those that face nearly the same way: light runs over it without a zigzag */
const evenly = p => {
  if (p.length !== 4) return p;
  const far = (a, b) => (a[3] - b[3]) ** 2 + (a[4] - b[4]) ** 2 + (a[5] - b[5]) ** 2, q = [p[1], p[2], p[3], p[0]];
  const fits = ([a, b, c, d]) => [[a, b, c], [a, c, d]].every(([a, b, c]) => { // no part of it is turned over
    const n = cross(sub(b, a), sub(c, a));
    return n[0] * a[3] + n[1] * a[4] + n[2] * a[5] > -1e-9;
  });
  return !fits(p) || (far(p[1], p[3]) < far(p[0], p[2]) && fits(q)) ? q : p;
};
/** Pieces of the skin on the left side: corners [x, y, z, normal], and a material. */
export class Skin {
  constructor() { this.f = []; }
  /** rows of points from outside to the middle or from below to above, each from the rear to the front */
  shell(rows, mat) {
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[0].length; i++) {
      const p = [rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1]];
      this.f.push({ p, mat });
    }
    return this;
  }
  /** Gives everything inside an outline another material; null makes a hole. `on` picks the faces by their direction. */
  fill(at, outline, mat, on = () => true, turn = null, cut = null) {
    const T = parts(outline).map(t => [t, span(t)]), out = [], all = this.f.flatMap(f => {
      const { p, mat } = f;
      if (p.length !== 4 || !meet(span(p.map(at)), span(outline))) return [f];
      const n = norm(cross(sub(p[1], p[0]), sub(p[2], p[0]))), u = sub(p[3], p[0]), [a, b, c, d] = evenly(p);
      if (Math.abs(n[0] * u[0] + n[1] * u[1] + n[2] * u[2]) < 4e-4) return [f];
      return [{ p: [a, b, c], mat }, { p: [a, c, d], mat }]; // a warped face is cut as two flat ones
    });
    for (const f of all) {
      const q = f.p.map(at), s = span(q), t = on(f.p[0].slice(3), f) ? T.filter(q => meet(q[1], s)) : [];
      if (!t.length) {
        out.push(f);
        continue;
      }
      const whole = !outline.some((o, i) => cuts(q, o, outline[(i + 1) % outline.length]));
      const [a, b] = whole ? holds(outline, middle(q)) ? [[f.p], []] : [[], [f.p]] : cutFace(f.p, t.map(q => q[0]), at).map(l => join(l, at));
      if (!a.length) {
        out.push(f);
        continue;
      }
      for (const p of b) out.push({ p, mat: f.mat });
      cut?.push(...a);
      if (mat !== null) for (const p of a) out.push({ p: turn ? p.map(turn) : p, mat: mat ?? f.mat });
    }
    this.f = out;
    return this;
  }
  /** a shut line: the paint turns in towards it from both sides, most of all at the line itself; `one` turns only one side, for a pressed edge */
  crease(at, line, on, w = .006, much = 1.1, one = 0) {
    for (let k = 0; k + 1 < line.length; k++) {
      const [a, b] = [line[k], line[k + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(a[1] - b[1]) / l, (b[0] - a[0]) / l];
      for (const s of one ? [one] : [1, -1]) {
        const o = [n[0] * w * s, n[1] * w * s], d = at === zy ? [0, -n[1] * s, -n[0] * s] : at === xy ? [-n[0] * s, -n[1] * s, 0] : [-n[0] * s, 0, -n[1] * s];
        const bend = v => {
          const q = at(v), far = Math.abs((q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]), g = Math.max(0, 1 - far / w) * much;
          return [...v.slice(0, 3), ...norm([v[3] + d[0] * g, v[4] + d[1] * g, v[5] + d[2] * g])];
        };
        this.fill(at, [a, b, [b[0] + o[0], b[1] + o[1]], [a[0] + o[0], a[1] + o[1]]], undefined, on, bend);
      }
    }
    return this;
  }
  into(m) { // the halves overlap by a hair in the middle
    for (const { p, mat: [mat, col, e], one } of this.f) for (const s of one ? [one] : [1, -1]) {
      const q = evenly(p).map(v => m.vert([(v[0] < 1e-6 ? -2e-4 : v[0]) * s, v[1], v[2]], norm([v[3] * s, v[4], v[5]]), [v[2], v[1]], col, mat, e));
      if (s < 0) q.reverse();
      for (let k = 1; k + 1 < q.length; k++) m.tri(q[0], q[k], q[k + 1]);
    }
  }
}
/** an outline made wider by d */
export const grow = (l, d) => {
  const q = area(l) > 0 ? l : [...l].reverse();
  return q.map((p, i) => {
    const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length], u = norm([p[0] - a[0], p[1] - a[1], 0]), v = norm([b[0] - p[0], b[1] - p[1], 0]);
    const n = [u[1] + v[1], -u[0] - v[0]], k = d / Math.max(.4, 1 + u[0] * v[0] + u[1] * v[1]);
    return [p[0] + n[0] * k, p[1] + n[1] * k];
  });
};
/** an outline with rounded corners */
export const soft = (l, d, K = [0, .5, 1], all = false) => l.flatMap((p, i) => {
  const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length], to = q => {
    const w = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(d, w * .45) / w;
    return [mix(p[0], q[0], k), mix(p[1], q[1], k)];
  };
  if (Math.abs(p[0]) < 1e-9 && (Math.abs(a[0]) < 1e-9 || Math.abs(b[0]) < 1e-9)) return [p]; // in the middle of the car
  const [u, v] = [to(a), to(b)], way = q => Math.atan2(q[1] - p[1], q[0] - p[0]);
  if (!all && Math.cos(way(a) - way(b)) < -.96) return [p]; // nearly straight
  return K.map(k => [0, 1].map(j => u[j] * (1 - k) ** 2 + 2 * p[j] * k * (1 - k) + v[j] * k * k));
});
export const oval = (x, y, a, b, n = 24, from = 0) => Array.from({ length: n }, (_, i) => [
  x + Math.cos(from + i / n * Math.PI * 2) * a, y + Math.sin(from + i / n * Math.PI * 2) * b,
]);
/** a round bar through points: its parts reach into each other, and both ends are closed */
export const rod = (m, l, r, [mat, col, e], seg = 8) => {
  const on = (a, b, d) => { const w = Math.hypot(...sub(b, a)); return b.map((v, k) => v + (b[k] - a[k]) / w * d); };
  for (let i = 0; i + 1 < l.length; i++) m.tube(i ? on(l[i + 1], l[i], r * .3) : l[i], l[i + 1], r, r, seg, col, mat, e);
  for (const [a, b] of [[l[1], l[0]], [l.at(-2), l.at(-1)]]) m.tube(b, on(a, b, r * .25), r, 1e-4, seg, col, mat, e);
};
export const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
export const dense = (l, d) => l.flatMap((p, i) => {
  const q = l[(i + 1) % l.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / d));
  return Array.from({ length: n }, (_, j) => [mix(p[0], q[0], j / n), mix(p[1], q[1], j / n)]);
});
/** which way a face looks; the paint beside a shut line is turned, so front and rear also ask on which half of the car it is */
const half = f => (f.p ?? f)[0][2];
export const beside = n => n[0] > .3, before = (n, f) => n[2] > .3 && half(f) > 0, behind = (n, f) => n[2] < -.3 && half(f) < 0, above = n => n[1] > .3;

// ---- the skin ----
/** where the net has its columns: from the middle behind round the car to the middle in front */
const steps = (a, b, n) => Array.from({ length: n }, (_, i) => mix(a, b, i / n));
const LINES = [0, .2, .42, .64, .82];
const across = (z, zr) => { const w = SPINE(z); return [...LINES.map(f => f * w), w - EASE, w, w + EASE, ...[.1, .24, .4, .56, .7, .82, .9,
  .96].map(f => mix(w, zr, f))]; };
/** the place of the outline with a given distance from the middle, behind (0) or in front (4) */
const column = (x, from) => {
  let [lo, hi] = from ? [3.2, 5] : [0, 1.8];
  for (let i = 0; i < 30; i++) {
    const t = (lo + hi) / 2;
    (outline(t)[0] < x) === !from ? lo = t : hi = t;
  }
  return (lo + hi) / 2;
};
export const SIDES = [...steps(1.5, 2, 7), ...steps(2, 3, 34), ...steps(3, 3.5, 10), 3.5];
const TAIL_X = across(-2.1, .915), NOSE_X = across(2.2, .845);
export const COLUMNS = [...TAIL_X.map(x => x ? column(x, 0) : 0), ...SIDES, ...[...NOSE_X].reverse().map(x => x ? column(x, 1) : 5)];
/** the belt with its normals, then the rounded edge, up to where the deck begins */
function shellOf() {
  const k = new Skin(), N = TAIL_X.length, UP = [0, .08, .18, .3, .44, .57, .69, .8, .9, 1];
  const facing = (t, y, x) => {
    const e = 1e-3, a = belt(Math.max(0, t - e), y), b = belt(Math.min(5, t + e), y), c = belt(t, y - e), d = belt(t, y + e), n = norm(cross(sub(d, c),
      sub(b, a)));
    return x < 1e-6 ? norm([0, n[1], n[2]]) : n;
  };
  const ends = COLUMNS.map(t => {
    const [x, z, a, b] = outline(t), d = inward(SHOULDER(z), z, b) + edgeAt(b), X = Math.max(0, x - a * d), Z = z - b * d;
    return [X, top(X, Z), Z];
  });
  const highs = ends.map((e, i) => e[1] - edgeAt(outline(COLUMNS[i])[3]) * .9);
  const rows = UP.map(u => COLUMNS.map((t, i) => {
    const lo = sill(outline(t)[1]), p = belt(t, mix(lo, highs[i], u));
    return [...p, ...facing(t, p[1], p[0])];
  }));
  const last = rows.at(-1), deckN = ends.map(e => upward(e[0], e[2]));
  const bow = [.3, .65, 1].map(u => ends.map((e, i) => {
    const a = last[i], tip = [0, 1, 2].map(c => c === 1 ? e[1] : a[c]), n = [0, 1, 2].map(c => mix(a[3 + c], deckN[i][c], u));
    return [...[0, 1, 2].map(c => a[c] * (1 - u) ** 2 + 2 * tip[c] * u * (1 - u) + e[c] * u * u), ...norm(n)];
  }));
  k.shell([...rows, ...bow], PAINT);
  // the deck: its columns run from the tail to the nose, its rows from the shoulder to the middle
  const S = SIDES.length, at = i => ends[i], z0 = at(N)[2], z1 = at(N + S - 1)[2], side = Array.from({ length: S }, (_, j) => at(N + j));
  const edge = z => {
    if (z <= z0) return at(N)[0];
    if (z >= z1) return at(N + S - 1)[0];
    let j = 0;
    while (side[j + 1][2] < z) j++;
    return mix(side[j][0], side[j + 1][0], (z - side[j][2]) / (side[j + 1][2] - side[j][2]));
  };
  const deck = [side.map((p, j) => [...p, ...deckN[N + j]])];
  for (let c = N - 1; c >= 0; c--) {
    const a = at(c), b = at(N + S + (N - 1 - c));
    deck.push(side.map((p, j) => {
      if (j === 0 || j === S - 1) return j ? [...b, ...deckN[N + S + (N - 1 - c)]] : [...a, ...deckN[c]];
      const z = mix(a[2], b[2], (p[2] - z0) / (z1 - z0)), t = (p[2] - z0) / (z1 - z0), line = across(z, edge(z))[c];
      const x = c ? line + (a[0] - across(a[2], edge(a[2]))[c]) * (1 - t) ** 8 + (b[0] - across(b[2], edge(b[2]))[c]) * t ** 8 : 0;
      return [x, top(x, z), z, ...upward(x, z)];
    }));
  }
  k.shell(deck, PAINT);
  return k;
}
/** the cabin: panes that lean in and bulge a little, then the round edge of the roof */
const ROUND = .034, BULGE = .016;
export const LOOP = [0, .3, .6, .82, .93, .97, 1, 1.02, 1.045, 1.08, 1.14, 1.22, 1.31, 1.4, 1.5, 1.6, 1.7, 1.79, 1.87, 1.92, 1.95, 1.975,
  2, 2.025, 2.05, 2.08, 2.13, 2.2, 2.3, 2.42, 2.55, 2.7, 2.85, 3];
export const pane = (t, u) => {
  const [x, z, a, b] = FOOT(t), [X, Z, A, B] = HEAD(t), y = top(x, z), Y = roof(X, Z) - ROUND * .5, g = 4 * u * (1 - u) * BULGE;
  return [Math.max(0, mix(x, X, u) + mix(a, A, u) * g), mix(y, Y, u) + g * .4, mix(z, Z, u) + mix(b, B, u) * g];
};
function cabinOf() {
  const c = new Skin(), e = 2e-3, normal = (t, u) => {
    const a = pane(Math.max(0, t - e), u), b = pane(Math.min(3, t + e), u), l = pane(t, Math.max(0, u - e)), h = pane(t, Math.min(1, u + e));
    const n = norm(cross(sub(h, l), sub(b, a)));
    return t < e || t > 3 - e ? norm([0, n[1], n[2]]) : n;
  };
  const rows = [0, .14, .28, .42, .56, .7, .84, 1].map(u => LOOP.map(t => [...pane(t, u), ...normal(t, u)])), low = rows.at(-1);
  const inner = LOOP.map(t => { const [X, Z, a, b] = HEAD(t), x = Math.max(0, X - a * ROUND), z = Z - b * ROUND; return [x, roof(x, z), z, ...upward(x, z,
    roof)]; });
  const bow = [.25, .5, .75, 1].map(u => LOOP.map((_, i) => {
    const a = low[i], b = pane(LOOP[i], .97), p = inner[i], s = 1 - u, 
      far = Math.min((p[1] - a[1]) / (a[1] - b[1]), .9 * ROUND / Math.hypot(a[0] - b[0], a[2] - b[2]));
    const tip = [0, 1, 2].map(k => a[k] + (a[k] - b[k]) * far); // the pane goes on up to the height of the roof
    return [...[0, 1, 2].map(k => a[k] * s * s + 2 * tip[k] * u * s + p[k] * u * u), ...norm([3, 4, 5].map(k => mix(a[k], p[k], u)))];
  }));
  // black pillars: only the hoop behind the doors has the colour of the body
  const split = LOOP.indexOf(1.02), last = LOOP.indexOf(1.92);
  for (const [a, b, mat] of [[0, split, BLACK], [split, last, PAINT], [last, LOOP.length - 1, BLACK]]) c.shell(rows.map(r => r.slice(a, b + 1)), mat);
  for (const f of c.f) f.pane = true;
  // it goes on a little below the deck, so that no gap opens between the two
  c.shell([rows[0].map(p => [p[0], p[1] - .014, ...p.slice(2)]), rows[0]], BLACK);
  c.shell([low, ...bow], PAINT);
  const lines = [.93, .82, .6, .3,
    0].map(t => inner[LOOP.indexOf(t)][0] / inner[LOOP.indexOf(1)][0]).map(f => inner.map(p => { const x = p[0] * f; return [x, roof(x, p[2]), p[2],
      ...upward(x, p[2], roof)]; }));
  c.shell([inner, ...lines], PAINT);
  return c;
}
/** the foot of the cabin seen from above, for the hole in the deck */
export const footprint = () => LOOP.map(t => pane(t, 0)).map(p => [p[0], p[2]]);

/** the tools every area of the body draws with; m takes finished parts, s is smoothed at the end, k is the skin, c the cabin */
export const workshop = () => {
  const m = new Mesh(), s = new Soup(), k = shellOf(), c = cabinOf();
  k.fill(xz, footprint(), null, above);
  const both = (a, b, d, mat, flip) => { const t = flip ? [a, d, b] : [a, b, d]; s.tri(...t, mat); s.tri(...t.map(mir).reverse(), mat); };
  /** finds a place on the net as it is now: position and normal */
  const place = (skin, at, on) => {
    const near = skin.f.map(f => f.p).filter(p => on(p[0].slice(3), p)).map(p => { const q = p.map(at); return [q, p, span(q)]; });
    return ([u, v]) => {
      let best = null;
      for (const [q, p, b] of near) {
        if (u < b[0][0] - 1e-6 || u > b[0][1] + 1e-6 || v < b[1][0] - 1e-6 || v > b[1][1] + 1e-6) continue;
        for (let i = 1; i + 1 < q.length && !best; i++) {
          const w = area([q[0], q[i], q[i + 1]]);
          if (Math.abs(w) < 1e-10) continue;
          const a = area([[u, v], q[i], q[i + 1]]) / w, c = area([q[0], [u, v], q[i + 1]]) / w, d = 1 - a - c;
          if (a > -1e-4 && c > -1e-4 && d > -1e-4) best = p[0].map((h, n) => h * a + p[i][n] * c + p[i + 1][n] * d);
        }
        if (best) break;
      }
      if (!best) throw new Error('nothing at ' + u + ' ' + v);
      return best;
    };
  };
  /** one view of the car: where a place on it is, `d` metres below the surface; `flip` if its outlines run clockwise seen from outside */
  const view = (skin, at, on, way, flip) => {
    const find = place(skin, at, on);
    return { skin, at, on, flip, way, find, p: (q, d = 0) => way(find(q), d) };
  };
  const V = {
    front: view(k, xy, before, (v, d) => [v[0], v[1], v[2] - d], false), rear: view(k, xy, behind, (v, d) => [v[0], v[1], v[2] + d], true),
    side: view(k, zy, beside, (v, d) => [v[0] - d, v[1], v[2]], true), top: view(k, xz, above, (v, d) => [v[0], v[1] - d, v[2]], true),
    glass: view(c, zy, beside, (v, d) => [v[0] - d * v[3], v[1] - d * v[4], v[2] - d * v[5]], true),
  };
  const l0 = l => area(l) > 0 ? l : [...l].reverse(), shrink = (l, d) => { const q = l0(l); return grow(l, -d).map((p, i) => Math.abs(q[i][0]) < 1e-6 ? [0,
    p[1]] : p); };
  const inMiddle = (w, a, b) => a[0] < 1e-6 && b[0] < 1e-6 && w !== V.side && w !== V.glass;
  /** An opening with walls and a floor: steps of [how far inside the outline, how deep, material of the wall down to there]. Outlines that start at the
   *  middle go across it. follow: the floor is as curved as the skin; 'skin': it also stays part of it, so that more can be cut into it */
  const pit = (w, outline, steps, floor, step = .07, follow = false) => {
    const base = dense(l0(outline), step), [inner, deepest] = steps.at(-1), cut = [];
    if (follow) w.skin.fill(w.at, shrink(base, inner), null, w.on, null, cut);
    w.skin.fill(w.at, outline, null, w.on);
    if (follow === 'skin') w.skin.f.push(...cut.map(f => ({ p: f.map(v => [...w.way(v, deepest), ...v.slice(3)]), mat: floor })));
    else for (const f of cut) {
      const q = f.map(v => w.way(v, deepest));
      for (let i = 1; i + 1 < q.length; i++) both(q[0], q[i], q[i + 1], floor);
    }
    let a = base, pa = a.map(q => w.p(q));
    for (const [inside, deep, mat] of steps) {
      const b = shrink(base, inside), pb = b.map(q => w.p(q, deep));
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length;
        if (inMiddle(w, base[i], base[j])) continue;
        both(pa[i], pa[j], pb[j], mat, w.flip);
        both(pa[i], pb[j], pb[i], mat, w.flip);
      }
      [a, pa] = [b, pb];
    }
    if (floor && !follow) for (const t of parts(a)) both(...t.map(q => pa[a.findIndex(r => r[0] === q[0] && r[1] === q[1])]), floor, w.flip);
  };
  /** a flat piece lying d below the surface (above it if negative), with an edge down to e; `round`: its edge is broken that much */
  const slab = (w, outline, d, mat, e = d + .01, step = .07, round = 0) => {
    const l = dense(l0(outline), step), inner = round ? shrink(l, round) : l, a = inner.map(q => w.p(q, d)), rim = round ? l.map(q => w.p(q, d + round)) : a;
    const b = l.map(q => w.p(q, e));
    for (const t of parts(inner)) both(...t.map(q => a[inner.findIndex(r => r[0] === q[0] && r[1] === q[1])]), mat, w.flip);
    for (let i = 0; i < l.length; i++) {
      const j = (i + 1) % l.length;
      if (inMiddle(w, l[i], l[j])) continue;
      for (const [u, v] of round ? [[a, rim], [rim, b]] : [[a, b]]) {
        both(u[i], v[i], v[j], mat, w.flip);
        both(u[i], v[j], u[j], mat, w.flip);
      }
    }
  };
  /** a round part that looks along dir (1 forwards, -1 back); profile [radius, height] from outside to the middle */
  const turned = (x, y, z, dir, prof, mat, seg = 20) => {
    for (const g of x ? [1, -1] : [1]) {
      const t = new Mesh(), n = m.n;
      t.lathe([0, 0, 0], prof, seg, mat[1], mat[0], mat[2]);
      for (let i = 0; i < t.v.length; i += 14) {
        const v = t.v.slice(i, i + 14);
        m.v.push(g * x + v[0], y - dir * v[2], z + dir * v[1], v[3], -dir * v[5], dir * v[4], ...v.slice(6));
      }
      for (const i of t.i) m.i.push(n + i);
    }
  };
  /** closed sections one after another, each a list of points, drawn on both sides of the car */
  const loft = (l, mat, { ends = 3, turn = false, one = 0 } = {}) => {
    const put = p => {
      if (turn) p = [...p].reverse();
      if (one >= 0) s.quad(...p, mat);
      if (one <= 0) s.quad(...p.map(mir).reverse(), mat);
    };
    for (let j = 0; j + 1 < l.length; j++) for (let i = 0; i < l[0].length; i++) {
      const n = (i + 1) % l[0].length;
      put([l[j][i], l[j][n], l[j + 1][n], l[j + 1][i]]);
    }
    const lid = (q, back) => { for (let i = 1; i + 1 < q.length; i++) put(back ? [q[0], q[i + 1], q[i], q[0]] : [q[0], q[i], q[i + 1], q[0]]); };
    if (ends & 1) lid(l[0], true);
    if (ends & 2) lid(l.at(-1), false);
  };
  return { m, s, k, c, V, view, both, pit, slab, turned, loft, shrink };
};
