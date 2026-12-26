// The clothes of the player, for avatars.mjs and pictures.mjs: his vest and trousers fit together, their edges are round, and they are sewn: hems, bindings,
// seams and pockets are painted where they are on the body, in metres.
import { HANDS, LEGS, TOP } from '../../src/human/cast.ts';
import { rims } from './finish.mjs';

const clamp = q => Math.max(0, Math.min(1, q));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const key = p => p.map(q => Math.round(q * 2e4)).join();

/** The edges of these nets, each a list of its points in order. */
export function edges(tris) {
  const rim = rims(tris, key);
  const next = new Map();
  const at = new Map();
  for (const t of tris)
    for (const k of [0, 1, 2]) {
      const [a, b] = [t.v[k], t.v[(k + 1) % 3]];
      if (!rim(a, b)) continue;
      for (const [x, y] of [
        [a, b],
        [b, a],
      ]) {
        at.set(key(x.p), x.p);
        (next.get(key(x.p)) ?? next.set(key(x.p), new Set()).get(key(x.p))).add(key(y.p));
      }
    }
  const loops = [];
  const seen = new Set();
  for (const first of next.keys()) {
    if (seen.has(first)) continue;
    const loop = [];
    for (let k = first; k; k = [...next.get(k)].find(q => !seen.has(q))) {
      seen.add(k);
      loop.push(at.get(k));
    }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
}
/** the edges of the vest at the arms, and the one at the neck */
const holes = tris => edges(tris.filter(t => t.slot === TOP)).filter(l => l.every(p => p[1] > 1.25));

/** What is not blue in the picture of the vest is skin: at the elbows and under the arms it was taken for cloth. The waist of the trousers goes into the
 *  vest and turns with the hips. */
export function fitted(tris, body) {
  for (const t of tris) {
    if (t.slot !== TOP) continue;
    const [r, , b] = body.at(...[0, 1].map(k => t.v.reduce((q, v) => q + v.uv[k], 0) / 3));
    if (r > b + 12) t.slot = HANDS;
  }
  // from far away the hem stays where it is: see `fix` in avatars.mjs
  const hem = low(
    tris.filter(t => t.slot === TOP),
    0,
  );
  for (const t of tris) if (t.slot === TOP) t.v = t.v.map(v => (v.p[1] - hem(v.p) < 0.0085 ? { ...v, fix: true } : v));
  const vest = new Map();
  for (const t of tris) if (t.slot === TOP) for (const v of t.v) if (v.p[1] < 1) vest.set(key(v.p), v);
  for (const t of tris) {
    if (t.slot !== LEGS) continue;
    t.v = t.v.map(v => {
      const f = smooth(0.84, 0.905, v.p[1]);
      if (!f) return v;
      const near = [...vest.values()].reduce((a, b) => (far(a.p, v.p) < far(b.p, v.p) ? a : b));
      const w = new Map();
      v.j.forEach((j, k) => w.set(j, (w.get(j) ?? 0) + v.w[k] * (1 - f)));
      near.j.forEach((j, k) => w.set(j, (w.get(j) ?? 0) + near.w[k] * f));
      const l = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4);
      while (l.length < 4) l.push([0, 0]);
      const sum = l.reduce((q, x) => q + x[1], 0);
      const [x, z] = [v.p[0], v.p[2] - 0.015];
      const s = 1 - (0.018 * smooth(0.872, 0.9, v.p[1])) / Math.hypot(x, z);
      return { ...v, p: [x * s, v.p[1], z * s + 0.015], j: l.map(q => q[0]), w: l.map(q => q[1] / sum) };
    });
  }
}

