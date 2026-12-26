// Where hair is painted on the picture of a head, for pictures.mjs: on the skull, and brows and beards. It is found by its colour: each point is
// compared with the cheeks and with the hair above the ears. All heads of the avatars have the same net, so these places are the same on all of them.

/** shares of the picture: left, top, right, bottom */
const CHEEKS = [[0.4, 0.36, 0.44, 0.41], [0.56, 0.36, 0.6, 0.41], [0.46, 0.21, 0.54, 0.24]];
const ABOVE_EARS = [[0.05, 0.22, 0.14, 0.36], [0.86, 0.22, 0.95, 0.36]];
/** the mouth and the eye */
const INSIDE = (u, v) => v > 0.6 && (u < 0.125 || (u < 0.21 && v > 0.77) || (u < 0.355 && v > 0.855));

/** what the place says: blond hair is like skin on the skull and in a knot, and the shade under a chin is like dark hair */
function likely(u, v) {
  const aside = Math.abs(u - 0.5);
  const skull = smooth(0, 0.06, aside - Math.max(0, v - 0.08) * 0.95) * smooth(0.36, 0.3, v);
  const besideNeck = u - 0.5 - 0.2 + (v - 0.66) * 0.8;
  const knot = smooth(0, 0.04, besideNeck) * smooth(0.6, 0.68, v);
  const throat = smooth(0.26, 0.2, aside) * smooth(0.43, 0.47, v) * smooth(0.02, -0.02, besideNeck) * smooth(0.92, 0.84, v);
  return 0.42 * Math.max(skull, knot) - 0.42 * throat;
}
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** evened out over 2 * wide + 1 points each way */
function even(from, size, wide) {
  for (const step of [1, size]) {
    const to = new Float32Array(from.length);
    const other = step === 1 ? size : 1;
    for (let k = 0; k < size; k++) {
      let sum = 0;
      const at = n => from[k * other + Math.max(0, Math.min(size - 1, n)) * step];
      for (let n = -wide; n <= wide; n++) sum += at(n);
      for (let n = 0; n < size; n++) {
        to[k * other + n * step] = sum / (2 * wide + 1);
        sum += at(n + wide + 1) - at(n - wide);
      }
    }
    from = to;
  }
  return from;
}
/** how light, how red against green, how yellow against blue */
function tones({ d, size }) {
  const o = [0, 1, 2].map(() => new Float32Array(size * size));
  for (let k = 0; k < size * size; k++) {
    const [r, g, b] = d.subarray(k * 4, k * 4 + 3);
    const s = r + g + b + 24;
    o[0][k] = Math.log2(s / 400);
    o[1][k] = ((r - g) / s) * 6;
    o[2][k] = ((g - b) / s) * 6;
  }
  return o.map(l => even(l, size, Math.max(1, Math.round(size / 700))));
}
/** For each point of the picture of a head how much of it is hair, 0 to 1. `metal`: what shines like jewellery is none. */
export function hairOf(p, metal) {
  const { size } = p;
  const T = tones(p);
  const kind = places =>
    T.map(l => {
      const all = [];
      for (const [u0, v0, u1, v1] of places)
        for (let y = Math.floor(v0 * size); y < v1 * size; y += 2) for (let x = Math.floor(u0 * size); x < u1 * size; x += 2) all.push(l[y * size + x]);
      const mean = all.reduce((a, b) => a + b, 0) / all.length;
      return [mean, Math.sqrt(all.reduce((a, b) => a + (b - mean) ** 2, 0) / all.length)];
    });
  const [skin, hair] = [kind(CHEEKS), kind(ABOVE_EARS)];
  const o = new Float32Array(size * size);
  for (let k = 0; k < size * size; k++) {
    const [u, v] = [(k % size) / size, Math.floor(k / size) / size];
    if (INSIDE(u, v) || metal(k) > 0.95) continue;
    // where between the two it is, each tone counting the more the better it tells them apart
    let n = 0;
    let sum = 0;
    T.forEach((l, c) => {
      const far = hair[c][0] - skin[c][0];
      const w = far / (skin[c][1] ** 2 + hair[c][1] ** 2 + 0.01);
      n += w * (l[k] - skin[c][0]);
      sum += w * far;
    });
    o[k] = smooth(0.3, 0.65, n / sum + likely(u, v));
  }
  return even(o, size, 1);
}
/** How oily skin is, from the picture of its shine: some of these are much darker than others, so that each is measured by its own face. */
export function oilOf(shine, size) {
  const face = [];
  for (let y = Math.floor(0.2 * size); y < 0.45 * size; y += 3) for (let x = Math.floor(0.36 * size); x < 0.64 * size; x += 3) face.push(shine(y * size + x));
  face.sort((a, b) => a - b);
  const [low, high] = [0.1, 0.93].map(q => face[Math.floor(face.length * q)]);
  return k => {
    const [u, v] = [(k % size) / size, Math.floor(k / size) / size];
    const own = shine(k);
    return INSIDE(u, v) ? own : 0.75 * smooth(low - 0.3 * (high - low), high, own) + 0.25 * smooth(high, high * 2, own);
  };
}
/** What the blue of the relief of a head tells, read by `pictured` in people.wgsl: 0 is hair, from .5 on it is skin, the more the oilier. */
export function coat(p, shine) {
  const hair = hairOf(p, shine);
  const oil = oilOf(shine, p.size);
  return k => (1 - hair[k]) * (0.5 + 0.5 * Math.min(1, oil(k)));
}
