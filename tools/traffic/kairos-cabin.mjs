// The cabin of the Kairos V12, our own design: tan leather with a black upper dashboard, low bucket seats with a waist like the hourglass of the emblem and
// pleats across, a hexagonal binnacle, a console with an aluminium lever. Metres, in the coordinates of the car. furnish() is given to openDoors() in
// doors.mjs as cabin.furnish, panel() draws the inside of the doors and is called in DOORS.more, see kairosv12.mjs.
import { M, MAT, Soup, cross, curve, mix, smooth, sub } from './kit.mjs';
import { letters } from './badges.mjs';
import { bar, disc, face, frame, loft, slab } from './gclass-seats.mjs';

const R = M.RUBBER, tone = (...c) => [R, c, [0, 0]], F2 = Math.PI * 2;
export const TAN = tone(.33, .175, .078), BLACK = tone(.024, .0235, .024);
const DEEP = tone(.25, .128, .055), SEAM = tone(.13, .064, .026), CARPET = tone(.085, .047, .024), SOFT = tone(.045, .044, .045);
const GLOSSY = [M.TLAMP, [.012, .012, .013], [0, 0]], ALU = [M.METAL, [.4, .4, .41], [0, 0]], SATIN = [M.CHROME, [.42, .42, .43], [0, 0]];
const DIAL = tone(.008, .008, .009), INK = tone(.62, .62, .58), NEEDLE = tone(.75, .16, .015), REDLINE = tone(.5, .02, .015);
const rect = (x, y, X, Y) => [[x, y], [X, y], [X, Y], [x, Y]];
const hexagon = (u, v, r, k = 1) => Array.from({ length: 6 }, (_, i) => [u + Math.cos(i / 6 * F2) * r, v + Math.sin(i / 6 * F2) * r * k]);
/** a rectangle with cut corners */
const chamfer = (x, y, X, Y, c) => [[x + c, y], [X - c, y], [X, y + c], [X, Y - c], [X - c, Y], [x + c, Y], [x, Y - c], [x, y + c]];

/** the emblem: a small hourglass in a ring, silver on black; at(u, v, depth) */
function hourglass(s, at, r, n = 18) {
  const out = sub(at(0, 0, 1), at(0, 0, 0));
  frame(s, at, disc(0, 0, r, n), disc(0, 0, r * .86, n), 0, .0025, .001, SATIN);
  face(s, disc(0, 0, r * .86, n).map(p => at(...p, .001)), out, GLOSSY);
  for (const g of [1, -1]) face(s, [[-.44, .56 * g], [.44, .56 * g], [.075, 0], [-.075, 0]].map(([u, v]) => at(u * r, v * r, .0022)), out, SATIN);
}

/** Leather with pleats across: w(t): half its width, spot(u, t, h): the place, h above it, t from 0 to 1; n: how many */
function pleats(s, spot, w, n, up, mat = TAN) {
  const over = [-1.03, -.93, -.45, 0, .45, .93, 1.03], high = [0, .7, 1, 1, 1, .7, 0], along = [[0, 0], [.2, .0085], [.72, .0095]];
  const rows = [];
  for (let k = 0; k < n; k++) for (const [a, h] of along) rows.push([(k + a) / n, h]);
  rows.push([1, 0]);
  const edge = (j, i) => i % 6 && j && j + 1 < rows.length ? .001 : -.004; // goes down into the leather round it
  const grid = rows.map(([t, h], j) => over.map((u, i) => spot(u * w(t), t, edge(j, i) + h * high[i])));
  const o = grid[0][2], q3 = cross(sub(grid[0][3], o), sub(grid.at(-1)[2], o));
  const turned = q3[0] * up[0] + q3[1] * up[1] + q3[2] * up[2] < 0; // all faces the same way round, also those at the ends of a pleat
  for (let j = 0; j + 1 < grid.length; j++) for (let i = 0; i + 1 < over.length; i++) {
    const q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]];
    s.quad(...(turned ? q.reverse() : q), mat);
  }
}

