// Rear of the G 63: door with window and spare wheel, corners with the lamps, bumper, and what is seen under the car. See gclass.mjs.
// Drawn after press photos of the W465. Seen from behind the door opens to the left: hinges on the left, handle on the right.
// Most parts are stacks of closed outlines, each drawn counter-clockwise in x and y and running from the outside of the part to its middle.
import { MAT, box, hex, mix, norm, plate, tube } from './kit.mjs';
import { AX, PAINT, BLACK, DARK, ALLOY, PLASTIC, BELT, FOOT, HEAD, ROUND, ZR, Skin, loop, xy, soft, rect, wide, back } from './gclass-lines.mjs';
import { DARK_CHROME, emblem, flat, letters } from './badges.mjs';

const GLOSS = MAT.paint(hex('#25282c')), SMOKE = MAT.paint(hex('#3a0d10')), REFLECTOR = MAT.paint(hex('#b3141b'));
const SMOKED = MAT.paint(hex('#3b3638')), COVER = MAT.paint(hex('#363a40')); // glass between the lights, cover of the spare wheel
const RIM = MAT.paint(hex('#4a4f55'));
const STEEL = [ALLOY[0], [.36, .365, .375], [0, 0]];
const FOLD = 1.235, CROWN = HEAD - ROUND; // the pressed line round the body, and where the round edge of the roof begins
/** z of the back of the car at a height, d metres in front of it: upright below the fold, leaning forwards above it */
const rear = (y, d = 0) => ZR + Math.max(0, y - FOLD) * (-2.205 - ZR) / (CROWN - FOLD) - d;
/** half the width of the door at a height */
const joint = y => mix(.615, .588, Math.min(1, Math.max(0, (y - FOLD) / .61)));
const pane = g => soft(wide(.547 - g, .524 - g, 1.315 + g, 1.805 - g), .045, 4);

/** how far the back looks up at a height */
const tilt = y => .15 * Math.min(1, Math.max(0, y - BELT) / .028);

/** cuts into the skin, before it is finished */
export const cuts = ({ k, c }) => {
  // the skin has a ledge below the rear window: its points are moved out to the flat back, fully in the middle and less and less round the corners
  const key = y => Math.round(y * 1e4);
  for (const skin of [k, c]) {
    const low = new Map(), hidden = v => Math.abs(v[1] - 1.232) < 4e-4 && v[4] > .99;
    const mine = v => v[1] > 1.062 && v[1] < CROWN + 1e-4 && !hidden(v);
    for (const f of skin.f) for (const v of f.p) if (mine(v)) low.set(key(v[1]), Math.min(low.get(key(v[1])) ?? 9, v[2]));
    for (const f of skin.f) f.p = f.p.map(v => {
      const z = low.get(key(v[1])), r = v[1] <= BELT ? .08 : skin === c ? mix(.05, .06, (v[1] - FOOT) / (CROWN - FOOT)) : mix(.08, .05, (v[1] - BELT) / .035);
      if (z === undefined || !mine(v) || z > -2.15) return v;
      const w = Math.max(0, 1 - (v[2] - z) / r) ** 2;
      if (w < .001) return v;
      return [v[0], v[1], mix(v[2], rear(v[1]), w), ...norm([Math.sqrt(1 - Math.min(1, w)), tilt(v[1]), -Math.sqrt(w)])];
    });
  }
  c.fill(xy, pane(-.006), null, back);
};

