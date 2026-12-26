// Front doors and cabin of the G 63 (W465), see doors.mjs and gclass.mjs. Seats and steering wheel are in gclass-seats.mjs.
// The cabin has a lining of its own: walls, pillars and roof lie THICK inside the skin, with openings that follow the panes found in the body.
import earcut from 'earcut';
import { cutFace, openDoors, parts } from './doors.mjs';
import { clearPanes } from './clear.mjs';
import { M, MAT, Mesh, Soup } from './kit.mjs';
import { PAINT, DARK, ALLOY, PLASTIC, FRONT, DOOR, rect, soft } from './gclass-lines.mjs';
import { HIDE, RED, DEEP, CARPET, SATIN, GLOSSY, bar, bench, disc, face, frontSeat, loft, slab, steering } from './gclass-seats.mjs';

const FLOOR = .6, LOAD = .9, SEAT = [.4, .93, .02], WHEEL = [SEAT[0], 1.27, .37], THICK = .06, SILL = 1.235, TOP = 1.845;
const LINER = [M.RUBBER, [.15, .145, .134], [0, 0]], tone = (...c) => [M.RUBBER, c, [0, 0]];
const WHITE = tone(.45, .46, .48), LAMP = tone(.5, .03, .02);

// ---- the room: where the lining is at a height ----
const up = y => (y - 1.232) / .613;
const wallX = y => y < 1.2 ? .805 - .006 * Math.max(0, (y - 1.06) / .14)
  : y < SILL ? .799 - .029 * (1 - Math.sqrt(1 - ((y - 1.2) / .035) ** 2)) : .77 - .085 * (y - SILL) / (TOP - SILL);
const wallF = y => .66 - .2 * Math.max(0, up(y)), wallB = y => -2.205 + .06 * Math.max(0, up(y));
const roofY = (x, z) =>
  TOP + .075 * (1 - Math.abs(x / wallX(TOP)) ** 5) * (1 - Math.abs((z - (wallF(TOP) + wallB(TOP)) / 2) / ((wallF(TOP) - wallB(TOP)) / 2)) ** 10);

const hull = l => {
  const p = [...l].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const half = q => {
    const o = [];
    for (const v of q) {
      while (o.length > 1 && turn(o.at(-2), o.at(-1), v) < 1e-6) o.pop();
      o.push(v);
    }
    return o.slice(0, -1);
  };
  const all = [...half(p), ...half([...p].reverse())];
  for (let i = 0; all.length > 8 && i < all.length;) { // corners that hardly show would only cut the walls into more pieces
    const [a, b, c] = [all.at(i - 1), all[i], all[(i + 1) % all.length]];
    if (turn(a, b, c) / Math.hypot(c[0] - a[0], c[1] - a[1]) < .0015) all.splice(i, 1);
    else i++;
  }
  return all;
};
/** the outlines of the panes of the body, but not of the doors: { front, back, rear, last }; the sides as [z, y], the others as [x, y] */
function panes(m) {
  const o = { front: [], back: [], rear: [], last: [] };
  for (let k = 0; k < m.v.length; k += 14) {
    const [x, y, z, a, , c] = m.v.slice(k, k + 6);
    if (m.v[k + 11] !== M.TGLASS || y < 1.24 || z > .75) continue;
    if (Math.abs(c) > .8) (c > 0 ? o.front : o.back).push([x, y]);
    else if (a > .8 && z < -.33) (z > -1.165 ? o.rear : o.last).push([z, y]);
  }
  return Object.fromEntries(Object.entries(o).map(([k, l]) => [k, hull(l)]));
}

/** heights where the skin bends, so that the edges of the doors and what they shut into follow it; the front edge of the door at a height */
const BENDS = [1.06, 1.2, 1.2134, 1.2247, 1.2323, 1.236];
const edge = y => y < 1.225 ? .64 : y < 1.243 ? .64 - .028 * (y - 1.225) / .018 : .612 - .162 * (y - 1.243) / .602;

