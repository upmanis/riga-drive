// The sides of the Kairos V12: wheel arches, the hourglass pressed into the flank, windows, doors, handles, sills, mirrors and the ear that feeds the engine.
import { MAT, cross, mix, norm, smooth, sub } from './kit.mjs';
import { parts } from './doors.mjs';
import { AX, BLACK, CHROME, DARK, LOOP, PAINT, PLASTIC, SATIN, area, beside, flank, flow, grow, pane, rect, sill, soft, xz, zy } from './kairos-lines.mjs';

// ---- outlines on the side, [z, y] ----
/** the side window: its lower edge goes up in one step behind the driver */
export const PANE = [[.5, .851], [.44, .888], [.135, 1.026], [.07, 1.043], [-.05, 1.049], [-.33, 1.045], [-.455, 1.03], [-.485, 1.0], [-.478, .945], [-.462,
  .935],
  [-.33, .932], [-.3, .925], [-.262, .87], [-.232, .861], [0, .858], [.3, .851]];
const VISOR = [[.75, .7], [.56, .834], [0, .839], [-.24, .841], [-.275, .853], [-.315, .912], [-.335, .917], [-.49, .919], [-.505, .935], [-.51, 1.01],
  [-.475, 1.07], [.3, 1.2]];
export const DOOR = [[.62, .79], [.628, .7], [.6265, .625], [.622, .4], [.605, .285], [.57, .262], [-.3, .262], [-.38, .29], [-.435, .38], [-.47, .52],
  [-.4766, .5855], [-.488, .7],
  [-.496, .86],
  [-.5, 1.01], [-.47, 1.047], [-.33, 1.0575], [-.05, 1.0615], [.09, 1.054], [.16, 1.032], [.45, .902], [.545, .846], [.6, .816]];
/** wheel arches: [z, y, radius] */
export const ARCHES = [[AX, .318, .35], [-AX, .336, .371]];
/** the edge of an arch, r away from its middle: from the sill in front of the wheel over it to the sill behind */
const arch = ([z, y, r], more = 0, n = 30) => {
  const R = r + more, leg = g => { const Z = z + g * R * 1.02; return [0, .5].map(t => [mix(Z, z + g * R, t), mix(sill(Z), y, t)]); };
  return [...leg(1), ...Array.from({ length: n + 1 }, (_, k) => [z + Math.cos(k / n * Math.PI) * R, y + Math.sin(k / n * Math.PI) * R]), ...leg(-1).reverse()];
};
/** The hourglass: one soft hollow along the whole flank, high at both wheels and narrow low in the door, with a pressed edge above and below. It is
 *  deepest a little above its middle, shallow in the waist, and runs out before the wheel arches. */
const HIGH = flow([[-1, .735], [-.8, .7], [-.45, .575], [-.03, .468], [.4, .553], [.75, .656], [1, .69]]);
const LOW = flow([[-1, .235], [-.8, .24], [-.45, .305], [-.03, .388], [.4, .315], [.75, .25], [1, .245]]);
const DEEP = flow([[-1, 0], [-.93, .0008], [-.8, .012], [-.6, .034], [-.42, .037], [-.03, .014], [.36, .034], [.55, .033], [.78, .012], [.92, .0008], [1, 0]]);
const ENDS = [y => Math.max(-.93, -1.3 + Math.sqrt(Math.max(.05, .45 ** 2 - (y - .336) ** 2))), y => Math.min(.95, 1.3 - Math.sqrt(Math.max(.05,
  .43 ** 2 - (y - .318) ** 2)))];
/** u from the rear (0) to the front (1), v from the lower to the upper edge: [z, y, how deep] */
const hollow = (u, v) => {
  const [a, b] = [-.9, .9].map((z, i) => ENDS[i](mix(LOW(z), HIGH(z), v))), z = mix(a, b, u), y = mix(LOW(z), HIGH(z), v), t = v ** 1.25;
  return [z, y, Math.max(0, DEEP(mix(-1, 1, u))) * Math.sin(Math.PI * t) ** .85];
};