/** the spare wheel in its cover, on a carrier on the door */
const spare = ({ m, s, stack }) => {
  const Y = 1.165, ring = (r, z, n) => Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2;
    return [Math.cos(a) * r, Y + Math.sin(a) * r, z];
  });
  const turn = (prof, mat, n = 52, cap = false) => stack(prof.map(([r, z]) => ring(r, z, n)), mat, cap);
  const foot = (g, z) => soft(wide(.17 - g, .13 - g, .87 + g, 1.2 - g), .04, 3).map(([x, y]) => [x, y, z]);
  stack([foot(0, -2.305), foot(0, -2.316), foot(.008, -2.322)], PLASTIC, true);
  turn([[.12, -2.3], [.12, -2.345]], PLASTIC, 20);
  // housing: narrower towards the car, a rim round the face
  turn([[.05, -2.336], [.3, -2.336], [.335, -2.342], [.352, -2.356], [.366, -2.42], [.374, -2.478]], PLASTIC);
  turn([[.374, -2.478], [.386, -2.482], [.392, -2.488], [.392, -2.502], [.389, -2.508], [.381, -2.51], [.379, -2.505]], BLACK);
  // face: a broad slanted border and a slightly domed middle
  turn([[.379, -2.505], [.3775, -2.511], [.373, -2.5155], [.31, -2.5655], [.305, -2.568]], COVER);
  turn([[.305, -2.568], [.3, -2.5688], [.15, -2.5738], [.05, -2.576]], COVER, 52, true);
  // plaque with the star, reaching to the right edge of the face; it follows the dome
  const X = .045, z = (x, d) => -2.5762 + Math.max(0, Math.abs(x) - .05) * .034 - d;
  const flag = (g, d) => {
    const h = .052 - g, right = -.258 + g, o = [];
    for (const x of [right, -.2, -.14, -.08, -.02]) o.push([x, Y - h, z(x, d)]);
    for (let i = 0; i <= 12; i++) o.push([X + Math.sin(i * Math.PI / 12) * h, Y - Math.cos(i * Math.PI / 12) * h, z(X, d)]);
    for (const x of [-.02, -.08, -.14, -.2, right]) o.push([x, Y + h, z(x, d)]);
    return o;
  };
  stack([flag(-.004, -.004), flag(-.0035, .0025), flag(-.002, .004), flag(.001, .004), flag(.0025, .0015)], RIM);
  const f = flag(.0025, .0015), n = f.length;
  for (let i = 0; 2 * i + 2 < n; i++) s.quad(f[i], f[n - 1 - i], f[n - 2 - i], f[i + 1], BLACK);
  emblem(m, flat([X, Y, -2.579], [0, 0, -1]), 'mercedes', .092);
  box(m, [-.04, .774, -2.385], [.08, .012, .085], PLASTIC); // foot of the carrier, seen under the cover
};

