// Panel van in traffic: third generation Sprinter, standard length, high roof (5.93 x 2.02 x 2.62 m, wheelbase 3.665 m), without badges.
// The skin is one half shell of loops around the van (rear centre -> side -> nose or windscreen centre). Windows, lamps, seams and wheel openings
// are then cut into its triangles as flat outlines, so that their edges are exact and nothing lies on top of anything else.
import { Mesh, Soup, MAT, box, tube, plate, wheelFrom, cr, curve, mir, mix, mixv, sat, smooth, norm, cross, sub, add, mul, hex } from './kit.mjs';
import { openDoors } from './doors.mjs';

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
const ZA = 1.74, BT = .655; // foot of the pillar; height from which the nose leans back
const NOSEY = [.24, .3, .38, .43, .47, .53, .59, .625, BT, .74, .83, .91, .97, 1.02, 1.055, 1.08], upTo = (y, top) => y <= BT ? y : mix(BT, top, (y - BT) / (NOSEY.at(-1) - BT)); // levels of the nose on the centre line; its last row is PU
const LOWY = NOSEY.map(y => upTo(y, YB)); // the side has the same levels, so that both meet without a gap
const low = LOWY.map(y => ring(y, LW(y), WA(y), ZA, REAR(y), .1));
const cowl = cr([[WA(YB), YB, ZA], [.845, 1.288, 1.86], [.655, 1.322, 1.955], [.34, 1.348, 2.015], [0, 1.356, 2.035]], NF / 4).slice(1);
const belt = [...low.at(-1), ...cowl], header = [...ring(2.12, .942, .8, 1.02, -3.02, .1), ...front(2.12, .8, 1.02, 1.3)];
const UPT = [0, .14, .3, .48, .66, .84, 1];
const up = UPT.map(t => belt.map((p, i) => { const q = mixv(p, header[i], t), b = Math.sin(Math.PI * t); q[0] += .012 * b * sat(q[0] / .5); if (i > A) { q[2] += .022 * b; q[1] += .014 * b; } return q; }));
//            y     half    pillar x  z     front z  rear z  corner
const ROOF = [[2.22, .93, .79, .98, 1.215, -3.016, .1], [2.32, .912, .77, .93, 1.13, -3.01, .105], [2.41, .888, .745, .86, 1.035, -3.002, .11], [2.48, .855, .705, .76, .93, -2.99, .12], [2.53, .81, .655, .64, .81, -2.97, .13], [2.565, .745, .59, .48, .65, -2.94, .13], [2.592, .64, .49, .25, .42, -2.88, .12], [2.61, .43, .3, -.15, -.02, -2.72, .1], [2.62, .0, .0, -.8, -.8, -2.3, 0]];
for (const [y, w, wa, za, zf, zr, rc] of ROOF) up.push([...ring(y, w, wa, za, zr, rc), ...front(y, wa, za, zf)]);
// nose: outline at bumper height and along the front edge of bonnet and wings
const NLO = cr([[1, ZA], [.998, 2.02], [.982, 2.3], [.9, 2.545], [.7, 2.71], [.37, 2.797], [0, 2.8325]].map(([x, z], i) => [x, z]), 1), NLOW = cr(NLO, 1);
const plan = (c, n) => { const f = cr(c, 24), L = [0]; for (let i = 1; i < f.length; i++) L.push(L[i - 1] + Math.hypot(...f[i].map((v, j) => v - f[i - 1][j]))); const T = L.at(-1); return Array.from({ length: n + 1 }, (_, k) => { const d = T * k / n; let i = 0; while (i + 2 < L.length && L[i + 1] < d) i++; return mixv(f[i], f[i + 1], sat((d - L[i]) / (L[i + 1] - L[i] || 1))); }); };
const PL = plan(NLOW, NF), PU = plan([[1, ZA, YB], [.985, 2.04, 1.215], [.945, 2.31, 1.175], [.835, 2.52, 1.14], [.61, 2.655, 1.112], [.3, 2.725, 1.103], [0, 2.742, 1.102]], NF);
const nose = NOSEY.map((y, j) => PL.map((l, i) => { const u = PU[i], e = i / NF, yy = upTo(y, u[2]), t = sat((y - BT) / (NOSEY.at(-1) - BT)), s = .25 * t + .75 * t ** 3.2;
  const inn = .05 * sat((.4 - y) / .16) ** 1.6 + .05 * smooth(.43, .47, y) * (1 - smooth(.59, .625, y)) * smooth(.42, .56, e) + (y > BT ? .012 * smooth(0, .25, e) * t : 0); // chin, hollow above the bumper lip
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
  const cn = col(nose, 0, NF); grid('nose', cn, (i, j) => [arc[i], cn[i][j][1]], PAINT);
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

/** the front door from the side: middle of the gap */
const DOOR = round([[1.27, .34], [.345, .34], [.345, 2.11], [.92, 2.11], [1.585, 1.36], [1.565, .98], [1.40, .76]], [0, .04, .06, .08, .12, .1, .1]);
export function body() {
  const m = new Mesh(), T = mk(), base = [...T], s = new Soup();
  /** point and normal of the untouched skin at flat coordinate (u, v) of a group */
  const byG = {}; for (const t of base) (byG[t.g] ??= []).push(t);
  const on = (g, u, v) => { let best = null, bd = -1e9; for (const t of byG[g]) { const a = t.v[0].a, b = t.v[1].a, c = t.v[2].a, d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(d) < 1e-12) continue; const k1 = ((u - a[0]) * (c[1] - a[1]) - (v - a[1]) * (c[0] - a[0])) / d, k2 = ((b[0] - a[0]) * (v - a[1]) - (b[1] - a[1]) * (u - a[0])) / d, e = Math.min(k1, k2, 1 - k1 - k2); if (e > bd) { bd = e; best = [t, k1, k2]; } if (e >= 0) break; }
    const [t, k1, k2] = best, f = q => [0, 1, 2].map(j => t.v[0][q][j] * (1 - k1 - k2) + t.v[1][q][j] * k1 + t.v[2][q][j] * k2); return { p: f('p'), n: norm(f('n')) }; };
  const off = (g, u, v, d) => { const o = on(g, u, v); return add(o.p, mul(o.n, d)); };

  /* front: shared by both halves */
  // unpainted bumper: reaches up around the grille to the bonnet, along the foot of the lamps and down to the wheel opening
  cut(T, 'nose', round([[-.1, .1], [2, .1], [2, .755], [1.36, .755], [1.2, .80], [1.08, .885], [.97, .95], [.60, 1.04], [.565, 1.3], [-.1, 1.3]], [0, 0, 0, .1, .1, .06, 0, 0, 0, 0]), PLASTIC);
  const lamp = round([[.60, .885], [.94, .878], [1.09, .918], [1.255, 1.145], [1.215, 1.15], [.92, 1.095], [.588, 1.038]], [.03, .1, .08, .02, .03, .2, .03]);
  cut(T, 'nose', grow(lamp, .007), SEAM); cut(T, 'nose', lamp, MAT.lens);
  cut(T, 'nose', grow(lamp, -.02), [MAT.lens[0], [.11, .115, .125], [0, 0]]);
  for (const [x, y, r, mat] of [[.72, .968, .060, MAT.head], [.895, .985, .060, MAT.lens]]) { cut(T, 'nose', disc(x, y, r + .012, 20, r + .006), MAT.chrome); cut(T, 'nose', disc(x, y, r, 20, r - .006), mat); }
  cut(T, 'nose', round([[1.03, .945], [1.08, .95], [1.21, 1.122], [1.165, 1.118], [1.05, .99]], .015), MAT.amber); cut(T, 'nose', [[.612, .896], [.94, .890], [1.07, .927], [1.06, .941], [.935, .905], [.612, .911]], MAT.drl);
  const grille = round([[-.1, .64], [.36, .655], [.455, .76], [.53, 1.045], [.50, 1.068], [-.1, 1.082]], [0, .09, .09, .03, .03, 0]);
  cut(T, 'nose', grow(grille, .035), BLACK);
  const hole = cut(T, 'nose', grille, null);
  for (const t of hole) T.push({ ...t, g: 'back', mat: DARK, v: t.v.map(v => ({ ...v, p: [v.p[0], v.p[1], v.p[2] - .03] })) });
  for (let i = 0; i < grille.length; i++) { const a = grille[i], b = grille[(i + 1) % grille.length]; if (Math.max(a[0], b[0]) <= 0) continue; const A1 = a[0] < 0 ? mixv(a, b, a[0] / (a[0] - b[0])) : a, B1 = b[0] < 0 ? mixv(a, b, a[0] / (a[0] - b[0])) : b, n = Math.max(1, Math.ceil(Math.hypot(B1[0] - A1[0], B1[1] - A1[1]) / .025)), f = (t, o) => { const p = on('nose', ...mixv(A1, B1, t)).p; return [p[0], p[1], p[2] + o]; }; for (let k = 0; k < n; k++) s.both(f(k / n, 0), f((k + 1) / n, 0), f((k + 1) / n, -.031), f(k / n, -.031), BLACK); }
  // openings in the bumper: lower intake, fog lamps, edge of the lip
  cut(T, 'nose', rect(-.1, .37, .478, .588, .02), DARK); cut(T, 'nose', disc(.87, .54, .05, 16, .04), DARK); cut(T, 'nose', disc(.87, .54, .036, 16, .028), [MAT.lens[0], [.1, .105, .115], [0, 0]]);
  seam(T, 'nose', [[-.1, .437], [.9, .437], [1.1, .47], [1.4, .50]], .007);
  seam(T, 'nose', cr([[.42, .612], [.75, .625], [.98, .605], [1.03, .55], [.99, .49], [.90, .455]], 3), .007);
  // bonnet: seam to the wings, and the dark tray in front of the windscreen
  seam(T, 'bonnet', cr([[.89, 2.43], [.905, 2.25], [.885, 2.03], [.83, 1.885]], 4), .008);
  { const v = round([[.30, 2.075], [.70, 1.985], [.74, 2.05], [.33, 2.15]], .015); cut(T, 'bonnet', v, BLACK); for (const t of [.25, .5, .75]) seam(T, 'bonnet', [[.33, mix(2.075, 2.14, t)], [.705, mix(1.99, 2.05, t)]], .006, DARK); } // air vents in front of the windscreen
  cut(T, 'screen', rect(.055, .95, -.05, .97, .05), BLACK); cut(T, 'screen', rect(.075, .95, .035, .925, .05), MAT.glass);

  /* rear: doors, lamps, seams */
  const lampR = [[.862, .80], [1.2, .80], [1.2, 1.42], [.875, 1.42]], doorPanel = round([[-.05, 1.37], [.52, 1.37], [.735, 1.55], [.715, 2.14], [-.05, 2.14]], [0, .12, .1, .06, 0]);
  cut(T, 'rear', [[-.1, .1], [1.3, .1], [1.3, .47], [-.1, .47]], PLASTIC);
  seam(T, 'rear', [[0, .475], [0, 2.55]], .014); seam(T, 'rear', round([[-.05, .475], [.845, .475], [.845, 1.42], [.80, 2.05], [.735, 2.42], [.655, 2.53], [-.05, 2.55]], [0, .05, 0, .2, .1, .06, 0]), .010);
  cut(T, 'rear', grow(lampR, .006), SEAM); cut(T, 'rear', lampR, MAT.tail); cut(T, 'rear', rect(.955, 1.2, 1.12, 1.40, .01), MAT.brake); cut(T, 'rear', rect(.876, .94, 1.20, 1.395, .015), MAT.amber); cut(T, 'rear', rect(.872, .94, .98, 1.185, .015), MAT.reverse);
  stamp(T, 'rear', doorPanel, .026, .014, 2); seam(T, 'rear', [[.04, 2.33], [.70, 2.33]], .004); seam(T, 'rear', [[.04, .855], [.80, .855]], .004);

  /* wheel openings */
  const AR = .432, AY = .372, arch = z => [[z + AR, .1], [z + AR, .27], [z + AR, .30], [z + AR, .34], ...Array.from({ length: 25 }, (_, k) => [z + Math.cos(k / 24 * Math.PI) * AR, AY + Math.sin(k / 24 * Math.PI) * AR]), [z - AR, .1]];
  /* sides */
  for (const g of [1, -1]) {
    const S = T.map(t => ({ ...t })), W = round([[1.60, 1.29], [1.42, 1.262], [.66, 1.345], [.41, 1.475], [.40, 2.045], [.95, 2.045]].reverse(), [.02, .02, .14, .10, .07, .05].reverse());
    cut(S, 'side', grow(W, .018), BLACK); cut(S, 'side', W, MAT.glass); seam(S, 'side', [[1.09, 1.31], [1.09, 1.91]], .035, BLACK); cut(S, 'side', [[1.30, 1.275], [1.42, 1.262], [1.60, 1.29], [1.30, 1.70]], BLACK); // foot of the mirror
    const door = DOOR; seam(S, 'side', [...door, door[0]], .007);
    const zd = -.985; if (g < 0) seam(S, 'side', [...round([[.285, .34], [.285, 2.20], [zd, 2.20], [zd, .34]], [0, .05, .05, 0]), [.285, .34]], .007); else for (const z of [.285, zd]) seam(S, 'side', [[z, .34], [z, 2.2]], .005);
    stamp(S, 'side', rect(-.93, .215, 1.31, 2.13, .09), .026, .015, 0);
    stamp(S, 'side', rect(-2.80, -1.05, 1.43, 2.13, .09), .026, .015, 0);
    if (g < 0) cut(S, 'side', rect(-2.68, zd - .004, 1.345, 1.385, .008), DARK); 
    seam(S, 'side', [[-2.93, 2.235], [.9, 2.235]], .008); // roof joint
    cut(S, 'side', [[-3, .57], [ZA + .1, .57], [ZA + .1, .79], [-3, .79]], PLASTIC); cut(S, 'side', [[-3, .1], [ZA + .1, .1], [ZA + .1, .30], [-3, .30]], BLACK); // broad unpainted band, and the edge of the sill
    cut(S, 'side', [[-3.1, .79], [-2.87, .79], [-2.87, 1.427], [-3.1, 1.427]], SEAM); cut(S, 'side', [[-3.1, .80], [-2.877, .80], [-2.877, 1.42], [-3.1, 1.42]], MAT.tail); cut(S, 'side', [[-3.1, 1.12], [-2.895, 1.12], [-2.895, 1.40], [-3.1, 1.40]], MAT.brake);
    for (const z of [AX, -AX]) cut(S, 'side', arch(z), null);
    // the front opening runs across the fold between door side and nose: the same circle in coordinates of the nose
    { const sw = S.map(t => t.g === 'nose' ? { ...t, v: t.v.map(v => ({ ...v, a: [v.p[2], v.p[1], 0, v.a[0], v.a[1]] })) } : t); S.length = 0; for (const t of sw) S.push(t); cut(S, 'nose', arch(AX), null); }
    emit(m, S, g);
  }
  /* wheel housings and rounded lips */
  const zs = z => z > ZA ? null : z, skin = (z, y) => { if (zs(z) !== null) return on('side', z, y).p[0]; let b = 0; for (const t of byG.nose) { const p = t.v[0].p, q = t.v[1].p, r = t.v[2].p, d = (q[2] - p[2]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[2] - p[2]); if (Math.abs(d) < 1e-9) continue; const k1 = ((z - p[2]) * (r[1] - p[1]) - (y - p[1]) * (r[2] - p[2])) / d, k2 = ((q[2] - p[2]) * (y - p[1]) - (q[1] - p[1]) * (z - p[2])) / d; if (k1 > -1e-4 && k2 > -1e-4 && k1 + k2 < 1.0001) b = Math.max(b, p[0] + (q[0] - p[0]) * k1 + (r[0] - p[0]) * k2); } return b; };
  for (const z of [AX, -AX]) { const pts = arch(z).map(([zz, y]) => [zz, Math.max(.245, y)]).map(([zz, y]) => [zz, y, skin(zz, y)]), n = pts.length - 1, P = k => pts[k]; // the same points as the cut
    for (let k = 0; k < n; k++) { const [a, b] = [P(k), P(k + 1)], q = (p, x, r = 0) => { const dy = p[1] - AY, dz = p[0] - z, l = Math.hypot(dy, dz); return [x, p[1] - dy / l * r, p[0] - dz / l * r]; };
      const lip = ((y, z) => y < .30 ? BLACK : z > AX ? y < .75 ? PLASTIC : PAINT : y > .57 && y < .79 ? PLASTIC : PAINT)((a[1] + b[1]) / 2, a[0]), L = [q(b, b[2]), q(a, a[2]), q(a, a[2] - .03, .012), q(b, b[2] - .03, .012)]; s.both(...L, lip); s.both(q(b, b[2] - .03, .012), q(a, a[2] - .03, .012), q(a, .52, .012), q(b, .52, .012), DARK);
      s.both([.521, b[1], b[0]], [.521, a[1], a[0]], [.521, .24, a[0]], [.521, .24, b[0]], DARK); } }
  // paint behind the stamped panels, so that no hairline opens at their edges
  for (const [g, x0, x1, y0, y1] of [['rear', .012, .735, 1.37, 2.14], ['side', -.93, .215, 1.31, 2.13], ['side', -2.80, -1.05, 1.43, 2.13]]) { const n = 5, q = (i, j) => off(g, mix(x0 - .06, x1 + .06, i / 3), mix(y0 - .06, y1 + .06, j / n), -.017); for (let i = 0; i < 3; i++) for (let j = 0; j < n; j++) s.both(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), PAINT); }
  /* parts fixed to the skin */
  const strip = (z0, z1, y, h, d, mat, gs = [1, -1]) => { const n = Math.max(1, Math.ceil((z1 - z0) / .12)), S = [[-h, -.004], [-h, d * .7], [-h * .7, d], [h * .7, d], [h, d * .7], [h, -.004]], at = (k, j) => { const z = mix(z0, z1, k / n), [dy, o] = S[j]; return [skin(z, y + dy) + o, y + dy, z]; };
    for (const g of gs) { const q = (a, b, c, e) => g > 0 ? s.quad(a, b, c, e, mat) : s.quad(mir(b), mir(a), mir(e), mir(c), mat); for (let k = 0; k < n; k++) for (let j = 0; j + 1 < S.length; j++) q(at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j)); q(at(0, 1), at(0, 0), at(0, 5), at(0, 4)); q(at(0, 1), at(0, 4), at(0, 3), at(0, 2)); q(at(n, 0), at(n, 1), at(n, 4), at(n, 5)); q(at(n, 1), at(n, 2), at(n, 3), at(n, 4)); } };
  strip(-1.385, 1.385, .272, .03, .008, BLACK); // sill
  for (const z of [.46, .125]) { const gs = z > .3 ? [1, -1] : [-1]; strip(z - .1, z + .1, 1.165, .03, .006, DARK, gs); strip(z - .092, z + .092, 1.172, .015, .036, BLACK, gs); } // door handles
  strip(-2.68, -1.0, 1.365, .008, .010, MAT.grey, [-1]); // rail of the sliding door
  for (const z of [.31, -1.10, -2.66]) strip(z - .035, z + .035, .685, .02, .010, MAT.amber); // side repeater and marker lamps
  // rear bumper: low under the doors, high at the corners and round them to the side
  { const lp = ring(.5, LW(.5), WA(.5), ZA, REAR(.5), .1), xe = .855, zc = x => REAR(.5) + .012 * (x / LW(.5)) ** 2, run = (P, top, step) => { const N2 = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = [b[0] - a[0], b[2] - a[2]], l = Math.hypot(...d); return P[i][0] ? [d[1] / l, -d[0] / l] : [0, -1]; });
      const ys = [[.27, .02], [.30, .8], [.345, 1], [top - .02, step], [top - .004, step * .8], [top, -.3]], at = (i, j) => { const [y, k] = ys[j], n = N2[i], o = k * mix(.012, 3.0995 + REAR(.5), n[1] ** 2); return [P[i][0] + n[0] * o, y, P[i][2] + n[1] * o]; }; for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j + 1 < ys.length; j++) s.both(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), PLASTIC);
      const cap = (i, d, f) => { const lo = y => [P[i][0] + d[0], y, P[i][2] + d[1]]; for (let j = 0; j + 1 < ys.length; j++) { const q = [at(i, j), at(i, j + 1), lo(ys[j + 1][0]), lo(ys[j][0])]; s.both(...(f ? q : q.reverse()), PLASTIC); } }; cap(P.length - 1, [-.02, 0], true); if (P[0][0]) cap(0, [0, .02], false); };
    run([0, .3, .6, xe + .02].map(x => [x, .5, zc(x)]), .468, 1); run([[xe, .5, zc(xe)], ...lp.filter(p => p[0] > xe && p[2] < -2.9), [LW(.5), .5, -2.86]], .797, .35); }
  // grille: broad dark louvres
  { const half = y => { let b = 0; grille.forEach((p, i) => { const q = grille[(i + 1) % grille.length]; if ((p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) b = Math.max(b, mix(p[0], q[0], (y - p[1]) / (q[1] - p[1]))); }); return b; };
    const bar = (y, h, d, mat, back, trim) => { const w = Math.min(half(y - h), half(y + h)) - trim, n = 10, at = (k, dy, o) => { const u = w * (1 - k / n), p = on('nose', u, y).p; return [p[0], y + dy, p[2] + o]; }; for (let k = 0; k < n; k++) { const S = [[-h, -back], [-h, d - .004], [-h * .5, d], [h * .5, d], [h, d - .004], [h, -back]]; for (let j = 0; j + 1 < S.length; j++) s.both(at(k, ...S[j]), at(k, ...S[j + 1]), at(k + 1, ...S[j + 1]), at(k + 1, ...S[j]), mat); } };
    for (const y of [.715, .81, .905, 1.0]) { bar(y, .031, -.006, [MAT.black[0], [.05, .051, .054], [0, 0]], .029, .002); bar(y + .024, .006, .002, MAT.grey, .012, .008); } }
  for (const y of [.505, .533, .561]) for (let k = 0; k < 8; k++) { const q = (i, dy) => { const u = .35 * (1 - i / 8), p = off('nose', u, y + dy, .005); return p; }; s.both(q(k, -.006), q(k, .006), q(k + 1, .006), q(k + 1, -.006), BLACK); }
  s.into(m, 40);
  // rear doors: hinges, handle, lock rods
  for (const g of [1, -1]) for (const y of [.835, 1.80]) { const x = y > 1 ? .835 : .845, p = on('rear', x, y).p; box(m, [g * p[0] - .055, y - .032, p[2] - .026], [.11, .064, .036], PAINT); box(m, [g * (p[0] + .01) - .006, y - .034, p[2] - .029], [.012, .068, .01], SEAM); }
  { const z = on('rear', .18, 1.13).p[2]; box(m, [-.28, 1.095, z - .006], [.2, .06, .012], DARK); box(m, [-.27, 1.112, z - .034], [.18, .028, .014], BLACK); for (const x of [-.27, -.115]) box(m, [x, 1.112, z - .034], [.025, .028, .032], BLACK); }
  // third brake lamp above the doors, handle strip over the number plate, aerial
  box(m, [-.13, 2.562, -3.0], [.26, .024, .07], MAT.brake);
  { const z = on('rear', .4, .8).p[2]; box(m, [.12, .785, z - .03], [.56, .04, .036], PLASTIC); }
  tube(m, [0, 2.45, .93], [0, 2.49, .925], .022, BLACK); tube(m, [0, 2.48, .935], [0, 2.80, .86], .004, BLACK, 5);
  // mirrors: upright housings on two arms, glass facing back
  { const c = [1.095, 1.475, 1.40], h = [.092, .185, .075], U = 16, V = 10, pw = (v, q) => Math.sign(v) * Math.abs(v) ** q, sm = new Soup(), pt = (i, j) => { const a = i / U * 2 * Math.PI, b = (j / V - .5) * Math.PI, cb = pw(Math.cos(b), .4), y = pw(Math.sin(b), .55); return [c[0] + h[0] * cb * pw(Math.cos(a), .5) * (1 + .06 * y), c[1] + h[1] * y, c[2] + Math.max(-.035, h[2] * cb * pw(Math.sin(a), .7)) - .02 * y]; };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) sm.both(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), PLASTIC);
    const gl = (a, y0, y1) => { const q = (x, y) => [c[0] + x, c[1] + y, c[2] - .0375 - .02 * y / h[1]]; sm.both(q(a, y0), q(-a, y0), q(-a, y1), q(a, y1), [MAT.chrome[0], [.5, .52, .55], [0, 0]]); }; gl(.07, -.06, .135); gl(.07, -.135, -.075); sm.into(m, 50);
    for (const g of [1, -1]) { for (const y of [1.36, 1.41]) tube(m, [g * (skin(1.40, y) - .03), y - .02, 1.42], [g * 1.05, y, 1.42], .034, PLASTIC); box(m, [g * 1.115 - .055, 1.375, 1.4715], [.11, .02, .006], MAT.amber); } }
  // wipers
  for (const [u0, u1] of [[.10, .72], [-.52, .06]]) { const P = (t, o, l) => { const u = mix(u0, u1, t), p = off('screen', .9 - Math.abs(u) * 1.0, l + .05 * t, o); return [Math.sign(u) * p[0], p[1], p[2]]; }; for (let k = 0; k < 8; k++) { const e = k === 0 ? [.0005, .007] : k === 7 ? [.007, .0005] : [.007, .007]; for (const [d, o, l] of [[8, .009, .055], [14, .022, .03]]) m.tube(P(k / d, o, l), P((k + 1) / d, o, l), ...e, 5, BLACK[1], BLACK[0], BLACK[2]); } }
  plate(m, 'sprinter', [0, .35, 2.8395], 1); box(m, [-.274, .284, 2.79], [.548, .132, .0455], BLACK); plate(m, 'sprinter', [.40, .70, on('rear', .40, .70).p[2] - .014], -1);
  box(m, [-.9, .22, -1.39], [1.8, .12, 2.78], DARK); box(m, [-.53, .2, -2.95], [1.06, .3, 5.6], DARK); box(m, [-.9, .24, -2.95], [1.8, .1, .66], DARK); box(m, [-.8, .24, 2.28], [1.6, .1, .25], DARK);
  return m;
}
export function wheel() {
  const t = new Mesh(), L = (p, n, [mat, c, e]) => t.lathe([0, 0, 0], p, n, c, mat, e), ST = [MAT.alloy[0], [.36, .37, .385], [0, 0]];
  L([[.2, -.11], [.29, -.118], [.335, -.105], [R, -.08], [R, -.045], [R - .007, -.041], [R - .007, -.033], [R, -.029], [R, -.004], [R - .007, 0], [R - .007, .008], [R, .012], [R, .036], [R - .007, .04], [R - .007, .048], [R, .052], [R, .08], [.335, .105], [.29, .1175], [.235, .113], [.215, .102]], 48, MAT.tyre);
  L([[.215, .102], [.211, .109], [.203, .107], [.197, .09], [.19, .045], [.178, .03]], 48, ST); // rim
  L([[.178, .03], [.165, .042], [.125, .062], [.105, .064], [.092, .058], [.085, .056]], 48, ST); // dished disc
  L([[.09, .056], [.088, .078], [.078, .09], [.05, .094], [0, .095]], 32, [PLASTIC[0], [.045, .046, .049], [0, 0]]); // dark hub cover
  L([[.0, -.1], [.2, -.11]].reverse(), 32, DARK);
  const N = 16; for (let k = 0; k < N; k++) { const b = (k + .5) / N * 6.2832, d = [Math.cos(b), Math.sin(b)], q = a => { const r = .15 + Math.cos(a) * .016, w = Math.sin(a) * .0155, y = r > .125 ? mix(.062, .042, (r - .125) / .04) : .063; return [d[0] * r - d[1] * w, y + .0022, d[1] * r + d[0] * w]; };
    const c = [d[0] * .147, .0535, d[1] * .147], n = 10, i0 = t.vert(c, [0, 1, 0], [0, 0], DARK[1], DARK[0], DARK[2]); for (let j = 0; j < n; j++) t.vert(q(j / n * 6.2832), [0, 1, 0], [0, 0], DARK[1], DARK[0], DARK[2]); for (let j = 0; j < n; j++) t.tri(i0, i0 + 1 + (j + 1) % n, i0 + 1 + j); }
  return wheelFrom(t);
}

