// The sides of bridges, everything that stands on the pavements, the Laima clock and the Freedom Monument.
import { M, area, norm } from '../geom.mjs';
import * as U from '../furniture.mjs';
import { Face } from '../face.mjs';
import { CAR } from '../osm.mjs';
import { inside } from '../shared.mjs';
import { tall } from '../tall.mjs';
import { groundT } from '../terrain.mjs';
import { bridgeOf } from '../bridges.mjs';
import { PLACE as PL } from '../places.mjs';

const MON = PL.monument;

/** tile: what the parts of a tile share, see buildTile in ../build-city.mjs */
export function furniture(tile, crossP, deckY) {
  const { N, areas, roads, pts, own, midOf, samp, maskAt, mRoad, sRoad, sWater, sBld, groundH, mesh, put, segs, circles, kind, addSeg, log, job } = tile;
  for (const a of areas)
    if (a.tags.man_made === 'bridge' && !bridgeOf(a.key)) {
      // the sides of a bridge: a wall just outside the deck and a ledge on top, or the bare step in the ground would show
      const r = a.rings[0],
        out = Math.sign(area(r));
      for (let i = 0; i < r.length; i++) {
        const p = r[i],
          q = r[(i + 1) % r.length],
          L = Math.hypot(q[0] - p[0], q[1] - p[1]),
          n = Math.max(1, Math.round(L));
        if (L < 0.2) continue;
        const N = [((q[1] - p[1]) / L) * out, (-(q[0] - p[0]) / L) * out],
          C = [0.42, 0.4, 0.36];
        for (let k = 0; k < n; k++) {
          const [A, B] = [k / n, (k + 1) / n].map(t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]),
            m = midOf(A, B);
          if (!own(m) || samp(sWater, ...m) < -4) continue;
          const at = (e, d, y) => [e[0] + N[0] * d, y, e[1] + N[1] * d],
            ya = deckY(...A) + 0.01,
            yb = deckY(...B) + 0.01,
            lo = Math.min(...[A, B].flatMap(e => [1.5, 2.6].map(d => groundT(e[0] + N[0] * d, e[1] + N[1] * d)))) - 0.3,
            u = (L * k) / n,
            v = (L * (k + 1)) / n;
          if (Math.max(ya, yb) - lo < 0.7) continue;
          for (const [e, g, h, w, s, t] of [
            [A, B, ya, yb, u, v],
            [B, A, yb, ya, v, u],
          ]) {
            mesh.quad(
              at(e, 1.25, lo),
              at(g, 1.25, lo),
              at(g, 1.25, w),
              at(e, 1.25, h),
              [
                [s, 0],
                [t, 0],
                [t, w - lo],
                [s, h - lo],
              ],
              C,
              M.STONE,
            );
            if (samp(sRoad, ...m) < -1)
              mesh.quad(
                at(e, -0.8, h),
                at(g, -0.8, w),
                at(g, 1.25, w),
                at(e, 1.25, h),
                [
                  [s, 0],
                  [t, 0],
                  [t, 2],
                  [s, 2],
                ],
                C,
                M.STONE,
              );
          }
        }
      }
    }
  {
    // bridge parapets: follow the water edge wherever a bridge deck meets it
    for (const a of areas)
      if (a.tags.man_made === 'bridge' && !bridgeOf(a.key)) {
        const r = a.rings[0];
        for (let i = 0; i < r.length; i++) {
          const p = r[i],
            q = r[(i + 1) % r.length],
            L = Math.hypot(q[0] - p[0], q[1] - p[1]);
          for (let s = 0; s < L; s += 1) {
            const x = p[0] + ((q[0] - p[0]) * s) / L,
              z = p[1] + ((q[1] - p[1]) * s) / L;
            if (!own([x, z])) continue;
            const w = samp(sWater, x, z);
            if (w > -2.5 && samp(sRoad, x, z) < -0.4 && !maskAt(mRoad, x, z)) {
              const yaw = Math.atan2(q[0] - p[0], q[1] - p[1]) + Math.PI / 2;
              put('rail', x, deckY(x, z), z, yaw);
              circles.push(x, z, 0.5);
              kind(circles, tall(1, 1));
            }
          }
        }
      }
  }
  {
    // signs, planters and trolleybus wires around Brīvības bulvāris
    const grad = (x, z) => norm([samp(sRoad, x + 0.7, z) - samp(sRoad, x - 0.7, z), 0, samp(sRoad, x, z + 0.7) - samp(sRoad, x, z - 0.7)]);
    const kerbside = (x, z, side) => {
      for (let k = 0; k < 60; k++) {
        const s = samp(sRoad, x, z);
        if (s < -0.45 && s > -1.3) return samp(sBld, x, z) < -0.4 ? [x, z] : null;
        if (s > 1.2 || s === 4) {
          x += side[0] * 0.5;
          z += side[1] * 0.5;
        } else {
          const g = grad(x, z),
            w = s > -0.45 ? -0.2 : 0.2;
          x += g[0] * w;
          z += g[2] * w;
        }
      }
      return null;
    };
    const stand = (kind, p, yaw) => {
      if (!p || !inside(p, 3)) return;
      put(kind, p[0], groundH(...p), p[1], yaw);
      circles.push(p[0], p[1], 0.12);
    };
    for (const c of crossP)
      if (own(c) && Math.hypot(c[0] - 90, c[1] + 90) < 190) {
        let b = null;
        for (const w of roads) {
          if (b || !CAR.has(w.tags.highway)) continue;
          const l = pts(w);
          for (let i = 0; i + 1 < l.length; i++)
            if (Math.hypot(l[i][0] - c[0], l[i][1] - c[1]) < 0.1) {
              const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) || 1;
              b = [(l[i + 1][0] - l[i][0]) / L, (l[i + 1][1] - l[i][1]) / L];
              break;
            }
        }
        if (b) stand('sgCross', kerbside(c[0] - b[0] * 2.6, c[1] - b[1] * 2.6, [-b[1], b[0]]), Math.atan2(-b[0], -b[1]));
      }
    {
      const D = [0.655, -0.755],
        up = Math.atan2(D[0], D[1]),
        dn = up + Math.PI; // up = away from the monument
      if (own([101, -99])) {
        stand('sgNoEntry', kerbside(101, -99, [-0.755, -0.655]), up);
        stand('sgNoEntry', kerbside(30, -50, [0.755, 0.655]), dn);
        stand('sgNoStop', kerbside(94, -134, [-0.755, -0.655]), up);
        stand('sgOneway', kerbside(124, -113, [0.755, 0.655]), dn);
      }
    }
    for (const n of N.values())
      if (n.tags.highway === 'bus_stop' && own(n.p) && inside(n.p, 6)) {
        const p = kerbside(...n.p, [0, 1]);
        if (p) {
          const g = grad(...p);
          const name = n.tags.name,
            ok = U.hasBusStop(name);
          if (!ok) log('no name plate in signs.json for bus stop', name, n.id);
          stand(ok ? 'sgBus:' + name : 'sgBus', p, Math.atan2(g[2], -g[0]));
        }
      }
    for (let k = -2; k <= 2; k++) {
      const p = [94 + k * 2.4 * 0.755, -107 + k * 2.4 * 0.655];
      if (own(p) && samp(sRoad, ...p) < -1) {
        put('planter', p[0], groundH(...p), p[1], k, [1, 1, 1]);
        circles.push(p[0], p[1], 0.68);
        kind(circles, tall(0, 0.8));
      }
    }
    const seg = (a, b, y, r = 0.013) =>
      own(midOf(a, b)) && mesh.tube([a[0], groundT(...a) + y, a[1]], [b[0], groundT(...b) + y, b[1]], r, r, 4, [0.035, 0.035, 0.037], M.METAL);
    for (const w of roads)
      if (w.tags.name === 'Brīvības bulvāris') {
        const l = pts(w);
        let run = job.run[w.id];
        /* poles stand 25 m apart, counted along the whole street */ for (let i = 0; i + 1 < l.length; i++) {
          const a = l[i],
            b = l[i + 1],
            L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (L < 1) continue;
          const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L],
            v = [-u[1], u[0]];
          for (const o of [1.6, 2.2, -1.8, -1.2]) seg([a[0] + v[0] * o, a[1] + v[1] * o], [b[0] + v[0] * o, b[1] + v[1] * o], 5.75);
          for (let s = 25 - run; s < L; s += 25)
            if (s > 0) {
              const c = [a[0] + u[0] * s, a[1] + u[1] * s];
              if (!own(c)) continue;
              const p = [c[0] + v[0] * 9, c[1] + v[1] * 9],
                q = [c[0] - v[0] * 9, c[1] - v[1] * 9];
              seg(p, q, 6.15, 0.009);
              for (const o of [1.6, 2.2, -1.8, -1.2]) {
                const e = [c[0] + v[0] * o, c[1] + v[1] * o],
                  t = (9 - o) / 18;
                mesh.tube(
                  [e[0], groundT(...e) + 5.75, e[1]],
                  [e[0], groundT(...p) * (1 - t) + groundT(...q) * t + 6.15, e[1]],
                  0.02,
                  0.02,
                  4,
                  [0.05, 0.05, 0.05],
                  M.METAL,
                );
              }
              for (const e of [p, q])
                if (samp(sBld, ...e) < -0.4 && samp(sRoad, ...e) < -0.3) {
                  mesh.lathe(
                    [e[0], groundH(...e), e[1]],
                    [
                      [0.17, 0],
                      [0.17, 0.7],
                      [0.115, 0.8],
                      [0.085, 7.6],
                    ],
                    10,
                    [0.33, 0.34, 0.35],
                    M.METAL,
                  );
                  circles.push(e[0], e[1], 0.17);
                }
            }
          run = (run + L) % 25;
        }
      }
    if (own([103.5, -92.5])) {
      const f = new Face(mesh, [103.5, -92.5], [108.2, -88.4], groundT(105.8, -90.4));
      f.sign(f.L / 2 - 1.35, 6.35, f.L / 2 + 1.35, 6.35 + (2.7 * 200) / 480, 0, [0, 1240, 480, 200], 0.05, 0.05, [0.3, 0.31, 0.32]);
      for (const u of [f.L / 2 - 1.1, f.L / 2 + 1.1]) mesh.tube(f.P(u, 7.4, 0.02), f.P(u, 8.1, 0.02), 0.012, 0.012, 4, [0.05, 0.05, 0.05], M.METAL);
      mesh.tube(f.P(-6, 8.2, 0.02), f.P(f.L + 6, 8.2, 0.02), 0.01, 0.01, 4, [0.04, 0.04, 0.04], M.METAL);
    }
  }
  const clock = [...N.values()].find(n => n.tags.name === 'Laimas pulkstenis');
  if (clock && own(clock.p)) {
    put('laima', clock.p[0], groundH(...clock.p), clock.p[1], 0.75);
    circles.push(clock.p[0], clock.p[1], 0.65);
    // beside it, 3.4 m towards the restaurant Kolonāde: no entry into the pedestrian street, seen by whoever turns in from the boulevard
    const sign = [clock.p[0] + 0.45, clock.p[1] - 3.38];
    put('sgPedestrians', sign[0], groundH(...sign), sign[1], Math.atan2(-0.757, -0.653));
    circles.push(...sign, 0.12);
  }
  if (own(MON)) {
    // the monument looks south-west, towards the Old Town; colliders follow its terrace: round behind, square in front (see tools/monument.mjs)
    const yaw = -0.711,
      C = Math.cos(yaw),
      Q = Math.sin(yaw),
      W = (x, z) => [MON[0] + C * x + Q * z, MON[1] - Q * x + C * z];
    put('monument', MON[0], groundH(...W(0, 15)), MON[1], yaw);
    circles.push(...W(0, -9.4), 14.4);
    kind(circles, 0);
    for (const [a, b] of [
      [W(-7.5, 2.6), W(-7.5, 10.4)],
      [W(-7.5, 10.4), W(7.5, 10.4)],
      [W(7.5, 10.4), W(7.5, 2.6)],
    ]) {
      addSeg(a, b);
      kind(segs, 0);
    }
  }
}