/** a seat as low as the roof asks for; sy: height of the cushion under the hips, sz: where the hips are */
function seat(s, x, sy, sz, floor) {
  const g = Math.sign(x);
  // rails and base
  for (const o of [-.17, .17]) loft(s, [floor, floor + .02].map(y => rect(x + o - .016, sz - .16, x + o + .016, sz + .3).map(([a, b]) => [a, y, b])), BLACK);
  loft(s, [[floor + .006, .2], [sy - .03, .228]].map(([y, w]) => rect(-w, -.12, w, .25).map(([u, v]) => [x + u, y, sz + v])), BLACK, [0, 0]);
  // cushion from the back to the front: [z, half width, height of the middle, how much higher the sides are, depth]
  const cushion = [[-.15, .21, -.004, .02, .04], [-.05, .235, -.01, .05, .042], [.06, .246, .0, .062, .048], [.16, .246, .026, .056, .066],
    [.25, .236, .052, .034, .085], [.285, .222, .046, .014, .075], [.303, .205, .018, 0, .04]];
  const low = curve(cushion.map(([z, , up]) => [z, up])), wide = curve(cushion.map(([z, w]) => [z, w]));
  loft(s, cushion.map(([z, w, up, side, deep]) => [[-.9, -deep], [-1, -deep * .5], [-1, side * .5], [-.95, side * .93], [-.86, side],
    [-.74, side * .6], [-.62, 0], [.62, 0], [.74, side * .6], [.86, side], [.95, side * .93], [1, side * .5], [1, -deep * .5], [.9, -deep]]
    .map(([u, v]) => [x + u * w, sy + up + v, sz + z])), (i, j) => i === 6 && j > 0 && j < 5 ? null : i === 5 || i === 7 ? DEEP : TAN);
  const c0 = -.05, c1 = .283;
  pleats(s, (u, t, h) => { const z = mix(c0, c1, t); return [x + u, sy + low(z) + h, sz + z]; }, t => wide(mix(c0, c1, t)) * .62, 6, [0, 1, 0]);

  // back rest: [height, half width, how far the sides stand forward, thickness]: wide at the hips and the shoulders, a waist between
  const back = [[-.05, .185, .015, .07], [.03, .222, .055, .09], [.13, .24, .082, .1], [.24, .222, .074, .1], [.33, .2, .052, .095], [.41, .204, .044, .09],
    [.47, .198, .03, .085], [.51, .172, .012, .075], [.53, .14, 0, .06]];
  const lean = y => sz - .082 - y * .613;
  loft(s, back.map(([y, w, side, d]) => [[-1, side * .4], [-.96, side * .92], [-.87, side], [-.74, side * .55], [-.63, 0], [.63, 0], [.74, side * .55],
    [.87, side], [.96, side * .92], [1, side * .4], [1, -d * .45], [.86, -d], [-.86, -d], [-1, -d * .45]].map(([u, v]) => [x + u * w, sy + y, lean(y) + v])),
  (i, j) => i === 4 && j > 0 && j < 7 ? null : i > 9 && i < 13 ? BLACK : i === 3 || i === 5 ? DEEP : TAN);
  const b0 = .03, b1 = .51, w = curve(back.map(([y, v]) => [y, v]));
  pleats(s, (u, t, h) => { const y = mix(b0, b1, t); return [x + u, sy + y, lean(y) + h]; }, t => w(mix(b0, b1, t)) * .63, 8, [0, .5, 1]);
  // head rest: a pad on two short posts, more upright than the back so that it reaches the head
  const face0 = y => sz - .362 - (y - .7) * .22;
  for (const o of [-.045, .045]) bar(s, [[x + o, sy + .5, lean(.5) - .04], [x + o, sy + .59, face0(.59) - .045]], .007, SATIN, { n: 5, side: [1, 0, 0] });
  loft(s, [[.57, .1, -.014], [.582, .122, 0], [.645, .117, .006], [.72, .127, .004], [.752, .118, -.006], [.766, .095, -.022]].map(([y, v, f]) =>
    [[-.8, f], [0, f + .003], [.8, f], [1, f - .022], [.94, f - .052], [.5, f - .064], [-.5, f - .064], [-.94, f - .052], [-1, f - .022]]
      .map(([u, d]) => [x + u * v, sy + y, face0(y) + d])), i => i > 3 && i < 7 ? BLACK : TAN);
  const mark = (u, v, d) => [x + u, sy + .66 + v, face0(.66 + v) + .0095 + d];
  for (const e of [1, -1]) face(s, [[-.012, e * .013], [.012, e * .013], [.0025, 0], [-.0025, 0]].map(([u, v]) => mark(u, v, .002)), [0, .3, 1], SEAM);
  // seam round the middle of the back, belt lock, knob for the back rest
  bar(s, [[x - g * .245, sy - .04, sz - .12], [x - g * .245, sy + .06, sz - .09]], .011, BLACK, { n: 5, side: [1, 0, 0] });
  slab(s, (u, v, d) => [x - g * .245 + u, sy + .06 + d, sz - .09 + v], rect(-.012, -.018, .012, .018), 0, .014, tone(.36, .02, .02), .003);
  slab(s, (u, v, d) => [x + g * (.222 + d), sy + .035 + v, sz - .12 + u], disc(0, 0, .026, 10), 0, .022, BLACK, .005);
}

