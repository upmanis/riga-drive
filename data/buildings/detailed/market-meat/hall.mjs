// What the five pavilions of Riga Central Market share (Pāvils Dreijmanis and others, 1924-1930; the steel frames of the roofs came from German airship hangars at Vaiņode).
// Metres, heights above the pavement. A pavilion has its own axes: t across (positive to the south-west), w along, from the canal front (w = 0) to the market square.
// Measured in the laser scan of 2016: plan and length, the section of the roof, the stepped gables, cornices, side portals, chimney. Measured by eye from open photographs (data/photo-credits.json): windows, piers, panels, skylights, colours.
import { M, cross, hex, mul, sub } from '../../../../tools/geom.mjs'; import { Face } from '../../../../tools/face.mjs';
const { abs, hypot, max, min, round, sqrt } = Math;
export const WALL = hex('#b8aa92'), PALE = hex('#c9bda2'), TRIM = hex('#beb199'), SHADE = hex('#a89a83'), PLINTH = hex('#7d7970'), ZINC = hex('#98a1a6'), ROOF = hex('#828d93'), STEEL = [.028, .03, .032], DOOR = hex('#4b3a30'), GREY = hex('#6f7475');
export const range = (a, b, n) => Array.from({ length: n + 1 }, (_, k) => a + (b - a) * k / n);

