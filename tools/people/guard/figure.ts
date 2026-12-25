import { clamp, mix } from '../../../src/math';
import { EXTRA, SCREEN, SHOE, UPPER } from '../../../src/human/cast';
import { curve, ease } from '../../../src/human/curve';
import { arms, belt } from './rifle';
import { leg, shoe } from './legs';
import { Shape, bell, sst, steps, type Ring } from './shape';
/** The winter greatcoat of the honour guard with cap, belt, boots and rifle, and what people carry: an umbrella and a telephone. Built from code, because no
 *  avatar wears them; tools/people/avatars.mjs puts head and hands of an avatar in. Bones are those of the joints in body.ts: 0 hips, 1 chest, 2 head, 3 to 12
 *  arms, legs and feet, 13 umbrella. The buttons and badges are painted by `guard` in people.wgsl, at the places used here. */

/** where the joints are in this model: x, y, z each */
export const PLACES = [
  ...[0, 1.62, 0.02, 0.185, 1.43, 0, -0.185, 1.43, 0, 0.215, 1.115, -0.012, -0.215, 1.115, -0.012, 0.227, 0.862, 0.028, -0.227, 0.862, 0.028],
  ...[0.095, 0.93, 0, -0.095, 0.93, 0, 0.098, 0.5, 0.01, -0.098, 0.5, 0.01, 0.1, 0.085, -0.015, -0.1, 0.085, -0.015, 0, 1, 0.4, 0, 1.75, 0.4],
];
const HEM = 0.37,
  /** the trousers hide the rest of them */ BOOTS = 0.165,
  THICK = 0.016;
/** trunk: height, half width, half depth, how far forward */
const trunk = curve([
  [0.8, 0.166, 0.116, -0.012],
  [0.87, 0.17, 0.124, -0.014],
  [0.93, 0.166, 0.12, -0.011],
  [1.02, 0.154, 0.11, -0.002],
  [1.12, 0.154, 0.108, 0.003],
  [1.22, 0.165, 0.115, 0.005],
  [1.32, 0.177, 0.121, 0.003],
  [1.38, 0.185, 0.113, -0.002],
  [1.415, 0.172, 0.1, -0.008],
  [1.44, 0.138, 0.083, -0.013],
  [1.462, 0.106, 0.071, -0.015],
  [1.485, 0.068, 0.062, -0.013],
]);
/** How far a point beside the shoulder follows the arm. X: where the joint is, x: outwards. */
const follow = (X: number, x: number, y: number) => sst(-.075, .06, x - X + .35 * (1.38 - y));
/** Trunk and sleeve are separate pieces that run into each other. Round the armhole both are laid on one surface, a soft union of the two, with the same normals and
 *  the same bones, so that no edge shows where one dives into the other. `wide`: height to half width, half depth and centre of the trunk; `path`: x, y, z and radius along the sleeve. */
