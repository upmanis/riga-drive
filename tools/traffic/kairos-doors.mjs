// The Kairos V12 with doors that open, see doors.mjs: the car is cut open along the shut lines, and here gets the lining of its roof and pillars, and what
// closes the gaps between the skin, the cabin in kairos-cabin.mjs and the doors.
import { MAT, Soup, cross, mix, norm, sub } from './kit.mjs';
import { cutFace, openDoors, parts } from './doors.mjs';
import { clearPanes } from './clear.mjs';
import { BLACK, PAINT, PLASTIC, area, dense, flank, footprint, grow, top, zy } from './kairos-lines.mjs';
import { DOOR, PANE } from './kairos-side.mjs';
import { BLACK as TRIM, TAN, furnish, panel } from './kairos-cabin.mjs';

const THICK = .06, FLOOR = .125, BACK = -.5, BELT = .84, HEADLINING = [BLACK[0], [.05, .045, .04], [0, 0]];
/** the paint of the edges, with a mark by which they are found again; the game does not see it */
const MARK = [PAINT[0], PAINT[1], [0, .001]];
const min = y => y < .85 ? .74 : .72 - .66 * (y - .85);

/** the inside of the roof and the pillars: the skin of the cabin from behind, a little further in, without the doors */
const lining = (open, cabin) => {
  const GAP = .003, T = parts(grow(DOOR, GAP));
  for (const { p, mat } of cabin.f) {
    const door = p.every(v => v[0] > min(v[1]) - .02), glass = mat[0] === MAT.glass[0];
    const back = glass ? MAT.glass : mat === PAINT && p[0][4] > .6 ? HEADLINING : TRIM;
    for (const f of door ? cutFace(p, T, zy)[1] : [p]) for (const g of [1, -1]) {
      const q = f.map(v => {
        const n = [0, 1, 2].map(k => v[k] - v[3 + k] * GAP);
        return open.vert([g * n[0], n[1], n[2]], [-g * v[3], -v[4], -v[5]], [v[2], v[1]], back[1], back[0], back[2]);
      });
      for (let k = 1; k + 1 < q.length; k++) g > 0 ? open.tri(q[0], q[k + 1], q[k]) : open.tri(q[0], q[k], q[k + 1]);
    }
  }
};
/** a flat face and, just behind it, its other side */
const twoSided = (p, d = .0012) => {
  const n = norm(cross(sub(p[1], p[0]), sub(p[3], p[0])));
  return [p, p.map(q => q.map((v, k) => v - n[k] * d)).reverse()];
};
/** walls between the frame of the door and the cabin; what is drawn over the skin from inside but would stand out of it goes */
const walls = ({ open, left, right, skinX }) => {
  for (const m of [open, left, right]) {
    const v = i => m.v.slice(i * 14, i * 14 + 14), keep = [];
    for (let i = 0; i < m.n; i++) { // pressed down below the shoulder first, so that the door stays closed towards the car
      const [x, y, z] = v(i), trim = m.v[i * 14 + 11] === TRIM[0] && [TRIM, TAN].some(q => q[1][0] === m.v[i * 14 + 8]);
      if (trim && Math.abs(x) > .75 && y < .88 && z < .6 && z > -.5) m.v[i * 14 + 1] = Math.min(y, top(Math.abs(x), z) - .014);
    }
    for (let k = 0; k < m.i.length; k += 3) {
      const f = m.i.slice(k, k + 3).map(v), plain = f[0][11] === TRIM[0] && [TRIM, TAN].some(q => q[1][0] === f[0][8]);
      const spots = f.flatMap((p, i) => [0, .25, .5, .75].map(t => [0, 1, 2].map(j => mix(p[j], f[(i + 1) % 3][j], t))));
      if (!plain || !spots.some(p => Math.abs(p[0]) > .765 && p[1] < .88 && p[1] > top(Math.abs(p[0]), p[2]) - .007)) keep.push(...m.i.slice(k, k + 3));
    }
    m.i = keep;
  }
  const s = new Soup(), doors = [new Soup(), new Soup()], B = BACK + .001;
  s.both([.6, FLOOR, B], [.9, FLOOR, B], [.9, BELT, B], [.6, BELT, B], TRIM); // beside the bulkhead
  for (const p of twoSided([[.63, .22, .628], [.63, .8, .628], [.89, .8, .628], [.89, .22, .628]])) s.both(...p, TRIM); // behind the hinges
  s.both([0, BELT - .004, BACK], [.775, BELT - .004, BACK], [.775, BELT - .004, -.7], [0, BELT - .004, -.7], TRIM); // under the rear window
  s.both([0, BELT - .01, -.697], [.52, BELT - .01, -.697], [.52, .912, -.697], [0, .92, -.697], TRIM); // before the engine
  // from the frame back to the bulkhead
  const rear = dense(DOOR.slice(6, 13), .06).filter(p => p[0] < -.37 && p[1] < .81);
  for (let i = 0; i + 1 < rear.length; i++) {
    const [[z, y], [Z, Y]] = [rear[i], rear[i + 1]], a = skinX(z, y) - .07, b = skinX(Z, Y) - .07;
    if (Y > y) s.both([a, y, BACK], [a, y, z], [b, Y, Z], [b, Y, BACK], TRIM);
  }
  // the shoulder of the door and of the body, seen from its ends
  for (const [z, y, far, Y, way] of [[-.495, .807, .789, .86, -1], [.612, .79, .769, .816, 1]]) {
    const x0 = flank(z, y)[0] - .001, x1 = flank(z, top(.9, z) - .024)[0], up = x => top(x, z) - .0012, e = x1 - .026;
    const l = [[x0, y], [x1 - .001, up(e) - .024], [x1 - .007, up(e) - .007], [e, up(e)], [.85, up(.85)], [.81, up(.81)], [far, up(far)], [far - .06,
      Math.min(Y, up(far)) - .002],
      [x0 - .06, y]];
    for (const t of parts(l)) for (const [m, to] of [[doors, way], [null, -way]]) {
      const f = t.map(([x, y]) => [x, y, z]), q = to > 0 ? f : [...f].reverse(), o = q.map(([x, y, z]) => [-x, y, z]).reverse();
      (m ? m[0] : s).tri(...q, TRIM);
      (m ? m[1] : s).tri(...o, TRIM);
    }
  }
  // the shoulder of the door from inside, between its lining and the pane
  const foot = footprint(), Z = [-.47, -.33, -.18, -.03, .12, .27, .4, .5, .57], X = Z.map(z => { // half width of the cabin there
    const i = foot.findIndex((p, i) => i > 6 && foot[i + 1][1] >= z);
    return mix(foot[i][0], foot[i + 1][0], (z - foot[i][1]) / (foot[i + 1][1] - foot[i][1]));
  });
  const line = i => [[X[i] - .1, .832], [X[i] - .012, top(X[i], Z[i]) - .012], [X[i] - .012, top(X[i], Z[i]) + .012]].map(([x, y]) => [x, y, Z[i]]);
  for (let i = 0; i + 1 < Z.length; i++) for (const j of [0, 1]) {
    const [a, b] = [line(i), line(i + 1)], q = [a[j], b[j], b[j + 1], a[j + 1]];
    for (const p of twoSided(q, .004)) {
      doors[0].quad(...p, TRIM);
      doors[1].quad(...p.map(([x, y, z]) => [-x, y, z]).reverse(), TRIM);
    }
  }
  s.into(open);
  [left, right].forEach((m, k) => doors[k].into(m));
};
/** closes each door round its pane, from the skin to the inner glass */
const edges = ({ left, right, skinX }) => {
  const s = [new Soup(), new Soup()], W = dense(area(PANE) > 0 ? PANE : [...PANE].reverse(), .08);
  const strip = (l, from, to, mat, turn) => l.forEach(([z, y], i) => {
    const [Z, Y] = l[(i + 1) % l.length], f = [[from(z, y), y, z], [to(z, y), y, z], [to(Z, Y), Y, Z], [from(Z, Y), Y, Z]];
    if (f[0][0] - f[1][0] < .002 && f[3][0] - f[2][0] < .002) return;
    const q = turn ? [...f].reverse() : f;
    s[0].quad(...q, mat);
    s[1].quad(...q.map(([x, y, z]) => [-x, y, z]).reverse(), mat);
  });
  strip(W, (z, y) => skinX(z, y) - .001, (z, y) => skinX(z, y) - .03, TRIM, false);
  [left, right].forEach((m, k) => s[k].into(m));
};