/** round gauge; at(u, v, depth) in the plane of the instruments. from, to: ends of its scale, value: the needle, red: where the red part begins, 0 to 1 */
function gauge(s, at, u0, v0, r, n, marks, value, red = 2) {
  const out = sub(at(0, 0, 1), at(0, 0, 0)), a0 = 3.95, a1 = -.81, P = (a, q, d) => at(u0 - Math.cos(a) * q, v0 + Math.sin(a) * q, d); // u runs to the left
  frame(s, at, disc(u0, v0, r, n), disc(u0, v0, r * .9, n), 0, .006, .001, SATIN, BLACK);
  face(s, disc(u0, v0, r * .9, n).map(p => at(...p, .001)), out, DIAL);
  for (let k = 0; k <= marks; k++) {
    const t = k / marks, a = mix(a0, a1, t), w = (k % 2 ? .012 : .022) * (r > .03 ? 1 : 1.8), l = k % 2 ? .77 : .7;
    face(s, [P(a - w, r * .84, .002), P(a + w, r * .84, .002), P(a + w, r * l, .002), P(a - w, r * l, .002)], out, t >= red ? REDLINE : INK);
  }
  if (red < 1) for (let k = 0; k < 3; k++) {
    const a = mix(a0, a1, mix(red, 1, k / 3)), b = mix(a0, a1, mix(red, 1, (k + 1) / 3));
    face(s, [P(a, r * .89, .0018), P(b, r * .89, .0018), P(b, r * .85, .0018), P(a, r * .85, .0018)], out, REDLINE);
  }
  const a = mix(a0, a1, value), e = r * .035;
  face(s, [P(a + 1.57, e, .0035), P(a, r * .78, .0035), P(a - 1.57, e, .0035), P(a + 3.14, r * .2, .0035)], out, NEEDLE);
  slab(s, at, disc(u0, v0, r * .13, 8), .0015, .005, BLACK, .001);
}

function steering(s, [x, y, z], r, post) {
  const S = .378, C = Math.sqrt(1 - S * S), at = (u, v, d = 0) => [x + u, y + v * C + d * S, z + v * S - d * C], n = sub(at(0, 0, 1), at(0, 0)), N = 36;
  const rim = Array.from({ length: N }, (_, k) => at(Math.cos(k / N * F2) * r, Math.sin(k / N * F2) * r));
  bar(s, rim, .0152, BLACK, { n: 8, side: n, shut: true });
  // three flat spokes, narrow in the middle, each with a round hole
  for (const a of [0, Math.PI, Math.PI * 1.5]) {
    const turn = (u, v, d) => at(Math.cos(a) * u - Math.sin(a) * v, Math.sin(a) * u + Math.cos(a) * v, d - .016 + .012 * smooth(.05, r, u));
    const l = [[.04, -.022], [.085, -.0125], [.12, -.0125], [r - .008, -.019], [r - .008, .019], [.12, .0125], [.085, .0125], [.04, .022]];
    slab(s, turn, l, -.0035, .002, ALU, .0015, [1, 1]);
    slab(s, turn, disc(.103, 0, .0068, 10), .0019, .0025, BLACK);
  }
  // the boss: a leather cushion with the emblem
  loft(s, [[.05, -.04], [.054, -.01], [.05, .004], [.038, .012]].map(([q, d]) => disc(0, 0, q, 20).map(p => at(...p, d))), BLACK, [0, 1]);
  hourglass(s, (u, v, d) => at(u, v, d + .0118), .027);
  for (const g of [1, -1]) bar(s, [at(g * .03, -.012, -.06), at(g * .11, .004, -.062), at(g * .155, .012, -.05)], // stalks
    i => i > 1 ? .0085 : .0055, BLACK, { n: 6, side: n });
  bar(s, [at(0, 0, -.035), post], i => i ? .05 : .038, BLACK, { n: 10, side: [1, 0, 0] });
}