/* ---------- the cab, seen while a front door is open ---------- */
const BACK = .3, FLOOR = .65, TREAD = .44, WELL = .66, CEIL = 2.12, FIRE = 1.49, WRAP = .05; // wall behind the seats, floor, step and how far in it reaches, ceiling, bulkhead; the lining lies WRAP inside the skin
/** an outline with fewer corners, nowhere further than `d` from the old one */
const fewer = (p, d) => { const thin = l => { const a = l[0], b = l.at(-1), w = Math.hypot(b[0] - a[0], b[1] - a[1]); let k = 0, far = d; l.forEach((o, i) => { const q = Math.abs((o[0] - a[0]) * (b[1] - a[1]) - (o[1] - a[1]) * (b[0] - a[0])) / w; if (q > far) { far = q; k = i; } }); return k ? [...thin(l.slice(0, k + 1)).slice(0, -1), ...thin(l.slice(k))] : [a, b]; }, h = p.length >> 1; return [...thin(p.slice(0, h + 1)).slice(0, -1), ...thin([...p.slice(h), p[0]]).slice(0, -1)]; };
const EDGE = fewer(DOOR, .003), PANE = fewer(round([[1.32, 1.30], [.66, 1.345], [.41, 1.475], [.40, 2.045], [.95, 2.045], [1.32, 1.615]], [.02, .14, .10, .07, .05, .02]), .004);
const GREY = [MAT.black[0], [.045, .046, .05], [0, 0]], LIGHT = [MAT.black[0], [.13, .128, .122], [0, 0]], TRIM = [MAT.black[0], [.03, .031, .034], [0, 0]], SEAT = [MAT.black[0], [.055, .058, .066], [0, 0]], MAT_F = [MAT.black[0], [.022, .022, .024], [0, 0]];
function cab({ open: m, left, right }) {
  // inner side of the doors: the shared cutter lays it out in small squares; the skin itself, moved in, does with a tenth of the triangles. Its last 24 triangles are arm rest and handle
  { const P = cut(mk(), 'side', EDGE).map(t => ({ ...t, mat: TRIM })), out = [left, right]; cut(P, 'side', PANE, MAT.glass);
    out.forEach((d, k) => { const g = k ? -1 : 1, n = d.i.length - 72, keep = []; for (let q = 0; q < d.i.length; q += 3) { const o = d.i[q] * 14; if (q >= n || d.v[o + 3] * g > -.5 || d.v[o + 11] !== MAT.glass[0] && d.v[o + 10] !== TRIM[1][2]) keep.push(d.i[q], d.i[q + 1], d.i[q + 2]); } d.i = keep;
      for (const t of P) { const [mat, c, e] = t.mat, deep = mat === MAT.glass[0] ? .03 : .07, ix = t.v.map(v => d.vert([g * (v.p[0] - deep), v.p[1], v.p[2]], [-g * v.n[0], -v.n[1], -v.n[2]], [v.p[2], v.p[1]], c, mat, e)); g > 0 ? d.tri(ix[0], ix[2], ix[1]) : d.tri(...ix); }
      box(d, [g > 0 ? .85 : -.91, .43, .5], [.06, .16, .62], GREY); }); } // pocket
  /** a flat piece that faces the direction d */
  const face = (p, d, [mat, c, e]) => { let n = [0, 0, 0]; for (let k = 1; k + 1 < p.length; k++) n = add(n, cross(sub(p[k], p[0]), sub(p[k + 1], p[0]))); if (Math.hypot(...n) < 1e-9) return; if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0) { p = [...p].reverse(); n = mul(n, -1); } n = norm(n); const s = m.n; for (const v of p) m.vert(v, n, [v[0] + v[2], v[1]], c, mat, e); for (let k = 1; k + 1 < p.length; k++) m.tri(s, s + k, s + k + 1); };
  const pair = (p, d, mat) => { face(p, d, mat); face(p.map(mir), mir(d), mat); };
  const T = mk(), sides = T.filter(t => t.g === 'side'), at = (z, y) => { for (const t of sides) { const [a, b, c] = t.v.map(v => v.a), d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(d) < 1e-12) continue; const k = ((z - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / d, l = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (z - a[0])) / d; if (k > -1e-6 && l > -1e-6 && k + l < 1 + 1e-6) return t.v[0].p[0] * (1 - k - l) + t.v[1].p[0] * k + t.v[2].p[0] * l - WRAP; } return .85; };
  // lining: the skin itself from behind, round the doors, on the pillars and the windscreen
  const inward = v => { const k = v.g === 'side' ? 0 : sat(v.a[0] / .12); return [Math.max(0, v.p[0] - WRAP * (1 - k) - v.n[0] * .03 * k), v.p[1] - v.n[1] * .03 * k, v.p[2] - v.n[2] * .03 * k]; };
  const L = T.filter(t => (t.g === 'side' || t.g === 'screen') && t.v.some(v => v.p[2] > BACK)), put = (v, g, mat) => { const p = v.map(o => inward({ ...o, g })); pair(p, mul(v[0].n, -1), mat); };
  cut(L, 'side', EDGE, null); cut(L, 'side', [[-4, 0], [BACK, 0], [BACK, 3], [-4, 3]], null); cut(L, 'side', [[-4, 0], [3, 0], [3, .34], [-4, .34]], null); cut(L, 'side', [[FIRE, 0], [3, 0], [3, .775], [FIRE, .775]], null); cut(L, 'side', [[1.36, 0], [FIRE, 0], [FIRE, FLOOR], [1.36, FLOOR]], null); cut(L, 'side', [[-4, CEIL], [3, CEIL], [3, 3], [-4, 3]], null); cut(L, 'screen', [[-1, 1], [2, 1], [2, 9], [-1, 9]], null);
  cut(L, 'side', [[-4, 1.25], [3, 1.25], [3, 3], [-4, 3]], LIGHT); cut(L, 'screen', [[-1, -1], [2, -1], [2, 2], [-1, 2]], LIGHT); cut(L, 'screen', rect(.075, .95, .035, .925, .05), MAT.glass);
  for (const t of L) put(t.v, t.g, t.mat[0] === MAT.paint([0, 0, 0])[0] ? GREY : t.mat);
  // ceiling, wall behind the seats
  const rim = [[at(BACK, CEIL - .001), CEIL, BACK], ...up[6].slice(NR + NC).filter(p => p[2] > BACK && p[0] > .8).map(p => [p[0] - WRAP, CEIL, p[2]]), ...up[6].slice(A + 1).map((_, i) => { for (const t of T) if (t.g === 'screen') for (const v of t.v) if (Math.abs(v.a[1] - 1) < 1e-9 && Math.abs(v.a[0] - (i + 1) / NF * .9) < 1e-9) return inward({ ...v, g: 'screen' }); })]; for (let i = 0; i + 1 < rim.length; i++) pair([rim[i], rim[i + 1], [rim[i + 1][0], CEIL, BACK], [rim[i][0], CEIL, BACK]], [0, -1, 0], LIGHT);
  { const y = [FLOOR, .85, 1.05, 1.25, 1.45, 1.7, 1.9, CEIL]; for (let k = 0; k + 1 < y.length; k++) { const a = at(BACK, y[k]), b = at(BACK, y[k + 1] - .001); face([[-a, y[k], BACK], [a, y[k], BACK], [b, y[k + 1], BACK], [-b, y[k + 1], BACK]], [0, 0, 1], y[k] < 1.2 ? GREY : LIGHT); } }
  // floor with a step in each doorway; its front follows the slanting edge of the door
  const zf = y => 1.27 + (y - .34) * .3095, zr = .345, e = z => at(z, FLOOR);
  face([[-WELL, FLOOR, BACK], [WELL, FLOOR, BACK], [WELL, FLOOR, FIRE], [-WELL, FLOOR, FIRE]], [0, 1, 0], MAT_F);
  pair([[WELL, FLOOR, BACK], [e(BACK), FLOOR, BACK], [e(zr), FLOOR, zr], [WELL, FLOOR, zr]], [0, 1, 0], MAT_F); pair([[WELL, FLOOR, zf(FLOOR)], [e(zf(FLOOR)), FLOOR, zf(FLOOR)], [e(FIRE), FLOOR, FIRE], [WELL, FLOOR, FIRE]], [0, 1, 0], MAT_F);
  pair([[WELL, TREAD, zr], [WELL, TREAD, zf(TREAD)], [WELL, FLOOR, zf(FLOOR)], [WELL, FLOOR, zr]], [1, 0, 0], GREY);
  { const n = 6, z = (k, y) => mix(zr, zf(y), k / n); for (let k = 0; k < n; k++) { const [a, b, c, d] = [z(k, TREAD), z(k + 1, TREAD), z(k, .34), z(k + 1, .34)]; pair([[WELL, TREAD, a], [WELL, TREAD, b], [at(b, TREAD), TREAD, b], [at(a, TREAD), TREAD, a]], [0, 1, 0], MAT_F); pair([[at(c, .34), .34, c], [at(d, .34), .34, d], [at(b, TREAD), TREAD, b], [at(a, TREAD), TREAD, a]], [1, 0, 0], GREY); }
    for (const [f, d] of [[() => zr, 1], [zf, -1]]) pair([[WELL, TREAD, f(TREAD)], [at(f(TREAD), TREAD), TREAD, f(TREAD)], [at(f(FLOOR), FLOOR), FLOOR, f(FLOOR)], [WELL, FLOOR, f(FLOOR)]], [0, 0, d], GREY);
    for (const g of [1, -1]) for (let k = 0; k < 6; k++) box(m, [g * .8 - .1, TREAD, .5 + k * .11], [.2, .006, .03], BLACK); } // ribs of the tread
  // bulkhead and dashboard: a high, deep shelf from door to door, joined to the foot of the windscreen
  { const a = at(FIRE, FLOOR), b = at(FIRE, 1.02); face([[-a, FLOOR, FIRE], [a, FLOOR, FIRE], [b, 1.02, FIRE], [-b, 1.02, FIRE]], [0, 0, -1], MAT_F); }
  const DW = .862, prof = [[1.50, .97], [1.37, 1.0], [1.25, 1.09], [1.205, 1.19], [1.215, 1.265], [1.27, 1.305], [1.42, 1.305], [1.66, 1.255]], c0 = [1.45, 1.15];
  for (let k = 0; k + 1 < prof.length; k++) { const [a, b] = [prof[k], prof[k + 1]]; face([[-DW, a[1], a[0]], [DW, a[1], a[0]], [DW, b[1], b[0]], [-DW, b[1], b[0]]], [0, (a[1] + b[1]) / 2 - c0[1], (a[0] + b[0]) / 2 - c0[0]], k > 3 ? BLACK : GREY); }
  for (const o of [[...prof, [1.66, .97]], [[FIRE, .775], [1.66, .775], [1.66, .97], [FIRE, .97]]]) pair(o.map(([z, y]) => [DW, y, z]), [1, 0, 0], GREY);
  { const P = [...up[0].slice(A)].map((p, i) => inward({ p, n: [0, 0, 1], a: [i / NF * .9], g: 'screen' })), Q = P.map((p, i) => [i ? Math.min(p[0], DW) : DW, 1.255, 1.66]); for (let i = 0; i + 1 < P.length; i++) pair([Q[i], Q[i + 1], P[i + 1], P[i]], [0, 1, 0], BLACK); // shelf under the glass
    pair([[DW, .775, FIRE], [at(FIRE, .78), .775, FIRE], [at(1.66, .78), .775, 1.66], [DW, .775, 1.66]], [0, 1, 0], GREY); for (const y of [.775, .93, 1.09]) pair([[.8, y, 1.66], [at(1.66, y) + .004, y, 1.66], [at(1.66, y + .17) + .004, y + .17, 1.66], [.8, y + .17, 1.66]], [0, 0, -1], GREY); }
  // centre of the dashboard: screen, switches, gear lever; a hood over the instruments
  box(m, [-.17, .80, 1.17], [.34, .42, .32], GREY); box(m, [-.13, 1.115, 1.163], [.26, .09, .012], BLACK); box(m, [-.13, 1.03, 1.163], [.26, .05, .012], DARK); tube(m, [.07, 1.0, 1.2], [.08, 1.07, 1.10], .012, BLACK); box(m, [.055, 1.06, 1.075], [.05, .06, .045], BLACK);
  box(m, [.40, 1.27, 1.215], [.36, .075, .2], BLACK); box(m, [.42, 1.28, 1.209], [.32, .055, .01], DARK); for (const x of [.79, -.79]) box(m, [x - .05, 1.195, 1.196], [.1, .055, .02], DARK); // air vents at the ends
  // the wheel lies flat, like a bus's
  { const c = [.58, 1.2, 1.03], r = .205, k = [.53, .85], P = a => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * k[0], c[2] + Math.sin(a) * r * k[1]], n = 24, s0 = m.n, up2 = [0, k[1], -k[0]]; for (let i = 0; i < n; i++) for (let j = 0; j < 7; j++) { const a = i / n * 2 * Math.PI, b = j / 7 * 2 * Math.PI, N = add(mul([Math.cos(a), Math.sin(a) * k[0], Math.sin(a) * k[1]], Math.cos(b)), mul(up2, Math.sin(b))); m.vert(add(P(a), mul(N, .016)), N, [a, b], BLACK[1], BLACK[0], BLACK[2]); } for (let i = 0; i < n; i++) for (let j = 0; j < 7; j++) { const q = (i, j) => s0 + i % n * 7 + j % 7; m.tri(q(i, j), q(i + 1, j + 1), q(i + 1, j)); m.tri(q(i, j), q(i, j + 1), q(i + 1, j + 1)); }
    for (const a of [0, Math.PI, Math.PI * 1.5]) tube(m, c, P(a), .017, BLACK, 6); const d = [0, -k[1], k[0]]; m.tube(add(c, mul(d, -.012)), add(c, mul(d, .05)), .062, .05, 14, GREY[1], GREY[0], GREY[2]); face(Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 2 * Math.PI; return add(add(c, mul(d, -.012)), [Math.cos(a) * .062, Math.sin(a) * .062 * k[0], Math.sin(a) * .062 * k[1]]); }), mul(d, -1), GREY); tube(m, c, [c[0], 1.02, 1.3], .036, GREY); }
  // seats: one for the driver, a bench for two; upright backs
  const seat = (x, w) => { const slab = (o, mat) => { const [a, b] = o; for (let k = 0; k < a.length; k++) { const j = (k + 1) % a.length, mid = a.reduce((s, p) => add(s, p), [0, 0, 0]).map(v => v / a.length), q = [a[k], a[j], b[j], b[k]], h = [0, 1, 2].map(i => (a[k][i] + a[j][i]) / 2 - mid[i]); face(q, h, mat); } face(a, sub(a[0], b[0]), mat); face(b, sub(b[0], a[0]), mat); }; // a side outline drawn across the seat
    const across = (l, w, mat, x0 = x) => slab([w, -w].map(d => l.map(([z, y]) => [x0 + d, y, z])), mat), h = w / 2;
    box(m, [x - h + .04, FLOOR, .50], [w - .08, .14, .44], MAT_F); across([[.46, .79], [.96, .79], [1.03, .83], [1.03, .895], [1.0, .925], [.80, .922], [.46, .90]], h, SEAT);
    const n = w > .6 ? 2 : 1, b = w / n; for (let k = 0; k < n; k++) { const X = x - h + b * (k + .5); across([[.60, .90], [.615, 1.08], [.565, 1.30], [.525, 1.48], [.49, 1.515], [.445, 1.50], [.435, 1.44], [.475, .90]], b / 2 - .012, SEAT, X); across([[.53, 1.55], [.52, 1.71], [.495, 1.735], [.455, 1.73], [.45, 1.56]], .125, SEAT, X); for (const g of [-.06, .06]) tube(m, [X + g, 1.48, .48], [X + g, 1.57, .485], .007, MAT.grey, 5); } };
  seat(.565, .49); seat(-.39, .84);
}
const PLAS = PLASTIC[1].join(), GLINT = [.5, .52, .55].join();
export const DOORS = {
  outline: EDGE, window: PANE,
  /** the mirror with its arms: by colour, because the skin runs through the same box */
  also: f => f.every(v => Math.abs(v[0]) > .85 && v[1] > 1.28 && v[1] < 1.68 && v[2] > 1.3 && v[2] < 1.6) && ([PLAS, GLINT].includes(f[0].slice(8, 11).join()) || f.every(v => Math.abs(v[0]) > 1.03)),
  min: (y, z) => z < .3452 && y > .66 && y < .71 ? 9 : .8 /* not the end of the marker lamp on the pillar */, hinge: [.93, 1.555], paint: PAINT, jamb: WRAP, more: cab,
};
export const doors = () => openDoors(body(), DOORS);
