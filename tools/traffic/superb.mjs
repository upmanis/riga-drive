// Police car: Skoda Superb Mk3 liftback, 2019 facelift, as the State Police of Latvia drives it. 4.869 x 1.864 x 1.468 m (with the
// aerial fin), wheelbase 2.841 m, overhangs 0.905 and 1.123 m. Front and rear follow press photos of the maker, SUPERB_LK_22 and SUPERB_LK_26.
// The names Škoda and Superb and the emblem are trademarks of their owner; `BRANDS=0` leaves them off.
// The skin is lofted from feature lines like octavia.mjs, with the same cutting tools. The stripes of the livery are cut into the paint, the lettering
// is a film on top (`film`).
// There are deliberately no dark gaps between the panels: the owner of the game does not want black lines on this car.
// Livery since 2018: white, with bars in blue, yellow-green and grey. Lamps on the roof and in the grille: kinds .9 (blue) and 1 (red), see case 35u in
// src/scene.wgsl.
import { Mesh, M, MAT, add, cross, mul, norm, sub, hex, sat, smooth, mix, mixv, mir, cr, curve, Soup, box, tube, plate, wheelFrom } from './kit.mjs';
import { S as signs, drawn } from '../drawn.mjs';
import { Skin, round, inset } from './octavia.mjs';
import { openDoors } from './doors.mjs';
import { SHOWN, emblem, flat, letters } from './badges.mjs';

export const SPEC = {
  id: 'superb',
  name: 'Police Superb',
  length: 4.869,
  width: 1.864,
  height: 1.468, // with the aerial fin; the roof itself is 1.42
  front: 2.3255,
  rear: 2.5435,
  axle: 1.4205,
  track: 1.578,
  wheelR: 0.334,
  mass: 1640,
};
const AX = SPEC.axle,
  R = SPEC.wheelR;
const film = c => [M.PAINT, hex(c).map(v => v * 0.45), [0, 0.3]]; // reflective: shines back into headlights, see case 13u
const PAINT = MAT.paint(hex('#f2f4f5')),
  BLUE = film('#1247b5'),
  LIME = film('#c8e000'),
  GREY = film('#a9aeb2');
const GLOSS = [M.TGLASS, [0.012, 0.012, 0.013], [0, 0]],
  REDLENS = [M.TLAMP, [0.2, 0.006, 0.007], [0, 0]],
  BEZEL = [M.TLAMP, [0.07, 0.073, 0.08], [0, 0]];
const TRIM = [M.RUBBER, [0.03, 0.031, 0.034], [0, 0]],
  LINING = [M.RUBBER, [0.1, 0.098, 0.092], [0, 0]];

// ---- body below the windows. Stations 0 (middle of the tail) to 17 (middle of the nose)
const ST = [
  [0, -2.5435],
  [0.36, -2.513],
  [0.6, -2.435],
  [0.755, -2.285],
  [0.845, -2.06],
  [0.893, -1.78],
  [0.912, -1.42],
  [0.922, -0.9],
  [0.932, -0.3],
  [0.932, 0.3],
  [0.932, 0.9],
  [0.926, 1.42],
  [0.914, 1.72],
  [0.868, 1.9],
  [0.725, 2.06],
  [0.51, 2.205],
  [0.28, 2.29],
  [0, 2.3255],
];
const F = 24,
  FINE = cr(ST, F),
  ARC = [0];
for (let i = 1; i < FINE.length; i++) ARC.push(ARC[i - 1] + Math.hypot(FINE[i][0] - FINE[i - 1][0], FINE[i][1] - FINE[i - 1][1]));
const LEN = ARC.at(-1);
/** station at a distance along the outline */
const atArc = s => {
  let i = 1;
  while (i < ARC.length - 1 && ARC[i] < s) i++;
  return (i - 1 + (s - ARC[i - 1]) / (ARC[i] - ARC[i - 1])) / F;
};
const plan = a => {
  const k = Math.max(0, Math.min(FINE.length - 1.0001, a * F)),
    i = Math.floor(k);
  return mixv(FINE[i], FINE[i + 1], k - i);
};
const planN = a => {
  if (a < 0.01) return [0, -1];
  if (a > 16.99) return [0, 1];
  const p = plan(a - 0.06),
    q = plan(a + 0.06),
    l = Math.hypot(q[0] - p[0], q[1] - p[1]);
  return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
};
// feature lines: height (y) and inset from the outline (q), along the stations
const LINES = [
  {
    y: [
      [0, 0.21],
      [2.2, 0.215],
      [4, 0.218],
      [5, 0.2],
      [12, 0.185],
      [14, 0.178],
      [17, 0.172],
    ],
    q: [
      [0, 0.12],
      [3, 0.075],
      [5, 0.06],
      [12, 0.055],
      [14, 0.055],
      [17, 0.05],
    ],
  },
  {
    y: [
      [0, 0.36],
      [2.5, 0.34],
      [5, 0.285],
      [12, 0.28],
      [14, 0.26],
      [17, 0.25],
    ],
    q: [
      [0, 0.045],
      [3, 0.03],
      [5, 0.03],
      [12, 0.03],
      [14, 0.02],
      [17, 0.012],
    ],
  },
  {
    y: [
      [0, 0.585],
      [3, 0.57],
      [5, 0.48],
      [12, 0.45],
      [17, 0.43],
    ],
    q: [
      [0, 0],
      [4, 0.002],
      [6, 0.012],
      [11, 0.012],
      [13, 0.002],
      [17, 0],
    ],
  },
  {
    y: [
      [0, 0.655],
      [2, 0.65],
      [3.5, 0.66],
      [5, 0.67],
      [12, 0.64],
      [14, 0.6],
      [17, 0.59],
    ],
    q: [
      [0, 0.05],
      [2, 0.045],
      [3, 0.025],
      [4, 0.012],
      [5, 0.004],
      [11, 0.008],
      [13, 0.012],
      [14, 0.02],
      [15, 0.042],
      [17, 0.03],
    ],
  },
  {
    y: [
      [0, 0.9],
      [3, 0.9],
      [5, 0.905],
      [8, 0.882],
      [10, 0.857],
      [11, 0.835],
      [12, 0.775],
      [13, 0.735],
      [14, 0.71],
      [15, 0.69],
      [17, 0.685],
    ],
    q: [
      [0, 0.05],
      [2, 0.045],
      [3, 0.04],
      [4, 0.04],
      [5, 0.045],
      [6, 0.05],
      [10, 0.05],
      [11, 0.05],
      [12, 0.055],
      [13, 0.06],
      [14, 0.055],
      [15, 0.076],
      [16, 0.06],
      [17, 0.042],
    ],
  },
  {
    y: [
      [0, 1.015],
      [2, 1.0],
      [3, 0.985],
      [5, 0.985],
      [6, 0.98],
      [8, 0.955],
      [10, 0.945],
      [11, 0.885],
      [12, 0.805],
      [13, 0.77],
      [14, 0.752],
      [15, 0.747],
      [17, 0.755],
    ],
    q: [
      [0, 0.115],
      [2, 0.09],
      [4, 0.085],
      [6, 0.09],
      [8, 0.095],
      [10, 0.12],
      [11, 0.11],
      [12, 0.1],
      [13, 0.09],
      [14, 0.09],
      [15, 0.12],
      [16, 0.115],
      [17, 0.11],
    ],
  },
].map(l => ({ y: curve(l.y), q: curve(l.q) }));
/** height of the lower crease in the doors */ const fold = a => 0.4 + 0.012 * (8 - Math.max(5, Math.min(12, a)));
/** how far the skin lies inside the outline at station a and height y: crisp crease along the flank with a hollow under it */
const inz = (a, y) => {
  const Y = LINES.map(l => l.y(a)),
    Q = LINES.map(l => l.q(a)),
    side = smooth(3.4, 5, a) * smooth(13.4, 12, a);
  if (y >= Y[4]) {
    const t = sat((y - Y[4]) / (Y[5] - Y[4]));
    return mix(Q[4], Q[5], t ** (a > 11 ? mix(1.25, 2, smooth(11.5, 14, a)) : 1.25));
  }
  return (
    curve(Y.slice(0, 5).map((v, i) => [v, Q[i]]))(y) +
    side * 0.011 * Math.exp(-(((Y[4] - y - 0.05) / 0.05) ** 2)) * sat((Y[4] - y) / 0.01) +
    smooth(5.6, 7, a) * smooth(11.3, 10, a) * 0.016 * sat((fold(a) - y) / 0.02) * smooth(0.24, 0.34, y)
  );
};
const skin = (a, y) => {
  const [x, z] = plan(a),
    n = planN(a);
  let q = inz(a, y);
  // lips of the arches
  for (const w of [AX, -AX]) if (x > 0.7) q -= 0.008 * Math.exp(-(((Math.hypot(z - w, y - R) - 0.376) / 0.035) ** 2)) * smooth(0.2, 0.4, y);
  return [Math.max(0, x - n[0] * q), y, z - n[1] * q];
};
const level = a => {
  const y0 = LINES[0].y(a),
    yf = fold(a),
    y4 = LINES[4].y(a),
    y5 = LINES[5].y(a);
  return [
    ...[0, 0.3, 0.65, 1].map(v => mix(y0, yf - 0.02, v)),
    ...[0, 0.2, 0.35, 0.47, 0.6, 0.78, 0.88, 0.94, 0.98, 1].map(v => mix(yf, y4, v)),
    ...[0.1, 0.3, 0.55, 0.78, 1].map(v => mix(y4, y5, v)),
  ];
};
const COLS = Array.from({ length: 17 }, (_, k) => {
  const n = k < 1 || k > 15 ? 3 : [2, 3, 5, 6, 10, 11, 13, 14].includes(k) ? 5 : 4;
  return Array.from({ length: n }, (_, i) => k + i / n);
})
  .flat()
  .concat(17);
