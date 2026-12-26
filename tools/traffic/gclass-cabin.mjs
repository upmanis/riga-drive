// Front doors and cabin of the G 63 (W465), see doors.mjs and gclass.mjs. Seats and steering wheel are in gclass-seats.mjs.
// The cabin has a lining of its own: walls, pillars and roof lie THICK inside the skin, with openings that follow the panes found in the body.
import earcut from 'earcut';
import { cutFace, openDoors, parts } from './doors.mjs';
import { clearPanes } from './clear.mjs';
import { M, MAT, Mesh, Soup } from './kit.mjs';
import { PAINT, DARK, ALLOY, PLASTIC, FRONT, DOOR, SCREEN, rect, soft } from './gclass-lines.mjs';
import { FOLD, skinAt } from './gclass-side.mjs';
import {
  HIDE, SOFT, PALE, SKY, GLOW, CARPET, SILVER, SATIN, GLOSSY, bar, bench, disc, face, frame, frontSeat, loft, slab, steering, turbine,
} from './gclass-seats.mjs';

const FLOOR = .6, LOAD = .9, SEAT = [.4, .93, .02], WHEEL = [SEAT[0], 1.27, .37], THICK = .06, SILL = 1.235, TOP = 1.845;
const LINER = [M.RUBBER, [.032, .032, .034], [0, 0]], tone = (...c) => [M.RUBBER, c, [0, 0]];
const WHITE = tone(.45, .46, .48), LAMP = tone(.5, .03, .02);

// ---- the room: where the lining is at a height ----
const up = y => (y - 1.232) / .613;
const wallX = y => skinAt(y) - THICK, SLOPE = SCREEN[0] - SCREEN[1], PANE = .045;
const wallF = y => SCREEN[0] - PANE - SLOPE * Math.max(0, up(y)), wallB = y => -2.205 + .06 * Math.max(0, up(y));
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
    if (m.v[k + 11] !== M.TGLASS || y < 1.24 || z > .8) continue;
    if (Math.abs(c) > .8) (c > 0 ? o.front : o.back).push([x, y]);
    else if (a > .8 && z < -.33) (z > -1.165 ? o.rear : o.last).push([z, y]);
  }
  return Object.fromEntries(Object.entries(o).map(([k, l]) => [k, hull(l)]));
}

