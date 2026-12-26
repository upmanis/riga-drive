// Walls, fences and hedges.
import { M } from '../geom.mjs';
import { isBarrier } from '../osm.mjs';
import { KERB, inside } from '../shared.mjs';
import { roadW } from '../roads-width.mjs';
import { forCars } from '../traffic/open.mjs';
import { tall } from '../tall.mjs';
import { groundT, spans } from '../terrain.mjs';
import { AIRFIELD } from '../airfield.mjs';

/** tile: what the parts of a tile share, see buildTile in ../build-city.mjs */
export function walls(tile) {
  const { Wy, roads, pts, own, midOf, samp, sWater, groundH, mesh, segs, kind, addSeg, num, lowWall } = tile;
  /** The streets that traffic uses. Fences of building sites and the like are often drawn across them, from before or after the street was moved: there they are left out. */
  const driven = roads.filter(w => forCars(w.tags) && w.tags.highway !== 'living_street').map(w => ({ l: pts(w), r: roadW(w.tags) / 2 - 0.4 })),
    inStreet = p =>
      driven.some(({ l, r }) =>
        l.some((b, i) => {
          if (!i) return false;
          const a = l[i - 1],
            dx = b[0] - a[0],
            dz = b[1] - a[1],
            t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
          return Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]) < r;
        }),
      );
  const highOf = (w, a) => num(w.tags.height) || (lowWall(a) ?? { hedge: 1, fence: 1.1 }[w.tags.barrier] ?? 2);
  /** what is left of a wall from a to b beside the streets */
  const beside = (a, b) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2)),
      at = k => (k === n ? b : [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]),
      out = [];
    let from = -1;
    for (let k = 0; k <= n + 1; k++) {
      const ok = k <= n && (!inStreet(at(k)) || spans(...at(k))); /* on another level than the street */
      if (ok && from < 0) from = k;
      if (!ok && from >= 0) {
        if (k - 1 > from) out.push([at(from), at(k - 1)]);
        from = -1;
      }
    }
    return out;
  };
  const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01;
  /** where the side of a wall of half thickness 1 meets that of the next piece at point i of its line; null where it ends */
  function corner(l, i) {
    const n = l.length,
      ring = n > 3 && same(l[0], l[n - 1]),
      p = i ? l[i - 1] : ring ? l[n - 2] : null,
      q = i + 1 < n ? l[i + 1] : ring ? l[1] : null;
    if (!p || !q) return null;
    const side = (a, b) => {
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [(a[1] - b[1]) / d, (b[0] - a[0]) / d];
      },
      s = side(p, l[i]),
      t = side(l[i], q),
      k = 1 + s[0] * t[0] + s[1] * t[1];
    return k < 0.35 ? null : [(s[0] + t[0]) / k, (s[1] + t[1]) / k];
  }
  for (const w of Wy.values())
    if (isBarrier(w) && !AIRFIELD.fenceWays.includes(w.id) /* see streets/airfield.mjs */) {
      const l = pts(w);
      let way = 0;
      for (let i = 0; i + 1 < l.length; i++) {
        if (i) way += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
        if (!own(midOf(l[i], l[i + 1])) || !inside(l[i]) || !inside(l[i + 1]) || spans(...midOf(l[i], l[i + 1])) /* a bridge has its own railing */) continue;
        for (const [a, b] of beside(l[i], l[i + 1])) {
          const Lw = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (Lw < 0.2) continue;
          addSeg(a, b);
          kind(segs, tall(w.tags.barrier === 'fence' ? 1 : w.tags.barrier === 'hedge' ? 3 : 0, highOf(w, a)));
          if (samp(sWater, ...a) > -2.4 && samp(sWater, ...b) > -2.4 && Lw > 6) continue;
          const nsub = Math.ceil(Lw / (w.tags.barrier === 'hedge' ? 1.2 : 2.5)),
            ends = [same(a, l[i]) ? corner(l, i) : null, same(b, l[i + 1]) ? corner(l, i + 1) : null];
          for (let q = 0; q < nsub; q++)
            wallPiece(
              w,
              [a[0] + ((b[0] - a[0]) * q) / nsub, a[1] + ((b[1] - a[1]) * q) / nsub],
              [a[0] + ((b[0] - a[0]) * (q + 1)) / nsub, a[1] + ((b[1] - a[1]) * (q + 1)) / nsub],
              [q ? undefined : ends[0], q + 1 < nsub ? undefined : ends[1]],
              way + (Lw * q) / nsub,
            );
        }
      }
    }
  /** height of a bridge deck at its edge, not of the slope beside it */
  function deckY(x, z) {
    let h = -9;
    for (let a = -1.6; a < 2; a += 0.8) for (let b = -1.6; b < 2; b += 0.8) h = Math.max(h, groundT(x + a, z + b));
    return h + KERB;
  }
  /** from: metres along the line, for the pattern; ends: the sides at a and at b from corner(), null for an end that shows, undefined inside a straight piece */
  function wallPiece(w, a, b, ends, from = 0) {
    {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const hedge = w.tags.barrier === 'hedge',
        fence = w.tags.barrier === 'fence';
      const th = hedge ? 0.38 : 0.12,
        H = highOf(w, a),
        u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      const sides = [a, b].map((p, i) => (!fence && ends?.[i]) || [-u[1], u[0]]),
        /** clipped by hand: its top is not quite level */
        rough = p => (hedge ? 0.035 * Math.sin(p[0] * 2.3 + p[1] * 1.1) + 0.03 * Math.sin(p[0] * 0.9 - p[1] * 3.1) : 0),
        [ya, yb] = [a, b].map(p => (samp(sWater, ...p) > -5 ? deckY(...p) : groundH(...p))),
        foot = p => Math.min(...[-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => groundT(p[0] + i, p[1] + j)))) - 0.3;
      /** a point of the outline: at the end p, s half thicknesses to the side, y above the ground */
      const at = (p, s, y) => {
        const v = sides[+(p === b)];
        return [p[0] + v[0] * s, y < 0 ? foot(p) : (p === a ? ya : yb) + y + (y > H - 0.2 ? rough(p) : 0), p[1] + v[1] * s];
      };
      const wallQ = (y0, y1, m, c, tt) => {
        // the outline from one foot over the top to the other; a hedge has rounded shoulders and leans in a little
        const line = hedge
            ? [[tt, y0], [tt, y1 * 0.45], [tt * 0.93, y1 - 0.12], [tt * 0.66, y1], [-tt * 0.66, y1], [-tt * 0.93, y1 - 0.12], [-tt, y1 * 0.45], [-tt, y0]]
            : [[tt, y0], [tt, y1], [-tt, y1], [-tt, y0]],
          n = line.length;
        let run = y0;
        for (let k = 0; k + 1 < n; k++) {
          const [p, q] = [line[k], line[k + 1]],
            to = run + Math.hypot(q[0] - p[0], q[1] - p[1]);
          mesh.quad(at(a, ...p), at(b, ...p), at(b, ...q), at(a, ...q), [[from, run], [from + L, run], [from + L, to], [from, to]], c, m);
          run = to;
        }
        if (fence) return;
        for (const [e, i] of [[a, 1], [b, 0]])
          if (ends?.[1 - i] === null)
            for (let k = 0; k < n / 2 - 1; k++) {
              const [p, q] = [line[k], line[k + 1]],
                r = [at(e, -p[0], p[1]), at(e, ...p), at(e, ...q), at(e, -q[0], q[1])],
                uv = [[-p[0], p[1]], p, q, [-q[0], q[1]]];
              if (i) mesh.quad(...r, uv, c, m);
              else mesh.quad(r[1], r[0], r[3], r[2], [uv[1], uv[0], uv[3], uv[2]], c, m);
            }
      };
      if (fence) {
        wallQ(H - 0.06, H, M.METAL, [0.04, 0.045, 0.045], 0.025);
        wallQ(0.15, 0.2, M.METAL, [0.04, 0.045, 0.045], 0.02);
        for (let s = 0; s < L; s += 0.28) {
          const x = a[0] + u[0] * s,
            z = a[1] + u[1] * s,
            y = groundH(x, z);
          mesh.box([x - 0.012, y, z - 0.012], [0.024, H, 0.024], [0.04, 0.045, 0.045], M.METAL, undefined, 'xXzZ');
        }
      } else wallQ(-0.4, H, hedge ? M.HEDGE : M.STONE, hedge ? [0.07, 0.125, 0.03] : [0.5, 0.47, 0.42], th);
    }
  }
  return { deckY };
}