/** walls, pillars, roof lining, floors */
function lining(s, open) {
  const P = panes(open);
  /** a wall with openings: from the height y0 to the roof, from a(y) to b(y) along it; put(u, y): the place; skin(u, y): the same on the pane */
  const wall = (a, b, y0, holes, put, out, skin, seal = .012, deep = .002) => {
    const ys = [1.06, 1.2, SILL, Math.min(...holes.flat().map(p => p[1])) - .006, TOP].filter(y => y >= y0);
    for (let k = 0; k + 1 < ys.length; k++) {
      const [y, Y] = [ys[k], ys[k + 1]], f = [[a(y), y], [b(y), y], [b(Y), Y], [a(Y), Y]];
      const cut = holes.filter(h => h.every(p => p[1] > y && p[1] < Y)), all = [f, ...cut].flat();
      const t = earcut(all.flat(), cut.map((_, i) => [f, ...cut.slice(0, i)].flat().length));
      for (let i = 0; i < t.length; i += 3) face(s, t.slice(i, i + 3).map(j => put(...all[j])), out, Y === TOP ? LINER : HIDE);
    }
    for (const h of holes) face(s, h.map(p => skin(...p).map((v, j) => v + out[j] * deep)), out, MAT.glass); // the pane from inside
    for (const h of holes) h.forEach((p, i) => { // the thickness of the wall round the pane, seen from the pane
      const q = h[(i + 1) % h.length], c = h.reduce((t, v) => [t[0] + v[0] / h.length, t[1] + v[1] / h.length], [0, 0]);
      const [g, d, e] = [put(...c), put(...p), put(...q)], to = g.map((v, j) => v - (d[j] + e[j]) / 2);
      face(s, [skin(...p), skin(...q), e, d], to, HIDE);
      const near = ([u, y]) => { const l = Math.hypot(u - c[0], y - c[1]); return [u + (c[0] - u) * seal / l, y + (c[1] - y) * seal / l]; };
      face(s, [skin(...p), skin(...q), skin(...near(q)), skin(...near(p))]
        .map(v => v.map((t, j) => t + (out[j] && Math.sign(out[j]) * (deep + .002)))), out, HIDE); // seals
    });
  };
  for (const g of [1, -1]) {
    wall(() => -.3, wallB, 1.06, [P.rear, P.last], (z, y) => [g * wallX(y), y, z], [-g, 0, 0], (z, y) => [g * (wallX(y) + THICK), y, z]);
    // between the door and the windscreen
    const rows = [...BENDS.slice(0, 5), 1.243, TOP];
    for (const [y, Y] of rows.slice(1).map((v, i) => [rows[i], v]))
      face(s, [[g * wallX(y), y, edge(y)], [g * wallX(y), y, wallF(y) + .001],
        [g * wallX(Y), Y, wallF(Y) + .001], [g * wallX(Y), Y, edge(Y)]], [-g, 0, 0], Y === TOP ? LINER : HIDE);
    // below the windows: beside the feet, beside the bench, beside the load
    const flat = (z, Z, y, Y, mat) => face(s, [[g * .805, y, z], [g * .805, y, Z], [g * .805, Y, Z], [g * .805, Y, z]], [-g, 0, 0], mat);
    flat(.64, .72, FLOOR, 1.06, HIDE);
    flat(-.9, -.3, FLOOR, 1.06, HIDE); // behind this the wheel arch reaches into the car
    flat(wallB(0), -.9, LOAD, 1.06, HIDE);
    face(s, [[g * .805, .47, -.3], [g * .805, .47, .64], [g * .805, FLOOR, .64], [g * .805, FLOOR, -.3]], [g, 0, 0], PLASTIC); // the step
    face(s, [[g * .803, FLOOR + .003, -.3], [g * .803, FLOOR + .003, .62], [g * .745, FLOOR + .003, .62], [g * .745, FLOOR + .003, -.3]], [0, 1, 0], ALLOY);
  }
  wall(y => -wallX(y), wallX, 1.2, [P.front], (x, y) => [x, y, wallF(y)], [0, 0, -1], (x, y) => [x, y, wallF(y) + .04], .022, .018);
  wall(y => -wallX(y), wallX, 1.06, [P.back], (x, y) => [x, y, wallB(y)], [0, 0, 1], (x, y) => [x, y, wallB(y) - THICK]);
  face(s, [[-.805, LOAD, wallB(0)], [.805, LOAD, wallB(0)], [.805, 1.06, wallB(0)], [-.805, 1.06, wallB(0)]], [0, 0, 1], HIDE);
  const NX = 8, NZ = 10, spot = (i, j) => {
    const x = wallX(TOP) * Math.sin((i / NX - .5) * Math.PI), t = .5 - .5 * Math.cos(j / NZ * Math.PI), z = wallB(TOP) + (wallF(TOP) - wallB(TOP)) * t;
    return [x, roofY(x, z), z];
  };
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) face(s, [spot(i, j), spot(i + 1, j), spot(i + 1, j + 1), spot(i, j + 1)], [0, -1, 0], LINER);
  const ground = (y, z, Z) => face(s, [[-.805, y, z], [.805, y, z], [.805, y, Z], [-.805, y, Z]], [0, 1, 0], CARPET);
  ground(FLOOR, -.9, .72);
  ground(LOAD, wallB(0), -.9);
}

