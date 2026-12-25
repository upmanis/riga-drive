// Police car: Skoda Superb Mk3 liftback, 2019 facelift, as the State Police of Latvia drives it, without the maker's badges. 4.869 x 1.864 x 1.469 m, wheelbase 2.841 m.
// The skin is lofted from feature lines like octavia.mjs, with the same cutting tools. The stripes of the livery are cut into the paint, the lettering is a film on top (`film`).
// There are deliberately no dark gaps between the panels: the owner of the game does not want black lines on this car.
// Livery since 2018: white, with bars in blue, yellow-green and grey. Lamps on the roof and in the grille: kinds .9 (blue) and 1 (red), see case 35u in src/scene.wgsl.
import {
  Mesh, M, MAT, add, cross, mul, norm, sub, hex, sat, smooth, mix, mixv, mir, cr, curve, Soup, box, tube, plate, wheelFrom,
} from './kit.mjs';
import { S as signs, drawn } from '../drawn.mjs';
import { Skin, round, inset } from './octavia.mjs';
import { openDoors } from './doors.mjs';

export const SPEC = {
  id: 'superb', name: 'Police Superb', length: 4.869, width: 1.864, height: 1.469, front: 2.35, rear: 2.519,
  axle: 1.4205, track: 1.576, wheelR: .334, mass: 1640,
};
const AX = SPEC.axle, R = SPEC.wheelR;
const film = c => [M.PAINT, hex(c).map(v => v * .45), [0, .3]]; // reflective: shines back into headlights, see case 13u
const PAINT = MAT.paint(hex('#f2f4f5')), BLUE = film('#1247b5'), LIME = film('#c8e000'), GREY = film('#a9aeb2');
const GLOSS = [M.TGLASS, [.012, .012, .013], [0, 0]], REDLENS = [M.TLAMP, [.2, .006, .007], [0, 0]], BEZEL = [M.TLAMP, [.07, .073, .08], [0, 0]];
const TRIM = [M.RUBBER, [.03, .031, .034], [0, 0]], LINING = [M.RUBBER, [.1, .098, .092], [0, 0]];

