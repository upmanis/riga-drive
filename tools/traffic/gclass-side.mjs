// Sides of the G 63: windows, doors as raised panels, wheel arches, running boards, exhausts, strips, handles, mirrors, gutter. See gclass.mjs.
// Places are measured in a photo of the real car, with a camera fitted to its wheels; good to about 2 cm.
import earcut from 'earcut';
import { MAT, box, mix, norm, smooth } from './kit.mjs';
import { cutFace, parts } from './doors.mjs';
import { AX, PAINT, BLACK, DARK, CHROME, ALLOY, PLASTIC, W, BELT, EDGE, FOOT, HEAD, ROUND, SCREEN, ARCH, TOP } from './gclass-lines.mjs';
import { FRONT, REAR, LAST, Skin, soft, rect } from './gclass-lines.mjs';
import { DARK_CHROME, flat, letters } from './badges.mjs';

/** an outline moved outwards by d; its corners run round it in any direction */
const wider = (l, d) => {
  const turn = Math.sign(l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0));
  return l.map((p, i) => {
    const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length];
    const n = (u, v) => { const L = Math.hypot(v[0] - u[0], v[1] - u[1]); return [turn * (v[1] - u[1]) / L, -turn * (v[0] - u[0]) / L]; };
    const u = n(a, p), v = n(p, b), k = d / (1 + u[0] * v[0] + u[1] * v[1]);
    return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k];
  });
};
const PANES = [FRONT, REAR, LAST], SEAL = .02, BEND = .07; // the bend: how round the corners of the windows are
/** the pressed line low on the side, and how far the cabin's foot lies inside the widest place */
export const FOLD = [.838, .85], SHUT = .01, IN = .004;
/** how far out the side of the cabin is at a height */
const wall = y => mix(W - SHUT, TOP[6][0], (y - FOOT + .004) / (HEAD - ROUND - FOOT + .004));
/** how far out the plain skin of the side is at a height, without anything that stands out from it */
export const skinAt = y => {
  if (y < .56) return W - .02 * Math.min(1, (.56 - y) / .14);
  if (y <= BELT) return W - IN * Math.min(1, Math.max(0, (y - FOLD[0]) / (FOLD[1] - FOLD[0])));
  if (y < BELT + EDGE) return W - SHUT + (SHUT - IN) * Math.sqrt(1 - ((y - BELT) / EDGE) ** 2);
  return wall(y);
};

/** which way the skin looks in the fold below the windows: softer than its shape, or the light draws a hard line there */
export const tilt = y => {
  const S = (y - BELT) / EDGE;
  return norm([Math.max(.6, Math.sqrt(Math.max(0, 1 - S * S))) * EDGE, S * (SHUT - IN) + .002, 0]);
};

/** triangles of an outline with holes on the left side of the car, seen from outside */
const mesh = (l, holes = []) => {
  const p = [l, ...holes].flat(), at = holes.map((_, i) => [l, ...holes.slice(0, i)].flat().length), t = earcut(p.flat(), at), o = [];
  const way = q => q.reduce((a, u, i) => { const v = q[(i + 1) % q.length]; return a + u[0] * v[1] - v[0] * u[1]; }, 0);
  for (let i = 0; i < t.length; i += 3) {
    const q = [p[t[i]], p[t[i + 1]], p[t[i + 2]]];
    if (Math.abs(way(q)) > 1e-10) o.push(way(q) < 0 ? q : q.reverse());
  }
  return o;
};
/** takes a bulging outline out of the flat faces it meets, one edge after the other, which needs few triangles */
const punch = (skin, outline, on) => {
  const out = [], n = outline.length, d = (i, p) => {
    const a = outline[i], b = outline[(i + 1) % n];
    return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[2] - a[0]);
  };
  const way = Math.sign(d(0, [0, ...[...outline[n >> 1]].reverse()]));
  for (const f of skin.f) {
    let g = f.p;
    const rest = [];
    for (let i = 0; on(f.p[0].slice(3)) && on(f.p[2].slice(3)) && i < n && g; i++) {
      const inn = [], off = [];
      g.forEach((p, j) => {
        const q = g[(j + 1) % g.length], u = d(i, p) * way, v = d(i, q) * way;
        if (u >= 0) inn.push(p);
        if (u <= 0) off.push(p);
        if (u * v < 0) for (const l of [inn, off]) l.push(p.map((w, c) => mix(w, q[c], u / (u - v))));
      });
      if (off.length > 2) rest.push(off);
      g = inn.length > 2 ? inn : null;
    }
    if (g && g !== f.p) for (const p of rest) out.push({ p, mat: f.mat });
    else out.push(f);
  }
  skin.f = out;
};