/** dashboard, screens, vents, console */
function dash(s, m) {
  const box = (o, z, mat, f) => m.box(o, z, mat[1], mat[0], mat[2], f);
  const X = [-.8, -.6, -.2, .02, .1, .26, .4, .54, .66, .8], hood = x => x > .1 && x < .7 ? .016 : 0;
  // [z, height]: from the windscreen over the edge down to the floor
  const SEC = [[.655, 1.243], [.55, 1.268], [.485, 1.27], [.462, 1.258],
    [.47, 1.24], [.47, 1.15], [.452, 1.136], [.456, 1.09], [.5, 1.05], [.64, .97], [.67, FLOOR]];
  const at = (x, k) => {
    const [z, y] = SEC[k], end = k === 0 ? Math.min(Math.abs(x), .765) * Math.sign(x) : k < 5 ? Math.min(Math.abs(x), .782) * Math.sign(x) : x;
    return [end, y + (k > 0 && k < 4 ? hood(x) : 0), z];
  };
  for (let i = 0; i + 1 < X.length; i++) for (let k = 0; k + 1 < SEC.length; k++)
    face(s, [at(X[i], k), at(X[i + 1], k), at(X[i + 1], k + 1), at(X[i], k + 1)],
      k < 3 ? [0, 1, -.1] : [0, .01, -1], k === 4 ? GLOSSY : k === 6 || k === 7 ? RED : HIDE);
  for (const g of [1, -1]) for (const t of parts(SEC)) face(s, t.map(([z, y]) => [g * (y > 1.2 ? .782 : .8), y, z]), [g, 0, 0], HIDE);
  bar(s, [[-.79, 1.143, .456], [.79, 1.143, .456]], .004, ALLOY, { n: 5 });

  // two screens of 12.3 inches in one panel, standing a little out of the dashboard
  const [x0, x1, y0, y1, zs] = [-.105, .56, 1.158, 1.3, .438], look = (x, y, d) => [x, y, zs - d + (y - y0) * .12];
  slab(s, look, soft(rect(x0, y0, x1, y1), .016, 2), -.026, 0, (i, j) => i < 0 && j ? GLOSSY : HIDE, .003, [1, 1]);
  const pic = (a, b, c, d, mat) => face(s, rect(a, b, c, d).map(([x, y]) => look(x, y, .0022)), [0, 0, -1], mat);
  // left of the driver's middle: speed and revs; the driver looks forwards, so greater x is on the left
  for (const [x, top] of [[SEAT[0] + .085, 2], [SEAT[0] - .085, 11]]) for (let k = 0; k < 16; k++) {
    const p = (a, r) => look(x + Math.cos(a) * r, 1.228 + Math.sin(a) * r, .0022), a = -.75 + k * .29, b = a + .22;
    face(s, [p(a, .049), p(b, .049), p(b, .041), p(a, .041)], [0, 0, -1], k < top ? LAMP : WHITE);
  }
  pic(SEAT[0] - .02, 1.21, SEAT[0] + .02, 1.246, WHITE);
  pic(SEAT[0] - .03, 1.186, SEAT[0] + .03, 1.191, LAMP);
  pic(-.09, 1.172, .215, 1.287, tone(.03, .036, .045)); // the map, with roads and a list
  const map = (l, mat) => face(s, l.map(([x, y]) => look(x, y, .0042)), [0, 0, -1], mat);
  map([[-.02, 1.172], [-.005, 1.172], [.06, 1.287], [.045, 1.287]], tone(.2, .2, .21));
  map([[-.09, 1.21], [-.09, 1.219], [.12, 1.247], [.12, 1.238]], tone(.2, .2, .21));
  map([[.075, 1.172], [.085, 1.172], [.03, 1.243], [.02, 1.243]], tone(.02, .15, .45));
  for (let k = 0; k < 4; k++)
    map(rect(.135, 1.18 + k * .026, .205, 1.2 + k * .026), [tone(.2, .03, .03), tone(.03, .1, .2), tone(.05, .13, .06), tone(.12, .12, .13)][k]);

  // round vents at the ends, two flat ones in the middle with the three switches of the differentials between them
  const wall = z => (u, v, d) => [u, v, z - d];
  for (const g of [1, -1]) {
    const c = [g * .7, 1.198];
    slab(s, wall(.468), disc(...c, .054, 18), 0, .02, SATIN, .004);
    slab(s, wall(.468), disc(...c, .044, 14), .0205, .0225, DARK);
    for (const a of [0, 1, 2]) {
      const [u, v] = [Math.cos(a * 1.047) * .042, Math.sin(a * 1.047) * .042], n = [-v * .06, u * .06];
      slab(s, wall(.468), [[c[0] + u + n[0], c[1] + v + n[1]], [c[0] - u + n[0], c[1] - v + n[1]],
        [c[0] - u - n[0], c[1] - v - n[1]], [c[0] + u - n[0], c[1] + v - n[1]]], .0225, .026, ALLOY);
    }
    slab(s, wall(.468), disc(...c, .013, 10), .0225, .029, SATIN);
    const q = [g * .165, 1.113];
    slab(s, wall(.456), soft(rect(q[0] - .072, q[1] - .021, q[0] + .072, q[1] + .021), .008, 1), 0, .012, SATIN, .003);
    slab(s, wall(.456), rect(q[0] - .064, q[1] - .015, q[0] + .064, q[1] + .015), .0125, .014, DARK);
    for (const v of [-.006, .006]) slab(s, wall(.456), rect(q[0] - .064, q[1] + v - .0015, q[0] + .064, q[1] + v + .0015), .014, .017, SATIN);
    slab(s, (u, v, d) => [u, 1.262 + d, v], disc(g * .7, .59, .034, 12), 0, .012, SATIN, .004); // loudspeakers on top
  }
  slab(s, wall(.456), soft(rect(-.085, 1.094, .085, 1.132), .006, 1), 0, .009, SATIN, .002);
  for (const x of [-.052, 0, .052]) slab(s, wall(.456), rect(x - .021, 1.1, x + .021, 1.126), .009, .014, GLOSSY, .002);
  // grab handle in front of the passenger, and the glove box below it
  bar(s, [[-.565, 1.198, .47], [-.56, 1.198, .435], [-.54, 1.198, .42], [-.24, 1.198, .42], [-.22, 1.198, .435], [-.215, 1.198, .47]], .0145, HIDE, { n: 8 });
  for (const x of [-.535, -.26]) bar(s, [[x, 1.198, .42], [x + .012 * Math.sign(-.4 - x) * -1, 1.198, .42]], .0165, ALLOY, { n: 8 });
  slab(s, (u, v, d) => [u, 1.05 - v * .08, .5 + v * .14 - .004 - d * .5], rect(-.7, .1, -.2, .9), 0, .012, DEEP, .008);
  box([-.49, 1.03, .488], [.08, .012, .01], ALLOY, 'xXyYz');

  // console: from the dashboard down between the seats; keys, cover, touch pad, arm rest
  const top = [[.46, 1.095], [.4, 1.03], [.32, .99], [.16, .975], [-.06, .97]], w = .118;
  for (let k = 0; k + 1 < top.length; k++) {
    const [[z, y], [Z, Y]] = [top[k], top[k + 1]];
    face(s, [[-w + .014, y, z], [w - .014, y, z], [w - .014, Y, Z], [-w + .014, Y, Z]], [0, 1, -1], GLOSSY);
    for (const g of [1, -1]) {
      face(s, [[g * (w - .014), y, z], [g * w, y - .003, z], [g * w, Y - .003, Z], [g * (w - .014), Y, Z]], [g * .3, 1, -.5], SATIN);
      face(s, [[g * w, y - .003, z], [g * w, Y - .003, Z], [g * (w + .008), FLOOR, Z], [g * (w + .008), FLOOR, z]], [g, 0, 0], HIDE);
    }
  }
  const slope = (u, v, d) => [u, 1.03 + .5 * v + d * .85, .4 + .81 * v - d * .5];
  for (let k = 0; k < 7; k++) slab(s, slope, rect(-.09 + k * .026, -.002, -.067 + k * .026, .03), 0, .006, k === 3 ? LAMP : SATIN, .002);
  const lie = (y, tilt = 0) => (u, v, d) => [u, y + d + tilt * v, v];
  slab(s, lie(.963, .09), soft(rect(-.09, .175, .09, .31), .012, 1), 0, .016, i => i < 0 ? GLOSSY : SATIN, .004); // lid over the cup holders
  slab(s, lie(.974), soft(rect(-.045, .02, .045, .13), .01, 1), 0, .01, i => i < 0 ? HIDE : SATIN, .003);
  for (const g of [1, -1]) for (const z of [.03, .065, .1])
    slab(s, lie(.973), rect(g * .075 - .014, z - .013, g * .075 + .014, z + .013), 0, .008, SATIN, .002);
  loft(s, [FLOOR, .985, .99].map(h => rect(-w - .006, -.42, w + .006, -.055).map(([x, q]) => [x, h, q])), HIDE, [0, 1]);
  loft(s, [[.988, .95], [1.0, 1], [1.022, 1], [1.034, .9]].map(([y, k]) =>
    soft(rect(-w, -.415, w, -.06), .025, 2).map(([x, z]) => [x * k, y, -.24 + (z + .24) * (k + 1) / 2])), RED);
  slab(s, lie(1.034), rect(-.0015, -.4, .0015, -.08), 0, .001, HIDE); // the seam of its two lids
  // its end, for those behind: vents and a small screen
  const rear = (u, v, d) => [u, v, -.42 - d];
  slab(s, rear, soft(rect(-.09, .78, .09, .95), .012, 1), 0, .008, i => i < 0 ? GLOSSY : SATIN, .002);
  for (const v of [.9, .915, .93]) slab(s, rear, rect(-.075, v - .002, .075, v + .002), .008, .012, ALLOY);
  // pedals
  slab(s, (u, v, d) => [u, .66 + v * .8, .63 + v * .3 - d], rect(.36, 0, .45, .07), 0, .01, ALLOY);
  slab(s, (u, v, d) => [u, .64 + v * .9, .62 + v * .3 - d], rect(.27, 0, .32, .15), 0, .01, ALLOY);
}