/** heights where the skin bends, so that the edges of the doors and what they shut into follow it; the front edge of the door at a height */
const BENDS = [...FOLD, 1.2, 1.2247, 1.2349, 1.262];
const edge = y => y < 1.235 ? .64 : y < 1.262 ? .64 - .015 * (y - 1.235) / .027 : .625 - .295 * (y - 1.262) / .583;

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
    const rows = [...BENDS.slice(2), TOP];
    for (const [y, Y] of rows.slice(1).map((v, i) => [rows[i], v]))
      face(s, [[g * wallX(y), y, edge(y)], [g * wallX(y), y, wallF(y) + .001],
        [g * wallX(Y), Y, wallF(Y) + .001], [g * wallX(Y), Y, edge(Y)]], [-g, 0, 0], Y === TOP ? LINER : HIDE);
    // below the windows: beside the feet, beside the bench, beside the load
    const flat = (z, Z, y, Y) => face(s, [[g * wallX(y), y, z], [g * wallX(y), y, Z], [g * wallX(Y), Y, Z], [g * wallX(Y), Y, z]], [-g, 0, 0], HIDE);
    for (const [y, Y] of [[FLOOR, FOLD[0]], FOLD, [FOLD[1], 1.2]]) {
      flat(.64, .72, y, Y);
      if (y < 1) flat(-.9, -.3, y, Math.min(Y, 1.06)); // behind this the wheel arch reaches into the car
    }
    flat(wallB(0), -.9, LOAD, 1.06);
    face(s, [[g * .805, .47, -.3], [g * .805, .47, .64], [g * .805, FLOOR, .64], [g * .805, FLOOR, -.3]], [g, 0, 0], PLASTIC); // the step
    face(s, [[g * .803, FLOOR + .003, -.3], [g * .803, FLOOR + .003, .62], [g * .745, FLOOR + .003, .62], [g * .745, FLOOR + .003, -.3]], [0, 1, 0], ALLOY);
  }
  wall(y => -wallX(y), wallX, 1.2, [P.front], (x, y) => [x, y, wallF(y)], [0, 0, -1], (x, y) => [x, y, wallF(y) + PANE], .022, .018);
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
  const X = [-.8, -.66, -.17, .1, .4, .61, .66, .8];
  // [z, height]: from the windscreen over the edge, down the face and under the band to the floor
  const SEC = [[.7, 1.29], [.58, 1.296], [.485, 1.294], [.464, 1.282], [.468, 1.255], [.476, 1.16], [.462, 1.112],
    [.456, 1.07], [.5, 1.035], [.64, .97], [.67, FLOOR]];
  const at = (x, k) => [Math.min(Math.abs(x), wallX(SEC[k][1]) + .001) * Math.sign(x), SEC[k][1], SEC[k][0]];
  for (let i = 0; i + 1 < X.length; i++) for (let k = 0; k + 1 < SEC.length; k++)
    face(s, [at(X[i], k), at(X[i + 1], k), at(X[i + 1], k + 1), at(X[i], k + 1)], k < 3 ? [0, 1, -.1] : [0, .01, -1], k === 4 || k === 3 ? SOFT : HIDE);
  for (const g of [1, -1]) for (const t of parts(SEC)) face(s, t.map(([z, y]) => [g * Math.min(.8, wallX(y)), y, z]), [g, 0, 0], HIDE);
  const wall = z => (u, v, d) => [u, v, z - d];

  // the silver band: squares with the outer vents at its ends, thinner between them
  bar(s, [[-.67, 1.134, .466], [.67, 1.134, .466]], .021, SILVER, { n: 8 });
  for (const g of [1, -1]) {
    const place = (u, v, d) => [g * .712 + u, 1.19 + v, .456 - d + u * g * .1], box = soft(rect(-.075, -.078, .075, .078), .036, 2);
    slab(s, place, box, -.03, .012, SILVER, .012);
    turbine(s, (u, v, d) => place(u, v, d + .012), .054, true);
    slab(s, (u, v, d) => [u, 1.295 + d, v], disc(g * .7, .6, .03, 10), 0, .007, SILVER, .003); // loudspeakers on top
  }
  bar(s, [[-.79, 1.108, .462], [.79, 1.108, .462]], .0035, GLOW, { n: 5 }); // the line of light

  // two screens of 12.3 inches in one housing that stands free above the dashboard
  const look = (x, y, d) => [x, y, .447 - d + (y - 1.16) * .14];
  const OUT = soft(rect(-.17, 1.16, .612, 1.345), .032, 3), IN = soft(rect(-.158, 1.17, .598, 1.329), .022, 3);
  frame(s, look, OUT, IN, -.05, .03, 0, HIDE);
  slab(s, look, OUT, -.05, -.049, HIDE, 0, [1, 0]);
  face(s, IN.map(p => look(...p, 0)), [0, 0, -1], GLOSSY);
  const pic = (l, mat, h = .002) => face(s, l.map(p => look(...p, h)), [0, 0, -1], mat), BLUE = tone(.02, .1, .26), LIGHT = tone(.06, .26, .5);
  // the driver looks forwards, so greater x is on the left: blue ground, a dial on each side, the speed between them
  pic([[.3, 1.182], [.5, 1.182], [.54, 1.24], [.5, 1.3], [.3, 1.3], [.26, 1.24]], BLUE);
  for (const g of [1, -1]) {
    pic(disc(0, 0, .046, 12).map(([u, v]) => [SEAT[0] + g * .092 + u, 1.24 + v]), GLOSSY, .004);
    for (let k = 0; k < 7; k++) {
      const p = (a, r) => [SEAT[0] + g * (.092 + Math.cos(a) * r), 1.24 + Math.sin(a) * r], a = -1.2 + k * .5, b = a + .47;
      pic([p(a, .052), p(b, .052), p(b, .043), p(a, .043)], k === 0 ? LAMP : LIGHT, .006);
    }
    pic(rect(SEAT[0] + g * .092 - .014, 1.234, SEAT[0] + g * .092 + .014, 1.248), WHITE, .006);
  }
  pic(rect(SEAT[0] - .02, 1.236, SEAT[0] + .02, 1.262), WHITE, .004);
  // the map in the middle: ground, streets, the way in light blue; a row of signs above and below
  pic(rect(-.145, 1.2, .17, 1.283), BLUE);
  for (const [a, b] of [[-.13, -.06], [.12, .03]]) pic([[a, 1.2], [a + .008, 1.2], [b + .005, 1.283], [b, 1.283]], tone(.05, .16, .34), .004);
  pic(rect(-.145, 1.238, .17, 1.243), tone(.05, .16, .34), .004);
  pic([[-.02, 1.2], [.01, 1.2], [.0, 1.243], [-.012, 1.243]], LIGHT, .006);
  pic([[-.012, 1.241], [.055, 1.262], [.052, 1.268], [-.012, 1.248]], LIGHT, .006);
  pic([[-.016, 1.212], [.006, 1.212], [-.005, 1.23]], WHITE, .008);
  for (let k = 0; k < 5; k++) pic(rect(-.125 + k * .062, 1.181, -.108 + k * .062, 1.19), WHITE);
  for (const x of [-.13, .125]) pic(rect(x, 1.292, x + .03, 1.298), WHITE);

  // middle: two round vents, the clock and the keys of the differentials between them, all on one silver plate
  const mid = wall(.436), sign = (l, mat) => face(s, l.map(p => mid(...p, .006)), [0, 0, -1], mat);
  slab(s, mid, soft(rect(-.165, 1.022, .165, 1.128), .024, 3), -.03, 0, SILVER, .008);
  for (const x of [-.107, .107]) turbine(s, (u, v, d) => mid(x + u, 1.075 + v, d), .043);
  slab(s, mid, soft(rect(-.043, 1.03, .043, 1.12), .008, 1), 0, .004, GLOSSY);
  sign(rect(-.02, 1.1, .02, 1.11), WHITE);
  for (const x of [-.027, 0, .027]) sign(rect(x - .0105, 1.064, x + .0105, 1.088), SATIN);
  for (const x of [-.02, .02]) sign(rect(x - .013, 1.038, x + .013, 1.052), LAMP);
  // keys of the heating below
  slab(s, wall(.44), soft(rect(-.14, .998, .14, 1.013), .005, 1), -.03, .012, SATIN, .003);
  slab(s, wall(.428), rect(-.1, 1.002, .1, 1.009), 0, .001, GLOSSY);
  face(s, rect(-.012, 1.003, .012, 1.008).map(p => wall(.426)(...p, 0)), [0, 0, -1], LAMP);

  // passenger: the bar to hold on to, and the glove box with its handle
  bar(s, [[-.6, .472], [-.595, .434], [-.57, .424], [-.25, .424], [-.225, .434], [-.22, .472]].map(([x, z]) => [x, 1.226, z]), .0135, HIDE, { n: 8 });
  slab(s, wall(.4115), soft(rect(-.58, 1.22, -.4, 1.232), .004, 1), -.004, .001, SILVER);
  const low = (u, v, d) => [u, 1.05 - v * .08, .492 + v * .14 - d * .5];
  slab(s, low, rect(-.7, .1, -.2, .9), 0, .012, HIDE, .008);
  slab(s, low, rect(-.42, .3, -.3, .5), .012, .02, SOFT, .003);
  slab(s, (u, v, d) => [u, 1.045 + v, .496 - d], soft(rect(.6, -.018, .72, .03), .012, 1), 0, .014, GLOSSY, .003); // light switches
  slab(s, (u, v, d) => [u, 1.045 + v, .482 - d], disc(.66, .006, .015, 10), 0, .008, SATIN, .002);

  // console: glossy, between two silver edges, down from the dashboard; touch pad with its rest; then one long arm rest
  const top = [[.47, 1.03], [.42, 1.0], [.35, .982], [.09, .976]], w = .13;
  for (let k = 0; k + 1 < top.length; k++) {
    const [[z, y], [Z, Y]] = [top[k], top[k + 1]];
    face(s, [[-w + .018, y, z], [w - .018, y, z], [w - .018, Y, Z], [-w + .018, Y, Z]], [0, 1, -1], GLOSSY);
    for (const g of [1, -1]) {
      face(s, [[g * (w - .018), y, z], [g * (w - .004), y + .008, z], [g * (w - .004), Y + .008, Z], [g * (w - .018), Y, Z]], [-g * .3, 1, -.3], SATIN);
      face(s, [[g * (w - .004), y + .008, z], [g * w, y - .006, z], [g * w, Y - .006, Z], [g * (w - .004), Y + .008, Z]], [g, .5, 0], SATIN);
      face(s, [[g * w, y - .006, z], [g * w, Y - .006, Z], [g * (w + .006), FLOOR, Z], [g * (w + .006), FLOOR, z]], [g, 0, 0], HIDE);
    }
  }
  const lie = y => (u, v, d) => [u, y + d, v];
  slab(s, lie(.977), soft(rect(-.082, .14, .082, .25), .014, 2), 0, .012, SATIN, .004);
  slab(s, lie(.989), soft(rect(-.05, .15, .05, .242), .01, 1), 0, .014, SOFT, .005);
  slab(s, lie(.979), soft(rect(-.055, .285, .055, .312), .008, 1), 0, .018, SATIN, .005);
  for (const g of [1, -1]) slab(s, lie(.989), soft(rect(g * .066 - .009, .155, g * .066 + .009, .235), .006, 1), 0, .003, GLOSSY);
  loft(s, [FLOOR, .985, .99].map(h => rect(-w - .004, -.42, w + .004, .1).map(([x, q]) => [x, h, q])), HIDE, [0, 1]);
  loft(s, [[.988, .96], [1.0, 1], [1.024, 1], [1.034, .93]].map(([y, k]) => soft(rect(-w - .002, -.425, w + .002, .115), .022, 2)
    .map(([x, z]) => [x * k, y, -.155 + (z + .155) * (k * .4 + .6)])), HIDE);
  slab(s, lie(1.034), rect(-.0015, -.4, .0015, .1), 0, .001, DARK); // the seam of its two lids
  for (const g of [1, -1]) face(s, rect(g * .108 - .0012, -.4, g * .108 + .0012, .1).map(([x, z]) => [x, 1.0365, z]), [0, 1, 0], PALE); // stitches
  // its end, for those behind: two vents and keys in a silver frame
  const rear = (u, v, d) => [u, v, -.42 - d];
  slab(s, rear, soft(rect(-.085, .76, .085, .95), .03, 2), 0, .014, SILVER, .005);
  slab(s, rear, soft(rect(-.074, .772, .074, .938), .024, 2), .014, .016, GLOSSY);
  for (const x of [-.036, .036]) {
    slab(s, rear, disc(x, .895, .029, 10), .016, .022, SATIN);
    slab(s, rear, disc(x, .895, .021, 8), .022, .024, DARK);
    slab(s, rear, rect(x - .025, .795, x + .025, .835), .016, .021, SATIN);
  }
  // pedals
  slab(s, (u, v, d) => [u, .66 + v * .8, .63 + v * .3 - d], rect(.36, 0, .45, .07), 0, .01, SATIN);
  slab(s, (u, v, d) => [u, .64 + v * .9, .62 + v * .3 - d], rect(.27, 0, .32, .15), 0, .01, SATIN);
}