/** cuts into the skin, before it is finished */
export const cuts = ({ k, c }) => {
  // the side wall of the cabin is one flat face: it is made anew with its windows
  const w = c.f.find(({ p }) => p[0][3] > .8 && p[3][2] - p[0][2] > 2 && p[1][1] - p[0][1] > .5);
  c.f.splice(c.f.indexOf(w), 1);
  const n = w.p[0].slice(3), put = (l, mat) => { for (const q of l) c.f.push({ p: q.map(([z, y]) => [wall(y), y, z, ...n]), mat }); };
  const seals = PANES.map(l => soft(wider(l, SEAL), BEND + .01, 4)), glass = PANES.map(l => soft(l, BEND, 4));
  put(mesh(w.p.map(v => [v[2], v[1]]), seals), PAINT);
  seals.forEach((l, i) => put(mesh(l, [glass[i]]), BLACK));
  glass.forEach(l => put(mesh(l), MAT.glass));
  for (const e of [1, -1]) punch(k, [...ARCH, [.48, .3], [-.48, .3]].map(([z, y]) => [e * AX + z, y]), n => n[0] > .3);
};

/** heights at which the skin bends: what follows it needs corners there */
const BENDS = [...FOLD, BELT, BELT + EDGE * .71, BELT + EDGE];
/** an outline with a rounding of its own at each corner */
const round = (l, rs) => l.flatMap((p, i) => {
  const n = l.length, near = soft([l[(i + n - 1) % n], p, l[(i + 1) % n]].map(q => [...q]), rs[i], 4);
  return rs[i] ? near.slice(5, 10) : [p];
});
/** an outline with corners at every bend of the skin */
const bent = l => l.flatMap((p, i) => {
  const q = l[(i + 1) % l.length], c = BENDS.filter(y => (y - p[1]) * (y - q[1]) < 0).map(y => (y - p[1]) / (q[1] - p[1])).sort((a, b) => a - b);
  return [p, ...c.map(k => [mix(p[0], q[0], k), mix(p[1], q[1], k)])];
});
/** the raised panels of the doors and of the front wing, [z, y] */
const P1 = round([[.634, .553], [-.294, .553], [-.294, 1.838], [.322, 1.838], [.618, 1.262], [.634, 1.232]], [.05, .08, .06, .07, 0, 0]);
const P2 = round([[-.362, .553], [-.92, .553], [-1.195, 1.02], [-1.192, 1.235], [-1.15, 1.838], [-.37, 1.838]], [.05, .08, .04, 0, .06, .05]);
const COWL = round([[.665, .56], [.935, .56], [.985, .845], [.8, 1.226], [.665, 1.226]], [.03, .02, 0, 0, 0]); // between door, front arch and the slanted joint
const FLAP = round([[-1.69, 1.105], [-1.41, 1.105], [-1.41, 1.285], [-1.69, 1.285]], [.035, .035, .035, .035]);

