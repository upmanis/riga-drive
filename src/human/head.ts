import { clamp, mix } from '../math';
import type { Look } from '../body';
import { EXTRA, HAIR, SHOE, SKIN, Shape, bell, curve, sst, steps, type Ring } from './shape';
/** Heads: skull, face, ears, hair and hats. The face is modelled here; eyes, brows, lips, stubble and the edge of the hair are painted on it in people.wgsl,
 *  at fixed places: eyes 1.6325 m up and .0315 to each side, mouth at 1.5525. The crown is at 1.748, the chin at 1.508. */

/** What makes one face differ from another; 0 = average, about -1 to 1. */
export interface Face {
  /** width of the jaw */ jaw?: number;
  /** how far the nose stands out */ nose?: number;
  /** and how wide it is */ wide?: number;
  lips?: number;
  cheeks?: number;
  brow?: number;
  chin?: number;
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
const TOP = 1.748;
/** hair begins above this height, by angle from the front */
const LINE = {
  short: curve([
    [0, 1.7],
    [0.42, 1.703],
    [0.72, 1.694],
    [0.92, 1.668],
    [1.08, 1.635],
    [1.3, 1.6],
    [1.5, 1.615],
    [1.62, 1.64],
    [1.85, 1.635],
    [2.1, 1.575],
    [3.15, 1.545],
  ]),
  full: curve([
    [0, 1.702],
    [0.5, 1.698],
    [0.85, 1.67],
    [1.08, 1.6],
    [1.25, 1.53],
    [1.4, 1.49],
    [3.15, 1.48],
  ]),
  up: curve([
    [0, 1.702],
    [0.5, 1.699],
    [0.85, 1.678],
    [1.1, 1.64],
    [1.3, 1.612],
    [1.5, 1.632],
    [1.85, 1.63],
    [2.2, 1.57],
    [3.15, 1.55],
  ]),
};

/** The face: how far it stands out from the plain skull at x, y. */
function relief(x: number, y: number, woman: boolean, beard: boolean, F: Face) {
  const ax = Math.abs(x),
    at = (cx: number, sx: number, cy: number, sy: number) => bell(ax - cx, sx) * bell(y - cy, sy),
    { nose = 0, wide = 0, lips = 0, cheeks = 0, brow = 0, chin = 0 } = F;
  // nose: a straight bridge that widens a little, a round tip, two wings, and a short underside that runs into the lip
  const down = clamp((1.64 - y) / 0.045, 0, 1),
    W = (1 + 0.18 * wide) * (woman ? 0.9 : 1),
    out = (woman ? 0.0195 : 0.022) * (1 + 0.16 * nose);
  const bridge = (0.0055 + (out - 0.0055) * down ** 1.25) * sst(1.672, 1.64, y) * sst(1.5815, 1.596, y);
  let d = bridge * Math.exp(-((ax / ((0.0086 + 0.0046 * down) * W)) ** 2));
  d += 0.0022 * at(0, 0.008 * W, 1.5965, 0.007) + 0.0062 * at(0.0128 * W, 0.0056, 1.5935, 0.0068) - 0.0018 * at(0.0185 * W, 0.003, 1.5935, 0.007);
  // eyes: sockets under the brow, deepest beside the nose; the ball, and the fold over the lid
  d +=
    (woman ? 0.0014 : 0.0042) * (1 + 0.4 * brow) * at(0.029, 0.021, 1.6545, 0.0075) -
    0.0072 * at(0.0315, 0.0155, 1.6365, 0.0105) -
    0.0042 * at(0.0165, 0.006, 1.636, 0.009);
  d += 0.0052 * at(0.0315, 0.0105, 1.6325, 0.0072) - 0.0012 * at(0.0315, 0.013, 1.6418, 0.0016) - 0.0011 * at(0.03, 0.012, 1.6205, 0.003);
  // cheeks: the bone, the hollow under it, the fold from the nose to the mouth
  d +=
    0.0042 * (1 + 0.5 * cheeks) * at(0.047, 0.016, 1.612, 0.011) -
    (woman ? 0.0008 : 0.0026) * (1 - cheeks) * at(0.047, 0.014, 1.576, 0.014) +
    0.0018 * at(0.031, 0.012, 1.6, 0.011);
  d -= 0.0014 * Math.exp(-(((ax - 0.0195 - (1.592 - y) * 0.32) / 0.0028) ** 2)) * sst(1.548, 1.56, y) * sst(1.598, 1.588, y);
  // mouth: teeth behind the lips, both lips, the line between them, its corners, the groove above
  const L = 1 + 0.4 * lips + (woman ? 0.25 : 0);
  d +=
    0.004 * at(0, 0.024, 1.558, 0.02) +
    0.0032 * L * at(0, 0.0165, 1.5578, 0.0038) +
    0.0044 * L * at(0, 0.0145, 1.5468, 0.0044) -
    0.003 * at(0, 0.021, 1.5526, 0.0018);
  d -= 0.0022 * at(0.0255, 0.0042, 1.552, 0.0045) + 0.0014 * at(0, 0.0032, 1.569, 0.006) + 0.003 * at(0, 0.019, 1.5365, 0.0045);
  d += (woman ? 0.0035 : 0.0058) * (1 + 0.4 * chin) * at(0, 0.0175, 1.522, 0.0095) - 0.0025 * at(0.064, 0.014, 1.656, 0.014);
  return d + (beard ? 0.008 * sst(1.578, 1.54, y) * (1 - bell(ax, 0.021) * bell(y - 1.552, 0.0095)) + 0.003 * at(0, 0.024, 1.568, 0.004) : 0);
}

type By = (a: number, y: number, x: number, row: number) => number;
/** A shell round the head: `out` gives its distance from the skull by angle from the front and height. Used for the head itself, hair and hats. */
function shell(
  m: Shape,
  ys: number[],
  seg: number,
  slot: number,
  K: Look,
  out: By,
  more: { y?: number; tint?: By; /** lowers a point */ sink?: By; /** what the shader is told, uv.x */ mark?: By; caps?: boolean } = {},
) {
  const { y: kind = 0, tint = () => 1, sink = () => 0, mark } = more,
    first = m.c.length,
    woman = !!K.woman,
    jaw = K.face?.jaw ?? 0,
    dense = slot === SKIN ? 0.62 : 0.3,
    told: number[] = [];
  const point = (y0: number, k: number) => {
    const t = (k / seg) * Math.PI * 2,
      s = t - dense * Math.sin(t) /* more points in the face */,
      S = -Math.sin(s),
      C = Math.cos(s),
      a = Math.PI - Math.abs(Math.PI - s);
    const y = y0 - sink(a, y0, 0, y0),
      [cz, rx, rz] = SKULL(y),
      low = sst(1.6, 1.545, y),
      w = (woman ? mix(0.96, 0.9, low) : 1) * (1 + 0.07 * jaw * low),
      x = S * rx * w;
    const d = out(a, y, x, y0),
      lift = sst(1.7, TOP, y);
    if (mark) told.push(mark(a, y, x, y0));
    return { p: [x + S * d * (1 - lift * 0.4), y + d * lift, cz + C * (rz * (woman ? 0.97 : 1) + d)], e: [2, 2, 0], t: tint(a, y, x, y0) };
  };
  m.skin(
    ys.map(y => Array.from({ length: seg }, (_, k) => point(y, k))),
    slot,
    0,
    kind,
    more.caps,
  );
  told.forEach((q, k) => {
    m.u[(first + k) * 2] = q;
  });
}

/** A peaked cap: a band round the head, a wide crown that rises in front, and a black peak. Its badge is painted, see `police` in people.wgsl.
 *  That of the honour guard is higher, with stiff sides that lean outwards and a flat top, see `guard` there. */
function peaked(m: Shape, K: Look, lod: number) {
  const seg = [48, 18, 8][lod],
    [cz, rx, rz] = SKULL(1.69),
    narrow = K.woman ? 0.95 : 1;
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
            p: [S * (rx * narrow + out + peak * 0.35), y + rise * C - 0.012 * sst(0.7, 2, a) - peak * 0.4, cz + C * (rz + out + peak)],
            e: [2, 2, 0],
            t,
          };
        }),
      ),
      slot,
    );
  if (K.peak === 'tall')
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
  else rings(
    [
      [1.676, 0.003, 0, 0.6],
      [1.677, 0.0105, 0, 0.8],
      [1.709, 0.012, 0, 0.8],
      [1.711, 0.0105, 0, 0.6],
      [1.716, 0.015, 0.002, 1],
      [1.737, 0.031, 0.007, 1],
      [1.746, 0.036, 0.009, 1],
      [1.752, 0.034, 0.01, 1],
      [1.763, 0.01, 0.01, 1],
      [1.767, -0.03, 0.007, 1],
      [1.768, -0.06, 0.003, 1],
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

/** Neck, head, hair and hat. */
export function head(m: Shape, K: Look, lod: number) {
  const woman = !!K.woman,
    strong = !!K.strong,
    fine = lod < 2,
    best = lod === 0,
    F = K.face ?? {},
    kind = woman ? 1 : K.beard ? 2 : 0,
    limb = [14, 9, 5][lod];
  const mane = K.hair === 'long' || K.hair === 'bob',
    crop = K.hair === 'crop',
    edge = LINE[mane ? 'full' : woman ? 'up' : 'short'],
    from = (a: number) => edge(a)[0];

  // ---- the neck leans forward from the shoulders to the skull; behind it the muscles of the back run up
  const nx = woman ? 0.0465 : strong ? 0.0605 : 0.0555,
    nz = woman ? 0.0485 : strong ? 0.0625 : 0.0575;
  const neck: [number, number, number, number, number][] = [
    [1.4, 0.03, 0.006, -0.02, 0],
    [1.44, 0.016, 0.004, -0.017, 0],
    [1.462, 0.007, 0.002, -0.014, 0.2],
    [1.49, 0, 0, -0.008, 0.55],
    [1.525, -0.001, 0.001, -0.004, 0.85],
    [1.565, 0, 0.004, -0.002, 1],
  ];
  m.loft(
    neck.map(([y, a, b, c, w]): Ring => ({ c: [0, y, c], r: [nx + a, nz + b], a: 1, b: 2, w, t: y > 1.55 ? 0.8 : 1 })),
    SKIN,
    { y: kind, caps: false },
  );

  const rows = best
    ? [1.508, 1.511, 1.516, ...steps(1.521, 1.668, 42), 1.677, 1.688, 1.7, 1.712, 1.724, 1.734, 1.742, TOP]
    : fine
      ? [1.508, 1.514, 1.53, 1.5525, 1.575, 1.594, 1.612, 1.633, 1.655, 1.68, 1.705, 1.732, TOP]
      : [1.508, 1.522, 1.56, 1.6, 1.65, 1.7, TOP];
  const face: By = (a, y, x) => (fine && a < 1.4 ? relief(x, y, woman, !!K.beard, F) * sst(1.4, 0.9, a) : 0);
  // told to the shader: how far inside the hair, because its edge is painted
  shell(m, rows, [64, 22, 8][lod], SKIN, K, face, { y: kind, mark: (a, y) => 1 + clamp(y - from(a), -0.1, 0.1) });

  // ---- ears: a leaf that stands off the head, with a rolled rim and a dark hollow
  if (fine && !(mane && !K.hat))
    for (const d of [-1, 1]) {
      const x = d * (woman ? 0.0675 : 0.0705),
        leaf: [number, number, number, number][] = [
          [1.584, 0.004, 0.005, 0.001],
          [1.591, 0.006, 0.0095, 0.003],
          [1.604, 0.0065, 0.0125, 0.007],
          [1.622, 0.0065, 0.0165, 0.011],
          [1.636, 0.006, 0.0165, 0.013],
          [1.645, 0.004, 0.0105, 0.0125],
        ];
      m.tube(
        leaf.map(([y, w, r, q]) => ({ c: [x + d * q * 0.62, y, -0.004 - (y - 1.61) * 0.24], r: [w * 0.5, r], a: 2 })),
        SKIN,
        [1, 0, 0],
        { seg: best ? 10 : 6, y: kind },
      );
      if (!best) continue;
      const rim: [number, number, number][] = [
        [1.616, 0.0125, 0.0075],
        [1.63, 0.0135, 0.0095],
        [1.642, 0.0085, 0.0115],
        [1.6475, -0.004, 0.0125],
        [1.644, -0.0165, 0.013],
        [1.632, -0.0235, 0.0125],
        [1.616, -0.02, 0.01],
        [1.602, -0.012, 0.006],
        [1.592, -0.003, 0.0035],
      ];
      m.tube(
        rim.map(([y, z, q], n) => ({ c: [x + d * (q + 0.0005), y, z], r: [0.0026, 0.0024].map(r => (n % 8 ? r : r * 0.6)), a: 2 })),
        SKIN,
        [1, 0, 0],
        { seg: 6, y: kind },
      );
      m.ball([x + d * 0.0088, 1.6135, 0.001], [0.0022, 0.0105, 0.0068], 2, SKIN, 0.5, 7, kind);
    }

  // ---- hair: a shell that comes out of the skin a little inside the painted edge
  const hs = [48, 18, 8][lod],
    lift = K.hair === 'swept' ? 0.013 : mane ? 0.007 : K.hair === 'short' ? 0.003 : 0,
    grow = K.hat ? 0.003 : mane ? 0.0095 : crop ? 0.0026 : K.hair === 'short' ? 0.0062 : 0.0075;
  /** short sides: the sides and the back are only painted at first */ const low = (a: number) => {
    const e = from(a) + 0.003;
    return woman || !fine ? e : mix(e, crop ? 1.688 : Math.max(e, 1.638 - 0.05 * sst(1.7, 2.4, a)), sst(0.55, 1.05, a));
  };
  const lock = (a: number, y: number) =>
    best ? 0.0011 * Math.sin(a * 21 + y * 60) + 0.0009 * Math.sin(a * 37 - y * 85) + 0.0007 * Math.sin(a * 9 + y * 140) : 0;
  const hair: By = (a, y, x, row) => {
    if (row === 0) return -0.0002;
    const top = sst(1.66, 1.735, y),
      crest = K.hair === 'swept' ? 0.55 + 0.45 * Math.cos(a) : 1,
      part = woman && !K.hat ? 0.0045 * bell(x - 0.012, 0.0045) * sst(1.712, 1.73, y) : 0;
    return (
      grow * sst(0, crop ? 0.4 : mix(0.55, 0.22, sst(0.5, 1.1, a)), row) +
      (lift * top * crest + lock(a, y) * (crop ? 0.35 : 1)) * sst(0, mix(0.5, 0.25, sst(0.5, 1.1, a)), row) -
      part
    );
  };
  const along = best
    ? [0, 0.02, 0.04, 0.07, 0.11, ...steps(0.16, 0.88, 11), 0.94, 0.975, 1]
    : fine
      ? [0, 0.02, 0.08, 0.22, 0.4, 0.6, 0.8, 0.93, 1]
      : [0, 0.08, 0.4, 0.75, 1];
  shell(m, along, hs, HAIR, K, hair, { caps: false, sink: (a, row) => row - mix(low(a), TOP, row) });
  if (mane) {
    const H = (y: number, z: number, x: number, r: number, w: number, t = 1): Ring => ({ c: [0, y, z], r: [x, r], a: 2, b: 1, w, t }),
      first = m.c.length;
    m.loft(
      K.hair === 'long'
        ? [
            H(1.27, -0.142, 0.04, 0.012, 1, 0.85),
            H(1.31, -0.136, 0.066, 0.024, 1),
            H(1.37, -0.112, 0.081, 0.038, 0.95),
            H(1.43, -0.075, 0.088, 0.058, 0.7),
            H(1.48, -0.04, 0.086, 0.078, 0.35),
            H(1.54, -0.014, 0.083, 0.094, 0.08),
            H(1.6, -0.002, 0.084, 0.103, 0),
            H(1.65, 0, 0.086, 0.104, 0),
            H(1.685, 0, 0.08, 0.1, 0),
          ]
        : [
            H(1.478, -0.012, 0.066, 0.076, 0.1, 0.8),
            H(1.49, -0.012, 0.081, 0.091, 0.08),
            H(1.53, -0.008, 0.087, 0.1, 0),
            H(1.58, -0.004, 0.087, 0.104, 0),
            H(1.645, 0, 0.087, 0.104, 0),
            H(1.685, 0, 0.08, 0.1, 0),
          ],
      HAIR,
      { seg: [32, 14, 7][lod], gap: y => 1.3 - 0.12 * sst(1.6, 1.5, y) },
    );
    const ends = K.hair === 'long' ? 1.3 : 1.495;
    if (best)
      for (let k = first; k < m.c.length; k++) {
        // falls in locks of uneven length
        const o = k * 3,
          x = m.p[o],
          y = m.p[o + 1],
          z = m.p[o + 2],
          a = Math.atan2(x, -z),
          q = 1 + 0.028 * Math.sin(a * 13 + y * 16) + 0.02 * Math.sin(a * 29 - y * 31);
        m.p[o] = x * q;
        m.p[o + 2] = z + (q - 1) * 0.09 * Math.sign(z);
        m.p[o + 1] = y + sst(ends + 0.02, ends - 0.01, y) * (0.009 * Math.sin(a * 17) + 0.006 * Math.sin(a * 41));
      }
  }
  if (K.hair === 'bun') m.ball([0, 1.712, -0.112], [0.04, 0.036, 0.034], 2, HAIR, 0.95, best ? 14 : 7);
  if (K.hair === 'tail' && fine)
    m.tube(
      [
        [1.625, -0.085, 0.02, 0],
        [1.628, -0.115, 0.016, 0],
        [1.6, -0.14, 0.022, 0.1],
        [1.53, -0.156, 0.026, 0.3],
        [1.45, -0.165, 0.022, 0.7],
        [1.38, -0.165, 0.009, 0.9],
      ].map(([y, z, r, w]) => ({ c: [0, y, z], r: [r, r * 0.8], a: 2, b: 1, w })),
      HAIR,
      [1, 0, 0],
      { seg: limb },
    );
  if (K.peak) peaked(m, K, lod);
  else if (K.hat) {
    const ys = best
      ? [1.67, 1.672, 1.678, 1.69, 1.702, 1.706, 1.709, 1.718, 1.726, 1.734, 1.742, TOP]
      : fine
        ? [1.67, 1.673, 1.69, 1.705, 1.709, 1.722, 1.735, TOP]
        : [1.67, 1.69, 1.72, TOP];
    shell(m, ys, hs, EXTRA, K, (_a, _y, _x, row) => (row < 1.671 ? 0.002 : 0.0115 + (row < 1.7055 ? 0.005 : 0) + 0.011 * sst(1.7, TOP, row)), {
      tint: (_a, _y, _x, row) => (Math.abs(row - 1.707) < 0.003 ? 0.72 : 1),
      sink: (a, y) => 0.036 * sst(0.4, 1.5, a) * sst(1.735, 1.71, y),
    });
  }
}