const SHELL = COLS.map(a => {
  const k = a * F,
    i = Math.min(Math.floor(k), ARC.length - 2),
    s = ARC[i] + (ARC[i + 1] - ARC[i]) * (k - i);
  return level(a).map(y => [...skin(a, y), 0, 0, 0, s, y]);
});
const TOP = SHELL.map(c => c.at(-1));
const edge = z => {
  let i = 0;
  while (i < TOP.length - 2 && TOP[i + 1][2] < z) i++;
  const a = TOP[i],
    b = TOP[i + 1],
    t = sat((z - a[2]) / (b[2] - a[2]));
  return [mix(a[0], b[0], t), mix(a[1], b[1], t)];
};
const CTR = curve([
  [-2.43, 1.017],
  [-2.35, 1.03],
  [-2.2, 1.045],
  [-2.0, 1.06],
  [-1.5, 1.065],
  [0.5, 1.0],
  [1.1, 0.985],
  [1.42, 0.941],
  [1.72, 0.889],
  [1.91, 0.846],
  [2.045, 0.811],
  [2.17, 0.774],
  [2.2155, 0.755],
]);
/** the four long folds of the bonnet, running together towards the grille */
const rib = (x, z) => {
  const u = sat((2.2 - z) / 1.2),
    a = 0.085 + 0.095 * u,
    b = 0.45 + 0.19 * u,
    w = smooth(2.19, 1.98, z) * smooth(0.75, 1.05, z);
  return w * (0.012 * smooth(a - 0.03, a, x) - 0.012 * smooth(a, a + 0.2, x) + 0.01 * smooth(b - 0.1, b, x) * smooth(b + 0.16, b, x));
};
const deck = (x, z) => {
  const [ex, ey] = edge(z),
    c = CTR(z);
  return ey + (c - ey) * (1 - sat(x / (ex || 1)) ** 2.5) + rib(x, z);
};

// ---- greenhouse: matching loops at the waist and at the edge of the roof
const Q = 5;
const BASE = cr(
  [
    [0, -2.07],
    [0.4, -2.05],
    [0.64, -1.965],
    [0.735, -1.8],
    [0.775, -1.5],
    [0.802, -1.05],
    [0.818, -0.42],
    [0.82, 0.17],
    [0.806, 0.58],
    [0.765, 0.86],
    [0.48, 1.075],
    [0, 1.15],
  ],
  Q,
);
const ROOF = cr(
  [
    [0, -1.27],
    [0.33, -1.268],
    [0.54, -1.25],
    [0.575, -1.15],
    [0.582, -0.94],
    [0.592, -0.62],
    [0.6, -0.26],
    [0.603, 0.02],
    [0.6, 0.17],
    [0.58, 0.275],
    [0.34, 0.345],
    [0, 0.37],
  ],
  Q,
);
const RY = curve([
    [-1.27, 1.342],
    [-1.1, 1.363],
    [-0.93, 1.385],
    [-0.7, 1.405],
    [-0.35, 1.42],
    [-0.05, 1.41],
    [0.1, 1.393],
    [0.26, 1.365],
    [0.37, 1.343],
  ]),
  roofY = (x, z) => RY(z) - 0.025 * sat(x / 0.62) ** 2.4;
const ROWS = [-0.06, 0.06, 0.2, 0.36, 0.52, 0.68, 0.8, 0.88, 0.94, 0.98, 1];
const cabin = (i, t) => {
  const b = BASE[i],
    r = ROOF[i],
    yb = deck(b[0], b[1]),
    yt = roofY(...r),
    k = Math.max(0, t),
    g = Math.sin(Math.PI * k),
    side = sat(b[0] / 0.7),
    front = b[1] > 0;
  return [
    b[0] + (r[0] - b[0]) * k + g * 0.004 * side + 0.004 * side * smooth(0.75, 0.93, k) * smooth(1, 0.93, k),
    yb + (yt - yb) * (t + 0.11 * k * (1 - k)),
    b[1] + (r[1] - b[1]) * k + g * (front ? 0.035 : -0.02) * (1 - side ** 3),
  ];
};

/** glass of the left front door, [z, y] */ const WINDOW = [
  [0.59, 0.958],
  [0.59, 1.106],
  [0.3, 1.255],
  [0.12, 1.312],
  [-0.225, 1.335],
  [-0.13, 0.975],
];

// ---- places on the skin
const cut = (f, lo = 3.5, hi = 13.5) => {
  for (let i = 0; i < 24; i++) {
    const c = (lo + hi) / 2;
    if (f(c)) lo = c;
    else hi = c;
  }
  return lo;
};
const onSide = (z, y, o = 0) => {
  const p = skin(
    cut(c => skin(c, y)[2] < z),
    y,
  );
  return [p[0] + o, y, z];
};
const onRound = (a, y, o) => {
  const p = skin(a, y),
    n = planN(a);
  return [p[0] + n[0] * o, y, p[2] + n[1] * o];
};
/** station of the place seen at x, y from the front (tail = 0) or from behind (tail = 1) */
const facing = (tail, x, y) => {
  let [a, b] = tail ? [0, 5] : [17, 12];
  for (let i = 0; i < 24; i++) {
    const c = (a + b) / 2;
    if (skin(c, y)[0] < x) a = c;
    else b = c;
  }
  return a;
};
const onNose = (x, y, o = 0) => onRound(facing(0, x, y), y, o),
  onTail = (x, y, o = 0) => onRound(facing(1, x, y), y, o);
