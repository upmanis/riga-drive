// The third step of the city build, after tile-ground.mjs and tile-houses.mjs; tools/city.mjs runs them, tools/join-city.mjs the steps after them.
// buildTile: everything on the streets of one tile (markings, rails, wires, bridges, walls, furniture, places for lamps and trees), its simple version for the distance, and the finished tile put together.
import { M, area, inPoly, norm } from './geom.mjs';
import * as U from './furniture.mjs';
import { Face } from './face.mjs';
import { PLACE as PL } from './places.mjs';
import { CAR, isBarrier } from './osm.mjs';
import { KERB, RES, TILE, X0, Z0, heights, inside, packWorld } from './shared.mjs';
import { roadW } from './roads-width.mjs';
import { forCars } from './traffic/open.mjs';
import { groundT, lowT, spans, waterLevel } from './terrain.mjs';
import { bridgeOf, buildBridges, deckTails, inRing } from './bridges.mjs';
import { buildTracks } from './tracks.mjs';
import { buildTramway, tracksOf } from './tramway.mjs';
import { collect, layOf, readJob } from './tile-common.mjs';
const MON = PL.monument;

/** job: see readJob in tile-common.mjs, and run: how far along Brīvības bulvāris its streets begin. ground: from buildGround; houses: from buildHouses; low: the models of houses that know the height of a wall; bridges: the models of the bridges.
 *  It may use only these and the files that this one imports, or the cache would go stale. */
