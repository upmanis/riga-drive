// The edge of the water: a wall of cut stone with a wide coping where the ground ends high above it, a low edge of dark weathered stone where a lawn runs down to it, boulders round the ponds of the parks.
// tools/tile-ground.mjs cuts the ground off a little way out from the edge and hands over the cut, piece by piece; the shape of the banks is made by tools/banks.mjs.
import { M, norm } from '../geom.mjs';

const WIDE = 0.3 /* metres of land the low edge covers */,
  STANDS = 0.19 /* and how high it stands above the water */,
  COPING = 0.52 /* and the top of a wall */,
  SLAB = 1.6 /* length of a stone of the coping */,
  DEEP = 0.5 /* so far it reaches below the water */,
  WALL = 0.55 /* from this height on it is a wall */,
  STONE = [0.29, 0.272, 0.235],
  GRANITE = [0.18, 0.174, 0.16],
  /* old, damp, with moss on it */ OLD = [0.078, 0.076, 0.06],
  /* what stands in the water is dark, with a film of algae */ WET = [0.06, 0.064, 0.04],
  ROCK = [0.15, 0.143, 0.128];
/** a number from 0 to 1 that depends only on the place */
const chance = (x, z, k = 0) => {
  const v = Math.sin(Math.round(x * 64) * 12.9898 + Math.round(z * 64) * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

/** Joins the pieces of the cut to lines. cut: pairs of points. */
export function chains(cut) {
  const name = p => Math.round(p[0] * 256) + ' ' + Math.round(p[1] * 256),
    ends = new Map();
  cut.forEach((s, i) => {
    if (name(s[0]) === name(s[1])) return;
    for (const p of s) ends.set(name(p), [...(ends.get(name(p)) ?? []), i]);
  });
  const used = new Set(),
    out = [];
  const grow = (l, last) => {
    for (;;) {
      const i = ends.get(name(l.at(-1)))?.find(k => !used.has(k));
      if (i === undefined || last > 20000) return l;
      used.add(i);
      l.push(name(cut[i][0]) === name(l.at(-1)) ? cut[i][1] : cut[i][0]);
    }
  };
  cut.forEach((s, i) => {
    if (used.has(i) || name(s[0]) === name(s[1])) return;
    used.add(i);
    const l = grow([s[0], s[1]]).reverse();
    out.push(grow(l));
  });
  return out;
}

/** Leaves out points that lie on the line between the others. */
function thin(l, off = 0.05, most = 5) {
  const out = [l[0]];
  let from = 0;
  for (let to = 2; to < l.length; to++) {
    const [a, b] = [l[from], l[to]],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let far = L > most;
    for (let k = from + 1; k < to && !far; k++)
      far = L < 0.01 || Math.abs((l[k][0] - a[0]) * (b[1] - a[1]) - (l[k][1] - a[1]) * (b[0] - a[0])) / L > off;
    if (far) out.push(l[(from = to - 1)]);
  }
  out.push(l.at(-1));
  return out;
}

/** mesh: takes the stones. cut: where the ground ends, pairs of points. water(x, z): metres inside the water. ground(x, z): its height. level(x, z): that of the water nearby. pond(x, z): is this a pond with a natural edge? deck(x, z): metres inside the deck of a bridge */
export function shore({ mesh, cut, water, ground, level, pond, deck }) {
  const E = 0.6,
    /** towards the land */ inland = ([x, z]) => {
      const a = water(x - E, z) - water(x + E, z),
        b = water(x, z - E) - water(x, z + E),
        l = Math.hypot(a, b) || 1;
      return [a / l, b / l];
    };
  /** The ground is not cut close to a bridge, so a wall would end just before the pier: it goes on up to it. */
  const reach = l => {
    const e = l.at(-1),
      b = l.findLast(p => Math.hypot(p[0] - e[0], p[1] - e[1]) > 1.5),
      d = deck(...e);
    if (!b || d < -5 || d > 0.4) return [];
    const L = Math.hypot(e[0] - b[0], e[1] - b[1]),
      out = [];
    for (let s = 0.5; s <= 5; s += 0.5) {
      const p = [e[0] + ((e[0] - b[0]) / L) * s, e[1] + ((e[1] - b[1]) / L) * s];
      p.like = e; // as high as the last point
      out.push(p);
      if (deck(...p) > 0.4) return out;
    }
    return []; // it only passes by
  };
  for (const line of chains(cut)) {
    const whole = [...reach(line.toReversed()).reverse(), ...line, ...reach(line)];
    const first = whole[Math.floor(whole.length / 2)];
    if (!pond(...first)) {
      masonry(whole);
      continue;
    }
    // where the hill ends high above a pond, it needs a wall there too
    const high = p => ground(...p) - level(...p) > 0.35;
    for (let from = 0, to = 1; to < whole.length; to++) {
      const up = high(whole[to - 1]) || high(whole[to]);
      if (to + 1 < whole.length && (high(whole[to]) || high(whole[to + 1])) === up) continue;
      (up ? masonry : boulders)(whole.slice(from, to + 1));
      from = to;
    }
  }
  /** a wall or a kerb along a line */
  function masonry(l) {
    const P = thin(l, 0.05, 2.5);
    let u = 0;
    const at = P.map((p, i) => {
      const q = p.like ?? p,
        n = inland(q),
        y = level(...q),
        // the pavement may rise behind the edge: the coping lies on top of it, not in it
        h = Math.max(ground(...q), Math.min(ground(q[0] + n[0] * COPING, q[1] + n[1] * COPING), ground(...q) + 0.15)),
        wall = h - y > WALL,
        top = wall ? h + 0.035 : y + STANDS;
      if (i) u += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]);
      const out = (d, v) => [p[0] - n[0] * d, v, p[1] - n[1] * d];
      return { u, y, wall, top, n: [-n[0], 0, -n[1]], out };
    });
    // stones are laid level: their top follows the ground only slowly
    const tops = at.map(q => {
      let s = 0,
        n = 0;
      for (const o of at) {
        const d = Math.abs(o.u - q.u);
        if (d > 6 || o.wall !== q.wall) continue;
        s += o.top * (6.5 - d);
        n += 6.5 - d;
      }
      return q.wall ? Math.max(s / n, q.top - 0.03) : q.top;
    });
    at.forEach((q, i) => (q.top = tops[i]));
    for (let i = 0; i + 1 < at.length; i++) {
      let [a, b] = [at[i], at[i + 1]];
      const d = [b.out(0, 0)[0] - a.out(0, 0)[0], b.out(0, 0)[2] - a.out(0, 0)[2]];
      if (d[1] * -a.n[0] + d[0] * a.n[2] < 0) [a, b] = [b, a]; // so that every face looks out over the water
      const strip = (d0, y0, d1, y1, n, c0, c1, m, v0 = 0, v1 = 1, along = 1) => {
        const s = mesh.n;
        for (const [q, d, y, c, v] of [
          [a, d0, y0, c0, v0],
          [b, d0, y0, c0, v0],
          [b, d1, y1, c1, v1],
          [a, d1, y1, c1, v1],
        ])
          mesh.vert(q.out(d, y(q)), n(q), [q.u * along, v(q)], c, m);
        mesh.tri(s, s + 1, s + 2);
        mesh.tri(s, s + 2, s + 3);
      };
      const wall = a.wall || b.wall,
        wide = wall ? COPING : WIDE,
        stone = wall ? GRANITE : OLD,
        lap = wall ? 0.07 : 0.03,
        thick = wall ? 0.24 : 0.4,
        up = () => [0, 1, 0],
        face = q => q.n,
        k = v => () => v;
      // the joints between the stones of the coping are those of a kerb, see case 23u in src/scene.wgsl
      if (wall) strip(lap, q => q.top, -wide, q => q.top - 0.005, up, GRANITE, GRANITE, M.KERB, k(0.2), k(0.2 + wide + lap), 1 / SLAB);
      else strip(lap, q => q.top, -wide, q => q.top - 0.01, up, stone, stone, M.STONE, k(0), k(wide + lap));
      if (wall) {
        const damp = q => Math.min(q.top - thick, q.y + 0.34);
        strip(lap, q => q.top - thick, lap, q => q.top, face, GRANITE, GRANITE, M.KERB, k(0.2), k(0.2 + thick), 1 / SLAB);
        strip(0, damp, 0, q => q.top - thick, face, STONE, STONE, M.STONE, damp, q => q.top - thick);
        strip(0, q => q.y - DEEP, 0, damp, face, WET, STONE, M.STONE, q => q.y - DEEP, damp);
      } else strip(lap, q => q.y - DEEP, lap, q => q.top, face, WET, stone, M.GRANITE, k(0), k(DEEP + 0.15));
      strip(-wide, q => q.top - 0.005, -wide, q => q.top - 0.35, q => [-q.n[0], 0, -q.n[2]], stone, stone, M.GRANITE, k(0), k(0.35));
    }
  }
  /** Stones laid side by side along a line, some with a gap. */
  function boulders(l) {
    let left = 0.2;
    for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let s = left;
      for (; s < L; ) {
        const p = [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L],
          r = 0.2 + 0.32 * chance(...p) ** 1.5;
        if (chance(...p, 1) > 0.34) rock(p, r);
        s += r * (1.45 + 0.7 * chance(...p, 2));
      }
      left = s - L;
    }
  }
  function rock(p, r) {
    const n = inland(p),
      off = 0.1 * r,
      x = p[0] + n[0] * off,
      z = p[1] + n[1] * off,
      y = level(...p),
      tall = r * (0.45 + 0.45 * chance(...p, 3)),
      turn = chance(...p, 4) * 6.28,
      grey = 0.75 + 0.5 * chance(...p, 5),
      warm = chance(...p, 6) * 0.03,
      c = [ROCK[0] * grey + warm, ROCK[1] * grey + warm * 0.4, ROCK[2] * grey],
      N = 6,
      ring = (k, w, h) =>
        Array.from({ length: N }, (_, i) => {
          const t = turn + (i / N) * 6.2832,
            q = r * w * (0.8 + 0.4 * chance(...p, 10 + i + k));
          return [x + Math.cos(t) * q, y + h * (0.85 + 0.3 * chance(...p, 30 + i + k)), z + Math.sin(t) * q * 0.8];
        }),
      low = ring(0, 1, -0.2).map(q => [q[0], y - 0.25, q[2]]),
      mid = ring(0, 1.02, tall * 0.55),
      top = ring(10, 0.55, tall),
      out = q => norm([q[0] - x, (q[1] - y) * 1.6 - 0.1, q[2] - z]),
      wet = c.map(v => v * 0.35),
      id = [low, mid, top].map((l, k) => l.map(q => mesh.vert(q, out(q), [q[0] + q[1], q[2]], k ? c : wet, M.GRANITE))),
      peak = mesh.vert([x, y + tall * 1.06, z], [0, 1, 0], [x + y, z], c, M.GRANITE);
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      for (const k of [0, 1]) {
        mesh.tri(id[k][i], id[k + 1][i], id[k + 1][j]);
        mesh.tri(id[k][i], id[k + 1][j], id[k][j]);
      }
      mesh.tri(id[2][i], peak, id[2][j]);
    }
  }
}
