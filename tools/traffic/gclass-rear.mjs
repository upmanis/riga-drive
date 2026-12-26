// Rear of the G 63: door with window, wiper and spare wheel, bumper with lamps, roof lip, aerial, and what is seen under the car. See gclass.mjs.
// Most parts are stacks of closed outlines, each drawn counter-clockwise in x and y and running from the outside of the part to its middle.
import { MAT, box, hex, mix, plate, tube } from './kit.mjs';
import { AX, PAINT, BLACK, DARK, CHROME, ALLOY, PLASTIC, ZR, FOOT, HEAD, ROUND, loop, xy, soft, rect, wide, back } from './gclass-lines.mjs';
import { emblem, flat, letters } from './badges.mjs';

const PANE = [1.33, 1.77], REFLECTOR = [PAINT[0], hex('#5a0a0a'), [0, 0]], STEEL = [ALLOY[0], [.36, .365, .375], [0, 0]];
/** z of the leaning back of the cabin at a height */
const lean = y => mix(ZR + .035, -2.205, (y - FOOT + .004) / (HEAD - ROUND - FOOT + .004));
/** height of the roof near its rear edge */
const roof = (x, z) => HEAD + .042 + .029 * (1 - (x / .7) ** 2) - .012 * ((z + .85) / 1.35) ** 2;

/** cuts into the skin, before it is finished */
export const cuts = ({ k, c }) => {
  c.fill(xy, soft(wide(.62, .585, 1.3, 1.8), .06), BLACK, back).fill(xy, soft(wide(.59, .555, ...PANE), .05), MAT.glass, back);
};

/** the spare wheel hangs on a carrier on the door */
const spare = ({ m, s, stack }) => {
  const Y = 1.085, ring = (r, z, n = 44) => Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2;
    return [Math.cos(a) * r, Y + Math.sin(a) * r, z];
  });
  const turn = (prof, mat, n, cap) => stack(prof.map(([r, z]) => ring(r, z, n)), mat, cap);
  // plate on the door, hub, and four arms
  stack([.17, .165].map((r, i) => ring(r, ZR - .008 * (i + 1), 20)), PLASTIC, true);
  turn([[.085, -2.306], [.075, -2.352]], PLASTIC, 16);
  for (const a of [.11, .89, 1.2, 1.8]) {
    const [x, y] = [Math.cos(a * Math.PI), Math.sin(a * Math.PI)];
    tube(m, [x * .27, Y + y * .27, -2.285], [x * .16, Y + y * .16, -2.35], .014, PLASTIC, 6);
  }
  // back of the tyre, as far as the cover leaves it open
  turn([[.06, -2.342], [.32, -2.342], [.36, -2.355], [.373, -2.38]], DARK, 28);
  // cover: a steel band round the tread, a painted face with a step, and a flat middle for the star
  turn([[.372, -2.366], [.384, -2.366], [.39, -2.375], [.39, -2.52], [.386, -2.544], [.372, -2.562],
    [.352, -2.567], [.342, -2.564]], STEEL);
  turn([[.342, -2.564], [.338, -2.5595], [.33, -2.5655], [.25, -2.5715], [.239, -2.5665]], PAINT);
  turn([[.239, -2.5665], [.231, -2.5695], [.13, -2.576]], PAINT, 44, true);
  emblem(m, flat([0, Y, -2.579], [0, 0, -1]), 'mercedes', .22);
};