/** an outline [x, y] as one sees it straight from the front or from behind, unrolled for cutting; long sides get points in between */
const unroll = (tail, l) =>
  l
    .flatMap((p, i) => {
      const q = l[(i + 1) % l.length],
        n = Math.max(1, Math.round(Math.abs(q[0] - p[0]) / 0.15));
      return Array.from({ length: n }, (_, k) => mixv(p, q, k / n));
    })
    .map(([x, y]) => {
      if (x <= 0) return [x, y];
      const k = facing(tail, x, y) * F,
        i = Math.min(Math.floor(k), ARC.length - 2),
        d = ARC[i] + (ARC[i + 1] - ARC[i]) * (k - i);
      return [tail ? d : LEN - d, y];
    });

// ---- livery, in metres: from the side [z, y], from the front [x, y], unrolled round the tail [distance from the middle, y], from above [x, z]
const FLANK = [
  [
    LIME,
    [
      [1.36, 0.99],
      [1.18, 0.99],
      [1.42, 0.66],
      [1.62, 0.66],
    ],
  ],
  [
    GREY,
    [
      [1.15, 0.99],
      [0.985, 0.99],
      [0.985, 0.86],
      [1.13, 0.6],
      [1.41, 0.6],
    ],
  ],
  [
    BLUE,
    [
      [0.48, 0.985],
      [0.26, 0.985],
      [0.38, 0.765],
      [0.6, 0.765],
    ],
  ],
  [
    BLUE,
    [
      [0.86, 0.445],
      [0.64, 0.445],
      [0.53, 0.325],
      [0.75, 0.325],
    ],
  ],
  [
    GREY,
    [
      [-0.62, 1.02],
      [-0.8, 1.02],
      [-0.93, 0.86],
      [-0.75, 0.86],
    ],
  ],
  [
    LIME,
    [
      [-0.95, 1.03],
      [-1.15, 1.03],
      [-1.3, 0.85],
      [-1.1, 0.85],
      [-0.9, 0.47],
      [-0.72, 0.47],
      [-0.91, 0.85],
    ],
  ],
  [
    BLUE,
    [
      [-1.11, 0.84],
      [-1.29, 0.84],
      [-1.02, 0.31],
      [-0.84, 0.31],
    ],
  ],
  [
    GREY,
    [
      [-1.33, 0.85],
      [-1.5, 0.85],
      [-1.39, 0.63],
      [-1.22, 0.63],
    ],
  ],
];
const NOSE = [
  [
    LIME,
    [
      [0.46, 0.63],
      [0.62, 0.64],
      [0.53, 0.36],
      [0.37, 0.36],
    ],
  ],
  [
    BLUE,
    [
      [0.66, 0.64],
      [0.86, 0.64],
      [0.8, 0.4],
      [0.6, 0.4],
    ],
  ],
];
const TAIL = [
  [
    LIME,
    [
      [0.42, 1.04],
      [0.62, 1.04],
      [0.47, 0.87],
      [0.27, 0.87],
    ],
  ],
  [
    GREY,
    [
      [0.34, 0.7],
      [0.52, 0.7],
      [0.74, 0.36],
      [0.56, 0.36],
    ],
  ],
  [
    BLUE,
    [
      [0.72, 0.77],
      [0.93, 0.77],
      [1.13, 0.34],
      [0.92, 0.34],
    ],
  ],
];
const LID = [
  [
    LIME,
    [
      [1.0, 1.5],
      [1.0, 1.3],
      [0.8, 1.3],
      [0.6, 0.8],
      [0.38, 0.8],
      [0.76, 1.5],
    ],
  ],
  [
    LIME,
    [
      [0.4, -2.46],
      [0.6, -2.46],
      [0.74, -2.15],
      [0.54, -2.15],
    ],
  ],
];
/** A sign of src/signs.json as a film just above the skin. at(u, v): place of a point of it, u to the right and v up, both 0 to 1 */
const FILM = [0.08, 0]; // its ground is shaded like the paint, see case 32u in src/scene.wgsl
function decal(m, id, nu, nv, at) {
  const [x, y, w, h] = signs[id],
    ink = drawn(signs[id]),
    k = 2048,
    e = 0.001,
    ix = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        v = j / nv,
        p = at(u, v),
        n = norm(cross(sub(at(u + e, v), at(u - e, v)), sub(at(u, v + e), at(u, v - e))));
      ix.push(m.vert(add(p, mul(n, 0.0025)), n, [(x + u * w) / k, (y + h - v * h) / k], ink, M.SIGNTEX, FILM));
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i,
        b = a + nu + 1;
      m.tri(ix[a], ix[a + 1], ix[b + 1]);
      m.tri(ix[a], ix[b + 1], ix[b]);
    }
}
function lettering(m) {
  for (const s of [1, -1]) {
    // from z0 (left end of the word as read) over width w, bottom at y0, height h
    const put = (id, z0, w, y0, h, nu, nv) =>
      decal(m, id, nu, nv, (u, v) => {
        const p = onSide(z0 - s * u * w, y0 + v * h);
        return s > 0 ? p : mir(p);
      });
    const word = 1.51,
      tall = 0.23; // POLICIJA over both doors
    put('police_word', 0.115 + (s * word) / 2, word, 0.474, tall, 24, 8);
    put('police_motto', 0.06 + s * 0.31, 0.62, 0.416, 0.0455, 10, 2);
    put('police_phone', s > 0 ? -1.7 : -2.08, 0.38, 0.885 - 0.05, 0.0823, 8, 3);
  }
  decal(m, 'police_word', 12, 5, (u, v) => {
    const x = (u - 0.5) * 0.8,
      z = 1.72 - v * 0.15;
    return [x, deck(Math.abs(x), z), z];
  }); // read by whoever stands in front
  decal(m, 'police_word', 8, 3, (u, v) => {
    const x = (u - 0.5) * 0.56,
      p = onTail(Math.abs(x), 0.492 + v * 0.0853);
    return x < 0 ? p : mir(p);
  });
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** the place between a and b where f stops being true */
const bisect = (f, a, b) => {
  for (let i = 0; i < 24; i++) {
    const c = (a + b) / 2;
    if (f(c)) a = c;
    else b = c;
  }
  return a;
};
/** The maker's emblem on the front edge of the bonnet and both names on the tailgate, measured from press photos; the police cars keep them all */
function badges(m) {
  // the emblem stands on a round foot, because the bonnet bends under it
  const half = 0.0462,
    front = y => (y > 0.755 ? [0, y, bisect(z => deck(0, z) > y, 1.9, 2.21)] : skin(17, y)),
    low = front(0.7),
    high = front(0.768),
    out = norm([0, low[2] - high[2], high[1] - low[1]]),
    mid = mixv(low, high, 0.5),
    over = Math.max(...[0.705, 0.715, 0.725, 0.735, 0.745, 0.755, 0.765].map(y => dot(sub(front(y), mid), out))),
    at0 = flat(add(mid, mul(out, over)), out);
  emblem(m, at0, 'skoda', half * 2);
  if (SHOWN) {
    const f = new Soup(),
      p = (k, h) => at0(Math.cos((k / 24) * 2 * Math.PI) * half, Math.sin((k / 24) * 2 * Math.PI) * half, h);
    for (let k = 0; k < 24; k++) {
      f.quad(p(k, -0.02), p(k + 1, -0.02), p(k + 1, 0.003), p(k, 0.003), MAT.chrome);
      f.tri(at0(0, 0, 0.001), p(k, 0.001), p(k + 1, 0.001), MAT.black);
    }
    f.into(m, 40);
  }
  const at = (x, y) => (u, v, h) => {
    const p = onTail(Math.abs(x - u), y + v, h);
    return x - u < 0 ? mir(p) : p;
  };
  letters(m, at(0, 0.919), 'ŠKODA', 0.0265, { wide: 0.517 });
  letters(m, at(0.4375, 0.726), 'SUPERB', 0.0195, { wide: 0.155 });
}

/** housing and glass of both mirrors, and their feet */
function mirrors(o) {
  const C = [0.914, 1.02, 0.7],
    sz = [0.102, 0.054, 0.088],
    U = 18,
    V = 10,
    pw = (v, q) => Math.sign(v) * Math.abs(v) ** q;
  const pt = (i, j) => {
    const a = (i / U) * 2 * Math.PI,
      b = (j / V - 0.5) * Math.PI,
      cb = pw(Math.cos(b), 0.5),
      X = cb * pw(Math.cos(a), 0.5);
    return [
      C[0] + sz[0] * X,
      C[1] + sz[1] * pw(Math.sin(b), 0.55) * (1 - 0.31 * X) - 0.008 * X,
      C[2] + Math.max(-0.035, sz[2] * cb * pw(Math.sin(a), 0.8)) - 0.04 * X,
    ];
  };
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) o.both(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), j < 3 ? MAT.black : PAINT);
  const g = (a, b) => [C[0] + a * 0.08, C[1] + b * 0.043 * (1 - 0.26 * a) - a * 0.006, C[2] - 0.0365 - 0.0314 * a];
  o.both(g(1, -1), g(-1, -1), g(-1, 1), g(1, 1), MAT.chrome);
}
const FOOT = [
  [0.775, 0.945, 0.66],
  [0.1, 0.035, 0.06],
];

