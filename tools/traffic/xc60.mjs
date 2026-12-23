// XC60, second generation (2017 on). The skin is one half of the car, lofted from a plan outline (sill to shoulder) and a second loop (shoulder to roof),
// then cut and coloured by outlines drawn on it: windows, lamps, gaps and arches are parts of the same surface, so nothing can flicker or float.
import { Mesh, Soup, MAT, box, cr, cross, curve, hex, mir, mix, mixv, norm, plate, sat, smooth, sub, wheelFrom } from './kit.mjs';
export const SPEC = { id: 'xc60', name: 'XC60', length: 4.688, width: 1.902, height: 1.658, front: 2.3025, rear: 2.3855, axle: 1.4325, track: 1.63, wheelR: .37, mass: 1900 };
const AX = SPEC.axle, WR = SPEC.wheelR, BLUE = MAT.paint(hex('#1c3a5e')), CLAD = [MAT.black[0], [.03, .031, .033], [0, 0]], GAP = MAT.dark, N = 5, ARCH = .408, LIP = .458;

// ---- lines ----
// outermost outline from above, rear centre to front centre; the roof loop has a point for each of the first ten, up to the foot of the windscreen pillar
const PLAN = cr([[0, -2.3855], [.4, -2.37], [.66, -2.315], [.81, -2.2], [.893, -1.98], [.925, -1.55], [.938, -.9], [.94, -.2], [.942, .35], [.944, .72], [.944, 1.1], [.938, 1.5], [.920, 1.80], [.864, 2.02], [.73, 2.17], [.48, 2.257], [.24, 2.292], [0, 2.3025]], N);
const ROOF = cr([[0, -1.9], [.33, -1.89], [.5, -1.86], [.57, -1.79], [.605, -1.64], [.63, -1.33], [.648, -.85], [.65, -.4], [.638, -.14], [.61, -.01]], N), PIL = 9 * N;
const SCR = cr([[.84, .72], [.7, .855], [.4, .95], [0, .985]], 4), SCRT = cr([[.61, -.01], [.5, .045], [.28, .085], [0, .095]], 4);
const PN = PLAN.map((_, i) => { const a = PLAN[Math.max(0, i - 1)], b = PLAN[Math.min(PLAN.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d); return i === 0 ? [0, -1] : i === PLAN.length - 1 ? [0, 1] : [d[1] / l, -d[0] / l]; });
const ARC = [0]; for (let i = 1; i < PLAN.length; i++) ARC.push(ARC[i - 1] + Math.hypot(PLAN[i][0] - PLAN[i - 1][0], PLAN[i][1] - PLAN[i - 1][1])); const LEN = ARC.at(-1);
const EDGE = curve([[-2.3, 1.09], [-1.9, 1.115], [-1.3, 1.115], [-.6, 1.095], [.2, 1.076], [.8, 1.06], [1.3, 1.038], [1.7, 1.014], [2, .988], [2.2, .965]]), MID = curve([[-2.3, 1.095], [0, 1.135], [.9, 1.135], [1.3, 1.118], [1.7, 1.088], [2, 1.044], [2.12, 1.012], [2.2, .975]]);
const deck = (x, z) => mix(EDGE(z), MID(z), 1 - sat(x / .86) ** 2.8) + .012 * smooth(.7, 1.1, z) * smooth(2.15, 1.7, z) * smooth(.36, .5, x) * smooth(.86, .6, x); // shoulder and bonnet, with the two raised flanks of the bonnet
const roofY = (x, z) => curve([[-1.9, 1.562], [-1.5, 1.604], [-.9, 1.633], [-.4, 1.640], [-.05, 1.622], [.1, 1.598]])(z) - .045 * sat(x / .65) ** 2.3;
const FRONT = curve([[.2, .13], [.26, .07], [.33, .03], [.42, .006], [.5, 0], [.6, 0], [.72, .01], [.84, .02], [.93, .034], [.965, .056], [.985, .095]]), REAR = curve([[.2, .14], [.27, .07], [.36, .025], [.46, .004], [.56, 0], [.68, .001], [.705, .006], [.722, .03], [.74, .046], [.86, .05], [.96, .06], [1.04, .074], [1.09, .092]]);
const near = z => Math.max(Math.exp(-(((z - AX) / .5) ** 4)), Math.exp(-(((z + AX) / .5) ** 4)));
function flank(y, z, yb) { // how far the side lies inside the outline: rounded shoulder, a soft hollow under it, scooped lower doors, sill
  const d = yb - y, door = 1 - near(z), fold = .60 + .05 * sat((.9 - z) / 1.9);
  return (d < .13 ? .078 * ((.13 - d) / .13) ** 1.9 : 0) + .012 * Math.exp(-(((d - .27) / .09) ** 2)) * (.4 + .6 * door) + door * .05 * smooth(fold + .008, fold - .05, y) * smooth(.34, .47, y) + .045 * sat((.27 - y) / .07) ** 1.6 + .004;
}
const LOW = [.2, .222, .25, .285, .32, .36, .41, .46, .505, .545, .58, .615, .65, .685, .705, .722, .74, .77, .8], HIGH = [.2, .4, .56, .68, .77, .85, .91, .96, 1];
function column(i) {
  const [x, z] = PLAN[i], n = PN[i], end = n[1] > 0 ? FRONT : REAR, wf = smooth(.12, .8, Math.abs(n[1])), topY = n[1] > 0 ? .985 : 1.095;
  const at = (y, yb) => { const k = y > .8 ? .8 + (y - .8) / (yb - .8) * (topY - .8) : y, q = mix(flank(y, z, yb), end(k), wf); return [Math.max(0, x - n[0] * q), y, z - n[1] * q]; };
  let yb = deck(x, z); for (let k = 0; k < 3; k++) { const p = at(yb, yb); yb = deck(p[0], p[2]); }
  return [...LOW, ...HIGH.map(f => .8 + (yb - .8) * f)].map(y => at(y, yb));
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
  const SIDE = cr([[0, 0], [.2, .25], [.4, .5], [.58, .74], [.68, .87], [.8, .955], [1, 1]], 2), FLAT = cr([[0, 0], [.24, .27], [.49, .53], [.73, .77], [.87, .9], [.95, .965], [1, 1]], 2);
  const up = (b, r, w) => { const y1 = roofY(...r); return SIDE.map((q, j) => { const [h, v] = mixv(q, FLAT[j], w); return [mix(b[0], r[0], h), mix(b[1], y1, v), mix(b[2], r[1], h)]; }); };
  const G = ROOF.map((r, i) => up(C[i].at(-1), r, smooth(4.2 * N, 2.4 * N, i))), foot = C[PIL].at(-1);
  const W = SCR.map(([x, z], i) => { const b = i ? [x, deck(x, z) - .004, z] : foot; return up(b, SCRT[i], smooth(0, 4, i)); });
  k.grid(G, ARC, 'cab', BLUE); k.grid(W, W.map(() => 60), 'screen', BLUE);
  const cap = c => { const e = c.at(-1); return [0, .15, .32, .5, .75, 1].map(t => { const x = e[0] * (1 - t); return [x, roofY(x, e[2]), e[2]]; }); }; k.grid(G.map(cap), G.map(() => 60), 'roof', BLUE); k.grid(W.map(cap), W.map(() => 60), 'roof', BLUE);
  k.smooth(38);
  const low = t => t.part === 'low', cab = t => t.part === 'cab', cabSide = t => cab(t) && t.i > 3 * N, side = t => low(t) && t.i > 3 * N && t.i < 14 * N, rear = t => t.part !== 'roof' && t.i < 8 * N, nose = t => low(t) && t.i > 10 * N, deckT = t => t.part === 'deck';

  // plastic along the sills and under the bumpers
  k.fill('side', Z([[1.2, .1], [1.2, .335], [-1.2, .335], [-1.2, .1]]), CLAD, side);
  k.fill('nose', [[0, .1], [1.15, .1], [1.15, .33], [.62, .30], [0, .30]], CLAD, nose); k.fill('back', [[0, .1], [1.3, .1], [1.3, .335], [1.05, .43], [0, .43]], CLAD, t => low(t) && t.i < 7 * N);

  // side windows: glass with a chrome line under it, dark door posts
  const bottom = [[.655, 1.098], [.3, 1.106], [-.3, 1.120], [-.85, 1.136], [-1.05, 1.145], [-1.17, 1.180], [-1.42, 1.290], [-1.73, 1.402]], top = [[-1.755, 1.422], [-1.5, 1.462], [-1.2, 1.502], [-.8, 1.527], [-.4, 1.53], [-.16, 1.512], [.05, 1.443], [.3, 1.33], [.52, 1.205]];
  const DLO = [...cr(bottom, 2), ...cr(top, 2)]; k.fill('side', Z(DLO), MAT.glass, cabSide);
  for (const [a, b, w] of [[[-.235, 1.08], [-.31, 1.56], .085], [[-1.17, 1.1], [-1.235, 1.53], .05], [[.49, 1.06], [.40, 1.30], .03]]) { const post = [[a[0] - w / 2, a[1]], [a[0] + w / 2, a[1]], [b[0] + w / 2, b[1]], [b[0] - w / 2, b[1]]]; k.fill('side', Z(post), GAP, t => cabSide(t) && t.mat === MAT.glass); }
  k.line('side', Z([...cr(bottom, 2)]), .017, MAT.chrome, cabSide); k.line('side', Z([...cr(top, 2), [.655, 1.098]]), .014, GAP, cabSide);
  // windscreen and rear window
  k.fill('front', [[0, 1.0], [.86, 1.0], [.80, 1.10], [.56, 1.538], [.3, 1.562], [0, 1.568]], GAP, t => t.part === 'screen'); k.fill('front', [[0, 1.152], [.5, 1.142], [.735, 1.138], [.543, 1.522], [.3, 1.545], [0, 1.55]], MAT.glass, t => t.part === 'screen');
  k.fill('back', round([[0, 1.112], [.60, 1.122, .03], [.655, 1.40, .04], [.60, 1.52, .03], [0, 1.545]], 0), GAP, cab); k.fill('back', round([[0, 1.125], [.585, 1.135, .03], [.638, 1.40, .04], [.585, 1.505, .03], [0, 1.53]], 0), MAT.glass, cab);

  // tail lamps: up the pillar beside the window, round the corner, and a step inwards under the window
  const T0 = [[.405, .945], [.70, .925], [.90, .905], [1.06, .945], [1.14, 1.015], [1.06, 1.075], [.97, 1.12], [.905, 1.25], [.875, 1.44], [.78, 1.445], [.752, 1.25], [.70, 1.085], [.655, 1.035], [.42, 1.025]];
  k.fill('back', round(T0, .02, 2), GAP, rear);
  k.fill('back', round([[.417, .956], [.70, .937], [.90, .918], [1.05, .957], [1.115, 1.014], [1.05, 1.064], [.957, 1.112], [.892, 1.25], [.864, 1.43], [.791, 1.435], [.765, 1.25], [.712, 1.078], [.665, 1.024], [.43, 1.013]], .015, 2), MAT.tail, rear);
  k.fill('back', [[.80, 1.10], [.90, 1.10], [.862, 1.25], [.845, 1.40], [.81, 1.40], [.795, 1.25]], MAT.brake, rear); k.fill('back', [[.73, .955], [.90, .938], [.93, 1.0], [.78, 1.005]], MAT.amber, rear); k.fill('back', [[.46, .968], [.66, .958], [.66, .985], [.46, .985]], MAT.reverse, rear);
  // tailgate, bumper
  k.line('back', [[0, .715], [.62, .715], [.71, .75], [.725, .925]], .007, GAP, low);
  k.fill('back', round([[0, .755], [.31, .755], [.345, .90], [0, .90]], .015), GAP, low); k.fill('back', [[0, .905], [.345, .905], [.345, .918], [0, .918]], MAT.chrome, low);
  k.fill('back', [[.68, .51], [.90, .52], [.90, .536], [.68, .526]], MAT.tail, low); k.line('back', [[.0, .43], [1.05, .43]], .008, GAP, low);
  k.fill('back', round([[.42, .315], [.66, .325], [.68, .385], [.42, .375]], .015), MAT.chrome, low); k.fill('back', round([[.432, .325], [.65, .334], [.668, .376], [.432, .366]], .012), GAP, low);

  // headlamps with the sideways T
  const lift = p => p.map(([a, b, ...c]) => [a, b + .022, ...c]), H = lift([[.445, .795], [.70, .775], [.90, .80], [1.12, .865], [1.10, .905], [.92, .918], [.445, .91]]);
  k.fill('nose', round(H, .012, 2), GAP, nose); k.fill('nose', round(lift([[.455, .806], [.70, .787], [.895, .812], [1.095, .872], [1.08, .895], [.915, .907], [.455, .90]]), .01, 2), [MAT.lens[0], [.06, .064, .07], [0, 0]], nose);
  k.fill('nose', round(lift([[.795, .82], [.885, .832], [.885, .888], [.795, .888]]), .01, 2), MAT.head, nose);
  k.fill('nose', lift([[.905, .834], [1.04, .87], [1.03, .888], [.905, .893]]), MAT.amber, nose);
  k.fill('nose', lift([[.445, .843], [.735, .843], [.735, .862], [.445, .862]]), MAT.drl, nose); k.fill('nose', lift([[.735, .797], [.76, .80], [.76, .897], [.735, .897]]), MAT.drl, nose);
  // front bumper: low intake, corner intakes with their blades
  k.fill('nose', round([[0, .315], [.50, .315], [.57, .405], [0, .405]], .02), GAP, nose); k.fill('nose', round([[.66, .345], [.90, .36], [.93, .60], [.86, .60], [.80, .43], [.66, .415]], .02), GAP, nose);
  k.line('nose', [[.60, .435], [.80, .445], [.875, .62]], .014, MAT.chrome, nose); k.fill('nose', [[0, .245], [.42, .245], [.47, .285], [0, .285]], MAT.alloy, nose);
  k.fill('nose', [[.70, .368], [.83, .374], [.835, .392], [.70, .387]], MAT.head, nose);
  // gaps of doors, bonnet and wings
  const gap = (v, p, w) => k.line(v, p, .0065, GAP, w);
  gap('side', Z(cr([[.775, .335], [.80, .6], [.785, .9], [.72, 1.06]], 3)), side); gap('side', Z([[-.215, .335], [-.215, .8], [-.235, 1.10]]), t => side(t) || cab(t)); gap('side', Z(cr([[-.93, .335], [-.965, .55], [-1.075, .73], [-1.17, .88], [-1.195, 1.03], [-1.18, 1.17]], 3)), t => side(t) || cabSide(t));
  gap('top', [[.79, .74], [.785, 1.3], [.765, 1.75], [.735, 1.93], [.70, 2.2]], deckT); gap('nose', [[0, .957], [.66, .955], [.755, .966], [.785, .985], [.79, 1.03]], nose);

  // wheel arches
  for (const z of [AX, -AX]) k.fill('side', Z(Array.from({ length: 24 }, (_, i) => [z + Math.cos(i / 24 * 6.2832) * (ARCH + .02), WR + Math.sin(i / 24 * 6.2832) * (ARCH + .02)])), null, side);
  const sx = (z, y) => k.at('side', -z, y, side).p[0];
  for (const w of [AX, -AX]) { const n = 22, a0 = Math.asin((.205 - WR) / LIP), a1 = Math.PI - a0, P = [[LIP, -.003], [LIP - .001, .008], [LIP - .008, .0115], [ARCH + .012, .0115], [ARCH + .002, .008], [ARCH, -.02], [ARCH + .004, -.06]], ring = i => { const a = mix(a0, a1, i / n); return P.map(([r, o]) => { const y = Math.max(.203, WR + Math.sin(a) * r), z = w + Math.cos(a) * r, x = sx(w + Math.cos(a) * Math.max(r, ARCH + .015), Math.max(.203, WR + Math.sin(a) * Math.max(r, ARCH + .015))); return [Math.min(x + o, .951), y, z]; }); };
    const R = Array.from({ length: n + 1 }, (_, i) => ring(i)); for (let i = 0; i < n; i++) for (let j = 0; j + 1 < P.length; j++) s.both(R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j], CLAD);
    for (let i = 0; i < n; i++) { const q = (j, x) => { const a = mix(a0, a1, j / n); return [x, Math.max(.203, WR + Math.sin(a) * (ARCH + .004)), w + Math.cos(a) * (ARCH + .004)]; }, x0 = R[i].at(-1)[0], x1 = R[i + 1].at(-1)[0]; s.both(q(i, x0), q(i, .5), q(i + 1, .5), q(i + 1, x1), GAP); s.both([.5, .203, w], q(i + 1, .5), q(i, .5), [.5, .203, w], GAP); } }
  box(m, [-.51, .212, -2.08], [1.02, .28, 4.08], GAP); for (const g of [-1, 1]) box(m, [g > 0 ? .5 : -.9, .206, -.96], [.4, .1, 1.92], GAP);

  // grille: cut out, chrome frame, upright bars bending inwards
  const GR = round([[-.38, .932, .03], [.38, .932, .03], [.39, .82, .06], [.315, .632, .04], [-.315, .632, .04], [-.39, .82, .06]].reverse(), .03, 4);
  k.fill('front', GR, null, nose); const fz = (x, y) => k.at('front', Math.abs(x), y, t => nose(t) || deckT(t)).p[2], gc = [0, .78];
  { const P = [[1.03, -.004], [1.026, .010], [1.005, .014], [.975, .010], [.962, -.004], [.955, -.11]], pt = (p, [f, o]) => { const x = gc[0] + (p[0] - gc[0]) * (1 + (f - 1) * .8), y = gc[1] + (p[1] - gc[1]) * (1 + (f - 1) * 2.2); return [x, y, fz(x, y) + o]; }; const F = GR.flatMap((a, i) => { const b = GR[(i + 1) % GR.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .1); return Array.from({ length: n }, (_, k) => mixv(a, b, k / n)); }); // the long edges follow the curved nose
    for (let i = 0; i < F.length; i++) { const a = F[i], b = F[(i + 1) % F.length]; for (let j = 0; j + 1 < P.length; j++) s.quad(pt(a, P[j]), pt(b, P[j]), pt(b, P[j + 1]), pt(a, P[j + 1]), j === P.length - 2 ? GAP : MAT.chrome); }
    const span = x => { let lo = 1, hi = 0; for (let i = 0; i < GR.length; i++) { const a = GR[i], b = GR[(i + 1) % GR.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { const y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); lo = Math.min(lo, y); hi = Math.max(hi, y); } } return [lo, hi]; };
    const deep = (x, y) => 2.262 - .022 - .035 * (1 - (x / .39) ** 2) * Math.sin(Math.PI * sat((y - .6) / .33)) - .1 * x * x - .1 * (y - .62), U = 12, V = 5; for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const q = (a, b) => { const x = -.386 + .772 * a / U, y = .62 + .325 * b / V; return [x, y, deep(x, y) - .022]; }; s.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), GAP); }
    for (let i = -11; i <= 11; i++) { const x = i * .0345, [y0, y1] = span(x), V = 3, w = .0065; for (let j = 0; j < V; j++) { const q = (dx, f, o) => { const y = mix(y0 - .004, y1 + .004, f / V); return [x + dx, y, deep(x, y) + o]; }; s.quad(q(-w, j, .004), q(w, j, .004), q(w, j + 1, .004), q(-w, j + 1, .004), MAT.chrome); s.quad(q(w, j, .004), q(w, j, -.022), q(w, j + 1, -.022), q(w, j + 1, .004), MAT.grey); s.quad(q(-w, j, -.022), q(-w, j, .004), q(-w, j + 1, .004), q(-w, j + 1, -.022), MAT.grey); } } }

  // handles, mirrors
  const bar = (z0, z1, y, h, d, mat) => { const n = 5, S = [[-h, -.003], [-h * .7, d * .8], [0, d], [h * .7, d * .8], [h, -.003]], q = (i, j) => { const z = mix(z0, z1, i / n), [dy, o] = S[j]; return [sx(z, y + dy) + (i === 0 || i === n ? Math.min(o, .002) : o), y + dy, z]; }; for (let i = 0; i < n; i++) for (let j = 0; j + 1 < S.length; j++) s.both(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), mat); for (const j of [1, 3]) { s.both(q(0, j + 1), q(0, j), q(0, j - 1), q(0, j === 1 ? 4 : 2), mat); s.both(q(n, j - 1), q(n, j), q(n, j + 1), q(n, j === 1 ? 4 : 2), mat); } };
  for (const z of [-.18, -1.12]) { bar(z, z + .22, .925, .017, .03, BLUE); bar(z + .03, z + .19, .9, .006, .004, GAP); }
  { const c = [1.0, 1.15, .56], z = [.112, .078, .08], U = 16, V = 8, pw = (v, q) => Math.sign(v) * Math.abs(v) ** q, pt = (i, j) => { const a = i / U * 2 * Math.PI, b = (j / V - .5) * Math.PI, cb = pw(Math.cos(b), .5), X = z[0] * cb * pw(Math.cos(a), .5); return [c[0] + X, c[1] + z[1] * pw(Math.sin(b), .5) * (1 + .15 * X / z[0]), c[2] - X * .18 + Math.max(-.03, z[2] * cb * pw(Math.sin(a), .75))]; };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) s.both(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), j < 3 ? CLAD : BLUE); const g = (a, b) => [c[0] + a * .09, c[1] + b * .056, c[2] - a * .09 * .18 - .032]; s.both(g(1, -1), g(-1, -1), g(-1, 1), g(1, 1), [MAT.chrome[0], [.3, .32, .35], [0, 0]]);
    for (const g of [-1, 1]) { const x = g > 0 ? .845 : -.945; box(m, [x, 1.045, .535], [.1, .05, .06], CLAD); } }
  // roof rails, spoiler with the high brake lamp, aerial
  { const n = 14, S = [[-.018, -.022], [-.013, .023], [.004, .026], [.017, .016], [.022, -.022]], q = (i, j) => { const t = i / n, z = mix(-1.52, -.13, t), x = curve([[-1.52, .59], [-.8, .612], [-.13, .59]])(z), [dx, o] = S[j], e = smooth(0, .09, t) * smooth(1, .91, t); return [x + dx, roofY(x + dx, z) - .003 + (o + .018) * e, z]; }; for (let i = 0; i < n; i++) for (let j = 0; j + 1 < S.length; j++) s.both(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), MAT.alloy); }
  { const n = 8, X = i => .565 * i / n, S = i => { const x = X(i), z1 = -2.035 + .06 * (i / n) ** 2, y = roofY(x, -1.8); return [[x, y + .001, -1.77], [x, y - .006, -1.9], [x, y - .022, z1], [x, y - .037, z1 - .003], [x, y - .05, z1 + .02], [x * .99, y - .075, -1.9]]; }; for (let i = 0; i < n; i++) { const a = S(i), b = S(i + 1); for (let j = 0; j + 1 < a.length; j++) s.both(a[j], b[j], b[j + 1], a[j + 1], j === 2 && i < 3 ? MAT.brake : j > 2 ? GAP : BLUE); } const e = S(n); for (let j = 1; j + 1 < e.length; j++) s.both(e[0], e[j + 1], e[j], e[0], BLUE); }
  { const F = [[-1.42, .0], [-1.62, .0], [-1.60, .04], [-1.565, .045]], y = roofY(0, -1.52) - .008, q = ([z, h], x) => [x, y + h, z], w = [.028, .024, .004, .004]; for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]]) if (a !== 0) { if (a === 3) s.quad(q(F[0], .003), q(F[3], w[3]), q(F[3], -w[3]), q(F[0], -.003), BLUE); else s.quad(q(F[b], w[b]), q(F[a], w[a]), q(F[a], -w[a]), q(F[b], -w[b]), BLUE); } s.both(q(F[0], .003), q(F[1], w[1]), q(F[2], w[2]), q(F[3], w[3]), BLUE); }
  k.into(m); s.into(m, 42);
  // wipers, plates
  { const w = new Soup(); for (const [x0, x1] of [[.62, .04], [-.02, -.6]]) { const P = Array.from({ length: 8 }, (_, i) => { const t = i / 7, e = i % 7 ? 1 : .2, x = mix(x0, x1, t), y = 1.152 + .03 * Math.sin(t * 2.4), g = (dy, o) => { const q = k.at('front', Math.abs(x), y + dy, t => t.part === 'screen'); return [x, q.p[1] + o * q.n[1], q.p[2] + o * q.n[2]]; }; return [g(-.007, -.003), g(0, .016 * e), g(.007, -.003)]; }); for (let i = 0; i < 7; i++) for (const j of [0, 1]) w.quad(P[i + 1][j], P[i][j], P[i][j + 1], P[i + 1][j + 1], GAP); w.tri(P[0][2], P[0][1], P[0][0], GAP); w.tri(...P[7], GAP); } w.into(m); }
  box(m, [-.27, .438, 2.24], [.54, .124, SPEC.front + .001 - 2.24], GAP); box(m, [-.27, .764, k.at('back', .02, .826, low).p[2] - .007], [.54, .124, .05], GAP); // plate holders
  plate(m, 'xc60', [0, .50, SPEC.front + .006], 1); plate(m, 'xc60', [0, .826, k.at('back', .02, .826, low).p[2] - .012], -1);
  return m;
}

