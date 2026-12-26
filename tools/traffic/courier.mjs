// What a food courier on a bicycle has with him: the bicycle, and a green insulated box on his back. He himself is somebody of the crowd, see src/cycle/couriers.ts and tools/people/turban.mjs.
// Same axes as the cars: metres, +z forwards, +x his left. The parts of the bicycle are put together in bicycles.mjs.
// The box says BOLT in plain capitals drawn here, not the company's logo; `BRANDS=0` leaves the word off.
import { MAT, M, Mesh, Soup, add, cross, hex, mix, mul, norm, sub } from './kit.mjs';
export const SPEC = { id: 'courier', name: 'Bicycle courier', front: .9, rear: .9, axle: .53, track: 0, width: .66, height: 1.86, wheelR: .35, mass: 105, length: 1.8,
  /** where his hips and shoulders are when he rides, for the box on his back: x, y, z */ cycle: { hip: [.088, 1, -.28], arm: { shoulder: [.175, 1.4322, -.0486] } } };
const CRANK = .165;
const cloth = c => [M.RUBBER, hex(c).map(v => v * .55), [0, 0]];
const GREEN = cloth('#27c24c'), STRAP = cloth('#4fe07c'), BAND = cloth('#a9aaa6'), WHITE = cloth('#ffffff'), FRAME = MAT.paint(hex('#24272b')), SADDLE = cloth('#7a4526');
const X = [1, 0, 0], at = (o, ...p) => p.reduce((s, [v, k]) => add(s, mul(v, k)), o);
/** Closed skin through rings [centre, half axis a, half axis b]. */
function skin(s, rings, mat, seg = 16) {
  const P = rings.map(([c, a, b], i) => { const go = sub(rings[Math.min(i + 1, rings.length - 1)][0], rings[Math.max(i - 1, 0)][0]), n = cross(a, b); if (n[0] * go[0] + n[1] * go[1] + n[2] * go[2] < 0) b = mul(b, -1); return Array.from({ length: seg }, (_, k) => { const t = k / seg * 2 * Math.PI; return at(c, [a, Math.cos(t)], [b, Math.sin(t)]); }); });
  for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < seg; k++) { const l = (k + 1) % seg; s.quad(P[i][k], P[i][l], P[i + 1][l], P[i + 1][k], mat); }
  const c0 = rings[0][0], c1 = rings.at(-1)[0]; for (let k = 0; k < seg; k++) { const l = (k + 1) % seg; s.tri(c0, P[0][l], P[0][k], mat); s.tri(c1, P.at(-1)[k], P.at(-1)[l], mat); }
}
/** Limb along points, with a radius at each. */
const limb = (s, pts, r, mat, seg = 12, ref) => skin(s, pts.map((p, i) => { const d = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])), a = norm(cross(d, ref ?? (Math.abs(d[0]) > .9 ? [0, 1, 0] : X))), q = r[i] ?? r[0]; return [p, mul(a, q), mul(cross(d, a), q)]; }), mat, seg);
/** Ellipsoid with half axes a, b, c given as vectors; from..to cut it along c. */
const ball = (s, o, a, b, c, mat, seg = 16, from = -1, to = 1, n = 10) => skin(s, Array.from({ length: n + 1 }, (_, k) => { const t = mix(Math.asin(from), Math.asin(to), k / n), q = Math.max(.002, Math.cos(t)); return [at(o, [c, Math.sin(t)]), mul(a, q), mul(b, q)]; }), mat, seg);
const block = (s, o, a, b, c, mat) => { const p = (i, j, k) => at(o, [a, i], [b, j], [c, k]); let f = [[p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)], [p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)], [p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)], [p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)], [p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)], [p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)]]; const n = cross(a, b), flip = n[0] * c[0] + n[1] * c[1] + n[2] * c[2] < 0; for (const q of f) s.quad(...(flip ? q.reverse() : q), mat); };
// Plain capitals 1 high as thick strokes [x0, y0, x1, y1]
const T = .2, LETTERS = [[0, .72, [[.1, 0, .1, 1], [.1, .9, .5, .9], [.1, .5, .55, .5], [.1, .1, .55, .1], [.52, .84, .52, .56], [.6, .44, .6, .16]]], [.86, .74, [[.1, .14, .1, .86], [.64, .14, .64, .86], [.14, .1, .6, .1], [.14, .9, .6, .9]]], [1.74, .56, [[.1, 0, .1, 1], [.1, .1, .56, .1]]], [2.4, .7, [[.35, 0, .35, 1], [0, .9, .7, .9]]]], LONG = 3.1;
const word = (s, o, right, up, h, mat) => { const n = norm(cross(right, up)); for (const [x, , st] of LETTERS) for (const [a, b, c, d] of st) { const v = a === c, w = T / 2, [b0, d0] = [Math.min(b, d), Math.max(b, d)], q = [[a - (v ? w : 0), b0 - (v ? 0 : w)], [c + (v ? w : 0), b0 - (v ? 0 : w)], [c + (v ? w : 0), d0 + (v ? 0 : w)], [a - (v ? w : 0), d0 + (v ? 0 : w)]]; s.quad(...q.map(([i, j]) => at(o, [right, (x + i - LONG / 2) * h], [up, (j - .5) * h], [n, .001])), mat); } };
const HUB = SPEC.wheelR, REAR = [0, HUB, -SPEC.axle], FRONT = [0, HUB, SPEC.axle], BB = [0, .29, -.1];

