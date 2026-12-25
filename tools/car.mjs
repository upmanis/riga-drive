// The player's car: a BMW E36 saloon (4.43 x 1.70 x 1.39 m, wheelbase 2.70 m) with the bumpers of 1990 to 1996. Length along z, front = +z, origin midway
// between the axles.
// Built from longitudinal feature lines, like a clay model. Lamps, grille and panel gaps are drawn in src/scene/car.wgsl (material 13).
// The roundels are trademarks of BMW, shown only because the real car carries them; `BRANDS=0` leaves them off.
import { Mesh, M, add, cross, mul, norm, sub } from './geom.mjs';
import { cutFace, openDoors } from './traffic/doors.mjs'; import { clearCabin } from './traffic/clear.mjs';
import { S, drawn } from './drawn.mjs';
import { emblem } from './traffic/badges.mjs';
const cr = (p, n) => { const out = []; for (let i = 0; i + 1 < p.length; i++) for (let k = 0, q = typeof n === 'function' ? n(i) : n; k < q; k++) { const t = k / q, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; out.push(b.map((_, j) => b[j] + .5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j]))))); } out.push([...p.at(-1)]); return out; };
const curve = t => { const n = t.length, d = t.slice(1).map((q, i) => (q[1] - t[i][1]) / (q[0] - t[i][0])), m = t.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : (d[i - 1] + d[i]) / 2); // smooth line through [z, value] points
  return z => { if (z <= t[0][0]) return t[0][1]; if (z >= t[n - 1][0]) return t[n - 1][1]; let i = 0; while (z > t[i + 1][0]) i++; const h = t[i + 1][0] - t[i][0], k = (z - t[i][0]) / h, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * t[i][1] + (k3 - 2 * k2 + k) * h * m[i] + (3 * k2 - 2 * k3) * t[i + 1][1] + (k3 - k2) * h * m[i + 1]; }; };
class Soup { // triangles whose normals are smoothed afterwards, except across sharp folds
  constructor() { this.t = []; } quad(a, b, c, d, mat, col = [1, 1, 1], e = [0, 0, 0, 0]) { this.tri(a, b, c, mat, col, e); this.tri(a, c, d, mat, col, e); }
  tri(a, b, c, mat, col, e) { const n = cross(sub(b, a), sub(c, a)); if (Math.hypot(...n) > 1e-9) this.t.push({ p: [a, b, c], n, mat, col, e }); }
  face(q, d, mat, col, e, mir) { const n = cross(sub(q[1], q[0]), sub(q[2], q[0])), n2 = cross(sub(q[2], q[0]), sub(q[3], q[0])), f = add(n, n2); if (f[0] * d[0] + f[1] * d[1] + f[2] * d[2] < 0) q = [...q].reverse(); this.quad(...q, mat, col, e); if (mir) this.quad(...q.map(mir).reverse(), mat, col, e); } // four corners, turned to look towards d
  into(m, deg = 34) { const key = p => p.map(v => Math.round(v * 2e3)).join(), map = new Map(), lim = Math.cos(deg * Math.PI / 180); for (const t of this.t) { t.u = norm(t.n); for (const p of t.p) { const k = key(p); let l = map.get(k); if (!l) map.set(k, l = []); l.push(t); } } const seen = new Map();
    for (const t of this.t) { const ix = t.p.map(p => { let n = [0, 0, 0]; for (const o of map.get(key(p))) if (o.u[0] * t.u[0] + o.u[1] * t.u[1] + o.u[2] * t.u[2] > lim) n = add(n, o.n); n = norm(n); const k = key(p) + '|' + n.map(v => Math.round(v * 60)).join() + '|' + t.mat + t.col + t.e; let i = seen.get(k); if (i === undefined) seen.set(k, i = m.vert(p, n, [p[2], p[1]], t.col, t.mat, t.e)); return i; }); m.tri(...ix); } }
}
const N = 9, NN = i => i < 2 ? 2 * N : N; // steps per control span; twice as many across the tail, for the recess of the number plate
export const AXLE = 1.35, WHEEL_R = .316;
const sat = v => Math.max(0, Math.min(1, v)), mixv = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// outermost outline seen from above, bumpers included
const PLAN = cr([
  [0, -2.343], [.42, -2.332], [.64, -2.288], [.738, -2.185], [.782, -1.95], [.832, -1.4], [.845, -.6], [.846, .3],
  [.843, 1.0], [.828, 1.45], [.795, 1.75], [.73, 1.89], [.55, 1.995], [.28, 2.06], [0, 2.09],
], NN);
const PN = PLAN.map((_, i) => { const a = PLAN[Math.max(0, i - 1)], b = PLAN[Math.min(PLAN.length - 1, i + 1)]; const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1; return i === 0 ? [0, -1] : i === PLAN.length - 1 ? [0, 1] : [d[1] / l, -d[0] / l]; });
// height of the shoulder (edge of bonnet, windows and boot) and of the centre line
const BELT = curve([
  [-2.343, .968], [-2.2, .978], [-1.8, .985], [-1.4, .96], [-1.0, .938], [0, .915], [.7, .895], [1.2, .855], [1.6, .802], [1.87, .742], [2.09, .7],
]);
const CTR = curve([
  [-2.343, .988], [-2.25, .996], [-1.85, 1.05], [-1.5, 1.045], [-.5, 1.0], [.8, .965], [1.2, .925], [1.6, .866], [1.85, .802], [2.02, .737], [2.09, .705],
]);
const rib = (x, z) => sat((z - .7) / .4) * (t => t * t * (3 - 2 * t))(sat((1.98 - z) / .6)) * .01 * Math.exp(-(((x - (.335 + .15 * sat((2.05 - z) / 1.2))) / .062) ** 2)); // the two folds running from the grille to the windscreen
const deck = (x, z) => BELT(z) + (CTR(z) - BELT(z)) * (1 - sat(x / .8) ** 2.6) + rib(x, z); // bonnet and boot as one smooth surface
const bump = z => z > 0 ? sat((z - 1.6) / .06) : sat((-1.6 - z) / .06), bumpTop = z => z > 0 ? .54 : .622;
// the tail above the bumper: outline at lamp height and along the edge of the boot; between them the wings rise from the lamps and roll over softly to the boot lid
const TLO = cr([[0, -2.302], [.42, -2.29], [.65, -2.238], [.728, -2.15], [.768, -1.93], [.82, -1.4], [.84, -.6], ...Array(8).fill([.84, 0])], NN),
  TUP = cr([[0, -2.262], [.36, -2.254], [.59, -2.222], [.655, -2.15], [.71, -1.92], [.785, -1.4], [.79, -.6], ...Array(8).fill([.79, 0])], NN);
