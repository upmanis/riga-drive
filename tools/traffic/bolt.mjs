// Bolt taxi: Corolla Touring Sports hybrid (2019 on), the car most often offered to Bolt drivers in Riga. 4.65 x 1.79 x 1.435 m, wheelbase 2.70 m.
// The estate itself is built in corolla.mjs; here are its colour, lettering and roof sign. The name is a trademark of Bolt; `BRANDS=0 npm run cities` leaves it off.
import earcut from 'earcut'; import { M, MAT, add, cross, hex, mix, mir, mul, norm, sub } from './kit.mjs'; import { cutFace, openDoors } from './doors.mjs'; import { clearCabin } from './clear.mjs'; import { build } from './corolla.mjs'; import { roofSign } from './octavia.mjs';
const WHITE = MAT.paint(hex('#ffffff')), arc = (cx, cy, rx, ry, a, b, n) => Array.from({ length: n + 1 }, (_, k) => { const t = mix(a, b, k / n); return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; }), P = Math.PI;
/** The word as strips [outer edge, inner edge], capitals 1 high; strips meet but never overlap, so nothing flickers. */
const WORD = [
  [[[0, 0], [0, .5], [0, 1]], [[.21, 0], [.21, .5], [.21, 1]]], // B: stem and two bowls
  [[[.21, 1], ...arc(.38, .76, .25, .24, P / 2, -P / 2, 10), [.21, .52]], [[.21, .82], ...arc(.38, .76, .06, .06, P / 2, -P / 2, 10), [.21, .7]]],
  [[[.21, .52], ...arc(.4, .26, .28, .26, P / 2, -P / 2, 10), [.21, 0]], [[.21, .35], ...arc(.4, .26, .075, .08, P / 2, -P / 2, 10), [.21, .18]]],
  [arc(1.11, .37, .36, .385, 0, 2 * P, 26), arc(1.11, .37, .15, .17, 0, 2 * P, 26)], // o
  [[[1.56, 0], [1.56, .5], [1.56, 1.02]], [[1.77, 0], [1.77, .5], [1.77, 1.02]]], // l
  [[[1.98, 0], [1.98, .5], [1.98, .95]], [[2.19, 0], [2.19, .5], [2.19, .95]]], // t: stem and the two halves of its bar
  [[[1.86, .56], [1.86, .74]], [[1.98, .56], [1.98, .74]]], [[[2.19, .56], [2.19, .74]], [[2.33, .56], [2.33, .74]]],
], LONG = 2.33;
/** place(point) gives the corner on the skin; flip = on the car's right side */
function word(d, place, flip) {
  const face = (a, b, c, e) => { const u = b[0].map((v, j) => v - a[0][j]), w = c[0].map((v, j) => v - a[0][j]), n = a[1], up = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] > 0, q = (up ? [a, b, c, e] : [e, c, b, a]).map(p => p[0]); d.quad(...(flip ? q.map(mir).reverse() : q), WHITE); };
  for (const [A, B] of WORD) { const n = 3, at = A.map((a, i) => Array.from({ length: n + 1 }, (_, k) => place([mix(a[0], B[i][0], k / n), mix(a[1], B[i][1], k / n)]))); for (let i = 0; i + 1 < at.length; i++) for (let k = 0; k < n; k++) face(at[i][k], at[i][k + 1], at[i + 1][k + 1], at[i + 1][k]); }
}
const car = build({ id: 'bolt', name: 'Bolt taxi', colour: '#34d186', estate: true, extra({ d, S, R }) {
  if (process.env.BRANDS === '0') return;
  const H = .235, z = .235, y = .475, w = LONG * H / 2; // front doors; both sides read from left to right
  word(d, p => S([z + w - p[0] * H, y + p[1] * H], .0035), false); word(d, p => S([z - w + p[0] * H, y + p[1] * H], .0035), true);
  word(d, p => R([.55 - p[0] * .09, .673 + p[1] * .09], .0035), false); // tailgate, on the left between lamp, plate and COROLLA
} });
export const { SPEC, wheel } = car;
export function body() {
  const m = car.body();
  roofSign(m, hex('#f4f6f5'), -.036, -.25);
  return m;
}