function armhole(m: Shape, sleeve: number, end: number, trunk: number, trunkEnd: number, d: number, X: number, wide: (y: number) => number[], path: number[][], U: number) {
  const Y0 = 1.2, H = .01, rows = steps(Y0, 1.5, 30).map(wide), SOFT = .06, g = [0, 0, 0];
  const body = (x: number, y: number, z: number) => { const t = clamp((y - Y0) / H, 0, 29.99), k = Math.floor(t), a = rows[k], b = rows[k + 1], u = t - k, rx = mix(a[0], b[0], u), rz = mix(a[1], b[1], u); z -= mix(a[2], b[2], u); const e = 2 / .94, q = (Math.abs(x / rx) ** e + Math.abs(z / rz) ** e) ** (1 / e) || 1e-6, l = Math.hypot(x, z) || 1e-6, slope = ((b[0] - a[0]) * Math.abs(x) + (b[1] - a[1]) * Math.abs(z)) / l / H; return l * (1 - 1 / q) / Math.sqrt(1 + slope * slope); };
  const arm = (x: number, y: number, z: number) => { let best = 9; for (let k = 0; k + 1 < path.length; k++) { const a = path[k], b = path[k + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], t = clamp(((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1); best = Math.min(best, Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t) - mix(a[3], b[3], t)); } return best; };
  const both = (x: number, y: number, z: number) => { const a = body(x, y, z), b = arm(x, y, z), h = Math.max(SOFT - Math.abs(a - b), 0) / SOFT; return Math.min(a, b) - h * h * SOFT / 4; };
  const slope = (x: number, y: number, z: number) => { const h = .002; g[0] = both(x + h, y, z) - both(x - h, y, z); g[1] = both(x, y + h, z) - both(x, y - h, z); g[2] = both(x, y, z + h) - both(x, y, z - h); const l = Math.hypot(g[0], g[1], g[2]) || 1; g[0] /= l; g[1] /= l; g[2] /= l; };
  for (const [from, to, own, other] of [[trunk, trunkEnd, body, arm], [sleeve, end, arm, body]] as const) for (let k = from; k < to; k++) {
    const o = k * 3; let x = m.p[o] * d, y = m.p[o + 1], z = m.p[o + 2]; if (x < .04 || y < 1.21 || y > 1.47) continue; const far = other(x, y, z), high = sst(1.27, 1.35, y) /* the armpit stays a fold */, near = sst(SOFT * 1.3, SOFT * .4, far) * high; const inside = own === body && body(x, y, z) < -.013 /* the front edge, folded in */; if (far > SOFT * 1.3) { if (own === body) continue; }
    else if (far > -.04 && near > 0 && !inside) { let f = both(x, y, z); const level = mix(f, -.006 * sst(-.008, -.035, far) /* deeper inside, it dives under */, near); slope(x, y, z); for (let n = 0; n < 4 && Math.abs(f - level) > 2e-4; n++) { f -= level; x -= g[0] * f; y -= g[1] * f; z -= g[2] * f; f = both(x, y, z); slope(x, y, z); } m.p[o] = x * d; m.p[o + 1] = y; m.p[o + 2] = z; m.known.push([k, g[0] * d, g[1], g[2], near]); }
    if (own === body && (!high || inside)) continue; const w = follow(X, x, y), e = k * 4, was = m.e[e] === 1 ? m.e[e + 2] / 255 : 1; if (m.e[e] > 1 && m.e[e + 1] !== U) continue; /* towards the elbow */ m.e[e] = 1; m.e[e + 1] = U; m.e[e + 2] = Math.round((own === arm ? mix(was, w, high) : w * high * sst(-.05, -.015, far)) * 255);
  }
}
/** height, how far forward, half width, half depth */
const SKULL = curve([
  [1.508, 0.047, 0.013, 0.015],
  [1.513, 0.041, 0.029, 0.037],
  [1.523, 0.032, 0.0425, 0.0545],
  [1.54, 0.0215, 0.053, 0.0705],
  [1.565, 0.0135, 0.0615, 0.081],
  [1.6, 0.008, 0.0685, 0.089],
  [1.64, 0.003, 0.0735, 0.0945],
  [1.68, -0.001, 0.075, 0.0965],
  [1.71, -0.003, 0.0675, 0.0885],
  [1.732, -0.004, 0.049, 0.066],
  [1.744, -0.004, 0.026, 0.035],
  [1.748, -0.004, 0.01, 0.013],
]);
/** The cap: a band round the head, a high crown with stiff sides that lean outwards and a flat top, and a black peak. */
function peaked(m: Shape, lod: number) {
  const seg = [48, 18, 8][lod],
    [cz, rx, rz] = SKULL(1.69);
  /** rows: height, how far outside the skull, how much it rises in front, tint; `reach`: how far out the peak is at this row */
  const rings = (rows: [number, number, number, number, number?][], slot: number) =>
    m.skin(
      rows.map(([y, out, rise, t, reach = 0]) =>
        Array.from({ length: seg }, (_, k) => {
          const s = (k / seg) * Math.PI * 2,
            S = -Math.sin(s),
            C = Math.cos(s),
            a = Math.PI - Math.abs(Math.PI - s),
            peak = reach * sst(1.3, 0.35, a);
          return {
            p: [S * (rx + out + peak * 0.35), y + rise * C - 0.012 * sst(0.7, 2, a) - peak * 0.4, cz + C * (rz + out + peak)],
            e: [2, 2, 0],
            t,
          };
        }),
      ),
      slot,
    );
  rings(
    [
      [1.676, 0.003, 0, 0.6],
      [1.677, 0.0105, 0, 1],
      [1.713, 0.0125, 0, 1],
      [1.7145, 0.011, 0, 0.7],
      [1.718, 0.0125, 0.001, 1],
      [1.745, 0.0148, 0.004, 1],
      [1.772, 0.0195, 0.008, 1],
      [1.779, 0.0205, 0.009, 1],
      [1.781, 0.018, 0.009, 1],
      [1.778, 0.005, 0.007, 0.9],
      [1.775, -0.06, 0.003, 0.9],
    ],
    EXTRA,
  );
  if (lod < 2)
    rings(
      [
        [1.6765, 0.004, 0, 0.6],
        [1.6765, 0.006, 0, 0.6, 0.05],
        [1.68, 0.006, 0, 1, 0.05],
        [1.682, 0.004, 0, 1],
      ],
      SHOE,
    );
}


export function guardsman(lod: number) {
  const m = new Shape([20, 12, 7][lod], [1, 1, 2][lod]),
    at = (k: number) => PLACES.slice(k * 3, k * 3 + 3),
    fine = lod < 2,
    best = lod === 0,
    limb = [14, 9, 5][lod],
    on = (a: number[], b: number[], t: number) => a.map((q, k) => mix(q, b[k], t));

  // ---- the coat; below the hips it follows the thighs
  const share = (y: number) => sst(0.98, 1.24, y),
    pull = (y: number) => {
      const w = 0.95 * sst(1.02, 0.76, y);
      return (q: number): [number, number] => [q > 0 ? 7 : 8, w * sst(0, 0.45, Math.abs(q))];
    };
  const cloth = (y: number, off: number, t = 1): Ring => {
    const [x, z, c] = trunk(Math.max(0.8, y)),
      f = sst(0.9, 0.5, y);
    off += 0.012 * sst(0.95, 0.84, y);
    return { c: [0, y, c], r: [x + off + f * 0.028, z + off + f * 0.045], a: 0, t, ...(y < 0.95 ? { pull: pull(y) } : { b: 1, w: share(y) }) };
  };
  const waist = (y: number) => -0.007 * bell(y - 1.08, 0.06),
    off = (y: number) => 1 - 0.75 * sst(1.4, 1.484, y),
    trunk0 = m.c.length,
    many = Math.max(2, Math.round((1.38 - HEM) / [0.04, 0.075, 0.15][lod]));
  m.loft(
    [...steps(HEM, 1.38, many), ...(fine ? [1.4, 1.42, 1.44, 1.46] : [1.43]), 1.484].map((y, k) => cloth(y, (THICK + waist(y)) * off(y), k ? 1 : 0.8)),
    UPPER,
    { square: 0.94 },
  );
  const trunk1 = m.c.length;
  if (fine)
    m.loft(
      [
        [1.45, 0.096, 0, 0.9],
        [1.462, 0.098, 0, 1],
        [1.488, 0.08, 0.1, 1],
        [1.514, 0.069, 0.15, 1],
        [1.516, 0.064, 0.15, 0.8],
        [1.47, 0.058, 0.1, 0.5],
      ].map(([y, r, w, t]) => ({ c: [0, y, -0.01], r: [r, r - 0.002], a: 1, b: 2, w, t })),
      UPPER,
      { gap: () => 0.16, caps: false },
    ); // the collar is turned down

  for (const s of [0, 1]) {
    const d = s ? -1 : 1,
      sh = at(1 + s),
      el = at(3 + s),
      ha = at(5 + s),
      an = at(11 + s),
      U = 3 + s,
      W = 5 + s,
      X = sh[0] * d,
      o = THICK * 0.55;
    // ---- sleeves run out of the trunk and over the shoulder
    const arm = (c: number[], r: number, a: number, b = a, w = 0, t = 1): Ring => ({ c, r: [r + o, r * 1.06 + o], a, b, w, t }),
      S = (x: number, y: number, r: number, w: number) => arm([d * (X + x), y, -0.002], r, 1, U, w),
      sleeve = m.c.length;
    m.tube(
      [
        ...[S(-0.09, 1.366, 0.04, 0), S(-0.05, 1.372, 0.044, 0.2), S(-0.024, 1.368, 0.047, 0.45), S(-0.004, 1.354, 0.05, 0.7), S(0.007, 1.322, 0.0515, 0.92)],
        ...[arm(on(sh, el, 0.52), 0.049, U), arm(on(sh, el, 0.75), 0.045, U), arm(on(sh, el, 0.94), 0.0425, U, W, 0.3)],
        ...[arm(on(el, ha, 0.08), 0.042, U, W, 0.72), arm(on(el, ha, 0.28), 0.0415, W), arm(on(el, ha, 0.6), 0.037, W), arm(on(el, ha, 0.86), 0.0325, W)],
        ...[arm(on(el, ha, 0.9), 0.034, W, W, 0, 0.9), arm(on(el, ha, 1), 0.033, W, W, 0, 0.9)],
      ],
      UPPER,
      [1, 0, 0],
      { seg: limb },
    );
    const round = (y: number) => {
      const q = cloth(y, THICK * off(y));
      return [q.r[0], q.r[1], q.c[2]];
    };
    const path = [
      [-0.09, 1.366, 0.04],
      [-0.05, 1.372, 0.044],
      [-0.024, 1.368, 0.047],
      [-0.004, 1.354, 0.05],
      [0.007, 1.322, 0.0515],
      [0.0165, 1.262, 0.049],
      [0.0225, 1.2, 0.046],
    ].map(([x, y, r]) => [X + x, y, -0.002, r * 1.03 + o]);
    if (fine) armhole(m, sleeve, m.c.length, trunk0, trunk1, d, X, round, path, U);
    leg(m, lod, s, at(7 + s), at(9 + s), an);
    const C = 9 + s,
      B = 11 + s;
    shoe(m, an, B, d, lod);
    m.loft(
      [0.07, 0.11, mix(0.11, BOOTS, 0.5), BOOTS - 0.006, BOOTS].map((y, n) => {
        const wide = 0.012 * sst(0.12, 0.3, y);
        return {
          c: [an[0], y, an[2] - 0.003 - 0.008 * sst(0.12, 0.3, y)],
          r: [0.043 + wide, 0.051 + (wide * 4) / 3],
          a: n ? C : B,
          b: C,
          w: n ? 0 : 0.4,
          t: n > 3 ? 0.75 : 1,
        };
      }),
      SHOE,
      { seg: limb },
    );
  }
  peaked(m, lod);
  belt(m, (y, off) => cloth(y, off + waist(y)));
  arms(m, at(13), lod);
  return m.pack();
}

/** an open umbrella, its handle at the joint for it */
export function umbrella(lod: number) {
  const m = new Shape(8, 1),
    u = PLACES.slice(39, 42),
    n = [16, 16, 8][lod],
    pole = (y: number, r: number, t = 1): Ring => ({ c: [u[0], u[1] + y, u[2]], r: [r, r], a: 13, t });
  m.loft([pole(-0.1, 0.012), pole(0.02, 0.009), pole(0.75, 0.006)], SHOE, { seg: 6 });
  const roof = [pole(0.7, 0.04, 0.5), pole(0.665, 0.27, 0.5), pole(0.61, 0.41, 0.5), pole(0.53, 0.505, 0.6), pole(0.54, 0.51)];
  roof.push(pole(0.625, 0.42), pole(0.69, 0.28), pole(0.735, 0.1), pole(0.8, 0.006));
  m.skin(
    roof.map(q =>
      Array.from({ length: n }, (_, k) => {
        const a = (k / n) * Math.PI * 2,
          tip = k % 2 && n > 8,
          r = q.r[0] * (tip ? 0.965 : 1),
          low = tip ? 0.02 * (q.r[0] / 0.5) ** 2 : 0;
        return { p: [q.c[0] + Math.cos(a) * r, q.c[1] + low, q.c[2] + Math.sin(a) * r], e: [13, 13, 0], t: q.t! };
      }),
    ),
    EXTRA,
  );
  return m.pack();
}
/** a telephone round 0, its screen towards +y, its top towards +x */
export function telephone() {
  const m = new Shape(12, 1),
    ring = (y: number, t: number): Ring => ({ c: [0, y, 0], r: [0.072 * t, 0.036 * t], a: 14 });
  m.loft([ring(-0.004, 0.96), ring(-0.003, 1), ring(0.003, 1), ring(0.004, 0.96)], SHOE, { seg: 12, square: 0.35 });
  m.loft([ring(0.0042, 0.91), ring(0.0046, 0.91)], SCREEN, { seg: 12, square: 0.3 });
  return m.pack();
}
