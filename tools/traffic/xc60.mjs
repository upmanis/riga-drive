// XC60, second generation (2017 to 2021), Momentum trim, measured on photographs of its front and rear. Names and emblems are trademarks of Volvo;
// `BRANDS=0` leaves them off. The skin is one half of the car, lofted from a plan outline (sill to shoulder) and a second loop (shoulder to roof),
// then cut and coloured by outlines drawn on it: windows, lamps, gaps and arches are parts of the same surface, so nothing can flicker or float.
import { Mesh, Soup, MAT, box, cr, cross, curve, hex, mir, mix, mixv, norm, plate, sat, smooth, sub, wheelFrom } from './kit.mjs';
import { openDoors } from './doors.mjs'; import { clearCabin } from './clear.mjs';
import { SHOWN, emblem, flat, letters } from './badges.mjs';
export const SPEC = { id: 'xc60', name: 'XC60', length: 4.688, width: 1.902, height: 1.658, front: 2.3025, rear: 2.3855, axle: 1.4325, track: 1.655,
  wheelR: .37, mass: 1900 };
const AX = SPEC.axle, WR = SPEC.wheelR, BLUE = MAT.paint(hex('#1c3a5e')), CLAD = [MAT.black[0], [.03, .031, .033], [0, 0]], GAP = MAT.dark, N = 5, ARCH = .408, LIP = .505;

// ---- lines ----
// outermost outline from above, rear centre to front centre; the roof loop has a point for each of the first ten, up to the foot of the windscreen pillar
const PLAN = cr([[0, -2.3855], [.4, -2.37], [.66, -2.315], [.81, -2.2], [.9, -1.98], [.947, -1.55], [.945, -.9],
  [.94, -.2], [.942, .35], [.945, .72], [.95, 1.1], [.947, 1.5], [.922, 1.80], [.864, 2.02], [.73, 2.17], [.48, 2.257], [.24, 2.292], [0, 2.3025]], N);
const ROOF = cr([[0, -1.9], [.33, -1.89], [.5, -1.86], [.552, -1.79], [.568, -1.64], [.58, -1.33], [.598, -.85], [.61, -.4], [.612, -.14], [.602,
  -.01]], N), PIL = 9 * N;