/**
 * The inside of a door as on all four: black roll on top, glossy keys in front, pale blue leather with an upright handle, a silver frame below that is also
 * the arm rest. at(z, y, depth into the car); a, b: from the rear to the front; front: with the keys of the seat
 */
function trim(s, at, a, b, front) {
  const c = b - (front ? .25 : .2), box = (l, r, n = 2) => soft(rect(...l), r, n);
  slab(s, at, box([a - .01, 1.178, b + .02, 1.222], .012, 1), -.02, .034, HIDE, .012); // the roll
  slab(s, at, box([c + .035, 1.03, b, 1.168], .016, 1), -.01, .004, GLOSSY);
  slab(s, at, [[a + .02, 1.03], [c, 1.03], [c + .035, 1.168], [a + .02, 1.168], [a, 1.15], [a, 1.048]], -.01, .012, SKY, .008);
  slab(s, at, rect(a - .004, 1.021, b, 1.028), -.01, .015, SATIN);
  // handle to pull: black, on a silver slant
  slab(s, at, [[c - .006, 1.03], [c + .022, 1.03], [c + .057, 1.166], [c + .029, 1.166]], 0, .018, SILVER, .004);
  bar(s, [at(c + .012, 1.04, .01), at(c + .016, 1.05, .044), at(c + .036, 1.145, .044), at(c + .04, 1.155, .01)], .009, HIDE, { n: 5, side: [0, 0, 1] });
  slab(s, at, rect(b - .1, 1.128, b - .03, 1.15), .004, .016, SATIN); // opens the door
  if (front) { // a small seat of silver keys moves the big one
    slab(s, at, rect(b - .125, 1.055, b - .075, 1.069), .004, .014, SATIN);
    slab(s, at, [[b - .145, 1.066], [b - .131, 1.066], [b - .139, 1.106], [b - .153, 1.106]], .004, .014, SATIN, .003);
    slab(s, at, rect(b - .166, 1.11, b - .143, 1.122), .004, .014, SATIN, .003);
    for (const y of [1.055, 1.078, 1.101]) slab(s, at, rect(b - .05, y, b - .025, y + .013), .004, .01, SATIN);
  }
  // the frame below, with a lit cell in front and a grip
  const O = box([a, .905, b, 1.008], .024, 2), I = box([a + .01, .915, b - .01, .998], .017, 2), into = at(0, 1, 1).map((v, j) => v - at(0, 1, 0)[j]);
  frame(s, at, O, I, -.01, .05, .032, SILVER, DARK);
  face(s, I.map(p => at(...p, .032)), into, GLOSSY);
  slab(s, at, rect(c + .04, .92, b - .075, .993), .032, .034, GLOW, 0, [0, 1]);
  slab(s, at, box([c - .03, .925, c + .035, .988], .008, 1), .032, .048, SATIN, .004);
  slab(s, at, rect(c - .016, .938, c + .021, .975), .048, .05, DARK);
  slab(s, at, box([a + .03, .955, c - .05, .985], .01, 1), .032, .056, HIDE);
  if (front) slab(s, at, box([a, .6, b - .02, .74], .03, 1), -.01, .045, HIDE, .014); // pocket
}

