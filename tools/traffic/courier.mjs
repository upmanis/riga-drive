// Food courier on a bicycle: a man with a full beard and a wrapped turban, green insulated box on his back. He rides in traffic; the game turns his cranks and bends his legs (src/traffic.ts).
// Same axes as the cars: metres, +z forwards, +x his left. Moving parts: PARTS below, each around its own joint. Draw it with: node tools/traffic/preview.mjs courier
// The box says BOLT in plain capitals drawn here, not the company's logo; `BRANDS=0` leaves the word off.
import { MAT, M, Mesh, Soup, add, cross, hex, mix, mixv, mul, norm, sub } from './kit.mjs';
export const SPEC = { id: 'courier', name: 'Bicycle courier', front: .9, rear: .9, axle: .53, track: 0, width: .66, height: 1.86, wheelR: .35, mass: 105, length: 1.8,
  /** joints for the game: hip (x, y, z), lengths of thigh and shin, middle of the cranks (y, z) and their length, foot sideways, ankle above and behind the pedal. With these legs his knee is still bent by some 35 degrees at the bottom, as on a well set saddle */ cycle: { hip: [.088, 1, -.28], thigh: .415, shin: .39, hub: [.29, -.1], crank: .165, foot: [.135, .1, -.085], /** toes down: on average, and how much more behind than in front */ toe: [.25, .18], /** what he steers around: a place on it and its direction */ head: [[0, .9, .325], [0, .9521, -.306]], /** shoulder and wrist, lengths between them, and the way his elbows point */ arm: { shoulder: [.175, 1.4322, -.0486], wrist: [.262, 1.075, .245], upper: .3, fore: .275, out: [.7, -.7, -.2] } } };