export function cuts({ k, c, V }) {
  // ---- windows ----
  const rim = c.f.filter(f => !f.pane); // the round edge of the roof keeps its colour
  c.f = c.f.filter(f => f.pane);
  c.fill(zy, VISOR, BLACK, beside).fill(zy, PANE, MAT.glass, beside);
  const wide = LOOP.filter(t => t > 2.06), up = t => pane(t, .925), low = t => pane(t, t > 2.9 ? .1 : .075);
  c.fill(xz, [...wide.map(low), ...[...wide].reverse().map(up)].map(p => [p[0], p[2]]), MAT.glass, n => n[2] > .2 && n[1] > .3);
  c.f.push(...rim);
  // ---- the hourglass ----
  const U = Array.from({ length: 23 }, (_, i) => i / 22), W = [0, .06, .18, .34, .5, .66, .82, .94, 1];
  const at = (u, v) => { const [z, y, d] = hollow(u, v); return [flank(z, y)[0] - d, y, z]; };
  const grid = W.map(v => U.map(u => {
    const e = 2e-3, a = sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e))), b = sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v)), [z,
      y] = hollow(u, v);
    const rim = u === 0 || u === 1 || v === 0 || v === 1, p = rim ? V.side.find([z, y]) : at(u, v);
    return [...p.slice(0, 3), ...(u === 0 || u === 1 ? p.slice(3) : norm(cross(a, b)))];
  }));
  const last = W.length - 1, edge = [...grid[0], ...grid.slice(1, last).map(r => r.at(-1)), ...[...grid[last]].reverse(), ...grid.slice(1,
    last).map(r => r[0]).reverse()];
  k.fill(zy, edge.map(zy), null, beside);
  k.shell(grid, PAINT);
  // ---- arches: the wing rises a little towards its edge, and turns in there ----
  for (const A of ARCHES) {
    const outer = arch(A, .034), skin = q => flank(q[0], Math.max(q[1], .2));
    k.fill(zy, [...outer, [outer.at(-1)[0], .05], [outer[0][0], .05]], null, beside);
    const S = [[.034, 0, 0], [.022, .0012, .16], [.011, .0032, .14], [.004, .0042, -.1], [.001, .003, -.7], [0, .0008, -1.5]];
    const rows = S.map(([w, d, t]) => arch(A, w).map((q, i) => {
      const p = V.side.find([outer[i][0], Math.max(outer[i][1], sill(outer[i][0]) + .002)]), a = skin(q), n = norm([q[0] - A[0], Math.max(0, q[1] - A[1]), 0]);
      const f = norm([a[3], a[4] + n[1] * t, a[5] + n[0] * t]);
      return d ? [a[0] + d, q[1], q[0], ...f] : [p[0], q[1], q[0], ...p.slice(3)];
    }).reverse());
    k.shell(rows.reverse(), PAINT);
  }
  // ---- shut lines of the door, and the flap over the tank ----
  k.crease(zy, DOOR.slice(0, 13), beside, .0065);
}

