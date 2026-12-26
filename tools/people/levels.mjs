// Bodies with fewer triangles for middle and far distances, for avatars.mjs. What nobody can see from outside is left out first: the mouth behind the lips,
// the back of an eye, the shirt under a jacket. It used to take a quarter of the triangles, and showed as a dark mouth on a far face.
import { MeshoptSimplifier } from 'meshoptimizer';
import { cross, dot, sub } from './matrix.mjs';

await MeshoptSimplifier.ready;

const CELL = 0.035;
/** m: whatever is covered by something nearer than this is hidden */ const DEEP = 0.45;
const RAYS = Array.from({ length: 64 }, (_, k) => {
  const y = 1 - (2 * (k + 0.5)) / 64;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(k * 2.399963) * r, y, Math.sin(k * 2.399963) * r];
});
/** The triangles of the list `I` that can be seen from outside, past those of `all`. A gap that shows only a glimpse of something does not count:
 *  `least` of about 32 ways out have to be free. */
export function outside(V, I, all, least = 2) {
  const cells = new Map();
  const cell = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
  for (let k = 0; k < all.length; k += 3) {
    const [a, b, c] = [0, 1, 2].map(o => V[all[k + o]].p);
    const t = { a, e: sub(b, a), f: sub(c, a), seen: -1 };
    const [x, y, z] = [0, 1, 2].map(r => [Math.min(a[r], b[r], c[r]), Math.max(a[r], b[r], c[r])].map(q => Math.floor(q / CELL)));
    for (let i = x[0]; i <= x[1]; i++)
      for (let j = y[0]; j <= y[1]; j++)
        for (let l = z[0]; l <= z[1]; l++) {
          const n = cell(i, j, l);
          (cells.get(n) ?? cells.set(n, []).get(n)).push(t);
        }
  }
  let ray = 0;
  const open = (o, d) => {
    ray++;
    let last = -1;
    for (let s = 0; s < DEEP; s += CELL / 3) {
      const n = cell(...o.map((q, r) => Math.floor((q + d[r] * s) / CELL)));
      if (n === last) continue;
      last = n;
      for (const t of cells.get(n) ?? []) {
        if (t.seen === ray) continue;
        t.seen = ray;
        const h = cross(d, t.f);
        const det = dot(t.e, h);
        if (Math.abs(det) < 1e-13) continue;
        const q = sub(o, t.a);
        const u = dot(q, h) / det;
        if (u < 0 || u > 1) continue;
        const g = cross(q, t.e);
        const v = dot(d, g) / det;
        if (v < 0 || u + v > 1) continue;
        const far = dot(t.f, g) / det;
        if (far > 1e-4 && far < DEEP) return false;
      }
    }
    return true;
  };
  const out = [];
  for (let k = 0; k < I.length; k += 3) {
    const v = [0, 1, 2].map(o => V[I[k + o]]);
    const n = [0, 1, 2].map(r => v[0].n[r] + v[1].n[r] + v[2].n[r]);
    const l = Math.hypot(...n) || 1;
    const o = [0, 1, 2].map(r => (v[0].p[r] + v[1].p[r] + v[2].p[r]) / 3 + (n[r] / l) * 0.0004);
    let seen = 0;
    for (const d of RAYS) if (dot(d, n) > 0 && open(o, d) && ++seen >= least) break;
    if (seen >= least) out.push(I[k], I[k + 1], I[k + 2]);
  }
  return out;
}

const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const round = ([a, b, c]) => apart(a, b) + apart(b, c) + apart(c, a);
/** A triangle that now reaches over the edge of a piece of the picture would show whatever lies between the two pieces, a black patch as a rule: its corners
 *  take the other place in the picture that the same spot has, where that brings them together. */
export function mended(V, I, place) {
  const same = new Map();
  V.forEach((v, k) => {
    const n = place(v) + '|' + v.code;
    (same.get(n) ?? same.set(n, []).get(n)).push(k);
  });
  for (let k = 0; k < I.length; k += 3) {
    const now = [I[k], I[k + 1], I[k + 2]];
    let best = round(now.map(q => V[q].uv)) * 0.6;
    const [A, B, C] = now.map(q => same.get(place(V[q]) + '|' + V[q].code));
    if (A.length + B.length + C.length === 3) continue;
    for (const a of A) for (const b of B) for (const c of C) {
      const l = round([a, b, c].map(q => V[q].uv));
      if (l < best) {
        best = l;
        I.set([a, b, c], k);
      }
    }
  }
  return I;
}

/** `keep`: what of a list may be seen at a level at all; `parts`: triangles of the body, of the head, and with holes; for each number in `wanted` how many there are to be, `heads`: how many of them for the head */
export function simpler({ V, P, attributes, parts, seam, wanted, heads, keep }) {
  const solid = [...parts[0], ...parts[1]];
  const total = parts.reduce((q, l) => q + l.length, 0) / 3;
  const views = wanted.map((most, level) => {
    if (most >= total) return parts;
    const [body, head, holes] = parts.map(I => keep(level, I));
    return [outside(V, body, solid, level * 2), outside(V, head, solid, level + 1), holes];
  });
  // pieces of different stuff may not be joined, only made simpler along their common edge
  const place = v => v.p.map(q => Math.round(q * 2e4)).join();
  const stuff = new Map();
  for (const v of V) stuff.set(place(v), stuff.has(place(v)) && stuff.get(place(v)) !== v.code ? -1 : v.code);
  const locks = seam.map((q, k) => q || (stuff.get(place(V[k])) < 0 ? 2 : 0));
  return wanted.map((most, level) => {
    const seen = views[level];
    const made = parts.map((I, part) => {
      if (most >= total || !I.length) return Uint32Array.from(I);
      const i = Uint32Array.from(seen[part]);
      const share = part === 1 ? heads[level] : ((most - heads[level]) * seen[part].length) / (seen[0].length + seen[2].length);
      const want = Math.max(part === 2 ? 90 : 300, Math.floor(share)) * 3;
      // where two pieces of a picture meet they may be joined; colours count more than light on a head, whose features are in its picture
      const how = part === 2 ? [] : ['Permissive'];
      const weights = part === 1 ? [0.06, 0.06, 0.06, 2.5, 2.5, 1] : [0.3, 0.3, 0.3, 1, 1, 1];
      const [less] = MeshoptSimplifier.simplifyWithAttributes(i, P, 3, attributes, 6, weights, locks, Math.min(want, i.length), 0.08, how);
      return part === 2 ? less : mended(V, less, place);
    });
    return [Uint32Array.from([...made[0], ...made[1]]), made[2]];
  });
}