const SCR = cr([[.84, .72], [.7, .855], [.4, .95], [0, .985]], 4), SCRT = cr([[.602, -.01], [.5, .045], [.28, .085], [0, .095]], 4);
const PN = PLAN.map((_, i) => { const a = PLAN[Math.max(0, i - 1)], b = PLAN[Math.min(PLAN.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d); return i === 0 ? [0, -1] : i === PLAN.length - 1 ? [0, 1] : [d[1] / l, -d[0] / l]; });
const ARC = [0]; for (let i = 1; i < PLAN.length; i++) ARC.push(ARC[i - 1] + Math.hypot(PLAN[i][0] - PLAN[i - 1][0], PLAN[i][1] - PLAN[i - 1][1])); const LEN = ARC.at(-1);
const EDGE = curve([[-2.3, 1.15], [-1.9, 1.14], [-1.3, 1.12], [-.6, 1.095], [.2, 1.076], [.8, 1.056], [1.3, 1.018], [1.7, .972], [2, .926], [2.2, .893]]);
const MID = curve([[-2.3, 1.168], [-1.9, 1.16], [0, 1.135], [.9, 1.165], [1.3, 1.135], [1.7, 1.08], [2, 1.008], [2.12, .964], [2.2, .926], [2.28, .885]]);
const deck = (x, z) => mix(EDGE(z), MID(z), 1 - sat(x / .86) ** 2.8) + .012 * smooth(.7, 1.1, z) * smooth(2.15, 1.7, z) * smooth(.36, .5, x) * smooth(.86, .6, x); // shoulder and bonnet, with the two raised flanks of the bonnet
const roofY = (x, z) => curve([[-1.9, 1.548], [-1.5, 1.6], [-.9, 1.633], [-.4, 1.640], [-.05, 1.622], [.1, 1.598]])(z) - .036 * sat(x / .65) ** 2.3;
const FRONT = curve([
  [.2, .1], [.245, .05], [.28, .014], [.31, .003], [.36, .004], [.41, .012], [.5, .01], [.6, .008], [.7, .01], [.78, .016], [.84, .026], [.875,
    .038], [.91, .064]]);
const REAR = curve([
  [.33, .07], [.36, .035], [.4, .014], [.46, .004], [.54, 0], [.63, .001], [.655, .01],
  [.685, .045], [.71, .058], [.8, .062], [.93, .056], [1, .046], [1.07, .038], [1.12, .044], [1.16, .066]]);
/** lower edge of the skin: higher under the front bumper, and much higher under the rear one */
const base = z => .245 + .105 * smooth(-1.5, -1.8, z);
const near = z => Math.max(Math.exp(-(((z - AX) / .5) ** 4)), Math.exp(-(((z + AX) / .5) ** 4)));
function flank(y, z, yb) { // how far the side lies inside the outline: rounded shoulder, a soft hollow under it, scooped lower doors, sill
  const d = yb - y, door = Math.abs(z) < AX ? 1 - near(z) : 0, fold = .515 + .05 * sat((.9 - z) / 1.9);
  const back = smooth(-1.1, -1.75, z), fore = smooth(.9, 1.5, z), wide = .13 + .15 * back + .04 * fore;
  const under = smooth(-1.8, -2.02, z) * .1 * sat((.5 - y) / .15) ** 1.4;
  return (d < wide ? (.078 + .034 * back + .02 * fore) * ((wide - d) / wide) ** (1.9 - .55 * back) : 0) + under +
    .012 * Math.exp(-(((d - .27) / .09) ** 2)) * (.4 + .6 * door) +
    door * .05 * smooth(fold + .008, fold - .05, y) * smooth(.29, .40, y) + .045 * sat((.27 - y) / .07) ** 1.6 + .004;
}
const LOW = [.2, .222, .25, .285, .32, .36, .41, .46, .505, .545, .58, .61, .632, .648, .666, .69, .73, .77, .8], HIGH = [.2, .4, .56, .68, .77, .85, .91, .96, 1];
function column(i) {
  const [x, z] = PLAN[i], n = PN[i], end = n[1] > 0 ? FRONT : REAR, wf = smooth(.12, .8, Math.abs(n[1])), topY = n[1] > 0 ? .91 : 1.16, foot = base(z);
  const at = (y, yb) => { const k = y > .8 ? .8 + (y - .8) / (yb - .8) * (topY - .8) : y, q = mix(flank(y, z, yb), end(k), wf); return [Math.max(0, x - n[0] * q), y, z - n[1] * q]; };
  let yb = deck(x, z); for (let k = 0; k < 3; k++) { const p = at(yb, yb); yb = deck(p[0], p[2]); }
  return [...LOW.map(y => y < .632 ? .632 - (.632 - y) * (.632 - foot) / .432 : y), ...HIGH.map(f => .8 + (yb - .8) * f)].map(y => at(y, yb));
}
// ---- skin: convex pieces with smooth normals, cut along drawn outlines ----
const lerpV = (a, b, t) => ({ p: mixv(a.p, b.p, t), n: mixv(a.n, b.n, t), u: a.u + (b.u - a.u) * t });
function clip(poly, a, b) { // splits a convex piece along the line a-b: [left part, right part]
  const s = poly.map(q => (b[0] - a[0]) * (q.c[1] - a[1]) - (b[1] - a[1]) * (q.c[0] - a[0])), eps = 1e-7; if (s.every(v => v >= -eps)) return [poly, null]; if (s.every(v => v <= eps)) return [null, poly]; const L = [], R = [];
  poly.forEach((q, k) => { const j = (k + 1) % poly.length, o = poly[j]; if (s[k] >= -eps) L.push(q); if (s[k] <= eps) R.push(q); if (s[k] > eps && s[j] < -eps || s[k] < -eps && s[j] > eps) { const t = s[k] / (s[k] - s[j]), m = { ...lerpV(q, o, t), c: [q.c[0] + (o.c[0] - q.c[0]) * t, q.c[1] + (o.c[1] - q.c[1]) * t] }; L.push(m); R.push(m); } });
  return [L.length > 2 ? L : null, R.length > 2 ? R : null]; }
const area2 = r => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
function convex(r) { // outline -> triangles, counter-clockwise
  r = area2(r) < 0 ? [...r].reverse() : [...r]; const o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (r.every((p, i) => o(p, r[(i + 1) % r.length], r[(i + 2) % r.length]) >= 0)) return [r]; const out = [];
  while (r.length > 3) { let k = r.findIndex((b, i) => { const a = r[(i + r.length - 1) % r.length], c = r[(i + 1) % r.length]; return o(a, b, c) > 1e-12 && !r.some(p => p !== a && p !== b && p !== c && o(a, b, p) >= 0 && o(b, c, p) >= 0 && o(c, a, p) >= 0); }); if (k < 0) k = 0; out.push([r[(k + r.length - 1) % r.length], r[k], r[(k + 1) % r.length]]); r.splice(k, 1); } out.push(r); return out; }
const VIEW = { side: v => [-v.p[2], v.p[1]], front: v => [v.p[0], v.p[1]], top: v => [v.p[0], v.p[2]], back: v => [v.u, v.p[1]], nose: v => [LEN - v.u, v.p[1]] }; // back and nose run along the outline, so they bend round the corners
class Skin {
  constructor() { this.t = []; }
  grid(g, us, part, mat) { for (let i = 0; i + 1 < g.length; i++) for (let j = 0; j + 1 < g[i].length; j++) { const q = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]]; for (const f of [[0, 1, 2], [0, 2, 3]]) { const v = f.map(k => ({ p: g[q[k][0]][q[k][1]], u: us[q[k][0]] })), n = cross(sub(v[1].p, v[0].p), sub(v[2].p, v[0].p)); if (Math.hypot(...n) > 1e-9) this.t.push({ v, f: n, part, i, mat }); } } }
  smooth(deg) { const lim = Math.cos(deg * Math.PI / 180), key = p => p.map(q => Math.round(q * 2e3)).join(), map = new Map(); for (const t of this.t) { t.w = norm(t.f); for (const v of t.v) { const k = key(v.p); map.has(k) ? map.get(k).push(t) : map.set(k, [t]); } }
    for (const t of this.t) for (const v of t.v) { let n = [0, 0, 0]; for (const o of map.get(key(v.p))) if (o.w[0] * t.w[0] + o.w[1] * t.w[1] + o.w[2] * t.w[2] > lim) n = n.map((q, k) => q + o.f[k]); if (v.p[0] < 1e-4) n[0] = 0; v.n = norm(n); } this.t.forEach((t, i) => t.src = i); this.base = [...this.t]; }
  /** joins neighbouring pieces of one original triangle again where the material is the same and the result stays convex */
  join() { const groups = new Map(), key = v => v.p.map(q => Math.round(q * 2e5)).join(); for (const t of this.t) { const k = t.src + '|' + t.mat; groups.has(k) ? groups.get(k).push(t) : groups.set(k, [t]); } const out = [];
    for (const g of groups.values()) { const f = g[0].f, ax = [0, 1, 2].reduce((a, b) => Math.abs(f[b]) > Math.abs(f[a]) ? b : a), [X, Y] = [(ax + 1) % 3, (ax + 2) % 3], sg = Math.sign(f[ax]), turn = (a, b, c) => { const ux = b.p[X] - a.p[X], uy = b.p[Y] - a.p[Y], wx = c.p[X] - b.p[X], wy = c.p[Y] - b.p[Y]; return sg * (ux * wy - uy * wx) / ((Math.hypot(ux, uy) * Math.hypot(wx, wy)) || 1); };
      const tidy = v => { v = v.filter((q, i) => key(q) !== key(v[(i + 1) % v.length])); return v.filter((q, i) => v.length < 4 || Math.abs(turn(v[(i + v.length - 1) % v.length], q, v[(i + 1) % v.length])) > 1e-4); }; const L = g.map(t => tidy(t.v)).filter(v => v.length > 2);
      const pair = (a, b) => { const ka = a.map(key), kb = b.map(key); for (let i = 0; i < a.length; i++) { const j = kb.indexOf(ka[(i + 1) % a.length]); if (j < 0 || kb[(j + 1) % b.length] !== ka[i]) continue; const v = []; for (let k = 1; k <= a.length; k++) v.push(a[(i + k) % a.length]); for (let k = 2; k < b.length; k++) v.push(b[(j + k) % b.length]); if (v.every((q, k) => turn(v[(k + v.length - 1) % v.length], q, v[(k + 1) % v.length]) > -1e-4)) return tidy(v); } return null; };
      for (let again = true; again;) { again = false; for (let i = 0; i < L.length && !again; i++) for (let j = i + 1; j < L.length; j++) { const v = pair(L[i], L[j]); if (v) { L[i] = v; L.splice(j, 1); again = true; break; } } }
      for (const v of L) out.push({ ...g[0], v }); } this.t = out; }
  /** gives the material to everything inside the outline (null cuts it out) */
  fill(view, outline, mat, where = () => true) { const f = VIEW[view]; for (const c of convex(outline)) { const xs = c.map(p => p[0]), ys = c.map(p => p[1]), B = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], out = [];
    for (const t of this.t) { if (!where(t)) { out.push(t); continue; } let q = t.v.map(v => ({ ...v, c: f(v) })); if (q.every(v => v.c[0] <= B[0]) || q.every(v => v.c[0] >= B[1]) || q.every(v => v.c[1] <= B[2]) || q.every(v => v.c[1] >= B[3])) { out.push(t); continue; }
      const parts = []; for (let k = 0; q && k < c.length; k++) { const [l, r] = clip(q, c[k], c[(k + 1) % c.length]); if (r) parts.push(r); q = l; } if (!q) { out.push(t); continue; } for (const r of parts) out.push({ ...t, v: r }); if (mat) out.push({ ...t, v: q, mat }); }
    this.t = out; } }
  /** a line of width w along the points */
  line(view, pts, w, mat, where) { const o = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l * w / 2, (b[0] - a[0]) / l * w / 2]; }); for (let i = 0; i + 1 < pts.length; i++) { const [a, b, p, q] = [pts[i], pts[i + 1], o[i], o[i + 1]]; this.fill(view, [[a[0] - p[0], a[1] - p[1]], [b[0] - q[0], b[1] - q[1]], [b[0] + q[0], b[1] + q[1]], [a[0] + p[0], a[1] + p[1]]], mat, where); } }
  /** outermost point of the uncut skin at a place in a view */
  at(view, a, b, where = () => true) { const f = VIEW[view]; let best = null, far = -1e9; for (const t of this.base) { if (!where(t)) continue; const [p, q, r] = t.v.map(f), d = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (Math.abs(d) < 1e-12) continue; const k = ((a - p[0]) * (r[1] - p[1]) - (b - p[1]) * (r[0] - p[0])) / d, l = ((q[0] - p[0]) * (b - p[1]) - (q[1] - p[1]) * (a - p[0])) / d; if (k < -1e-6 || l < -1e-6 || k + l > 1 + 1e-6) continue;
    const P = [0, 1, 2].map(j => t.v[0].p[j] * (1 - k - l) + t.v[1].p[j] * k + t.v[2].p[j] * l), n = norm([0, 1, 2].map(j => t.v[0].n[j] * (1 - k - l) + t.v[1].n[j] * k + t.v[2].n[j] * l)), h = view === 'side' ? P[0] : view === 'top' ? P[1] : view === 'front' ? P[2] : 0; if (h > far) { far = h; best = { p: P, n }; } } return best; }
  into(m) { this.join(); const seen = new Map(), id = (p, n, [mat, col, e]) => { n = norm(n); const k = p.map(v => Math.round(v * 1e5)).join() + '|' + n.map(v => Math.round(v * 60)).join() + '|' + mat + col + e; let i = seen.get(k); if (i === undefined) seen.set(k, i = m.vert(p, n, [p[2], p[1]], col, mat, e)); return i; };
    for (const { v, mat } of this.t) for (let k = 1; k + 1 < v.length; k++) { const q = [v[0], v[k], v[k + 1]]; if (Math.hypot(...cross(sub(q[1].p, q[0].p), sub(q[2].p, q[0].p))) < 1e-9) continue; const a = q.map(o => id(o.p, o.n, mat)), b = q.map(o => id(mir(o.p), mir(o.n), mat)); m.tri(a[0], a[1], a[2]); m.tri(b[0], b[2], b[1]); } }
}
const round = (pts, r, n = 4) => pts.flatMap((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], R = p[0] === 0 ? 0 : p[2] ?? r, da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]), ra = Math.min(R, da * .49), rb = Math.min(R, db * .49), A = [p[0] + (a[0] - p[0]) * ra / da, p[1] + (a[1] - p[1]) * ra / da], B = [p[0] + (b[0] - p[0]) * rb / db, p[1] + (b[1] - p[1]) * rb / db]; if (R < 1e-6) return [[p[0], p[1]]]; return Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return [0, 1].map(j => (1 - t) ** 2 * A[j] + 2 * t * (1 - t) * p[j] + t * t * B[j]); }); });
const Z = pts => pts.map(([z, y, ...r]) => [-z, y, ...r]); // side view outlines are written as [z, y]

