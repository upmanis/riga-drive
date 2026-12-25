// The head of the bicycle courier: the skull and the face are those of the people on foot (src/human/head.ts), with a full beard.
// Everything is coloured corner by corner.
// Face coordinates: metres, z forwards, eyes 1.6325 up; `put` brings them to where his head is.
import { M, add, cross, mix, mixv, mul, norm, sub } from './kit.mjs';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  sst = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  bell = (v, w) => Math.exp(-((v / w) ** 2));
const curve = rows => y => {
  const k = clamp(
      rows.findIndex(r => r[0] >= y),
      1,
      rows.length - 1,
    ),
    i = y > rows.at(-1)[0] ? rows.length - 1 : k,
    [a, b] = [rows[i - 1], rows[i]],
    t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  return a.slice(1).map((v, n) => mix(v, b[n + 1], t));
};
/** height; how far forward, half width, half depth */
const SKULL = curve([
  [1.508, 0.047, 0.013, 0.015],
  [1.513, 0.041, 0.029, 0.037],
  [1.523, 0.032, 0.0425, 0.0545],
  [1.54, 0.0215, 0.053, 0.0705],
  [1.565, 0.0135, 0.0615, 0.081],
  [1.58, 0.0105, 0.0655, 0.0855],
  [1.6, 0.008, 0.0685, 0.089],
  [1.62, 0.0052, 0.0715, 0.0922],
  [1.64, 0.003, 0.0735, 0.0945],
  [1.68, -0.001, 0.075, 0.0965],
  [1.71, -0.003, 0.0675, 0.0885],
  [1.732, -0.004, 0.049, 0.066],
]);
const BEARD = curve([
  [1.4515, 0.054, 0.006, 0.008],
  [1.455, 0.052, 0.024, 0.026],
  [1.468, 0.046, 0.041, 0.043],
  [1.485, 0.04, 0.0525, 0.055],
  [1.5015, 0.034, 0.061, 0.0655],
  [1.52, 0.0255, 0.0665, 0.0765],
  [1.5315, 0.0205, 0.0688, 0.0818],
  [1.5545, 0.0135, 0.0715, 0.0878],
  [1.58, 0.0098, 0.0725, 0.0912],
  [1.6, 0.008, 0.0732, 0.0932],
  [1.635, 0.003, 0.0765, 0.0968],
]);

/** how far the face stands out from the plain skull */
function relief(x, y) {
  const ax = Math.abs(x),
    at = (cx, sx, cy, sy) => bell(ax - cx, sx) * bell(y - cy, sy),
    down = clamp((1.64 - y) / 0.045, 0, 1);
  let d = (0.0055 + 0.0185 * down ** 1.25) * sst(1.672, 1.64, y) * sst(1.5815, 1.596, y) * Math.exp(-((ax / (0.0092 + 0.0056 * down)) ** 2));
  d += 0.0024 * at(0, 0.009, 1.5965, 0.007) + 0.0066 * at(0.0142, 0.006, 1.5935, 0.0068);
  d +=
    0.0042 * at(0.029, 0.021, 1.6545, 0.0075) -
    0.0072 * at(0.0315, 0.0155, 1.6365, 0.0105) -
    0.0042 * at(0.0165, 0.006, 1.636, 0.009) +
    0.0052 * at(0.0315, 0.0105, 1.6325, 0.0072);
  d += 0.0046 * at(0.047, 0.016, 1.612, 0.011) - 0.0014 * at(0.047, 0.014, 1.576, 0.014) + 0.0018 * at(0.031, 0.012, 1.6, 0.011);
  return (
    d +
    0.004 * at(0, 0.024, 1.558, 0.02) +
    0.0038 * at(0, 0.0165, 1.5578, 0.0038) +
    0.0052 * at(0, 0.0145, 1.5468, 0.0044) -
    0.003 * at(0, 0.021, 1.5526, 0.0018)
  );
}
/** a point at angle a from the front and height y, `out` metres off the shape */
const on = (shape, a, y, out) => {
  const [cz, rx, rz] = shape(y);
  return [Math.sin(a) * (rx + out), y, cz + Math.cos(a) * (rz + out)];
};
const angle = (x, y) => Math.asin(clamp(x / SKULL(y)[1], -1, 1));
const skinAt = (x, y, out = 0) => {
  const a = angle(x, y);
  return on(SKULL, a, y, relief(x, y) + out);
};

/** A net of corners [place, colour]; `round`: its rows close into rings. */
function net(m, rows, put) {
  const P = rows.map(r => r.map(([p]) => put(p))),
    n = rows.length - 1,
    first = m.n,
    w = rows[0].length;
  for (let i = 0; i <= n; i++)
    for (let k = 0; k < w; k++) {
      const u = sub(P[i][Math.min(k + 1, w - 1)], P[i][Math.max(k - 1, 0)]),
        v = sub(P[Math.min(i + 1, n)][k], P[Math.max(i - 1, 0)][k]),
        p = P[i][k];
      m.vert(p, norm(cross(u, v)), [p[2], p[1]], rows[i][k][1], M.RUBBER, [0, 0]);
    }
  for (let i = 0; i < n; i++)
    for (let k = 0; k + 1 < w; k++) {
      const a = first + i * w + k;
      m.tri(a, a + 1, a + w + 1);
      m.tri(a, a + w + 1, a + w);
    }
}
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, k) => mix(a, b, k / n));
const hair = (a, y) => 0.6 + 0.35 * Math.sin(a * 47 + y * 130) + 0.25 * Math.sin(a * 83 - y * 210);