// ---- body below the windows. Stations 0 (middle of the tail) to 17 (middle of the nose)
const ST = [
  [0, -2.519], [.36, -2.51], [.64, -2.462], [.815, -2.335], [.89, -2.13], [.92, -1.8], [.93, -1.42], [.932, -.9], [.932, -.3],
  [.932, .3], [.93, .9], [.925, 1.42], [.905, 1.76], [.855, 2.0], [.74, 2.175], [.53, 2.282], [.28, 2.335], [0, 2.35],
];
const F = 24, FINE = cr(ST, F), ARC = [0];
for (let i = 1; i < FINE.length; i++) ARC.push(ARC[i - 1] + Math.hypot(FINE[i][0] - FINE[i - 1][0], FINE[i][1] - FINE[i - 1][1]));
const LEN = ARC.at(-1);
/** station at a distance along the outline */
const atArc = s => { let i = 1; while (i < ARC.length - 1 && ARC[i] < s) i++; return (i - 1 + (s - ARC[i - 1]) / (ARC[i] - ARC[i - 1])) / F; };
const plan = a => { const k = Math.max(0, Math.min(FINE.length - 1.0001, a * F)), i = Math.floor(k); return mixv(FINE[i], FINE[i + 1], k - i); };
const planN = a => {
  if (a < .01) return [0, -1];
  if (a > 16.99) return [0, 1];
  const p = plan(a - .06), q = plan(a + .06), l = Math.hypot(q[0] - p[0], q[1] - p[1]);
  return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
};
// feature lines: height (y) and inset from the outline (q), along the stations
const LINES = [
  { y: [[0, .3], [2.2, .275], [4, .235], [5, .205], [12, .19], [14, .185], [17, .185]], q: [[0, .1], [3, .065], [5, .06], [12, .055], [14, .05], [17, .07]] },
  { y: [[0, .37], [2.5, .345], [5, .29], [12, .285], [17, .265]], q: [[0, .035], [3, .025], [5, .03], [12, .03], [15, .012], [17, .012]] },
  { y: [[0, .48], [17, .45]], q: [[0, 0], [4, .002], [6, .012], [11, .012], [13, .002], [17, 0]] },
  { y: [[0, .69], [5, .69], [12, .66], [17, .63]], q: [[0, .006], [3, .004], [5, .004], [11, .009], [13, .008], [15, .016], [17, .018]] },
  {
    y: [[0, .925], [3, .932], [5, .925], [8, .902], [10, .882], [12, .848], [13, .815], [14, .788], [15, .778], [17, .775]],
    q: [[0, .06], [2, .052], [3, .026], [4, .006], [5, 0], [11, 0], [12, .003], [13, .014], [14, .032], [17, .034]],
  },
  {
    y: [[0, 1.062], [2, 1.056], [3, 1.032], [5, 1.018], [6, 1.005], [8, .98], [10, .953], [11, .928], [12, .892], [13, .858], [14, .835], [15, .826], [17, .828]],
    q: [[0, .04], [2, .05], [3, .088], [4, .096], [6, .09], [10, .088], [12, .09], [13, .092], [14, .092], [17, .096]],
  },
].map(l => ({ y: curve(l.y), q: curve(l.q) }));
/** height of the lower crease in the doors */ const fold = a => .4 + .012 * (8 - Math.max(5, Math.min(12, a)));
/** how far the skin lies inside the outline at station a and height y: crisp crease along the flank with a hollow under it */
const inz = (a, y) => {
  const Y = LINES.map(l => l.y(a)), Q = LINES.map(l => l.q(a)), side = smooth(3.4, 5, a) * smooth(13.4, 12, a);
  if (y >= Y[4]) { const t = sat((y - Y[4]) / (Y[5] - Y[4])); return mix(Q[4], Q[5], t ** (a > 11 ? mix(1.25, 2, smooth(11.5, 14, a)) : 1.25)); }
  return curve(Y.slice(0, 5).map((v, i) => [v, Q[i]]))(y) + side * .011 * Math.exp(-(((Y[4] - y - .05) / .05) ** 2)) * sat((Y[4] - y) / .01)
    + smooth(5.6, 7, a) * smooth(11.3, 10, a) * .016 * sat((fold(a) - y) / .02) * smooth(.24, .34, y);
};
const skin = (a, y) => {
  const [x, z] = plan(a), n = planN(a);
  let q = inz(a, y);
  for (const w of [AX, -AX]) if (x > .7) q -= .008 * Math.exp(-(((Math.hypot(z - w, y - R) - .385) / .035) ** 2)) * smooth(.2, .4, y); // lips of the arches
  return [Math.max(0, x - n[0] * q), y, z - n[1] * q];
};
const level = a => {
  const y0 = LINES[0].y(a), yf = fold(a), y4 = LINES[4].y(a), y5 = LINES[5].y(a);
  return [
    ...[0, .3, .65, 1].map(v => mix(y0, yf - .02, v)), ...[0, .2, .42, .62, .78, .87, .92, .96, .987, 1].map(v => mix(yf, y4, v)),
    ...[.1, .3, .55, .78, 1].map(v => mix(y4, y5, v)),
  ];
};
const COLS = Array.from({ length: 17 }, (_, k) => { const n = k < 1 || k > 15 ? 3 : [2, 3, 5, 6, 10, 11, 13, 14].includes(k) ? 5 : 4; return Array.from({ length: n }, (_, i) => k + i / n); }).flat().concat(17);
const SHELL = COLS.map(a => {
  const k = a * F, i = Math.min(Math.floor(k), ARC.length - 2), s = ARC[i] + (ARC[i + 1] - ARC[i]) * (k - i);
  return level(a).map(y => [...skin(a, y), 0, 0, 0, s, y]);
});
const TOP = SHELL.map(c => c.at(-1));
const edge = z => { let i = 0; while (i < TOP.length - 2 && TOP[i + 1][2] < z) i++; const a = TOP[i], b = TOP[i + 1], t = sat((z - a[2]) / (b[2] - a[2])); return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; };
const CTR = curve([[-2.479, 1.062], [-2.4, 1.066], [-2.3, 1.078], [-2.18, 1.088], [-1.5, 1.095], [.5, 1.035], [.95, 1.012], [1.42, .977], [1.8, .934], [2.05, .89], [2.19, .854], [2.254, .829]]);
/** the four long folds of the bonnet, running together towards the grille */
const rib = (x, z) => {
  const u = sat((2.2 - z) / 1.2), a = .2 + .16 * u, b = .47 + .17 * u, w = smooth(2.23, 1.95, z) * smooth(.75, 1.05, z);
  return w * (.012 * smooth(a - .03, a, x) - .012 * smooth(a, a + .2, x) + .013 * smooth(b - .03, b, x) * smooth(b + .14, b, x));
};
const deck = (x, z) => { const [ex, ey] = edge(z), c = CTR(z); return ey + (c - ey) * (1 - sat(x / (ex || 1)) ** 2.5) + rib(x, z); };

// ---- greenhouse: matching loops at the waist and at the edge of the roof
const Q = 5;
const BASE = cr([[0, -2.19], [.4, -2.175], [.635, -2.105], [.735, -1.91], [.782, -1.56], [.812, -1.05], [.826, -.42], [.826, .17], [.812, .58], [.752, .84], [.46, 1.04], [0, 1.11]], Q);
const ROOF = cr([[0, -1.4], [.33, -1.385], [.475, -1.33], [.527, -1.17], [.562, -.94], [.587, -.62], [.599, -.26], [.595, .02], [.582, .15], [.535, .235], [.31, .3], [0, .32]], Q);
const RY = curve([[-1.4, 1.384], [-1.15, 1.422], [-.78, 1.453], [-.3, 1.469], [0, 1.461], [.17, 1.445], [.32, 1.418]]), roofY = (x, z) => RY(z) - .05 * sat(x / .62) ** 2.4;
const ROWS = [-.06, .06, .2, .36, .52, .68, .8, .88, .94, .98, 1];
const cabin = (i, t) => {
  const b = BASE[i], r = ROOF[i], yb = deck(b[0], b[1]), yt = roofY(...r), k = Math.max(0, t), g = Math.sin(Math.PI * k), side = sat(b[0] / .7), front = b[1] > 0;
  return [
    b[0] + (r[0] - b[0]) * k + g * .03 * side + .012 * side * smooth(.75, .93, k) * smooth(1, .93, k), yb + (yt - yb) * (t + .11 * k * (1 - k)),
    b[1] + (r[1] - b[1]) * k + g * (front ? .035 : -.02) * (1 - side ** 3),
  ];
};

/** glass of the left front door, [z, y] */ const WINDOW = [[.59, 1.008], [.59, 1.056], [.23, 1.28], [.08, 1.333], [-.27, 1.363], [-.165, 1.016]];