/** the parts of their own */
export function flanks({ m, s, pair, block }) {
  /** a skin through rings of points on both sides of the car, seen from outside; mid: a point inside, or outside for a hollow */
  const loft = (rings, mat, mid, hollow = 1, open = 0) => {
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i + open < rings[j].length; i++) {
      const n = (i + 1) % rings[j].length, q = [rings[j][i], rings[j + 1][i], rings[j + 1][n], rings[j][n]], o = mid(j);
      pair(q, typeof mat === 'function' ? mat(j, i, q) : mat, [0, 1, 2].map(c => (q[0][c] + q[1][c] + q[2][c] + q[3][c] - 4 * o[c]) * hollow));
    }
  };
  /** a flat end on both sides of the car */
  const lid = (ring, mat, out) => { for (let i = 1; i + 1 < ring.length; i++) pair([ring[0], ring[i], ring[i + 1], ring[i + 1]], mat, out); };
  /** the same, on the right side only: takes faces of the left side */
  const right = (p, mat) => {
    const [a, b, c, d] = p, x = (u, v) => (u[1] - a[1]) * (v[2] - a[2]) - (u[2] - a[2]) * (v[1] - a[1]), out = x(b, c) + x(c, d);
    s.quad(...(out > 0 ? [...p].reverse() : p).map(([x, y, z]) => [-x, y, z]), mat);
  };
  const sheets = new Skin(); // the sheets have normals of their own, so that they shine like the skin beneath
  /** a band on the skin between two outlines, each with its distance from the skin */
  const band = (a, da, b, db, mat, put = (p, mat) => pair(p, mat, [1, 0, 0])) => a.forEach((p, i) => {
    const n = (i + 1) % a.length, v = ([z, y], d) => [skinAt(y) + d, y, z];
    put([v(p, da), v(a[n], da), v(b[n], db), v(b[i], db)], mat);
  });
  /** pressed sheet that stands out from the skin, with a round edge; holes: outlines within it, whose edge is as high */
  const sheet = (outline, holes, high, put) => {
    const l = bent(outline), ring = [0, .003, .0075].map(d => wider(l, -d)), rows = [-1, ...BENDS, 3];
    band(ring[0], 0, ring[1], high * .72, PAINT, put);
    band(ring[1], high * .72, ring[2], high, PAINT, put);
    for (const t of mesh(ring[2], holes)) for (let j = 0; j + 1 < rows.length; j++) {
      if (t.every(p => p[1] <= rows[j]) || t.every(p => p[1] >= rows[j + 1])) continue;
      for (const f of cutFace(t, parts(rect(-9, rows[j], 9, rows[j + 1])), p => p)[0]) {
        const bend = j >= rows.indexOf(BELT) && rows[j + 1] <= BELT + EDGE, mid = f.reduce((a, q) => a + q[1] / f.length, 0);
        const n = y => bend ? tilt(y) : norm([1, (skinAt(mid - .001) - skinAt(mid + .001)) / .002, 0]);
        const q = f.map(([z, y]) => [skinAt(y) + high, y, z]);
        if (put) for (let i = 1; i + 1 < q.length; i++) put([q[0], q[i], q[i + 1], q[i + 1]], PAINT);
        else sheets.f.push({ p: q.map(v => [...v, ...n(v[1])]), mat: PAINT });
      }
    }
  };
  const HIGH = .005, circle = (z, y, r, n = 16) => Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2;
    return [z + Math.cos(a) * r, y + Math.sin(a) * r];
  });

  // ---- doors: panels with their windows and the round dishes behind the handles ----
  const GRIP = 1.042, HANDLES = [-.28, -1.167], DISH = [.057, .05, .03];
  const window = (l, d) => soft(wider(l, d), BEND + d * .7, 4);
  [P1, P2].forEach((l, i) => {
    const c = HANDLES[i] + .122, [a, b, e] = DISH.map(r => circle(c, GRIP, r)), pane = PANES[i];
    sheet(l, [window(pane, .032), a], HIGH);
    band(window(pane, .032), HIGH, window(pane, .024), .0025, PAINT);
    band(window(pane, .024), .0025, window(pane, .013), -.0005, PAINT);
    band(a, HIGH, b, .0032, PAINT);
    band(b, .0032, e, .0004, PAINT);
    lid(e.map(([z, y]) => [skinAt(y) + .0004, y, z]), PAINT, [1, 0, 0]);
  });
  band(window(LAST, .034), 0, window(LAST, .026), .0035, PAINT); // the edge pressed round the last window
  band(window(LAST, .026), .0035, window(LAST, .013), -.0005, PAINT);
  for (const l of PANES) { // rubber round the panes
    band(window(l, .016), .0004, window(l, .010), .0035, BLACK);
    band(window(l, .010), .0035, window(l, -.003), .0008, BLACK);
  }
  sheet(COWL, [], .004);
  pair([[W - .0065, 1.05, .8], [W - .0065, 1.05, 1.96], [W - .0065, 1.09, 1.96], [W - .0065, 1.09, .8]], PAINT, [1, 0, 0]); // behind the seam of the wing
  sheet(FLAP, [], .0035, right);
  sheets.into(m);
  // the upright slot behind the last window
  const slot = d => soft(wider([[-2.112, 1.345], [-2.076, 1.345], [-2.028, 1.815], [-2.06, 1.815]], d), .016 + d / 2, 4);
  band(slot(.007), 0, slot(.001), .004, PAINT);
  band(slot(.001), .004, slot(-.004), .001, BLACK);
  for (const t of mesh(slot(-.004))) pair([...t, t[2]].map(([z, y]) => [skinAt(y) + .001, y, z]), BLACK, [1, 0, 0]);

  // ---- wheel arches: slim flares, and dark liners behind them ----
  const LIP = [[0, .945], [0, .974], [.004, .987], [.012, .992], [.042, .986], [.055, .973], [.064, .94], [.074, W - .012]];
  const out = ARCH.map((p, i) => {
    const a = ARCH[Math.max(0, i - 1)], b = ARCH[Math.min(ARCH.length - 1, i + 1)], n = norm([a[1] - b[1], b[0] - a[0], 0]);
    return [n[0], n[1]];
  });
  for (const e of [1, -1]) {
    const z = e * AX, hide = i => ARCH[i][0] * e > 0 ? smooth(.74, .69, ARCH[i][1]) : 0; // where the bumper covers its leg
    const spread = i => ARCH[i][0] * e < 0 ? .036 * smooth(.88, .5, ARCH[i][1]) : 0; // the foot at the sill is broader
    const at = (i, [d, x]) => {
      const D = d + spread(i) * Math.max(0, (d - .042) / .032);
      return [x - Math.max(0, x - .945) * hide(i), ARCH[i][1] + out[i][1] * D, z + ARCH[i][0] + out[i][0] * D];
    };
    for (let i = 0; i + 1 < ARCH.length; i++) {
      const o = [0, (out[i][1] + out[i + 1][1]) / 2, (out[i][0] + out[i + 1][0]) / 2], low = Math.min(ARCH[i][1], ARCH[i + 1][1]) < .48;
      const gone = low && ARCH[i][0] * e > 0; // behind the bumper
      const board = low && ARCH[i][0] * e < 0; // on the side of the running board its end piece takes over
      for (let j = 0; j + 1 < LIP.length && !gone; j++) {
        const [u, v] = [LIP[j], LIP[j + 1]], t = [v[0] - u[0], v[1] - u[1]];
        pair([at(i, u), at(i, v), at(i + 1, v), at(i + 1, u)], board ? PLASTIC : PAINT, [t[0], -o[1] * t[1], -o[2] * t[1]]);
      }
      pair([at(i, [0, .5]), at(i, [0, .945]), at(i + 1, [0, .945]), at(i + 1, [0, .5])], DARK, [0, -o[1], -o[2]]);
      if (!i || i === ARCH.length - 2) pair([0, 1].flatMap(j => [.5, .97].map(x => at(i + j, [.004, j ? 1.47 - x : x]))), DARK, o); // from under the car
      if (gone) pair([at(i, [0, .945]), at(i + 1, [0, .945]), at(i + 1, [.004, .945]), at(i, [.004, .945])], DARK, [1, 0, 0]); // and its edge
      const [u, v] = [i, i + 1].map(n => at(n, [0, .5])).map(p => [p[0], Math.max(p[1], .4), p[2]]);
      pair([[.5, .4, z], u, v, v], DARK, [1, 0, 0]);
    }
    const low = (x, d) => pair([[x, .345, z - .485], [x, .41, z - .485], [x, .41, z + .485], [x, .345, z + .485]], DARK, [d, 0, 0]);
    low(.5, 1); // the inner wall goes on down to the frame
    low(.497, -1);
    if (e < 0) pair([[.466, .323, -1.977], [.908, .323, -1.977], [.908, .425, -1.977], [.466, .425, -1.977]], DARK, [0, 0, 1]);
    if (e < 0) pair([[.48, .351, -1.934], [.952, .351, -1.934], [.952, .5, -1.912], [.48, .5, -1.912]], DARK, [0, 0, 1]); // front of the bumper's end
    for (const i of e > 0 ? [0, ARCH.length - 2] : [1, ARCH.length - 1]) lid([...LIP.map(q => at(i, q)), at(i, [0, W - .012])], PLASTIC, [0, -1, 0]);
  }
  box(m, [-.503, .397, -2.2], [1.006, .1, 4.3], DARK);
  for (const [a, b] of [[-2.24, -1.96], [-.93, .93], [1.96, 2.1]]) box(m, [-.84, .4, a], [1.68, .06, b - a], DARK);

  // ---- black sill, and running boards with two bright edges ----
  const ledge = [[.83, .553], [.872, .548], [.876, .54], [.876, .52], [.868, .512], [.868, .462]], END = .925;
  const BOARD = [[.8, .462], [.93, .462], [.943, .458], [.954, .445], [.954, .436], [.945, .43],
    [.945, .417], [.952, .414], [.952, .405], [.93, .392], [.8, .392]];
  const shine = j => j > 1 && j < 4 || j === 6 || j === 7 ? ALLOY : PLASTIC;
  BOARD.slice(1).forEach((b, j) => {
    const a = BOARD[j];
    pair([[...a, -END], [...b, -END], [...b, END], [...a, END]], shine(j), [a[1] - b[1], b[0] - a[0], 0]);
  });
  ledge.slice(1).forEach((b, j) => {
    const a = ledge[j];
    pair([[...a, -END], [...b, -END], [...b, END], [...a, END]], PLASTIC, [a[1] - b[1], b[0] - a[0], 0]);
  });
  for (const z of [-END, END]) lid(BOARD.map(([x, y]) => [x, y, z]), PLASTIC, [0, 0, z]);
  for (const x of [.882, .898, .914]) block([x, .461, -.88], [.008, .005, 1.76], BLACK, 'xXYzZ');
  for (const z of [-.45, .1, .62]) block([.6, .378, z], [.25, .022, .05], DARK); // brackets

  // ---- exhausts: two flat pipes a side, close together, open at the end ----
  for (const c of [-.765, -.648]) {
    const N = 12, ring = (x, d) => Array.from({ length: N }, (_, i) => {
      const a = i / N * Math.PI * 2, C = Math.cos(a), q = Math.sin(a);
      return [x, .336 + Math.sign(q) * Math.abs(q) ** .9 * (.037 - d) + (.93 - x) * .06, c + Math.sign(C) * Math.abs(C) ** .9 * (.055 - d)];
    });
    const mid = x => [x, .336 + (.93 - x) * .06, c];
    loft([ring(.6, .006), ring(.88, .002), ring(.926, 0), ring(.932, .002)], (j => j > 1 ? CHROME : MAT.grey), j => mid([.74, .9, .92][j]));
    loft([ring(.932, .002), ring(.93, .006), ring(.9, .008)], MAT.grey, j => mid([1.2, .91][j]), -1);
    loft([ring(.9, .008), ring(.8, .009)], DARK, () => mid(.85), -1);
    lid(ring(.8, .009), DARK, [1, 0, 0]);
    lid(ring(.6, .006), DARK, [-1, 0, 0]);
  }

  // ---- protective strips, one on each panel: black, with a thin bright line along the top of the inlay ----
  const Y0 = GRIP - .019, Y1 = GRIP + .019;
  /** cut: how far the top of its front end leans back */
  const strip = (a, b, high, cut = 0, bright = 1) => {
    const X = W - IN + high, S = [[-.002, Y0], [.012, Y0 + .001], [.017, Y0 + .006], [.0175, GRIP], [.017, Y1 - .006], [.012, Y1 - .001], [-.002, Y1]];
    const ring = (z, k, w) => S.map(([d, y]) => [X + d * k, mix(y, GRIP, 1 - w), z - (z === b || z === b - .008 ? cut * (y - Y0) / (Y1 - Y0) : 0)]);
    const R = [ring(a, .5, .8), ring(a + .008, 1, 1), ring(b - .008, 1, 1), ring(b, .5, .8)];
    loft(R, PLASTIC, () => [X - .02, GRIP, (a + b) / 2], 1, 1);
    lid(R[0], PLASTIC, [0, 0, -1]);
    lid(R[3], PLASTIC, [0, 0, 1]);
    if (bright) block([X + .012, GRIP + .0085, a + .018], [.0068, .0028, b - a - .036 - cut], ALLOY, 'XYyzZ');
  };
  strip(.9, 1.835, .004, .014);
  strip(-.035, .603, HIGH);
  strip(-.92, -.413, HIGH);
  strip(-2.095, -1.262, 0);
  strip(.702, .8, 0, .016, 0); // the plate with the name
  for (const e of [1, -1]) {
    const at = (z, y, d) => flat([e * (skinAt(y) + d), y, z], [e, 0, 0]);
    letters(m, at(.747, GRIP - .007, .0178), 'AMG', .014, { slant: .3, bold: .22 });
    letters(m, at(.757, .945, .0015), 'V8', .026, { slant: .25, bold: .24, gap: .3, mat: DARK_CHROME });
    letters(m, at(.757, .915, .0015), 'BITURBO', .0138, { slant: .2, bold: .22, gap: .34, mat: DARK_CHROME });
  }

  // ---- hinges outside, upright and slim, as on every G ----
  const HOLLOW = { 2: -.1, 3: .1, 5: -.1, 6: .1 }; // the two grooves between its three parts
  for (const z of [.654, -.331]) for (const y of [.755, 1.128]) {
    const bar = (h, r) => Array.from({ length: 6 }, (_, i) => [W + .003 + Math.cos(i / 3 * Math.PI) * r, y + h, z + Math.sin(i / 3 * Math.PI) * r]);
    loft([bar(-.052, .003), bar(-.04, .012), bar(-.0135, .012), bar(-.0125, .0105), bar(-.0115, .012), bar(.0115, .012), bar(.0125, .0105), bar(.0135, .012),
      bar(.04, .012), bar(.052, .003)], PAINT, j => [W + .003, y + (HOLLOW[j] ?? 0), z]);
    for (const h of [-.052, .052]) lid(bar(h, .003), PAINT, [0, h, 0]);
  }

  // ---- door handles: a black grip that bridges the dish, with the lock in its rear end ----
  for (const z of HANDLES) {
    const X = W - IN + HIGH - .001, ring = ([d, h, b, c]) => soft(rect(h - b, -c, h, c), .006, 1).map(([x, y]) => [X + x, GRIP + y, z + d]);
    const part = (l, mid) => {
      const R = l.map(ring);
      loft(R, PLASTIC, j => [X + mid, GRIP, z + (l[j][0] + l[j + 1][0]) / 2]);
      lid(R[0], PLASTIC, [0, 0, -1]);
      lid(R.at(-1), PLASTIC, [0, 0, 1]);
    };
    part([[0, .032, .034, .02], [.004, .037, .039, .0235], [.05, .037, .039, .0235], [.054, .033, .035, .021]], .015);
    part([[.05, .035, .014, .015], [.12, .038, .013, .0155], [.186, .035, .014, .016]], .028);
    part([[.182, .033, .035, .018], [.186, .036, .038, .0205], [.207, .034, .036, .0205], [.212, .028, .03, .018]], .015);
    const pin = (r, d) => Array.from({ length: 10 }, (_, i) => [X + .036 + d, GRIP + Math.cos(i / 5 * Math.PI) * r, z + .022 + Math.sin(i / 5 * Math.PI) * r]);
    loft([pin(.0105, 0), pin(.0095, .0025)], CHROME, () => [X, GRIP, z + .022]);
    lid(pin(.0095, .0025), CHROME, [1, 0, 0]);
  }

  // ---- mirrors: a high foot on the door, a long black housing with the indicator, and the glass ----
  const foot = (x, y, z, a, b, k = 0) => soft([[z - a, y - b], [z + a, y - b], [z + a - k, y + b], [z - a - k, y + b]], .02, 2).map(([Z, Y]) => [x, Y, Z]);
  loft([foot(.84, 1.25, .555, .07, .046, .02), foot(.874, 1.25, .555, .07, .046, .02), foot(.892, 1.264, .555, .064, .048, .015),
    foot(.908, 1.305, .56, .056, .05), foot(.935, 1.335, .555, .04, .04)], BLACK, () => [.875, 1.28, .555]);
  const C = [.984, 1.35, .425], SHAPE = soft([[-.105, -.078], [-.1, .082], [.07, .086], [.105, .054], [.1, -.05], [.075, -.08]], .05, 2);
  const RIM = [[.95, -.004], [1, .004], [1.01, .05], [.985, .11], [.91, .16], [.76, .198], [.5, .22], [.18, .228]];
  const cup = ([w, d]) => SHAPE.map(([x, y]) => [C[0] + x * w - d * .06, C[1] + y * w - d * .04, C[2] + d - Math.max(0, x) * w * .4]);
  loft(RIM.map(cup), BLACK, () => [C[0], C[1], C[2] + .09]);
  lid(cup(RIM.at(-1)), BLACK, [0, 0, 1]);
  loft([cup([.95, -.004]), cup([.9, .008])], PLASTIC, () => [C[0], C[1], C[2]], -1);
  lid(cup([.95, .006]), PLASTIC, [0, 0, -1]);
  lid(cup([.87, .002]), CHROME, [0, 0, -1]);
  /** a point of the housing on its outer half: at ring j and height h, a little further out */
  const shell = (j, h, g = .0015) => {
    const [w, d] = RIM[j], l = SHAPE.map(([x, y]) => [x * w, y * w]);
    const [p, q] = l.map((a, i) => [a, l[(i + 1) % l.length]])
      .find(([a, b]) => Math.max(a[0], b[0]) > 0 && (a[1] - h) * (b[1] - h) <= 0 && a[1] !== b[1]);
    const x = mix(p[0], q[0], (h - p[1]) / (q[1] - p[1])), t = j / (RIM.length - 1);
    return [C[0] + x - d * .06 + g * (1 - t), C[1] + h - d * .04, C[2] + d - x * .4 + g * t];
  };
  const LED = [MAT.amber[0], [.34, .22, .13], MAT.amber[2]]; // clear as long as it does not blink
  for (let j = 1; j < 6; j++) {
    const [a, b] = [j, j + 1].map(i => [-.012, -.005].map(h => shell(i, h)));
    pair([a[0], a[1], b[1], b[0]], LED, [1, 0, .5]);
  }

  // ---- gutter all round the roof, black, and the black bands that run from it down the pillars to the bonnet ----
  const G = TOP.map(([x, z, a, b]) => [x - a * .008, z - b * .008, a, b]);
  const TUBE = [[-.012, 1.884], [.008, 1.882], [.02, 1.887], [.026, 1.897], [.0255, 1.907], [.018, 1.917], [.004, 1.921], [-.016, 1.92]];
  const Q = G.map(([x, z, a, b]) => TUBE.map(([d, y]) => [Math.max(0, x + a * d), y, z + b * d]));
  for (let i = 0; i + 1 < G.length; i++) for (let j = 0; j + 1 < TUBE.length; j++) {
    const [u, v] = [TUBE[j], TUBE[j + 1]], a = G[i][2] + G[i + 1][2], b = G[i][3] + G[i + 1][3], t = v[1] - u[1];
    pair([Q[i][j], Q[i][j + 1], Q[i + 1][j + 1], Q[i + 1][j]], PLASTIC, [a * t, -2 * (v[0] - u[0]), b * t]);
  }
  /** a point on the rounded corner of the pillar: height, angle from the side to the front, distance from the paint */
  const corner = (y, deg, d) => {
    const t = (y - FOOT + .004) / (HEAD - ROUND - FOOT + .004), r = mix(.05, .06, t) + d, a = deg / 180 * Math.PI;
    return [mix(W - SHUT - .05, TOP[6][0] - .06, t) + Math.cos(a) * r, y, mix(SCREEN[0] - .05, SCREEN[1] - .06, t) + Math.sin(a) * r];
  };
  const rib = (y, w) => [[-1.25, -.002], [-1, .007], [-.45, .0105], [.45, .0105], [1, .007], [1.25, -.002]].map(([k, d]) => corner(y, 32 + k * w, d));
  loft([rib(1.23, 20), rib(1.3, 23), rib(1.8, 23), rib(1.85, 27), rib(1.888, 38)], PLASTIC, j => corner([1.26, 1.55, 1.82, 1.87][j], 32, -.04), 1, 1);
  lid(rib(1.23, 20), PLASTIC, [0, -1, 0]);
}