/** Adds head and beard to a mesh. `skin` and `dark`: the colours of skin and hair. */
export function face(m, put, skin, dark) {
  const red = [skin[0] * 1.05, skin[1] * 0.72, skin[2] * 0.66],
    lip = [skin[0] * 0.8, skin[1] * 0.5, skin[2] * 0.5],
    tone = (x, y) => {
      const ax = Math.abs(x),
        warm = 0.3 * bell(Math.hypot(ax - 0.042, y - 1.603), 0.018) + 0.3 * bell(Math.hypot(x, y - 1.598), 0.013),
        c = mixv(skin, red, warm);
      return mul(
        c,
        (1 - 0.2 * bell(y - 1.62, 0.005) * bell(ax - 0.029, 0.013)) *
          (1 - 0.3 * bell(Math.hypot(ax - 0.0075, y - 1.5865), 0.003)) *
          (1 - 0.12 * bell(y - 1.643, 0.004) * bell(ax - 0.03, 0.014)),
      );
    };
  // the head: a net that is finest in the face and closes at the back
  const turn = range(-Math.PI, Math.PI, 56).map(t => t - 0.62 * Math.sin(t));
  net(
    m,
    [...range(1.508, 1.54, 5), ...range(1.545, 1.66, 34), 1.67, 1.69, 1.71, 1.732].map(y =>
      turn.map(a => {
        const x = Math.sin(a) * SKULL(y)[1],
          front = sst(1.4, 0.9, Math.abs(a));
        return [on(SKULL, a, y, relief(x, y) * front), front > 0 ? mixv(skin, tone(x, y), front) : skin];
      }),
    ),
    put,
  );
  const patch = (nu, nv, f) =>
    net(
      m,
      range(0, 1, nv).map(v =>
        range(-1, 1, nu).map(u => {
          const [x, y, out, col] = f(u, v);
          return [skinAt(x, y, out), col];
        }),
      ),
      put,
    );
  // lips
  const seam = x => 1.5525 + x * x * 2.6;
  patch(12, 6, (u, v) => {
    const x = u * 0.0235,
      w = 1 - u * u,
      y = mix(seam(x) - 0.0082 * w, seam(x) + 0.006 * w, v),
      line = bell(y - seam(x), 0.0011);
    return [x, y, 0.0004, mul(mixv(lip, skin, Math.abs(u) ** 4 * 0.6), 1 - 0.7 * line)];
  });
  for (const s of [1, -1]) {
    // eyes: white, iris, pupil, the dark edge of the lids
    patch(28, 8, (u, v) => {
      const u2 = u * u,
        top = 0.0063 * (1 - u2 * u2 * 0.55 - u2 * 0.45) + u * s * 0.0009,
        low = -0.0038 * (1 - u2) + u * s * 0.0009,
        q = u * 0.0142,
        h = mix(low, top, v),
        r = Math.hypot(q, h - 0.0006);
      let c = mul([0.36, 0.33, 0.3], 0.6 + 0.4 * sst(0.0135, 0.005, Math.abs(q)));
      if (r < 0.0058) c = r < 0.0027 ? [0.004, 0.004, 0.004] : [0.028, 0.012, 0.006];
      return [s * 0.0315 + q, 1.6325 + h, 0.0006, mul(c, v > 0.9 ? 0.08 : v > 0.75 ? 0.5 : 1)];
    });
    // brows
    patch(12, 3, (u, v) => {
      const q = u * s,
        x = 0.0345 + q * 0.0215,
        y = 1.6543 + 0.0036 * (1 - q * q),
        w = mix(0.0042, 0.0018, sst(0.1, 1, q)) * sst(1.02, 0.8, Math.abs(q));
      return [s * x, mix(y - w, y + w, v), v === 0 || v === 1 ? 0.0002 : 0.0016, mul(dark, 0.8 + 0.5 * hair(x * 30, y))];
    });
    // moustache: thick under the nose, its ends run down into the beard
    patch(16, 5, (u, v) => {
      const q = (u + s) / 2,
        x = q * 0.042,
        ax = Math.abs(q),
        mid = mix(1.5685, 1.553, ax ** 1.8),
        w = mix(0.0062, 0.0078, ax);
      return [
        x,
        mix(mid - w, mid + w, v),
        0.0068 * Math.sin(Math.PI * clamp(v, 0.04, 0.96)) * (1 + 0.2 * hair(x * 60, v)) - 0.0004,
        mul(dark, 0.7 + 0.6 * hair(x * 50, v * 0.1)),
      ];
    });
  }
  // beard: from under the lip along the cheeks to the ears, down to a round point
  const edge = curve([
    [0, 1.5405],
    [0.24, 1.5405],
    [0.42, 1.556],
    [0.75, 1.569],
    [1.1, 1.583],
    [1.35, 1.606],
    [1.5, 1.636],
    [1.8, 1.64],
  ]);
  net(
    m,
    range(0, 1, 22).map(t =>
      range(-1.78, 1.78, 48).map(a => {
        const ax = Math.abs(a),
          y = mix(1.4515, edge(ax)[0], t),
          h = hair(a, y),
          rim = sst(0.86, 1, t),
          side = sst(1.62, 1.78, ax),
          out = mix(0.0016 * h, -0.0075, Math.max(rim ** 2, side)) + 0.0035 * sst(1.2, 0.4, ax) * (1 - rim);
        return [on(BEARD, a, y, out), mul(mixv(dark, skin, 0.35 * rim), 0.65 + 0.6 * h)];
      }),
    ),
    put,
  );
}
