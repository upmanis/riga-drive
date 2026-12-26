// Which tree stands in a place: its kind, size, turn and colour, all by chance from its element on the map. tools/steps/furnish.mjs sets the full models by it, far.mjs the simple ones.
import { rng } from '../geom.mjs';
import { areaAt } from '../places.mjs';
import { hash } from '../shared.mjs';

/** along Brīvības and Raiņa bulvāris */
const onBlvd = (x, z, w = 21) => {
  const a = [22, -38],
    u = [0.655, -0.755],
    t = (x - a[0]) * u[0] + (z - a[1]) * u[1],
    d = (x - a[0]) * u[1] - (z - a[1]) * u[0];
  return t > -8 && t < 390 && Math.abs(d + 8) < w;
};
/** what a tree's tags on the map say: 'fir', 'birch' or nothing */
export function species(tags) {
  const name = `${tags.genus ?? ''} ${tags.species ?? ''} ${tags.taxon ?? ''}`;
  if (tags.leaf_type === 'needleleaved' || /Picea|Pinus|Abies|Larix|Thuja/i.test(name)) return 'fir';
  if (/Betula/i.test(name)) return 'birch';
  return /[A-Z]/.test(name) ? 'other' : '';
}
/** tree: { at, x, z, sort: see species, road: metres to the nearest carriageway, wall: to the nearest house, along: the direction the street runs in }. `trunk` is the size that its collider has. */
export function treeLook({ at, x, z, sort, road, wall, along }) {
  const R = rng(hash('tree', ...at)),
    row = onBlvd(x, z),
    area = areaAt(x, z)?.treeScale || 1,
    trunk = (row ? 0.92 + R() * 0.16 : 0.75 + R() * 0.5) * area,
    any = R() * 6.28,
    chance = R(),
    tall = R(),
    hue = R(),
    light = R(),
    tint = [0.68 + 0.32 * hue, 0.84 + 0.16 * light, 0.7 + 0.3 * (1 - hue)].map(v => v * (0.76 + 0.24 * light));
  if (sort === 'fir') {
    const s = (0.72 + chance * 0.42) * Math.sqrt(area);
    return { kind: 'treeFir' + (tall < 0.6 ? 0 : 1), trunk, yaw: any, s: [s, s * (0.9 + light * 0.25), s], tint };
  }
  if (sort === 'birch' || (!sort && !row && road > 9 && wall > 6 && chance < 0.08)) {
    const s = 0.8 + tall * 0.3;
    return { kind: 'treeBirch0', trunk, yaw: any, s: [s, s * (0.92 + light * 0.2), s], tint };
  }
  // The trees of one street are cut alike; some streets let theirs grow.
  const street = hash('street trees', Math.floor(x / 140), Math.floor(z / 140)),
    clipped = row || area < 1 || (sort !== 'other' && road < 5 && (wall < 7 || street % 100 < 62));
  if (clipped) {
    const s = (area < 1 ? 0.62 : row ? 0.94 : 0.84) * (0.94 + chance * 0.12),
      kind = row ? 0 : street % 3;
    return { kind: 'treeLime' + (tall < 0.86 ? kind : (kind + 2) % 3), trunk, yaw: along + (light - 0.5) * 0.14 + (hue < 0.5 ? Math.PI : 0), s: [s, s * (0.95 + tall * 0.1), s], tint };
  }
  const s = Math.min(trunk, wall < 5 ? 0.85 : 1.25);
  return { kind: 'tree' + Math.floor(chance * 3.999), trunk, yaw: any, s: [s, Math.max(0.86, s) * (0.8 + tall * 0.42), s], tint };
}
/** The simple version of a tree for the distance: a rounded shape of a few sides. */
const SHAPES = {
  tree: { low: 2.9, wide: 7.2, top: 14.2, w: 4.6, up: 0.72, c: [0.052, 0.082, 0.027] },
  treeLime: { low: 2.8, wide: 4.6, top: 9.9, w: 2.9, up: 0.92, c: [0.052, 0.082, 0.027] },
  treeBirch: { low: 3.2, wide: 6.2, top: 14.4, w: 2.4, up: 0.7, c: [0.062, 0.092, 0.032] },
  treeFir: { low: 0.9, wide: 1.9, top: 12.8, w: 2.6, up: 0.55, c: [0.02, 0.034, 0.014] },
};
export function farTree(mesh, material, tree) {
  const { kind, s, yaw, tint } = treeLook(tree),
    { low, wide, top, w, up, c } = SHAPES[kind.replace(/\d$/, '')],
    { x, y, z } = tree,
    R = rng(hash('far tree', ...tree.at)),
    N = 5,
    /* a slice of the crown at height h: the sides are uneven, so that no two trees have the same outline */ ring = (h, r) =>
      Array.from({ length: N }, (_, k) => {
        const a = yaw + ((k + R() * 0.5) / N) * 6.283,
          q = r * (0.85 + R() * 0.3) * s[0];
        return mesh.vert(
          [x + Math.cos(a) * q, y + (h + (R() - 0.5) * 0.9) * s[1], z + Math.sin(a) * q],
          [Math.cos(a) * 0.85, h > wide ? 0.55 : 0.05, Math.sin(a) * 0.85],
          [0, 0],
          c.map((v, j) => v * tint[j] * (h > wide ? 1.12 : 0.74)),
          material,
        );
      }),
    colour = k => c.map((v, j) => v * tint[j] * k),
    A = ring(wide, w),
    B = ring(wide + (top - wide) * 0.62, w * up),
    end = mesh.vert([x, y + top * s[1], z], [0, 1, 0], [0, 0], colour(1.2), material),
    foot = mesh.vert([x, y + low * s[1], z], [0, -1, 0], [0, 0], colour(0.45), material);
  for (let k = 0; k < N; k++) {
    const j = (k + 1) % N;
    mesh.tri(A[k], B[k], B[j]);
    mesh.tri(A[k], B[j], A[j]);
    mesh.tri(B[k], end, B[j]);
    mesh.tri(A[j], foot, A[k]);
  }
}