export function buildTile(job, ground, houses, low, bridges = {}) {
  const warn = [],
    log = (...a) => warn.push(a.join(' '));
  const { N, Wy, areas, roads, pts, own, midOf, IX, IZ, GW, FW, samp, maskAt, decks, under, waterAt } = readJob(job);

  const { mBld, mRoad, sRoad } = ground.masks,
    { mBridge, sGrass, sWater, sSett, sBld, sLow } = ground.fields,
    sWet = ground.fields.sWet ?? sWater,
    { smoothH, groundH } = heights(samp, sRoad);
  const { lay, layLow } = layOf(ground.lay),
    { mesh, farMesh, insts, put, raise, segs, circles, segK, cirK, kind, addSeg } = collect(
      { mesh: ground.mesh },
      { ...houses.rest, mesh: houses.mesh, far: houses.far },
    );
  /** which colliders count on one level only: [number, 1 on the deck or 2 under it, height of the deck] */ const segL = [],
    cirL = [],
    ownLights = [...houses.rest.lights],
    num = v => {
      const n = parseFloat(v);
      return isFinite(n) ? n : undefined;
    };
  /** a wall that the model of a house knows the height of, because the map does not */
  const lowWall = p => {
    for (const m of low) {
      const h = m.barrier(p);
      if (h !== undefined) return h;
    }
  };

  // ---------- road markings, rails, wires ----------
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
  const crossP = [],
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
          u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d],
          v = [-u[1], u[0]];
        crossP.push(n.p);
        if (own(n.p)) zebras++;
        for (let s = -14; s <= 14; s++) {
          const o = s * 1.0,
            c = [n.p[0] + v[0] * o, n.p[1] + v[1] * o];
          const [kerb, on] = levelOf(w, c);
          if (Math.abs(o) > roadW(w.tags) / 2 + 0.2 || kerb < 0.3) continue;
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
      solid: (a, b, k = 0, level = 0, y = 0) => {
        addSeg(a, b);
        kind(segs, k);
        if (level) segL.push([segs.length / 4 - 1, level, y]);
      },
      post: (x, z, r, k = 0, level = 0, y = 0) => {
        circles.push(x, z, r);
        kind(circles, k);
        if (level) cirL.push([circles.length / 3 - 1, level, y]);
      },
    });
  /** bridges whose model brings its own lamps */ const lit = areas.filter(a => bridges[bridgeOf(a.key)]?.lamps === false).map(a => a.rings[0]);

  // ---------- street furniture and trees ----------
  /** Lamps, trees and benches depend on the ones before them, across tiles: a tile only lists the places, and tools/steps/furnish.mjs decides. Each has [step, map element, n], listed in the order of the map. */
  const lamps = [],
    trees = [],
    benches = [],
    free = (x, z, m = 0.5) => inside([x, z], 3) && samp(sBld, x, z) < -m && samp(sWater, x, z) < -1 && samp(sRoad, x, z) < -0.3;
  const roadDir = (x, z) => {
    const e = 1;
    return Math.atan2(samp(sRoad, x + e, z) - samp(sRoad, x - e, z), samp(sRoad, x, z + e) - samp(sRoad, x, z - e));
  };
  function lamp(x, z, ...at) {
    if ((at[0] && decks.length && under(Wy.get(at[1]), x, z)) || (lit.some(r => inRing(r, x, z) > 0) && spans(x, z))) return;
    if (!own([x, z]) || !free(x, z, 0.4) || Math.hypot(x - MON[0], z - MON[1]) < 15) return;
    const d = samp(sRoad, x, z);
    lamps.push({ at, x, z, y: groundH(x, z), near: d > -4, yaw: roadDir(x, z) });
  }
  for (const n of N.values()) if (n.tags.highway === 'street_lamp') lamp(...n.p, 0, n.id, 0);
  for (const w of roads)
    if (CAR.has(w.tags.highway) && w.tags.highway !== 'service') {
      const l = pts(w),
        off = roadW(w.tags) / 2 + 0.8;
      for (let i = 0, acc = 0, side = 1, q = 0; i + 1 < l.length; i++) {
        const a = l[i],
          b = l[i + 1],
          L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        for (let s = 13 - acc; s < L; s += 26)
          if (s > 0) {
            side = -side;
            lamp(
              a[0] + ((b[0] - a[0]) * s) / L - ((b[1] - a[1]) / L) * off * side,
              a[1] + ((b[1] - a[1]) * s) / L + ((b[0] - a[0]) / L) * off * side,
              1,
              w.id,
              q++,
            );
          }
        acc = (acc + L) % 26;
      }
    }
  for (const w of roads)
    if (w.tags.highway === 'footway') {
      const l = pts(w);
      for (let i = 0; i + 1 < l.length; i += 2) if (samp(sGrass, l[i][0] + 2, l[i][1]) > -4) lamp(l[i][0] + 1.8, l[i][1] + 0.6, 2, w.id, i);
    }
  const tree = (x, z, ...at) => {
    if (own([x, z]) && !spans(x, z) && free(x, z, 1.6) && Math.hypot(x - MON[0], z - MON[1]) >= 15) trees.push({ at, x, z, y: groundH(x, z) });
  };
  for (const n of N.values()) if (n.tags.natural === 'tree') tree(...n.p, 0, n.id, 0);
  for (const w of Wy.values())
    if (w.tags.natural === 'tree_row') {
      const l = pts(w);
      for (let i = 0, q = 0; i + 1 < l.length; i++) {
        const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]);
        for (let s = 0; s < L; s += 7) tree(l[i][0] + ((l[i + 1][0] - l[i][0]) * s) / L, l[i][1] + ((l[i + 1][1] - l[i][1]) * s) / L, 1, w.id, q++);
      }
    }
  for (const n of N.values())
    if (n.tags.amenity === 'bench' && own(n.p) && inside(n.p, 3) && samp(sRoad, ...n.p) < -0.4 && samp(sBld, ...n.p) < -0.3) {
      const d = num(n.tags.direction);
      benches.push({ at: [2, n.id, 0], x: n.p[0], z: n.p[1], y: groundH(...n.p), d });
    }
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
  /** what is left of a wall from a to b beside the streets */
  const beside = (a, b) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2)),
      at = k => (k === n ? b : [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]),
      out = [];
    let from = -1;
    for (let k = 0; k <= n + 1; k++) {
      const ok = k <= n && (!inStreet(at(k)) || spans(...at(k))) /* on another level than the street */;
      if (ok && from < 0) from = k;
      if (!ok && from >= 0) {
        if (k - 1 > from) out.push([at(from), at(k - 1)]);
        from = -1;
      }
    }
    return out;
  };
  for (const w of Wy.values())
    if (isBarrier(w)) {
      const l = pts(w);
      for (let i = 0; i + 1 < l.length; i++) {
        if (!own(midOf(l[i], l[i + 1])) || !inside(l[i]) || !inside(l[i + 1]) || spans(...midOf(l[i], l[i + 1])) /* a bridge has its own railing */) continue;
        for (const [a, b] of beside(l[i], l[i + 1])) {
          const Lw = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (Lw < 0.2) continue;
          addSeg(a, b);
          kind(segs, w.tags.barrier === 'fence' ? 1 : w.tags.barrier === 'hedge' ? 3 : 0);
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
        H = num(w.tags.height) || (lowWall(a) ?? (hedge ? 1 : fence ? 1.1 : 2)),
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
        kind(circles, 0);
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

  // ---------- spawn: Brīvības bulvāris / Raiņa bulvāris, facing the monument ----------
  const spawnAt = [];
  for (const w of roads)
    if (w.tags.name === 'Raiņa bulvāris' || w.tags.name === 'Brīvības bulvāris') {
      const l = pts(w);
      for (let i = 0; i + 1 < l.length; i++) {
        const a = l[i],
          b = l[i + 1],
          L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 8) continue;
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
          d = Math.hypot(m[0] - MON[0], m[1] - MON[1]),
          to = ((MON[0] - m[0]) * (b[0] - a[0]) + (MON[1] - m[1]) * (b[1] - a[1])) / L / d;
        const sc = Math.abs(d - 130) - to * 60;
        if (own(m) && samp(sRoad, ...m) > 2)
          spawnAt.push({ at: [0, w.id, i], sc, x: m[0], z: m[1], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), street: w.tags.name });
      }
    }

  // ---------- the same tile as seen from more than half a kilometre away ----------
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
    for (const { r, y0, y1, top, wall, roof, point } of houses.rest.shells) {
      const n = r.length,
        c = r.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]),
        bulge = r.every((p, i) => {
          const q = r[(i + 1) % n],
            o = r[(i + 2) % n];
          return (q[0] - p[0]) * (o[1] - q[1]) - (q[1] - p[1]) * (o[0] - q[0]) > -0.5;
        }),
        k = point ? 0 : 0.45,
        up = top - y1 > 0.4 && bulge;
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
        }
      }
      if (!up || !point) {
        const s = up ? k : 1;
        far.polygon([r.map(p => [c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s])], up ? top : Math.max(y1, top - 0.8), roof, M.FAR);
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

  // ---------- the finished tile ----------
  const fields = new Int8Array(job.core[2] * job.core[3] * 4 * 5),
    q8 = v => Math.max(-127, Math.min(127, Math.round((v * 127) / 4))); // road, grass, water, cobbles in 4 m steps, and whether there is a building
  {
    const [cx, cz, cw, ch] = job.core,
      ox = (cx - X0) * 2 - IX / 2,
      oz = (cz - Z0) * 2 - IZ / 2;
    for (let y = 0, o = 0; y < ch * 2; y++)
      for (let x = 0; x < cw * 2; x++, o += 5) {
        const i = (oz + y) * FW + ox + x;
        fields[o] = q8(sRoad[i]);
        fields[o + 1] = q8(sGrass[i]);
        fields[o + 2] = maskAt(mBridge, cx + (x + 0.5) / 2, cz + (y + 0.5) / 2) ? -127 : q8(sWater[i]);
        /* no bank on a bridge */ fields[o + 3] = q8(sSett[i]);
        fields[o + 4] = sBld[i] > 0 ? 1 : 0;
      }
  }
  /** for the steps that follow: distance to roads, water and buildings in metres, as far as a tile can know it (MARGIN in city.mjs), and the 0.25 m building mask */
  const exact = [sRoad, sWater, sBld].map(f => {
    const [cx, cz, cw, ch] = job.core,
      o = new Float32Array(cw * ch * 4);
    for (let y = 0, k = 0; y < ch * 2; y++)
      for (let x = 0; x < cw * 2; x++, k++) o[k] = Math.max(-46, Math.min(46, f[((cz - Z0) * 2 - IZ / 2 + y) * FW + (cx - X0) * 2 - IX / 2 + x]));
    return o;
  });
  const bldAt = (() => {
    const [cx, cz, cw, ch] = job.core,
      w = cw * RES,
      o = new Uint8Array(w * ch * RES);
    for (let y = 0; y < ch * RES; y++) {
      const at = ((cz - Z0) * RES - IZ + y) * GW + (cx - X0) * RES - IX;
      o.set(mBld.subarray(at, at + w), y * w);
    }
    return o;
  })();
  /** metres inside a road under a bridge, if there is one in this tile */ const lowRoad =
    sLow &&
    (() => {
      const [cx, cz, cw, ch] = job.core,
        o = new Float32Array(cw * ch * 4);
      let any = false;
      for (let y = 0, k = 0; y < ch * 2; y++)
        for (let x = 0; x < cw * 2; x++, k++) {
          const v = sLow[((cz - Z0) * 2 - IZ / 2 + y) * FW + (cx - X0) * 2 - IX / 2 + x];
          o[k] = Math.max(-46, Math.min(46, v));
          any ||= v > 0;
        }
      return any ? o : null;
    })();
  return {
    core: job.core,
    fields,
    exact: lowRoad ? [...exact, lowRoad] : exact,
    segL,
    cirL,
    mBld: bldAt,
    walls: houses.rest.walls,
    anchors: houses.rest.anchors,
    lights: ownLights,
    world: packWorld(mesh, job.core, job.tile ? TILE / 6 : 1024),
    far: packWorld(far, job.core, 1e4),
    insts,
    segs: new Float32Array(segs),
    circles: new Float32Array(circles),
    segK: Array.from({ length: segs.length / 4 }, (_, i) => segK[i] ?? 0),
    cirK: Array.from({ length: circles.length / 3 }, (_, i) => cirK[i] ?? 1),
    lamps,
    trees,
    benches,
    spawnAt,
    warn,
    stats: { ...houses.stats, crossings: zebras },
  };
}
