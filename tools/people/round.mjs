// Rounds the clothes of passers-by, for avatars.mjs: shoulders, elbows, knees and trouser legs of the avatars show the corners of their net against the
// sky. Only the sides that lie furthest from the curve are divided, so that it takes few more triangles.
import { rims } from './finish.mjs';

const key = p => p.map(q => Math.round(q * 2e4)).join();
const pair = (a, b) => [key(a.p), key(b.p)].sort().join('|');

/** Divides the most angular sides among the triangles that `which` names, until there are `share` more triangles than before. */
export function rounded(tris, which, share) {
  const most = Math.floor(tris.length * (1 + share));
  let all = tris;
  // what was divided once may be divided again
  for (let pass = 0; pass < 3; pass++) all = divided(all, which, Math.min(most, all.length + Math.ceil((most - tris.length) / 2)));
  return all;
}
function divided(tris, which, most) {
  const mine = tris.filter(which);
  const rim = rims(tris, key);
  // the surface as light sees it, without the seams of the picture
  const soft = new Map();
  for (const t of mine)
    for (const v of t.v) {
      const n = soft.get(key(v.p)) ?? soft.set(key(v.p), [0, 0, 0]).get(key(v.p));
      for (let r = 0; r < 3; r++) n[r] += v.n[r];
    }
  for (const n of soft.values()) {
    const l = Math.hypot(...n) || 1;
    for (let r = 0; r < 3; r++) n[r] /= l;
  }
  // hems and slits keep their line, and what lies beside them
  const edge = new Set();
  for (const t of mine)
    for (const k of [0, 1, 2]) {
      const [a, b] = [t.v[k], t.v[(k + 1) % 3]];
      if (rim(a, b)) for (const v of [a, b]) edge.add(key(v.p));
    }
  const fixed = new Set(tris.filter(t => !which(t)).flatMap(t => t.v.map(v => key(v.p))));
  const sides = new Map();
  for (const t of mine)
    for (const k of [0, 1, 2]) {
      const [a, b] = [t.v[k], t.v[(k + 1) % 3]];
      const name = pair(a, b);
      if (sides.has(name)) {
        sides.get(name).n++;
        continue;
      }
      const [m, n] = [soft.get(key(a.p)), soft.get(key(b.p))];
      const way = b.p.map((q, r) => q - a.p[r]);
      const along = (d, w) => d[0] * w[0] + d[1] * w[1] + d[2] * w[2];
      // a curve that leaves both ends at right angles to their normals rises this far over the middle
      const lift = m.map((q, r) => (along(way, n) * n[r] - along(way, m) * q) / 8);
      const high = Math.hypot(...lift);
      // where the normals tell of a fold and not of a curve nothing is lifted
      const smooth = along(m, n) > 0.2 && !edge.has(key(a.p)) && !edge.has(key(b.p)) && !(fixed.has(key(a.p)) && fixed.has(key(b.p)));
      sides.set(name, { n: 1, high: smooth && high < 0.02 ? high : 0, lift });
    }
  const cuts = new Map();
  let count = tris.length;
  for (const [name, s] of [...sides].sort((x, y) => y[1].high - x[1].high)) {
    if (s.high < 0.0007 || count + s.n > most) break;
    cuts.set(name, s.lift);
    count += s.n;
  }
  const middle = (a, b, lift) => {
    const w = new Map();
    for (const v of [a, b]) v.j.forEach((j, k) => v.w[k] && w.set(j, (w.get(j) ?? 0) + v.w[k] / 2));
    const l = [...w].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 4);
    const sum = l.reduce((q, x) => q + x[1], 0);
    while (l.length < 4) l.push([0, 0]);
    const n = a.n.map((x, r) => x + b.n[r]);
    const len = Math.hypot(...n) || 1;
    return {
      ...a,
      p: a.p.map((x, r) => (x + b.p[r]) / 2 + lift[r]),
      n: n.map(x => x / len),
      uv: [(a.uv[0] + b.uv[0]) / 2, (a.uv[1] + b.uv[1]) / 2],
      j: l.map(x => x[0]),
      w: l.map(x => x[1] / sum),
      t: (a.t + b.t) / 2,
    };
  };
  const far = (a, b) => Math.hypot(...a.p.map((q, r) => q - b.p[r]));
  return tris.flatMap(t => {
    if (!which(t)) return [t];
    const cut = [0, 1, 2].map(k => cuts.get(pair(t.v[k], t.v[(k + 1) % 3])));
    const n = cut.filter(Boolean).length;
    if (!n) return [t];
    const mid = cut.map((lift, k) => lift && middle(t.v[k], t.v[(k + 1) % 3], lift));
    const [a, b, c] = t.v;
    let made;
    if (n === 3) made = [[a, mid[0], mid[2]], [mid[0], b, mid[1]], [mid[2], mid[1], c], [mid[0], mid[1], mid[2]]];
    else if (n === 1) {
      const k = cut.findIndex(Boolean);
      const [p, q, r] = [t.v[k], t.v[(k + 1) % 3], t.v[(k + 2) % 3]];
      made = [[p, mid[k], r], [mid[k], q, r]];
    } else {
      // the corner between both divided sides, then what is left in two along its shorter middle
      const k = cut.findIndex(x => !x);
      const [p, q, r] = [t.v[k], t.v[(k + 1) % 3], t.v[(k + 2) % 3]];
      const [x, y] = [mid[(k + 1) % 3], mid[(k + 2) % 3]];
      made = [[x, r, y], ...(far(p, x) < far(q, y) ? [[p, q, x], [p, x, y]] : [[p, q, y], [q, x, y]])];
    }
    return made.map(v => ({ ...t, v }));
  });
}