const cloth = c => [M.RUBBER, hex(c).map(v => v * .55), [0, 0]];
const SKIN = cloth('#87563a'), LIP = cloth('#6b3d30'), BEARD = cloth('#17120f'), EYE = cloth('#f2ece4'), /** white cloth that the game dyes: each courier has colours of his own (src/traffic.ts) */ dyed = v => [M.RUBBER, [v * .55, v * .55, v * .55], [1, 0]], TURBAN = dyed(1), FOLD = dyed(.8), JACKET = dyed(1), COLLAR = dyed(.75), TROUSERS = cloth('#26324a'), SHOE = cloth('#1c1d20'), SOLE = cloth('#e6e4de'), GREEN = cloth('#27c24c'), STRAP = cloth('#4fe07c'), BAND = cloth('#a9aaa6'), WHITE = cloth('#ffffff'), FRAME = MAT.paint(hex('#24272b')), SADDLE = cloth('#7a4526');
const len = v => Math.hypot(...v), X = [1, 0, 0], at = (o, ...p) => p.reduce((s, [v, k]) => add(s, mul(v, k)), o);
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
/** Middle joint of an arm or leg of lengths l1, l2, bent towards `to`. */
const bend = (a, b, l1, l2, to) => { const d = sub(b, a), l = Math.min(len(d), l1 + l2 - .001), u = norm(d), k = (l1 * l1 - l2 * l2 + l * l) / 2 / l, h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), dt = to[0] * u[0] + to[1] * u[1] + to[2] * u[2]; return at(a, [u, k], [norm(at(to, [u, -dt])), h]); };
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
function rider(s, jacket, turban, hands) {
  const hip = [0, 1.0, -.3], up = k => at(hip, [U, k]);
  for (const g of [1, -1]) {
    const m = (a, b, t) => mixv(a, b, t);
    const sh = at(up(.5), [X, g * .175]), wrist = [g * .262, 1.075, .245], elbow = bend(sh, wrist, .3, .275, [g * .7, -.7, -.2]);
    limb(jacket, [at(sh, [X, -g * .05], [U, .005]), at(sh, [X, g * .01]), m(sh, elbow, .06)], [.06, .068, .055], JACKET, 14); // the arms themselves are parts, below
    limb(hands, [m(elbow, wrist, .9), wrist, [g * .262, 1.062, .28]], [.026, .029, .034], SKIN, 10); ball(hands, [g * .26, 1.043, .305], [.045, 0, -g * .012], [0, .026, 0], [0, 0, .035], SKIN, 12); // fist on the grip
    for (let k = 0; k < 4; k++) { const x = g * (.228 + k * .021), z = .322 - k * .006; limb(hands, [[x, 1.055, z], [x, 1.04, z + .018], [x, 1.015, z + .01], [x, 1.01, z - .01]], [.0105], SKIN, 7); } limb(hands, [[g * .232, 1.045, .285], [g * .212, 1.03, .3], [g * .205, 1.015, .315]], [.012], SKIN, 7);
  }
  const body = [[-.09, .13, .1], [-.03, .16, .125], [.06, .158, .122], [.2, .16, .116], [.34, .182, .122], [.45, .182, .11], [.52, .14, .085], [.565, .07, .062]]; skin(jacket, body.map(([k, a, b]) => [at(up(k), [O, -.01]), [a, 0, 0], mul(O, b)]), JACKET, 24);
  limb(jacket, [at(up(.55), [O, -.01]), at(up(.59), [O, -.02])], [.069, .064], COLLAR, 16);
  const H = [0, 1.665, .075], nod = .12, hy = [0, Math.cos(nod), Math.sin(nod)], hz = [0, -Math.sin(nod), Math.cos(nod)], q = (x, y, z) => at(H, [X, x], [hy, y], [hz, z]);
  limb(s, [up(.53), at(up(.6), [O, -.02]), q(0, -.05, -.015)], [.055, .052, .052], SKIN, 14);
  skin(s, [[-.112, .03, .03, .035], [-.095, .05, .055, .025], [-.06, .064, .078, .013], [-.02, .072, .09, .004], [.03, .076, .096, 0], [.075, .072, .092, -.002], [.11, .05, .07, -.004]].map(([y, a, b, z]) => [q(0, y, z), [a, 0, 0], mul(hz, b)]), SKIN, 22);
  // face: nose, eyes with lids and brows, ears, beard with moustache
  skin(s, [[.022, .008, .008, .092], [0, .011, .013, .098], [-.02, .016, .018, .101], [-.031, .013, .012, .099]].map(([y, a, b, z]) => [q(0, y, z), [a, 0, 0], mul(hz, b)]), SKIN, 10);
  for (const g of [1, -1]) { ball(s, q(g * .029, .017, .083), [.0125, 0, 0], mul(hy, .0065), mul(hz, .009), EYE, 10); ball(s, q(g * .028, .017, .0885), [.0055, 0, 0], mul(hy, .006), mul(hz, .0045), BEARD, 8); limb(s, [q(g * .013, .034, .094), q(g * .03, .039, .09), q(g * .047, .032, .079)], [.004, .005, .003], BEARD, 6); ball(s, q(g * .077, .0, -.005), [.009, 0, 0], mul(hy, .03), mul(hz, .018), SKIN, 10); limb(s, [q(0, -.037, .102), q(g * .018, -.041, .098), q(g * .037, -.053, .083)], [.0075, .0085, .004], BEARD, 8); }
  ball(s, q(0, -.052, .092), [.019, 0, 0], mul(hy, .006), mul(hz, .008), LIP, 10);
  skin(s, [[-.165, .018, .02, .052], [-.145, .042, .042, .045], [-.115, .061, .064, .033], [-.085, .072, .079, .019], [-.062, .0755, .08, .011]].map(([y, a, b, z]) => [q(0, y, z), [a, 0, 0], mul(hz, b)]), BEARD, 20);
  for (const g of [1, -1]) limb(s, [q(g * .069, .035, .02), q(g * .0715, .0, .024), q(g * .07, -.035, .028), q(g * .064, -.07, .035)], [.006, .009, .013, .016], BEARD, 10);
  // turban: a full crown, then long folds that rise from the ears and cross over the forehead
  ball(turban, q(0, .095, -.016), [.108, 0, 0], mul(hz, .122), mul(hy, .1), TURBAN, 26, -.5, 1, 12);
  for (let k = 0; k < 6; k++) for (const g of [1, -1]) { const n = 34, tilt = g * (.34 - k * .035), y0 = .052 + k * .02, r = [1.0, 1.04, 1.03, .97, .87, .72][k] * (g > 0 ? 1 : .975), p = [], w = []; for (let j = 0; j <= n; j++) { const t = -Math.PI / 2 + j / n * 2 * Math.PI, c = Math.cos(t), d = Math.sin(t); p.push(q(.102 * r * c, y0 + tilt * .115 * c + .012 * d, -.014 + .117 * r * d)); w.push(.0165); } limb(turban, p, w, (k + (g > 0)) % 2 ? TURBAN : FOLD, 10, hy); }
}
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
  for (const g of [1, -1]) { const P = [[.47, .125, .1], [.545, .06, .1], [.55, -.02, .105], [.5, -.09, .115], [.4, -.132, .125], [.28, -.128, .14], [.2, -.085, .166], [.16, .0, .176], [.14, .13, .165]].map(([u, o, x]) => at([0, 1.0, -.3], [U, u], [O, o], [X, g * x])); skin(s, P.map((p, i) => { const go = norm(sub(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)])), side = norm(at(X, [go, -go[0]])); return [p, mul(side, i > 5 ? .013 : .025), mul(cross(go, side), .008)]; }), STRAP, 10); }
}
const made = f => () => { const m = new Mesh(), s = new Soup(); f(s); s.into(m, 42); return m; };
const none = () => new Soup();
/** Everything that does not move against the frame: bicycle, rider down to the hips and without arms, box. */
export const body = made(s => { bicycle(s, none()); rider(s, none(), none(), none()); box(s); });
const jacket = made(s => rider(none(), s, none(), none())), turban = made(s => rider(none(), none(), s, none())), /** fork, mudguard, lamp and handlebar with his hands on it */ bars = made(s => { bicycle(none(), s); rider(none(), none(), none(), s); });
const { thigh, shin, crank: CRANK, foot: FOOT, hip: HIP, toe: TOE, arm: ARM, head: HEAD } = SPEC.cycle, down = (l, k) => [0, -l * k, 0];
/** Around the middle of the cranks, the left one pointing up. */
export const crank = made(s => { limb(s, [[-.056, 0, 0], [-.05, 0, 0]], [.09], MAT.grey, 24, [0, 0, 1]); limb(s, [[-.09, 0, 0], [.09, 0, 0]], [.015], MAT.alloy, 8); for (const g of [1, -1]) { limb(s, [[g * .08, 0, 0], [g * .088, g * CRANK, 0]], [.011], MAT.alloy, 8); limb(s, [[g * .085, g * CRANK, 0], [g * .12, g * CRANK, 0]], [.007], MAT.alloy, 6); } });
/** From the hip down, from the knee down, and the shoe around the middle of its pedal. The same for both sides. */
const upper = made(s => limb(s, [[0, .03, 0], down(thigh, .1), down(thigh, .35), down(thigh, .7), down(thigh, 1), down(thigh, 1.05)], [.075, .098, .09, .072, .061, .04], TROUSERS, 16)), lower = made(s => { limb(s, [[0, .035, 0], down(shin, .03), down(shin, .3), down(shin, .7), down(shin, .92)], [.042, .06, .06, .048, .047], TROUSERS, 16); limb(s, [down(shin, .88), down(shin, 1.03)], [.036, .038], SOLE, 10); });
/** sleeves, from the shoulder and from the elbow down */
const sleeve = made(s => limb(s, [[0, .045, 0], [0, .025, 0], down(ARM.upper, .06), down(ARM.upper, .35), down(ARM.upper, .8), down(ARM.upper, 1), down(ARM.upper, 1.1)], [.03, .055, .067, .06, .052, .051, .034], JACKET, 14)), cuff = made(s => limb(s, [[0, .034, 0], [0, .015, 0], down(ARM.fore, .06), down(ARM.fore, .4), down(ARM.fore, .95)], [.034, .049, .051, .046, .036], JACKET, 14));
const shoe = made(s => { block(s, [0, 0, 0], [.045, 0, 0], [0, .011, 0], [0, 0, .04], MAT.black); const f = [0, .02, 0]; skin(s, [[-.125, .03, .03, .03], [-.1, .04, .045, .042], [-.04, .042, .048, .047], [.04, .046, .034, .032], [.1, .046, .026, .024], [.145, .022, .014, .014]].map(([z, a, b, y]) => [at(f, [[0, 1, 0], y + .012], [[0, 0, 1], z]), [a, 0, 0], [0, b, 0]]), SHOE, 14); skin(s, [[-.13, .028], [-.1, .042], [.05, .049], [.11, .045], [.15, .018]].map(([z, a]) => [at(f, [[0, 1, 0], .003], [[0, 0, 1], z]), [a, 0, 0], [0, .012, 0]]), SOLE, 14); });
/** [name of the model in the game, its shape, how many], in the order in which src/traffic.ts places them */
export const PARTS = [['trj_', jacket, 1], ['tru_', turban, 1], ['trh_', bars, 1], ['trw_', () => wheel(), 2], ['trc_', crank, 1], ['trt_', upper, 2], ['trs_', lower, 2], ['trf_', shoe, 2], ['tra_', sleeve, 2], ['tre_', cuff, 2]];
SPEC.parts = PARTS.map(([name, , n]) => [name, n]);
/** The whole of him in one piece, for the preview. */
export function whole(turn = .9, steer = +(process.env.STEER ?? 0), dye = { jacket: hex('#2b3038'), turban: hex('#e8871e') }) {
  const m = body(), put = (part, o, y, x = X) => { const z = cross(x, y), c = part === jacket || part === sleeve || part === cuff ? dye.jacket : part === turban ? dye.turban : [1, 1, 1], t = v => [0, 1, 2].map(k => x[k] * v[0] + y[k] * v[1] + z[k] * v[2]), n0 = m.n, p = part(); for (let k = 0; k < p.v.length; k += 14) { const v = p.v.slice(k, k + 14); m.v.push(...add(o, t(v)), ...t(v.slice(3, 6)), ...v.slice(6, 8), ...c.map((q, k) => q * v[8 + k]), ...v.slice(11)); } m.i.push(...p.i.map(i => i + n0)); };
  put(jacket, [0, 0, 0], [0, 1, 0]); put(turban, [0, 0, 0], [0, 1, 0]); const [o, a] = HEAD, round = v => at(mul(v, Math.cos(steer)), [cross(a, v), Math.sin(steer)], [a, (a[0] * v[0] + a[1] * v[1] + a[2] * v[2]) * (1 - Math.cos(steer))]); put(bars, sub(o, round(o)), round([0, 1, 0]), round(X)); put(crank, BB, [0, Math.cos(turn), Math.sin(turn)]);
  for (const g of [1, -1]) { const e = [g * FOOT[0], BB[1] + g * Math.cos(turn) * CRANK, BB[2] + g * Math.sin(turn) * CRANK], toe = TOE[0] - g * Math.sin(turn) * TOE[1], sole = [0, Math.cos(toe), Math.sin(toe)], ankle = at(e, [sole, FOOT[1]], [cross(X, sole), FOOT[2]]), h = [g * HIP[0], HIP[1], HIP[2]], knee = bend(h, ankle, thigh, shin, [g * .1, .2, 1]), leg = (part, a, b) => { const y = norm(sub(a, b)); put(part, a, y, norm(at(X, [y, -y[0]]))); }; leg(upper, h, knee); leg(lower, knee, ankle); const sh = [g * ARM.shoulder[0], ...ARM.shoulder.slice(1)], w = add(o, round(sub([g * ARM.wrist[0], ...ARM.wrist.slice(1)], o))), elbow = bend(sh, w, ARM.upper, ARM.fore, [g * ARM.out[0], ARM.out[1], ARM.out[2]]); leg(sleeve, sh, elbow); leg(cuff, elbow, w); put(shoe, e, sole); }
  return m;
}
export function wheel() {
  const m = new Mesh(), s = new Soup(), ring = (R, r, mat, n = 40, k = 8) => { const p = (i, j) => { const a = i / n * 2 * Math.PI, b = j / k * 2 * Math.PI, q = R + r * Math.cos(b); return [r * Math.sin(b), q * Math.cos(a), q * Math.sin(a)]; }; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) s.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), mat); };
  ring(.334, .016, MAT.tyre); ring(.314, .009, MAT.alloy, 40, 6); limb(s, [[-.035, 0, 0], [.035, 0, 0]], [.02], MAT.grey, 10);
  for (let k = 0; k < 24; k++) { const a = k / 24 * 2 * Math.PI, b = a + (k % 4 < 2 ? .9 : -.9), x = k % 2 ? .028 : -.028; limb(s, [[x, .019 * Math.cos(b), .019 * Math.sin(b)], [0, .31 * Math.cos(a), .31 * Math.sin(a)]], [.0014], MAT.alloy, 4); }
  s.into(m, 42); return m;
}
/** for tools/traffic/bicycles.mjs: his bicycle without him, */
export const bare = { frame: made(s => bicycle(s, none())), bars: made(s => bicycle(none(), s)) };
/** and what is left of him without it: the box, the head on its neck, both in the places they have when he rides, and a hand that hangs down from the wrist */
export const pack = made(s => box(s));
export const head = made(s => rider(s, none(), none(), none()));
export const hand = made(s => {
  limb(s, [[0, .03, 0], [0, -.02, 0], [0, -.05, .004]], [.026, .027, .03], SKIN, 10);
  ball(s, [0, -.075, .006], [.02, 0, 0], [0, 0, .038], [0, .045, 0], SKIN, 12);
  for (let k = 0; k < 4; k++) limb(s, [[0, -.1, .032 - k * .018], [0, -.135, .034 - k * .017], [0, -.16, .026 - k * .014]], [.0105, .0095, .008], SKIN, 7);
  limb(s, [[0, -.05, .03], [0, -.085, .052], [0, -.112, .055]], [.012, .0105, .008], SKIN, 7);
});