/** the door: a raised panel with the pane in it, high brake lamp, hinges, handle */
const door = ({ m, stack }) => {
  const P = .008;
  /** half a row of the panel: k tells how high it stands, up how far it looks up */
  const line = (y, d, up) => [[0, d, 0], [.3, d, 0], [.5, d, 0], [joint(y) - .011, d, .08], [joint(y) - .0035, d * .72, .75], [joint(y), -.002, 1]]
    .map(([x, h, t]) => [x, y, rear(y, h), ...norm([t, up + tilt(y), -1])]);
  const D = new Skin().shell([line(.718, -.002, -1), line(.7215, .0058, -.75), line(.729, P, -.08), line(1, P, 0), line(BELT, P, 0),
    line(1.213, P, 0), line(1.225, P, 0), line(FOLD, P, 0), line(1.55, P, 0), line(1.84, P, 0), line(1.845, -.002, 1)], PAINT);
  D.fill(xy, pane(0), null, () => true).into(m);
  const at = (l, d) => l.map(([x, y]) => [x, y, rear(y, d)]), low = (l, d) => l.map(([x, y]) => [x, y, ZR - d]);
  const disc = (x, y, r, n = 24) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * r, y + Math.sin(i / n * Math.PI * 2) * r]);
  stack([at(pane(0), P), at(pane(.004), P - .001), at(pane(.007), P - .004)], PLASTIC);
  stack([at(pane(.007), P - .004), at(pane(.021), P - .0035)], BLACK);
  stack([at(pane(.021), P - .0035), at(pane(.022), P - .0035)], MAT.glass, true);

  // hood with the high brake lamp at the upper edge of the pane
  const hood = (g, d) => at(soft([[-.262 + g, 1.796 + g / 2], [.262 - g, 1.796 + g / 2], [.225 - g, 1.84 - g], [-.225 + g, 1.84 - g]], .008, 2), d);
  stack([hood(0, 0), hood(0, .016), hood(.003, .024), hood(.007, .026)], PLASTIC, true);
  for (let i = 0; i < 10; i++) {
    const [a, b] = [mix(-.215, .215, i / 10), mix(-.215, .215, (i + 1) / 10)], l = d => at(rect(a, 1.807, b, 1.8265), d);
    stack([l(.026), l(.0295)], MAT.brake, true);
  }

  // hinges on the left: a black foot, a cover in body colour standing on it across the joint, and the black pin at its side to the door
  for (const y of [.915, 1.285]) {
    const x = joint(y) + .012, z = rear(y) - .019;
    const hull = (g, d) => at(soft(rect(x - .036 + g, y - .043 + g, x + .036 - g, y + .043 - g), .009, 2), d);
    stack([hull(0, -.003), hull(0, .012), hull(.003, .014)], PLASTIC, true);
    stack([hull(.008, .013), hull(.008, .022), hull(.0105, .0255), hull(.015, .027)], PAINT, true);
    const pin = (h, g) => Array.from({ length: 10 }, (_, i) => [x - .034 + Math.cos(i * Math.PI / 5) * g, y + h, z + Math.sin(i * Math.PI / 5) * g]);
    stack([pin(-.05, 1e-4), pin(-.05, .0095), pin(-.0485, .011), pin(.0485, .011), pin(.05, .0095)], PLASTIC, true);
  }

  // handle on the right: a pressed square field, a round dish in it, and a black grip with the lock
  const H = 1.045, field = (g, d) => low(soft(rect(-.602 + g, H - .068 + g, -.448 - g, H + .068 - g), .018, 3), d);
  stack([field(0, P - .001), field(.002, P + .0025), field(.005, P + .003), field(.008, P + .002)], PAINT, true);
  const dish = (r, d) => low(disc(-.527, H + .002, r), d);
  stack([dish(.041, P + .001), dish(.039, P + .0045), dish(.036, P + .005), dish(.031, P + .0032)], PAINT, true);
  for (const x of [-.592, -.474]) box(m, [x, H - .012, ZR - .034], [.018, .024, .03], PLASTIC, 'xXyYz');
  const grip = (g, d) => low(soft(rect(-.598 + g, H - .0165 + g, -.452 - g, H + .0165 - g), .009, 3), d);
  stack([grip(.006, .026), grip(.001, .03), grip(0, .037), grip(.003, .042), grip(.008, .044)], PLASTIC, true);
  box(m, [-.592, H - .0105, ZR - .026], [.134, .021, .001], PLASTIC, 'Z');
  const lock = (r, d) => low(disc(-.577, H, r, 14), d);
  stack([lock(.0105, .043), lock(.01, .047), lock(.008, .048)], STEEL, true);
  const lid = (r, d) => low(disc(-.01, .85, r), d);
  stack([lid(.038, P - .001), lid(.037, P + .0015), lid(.034, P + .0022)], PAINT, true); // round cover low on the door

  /** a flat place whose letters are drawn wider than the font has them, as on the car */
  const broad = (x, k) => { const at = flat([x, H - .013, ZR], [0, 0, -1]); return (u, v, h) => at(u * k, v, h); };
  letters(m, broad(-.725, 1.25), 'G63', .028, { bold: .25, gap: .2, mat: MAT.dark });
  letters(m, broad(.74, 1.45), 'AMG', .026, { bold: .25, gap: .2, mat: MAT.dark });
};