/** Draws in what a long jacket hides, so that nothing looks out of it when both have fewer triangles. `hem`: height of its hem, m */
export function tucked(tris, which, hem) {
  const mine = tris.filter(which);
  const soft = new Map();
  for (const t of mine)
    for (const v of t.v) {
      const n = soft.get(key(v.p)) ?? soft.set(key(v.p), [0, 0, 0]).get(key(v.p));
      for (let r = 0; r < 3; r++) n[r] += v.n[r];
    }
  for (const t of mine)
    t.v = t.v.map(v => {
      const n = soft.get(key(v.p));
      const f = Math.min(1, Math.max(0, (v.p[1] - hem) / 0.07)) * 0.024;
      return { ...v, p: v.p.map((q, r) => q - (n[r] / (Math.hypot(...n) || 1)) * f) };
    });
}
/** Finds the pieces that line jackets and marks them as `inner`, see build() in avatars.mjs. The lining of a long jacket was taken for trousers, `legs`,
 *  and lay in the jacket itself: it becomes part of the jacket, `top`, a little further in. */
export function linings(tris, legs, top) {
  const pieces = new Map();
  for (const t of tris) if (t.slot === legs || t.slot === top) (pieces.get(t.piece) ?? pieces.set(t.piece, []).get(t.piece)).push(t);
  for (const list of pieces.values()) {
    const corners = list.flatMap(t => t.v);
    const inwards = corners.filter(({ n, p }) => n[0] * p[0] + n[2] * p[2] < 0).length / corners.length;
    const low = Math.min(...corners.map(v => v.p[1]));
    const sleeve = corners.some(v => Math.abs(v.p[0]) > 0.3);
    // the lining of a skirt stays with the skirt, and the inside of a collar is seen from everywhere
    if (inwards < 0.8 || low < 0.7 || low > 1.3 || sleeve) continue;
    for (const t of list) {
      t.inner = true;
      if (t.slot === top) continue;
      t.slot = top;
      t.v = t.v.map(v => ({ ...v, p: v.p.map((q, r) => q + v.n[r] * 0.009) }));
    }
  }
}
