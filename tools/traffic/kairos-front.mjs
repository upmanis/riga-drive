// The nose of the Kairos V12: slim lamps with two square projectors behind a clear cover, two small intakes, the black chin blade, bonnet, wipers, emblem.
import { MAT, box, cross, mix, norm, plate, sub } from './kit.mjs';
import { flat } from './badges.mjs';
import { parts } from './doors.mjs';
import { BLACK, DARK, GLOSS, PAINT, PLASTIC, SILVER, SPEC, STEEL, above, footprint, outline, oval, pane, rect, rod, soft, top, xz } from './kairos-lines.mjs';

const LAMP = soft([[.372, .478], [.36, .462], [.418, .388], [.78, .4], [.826, .462], [.818, .476]], .012);
/** a slim clear cover: only this share of it is drawn */
const COVER = [MAT.glass[0], [.2, .21, .22], [.12, 0]];
const INTAKE = soft([[.372, .322], [.71, .326], [.672, .238], [.418, .234]], .014);

export function cuts({ k }) {
  // shut line of the bonnet, beside the spine from the nose to the windscreen
  k.crease(xz, [[0, 2.13], [.1, 2.128], [.4, 2.1], [.56, 2.065], [.605, 2.02], [.632, 1.8], [.655, 1.3], [.66, .98], [.64, .85], [.61, .796]], above, .0065);
  // the black hollow in front of the windscreen
  const foot = footprint().filter(p => p[1] > .72), end = Math.max(...foot.map(p => p[0]));
  k.fill(xz, [...foot, ...[...foot].reverse().map(([x, z]) => [x * (1 + .01 * (1 - x / end)), z + .036 * (1 - (x / end) ** 5) + 1e-5])], BLACK, above);
}

/** the emblem: an hourglass in a circle; at(u, v, h) is a place on it */
export const emblem = (m, at, r) => {
  const put = (l, h, [mat, col, e]) => {
    for (const t of parts(l)) {
      const q = t.map(([u, v]) => at(u * r, v * r, h)), n = norm(cross(sub(q[1], q[0]), sub(q[2], q[0])));
      m.tri(...q.map(p => m.vert(p, n, [p[2], p[1]], col, mat, e)));
    }
  };
  const ring = (a, b, h, [mat, col, e]) => {
    for (let i = 0; i < 24; i++) {
      const p = (i, w, y) => at(Math.cos(i / 12 * Math.PI) * w * r, Math.sin(i / 12 * Math.PI) * w * r, y);
      for (const [x, X, y, Y] of [[a, a - .05, 0, h], [a - .05, b, h, h], [b, b - .02, h, .001]]) m.quad(p(i, x, y), p(i + 1, x, y), p(i + 1, X, Y), p(i, X,
        Y), null, col, mat, e);
    }
  };
  put(oval(0, 0, .97, .97, 24), .001, GLOSS);
  ring(1, .84, .0028, SILVER);
  for (const g of [1, -1]) {
    put([[-.42, g * .56], [.42, g * .56], [.42, g * .46], [-.42, g * .46]], .0026, SILVER);
    put([[-.34, g * .4], [.34, g * .4], [.05, 0], [-.05, 0]], .0026, SILVER);
  }
};