/** Sweeps a profile [[out, up], ...] (bottom to top) along a line of map points that runs left to right as seen from outside, with mitred corners. */
export function sweep(mesh, y, pts, prof, col, mat = M.STONE, closed = false) {
  const n = pts.length, dir = (p, q) => { const l = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }, out = pts.map((p, i) => { const a = i || closed ? dir(pts[(i + n - 1) % n], p) : null, b = i < n - 1 || closed ? dir(p, pts[(i + 1) % n]) : null, u = a || b, v = b || a, n0 = [-u[1], u[0]], n1 = [-v[1], v[0]], k = max(.3, 1 + n0[0] * n1[0] + n0[1] * n1[1]); return [(n0[0] + n1[0]) / k, (n0[1] + n1[1]) / k]; });
  const P = (i, [d, v]) => [pts[i][0] + out[i][0] * d, y + v, pts[i][1] + out[i][1] * d]; let run = 0;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n, L = hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]); if (L < .01) continue; let s = 0; for (let k = 0; k + 1 < prof.length; k++) { const h = hypot(prof[k + 1][0] - prof[k][0], prof[k + 1][1] - prof[k][1]); mesh.quad(P(i, prof[k]), P(j, prof[k]), P(j, prof[k + 1]), P(i, prof[k + 1]), [[run, s], [run + L, s], [run + L, s + h], [run, s + h]], col, mat); s += h; } run += L; }
  if (!closed) for (const [i, turn] of [[0, 1], [n - 1, 0]]) { const c = [pts[i][0], y + prof[0][1], pts[i][1]]; for (let k = 0; k + 1 < prof.length; k++) { const a = P(i, prof[k]), b = P(i, prof[k + 1]); if (hypot(...cross(sub(a, c), sub(b, c))) < 1e-4) continue; turn ? mesh.quad(c, a, b, b, null, col, mat) : mesh.quad(c, b, a, a, null, col, mat); } }
}
/** A flat wall with openings: columns [[left, right, [[bottom, top], ...]], ...] in order. Leaves holes; see hole() for what goes into them. */
export function pierced(f, u0, u1, v0, v1, d, cols, col = WALL, mat = M.PLASTER) { let u = u0; for (const [a, b, hs] of cols) { f.wall(u, v0, a, v1, col, mat, undefined, d); let v = v0; for (const [p, q] of hs) { f.wall(a, v, b, p, col, mat, undefined, d); v = q; } f.wall(a, v, b, v1, col, mat, undefined, d); u = b; } f.wall(u, v0, u1, v1, col, mat, undefined, d); }
/** The four sides of an opening from depth d back by dp. */
export function reveal(f, a, b, s, t, d, dp, col = SHADE, sides = 'lrtb') { const e = d - dp, m = M.PLASTER; if (sides.includes('l')) f.quad([a, s, d], [a, s, e], [a, t, e], [a, t, d], null, col, m); if (sides.includes('r')) f.quad([b, s, e], [b, s, d], [b, t, d], [b, t, e], null, col, m); if (sides.includes('t')) f.quad([a, t, e], [b, t, e], [b, t, d], [a, t, d], null, col, m); if (sides.includes('b')) f.quad([a, s, d], [b, s, d], [b, s, e], [a, s, e], null, col, m); }
let seed = .31; const next = () => seed = (seed * 7.31 + .377) % 1; export const reseed = s => { seed = s; };
/** Steel window: glass at depth d, nu x nv panes, every second or third bar heavier. */
export function glazing(f, a, b, s, t, d, nu, nv, { kind = 0, col = STEEL, bar = .03, edge = .06, mirror = 0 } = {}) {
  f.quad([a, s, d], [b, s, d], [b, t, d], [a, t, d], [[0, 0], [1, 0], [1, 1], [0, 1]], [(b - a) / 8, (t - s) / 8, kind / 4], M.GLASS, [mirror, next(), 0, 0]); const B = (p, v0, q, v1, k = .05) => f.box(p, v0, q, v1, d, d + k, col, M.METAL, undefined, 'lrt');
  B(a, s, a + edge, t, .08); B(b - edge, s, b, t, .08); B(a, s, b, s + edge, .08); B(a, t - edge, b, t, .08); for (let k = 1; k < nu; k++) { const u = a + (b - a) * k / nu; B(u - bar, s + edge, u + bar, t - edge); } for (let k = 1; k < nv; k++) { const v = s + (t - s) * k / nv; B(a + edge, v - bar, b - edge, v + bar, .045); }
}
export const windowIn = (f, a, b, s, t, d, nu, nv, o = {}) => { const dp = o.dp ?? .32; reveal(f, a, b, s, t, d, dp); glazing(f, a, b, s, t, d - dp, nu, nv, o); if (o.sill !== false) f.box(a - .12, s - .16, b + .12, s, d, d + .14, TRIM); };
/** Glazed double doors with a dark hall behind. */
export function doors(f, a, b, s, t, d, n = 4, col = DOOR) { for (let k = 0; k < n; k++) { const p = a + (b - a) * k / n, q = a + (b - a) * (k + 1) / n; glazing(f, p + .02, q - .02, s + .28, t, d, 1, 2, { kind: 2, col, edge: .09 }); f.box(p + .02, s, q - .02, s + .28, d, d + .08, col, M.WOOD, undefined, 'lrt'); if (k % 2) f.box(p + .12, s + .95, p + .16, s + 1.25, d + .08, d + .14, ZINC, M.METAL); } }
/** The fluted panel with a framed field above it that marks every corner block. */
export function fluted(f, c, v0, v1, d, w = 2.5, n = 5) {
  const l = c - w / 2, r = c + w / 2, m = v1 - 1.75; f.box(l - .14, v0 - .2, r + .14, v0, d, d + .2, TRIM); f.wall(l, v0, r, m, SHADE, M.PLASTER, undefined, d + .015);
  const s = w / n; for (let k = 0; k < n; k++) { const a = l + s * (k + .14), b = l + s * (k + .86), q = (a + b) / 2, e = d + .16; f.quad([a, v0, d], [q, v0, e], [q, m - .12, e], [a, m - .12, d], null, PALE, M.PLASTER); f.quad([q, v0, e], [b, v0, d], [b, m - .12, d], [q, m - .12, e], null, PALE, M.PLASTER); f.quad([a, m - .12, d], [q, m - .12, e], [q, m, e], [a, m, d], null, PALE, M.PLASTER); f.quad([q, m - .12, e], [b, m - .12, d], [b, m, d], [q, m, e], null, PALE, M.PLASTER); }
  f.box(l - .06, m, r + .06, m + .2, d, d + .2, TRIM); for (const [a, b, p, q] of [[l, r, m + .2, m + .42], [l, r, v1 - .22, v1], [l, l + .26, m + .42, v1 - .22], [r - .26, r, m + .42, v1 - .22]]) f.box(a, p, b, q, d, d + .13, TRIM); f.box(c - w * .27, m + .68, c + w * .27, v1 - .5, d, d + .1, TRIM);
}
/** Height of a line of corners [[t, y], ...] (outer first, ending at t = 0) at the distance t from the middle. */
export const along = (l, t) => { t = abs(t); for (let k = 0; k + 1 < l.length; k++) if (t >= l[k + 1][0]) { const [a, p] = l[k], [b, q] = l[k + 1]; return p + (q - p) * (a - t) / (a - b); } return l.at(-1)[1]; };