/** the door: a panel that stands a little proud, the frame of its window, hinges, handle, wiper */
const door = ({ m, s, stack }) => {
  const at = (l, d) => l.map(([x, y]) => [x, y, ZR - d]), slope = (l, d) => l.map(([x, y]) => [x, y, lean(y) - d]);
  const panel = g => soft(rect(-.752 + g, .764 + g, .752 - g, 1.192 - g), .035, 4);
  stack([at(panel(0), -.008), at(panel(.001), .004), at(panel(.006), .008)], PAINT, true);
  const frame = g => soft(wide(.738 - g, .668 - g, 1.243 + g, 1.838 - g), .06, 4), seal = g => soft(wide(.625 - g, .59 - g, 1.295 + g, 1.805 - g), .065, 4);
  stack([slope(frame(0), -.004), slope(frame(.001), .004), slope(frame(.007), .008), slope(seal(-.004), .008)], PAINT);
  stack([slope(seal(-.004), .008), slope(seal(.002), .0105), slope(seal(.012), .012), slope(seal(.022), .0095), slope(seal(.038), .0015)], PLASTIC);

  // hinges on the right: a leaf on the body, a leaf on the door, and the pin
  for (const y of [.86, 1.115]) {
    const leaf = (a, b, h, d) => {
      const edge = g => soft(rect(a + g, y - h + g, b - g, y + h - g), .012, 2);
      stack([at(edge(0), -.006), at(edge(0), d - .003), at(edge(.003), d)], PAINT, true);
    };
    leaf(-.8, -.768, .036, .014);
    leaf(-.764, -.655, .03, .017);
    tube(m, [-.766, y - .046, -2.315], [-.766, y + .046, -2.315], .0125, PAINT, 12);
    for (const [e, r] of [[-1, .0125], [1, .0125]]) {
      const cap = Array.from({ length: 12 }, (_, i) => [-.766 + Math.cos(i * Math.PI / 6) * r, y + e * .046, -2.315 + Math.sin(i * Math.PI / 6) * r]);
      for (let i = 1; i < 11; i++) s.tri(...e < 0 ? [cap[0], cap[i], cap[i + 1]] : [cap[0], cap[i + 1], cap[i]], PAINT);
    }
    for (const x of [-.735, -.685]) {
      const bolt = (g, d) => at(Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * Math.PI / 4) * g, y + Math.sin(i * Math.PI / 4) * g]), d);
      stack([bolt(.0075, .016), bolt(.007, .0195), bolt(.0045, .021)], STEEL, true);
    }
  }

  // handle on the left: two feet, a grip, and the push button in it
  for (const x of [.5, .655]) box(m, [x, .981, -2.342], [.03, .034, .036], PAINT, 'xXyYz');
  const grip = (g, d) => at(soft(rect(.485 + g, .978 + g, .7 - g, 1.018 - g), .014, 3), d);
  stack([grip(.004, .034), grip(0, .038), grip(0, .046), grip(.006, .052)], PAINT, true);
  const button = r => Array.from({ length: 14 }, (_, i) => [.668 + Math.cos(i * Math.PI / 7) * r, .998 + Math.sin(i * Math.PI / 7) * r]);
  stack([at(button(.013), .05), at(button(.0125), .056), at(button(.0105), .0575)], CHROME, true);

  // wiper, parked along the foot of the window
  const on = (x, y, d) => [x, y, lean(y) - d];
  const pin = (g, d) => Array.from({ length: 12 }, (_, i) => on(-.13 + Math.cos(i * Math.PI / 6) * g, 1.272 + Math.sin(i * Math.PI / 6) * g, d));
  stack([pin(.017, -.002), pin(.017, .034), pin(.013, .038)], PLASTIC, true);
  const arm = (x, y, d, g) => Array.from({ length: 6 }, (_, i) => {
    const [, b, c] = on(x, y, d);
    return [x, b + Math.cos(i * Math.PI / 3) * g, c + Math.sin(i * Math.PI / 3) * g];
  });
  stack([arm(-.13, 1.272, .026, .011), arm(-.24, 1.31, .03, .01), arm(-.255, 1.316, .03, .006), arm(-.385, 1.361, .024, .005)], PLASTIC, true);
  box(m, [-.57, 1.354, lean(1.36) - .019], [.38, .011, .014], PLASTIC);
  box(m, [-.415, 1.352, lean(1.36) - .027], [.07, .018, .02], PLASTIC);

  letters(m, flat([.69, 1.108, ZR - .009], [0, 0, -1]), 'G 63', .05, { side: 1 });
  letters(m, flat([-.61, 1.108, ZR - .009], [0, 0, -1]), 'AMG', .05, { side: -1, slant: .2 });
};