// ---- places on the skin
const cut = (f, lo = 3.5, hi = 13.5) => { for (let i = 0; i < 24; i++) { const c = (lo + hi) / 2; if (f(c)) lo = c; else hi = c; } return lo; };
const onSide = (z, y, o = 0) => { const p = skin(cut(c => skin(c, y)[2] < z), y); return [p[0] + o, y, z]; };
const onRound = (a, y, o) => { const p = skin(a, y), n = planN(a); return [p[0] + n[0] * o, y, p[2] + n[1] * o]; };
const onNose = (d, y, o = 0) => onRound(atArc(LEN - d), y, o), onTail = (d, y, o = 0) => onRound(atArc(d), y, o);

// ---- livery, in metres: from the side [z, y], unrolled round nose and tail [distance from the middle, y], from above [x, z]
const FLANK = [
  [LIME, [[1.36, .99], [1.18, .99], [1.42, .66], [1.62, .66]]], [GREY, [[1.15, .99], [.985, .99], [.985, .86], [1.13, .6], [1.41, .6]]],
  [BLUE, [[.48, .985], [.26, .985], [.38, .765], [.60, .765]]], [BLUE, [[.86, .445], [.64, .445], [.53, .325], [.75, .325]]],
  [GREY, [[-.62, 1.02], [-.80, 1.02], [-.93, .86], [-.75, .86]]],
  [LIME, [[-.95, 1.03], [-1.15, 1.03], [-1.30, .85], [-1.10, .85], [-.90, .47], [-.72, .47], [-.91, .85]]],
  [BLUE, [[-1.11, .84], [-1.29, .84], [-1.02, .31], [-.84, .31]]], [GREY, [[-1.33, .85], [-1.50, .85], [-1.39, .63], [-1.22, .63]]],
];
const NOSE = [[LIME, [[.60, .74], [.80, .74], [.64, .36], [.44, .36]]], [BLUE, [[1.02, .74], [1.24, .74], [1.10, .40], [.88, .40]]]];
const TAIL = [
  [LIME, [[.44, 1.08], [.66, 1.08], [.504, .958], [.284, .958]]], [GREY, [[.36, .72], [.54, .72], [.76, .36], [.58, .36]]],
  [BLUE, [[.82, .80], [1.02, .80], [1.22, .36], [1.02, .36]]],
];
const LID = [[LIME, [[1.0, 1.50], [1.0, 1.30], [.80, 1.30], [.60, .80], [.38, .80], [.76, 1.50]]], [LIME, [[.44, -2.49], [.66, -2.49], [.80, -2.2], [.58, -2.2]]]];
/** A sign of src/signs.json as a film just above the skin. at(u, v): place of a point of it, u to the right and v up, both 0 to 1 */
const FILM = [.08, 0]; // its ground is shaded like the paint, see case 32u in src/scene.wgsl
function decal(m, id, nu, nv, at) {
  const [x, y, w, h] = signs[id], ink = drawn(signs[id]), k = 2048, e = .001, ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, p = at(u, v), n = norm(cross(sub(at(u + e, v), at(u - e, v)), sub(at(u, v + e), at(u, v - e))));
    ix.push(m.vert(add(p, mul(n, .0025)), n, [(x + u * w) / k, (y + h - v * h) / k], ink, M.SIGNTEX, FILM));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; m.tri(ix[a], ix[a + 1], ix[b + 1]); m.tri(ix[a], ix[b + 1], ix[b]); }
}
function lettering(m) {
  for (const s of [1, -1]) {
    // from z0 (left end of the word as read) over width w, bottom at y0, height h
    const put = (id, z0, w, y0, h, nu, nv) => decal(m, id, nu, nv, (u, v) => { const p = onSide(z0 - s * u * w, y0 + v * h); return s > 0 ? p : mir(p); });
    const word = 1.51, tall = .23; // POLICIJA over both doors
    put('police_word', .115 + s * word / 2, word, .474, tall, 24, 8);
    put('police_motto', .06 + s * .31, .62, .416, .0455, 10, 2);
    put('police_phone', s > 0 ? -1.70 : -2.08, .38, .885 - .05, .0823, 8, 3);
  }
  decal(m, 'police_word', 12, 5, (u, v) => { const x = (u - .5) * .80, z = 1.72 - v * .15; return [x, deck(Math.abs(x), z), z]; }); // read by whoever stands in front
  decal(m, 'police_word', 8, 3, (u, v) => { const x = (u - .5) * .56, p = onTail(Math.abs(x), .568 + v * .0853); return x < 0 ? p : mir(p); });
}

/** housing and glass of both mirrors, and their feet */
function mirrors(o) {
  const C = [.935, 1.045, .70], sz = [.108, .074, .088], U = 18, V = 10, pw = (v, q) => Math.sign(v) * Math.abs(v) ** q;
  const pt = (i, j) => {
    const a = i / U * 2 * Math.PI, b = (j / V - .5) * Math.PI, cb = pw(Math.cos(b), .5), X = cb * pw(Math.cos(a), .5);
    return [C[0] + sz[0] * X, C[1] + sz[1] * pw(Math.sin(b), .55) * (1 - .3 * X) + .014 * X, C[2] + Math.max(-.035, sz[2] * cb * pw(Math.sin(a), .8)) - .02 * X];
  };
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) o.both(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), j < 3 ? MAT.black : PAINT);
  const g = (a, b) => [C[0] + a * .082, C[1] + b * .046 * (1 - .27 * a) + a * .012, C[2] - .0365 - .0152 * a];
  o.both(g(1, -1), g(-1, -1), g(-1, 1), g(1, 1), MAT.chrome);
}
const FOOT = [[.79, .955, .665], [.1, .04, .06]];