/** what hangs from the roof, and the load space */
function rest(s, m) {
  const box = (o, z, mat, f) => m.box(o, z, mat[1], mat[0], mat[2], f);
  // mirror, lamps, visors
  slab(s, (u, v, d) => [u, v, .385 + (v - 1.75) * .1 - d],
    soft(rect(-.125, 1.72, .125, 1.785), .02, 2), -.022, 0, (i, j) => i < 0 && j ? MAT.chrome : HIDE, .004, [1, 1]);
  bar(s, [[0, 1.76, .4], [0, 1.835, .43]], .012, HIDE, { n: 6, side: [1, 0, 0] });
  slab(s, (u, v, d) => [u, roofY(0, .3) + .004 - d, v], soft(rect(-.11, .18, .11, .4), .02, 1), 0, .024, i => i < 0 ? HIDE : LINER, .01);
  for (const g of [1, -1]) {
    slab(s, (u, v, d) => [g * u, 1.878 - Math.max(0, v - .24) * .16 - d, v], soft(rect(.17, .245, .6, .415), .025, 1), 0, .014, LINER, .005);
    // belts: on the pillar behind the door, and down to the seat
    const X = y => wallX(y) - .004;
    face(s, [[g * X(1.62), 1.62, -.355], [g * X(1.62), 1.62, -.308], [g * .8, .75, -.308], [g * .8, .75, -.355]], [-g, 0, 0], DARK);
    slab(s, (u, v, d) => [g * (X(1.64) - d), 1.64 + v, -.332 + u], soft(rect(-.02, -.04, .02, .03), .008, 1), 0, .018, HIDE, .004);
    for (const z of [-.6]) {
      const y = 1.822, x = wallX(y);
      bar(s, [[z + .11, .004], [z + .095, .032], [z - .095, .032], [z - .11, .004]].map(([q, d]) => [g * (x - d), y, q]), .009, LINER, { n: 6 });
    }
    // back doors inside: leather, arm rest, handle, loudspeaker
    const door = (u, v, d) => [g * (.805 - d), v, u];
    slab(s, door, soft(rect(-1.09, 1.0, -.36, 1.17), .03, 2), 0, .012, RED, .008);
    slab(s, door, soft(rect(-1.0, .9, -.42, .965), .025, 2), 0, .065, DEEP, .014);
    slab(s, door, rect(-1.09, 1.18, -.36, 1.187), 0, .013, ALLOY);
    slab(s, door, soft(rect(-.5, 1.08, -.41, 1.105), .008, 1), .012, .026, ALLOY, .004);
    slab(s, door, disc(-.48, .75, .07, 14), 0, .01, SATIN, .004);
    // load space: rails on the floor
    box([g * .45 - .012, LOAD, -2.16], [.024, .006, .95], ALLOY, 'xXYzZ');
    slab(s, door, soft(rect(-2.1, .98, -1.3, 1.15), .03, 1), 0, .01, DEEP, .006);
  }
  slab(s, (u, v, d) => [u, v, wallB(0) + d], soft(rect(-.6, .95, .6, 1.16), .03, 1), 0, .014, DEEP, .008);
}