function dash(s, m, C) {
  const H = C.half, wx = C.wheel[0], W = .74, cowl = C.cowl ?? (x => .97 - .4 * (x / .75) ** 2);
  // [z, height]: from the windscreen over the black roll, in below it, down the tan face, under the knee roll to the pedals
  const SEC = [[W, .79], [.64, .793], [.545, .787], [.5, .774], [.482, .754], [.488, .737], [.508, .728], [.505, .7], [.488, .655], [.478, .625], [.482, .6],
    [.503, .584], [.62, .56], [.76, .5]];
  const X = [-H, -.66, -.55, -.45, -.3, -.12, .12, .3, .45, .55, .66, H], back = x => .05 * Math.max(0, Math.abs(x) - .45) / (H - .45);
  const end = x => Math.max(cowl(x), .57 + back(x)); // the glass stands further back at the sides
  const at = (x, [z, y]) => [x, y, z === W ? end(x) : Math.min(z + back(x), y > .74 ? end(x) - .01 * (z - .4) : 9)];
  for (let i = 0; i + 1 < X.length; i++) for (let k = 0; k + 1 < SEC.length; k++) {
    face(s, [at(X[i], SEC[k]), at(X[i + 1], SEC[k]), at(X[i + 1], SEC[k + 1]), at(X[i], SEC[k + 1])], k < 5 ? [0, 1, -.6] : k < 9 ? [0, .1, -1] : [0, -1, -.6],
      k < 6 || k > 10 ? BLACK : TAN);
  }
  for (let i = 0; i + 1 < X.length; i++) { // up to the lower edge of the glass
    const [a, b] = [X[i], X[i + 1]];
    const strip = [[a, .79, end(a)], [b, .79, end(b)], [b, .815, end(b) + .004], [a, .815, end(a) + .004]];
    for (const e of [1, -1]) face(s, strip.map(([x, y, z]) => [x, y, z - e * .0006]), [0, .2 * e, -e], BLACK); // also seen through the windscreen
  }
  for (const g of [1, -1]) for (let k = 1; k + 1 < SEC.length; k++) face(s, [at(g * H, SEC[0]), at(g * H, SEC[k]), at(g * H, SEC[k + 1])], [g, 0, 0], BLACK);
  bar(s, [[-H + .01, .731, .537], [-.45, .731, .499], [.45, .731, .499], [H - .01, .731, .537]], .0032, SATIN, { n: 5 }); // the line between black and tan

  // binnacle: a hexagonal hood that rises towards the driver
  const hood = (u, v, d) => [wx + u, .745 + v * (.42 + d * 2.9), W - .055 - d], deep = W - .055 - .455;
  const OUT = [[-.2, 0], [.2, 0], [.212, .052], [.168, .124], [-.168, .124], [-.212, .052]];
  const IN = [[-.184, .008], [.184, .008], [.198, .051], [.16, .113], [-.16, .113], [-.198, .051]];
  frame(s, hood, OUT, IN, 0, deep, deep - .055, BLACK);
  const plane = (u, v, d) => hood(u, v / (.42 + (deep - .05) * 2.9), deep - .05 + d + v * .12); // leans a little away from the driver
  face(s, IN.map(p => hood(...p, deep - .055)), [0, 0, -1], SOFT);
  gauge(s, plane, .058, .066, .046, 22, 16, .12, .82);
  gauge(s, plane, -.058, .066, .046, 22, 16, .02);
  for (const [k, [u, v]] of [[.136, .09], [.139, .044], [-.136, .09], [-.139, .044]].entries()) gauge(s, plane, u, v, .0205, 14, 4, [.45, .6, .38, .7][k]);
  [REDLINE, tone(.03, .3, .06), NEEDLE].forEach((mat, k) => { // warning lights
    face(s, rect(-.004, .034 + k * .012, .004, .04 + k * .012).map(p => plane(...p, .002)), [0, 0, -1], mat);
  });

  // air vents: slim, with cut corners, three blades each
  const vent = (x, y, z, w) => {
    const p = (u, v, d) => [x + u, y + v, z - d], o = chamfer(-w, -.017, w, .017, .007), i = chamfer(-w + .005, -.0125, w - .005, .0125, .005);
    frame(s, p, o, i, -.02, .012, .0, BLACK);
    face(s, i.map(q => p(...q, 0)), [0, 0, -1], MAT.dark);
    const l = w - .006;
    for (const v of [-.0062, 0, .0062]) {
      face(s, [p(-l, v - .0014, .0095), p(l, v - .0014, .0095), p(l, v + .0014, .002), p(-l, v + .0014, .002)], [0, .5, -1], SOFT);
    }
  };
  for (const g of [1, -1]) {
    vent(g * .052, .7, .4985, .046);
    vent(g * (H - .085), .698, .531, .05);
  }
  // passenger: name plate, glove box with its lock
  letters(m, (u, v, h) => [-.34 - u, .706 + v, .5035 - h], 'KAIROS V12', .0125, { wide: .13, bold: .16, mat: SATIN });
  slab(s, (u, v, d) => [u, .592 + v, .4865 + v * .24 - d], chamfer(-.56, .016, -.15, .09, .012), -.01, .0135, TAN, .004);
  slab(s, (u, v, d) => [u, .592 + v, .4865 + v * .24 - d], chamfer(-.385, .07, -.325, .082, .004), .012, .019, SATIN, .002);
}

