// Panel van in traffic: third generation Sprinter, standard length, high roof (5.93 x 2.02 x 2.62 m, wheelbase 3.665 m), without badges.
// The skin is one half shell of loops around the van (rear centre -> side -> nose or windscreen centre). Windows, lamps, seams and wheel openings
// are then cut into its triangles as flat outlines, so that their edges are exact and nothing lies on top of anything else.
import { Mesh, Soup, MAT, box, tube, plate, wheelFrom, cr, curve, mir, mix, mixv, sat, smooth, norm, cross, sub, add, mul, hex } from './kit.mjs';

const AX = 1.8325, R = .356;
export const SPEC = { id: 'sprinter', name: 'Sprinter', length: 5.932, width: 2.02, height: 2.62, front: 2.8325, rear: 3.0995, axle: AX, track: 1.7, wheelR: R, mass: 2300 };
const PAINT = MAT.paint(hex('#b4b8bc')), PLASTIC = [MAT.black[0], [.03, .031, .033], [0, 0]], BLACK = MAT.black, DARK = MAT.dark, SEAM = [MAT.dark[0], [.012, .012, .013], [0, 0]];

/* ---------- the half shell ---------- */
const NR = 6, NC = 5, NS = 20, A = NR + NC + NS, NF = 16; // columns: rear face, rear corner, side, front (column A is the foot of the windscreen pillar)
const YB = 1.25; // height of the waist
const LW = curve([[.24, .955], [.3, .985], [.42, .995], [.6, .998], [.85, .998], [1.1, .995], [YB, .991]]); // half width below the waist
const WA = curve([[.24, .945], [.3, .972], [.6, .988], [.85, .984], [1.0, .97], [1.12, .95], [YB, .915]]); // the same at the foot of the pillar
const REAR = curve([[.24, -3.03], [.6, -3.045], [1.2, -3.045], [2.12, -3.02]]);
/** rear face, corner and side of one loop; ends at [wa, za] */
const ring = (y, w, wa, za, zr, rc) => { const o = [];
  for (let i = 0; i < NR; i++) { const x = (w - rc) * i / NR; o.push([x, y, zr + .012 * (x / (w || 1)) ** 2]); }
  for (let i = 0; i < NC; i++) { const a = i / NC * Math.PI / 2; o.push([w - rc + Math.sin(a) * rc, y, zr + .012 + rc * (1 - Math.cos(a))]); }
  const z0 = zr + .012 + rc; for (let i = 0; i <= NS; i++) { const t = i / NS, z = mix(z0, za, t); o.push([mix(w, wa, sat((z - za + 1.0) / 1.0) ** 2.2), y, z]); } return o; };
const front = (y, wa, za, zf, sq = 1) => cr([[wa, za], [wa * .9, mix(za, zf, .42 * sq)], [wa * .7, mix(za, zf, .74)], [wa * .36, mix(za, zf, .945)], [0, zf]], NF / 4).slice(1).map(([x, z]) => [Math.max(0, x), y, z]);
const ZA = 1.74, BT = .655; // foot of the pillar; top of the front bumper
const NOSEY = [.24, .3, .4, .5, .58, .635, BT, BT + .001, .74, .83, .91, .97, 1.01, 1.04, 1.065, 1.08], upTo = (y, top) => y <= BT + .001 ? y : mix(BT, top, (y - BT) / (NOSEY.at(-1) - BT)); // levels of the nose on the centre line; its last row is PU
const LOWY = NOSEY.filter(y => y !== BT + .001).map(y => upTo(y, YB)); // the side has the same levels, so that both meet without a gap
const low = LOWY.map(y => ring(y, LW(y), WA(y), ZA, REAR(y), .1));
const cowl = cr([[WA(YB), YB, ZA], [.845, 1.272, 1.885], [.655, 1.298, 2.0], [.34, 1.322, 2.07], [0, 1.33, 2.09]], NF / 4).slice(1);
const belt = [...low.at(-1), ...cowl], header = [...ring(2.12, .942, .8, 1.02, -3.02, .1), ...front(2.12, .8, 1.02, 1.3)];
const UPT = [0, .14, .3, .48, .66, .84, 1];
const up = UPT.map(t => belt.map((p, i) => { const q = mixv(p, header[i], t), b = Math.sin(Math.PI * t); q[0] += .012 * b * sat(q[0] / .5); if (i > A) { q[2] += .022 * b; q[1] += .014 * b; } return q; }));
//            y     half    pillar x  z     front z  rear z  corner
const ROOF = [[2.22, .93, .775, .93, 1.185, -3.015, .1], [2.32, .912, .735, .82, 1.055, -3.008, .105], [2.41, .885, .69, .68, .9, -2.995, .12], [2.48, .845, .64, .53, .735, -2.968, .14], [2.53, .79, .58, .36, .55, -2.92, .15], [2.565, .715, .51, .16, .33, -2.84, .15], [2.592, .59, .4, -.1, .05, -2.7, .14], [2.61, .38, .24, -.45, -.35, -2.45, .1], [2.62, .0, .0, -.9, -.9, -2.0, 0]];
for (const [y, w, wa, za, zf, zr, rc] of ROOF) up.push([...ring(y, w, wa, za, zr, rc), ...front(y, wa, za, zf)]);
// nose: outline at bumper height and along the front edge of bonnet and wings
const NLO = cr([[1, ZA], [.998, 2.02], [.982, 2.3], [.9, 2.545], [.7, 2.71], [.37, 2.797], [0, 2.8325]].map(([x, z], i) => [x, z]), 1), NLOW = cr(NLO, 1);
const plan = (c, n) => { const f = cr(c, 24), L = [0]; for (let i = 1; i < f.length; i++) L.push(L[i - 1] + Math.hypot(...f[i].map((v, j) => v - f[i - 1][j]))); const T = L.at(-1); return Array.from({ length: n + 1 }, (_, k) => { const d = T * k / n; let i = 0; while (i + 2 < L.length && L[i + 1] < d) i++; return mixv(f[i], f[i + 1], sat((d - L[i]) / (L[i + 1] - L[i] || 1))); }); };
const PL = plan(NLOW, NF), PU = plan([[1, ZA, YB], [.975, 2.02, 1.205], [.925, 2.27, 1.145], [.8, 2.465, 1.105], [.58, 2.585, 1.09], [.29, 2.645, 1.092], [0, 2.66, 1.095]], NF);
const nose = NOSEY.map((y, j) => PL.map((l, i) => { const u = PU[i], e = i / NF, yy = upTo(y, u[2]), t = sat((y - BT) / (NOSEY.at(-1) - BT)), s = .25 * t + .75 * t ** 3.2;
  const inn = y <= BT ? .05 * sat((.4 - y) / .16) ** 1.6 + .01 * sat((y - .6) / .055) ** 2 : .02 * smooth(0, .25, e); // chin and rounded top edge; the painted part stands back a little
  const wa = WA(Math.min(yy, YB)), nz = smooth(.2, .75, e), x = l[0] * mix(wa, .988, sat(e * 3)), xu = u[0] * mix(WA(YB), .95, sat(e * 3)); return [i ? Math.max(0, mix(mix(x, xu, s), WA(Math.min(yy, YB)), i === 1 ? .5 : 0) - inn * (1 - nz) * sat(e * 5)) : WA(Math.min(yy, YB)), yy, mix(l[1], u[1], s) - inn * nz]; }));
