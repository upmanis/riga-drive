// The tram tracks in the streets, and the wire above them: grooved rails, poles at the kerb or hooks in the house walls, and wires across the street.
// The rails are laid along track(), and tools/trams.mjs sends the trams along the same line.
import { M } from './geom.mjs';
/** half the distance between the inner edges of the rails (1524 mm) */ const HALF = .762, WIRE = 5.7, EVERY = 30 /* metres between supports */;
/** A smooth line through the points of a track: on the map a bend is a few straight pieces. Depends on nothing but the points, so every tile that sees the track gets the same line.
 *  → [[x, z, number of the point on the map it stands for, if any]] */
export function track(l) {
  l = l.filter((p, i) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > .05); const n = l.length, D = l.slice(1).map((p, i) => Math.hypot(p[0] - l[i][0], p[1] - l[i][1])), dir = D.map((d, i) => [(l[i + 1][0] - l[i][0]) / d, (l[i + 1][1] - l[i][1]) / d]);
  const T = l.map((_, i) => { if (!i) return dir[0]; if (i === n - 1) return dir[n - 2]; const a = dir[i - 1], b = dir[i]; if (a[0] * b[0] + a[1] * b[1] < .5) return null; /* a real corner */ const w = D[i] / (D[i - 1] + D[i]), t = [a[0] * w + b[0] * (1 - w), a[1] * w + b[1] * (1 - w)], h = Math.hypot(...t) || 1; return [t[0] / h, t[1] / h]; });
  const out = [[...l[0], 0]]; for (let i = 0; i + 1 < n; i++) { const a = l[i], b = l[i + 1], d = D[i], u = T[i] ?? dir[i], v = T[i + 1] ?? dir[i], bend = Math.acos(Math.min(1, u[0] * dir[i][0] + u[1] * dir[i][1])) + Math.acos(Math.min(1, v[0] * dir[i][0] + v[1] * dir[i][1])), k = Math.max(1, Math.min(Math.ceil(d / .8), Math.ceil(bend / .035)));
    for (let j = 1; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(c => (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * d * u[c] + (3 * t2 - 2 * t3) * b[c] + (t3 - t2) * d * v[c])); } out.push([...b, i + 1]); }
  return out;
}
/** across the track, from the middle outwards: [from, to, colour, material]: inner lip, groove, head, and the dark joint to the paving on both sides. They lie side by side, never on top of each other. */
const SECTION = [[.655, .705, [.05, .049, .047], M.RUBBER], [.705, .722, [.3, .27, .24], M.RAIL], [.722, HALF, [.012, .012, .012], M.RUBBER], [HALF, HALF + .066, [.62, .62, .63], M.RAIL], [HALF + .066, HALF + .125, [.05, .049, .047], M.RUBBER]];
const POLE = [.055, .068, .062], BLACK = [.03, .03, .03];
/** strip, under, samp…: as in tools/build-city.mjs. post(x, z): something that cars bump into. */
export function buildTramway({ mesh, ways, pts, own, inside, strip, lowAt, lay, layLow, groundT, groundH, road, wall, water }) {
  const tracks = [...ways].filter(w => w.tags.railway === 'tram').map(w => ({ w, l: track(pts(w)) })).filter(t => t.l.length > 1), posts = [], wire = (a, b, r = .011) => mesh.tube(a, b, r, r, 3, BLACK, M.METAL);
  for (const { w, l } of tracks) for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1]; if (!inside(a) || !inside(b)) continue; const normal = k => { const p = l[Math.max(0, k - 1)], q = l[Math.min(l.length - 1, k + 1)], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / d, (q[0] - p[0]) / d]; }, u = normal(i), v = normal(i + 1), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], low = lowAt(w, ...m);
    for (const s of [-1, 1]) for (const [r0, r1, col, mat] of SECTION) { const o = s * (r0 + r1) / 2; strip([a[0] + u[0] * o, a[1] + u[1] * o], [b[0] + v[0] * o, b[1] + v[1] * o], r1 - r0, col, mat, .014, low ? layLow : lay); }
    if (!low && own(m)) wire([a[0], groundT(a[0], a[1]) + WIRE, a[1]], [b[0], groundT(b[0], b[1]) + WIRE, b[1]]); }
  // what holds the wire: from each track to its right, and to its left if no other track lies there
  const near = (x, z, not) => { let best = 1e9, at; for (const t of tracks) if (t.w !== not) for (let i = 0; i + 1 < t.l.length; i++) { const a = t.l[i], b = t.l[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), p = [a[0] + dx * k, a[1] + dz * k], d = Math.hypot(p[0] - x, p[1] - z); if (d < best) { best = d; at = p; } } return [best, at]; };
  for (const { w, l } of tracks) { let S = 0; const L = l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0), n = Math.round(L / EVERY); if (!n) continue; let next = L / n / 2;
    for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; for (; next <= S + d; next += L / n) { const t = next - S, p = [a[0] + u[0] * t, a[1] + u[1] * t]; if (!own(p) || !inside(p, 3) || lowAt(w, ...p)) continue; const y = groundT(...p) + WIRE;
        for (const side of [1, -1]) { const v = [-u[1] * side, u[0] * side]; let end = null, met = false;
          for (let k = 1.4; k < 17 && !end; k += .25) { const x = p[0] + v[0] * k, z = p[1] + v[1] * k; if (!inside([x, z], 1)) break; if (k < 7.5) { const [q, at] = near(x, z, w); if (q < .2) { met = true; if (side > 0) end = null; else wire([p[0], y + .35, p[1]], [at[0], groundT(...at) + WIRE + .35, at[1]], .008); break; } }
            if (wall(x, z) > 0) { end = [x, z, true]; break; } if (road(x, z) < -.55 && k > 1.9 && water(x, z) < -.5 && wall(x, z) < -.5 && near(x, z)[0] > 1.9) end = [x, z, false]; }
          if (met || !end) continue; const [x, z, hook] = end, g = groundH(x, z);
          if (hook) { mesh.lathe([x - v[0] * .05, g + 7.2, z - v[1] * .05], [[.12, -.12], [.14, 0], [.12, .12]], 8, POLE, M.METAL); wire([p[0], y + .35, p[1]], [x, g + 7.2, z], .008); }
          else { const old = posts.find(q => Math.hypot(q[0] - x, q[1] - z) < 6), at = old ?? [x, z, g]; if (!old) { posts.push(at); mesh.lathe([x, g, z], [[.17, 0], [.17, .5], [.12, .56], [.075, 7.5], [.1, 7.52], [0, 7.62]], 10, POLE, M.METAL); }
            wire([p[0], y + .35, p[1]], [at[0], at[2] + 7.1, at[1]], .008); if (Math.hypot(at[0] - p[0], at[1] - p[1]) < 5.5) mesh.tube([p[0] - v[0] * .3, y + .35, p[1] - v[1] * .3], [at[0], at[2] + 6.35, at[1]], .03, .035, 6, POLE, M.METAL); } }
        wire([p[0], y, p[1]], [p[0], y + .35, p[1]], .02); } S += d; } }
  return posts;
}