function furnish(m) {
  const s = new Soup();
  lining(s, m);
  dash(s, m);
  rest(s, m);
  for (const g of [1, -1]) frontSeat(s, m, g * SEAT[0], SEAT[1], SEAT[2]);
  bench(s, .95, -.79, .775, FLOOR);
  steering(s, m, WHEEL, .188, [SEAT[0], 1.19, .47]);
  s.into(m, 40);
}

/** Strips, handles and hinges stand out from the skin: [the car without them, their faces near the front doors]. openDoors() gives the door the shape of
 * its skin, and would follow them too. */
function apart(body) {
  const skin = new Mesh(), proud = [], K = DOORS.mirror, x0 = y => y < 1.2 ? .8665 : y < 1.243 ? .8665 - Math.max(0, y - 1.215) : .8315 - .085 * up(y);
  skin.v = body.v;
  for (let k = 0; k < body.i.length; k += 3) {
    const t = body.i.slice(k, k + 3), f = t.map(i => body.v.slice(i * 14, i * 14 + 14));
    const mirror = f.every(v => Math.abs(v[0]) > K.x && v[2] > K.z[0] && v[2] < K.z[1] && v[1] > K.y[0] && v[1] < K.y[1]);
    const near = f.some(v => v[2] > -.32) && f.some(v => v[2] < .66) && f.every(v => v[1] > .47 && v[1] < 1.844 && Math.abs(v[0]) > .8);
    if (!mirror && near && f.some(v => Math.abs(v[0]) > x0(v[1]))) proud.push(f);
    else skin.i.push(...t);
  }
  return [skin, proud];
}