nose.at(-1)[0] = [...belt[A]];

/* ---------- triangles with a normal and a flat coordinate per corner ---------- */
const mk = () => { const T = [];
  const grid = (g, c, a, mat) => { for (let i = 0; i + 1 < c.length; i++) for (let j = 0; j + 1 < c[i].length; j++) { const q = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([k, l]) => ({ p: c[k][l], a: a(k, l) })); const mt = typeof mat === 'function' ? mat(i, j) : mat;
    for (const v of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { const n = cross(sub(v[1].p, v[0].p), sub(v[2].p, v[0].p)); if (Math.hypot(...n) > 1e-8) T.push({ v: v.map(o => ({ ...o })), f: n, g, mat: mt }); } } };
  const col = (L, i0, i1) => Array.from({ length: i1 - i0 + 1 }, (_, i) => L.map(l => l[i + i0])), CN = NR + NC;
  const arc = PL.map(() => 0); for (let i = NF - 1; i >= 0; i--) arc[i] = arc[i + 1] + Math.hypot(PL[i][0] - PL[i + 1][0], PL[i][1] - PL[i + 1][1]); // distance from the centre line along the bumper
  const cl = col(low, 0, A), cu = col(up, 0, A + NF), zy = c => (i, j) => [c[i][j][2], c[i][j][1]], rx = c => (i, j) => { const w = c[CN][j][0]; return [i <= NR ? c[i][j][0] : c[NR][j][0] + (i - NR) / NC * .157, c[i][j][1], w]; };
  grid('rear', cl.slice(0, CN + 1), rx(cl), PAINT); grid('side', cl.slice(CN), (i, j) => zy(cl)(i + CN, j), PAINT);
  grid('rear', cu.slice(0, CN + 1), rx(cu), PAINT); grid('side', cu.slice(CN, A + 1), (i, j) => zy(cu)(i + CN, j), PAINT);
  const cs = cu.slice(A), H = UPT.length - 1; grid('screen', cs, (i, j) => [i / NF * .9, j <= H ? UPT[j] : 1 + (j - H) * .2], PAINT);
  const cn = col(nose, 0, NF), nb = NOSEY.indexOf(BT); grid('nose', cn, (i, j) => [arc[i], cn[i][j][1]], (i, j) => j <= nb ? PLASTIC : PAINT);
  const B = 7, cb = PU.map((_, i) => Array.from({ length: B + 1 }, (_, k) => { const t = k / B, p = mixv(cn[i].at(-1), i ? cowl[i - 1] : belt[A], t); p[1] += .035 * Math.sin(Math.PI * t) * smooth(0, .35, i / NF) * (1 - .3 * t); return p; })); grid('bonnet', cb, (i, j) => [cb[i][j][0], cb[i][j][2]], PAINT);
  // smooth normals, except across sharp folds; on the centre line the normal has no sideways part
  const key = p => p.map(v => Math.round(v * 5e3)).join(), map = new Map(), lim = Math.cos(36 * Math.PI / 180); for (const t of T) { t.u = norm(t.f); for (const v of t.v) { const k = key(v.p); map.has(k) ? map.get(k).push(t) : map.set(k, [t]); } }
  for (const t of T) for (const v of t.v) { let n = [0, 0, 0]; for (const o of map.get(key(v.p))) if (o.u[0] * t.u[0] + o.u[1] * t.u[1] + o.u[2] * t.u[2] > lim) n = add(n, o.f); if (v.p[0] < 1e-6) n[0] = 0; v.n = norm(n); }
  return T; };