/** lamps on the corners of the body, right above the bumper */
const lamps = ({ s }) => {
  const R = .08, F = .785, L = Math.PI / 2 * R; // round corner of the body: radius, where it starts, its length
  /** a place on the corner: u metres from the middle of the car along the skin, d in front of it */
  const on = (e, [u, y], d) => {
    const a = Math.min(Math.PI / 2, Math.max(0, u - F) / R), far = Math.max(0, u - F - L);
    return [e * (Math.min(u, F) + Math.sin(a) * (R + d)), y, ZR + R - Math.cos(a) * (R + d) + far];
  };
  const [A, Z, B, T] = [.628, .985, .7225, .8345], M = (B + T) / 2;
  const knots = (a, b) => [a, ...Array.from({ length: 7 }, (_, i) => F + L * i / 6).filter(u => u > a + .004 && u < b - .004), b];
  for (const e of [1, -1]) {
    const q = (a, b, c, d, mat) => e > 0 ? s.quad(a, b, c, d, mat) : s.quad(d, c, b, a, mat);
    /** a face between two lines on the lamp: both run from the middle of the car outwards, the first one below */
    const band = (l, h, d, D, mat) => {
      for (let i = 0; i + 1 < l.length; i++) q(on(e, l[i], d), on(e, h[i], D), on(e, h[i + 1], D), on(e, l[i + 1], d), mat);
    };
    // housing: smoked red, rounded at its outer end
    const U = [...knots(A, Z - .024), Z - .014, Z - .006, Z - .0015, Z];
    const side = (h, g) => U.map(u => {
      const c = Z - .024, t = Math.min(1, Math.max(0, u - c) / .024), r = .024 - g;
      return [u === A ? A + g : t ? c + t * r : u, M + h * ((T - B) / 2 - .024 + r * Math.sqrt(1 - t * t))];
    });
    const [lo, hi, LO, HI] = [side(-1, 0), side(1, 0), side(-1, .004), side(1, .004)];
    band(lo, lo, -.003, .005, SMOKE);
    band(lo, LO, .005, .009, SMOKE);
    band(LO, HI, .009, .009, SMOKE);
    band(HI, hi, .009, .005, SMOKE);
    band(hi, hi, .005, -.003, SMOKE);
    q(on(e, lo[0], -.003), on(e, hi[0], -.003), on(e, HI[0], .009), on(e, LO[0], .009), SMOKE);
    q(on(e, LO.at(-1), .009), on(e, HI.at(-1), .009), on(e, hi.at(-1), -.003), on(e, lo.at(-1), -.003), SMOKE);
    // a bracket of light, open towards the door: along below, round the outer end, and back above
    const bracket = (a, z, h, w, r, d0, d1, mat) => {
      const V = knots(a, z - r), run = g => {
        const H = h - g, c = Math.max(.003, r - g), turn = [];
        for (const v of [-1, 1]) for (let i = 0; i <= 3; i++) {
          const t = (v < 0 ? i - 3 : i) * Math.PI / 6;
          turn.push([z - r + Math.cos(t) * c, M + v * (H - c) + Math.sin(t) * c]);
        }
        return [...V.map(u => [u, M - H]), ...turn, ...[...V].reverse().map(u => [u, M + H])];
      };
      const [o, i] = [run(0), run(w)];
      q(on(e, o[0], d0), on(e, i[0], d0), on(e, i[0], d1), on(e, o[0], d1), mat);
      q(on(e, i.at(-1), d0), on(e, o.at(-1), d0), on(e, o.at(-1), d1), on(e, i.at(-1), d1), mat);
      for (let j = 0; j + 1 < o.length; j++) {
        if (Math.hypot(o[j][0] - o[j + 1][0], o[j][1] - o[j + 1][1]) < 1e-6) continue;
        q(on(e, o[j], d1), on(e, i[j], d1), on(e, i[j + 1], d1), on(e, o[j + 1], d1), mat);
        q(on(e, o[j], d0), on(e, o[j], d1), on(e, o[j + 1], d1), on(e, o[j + 1], d0), mat);
        q(on(e, i[j], d1), on(e, i[j], d0), on(e, i[j + 1], d0), on(e, i[j + 1], d1), mat);
      }
    };
    bracket(A + .046, Z - .016, .0435, .0105, .026, .009, .0135, MAT.tail);
    bracket(A + .046, Z - .0265, .033, .0105, .0155, .009, .0135, MAT.brake);
    // between its arms: a dark smoked bar, in it narrow slits of the lamps for reversing and turning
    const bar = (a, z, y0, y1, d, mat) => {
      const l = knots(a, z).map(u => [u, y0]), h = l.map(([u]) => [u, y1]), D = .008;
      band(l, l, D, d, mat);
      band(l, h, d, d, mat);
      band(h, h, d, D, mat);
      q(on(e, l[0], D), on(e, h[0], D), on(e, h[0], d), on(e, l[0], d), mat);
      q(on(e, l.at(-1), d), on(e, h.at(-1), d), on(e, h.at(-1), D), on(e, l.at(-1), D), mat);
    };
    bar(A + .046, Z - .04, M - .0185, M + .0185, .0112, DARK);
    bar(A + .05, Z - .046, M - .0115, M + .0115, .0126, SMOKED);
    bar(A + .056, F + .022, M - .0028, M + .0028, .0138, MAT.reverse);
    bar(F + .03, Z - .054, M - .0028, M + .0028, .0138, MAT.amber);
  }
};