/** Strips that run over the gap are cut open there: closes their ends. */
function caps(meshes, z, to) {
  meshes.forEach((m, k) => {
    for (const g of [1, -1]) {
      const p = [];
      for (let i = 0; i < m.v.length; i += 14) {
        const v = m.v.slice(i, i + 14);
        if (Math.abs(v[2] - z) < 2e-4 && v[0] * g > .8655 && v[1] > .5 && v[1] < 1.2) p.push(v);
      }
      p.sort((a, b) => a[1] - b[1]);
      for (let a = 0; a < p.length;) {
        let b = a + 1;
        while (b < p.length && p[b][1] - p[b - 1][1] < .04) b++;
        const l = p.slice(a, b), lo = l[0][1], hi = l.at(-1)[1], mat = [l[0][11], l[0].slice(8, 11), [0, 0]];
        const h = hull([...l.map(v => [Math.abs(v[0]), v[1]]), [.864, lo], [.864, hi]]), s = new Soup();
        if (hi - lo > .004) face(s, h.map(([x, y]) => [g * x, y, z]), [0, 0, k ? to : -to], mat);
        s.into(m);
        a = b;
      }
    }
  });
}

/** the inside of a door, drawn for the left one; the right one is its mirror image */
function panel(left, right, skinX) {
  for (const [m, g] of [[left, 1], [right, -1]]) {
    // openDoors() lines the door with many small squares and gives it a plain arm rest: larger faces take their place
    const old = m.v, ix = m.i, met = new Map();
    m.v = [];
    m.i = [];
    for (let k = 0; k < ix.length; k += 3) {
      const o = ix[k] * 14, plain = old[o + 8] === HIDE[1][0] || (old[o + 11] === M.TGLASS && old[o + 3] * g < 0) || (old[o + 8] === .4 && old[o + 9] === .41);
      if (!plain) m.i.push(...ix.slice(k, k + 3).map(i => {
        if (!met.has(i)) {
          met.set(i, m.n);
          m.v.push(...old.slice(i * 14, i * 14 + 14));
        }
        return met.get(i);
      }));
    }
    const s = new Soup(), rows = [.485, .56, ...BENDS, 1.243, TOP], put = d => ([z, y]) => [g * (skinX(z, y) - d), y, z];
    const inner = ([z, y]) => [g * (y < .56 ? skinX(z, y) - THICK : wallX(y) - .0004), y, z];
    for (let k = 0; k + 1 < rows.length; k++) {
      const [y, Y] = [rows[k], rows[k + 1]], f = [[-.3, y], [edge(y), y], [edge(Y), Y], [-.3, Y]];
      if (k + 2 < rows.length) face(s, f.map(inner), [-g, 0, 0], HIDE);
      else {
        const all = [...f, ...FRONT], t = earcut(all.flat(), [4]);
        for (let i = 0; i < t.length; i += 3) face(s, t.slice(i, i + 3).map(q => inner(all[q])), [-g, 0, 0], HIDE);
      }
    }
    face(s, FRONT.map(put(.03)), [-g, 0, 0], MAT.glass);
    const door = (u, v, d) => [g * (.805 - d), v, u];
    FRONT.forEach((a, i) => { // round the pane, as far out as the pane of the closed car
      const b = FRONT[(i + 1) % 4], P = (p, d) => put(d)(p), c = [.13, 1.54];
      face(s, [P(a, 0), P(b, 0), inner(b), inner(a)], [0, c[1] - (a[1] + b[1]) / 2, c[0] - (a[0] + b[0]) / 2], HIDE);
    });
    slab(s, door, soft(rect(-.27, 1.0, .5, 1.17), .03, 2), 0, .012, RED, .008);
    slab(s, door, rect(-.28, 1.18, .6, 1.187), 0, .013, ALLOY);
    // arm rest, which rises in front to the handle one pulls
    slab(s, door, [[-.25, .9], [.2, .885], [.34, .93], [.38, 1.0], [.35, 1.01], [.29, .975], [.18, .955], [-.25, .965]], 0, .07, DEEP, .014);
    slab(s, door, [[.2, .97], [.29, .992], [.345, 1.025], [.33, 1.035], [.28, 1.006], [.2, .984]], .03, .06, ALLOY, .004, [1, 1]);
    for (let k = 0; k < 4; k++)
      slab(s, (u, v, d) => [g * (.775 - v), .966 + d, u],
        rect(.06 + k % 2 * .035, (k >> 1) * .022, .09 + k % 2 * .035, .018 + (k >> 1) * .022), 0, .006, GLOSSY, .002);
    // small seat of silver keys: it moves the big one
    slab(s, door, soft(rect(.395, 1.05, .43, 1.062), .003, 1), .012, .022, ALLOY, .003);
    slab(s, door, [[.38, 1.066], [.392, 1.066], [.385, 1.11], [.372, 1.11]], .012, .022, ALLOY, .003);
    slab(s, door, rect(.366, 1.116, .382, 1.13), .012, .022, ALLOY, .003);
    slab(s, door, soft(rect(.2, 1.09, .3, 1.115), .008, 1), .012, .028, ALLOY, .004); // opens the door
    slab(s, door, disc(.45, .72, .085, 20), 0, .012, SATIN, .005); // loudspeaker
    slab(s, door, disc(.45, .72, .02, 10), .012, .016, ALLOY, .003);
    slab(s, door, [[-.24, .56], [.32, .56], [.34, .7], [-.24, .7]], 0, .05, HIDE, .012); // pocket
    s.into(m, 40);
  }
}