/* ---------- cutting outlines into the skin ---------- */
const lerpV = (a, b, t) => ({ p: mixv(a.p, b.p, t), n: norm(mixv(a.n, b.n, t)), a: mixv(a.a, b.a, t) });
const inside = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const touches = (a, b, v) => { let t0 = 0, t1 = 1; const s = Math.sign((v[1].a[0] - v[0].a[0]) * (v[2].a[1] - v[0].a[1]) - (v[1].a[1] - v[0].a[1]) * (v[2].a[0] - v[0].a[0])); if (!s) return false;
  for (let k = 0; k < 3; k++) { const p = v[k].a, q = v[(k + 1) % 3].a, f = o => s * ((q[0] - p[0]) * (o[1] - p[1]) - (q[1] - p[1]) * (o[0] - p[0])), A0 = f(a), B0 = f(b); if (A0 <= 1e-9 && B0 <= 1e-9) return false; if (A0 < 0) t0 = Math.max(t0, A0 / (A0 - B0)); else if (B0 < 0) t1 = Math.min(t1, A0 / (A0 - B0)); } return t1 - t0 > 1e-6; };
/** joins the pieces of one triangle again into as few triangles as possible; returns them unchanged if that does not work out */
const merge = L => { if (L.length < 3) return L; const key = q => Math.round(q[0] * 2e5) + ',' + Math.round(q[1] * 2e5), V = new Map(); for (const v of L) for (const o of v) if (!V.has(key(o.a))) V.set(key(o.a), o);
  const E = new Map(), all = [...V], area = v => ((v[1].a[0] - v[0].a[0]) * (v[2].a[1] - v[0].a[1]) - (v[1].a[1] - v[0].a[1]) * (v[2].a[0] - v[0].a[0])) / 2; let sum = 0;
  for (const v of L) { sum += area(v); for (let k = 0; k < 3; k++) { const p = v[k].a, q = v[(k + 1) % 3].a, d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d); if (l < 1e-9) continue; const on = all.map(([i, o]) => { const w = [o.a[0] - p[0], o.a[1] - p[1]]; return [(w[0] * d[0] + w[1] * d[1]) / l, Math.abs(w[0] * d[1] - w[1] * d[0]) / l, i]; }).filter(o => o[1] < 6e-6 && o[0] > -6e-6 && o[0] < l + 6e-6).sort((a, b) => a[0] - b[0]).map(o => o[2]);
    for (let i = 0; i + 1 < on.length; i++) { const f = on[i] + '|' + on[i + 1], b = on[i + 1] + '|' + on[i]; E.has(b) ? E.delete(b) : E.set(f, [on[i], on[i + 1]]); } } }
  const next = new Map(); for (const [a, b] of E.values()) { if (next.has(a)) return L; next.set(a, b); }
  const loops = []; while (next.size) { const l = []; let k = next.keys().next().value; while (next.has(k)) { l.push(V.get(k)); const n = next.get(k); next.delete(k); k = n; }
    for (let ch = true; ch && l.length > 3;) { ch = false; for (let i = 0; i < l.length; i++) { const a = l[(i + l.length - 1) % l.length].a, b = l[i].a, c = l[(i + 1) % l.length].a, w = Math.hypot(c[0] - a[0], c[1] - a[1]); if (w > 1e-7 && Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / w < 4e-6 && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) > 0) { l.splice(i, 1); ch = true; break; } } } loops.push(l); }
  const sg = l => { let a = 0; l.forEach((o, i) => { const q = l[(i + 1) % l.length]; a += o.a[0] * q.a[1] - q.a[0] * o.a[1]; }); return a / 2 * Math.sign(sum); }, outer = loops.filter(l => sg(l) > 0), holes = loops.filter(l => sg(l) <= 0); if (outer.length > 1 && holes.length) return L;
  const out = []; for (const l of outer) { const P = [...l, ...holes.flat()], h = new Mesh(); h.polygon([l, ...holes].map(r => r.map(o => [o.a[0], o.a[1]])), 0, [0, 0, 0], 0); for (let k = 0; k < h.i.length; k += 3) { const v = [0, 1, 2].map(j => P[h.i[k + j]]); if (area(v) * sum < 0) v.reverse(); if (Math.abs(area(v)) > 1e-12) out.push(v); } }
  return out.length < L.length && Math.abs(out.reduce((a, v) => a + area(v), 0) - sum) < 1e-7 + Math.abs(sum) * 1e-5 ? out : L; };