/** The bar on the roof: 1.30 m wide and 8 cm tall, measured from a photo of NK-1952. Clear lenses, blue on the left and red on the right, a black middle with the loudspeaker. */
function lightBar(m) {
  const Y0 = 1.516, Y1 = 1.572, Z = .02, s = new Soup();
  const half = x => .14 - .058 * smooth(.47, .65, x); // narrower towards its ends
  const lens = k => [M.TLAMP, k ? [.21, .215, .24] : [.235, .21, .21], [0, k ? .9 : 1]], chip = k => [M.TLAMP, k ? [.5, .54, .66] : [.66, .52, .5], [0, k ? .9 : 1]];
  const X = [0, .158, .163, .312, .318, .467, .473, .53, .59, .63, .65], MATS = [GLOSS, MAT.black, 1, MAT.black, 1, MAT.black, 1, 1, 1, 1];
  for (const g of [1, -1]) {
    const q = (a, b, c, d, mat) => (g > 0 ? s.quad(a, b, c, d, mat) : s.quad(mir(b), mir(a), mir(d), mir(c), mat));
    for (let i = 0; i + 1 < X.length; i++) {
      const [a, b] = [X[i], X[i + 1]], [da, db] = [half(a), half(b)], mat = MATS[i] === 1 ? lens(g > 0) : MATS[i];
      q([a, Y0, Z + da], [b, Y0, Z + db], [b, Y1, Z + db - .006], [a, Y1, Z + da - .006], mat);
      q([b, Y0, Z - db], [a, Y0, Z - da], [a, Y1, Z - da + .006], [b, Y1, Z - db + .006], mat);
      q([a, Y1, Z + da - .006], [b, Y1, Z + db - .006], [b, Y1 + .008, Z + db - .03], [a, Y1 + .008, Z + da - .03], GLOSS);
      q([b, Y1, Z - db + .006], [a, Y1, Z - da + .006], [a, Y1 + .008, Z - da + .03], [b, Y1 + .008, Z - db + .03], GLOSS);
      q([a, Y1 + .008, Z + da - .03], [b, Y1 + .008, Z + db - .03], [b, Y1 + .008, Z - db + .03], [a, Y1 + .008, Z - da + .03], GLOSS);
      q([a, Y0 - .012, Z - da + .008], [b, Y0 - .012, Z - db + .008], [b, Y0 - .012, Z + db - .008], [a, Y0 - .012, Z + da - .008], MAT.black);
      q([a, Y0 - .012, Z + da - .008], [b, Y0 - .012, Z + db - .008], [b, Y0, Z + db], [a, Y0, Z + da], MAT.black);
      q([b, Y0 - .012, Z - db + .008], [a, Y0 - .012, Z - da + .008], [a, Y0, Z - da], [b, Y0, Z - db], MAT.black);
    }
    const e = half(.65); // its end
    q([.65, Y0, Z + e], [.65, Y0, Z - e], [.65, Y1, Z - e + .006], [.65, Y1, Z + e - .006], lens(g > 0));
    q([.65, Y1, Z + e - .006], [.65, Y1, Z - e + .006], [.65, Y1 + .008, Z - e + .03], [.65, Y1 + .008, Z + e - .03], GLOSS);
    q([.65, Y0 - .012, Z + e - .008], [.65, Y0 - .012, Z - e + .008], [.65, Y0, Z - e], [.65, Y0, Z + e], MAT.black);
    // rows of diodes behind the lenses, as small arrows
    for (const [a, b] of [[.17, .305], [.325, .46], [.482, .62]]) for (let k = 0; k < 6; k++) for (const d of [1, -1]) {
      const x = mix(a, b, (k + .5) / 6), w = .0065, lean = .006, mid = (Y0 + Y1) / 2, f = (u, y) => [u, y, Z + d * (half(u) + .0015 - .006 * sat((y - Y0) / (Y1 - Y0)))];
      for (const [y0, y1, l0, l1] of [[mid - .02, mid, -lean, lean], [mid, mid + .02, lean, -lean]]) {
        const p = [f(x - w + l0, y0), f(x + w + l0, y0), f(x + w + l1, y1), f(x - w + l1, y1)];
        q(...(d > 0 ? p : p.reverse()), chip(g > 0));
      }
    }
    // foot
    const F0 = x => roofY(x, Z) - .012, foot = (x, y, w, z) => [[x - w, y, Z + z], [x + w, y, Z + z], [x + w, y, Z - z], [x - w, y, Z - z]];
    const lo = foot(.5, 0, .055, .085).map(p => [p[0], F0(p[0]), p[2]]), hi = foot(.47, Y0 - .012, .035, .07);
    for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; q(lo[k], lo[n], hi[n], hi[k], MAT.black); }
  }
  s.into(m, 30);
  tube(m, [.14, roofY(.14, .2) - .005, .2], [.14, roofY(.14, .2) + .05, .2], .012, MAT.paint(hex('#e8e6df')), 10); // aerial of the radio
}