/** The frame round the window. openDoors() draws it in the colour of the body and as far out as the shoulder of the door; here it is black, and lies just
 *  below the skin of the cabin. */
const frame = ({ open, left, right }, cabin) => {
  for (const m of [open, left, right]) {
    const at = (i, k) => m.v[i * 14 + k], keep = [];
    for (let k = 0; k < m.i.length; k += 3) {
      const f = m.i.slice(k, k + 3);
      const front = f.some(i => at(i, 1) > .8) && f.every(i => at(i, 2) > .5);
      if (!f.every(i => at(i, 13) === MARK[2][1]) || !(front || f.every(i => at(i, 1) > .84))) keep.push(...f);
    }
    m.i = keep;
  }
  const side = cabin.f.filter(f => f.p.every(v => v[3] > .2)).map(f => f.p), L = dense(area(DOOR) > 0 ? DOOR : [...DOOR].reverse(), .06);
  const far = ([z, y]) => {
    let best = 0;
    for (const p of side) for (let i = 1; i + 1 < p.length; i++) {
      const [a, b, c] = [p[0], p[i], p[i + 1]].map(zy), w = area([a, b, c]);
      if (Math.abs(w) < 1e-9) continue;
      const u = area([[z, y], b, c]) / w, v = area([a, [z, y], c]) / w;
      if (u > -.02 && v > -.02 && u + v < 1.02) best = Math.max(best, u * p[0][0] + v * p[i][0] + (1 - u - v) * p[i + 1][0]);
    }
    return best;
  };
  const X = L.map(p => far(p) || (p[1] < .8 ? .908 : .77)), s = [new Soup(), new Soup(), new Soup()];
  L.forEach(([z], i) => {
    const j = (i + 1) % L.length, low = ([z, y]) => y < .82 ? y - .004 : y, y = low(L[i]), Y = low(L[j]), Z = L[j][0], a = X[i], b = X[j];
    if (Math.min(y, Y) < (z > 0 ? .78 : .855)) return;
    // drawn from both sides: one looks at them through the windscreen too
    const jamb = [[b - .045, Y, Z], [b, Y, Z], [a, y, z], [a - .045, y, z]];
    for (const p of twoSided(jamb)) s[0].both(...p, TRIM);
    const q = [[b, Y, Z], [b - THICK, Y, Z], [a - THICK, y, z], [a, y, z]];
    s[1].quad(...q, TRIM);
    s[2].quad(...q.map(([x, y, z]) => [-x, y, z]).reverse(), TRIM);
  });
  [open, left, right].forEach((m, k) => s[k].into(m));
};