/** centre: a black panel that slopes from the dashboard to the console, and the console between the seats */
function centre(s, m, C) {
  const F = C.floor, w = .102, TOP = [[.485, .675], [.335, .465], [.27, .428], [.0, .412], [-.2, .405], [C.back + .02, .405]];
  for (let k = 0; k + 1 < TOP.length; k++) {
    const [[z, y], [Z, Y]] = [TOP[k], TOP[k + 1]];
    face(s, [[-w + .012, y, z], [w - .012, y, z], [w - .012, Y, Z], [-w + .012, Y, Z]], [0, 1, -.3], k < 3 ? BLACK : TAN);
    for (const g of [1, -1]) {
      face(s, [[g * (w - .012), y, z], [g * w, y - .01, z], [g * w, Y - .01, Z], [g * (w - .012), Y, Z]], [g, 1, 0], k < 3 ? BLACK : TAN);
      face(s, [[g * w, y - .01, z], [g * w, Y - .01, Z], [g * (w + .012), F, Z], [g * (w + .012), F, z]], [g, 0, 0], TAN);
    }
  }
  for (const g of [1, -1]) face(s, [[g * w, .665, .485], [g * (w + .012), F, .485], [g * (w + .012), F, .8], [g * w, .58, .8]], [g, 0, 0], CARPET);
  // on the slope: a radio with its keys, below it two hexagonal knobs for the heating
  const [a, b] = TOP, L = Math.hypot(a[0] - b[0], a[1] - b[1]), e = [(a[0] - b[0]) / L, (a[1] - b[1]) / L];
  const slope = (u, v, d) => [u, b[1] + e[1] * v + e[0] * d, b[0] + e[0] * v - e[1] * d];
  slab(s, slope, chamfer(-.08, .168, .08, .22, .005), 0, .005, GLOSSY, .002);
  face(s, rect(-.034, .195, .034, .212).map(p => slope(...p, .0056)), [0, 1, -1], tone(.03, .07, .05));
  for (let k = 0; k < 6; k++) slab(s, slope, rect(-.0355 + k * .012, .177, -.0265 + k * .012, .184), .005, .0075, SOFT);
  for (const g of [1, -1]) slab(s, slope, disc(g * .06, .194, .0115, 12), .005, .017, SATIN, .002);
  for (const g of [1, -1]) {
    slab(s, slope, disc(g * .046, .11, .026, 16), 0, .003, SATIN, .001);
    slab(s, slope, hexagon(g * .046, .11, .02), .003, .018, BLACK, .003);
    face(s, rect(g * .046 - .0012, .116, g * .046 + .0012, .126).map(p => slope(...p, .0186)), [0, 1, -1], INK);
  }
  for (const u of [-.018, 0, .018]) slab(s, slope, rect(u - .0055, .055, u + .0055, .069), 0, .005, u ? SOFT : REDLINE, .001);

  // gear lever: a hexagonal aluminium plate, a leather ring, a bare lever with a hexagonal knob
  const lie = (z, y, k = 0) => (u, v, d) => [u, y + d + k * v, z + v], zg = .155, plate = lie(zg, .4215, .058);
  slab(s, plate, hexagon(0, 0, .076, .86), 0, .005, ALU, .002);
  loft(s, [[.043, .005], [.04, .013], [.027, .017], [.016, .034]].map(([q, d]) => disc(0, 0, q, 16).map(p => plate(...p, d))), BLACK);
  for (let k = 0; k < 6; k++) slab(s, plate, disc(Math.cos((k + .5) / 6 * F2) * .056, Math.sin((k + .5) / 6 * F2) * .049, .0034, 6), .005, .0072, SATIN);
  const lever = (h, q, n = 10) => disc(0, 0, q, n).map(([u, v]) => [u, .44 + h, zg + v - h * .14]);
  loft(s, [lever(0, .0075), lever(.085, .0058)], SATIN);
  loft(s, [[.08, .0105], [.086, .0155], [.112, .0185], [.124, .0165], [.128, .011]].map(([h, q]) => lever(h, q, 6)), ALU);
  // five round switches in a row, each in a bright ring
  const row = lie(.045, .4145, .06);
  slab(s, row, chamfer(-.085, -.019, .085, .019, .008), 0, .0025, GLOSSY, .001);
  for (let k = 0; k < 5; k++) {
    slab(s, row, disc(-.066 + k * .033, 0, .0125, 12), .0025, .006, SATIN, .001);
    slab(s, row, disc(-.066 + k * .033, 0, .0095, 10), .006, .0085, BLACK, .002);
    face(s, rect(-.0675 + k * .033, .002, -.0645 + k * .033, .006).map(p => row(...p, .0088)), [0, 1, 0], k === 2 ? REDLINE : INK);
  }
  // hand brake on the driver's side, a tray beside it, an arm rest behind
  slab(s, lie(-.09, .409, .035), chamfer(.018, -.085, .08, .075, .012), 0, .004, BLACK, .002);
  bar(s, [[.05, .405, -.135], [.05, .426, -.095], [.05, .45, -.0], [.05, .456, .018]],
    i => i < 2 ? .009 : .012, i => i < 0 ? SATIN : BLACK, { n: 8, side: [1, 0, 0] });
  frame(s, lie(-.09, .4088, .035), chamfer(-.08, -.085, -.002, .075, .012), chamfer(-.075, -.08, -.007, .07, .01), 0, .004, -.0, SATIN, BLACK);
  face(s, chamfer(-.075, -.08, -.007, .07, .01).map(p => lie(-.09, .4096, .035)(...p, 0)), [0, 1, 0], CARPET);
  const pad = [C.back + .035, -.195], mid = (pad[0] + pad[1]) / 2, half = (pad[1] - pad[0]) / 2;
  loft(s, [[.402, .95], [.412, 1], [.432, 1], [.442, .93]].map(([y, k]) => chamfer(-.088, -half, .088, half, .014)
    .map(([u, v]) => [u * k, y, mid + v * (k * .6 + .4)])), TAN);
}