export function nose({ m, s, V, both, pit, slab, turned, loft }, clear) {
  const w = V.front;
  // ---- lamps ----
  pit(w, LAMP, [[.002, .0025, GLOSS], [.007, .006, GLOSS], [.0095, .055, GLOSS]], GLOSS, .05);
  for (const x of [.482, .598]) {
    const sq = d => soft(rect(x - .046 + d, .398 + d, x + .046 - d, .468 - d), .008);
    slab(w, sq(0), .03, STEEL, .056, .2, .002);
    slab(w, sq(.006), .0285, GLOSS, .031, .2);
    slab(w, soft(rect(x - .032, .41, x + .032, .456), .014), .024, MAT.head, .03, .2, .003);
    slab(w, rect(x - .0012, .41, x + .0012, .456), .0225, GLOSS, .03, .2);
  }
  const amber = soft([[.664, .4], [.755, .404], [.792, .456], [.664, .464]], .006);
  slab(w, amber, .024, MAT.amber, .056, .05, .002);
  for (let i = 0; i < 4; i++) slab(w, rect(.68 + i * .02, .408, .6815 + i * .02, .452), .0225, [MAT.amber[0], [.3, .08, .006], MAT.amber[2]], .026, .1);
  if (clear) slab(w, soft([[.376, .4745], [.366, .461], [.421, .392], [.777, .4035], [.8215, .461], [.8145, .4725]], .01), .002, COVER, .0025, .05);
  // ---- intakes ----
  pit(w, INTAKE, [[.003, .003, PAINT], [.009, .016, BLACK], [.02, .11, DARK]], DARK, .06);
  for (const y of [.262, .28, .298]) slab(w, rect(.41, y - .002, .672 + (y - .24) * .3, y + .002), .034, PLASTIC, .075, .06);
  for (let i = 0; i < 7; i++) slab(w, rect(.44 + i * .036, .24, .443 + i * .036, .318), .045, PLASTIC, .06, .1);
  // ---- chin blade: juts out under the nose and runs back to the wheels ----
  const T = [2.945, 3.02, 3.13, 3.25, 3.35, 3.45, 3.55, 3.65, 3.78, 3.9, 4, 4.2, 4.4, 4.6, 4.8, 5], out = t => outline(t);
  const cut = [[.03, .18], [.02, .17], [-.008, .15], [-.012, .144], [-.008, .138], [.09, .134]];
  const at = (t, [d, y]) => { const [x, z, a, b] = out(t), D = d + .012; return [Math.max(0, x - a * D), y, z - b * D]; };
  for (let i = 0; i + 1 < T.length; i++) for (let j = 0; j + 1 < cut.length; j++) {
    s.both(at(T[i + 1], cut[j]), at(T[i + 1], cut[j + 1]), at(T[i], cut[j + 1]), at(T[i], cut[j]), PLASTIC);
  }
  for (let j = 1; j + 1 < cut.length; j++) both(at(T[0], cut[0]), at(T[0], cut[j]), at(T[0], cut[j + 1]), PLASTIC);
  // ---- wipers ----
  for (const [a, b] of [[.43, -.13], [-.1, -.62]]) {
    const on = (x, u, h) => { // u: from the foot of the windscreen up
      let [lo, hi] = [2, 3];
      for (let i = 0; i < 24; i++) { const t = (lo + hi) / 2; pane(t, u)[0] > Math.abs(x) ? lo = t : hi = t; }
      const p = pane((lo + hi) / 2, u);
      return [x, p[1] + h, p[2] + h * .35];
    };
    const P = i => on(mix(a, b, i / 5), mix(.045, .085, i / 5), .011);
    const way = [0, 1, 2, 3, 4, 5].map(P);
    rod(m, way, .0045, PLASTIC, 5);
    rod(m, way.map(([x, y, z]) => [x, y - .006, z]), .003, DARK, 4);
    const hub = on(a, .0, .0), z = hub[2] + .022, y = top(Math.abs(a), z);
    m.lathe([a, y - .006, z], [[.011, 0], [.011, .019], [.009, .022], [0, .023]], 10, PLASTIC[1], PLASTIC[0], PLASTIC[2]);
    rod(m, [[a, y + .012, z], P(2).map((v, k) => v + (k === 1 ? .007 : 0))], .0055, PLASTIC, 5);
  }
}
/** plate and emblem, which have no mirror image */
export function badges({ m, V }) {
  const zf = V.front.find([.2, .31])[2] + .012;
  box(m, [-.27, .243, zf - .03], [.54, .124, .028], BLACK);
  plate(m, SPEC.id, [0, .305, zf + .001], 1);
  const z = 2.075, sl = (top(0, z - .03) - top(0, z + .03)) / .06;
  emblem(m, flat([0, top(0, z) + .0008, z], [0, 1, sl], [0, sl, -1]), .031);
}
