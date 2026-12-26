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
  for (const w of Wy.values())
    if (isBarrier(w) && !AIRFIELD.fenceWays.includes(w.id) /* see streets/airfield.mjs */) {
      const l = pts(w);
      for (let i = 0; i + 1 < l.length; i++) {
        if (!own(midOf(l[i], l[i + 1])) || !inside(l[i]) || !inside(l[i + 1]) || spans(...midOf(l[i], l[i + 1])) /* a bridge has its own railing */) continue;
        for (const [a, b] of beside(l[i], l[i + 1])) {
          const Lw = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (Lw < 0.2) continue;
          addSeg(a, b);
          kind(segs, tall(w.tags.barrier === 'fence' ? 1 : w.tags.barrier === 'hedge' ? 3 : 0, highOf(w, a)));
          if (samp(sWater, ...a) > -2.4 && samp(sWater, ...b) > -2.4 && Lw > 6) continue;
          const nsub = Math.ceil(Lw / 2.5);
          for (let q = 0; q < nsub; q++)
            wallPiece(
              w,
              [a[0] + ((b[0] - a[0]) * q) / nsub, a[1] + ((b[1] - a[1]) * q) / nsub],
              [a[0] + ((b[0] - a[0]) * (q + 1)) / nsub, a[1] + ((b[1] - a[1]) * (q + 1)) / nsub],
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
  function wallPiece(w, a, b) {
    {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const hedge = w.tags.barrier === 'hedge',
        fence = w.tags.barrier === 'fence';
      const th = hedge ? 0.35 : 0.12,
        H = highOf(w, a),
        u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L],
        v = [-u[1] * th, u[0] * th];
      const wallQ = (y0, y1, m, c, tt) => {
        const vv = [-u[1] * tt, u[0] * tt],
          [ya, yb] = [a, b].map(p => (samp(sWater, ...p) > -5 ? deckY(...p) : groundH(...p))),
          foot = p => Math.min(...[-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => groundT(p[0] + i, p[1] + j)))) - 0.3,
          low = p => (p === a ? foot(a) : foot(b)),
          P4 = (p, s, y, g) => [p[0] + vv[0] * s, y < 0 ? low(p) : g + y, p[1] + vv[1] * s];
        mesh.quad(
          P4(a, 1, y0, ya),
          P4(b, 1, y0, yb),
          P4(b, 1, y1, yb),
          P4(a, 1, y1, ya),
          [
            [0, y0],
            [L, y0],
            [L, y1],
            [0, y1],
          ],
          c,
          m,
        );
        mesh.quad(
          P4(b, -1, y0, yb),
          P4(a, -1, y0, ya),
          P4(a, -1, y1, ya),
          P4(b, -1, y1, yb),
          [
            [0, y0],
            [L, y0],
            [L, y1],
            [0, y1],
          ],
          c,
          m,
        );
        mesh.quad(
          P4(a, 1, y1, ya),
          P4(b, 1, y1, yb),
          P4(b, -1, y1, yb),
          P4(a, -1, y1, ya),
          [
            [0, 0],
            [L, 0],
            [L, tt],
            [0, tt],
          ],
          c,
          m,
        );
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
      } else wallQ(-0.4, H, hedge ? M.HEDGE : M.STONE, hedge ? [0.13, 0.16, 0.07] : [0.5, 0.47, 0.42], th);
    }
  }
  return { deckY };
}
