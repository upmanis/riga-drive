// The turban of the bicycle courier, for avatars.mjs: a long cloth wound round the head of an avatar, in turns that rise from the ears and meet over
// the forehead. The game dyes it.
import { unit } from './matrix.mjs';

/** turns of the cloth that can be seen, and points across each of them, from its lower edge up */ const LAYERS = 8;
const ACROSS = [0, 0.04, 0.12, 0.35, 0.65, 0.88, 0.99];
/** how thick the edge of one is, m */ const EDGE = 0.0026;
/** points round the head, and on the crown above the turns */ const ROUND = 84;
const CROWN = 22;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

/** The head without the cap that this avatar wears, which has a place of its own low in the picture. */
export const bare = face => face.filter(t => t.v.some(v => v.uv[1] < 0.62 || v.p[1] < 1.735));

/** `face`: the triangles of the head; the hair under the turban is pressed flat, so that none of it looks out. */
export function turban(face, bone, slot) {
  const heads = new Set(face.flatMap(t => t.v));
  const ring = [...heads].filter(v => Math.abs(v.p[1] - 1.72) < 0.012);
  const [x0, x1, z0, z1] = [0, 2].flatMap(r => [Math.min(...ring.map(v => v.p[r])), Math.max(...ring.map(v => v.p[r]))]);
  const [cx, cz, wide, deep] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2];
  /** height of the rim: over the brows, the ears and the nape */
  const rim = a => 1.713 - 0.012 * smooth(0.5, 1.5, Math.abs(a)) - 0.088 * smooth(1.75, 2.9, Math.abs(a));
  const TOP = 1.86;
  /** how far up the turns reach: they rise from the ears, spread, and meet over the forehead and behind */
  const reach = a => 0.5 + 0.38 * Math.max(0, 1 - Math.hypot(a, 0.06) / 1.55) + 0.22 * smooth(1.6, 3.1, Math.abs(a));
  /** a: round the head, 0 in front, to his left; n: 0 to LAYERS on the turns, up to one more on the crown */
  const at = (a, n) => {
    const low = rim(a);
    const crown = Math.max(0, n - LAYERS);
    const part = crown ? 1 : n % 1;
    // the turns are not all as wide, and slant one way and the other, so that they cross over the forehead
    const uneven = Math.sin(a) * 0.42 * Math.sin(n * 2.4) + 0.3 * Math.sin(n * 1.7 + 1) + 0.12 * Math.sin(a * 2 + n * 2.1);
    const level = Math.max(0, n + uneven * Math.sin((Math.PI * Math.min(n, LAYERS)) / LAYERS));
    const h = crown ? mix(reach(a), 0.999, Math.sin((crown * Math.PI) / 2)) : (level / LAYERS) * reach(a);
    // full above the ears, and drawn in at the rim
    const out = 0.007 + 0.016 * smooth(0, 0.35, h);
    const lip = crown ? 0 : EDGE * smooth(0, 0.04, part) * (1 - 0.8 * part);
    // small folds run along the cloth, and gather on the crown
    const fine = 0.0008 * Math.sin(n * 9 + Math.sin(a * 3 + n) * 1.5) * (1 - crown);
    const k = Math.sqrt(1 - h ** 3);
    // the neck is narrower than the skull
    const nape = 0.024 * (1 - smooth(1.645, 1.7, low + (TOP - low) * h));
    const r = out + lip + fine - nape;
    const x = Math.sin(a) * (wide + r) * k;
    const z = Math.cos(a) * (deep + r) * k;
    // over the crown the cloth is laid in pleats, aslant from the forehead to the back
    const pleat = Math.abs(Math.sin(x * 62 + z * 21 + Math.sin(z * 28) * 0.5)) ** 0.6 * 0.0032 * smooth(0, 0.18, crown);
    return [cx + x, low + (TOP - low) * h - lip * 0.4 + pleat, cz + z - 0.008 * h];
  };
  const steps = Array.from({ length: LAYERS }, (_, l) => ACROSS.map(p => l + p)).flat();
  for (let k = 0; k <= CROWN; k++) steps.push(LAYERS + 0.001 + (0.98 * k) / CROWN);
  const grid = steps.map(n =>
    Array.from({ length: ROUND + 1 }, (_, i) => {
      const a = (i / ROUND) * 2 * Math.PI - Math.PI;
      const part = n < LAYERS ? n % 1 : 0.5;
      const near = Math.min(part || 0.02, 1 - part, 0.02);
      const [l, r, u, d] = [at(a - 0.02, n), at(a + 0.02, n), at(a, n + near), at(a, part ? n - near * 0.9 : n)];
      const x = r.map((q, k) => q - l[k]);
      const y = u.map((q, k) => q - d[k]);
      const N = unit([x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]);
      // it is dark under the edge of the next turn
      const t = part < 0.02 ? 0.72 : 1 - 0.24 * smooth(0.7, 1, part);
      return { p: at(a, n), n: N, t, uv: [0, 0], j: [bone, 0, 0, 0], w: [1, 0, 0, 0] };
    }),
  );
  // the rim turns in under itself, down to the skin
  const under = grid[0].map(v => ({ ...v, p: [cx + (v.p[0] - cx) * 0.86, v.p[1] + 0.012, cz + (v.p[2] - cz) * 0.86], n: [0, -1, 0], t: 0.3 }));
  const rows = [under, ...grid];
  const tris = [];
  const tri = (...v) => tris.push({ v, slot, layer: 0 });
  for (let j = 0; j + 1 < rows.length; j++)
    for (let i = 0; i < ROUND; i++) {
      tri(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1]);
      tri(rows[j][i], rows[j + 1][i + 1], rows[j + 1][i]);
    }
  const crown = { ...grid.at(-1)[0], p: [cx, TOP + 0.002, cz - 0.008], n: [0, 1, 0], t: 1 };
  for (let i = 0; i < ROUND; i++) tri(grid.at(-1)[i], grid.at(-1)[i + 1], crown);
  for (const v of heads) {
    const a = Math.atan2(v.p[0] - cx, v.p[2] - cz);
    const f = smooth(rim(a) - 0.002, rim(a) + 0.02, v.p[1]);
    // the hair at the nape lies close, too
    const low = 0.13 * smooth(1.7, 2.3, Math.abs(a)) * smooth(1.5, 1.56, v.p[1]) * (1 - f);
    if (!f && !low) continue;
    const s = 1 - 0.14 * f - low;
    v.p = [cx + (v.p[0] - cx) * s, Math.min(1.82, v.p[1]), cz + (v.p[2] - cz) * s];
  }
  return tris;
}