export function body() {
  const m = new Mesh(), s = new Soup(), k = new Skin(), C = PLAN.map((_, i) => column(i));
  k.grid(C, ARC, 'low', BLUE);
  const TT = [0, .06, .13, .22, .33, .45, .6, .8, 1], from = PIL - 2; // bonnet
  k.grid(C.slice(from).map(c => { const e = c.at(-1); return TT.map(t => { const x = e[0] * (1 - t); return [x, t ? deck(x, e[2]) : e[1], e[2]]; }); }), C.slice(from).map(() => 50), 'deck', BLUE);
  // shoulder to roof
  const SIDE = cr([[0, 0], [.25, .25], [.44, .5], [.63, .74], [.735, .87], [.84, .955], [1, 1]], 2), FLAT = cr([[0, 0], [.24, .27], [.49, .53],
    [.73, .77], [.87, .9], [.95, .965], [1, 1]], 2);
  const up = (b, r, w) => { const y1 = roofY(...r); return SIDE.map((q, j) => { const [h, v] = mixv(q, FLAT[j], w); return [mix(b[0], r[0], h), mix(b[1], y1, v), mix(b[2], r[1], h)]; }); };
  const G = ROOF.map((r, i) => up(C[i].at(-1), r, smooth(4.2 * N, 2.4 * N, i))), foot = C[PIL].at(-1);
  const W = SCR.map(([x, z], i) => { const b = i ? [x, deck(x, z) - .004, z] : foot; return up(b, SCRT[i], smooth(0, 4, i)); });
  k.grid(G, ARC, 'cab', BLUE); k.grid(W, W.map(() => 60), 'screen', BLUE);
  const cap = c => { const e = c.at(-1); return [0, .15, .32, .5, .75, 1].map(t => { const x = e[0] * (1 - t); return [x, roofY(x, e[2]), e[2]]; }); }; k.grid(G.map(cap), G.map(() => 60), 'roof', BLUE); k.grid(W.map(cap), W.map(() => 60), 'roof', BLUE);
  k.smooth(38);
  /** place along the outline of what lies at height y and x metres from the middle; with z given, that far along the car instead */
  const along = (view, x, y, z, where) => {
    let a = 0, b = view === 'back' ? ARC[8 * N] : LEN - ARC[10 * N];
    for (let i = 0; i < 24; i++) {
      const c = (a + b) / 2, p = k.at(view, c, y, where)?.p;
      if (p && (z === undefined ? p[0] < x : view === 'back' ? p[2] < z : p[2] > z)) a = c;
      else b = c;
    }
    return a;
  };
  const wrap = (view, pts, where) => pts.map(([x, y, z]) => [along(view, x, y, z, where), y]);
  const low = t => t.part === 'low', cab = t => t.part === 'cab', cabSide = t => cab(t) && t.i > 3 * N, side = t => low(t) && t.i > 3 * N && t.i < 14 * N, rear = t => t.part !== 'roof' && t.i < 8 * N, nose = t => low(t) && t.i > 10 * N, deckT = t => t.part === 'deck';

  // plastic along the sills and under the bumpers
  k.fill('side', Z([[1.2, .1], [1.2, .335], [-1.2, .335], [-1.2, .1]].map(([z, y]) => [z, y > .3 ? .272 : y])), CLAD, side);
  const F = pts => wrap('nose', pts, nose), tail = t => low(t) && t.i < 8 * N, B = pts => wrap('back', pts, tail);
  k.fill('nose', [[0, .1], ...F([[.96, .32, 1.85]]).map(([a]) => [a, .1]), ...F([[.96, .335, 1.85], [.84, .316], [.62, .306]]), [0, .313]], CLAD, nose);
  const SKIRT = B([[.775, .39], [.782, .46], [.77, .505], [.746, .54], [.70, .562], [.64, .571]]);
  k.fill('back', [[0, .1], ...B([[.755, .36]]).map(([a]) => [a, .1]), ...B([[.755, .36]]), ...SKIRT, [0, .575]], CLAD, tail);

  // side windows: glass with a chrome line under it, dark door posts
  const bottom = [[.70, 1.086], [.3, 1.102], [-.3, 1.134], [-.85, 1.168], [-1.2, 1.206], [-1.5, 1.262], [-1.675, 1.303]], top = [[-1.717, 1.334],
    [-1.692, 1.38], [-1.615, 1.456], [-1.51, 1.52], [-1.25, 1.546], [-.8, 1.558], [-.4, 1.553], [-.14, 1.528], [.05, 1.455], [.3, 1.337], [.54,
    1.205]];
  const DLO = [...cr(bottom, 2), ...cr(top, 2)]; k.fill('side', Z(DLO), MAT.glass, cabSide);
  for (const [a, b, w] of [[[-.285, 1.08], [-.36, 1.58], .11], [[-1.205, 1.14], [-1.04, 1.58], .08], [[.49, 1.06], [.40, 1.30],
    .03]]) { const post = [[a[0] - w / 2, a[1]], [a[0] + w / 2, a[1]], [b[0] + w / 2, b[1]], [b[0] - w / 2, b[1]]];
    k.fill('side', Z(post), GAP, t => cabSide(t) && t.mat === MAT.glass); }
  k.line('side', Z([...cr(bottom, 2), ...cr(top, 2), [.70, 1.086]]), .015, MAT.chrome, cabSide);
  // windscreen and rear window
  k.fill('front', [[0, 1.0], [.86, 1.0], [.815, 1.10], [.60, 1.53], [.3, 1.558], [0, 1.566]], GAP, t => t.part === 'screen');
  k.fill('front', [[0, 1.178], [.5, 1.17], [.735, 1.15], [.577, 1.505], [.3, 1.533], [0, 1.54]], MAT.glass, t => t.part === 'screen');
  const above = t => t.i < 8 * N && (cab(t) || low(t)), S = pts => wrap('back', pts, above);
  k.fill('back', [[0, 1.172], ...S([[.30, 1.168], [.365, 1.152], [.652, 1.149], [.632, 1.265], [.603, 1.378], [.58, 1.47]]),
    [.55, 1.56], [0, 1.56]], GAP, above);
  k.fill('back', [[0, 1.19], ...S([[.31, 1.186], [.375, 1.17], [.625, 1.168], [.605, 1.265], [.578, 1.37], [.552, 1.455]]), [0, 1.53]], MAT.glass, above);

  // tail lamps: up the pillar beside the window, round the corner, and a step inwards under the window
  const at = (...p) => S(p);
  k.fill('back', at([.348, .991], [.434, .934], [.862, .928, -1.95], [.842, 1.02, -1.98], [.80, 1.12, -2.018],
    [.72, 1.21, -2.02], [.65, 1.355, -1.915], [.6, 1.48, -1.79],
    [.582, 1.476], [.605, 1.378], [.634, 1.265], [.654, 1.148], [.692, 1.114], [.693, 1.03], [.661, .995]), GAP, rear);
  k.fill('back', at([.376, .984], [.440, .942], [.650, .940], [.650, .986]), MAT.tail, rear);
  k.fill('back', at([.665, .940], [.850, .937, -1.966], [.831, 1.02, -1.994], [.79, 1.12, -2.03], [.71, 1.21, -2.032], [.64, 1.355, -1.927], [.6, 1.44, -1.83],
    [.594, 1.44], [.612, 1.378], [.641, 1.265], [.662, 1.151], [.70, 1.117], [.701, 1.027], [.669, .990]), MAT.tail, rear);
  k.fill('back', at([.690, .955], [.808, .955], [.800, 1.035], [.717, 1.035], [.712, 1.018], [.690, .995]), MAT.brake, rear);
  k.fill('back', at([.722, 1.10], [.772, 1.10], [.735, 1.16], [.700, 1.20], [.672, 1.265], [.640, 1.35],
    [.630, 1.35], [.652, 1.265], [.675, 1.16]), MAT.brake, rear);
  k.fill('back', at([.742, 1.060], [.815, 1.060], [.81, 1.078], [.742, 1.078]), MAT.amber, rear);
  k.fill('back', at([.702, 1.060], [.738, 1.060], [.738, 1.078], [.702, 1.078]), MAT.reverse, rear);
  // tailgate, the hollow its plate stands in, reflectors
  k.line('back', [[0, .701], ...at([.572, .703], [.622, .735], [.646, .785], [.654, .85], [.657, .934])], .007, GAP, low);
  {
    const outer = [[0, 1.01], [.27, 1.008], [.33, .988], [.436, .932], [.405, .865], [.365, .83], [0, .825]];
    const inner = [[0, .992], [.262, .99], [.305, .972], [.352, .93], [.34, .905], [.32, .885], [0, .88]];
    const fine = l => l.slice(1).flatMap((p, i) => Array.from({ length: 4 }, (_, j) => mixv(l[i], p, j / 4))).concat([l.at(-1)]);
    const O = fine(outer), I = fine(inner);
    const skin = ([x, y], d) => [-x, y, k.at('back', along('back', x, y, undefined, tail), y, tail).p[2] + d];
    const a = O.map(p => skin(p, 0)), b = I.map(p => skin(p, .024)), c = I.map(([x]) => skin([x, .93], .024)), M = a.map(p => mir(p)), n = O.length;
    k.fill('back', O.map(([x, y]) => [along('back', x * .994, y, undefined, tail), .918 + (y - .918) * .985]), null, tail);
    for (let i = 0; i + 1 < n; i++) {
      s.both(b[i], b[i + 1], a[i + 1], a[i], BLUE);
      s.both(c[i], c[i + 1], b[i + 1], b[i], BLUE);
    }
  }
  k.fill('back', at([.488, .634], [.785, .622], [.765, .642], [.735, .653], [.452, .661]), MAT.tail, low);
  for (const g of [-1, 1]) { const c = [g * .588, .398, -2.352], q = (a, r, z) => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2] + z];
    for (let i = 0; i < 14; i++) { const a = -i / 7 * Math.PI, b = -(i + 1) / 7 * Math.PI;
    s.quad(q(b, .046, 0), q(a, .046, 0), q(a, .046, .2), q(b, .046, .2), MAT.chrome);
    s.quad(q(b, .037, 0), q(a, .037, 0), q(a, .046, 0), q(b, .046, 0), MAT.chrome); s.tri(q(0, 0, .012), q(a, .038, .001), q(b, .038, .001), GAP); } }

  // headlamps with the sideways T
  k.fill('nose', F([[.488, .795], [.546, .797], [.613, .751], [.823, .764], [.868, .786], [.881, .834, 1.835], [.873, .900, 1.80], [.822, .916, 1.88],
    [.694, .896], [.595, .871], [.546, .838], [.488, .833]]), GAP, nose);
  k.fill('nose', F([[.572, .850], [.813, .878], [.815, .907], [.694, .888], [.603, .863]]), [MAT.lens[0], [.16, .17, .18], [0, 0]], nose);
  for (const [a, b] of [[.635, .708], [.718, .79]]) k.fill('nose', F([[a, .766], [b, .770], [b, .815], [a, .808]]), MAT.head, nose);
  k.fill('nose', F([[.67, .872], [.79, .888], [.79, .895], [.67, .879]]), MAT.amber, nose);
  k.fill('nose', F([[.488, .804], [.65, .817], [.83, .836], [.83, .870], [.65, .843], [.488, .828]]), MAT.drl, nose);
  k.fill('nose', F([[.83, .772], [.862, .790], [.868, .834, 1.868], [.86, .901, 1.845], [.83, .909, 1.88], [.835, .84, 1.905]]), MAT.drl, nose);
  k.line('nose', F([[.548, .802], [.616, .757], [.80, .764]]), .005, MAT.chrome, nose);
  // front bumper: wide low intake behind the plate, corner pockets, painted lip with slim fog lamps
  k.fill('nose', [[0, .379], ...F([[.41, .379], [.492, .391], [.361, .504]]), [0, .504]], GAP, nose);
  for (const y of [.42, .46]) k.line('nose', [[0, y], ...F([[.485 - (y - .391) * 1.16, y]])], .012, CLAD, nose);
  k.fill('nose', round(F([[.548, .523], [.645, .452], [.827, .461], [.815, .575], [.785, .595], [.592, .558]]), .012), GAP, nose);
  k.fill('nose', round(F([[.615, .503], [.668, .462], [.812, .469], [.802, .538]]), .008), [CLAD[0], [.05, .052, .055], [0, 0]], nose);
  k.line('nose', F([[.48, .390], [.60, .394], [.84, .411]]), .012, GAP, nose);
  k.fill('nose', F([[.632, .354], [.670, .322], [.762, .327], [.806, .366]]), GAP, nose);
  k.fill('nose', F([[.653, .349], [.676, .328], [.756, .332], [.788, .359]]), MAT.head, nose);
  // gaps of doors, bonnet and wings
  const gap = (v, p, w) => k.line(v, p, .0065, GAP, w);
  gap('side', Z(cr([[.80, .272], [.845, .55], [.845, .9], [.775, 1.06]], 3)), side);
    gap('side', Z([[-.28, .272], [-.285, .8], [-.29, 1.13]]), t => side(t) || cab(t));
    gap('side', Z(cr([[-1.265, .82], [-1.265, 1.0], [-1.25, 1.1], [-1.215, 1.20]], 3)), t => side(t) || cabSide(t));
  gap('top', [[.80, .74], [.822, 1.1], [.822, 1.4], [.80, 1.68], [.78, 1.87]], deckT);

  // wheel arches
  for (const z of [AX, -AX]) k.fill('side', Z([...Array.from({ length: 17 }, (_, i) => [z + Math.cos(i / 16 * Math.PI) * (ARCH + .02), WR + Math.sin(i / 16 * Math.PI) * (ARCH + .02)]), [z - ARCH - .02, .1], [z + ARCH + .02, .1]]), null, side);
  const cos = a => Math.sin(a) < 0 ? Math.sign(Math.cos(a)) : Math.cos(a); // the edges of an arch run straight down below the axle
  const sx = (z, y) => k.at('side', -z, Math.max(y, base(z) + .004), side).p[0];
  for (const w of [AX, -AX]) { const n = 22, low = (a, r) => Math.sin(a) < 0 ? ARCH : r, a0 = Math.asin((.245 - WR) / ARCH),
    a1 = Math.PI - (w > 0 ? a0 : Math.asin((.35 - WR) / ARCH)), P = [[LIP, -.03], [LIP - .012, .009], [LIP - .05, .0125], [ARCH + .012, .0115],
    [ARCH + .002, .008], [ARCH, -.02], [ARCH + .004, -.06]], ring = i => { const a = mix(a0, a1, i / n);
    return P.map(([r, o]) => { const floor = w < 0 && a > 2 ? .35 : .245, y = Math.max(floor, WR + Math.sin(a) * low(a, r)), z = w + cos(a) * r,
    x = sx(w + cos(a) * Math.max(r, ARCH + .015), Math.max(.2, WR + Math.sin(a) * low(a, Math.max(r, ARCH + .015))));
    return [Math.min(x + o, .951), y, z]; }); };
    const R = Array.from({ length: n + 1 }, (_, i) => ring(i)); for (let i = 0; i < n; i++) for (let j = 0; j + 1 < P.length; j++) s.both(R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j], j > 3 ? GAP : (R[i][j][1] + R[i + 1][j][1]) / 2 < .275 ? CLAD : BLUE);
    for (let i = 0; i < n; i++) { const q = (j, x) => { const a = mix(a0, a1, j / n); return [x, Math.max(.2, WR + Math.sin(a) * (ARCH + .004)), w + cos(a) * (ARCH + .004)]; }, x0 = R[i].at(-1)[0], x1 = R[i + 1].at(-1)[0]; s.both(q(i, x0), q(i, .5), q(i + 1, .5), q(i + 1, x1), GAP); s.both([.5, .2, w], q(i + 1, .5), q(i, .5), [.5, .2, w], GAP); } }
  // the last one is inside, behind the seam in the middle
  box(m, [-.51, .235, -1.9], [1.02, .257, 3.9], GAP); for (const g of [-1, 1]) box(m, [g > 0 ? .5 : -.9, .2, -1.015], [.4, .106, 2.03], GAP);
    box(m, [-.02, .45, -.9], [.04, 1.05, .9], GAP);

  // grille: cut out, chrome frame, dark upright bars bending inwards, the bright diagonal
  const BARS = [MAT.chrome[0], [.075, .078, .082], [0, 0]];
  const GR = round([[-.456, .857, .06], [0, .866, .5], [.456, .857, .06], [.460, .79, .1], [.450, .685, .05], [.29, .614, .12], [.0001, .602, .5],
    [-.29, .614, .12], [-.450, .685, .05], [-.460, .79, .1]].reverse(), .03, 4);
  k.fill('front', GR, null, nose); const fz = (x, y) => k.at('front', Math.abs(x), y, t => nose(t) || deckT(t)).p[2], gc = [0, .734];
  { const P = [[1.03, -.004], [1.026, .010], [1.005, .014], [.975, .010], [.962, -.004], [.955, -.11]], pt = (p, [f, o]) => { const x = gc[0] + (p[0] - gc[0]) * (1 + (f - 1) * .65), y = gc[1] + (p[1] - gc[1]) * (1 + (f - 1) * 2.2); return [x, y, fz(x, y) + o]; }; const F = GR.flatMap((a, i) => { const b = GR[(i + 1) % GR.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .1); return Array.from({ length: n }, (_, k) => mixv(a, b, k / n)); }); // the long edges follow the curved nose
    for (let i = 0; i < F.length; i++) { const a = F[i], b = F[(i + 1) % F.length]; for (let j = 0; j + 1 < P.length; j++) s.quad(pt(a, P[j]), pt(b, P[j]), pt(b, P[j + 1]), pt(a, P[j + 1]), j === P.length - 2 ? GAP : MAT.chrome); }
    const span = x => { let lo = 1, hi = 0; for (let i = 0; i < GR.length; i++) { const a = GR[i], b = GR[(i + 1) % GR.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { const y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); lo = Math.min(lo, y); hi = Math.max(hi, y); } } return [lo, hi]; };
    const deep = (x, y) => 2.262 - .025 * (1 - (x / .47) ** 2) * Math.sin(Math.PI * sat((y - .59) / .29)) - .16 * x * x - .05 * (y - .6), U = 14, V = 4;
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
      const q = (a, b) => {
        const x = -.462 + .924 * a / U;
        const side = sat((Math.abs(x) - .27) / .19);
        const y = mix(.595, .668, side) - .012 + (.29 - .065 * side) * b / V;
        return [x, y, deep(x, y) - .022];
      };
      s.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), GAP);
    }
    for (let i = -12; i <= 12; i++) { const x = i * .0355, [y0, y1] = span(x), V = 3, w = .0065; for (let j = 0; j < V;
      j++) { const q = (dx, f, o) => { const y = mix(y0 - .004, y1 + .004, f / V); return [x + dx, y, deep(x, y) + o]; };
      s.quad(q(-w, j, .004), q(w, j, .004), q(w, j + 1, .004), q(-w, j + 1, .004), BARS);
      s.quad(q(w, j, .004), q(w, j, -.022), q(w, j + 1, -.022), q(w, j + 1, .004), MAT.grey);
      s.quad(q(-w, j, -.022), q(-w, j, .004), q(-w, j + 1, .004), q(-w, j + 1, -.022), MAT.grey); } } }

  // the slanted band, broken by the ring of the emblem with its black middle
  const RING = [0, .738], SIZE = .163, seat = 2.282;
  {
    const A = [-.238, .624], B = [.262, .852], n = 8, w = .009, gapAt = SHOWN ? .072 / Math.hypot(B[0] - A[0], B[1] - A[1]) : 0, half = -A[0] / (B[0] - A[0]);
    for (const [from, to] of [[0, half - gapAt], [half + gapAt, 1]]) {
      const q = (i, d, o) => {
        const t = mix(from, to, i / n);
        const x = mix(A[0], B[0], t) - d * .415;
        return [x, mix(A[1], B[1], t) + d * .91, 2.262 - .16 * x * x + .012 + o];
      };
      for (let i = 0; i < n; i++) {
        s.quad(q(i, -w, 0), q(i + 1, -w, 0), q(i + 1, 0, .008), q(i, 0, .008), MAT.chrome);
        s.quad(q(i, 0, .008), q(i + 1, 0, .008), q(i + 1, w, 0), q(i, w, 0), MAT.chrome);
      }
    }
  }
  if (SHOWN) {
    const U = 28, r = SIZE * .46, q = (i, d, o) => [Math.cos(i / U * 2 * Math.PI) * d, RING[1] + Math.sin(i / U * 2 * Math.PI) * d, seat + o];
    for (let i = 0; i < U; i++) {
      s.tri([RING[0], RING[1], seat], q(i, r, 0), q(i + 1, r, 0), GAP);
      s.quad(q(i, r, -.03), q(i + 1, r, -.03), q(i + 1, r, 0), q(i, r, 0), MAT.chrome);
    }
  }
  emblem(m, flat([...RING, seat + .001], [0, 0, 1]), 'volvo', SIZE);
  // VOLVO spread over the tailgate, XC60 under its left lamp; both follow the curved skin
  for (const [x0, y0, text, tall, o] of [[0, 1.070, 'VOLVO', .031, { wide: .53, bold: .2 }], [-.545, .882, 'XC60', .030, { wide: .155, bold: .15 }]]) {
    const on = (u, v, h) => {
      const x = x0 + u, y = y0 + v;
      return [-x, y, k.at('back', along('back', Math.abs(x), y, undefined, tail), y, tail).p[2] - .001 - h];
    };
    letters(m, on, text, tall, o);
  }

  // handles, mirrors
  const bar = (z0, z1, y, h, d, mat) => { const n = 5, S = [[-h, -.003], [-h * .7, d * .8], [0, d], [h * .7, d * .8], [h, -.003]], q = (i, j) => { const z = mix(z0, z1, i / n), [dy, o] = S[j]; return [sx(z, y + dy) + (i === 0 || i === n ? Math.min(o, .002) : o), y + dy, z]; }; for (let i = 0; i < n; i++) for (let j = 0; j + 1 < S.length; j++) s.both(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), mat); for (const j of [1, 3]) { s.both(q(0, j + 1), q(0, j), q(0, j - 1), q(0, j === 1 ? 4 : 2), mat); s.both(q(n, j - 1), q(n, j), q(n, j + 1), q(n, j === 1 ? 4 : 2), mat); } };
  for (const [z, y] of [[-.21, 1.02], [-1.17, 1.065]]) { bar(z, z + .23, y, .017, .03, BLUE); bar(z + .03, z + .19, y - .025, .006, .004, GAP); }
  { const c = [.956, 1.192, .455], z = [.1, .078, .085], U = 16, V = 8, pw = (v, q) => Math.sign(v) * Math.abs(v) ** q, pt = (i,
    j) => { const a = i / U * 2 * Math.PI, b = (j / V - .5) * Math.PI, cb = pw(Math.cos(b), .5), X = z[0] * cb * pw(Math.cos(a), .5);
    return [c[0] + X, c[1] + z[1] * pw(Math.sin(b), .5) * (1 + .15 * X / z[0]), c[2] - X * .18 + Math.max(-.03, z[2] * cb * pw(Math.sin(a), .75))]; };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) s.both(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), j < 3 ? CLAD : BLUE); const g = (a, b) => [c[0] + a * .082, c[1] + b * .054, c[2] - a * .082 * .18 - .032]; s.both(g(1, -1), g(-1, -1), g(-1, 1), g(1, 1), [MAT.chrome[0], [.3, .32, .35], [0, 0]]);
    for (const g of [-1, 1]) { const x = g > 0 ? .835 : -.935; box(m, [x, 1.075, .43], [.1, .05, .06], CLAD); } }
  // roof rails, spoiler with the high brake lamp, aerial
  { const n = 14, S = [[-.018, -.022], [-.013, .023], [.004, .026], [.017, .016], [.022, -.022]], q = (i, j) => { const t = i / n, z = mix(-1.62,
    -.03, t), x = curve([[-1.62, .53], [-.8, .565], [-.03, .56]])(z), [dx, o] = S[j], e = smooth(0, .09, t) * smooth(1, .91, t);
    return [x + dx, roofY(x + dx, z) - .003 + (o + .018) * e, z]; }; for (let i = 0; i < n; i++) for (let j = 0; j + 1 < S.length;
    j++) s.both(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), MAT.alloy); }
  { const n = 8, X = i => .565 * i / n, S = i => { const x = X(i), z1 = -1.985 + .06 * (i / n) ** 2, y = roofY(x, -1.8);
    return [[x, y + .001, -1.77], [x, y - .006, -1.9], [x, y - .022, z1], [x, y - .037, z1 - .003], [x, y - .05, z1 + .02], [x * .99, y - .075,
    -1.9]]; }; for (let i = 0; i < n; i++) { const a = S(i), b = S(i + 1); for (let j = 0; j + 1 < a.length;
    j++) s.both(a[j], b[j], b[j + 1], a[j + 1], j === 2 && i < 4 ? MAT.brake : j > 2 ? GAP : BLUE); } const e = S(n); for (let j = 1;
    j + 1 < e.length; j++) s.both(e[0], e[j + 1], e[j], e[0], BLUE); }
  { const F = [[-1.42, .0], [-1.62, .0], [-1.61, .062], [-1.58, .066]], y = roofY(0, -1.52) - .008, q = ([z, h], x) => [x, y + h, z], w = [.028,
    .024, .004, .004]; for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]]) if (a !== 0) { if (a === 3) s.quad(q(F[0], .003), q(F[3], w[3]),
    q(F[3], -w[3]), q(F[0], -.003), BLUE); else s.quad(q(F[b], w[b]), q(F[a], w[a]), q(F[a], -w[a]), q(F[b], -w[b]), BLUE);
    } s.both(q(F[0], .003), q(F[1], w[1]), q(F[2], w[2]), q(F[3], w[3]), BLUE); }
  k.into(m); s.into(m, 42);
  // wipers, plates
  { const w = new Soup(); for (const [x0, x1] of [[.62, .04], [-.02, -.6]]) { const P = Array.from({ length: 8 }, (_, i) => { const t = i / 7, e = i % 7 ? 1 : .2, x = mix(x0, x1, t), y = 1.186 + .03 * Math.sin(t * 2.4), g = (dy, o) => { const q = k.at('front', Math.abs(x), y + dy, t => t.part === 'screen'); return [x, q.p[1] + o * q.n[1], q.p[2] + o * q.n[2]]; }; return [g(-.007, -.003), g(0, .016 * e), g(.007, -.003)]; }); for (let i = 0; i < 7; i++) for (const j of [0, 1]) w.quad(P[i + 1][j], P[i][j], P[i][j + 1], P[i + 1][j + 1], GAP); w.tri(P[0][2], P[0][1], P[0][0], GAP); w.tri(...P[7], GAP); } w.into(m); }
  const PY = .926, PZ = k.at('back', .02, .93, low).p[2] + .024;
  box(m, [-.274, .460, 2.24], [.548, .132, SPEC.front + .001 - 2.24], GAP);
  box(m, [-.268, PY - .062, PZ - .008], [.536, .124, .03], GAP);
  plate(m, 'xc60', [0, .526, SPEC.front + .006], 1);
  plate(m, 'xc60', [0, PY, PZ - .013], -1);
  return m;
}