/**
 * The bar on the roof: 1.30 m wide and 8 cm tall, measured from a photo of NK-1952. Clear lenses, blue on the left and red on the right, a black middle
 * with the loudspeaker.
 */
function lightBar(m) {
  const Y0 = 1.467,
    Y1 = 1.523,
    Z = 0.02,
    s = new Soup();
  const half = x => 0.14 - 0.058 * smooth(0.47, 0.65, x); // narrower towards its ends
  const lens = k => [M.TLAMP, k ? [0.21, 0.215, 0.24] : [0.235, 0.21, 0.21], [0, k ? 0.9 : 1]],
    chip = k => [M.TLAMP, k ? [0.5, 0.54, 0.66] : [0.66, 0.52, 0.5], [0, k ? 0.9 : 1]];
  const X = [0, 0.158, 0.163, 0.312, 0.318, 0.467, 0.473, 0.53, 0.59, 0.63, 0.65],
    MATS = [GLOSS, MAT.black, 1, MAT.black, 1, MAT.black, 1, 1, 1, 1];
  for (const g of [1, -1]) {
    const q = (a, b, c, d, mat) => (g > 0 ? s.quad(a, b, c, d, mat) : s.quad(mir(b), mir(a), mir(d), mir(c), mat));
    for (let i = 0; i + 1 < X.length; i++) {
      const [a, b] = [X[i], X[i + 1]],
        [da, db] = [half(a), half(b)],
        mat = MATS[i] === 1 ? lens(g > 0) : MATS[i];
      q([a, Y0, Z + da], [b, Y0, Z + db], [b, Y1, Z + db - 0.006], [a, Y1, Z + da - 0.006], mat);
      q([b, Y0, Z - db], [a, Y0, Z - da], [a, Y1, Z - da + 0.006], [b, Y1, Z - db + 0.006], mat);
      q([a, Y1, Z + da - 0.006], [b, Y1, Z + db - 0.006], [b, Y1 + 0.008, Z + db - 0.03], [a, Y1 + 0.008, Z + da - 0.03], GLOSS);
      q([b, Y1, Z - db + 0.006], [a, Y1, Z - da + 0.006], [a, Y1 + 0.008, Z - da + 0.03], [b, Y1 + 0.008, Z - db + 0.03], GLOSS);
      q([a, Y1 + 0.008, Z + da - 0.03], [b, Y1 + 0.008, Z + db - 0.03], [b, Y1 + 0.008, Z - db + 0.03], [a, Y1 + 0.008, Z - da + 0.03], GLOSS);
      q([a, Y0 - 0.012, Z - da + 0.008], [b, Y0 - 0.012, Z - db + 0.008], [b, Y0 - 0.012, Z + db - 0.008], [a, Y0 - 0.012, Z + da - 0.008], MAT.black);
      q([a, Y0 - 0.012, Z + da - 0.008], [b, Y0 - 0.012, Z + db - 0.008], [b, Y0, Z + db], [a, Y0, Z + da], MAT.black);
      q([b, Y0 - 0.012, Z - db + 0.008], [a, Y0 - 0.012, Z - da + 0.008], [a, Y0, Z - da], [b, Y0, Z - db], MAT.black);
    }
    const e = half(0.65); // its end
    q([0.65, Y0, Z + e], [0.65, Y0, Z - e], [0.65, Y1, Z - e + 0.006], [0.65, Y1, Z + e - 0.006], lens(g > 0));
    q([0.65, Y1, Z + e - 0.006], [0.65, Y1, Z - e + 0.006], [0.65, Y1 + 0.008, Z - e + 0.03], [0.65, Y1 + 0.008, Z + e - 0.03], GLOSS);
    q([0.65, Y0 - 0.012, Z + e - 0.008], [0.65, Y0 - 0.012, Z - e + 0.008], [0.65, Y0, Z - e], [0.65, Y0, Z + e], MAT.black);
    // rows of diodes behind the lenses, as small arrows
    for (const [a, b] of [
      [0.17, 0.305],
      [0.325, 0.46],
      [0.482, 0.62],
    ])
      for (let k = 0; k < 6; k++)
        for (const d of [1, -1]) {
          const x = mix(a, b, (k + 0.5) / 6),
            w = 0.0065,
            lean = 0.006,
            mid = (Y0 + Y1) / 2,
            f = (u, y) => [u, y, Z + d * (half(u) + 0.0015 - 0.006 * sat((y - Y0) / (Y1 - Y0)))];
          for (const [y0, y1, l0, l1] of [
            [mid - 0.02, mid, -lean, lean],
            [mid, mid + 0.02, lean, -lean],
          ]) {
            const p = [f(x - w + l0, y0), f(x + w + l0, y0), f(x + w + l1, y1), f(x - w + l1, y1)];
            q(...(d > 0 ? p : p.reverse()), chip(g > 0));
          }
        }
    // foot
    const F0 = x => roofY(x, Z) - 0.012,
      foot = (x, y, w, z) => [
        [x - w, y, Z + z],
        [x + w, y, Z + z],
        [x + w, y, Z - z],
        [x - w, y, Z - z],
      ];
    const lo = foot(0.5, 0, 0.055, 0.085).map(p => [p[0], F0(p[0]), p[2]]),
      hi = foot(0.47, Y0 - 0.012, 0.035, 0.07);
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      q(lo[k], lo[n], hi[n], hi[k], MAT.black);
    }
  }
  s.into(m, 30);
  tube(m, [0.14, roofY(0.14, 0.2) - 0.005, 0.2], [0.14, roofY(0.14, 0.2) + 0.056, 0.2], 0.012, MAT.paint(hex('#e8e6df')), 10); // aerial of the radio
}