/** Moves points, all that lie at one place together. `to`: the new place, or nothing */
function shift(tris, to) {
  const known = new Map();
  for (const t of tris)
    t.v = t.v.map(v => {
      const k = key(v.p);
      if (!known.has(k)) known.set(k, to(v.p, k) ?? v.p);
      return { ...v, p: known.get(k) };
    });
}
/** The holes for arms and neck are cut round and not with corners; what is near them moves along. */
export function rounded(tris) {
  const list = holes(tris).flatMap(loop => {
    const n = loop.length;
    let now = loop;
    for (let k = 0; k < 10; k++) now = now.map((p, i) => p.map((q, r) => q * 0.5 + (now[(i + 1) % n][r] + now[(i + n - 1) % n][r]) * 0.25));
    return loop.map((p, i) => ({ p, by: now[i].map((q, r) => q - p[r]) }));
  });
  const cloth = tris.filter(t => t.slot === TOP || t.slot === HANDS);
  shift(cloth, p => {
    if (p[1] < 1.25) return null;
    const by = [0, 0, 0];
    let [sum, least] = [1e-9, 1];
    for (const q of list) {
      const d = far(p, q.p);
      if (d > 0.06) continue;
      least = Math.min(least, d);
      const w = Math.exp(-((d / 0.006) ** 2)) + 1e-6;
      sum += w;
      for (let r = 0; r < 3; r++) by[r] += q.by[r] * w;
    }
    const f = 1 - smooth(0.008, 0.045, least);
    return f ? p.map((q, r) => q + (by[r] / sum) * f) : null;
  });
  // the narrow side of the cloth takes its light from where the skin beside it does, or it would be a black line in the sun
  const rim = new Set(holes(tris).flatMap(l => l.map(key)));
  const beside = new Map();
  for (const t of cloth) if (t.slot === HANDS) for (const v of t.v) if (rim.has(key(v.p))) beside.set(key(v.p), v);
  const bare = [...beside.values()];
  for (const t of cloth)
    if (t.slot === TOP)
      t.v = t.v.map(v => {
        const near = v.p[1] > 1.25 && bare.reduce((a, b) => (far(a.p, v.p) < far(b.p, v.p) ? a : b));
        if (!near || far(near.p, v.p) > 0.006) return v;
        const n = v.n.map((q, r) => q * 0.35 + near.n[r]);
        return { ...v, n: n.map(q => q / Math.hypot(...n)) };
      });
}
/** Trousers have no corners: each point goes towards the middle of its neighbours and most of the way back, so that they do not become thin. */
export function draped(tris) {
  const legs = tris.filter(t => t.slot === LEGS);
  const near = new Map();
  const at = new Map();
  const fixed = new Set(edges(legs).flatMap(l => l.map(key)));
  for (const t of legs)
    for (const k of [0, 1, 2]) {
      const [a, b] = [key(t.v[k].p), key(t.v[(k + 1) % 3].p)];
      at.set(a, t.v[k].p);
      for (const [x, y] of [
        [a, b],
        [b, a],
      ])
        (near.get(x) ?? near.set(x, new Set()).get(x)).add(y);
    }
  let now = at;
  for (const f of [0.6, -0.62, 0.6, -0.62, 0.6, -0.62, 0.6, -0.62]) {
    const then = new Map();
    for (const [k, p] of now) {
      const l = [...near.get(k)].map(q => now.get(q));
      then.set(k, fixed.has(k) ? p : p.map((q, r) => q + (l.reduce((s, x) => s + x[r], 0) / l.length - q) * f));
    }
    now = then;
  }
  shift(legs, (p, k) => now.get(k));
}