export function wheel() { // 18 inch rim with five double spokes on a 235/60 tyre
  const t = new Mesh(), K = MAT.tyre, A = MAT.alloy, L = (p, n, [mat, col, e]) => t.lathe([0, 0, 0], p, n, col, mat, e), R = WR;
  L([[.215, -.105], [.29, -.118], [.335, -.112], [.357, -.1], [R, -.078], [R, -.036], [R - .007, -.032], [R - .007, -.024], [R, -.02], [R, .02], [R - .007, .024], [R - .007, .032], [R, .036], [R, .078], [.357, .1], [.335, .112], [.29, .118], [.266, .113], [.256, .1]], 48, K);
  L([[.256, .1], [.253, .108], [.243, .106], [.236, .085]], 48, A); L([[.236, .085], [.226, .03], [.224, -.06]], 48, [MAT.black[0], [.05, .052, .055], [0, 0]]); L([[.226, -.03], [0, -.03]], 24, GAP); L([[.16, .008], [.075, .008]], 32, CLAD); L([[.16, -.01], [.16, .008]], 32, MAT.grey);
  L([[.072, .02], [.068, .062], [.056, .071], [.034, .073], [.031, .078], [0, .079]], 24, A);
  for (let g = 0; g < 5; g++) for (const h of [-1, 1]) { const b = g / 5 * 6.2832 + Math.PI / 2, d = [Math.cos(b), Math.sin(b)], n = [-d[1], d[0]], S = [[.04, .018, .017, .064], [.1, .023, .0165, .073], [.16, .030, .018, .083], [.21, .037, .021, .092], [.244, .042, .026, .099]], p = (j, q, dy) => { const [r, o, w, y] = S[j]; const s = h * o + q * w; return [d[0] * r + n[0] * s, y + dy, d[1] * r + n[1] * s]; }, Q = (a, b, c, e, mat) => t.quad(a, b, c, e, null, mat[1], mat[0], mat[2]);
    for (let j = 0; j + 1 < S.length; j++) { Q(p(j, .75, 0), p(j + 1, .75, 0), p(j + 1, -.75, 0), p(j, -.75, 0), A); Q(p(j, 1, -.012), p(j + 1, 1, -.012), p(j + 1, .75, 0), p(j, .75, 0), A); Q(p(j, -.75, 0), p(j + 1, -.75, 0), p(j + 1, -1, -.012), p(j, -1, -.012), A); Q(p(j, 1, -.05), p(j + 1, 1, -.05), p(j + 1, 1, -.012), p(j, 1, -.012), MAT.grey); Q(p(j, -1, -.012), p(j + 1, -1, -.012), p(j + 1, -1, -.05), p(j, -1, -.05), MAT.grey); } }
  for (let g = 0; g < 5; g++) { const a = (g + .5) / 5 * 6.2832 + Math.PI / 2; t.lathe([Math.cos(a) * .05, 0, Math.sin(a) * .05], [[.008, .06], [.008, .074], [0, .074]], 6, GAP[1], GAP[0], GAP[2]); }
  return wheelFrom(t);
}