let cabin = null;
export const DOORS = {
  outline: DOOR, window: PANE, mirror: { z: [.29, .48], y: [.86, .98], x: .79 }, min, hinge: [.86, .585], paint: MARK, thick: THICK, jamb: .07,
  // the foot of the mirror goes with the door
  also: f => f.every(v => v[8] === PLASTIC[1][0] && v[1] > .85 && v[2] > .32 && v[2] < .44 && Math.abs(v[0]) > .68),
  cabin: { floor: FLOOR, roof: 1.08, dash: .5, back: BACK, half: .7, top: .5, belt: BELT, front: 1, trim: TRIM, seat: [.37, .18, .04], wheel: [.37, .74, .36],
    cowl: x => 1.035 - .4 * (x / .75) ** 2, sill: .266, edge: .86, hinge: .625, rear: -.49, shelf: -.69, glass: [.998, .15], furnish,
      line: () => false },
  more: d => {
    panel(d, DOORS);
    edges(d);
    walls(d);
    frame(d, cabin);
    lining(d.open, cabin);
  },
};
/** body: the finished one, and the skin of its cabin */
export const doorsOf = (body, skin) => {
  cabin = skin;
  const d = openDoors(body, DOORS);
  clearPanes([d.open, d.left, d.right], (x, y, z) => y > .83 && z > -.72);
  return d;
};