// ---- paint
/** For each point of the picture where it lies on the body, and a little beyond the edges: three numbers each, not a number where nothing is */
function places(tris, size) {
  const o = new Float32Array(size * size * 3).fill(NaN);
  for (const t of tris) {
    const [a, b, c] = t.v.map(v => v.uv.map(q => q * size));
    const f = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (!f) continue;
    const [x0, x1, y0, y1] = [0, 1].flatMap(r => [Math.floor(Math.min(a[r], b[r], c[r])), Math.ceil(Math.max(a[r], b[r], c[r]))]);
    for (let y = Math.max(0, y0); y <= Math.min(size - 1, y1); y++)
      for (let x = Math.max(0, x0); x <= Math.min(size - 1, x1); x++) {
        const [X, Y] = [x + 0.5, y + 0.5];
        const p = ((b[0] - X) * (c[1] - Y) - (b[1] - Y) * (c[0] - X)) / f;
        const q = ((c[0] - X) * (a[1] - Y) - (c[1] - Y) * (a[0] - X)) / f;
        if (p < -0.01 || q < -0.01 || p + q > 1.01) continue;
        for (let r = 0; r < 3; r++) o[(y * size + x) * 3 + r] = t.v[0].p[r] * p + t.v[1].p[r] * q + t.v[2].p[r] * (1 - p - q);
      }
  }
  let from = o;
  for (let n = 0; n < 6; n++) {
    const to = from.slice();
    for (let k = size; k < size * (size - 1); k++) {
      if (from[k * 3] === from[k * 3]) continue;
      const q = [k - 1, k + 1, k - size, k + size].find(i => from[i * 3] === from[i * 3]);
      if (q !== undefined) for (let r = 0; r < 3; r++) to[k * 3 + r] = from[q * 3 + r];
    }
    from = to;
  }
  return from;
}
/** For a line down the outside of a leg: `at` tells where the picture has it in a row. Returns where it has to be so that it hangs straight on the leg,
 *  and does not follow every fold. */
export function plumb(tris, size) {
  const where = places(
    tris.filter(t => t.slot === LEGS),
    size,
  );
  const spot = (x, y, r) => where[(y * size + Math.round(x)) * 3 + r];
  return at => {
    const rows = [];
    for (let y = 0; y < size * 0.45; y += 4) if (spot(at(y), y, 1) < 0.875) rows.push([spot(at(y), y, 1), spot(at(y), y, 2)]);
    const line = y => {
      let [n, z] = [1e-9, 0];
      for (const [Y, Z] of rows) {
        const w = Math.exp(-(((Y - y) / 0.09) ** 2));
        n += w;
        z += Z * w;
      }
      return z / n;
    };
    const found = Array.from({ length: Math.ceil(size * 0.45) }, (_, y) => {
      const x0 = at(y);
      let [best, least] = [x0, 9];
      for (let x = Math.floor(x0 - 40); x < x0 + 40; x += 0.5) {
        const k = Math.floor(x);
        const [z, up] = [2, 1].map(r => spot(k, y, r) * (k + 1 - x) + spot(k + 1, y, r) * (x - k));
        const d = Math.abs(z - line(up));
        if (d < least) [best, least] = [x, d];
      }
      return best;
    });
    return y => {
      let [n, x] = [0, 0];
      for (let k = Math.max(0, y - 9); k < Math.min(found.length, y + 10); k++) {
        const w = Math.exp(-(((k - y) / 4) ** 2));
        n += w;
        x += found[k] * w;
      }
      return x / n;
    };
  };
}
/** Lines on the body, cut into boxes: how far a place is from the nearest one, and how far along that is; 1 where none is near. */
function lines(list) {
  const CELL = 0.05;
  const cells = new Map();
  const add = (a, b, along) => {
    const box = [0, 1, 2].map(r => [Math.min(a[r], b[r]) - CELL, Math.max(a[r], b[r]) + CELL].map(q => Math.floor(q / CELL)));
    for (let x = box[0][0]; x <= box[0][1]; x++)
      for (let y = box[1][0]; y <= box[1][1]; y++)
        for (let z = box[2][0]; z <= box[2][1]; z++) {
          const k = `${x},${y},${z}`;
          (cells.get(k) ?? cells.set(k, []).get(k)).push([a, b, along]);
        }
  };
  for (const { points, closed } of list) {
    let along = 0;
    for (let k = 0; k < points.length - +!closed; k++) {
      const [a, b] = [points[k], points[(k + 1) % points.length]];
      add(a, b, along);
      along += far(a, b);
    }
  }
  return p => {
    let [best, where] = [1, 0];
    for (const [a, b, along] of cells.get(p.map(q => Math.floor(q / CELL)).join()) ?? []) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-12;
      const t = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l);
      const q = Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t, p[2] - a[2] - d[2] * t);
      if (q < best) [best, where] = [q, along + t * Math.sqrt(l)];
    }
    return [best, where];
  };
}
/** Where the picture is cut although the body goes on: pairs of points, and the two triangles beside each. */
function cuts(tris) {
  const sides = new Map();
  for (const t of tris)
    for (const k of [0, 1, 2]) {
      const [a, b] = [t.v[k], t.v[(k + 1) % 3]];
      const n = [key(a.p), key(b.p)].sort().join('|');
      (sides.get(n) ?? sides.set(n, []).get(n)).push({ t, a, b });
    }
  return [...sides.values()].filter(([s, q]) => q && far([...s.a.uv, 0], [...q.b.uv, 0]) > 0.02 && s.t.slot === q.t.slot);
}
/** how low a hem is, all round; x0: the middle of the leg, or 0 */
function low(tris, x0) {
  const N = 48;
  const o = new Array(N).fill(9);
  const turn = p => (Math.atan2(p[0] - x0, p[2] - 0.015) / (2 * Math.PI) + 1) * N;
  for (const v of tris.flatMap(t => t.v))
    for (const q of [-1, 0, 1]) {
      const k = (Math.round(turn(v.p)) + q + N) % N;
      o[k] = Math.min(o[k], v.p[1]);
    }
  return p => {
    const q = turn(p);
    const k = Math.floor(q);
    return o[k % N] * (1 - (q - k)) + o[(k + 1) % N] * (q - k);
  };
}
/** soft bumps along a line, about -1 to 1 */
const bumps = s => Math.sin(s * 310 + 1.9 * Math.sin(s * 97)) * 0.6 + Math.sin(s * 173 + 2) * 0.4;
/** a groove with its middle at 0 */
const groove = (d, wide) => Math.exp(-((d / wide) ** 2));
/** a row of stitches: 1 in the middle of each */
const stitch = (d, s, long = 0.0034) => groove(d, 0.0009) * smooth(0.12, 0.3, Math.abs(((s / long) % 1) - 0.5) * -1 + 0.5);