/** what hangs from the roof, belts, back doors, and the load space */
function rest(s, m) {
  const glass = (u, v, d) => [u, v, .3 + (v - 1.75) * .1 - d];
  slab(s, glass, soft(rect(-.13, 1.715, .13, 1.785), .02, 2), -.022, 0, (i, j) => i < 0 && j ? MAT.chrome : HIDE, .004, [1, 1]);
  slab(s, (u, v, d) => [u, v, .37 - d], soft(rect(-.075, 1.75, .075, 1.845), .02, 1), -.02, .05, HIDE, .012); // cameras behind the mirror
  const over = (u, v, d) => [u, roofY(0, .1) + .004 - d, v];
  slab(s, over, soft(rect(-.115, .02, .115, .3), .03, 2), 0, .045, HIDE, .012);
  slab(s, over, soft(rect(-.075, .05, .075, .13), .015, 1), .045, .048, SILVER, .002);
  for (const x of [-.045, .045]) slab(s, over, disc(x, .09, .02, 8), .048, .05, PALE);
  for (const g of [1, -1]) {
    slab(s, (u, v, d) => [g * u, 1.874 - Math.max(0, v - .12) * .16 - d, v], soft(rect(.17, .125, .57, .295), .025, 1), 0, .014, SOFT, .005);
    // belts: on the pillar behind the door, and down to the seat
    const X = y => wallX(y) - .004;
    const belt = [[X(1.62), 1.62, -.385], [X(1.62), 1.62, -.338], [X(1) - .06, .75, -.338], [X(1) - .06, .75, -.385]].map(([x, y, z]) => [g * x, y, z]);
    for (const e of [1, -1]) face(s, belt, [e, 0, 0], SOFT); // seen from both sides
    slab(s, (u, v, d) => [g * (X(1.64) - d), 1.64 + v, -.362 + u], soft(rect(-.02, -.04, .02, .03), .008, 1), 0, .018, HIDE, .004);
    const y = 1.832, x = wallX(y);
    bar(s, [[-.64, .004], [-.655, .032], [-.845, .032], [-.86, .004]].map(([q, d]) => [g * (x - d), y, q]), .009, HIDE, { n: 6 });
    const door = (u, v, d) => [g * (wallX(1.13) - d), v, u];
    trim(s, door, -1.08, -.41, false);
    // load space: rails on the floor
    m.box([g * .45 - .012, LOAD, -2.16], [.024, .006, .95], ALLOY[1], ALLOY[0], ALLOY[2], 'xXYzZ');
    slab(s, door, soft(rect(-2.1, .98, -1.3, 1.15), .03, 1), -.01, .01, SOFT, .006);
  }
  slab(s, (u, v, d) => [u, v, wallB(0) + d], soft(rect(-.6, .95, .6, 1.16), .03, 1), 0, .014, SOFT, .008);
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
  const skin = new Mesh(), proud = [], K = DOORS.mirror, x0 = y => skinAt(y) + .0015;
  skin.v = body.v;
  for (let k = 0; k < body.i.length; k += 3) {
    const t = body.i.slice(k, k + 3), f = t.map(i => body.v.slice(i * 14, i * 14 + 14));
    const mirror = f.every(v => Math.abs(v[0]) > K.x && v[2] > K.z[0] && v[2] < K.z[1] && v[1] > K.y[0] && v[1] < K.y[1]);
    const near = f.some(v => v[2] > -.32) && f.some(v => v[2] < .66) && f.every(v => v[1] > .47 && v[1] < 1.844 && Math.abs(v[0]) > .72);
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
    const s = new Soup(), rows = [.485, .56, ...BENDS, TOP], put = d => ([z, y]) => [g * (skinX(z, y) - d), y, z];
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
    FRONT.forEach((a, i) => { // round the pane, as far out as the pane of the closed car
      const b = FRONT[(i + 1) % 4], P = (p, d) => put(d)(p), c = [.13, 1.54];
      face(s, [P(a, 0), P(b, 0), inner(b), inner(a)], [0, c[1] - (a[1] + b[1]) / 2, c[0] - (a[0] + b[0]) / 2], HIDE);
    });
    trim(s, (u, v, d) => [g * (wallX(1.13) - d), v, u], -.27, .55, true);
    // window switches on the roll
    const roll = wallX(1.13) - .018, key = (u, v, d) => [g * (roll + v), 1.222 + d, u];
    slab(s, key, soft(rect(.24, -.012, .42, .012), .008, 1), -.004, .003, SATIN);
    for (let k = 0; k < 4; k++) slab(s, key, rect(.255 + k * .038, -.008, .285 + k * .038, .008), .003, .008, SILVER);
    s.into(m, 40);
  }
}