export function wheel() { // 18 inch rim with five double spokes on a 235/60 tyre
  const t = new Mesh(), K = MAT.tyre, A = MAT.alloy, L = (p, n, [mat, col, e]) => t.lathe([0, 0, 0], p, n, col, mat, e), R = WR;
  L([[.215, -.105], [.29, -.118], [.335, -.112], [.357, -.1], [R, -.078], [R, -.036], [R - .007, -.032], [R - .007, -.024], [R, -.02], [R, .02], [R - .007, .024], [R - .007, .032], [R, .036], [R, .078], [.357, .1], [.335, .112], [.29, .118], [.255, .113], [.241, .1]], 48, K);
  L([[.241, .1], [.238, .107], [.229, .105], [.222, .085], [.214, .03], [.212, -.06]], 48, A); L([[.214, -.03], [0, -.03]], 24, GAP); L([[.16, .008], [.075, .008]], 32, MAT.grey); L([[.16, -.01], [.16, .008]], 32, MAT.grey);
  L([[.072, .02], [.068, .062], [.056, .071], [.034, .073], [.031, .078], [0, .079]], 24, A);
  for (let g = 0; g < 5; g++) for (const h of [-1, 1]) { const b = g / 5 * 6.2832 + Math.PI / 2, d = [Math.cos(b), Math.sin(b)], n = [-d[1], d[0]], S = [[.045, .014, .013, .062], [.1, .0185, .0115, .07], [.16, .0235, .0112, .079], [.205, .028, .0125, .088], [.229, .032, .016, .097]], p = (j, q, dy) => { const [r, o, w, y] = S[j]; const s = h * o + q * w; return [d[0] * r + n[0] * s, y + dy, d[1] * r + n[1] * s]; }, Q = (a, b, c, e, mat) => t.quad(a, b, c, e, null, mat[1], mat[0], mat[2]);
    for (let j = 0; j + 1 < S.length; j++) { Q(p(j, .75, 0), p(j + 1, .75, 0), p(j + 1, -.75, 0), p(j, -.75, 0), A); Q(p(j, 1, -.012), p(j + 1, 1, -.012), p(j + 1, .75, 0), p(j, .75, 0), A); Q(p(j, -.75, 0), p(j + 1, -.75, 0), p(j + 1, -1, -.012), p(j, -1, -.012), A); Q(p(j, 1, -.05), p(j + 1, 1, -.05), p(j + 1, 1, -.012), p(j, 1, -.012), MAT.grey); Q(p(j, -1, -.012), p(j + 1, -1, -.012), p(j + 1, -1, -.05), p(j, -1, -.05), MAT.grey); } }
  for (let g = 0; g < 5; g++) { const a = (g + .5) / 5 * 6.2832 + Math.PI / 2; t.lathe([Math.cos(a) * .05, 0, Math.sin(a) * .05], [[.008, .06], [.008, .074], [0, .074]], 6, GAP[1], GAP[0], GAP[2]); }
  return wheelFrom(t);
}