export function body() {
  const m = new Mesh(),
    s = new Skin();
  s.grid(SHELL, PAINT);
  const LOOP = [
    ...BASE,
    ...BASE.slice(1, -1)
      .reverse()
      .map(q => [-q[0], q[1]]),
  ];
  const inCab = ([x, , z]) => {
    let r = false;
    for (let i = 0, j = LOOP.length - 1; i < LOOP.length; j = i++) {
      const [a, b] = [LOOP[i], LOOP[j]];
      if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) r = !r;
    }
    return r;
  };
  const T = [0, 0.015, 0.05, 0.11, 0.18, 0.26, 0.34, 0.42, 0.5, 0.6, 0.75, 1];
  s.grid(
    TOP.map(e =>
      T.map(k => {
        const x = e[0] * (1 - k);
        return [x, k ? deck(x, e[2]) : e[1], e[2], 0, 0, 0, e[6], 9];
      }),
    ),
    PAINT,
    q => !q.every(inCab),
  );
  s.shade(24);
  // coordinates for cutting
  const zy = p => [p[2], p[1]],
    nose = p => [LEN - p[6], p[7]],
    tail = p => [p[6], p[7]],
    top = p => [p[0], p[2]];
  const low = p => p[7] < 8,
    isNose = p => p[2] > 1.2 && low(p),
    isTail = p => p[2] < -1.2 && low(p),
    flank = p => p[0] > 0.55 && low(p),
    isTop = p => !low(p);

  for (const [c, p] of FLANK) s.paint(zy, p, p => flank(p) && Math.abs(p[2]) < 1.75, c);
  for (const [c, p] of NOSE) s.paint(nose, unroll(0, p), isNose, c);
  for (const [c, p] of TAIL) s.paint(tail, p, isTail, c);
  for (const [c, p] of LID) s.paint(top, p, isTop, c);

  for (const w of [AX, -AX]) {
    // wheel arches
    const r = 0.374,
      P = Array.from({ length: 25 }, (_, k) => {
        const a = (k / 24) * Math.PI;
        return [w + Math.cos(a) * r, R + Math.sin(a) * r];
      });
    P.push([w - r, 0.1], [w + r, 0.1]);
    s.sink(zy, P, flank, [-0.05, 0, 0], null, MAT.black);
  }

  // nose: grille in its chrome frame, lamps, lower intake; all outlines as seen from the front
  const GIN = [
    [-0.1, 0.507],
    [0.22, 0.509],
    [0.31, 0.514],
    [0.364, 0.526],
    [0.409, 0.565],
    [0.435, 0.688],
    [0.41, 0.696],
    [0.204, 0.699],
    [0.15, 0.696],
    [0.101, 0.682],
    [0.061, 0.666],
    [-0.1, 0.662],
  ];
  s.paint(
    nose,
    unroll(0, [
      [-0.1, 0.492],
      [0.221, 0.495],
      [0.332, 0.504],
      [0.395, 0.534],
      [0.445, 0.619],
      [0.464, 0.708],
      [0.424, 0.729],
      [0.213, 0.729],
      [0.15, 0.724],
      [0.101, 0.708],
      [0.052, 0.687],
      [-0.1, 0.683],
    ]),
    isNose,
    MAT.chrome,
  );
  s.sink(nose, unroll(0, GIN), isNose, [0, 0, -0.038], MAT.dark, MAT.dark);
  s.paint(
    nose,
    unroll(0, [
      [-0.1, 0.386],
      [0.471, 0.387],
      [0.589, 0.424],
      [0.814, 0.464],
      [0.848, 0.305],
      [0.481, 0.253],
      [-0.1, 0.253],
    ]),
    isNose,
    MAT.black,
  );
  s.sink(
    nose,
    unroll(0, [
      [-0.1, 0.265],
      [0.46, 0.265],
      [0.5, 0.29],
      [0.44, 0.374],
      [-0.1, 0.374],
    ]),
    isNose,
    [0, 0, -0.03],
    MAT.dark,
    MAT.dark,
  );
  s.paint(
    nose,
    unroll(0, [
      [0.789, 0.424],
      [0.598, 0.407],
      [0.543, 0.384],
      [0.444, 0.328],
      [0.444, 0.319],
      [0.543, 0.374],
      [0.598, 0.398],
      [0.789, 0.414],
    ]),
    isNose,
    MAT.chrome,
  );
  s.paint(
    nose,
    unroll(0, [
      [0.793, 0.374],
      [0.625, 0.343],
      [0.485, 0.326],
      [0.485, 0.32],
      [0.625, 0.336],
      [0.793, 0.367],
    ]),
    isNose,
    MAT.chrome,
  );
  s.paint(
    nose,
    unroll(0, [
      [0.778, 0.409],
      [0.598, 0.393],
      [0.551, 0.373],
      [0.487, 0.332],
      [0.625, 0.345],
      [0.783, 0.377],
    ]),
    isNose,
    MAT.lens,
  );
  const lamp = unroll(0, [
    [0.473, 0.713],
    [0.444, 0.614],
    [0.567, 0.618],
    [0.692, 0.624],
    [0.831, 0.586],
    [0.839, 0.67],
    [0.838, 0.745],
    [0.816, 0.767],
    [0.64, 0.742],
  ]);
  s.paint(nose, lamp, isNose, MAT.dark);
  s.paint(nose, inset(lamp, 0.005), isNose, BEZEL);
  s.paint(
    nose,
    unroll(0, [
      [0.819, 0.75],
      [0.803, 0.75],
      [0.797, 0.684],
      [0.594, 0.652],
      [0.464, 0.637],
      [0.46, 0.624],
      [0.594, 0.638],
      [0.812, 0.664],
      [0.822, 0.672],
    ]),
    isNose,
    MAT.drl,
  );
  s.paint(
    nose,
    unroll(0, [
      [0.767, 0.743],
      [0.667, 0.734],
      [0.653, 0.72],
      [0.659, 0.691],
      [0.761, 0.693],
      [0.775, 0.721],
    ]),
    isNose,
    MAT.head,
  );
  s.paint(
    nose,
    unroll(0, [
      [0.635, 0.726],
      [0.484, 0.706],
      [0.489, 0.669],
      [0.628, 0.681],
    ]),
    isNose,
    MAT.head,
  );
  s.paint(
    nose,
    unroll(0, [
      [0.826, 0.655],
      [0.695, 0.633],
      [0.8, 0.602],
      [0.823, 0.596],
    ]),
    isNose,
    [M.TLAMP, [0.42, 0.3, 0.16], [0, 0.5]],
  );

  // tail: lamps joined by a chrome strip, place of the plate, bumper; all outlines as seen from behind
  const rear = unroll(1, [
    [0.348, 0.876],
    [0.378, 0.893],
    [0.439, 0.901],
    [0.576, 0.913],
    [0.713, 0.917],
    [0.776, 0.91],
    [0.79, 0.847],
    [0.808, 0.734],
    [0.73, 0.75],
    [0.553, 0.763],
    [0.537, 0.766],
    [0.474, 0.809],
    [0.378, 0.86],
  ]);
  s.paint(tail, rear, isTail, MAT.dark);
  s.paint(tail, inset(rear, 0.004), isTail, REDLENS);
  s.paint(
    tail,
    unroll(1, [
      [0.756, 0.857],
      [0.383, 0.86],
      [0.533, 0.772],
      [0.555, 0.782],
      [0.76, 0.806],
    ]),
    isTail,
    GLOSS,
  );
  s.paint(
    tail,
    unroll(1, [
      [0.735, 0.884],
      [0.378, 0.884],
      [0.36, 0.875],
      [0.731, 0.875],
    ]),
    isTail,
    MAT.tail,
  );
  s.paint(
    tail,
    unroll(1, [
      [0.765, 0.86],
      [0.757, 0.86],
      [0.761, 0.805],
      [0.603, 0.781],
      [0.603, 0.773],
      [0.798, 0.744],
    ]),
    isTail,
    MAT.brake,
  );
  s.paint(
    tail,
    unroll(1, [
      [0.735, 0.83],
      [0.669, 0.83],
      [0.665, 0.815],
      [0.725, 0.811],
    ]),
    isTail,
    [M.TLAMP, [0.3, 0.05, 0.012], [0, 0.5]],
  );
  s.paint(
    tail,
    unroll(1, [
      [0.643, 0.832],
      [0.583, 0.829],
      [0.58, 0.817],
      [0.632, 0.814],
    ]),
    isTail,
    [M.TLAMP, [0.3, 0.05, 0.012], [0, 0.5]],
  );
  s.paint(
    tail,
    unroll(1, [
      [0.538, 0.838],
      [0.485, 0.83],
      [0.482, 0.818],
      [0.528, 0.817],
    ]),
    isTail,
    [M.TLAMP, [0.26, 0.25, 0.25], [0, 0.6]],
  );
  s.paint(
    tail,
    unroll(1, [
      [-0.1, 0.863],
      [0.57, 0.861],
      [0.764, 0.856],
      [0.761, 0.868],
      [0.57, 0.873],
      [-0.1, 0.875],
    ]),
    isTail,
    MAT.chrome,
  );
  s.sink(
    tail,
    unroll(1, [
      [-0.1, 0.715],
      [0.33, 0.715],
      [0.335, 0.8],
      [0.36, 0.858],
      [-0.1, 0.858],
    ]),
    isTail,
    [0, 0, 0.012],
    PAINT,
    PAINT,
  );
  s.paint(
    tail,
    unroll(1, [
      [0.713, 0.444],
      [0.528, 0.447],
      [0.546, 0.425],
      [0.714, 0.417],
    ]),
    isTail,
    REDLENS,
  );
  s.sink(
    tail,
    unroll(1, [
      [-0.1, 0.388],
      [0.29, 0.388],
      [0.654, 0.379],
      [0.696, 0.346],
      [0.709, 0.279],
      [0.702, 0.26],
      [0.7, 0.15],
      [-0.1, 0.15],
    ]),
    isTail,
    [0, 0, 0.012],
    MAT.black,
    MAT.black,
  );
  s.paint(
    tail,
    unroll(1, [
      [0.695, 0.263],
      [0.791, 0.24],
      [0.85, 0.232],
      [0.85, 0.15],
      [0.695, 0.15],
    ]),
    isTail,
    MAT.black,
  );
  const pipe = unroll(1, [
    [0.44, 0.348],
    [0.655, 0.34],
    [0.688, 0.295],
    [0.647, 0.285],
    [0.468, 0.289],
    [0.392, 0.313],
  ]);
  s.paint(tail, pipe, isTail, MAT.chrome);
  s.paint(tail, inset(pipe, 0.006), isTail, MAT.dark);
  s.paint(
    zy,
    [
      [-1.0, 0.1],
      [1.0, 0.1],
      [1.0, 0.216],
      [-1.0, 0.216],
    ],
    flank,
    MAT.black,
  );
  s.into(m);

  // greenhouse and roof
  const c = new Skin(),
    K = BASE.length;
  c.grid(
    BASE.map((_, i) => {
      const w = ROWS.map(t => [...cabin(i, t), 0, 0, 0, i / Q, t]),
        r = ROOF[i];
      for (const f of [0.05, 0.16, 0.5, 1]) {
        const x = r[0] * (1 - f);
        w.push([x, roofY(x, r[1]), r[1], 0, 0, 0, i / Q, 1 + f]);
      }
      return w;
    }),
    PAINT,
  );
  c.shade(52);
  const side = p => p[0] > 0.45 && p[6] > 2.3 && p[6] < 9.6,
    front = p => p[6] > 8,
    back = p => p[6] < 3.6,
    xt = p => [p[0], p[7]];
  const dlo = round(
    [
      [0.86, 0.945],
      [0.7, 1.055],
      [0.5, 1.195],
      [0.33, 1.275],
      [0.14, 1.328],
      [-0.1, 1.355],
      [-0.4, 1.362],
      [-0.68, 1.348],
      [-0.95, 1.302],
      [-1.16, 1.224],
      [-1.36, 1.125],
      [-1.34, 1.1],
      [-1.19, 1.02],
      [-1.05, 0.995],
    ],
    [0, 0.05, 0.05, 0.05, 0.06, 0.08, 0.1, 0.1, 0.1, 0.1, 0.01, 0.01, 0.05, 0],
  );
  c.paint(zy, inset(dlo, -0.011), side, MAT.chrome);
  c.paint(zy, dlo, side, GLOSS);
  c.paint(zy, round(WINDOW, [0.01, 0.02, 0.04, 0.05, 0.01, 0.01]), side, MAT.glass);
  c.paint(
    zy,
    round(
      [
        [-0.335, 0.985],
        [-0.335, 1.336],
        [-0.55, 1.332],
        [-0.82, 1.3],
        [-0.97, 1.26],
        [-0.97, 1.006],
      ],
      [0.01, 0.01, 0.05, 0.05, 0.01, 0.01],
    ),
    side,
    MAT.glass,
  );
  c.paint(
    zy,
    round(
      [
        [-1.0, 1.01],
        [-1.0, 1.25],
        [-1.13, 1.205],
        [-1.3, 1.122],
        [-1.15, 1.035],
      ],
      [0.01, 0.01, 0.04, 0.03, 0.05],
    ),
    side,
    MAT.glass,
  );
  c.paint(
    xt,
    [
      [-0.1, -0.1],
      [0.76, -0.1],
      [0.748, 0.04],
      [0.594, 0.955],
      [0.57, 0.985],
      [-0.1, 0.988],
    ],
    front,
    MAT.black,
  );
  c.paint(
    xt,
    [
      [-0.1, 0.05],
      [0.66, 0.06],
      [0.692, 0.1],
      [0.64, 0.5],
      [0.583, 0.9],
      [0.56, 0.935],
      [-0.1, 0.94],
    ],
    front,
    MAT.glass,
  );
  c.paint(
    xt,
    round(
      [
        [-0.1, 0.02],
        [0.615, 0.025],
        [0.63, 0.05],
        [0.603, 0.5],
        [0.574, 0.93],
        [0.555, 0.965],
        [-0.1, 0.975],
      ],
      [0, 0.02, 0.02, 0.1, 0.03, 0.05, 0],
    ),
    back,
    GLOSS,
  );
  c.paint(
    xt,
    [
      [-0.1, 0.075],
      [0.53, 0.085],
      [0.505, 0.7],
      [0.46, 0.76],
      [-0.1, 0.78],
    ],
    back,
    MAT.glass,
  );
  c.paint(
    xt,
    [
      [-0.1, 0.8],
      [0.18, 0.8],
      [0.18, 0.86],
      [-0.1, 0.86],
    ],
    back,
    MAT.brake,
  );
  c.into(m);

  const o = new Soup();
  // upright bars of the grille in pairs, bars of the intake
  const bar = (pts, w, mat) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]],
        n = norm(cross(norm(sub(b, a)), [0, 0, 1])),
        P = (p, k, d) => add(add(p, mul(n, k * w)), d ? [0, 0, -0.024] : [0, 0, 0]);
      const q = [
        [P(a, 1), P(b, 1), P(b, -1), P(a, -1)],
        [P(a, 1, 1), P(b, 1, 1), P(b, 1), P(a, 1)],
        [P(a, -1), P(b, -1), P(b, -1, 1), P(a, -1, 1)],
      ];
      q.forEach((f, k) => {
        const g = cross(sub(f[1], f[0]), sub(f[2], f[0])),
          out = g[0] * n[0] + g[1] * n[1];
        o.both(...((k === 0 ? g[2] : k === 1 ? out : -out) > 0 ? f : [...f].reverse()), mat);
      });
    }
  };
  const lim = (x, up) => {
    let v = up ? 0 : 9;
    GIN.forEach((a, i) => {
      const b = GIN[(i + 1) % GIN.length];
      if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) return;
      const y = a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
      v = up ? Math.max(v, y) : Math.min(v, y);
    });
    return v;
  };
  for (let k = 0; k < 10; k++) {
    const up = 0.0055 + k * 0.0435, // the bars lean outwards
      low = 0.0055 + k * 0.0405,
      a = lim(low, 0) - 0.006,
      b = lim(up, 1) + 0.006,
      line = (d, o) => [a, (a + b) / 2, b].map((y, i) => onNose(mix(low, up, i / 2) + d, y, o));
    bar(line(0, -0.006), 0.0055, [M.TGLASS, [0.03, 0.031, 0.033], [0, 0]]);
    bar(line(0, -0.004), 0.0018, MAT.chrome);
  }
  for (const y of [0.29, 0.32, 0.35])
    bar(
      [0, 0.12, 0.24, 0.35, 0.442].map(x => onNose(x, y, -0.012)),
      0.0045,
      MAT.black,
    );
  // blue lamps in the grille
  o.both(
    onNose(0.25, 0.594, 0.012),
    onNose(0.36, 0.594, 0.012),
    onNose(0.36, 0.628, 0.012),
    onNose(0.25, 0.628, 0.012),
    [M.TLAMP, [0.42, 0.48, 0.62], [0, 0.9]],
  );
  for (const [a, b, c1, d] of [
    [0.244, 0.366, 0.588, 0.594],
    [0.244, 0.366, 0.628, 0.634],
    [0.244, 0.25, 0.594, 0.628],
    [0.36, 0.366, 0.594, 0.628],
  ])
    o.both(onNose(a, c1, 0.012), onNose(b, c1, 0.012), onNose(b, d, 0.012), onNose(a, d, 0.012), MAT.black);
  for (const [p, q] of [
    [
      [0.244, 0.588],
      [0.366, 0.588],
    ],
    [
      [0.366, 0.588],
      [0.366, 0.634],
    ],
    [
      [0.366, 0.634],
      [0.244, 0.634],
    ],
    [
      [0.244, 0.634],
      [0.244, 0.588],
    ],
  ])
    o.both(onNose(...p, -0.03), onNose(...q, -0.03), onNose(...q, 0.012), onNose(...p, 0.012), MAT.black);
  // handles
  const yc = z => LINES[4].y(cut(c => plan(c)[1] < z));
  const pad = (z0, z1, y, h, d, mat) => {
    const n = 5,
      S = [
        [-h, -0.003],
        [-h * 0.75, d * 0.8],
        [0, d],
        [h * 0.75, d * 0.8],
        [h, -0.003],
      ];
    const at = (k, j) => onSide(mix(z0, z1, k / n), y + S[j][0], k === 0 || k === n ? Math.min(S[j][1], 0) : S[j][1]);
    for (let k = 0; k < n; k++) for (let j = 0; j + 1 < S.length; j++) o.both(at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j), mat);
  };
  for (const z of [-0.05, -1.03]) {
    const y = yc(z) - 0.052;
    pad(z - 0.108, z + 0.108, y, 0.016, 0.027, PAINT);
    pad(z - 0.1, z + 0.1, y - 0.001, 0.0045, 0.0295, MAT.chrome);
  }
  mirrors(o);
  o.into(m, 40);
  for (const g of [-1, 1]) {
    box(m, [g > 0 ? FOOT[0][0] : -FOOT[0][0] - FOOT[1][0], FOOT[0][1], FOOT[0][2]], FOOT[1], MAT.black);
    for (const w of [AX, -AX]) {
      // liners of the arches
      const n = 18,
        r = 0.385,
        A = [-1, ...Array.from({ length: n + 1 }, (_, k) => (k / n) * Math.PI)];
      const P = (k, x) => (k > n + 1 ? [g * x, 0.203, w - r] : [g * x, A[k] < 0 ? 0.203 : R + Math.sin(A[k]) * r, w + Math.cos(Math.max(0, A[k])) * r]);
      const xo = k => {
        const p = P(k, 1);
        return Math.min(0.885, onSide(p[2], Math.max(0.2, p[1]))[0] - 0.012);
      };
      for (let k = 0; k < n + 2; k++) {
        const e = [P(k, 0.5), P(k + 1, 0.5), P(k + 1, xo(k + 1)), P(k, xo(k))],
          t = [[g * 0.5, 0.203, w], P(k, 0.5), P(k + 1, 0.5)];
        m.quad(...(g > 0 ? e : e.reverse()), null, MAT.dark[1], M.RUBBER, [0, 0]);
        m.tri(...(g > 0 ? [t[0], t[2], t[1]] : t).map(p => m.vert(p, [g, 0, 0], [0, 0], MAT.dark[1], M.RUBBER, [0, 0])));
      }
    }
  }
  // underside
  for (const [a, b] of [
    [
      [-0.5, 0.195, -1.98],
      [1, 0.17, 4.05],
    ],
    [
      [-0.875, 0.188, -1.01],
      [0.37, 0.1, 2.02],
    ],
    [
      [0.505, 0.188, -1.01],
      [0.37, 0.1, 2.02],
    ],
    [
      [-0.62, 0.285, -2.29],
      [1.24, 0.08, 0.47],
    ],
    [
      [-0.82, 0.2, -1.95],
      [1.64, 0.15, 0.12],
    ],
    [
      [-0.72, 0.29, -2.14],
      [1.44, 0.06, 0.2],
    ],
    [
      [-0.46, 0.155, 1.82],
      [0.92, 0.1, 0.32],
    ],
    [
      [-0.6, 0.176, 1.82],
      [1.2, 0.1, 0.18],
    ],
    [
      [-0.8, 0.18, 1.82],
      [1.6, 0.1, 0.06],
    ],
  ])
    box(m, a, b, MAT.dark);
  // plates
  {
    const z = skin(17, 0.42)[2] + 0.006;
    box(m, [-0.268, 0.3705, z - 0.1], [0.536, 0.125, 0.1], MAT.black);
    plate(m, 'superb', [0, 0.433, z + 0.006], 1);
  }
  {
    const a = skin(0, 0.732)[2] + 0.006,
      b = skin(0, 0.844)[2] + 0.006;
    plate(m, 'superb', [0, 0.788, a - 0.004], -1, b - a);
  }
  // rubber lips between both screens and the body
  {
    const f = new Soup(),
      ends = k => (k >= 0 && k < K && (BASE[k][1] > 0.8 || BASE[k][1] < -1.96) ? 1 : 0);
    const P = (i, w) => {
      const a = BASE[Math.max(0, i - 1)],
        b = BASE[Math.min(K - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        p = BASE[i],
        q = cabin(i, 0.05);
      const n = i === 0 ? [0, -1] : i === K - 1 ? [0, 1] : [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      const at = (d, h) => {
        const x = Math.max(0, p[0] + n[0] * d),
          z = p[1] + n[1] * d;
        return [x, deck(x, z) + h, z];
      };
      const v = d => [Math.max(0, q[0] + n[0] * d), q[1] + 0.4 * Math.abs(d) * w, q[2] + n[1] * d];
      return [at(0.018 * w, -0.004), at(0.013 * w, 0.008 * w - 0.004), v(0.005 * w), v(-0.01)];
    };
    for (let i = 0; i + 1 < K; i++)
      if (ends(i) || ends(i + 1)) {
        const a = P(i, ends(i)),
          b = P(i + 1, ends(i + 1));
        for (let k = 0; k < 3; k++) f.both(a[k], a[k + 1], b[k + 1], b[k], MAT.black);
      }
    f.into(m, 60);
  }
  // wipers
  const G = (x, t) => {
    for (let i = K - 1; i > 0; i--) {
      const a = cabin(i, t),
        b = cabin(i - 1, t);
      if (Math.abs(x) <= b[0]) {
        const p = mixv(a, b, (Math.abs(x) - a[0]) / (b[0] - a[0]));
        return [x, p[1] + 0.009, p[2] + 0.008];
      }
    }
  };
  for (const [x0, x1] of [
    [0.64, 0],
    [0, -0.54],
  ])
    for (let k = 0; k < 4; k++) {
      const B = u => G(mix(x0, x1, u), 0.035 + 0.06 * u);
      tube(m, B(k / 4), B((k + 1) / 4), 0.007, MAT.black, 5);
    }
  // aerial fin, the highest place of the car
  {
    const f = new Soup(),
      at = (x, y, z) => [x, roofY(x, -1.06 + z) - 0.003 + y, -1.06 + z],
      B = [
        [-0.075, 0.018],
        [-0.045, 0.027],
        [0.02, 0.024],
        [0.078, 0.002],
      ],
      H = [
        [-0.072, 0.099],
        [-0.052, 0.101],
        [-0.01, 0.045],
        [0.078, 0.002],
      ];
    for (let i = 0; i < 3; i++)
      f.both(at(B[i][1], 0, B[i][0]), at(0, H[i][1], H[i][0]), at(0, H[i + 1][1], H[i + 1][0]), at(B[i + 1][1], 0, B[i + 1][0]), MAT.black);
    f.tri(at(0.018, 0, -0.075), at(-0.018, 0, -0.075), at(0, 0.099, -0.072), MAT.black);
    f.into(m, 30);
  }
  lettering(m);
  badges(m);
  lightBar(m);
  return m;
}

/** 17 inch alloy with ten slim blades in pairs, 215/55 tyre */
export function wheel() {
  const t = new Mesh(),
    L = (p, n, [mat, col, e]) => t.lathe([0, 0, 0], p, n, col, mat, e),
    FACE = MAT.alloy,
    SHADE = [M.METAL, [0.05, 0.052, 0.056], [0, 0]];
  L(
    [
      [0.2, -0.1],
      [0.28, -0.1075],
      [0.316, -0.1],
      [R, -0.078],
      [R, -0.03],
      [R - 0.005, -0.027],
      [R - 0.005, -0.02],
      [R, -0.017],
      [R, 0.017],
      [R - 0.005, 0.02],
      [R - 0.005, 0.027],
      [R, 0.03],
      [R, 0.078],
      [0.317, 0.098],
      [0.282, 0.1075],
      [0.24, 0.105],
      [0.226, 0.094],
    ],
    44,
    MAT.tyre,
  );
  L(
    [
      [0.226, 0.094],
      [0.223, 0.1],
      [0.214, 0.098],
      [0.208, 0.075],
      [0.2, 0],
      [0.2, -0.05],
    ],
    44,
    FACE,
  );
  L(
    [
      [0.2, -0.03],
      [0, -0.03],
    ],
    24,
    MAT.dark,
  );
  L(
    [
      [0.15, 0.004],
      [0, 0.004],
    ],
    28,
    MAT.grey,
  );
  L(
    [
      [0.06, 0.03],
      [0.057, 0.062],
      [0.048, 0.07],
      [0.03, 0.072],
      [0.028, 0.076],
      [0, 0.078],
    ],
    24,
    FACE,
  );
  for (let k = 0; k < 10; k++) {
    const b = (Math.floor(k / 2) / 5) * 2 * Math.PI + (k % 2 ? 0.19 : -0.19) * 1.25,
      turn = k % 2 ? -0.1 : 0.1;
    const st = [
        [0.04, 0.012, 0.064, turn],
        [0.1, 0.0135, 0.074, turn * 0.35],
        [0.16, 0.018, 0.081, 0],
        [0.214, 0.025, 0.088, 0],
      ],
      X = [
        [1, -0.045],
        [1, -0.006],
        [0.55, 0],
        [-0.55, 0],
        [-1, -0.006],
        [-1, -0.045],
      ];
    const p = (j, [q, dy]) => {
      const [r, w, y, o] = st[j],
        d = [Math.cos(b + o), Math.sin(b + o)];
      return [d[0] * r - d[1] * w * q, y + dy, d[1] * r + d[0] * w * q];
    };
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 5; i++) {
        const [mat, col, e] = i % 4 ? FACE : SHADE;
        t.quad(p(j, X[i]), p(j + 1, X[i]), p(j + 1, X[i + 1]), p(j, X[i + 1]), null, col, mat, e);
      }
  }
  t.box([-0.03, 0, 0.1], [0.06, 0.03, 0.06], MAT.grey[1], M.METAL, [0, 0]);
  return wheelFrom(t);
}

// ---- front doors, see doors.mjs
const MIRROR = (() => {
  const s = new Soup(),
    k = p =>
      p
        .slice(0, 3)
        .map(v => Math.round(Math.abs(v) * 1e4))
        .join();
  mirrors(s);
  const set = new Set(s.t.flatMap(t => t.p.map(k))),
    [a, d] = FOOT;
  for (const x of [a[0], a[0] + d[0]]) for (const y of [a[1], a[1] + d[1]]) for (const z of [a[2], a[2] + d[2]]) set.add(k([x, y, z]));
  return p => set.has(k(p));
})();
/** the left front door, for openDoors in doors.mjs */
export const DOORS = {
  outline: [
    [0.9, 0.9],
    [0.925, 0.81],
    [0.945, 0.68],
    [0.94, 0.5],
    [0.915, 0.36],
    [0.87, 0.31],
    [-0.16, 0.31],
    [-0.165, 0.5],
    [-0.215, 0.7],
    [-0.2202, 0.84],
    [-0.2217, 0.9],
    [-0.225, 0.96],
    [-0.2263, 0.972],
    [-0.28, 1.347],
    [-0.1, 1.342],
    [0.14, 1.314],
    [0.33, 1.26],
    [0.5, 1.187],
    [0.7, 1.05],
    [0.8, 0.968],
    [0.84, 0.944],
  ],
  window: WINDOW,
  also: f => f.every(MIRROR),
  min: y => (y < 0.92 ? 0.7 : 0.45),
  hinge: [0.92, 0.87],
  paint: PAINT,
  jamb: 0.03,
  cabin: {
    floor: 0.3,
    roof: 1.36,
    dash: 0.67,
    back: -0.95,
    front: 0.99,
    half: 0.8,
    top: 0.52,
    belt: 0.95,
    trim: TRIM,
    lining: LINING,
    seat: [0.38, 0.42, 0.13],
    wheel: [0.38, 0.88, 0.48],
    line: f =>
      f[0][11] !== M.RUBBER &&
      f.some(v => v[2] > -0.95) &&
      !f.every(v => v[1] < 0.935 && v[2] > 0.8) &&
      !f.every(v => v[1] < 0.96 && v[2] < -0.24) &&
      f.every(v => v[1] < 1.425),
  },
};
/**
 * How much of the front windows is drawn, 0 to 1: through the rest one sees the officers, see `fsMask` in src/scene/model.wgsl. The windows behind them
 * stay dark, because the cabin ends there.
 */
const TINT = 0.3;
export const doors = () => {
  const d = openDoors(body(), DOORS),
    [, pane] = MAT.glass;
  for (const [{ v }, back] of [
    [d.open, 0.1],
    [d.left, -0.275],
    [d.right, -0.275],
  ])
    for (let k = 0; k < v.length; k += 14)
      if (v[k + 11] === M.TGLASS && v[k + 8] === pane[0] && v[k + 9] === pane[1] && v[k + 2] > back) v[k + 12] = TINT;
  return d;
};