const LOW = [ // rear bumper [height, inset]: valance, body, slim rubbing strip, painted ledge
  [.295, .15], [.31, .125], [.345, .08], [.4, .038], [.447, .012], [.536, .001],
  [.5395, -.009], [.6025, -.009], [.606, .001], [.611, .003], [.617, .011], [.6215, .026],
];
const MIDY = [.632, .648, .662, .672, .682, .69, .698, .735, .775, .815, .834, .841, .849, .862], TOPF = [.1, .22, .34, .46, .58, .69, .79, .88, .95, 1];
const smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
function tail(i) {
  // the boot leans forward, so that it mirrors the sky and not only the road
  const [x, z] = PLAN[i], n = PN[i], e = Math.abs(n[1]), lo = TLO[i], up = TUP[i], yb = deck(...up) - .022 * smooth(.42, .69, up[0]), y0 = .866,
    lean = y => .07 * (y - .622) * e;
  // the valance is cut out for the exhaust
  const cut = .04 * smooth(.73, .6, x) * smooth(-2.1, -2.25, z), tuck = .3 + .7 * smooth(-1.75, -2.05, z);
  const L = LOW.map(([y, i]) => {
    const q = i > 0 ? i * tuck : i, a = Math.min(q, .038), b = q - a; // beyond a the inset shrinks the outline, so that the tight corner does not fold
    return [Math.max(0, x - n[0] * a) * (1 - b / .75), y + cut * sat((.4 - y) / .105), z - n[1] * a + b * sat((-1.75 - z) / .5)];
  });
  L.push([lo[0], .626, lo[1]]);
  const dent = (x, y) => .017 * smooth(.29, .262, x) * smooth(.66, .704, y) * smooth(.849, .839, y); // sunken panel for the number plate
  const slim = .026 * smooth(-1.6, -2.1, lo[1]), wx = y => lo[0] * (1 - slim * sat((y - .632) / .234)); // a little narrower towards the top of the lamps
  for (const y of MIDY) L.push([wx(y), y, lo[1] - .004 * Math.sin(Math.PI * sat((y - .622) / .24)) * e + lean(y) + dent(lo[0], y)]);
  const bend = 1.4 + .7 * smooth(-1.6, -2.1, lo[1]); for (const f of TOPF) L.push([wx(y0) + (up[0] - wx(y0)) * f ** bend, y0 + (yb - y0) * f, lo[1] + lean(y0) + (up[1] - lo[1] - lean(y0)) * f + .007 * sat((f - .86) / .14) ** 2 * e]);
  return L;
}
// the nose above the bumper: outline at the foot of the lamps and along the front edge of the bonnet; the grille panel bulges forward between the lamps
const FLO = cr([...Array(8).fill([.84, 0]), [.838, 1.0], [.822, 1.45], [.79, 1.7], [.715, 1.83], [.54, 1.92], [.28, 1.985], [0, 2.005]], NN),
  FUP = cr([...Array(8).fill([.79, 0]), [.79, 1.0], [.79, 1.45], [.752, 1.675], [.682, 1.8], [.525, 1.888], [.28, 1.957], [0, 1.977]], NN);