// ---------------------------------------------------------------- front doors, see doors.mjs
// Places along the car are those of corolla.mjs; Z() moves them back and forth like the longer wheelbase does there.
const Z = z => z + .03 * Math.max(-1, Math.min(1, z / .8)), zs = l => l.map(([z, y]) => [Z(z), y]), GREEN = MAT.paint(hex('#34d186')), TRIM = MAT.black, LIGHT = [M.RUBBER, [.1, .098, .092], [0, 0]], CLOTH = [M.RUBBER, [.05, .05, .054], [0, 0]], PANE = MAT.glass;
const FLOOR = .305, BACK = -.97, STAY = [[.775, .875, Z(.6)], [.885, .94, Z(.57)]];
/** how far a point is from the stay of the mirror */
const offStay = p => { const q = [Math.abs(p[0]), p[1], p[2]], d = sub(STAY[1], STAY[0]), v = sub(q, STAY[0]), t = Math.max(0, Math.min(1, (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return Math.hypot(...sub(v, mul(d, t))); };
const corners = (m, k) => [0, 1, 2].map(j => m.v.slice(m.i[k + j] * 14, m.i[k + j] * 14 + 14));
/** The foot of the windscreen from above, [z, x], as triangles: in here the bonnet's skin runs on into the cabin. */
const FOOT = (() => {
  const l = [[.3, .765], [.77, .745], [1.05, .67], [1.11, .38], [1.13, 0]].map(([z, x]) => [Z(z), x]), o = [];
  for (const s of [1, -1]) for (let i = 0; i + 1 < l.length; i++) {
    const t = [[l[0][0], 0], [l[i][0], s * l[i][1]], [l[i + 1][0], s * l[i + 1][1]]],
      a = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]);
    if (Math.abs(a) > 1e-9) o.push(a > 0 ? t : t.reverse());
  }
  return o;
})();
/** Clears the cabin of what only the closed car can hide there: the end of the bonnet and the tall box of the underbody. */
function clear(m) {
  const old = m.i; m.i = [];
  for (let k = 0; k < old.length; k += 3) {
    const f = [0, 1, 2].map(j => m.v.slice(old[k + j] * 14, old[k + j] * 14 + 14));
    if (f.every(v => Math.abs(Math.abs(v[0]) - .555) < 1e-4 && (Math.abs(v[1] - .19) < 1e-4 || Math.abs(v[1] - .49) < 1e-4))) continue;
    if (f[0][11] === M.PAINT && f.every(v => v[4] > .92 && v[1] > .88 && v[1] < 1.03 && v[2] > .5 && v[2] < 1.4)) { const [a, b] = cutFace(f, FOOT, v => [v[2], v[0]]); if (a.length) { for (const g of b) { const s = m.n; for (const v of g) m.v.push(...v); for (let j = 1; j + 1 < g.length; j++) m.i.push(s, s + j, s + j + 1); } continue; } }
    m.i.push(old[k], old[k + 1], old[k + 2]);
  }
  const b = (z0, z1, h) => m.box([-.555, .19, z0], [1.11, h, z1 - z0], MAT.dark[1], MAT.dark[0], MAT.dark[2]); b(-2.18, -1.02, .3); b(-1.02, .88, .11); b(.88, 1.96, .3);
}
/** The shell from inside: the car's own surface a little further in. The windows are laid over painted skin, so their inner side has to lie further in than that of the paint. */
function lining(m, whole) {
  const end = whole.i.length, key = v => v.slice(0, 3).map(q => Math.round(q * 2e3)).join(), N = new Map(), faces = [];
  for (let k = 0; k < end; k += 3) {
    const f = corners(whole, k), glass = f[0][11] === M.TGLASS, y = (f[0][1] + f[1][1] + f[2][1]) / 3; if (!glass && f[0][11] !== M.PAINT) continue;
    if (!f.every(v => v[2] > -1.72 && v[2] < 1.3 && v[1] > .27 && v[1] < 1.45 && Math.abs(v[0]) < .9) || y < .9 && f.some(v => v[2] < -1.15 || v[2] > .98 && (v[1] < .7 || v[2] > 1.12)) || glass && y < .955 || y > .95 && f.some(v => Math.abs(v[0]) > .815)) continue;
    const c = cross(sub(f[1], f[0]), sub(f[2], f[0])), a = Math.hypot(...c.slice(0, 3)), long = Math.max(...[0, 1, 2].map(j => Math.hypot(...sub(f[j].slice(0, 3), f[(j + 1) % 3].slice(0, 3))))); if (a < 1e-10 || glass && a / long < .0075) continue; // the narrow rims of the panes are not needed
    if (!glass && y < 1.03 && f.every(v => v[4] > .92 && v[2] > .5) && cutFace(f, FOOT, v => [v[2], v[0]])[0].length) continue; // the end of the bonnet, see clear()
    faces.push([f, glass, y]); for (const v of f) { const q = glass + key(v); N.set(q, add(N.get(q) ?? [0, 0, 0], c)); }
  }
  const met = new Map(), put = (v, glass, mat) => { const q = glass + key(v), n = norm(N.get(q)), id = q + mat[1][0]; let i = met.get(id); if (i === undefined) { const d = glass ? .038 : .025; met.set(id, i = m.vert([v[0] - n[0] * d, v[1] - n[1] * d, v[2] - n[2] * d], mul(n, -1), [v[2], v[1]], mat[1], mat[0], mat[2])); } return i; };
  const hole = fan(DOORS.outline);
  for (const [f, glass, y] of faces) { const mat = glass ? PANE : y > .955 ? LIGHT : TRIM, [a, c, b] = f.map(v => put(v, glass, mat)), n = norm(cross(sub(f[1], f[0]), sub(f[2], f[0]))), at = i => m.v.slice(i * 14, i * 14 + 14);
    if (Math.abs(n[0]) < .45 && y > 1) { m.tri(a, b, c); continue; } // otherwise it may hang into the doorway
    const t = [a, b, c].map(at), [cut, rest] = cutFace(t, hole); if (!cut.length) { m.tri(a, b, c); continue; } for (const g of rest) { const s = m.n; for (const v of g) m.v.push(...v); for (let j = 1; j + 1 < g.length; j++) m.i.push(s, s + j, s + j + 1); } }
}
/** an outline as triangles, all turned the same way */
const fan = l => { const t = earcut(l.flat()), o = []; for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [l[t[i]], l[t[i + 1]], l[t[i + 2]]]; o.push((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? [a, b, c] : [a, c, b]); } return o; };
/** The back of the door frame, seen from inside the car, or (side -1) of the edge of the doors, seen past their lining at the shoulder. */
function frame(m, m2, skinX, quad, side = 1) { const l = [...DOORS.outline].reverse(), n = l.length; /* the outline runs clockwise in [z, y] */ l.forEach((p, i) => { const q = l[(i + 1) % n], h = Math.hypot(q[0] - p[0], q[1] - p[1]), N = Math.ceil(h / .06), o = [(q[1] - p[1]) / h * .002 * side, (p[0] - q[0]) / h * .002 * side], P = (k, d) => { const z = mix(p[0], q[0], k / N), y = mix(p[1], q[1], k / N); return [skinX(z, y) - d, y + o[1], z + o[0]]; }; for (let k = 0; k < N; k++) { const d = side > 0 ? .073 : .067, f = [P(k, d), P(k, .004), P(k + 1, .004), P(k + 1, d)]; quad(m, m2, side > 0 ? f : f.reverse(), TRIM); }; }); }
/** The shoulder under the windows reaches further in than the lining of the door: only what is seen from outside stays. */
const trimShoulder = m => {
  for (let k = 0; k < m.v.length; k += 14) if (m.v[k + 11] === M.PAINT && m.v[k + 4] > .5 && m.v[k + 1] > .855 && m.v[k + 1] < .98 && m.v[k + 2] < .64 &&
    Math.abs(m.v[k]) < .775) m.v[k] = Math.sign(m.v[k]) * .775;
};
/** Dashboard up to the windscreen, back seat, and what closes the last gaps beside them. */
const mix3 = (a, b) => a.map((v, i) => (v + b[i]) / 2);
function inside(m) {
  const q = (a, b, c, d, mat) => m.quad(a, b, c, d, null, mat[1], mat[0], mat[2]), box = (o, s, mat) => m.box(o, s, mat[1], mat[0], mat[2]);
  // its top runs from [x, y, z] of the front edge up to the foot of the windscreen
  const RIM = [[0, .972, 1.165], [.4, .955, 1.135], [.68, .915, 1.055], [.75, .888, .79]], K = [0, .25, .5, .75, .9, 1],
    rim = [RIM[0], mix3(RIM[0], RIM[1]), RIM[1], mix3(RIM[1], RIM[2]), RIM[2], RIM[3]], edge = K.map(k => [.755 * k, .925 - .07 * k ** 2.6, .52]);
  for (const s of [1, -1]) { const e = (...p) => q(...(s > 0 ? p : p.map(mir).reverse()), TRIM), low = i => [edge[i][0], .7, .56], back = i => [edge[i][0], .7, .8], lip = i => [edge[i][0], edge[i][1] + .02, .56];
    for (let i = 0; i < 5; i++) { const j = i + 1; e(edge[i], lip(i), lip(j), edge[j]); e(lip(i), rim[i], rim[j], lip(j)); e(low(i), edge[i], edge[j], low(j)); e(low(i), low(j), back(j), back(i)); } e(back(5), low(5), lip(5), rim[5]); e(low(5), low(5), edge[5], lip(5)); }
  for (const s of [1, -1]) {
    const e = (...p) => q(...(s > 0 ? p : p.map(mir).reverse()), TRIM);
    e([.75, FLOOR, .835], [.75, .87, .835], [.835, .858, .835], [.825, FLOOR, .835]);
    e([.75, FLOOR, BACK], [.82, FLOOR, BACK], [.825, .905, BACK], [.75, .905, BACK]);
    e([.722, .86, BACK], [.722, .86, -.31], [.722, .98, -.31], [.722, .98, BACK]);
    e([.722, .98, BACK], [.722, .98, -.31], [.755, 1.005, -.31], [.755, 1.005, BACK]);
  }
  box([.3, .835, .385], [.14, .09, .04], TRIM); // middle of the wheel
  box([-.12, .74, .505], [.24, .13, .03], PANE); // screen
  box([-.7, FLOOR, -.95], [1.4, .17, .46], CLOTH); box([-.68, .47, -.96], [1.36, .5, .13], CLOTH); for (const x of [-.48, .24]) box([x, .97, -.95], [.24, .15, .09], CLOTH);
}
/** the left front door, for openDoors in doors.mjs; the small pane in front of it stays on the body */
export const DOORS = {
  outline: zs([
    [.735, .9], [.738, .888], [.785, .72], [.785, .42], [.74, .285], [-.285, .285], [-.285, .7], [-.2725, .895], [-.27, .94], [-.248, 1.35], [-.1, 1.345],
    [.03, 1.33], [.12, 1.314], [.21, 1.293], [.3, 1.27], [.4, 1.235], [.5, 1.194], [.617, 1.135], [.617, .92], [.73, .915],
  ]),
  window: zs([
    [.585, .94], [.585, 1.127], [.5, 1.17], [.4, 1.212], [.3, 1.247], [.21, 1.27], [.12, 1.29], [.03, 1.305], [-.1, 1.32], [-.205, 1.324], [-.235, .98],
    [0, .965], [.3, .95],
  ]),
  mirror: { z: [.45, .76], y: [.914, 1.15], x: .818 }, also: f => f.every(v => offStay(v) < .032),
  min: y => y < .32 ? .8 : y < .9 ? .7 : .45, hinge: [.86, .815], jamb: .075, paint: GREEN,
  cabin: { floor: FLOOR, roof: 1.37, dash: .56, back: BACK, half: .75, top: .52, belt: .905, seat: [.37, .42, .15], wheel: [.37, .88, .42], line: () => false },
  more({ open, left, right, skinX, quad }) { clear(open); inside(open); frame(open, open, skinX, quad); frame(left, right, skinX, quad, -1); trimShoulder(left); trimShoulder(right); },
};
export const doors = () => { const m = body(), d = openDoors(m, DOORS); lining(d.open, m); return clearCabin(d, DOORS.cabin, { seat: [.5, -.83], shelf: .9, end: -1.9, cut: true, low: .94 }); };