/** gives the part of group g inside the outline a new material (or null = hole); returns the pieces inside */
const cut = (T, g, poly, mat, tag) => { const X = poly.map(p => p[0]), Y = poly.map(p => p[1]), bb = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)], out = [], hit = [];
  for (const t of T) { const ax = t.v.map(v => v.a[0]), ay = t.v.map(v => v.a[1]); if (t.g !== g || Math.max(...ax) <= bb[0] || Math.min(...ax) >= bb[1] || Math.max(...ay) <= bb[2] || Math.min(...ay) >= bb[3]) { out.push(t); continue; }
    let L = [t.v]; for (let e = 0; e < poly.length; e++) { const a = poly[e], b = poly[(e + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, N = [];
      for (const v of L) { if (!touches(a, b, v)) { N.push(v); continue; } const d = v.map(o => { const q = (o.a[0] - a[0]) * nx + (o.a[1] - a[1]) * ny; return Math.abs(q) < 2e-5 ? 0 : q; }); if (d.every(q => q >= 0) || d.every(q => q <= 0)) { N.push(v); continue; }
        for (const s of [1, -1]) { const p = []; for (let k = 0; k < 3; k++) { const o = v[k], q = v[(k + 1) % 3], d0 = d[k] * s, d1 = d[(k + 1) % 3] * s; if (d0 >= 0) p.push(o); if (d0 * d1 < 0) p.push(lerpV(o, q, d0 / (d0 - d1))); } for (let k = 1; k + 1 < p.length; k++) N.push([p[0], p[k], p[k + 1]]); } } L = N; }
    const IN = L.map(v => inside(poly, (v[0].a[0] + v[1].a[0] + v[2].a[0]) / 3, (v[0].a[1] + v[1].a[1] + v[2].a[1]) / 3)); if (!IN.some(Boolean)) { out.push(t); continue; }
    for (const io of [true, false]) (tag ? q => q : merge)(L.filter((_, k) => IN[k] === io)).forEach(v => { const n = { ...t, v }; if (io) { hit.push({ ...n }); if (mat === null) return; if (mat) n.mat = mat; if (tag) n.tag = tag; } out.push(n); }); }
  T.length = 0; for (const t of out) T.push(t); return hit; };
/** outline with rounded corners; r = one radius or one per corner */
const round = (p, r, n = 3) => p.flatMap((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], ra = Array.isArray(r) ? r[i] : r; if (!ra) return [q]; const la = Math.hypot(a[0] - q[0], a[1] - q[1]), lb = Math.hypot(b[0] - q[0], b[1] - q[1]), d = Math.min(ra, la * .49, lb * .49), s = mixv(q, a, d / la), e = mixv(q, b, d / lb); return Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return mixv(mixv(s, q, t), mixv(q, e, t), t); }); });
const rect = (x0, x1, y0, y1, r = 0, n = 3) => round([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], r, n);
const disc = (x, y, r, n = 20, ry = r) => Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * 2 * Math.PI) * r, y + Math.sin(k / n * 2 * Math.PI) * ry]);
/** outline moved outwards by d (inwards when negative) */
const grow = (p, d) => { let a = 0; p.forEach((q, i) => { const s = p[(i + 1) % p.length]; a += q[0] * s[1] - s[0] * q[1]; }); const g = Math.sign(a) * d; return p.map((q, i) => { const o = p[(i + p.length - 1) % p.length], s = p[(i + 1) % p.length], u = [q[0] - o[0], q[1] - o[1]], w = [s[0] - q[0], s[1] - q[1]], lu = Math.hypot(...u) || 1, lw = Math.hypot(...w) || 1, n = [u[1] / lu + w[1] / lw, -u[0] / lu - w[0] / lw], c = 1 + (u[0] * w[0] + u[1] * w[1]) / lu / lw; return [q[0] + n[0] * g / Math.max(c, .5), q[1] + n[1] * g / Math.max(c, .5)]; }); };
/** seam along a line */
const seam = (T, g, p, w = .007, mat = SEAM) => { for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l * w / 2, (b[1] - a[1]) / l * w / 2]; cut(T, g, [[a[0] - d[0] - d[1], a[1] - d[1] + d[0]], [a[0] - d[0] + d[1], a[1] - d[1] - d[0]], [b[0] + d[0] + d[1], b[1] + d[1] - d[0]], [b[0] + d[0] - d[1], b[1] + d[1] + d[0]]], mat); } };
/** stamped panel: the field inside the outline lies `deep` lower, with a sloping edge of width w */
const stamp = (T, g, o, w, deep, axis) => { const q = grow(o, -w); cut(T, g, o, undefined, 'edge'); cut(T, g, q, undefined, 'field'); 
  const near = c => { let d2 = 1e9, nn = [0, 0]; o.forEach((p, i) => { const r = o[(i + 1) % o.length], l = Math.hypot(r[0] - p[0], r[1] - p[1]); if (l < 1e-6) return; const k = sat(((c[0] - p[0]) * (r[0] - p[0]) + (c[1] - p[1]) * (r[1] - p[1])) / l / l), dx = c[0] - p[0] - k * (r[0] - p[0]), dy = c[1] - p[1] - k * (r[1] - p[1]), d = Math.hypot(dx, dy); if (d < d2) { d2 = d; nn = [dx / (d || 1), dy / (d || 1)]; } }); return [d2, nn]; };
  for (const t of T) if (t.tag) { const edge = t.tag === 'edge', nn = edge ? near([0, 1].map(k => (t.v[0].a[k] + t.v[1].a[k] + t.v[2].a[k]) / 3))[1] : 0, k = deep / w; t.tag = 0;
    t.v = t.v.map(v => { const p = [...v.p], n = [...v.n]; p[axis] -= Math.sign(v.n[axis]) * deep * (edge ? sat(near(v.a)[0] / w) : 1); if (edge) { n[axis === 0 ? 2 : 0] += nn[0] * k; n[1] += nn[1] * k; } return { p, n: norm(n), a: v.a }; }); } };

const emit = (m, T, g) => { const seen = new Map(); for (const t of T) { const [mat, c, e] = t.mat, ix = t.v.map(v => { const k = [...v.p.map(q => Math.round(q * 1e5)), ...v.n.map(q => Math.round(q * 60)), mat, c, e].join(); let i = seen.get(k); if (i === undefined) seen.set(k, i = m.vert([g * (v.p[0] < 1e-6 ? -2e-4 : v.p[0]), v.p[1], v.p[2]], [g * v.n[0], v.n[1], v.n[2]], [v.p[2], v.p[1]], c, mat, e)); return i; }); g > 0 ? m.tri(ix[0], ix[1], ix[2]) : m.tri(ix[0], ix[2], ix[1]); } };