// ---- front doors ----
// upper edge of the door: just outside the chrome line round the side windows, from the door post to the mirror corner
const RIM = cr([[-1.25, 1.546], [-.8, 1.558], [-.4, 1.553], [-.14, 1.528], [.05, 1.455], [.3, 1.337], [.54, 1.205], [.70, 1.086]], 2).map((p, i, l) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - (b[1] - a[1]) / d * .012, p[1] + (b[0] - a[0]) / d * .012]; }).filter(p => p[0] > -.34);
const rubber = f => f[0][11] === GAP[0], SEAT = [.42, .62, .21], SOFT = [MAT.black[0], [.05, .05, .054], [0, 0]], FLOOR = .38;
const foot = x => curve([...SCR].reverse())(Math.min(Math.abs(x), .84)), bonnet = v => v[11] === BLUE[0] && v[4] > .9 && v[1] < 1.25 && v[2] > .5; // where the windscreen stands on the bonnet, which runs on a little way underneath
export const DOORS = {
  outline: [...cr([[.80, .272], [.845, .55], [.845, .9], [.775, 1.06]], 3), ...RIM.reverse(), [-.358, 1.565], [-.29, 1.13], [-.285, .8], [-.28, .272]],
  window: [[.63, 1.112], [.54, 1.186], [.3, 1.318], [.05, 1.436], [-.14, 1.509], [-.3, 1.532], [-.226, 1.142], [.3, 1.114]],
  // the second is the foot of the mirror
  mirror: { z: [.32, .6], y: [1.1, 1.29], x: .852 }, also: f => rubber(f) &&
    f.every(v => Math.abs(v[0]) > .834 && Math.abs(v[0]) < .936 && v[1] > 1.074 && v[1] < 1.126 && v[2] > .429 && v[2] < .491),
  min: (y, z) => y < .32 ? .905 : y < 1.06 ? .84 : (z > .5 ? .8 : .835) - .5 * (y - 1.06), hinge: [.9, .8], paint: BLUE,
  cabin: { floor: FLOOR, roof: 1.6, dash: .66, back: -.98, half: .8, top: .55, belt: 1.1, front: 1.0, seat: SEAT, wheel: [SEAT[0], 1.02, .53],
    line: f => f.every(v => Math.abs(v[3]) < 1e-4) || f.every(v => v[1] < 1 && v[2] < -.4) || f.every(bonnet) ? false /* the door frame itself, the back doors (they get a flat panel), the bonnet */ : rubber(f) ? f.every(v => v[1] > 1) && !f.every(v => v[1] > 1.17 && v[1] < 1.24 && v[2] > .77 && Math.abs(v[0]) < .64) /* wipers */ || f.every(v => Math.abs(v[0]) > .86 && v[2] > -1) : !(f[0][11] === MAT.alloy[0] && f.some(v => v[1] > 1.57)) },
  more({ open, left, right, skinX, quad }) {
    for (const m of [open, left, right]) for (let k = 0; k < m.i.length; k += 6) { const n = m.i[k], q = [0, 14, 28, 42].map(j => n * 14 + j); if (m.i[k + 1] !== n + 1 || m.i[k + 2] !== n + 2 || m.i[k + 3] !== n || m.i[k + 5] !== n + 3) { k -= 3; continue; } const X = q.map(o => Math.abs(m.v[o])), far = Math.max(...X); if (m.v[q[0] + 11] === BLUE[0] && q.every(o => Math.abs(m.v[o + 3]) < 1e-9 && m.v[o + 1] < 1.135 && m.v[o + 2] > -.4 && m.v[o + 2] < .9) && q.some(o => m.v[o + 1] > .273) && far - Math.min(...X) > .05) q.forEach((o, j) => { if (X[j] > far - .045) m.v[o] -= Math.sign(m.v[o]) * .004; }); } // door edge and frame a little inwards: straight between their corners, they would stand out where the side is hollow
    DOORS.outline.forEach((p, i, l) => { const q = l[(i + 1) % l.length]; if (Math.max(p[1], q[1]) > 1.14 || Math.abs(p[1] - q[1]) < .01 || p[0] < .7 && p[0] > -.2) return; const n = Math.ceil(Math.abs(p[1] - q[1]) / .022), P = Array.from({ length: n + 1 }, (_, k) => { const [z, y] = mixv(p, q, k / n); return [skinX(z, y), y, z]; }), in_ = v => [v[0] - .02, v[1], v[2]]; for (let k = 0; k < n; k++) { const [a, b] = [P[k], P[k + 1]]; quad(left, right, [b, in_(b), in_(a), a], BLUE); quad(open, open, [in_(a), in_(b), b, a], BLUE); } }); // and a narrow strip that follows it closely
    const b = (o, s, q) => open.box(o, s, q[1], q[0], q[2]); for (const g of [-1, 1]) b([g > 0 ? .74 : -.84, .3, -.98], [.1, FLOOR - .295, 1.94], CLAD); // step from the sill up to the floor
    const top = Array.from({ length: 17 }, (_, i) => { const x = (i / 8 - 1) * .83, z = foot(x), Y = deck(Math.abs(x), z); return [[x, SEAT[1] + .358, .67], [x, Y + .006, Math.max(.675, z - .1)], [x, Y + .004, z - .02]]; }); for (let i = 0; i < 16; i++) for (const j of [0, 1]) { const q = [top[i][j], top[i][j + 1], top[i + 1][j + 1], top[i + 1][j]]; open.quad(...q, null, CLAD[1], CLAD[0], CLAD[2]); if (i < 2 || i > 13) open.quad(...[q[0], q[3], q[2], q[1]].map(([x, y, z]) => [x, y - .002, z]), null, CLAD[1], CLAD[0], CLAD[2]); } // top of the dashboard, up to the foot of the windscreen
    for (let k = 0, end = open.i.length; k < end; k += 3) { const t = open.i.slice(k, k + 3), f = t.map(i => open.v.slice(i * 14, i * 14 + 14)); if (f.every(v => v[11] === GAP[0] && v[4] < -.2 && Math.abs(v[0]) > .56 && v[1] > 1.03 && v[2] > -.42 && v[2] < .85) && f.some(v => RIM.some(p => Math.hypot(p[0] - v[2], p[1] - v[1]) < (v[2] > .55 ? .12 : .07)))) { const n = open.n; for (const v of f) open.vert([0, 1, 2].map(j => v[j] - v[j + 3] * .002), [-v[3], -v[4], -v[5]], [v[2], v[1]], CLAD[1], CLAD[0], CLAD[2]); open.tri(n, n + 2, n + 1); } } // the lining hangs a little below the frame: its outer side
    const [wx, wy, wz] = DOORS.cabin.wheel; b([wx - .065, wy - .05, wz - .03], [.13, .1, .045], CLAD); quad(open, open, [[.8, FLOOR, -.288], [.8, 1.04, -.288], [.8, 1.04, -.98], [.8, FLOOR, -.98]], CLAD);
    quad(open, open, [[.8, 1.04, -.291], [.875, 1.04, -.291], [.875, 1.04, -.98], [.8, 1.04, -.98]], CLAD); quad(open, open, [[.8, FLOOR, -.291], [.845, FLOOR, -.291], [.845, 1.04, -.291], [.8, 1.04, -.291]], CLAD); // hub of the wheel, back doors inside
    b([-.7, FLOOR, -.97], [1.4, .24, .5], SOFT); b([-.7, FLOOR + .24, -.97], [1.4, .62, .14], SOFT); }, // back seat
};
/** the finished body without what is hidden inside it and would stand in the cabin: the upright board in the middle; the hidden end of the bonnet; the block underneath is made lower */
function hollow(m) { const o = new Mesh(); o.v = [...m.v]; const near = (a, b) => Math.abs(a - b) < 1e-6; for (let k = 0; k < o.v.length;
  k += 14) if (near(Math.abs(o.v[k]), .51) && near(o.v[k + 1], .492) && (near(o.v[k + 2], -1.9) || near(o.v[k + 2], 2))) o.v[k + 1] = FLOOR - .02;
  for (let k = 0; k < m.i.length; k += 3) { const t = m.i.slice(k, k + 3); if (!t.every(i => { const v = m.v.slice(i * 14, i * 14 + 14); return bonnet(v) && Math.abs(v[0]) < .85 && v[2] < foot(v[0]) - .01; }) && !t.every(i => near(Math.abs(m.v[i * 14]), .02) && (near(m.v[i * 14 + 1], .45) || near(m.v[i * 14 + 1], 1.5)) && (near(m.v[i * 14 + 2], -.9) || near(m.v[i * 14 + 2], 0)))) o.i.push(...t); } return o; }
export const doors = () => clearCabin(openDoors(hollow(body()), DOORS), DOORS.cabin, { from: -.9, shelf: 1.09, end: -2.15 });