export function flanks({ m, s, c, V, both, pit, slab, loft }) {
  // ---- wheel arches: dark liner behind the edge ----
  for (const A of ARCHES) {
    const l = arch(A), X = l.map(q => flank(q[0], Math.max(q[1], .2))[0] + .0008), v = (i, x, d = 0) => {
      const n = norm([l[i][0] - A[0], Math.max(0, l[i][1] - A[1]), 0]);
      return [x, l[i][1] + n[1] * d, l[i][0] + n[0] * d];
    };
    for (let i = 0; i + 1 < l.length; i++) {
      const n = i + 1;
      s.both(v(i, X[i]), v(i, X[i] - .007), v(n, X[n] - .007), v(n, X[n]), PAINT);
      s.both(v(i, X[i] - .007), v(i, X[i] - .02, .014), v(n, X[n] - .02, .014), v(n, X[n] - .007), DARK);
      s.both(v(i, X[i] - .02, .014), v(i, .55, .014), v(n, .55, .014), v(n, X[n] - .02, .014), DARK);
      both([.55, A[1] - .1, A[0]], v(n, .55, .014), v(i, .55, .014), DARK);
    }
  }
  // behind the seam round each arch, so that no light comes through it
  for (const A of ARCHES) {
    const [a, b] = [.046, .024].map(w => arch(A, w).map(q => [flank(q[0], Math.max(q[1], .2))[0] - .004, q[1], q[0]]));
    for (let i = 0; i + 1 < a.length; i++) s.both(a[i], b[i], b[i + 1], a[i + 1], PAINT);
  }
  for (const z of [-.93, .95]) { // and behind the ends of the hourglass
    const at = (y, d) => [flank(z + d, y)[0] - .004, y, z + d];
    for (const [y, Y] of [[.22, .4], [.4, .6], [.6, .74]]) s.both(at(y, .02), at(y, -.02), at(Y, -.02), at(Y, .02), PAINT);
  }
  // ---- sill: a black skirt under the door ----
  const Z = [-.92, -.7, -.35, 0, .35, .7, .94], skirt = [[.206, .006], [.2, -.004], [.165, -.002], [.142, .012], [.132, .05]];
  for (let i = 0; i + 1 < Z.length; i++) for (let j = 0; j + 1 < skirt.length; j++) {
    const at = (z, [y, d]) => [flank(z, .206)[0] - d, y, z];
    s.both(at(Z[i + 1], skirt[j]), at(Z[i + 1], skirt[j + 1]), at(Z[i], skirt[j + 1]), at(Z[i], skirt[j]), PLASTIC);
  }
  for (const z of [Z[0], Z.at(-1)]) for (let j = 1; j + 1 < skirt.length; j++) { // its ends, in the wheel arches
    const at = ([y, d]) => [flank(z, .206)[0] - d, y, z];
    both(at(skirt[0]), at(skirt[j]), at(skirt[j + 1]), PLASTIC, z > 0);
  }
  // ---- handle: a slot with a flat lever ----
  pit(V.side, soft(rect(-.43, .765, -.275, .803), .012), [[.003, .004, PAINT], [.006, .022, BLACK]], DARK, .1);
  slab(V.side, soft(rect(-.421, .784, -.284, .799), .006), .003, SATIN, .014, .1, .002);
  // ---- lamp on the front wing ----
  pit(V.side, soft([[1.815, .468], [1.8, .446], [1.875, .444], [1.885, .466]], .004), [[.0015, .003, BLACK]], [MAT.amber[0], [.3, .085, .008],
    MAT.amber[2]], .1);

  // ---- the ear: stands beside the engine, open in front ----
  const line = (...p) => flow(p), E = {
    outX: line([-1.62, .85], [-1.3, .842], [-1, .836], [-.75, .832], [-.545, .826]), outY: line([-1.62, .84], [-1.3, .893], [-1, .951], [-.75, .99], [-.545,
      1.005]),
    inX: line([-1.62, .6], [-1.3, .59], [-1, .592], [-.75, .615], [-.545, .655]), inY: line([-1.62, .85], [-1.3, .912], [-1, .982], [-.75, 1.027], [-.545,
      1.044]),
    lowX: line([-1.62, .9], [-1.3, .895], [-1, .89], [-.75, .886], [-.545, .88]),
  };
  const section = (z, d = 0) => {
    const q = [[E.lowX(z), .83], [E.inX(z) - .03, .83], [E.inX(z), E.inY(z)], [E.outX(z), E.outY(z)]];
    const l = d ? grow(q, -d) : area(q) > 0 ? q : [...q].reverse();
    return soft(l, .034 - d * .8, [0, .22, .5, .78, 1], true).reverse();
  };
  const rake = (y, z) => .3 * (y - .86) * smooth(-1.1, -.545, z), put = (z, d, back = 0) => section(z, d).map(([x, y]) => [x, y, z - back - rake(y, z)]);
  const along = [-.549, -.61, -.7, -.82, -.95, -1.08, -1.2, -1.33, -1.46, -1.6];
  loft([put(-.545, .005), ...along.map((z, i) => put(z, i ? 0 : .0015))], PAINT, { ends: 0 });
  loft([put(-.545, .0145, .002), put(-.545, .012), put(-.545, .005)], PAINT, { ends: 0 });
  loft([put(-.6, .022, .1), put(-.545, .0145, .002)], BLACK, { ends: 1 });

  // ---- mirrors: a wedge on a short foot, part of the door ----
  const H = [ // from the foot outwards: x, middle y, half height, front end, rear end
    [.8, .905, .022, .405, .33], [.822, .912, .04, .445, .314], [.86, .917, .047, .452, .312], [.93, .921, .046, .436, .312], [.978, .923, .041, .412, .312],
    [.993, .924, .031, .385, .318],
  ];
  const ring = ([x, y, h, a, b]) => soft([[a, y - h * .35], [a - .012, y + h * .62], [b, y + h], [b, y - h], [a - .03, y - h * .9]], .012, [0, .5, 1], true)
    .map(([z, Y]) => [x, Y, z]).reverse();
  loft(H.map(ring), PAINT, { ends: 3 });
  const face = soft([[.835, .882], [.968, .89], [.976, .905], [.974, .947], [.962, .955], [.835, .952]], .01);
  for (const t of parts(face)) both(...t.map(([x, y]) => [x, y, .309]), CHROME, true);
  const foot = [[.7, .868, .43, .33, .012], [.76, .882, .42, .335, .011], [.81, .9, .405, .34, .011]];
  loft(foot.map(([x, y, a, b, h]) => soft([[a, y - h], [a, y + h], [b, y + h], [b, y - h]], .008).map(([z, Y]) => [x, Y, z]).reverse()), PLASTIC, { ends: 0 });
}
