// The tracks of the railway: ballast, sleepers and rails, on the ground or on the deck of a railway bridge. Everything along a track is counted from the start of its way on the map,
// so that sleepers do not depend on which tile builds them.
import { M } from './geom.mjs'; import { groundT, lowT, overT, spans } from './terrain.mjs';
const GAUGE = 1.52, STEP = .62 /* metres between sleepers */, PIECE = 5 /* sleepers per piece of ballast and rail */, ROCK = [.2, .185, .17], TIE = [.33, .32, .3], STEEL = [.34, .29, .25];
/** height of the bed that tracks lie on; the ground beside roads is drawn a kerb higher than measured */
const bed = (x, z) => (overT(x, z) ?? groundT(x, z)) + .12;
/** the same for tracks that are not on a bridge: where a road crosses above, they stay below its deck */
const below = (x, z) => (spans(x, z) ? lowT(x, z) + .12 : bed(x, z));
export function buildTracks({ mesh, ways, pts, own, inside }) {
  for (const w of ways) { const t = w.tags; if (t.railway !== 'rail' || t.tunnel) continue; const l = pts(w); if (l.length < 2) continue; const S = [0]; for (let i = 1; i < l.length; i++) S.push(S[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); const n = Math.max(1, Math.round(S.at(-1) / (STEP * PIECE))), D = S.at(-1) / n;
    const at = s => { let i = 0; while (i < l.length - 2 && S[i + 1] < s) i++; const L = S[i + 1] - S[i] || 1, u = [(l[i + 1][0] - l[i][0]) / L, (l[i + 1][1] - l[i][1]) / L], k = s - S[i]; return { p: [l[i][0] + u[0] * k, l[i][1] + u[1] * k], u }; };
    for (let k = 0; k < n; k++) { const m = at((k + .5) * D); if (!own(m.p) || !inside(m.p, 3)) continue; const a = at(k * D), b = at((k + 1) * D), bedOf = !t.bridge || t.bridge === 'no' ? below : bed, ya = bedOf(...a.p), yb = bedOf(...b.p); if (Math.abs(ya - yb) > .5) continue; // no track up a wall
      const P = (e, y, d, h) => [e.p[0] - e.u[1] * d, y + h, e.p[1] + e.u[0] * d]; // d metres to the right, seen along the way
      for (const [d0, h0, d1, h1] of [[2.1, .01, 1.55, .13], [1.55, .13, -1.55, .13], [-1.55, .13, -2.1, .01]]) mesh.quad(P(a, ya, d0, h0), P(b, yb, d0, h0), P(b, yb, d1, h1), P(a, ya, d1, h1), [[0, d0], [D, d0], [D, d1], [0, d1]], ROCK, M.GRANITE);
      for (const s of [-1, 1]) { const c = s * GAUGE / 2, r = .036; mesh.quad(P(a, ya, c + r, .34), P(b, yb, c + r, .34), P(b, yb, c - r, .34), P(a, ya, c - r, .34), [[0, 0], [D, 0], [D, .07], [0, .07]], [.5, .5, .52], M.RAIL); mesh.quad(P(a, ya, c + r, .17), P(b, yb, c + r, .17), P(b, yb, c + r, .34), P(a, ya, c + r, .34), [[0, 0], [D, 0], [D, .15], [0, .15]], STEEL, M.RUST); mesh.quad(P(b, yb, c - r, .17), P(a, ya, c - r, .17), P(a, ya, c - r, .34), P(b, yb, c - r, .34), [[0, 0], [D, 0], [D, .15], [0, .15]], STEEL, M.RUST); }
      for (let q = 0; q < PIECE; q++) { const f = (q + .5) / PIECE, y = ya + (yb - ya) * f, e = at((k + f) * D), g = (s, d, h) => [e.p[0] + e.u[0] * s - e.u[1] * d, y + h, e.p[1] + e.u[1] * s + e.u[0] * d]; const H = .19, B = .12, W = 1.28; mesh.quad(g(-B, W, H), g(B, W, H), g(B, -W, H), g(-B, -W, H), [[0, 0], [.24, 0], [.24, 2.5], [0, 2.5]], TIE, M.STONE); mesh.quad(g(B, W, .1), g(B, -W, .1), g(B, -W, H), g(B, W, H), null, TIE, M.STONE); mesh.quad(g(-B, -W, .1), g(-B, W, .1), g(-B, W, H), g(-B, -W, H), null, TIE, M.STONE); } } }
}