/** bumper: painted, its middle set back for the plate, two black upright bands, a black lower part */
const bumper = ({ m, s, stack }) => {
  const BACK = -2.41, STEP = .31, WIDE = .98, plan = [[STEP, BACK, 0, -1], ...loop(WIDE, BACK, 2, .14, .1, 8).slice(1, 10)];
  const S = [[.4, .14], [.402, .1], [.412, .07], [.445, .04], [.492, .014], [.506, .006], [.53, .001], [.56, 0], [.662, 0], [.68, .003], [.692, .011],
    [.699, .024], [.7015, .04], [.704, .14]];
  const N = S.map((_, j) => {
    const [a, b] = [S[Math.max(0, j - 1)], S[Math.min(S.length - 1, j + 1)]], w = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / w, (b[1] - a[1]) / w];
  });
  // its side is the edge of the wheel arch: there it rises a little, tucks in less, and turns inwards with a round lip
  const LIP = [[0, -.014, 1, 0], [.0025, -.005, .85, .5], [.008, -.001, .45, .9], [.016, 0, 0, 1]];
  const edge = ([y, d], j) => {
    const h = y + .016 * Math.max(0, (.53 - y) / .13), x = .974 - (y > .53 ? d : Math.min(.04, d * .5)), z = -1.875 - .2 * (.6 - h);
    return LIP.map(([g, f, a, b]) => [x - g, h, z + f, a * N[j][0], N[j][1] * a, b]);
  };
  const row = ([y, d], j) => [...plan.map(([x, z, p, q]) => [x - p * d, y, z - q * d, p * N[j][0], N[j][1], q * N[j][0]]), ...edge([y, d], j)];
  const K = new Skin().shell(S.map(row), PAINT);
  const under = [[-.7, .39], [.7, .39], [.695, .405], [.6, .488], [.585, .492], [-.585, .492], [-.6, .488], [-.695, .405]];
  K.fill(xy, under, PLASTIC, v => v[2] < -.3 || v[1] < -.5);
  K.into(m);
  const end = S.map((q, j) => edge(q, j)[3]), INNER = .82; // the wall behind the lip, as far as the liner of the arch
  for (let j = 0; j + 1 < end.length; j++) {
    const [[a, b, c], [d, e, f]] = [end[j], end[j + 1]];
    s.both([INNER, b, c], [a, b, c], [d, e, f], [INNER, e, f], b < .6 ? DARK : PAINT);
  }
  // its underside, from the round corner to that wall
  const first = row(S[0], 0).slice(6, -1).map(p => p.slice(0, 3));
  for (let j = 0; j + 1 < first.length; j++) s.both(first[j], first[j + 1], [INNER, first[j + 1][1], first[j + 1][2]], [INNER, first[j][1], first[j][2]], DARK);
  // the middle, set back, with slanted steps at its ends
  const IN = .024, half = .294, z = d => BACK + Math.min(.14, d);
  for (let j = 0; j + 1 < S.length; j++) {
    const [[y0, d0], [y1, d1]] = [S[j], S[j + 1]], mat = y1 < .495 ? PLASTIC : PAINT, a = z(d0 + IN), b = z(d1 + IN);
    s.quad([half, y0, a], [-half, y0, a], [-half, y1, b], [half, y1, b], mat);
    s.both([STEP, y0, z(d0)], [half, y0, a], [half, y1, b], [STEP, y1, z(d1)], mat);
  }
  // bands: they bow over the bumper from its top to the black part
  const T = S.slice(4), W = [[-.043, -.002], [-.041, .004], [-.03, .0055], [.03, .0055], [.041, .004], [.043, -.002]];
  for (const e of [1, -1]) for (let j = 0; j + 1 < T.length; j++) for (let i = 0; i + 1 < W.length; i++) {
    const p = (k, [x, h]) => [e * .452 + x, T[k][0] + N[k + 4][1] * h, BACK + T[k][1] - N[k + 4][0] * h];
    s.quad(p(j, W[i + 1]), p(j, W[i]), p(j + 1, W[i]), p(j + 1, W[i + 1]), GLOSS);
  }
  // plate on its holder, two lamps over it, and the socket beside it
  const zs = BACK + IN;
  box(m, [-.28, .528, zs - .0075], [.56, .128, .01], PLASTIC, 'xXyYz');
  plate(m, 'gclass', [0, .592, zs - .014], -1);
  for (const x of [-.15, .09]) {
    box(m, [x, .661, zs - .015], [.06, .009, .016], PLASTIC, 'xXyYz');
    box(m, [x + .006, .659, zs - .0125], [.048, .002, .01], MAT.lens, 'xXyz');
  }
  const slot = (g, d) => soft(rect(.336 + g, .553 + g, .372 - g, .655 - g), .012, 3).map(([x, y]) => [x, y, BACK - d]);
  stack([slot(0, -.002), slot(0, .003), slot(.003, .0045), slot(.007, .001)], PLASTIC, true);

  // reflectors and parking sensors follow the round corners
  const on = (e, u, y, d) => {
    const a = Math.max(0, u - .84) / .14;
    return [e * (Math.min(u, .84) + Math.sin(a) * (.14 + d)), y, BACK + .14 - Math.cos(a) * (.14 + d)];
  };
  for (const e of [1, -1]) {
    const q = (a, b, c, d, mat) => e > 0 ? s.quad(a, b, c, d, mat) : s.quad(d, c, b, a, mat), U = [.64, .74, .84, .875, .895, .912];
    const r = [[.624, -.001], [.6255, .0045], [.6465, .0045], [.648, -.001]];
    for (let i = 0; i + 1 < U.length; i++) for (let j = 0; j < 3; j++) {
      const [u, v] = [U[i], U[i + 1]];
      q(on(e, u, ...r[j]), on(e, u, ...r[j + 1]), on(e, v, ...r[j + 1]), on(e, v, ...r[j]), REFLECTOR);
    }
    q(on(e, .64, ...r[0]), on(e, .64, ...r[3]), on(e, .64, ...r[2]), on(e, .64, ...r[1]), REFLECTOR);
    q(on(e, .912, ...r[1]), on(e, .912, ...r[2]), on(e, .912, ...r[3]), on(e, .912, ...r[0]), REFLECTOR);
    for (const x of [.39, .78, .945]) {
      const dot = (r, d) => Array.from({ length: 12 }, (_, i) => on(e, x + e * Math.cos(i * Math.PI / 6) * r, .565 + Math.sin(i * Math.PI / 6) * r, d));
      stack([dot(.0135, -.002), dot(.0125, .002), dot(.0095, .0028)], PAINT, true);
    }
  }
};

