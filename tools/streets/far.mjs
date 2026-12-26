// The tile as seen from more than half a kilometre away.
import { M, inPoly, norm } from '../geom.mjs';
import { lowT, spans, waterLevel } from '../terrain.mjs';
import { PLACE as PL } from '../places.mjs';

const MON = PL.monument;

/** tile: what the parts of a tile share, see buildTile in ../build-city.mjs */
export function farTile(tile, trees) {
  /** Squares that are all water shine like water from afar too. They lie a hand above the coloured ground, in strips. */
  function openWater(x0, z0, nx, nz, S) {
    const inside = (x, z) => [0, 1].every(a => [0, 1].every(b => samp(sWet, x + a * S, z + b * S) > 0));
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const z = z0 + j * S,
          from = i;
        while (i < nx && inside(x0 + i * S, z)) i++;
        if (i === from) continue;
        const [a, b] = [x0 + from * S, x0 + i * S],
          of = areas.filter(w => w.tags.natural === 'water' && inPoly(w.rings[0], (a + b) / 2, z + S / 2)),
          y = Math.max(...of.map(w => waterLevel(w.key))) + 0.1,
          e = [of.some(w => w.tags.water === 'river') ? 1 : 0, 0, 0, 0];
        if (!of.length) continue;
        const n = far.n;
        for (const [u, v] of [[a, z + S], [b, z + S], [b, z], [a, z]]) far.vert([u, y, v], [0, 1, 0], [u, v], [0.05, 0.07, 0.06], M.WATER, e);
        far.tri(n, n + 1, n + 2);
        far.tri(n, n + 2, n + 3);
      }
  }
  const { areas, own, samp, sRoad, sGrass, sSett, sWet, smoothH, groundH, farMesh, job, houses } = tile;
  const far = farMesh;
  if (job.tile) {
    const wet = areas.filter(a => a.tags.natural === 'water'),
      level = (x, z) => (samp(sWet, x, z) > 0 ? Math.max(-9, ...wet.filter(a => inPoly(a.rings[0], x, z)).map(a => waterLevel(a.key))) : -9);
    const [cx, cz, cw, ch] = job.core,
      S = 16,
      G = [],
      ground = [
        [0.075, 0.075, 0.078],
        [0.095, 0.11, 0.04],
        [0.07, 0.095, 0.11],
        [0.25, 0.235, 0.21],
        [0.27, 0.26, 0.24],
      ],
      at = (x, z) => (samp(sWet, x, z) > 0 ? 2 : samp(sGrass, x, z) > 0 ? 1 : samp(sRoad, x, z) > 0 ? 0 : samp(sSett, x, z) > 0 ? 3 : 4),
      nx = Math.ceil(cw / S),
      nz = Math.ceil(ch / S);
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const x = Math.min(cx + cw, cx + i * S),
          z = Math.min(cz + ch, cz + j * S),
          c = [0, 0, 0];
        for (const a of [-6, -2, 2, 6])
          for (const b of [-6, -2, 2, 6]) {
            const g = ground[at(Math.min(cx + cw - 1, Math.max(cx, x + a)), Math.min(cz + ch - 1, Math.max(cz, z + b)))];
            for (let k = 0; k < 3; k++) c[k] += g[k] / 16;
          }
        G.push(far.vert([x, Math.max(spans(x, z) ? lowT(x, z) : smoothH(x, z), level(x, z)), z], [0, 1, 0], [0, 0], c, M.FAR));
      }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const a = G[j * (nx + 1) + i],
          b = G[j * (nx + 1) + i + 1],
          c = G[(j + 1) * (nx + 1) + i + 1],
          d = G[(j + 1) * (nx + 1) + i];
        far.tri(a, c, b);
        far.tri(a, d, c);
      }
    openWater(cx, cz, nx, nz, S);
    for (const { r, y0, y1, top, wall, roof, point } of houses.rest.shells) {
      const n = r.length,
        c = r.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]),
        bulge = r.every((p, i) => {
          const q = r[(i + 1) % n],
            o = r[(i + 2) % n];
          return (q[0] - p[0]) * (o[1] - q[1]) - (q[1] - p[1]) * (o[0] - q[0]) > -0.5;
        }),
        k = point ? 0 : 0.45,
        up = top - y1 > 0.4 && bulge,
        lid = up ? top : y1 + Math.max(0, top - y1) * 0.6; // a flat top at mid-roof height where the outline is too crooked for a sloping one, closed at the sides
      let u = 0;
      for (let i = 0; i < n; i++) {
        const p = r[i],
          q = r[(i + 1) % n],
          L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (L < 0.3) continue;
        far.quad(
          [q[0], y0, q[1]],
          [p[0], y0, p[1]],
          [p[0], y1, p[1]],
          [q[0], y1, q[1]],
          [
            [u + L, 0],
            [u, 0],
            [u, y1 - y0],
            [u + L, y1 - y0],
          ],
          wall,
          M.FARWALL,
        );
        u += L;
        if (up) {
          const s = a => [c[0] + (a[0] - c[0]) * k, c[1] + (a[1] - c[1]) * k],
            [a, b] = [s(p), s(q)];
          far.quad([q[0], y1, q[1]], [p[0], y1, p[1]], [a[0], top, a[1]], [b[0], top, b[1]], null, roof, M.FAR);
        } else if (lid > y1) far.quad([q[0], y1, q[1]], [p[0], y1, p[1]], [p[0], lid, p[1]], [q[0], lid, q[1]], null, roof, M.FAR);
      }
      if (!up || !point) {
        const s = up ? k : 1;
        far.polygon([r.map(p => [c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s])], lid, roof, M.FAR);
      }
    }
    for (const { x, z, y } of trees) {
      const w = 3.1,
        h = 10.5,
        P = [
          [0, -w],
          [w, 0],
          [0, w],
          [-w, 0],
        ].map(([a, b]) => [x + a, y + 6, z + b]),
        C = [0.15, 0.105, 0.075];
      for (let i = 0; i < 4; i++) {
        const a = P[i],
          b = P[(i + 1) % 4],
          n = norm([a[0] + b[0] - 2 * x, 1.6, a[2] + b[2] - 2 * z]),
          V = q => far.vert(q, n, [0, 0], C, M.FAR);
        far.tri(V(b), V(a), V([x, y + h, z]));
        far.tri(V(a), V(b), V([x, y + 1.6, z]));
      }
    }
    if (own(MON)) far.box([MON[0] - 1.3, groundH(...MON), MON[1] - 1.3], [2.6, 40, 2.6], [0.42, 0.4, 0.36], M.FAR);
  }
  return far;
}