// ---- one of the four great pavilions
const L = 73.35, H = 18.6, SIDE = 18.2, FRONT = .95, LOW = .45, PYL = 12.6, CORN = 7.55, TOP = 9.4, LEDGE = 7.7, THICK = 1.8, DEEP = 6.2;
const GABLE = [[17.4, TOP], [15.5, 13.75], [14, 16.1], [7.8, 19.85], [0, 21.85]], SKIN = [[17.3, 9], [13, 15.1], [7.2, 18.85], [1.6, 19.95], [0, 20.27]];
/** What one gable front is made of: strips of glass between piers, the arch over them, the line of the gable, the roof behind it; portal = half its width, piers = middles of the lesenes, louvres = middles of the air louvres. */
const arched = ({ half, crown, spring }) => { const R = (half ** 2 + (crown - spring) ** 2) / (2 * (crown - spring)); return { half, crown, spring, arch: t => crown - R + sqrt(max(0, R * R - t * t)), reach: v => v <= spring ? half : sqrt(max(0, R * R - (v - crown + R) ** 2)) }; };
const GREAT = { H, PYL, GABLE, SKIN, ...arched({ half: 12.3, crown: 18.35, spring: 10 }), PANES: [[-12.3, -9.75], [-8.85, -6.2], [-5.3, -2.95], [-2.02, 2.02], [2.95, 5.3], [6.2, 8.85], [9.75, 12.3]], portal: 3.1, piers: [5.75, 9.3], win: 1, louvres: [-4.7, 4.6], upper: WALL, lower: WALL };
export const gableOf = o => ({ ...GREAT, ...o, ...arched(o) });
export const CORNICE = [[0, 7.2], [.1, 7.28], [.1, CORN], [.34, 7.8], [.34, 7.96], [.46, 8.02], [.46, 8.16], [.04, 8.22]];
/** One gable front on the wall f, whose middle is the middle of the hall. */
export function gableFront(f, K, { low, lights, walls }) {
  const { H, PYL, PANES, GABLE, SKIN, half: HALF, crown: CROWN, spring: SPRING, arch, reach, portal: PO, upper, lower } = K, mesh = f.m, ground = f.y, U = c => c + H, last = PANES.at(-1)[0]; f.seed = next();
  // ground floor between the corner blocks: lesenes, seven bays, the portal in the middle one
  const piers = [], bays = PANES.map(([a, b]) => [(a + b) / 2, b - a]), wins = [];
  for (const [c, w] of bays) if (w < 4) { const h = abs(c) > last ? K.win * .92 : K.win; wins.push([U(c - h), U(c + h), abs(c) > last ? [[low, 2.2], [2.55, 5.95]] : [[1.6, 5.95]]]); }
  const left = wins.filter(w => w[0] < H), right = wins.filter(w => w[0] > H); pierced(f, U(-PYL), U(-PO), low, LEDGE, LOW, left, lower); pierced(f, U(PO), U(PYL), low, LEDGE, LOW, right, lower);
  for (const [a, b, hs] of wins) { if (hs.length > 1) { reveal(f, a, b, low, 2.2, LOW, .25); f.box(a, low, b, 2.2, LOW - .3, LOW - .25, DOOR, M.WOOD); for (const u of [a + .2, (a + b) / 2 + .1]) f.box(u, .5, u + (b - a) / 2 - .3, 1.95, LOW - .25, LOW - .21, mul(DOOR, 1.25), M.WOOD); windowIn(f, a, b, 2.55, 5.95, LOW, 3, 3); } else windowIn(f, a, b, 1.6, 5.95, LOW, 3, 4); }
  const path = [[-PYL, LOW]]; for (const c of [...K.piers].reverse()) piers.push([-c - .62, -c + .62, .2]); piers.push([-PO, PO, .5]); for (const c of K.piers) piers.push([c - .62, c + .62, .2]);
  for (const [a, b, k] of piers) { if (k < .5) { f.box(U(a), low, U(b), LEDGE - .3, LOW, LOW + k, lower, M.PLASTER, undefined, 'lr'); f.box(U(a) - .05, low, U(b) + .05, .7, LOW, LOW + k + .06, PLINTH, M.GRANITE, undefined, 'lrt'); } path.push([a, LOW], [a, LOW + k], [b, LOW + k], [b, LOW]); } path.push([PYL, LOW]);
  const line = path.map(([c, e]) => { const p = f.P(U(c), 0, e); return [p[0], p[2]]; }); sweep(mesh, ground, line, [[0, 7.12], [.08, 7.2], [.08, 7.32], [.28, 7.5], [.28, 7.64], [-.05, LEDGE]], TRIM); f.quad([U(-PYL), LEDGE - .01, LOW], [U(PYL), LEDGE - .01, LOW], [U(PYL), LEDGE - .01, -.8], [U(-PYL), LEDGE - .01, -.8], null, TRIM, M.STONE);
  { const a = U(-PO), b = U(PO), l = U(-PO * .55), r = U(PO * .55), e = LOW + .5; pierced(f, a, b, low, LEDGE, e, [[l, r, [[low, 5.75]]]], lower); for (const [u, k] of [[a, 1], [b, 0]]) k ? f.quad([u, low, LOW], [u, low, e], [u, LEDGE, e], [u, LEDGE, LOW], null, lower, M.PLASTER) : f.quad([u, low, e], [u, low, LOW], [u, LEDGE, LOW], [u, LEDGE, e], null, lower, M.PLASTER);
    reveal(f, l, r, low, 5.75, e, .95, SHADE, 'lrt'); glazing(f, l, r, 3.35, 5.75, e - .95, 4, 3); f.box(l, 2.45, r, 3.35, e - .95, e - .35, lower, M.PLASTER, undefined, 'tb'); f.box(l, 3.2, r, 3.36, e - .35, e - .2, TRIM, M.STONE, undefined, 'tb'); doors(f, l, r, .02, 2.45, e - .95); f.quad([l, .02, e], [r, .02, e], [r, .02, e - 1], [l, .02, e - 1], null, PLINTH, M.GRANITE);
    f.box(U(.05 - PO), LEDGE, U(PO - .05), 8.2, -.7, e - .02, TRIM, M.PLASTER); f.box(U(PO - 1), 1.5, U(PO - .3), 2.1, e, e + .03, PALE, M.STONE); /* the notice beside the door */ lights.push([...f.P(U(0), 2.3, e + 1.2), .5]); }
  sweepPlinth(f, [[-PYL, -PO], [PO, PYL]].map(q => q.map(U)), LOW);

  // the gable: one great arch under a line of five corners, seven strips of glass between slim piers set back in it
  const cuts = [...new Set([...PANES.flat(), ...range(-HALF, HALF, 28), ...GABLE.flatMap(([t]) => [t, -t])].map(v => +v.toFixed(4)))].sort((a, b) => a - b).filter((v, k, l) => !k || v - l[k - 1] > .01), top = t => along(GABLE, t);
  for (let k = 0; k + 1 < cuts.length; k++) { const a = cuts[k], b = cuts[k + 1], open = a >= -HALF - .001 && b <= HALF + .001, p = open ? arch(a) : TOP, q = open ? arch(b) : TOP; if (top(a) - p > .001 || top(b) - q > .001) f.quad([U(a), p, 0], [U(b), q, 0], [U(b), top(b), 0], [U(a), top(a), 0], null, upper, M.PLASTER); if (open) f.quad([U(a), p, -.75], [U(b), q, -.75], [U(b), q, 0], [U(a), p, 0], null, SHADE, M.PLASTER); }
  for (const [c, k] of [[-HALF, 1], [HALF, 0]]) { const u = U(c); f.wall(k ? U(K.shoulder ? -K.shoulder : -PYL - .3) : u, LEDGE - .02, k ? u : U(K.shoulder ?? PYL + .3), TOP + .02, upper, M.PLASTER); k ? f.quad([u, LEDGE, 0], [u, LEDGE, -.75], [u, SPRING, -.75], [u, SPRING, 0], null, SHADE, M.PLASTER) : f.quad([u, LEDGE, -.75], [u, LEDGE, 0], [u, SPRING, 0], [u, SPRING, -.75], null, SHADE, M.PLASTER); }
  for (let k = 0; k + 1 < PANES.length; k++) { const a = PANES[k][1], b = PANES[k + 1][0], e = -.22, u = U(a), v = U(b); f.quad([u, LEDGE - .02, e], [v, LEDGE - .02, e], [v, arch(b) + .01, e], [u, arch(a) + .01, e], null, upper, M.PLASTER); f.quad([u, LEDGE, -.75], [u, LEDGE, e], [u, arch(a), e], [u, arch(a), -.75], null, SHADE, M.PLASTER); f.quad([v, LEDGE, e], [v, LEDGE, -.75], [v, arch(b), -.75], [v, arch(b), e], null, SHADE, M.PLASTER); }
  for (const [a, b] of PANES) { const g = -.7, sg = next(), pts = range(a, b, 4), ht = max(arch(a), arch(b), a * b < 0 ? CROWN : 0) - LEDGE; for (let k = 0; k < 4; k++) f.quad([U(pts[k]), LEDGE, g], [U(pts[k + 1]), LEDGE, g], [U(pts[k + 1]), arch(pts[k + 1]), g], [U(pts[k]), arch(pts[k]), g], [[k / 4, 0], [(k + 1) / 4, 0], [(k + 1) / 4, (arch(pts[k + 1]) - LEDGE) / ht], [k / 4, (arch(pts[k]) - LEDGE) / ht]], [(b - a) / 8, ht / 8, 1], M.GLASS, [0, sg, 0, 0]);
    const nu = b - a > 2.95 ? 3 : 2, B = (p, q, v0, v1, k = .06) => f.box(p, v0, q, v1, g, g + k, STEEL, M.METAL, undefined, 'lrt'); for (let k = 0; k <= nu; k++) { const t = a + (b - a) * k / nu, t0 = k === nu ? t - .08 : k ? t - .04 : t, t1 = k === nu ? t : k ? t + .04 : t + .08; B(U(t0), U(t1), LEDGE, min(arch(t0), arch(t1)), k && k < nu ? .06 : .1); }
    const thin = nu * 3; for (let k = 1; k < thin; k++) if (k % 3) { const t = a + (b - a) * k / thin; f.wall(U(t - .012), LEDGE, U(t + .012), arch(t) - .02, STEEL, M.METAL, undefined, g + .02); }
    for (let v = LEDGE + .06; v < CROWN; v += 1.32) { const r = reach(v + .04), p = max(a, -r), q = min(b, r); if (q - p > .15) B(U(p), U(q), v - .04, v + .04); }
    for (let k = 0; k < 4; k++) f.quad([U(pts[k]), arch(pts[k]) - .12, g + .08], [U(pts[k + 1]), arch(pts[k + 1]) - .12, g + .08], [U(pts[k + 1]), arch(pts[k + 1]), g + .08], [U(pts[k]), arch(pts[k]), g + .08], null, STEEL, M.METAL); }
  for (const c of K.louvres) { const a = U(c - .5), b = U(c + .5), g = -.62; f.box(a, LEDGE + .1, b, LEDGE + 1.25, g, g + .2, ZINC, M.METAL, undefined, 'lrt'); for (let k = 0; k < 5; k++) f.box(a + .08, LEDGE + .22 + k * .2, b - .08, LEDGE + .3 + k * .2, g + .2, g + .25, STEEL, M.METAL, undefined, 't'); } // air louvres in two of the windows

  // sheet metal over the edge of the gable, and its back above the roof
  const edge = [...GABLE, ...[...GABLE].reverse().slice(1).map(([t, y]) => [-t, y])].map(([t, y]) => [-t, y]);
  for (let k = 0; k + 1 < edge.length; k++) { const [a, p] = edge[k], [b, q] = edge[k + 1], l = hypot(b - a, q - p), E = .09, uv = [[0, 0], [l, 0], [l, THICK], [0, THICK]]; f.quad([U(a), p + E, .12], [U(b), q + E, .12], [U(b), q + E, -THICK], [U(a), p + E, -THICK], uv, ZINC, M.ROOF_METAL); f.quad([U(a), p - .1, .12], [U(b), q - .1, .12], [U(b), q + E, .12], [U(a), p + E, .12], null, ZINC, M.METAL); f.quad([U(a), p - .1, 0], [U(b), q - .1, 0], [U(b), q - .1, .12], [U(a), p - .1, .12], null, ZINC, M.METAL); }
  const back = [...new Set([...GABLE, ...SKIN].flatMap(([t]) => [t, -t]))].filter(t => abs(t) <= SKIN[0][0]).sort((a, b) => a - b); for (let k = 0; k + 1 < back.length; k++) { const a = back[k], b = back[k + 1], y = t => along(SKIN, t) - .05, h = t => abs(t) > GABLE[0][0] - .2 ? GABLE[0][1] + .3 : top(t) + .09; f.quad([U(b), y(b), -THICK], [U(a), y(a), -THICK], [U(a), h(a), -THICK], [U(b), h(b), -THICK], null, SHADE, M.PLASTER); }
  lights.push([...f.P(U(-PYL - .9), 7, 1.7), .45], [...f.P(U(PYL + .9), 7, 1.7), .45]);
  for (const c of [-1, 1]) { const p = f.P(U(c * PYL), 0, FRONT), q = f.P(U(c * H), 0, FRONT); walls.push([[p[0], p[2]], [q[0], q[2]], 0]); const i = f.P(U(c * PYL), 0, LOW); walls.push([[p[0], p[2]], [i[0], i[2]], 0]); } { const p = f.P(U(-PYL), 0, LOW), q = f.P(U(PYL), 0, LOW); walls.push([[p[0], p[2]], [q[0], q[2]], 0]); }
}
/**
 * o: middle of the canal front, d: direction along the hall, both from the ridge in the laser scan.
 * portals: middle of the portal on the south-west and north-east side; lights: middles of the skylights on either side; chimney: middle [t, w].
 */