// ---- front doors, see doors.mjs ----
const [FOOT, REAR, ...ABOVE] = DOOR;
export const DOORS = {
  outline: [FOOT, REAR, [REAR[0], .56], ...BENDS.map(y => [REAR[0], y]), ...ABOVE, ...[1.2134, 1.2, 1.06, .56].map(y => [FOOT[0], y])],
    window: FRONT, mirror: { z: [.4, .7], y: [1.2, 1.46], x: .869 },
  min: y => y < 1.24 ? .79 : .79 - .13 * (y - 1.232), hinge: [.8, .66], paint: PAINT, thick: THICK, jamb: THICK,
  cabin: { floor: FLOOR, roof: 1.87, dash: .5, back: -1.0, half: .78, belt: SILL, front: .95,
    seat: SEAT, wheel: WHEEL, trim: HIDE, line: () => false, furnish },
  more: ({ left, right, skinX }) => panel(left, right, skinX),
};
/** body: the finished one, see gclass.mjs */
export const doorsOf = body => {
  const [skin, proud] = apart(body), d = openDoors(skin, DOORS), T = parts(DOOR);
  for (const f of proud) {
    const [inn, out] = cutFace(f, T), door = f[0][0] > 0 ? d.left : d.right;
    for (const [m, l] of [[door, inn], [d.open, out]]) for (const p of l) {
      const n = m.n;
      for (const v of p) m.v.push(...v);
      for (let k = 1; k + 1 < p.length; k++) m.tri(n, n + k, n + k + 1);
    }
  }
  caps([d.open, d.left, d.right], .64, 1);
  caps([d.open, d.left, d.right], -.3, -1);
  clearPanes([d.open, d.left, d.right], (x, y, z) => y > 1.24 && z < .75);
  return d;
};