export function body() {
  const m = new Mesh(), s = new Skin();
  s.grid(SHELL, PAINT);
  const LOOP = [...BASE, ...BASE.slice(1, -1).reverse().map(q => [-q[0], q[1]])];
  const inCab = ([x, , z]) => {
    let r = false;
    for (let i = 0, j = LOOP.length - 1; i < LOOP.length; j = i++) {
      const [a, b] = [LOOP[i], LOOP[j]];
      if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r;
    }
    return r;
  };
  const T = [0, .015, .05, .11, .18, .26, .34, .42, .5, .6, .75, 1];
  s.grid(TOP.map(e => T.map(k => { const x = e[0] * (1 - k); return [x, k ? deck(x, e[2]) : e[1], e[2], 0, 0, 0, e[6], 9]; })), PAINT, q => !q.every(inCab));
  s.shade(24);
  // coordinates for cutting
  const zy = p => [p[2], p[1]], nose = p => [LEN - p[6], p[7]], tail = p => [p[6], p[7]], top = p => [p[0], p[2]];
  const low = p => p[7] < 8, isNose = p => p[2] > 1.2 && low(p), isTail = p => p[2] < -1.2 && low(p), flank = p => p[0] > .55 && low(p), isTop = p => !low(p);

  for (const [c, p] of FLANK) s.paint(zy, p, p => flank(p) && Math.abs(p[2]) < 1.75, c);
  for (const [c, p] of NOSE) s.paint(nose, p, isNose, c);
  for (const [c, p] of TAIL) s.paint(tail, p, isTail, c);
  for (const [c, p] of LID) s.paint(top, p, isTop, c);

  for (const w of [AX, -AX]) { // wheel arches
    const r = .384, P = Array.from({ length: 25 }, (_, k) => { const a = k / 24 * Math.PI; return [w + Math.cos(a) * r, R + Math.sin(a) * r]; });
    P.push([w - r, .1], [w + r, .1]);
    s.sink(zy, P, flank, [-.05, 0, 0], null, MAT.black);
  }

  // nose: grille in its chrome frame, lamps, lower intake
  const FRAME = round([[-.1, .54], [.36, .54], [.41, .562], [.482, .70], [.435, .768], [.2, .768], [.11, .752], [-.1, .752]], [0, .02, .02, .02, .02, .03, .03, 0]);
  const GIN = round([[-.1, .555], [.35, .555], [.392, .574], [.455, .697], [.418, .752], [.205, .752], [.115, .736], [-.1, .736]], [0, .02, .02, .02, .02, .03, .03, 0]);
  s.paint(nose, [[.44, .60], [.50, .64], [.52, .76], [.43, .768]], isNose, GLOSS);
  s.paint(nose, FRAME, isNose, MAT.chrome);
  s.sink(nose, GIN, isNose, [0, 0, -.038], MAT.dark, MAT.dark);
  s.paint(nose, [[-.1, .218], [.55, .228], [.8, .262], [1.0, .29], [.95, .465], [.87, .455], [.64, .385], [-.1, .385]], isNose, MAT.black);
  s.sink(nose, round([[-.1, .236], [.5, .24], [.57, .285], [.5, .368], [-.1, .368]], [0, .03, .02, .03, 0]), isNose, [0, 0, -.03], MAT.dark, MAT.dark);
  s.paint(nose, [[.56, .322], [.885, .35], [.892, .362], [.56, .334]], isNose, MAT.chrome);
  s.paint(nose, round([[.63, .345], [.875, .368], [.885, .408], [.64, .372]], .006), isNose, MAT.lens);
  const lamp = [[.478, .742], [.505, .652], [.57, .643], [.8, .634], [.98, .628], [1.065, .645], [1.14, .796], [1.0, .79], [.78, .778], [.55, .768]];
  s.paint(nose, lamp, isNose, MAT.dark);
  s.paint(nose, inset(lamp, .006), isNose, BEZEL);
  s.paint(nose, [[.53, .659], [.8, .645], [.98, .64], [1.052, .655], [1.118, .782], [1.088, .781], [1.03, .674], [.97, .66], [.8, .665], [.535, .679]], isNose, MAT.drl);
  s.paint(nose, round([[.585, .694], [.735, .687], [.755, .752], [.60, .745]], .01), isNose, MAT.head);
  s.paint(nose, round([[.79, .684], [.935, .681], [.985, .762], [.81, .755]], .01), isNose, MAT.head);
  s.paint(nose, [[.985, .69], [1.008, .69], [1.055, .77], [1.03, .769]], isNose, [M.TLAMP, [.42, .3, .16], [0, .5]]);
  s.paint(nose, [[-.1, .1], [1.35, .1], [1.35, .192], [-.1, .192]], isNose, MAT.black);

  // tail: lamps joined by a chrome strip, place of the plate, bumper
  const rear = round([[.40, .944], [.43, .926], [.6, .866], [.67, .812], [.98, .798], [1.13, .812], [1.075, .95], [.95, .966], [.42, .957]], [.004, .01, .03, .01, .01, .015, .02, .03, .005]);
  s.paint(tail, rear, isTail, MAT.dark);
  s.paint(tail, inset(rear, .005), isTail, REDLENS);
  s.paint(tail, [[.45, .932], [.6, .874], [.655, .872], [.65, .934]], isTail, GLOSS);
  s.paint(tail, [[.665, .952], [.95, .958], [1.066, .942], [1.115, .822], [1.075, .816], [1.02, .915], [.66, .922]], isTail, MAT.tail);
  s.paint(tail, [[.69, .822], [.98, .806], [1.055, .813], [1.035, .85], [.685, .86]], isTail, MAT.brake);
  s.paint(tail, [[.84, .872], [1.02, .866], [1.005, .902], [.84, .908]], isTail, [M.TLAMP, [.3, .05, .012], [0, .5]]);
  s.paint(tail, [[.68, .874], [.835, .872], [.835, .908], [.675, .91]], isTail, [M.TLAMP, [.26, .25, .25], [0, .6]]);
  s.paint(tail, [[-.1, .932], [.43, .932], [.43, .944], [-.1, .944]], isTail, MAT.chrome);
  s.sink(tail, round([[-.1, .752], [.35, .752], [.375, .772], [.33, .918], [-.1, .918]], [0, .01, .015, .02, 0]), isTail, [0, 0, .012], PAINT, PAINT);
  s.sink(tail, round([[-.1, .2], [.82, .2], [.78, .29], [.68, .385], [-.1, .385]], [0, 0, .02, .05, 0]), isTail, [0, 0, .012], MAT.black, MAT.black);
  s.paint(tail, [[-.1, .452], [.86, .458], [.865, .47], [-.1, .464]], isTail, MAT.chrome);
  s.paint(tail, [[.55, .478], [.8, .484], [.815, .512], [.55, .506]], isTail, REDLENS);
  s.paint(zy, [[-1.0, .1], [1.0, .1], [1.0, .216], [-1.0, .216]], flank, MAT.black);
  s.into(m);

  // greenhouse and roof
  const c = new Skin(), K = BASE.length;
  c.grid(BASE.map((_, i) => {
    const w = ROWS.map(t => [...cabin(i, t), 0, 0, 0, i / Q, t]), r = ROOF[i];
    for (const f of [.05, .14, .3, .6, 1]) { const x = r[0] * (1 - f); w.push([x, roofY(x, r[1]), r[1], 0, 0, 0, i / Q, 1 + f]); }
    return w;
  }), PAINT);
  c.shade(52);
  const side = p => p[0] > .45 && p[6] > 2.3 && p[6] < 9.6, front = p => p[6] > 8, back = p => p[6] < 3.6, xt = p => [p[0], p[7]];
  const dlo = round([
    [.77, .98], [.64, 1.055], [.24, 1.31], [.09, 1.362], [-.25, 1.392], [-.6, 1.388], [-.88, 1.354], [-1.13, 1.28], [-1.36, 1.175], [-1.34, 1.115], [-1.15, 1.035], [-1.0, 1.022],
  ], [0, 0, .05, .06, .1, .1, .1, .1, .04, .05, .08, 0]);
  c.paint(zy, inset(dlo, -.011), side, MAT.chrome);
  c.paint(zy, dlo, side, GLOSS);
  c.paint(zy, round(WINDOW, [.01, .02, .04, .05, .01, .01]), side, MAT.glass);
  c.paint(zy, round([[-.29, 1.02], [-.4, 1.362], [-.6, 1.359], [-.87, 1.327], [-1.0, 1.29], [-.955, 1.046]], [.01, .01, .05, .05, .01, .01]), side, MAT.glass);
  c.paint(zy, round([[-.985, 1.05], [-1.03, 1.28], [-1.13, 1.247], [-1.325, 1.158], [-1.12, 1.063]], [.01, .01, .04, .03, .05]), side, MAT.glass);
  c.paint(xt, [[-.1, -.1], [.765, -.1], [.745, .1], [.64, .6], [.54, .955], [.3, .97], [-.1, .972]], front, MAT.black);
  c.paint(xt, [[-.1, .045], [.725, .06], [.617, .6], [.523, .925], [.3, .94], [-.1, .942]], front, MAT.glass);
  c.paint(xt, round([[-.1, .02], [.62, .025], [.645, .06], [.557, .6], [.48, .93], [.3, .965], [-.1, .97]], [0, .02, .02, .1, .03, .05, 0]), back, GLOSS);
  c.paint(xt, [[-.1, .06], [.61, .075], [.527, .6], [.45, .9], [-.1, .92]], back, MAT.glass);
  c.paint(xt, [[-.1, .932], [.17, .932], [.17, .955], [-.1, .955]], back, MAT.brake);
  c.into(m);

  const o = new Soup();
  // upright bars of the grille in pairs, bars of the intake
  const bar = (pts, w, mat) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]], n = norm(cross(norm(sub(b, a)), [0, 0, 1])), P = (p, k, d) => add(add(p, mul(n, k * w)), d ? [0, 0, -.024] : [0, 0, 0]);
      const q = [[P(a, 1), P(b, 1), P(b, -1), P(a, -1)], [P(a, 1, 1), P(b, 1, 1), P(b, 1), P(a, 1)], [P(a, -1), P(b, -1), P(b, -1, 1), P(a, -1, 1)]];
      q.forEach((f, k) => {
        const g = cross(sub(f[1], f[0]), sub(f[2], f[0])), out = g[0] * n[0] + g[1] * n[1];
        o.both(...((k === 0 ? g[2] : k === 1 ? out : -out) > 0 ? f : [...f].reverse()), mat);
      });
    }
  };
  const lim = (x, up) => {
    let v = up ? 0 : 9;
    GIN.forEach((a, i) => { const b = GIN[(i + 1) % GIN.length]; if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) return; const y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); v = up ? Math.max(v, y) : Math.min(v, y); });
    return v;
  };
  for (let k = 0; k < 11; k++) {
    const x = .019 + k * .0385, a = lim(x, 0), b = lim(x, 1);
    bar([a - .008, (a + b) / 2, b + .008].map(y => onNose(x, y, -.006)), .0055, [M.TGLASS, [.03, .031, .033], [0, 0]]);
    bar([a - .008, (a + b) / 2, b + .008].map(y => onNose(x + .008, y, -.004)), .0016, MAT.chrome);
  }
  for (const y of [.265, .3, .335]) bar([0, .15, .3, .45, .58].map(x => onNose(x, y, -.012)), .0045, MAT.black);
  // blue lamps in the grille
  o.both(onNose(.25, .636, .012), onNose(.36, .636, .012), onNose(.36, .67, .012), onNose(.25, .67, .012), [M.TLAMP, [.42, .48, .62], [0, .9]]);
  for (const [a, b, c1, d] of [[.244, .366, .63, .636], [.244, .366, .67, .676], [.244, .25, .636, .67], [.36, .366, .636, .67]])
    o.both(onNose(a, c1, .012), onNose(b, c1, .012), onNose(b, d, .012), onNose(a, d, .012), MAT.black);
  for (const [p, q] of [[[.244, .63], [.366, .63]], [[.366, .63], [.366, .676]], [[.366, .676], [.244, .676]], [[.244, .676], [.244, .63]]])
    o.both(onNose(...p, -.03), onNose(...q, -.03), onNose(...q, .012), onNose(...p, .012), MAT.black);
  // handles
  const yc = z => LINES[4].y(cut(c => plan(c)[1] < z));
  const pad = (z0, z1, y, h, d, mat) => {
    const n = 5, S = [[-h, -.003], [-h * .75, d * .8], [0, d], [h * .75, d * .8], [h, -.003]];
    const at = (k, j) => onSide(mix(z0, z1, k / n), y + S[j][0], k === 0 || k === n ? Math.min(S[j][1], 0) : S[j][1]);
    for (let k = 0; k < n; k++) for (let j = 0; j + 1 < S.length; j++) o.both(at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j), mat);
  };
  for (const z of [-.05, -1.03]) { const y = yc(z) - .052; pad(z - .108, z + .108, y, .016, .027, PAINT); pad(z - .1, z + .1, y - .001, .0045, .0295, MAT.chrome); }
  mirrors(o);
  o.into(m, 40);
  for (const g of [-1, 1]) {
    box(m, [g > 0 ? FOOT[0][0] : -FOOT[0][0] - FOOT[1][0], FOOT[0][1], FOOT[0][2]], FOOT[1], MAT.black);
    for (const w of [AX, -AX]) { // liners of the arches
      const n = 18, r = .395, A = [-1, ...Array.from({ length: n + 1 }, (_, k) => k / n * Math.PI)];
      const P = (k, x) => k > n + 1 ? [g * x, .203, w - r] : [g * x, A[k] < 0 ? .203 : R + Math.sin(A[k]) * r, w + Math.cos(Math.max(0, A[k])) * r];
      const xo = k => { const p = P(k, 1); return Math.min(.885, onSide(p[2], Math.max(.2, p[1]))[0] - .012); };
      for (let k = 0; k < n + 2; k++) {
        const e = [P(k, .5), P(k + 1, .5), P(k + 1, xo(k + 1)), P(k, xo(k))], t = [[g * .5, .203, w], P(k, .5), P(k + 1, .5)];
        m.quad(...(g > 0 ? e : e.reverse()), null, MAT.dark[1], M.RUBBER, [0, 0]);
        m.tri(...(g > 0 ? [t[0], t[2], t[1]] : t).map(p => m.vert(p, [g, 0, 0], [0, 0], MAT.dark[1], M.RUBBER, [0, 0])));
      }
    }
  }
  // underside
  for (const [a, b] of [
    [[-.5, .195, -1.98], [1, .17, 4.05]], [[-.875, .188, -1.01], [.37, .1, 2.02]], [[.505, .188, -1.01], [.37, .1, 2.02]], [[-.62, .285, -2.29], [1.24, .08, .47]],
    [[-.82, .2, -1.95], [1.64, .15, .12]], [[-.8, .29, -2.14], [1.6, .06, .2]], [[-.58, .172, 1.82], [1.16, .1, .36]], [[-.7, .176, 1.82], [1.4, .1, .2]], [[-.83, .18, 1.82], [1.66, .1, .08]],
  ]) box(m, a, b, MAT.dark);
  // plates
  { const z = skin(17, .43)[2] + .006; box(m, [-.268, .3975, z - .1], [.536, .125, .1], MAT.black); plate(m, 'superb', [0, .46, z + .006], 1); }
  { const a = skin(0, .776)[2] + .006, b = skin(0, .888)[2] + .006; plate(m, 'superb', [0, .832, a - .004], -1, b - a); }
  // rubber lips between both screens and the body
  {
    const f = new Soup(), ends = k => k >= 0 && k < K && (BASE[k][1] > .78 || BASE[k][1] < -2.09) ? 1 : 0;
    const P = (i, w) => {
      const a = BASE[Math.max(0, i - 1)], b = BASE[Math.min(K - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), p = BASE[i], q = cabin(i, .05);
      const n = i === 0 ? [0, -1] : i === K - 1 ? [0, 1] : [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      const at = (d, h) => { const x = Math.max(0, p[0] + n[0] * d), z = p[1] + n[1] * d; return [x, deck(x, z) + h, z]; };
      const v = d => [Math.max(0, q[0] + n[0] * d), q[1] + .4 * Math.abs(d) * w, q[2] + n[1] * d];
      return [at(.018 * w, -.004), at(.013 * w, .008 * w - .004), v(.005 * w), v(-.01)];
    };
    for (let i = 0; i + 1 < K; i++) if (ends(i) || ends(i + 1)) { const a = P(i, ends(i)), b = P(i + 1, ends(i + 1)); for (let k = 0; k < 3; k++) f.both(a[k], a[k + 1], b[k + 1], b[k], MAT.black); }
    f.into(m, 60);
  }
  // wipers
  const G = (x, t) => { for (let i = K - 1; i > 0; i--) { const a = cabin(i, t), b = cabin(i - 1, t); if (Math.abs(x) <= b[0]) { const p = mixv(a, b, (Math.abs(x) - a[0]) / (b[0] - a[0])); return [x, p[1] + .009, p[2] + .008]; } } };
  for (const [x0, x1] of [[.64, 0], [0, -.54]]) for (let k = 0; k < 4; k++) { const B = u => G(mix(x0, x1, u), .035 + .06 * u); tube(m, B(k / 4), B((k + 1) / 4), .007, MAT.black, 5); }
  // aerial fin
  {
    const f = new Soup(), at = (x, y, z) => [x, roofY(x, -1.12 + z) - .003 + y, -1.12 + z], B = [[-.075, .013], [-.04, .02], [.02, .017], [.078, .002]], H = [[-.07, .046], [-.045, .056], [0, .036], [.078, .002]];
    for (let i = 0; i < 3; i++) f.both(at(B[i][1], 0, B[i][0]), at(0, H[i][1], H[i][0]), at(0, H[i + 1][1], H[i + 1][0]), at(B[i + 1][1], 0, B[i + 1][0]), PAINT);
    f.tri(at(.013, 0, -.075), at(-.013, 0, -.075), at(0, .046, -.07), PAINT);
    f.into(m, 30);
  }
  lettering(m);
  lightBar(m);
  return m;
}

/** 17 inch alloy with ten slim blades in pairs, 215/55 tyre */
export function wheel() {
  const t = new Mesh(), L = (p, n, [mat, col, e]) => t.lathe([0, 0, 0], p, n, col, mat, e), FACE = MAT.alloy, SHADE = [M.METAL, [.05, .052, .056], [0, 0]];
  L([[.2, -.1], [.28, -.1075], [.316, -.1], [R, -.078], [R, -.03], [R - .005, -.027], [R - .005, -.02], [R, -.017], [R, .017], [R - .005, .02], [R - .005, .027], [R, .03], [R, .078], [.317, .098], [.282, .1075], [.24, .105], [.226, .094]], 44, MAT.tyre);
  L([[.226, .094], [.223, .1], [.214, .098], [.208, .075], [.2, 0], [.2, -.05]], 44, FACE);
  L([[.2, -.03], [0, -.03]], 24, MAT.dark);
  L([[.15, .004], [0, .004]], 28, MAT.grey);
  L([[.06, .03], [.057, .062], [.048, .07], [.03, .072], [.028, .076], [0, .078]], 24, FACE);
  for (let k = 0; k < 10; k++) {
    const b = Math.floor(k / 2) / 5 * 2 * Math.PI + (k % 2 ? .19 : -.19) * 1.25, turn = k % 2 ? -.10 : .10;
    const st = [[.04, .012, .064, turn], [.1, .0135, .074, turn * .35], [.16, .018, .081, 0], [.214, .025, .088, 0]], X = [[1, -.045], [1, -.006], [.55, 0], [-.55, 0], [-1, -.006], [-1, -.045]];
    const p = (j, [q, dy]) => { const [r, w, y, o] = st[j], d = [Math.cos(b + o), Math.sin(b + o)]; return [d[0] * r - d[1] * w * q, y + dy, d[1] * r + d[0] * w * q]; };
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { const [mat, col, e] = i % 4 ? FACE : SHADE; t.quad(p(j, X[i]), p(j + 1, X[i]), p(j + 1, X[i + 1]), p(j, X[i + 1]), null, col, mat, e); }
  }
  t.box([-.03, 0, .1], [.06, .03, .06], MAT.grey[1], M.METAL, [0, 0]);
  return wheelFrom(t);
}

// ---- front doors, see doors.mjs
const MIRROR = (() => {
  const s = new Soup(), k = p => p.slice(0, 3).map(v => Math.round(Math.abs(v) * 1e4)).join();
  mirrors(s);
  const set = new Set(s.t.flatMap(t => t.p.map(k))), [a, d] = FOOT;
  for (const x of [a[0], a[0] + d[0]]) for (const y of [a[1], a[1] + d[1]]) for (const z of [a[2], a[2] + d[2]]) set.add(k([x, y, z]));
  return p => set.has(k(p));
})();
/** the left front door, for openDoors in doors.mjs */
export const DOORS = {
  outline: [
    [.90, .915], [.925, .82], [.945, .68], [.94, .5], [.915, .36], [.87, .31], [-.16, .31], [-.165, .5], [-.215, .7], [-.2202, .84], [-.2217, .9], [-.225, .99], [-.2263, 1.0],
    [-.28, 1.377], [.09, 1.35], [.24, 1.296], [.62, 1.05], [.72, .985], [.76, .965],
  ],
  window: WINDOW, also: f => f.every(MIRROR), min: y => y < .95 ? .7 : .45, hinge: [.92, .87], paint: PAINT, jamb: .03,
  cabin: {
    floor: .3, roof: 1.4, dash: .67, back: -.95, front: .99, half: .8, top: .52, belt: .975, trim: TRIM, lining: LINING, seat: [.38, .42, .13], wheel: [.38, .88, .48],
    line: f => f[0][11] !== M.RUBBER && f.some(v => v[2] > -.95) && !f.every(v => v[1] < .96 && v[2] > .72) && !f.every(v => v[1] < 1.0 && v[2] < -.24) && f.every(v => v[1] < 1.48),
  },
};
export const doors = () => openDoors(body(), DOORS);