export function body() {
  const m = new Mesh(), T = mk(), base = [...T], s = new Soup();
  /** point and normal of the untouched skin at flat coordinate (u, v) of a group */
  const byG = {}; for (const t of base) (byG[t.g] ??= []).push(t);
  const on = (g, u, v) => { let best = null, bd = -1e9; for (const t of byG[g]) { const a = t.v[0].a, b = t.v[1].a, c = t.v[2].a, d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(d) < 1e-12) continue; const k1 = ((u - a[0]) * (c[1] - a[1]) - (v - a[1]) * (c[0] - a[0])) / d, k2 = ((b[0] - a[0]) * (v - a[1]) - (b[1] - a[1]) * (u - a[0])) / d, e = Math.min(k1, k2, 1 - k1 - k2); if (e > bd) { bd = e; best = [t, k1, k2]; } if (e >= 0) break; }
    const [t, k1, k2] = best, f = q => [0, 1, 2].map(j => t.v[0][q][j] * (1 - k1 - k2) + t.v[1][q][j] * k1 + t.v[2][q][j] * k2); return { p: f('p'), n: norm(f('n')) }; };
  const off = (g, u, v, d) => { const o = on(g, u, v); return add(o.p, mul(o.n, d)); };

  /* front: shared by both halves */
  const lamp = round([[.545, .835], [.79, .80], [1.0, .86], [1.235, 1.075], [1.225, 1.125], [.98, 1.085], [.565, 1.015]], [.04, .08, .1, .03, .03, .2, .04]);
  cut(T, 'nose', grow(lamp, .007), SEAM); cut(T, 'nose', lamp, MAT.lens);
  const inL = grow(lamp, -.016); cut(T, 'nose', inL, [MAT.lens[0], [.035, .037, .042], [0, 0]]);
  cut(T, 'nose', disc(.655, .92, .07), MAT.chrome); cut(T, 'nose', disc(.655, .92, .059), MAT.head); cut(T, 'nose', disc(.83, .94, .07), MAT.chrome); cut(T, 'nose', disc(.83, .94, .059), MAT.lens);
  cut(T, 'nose', round([[.94, .915], [1.0, .925], [1.17, 1.075], [1.12, 1.078], [.95, .965]], .015), MAT.amber); cut(T, 'nose', [[.575, .848], [.79, .817], [.985, .872], [1.10, .975], [1.075, .975], [.975, .889], [.79, .834], [.575, .865]], MAT.drl);
  const grille = round([[-.1, .672], [.385, .672], [.485, .84], [.505, .955], [.47, 1.028], [-.1, 1.045]], [0, .05, .08, .05, .04, 0]);
  cut(T, 'nose', grow(grille, .016), MAT.grey); const hole = cut(T, 'nose', grille, null);
  for (const t of hole) T.push({ ...t, g: 'back', mat: DARK, v: t.v.map(v => ({ ...v, p: [v.p[0], v.p[1], v.p[2] - .045] })) });
  for (let i = 0; i < grille.length; i++) { const a = grille[i], b = grille[(i + 1) % grille.length]; if (Math.max(a[0], b[0]) <= 0) continue; const A1 = a[0] < 0 ? mixv(a, b, a[0] / (a[0] - b[0])) : a, B1 = b[0] < 0 ? mixv(a, b, a[0] / (a[0] - b[0])) : b, P = on('nose', ...A1).p, Q = on('nose', ...B1).p, z = p => [p[0], p[1], p[2] - .046]; s.both(P, Q, z(Q), z(P), BLACK); }
  // openings in the bumper: wide lower intake and the pockets beside it
  cut(T, 'nose', rect(-.1, .52, .29, .385, .03), DARK); cut(T, 'nose', round([[.62, .33], [.86, .33], [.92, .47], [.66, .47]], .03), DARK); cut(T, 'nose', disc(.77, .4, .045, 16), MAT.lens);
  seam(T, 'nose', [[-.1, .575], [.55, .575], [.72, .60], [1.3, .60]], .006);
  // bonnet: seam to the wings, and the dark tray in front of the windscreen
  seam(T, 'bonnet', cr([[.80, 2.44], [.835, 2.27], [.825, 2.06], [.77, 1.965]], 4), .007);
  cut(T, 'screen', rect(.055, .95, -.05, .97, .05), BLACK); cut(T, 'screen', rect(.075, .95, .035, .925, .05), MAT.glass);

  /* rear: doors, lamps, seams */
  const lampR = rect(.862, .99, .86, 1.46, .025);
  cut(T, 'rear', [[-.1, .1], [1.3, .1], [1.3, .6], [-.1, .6]], PLASTIC);
  seam(T, 'rear', [[0, .62], [0, 2.40]], .014); seam(T, 'rear', round([[-.05, .625], [.835, .625], [.815, 2.40], [-.05, 2.42]], [0, .03, .06, 0]), .009);
  cut(T, 'rear', grow(lampR, .006), SEAM); cut(T, 'rear', lampR, MAT.tail); cut(T, 'rear', rect(.872, .98, 1.27, 1.45, .015), MAT.brake); cut(T, 'rear', rect(.872, .98, 1.10, 1.255, .015), MAT.amber); cut(T, 'rear', rect(.872, .98, .985, 1.085, .015), MAT.reverse);
  cut(T, 'rear', rect(-.1, .16, 2.455, 2.485, .01), MAT.brake);
  stamp(T, 'rear', rect(.10, .735, 1.30, 2.26, .07), .024, .012, 2); stamp(T, 'rear', rect(.10, .75, .74, 1.17, .05), .024, .010, 2);

  /* wheel openings */
  const AR = .432, AY = .372, arch = z => [[z + AR, .1], ...Array.from({ length: 25 }, (_, k) => [z + Math.cos(k / 24 * Math.PI) * AR, AY + Math.sin(k / 24 * Math.PI) * AR]), [z - AR, .1]];
  /* sides */
  for (const g of [1, -1]) {
    const S = T.map(t => ({ ...t })), W = round([[1.515, 1.345], [1.40, 1.20], [.93, 1.195], [.80, 1.285], [.38, 1.295], [.385, 2.045], [.965, 2.045]].reverse(), [.03, .06, .07, .07, .06, .07, .03].slice().reverse());
    cut(S, 'side', grow(W, .018), BLACK); cut(S, 'side', W, MAT.glass); seam(S, 'side', [[1.13, 1.225], [1.13, 1.80]], .03, BLACK);
    const door = round([[1.40, .36], [.335, .36], [.335, 2.11], [.92, 2.11], [1.565, 1.34], [1.53, 1.0], [1.40, .80]], [0, .04, .06, .08, .12, .1, .1]); seam(S, 'side', [...door, door[0]], .007);
    const zd = -.985; if (g < 0) seam(S, 'side', [...round([[.285, .36], [.285, 2.20], [zd, 2.20], [zd, .36]], [0, .05, .05, 0]), [.285, .36]], .007); else seam(S, 'side', [[.285, .36], [.285, 2.2]], .004);
    stamp(S, 'side', rect(-.93, .215, 1.33, 2.13, .08), .026, .013, 0); stamp(S, 'side', rect(-.93, g < 0 ? 0 : .215, .80, 1.17, .06), .026, .011, 0);
    stamp(S, 'side', rect(-2.76, -1.05, 1.33, 2.13, .08), .026, .013, 0); stamp(S, 'side', rect(-2.76, -1.05, .88, 1.17, .06), .026, .011, 0);
    if (g < 0) cut(S, 'side', rect(-2.62, zd - .004, 1.232, 1.268, .008), DARK); 
    seam(S, 'side', [[-2.93, 2.235], [.9, 2.235]], .008); // roof joint
    cut(S, 'side', [[-3, .1], [-AX, .1], [-AX, .6], [-3, .6]], PLASTIC); cut(S, 'side', [[-AX, .1], [ZA + .1, .1], [ZA + .1, .33], [-AX, .33]], BLACK);
    for (const z of [AX, -AX]) cut(S, 'side', arch(z), null);
    // the front opening runs across the fold between door side and nose: the same circle in coordinates of the nose
    { const sw = S.map(t => t.g === 'nose' ? { ...t, v: t.v.map(v => ({ ...v, a: [v.p[2], v.p[1], 0, v.a[0], v.a[1]] })) } : t); S.length = 0; for (const t of sw) S.push(t); cut(S, 'nose', arch(AX), null); }
    emit(m, S, g);
  }
  /* wheel housings and rounded lips */
  const zs = z => z > ZA ? null : z, skin = (z, y) => { if (zs(z) !== null) return on('side', z, y).p[0]; let b = 0; for (const t of byG.nose) { const p = t.v[0].p, q = t.v[1].p, r = t.v[2].p, d = (q[2] - p[2]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[2] - p[2]); if (Math.abs(d) < 1e-9) continue; const k1 = ((z - p[2]) * (r[1] - p[1]) - (y - p[1]) * (r[2] - p[2])) / d, k2 = ((q[2] - p[2]) * (y - p[1]) - (q[1] - p[1]) * (z - p[2])) / d; if (k1 > -1e-4 && k2 > -1e-4 && k1 + k2 < 1.0001) b = Math.max(b, p[0] + (q[0] - p[0]) * k1 + (r[0] - p[0]) * k2); } return b; };
  for (const z of [AX, -AX]) { const pts = arch(z).map(([zz, y]) => [zz, Math.max(.245, y)]).map(([zz, y]) => [zz, y, skin(zz, y)]), n = pts.length - 1, P = k => pts[k]; // the same points as the cut
    for (let k = 0; k < n; k++) { const [a, b] = [P(k), P(k + 1)], q = (p, x, r = 0) => { const dy = p[1] - AY, dz = p[0] - z, l = Math.hypot(dy, dz); return [x, p[1] - dy / l * r, p[0] - dz / l * r]; };
      s.both(q(b, b[2]), q(a, a[2]), q(a, a[2] - .03, .012), q(b, b[2] - .03, .012), Math.min(a[1], b[1]) < .3 && Math.abs(a[0]) < AX ? BLACK : a[0] > AX && Math.min(a[1], b[1]) < BT - .01 || a[0] < -AX && a[1] < .6 ? PLASTIC : PAINT); s.both(q(b, b[2] - .03, .012), q(a, a[2] - .03, .012), q(a, .52, .012), q(b, .52, .012), DARK);
      s.both([.521, b[1], b[0]], [.521, a[1], a[0]], [.521, .24, a[0]], [.521, .24, b[0]], DARK); } }
  // paint behind the stamped panels, so that no hairline opens at their edges
  for (const [g, x0, x1, y0, y1] of [['rear', .10, .735, 1.30, 2.26], ['rear', .10, .75, .74, 1.17], ['side', -.93, .215, 1.33, 2.13], ['side', -.93, .215, .80, 1.17], ['side', -2.76, -1.05, 1.33, 2.13], ['side', -2.76, -1.05, .88, 1.17]]) { const n = 5, q = (i, j) => off(g, mix(x0 - .012, x1 + .012, i / 3), mix(y0 - .012, y1 + .012, j / n), -.016); for (let i = 0; i < 3; i++) for (let j = 0; j < n; j++) s.both(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), PAINT); }
  /* parts fixed to the skin */
  const strip = (z0, z1, y, h, d, mat, gs = [1, -1]) => { const n = Math.max(1, Math.ceil((z1 - z0) / .12)), S = [[-h, -.004], [-h, d * .7], [-h * .7, d], [h * .7, d], [h, d * .7], [h, -.004]], at = (k, j) => { const z = mix(z0, z1, k / n), [dy, o] = S[j]; return [skin(z, y + dy) + o, y + dy, z]; };
    for (const g of gs) { const q = (a, b, c, e) => g > 0 ? s.quad(a, b, c, e, mat) : s.quad(mir(b), mir(a), mir(e), mir(c), mat); for (let k = 0; k < n; k++) for (let j = 0; j + 1 < S.length; j++) q(at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j)); q(at(0, 1), at(0, 0), at(0, 5), at(0, 4)); q(at(0, 1), at(0, 4), at(0, 3), at(0, 2)); q(at(n, 0), at(n, 1), at(n, 4), at(n, 5)); q(at(n, 1), at(n, 2), at(n, 3), at(n, 4)); } };
  strip(.345, 1.385, .665, .052, .012, BLACK); strip(-.97, .272, .665, .052, .012, BLACK); strip(-1.385, -.998, .665, .052, .012, BLACK); strip(-2.93, -2.285, .665, .052, .012, BLACK); // rubbing strips
  strip(-1.385, 1.385, .285, .05, .010, BLACK); // sill
  for (const z of [.46, .125]) { const gs = z > .3 ? [1, -1] : [-1]; strip(z - .1, z + .1, 1.075, .024, .008, DARK, gs); strip(z - .088, z + .088, 1.082, .013, .034, BLACK, gs); } // door handles
  strip(-2.62, -1.0, 1.25, .007, .008, BLACK, [-1]); // rail of the sliding door
  strip(1.60, 1.66, .93, .014, .008, MAT.amber); for (const z of [-.35, -2.55]) strip(z - .035, z + .035, .555, .014, .008, MAT.amber); // side repeater and marker lamps
  // rear bumper: from the wheel opening round the corner, with a step on top
  { const ys = [[.27, .02], [.30, .75], [.36, 1], [.455, 1], [.46, .86], [.47, .86], [.475, 1], [.575, 1], [.597, .9], [.603, .6], [.604, -.15]], lp = ring(.5, LW(.5), WA(.5), ZA, REAR(.5), .1), z1 = -AX - AR - .012, P = [...lp.filter(p => p[2] < z1 - .05), [LW(.5), .5, z1]], N2 = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = [b[0] - a[0], b[2] - a[2]], l = Math.hypot(...d); return i ? [d[1] / l, -d[0] / l] : [0, -1]; });
    const at = (i, j) => { const [y, k] = ys[j], n = N2[i], o = k * mix(.0125, 3.0995 + REAR(.5), n[1] ** 2); return [P[i][0] + n[0] * o, y, P[i][2] + n[1] * o]; }; for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j + 1 < ys.length; j++) s.both(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), PLASTIC);
    const e = P.length - 1, lo = y => [P[e][0] - .02, y, z1]; for (let j = 0; j + 1 < ys.length; j++) s.both(at(e, j), at(e, j + 1), lo(ys[j + 1][0]), lo(ys[j][0]), PLASTIC); }
  // grille: four bars with a bright edge
  { const half = y => { let b = 0; grille.forEach((p, i) => { const q = grille[(i + 1) % grille.length]; if ((p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) b = Math.max(b, mix(p[0], q[0], (y - p[1]) / (q[1] - p[1]))); }); return b; };
    const bar = (y, h, d, mat, back, trim) => { const w = Math.min(half(y - h), half(y + h)) - trim, n = 10, at = (k, dy, o) => { const u = w * (1 - k / n), p = on('nose', u, y).p; return [p[0], y + dy, p[2] + o]; }; for (let k = 0; k < n; k++) { const S = [[-h, -back], [-h, d - .004], [-h * .5, d], [h * .5, d], [h, d - .004], [h, -back]]; for (let j = 0; j + 1 < S.length; j++) s.both(at(k, ...S[j]), at(k, ...S[j + 1]), at(k + 1, ...S[j + 1]), at(k + 1, ...S[j]), mat); } };
    for (const y of [.735, .82, .905, .985]) { bar(y, .021, -.004, MAT.grey, .044, .001); bar(y + .006, .0065, .001, MAT.alloy, .012, .012); } }
  for (const y of [.318, .35]) for (let k = 0; k < 8; k++) { const q = (i, dy) => { const u = .5 * (1 - i / 8), p = off('nose', u, y + dy, .005); return p; }; s.both(q(k, -.006), q(k, .006), q(k + 1, .006), q(k + 1, -.006), BLACK); }
  s.into(m, 40);
  // rear doors: hinges, handle, lock rods
  for (const g of [1, -1]) for (const y of [.80, 1.28, 2.18]) { const p = on('rear', .82, y).p; box(m, [g * p[0] - .025, y - .035, p[2] - .012], [.05, .07, .02], PAINT); box(m, [g * (p[0] + .012) - .008, y - .045, p[2] - .022], [.016, .09, .024], PLASTIC); }
  { const z = on('rear', .1, 1.235).p[2]; box(m, [-.13, 1.195, z - .007], [.115, .085, .012], DARK); box(m, [-.12, 1.222, z - .03], [.09, .03, .012], BLACK); box(m, [-.045, 1.222, z - .03], [.015, .03, .028], BLACK); }
  // mirrors: upright housings on two arms, glass facing back
  { const c = [1.095, 1.475, 1.40], h = [.092, .185, .075], U = 16, V = 10, pw = (v, q) => Math.sign(v) * Math.abs(v) ** q, sm = new Soup(), pt = (i, j) => { const a = i / U * 2 * Math.PI, b = (j / V - .5) * Math.PI, cb = pw(Math.cos(b), .4), y = pw(Math.sin(b), .55); return [c[0] + h[0] * cb * pw(Math.cos(a), .5) * (1 + .06 * y), c[1] + h[1] * y, c[2] + Math.max(-.035, h[2] * cb * pw(Math.sin(a), .7)) - .02 * y]; };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) sm.both(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), PLASTIC);
    const gl = (a, y0, y1) => { const q = (x, y) => [c[0] + x, c[1] + y, c[2] - .0375 - .02 * y / h[1]]; sm.both(q(a, y0), q(-a, y0), q(-a, y1), q(a, y1), [MAT.chrome[0], [.5, .52, .55], [0, 0]]); }; gl(.07, -.06, .135); gl(.07, -.135, -.075); sm.into(m, 50);
    for (const g of [1, -1]) { for (const y of [1.36, 1.56]) tube(m, [g * (skin(1.30, y) - .02), y - .02, 1.31], [g * 1.05, y, 1.40], .02, PLASTIC); box(m, [g * 1.115 - .055, 1.40, 1.4715], [.11, .02, .006], MAT.amber); } }
  // wipers
  for (const [u0, u1] of [[.10, .72], [-.52, .06]]) { const P = (t, o, l) => { const u = mix(u0, u1, t), p = off('screen', .9 - Math.abs(u) * 1.0, l + .05 * t, o); return [Math.sign(u) * p[0], p[1], p[2]]; }; for (let k = 0; k < 8; k++) { const e = k === 0 ? [.0005, .007] : k === 7 ? [.007, .0005] : [.007, .007]; for (const [d, o, l] of [[8, .009, .055], [14, .022, .03]]) m.tube(P(k / d, o, l), P((k + 1) / d, o, l), ...e, 5, BLACK[1], BLACK[0], BLACK[2]); } }
  plate(m, 'sprinter', [0, .475, 2.8395], 1); box(m, [-.274, .409, 2.79], [.548, .132, .0455], BLACK); plate(m, 'sprinter', [0, .395, -3.0995 + .0], -1);
  box(m, [-.9, .22, -1.39], [1.8, .12, 2.78], DARK); box(m, [-.53, .2, -2.95], [1.06, .3, 5.6], DARK); box(m, [-.9, .24, -2.95], [1.8, .1, .66], DARK); box(m, [-.8, .24, 2.28], [1.6, .1, .25], DARK);
  return m;
}
export function wheel() {
  const t = new Mesh(), L = (p, n, [mat, c, e]) => t.lathe([0, 0, 0], p, n, c, mat, e), ST = [MAT.alloy[0], [.36, .37, .385], [0, 0]];
  L([[.2, -.11], [.29, -.118], [.335, -.105], [R, -.08], [R, -.045], [R - .007, -.041], [R - .007, -.033], [R, -.029], [R, -.004], [R - .007, 0], [R - .007, .008], [R, .012], [R, .036], [R - .007, .04], [R - .007, .048], [R, .052], [R, .08], [.335, .105], [.29, .1175], [.235, .113], [.215, .102]], 48, MAT.tyre);
  L([[.215, .102], [.211, .109], [.203, .107], [.197, .09], [.19, .045], [.178, .03]], 48, ST); // rim
  L([[.178, .03], [.165, .042], [.125, .062], [.105, .064], [.092, .058], [.085, .056]], 48, ST); // dished disc
  L([[.085, .056], [.083, .085], [.074, .098], [.05, .104], [0, .106]], 32, ST); // hub cover
  L([[.0, -.1], [.2, -.11]].reverse(), 32, DARK);
  const N = 10; for (let k = 0; k < N; k++) { const b = (k + .5) / N * 6.2832, d = [Math.cos(b), Math.sin(b)], q = a => { const r = .147 + Math.cos(a) * .0135, w = Math.sin(a) * .021, y = r > .125 ? mix(.062, .042, (r - .125) / .04) : .063; return [d[0] * r - d[1] * w, y + .0022, d[1] * r + d[0] * w]; };
    const c = [d[0] * .147, .0535, d[1] * .147], n = 12, i0 = t.vert(c, [0, 1, 0], [0, 0], DARK[1], DARK[0], DARK[2]); for (let j = 0; j < n; j++) t.vert(q(j / n * 6.2832), [0, 1, 0], [0, 0], DARK[1], DARK[0], DARK[2]); for (let j = 0; j < n; j++) t.tri(i0, i0 + 1 + (j + 1) % n, i0 + 1 + j); }
  return wheelFrom(t);
}