/** bumper with the plate, lamps, reflectors and the lower part */
const rear = ({ m, s, bumper, stack, cell, bend }) => {
  const plan = loop(.94, -2.4, 2, .1, .1, 8).slice(0, 11).map((p, i) => i < 10 ? p : [.94, -1.93, 1, 0]);
  const B = bumper(plan, [[.497, .05], [.498, .012], [.503, .004], [.514, 0], [.722, 0], [.736, .003], [.746, .011], [.751, .024], [.757, .1]]);
  s.both([.842, .7565, -1.97], [.842, .7565, -2.302], [.7, .7565, -2.302], [.7, .7565, -1.97], PAINT); // closes its corners
  const R = g => soft(rect(-.3 + g, .53 + g, .3 - g, .694 - g), .025, 3);
  B.fill(xy, R(0), null, back);
  B.into(m);
  const low = bumper(plan, [[.392, .1], [.396, .075], [.408, .052], [.43, .042], [.5, .036]]);
  for (const f of low.f) f.mat = PLASTIC;
  low.into(m);
  // recess with the plate and its two lamps
  const deep = (g, z) => R(g).map(([x, y]) => [x, y, z]);
  stack([deep(0, -2.4), deep(.003, -2.397), deep(.008, -2.374)], PAINT);
  stack([deep(.008, -2.374), deep(.009, -2.374)], BLACK, true);
  plate(m, 'gclass', [0, .607, -2.38], -1);
  for (const x of [-.17, .1]) {
    box(m, [x, .6735, -2.394], [.07, .014, .018], BLACK, 'xXyz');
    box(m, [x + .008, .671, -2.391], [.054, .0025, .012], MAT.lens, 'xXyzZ');
  }
  // skid plate in the middle of the lower part
  const skid = (g, z) => soft(wide(.33 - g, .37 - g, .404 + g, .482 - g), .015, 3).map(([x, y]) => [x, y, z]);
  stack([skid(0, -2.335), skid(.001, -2.371), skid(.004, -2.375), skid(.009, -2.376)], STEEL, true);
  // parking sensors
  for (const x of [-.585, -.36, .36, .585]) {
    const dot = (r, z) => Array.from({ length: 12 }, (_, i) => [x + Math.cos(i * Math.PI / 6) * r, .545 + Math.sin(i * Math.PI / 6) * r, z]);
    stack([dot(.013, -2.4), dot(.012, -2.4025), dot(.009, -2.4032)], PAINT, true);
  }
  // ---- lamps: they reach round the corner of the bumper ----
  const [A, Z, F, T] = [.635, .905, .572, .712];
  for (const e of [1, -1]) {
    const rim = (g, d) => bend(e, soft(rect(A + g, F + g, Z - g, T - g), .014, 3), d);
    stack([rim(0, -.004), rim(0, .008), rim(.003, .0115), rim(.008, .0105), rim(.0105, .0025)], BLACK);
    cell(e, A + .004, Z - .004, F + .004, T - .004, 0, .003, DARK, true);
    // the light guide round the edge
    const [a, z, f, t] = [A + .0125, Z - .0125, F + .0125, T - .0125], g = .011;
    cell(e, a, z, t - g, t, .003, .009, MAT.tail);
    cell(e, a, z, f, f + g, .003, .009, MAT.tail);
    cell(e, a, a + g, f + g, t - g, .003, .009, MAT.tail);
    cell(e, z - g, z, f + g, t - g, .003, .009, MAT.tail);
    // inside: brake light above, indicator and reversing lamp below, all of small blocks
    const [a1, z1, f1, t1] = [a + g + .005, z - g - .005, f + g + .005, t - g - .005], h = mix(f1, t1, .46);
    const row = (u, v, n, y0, y1, mat) => {
      for (let i = 0; i < n; i++) cell(e, mix(u, v, i / n) + .0014, mix(u, v, (i + 1) / n) - .0014, y0, y1, .003, .0075, mat);
    };
    row(a1, z1, 6, h + .003, t1, MAT.brake);
    row(a1, mix(a1, z1, 1 / 3), 2, f1, h - .003, MAT.reverse);
    row(mix(a1, z1, 1 / 3), z1, 4, f1, h - .003, MAT.amber);
    // reflector below it
    cell(e, .68, .86, .5225, .5415, 0, .003, BLACK);
    cell(e, .683, .857, .5255, .5385, .003, .0055, REFLECTOR);
  }
};

/** lip at the end of the roof with the high brake lamp in its edge, and the aerial */
const top = ({ m, s, stack }) => {
  const H = .672, X = [.672, .665, .645, .61, .56, .5, .38, .2], N = X.length * 2, cut = x => {
    const y = roof(x, -2.14), t = Math.max(0, Math.abs(x) - .5) / (H - .5), k = 1 - .8 * t * t, b = z => -2.2 + z * k;
    return [[x, roof(x, -2.09) - .003, -2.09], [x, y + .003, -2.13], [x, y + .002, b(-.03)], [x, y - .003, b(-.054)], [x, y - .009, b(-.06)],
      [x, y - .031, b(-.058)], [x, y - .035, b(-.052)], [x, y - .038, -2.195]];
  };
  const S = Array.from({ length: N + 1 }, (_, i) => cut(i < N / 2 ? -X[i] : i > N / 2 ? X[N - i] : 0));
  for (let i = 0; i < N; i++) for (let j = 0; j < 7; j++) s.quad(S[i][j], S[i + 1][j], S[i + 1][j + 1], S[i][j + 1], PAINT);
  for (const [c, e] of [[S[0], -1], [S[N], 1]]) for (let j = 1; j < 7; j++) s.tri(...e < 0 ? [c[0], c[j], c[j + 1]] : [c[0], c[j + 1], c[j]], PAINT);
  // brake lamp, in eight blocks behind a dark rim
  const y = x => roof(x, -2.14) - .02, bar = (a, b, h, z0, z1, mat) => {
    const l = z => [[a, y(a) - h, z], [b, y(b) - h, z], [b, y(b) + h, z], [a, y(a) + h, z]];
    stack([l(z0), l(z1)], mat, true);
  };
  for (let i = 0; i < 8; i++) {
    const [a, b] = [mix(-.21, .21, i / 8), mix(-.21, .21, (i + 1) / 8)];
    bar(a, b, .0105, -2.255, -2.2615, DARK);
    bar(a + .001, b - .001, .0075, -2.2615, -2.264, MAT.brake);
  }
  // aerial: a fin that grows thinner and falls away in front
  const level = t => {
    const f = -1.735 - .185 * t ** 1.5, b = -1.945 - .012 * t, w = .034 * (1 - t) ** .8 + .0035;
    const u = [0, .06, .22, .5, .8, 1], v = [0, .4, .8, 1, .85, .25];
    const half = u.map((q, i) => [v[i] * w, mix(f, b, q)]), l = [...half, ...half.slice(1).reverse().map(([x, z]) => [-x, z])];
    return l.map(([x, z]) => [x, roof(x, z) - .004 + (t < 1 ? .052 * t : .0532), z]);
  };
  const L = [0, .08, .25, .5, .75, .92, 1].map(level), n = L[0].length;
  for (let j = 0; j + 1 < L.length; j++) for (let i = 0; i < n; i++) s.quad(L[j][i], L[j][(i + 1) % n], L[j + 1][(i + 1) % n], L[j + 1][i], PAINT);
  for (let i = 1; i + 1 < n; i++) s.tri(L.at(-1)[0], L.at(-1)[i], L.at(-1)[i + 1], PAINT);
};