/** Sews vest and trousers. `p`, `normal`: the pictures; `map`: the slot of each of their points; `stripe`: how white one is */
export function sewn(p, normal, tris, map, stripe) {
  const { size } = p;
  const where = places(tris, size);
  const vest = tris.filter(t => t.slot === TOP);
  const legs = tris.filter(t => t.slot === LEGS);
  const at = k => [where[k * 3], where[k * 3 + 1], where[k * 3 + 2]];
  const binding = lines(holes(vest).map(points => ({ points, closed: true })));
  const seams = lines(cuts([...vest, ...legs]).map(([s]) => ({ points: [s.a.p, s.b.p].sort((a, b) => a[1] - b[1]) })));
  const hem = low(vest, 0);
  const cuffs = [-1, 1].map(s => low(legs.filter(t => t.v[0].p[0] * s > 0 && t.v[0].p[1] < 0.4), s * 0.115));
  // where the stripes are, for the pockets before them: a straight line from the hip down on each side
  const middle = [-1, 1].map(s => {
    const sum = [0, 0, 0, 0, 0];
    for (let k = 0; k < size * size; k += 3) {
      if (map[k] !== LEGS || stripe(k) < 0.5) continue;
      const [x, y, z] = at(k);
      if (x * s > 0 && y > 0.66 && y < 0.88) [1, y, z, y * y, y * z].forEach((q, n) => (sum[n] += q));
    }
    const [n, y, z, yy, yz] = sum;
    const rise = (n * yz - y * z) / (n * yy - y * y);
    return q => z / n + (q - y / n) * rise;
  });
  const pocket = q => {
    if (q[1] < 0.66 || q[1] > 0.9 || Math.abs(q[0]) < 0.1) return [1, 0];
    const down = (0.865 - q[1]) / 0.16;
    return [q[2] - middle[+(q[0] > 0)](q[1]) - 0.056 + 0.02 * down, down];
  };
  /** height of the cloth, and how light it is */
  const high = new Float32Array(size * size);
  const tint = new Float32Array(size * size).fill(1);
  const silver = new Float32Array(size * size);
  for (let k = 0; k < size * size; k++) {
    const slot = map[k];
    if ((slot !== TOP && slot !== LEGS) || where[k * 3] !== where[k * 3]) continue;
    const q = at(k);
    let [h, t] = [0, 1];
    const [side, along] = seams(q);
    if (slot === TOP) {
      const [d, s] = binding(q);
      // a band of double cloth round the holes
      h += 0.0011 * smooth(0.0175, 0.0155, d) - 0.0007 * groove(d - 0.0175, 0.0016);
      t *= 1 - 0.2 * groove(d - 0.0172, 0.0012) - 0.16 * stitch(d - 0.0135, s);
      h += 0.0005 * bumps(s) * groove(d - 0.02, 0.008);
      const up = q[1] - hem(q);
      const round = Math.atan2(q[0], q[2] - 0.015) * 0.17;
      h += 0.0007 * smooth(0.0245, 0.0225, up) - 0.0006 * (groove(up - 0.018, 0.0014) + groove(up - 0.024, 0.0014));
      t *= 1 - 0.09 * (groove(up - 0.018, 0.0011) + groove(up - 0.024, 0.0011)) - 0.16 * (stitch(up - 0.018, round) + stitch(up - 0.024, round));
      h += 0.0003 * bumps(round) * groove(up - 0.022, 0.014);
      // over the shoulder, a little behind the top
      const v = Math.floor(k / size) / size;
      const over = d > 0.004 && q[1] > 1.4 ? (v - 0.449) * 2.3 : 1;
      for (const [e, l] of [
        [side, q[1]],
        [over, q[0]],
      ]) {
        h += -0.0009 * groove(e, 0.0017) + 0.0003 * bumps(l) * groove(e, 0.012);
        t *= 1 - 0.17 * groove(e, 0.0012);
      }
    } else {
      const s = +(q[0] > 0);
      const up = q[1] < 0.3 ? q[1] - cuffs[s](q) : 1;
      const round = Math.atan2(q[0] - (s ? 0.115 : -0.115), q[2]) * 0.1;
      h += 0.001 * smooth(0.0285, 0.026, up) - 0.0008 * groove(up - 0.028, 0.0017) + 0.0012 * bumps(round) * groove(up - 0.028, 0.012);
      h += -0.001 * groove(side, 0.0018) + 0.0008 * bumps(along + q[1]) * groove(side, 0.012);
      t *= 1 - 0.35 * groove(side, 0.0014) - 0.3 * groove(up - 0.028, 0.0013);
      const [d, down] = pocket(q);
      const on = smooth(-0.01, 0.005, down) * smooth(1.01, 0.995, down);
      h += on * (0.0014 * groove(Math.abs(d) - 0.0075, 0.003) - 0.0012 * groove(d, 0.0022)) + 0.0008 * bumps(down * 0.16) * groove(d, 0.02) * on;
      t *= 1 - on * 0.55 * groove(d, 0.0018);
      const slider = smooth(0.0028, 0.0018, Math.abs(d)) * smooth(0.006, 0.005, Math.abs((down - 0.05) * 0.16));
      silver[k] = Math.max(slider * 0.8, on * 0.45 * groove(d, 0.0016));
    }
    high[k] = h;
    tint[k] = t;
  }
  const slope = (k, by) => {
    const [a, b] = [k - by, k + by];
    if (where[a * 3] !== where[a * 3] || where[b * 3] !== where[b * 3] || map[a] !== map[k] || map[b] !== map[k]) return 0;
    const l = far(at(a), at(b));
    return l > 0.0001 && l < 0.02 ? (high[a] - high[b]) / l : 0;
  };
  for (let k = size; k < size * (size - 1); k++) {
    if (tint[k] === 1 && !high[k] && !high[k - 1] && !high[k + 1] && !high[k - size] && !high[k + size]) continue;
    const o = k * 4;
    for (let c = 0; c < 3; c++) p.d[o + c] = (p.d[o + c] * tint[k] ** (1 / 2.2)) * (1 - silver[k]) + 150 * silver[k];
    [slope(k, 1), slope(k, size)].forEach((s, c) => {
      normal.d[o + c] = Math.round(127.5 + 127.5 * Math.max(-0.95, Math.min(0.95, normal.d[o + c] / 127.5 - 1 + s * 0.8)));
    });
  }
  skin(p, normal, tris, map, where, binding);
}