// ---- front doors, see doors.mjs ----
const [FOOT, REAR, ...ABOVE] = DOOR;
export const DOORS = {
  outline: [FOOT, REAR, [REAR[0], .56], ...BENDS.map(y => [REAR[0], y]), ...ABOVE, ...[1.2247, 1.2, FOLD[1], FOLD[0], .56].map(y => [FOOT[0], y])],
  window: FRONT, mirror: { z: [.4, .7], y: [1.2, 1.46], x: .869 },
  min: y => y < 1.24 ? .79 : .79 - .13 * (y - 1.232), hinge: [.8, .66], paint: PAINT, thick: THICK, jamb: THICK,
  cabin: { floor: FLOOR, roof: 1.87, dash: .5, back: -1.0, half: .78, belt: SILL, front: .95,
    seat: SEAT, wheel: WHEEL, trim: HIDE, line: () => false, furnish },
  more: ({ left, right, skinX }) => panel(left, right, skinX),
};
const way = Math.sign((DOOR[1][0] - DOOR[0][0]) * (DOOR[2][1] - DOOR[0][1]) - (DOOR[1][1] - DOOR[0][1]) * (DOOR[2][0] - DOOR[0][0]));
/** how far a corner lies on the inner side of an edge of the door */
const side = (a, b, v) => way * ((b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[2] - a[0]));
/** body: the finished one, see gclass.mjs */
export const doorsOf = body => {
  const [skin, proud] = apart(body), d = openDoors(skin, DOORS), T = parts(DOOR);
  for (const f of proud) {
    // DOOR has no inward corner: what lies wholly within it, or wholly beyond one of its edges, stays in one piece
    const S = DOOR.map((a, i) => f.map(v => side(a, DOOR[(i + 1) % DOOR.length], v)));
    const whole = S.flat().every(v => v >= -1e-7), away = S.some(l => l.every(v => v <= 1e-7));
    const [inn, out] = whole ? [[f], []] : away ? [[], [f]] : cutFace(f, T), door = f[0][0] > 0 ? d.left : d.right;
    for (const [m, l] of [[door, inn], [d.open, out]]) for (const p of l) {
      const n = m.n;
      for (const v of p) m.v.push(...v);
      for (let k = 1; k + 1 < p.length; k++) m.tri(n, n + k, n + k + 1);
    }
  }
  caps([d.open, d.left, d.right], .64, 1);
  caps([d.open, d.left, d.right], -.3, -1);
  clearPanes([d.open, d.left, d.right], (x, y, z) => y > 1.24 && z < .8);
  return d;
};