/** floor, walls round the feet, bulkhead, pedals, belts, mirror */
function room(s, m, C) {
  const H = C.half, F = C.floor, B = C.back, belt = C.belt, FOOT = C.foot ?? .92, sill = C.sill ?? .3, in0 = C.well ?? H - .06;
  face(s, [[-in0, F, B], [in0, F, B], [in0, F, FOOT - .12], [-in0, F, FOOT - .12]], [0, 1, 0], CARPET);
  face(s, [[-in0, F, FOOT - .12], [in0, F, FOOT - .12], [in0, F + .2, FOOT], [-in0, F + .2, FOOT]], [0, 1, -1], CARPET);
  face(s, [[-in0, F + .2, FOOT], [in0, F + .2, FOOT], [in0, .6, FOOT], [-in0, .6, FOOT]], [0, 0, -1], BLACK);
  face(s, [[-in0, .6, FOOT], [in0, .6, FOOT], [in0, .6, .6], [-in0, .6, .6]], [0, -1, 0], BLACK);
  for (const g of [1, -1]) {
    face(s, [[g * in0, F, B], [g * in0, F, FOOT - .12], [g * in0, sill - .002, FOOT - .05], [g * in0, sill - .002, B]], [-g, 0, 0], CARPET);
    const front = C.hinge ?? .56, ends = [[g * in0, sill, front], [g * in0, sill, FOOT], [g * in0, .7, FOOT - .1], [g * in0, .7, front]];
    for (const e of [1, -1]) face(s, ends.map(([x, y, z]) => [x + e * .0008, y, z]), [e, 0, 0], CARPET);
    // the sill: leather with a bright plate and the name
    const edge = C.edge ?? H + .06;
    face(s, [[g * in0, sill - .002, B], [g * in0, sill - .002, front], [g * edge, sill - .002, front], [g * edge, sill - .002, B]], [0, 1, 0], BLACK);
    const strip = (u, v, d) => [g * (mix(in0, edge, .5) + v), sill + d, .12 + u];
    slab(s, strip, chamfer(-.24, -.02, .24, .02, .008), 0, .0025, SATIN, .001);
    letters(m, (u, v, h) => strip(-g * u, .007 - v, h + .0022), 'KAIROS', .014, { wide: .11, bold: .17, mat: BLACK });
    // from the dashboard to the hinges; kairos-doors.mjs draws the walls beside the hinges and the bulkhead
    face(s, [[g * (H - .02), .789, front - .06], [g * edge, .789, front - .06], [g * edge, .789, .72], [g * (H - .02), .789, .72]], [0, 1, 0], BLACK);
  }
  // bulkhead: carpet below, a padded panel in tan with pleats, and a black ledge at the height of the belt line
  const top = belt - .005, panel = F + .3;
  face(s, [[-H, F, B], [H, F, B], [H, panel, B], [-H, panel, B]], [0, 0, 1], CARPET);
  face(s, [[-H, panel, B], [H, panel, B], [H, top, B], [-H, top, B]], [0, 0, 1], BLACK);
  for (const g of [1, -1]) pleats(s, (u, t, h) => [g * .35 + u, mix(panel + .01, top - .02, t), B + .003 + h], () => .29, 3, [0, 0, 1], DEEP);
  if (C.shelf) face(s, [[-H, top, B], [H, top, B], [H, top, C.shelf], [-H, top, C.shelf]], [0, 1, 0], BLACK); // up to the rear window
  slab(s, (u, v, d) => [u, top - .012 + v, B + d], chamfer(-H + .01, -.014, H - .01, .014, .006), 0, .03, BLACK, .006);

  // pedals: drilled aluminium on black arms
  for (const [x, w, h, y] of [[.29, .026, .055, .33], [.37, .027, .055, .33], [.455, .02, .1, .28]]) {
    const p = (u, v, d) => [x + u, F + y - .19 + v * .9, FOOT - .115 + v * .42 - d];
    slab(s, p, chamfer(-w, 0, w, h, .006), 0, .006, ALU, .002);
    for (const v of [.3, .7]) for (const u of [-.45, .45]) slab(s, p, disc(u * w, v * h, .0036, 6), .006, .0062, MAT.dark);
    bar(s, [p(0, h * .6, 0), [x, F + .3, FOOT - .02]], .007, BLACK, { n: 5, side: [1, 0, 0] });
  }
  slab(s, (u, v, d) => [.545 + u, F + .02 + v * .88, FOOT - .13 + v * .47 - d], chamfer(-.03, 0, .03, .16, .008), 0, .012, SOFT, .003);

  // belts: from the reel above the shoulder down to the floor beside the seat
  const [sx, sy, sz] = C.seat, shoulder = [C.reel ?? .575, .9, B + .045];
  for (const g of [1, -1]) {
    const l = [[shoulder[0], shoulder[1], shoulder[2]], [sx + .235, sy + .3, B + .07], [sx + .245, F + .06, B + .13]];
    for (let k = 0; k < 2; k++) for (const e of [1, -1]) {
      const [a, b] = [l[k], l[k + 1]], q = ([x, y, z], o) => [g * (x + o), y, z + e * .0008];
      face(s, [q(a, -.022), q(a, .022), q(b, .022), q(b, -.022)], [0, 0, e], BLACK);
    }
    slab(s, (u, v, d) => [g * (shoulder[0] + u), shoulder[1] + v, shoulder[2] - .008 + d], chamfer(-.032, -.014, .032, .02, .008), 0, .016, BLACK, .004);
    slab(s, (u, v, d) => [g * (l[1][0] - .002 + u), l[1][1] - .02 + v, l[1][2] + .004 + d], chamfer(-.026, -.022, .026, .022, .006), 0, .004, SATIN, .001);
  }
  // mirror at the top of the windscreen
  const [my, mz] = C.glass ?? [1.012, .17], look = (u, v, d) => [u, my + v, mz + u * .12 - v * .15 - d];
  slab(s, look, chamfer(-.105, -.026, .105, .026, .014), -.022, 0, BLACK, .004, [1, 1]);
  face(s, chamfer(-.098, -.02, .098, .02, .011).map(p => look(...p, .0008)), [0, 0, -1], MAT.chrome);
  bar(s, [look(0, .005, -.02), [0, my + .06, mz + .045]], .007, BLACK, { n: 6, side: [1, 0, 0] });
}