/** Arms and shoulders come from different parts of the picture: where they meet, both take the colour between, and no edge is left in the relief. */
function skin(p, normal, tris, map, where, binding) {
  const { d, size } = p;
  const from = Buffer.from(d);
  const mean = (t, a, b) => {
    const c = [0, 1].map(r => t.v.reduce((q, v) => q + v.uv[r], 0) / 3);
    const m = [0, 1].map(r => (((a.uv[r] + b.uv[r]) / 2) * 0.55 + c[r] * 0.45) * size);
    const sum = [0, 0, 0];
    for (let y = Math.round(m[1]) - 6; y < Math.round(m[1]) + 7; y++)
      for (let x = Math.round(m[0]) - 6; x < Math.round(m[0]) + 7; x++) for (let r = 0; r < 3; r++) sum[r] += (from[(y * size + x) * 4 + r] / 255) ** 2.2;
    return sum;
  };
  const meet = [];
  for (const [s, q] of cuts(tris.filter(t => t.slot === HANDS))) {
    const at = s.a.p.map((x, r) => (x + s.b.p[r]) / 2);
    const [A, B] = [mean(s.t, s.a, s.b), mean(q.t, q.a, q.b)];
    for (const [side, own, other] of [
      [s, A, B],
      [q, B, A],
    ])
      meet.push({ at, uv: [0, 1].map(r => ((side.a.uv[r] + side.b.uv[r]) / 2) * size), by: own.map((x, r) => Math.log(other[r] / x) / 2) });
  }
  for (let k = 0; k < size * size; k++) {
    if (map[k] !== HANDS || where[k * 3] !== where[k * 3]) continue;
    const q = [where[k * 3], where[k * 3 + 1], where[k * 3 + 2]];
    const [X, Y] = [k % size, Math.floor(k / size)];
    let [sum, least] = [1e-9, 1];
    const by = [0, 0, 0];
    for (const m of meet) {
      const a = far(m.at, q);
      // of the two sides of a seam only the one in this part of the picture
      if (a > 0.07 || Math.hypot(m.uv[0] - X, m.uv[1] - Y) > size * 0.08) continue;
      least = Math.min(least, a);
      const w = Math.exp(-((a / 0.02) ** 2));
      sum += w;
      for (let r = 0; r < 3; r++) by[r] += m.by[r] * w;
    }
    const o = k * 4;
    const near = 1 - smooth(0.004, 0.06, least);
    // beside the vest the picture has its dark edge: there the skin goes on, and the cloth takes some light from it
    const [edge] = q[1] > 1.25 ? binding(q) : [1];
    if (edge < 0.012) {
      const [cu, cv] = [X < size / 2 ? 0.397 : 0.603, Math.max(0.33, Math.min(0.57, Y / size))];
      const l = Math.hypot(cu * size - X, cv * size - Y) || 1;
      const n = Math.round(Math.min(l, 16 * (1 - smooth(0.004, 0.012, edge))));
      const f = (Math.round(Y + ((cv * size - Y) / l) * n) * size + Math.round(X + ((cu * size - X) / l) * n)) * 4;
      for (let r = 0; r < 3; r++) d[o + r] = from[f + r];
    }
    const shade = 1 - 0.3 * (1 - smooth(0, 0.009, edge));
    for (let r = 0; r < 3; r++) d[o + r] = Math.min(255, d[o + r] * (Math.exp((by[r] / sum) * near) * shade) ** (1 / 2.2));
    const flat = 1 - smooth(0.002, 0.018, least);
    for (let r = 0; r < 2; r++) normal.d[o + r] = Math.round(normal.d[o + r] * (1 - flat) + 128 * flat);
  }
}
