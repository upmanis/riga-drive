// Road markings and crossings, tram rails and wires, railway tracks and bridges.
import { M } from '../geom.mjs';
import { CAR } from '../osm.mjs';
import { KERB, inside } from '../shared.mjs';
import { roadW } from '../roads-width.mjs';
import { groundT } from '../terrain.mjs';
import { bridgeOf, buildBridges, deckTails } from '../bridges.mjs';
import { tall } from '../tall.mjs';
import { buildTracks } from '../tracks.mjs';
import { buildTramway, tracksOf } from '../tramway.mjs';

/** tile: what the parts of a tile share, see buildTile in ../build-city.mjs */
export function markings(tile) {
  const {
    N,
    Wy,
    areas,
    roads,
    pts,
    own,
    midOf,
    samp,
    decks,
    under,
    waterAt,
    sRoad,
    sBld,
    sLow,
    sWet,
    groundH,
    lay,
    layLow,
    mesh,
    farMesh,
    put,
    segs,
    circles,
    kind,
    addSeg,
    segL,
    cirL,
    ownLights,
    job,
    bridges,
  } = tile;
  /** A flat band on the ground, cut along the triangles below it so that it follows every bend. */
  function strip(a, b, w, col, mat, o = 0.012, on = lay) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      L = Math.hypot(dx, dz);
    if (L < 0.02) return;
    const u = [dx / L, dz / L],
      n = Math.max(1, Math.ceil(L / 3)),
      side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    for (let k = 0; k < n; k++) {
      const A = [a[0] + (dx * k) / n, a[1] + (dz * k) / n],
        B = [a[0] + (dx * (k + 1)) / n, a[1] + (dz * (k + 1)) / n];
      if (!own(midOf(A, B))) continue;
      const px = (-u[1] * w) / 2,
        pz = (u[0] * w) / 2,
        Q = [
          [A[0] + px, A[1] + pz],
          [B[0] + px, B[1] + pz],
          [B[0] - px, B[1] - pz],
          [A[0] - px, A[1] - pz],
        ],
        done = new Set(),
        xs = Q.map(p => p[0]),
        zs = Q.map(p => p[1]);
      for (let i = Math.floor(Math.min(...xs) / 8); i <= Math.floor(Math.max(...xs) / 8); i++)
        for (let j = Math.floor(Math.min(...zs) / 8); j <= Math.floor(Math.max(...zs) / 8); j++)
          for (const T of on.get(i * 4096 + j) || []) {
            if (done.has(T)) continue;
            done.add(T);
            const t = T.map(p => [p[0], p[2]]),
              ar = side(...t);
            if (Math.abs(ar) < 1e-6) continue;
            let P = Q;
            for (let e = 0; e < 3 && P.length; e++) {
              const p = t[e],
                q = t[(e + 1) % 3],
                out = [],
                d = P.map(r => side(p, q, r) * Math.sign(ar));
              for (let g = 0; g < P.length; g++) {
                const h = (g + 1) % P.length;
                if (d[g] >= 0) out.push(P[g]);
                if (d[g] >= 0 !== d[h] >= 0) {
                  const m = d[g] / (d[g] - d[h]);
                  out.push([P[g][0] + (P[h][0] - P[g][0]) * m, P[g][1] + (P[h][1] - P[g][1]) * m]);
                }
              }
              P = out;
            }
            if (P.length < 3) continue;
            let size = 0;
            for (let g = 1; g + 1 < P.length; g++) size += Math.abs(side(P[0], P[g], P[g + 1]));
            if (size < 1e-4) continue;
            const y = r => {
              const f = side(t[0], r, t[2]) / ar,
                g = side(t[0], t[1], r) / ar;
              return T[0][1] + (T[1][1] - T[0][1]) * f + (T[2][1] - T[0][1]) * g + o;
            };
            const s0 = mesh.n;
            for (const r of P)
              mesh.vert(
                [r[0], y(r), r[1]],
                [0, 1, 0],
                [(r[0] - A[0]) * u[0] + (r[1] - A[1]) * u[1], w / 2 - (r[0] - A[0]) * -u[1] - (r[1] - A[1]) * u[0]],
                col,
                mat,
              );
            for (let g = 1; g + 1 < P.length; g++) mesh.tri(s0, s0 + g, s0 + g + 1);
          }
    }
  }
  const use = new Map();
  for (const w of roads)
    if (CAR.has(w.tags.highway) && w.tags.highway !== 'service')
      w.nodes.forEach((n, i) => use.set(n, (use.get(n) || 0) + (i && i < w.nodes.length - 1 ? 2 : 1)));
  const junctions = [...use].filter(([, c]) => c > 2).map(([n]) => N.get(n).p),
    WHITE = [0.8, 0.8, 0.78];
  let zebras = 0;
  const zebraRows = [],
    crossP = [],
    /** the level a way is on at a place: distance to its kerb, and the ground to draw on */ levelOf = (w, c) =>
      under(w, ...c) ? [sLow ? samp(sLow, ...c) : -4, layLow] : [samp(sRoad, ...c), lay];
  for (const w of roads)
    if (CAR.has(w.tags.highway) && !['service', 'living_street'].includes(w.tags.highway)) {
      const l = pts(w);
      w.nodes.forEach((id, i) => {
        const n = N.get(id);
        if (!n || n.tags.highway !== 'crossing' || n.done || !inside(n.p, 4)) return;
        const mk = n.tags['crossing:markings'] || n.tags.crossing;
        if (mk === 'no' || mk === 'unmarked') return;
        n.done = 1;
        const a = l[Math.max(0, i - 1)],
          b = l[Math.min(l.length - 1, i + 1)],
          d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          t = [(b[0] - a[0]) / d, (b[1] - a[1]) / d],
          // where the lanes of a street are mapped side by side, their crossings share one row of bars
          near = zebraRows.find(({ p, u: [x, z] }) => {
            const [e, f] = [n.p[0] - p[0], n.p[1] - p[1]];
            return Math.abs(t[0] * x + t[1] * z) > 0.8 && Math.abs(e * x + f * z) < 3 && Math.hypot(e, f) < 14;
          }),
          row = near ?? { p: n.p, u: t, done: new Set() },
          { p: mid, u } = row,
          v = [-u[1], u[0]],
          first = Math.round((n.p[0] - mid[0]) * v[0] + (n.p[1] - mid[1]) * v[1]);
        if (!near) zebraRows.push(row);
        crossP.push(n.p);
        if (own(n.p)) zebras++;
        for (let s = -14; s <= 14; s++) {
          const o = s * 1.0,
            c = [mid[0] + v[0] * (first + o), mid[1] + v[1] * (first + o)];
          const [kerb, on] = levelOf(w, c);
          if (Math.abs(o) > roadW(w.tags) / 2 + 0.2 || kerb < 0.3 || row.done.has(first + s)) continue;
          row.done.add(first + s);
          strip([c[0] - u[0] * 1.9, c[1] - u[1] * 1.9], [c[0] + u[0] * 1.9, c[1] + u[1] * 1.9], 0.5, WHITE, M.MARKING, 0.012, on);
        }
      });
    }
  for (const w of roads) {
    const t = w.tags,
      lanes = +t.lanes || (t.highway === 'residential' ? 1 : 2);
    if (!CAR.has(t.highway) || ['service', 'living_street', 'residential'].includes(t.highway) || lanes < 2) continue;
    const l = pts(w),
      W = roadW(t) - 0.7;
    for (let k = 1; k < lanes; k++) {
      const off = -W / 2 + (W * k) / lanes,
        centre = t.oneway !== 'yes' && k === Math.round(lanes / 2);
      let acc = 0;
      for (let i = 0; i + 1 < l.length; i++) {
        const a = l[i],
          b = l[i + 1],
          L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
        const st = centre ? 1.5 : 6,
          dash = centre ? 1.5 : 2;
        for (let s = -(acc % st); s < L; s += st) {
          const s0 = Math.max(0, s),
            s1 = Math.min(L, s + dash);
          if (s1 - s0 < 0.1) continue;
          const m = (s0 + s1) / 2,
            c = [a[0] + u[0] * m - u[1] * off, a[1] + u[1] * m + u[0] * off],
            [kerb, on] = levelOf(w, c);
          if (kerb < 0.8 || junctions.some(j => (j[0] - c[0]) ** 2 + (j[1] - c[1]) ** 2 < 90) || crossP.some(j => (j[0] - c[0]) ** 2 + (j[1] - c[1]) ** 2 < 14))
            continue;
          strip(
            [a[0] + u[0] * s0 - u[1] * off, a[1] + u[1] * s0 + u[0] * off],
            [a[0] + u[0] * s1 - u[1] * off, a[1] + u[1] * s1 + u[0] * off],
            0.12,
            WHITE,
            M.MARKING,
            0.012,
            on,
          );
        }
        acc += L;
      }
    }
  }
  if (job.tile)
    for (const [x, z] of buildTramway({
      mesh,
      lines: tracksOf(Wy.values(), pts),
      own,
      inside,
      strip,
      lowAt: under,
      lay,
      layLow,
      groundT,
      groundH,
      road: (x, z) => samp(sRoad, x, z),
      wall: (x, z) => samp(sBld, x, z),
      water: (x, z) => samp(sWet, x, z),
    })) {
      circles.push(x, z, 0.17);
      kind(circles, 1);
    }
  if (job.tile) buildTracks({ mesh, ways: Wy.values(), pts, own, inside });
  const tails = job.tile ? deckTails(roads, pts, decks).discs : [];
  if (job.tile)
    buildBridges({
      osm: { areas, Wy, pts },
      models: bridges,
      mesh,
      far: farMesh,
      put,
      own,
      inside,
      KERB,
      waterAt,
      tail: (x, z) => tails.some(c => Math.hypot(x - c[0], z - c[1]) < c[2]),
      onRoad: (x, z) => samp(sRoad, x, z),
      light: (x, y, z, s = 1) => {
        if (own([x, z])) ownLights.push([x, y, z, s]);
      },
      solid: (a, b, k = 0, level = 0, y = 0, high = 0) => {
        addSeg(a, b);
        kind(segs, tall(k, high));
        if (level) segL.push([segs.length / 4 - 1, level, y]);
      },
      post: (x, z, r, k = 0, level = 0, y = 0) => {
        circles.push(x, z, r);
        kind(circles, k);
        if (level) cirL.push([circles.length / 3 - 1, level, y]);
      },
    });
  /** bridges whose model brings its own lamps */ const lit = areas.filter(a => bridges[bridgeOf(a.key)]?.lamps === false).map(a => a.rings[0]);
  return { zebras, crossP, lit, strip, levelOf };
}