/** what is seen under the car from behind: a tray above the bumper's edge, frame, rigid axle */
const below = ({ m, s, stack }) => {
  s.both([0, .401, -2.28], [.85, .401, -2.28], [.85, .401, -1.95], [0, .401, -1.95], DARK);
  s.both([.496, .362, -1.92], [.496, .362, -.97], [.496, .41, -.97], [.496, .41, -1.92], DARK); // and beside them
  // behind the liners of the arches
  s.both([.908, .323, -1.98], [.466, .323, -1.98], [.466, .425, -1.98], [.908, .425, -1.98], DARK);
  s.both([.952, .351, -1.937], [.48, .351, -1.937], [.48, .5, -1.915], [.952, .5, -1.915], DARK);
  // rails of the frame, a cross member, and the arms that hold the axle
  for (const e of [1, -1]) {
    box(m, [e * .43 - .035, .345, -2.24], [.07, .06, 1.3], DARK);
    tube(m, [e * .56, .39, -AX], [e * .5, .4, -AX + .75], .03, DARK, 8);
  }
  box(m, [-.43, .35, -2.2], [.86, .045, .07], DARK);
  tube(m, [-.68, .397, -AX], [.68, .397, -AX], .045, PLASTIC, 10);
  // housing of the differential, a little to the right
  const ball = Array.from({ length: 7 }, (_, j) => Array.from({ length: 12 }, (_, i) => {
    const t = j / 6 * Math.PI, a = i / 6 * Math.PI;
    return [-.08 + Math.cos(a) * Math.sin(t) * .125, .385 + Math.sin(a) * Math.sin(t) * .125, -AX + Math.cos(t) * .13];
  }));
  stack(ball, PLASTIC);
};

/** the parts of their own */
export function tail(shop) {
  const { s } = shop;
  /** closed outlines joined one after another, from the outside of a part to its middle; cap closes the last one */
  const stack = (L, mat, cap) => {
    const n = L[0].length, z = L.at(-1);
    for (let j = 0; j + 1 < L.length; j++) for (let i = 0; i < n; i++) s.quad(L[j][i], L[j + 1][i], L[j + 1][(i + 1) % n], L[j][(i + 1) % n], mat);
    if (cap) for (let i = 1; i + 1 < n; i++) s.tri(z[0], z[i + 1], z[i], mat);
  };
  for (const part of [door, spare, lamps, bumper, below]) part({ ...shop, stack });
}