/** C: `cabin` of DOORS, with these sizes of its own, all optional: cowl(x): z where the dashboard meets the windscreen;
 *  foot: z of the wall before the feet;
 *  sill: height of the lower edge of the door; well: half width between the sills; edge: how far out the sill goes; hinge: z of the front edge of the
 *  door; shelf: z where the ledge behind the seats ends at the rear window; reel: x of the belts at the shoulder; glass: [y, z] of the mirror */
export function furnish(m, C) {
  const s = new Soup(), K = { belt: .8, ...C };
  room(s, m, K);
  dash(s, m, K);
  centre(s, m, K);
  for (const g of [1, -1]) seat(s, g * K.seat[0], K.seat[1], K.seat[2], K.floor);
  steering(s, K.wheel, .183, [K.wheel[0], K.wheel[1] - .07, K.wheel[2] + .2]);
  s.into(m, 40);
}

/** The inside of both doors, in place of the plain arm rest of openDoors(): call it in DOORS.more with what that gets, and with DOORS. The trim of the cabin
 *  has to be TAN or BLACK. A black roll below the window, tan leather with pleats, arm rest, strap, handle, loudspeaker, carpet below.
 *  Gives back how far out this lining lies at a height. */
export function panel({ left, right, skinX }, D) {
  const thick = D.thick ?? .07, L = D.outline, belt = (D.window ? Math.min(...D.window.map(p => p[1])) : .84) - .012, y0 = Math.min(...L.map(p => p[1])) + .02;
  const ends = y => { // where the door begins and ends at a height
    const z = [];
    L.forEach(([a, b], i) => {
      const [c, d] = L[(i + 1) % L.length];
      if ((b > y) !== (d > y)) z.push(a + (y - b) / (d - b) * (c - a));
    });
    return [Math.min(...z) + .005, Math.max(...z) - .005];
  };
  const high = belt - y0, kick = y0 + high * .2, mid = y0 + high * .42, roll = belt - .085, Y = [y0, kick, mid, roll, belt];
  // flat from one of these heights to the next, and everywhere inside the skin
  const least = y => Math.min(...[.06, .2, .35, .5, .65, .8, .94].map(t => skinX(mix(...ends(y), t), y))) - thick - .004;
  const X = Y.map(least); // the last one leans in to the glass
  Y.slice(1, -1).forEach((y, k) => [.25, .5, .75].forEach(t => {
    const over = mix(X[k], X[k + 1], t) - least(mix(Y[k], y, t));
    if (over > 0) [k, k + 1].forEach(q => { X[q] -= over; });
  }));
  const deep = y => {
    const k = Math.max(0, Math.min(Y.length - 2, Y.findLastIndex(q => q <= y)));
    return mix(X[k], X[k + 1], (y - Y[k]) / (Y[k + 1] - Y[k]));
  };
  for (const [m, g] of [[left, 1], [right, -1]]) {
    // away with the plain trim, arm rest and handle behind the new ones; what is above them becomes black
    const v = i => m.v.slice(i * 14, i * 14 + 14), keep = [];
    for (let k = 0; k < m.i.length; k += 3) {
      const f = m.i.slice(k, k + 3), c = f.map(v), trim = c[0][11] === M.CHROME || c.every(p => p[8] === TAN[1][0] || p[8] === BLACK[1][0]);
      const hidden = p => p[1] > y0 + .01 && p[1] < belt - .002 && p[2] > ends(p[1])[0] + .005 && p[2] < ends(p[1])[1] - .005;
      if (!trim || !c.every(hidden)) keep.push(...f);
      if (trim && c.every(p => p[1] > belt - .03 && p[8] === TAN[1][0])) f.forEach(i => BLACK[1].forEach((q, j) => { m.v[i * 14 + 8 + j] = q; }));
    }
    m.i = keep;
    const s = new Soup(), at = (u, w, d) => [g * (deep(w) - d), w, u], into = [-g, 0, 0];
    const band = (a, b, d, mat, r = .004) => { // from the height a to b over the whole length
      const l = [a, b].map(ends);
      slab(s, at, [[l[0][0], a], [l[0][1], a], [l[1][1], b], [l[1][0], b]], -.05, d, mat, r);
    };
    band(y0, kick, .003, CARPET);
    band(kick, mid, .008, TAN);
    band(mid, roll, .005, TAN);
    band(roll, belt, .008, BLACK, .005);
    band(roll - .005, roll, .0085, SATIN, .001);
    // from this lining out to that of openDoors(): at both ends, below, and above the roll
    const out = (z, y) => [g * (skinX(z, y) - thick), y, z], shut = (l, way) => {
      for (let i = 0; i + 1 < l.length; i++) face(s, [at(...l[i], 0), at(...l[i + 1], 0), out(...l[i + 1]), out(...l[i])], way, BLACK);
    };
    [0, 1].forEach(e => shut(Y.flatMap((y, i) => i ? [mix(Y[i - 1], y, .5), y] : [y]).map(y => [ends(y)[e], y]), [0, 0, e ? 1 : -1]));
    for (const [y, up] of [[y0, -1], [belt, 1]]) shut([0, .25, .5, .75, 1].map(t => [mix(...ends(y), t), y]), [0, up, 0]);
    const [a, b] = ends((mid + roll) / 2), p0 = a + .05, p1 = b - .2;
    pleats(s, (u, t, h) => at((p0 + p1) / 2 + u, mix(mid + .03, roll - .012, t), .0055 + h), () => (p1 - p0) / 2, 4, into);
    // arm rest: thicker towards the front, where the switches are
    const rest = [[a + .02, .02, .03], [a + .06, .05, .042], [b - .3, .056, .05], [b - .16, .05, .056], [b - .1, .02, .05]];
    loft(s, rest.map(([z, d, h]) => [[-.004, 0], [d * .8, .006], [d, h * .35], [d * .94, h * .85], [d * .7, h], [-.004, h]]
      .map(([q, w]) => at(z, mid - .018 + w, q))), TAN);
    slab(s, (u, w, d) => at(b - .23 + u, mid + .0345 + d, .024 + w), chamfer(-.04, -.012, .04, .012, .005), -.004, .003, BLACK, .001);
    for (const u of [-.018, .018]) slab(s, (q, w, d) => at(b - .23 + u + q, mid + .0375 + d, .024 + w), rect(-.013, -.007, .013, .007), 0, .004, SOFT, .002);
    // strap to pull the door shut, with a bright plate at each end
    const S = [[b - .5, .008], [b - .46, .034], [b - .4, .044], [b - .34, .034], [b - .3, .008]], h = mix(mid, roll, .56);
    loft(s, S.map(([z, d]) => [[-.004, -.012], [.004, -.012], [.004, .012], [-.004, .012]].map(([q, w]) => at(z, h + w, d + q))), BLACK);
    for (const z of [S[0][0], S[4][0]]) slab(s, at, chamfer(z - .014, h - .016, z + .014, h + .016, .005), .008, .015, SATIN, .002);
    // handle: a bright lever in a black bowl
    const o = [b - .1, mix(mid, roll, .6)];
    const bowl = chamfer(o[0] - .048, o[1] - .019, o[0] + .048, o[1] + .019, .009);
    frame(s, at, chamfer(o[0] - .055, o[1] - .026, o[0] + .055, o[1] + .026, .012), bowl, 0, .011, .006, SATIN, BLACK);
    face(s, bowl.map(p => at(...p, .006)), into, BLACK);
    slab(s, (u, w, d) => at(u, w, d + (o[0] + .04 - u) * .1), chamfer(o[0] - .042, o[1] - .008, o[0] + .036, o[1] + .008, .004), .007, .013, SATIN, .002);
    // loudspeaker in front: a hexagon with bars; a red light at the rear
    const [, e] = ends((kick + mid) / 2), c = [e - .1, (kick + mid) / 2 - .012], k = Math.min(.055, (mid - kick) * .5);
    frame(s, at, hexagon(...c, k), hexagon(...c, k * .88), 0, .013, .009, BLACK);
    face(s, hexagon(...c, k * .88).map(p => at(...p, .009)), into, MAT.dark);
    for (let i = -2; i < 3; i++) {
      const w = i * k * .28, l = k * .88 - Math.abs(w) * .55;
      face(s, rect(c[0] - l, c[1] + w - .002, c[0] + l, c[1] + w + .002).map(p => at(...p, .0115)), into, SOFT);
    }
    // pocket for maps behind it
    slab(s, at, chamfer(a + .08, kick + .008, e - .19, mid - .035, .012), 0, .03, TAN, .012);
    slab(s, at, chamfer(a + .09, mid - .037, e - .2, mid - .029, .003), 0, .026, DEEP, .003);
    slab(s, at, chamfer(a + .015, kick + .012, a + .045, kick + .03, .004), 0, .011, [M.RUBBER, [.45, .02, .015], [0, 0]], .002);
    s.into(m, 40);
  }
  return deep;
}