/** what is seen under the car from behind: a tray above the bumper's edge, frame, rigid axle and tow hook */
const below = ({ m, s, stack }) => {
  s.both([0, .393, -2.3], [.84, .393, -2.3], [.84, .393, -1.95], [0, .393, -1.95], DARK);
  s.both([.496, .345, -1.97], [.496, .345, -.92], [.496, .41, -.92], [.496, .41, -1.97], DARK); // and beside them
  s.both([.89, .33, -1.975], [.48, .33, -1.975], [.48, .42, -1.975], [.89, .42, -1.975], DARK); // behind the liners of the arches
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
  // tow hook on the right
  const eye = Array.from({ length: 13 }, (_, i) => Array.from({ length: 6 }, (_, j) => {
    const a = i * Math.PI / 6, b = j * Math.PI / 3, k = 1 + Math.cos(b) * .3;
    return [-.5 + Math.cos(a) * k * .026, .39 + Math.sin(a) * k * .028, -2.352 + Math.sin(b) * .0085];
  }));
  stack(eye, STEEL);
  box(m, [-.512, .405, -2.36], [.024, .03, .08], DARK);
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
  /** a place on the bumper: u metres from the middle along its face, d in front of it */
  const on = (e, u, y, d) => {
    const a = Math.max(0, u - .84) / .1;
    return [e * (Math.min(u, .84) + Math.sin(a) * (.1 + d)), y, -2.3 - Math.cos(a) * (.1 + d)];
  };
  /** an outline laid round the corner of the bumper */
  const bend = (e, l, d) => {
    const o = l.flatMap((p, i) => {
      const q = l[(i + 1) % l.length], n = Math.abs(q[0] - p[0]) > .1 ? 7 : 1;
      return Array.from({ length: n }, (_, k) => on(e, mix(p[0], q[0], k / n), mix(p[1], q[1], k / n), d));
    });
    return e > 0 ? o : o.reverse();
  };
  /** a block on the bumper, from u0 to u1 and y0 to y1, standing from d0 out to d1 */
  const cell = (e, u0, u1, y0, y1, d0, d1, mat, open) => {
    const n = u1 < .84 ? 1 : Math.ceil((u1 - Math.max(.8, u0)) / .024), a = Math.min(u0, .84), U = [];
    for (let i = 0; i <= n; i++) U.push(i && u0 < .8 ? mix(.8, u1, i / n) : mix(u0, u1, i / n));
    if (n === 1) U[1] = u1;
    const q = (p, b, c, d) => e > 0 ? s.quad(p, b, c, d, mat) : s.quad(d, c, b, p, mat);
    for (let i = 0; i + 1 < U.length; i++) {
      const [u, v] = [U[i], U[i + 1]];
      q(on(e, u, y0, d1), on(e, u, y1, d1), on(e, v, y1, d1), on(e, v, y0, d1));
      if (open) continue;
      q(on(e, u, y1, d1), on(e, u, y1, d0), on(e, v, y1, d0), on(e, v, y1, d1));
      q(on(e, u, y0, d0), on(e, u, y0, d1), on(e, v, y0, d1), on(e, v, y0, d0));
    }
    if (open) return;
    q(on(e, u0, y0, d0), on(e, u0, y1, d0), on(e, u0, y1, d1), on(e, u0, y0, d1));
    q(on(e, u1, y0, d1), on(e, u1, y1, d1), on(e, u1, y1, d0), on(e, u1, y0, d0));
  };
  const kit = { ...shop, stack, bend, cell };
  for (const part of [door, spare, rear, top, below]) part(kit);
}