// front bumper: valance, body, rubbing strip
const FLOWY = [.235, .25, .275, .31, .36, .418, .47, .498, .526], FLOWIN = [.075, .05, .035, .022, .012, .004, -.004, -.008, -.005];
const FMIDY = [.549, .555, .562, .57, .578, .588, .601, .618, .638, .658, .676, .69, .7, .708];
function nose(i) {
  const [x, z] = PLAN[i], n = PN[i], lo = FLO[i], up = FUP[i], yb = deck(...up), L = FLOWY.map((y, k) => [Math.max(0, x - n[0] * FLOWIN[k] * .4), y,
    z - n[1] * FLOWIN[k]]);
  for (const [y, q] of [[.532, 0], [.537, .005], [.54, .014]]) L.push([Math.max(0, x - n[0] * q), y, z - n[1] * q]);
  const at = y => {
    const t = sat((y - .544) / (yb - .544)), s = .3 * t + .7 * t ** 3.5, px = lo[0] + (up[0] - lo[0]) * s;
    return [px, y, lo[1] + (up[1] - lo[1]) * s + .024 * smooth(.375, .3, px) * (1 - .5 * t ** 4)];
  };
  L.push(at(.544)); for (const y of FMIDY) L.push(at(y)); for (const f of TOPF) L.push(at(.708 + (yb - .708) * f));
  return L;
}
function shell() { // rings[column][level]: sill, bumper, ledge, flank with its shoulder crease
  return PLAN.map(([x, z], i) => {
    const n = PN[i], yb = deck(x, z), w = bump(z), e = Math.abs(n[1]), yt = bumpTop(z), y0 = .212 + w * (z > 0 ? .023 : .07);
    const low = y => .055 * sat((.3 - y) / .1) ** 1.5 + .01 * sat((.5 - y) / .25), up = y => { const d = yb - y; return d < .135 ? .05 * ((.135 - d) / .135) ** 1.35 + .004 : .006 * sat((d - .135) / .15) ** 2 * 0; };
    const back = (.008 + .034 * e) * w, rake = y => e * w * (z > 0 ? .3 : .13) * Math.max(0, y - yt), at = (y, q) => [Math.max(0, x - n[0] * q), y, z - n[1] * q], L = [];
    for (const f of [0, .05, .12, .22, .36, .5, .64, .78, .88]) { const y = y0 + (yt - y0) * f; L.push(at(y, low(y) + w * (.03 * e * (1 - f) ** 2))); }
    L.push(at(yt - .012, w * .001), at(yt - .003, w * .005), at(yt, w * .014 * (.4 + e)), at(yt + .001, back)); const y1 = yt + .001;
    for (const f of [.04, .08, .12, .18, .25, .31, .38, .44, .5, .55, .6, .64, .68, .715, .75, .78, .81, .84, .87, .895, .92, .945, .97, 1]) { const y = y1 + (yb - y1) * f; L.push(at(y, back + up(y) * (1 - .5 * e * w) + rake(y))); }
    const qf = smooth(1.45, 1.74, z); if (qf > 0) return nose(i).map((p, j) => mixv(L[j], p, qf));
    const q = 1 - smooth(-1.78, -1.5, z); return q > 0 ? tail(i).map((p, j) => mixv(L[j], p, q)) : L;
  });
}
export function carBody() {
  const m = new Mesh(), s = new Soup(), C = shell(), P = [1, 0, 0, 0], W = [1, 1, 1], K = [.02, .021, .023], mir = p => [-p[0], p[1], p[2]];
  const both = (a, b, c, d, mat, col, e) => { s.quad(a, b, c, d, mat, col, e); s.quad(mir(b), mir(a), mir(d), mir(c), mat, col, e); };
  for (let i = 0; i + 1 < C.length; i++) for (let j = 0; j + 1 < C[i].length; j++) both(C[i][j], C[i][j + 1], C[i + 1][j + 1], C[i + 1][j], M.PAINT, W, P); // flanks and bumpers
  const T = 32, top = (i, k) => { const e = C[i].at(-1), t = k / T, x = e[0] * (1 - t); return [x, deck(x, e[2]) + (e[1] - deck(e[0], e[2])) * (1 - sat(t * 6)) ** 2, e[2]]; };
  for (let i = 0; i + 1 < C.length; i++) for (let k = 0; k < T; k++) both(top(i, k), top(i, k + 1), top(i + 1, k + 1), top(i + 1, k), M.PAINT, W, P); // bonnet and boot
  // greenhouse: matching control spans on the waist loop and the roof loop; columns slide along the loops so that pillars can lean
  const Q = 24;
  const base = cr([[0, -1.87], [.42, -1.815], [.62, -1.7], [.725, -1.42], [.755, -1.0], [.768, -.45], [.768, .1], [.756, .42], [.715, .64], [.44, .79],
    [0, .85]], Q);
  const roof = cr([[0, -1.25], [.34, -1.225], [.5, -1.155], [.555, -.95], [.57, -.68], [.578, -.36], [.575, -.12], [.565, .0], [.54, .06], [.3, .145],
    [0, .175]], Q);
  const on = (l, u) => { const k = Math.max(0, Math.min(l.length - 1.001, u * Q)), i = Math.floor(k); return mixv(l[i], l[i + 1], k - i); };
  const ry = (x, z) => 1.352 - .03 * sat((z + .15) / .36) ** 2 - .05 * sat((-z - .6) / .65) ** 2 + .041 * (1 - sat(x / .58) ** 2.2);
  const deckAt = b => deck(b[0], b[1]) - .008;
  const spot = (u, t) => { // the place on the greenhouse, t from waist to roof
    const b = on(base, u), r = on(roof, u), yb = deckAt(b), g = Math.sin(Math.PI * t), mid = b[0] < .66 ? 1 : 0;
    return [
      b[0] + (r[0] - b[0]) * t + g * .024 * Math.min(1, b[0] / .5),
      yb + (ry(r[0], r[1]) - yb) * (t + .05 * t * (1 - t)),
      b[1] + (r[1] - b[1]) * t + g * (b[1] > 0 ? .012 : .022) * mid * Math.sign(b[1]),
    ];
  };
  // borders of the side windows as they are seen from the side, [height, z], turned into places along the loops
  const seen = l => {
    const f = curve(l);
    return t => {
      let a = 2.4, b = 7.8;
      for (let k = 0; k < 24; k++) {
        const u = (a + b) / 2, p = spot(u, t);
        if (p[2] < f(p[1])) a = u;
        else b = u;
      }
      return a;
    };
  };
  // forward kink at its foot
  const tail = seen([[.93, -1.225], [.97, -1.28], [1.02, -1.312], [1.06, -1.317], [1.1, -1.288], [1.2, -1.165], [1.29, -1.062], [1.36, -1.08]]);
  const bar = seen([[.93, -.977], [1.33, -1.03]]), post0 = seen([[.93, -.447], [1.33, -.508]]), post1 = seen([[.93, -.302], [1.33, -.372]]);
  const lead = seen([[.9, .56], [1.03, .42], [1.115, .32], [1.2, .213], [1.26, .125], [1.33, -.02]]);
  const edges = [
    [0, () => 0], [10, t => 1.95 + .2 * t], [13, t => 2.09 + .2 * t], [20, tail], [21, t => tail(t) + .05], [25, bar], [26, t => bar(t) + .06], [32, post0],
      [34, post1],
    [46, lead], [47, t => lead(t) + .06], [50, () => 7.9], [51, () => 7.97], [62, () => 10],
  ];
  const rows = [0, .035, .08, .16, .25, .35, .45, .55, .65, .75, .84, .885, .915, .96, 1], cols = 62, H = rows.length - 1;
  const col = (i, t) => { let k = 0; while (edges[k + 1][0] < i) k++; const [a, f] = edges[k], [b, g] = edges[k + 1]; return f(t) + (g(t) - f(t)) * (i - a) / (b - a); };
  const G = Array.from({ length: cols + 1 }, (_, i) => rows.map(t => spot(col(i, t), t)));
  for (let i = 0; i < cols; i++) for (let k = 0; k < H; k++) { const t = rows[k], side = i >= 20 && i < 47, screen = i < 10 || i >= 51; let mat = M.CARGLASS, c = W, e = [0, 0, 0, 0]; const paint = () => { mat = M.PAINT; e = P; }, trim = () => { mat = M.RUBBER; c = K; };
    if (side) { if (t >= .915) paint(); else if (t < .035 || t >= .885 || i === 20 || i === 25 || i === 46 || i >= 32 && i < 34) trim(); } else if (screen) { if (t >= .96) paint(); else if (t < .035 || t >= .915 || i === 9 || i === 51) { trim(); if (i < 10) c = [.005, .005, .006]; } } else if (i === 50 || i === 10) trim(); else paint();
    both(G[i][k], G[i][k + 1], G[i + 1][k + 1], G[i + 1][k], mat, c, e); }
  const R = 10, rf = (i, k) => { const e = G[i][H], x = e[0] * (1 - k / R); return [x, ry(x, e[2]), e[2]]; }; for (let i = 0; i < cols; i++) for (let k = 0; k < R; k++) both(rf(i, k), rf(i, k + 1), rf(i + 1, k + 1), rf(i + 1, k), M.PAINT, W, P);
  // x of the flank at a given place, for everything fixed to it
  const cx = (c, y) => { for (let j = 0; j + 1 < c.length; j++) if (y <= c[j + 1][1]) return mixv(c[j], c[j + 1], sat((y - c[j][1]) / ((c[j + 1][1] - c[j][1]) || 1))); return c.at(-1); };
  const flank = C.filter((_, i) => PLAN[i][0] > .7), sx = (z, y) => { for (let i = 0; i + 1 < flank.length; i++) { const a = cx(flank[i], y), b = cx(flank[i + 1], y); if (z <= b[2]) return a[0] + (b[0] - a[0]) * sat((z - a[2]) / (b[2] - a[2])); } return cx(flank.at(-1), y)[0]; };
  // strip that follows the flank: rounded section, z0..z1, centre height y, half height h, thickness d
  const strip = (z0, z1, mid, h, d, mat, c, e) => {
    const n = Math.ceil((z1 - z0) / .06), S = [[-h, -.004], [-h * .8, d * .75], [-h * .3, d], [h * .3, d], [h * .8, d * .75], [h, -.004]], at = (k, j) => {
      const z = z0 + (z1 - z0) * k / n, [dy, o] = S[j], y = typeof mid === 'function' ? mid(z) : mid, q = k === 0 || k === n ? Math.min(o, d * .3) : o;
      return [sx(z, y + dy) + q, y + dy, z];
    };
    for (let k = 0; k < n; k++) for (let j = 0; j + 1 < S.length; j++) both(at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j), mat, c, e);
  };
  const line = z => .53 - z * .017, dark = [0, 0, 0, 0]; // rubbing strips on both doors and the wing; they rise a little to the rear
  for (const [a, b] of [[-.955, -.375], [-.365, .69], [.7, .955]]) strip(a, b, line, .021, .013, M.RUBBER, K, dark);
  strip(.83, .9, line, .012, .017, M.SIGN, [.62, .17, .012], dark); // side indicator
  for (const [z, y] of [[-.18, .824], [-1.085, .853]]) { // door handles
    strip(z - .095, z + .095, y, .021, .02, M.RUBBER, K, dark);
    strip(z - .06, z + .068, y, .01, .023, M.RUBBER, [.008, .008, .009], dark);
  }
  // mirrors: soft boxes with the glass facing back
  { const c0 = [.905, .955, .43], sz = [.098, .062, .062], U = 20, V = 12, pw = (v, q) => Math.sign(v) * Math.abs(v) ** q, pt = (i, j) => { const a = i / U * 2 * Math.PI, b = (j / V - .5) * Math.PI, cb = pw(Math.cos(b), .45); return [c0[0] + sz[0] * cb * pw(Math.cos(a), .45), c0[1] + sz[1] * pw(Math.sin(b), .45), c0[2] + Math.max(-.032, sz[2] * cb * pw(Math.sin(a), .75))]; };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) both(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), M.PAINT, W, P); const g = (a, b) => [c0[0] + a * .083, c0[1] + b * .049, c0[2] - .0335]; both(g(1, -1), g(-1, -1), g(-1, 1), g(1, 1), M.CHROME, [.55, .57, .6], [0, 0, 0, 0]); }
  s.into(m, 42);
  for (const g of [-1, 1]) {
    m.box([g > 0 ? .735 : -.835, .918, .405], [.1, .03, .055], K, M.RUBBER);
  }
  { const w = new Soup(), n = 56, D = [.013, .013, .014]; // wheel arches: a rolled edge that follows the body, the liner behind it and its closed inner side
    for (const wz of [AXLE, -AXLE]) { const at = (a, r) => [WHEEL_R + Math.sin(a) * r, wz + Math.cos(a) * r], A = k => -.24 + k / n * (Math.PI + .48); let X = Array.from({ length: n + 1 }, (_, k) => { const [y, z] = at(A(k), .388); return sx(z, y); }); for (let q = 0; q < 4; q++) X = X.map((v, k) => (X[Math.max(0, k - 1)] + 2 * v + X[Math.min(n, k + 1)]) / 4); // steps of bumper and sill evened out
      const lip = [[.39, -.004], [.385, .0035], [.378, .0065], [.372, .006], [.3675, .002], [.3662, -.006], [.3662, -.03]], P3 = (k, [r, o]) => { const [y, z] = at(A(k), r), f = Math.min(1, Math.min(k, n - k) / 5); return [X[k] + (o > 0 ? o * f : o), y, z]; };
      for (let k = 0; k < n; k++) for (let q = 0; q + 1 < lip.length; q++) { const F = [P3(k, lip[q]), P3(k, lip[q + 1]), P3(k + 1, lip[q + 1]), P3(k + 1, lip[q])]; w.face(F, [1, -Math.sin(A(k)) * .5, -Math.cos(A(k)) * .5], M.PAINT, W, P, mir); }
      for (let k = 0; k < n; k++) { const q = (e, x, r = .3665) => { const [y, z] = at(A(e), r); return [x, y, z]; }, d = [0, -Math.sin(A(k)), -Math.cos(A(k))]; w.face([q(k, .575), q(k + 1, .575), q(k + 1, X[k + 1] - .03), q(k, X[k] - .03)], d, M.RUBBER, D, [0, 0, 0, 0], mir); w.face([q(k, .575, 0), q(k, .575), q(k + 1, .575), q(k + 1, .575, 0)], [1, 0, 0], M.RUBBER, D, [0, 0, 0, 0], mir); } }
    { const S = [[.093, -.02], [.093, .03], [.1, .04], [.142, .04], [.152, .03], [.152, -.02]], c = [.07, .07, .073], u = 14, q = (k, l) => { const a = 2.62 + k / u * 1.04, e = Math.sin(Math.PI * sat(Math.min(k, u - k) / 2) / 2) * .3 + .7, [r, y] = S[l], R = .122 + (r - .122) * e; return [.712 + y * (y > 0 ? e : 1), WHEEL_R + Math.sin(a) * R, -AXLE + Math.cos(a) * R]; }; // rear brake calipers, fixed to the car so that they do not turn with the wheels
      for (let k = 0; k < u; k++) for (let l = 0; l + 1 < S.length; l++) { const a = 2.62 + (k + .5) / u * 1.04, dr = l < 2 ? -1 : l > 2 ? 1 : 0; w.face([q(k, l), q(k + 1, l), q(k + 1, l + 1), q(k, l + 1)], [dr ? .3 : 1, dr * Math.sin(a), dr * Math.cos(a)], M.METAL, c, [0, 0, 0, 0], mir); } for (const k of [0, u]) { const a = 2.62 + k / u * 1.04, g = k ? 1 : -1; w.face([q(k, 0), q(k, 1), q(k, 4), q(k, 5)], [0, g * Math.cos(a), -g * Math.sin(a)], M.METAL, c, [0, 0, 0, 0], mir); } }
    w.into(m, 40); }
  m.box([-.57, .222, -1.7], [1.14, .278, 3.4], K, M.RUBBER); // floor
  m.box([-.765, .25, 1.722], [1.53, .25, .02], K, M.RUBBER); // between the wheel arches and the bumpers
  m.box([-.775, .23, -1.735], [1.55, .155, .012], K, M.RUBBER);
  m.box([-.6, .352, -2.19], [1.2, .1, .5], [.012, .012, .013], M.RUBBER); // closes the rear bumper from below
  m.box([-.7, .36, -2.03], [1.4, .06, .3], [.012, .012, .013], M.RUBBER);
  m.box([.12, .318, -2.13], [.54, .08, .3], [.03, .03, .032], M.METAL); // silencer and its two pipes
  const pipes = [.462, .525];
  for (const X of pipes) m.tube([X, .337, -2.03], [X, .3235, -2.19], .021, .021, 14, [.05, .05, .052], M.METAL);
  for (const X of pipes) { // twin exhaust on the left
    const t = new Mesh(), b0 = m.n;
    t.lathe([0, 0, 0], [[.021, 0], [.0265, .003], [.028, .01], [.028, .2]], 28, [.3, .3, .31], M.CHROME);
    t.lathe([0, 0, 0], [[0, .07], [.0215, .07], [.0215, .001]], 28, [.006, .006, .006], M.RUBBER);
    for (let k = 0; k < t.v.length; k += 14) {
      const v = t.v.slice(k, k + 14);
      m.v.push(X + v[0], .3185 - v[2] + v[1] * .08, -2.252 + v[1], v[3], -v[5], v[4], ...v.slice(6));
    }
    m.i.push(...t.i.map(i => i + b0));
  }
  const uv = r => { const [x, y, w, h] = r, k = 2048; return [[x / k, (y + h) / k], [(x + w) / k, (y + h) / k], [(x + w) / k, y / k], [x / k, y / k]]; }; // plates with the LV strip
  m.box([-.268, .407, 2.066], [.536, .122, .036], K, M.RUBBER);
  m.quad([-.26, .412, 2.1035], [.26, .412, 2.1035], [.26, .524, 2.1035], [-.26, .524, 2.1035], uv(S.plate), drawn(S.plate), M.SIGNTEX, [0, 0, 0, 0]);
  const back = y => cx(C[0], y)[2];
  {
    const a = back(.713) - .0125, b = back(.825) - .0125;
    m.box([-.265, .708, (a + b) / 2 + .003], [.53, .122, .02], K, M.RUBBER);
    const q = [[.26, .713, a - .003], [-.26, .713, a - .003], [-.26, .825, b - .003], [.26, .825, b - .003]];
    m.quad(...q, uv(S.plate), drawn(S.plate), M.SIGNTEX, [0, .06, 0, 0]);
  }
  // grip on the boot lid with rounded ends
  {
    const g = new Soup(), H = .284, U = 40, prof = [[0, .012], [.0, -.012], [.06, -.021], [.2, -.026], [.7, -.026], [.88, -.022], [1, -.012], [1, .012]],
      at = (u, k) => {
      const x = -H + 2 * H * u / U, r = Math.sqrt(1 - sat((Math.abs(x) - (H - .034)) / .034) ** 2), [f, o] = prof[k], y1 = .835 + .034 * r,
        y0 = .832 - .012 * smooth(H - .05, H - .01, Math.abs(x)), y = u % U ? y0 + (y1 - y0) * f : .828;
      return [x, y, back(.865) + (o < 0 ? o * (.45 + .55 * r) : o)];
    };
    for (let u = 0; u < U; u++) for (let k = 0; k + 1 < prof.length; k++) g.quad(at(u + 1, k), at(u, k), at(u, k + 1), at(u + 1, k + 1), M.RUBBER, K); g.into(m, 40);
    // lock
    const l = new Mesh(), z = back(.865) - .0255;
    l.lathe([0, 0, 0], [[.0135, 0], [.0135, .003], [.0115, .0045], [.0095, .003], [0, .003]], 20, [.42, .43, .45], M.CHROME);
    const b0 = m.n;
    for (let k = 0; k < l.v.length; k += 14) {
      const v = l.v.slice(k, k + 14);
      m.v.push(v[0], .8515 + v[2], z - v[1], v[3], v[5], -v[4], ...v.slice(6));
    }
    m.i.push(...l.i.map(i => i + b0));
    m.box([-.0012, .846, z - .0036], [.0024, .011, .001], [.01, .01, .01], M.RUBBER);
  }
  // kidney grilles: chrome frames standing on the nose panel, with upright slats inside
  const face = C.slice(11 * N), fz = (x, y) => { for (let i = 0; i + 1 < face.length; i++) { const a = cx(face[i], y), b = cx(face[i + 1], y); if (x >= b[0] && x <= a[0]) return a[2] + (b[2] - a[2]) * (a[0] - x) / ((a[0] - b[0]) || 1); } return cx(face.at(-1), y)[2]; };
  {
    const c = [.1285, .621], h = [.1215, .0735], r = .036, U = 44, prof = [[0, -.004], [.0005, .009], [.003, .014], [.0075, .0145], [.0105, .011],
      [.0112, -.006]], k = new Soup();
    const pt = (a, q) => {
      const ca = Math.cos(a), sa = Math.sin(a), e = (v, w) => Math.sign(v) * Math.abs(v) ** w, dx = e(ca, .32) * (h[0] - q), dy = e(sa, .32) * (h[1] - q);
      void r;
      return [c[0] + dx + (dx > 0 ? dy * .03 : dy * -.01), c[1] + dy];
    };
    for (let i = 0; i < U; i++) for (let j = 0; j + 1 < prof.length; j++) { const P3 = (u, w) => { const [x, y] = pt(u / U * 2 * Math.PI, prof[w][0]); return [x, y, fz(x, y) + prof[w][1]]; }; const q = [P3(i, j), P3(i + 1, j), P3(i + 1, j + 1), P3(i, j + 1)]; k.quad(...q, M.CHROME, [.56, .57, .59]); k.quad(...q.map(mir).reverse(), M.CHROME, [.56, .57, .59]); }
    k.into(m, 50);
    for (let s = 0; s < 13; s++) {
      const x = c[0] - .1008 + s * .0168;
      let y0 = c[1] - h[1] + .008, y1 = c[1] + h[1] - .008;
      if (s === 0 || s === 12) {
        y0 += .012;
        y1 -= .012;
      }
      for (const g of [-1, 1]) {
        const w = .0028, a = [g * x, y0], z0 = fz(x, y0), z1 = fz(x, y1), Q = (dx, y, z) => [a[0] + dx, y, z], S = [.026, .027, .029];
      m.quad(Q(-w, y0, z0 + .0085), Q(w, y0, z0 + .0085), Q(w, y1, z1 + .0085), Q(-w, y1, z1 + .0085), null, S, M.RUBBER); m.quad(Q(w, y0, z0 + .0085), Q(w, y0, z0 - .002), Q(w, y1, z1 - .002), Q(w, y1, z1 + .0085), null, mul(S, .5), M.RUBBER); m.quad(Q(-w, y0, z0 - .002), Q(-w, y0, z0 + .0085), Q(-w, y1, z1 + .0085), Q(-w, y1, z1 - .002), null, mul(S, .5), M.RUBBER); } } }
  // roundels: on the bonnet above the grille and on the boot lid; each follows the surface behind it
  {
    const lay = (l, y, side) => { // l: the surface along the middle of the car, upwards; y: height of the badge's middle
      const way = [0];
      for (let k = 1; k < l.length; k++) way.push(way[k - 1] + Math.hypot(l[k][1] - l[k - 1][1], l[k][2] - l[k - 1][2]));
      const m0 = l.findIndex(p => p[1] >= y), mid = way[m0 - 1] + (way[m0] - way[m0 - 1]) * (y - l[m0 - 1][1]) / (l[m0][1] - l[m0 - 1][1]);
      const at = s => {
        let k = 0;
        while (k < l.length - 2 && way[k + 1] < s) k++;
        return mixv(l[k], l[k + 1], (s - way[k]) / (way[k + 1] - way[k]));
      };
      return (u, v, h = 0) => {
        const p = at(mid + v), t = norm(sub(at(mid + v + .008), at(mid + v - .008)));
        return add([u * side, p[1], p[2]], mul([0, Math.abs(t[2]), t[1] * side], h));
      };
    };
    const nose = C.at(-1).filter(p => p[1] > .7), tail = C[0].filter(p => p[1] > .87);
    for (let z = nose.at(-1)[2] - .01; z > 1.7; z -= .01) nose.push([0, deck(0, z), z]);
    emblem(m, lay(nose, .765, 1), 'bmw', .082);
    emblem(m, lay(tail, .932, -1), 'bmw', .078);
  }
  // wipers resting at the foot of the windscreen
  { const glass = (x, k) => { const ax = Math.abs(x); for (let i = 51; i < cols; i++) { const a = G[i][k], b = G[i + 1][k]; if (ax <= a[0] && ax >= b[0]) { const p = mixv(a, b, (a[0] - ax) / ((a[0] - b[0]) || 1)); return [x, p[1], p[2]]; } } return [x, G[51][k][1], G[51][k][2]]; };
    const on2 = (x, t) => { let k = 0; while (rows[k + 1] < t) k++; const p = mixv(glass(x, k), glass(x, k + 1), (t - rows[k]) / (rows[k + 1] - rows[k])); return [p[0], p[1] + .008, p[2] + .01]; };
    for (const [x0, x1] of [[.03, .57], [-.56, -.02]]) {
      const n = 10, B = u => on2(x0 + (x1 - x0) * u, .02 + .05 * u * (1 - u) + .025 * u), A = u => {
        const p = on2(x0 + (x1 - x0) * u * .55, .012 + .035 * u);
        return [p[0], p[1] + .012, p[2] + .012];
      };
      for (let i = 0; i < n; i++) {
        m.tube(B(i / n), B((i + 1) / n), .006, .006, 5, K, M.RUBBER);
        m.tube(A(i / n), A((i + 1) / n), .007 - .003 * i / n, .007 - .003 * (i + 1) / n, 5, K, M.RUBBER);
      }
    }
  }
  return m;
}
export function wheelMesh() { // axle along x, outer face +x; 16 inch rim with seven spokes on a 205/55 tyre
  const m = new Mesh(), s = new Soup(), A = [.5, .51, .53], K = [.022, .022, .024], R = WHEEL_R, T = 2 * Math.PI;
  // surface of revolution; profile = [[radius, place along the axle], ...]; it looks outwards where the place grows; dip(k, radius, place) lowers single points
  const rev = (prof, n, mat, col, c = [0, 0], dip = () => 0) => { const at = (k, [r, x]) => { const a = k / n * T, q = r - dip(k % n, r, x); return [x, c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q]; }; for (let j = 0; j + 1 < prof.length; j++) { const [a, b] = [prof[j], prof[j + 1]]; for (let k = 0; k < n; k++) { const t = (k + .5) / n * T, d = b[1] - a[1]; s.face([at(k, a), at(k, b), at(k + 1, b), at(k + 1, a)], [a[0] - b[0], Math.cos(t) * d, Math.sin(t) * d], mat, col, [0, 0, 0, 0]); } } };
  const side = [[.21, .086], [.219, .094], [.232, .0995], [.25, .1035], [.2615, .1045], [.264, .1062], [.268, .1062], [.2705, .1042], [.284, .1005], [.297, .094], [.306, .0855], [.312, .076], [R - .0012, .066]], groove = x => [[R, x - .0045], [R - .007, x - .0035], [R - .007, x + .0035], [R, x + .0045]];
  rev([...side.map(([r, x]) => [r, -x]), ...groove(-.047), ...groove(-.016), ...groove(.016), ...groove(.047), ...[...side].reverse()], 96, M.RUBBER, K, [0, 0], (k, r, x) => k % 3 === 0 && Math.abs(x) > .06 && r > .308 ? .0022 : 0); // tyre with four grooves and cut shoulders
  rev([[.196, -.09], [.194, .02], [.1955, .06], [.199, .08], [.2035, .0885], [.207, .0965], [.2115, .099], [.216, .0975], [.2175, .093], [.216, .086]].reverse(), 72, M.CHROME, A); // rim
  rev([[.196, -.045], [.02, -.045]], 36, M.RUBBER, [.01, .01, .01]); // dark behind the brake
  rev([[.145, -.006], [.145, .008], [.143, .01], [.088, .01], [.086, .008], [.082, .03], [.03, .03]], 48, M.METAL, [.13, .13, .135]); // brake disc with its hat
  rev([[.0805, .015], [.08, .0565], [.0765, .0615], [.07, .063], [.0385, .0645], [.0375, .0635], [.0365, .0635], [.0355, .068], [.031, .071], [.018, .0725], [0, .073]], 48, M.CHROME, A); // hub and cap
  for (let k = 0; k < 5; k++) { const a = k / 5 * T, c = [Math.cos(a) * .0565, Math.sin(a) * .0565]; rev([[.0115, .064], [0, .0641]], 14, M.RUBBER, [.012, .012, .013], c); rev([[.0082, .063], [.0082, .0665], [.007, .0675], [.0045, .0675], [.004, .0655], [0, .0655]], 6, M.CHROME, mul(A, .8), c); } // wheel bolts
  const sm = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); }, Q = [[-1, -.046], [-1, -.0085], [-.93, -.0035], [-.8, -.001], [-.45, .0002], [0, .0006], [.45, .0002], [.8, -.001], [.93, -.0035], [1, -.0085], [1, -.046]], J = 14;
  for (let k = 0; k < 7; k++) { const b = k / 7 * T + .2, d = [Math.cos(b), Math.sin(b)], n = [-d[1], d[0]], at = (j, [q, y]) => { const r = .066 + j / J * .14, w = .0168 + .0125 * (1 - sm(.066, .1, r)) + .026 * sm(.135, .208, r) ** 2, x = .0605 + .0215 * sm(.07, .195, r), rr = Math.sqrt(Math.max(0, r * r - (q * w) ** 2 * sm(.17, .2, r))); return [x + y * (y < -.02 ? .8 : 1), d[0] * rr + n[0] * q * w, d[1] * rr + n[1] * q * w]; }; // spokes: rounded edges, wider where they grow out of hub and rim
    for (let j = 0; j < J; j++) for (let q = 0; q + 1 < Q.length; q++) { const g = q === 0 ? -1 : q === Q.length - 2 ? 1 : 0; s.face([at(j, Q[q]), at(j + 1, Q[q]), at(j + 1, Q[q + 1]), at(j, Q[q + 1])], g ? [0, n[0] * g, n[1] * g] : [1, 0, 0], M.CHROME, A, [0, 0, 0, 0]); } }
  s.into(m, 38); return m;
}
/** the finished body, made ready for a real cabin: the bonnet surface runs on through the whole car below the windows, and the floor is a thick block */
function hollow() {
  const m = carBody(), v = m.v, ix = m.i, W = [[0, .828], [.22, .815], [.42, .77], [.56, .705], [.687, .62], [.735, .42], [.758, .1], [.758, -.45], [.74, -1.0], [.68, -1.38], [.57, -1.56], [-.57, -1.56], [-.68, -1.38], [-.74, -1.0], [-.758, -.45], [-.758, .1], [-.735, .42], [-.687, .62], [-.56, .705], [-.42, .77], [-.22, .815]]; m.i = [];
  const at = p => [p[0], p[2]], fan = l => l.slice(1, -1).map((p, k) => [l[0], p, l[k + 2]]).map(t => (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) > 0 ? t : t.reverse()), clip = (z, up) => W.flatMap((p, k) => { const q = W[(k + 1) % W.length], a = up ? p[1] >= z : p[1] <= z, b = up ? q[1] >= z : q[1] <= z; return [...a ? [p] : [], ...a !== b ? [mixv(p, q, (z - p[1]) / (q[1] - p[1]))] : []]; });
  const dash = fan(clip(DASH, true)), hole = fan(W), shelf = fan(clip(BACK, false));
  const put = (l, dark) => { const s = m.n; for (const p of l) m.v.push(...dark ? [...p.slice(0, 8), .022, .022, .024, M.RUBBER, 0, 0] : p); for (let k = 1; k + 1 < l.length; k++) m.tri(s, s + k, s + k + 1); };
  for (let k = 0; k < ix.length; k += 3) { const t = [ix[k], ix[k + 1], ix[k + 2]], f = t.map(i => v.slice(i * 14, i * 14 + 14));
    if (f.every(p => Math.abs(Math.abs(p[0]) - .57) < 1e-6 && (Math.abs(Math.abs(p[2]) - 1.7) < 1e-6))) continue; // the floor
    if (f[0][11] !== M.PAINT || !f.every(p => p[4] > .7 && p[1] > .87 && p[1] < 1.07 && p[2] < .86 && p[2] > -1.75 && Math.abs(p[0]) < .8)) {
      m.tri(...t);
      continue;
    }
    const [inn, out] = cutFace(f, hole, at); if (!inn.length) { m.tri(...t); continue; } for (const g of out) put(g); for (const g of inn) for (const part of [dash, shelf]) for (const h of cutFace(g, part, at)[0]) put(h, true); } // what is left inside is the top of the dashboard and the shelf behind the seats
  const K = [.02, .021, .023];
  for (const [a, b, h] of [[-1.7, BACK, .278], [BACK, .95, .058], [.95, 1.7, .278]]) m.box([-.57, .222, a], [1.14, h, b - a], K, M.RUBBER);
  return m;
}
const DASH = .42, BACK = -1.0, DARK = [M.RUBBER, [.022, .022, .024], [0, 0]], SEAT = [M.RUBBER, [.05, .05, .054], [0, 0]];
/** what the shared cabin lacks: the face of the dashboard up to its top, the hood over the dials, and the back seat */
function fittings({ open: m, skinX, quad }) {
  const path = [[-.37, .925], ...[.86, .8, .74, .68, .62, .56, .5, .44, .38, .33, .3].map(y => [-.37, y]), ...[-.2, 0, .2, .4, .55].map(z => [z, .3]), ...[.3, .33, .38, .44, .5, .56, .62, .68, .74, .8, .885].map(y => [.695, y])], at = path.map(([z, y]) => skinX(z, y));
  for (let k = 0; k + 1 < path.length; k++) { const [z, y] = path[k], [Z, Y] = path[k + 1], a = at[k], b = at[k + 1]; quad(m, m, [[a - .11, y, z], [b - .11, Y, Z], [b - .029, Y, Z], [a - .029, y, z]], DARK); } // the frame is deeper below the windows
  const q = (p, mat) => m.quad(...p, null, mat[1], mat[0], mat[2]), n = 16, X = k => -.742 + 1.484 * k / n, y = x => deck(Math.abs(x), DASH);
  for (const s of [1, -1]) { const x = s * .741, p = [[x, .64, .7], [x, .64, DASH + .06], [x, .8, DASH - .03], [x, y(x), DASH], [x, .905, .7]]; for (let k = 1; k < 4; k++) { const t = [p[0], p[k], p[k + 1]], b = m.n; for (const v of t) m.vert(v, [s, 0, 0], [v[2], v[1]], DARK[1], DARK[0], DARK[2]); s > 0 ? m.tri(b, b + 1, b + 2) : m.tri(b, b + 2, b + 1); } } // its ends
  for (let k = 0; k < n; k++) { const a = X(k), b = X(k + 1); q([[b, y(b), DASH], [b, .8, DASH - .03], [a, .8, DASH - .03], [a, y(a), DASH]], DARK); q([[b, .8, DASH - .03], [b, .64, DASH + .06], [a, .64, DASH + .06], [a, .8, DASH - .03]], DARK); }
  for (let k = 0, end = m.i.length; k < end; k += 3) { const f = [0, 1, 2].map(j => m.v.slice(m.i[k + j] * 14, m.i[k + j] * 14 + 14)); if (f.some(v => v[2] < BACK - .1) && f.every(v => v[2] < -.8 && v[2] > -1.75 && v[1] > .97 && Math.abs(v[0]) < .75 && Math.abs(v[6] - v[2]) < 1e-6) && f[0][11] !== M.CARGLASS && f.some(v => v[1] > 1.06)) m.tri(...[0, 2, 1].map(j => { const v = f[j]; return m.vert([0, 1, 2].map(i => v[i] - v[i + 3] * .006), [-v[3], -v[4], -v[5]], [v[2], v[1]], DARK[1], DARK[0], DARK[2]); })); } // the back window and its pillars from inside
  for (const x of [-.822, .74]) q([[x, .288, -.36], [x + .082, .288, -.36], [x + .082, .288, BACK], [x, .288, BACK]], DARK); // between the floor and the sill, behind the doors
  m.box([.17, .86, .33], [.34, .125, .14], DARK[1], DARK[0], DARK[2]); m.box([-.13, .7, .36], [.26, .2, .1], [.03, .03, .032], M.RUBBER, [0, 0]); // dials, middle of the dashboard
  m.box([-.7, .28, -.98], [1.4, .2, .5], SEAT[1], SEAT[0], SEAT[2]); for (const s of [1, -1]) { const x0 = s > 0 ? .02 : -.66, slab = (x, w, y0, y1, z0, z1, d) => { const A = [[x, y0, z0], [x + w, y0, z0], [x + w, y1, z1], [x, y1, z1]], B = A.map(p => [p[0], p[1], p[2] - d]); q(A, SEAT); for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; q([A[j], A[k], B[k], B[j]], SEAT); } }; slab(x0, .64, .48, 1.0, -.74, -.88, .1); slab(x0 + .21, .22, 1.02, 1.12, -.9, -.92, .05); }
}
/** the left front door, for openDoors in traffic/doors.mjs: below the windows the gap that scene.wgsl draws, above them the edge of the black window frame */
export const DOORS = {
  outline: [
    [.695, .3], [.695, .85], [.695, .885], [.585, .89], [.58, .909], [.562, .925], [.448, 1.026], [.35, 1.115], [.245, 1.202], [.142, 1.28], [.09, 1.3105],
    [-.05, 1.3155], [-.42, 1.3175], [-.392, 1.125], [-.372, .965], [-.37, .93], [-.37, .922], [-.37, .91], [-.37, .88], [-.37, .85], [-.37, .3],
  ],
  window: [
    [.533, .925], [.424, 1.026], [.32, 1.115], [.213, 1.202], [.06, 1.3], [-.023, 1.305], [-.367, 1.306], [-.328, 1.08], [-.303, .937], [.2, .928],
  ],
  mirror: { z: [.3, .56], y: [.88, 1.03], x: .79 }, also: f => f[0][11] === M.RUBBER && f.every(v => (Math.abs(Math.abs(v[0]) - .735) < 1e-6 || Math.abs(Math.abs(v[0]) - .835) < 1e-6) && v[2] > .4 && v[2] < .47), // the mirror and its foot
  min: (y, z) => y < .6 ? .7 : y < .985 && z > .35 ? .734 - Math.max(0, y - .91) * .35 : .45, hinge: [.832, .7], jamb: .03, paint: [M.PAINT, [.0065, .0066, .007], [0, 0]],
  cabin: { floor: .29, roof: 1.285, dash: DASH + .02, back: BACK, front: .95, half: .75, top: .42, belt: .95, seat: [.34, .5, .1], wheel: [.34, .92, .22], cloth: SEAT, gap: .002, line: f => f.every(v => v[1] < .31 || v[1] < 1.03 && v[4] > .85) ? false : f[0][11] === M.PAINT ? f[0][12] > .5 /* not the new door frame */ : f[0][11] !== M.RUBBER || f.every(v => v[1] > .9 && v[4] < .85 && Math.abs(v[0]) < .8 && Math.abs(v[6] - v[2]) < 1e-6 /* not the wipers */) },
  more: fittings,
};
/** The glass that moves is plain dark glass: the shader traces the inside of the car behind CARGLASS, which only fits a window in its place. */
export const doors = () => { const d = openDoors(hollow(), DOORS); for (const m of [d.left, d.right]) for (let k = 0; k < m.v.length; k += 14) if (m.v[k + 11] === M.CARGLASS) { m.v[k + 8] = .02; m.v[k + 9] = .023; m.v[k + 10] = .025; m.v[k + 11] = M.TGLASS; } return clearCabin(d, { ...DOORS.cabin, cloth: SEAT }, { from: BACK + .1, shelf: .93, end: -1.75 }); };