export function pavilion({ mesh, ground, lo = 0, o, d, portals = [36.8, 36.8], skylights = [[], []], chimney, masts = [], start = .31 }) {
  reseed(start); const n = [-d[1], d[0]], G = (t, w) => [o[0] + n[0] * t + d[0] * w, o[1] + n[1] * t + d[1] * w], at = (t, y, w) => { const p = G(t, w); return [p[0], ground + y, p[1]]; }, face = (a, b) => new Face(mesh, G(...a), G(...b), ground), low = min(-.2, lo - ground), lights = [], walls = [];

  for (const s of [1, -1]) { const W = s > 0 ? 0 : L; gableFront(face([-H * s, W], [H * s, W]), GREAT, { low, lights, walls }); }

  // ---------- the long sides with the corner blocks and the portal ----------
  for (const s of [1, -1]) {
    const c = portals[s > 0 ? 0 : 1], P0 = c - 7.2, P1 = c + 7.2, OUT = 19, run = [[PYL, -LOW], [PYL, -FRONT], [H, -FRONT], [H, DEEP], [SIDE, DEEP], [SIDE, P0], [OUT, P0], [OUT, P1], [SIDE, P1], [SIDE, L - DEEP], [H, L - DEEP], [H, L + FRONT], [PYL, L + FRONT], [PYL, L + LOW]], pts = (s > 0 ? run : [...run].reverse()).map(([t, w]) => [t * s, w]), map = pts.map(p => G(...p));
    sweep(mesh, ground, map, CORNICE, TRIM); sweep(mesh, ground, map, [[.1, low], [.1, .7], [0, .78]], PLINTH, M.GRANITE);
    const flip = s > 0 ? w => w : w => L - w; // place along the wall as seen from outside
    for (let k = 0; k + 1 < map.length; k++) { const f = new Face(mesh, map[k], map[k + 1], ground), l = f.L; if (l < 5) { f.wall(0, low, l, CORN - .3, WALL, M.PLASTER); continue; }
      if (l < 8) { f.wall(0, low, l, CORN - .3, WALL, M.PLASTER); fluted(f, l / 2 + (l > 6.5 ? .1 * s : 0), 1.7, 6.95, 0); for (const u of [.35, l - .35]) f.box(u - .35, .78, u + .35, 7.2, 0, .1, WALL, M.PLASTER, undefined, 'lr'); continue; }
      if (abs(l - 14.4) < .3) { portal(f); continue; }
      const nb = round(l / 3.3), b = l / nb, cols = range(0, l, nb).slice(0, -1).map(u => [u + b / 2 - .8, u + b / 2 + .8, [[1.75, 5.95]]]); pierced(f, 0, l, low, CORN - .3, 0, cols); for (const [p, q] of cols) { windowIn(f, p, q, 1.75, 5.95, 0, 3, 4, { dp: .28 }); f.box((p + q) / 2 - .14, 6.2, (p + q) / 2 + .14, 7.0, 0, .1, TRIM, M.PLASTER); } for (let i = 0; i <= nb; i++) { const u = min(l - .35, max(.35, i * b)); f.box(u - .35, .78, u + .35, 7.2, 0, .14, WALL, M.PLASTER, undefined, 'lr'); }
      if (nb > 4) f.pipe(b * 2 + .5, .3, 7.4, .2); }
    // parapets over the corner blocks and the portal, eaves and gutter between them
    for (const [w0, w1] of [[-FRONT, DEEP], [L - DEEP, L + FRONT]]) { const near = w0 < 0, r = [[PYL, w0], [H, w0], [H, w1], [PYL, w1]].map(([t, w]) => [t * s, w]), ring = s > 0 ? r : [...r].reverse(); for (let k = 0; k < 4; k++) { const a = ring[k], b = ring[(k + 1) % 4], f = face(a, b); if (abs(a[0]) < PYL + .1 && abs(b[0]) < PYL + .1 && w1 - w0 > 7) { const f2 = near ? [[PYL * s, 0], [PYL * s, w0]] : [[PYL * s, w1], [PYL * s, L]], g = face(...(s > 0 ? f2 : [...f2].reverse())); g.wall(0, 7.6, g.L, TOP, WALL, M.PLASTER); g.box(0, TOP, g.L, TOP + .1, -.4, .06, TRIM); continue; } f.wall(0, 8.2, f.L, TOP, WALL, M.PLASTER); f.box(-.06, TOP, f.L + .06, TOP + .1, -.4, .06, TRIM); face(b, a).wall(0, TOP - .1, f.L, TOP, SHADE, M.PLASTER, undefined, .4); f.quad([f.L, TOP, -.4], [0, TOP, -.4], [0, TOP + .1, -.4], [f.L, TOP + .1, -.4], null, TRIM, M.STONE); }
      const lid = (a, b, c, d2) => { const q = [at(a * s, TOP - .1, c), at(b * s, TOP - .1, c), at(b * s, TOP - .1, d2), at(a * s, TOP - .1, d2)]; mesh.quad(...(s > 0 ? q : [...q].reverse()), null, GREY, M.ROOF_FLAT, undefined, [0, 1, 0]); }; near ? lid(PYL, H, w0, .02) : lid(PYL, H, L - .02, w1); lid(16.9, H, near ? .02 : w0, near ? w1 : L - .02); }
    { const w = (w0, w1, t0, y0, t1, y1, col, mat, over = 1) => { const q = [at(t0 * s, y0, w0), at(t0 * s, y0, w1), at(t1 * s, y1, w1), at(t1 * s, y1, w0)], l = hypot(t1 - t0, y1 - y0) * over; mesh.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), [[w0, 0], [w1, 0], [w1, l], [w0, l]], col, mat); };
      for (const [a, b] of [[DEEP, P0], [P1, L - DEEP]]) { w(a, b, 18.72, 8.2, 18.72, 8.66, ZINC, M.METAL); w(a, b, 18.72, 8.66, 18.6, 8.66, ZINC, M.METAL); w(a, b, 18.6, 8.66, 18.6, 8.5, ZINC, M.METAL); w(a, b, 18.6, 8.5, 17.3, 9.02, ROOF, M.ROOF_METAL); } // gutter
      portalTop(s, P0, P1, c);
      // the roof: a steep skirt, two flatter slopes and the raised strip along the ridge
      for (let k = 0; k + 1 < SKIN.length - 1; k++) for (const [a, b] of [[THICK, L / 2], [L / 2, L - THICK]]) w(a, b, ...SKIN[k], ...SKIN[k + 1], ROOF, M.ROOF_METAL);
      w(THICK, L - THICK, 1.6, 19.85, 1.6, 20.65, SHADE, M.METAL); w(THICK, L - THICK, 1.75, 20.62, 0, 20.98, ZINC, M.ROOF_METAL); w(THICK, L - THICK, 1.75, 20.5, 1.75, 20.62, ZINC, M.METAL);
      const [[t0, y0], [t1, y1]] = SKIN, len = hypot(t1 - t0, y1 - y0), ux = [(t1 - t0) / len, (y1 - y0) / len], S = (a, q, h) => at((t0 + ux[0] * q + ux[1] * h) * s, y0 + ux[1] * q - ux[0] * h, a), bar = (a, b, p, q, h0, h1, col, mat = M.METAL) => slab(mesh, (x, z, h) => S(x, z, h), a, b, p, q, h0, h1, col, mat, s);
      for (const m of skylights[s > 0 ? 0 : 1]) { const a = m - 1.15, b = m + 1.15, p = .85, q = 6.5, gl = [S(a, p, .14), S(b, p, .14), S(b, q, .14), S(a, q, .14)]; mesh.quad(...(s > 0 ? gl : [gl[1], gl[0], gl[3], gl[2]]), [[0, 0], [1, 0], [1, 1], [0, 1]], [2.3 / 8, 5.6 / 8, 1], M.GLASS, [0, next(), 0, 0]); for (const [x, y, z, v] of [[a - .1, a, p - .1, q + .1], [b, b + .1, p - .1, q + .1], [a, b, p - .1, p], [a, b, q, q + .1]]) bar(x, y, z, v, 0, .24, ZINC); for (const k of [1, 2]) bar(a + 2.3 * k / 3 - .03, a + 2.3 * k / 3 + .03, p, q, .14, .19, GREY); for (let k = 1; k < 6; k++) bar(a, b, p + (q - p) * k / 6 - .03, p + (q - p) * k / 6 + .03, .14, .18, GREY); }
      for (const q of [.35, 7.25]) { bar(THICK + 4.6, L - THICK - 4.6, q - .03, q + .03, .26, .3, GREY); for (let x = THICK + 4.7; x < L - 6.4; x += 1.62) bar(x - .025, x + .025, q - .05, q + .05, 0, .26, GREY); } } // snow rails
  }
  /** middle part of the long side: a broad window under a flat arch, niches between lesenes beside it */
  function portal(f) {
    const m = f.L / 2, k = [m - 5.15, m + 5.15]; pierced(f, 0, f.L, low, CORN - .3, 0, [[m - 1.7, m + 1.7, [[low, 2.5], [3.1, 5.6]]]]); windowIn(f, m - 1.7, m + 1.7, 3.1, 5.6, 0, 6, 3, { dp: .3 }); reveal(f, m - 1.7, m + 1.7, low, 2.5, 0, .4, SHADE, 'lrt'); doors(f, m - 1.7, m + 1.7, .02, 2.5, -.4); f.quad([m - 1.7, .02, 0], [m + 1.7, .02, 0], [m + 1.7, .02, -.4], [m - 1.7, .02, -.4], null, PLINTH, M.GRANITE);
    f.ring(m, 5.9, 5.4, 1.15, .22, .1, TRIM); for (const u of k) { const a = f.arc(u, 5.2, 1.3, .65, 10); f.ring(u, 5.2, 1.3, .65, .16, .1, TRIM); for (const g of [-1, 1]) f.box(u + g * .73 - .08, 1.7, u + g * .73 + .08, 5.2, 0, .1, TRIM); f.wall(u - .65, 1.7, u + .65, 5.2, SHADE, M.PLASTER, undefined, .012); for (let i = 0; i + 1 < a.length; i++) f.quad([u, 5.2, .012], [...a[i + 1], .012], [...a[i], .012], [...a[i], .012], null, SHADE, M.PLASTER, undefined); }
    for (const u of [.45, m - 3.35, m + 3.35, f.L - .45]) f.box(u - .45, .78, u + .45, 7.2, 0, .16, WALL, M.PLASTER, undefined, 'lr'); lights.push([...f.P(m, 2.8, 1.4), .4]);
  }
  /** parapet of the portal with its low gable */
  function portalTop(s, P0, P1, c) {
    const OUT = 19, X = [[P0, TOP], [c - 3.4, TOP], [c - 2.6, 9.95], [c, 10.4], [c + 2.6, 9.95], [c + 3.4, TOP], [P1, TOP]], back = 16.9, quad = (q, col, mat, uv) => mesh.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), uv || null, col, mat);
    for (let k = 0; k + 1 < X.length; k++) { const [a, p] = X[k], [b, q] = X[k + 1], y = OUT - .02; quad([at(y * s, 8.2, a), at(y * s, 8.2, b), at(y * s, q, b), at(y * s, p, a)], WALL, M.PLASTER); quad([at((y + .1) * s, p - .02, a), at((y + .1) * s, q - .02, b), at((y + .1) * s, q + .1, b), at((y + .1) * s, p + .1, a)], TRIM, M.STONE); quad([at((y + .1) * s, p + .1, a), at((y + .1) * s, q + .1, b), at((back - (p + q - 2 * TOP) * .35) * s, q + .1, b), at((back - (p + q - 2 * TOP) * .35) * s, p + .1, a)], ZINC, M.ROOF_METAL); quad([at(y * s, p - .02, a), at(y * s, q - .02, b), at((y + .1) * s, q - .02, b), at((y + .1) * s, p - .02, a)], TRIM, M.STONE); }
    for (const [w, k] of [[P0, 1], [P1, 0]]) { const q = [at(back * s, 8.2, w), at((OUT - .02) * s, 8.2, w), at((OUT - .02) * s, TOP + .1, w), at(back * s, TOP + .1, w)]; mesh.quad(...(k === (s > 0 ? 1 : 0) ? q : [q[1], q[0], q[3], q[2]]), null, WALL, M.PLASTER); }
  }

  if (chimney) { // plain stack beside the front gable, a wider foot and a flaring crown with slots
    const [t, w] = chimney, box = (h, y0, y1, col = WALL, e = 0) => { const r = [[t - h, w - h], [t + h, w - h], [t + h, w + h], [t - h, w + h]]; for (let k = 0; k < 4; k++) { const f = face(r[k], r[(k + 1) % 4]); f.wall(0, y0, f.L, y1, col, M.PLASTER); } if (e) mesh.quad(...r.map(p => at(p[0], y1, p[1])).reverse(), null, col, M.PLASTER, undefined, [0, 1, 0]); return r; };
    box(2.05, 9, 16.2); box(1.93, 16.2, 22.1); const ring = h => [[t - h, w - h], [t + h, w - h], [t + h, w + h], [t - h, w + h]].map(p => G(...p)); sweep(mesh, ground, ring(1.93), [[.12, 16.1], [.12, 16.2], [0, 16.32]], TRIM, M.STONE, true); sweep(mesh, ground, ring(1.93), [[0, 22], [.1, 22.06], [.1, 22.2], [0, 22.26]], TRIM, M.STONE, true);
    const r = box(1.93, 22.1, 23.8, SHADE); for (let k = 0; k < 4; k++) { const f = face(r[k], r[(k + 1) % 4]); for (let i = 0; i <= 8; i++) { const u = .16 + (f.L - .32) * i / 8; f.box(u - .13, 22.26, u + .13, 23.7, 0, .12, WALL, M.PLASTER, undefined, 'lr'); } } sweep(mesh, ground, ring(1.93), [[0, 23.6], [.14, 23.68], [.32, 24.0], [.36, 24.0], [.36, 24.2], [-1.92, 24.3]], TRIM, M.STONE, true);
  }
  for (const [t, w, h] of masts) { const y = along(GABLE, t) + .05; mesh.tube(at(t, y, w), at(t, y + h, w), .05, .04, 6, GREY, M.METAL); mesh.tube(at(t, y + h * .45, w), at(t, y + h, w), .13, .13, 8, ZINC, M.METAL); }

  // ---------- the simple version seen from far away ----------
  const hull = (h, y0, y1, w0, w1, wall, roof = ROOF) => ({ r: [G(-h, w0), G(h, w0), G(h, w1), G(-h, w1)], y0, y1, top: y1, wall, roof }), GLASSY = mul(WALL, .55);
  return { G, at, face, lights, walls, shells: [hull(18.6, 0, 9, -.5, L + .5, WALL), hull(16.4, 9, 11.5, 0, L, ROOF), hull(14.4, 11.5, 14.6, 0, L, ROOF), hull(12.2, 14.6, 17, 0, L, ROOF), hull(8.8, 17, 19, 0, L, ROOF), hull(4, 19, 20.6, 0, L, ROOF),
    ...[[-.12, .5], [L - .5, L + .12]].flatMap(([a, b]) => [hull(16.6, 9, 13.6, a, b, WALL), hull(14.4, 13.6, 17, a, b, WALL), hull(10, 17, 19.6, a, b, WALL), hull(4.5, 19.6, 21.4, a, b, WALL)]), ...[[-.2, .4], [L - .4, L + .2]].flatMap(([a, b]) => [hull(12, 9, 12.4, a, b, GLASSY), hull(9.6, 12.4, 15.2, a, b, GLASSY), hull(5.6, 15.2, 17.6, a, b, GLASSY)]), ...(chimney ? [{ ...hull(1, 0, 24.3, 0, 1, WALL), r: [[-2, -2], [2, -2], [2, 2], [-2, 2]].map(([a, b]) => G(chimney[0] + a, chimney[1] + b)) }] : [])] };
}
function sweepPlinth(f, parts, d) { for (const [a, b] of parts) f.box(a, -.4, b, .7, d, d + .1, PLINTH, M.GRANITE, undefined, 't'); }
/** a bar lying on a slope: P(along, up the slope, off the slope) */
function slab(mesh, P, a, b, p, q, h0, h1, col, mat, s) { const Q = l => mesh.quad(...(s > 0 ? l : [l[1], l[0], l[3], l[2]]), null, col, mat); Q([P(a, p, h1), P(b, p, h1), P(b, q, h1), P(a, q, h1)]); Q([P(a, p, h0), P(b, p, h0), P(b, p, h1), P(a, p, h1)]); Q([P(a, q, h1), P(b, q, h1), P(b, q, h0), P(a, q, h0)]); Q([P(a, p, h1), P(a, q, h1), P(a, q, h0), P(a, p, h0)]); Q([P(b, p, h0), P(b, q, h0), P(b, q, h1), P(b, p, h1)]); }