/** f takes what turns with the handlebar */
function bicycle(s, f) {
  const seat = [0, .82, -.29], head = [0, .9, .325], low = [0, .76, .37], bar = [0, 1.02, .335];
  limb(s, [BB, seat], [.017], FRAME, 10); limb(s, [seat, at(seat, [norm(sub(seat, BB)), .11])], [.0135], MAT.alloy, 10); limb(s, [at(head, [[0, 1, 0], -.03]), at(seat, [[0, 1, 0], -.03])], [.016], FRAME, 10); limb(s, [low, BB], [.02], FRAME, 10); limb(s, [low, head], [.023], FRAME, 10); limb(f, [head, bar], [.014], MAT.grey, 10);
  for (const g of [1, -1]) { const w = g * .06; limb(s, [[g * .012, .79, -.28], [w, HUB, REAR[2]]], [.009], FRAME, 8); limb(s, [[g * .03, BB[1], BB[2]], [w, HUB, REAR[2]]], [.011], FRAME, 8); limb(f, [[g * .035, .755, .375], [w, .73, .39], [w, .5, .455], [w, HUB, FRONT[2]]], [.015, .015, .013, .01], FRAME, 8);
    limb(f, [[0, 1.02, .335], [g * .1, 1.025, .345], [g * .2, 1.03, .32]], [.012], MAT.grey, 8, [0, 0, 1]); limb(f, [[g * .19, 1.03, .322], [g * .32, 1.03, .285]], [.017], MAT.black, 10); limb(f, [[g * .19, 1.02, .35], [g * .28, 1.005, .345]], [.006], MAT.grey, 6); }
  limb(s, [[-.07, HUB, REAR[2]], [.07, HUB, REAR[2]]], [.016], MAT.grey, 8); limb(f, [[-.07, HUB, FRONT[2]], [.07, HUB, FRONT[2]]], [.016], MAT.grey, 8);
  skin(s, [[-.44, .072, .02], [-.4, .085, .03], [-.32, .062, .027], [-.24, .028, .02], [-.17, .014, .012]].map(([z, a, b]) => [[0, .925, z], [a, 0, 0], [0, b, 0]]), SADDLE, 14);
  for (const [c, a, b, s0] of [[REAR, .15, 3.3, s], [FRONT, .2, 2.5, f]]) { const n = 22, R = .37, p = k => { const t = mix(a, b, k / n); return [0, c[1] + Math.sin(t) * R, c[2] + Math.cos(t) * R]; }; for (let k = 0; k < n; k++) { const q = p(k), r = p(k + 1), d = [.026, 0, 0]; s0.quad(add(q, d), add(r, d), sub(r, d), sub(q, d), FRAME); { const e = v => add(c, mul(sub(v, c), .985)); s0.quad(e(sub(q, d)), e(sub(r, d)), e(add(r, d)), e(add(q, d)), FRAME); } } }
  limb(s, [[-.045, BB[1], BB[2]], [.045, BB[1], BB[2]]], [.024], FRAME, 12); for (const y of [1, -1]) limb(s, [[-.053, BB[1] + y * .088, BB[2]], [-.053, HUB + y * .035, REAR[2]]], [.004], MAT.grey, 5); // chain
  ball(f, [0, .965, .385], [.026, 0, 0], [0, .026, 0], [0, 0, .035], MAT.head, 12); ball(s, [0, .84, -.335], [.02, 0, 0], [0, .026, 0], [0, 0, .016], MAT.tail, 12);
  limb(f, [[.02, 1.02, .35], [.05, .98, .43], [.02, .84, .42], [.03, .72, .4]], [.0035], MAT.black, 5);
}
const U = norm([0, .86, .5]), O = [0, U[2], -U[1]]; // up along his back, and out of it
function box(s) {
  const c = at([0, 1.0, -.3], [U, .335], [O, .325]), W = .215, H = .225, D = .19, a = [W, 0, 0], b = mul(U, H), d = mul(O, D); block(s, c, a, b, d, GREEN);
  const faces = [[at(c, [O, D]), [-1, 0, 0], W], [at(c, [X, W]), O, D], [at(c, [X, -W]), mul(O, -1), D]]; // back, left, right: [middle, reading direction, half width]
  for (const [o, r0, w] of faces) { let r = r0; const n = norm(sub(o, c)); { const k = cross(r, U); if (k[0] * n[0] + k[1] * n[1] + k[2] * n[2] < 0) r = mul(r, -1); }
    for (const y of [.7, -.76]) block(s, at(o, [U, y * H]), mul(r, w), mul(U, .026), mul(n, .002), BAND);
    for (const x of [-.8, .8]) { block(s, at(o, [r, x * w], [n, .004]), mul(r, .013), mul(U, H), mul(n, .004), STRAP); for (const y of [.7, -.76]) block(s, at(o, [r, x * w], [U, y * H], [n, .01]), mul(r, .018), mul(U, .02), mul(n, .006), STRAP); }
    if (process.env.BRANDS !== '0') word(s, at(o, [n, .001]), r, U, w * .42, WHITE); }
  for (const x of [-1, 1]) for (const y of [-1, 1]) limb(s, [at(c, [X, x * W], [U, y * H], [O, -D]), at(c, [X, x * W], [U, y * H], [O, D])], [.007], STRAP, 6); // piping
  for (const x of [-1, 1]) for (const z of [-1, 1]) limb(s, [at(c, [X, x * W], [U, -H], [O, z * D]), at(c, [X, x * W], [U, H], [O, z * D])], [.007], STRAP, 6);
  for (const y of [-1, 1]) limb(s, [at(c, [X, -W], [U, y * H], [O, D]), at(c, [X, W], [U, y * H], [O, D])], [.007], STRAP, 6);
  const top = at(c, [U, H]); limb(s, [at(top, [X, -.07]), at(top, [X, -.055], [U, .035]), at(top, [X, .055], [U, .035]), at(top, [X, .07])], [.009], STRAP, 8, [0, 0, 1]);
  // shoulder straps: over the shoulder, down the chest and back under the arm
  for (const g of [1, -1]) { const P = [[.47, .135, .115], [.555, .095, .125], [.625, .022, .13], [.612, -.068, .13], [.54, -.118, .13], [.46, -.143, .13], [.38, -.146, .135], [.27, -.14, .15], [.19, -.075, .182], [.15, .03, .186], [.14, .135, .165]].map(([u, o, x]) => at([0, 1.0, -.3], [U, u], [O, o], [X, g * x])); skin(s, P.map((p, i) => { const go = norm(sub(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)])), side = norm(at(X, [go, -go[0]])); return [p, mul(side, i > 7 ? .013 : .025), mul(cross(go, side), .008)]; }), STRAP, 10); }
}
const made = f => () => { const m = new Mesh(), s = new Soup(); f(s); s.into(m, 42); return m; };
const none = () => new Soup();
/** Around the middle of the cranks, the left one pointing up. */
export const crank = made(s => { limb(s, [[-.056, 0, 0], [-.05, 0, 0]], [.09], MAT.grey, 24, [0, 0, 1]); limb(s, [[-.09, 0, 0], [.09, 0, 0]], [.015], MAT.alloy, 8); for (const g of [1, -1]) { limb(s, [[g * .08, 0, 0], [g * .088, g * CRANK, 0]], [.011], MAT.alloy, 8); limb(s, [[g * .085, g * CRANK, 0], [g * .12, g * CRANK, 0]], [.007], MAT.alloy, 6); } });
export function wheel() {
  const m = new Mesh(), s = new Soup(), ring = (R, r, mat, n = 40, k = 8) => { const p = (i, j) => { const a = i / n * 2 * Math.PI, b = j / k * 2 * Math.PI, q = R + r * Math.cos(b); return [r * Math.sin(b), q * Math.cos(a), q * Math.sin(a)]; }; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) s.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), mat); };
  ring(.334, .016, MAT.tyre); ring(.314, .009, MAT.alloy, 40, 6); limb(s, [[-.035, 0, 0], [.035, 0, 0]], [.02], MAT.grey, 10);
  for (let k = 0; k < 24; k++) { const a = k / 24 * 2 * Math.PI, b = a + (k % 4 < 2 ? .9 : -.9), x = k % 2 ? .028 : -.028; limb(s, [[x, .019 * Math.cos(b), .019 * Math.sin(b)], [0, .31 * Math.cos(a), .31 * Math.sin(a)]], [.0014], MAT.alloy, 4); }
  s.into(m, 42); return m;
}
/** for tools/traffic/bicycles.mjs: his bicycle without him, */
export const bare = { frame: made(s => bicycle(s, none())), bars: made(s => bicycle(none(), s)) };
/** and his box, in the place it has when he rides */
export const pack = made(s => box(s));
