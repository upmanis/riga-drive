// The two halves of the city compiler; tools/city.mjs runs them.
// buildTile: OpenStreetMap elements around one tile -> its ground fields, geometry, instances and colliders. Runs in a worker and is cached.
// joinCity: all tiles -> public/city.pack.
import { writeFileSync } from 'node:fs';
import { Mesh, M, area, inPoly, inset, rng, hex, mul, norm, packV } from './geom.mjs';
import * as P from './props.mjs';
import * as U from './furniture.mjs'; import { Face } from './face.mjs'; import { mcdonalds } from './mcdonalds.mjs'; import { APSARA, teaHouse, teaHouseWalls } from './apsara.mjs'; import { OPERA, opera, lowWall } from './opera.mjs'; import { RADISSON, radisson } from './radisson.mjs';
import * as BR from './brivibas.mjs'; import { PLACE as PL, AREAS, areaAt, scale, toMap } from './places.mjs'; import { loadFacades } from './described.mjs'; import { carving, prepare } from './carvings.mjs';
import { readOsm, CAR, cen, isBuilding, isBarrier } from './osm.mjs'; import { deflateParts } from './gzip.mjs';
import { loadBuildings } from './buildings.mjs'; import { roadW } from './roads-width.mjs'; import { NEAR, farT, groundT, waterLevel } from './terrain.mjs';
import { Kit } from './detail.mjs'; import { isKit, kitCfg, kitModel } from './kit-models.mjs';
/** modelled by hand with their own signs, so the kit leaves them out */
const HAND = new Set([APSARA.id, OPERA, RADISSON.id, RADISSON.canopy]);
const X0 = PL.x0, Z0 = PL.z0, WX = PL.w, WZ = PL.h; // world window in metres; x east, z south
export const TILE = 256, RES = 4; // metres per tile, raster cells per metre
const KERB = .12, MON = PL.monument, DETAIL = loadBuildings(); // one record per building, docs/building-format.md
const clean = r => { let o = r.filter((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .15; }); return area(o) < 0 ? o.reverse() : o; };
const inside = (p, m = 0) => p[0] > X0 + m && p[0] < X0 + WX - m && p[1] > Z0 + m && p[1] < Z0 + WZ - m;
const heroes = put => { const H = { ...BR.HERO, ...mcdonalds(put) }; for (const [k, a] of Object.entries(AREAS)) Object.assign(H, loadFacades(k, put, toMap(a))); return H; };
/** Reads a 0.5 m field between its cells. IX, IZ: where the field starts, in raster cells. Outside it the answer means nothing: a tile only asks near what it owns. */
const sampler = (IX, IZ, FW, FH) => (f, x, z) => { const u = Math.min(WX * 2 - 1.001, Math.max(0, (x - X0) * 2 - .5)), v = Math.min(WZ * 2 - 1.001, Math.max(0, (z - Z0) * 2 - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = Math.min(FH - 2, Math.max(0, j - IZ / 2)) * FW + Math.min(FW - 2, Math.max(0, i - IX / 2)); return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + FW] * (1 - a) + f[k + FW + 1] * a) * b; };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Height of the ground above sea level without and with the kerb; must match groundH in src/world.ts. */
const heights = (samp, sRoad) => ({ smoothH: groundT, groundH: (x, z) => groundT(x, z) + (samp(sRoad, x, z) > 0 ? 0 : KERB) });
/** Height of the land beyond the edge: the fine heights at the edge itself, the coarse ones from 30 m on. */
const rimT = (x, z) => { const d = Math.max(X0 - x, x - X0 - WX, Z0 - z, z - Z0 - WZ), t = ss(6, 30, d); return groundT(x, z) * (1 - t) + farT(x, z) * t; };
/** The tile that owns a point. Everything is built by exactly one tile; what lies outside the map belongs to the nearest one. */
export const ownerOf = (x, z) => [Math.floor((Math.min(X0 + WX - .01, Math.max(X0, x)) - X0) / TILE), Math.floor((Math.min(Z0 + WZ - .01, Math.max(Z0, z)) - Z0) / TILE)];

/** job: { tile: [i, j] or null for the rim around the map, win: raster window [x, z, w, h] in cells, core: [x, z, w, h] in metres, osm, run }.
 *  It may use only the job and the code and files hashed in city.mjs, or the cache would go stale. */
export function buildTile(job) {
const HERO = heroes((...a) => put(...a));
const warn = [], log = (...a) => warn.push(a.join(' '));
const { N, Wy, areas, roads, pts } = readOsm(job.osm);
const own = p => { if (!job.tile) return false; const [i, j] = ownerOf(p[0], p[1]); return i === job.tile[0] && j === job.tile[1]; }, midOf = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

// ---------- raster fields (0.25 m) ----------
const [IX, IZ, GW, GH] = job.win, mask = () => new Uint8Array(GW * GH);
const gx = x => (x - X0) * RES, gz = z => (z - Z0) * RES;
function fill(a, rings, v = 1) {
  let lo = 1e9, hi = -1e9; for (const p of rings[0]) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
  for (let y = Math.max(IZ, Math.ceil(gz(lo) - .5)); y <= Math.min(IZ + GH - 1, gz(hi)); y++) { const z = Z0 + (y + .5) / RES, xs = [];
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z)) xs.push(gx((r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]));
    xs.sort((p, q) => p - q); for (let k = 0; k + 1 < xs.length; k += 2) a.fill(v, (y - IZ) * GW + Math.max(0, Math.min(GW, Math.round(xs[k]) - IX)), (y - IZ) * GW + Math.max(0, Math.min(GW, Math.round(xs[k + 1]) - IX))); }
}
function stroke(a, line, w, v = 1, cap = true) {
  for (let i = 0; i + 1 < line.length; i++) { const [p, q] = [line[i], line[i + 1]], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / d * w / 2, nz = (q[0] - p[0]) / d * w / 2;
    fill(a, [[[p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz], [p[0] - nx, p[1] - nz]]], v); }
  const s = cap ? 0 : 1; for (let i = s; i < line.length - s; i++) { const c = line[i]; fill(a, [Array.from({ length: 20 }, (_, k) => [c[0] + Math.cos(k / 20 * 6.2832) * w / 2, c[1] + Math.sin(k / 20 * 6.2832) * w / 2])], v); }
}
const isSett = t => /sett|cobble/.test(t.surface || '');
const mRoad = mask(), mSett = mask(), mGrass = mask(), mWater = mask(), mBld = mask(), mBridge = mask(), mFoot = mask();
for (const a of areas) { const t = a.tags;
  if (t.natural === 'water') fill(mWater, a.rings);
  else if (/grass|flowerbed|meadow/.test(t.landuse || '') || /grassland|scrub|shrubbery/.test(t.natural || '') || t.leisure === 'park' || t.leisure === 'garden') fill(mGrass, a.rings);
  if (t.man_made === 'bridge') fill(mBridge, a.rings);
  if ((t.building && !['roof', 'no'].includes(t.building)) && t.historic !== 'monument') fill(mBld, a.rings);
  if (t.highway === 'pedestrian' || t.highway === 'footway' || t['area:highway'] || t.amenity === 'parking' && t.parking !== 'underground') { fill(mFoot, a.rings); if (isSett(t)) fill(mSett, a.rings); }
}
for (const w of roads) { const t = w.tags, l = pts(w); if (l.length < 2 || t.tunnel) continue;
  if (CAR.has(t.highway)) { if (t.highway === 'living_street' || t.highway === 'service' && isSett(t)) { stroke(mSett, l, roadW(t)); stroke(mFoot, l, roadW(t)); } else { stroke(mRoad, l, roadW(t)); if (isSett(t)) stroke(mSett, l, roadW(t)); } if (t.bridge) stroke(mBridge, l, roadW(t) + 6, 1, false); }
  else if (/footway|path|pedestrian|cycleway|steps/.test(t.highway || '')) { const W = +t.width || (t.highway === 'pedestrian' ? 5 : t.footway === 'crossing' ? 0 : 2.6); if (W) stroke(mFoot, l, W); if (t.bridge) stroke(mBridge, l, W + 1, 1, false); if (isSett(t) && W) stroke(mSett, l, W); }
}
for (const [x, z, r] of [[0, 0, 17], [6.1, -7.1, 17]]) fill(mFoot, [Array.from({ length: 40 }, (_, k) => [MON[0] + x + Math.cos(k / 40 * 6.283) * r, MON[1] + z + Math.sin(k / 40 * 6.283) * r])]);
for (let i = 0; i < GW * GH; i++) { if (mWater[i] && (mBridge[i] || mBld[i])) mWater[i] = 0; if (mRoad[i]) { mWater[i] = 0; if (Z0 + (IZ + (i / GW | 0) + .5) / RES > -460) mSett[i] = 0; /* the boulevards are asphalt */ } if (mBld[i]) mRoad[i] = 0; if (mRoad[i] || mFoot[i] || mBld[i] || mWater[i]) mGrass[i] = 0; }
function edt(src, inv) { // squared distance transform (Felzenszwalb)
  const INF = 1e9, f = new Float32Array(GW * GH), n = Math.max(GW, GH), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float32Array(n);
  for (let i = 0; i < f.length; i++) f[i] = (src[i] ? 1 : 0) ^ inv ? 0 : INF;
  const pass = (o, st, len) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 0; q < len; q++) g[q] = f[o + q * st];
    for (let q = 1; q < len; q++) { let s; do { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; f[o + q * st] = d * d + g[v[k]]; } };
  for (let y = 0; y < GH; y++) pass(y * GW, 1, GW); for (let x = 0; x < GW; x++) pass(x, GW, GH); return f;
}
const FW = GW / 2, FH = GH / 2; // stored fields: 0.5 m, positive inside
function sdf(m) { if (!m.includes(1)) return new Float32Array(FW * FH).fill(-1e4); /* most tiles have no water or no cobbles */ const o = edt(m, 0), i = edt(m, 1), full = new Float32Array(GW * GH); for (let k = 0; k < full.length; k++) full[k] = (Math.sqrt(i[k]) - Math.sqrt(o[k])) / RES;
  const out = new Float32Array(FW * FH); for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { let s = 0, w = 0; for (let j = -1; j <= 2; j++) for (let k = -1; k <= 2; k++) { const X = x * 2 + k, Y = y * 2 + j; if (X < 0 || Y < 0 || X >= GW || Y >= GH) continue; const q = (j === 0 || j === 1 ? 3 : 1) * (k === 0 || k === 1 ? 3 : 1); s += full[Y * GW + X] * q; w += q; } out[y * FW + x] = s / w; } return smooth(smooth(out)); }
function smooth(a) { const o = new Float32Array(a.length), b = new Float32Array(a.length), K = [1, 4, 6, 4, 1]; for (const [src, dst, st] of [[a, b, 1], [b, o, FW]]) for (let i = 0; i < a.length; i++) { const x = i % FW, at = st === 1 ? x : (i - x) / FW, end = st === 1 ? FW : FH; let s = 0; for (let k = 0; k < 5; k++) s += src[i + (Math.min(end - 1, Math.max(0, at + k - 2)) - at) * st] * K[k]; dst[i] = s / 16; } return o; } // removes raster stair-steps so kerbs run smoothly
const sRoad = sdf(mRoad), sGrass = sdf(mGrass), sWater = sdf(mWater), sSett = sdf(mSett), sBld = sdf(mBld);
const samp = sampler(IX, IZ, FW, FH);
const maskAt = (m, x, z) => { const i = (gx(x) | 0) - IX, j = (gz(z) | 0) - IZ; return i >= 0 && j >= 0 && i < GW && j < GH ? m[j * GW + i] : 0; };
const { smoothH, groundH } = heights(samp, sRoad);

// ---------- output containers ----------
const mesh = new Mesh(); // world geometry
const insts = {}; let lift = 0; const put = (kind, x, y, z, yaw, s = [1, 1, 1], tint = [1, 1, 1], seed = 0) => (insts[kind] ||= []).push({ x, y: y + lift, z, yaw, s, tint, seed });
/** Everything fn builds, with heights measured from its own floor, ends up at height y. */
const raise = (y, fn) => { const n0 = mesh.v.length, was = lift; lift = y; const out = fn(); for (let i = n0 + 1; i < mesh.v.length; i += 14) mesh.v[i] += y; lift = was; return out; };
const segs = [], circles = [], segK = [], cirK = []; const kind = (l, k) => l === segs ? segK[segs.length / 4 - 1] = k : cirK[circles.length / 3 - 1] = k; // colliders, and what they are made of for the collision sounds: 0 stone, 1 metal, 2 wood, 3 hedge
const addSeg = (a, b) => segs.push(a[0], a[1], b[0], b[1]);

// ---------- ground: marching squares along kerbs, quadtree elsewhere ----------
/** every triangle of the ground near this tile by 8 m square, so that markings can be laid exactly on it */
const lay = new Map(), layKey = (x, z) => Math.floor(x / 8) * 4096 + Math.floor(z / 8);
{
  const G = M.GROUND, C = [1, 1, 1], seen = new Map(), [cx, cz, cw, ch] = job.core, V = (x, z, k) => { const key = Math.round((x - X0) * 512) * 1e7 + Math.round((z - Z0) * 512) * 2 + (k ? 1 : 0); let i = seen.get(key); if (i === undefined) seen.set(key, i = mesh.vert([x, smoothH(x, z) + k, z], hillN(x, z), [x, z], C, G)); return i; };
  function hillN(x, z) { const e = .8, a = smoothH(x + e, z) - smoothH(x - e, z), b = smoothH(x, z + e) - smoothH(x, z - e); return norm([-a / (2 * e), 1, -b / (2 * e)]); }
  const mine = (x, z) => x > cx && z > cz && x < cx + cw && z < cz + ch, tri = (a, b, c, k, own) => { const P = [a, b, c].map(p => [p[0], smoothH(p[0], p[1]) + k, p[1]]), xs = P.map(p => p[0]), zs = P.map(p => p[2]); for (let i = Math.floor(Math.min(...xs) / 8); i <= Math.floor(Math.max(...xs) / 8); i++) for (let j = Math.floor(Math.min(...zs) / 8); j <= Math.floor(Math.max(...zs) / 8); j++) { const q = i * 4096 + j; let l = lay.get(q); if (!l) lay.set(q, l = []); l.push(P); } if (own) mesh.tri(V(...a, k), V(...b, k), V(...c, k)); };
  const poly = (p, k, own) => { for (let i = 1; i + 1 < p.length; i++) tri(p[0], p[i + 1], p[i], k, own); };
  /** whether two triangles over this square would miss the ground by more than a few centimetres; least on and beside roads, where wheels and feet show it */
  const bent = (x, z, S, d) => { const t = d > -3 ? .018 : d > -12 ? .035 : .06, a = smoothH(x, z), b = smoothH(x + S, z), c = smoothH(x + S, z + S), e = smoothH(x, z + S); for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) { const u = i / S, v = j / S; if (Math.abs(smoothH(x + i, z + j) - (u >= v ? a + u * (b - a) + v * (c - b) : a + v * (e - a) + u * (c - e))) > t) return true; } return false; };
  const leaves = [], fine = new Set(), at = (x, z) => (x - X0 + 64) * 65536 + (z - Z0 + 64), rec = (x, z, S) => { const d = samp(sRoad, x + S / 2, z + S / 2); if (S > 1 && (Math.abs(d) < S * .75 + .3 || bent(x, z, S, d))) { const h = S / 2; rec(x, z, h); rec(x + h, z, h); rec(x, z + h, h); rec(x + h, z + h, h); return; } leaves.push([x, z, S]); for (const p of [[x, z], [x + S, z], [x + S, z + S], [x, z + S]]) fine.add(at(...p)); };
  if (job.tile) for (let z = Math.max(Z0, cz - 8); z < Math.min(Z0 + WZ, cz + ch + 8); z += 8) for (let x = Math.max(X0, cx - 8); x < Math.min(X0 + WX, cx + cw + 8); x += 8) rec(x, z, 8); // a ring of the neighbours too, to meet their corners
  for (const [x, z, S] of leaves) {
    const own = mine(x + S / 2, z + S / 2), c = [[x, z], [x + S, z], [x + S, z + S], [x, z + S]], f = c.map(p => samp(sRoad, ...p)), s = f.map(v => v > 0);
    if (s.every(v => v === s[0])) { if (maskAt(mBld, x + S / 2, z + S / 2) && samp(sBld, x + S / 2, z + S / 2) > S) continue; const k = s[0] ? 0 : KERB, ring = []; c.forEach((p, i) => { const q = c[(i + 1) % 4]; ring.push(p); for (let t = 1; t < S; t++) { const o = [p[0] + (q[0] - p[0]) * t / S, p[1] + (q[1] - p[1]) * t / S]; if (fine.has(at(...o))) ring.push(o); } });
      if (ring.length === 4) poly(c, k, own); else ring.forEach((p, i) => tri([x + S / 2, z + S / 2], ring[(i + 1) % ring.length], p, k, own)); continue; } // smaller squares next door: take in their corners, so that no gap opens
    const A = [], B = [], cut = []; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; (s[i] ? A : B).push(c[i]); if (s[i] !== s[j]) { const t = f[i] / (f[i] - f[j]), p = [c[i][0] + (c[j][0] - c[i][0]) * t, c[i][1] + (c[j][1] - c[i][1]) * t]; A.push(p); B.push(p); cut.push([p, s[i]]); } }
    poly(A, 0, own); poly(B, KERB, own);
    if (own && cut.length === 2) { let [a, b] = [cut[0][0], cut[1][0]]; if (!cut[0][1]) [a, b] = [b, a]; const h = p => smoothH(...p), n = norm([samp(sRoad, x + 1, z) - samp(sRoad, x, z), 0, samp(sRoad, x, z + 1) - samp(sRoad, x, z)]); // face looks towards the road
      const q0 = [a[0], h(a), a[1]], q1 = [b[0], h(b), b[1]], up = p => [p[0], p[1] + KERB, p[2]]; const cr = (q1[2] - q0[2]) * -n[0] + (q1[0] - q0[0]) * n[2]; cr > 0 ? mesh.quad(q0, q1, up(q1), up(q0), [[0, 0], [1, 0], [1, 1], [0, 1]], C, M.KERB, undefined, n) : mesh.quad(q1, q0, up(q0), up(q1), [[0, 0], [1, 0], [1, 1], [0, 1]], C, M.KERB, undefined, n); }
  }
  for (const a of areas) if (a.tags.natural === 'water') { // water sheet, clipped by the bank itself
    const y = waterLevel(a.key); let [lx, hx, lz, hz] = [1e9, -1e9, 1e9, -1e9]; a.rings[0].forEach(p => { lx = Math.min(lx, p[0]); hx = Math.max(hx, p[0]); lz = Math.min(lz, p[1]); hz = Math.max(hz, p[1]); }); const S = Math.min(hx - lx, hz - lz) < 24 ? 1 : 4;
    for (let z = Math.floor(lz / 4) * 4; z < hz; z += S) for (let x = Math.floor(lx / 4) * 4; x < hx; x += S) if (own([x + S / 2, z + S / 2]) && inside([x + S / 2, z + S / 2]) && samp(sWater, x + S / 2, z + S / 2) > -.8 * S) mesh.quad([x, y, z + S], [x + S, y, z + S], [x + S, y, z], [x, y, z], [[x, z + S], [x + S, z + S], [x + S, z], [x, z]], [.05, .07, .06], M.WATER); }
  if (!job.tile) { // the land around the map, coarser and coarser, so the horizon is never empty
    const out = [1, 2, 4, 8, 14, 22, 32, 48, 64, 80, 96, 112, 128, 144, 160, 176, 192, 208, 224, 240, 256, 272, 288, 304, 320, 336, 600, 1500, 7000], line = (o, L, s) => [...out.toReversed().map(d => o - d), ...Array.from({ length: L / s + 1 }, (_, i) => o + i * s), ...out.map(d => o + L + d)], xs = line(X0, WX, 4), zs = line(Z0, WZ, 4), ids = new Map(), D = [.12, .12, .12];
    const at = (i, j) => { const k = j * 65536 + i; let v = ids.get(k); if (v === undefined) { const x = xs[i], z = zs[j], e = 8, a = rimT(x + e, z) - rimT(x - e, z), b = rimT(x, z + e) - rimT(x, z - e); ids.set(k, v = mesh.vert([x, rimT(x, z) + .05, z], norm([-a / (2 * e), 1, -b / (2 * e)]), [x, z], D, M.ROOF_FLAT)); } return v; };
    for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < xs.length; i++) { if (inside([(xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2])) continue; const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); mesh.tri(a, c, b); mesh.tri(a, d, c); }
    const skirt = (a, b, n) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) / 4; for (let k = 0; k < L; k++) { const [p, q] = [k / L, (k + 1) / L].map(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]), h = r => rimT(...r) + .05; for (const [u, v] of [[p, q], [q, p]]) mesh.quad([u[0], h(u) - 1.5, u[1]], [v[0], h(v) - 1.5, v[1]], [v[0], h(v), v[1]], [u[0], h(u), u[1]], null, D, M.ROOF_FLAT); } }; skirt([X0, Z0], [X0 + WX, Z0]); skirt([X0, Z0 + WZ], [X0 + WX, Z0 + WZ]); skirt([X0, Z0], [X0, Z0 + WZ]); skirt([X0 + WX, Z0], [X0 + WX, Z0 + WZ]); }
}

// ---------- buildings ----------
const allBlds = areas.filter(a => isBuilding(a) && inside(cen(a.rings[0]), -20)), blds = allBlds.filter(a => own(cen(a.rings[0])));
const partsAll = areas.filter(a => a.tags['building:part'] && a.tags['building:part'] !== 'no');
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : undefined; };
/** Where signs can go. walls: every street wall at ground level; anchors: each shopfront and door. p and q run right to left as seen from the street, n points to the street. */
const walls = [], anchors = [];
const KIT = new Kit({ mesh, put, addSeg, ground: groundH, raise, built: (x, z) => maskAt(mBld, x, z), walls, anchors, box: [X0 + IX / RES, Z0 + IZ / RES, GW / RES, GH / RES], isStreet: (x, z, nx, nz) => maskAt(mRoad, x + nx * 9, z + nz * 9) || maskAt(mFoot, x + nx * 4, z + nz * 4) || maskAt(mRoad, x + nx * 5, z + nz * 5) }); // all house building is in detail.mjs
const teaHouseAt = blds.find(b => b.id === APSARA.id), operaAt = blds.find(b => b.id === OPERA), hotelAt = blds.find(b => b.id === RADISSON.id), houses = allBlds.filter(b => !HAND.has(b.id)), mine = new Set(blds); // modelled by hand with their own signs
/** A building with a program of its own: seated like the others, with a foundation down to the lowest ground around it. */
const byHand = (b, make, lightsOf) => { const r = clean(b.rings[0]), s = KIT.seat(r); return raise(s.base, () => { const out = make(); for (const l of lightsOf(out)) l[1] += s.base; r.forEach((p, i) => new Face(mesh, r[(i + 1) % r.length], p, 0).quad([0, s.lo, 0], [Math.hypot(p[0] - r[(i + 1) % r.length][0], p[1] - r[(i + 1) % r.length][1]), s.lo, 0], [Math.hypot(p[0] - r[(i + 1) % r.length][0], p[1] - r[(i + 1) % r.length][1]), KERB, 0], [0, KERB, 0], null, [.3, .29, .28], M.GRANITE)); return out; }); };
let operaLights = []; if (operaAt) { const v = mesh.v, n0 = v.length; operaLights = byHand(operaAt, () => opera(mesh, put, KERB), l => l); for (let i = n0 + 11; i < v.length; i += 14) if (v[i] === M.STONE && v[i - 1] > .33) v[i] = M.PLASTER; /* painted mouldings have no stone joints */ for (const q of operaAt.rings.map(q => clean(q))) q.forEach((p, i) => addSeg(p, q[(i + 1) % q.length])); }
let hotelLights = []; if (hotelAt) { const h = byHand(hotelAt, () => radisson(mesh, KERB), h => h.lights); hotelLights = h.lights; for (const q of hotelAt.rings.slice(0, 1).map(q => clean(q))) q.forEach((p, i) => addSeg(p, q[(i + 1) % q.length])); for (const [p, q, k = 1] of h.walls) { addSeg(p, q); kind(segs, k); } for (const c of h.circles) { circles.push(...c); kind(circles, 1); } }
if (teaHouseAt) { const c = cen(clean(teaHouseAt.rings[0])), x = c[0] + APSARA.off[0], z = c[1] + APSARA.off[1]; put('apsara', x, groundH(x, z), z, 0); for (const [p, q] of teaHouseWalls()) { addSeg([x + p[0], z + p[1]], [x + q[0], z + q[1]]); kind(segs, 2); } }
KIT.city(houses, partsAll, { DETAIL, HERO, BR, KERB, clean, only: b => mine.has(b) }); // the houses next door only count as neighbours
if (!job.tile) KIT.horizon([X0, Z0, WX, WZ], allBlds, rimT);

// ---------- road markings, rails, wires ----------
/** A flat band on the ground, cut along the triangles below it so that it follows every bend. */
function strip(a, b, w, col, mat, o = .012) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < .02) return; const u = [dx / L, dz / L], n = Math.max(1, Math.ceil(L / 3)), side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  for (let k = 0; k < n; k++) { const A = [a[0] + dx * k / n, a[1] + dz * k / n], B = [a[0] + dx * (k + 1) / n, a[1] + dz * (k + 1) / n]; if (!own(midOf(A, B))) continue; const px = -u[1] * w / 2, pz = u[0] * w / 2, Q = [[A[0] + px, A[1] + pz], [B[0] + px, B[1] + pz], [B[0] - px, B[1] - pz], [A[0] - px, A[1] - pz]], done = new Set(), xs = Q.map(p => p[0]), zs = Q.map(p => p[1]);
    for (let i = Math.floor(Math.min(...xs) / 8); i <= Math.floor(Math.max(...xs) / 8); i++) for (let j = Math.floor(Math.min(...zs) / 8); j <= Math.floor(Math.max(...zs) / 8); j++) for (const T of lay.get(i * 4096 + j) || []) { if (done.has(T)) continue; done.add(T); const t = T.map(p => [p[0], p[2]]), ar = side(...t); if (Math.abs(ar) < 1e-6) continue; let P = Q;
      for (let e = 0; e < 3 && P.length; e++) { const p = t[e], q = t[(e + 1) % 3], out = [], d = P.map(r => side(p, q, r) * Math.sign(ar)); for (let g = 0; g < P.length; g++) { const h = (g + 1) % P.length; if (d[g] >= 0) out.push(P[g]); if (d[g] >= 0 !== d[h] >= 0) { const m = d[g] / (d[g] - d[h]); out.push([P[g][0] + (P[h][0] - P[g][0]) * m, P[g][1] + (P[h][1] - P[g][1]) * m]); } } P = out; }
      if (P.length < 3) continue; let size = 0; for (let g = 1; g + 1 < P.length; g++) size += Math.abs(side(P[0], P[g], P[g + 1])); if (size < 1e-4) continue; const y = r => { const f = side(t[0], r, t[2]) / ar, g = side(t[0], t[1], r) / ar; return T[0][1] + (T[1][1] - T[0][1]) * f + (T[2][1] - T[0][1]) * g + o; };
      const s0 = mesh.n; for (const r of P) mesh.vert([r[0], y(r), r[1]], [0, 1, 0], [(r[0] - A[0]) * u[0] + (r[1] - A[1]) * u[1], w / 2 - (r[0] - A[0]) * -u[1] - (r[1] - A[1]) * u[0]], col, mat); for (let g = 1; g + 1 < P.length; g++) mesh.tri(s0, s0 + g, s0 + g + 1); } } }
const use = new Map(); for (const w of roads) if (CAR.has(w.tags.highway) && w.tags.highway !== 'service') w.nodes.forEach((n, i) => use.set(n, (use.get(n) || 0) + (i && i < w.nodes.length - 1 ? 2 : 1)));
const junctions = [...use].filter(([, c]) => c > 2).map(([n]) => N.get(n).p), WHITE = [.8, .8, .78];
let zebras = 0; const crossP = [];
for (const w of roads) if (CAR.has(w.tags.highway) && !['service', 'living_street'].includes(w.tags.highway)) { const l = pts(w); w.nodes.forEach((id, i) => { const n = N.get(id); if (!n || n.tags.highway !== 'crossing' || n.done || !inside(n.p, 4)) return; const mk = n.tags['crossing:markings'] || n.tags.crossing; if (mk === 'no' || mk === 'unmarked') return; n.done = 1; const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], v = [-u[1], u[0]]; crossP.push(n.p); if (own(n.p)) zebras++;
  for (let s = -14; s <= 14; s++) { const o = s * 1.0, c = [n.p[0] + v[0] * o, n.p[1] + v[1] * o]; if (Math.abs(o) > roadW(w.tags) / 2 + .2 || samp(sRoad, ...c) < .3) continue; strip([c[0] - u[0] * 1.9, c[1] - u[1] * 1.9], [c[0] + u[0] * 1.9, c[1] + u[1] * 1.9], .5, WHITE, M.MARKING); } }); }
for (const w of roads) { const t = w.tags, lanes = +t.lanes || (t.highway === 'residential' ? 1 : 2); if (!CAR.has(t.highway) || ['service', 'living_street', 'residential'].includes(t.highway) || lanes < 2) continue; const l = pts(w), W = roadW(t) - .7;
  for (let k = 1; k < lanes; k++) { const off = -W / 2 + W * k / lanes, centre = t.oneway !== 'yes' && k === Math.round(lanes / 2); let acc = 0; for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; const st = centre ? 1.5 : 6, dash = centre ? 1.5 : 2; for (let s = -(acc % st); s < L; s += st) { const s0 = Math.max(0, s), s1 = Math.min(L, s + dash); if (s1 - s0 < .1) continue; const m = (s0 + s1) / 2, c = [a[0] + u[0] * m - u[1] * off, a[1] + u[1] * m + u[0] * off]; if (samp(sRoad, ...c) < .8 || junctions.some(j => (j[0] - c[0]) ** 2 + (j[1] - c[1]) ** 2 < 90) || crossP.some(j => (j[0] - c[0]) ** 2 + (j[1] - c[1]) ** 2 < 14)) continue; strip([a[0] + u[0] * s0 - u[1] * off, a[1] + u[1] * s0 + u[0] * off], [a[0] + u[0] * s1 - u[1] * off, a[1] + u[1] * s1 + u[0] * off], .12, WHITE, M.MARKING); } acc += L; } } }
const wire = (a, b) => own([(a[0] + b[0]) / 2, (a[2] + b[2]) / 2]) && mesh.tube(a, b, .012, .012, 3, [.03, .03, .03], M.METAL);
for (const w of Wy.values()) if (w.tags.railway === 'tram') { const l = pts(w); for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1]; if (!inside(a) || !inside(b)) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, v = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; for (const s of [-.762, .762]) strip([a[0] + v[0] * s, a[1] + v[1] * s], [b[0] + v[0] * s, b[1] + v[1] * s], .075, [.5, .5, .52], M.RAIL, .014); wire([a[0], groundT(...a) + 5.7, a[1]], [b[0], groundT(...b) + 5.7, b[1]]); } }

// ---------- street furniture and trees ----------
/** Lamps, trees and benches depend on the ones before them, across tiles: a tile only lists the places, and joinCity decides. Each has [step, map element, n] to restore the order of the map. */
const lamps = [], trees = [], benches = [], free = (x, z, m = .5) => inside([x, z], 3) && samp(sBld, x, z) < -m && samp(sWater, x, z) < -1 && samp(sRoad, x, z) < -.3;
const roadDir = (x, z) => { const e = 1; return Math.atan2(samp(sRoad, x + e, z) - samp(sRoad, x - e, z), samp(sRoad, x, z + e) - samp(sRoad, x, z - e)); };
function lamp(x, z, ...at) { if (!own([x, z]) || !free(x, z, .4) || Math.hypot(x - MON[0], z - MON[1]) < 15) return; const d = samp(sRoad, x, z); lamps.push({ at, x, z, y: groundH(x, z), near: d > -4, yaw: roadDir(x, z) }); }
for (const n of N.values()) if (n.tags.highway === 'street_lamp') lamp(...n.p, 0, n.id, 0);
for (const w of roads) if (CAR.has(w.tags.highway) && w.tags.highway !== 'service') { const l = pts(w), off = roadW(w.tags) / 2 + .8; for (let i = 0, acc = 0, side = 1, q = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; for (let s = 13 - acc; s < L; s += 26) if (s > 0) { side = -side; lamp(a[0] + (b[0] - a[0]) * s / L - (b[1] - a[1]) / L * off * side, a[1] + (b[1] - a[1]) * s / L + (b[0] - a[0]) / L * off * side, 1, w.id, q++); } acc = (acc + L) % 26; } }
for (const w of roads) if (w.tags.highway === 'footway') { const l = pts(w); for (let i = 0; i + 1 < l.length; i += 2) if (samp(sGrass, l[i][0] + 2, l[i][1]) > -4) lamp(l[i][0] + 1.8, l[i][1] + .6, 2, w.id, i); }
const tree = (x, z, ...at) => { if (own([x, z]) && free(x, z, 1.6) && Math.hypot(x - MON[0], z - MON[1]) >= 15) trees.push({ at, x, z, y: groundH(x, z) }); };
for (const n of N.values()) if (n.tags.natural === 'tree') tree(...n.p, 0, n.id, 0);
for (const w of Wy.values()) if (w.tags.natural === 'tree_row') { const l = pts(w); for (let i = 0, q = 0; i + 1 < l.length; i++) { const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]); for (let s = 0; s < L; s += 7) tree(l[i][0] + (l[i + 1][0] - l[i][0]) * s / L, l[i][1] + (l[i + 1][1] - l[i][1]) * s / L, 1, w.id, q++); } }
for (const n of N.values()) if (n.tags.amenity === 'bench' && own(n.p) && inside(n.p, 3) && samp(sRoad, ...n.p) < -.4 && samp(sBld, ...n.p) < -.3) { const d = num(n.tags.direction); benches.push({ at: [2, n.id, 0], x: n.p[0], z: n.p[1], y: groundH(...n.p), d }); }
for (const w of Wy.values()) if (isBarrier(w)) { const l = pts(w); for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1]; if (!own(midOf(a, b)) || !inside(a) || !inside(b)) continue; const Lw = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Lw < .2) continue; addSeg(a, b); kind(segs, w.tags.barrier === 'fence' ? 1 : w.tags.barrier === 'hedge' ? 3 : 0); if (samp(sWater, ...a) > -2.4 && samp(sWater, ...b) > -2.4 && Lw > 6) continue; const nsub = Math.ceil(Lw / 2.5); for (let q = 0; q < nsub; q++) wallPiece(w, [a[0] + (b[0] - a[0]) * q / nsub, a[1] + (b[1] - a[1]) * q / nsub], [a[0] + (b[0] - a[0]) * (q + 1) / nsub, a[1] + (b[1] - a[1]) * (q + 1) / nsub]); } }
function wallPiece(w, a, b) { { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const hedge = w.tags.barrier === 'hedge', fence = w.tags.barrier === 'fence'; const th = hedge ? .35 : .12, H = num(w.tags.height) || (lowWall(a) ? .85 : hedge ? 1 : fence ? 1.1 : 2), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], v = [-u[1] * th, u[0] * th];
  const wallQ = (y0, y1, m, c, tt) => { const vv = [-u[1] * tt, u[0] * tt], ya = groundH(...a), yb = groundH(...b); const P4 = (p, s, y, g) => [p[0] + vv[0] * s, g + y, p[1] + vv[1] * s]; mesh.quad(P4(a, 1, y0, ya), P4(b, 1, y0, yb), P4(b, 1, y1, yb), P4(a, 1, y1, ya), [[0, y0], [L, y0], [L, y1], [0, y1]], c, m); mesh.quad(P4(b, -1, y0, yb), P4(a, -1, y0, ya), P4(a, -1, y1, ya), P4(b, -1, y1, yb), [[0, y0], [L, y0], [L, y1], [0, y1]], c, m); mesh.quad(P4(a, 1, y1, ya), P4(b, 1, y1, yb), P4(b, -1, y1, yb), P4(a, -1, y1, ya), [[0, 0], [L, 0], [L, tt], [0, tt]], c, m); };
  if (fence) { wallQ(H - .06, H, M.METAL, [.04, .045, .045], .025); wallQ(.15, .2, M.METAL, [.04, .045, .045], .02); for (let s = 0; s < L; s += .28) { const x = a[0] + u[0] * s, z = a[1] + u[1] * s, y = groundH(x, z); mesh.box([x - .012, y, z - .012], [.024, H, .024], [.04, .045, .045], M.METAL, undefined, 'xXzZ'); } } else wallQ(-.4, H, hedge ? M.HEDGE : M.STONE, hedge ? [.13, .16, .07] : [.5, .47, .42], th); } }
{ // bridge parapets: follow the water edge wherever a bridge deck meets it
  for (const a of areas) if (a.tags.man_made === 'bridge') { const r = a.rings[0]; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let s = 0; s < L; s += 1) { const x = p[0] + (q[0] - p[0]) * s / L, z = p[1] + (q[1] - p[1]) * s / L; if (!own([x, z])) continue; const w = samp(sWater, x, z); if (w > -2.5 && samp(sRoad, x, z) < -.4 && !maskAt(mRoad, x, z)) { const yaw = Math.atan2(q[0] - p[0], q[1] - p[1]) + Math.PI / 2; put('rail', x, Math.max(...[-.8, 0, .8].flatMap(a => [-.8, 0, .8].map(b => groundT(x + a, z + b)))) + KERB /* the deck, not the slope beside it */, z, yaw); circles.push(x, z, .5); } } } } }
{ // signs, planters and trolleybus wires around Brīvības bulvāris
  const grad = (x, z) => norm([samp(sRoad, x + .7, z) - samp(sRoad, x - .7, z), 0, samp(sRoad, x, z + .7) - samp(sRoad, x, z - .7)]);
  const kerbside = (x, z, side) => { for (let k = 0; k < 60; k++) { const s = samp(sRoad, x, z); if (s < -.45 && s > -1.3) return samp(sBld, x, z) < -.4 ? [x, z] : null; if (s > 1.2 || s === 4) { x += side[0] * .5; z += side[1] * .5; } else { const g = grad(x, z), w = s > -.45 ? -.2 : .2; x += g[0] * w; z += g[2] * w; } } return null; };
  const stand = (kind, p, yaw) => { if (!p || !inside(p, 3)) return; put(kind, p[0], groundH(...p), p[1], yaw); circles.push(p[0], p[1], .12); };
  for (const c of crossP) if (own(c) && Math.hypot(c[0] - 90, c[1] + 90) < 190) { let b = null; for (const w of roads) { if (b || !CAR.has(w.tags.highway)) continue; const l = pts(w); for (let i = 0; i + 1 < l.length; i++) if (Math.hypot(l[i][0] - c[0], l[i][1] - c[1]) < .1) { const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) || 1; b = [(l[i + 1][0] - l[i][0]) / L, (l[i + 1][1] - l[i][1]) / L]; break; } } if (b) stand('sgCross', kerbside(c[0] - b[0] * 2.6, c[1] - b[1] * 2.6, [-b[1], b[0]]), Math.atan2(-b[0], -b[1])); }
  { const D = [.655, -.755], up = Math.atan2(D[0], D[1]), dn = up + Math.PI; // up = away from the monument
  if (own([101, -99])) { stand('sgNoEntry', kerbside(101, -99, [-.755, -.655]), up); stand('sgNoEntry', kerbside(30, -50, [.755, .655]), dn); stand('sgNoStop', kerbside(94, -134, [-.755, -.655]), up); stand('sgOneway', kerbside(124, -113, [.755, .655]), dn); } }
  for (const n of N.values()) if (n.tags.highway === 'bus_stop' && own(n.p) && inside(n.p, 6)) { const p = kerbside(...n.p, [0, 1]); if (p) { const g = grad(...p); const name = n.tags.name, ok = U.hasBusStop(name); if (!ok) log('no name plate in signs.json for bus stop', name, n.id); stand(ok ? 'sgBus:' + name : 'sgBus', p, Math.atan2(g[2], -g[0])); } }
  for (let k = -2; k <= 2; k++) { const p = [94 + k * 2.4 * .755, -107 + k * 2.4 * .655]; if (own(p) && samp(sRoad, ...p) < -1) { put('planter', p[0], groundH(...p), p[1], k, [1, 1, 1]); circles.push(p[0], p[1], .68); kind(circles, 0); } }
  const seg = (a, b, y, r = .013) => own(midOf(a, b)) && mesh.tube([a[0], groundT(...a) + y, a[1]], [b[0], groundT(...b) + y, b[1]], r, r, 4, [.035, .035, .037], M.METAL);
  for (const w of roads) if (w.tags.name === 'Brīvības bulvāris') { const l = pts(w); let run = job.run[w.id]; /* poles stand 25 m apart, counted along the whole street */ for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], v = [-u[1], u[0]]; for (const o of [1.6, 2.2, -1.8, -1.2]) seg([a[0] + v[0] * o, a[1] + v[1] * o], [b[0] + v[0] * o, b[1] + v[1] * o], 5.75);
    for (let s = 25 - run; s < L; s += 25) if (s > 0) { const c = [a[0] + u[0] * s, a[1] + u[1] * s]; if (!own(c)) continue; const p = [c[0] + v[0] * 9, c[1] + v[1] * 9], q = [c[0] - v[0] * 9, c[1] - v[1] * 9]; seg(p, q, 6.15, .009); for (const o of [1.6, 2.2, -1.8, -1.2]) { const e = [c[0] + v[0] * o, c[1] + v[1] * o], t = (9 - o) / 18; mesh.tube([e[0], groundT(...e) + 5.75, e[1]], [e[0], groundT(...p) * (1 - t) + groundT(...q) * t + 6.15, e[1]], .02, .02, 4, [.05, .05, .05], M.METAL); } for (const e of [p, q]) if (samp(sBld, ...e) < -.4 && samp(sRoad, ...e) < -.3) { mesh.lathe([e[0], groundH(...e), e[1]], [[.17, 0], [.17, .7], [.115, .8], [.085, 7.6]], 10, [.33, .34, .35], M.METAL); circles.push(e[0], e[1], .17); } } run = (run + L) % 25; } }
  if (own([103.5, -92.5])) { const f = new Face(mesh, [103.5, -92.5], [108.2, -88.4], groundT(105.8, -90.4)); f.sign(f.L / 2 - 1.35, 6.35, f.L / 2 + 1.35, 6.35 + 2.7 * 200 / 480, 0, [0, 1240, 480, 200], .05, .05, [.3, .31, .32]); for (const u of [f.L / 2 - 1.1, f.L / 2 + 1.1]) mesh.tube(f.P(u, 7.4, .02), f.P(u, 8.1, .02), .012, .012, 4, [.05, .05, .05], M.METAL); mesh.tube(f.P(-6, 8.2, .02), f.P(f.L + 6, 8.2, .02), .01, .01, 4, [.04, .04, .04], M.METAL); }
}
const clock = [...N.values()].find(n => n.tags.name === 'Laimas pulkstenis'); if (clock && own(clock.p)) { put('laima', clock.p[0], groundH(...clock.p), clock.p[1], .75); circles.push(clock.p[0], clock.p[1], .65); }
if (own(MON)) { // the monument looks south-west, towards the Old Town; colliders follow its terrace: round behind, square in front (see tools/monument.mjs)
  const yaw = -.711, C = Math.cos(yaw), Q = Math.sin(yaw), W = (x, z) => [MON[0] + C * x + Q * z, MON[1] - Q * x + C * z]; put('monument', MON[0], groundH(...W(0, 15)), MON[1], yaw); circles.push(...W(0, -9.4), 14.4); kind(circles, 0);
  for (const [a, b] of [[W(-7.5, 2.6), W(-7.5, 10.4)], [W(-7.5, 10.4), W(7.5, 10.4)], [W(7.5, 10.4), W(7.5, 2.6)]]) { addSeg(a, b); kind(segs, 0); } }

// ---------- spawn: Brīvības bulvāris / Raiņa bulvāris, facing the monument ----------
const spawnAt = []; for (const w of roads) if (w.tags.name === 'Raiņa bulvāris' || w.tags.name === 'Brīvības bulvāris') { const l = pts(w); for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 8) continue; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = Math.hypot(m[0] - MON[0], m[1] - MON[1]), to = ((MON[0] - m[0]) * (b[0] - a[0]) + (MON[1] - m[1]) * (b[1] - a[1])) / L / d; const sc = Math.abs(d - 130) - to * 60; if (own(m) && samp(sRoad, ...m) > 2) spawnAt.push({ at: [0, w.id, i], sc, x: m[0], z: m[1], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), street: w.tags.name }); } }

// ---------- the finished tile ----------
const fields = new Int8Array(job.core[2] * job.core[3] * 4 * 5), q8 = v => Math.max(-127, Math.min(127, Math.round(v * 127 / 4))); // road, grass, water, cobbles in 4 m steps, and whether there is a building
{ const [cx, cz, cw, ch] = job.core, ox = (cx - X0) * 2 - IX / 2, oz = (cz - Z0) * 2 - IZ / 2; for (let y = 0, o = 0; y < ch * 2; y++) for (let x = 0; x < cw * 2; x++, o += 5) { const i = (oz + y) * FW + ox + x; fields[o] = q8(sRoad[i]); fields[o + 1] = q8(sGrass[i]); fields[o + 2] = q8(sWater[i]); fields[o + 3] = q8(sSett[i]); fields[o + 4] = sBld[i] > 0 ? 1 : 0; } }
/** for the signs, which look at the whole map: distance to roads, water and buildings in metres, as far as a tile can know it (MARGIN in city.mjs), and the 0.25 m building mask */
const exact = [sRoad, sWater, sBld].map(f => { const [cx, cz, cw, ch] = job.core, o = new Float32Array(cw * ch * 4); for (let y = 0, k = 0; y < ch * 2; y++) for (let x = 0; x < cw * 2; x++, k++) o[k] = Math.max(-46, Math.min(46, f[((cz - Z0) * 2 - IZ / 2 + y) * FW + (cx - X0) * 2 - IX / 2 + x])); return o; });
const bldAt = (() => { const [cx, cz, cw, ch] = job.core, w = cw * RES, o = new Uint8Array(w * ch * RES); for (let y = 0; y < ch * RES; y++) { const at = ((cz - Z0) * RES - IZ + y) * GW + (cx - X0) * RES - IX; o.set(mBld.subarray(at, at + w), y * w); } return o; })();
return { core: job.core, fields, exact, mBld: bldAt, walls: walls.map(w => ({ ...w, b: w.b.key })), anchors: anchors.map(a => ({ ...a, b: a.b.key })), lights: [...operaLights, ...hotelLights], world: packWorld(mesh), insts, segs: new Float32Array(segs), circles: new Float32Array(circles), segK: Array.from({ length: segs.length / 4 }, (_, i) => segK[i] ?? 0), cirK: Array.from({ length: circles.length / 3 }, (_, i) => cirK[i] ?? 1), lamps, trees, benches, spawnAt, warn, stats: { buildings: blds.length, houses: KIT.n.houses, windows: KIT.n.windows, crossings: zebras } };
}

/** Groups triangles by 44 m cell, the unit the game draws or skips, and packs the vertices. */
function packWorld(mesh) {
  const T = 44, tiles = new Map(), v = mesh.v; for (let k = 0; k < mesh.i.length; k += 3) { const a = mesh.i[k] * 14, b = mesh.i[k + 1] * 14, c = mesh.i[k + 2] * 14; const x = (v[a] + v[b] + v[c]) / 3, z = (v[a + 2] + v[b + 2] + v[c + 2]) / 3, key = Math.floor(x / T) + ',' + Math.floor(z / T); let t = tiles.get(key); if (!t) tiles.set(key, t = []); t.push(mesh.i[k], mesh.i[k + 1], mesh.i[k + 2]); }
  const idx = new Uint32Array(mesh.i.length), out = []; let o = 0; for (const [key, t] of tiles) { let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const i of t) for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], v[i * 14 + j]); mx[j] = Math.max(mx[j], v[i * 14 + j]); } idx.set(t, o); out.push({ key, o, n: t.length, mn, mx }); o += t.length; }
  // positions to a millimetre: much smaller once packed
  const r = mesh.v; for (let k = 0; k < r.length; k += 14) { for (let j = 0; j < 3; j++) r[k + j] = Math.round(r[k + j] * 1024) / 1024; const q = r[k + 11] === M.SIGNTEX ? 4096 : 256; for (const j of [6, 7]) r[k + j] = Math.round(r[k + j] * q) / q; }
  return { v: packV(mesh), nv: mesh.n, i: idx, cells: out };
}

/** parts: every finished tile. map: the whole map from readOsm. */
export async function joinCity(parts, map, log) {
const { N, Wy, areas, roads, pts } = map, FW = WX * 2, FH = WZ * 2;
// models that only the join needs are loaded here, so that changing one does not rebuild the tiles
const [{ carBody, wheelMesh }, { laimaClock }, { monument, prepareMonument }, { placeSigns }, { trafficRoads }, { CARS }, { trafficSignals, stopLanes }] = await Promise.all([import('./car.mjs'), import('./laima.mjs'), import('./monument.mjs'), import('./signage.mjs'), import('./traffic/roads.mjs'), import('./traffic/index.mjs'), import('./traffic/signals.mjs')]);
const insts = {}, segs = [], circles = [], segK = [], cirK = [], lights = parts.flatMap(p => p.lights), lampP = [], R = rng(99); const put = (kind, x, y, z, yaw, s = [1, 1, 1], tint = [1, 1, 1], seed = 0) => (insts[kind] ||= []).push({ x, y, z, yaw, s, tint, seed });
for (const p of parts) { for (const [k, l] of Object.entries(p.insts)) { const to = insts[k] ||= []; for (const q of l) to.push(q); } for (const [from, to] of [[p.segs, segs], [p.circles, circles], [p.segK, segK], [p.cirK, cirK]]) for (const v of from) to.push(v); }
const circle = (x, z, r, k = 1) => { circles.push(x, z, r); cirK.push(k); };
const order = new Map(); [...N.keys()].forEach((id, i) => order.set('n' + id, i)); [...Wy.keys()].forEach((id, i) => order.set('w' + id, i));
/** what the tiles listed, in the order of the map; steps in `nodes` are listed by point, the others by way */
const inOrder = (name, nodes) => { const o = q => order.get((nodes.includes(q.at[0]) ? 'n' : 'w') + q.at[1]); return parts.flatMap(p => p[name]).sort((a, b) => a.at[0] - b.at[0] || o(a) - o(b) || a.at[2] - b.at[2]); };
for (const { x, z, y, near, yaw } of inOrder('lamps', [0])) { if (lampP.some(p => Math.hypot(p[0] - x, p[1] - z) < 14)) continue; lampP.push([x, z]); put(near ? 'lampMast' : 'lampHeritage', x, y, z, yaw); circle(x, z, near ? .13 : .16); lights.push(near ? [x + Math.sin(yaw) * 1.95, y + 8.4, z + Math.cos(yaw) * 1.95, 1] : [x, y + 3.75, z, .4]); }
const onBlvd = (x, z, w = 21) => { const a = [22, -38], u = [.655, -.755], t = (x - a[0]) * u[0] + (z - a[1]) * u[1], d = (x - a[0]) * u[1] - (z - a[1]) * u[0]; return t > -8 && t < 390 && Math.abs(d + 8) < w; };
const treeL = inOrder('trees', [0]); for (const { x, z, y } of treeL) { const lime = onBlvd(x, z), s = (lime ? .92 + R() * .16 : .75 + R() * .5) * (areaAt(x, z)?.treeScale || 1); put(lime ? 'treeLime' + ((R() * 3) | 0) : 'tree' + ((R() * 4) | 0), x, y, z, R() * 6.28, [s, s * (lime ? 1 : .9 + R() * .25), s]); circle(x, z, .26 * s, 2); }
for (const { x, z, y, d } of inOrder('benches', [2])) { put('bench', x, y, z, d !== undefined ? Math.PI - d * Math.PI / 180 : R() * 6.28); circle(x, z, .5, 2); }
log('trees', treeL.length, 'lamps', lampP.length, 'colliders', segs.length / 4, circles.length / 3);
let spawn = null; for (const { at, ...q } of inOrder('spawnAt', [])) if (!spawn || q.sc < spawn.sc) spawn = q;
const spawns = {}; for (const [k, A] of Object.entries(AREAS)) { const w = roads.filter(w => w.tags.name === A.street).sort((a, b) => b.nodes.length - a.nodes.length)[0], l = pts(w).filter(p => areaAt(...p) === A), a = l[0], b = l.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = 26 / L; spawns[k] = { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), street: A.street }; }
log('spawn', spawn.street, Object.keys(spawns).join(' '));

// ---------- pack ----------
const bufs = []; let off = 0; const add = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), at = off; bufs.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { bufs.push(Buffer.alloc(pad)); off += pad; } return at; };
const head = { origin: [X0, Z0], size: [WX, WZ], field: [FW, FH], spawn, spawns, meshes: {}, instances: {} };
{ // street names, house numbers, shop signs and posters look at the whole map: the finished walls, what stands on them, and each other
  const nv = parts.reduce((s, p) => s + p.world.nv, 0), V = new Uint8Array(nv * 32), I = new Uint32Array(parts.reduce((s, p) => s + p.world.i.length, 0)); { let at = 0, o = 0; for (const { world: w } of parts) { V.set(w.v, at * 32); for (let k = 0; k < w.i.length; k++) I[o++] = w.i[k] + at; at += w.nv; } }
  const [sRoad, sWater, sBld] = [0, 1, 2].map(n => { const f = new Float32Array(FW * FH); for (const { core: [cx, cz, cw, ch], exact } of parts) for (let y = 0; y < ch * 2; y++) f.set(exact[n].subarray(y * cw * 2, (y + 1) * cw * 2), ((cz - Z0) * 2 + y) * FW + (cx - X0) * 2); return f; });
  const GW = WX * RES, mBld = new Uint8Array(GW * WZ * RES); for (const { core: [cx, cz, cw, ch], mBld: m } of parts) for (let y = 0; y < ch * RES; y++) mBld.set(m.subarray(y * cw * RES, (y + 1) * cw * RES), ((cz - Z0) * RES + y) * GW + (cx - X0) * RES);
  const samp = sampler(0, 0, FW, FH), { groundH } = heights(samp, sRoad), maskAt = (m, x, z) => { const i = (x - X0) * RES | 0, j = (z - Z0) * RES | 0; return i >= 0 && j >= 0 && i < GW && j < WZ * RES ? m[j * GW + i] : 0; };
  const nth = new Map(areas.map((a, i) => [a.key, i])), listed = name => parts.flatMap(p => p[name]).sort((a, b) => nth.get(a.b) - nth.get(b.b)).map(w => ({ ...w, b: areas[nth.get(w.b)] })); // in the order of the map
  const houses = areas.filter(a => isBuilding(a) && inside(cen(a.rings[0]), -20) && !HAND.has(a.id)), rails = [...Wy.values()].filter(w => w.tags.railway === 'tram').flatMap(w => { const l = pts(w); return l.slice(1).map((p, i) => [l[i], p]); });
  const mesh = new Mesh(); head.signs = placeSigns({ areas, mesh, geo: { v: new Float32Array(V.buffer), mat: k => V[k * 32 + 27], i: I }, insts, walls: listed('walls'), anchors: listed('anchors'), blds: houses, roads, N, pts, clean, samp, sRoad, sBld, sWater, maskAt, mBld, groundH, inside, HERO: heroes(() => {}), rails, circles, place: PL, scale, log, addSeg: (a, b) => { segs.push(...a, ...b); segK.push(1); }, addCircle: (x, z, r) => circle(x, z, r) });
  parts = [...parts, { world: packWorld(mesh) }];
  const signals = trafficSignals({ roads, N, roadW, inside, log }); for (const { p, d, W, both, phase } of signals) for (const side of both ? [1] : [1, -1]) { // a post at the right-hand kerb, in one-way streets on both sides
    const v = [-d[1] * side, d[0] * side]; for (let k = 1; k < W + 5; k += .25) { const x = p[0] + v[0] * k + d[0], z = p[1] + v[1] * k + d[1], r = samp(sRoad, x, z); if (r > -.45) continue; if (r > -1.6 && samp(sBld, x, z) < -.4) { put('signal' + phase, x, groundH(x, z), z, Math.atan2(-d[0], -d[1])); circle(x, z, .12); } break; } }
  { // lanes for the other cars: 1.2 m clear of every wall and post
    const near = new Map(), put = (x0, z0, x1, z1, f) => { for (let a = Math.floor((Math.min(x0, x1) - 1.5) / 8); a <= (Math.max(x0, x1) + 1.5) / 8; a++) for (let b = Math.floor((Math.min(z0, z1) - 1.5) / 8); b <= (Math.max(z0, z1) + 1.5) / 8; b++) { const k = a * 4096 + b; (near.get(k) ?? near.set(k, []).get(k)).push(f); } };
    for (let i = 0; i < segs.length; i += 4) { const [a, b, c, d] = segs.slice(i, i + 4), dx = c - a, dz = d - b, l = dx * dx + dz * dz || 1; put(a, b, c, d, (x, z) => { const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / l)); return Math.hypot(x - a - dx * t, z - b - dz * t); }); } for (let i = 0; i < circles.length; i += 3) { const [a, b, r] = circles.slice(i, i + 3); put(a - r, b - r, a + r, b + r, (x, z) => Math.hypot(x - a, z - b) - r); }
    const lanes = trafficRoads({ roads, N, roadW, inside, log, free: (x, z) => samp(sRoad, x, z) > .7 && !near.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8))?.some(f => f(x, z) < 1.2) }); stopLanes(lanes, signals, log); head.traffic = { cars: CARS.map(c => c.SPEC), lanes }; }
}
{ // the world mesh, one 44 m cell after another; indices as differences pack better
  const cells = new Map(); let nv = 0, ni = 0; for (const { world: w } of parts) { for (const c of w.cells) { let l = cells.get(c.key); if (!l) cells.set(c.key, l = []); l.push({ ...c, w, base: nv }); } nv += w.nv; ni += w.i.length; }
  const V = new Uint8Array(nv * 32), I = new Uint32Array(ni), out = []; let at = 0, o = 0; for (const { world: w } of parts) { V.set(w.v, at); at += w.v.length; }
  for (const [key, l] of cells) { const mn = [0, 1, 2].map(j => Math.min(...l.map(c => c.mn[j]))), mx = [0, 1, 2].map(j => Math.max(...l.map(c => c.mx[j]))), o0 = o; for (const c of l) for (let k = 0; k < c.n; k++) I[o++] = c.w.i[c.o + k] + c.base; out.push([o0, o - o0, ...mn.map(q => +q.toFixed(1)), ...mx.map(q => +q.toFixed(1)), ...key.split(',').map(Number)]); }
  for (let k = ni - 1; k > 2; k--) I[k] -= I[k - 3];
  head.world = { v: add(V), nv, i: add(I), ni, d: 1, tiles: out }; }
const rail = new Mesh(); { const D = [.05, .055, .055]; rail.box([-.5, .95, -.04], [1, .07, .08], D, M.METAL); rail.box([-.5, .12, -.03], [1, .05, .06], D, M.METAL); for (let k = 0; k < 6; k++) rail.box([-.46 + k / 6, .12, -.012], [.025, .85, .025], D, M.METAL); }
await prepareMonument(); const kinds = { winPlain: [P.windowMesh('plain'), P.windowMesh('plain', 1)], winPediment: [P.windowMesh('pediment'), P.windowMesh('plain', 1)], winLintel: [P.windowMesh('lintel'), P.windowMesh('plain', 1)], winModern: [P.windowMesh('modern'), P.windowMesh('modern', 1)], shop: [P.shopMesh(), P.shopMesh(1)], door: [P.doorMesh()], lampMast: [P.lampMesh('mast')], lampHeritage: [P.lampMesh('heritage')], bench: [P.benchMesh()], rail: [rail], laima: [laimaClock(), laimaClock(1)], apsara: [teaHouse(), teaHouse(1)], monument: [0, 1, 2].map(monument), carBody: [carBody()], wheel: [wheelMesh()], ...Object.fromEntries(Array.from({ length: 8 }, (_, k) => ['signal' + k, [U.signalMesh(k)]])), sgNoEntry: [U.signMesh([['rs_noentry', true]])], sgNoStop: [U.signMesh([['rs_nostop', true]])], sgOneway: [U.signMesh([['rs_oneway', false], ['rs_nostop', true]])], sgCross: [U.signMesh([['rs_crossing', false]])], planter: [U.planterMesh()] }; for (const c of CARS) { kinds['tr_' + c.SPEC.id] = [c.body()]; kinds['trw_' + c.SPEC.id] = [c.wheel()]; }
for (const k of Object.keys(insts)) if (k.startsWith('sgBus')) kinds[k] = [U.busStopMesh(k.slice(6))];
for (let k = 0; k < 3; k++) kinds['treeLime' + k] = [U.limeMesh(k), U.limeMesh(k, 1)];
for (let k = 0; k < 4; k++) kinds['tree' + k] = [P.treeMesh(k), P.treeMesh(k, 1)];
for (const k of Object.keys(insts)) if (isKit(k)) { kinds[k] = kitModel(k); (head.cfg ||= {})[k] = kitCfg(k); } else if (k.startsWith('sc_')) (head.cfg ||= {})[k] = { max: 240 }; // a carving further away is a pixel or two
{ const n = Object.keys(insts).filter(k => k.startsWith('sc_')).sort(); await prepare(n.map(k => k.slice(3))); for (const k of n) kinds[k] = carving(k.slice(3)); }
// carvings (sc_) store indices as differences, which pack far better
for (const [k, l] of Object.entries(kinds)) { const sc = k.startsWith('sc_'), df = sc || k === 'monument', step = a => a.map((v, i) => v - (i > 2 ? a[i - 3] : 0)); head.meshes[k] = l.map(m => ({ v: add(packV(sc ? { n: m.n, v: m.v.map((v, i) => i % 14 === 6 || i % 14 === 7 ? 0 : v) } : m)), nv: m.n, i: add(df ? new Int32Array(step(m.i)) : new Uint32Array(m.i)), ni: m.i.length, ...(df ? { d: 1 } : {}) })); }
for (const [k, l] of Object.entries(insts)) { const T = 88; /* neighbours together pack better */ l.forEach(q => q.key = Math.floor(q.x / T) * 1000 + Math.floor(q.z / T)); l.sort((a, b) => a.key - b.key); const f = new Float32Array(l.length * 7), c = new Uint8Array(l.length * 4); l.forEach((q, i) => { f.set(isKit(k) ? [q.x, q.y, q.z, q.yaw * 8, ...q.s].map((v, j) => Math.round(v * 256) / 256 / (j === 3 ? 8 : 1)) : [q.x, q.y, q.z, q.yaw, ...q.s], i * 7); /* rounded numbers pack better */ c.set([...q.tint.map(v => Math.round(Math.min(1, v) * 255)), Math.floor(q.seed * 255)], i * 4); }); head.instances[k] = { f: add(f), c: add(c), n: l.length }; }
const fld = new Int8Array(FW * FH * 4), bld = new Uint8Array(FW * FH); for (const { core: [cx, cz, cw, ch], fields: f } of parts.slice(0, -1) /* the last one is the signs */) for (let y = 0, o = 0; y < ch * 2; y++) for (let x = 0, i = ((cz - Z0) * 2 + y) * FW + (cx - X0) * 2; x < cw * 2; x++, i++, o += 5) { for (let k = 0; k < 4; k++) fld[i * 4 + k] = f[o + k]; bld[i] = f[o + 4]; }
head.fields = add(fld);
{ const w = FW / 4, h = FH / 4; let a = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = bld[(y * 4 + 2) * FW + x * 4 + 2]; const box = (src, st, n, m, sm) => { const o = new Float32Array(src.length), r = 5; for (let j = 0; j < m; j++) { let s = 0; const at = i => src[j * sm + Math.min(n - 1, Math.max(0, i)) * st]; for (let i = -r; i <= r; i++) s += at(i); for (let i = 0; i < n; i++) { o[j * sm + i * st] = s / (2 * r + 1); s += at(i + r + 1) - at(i - r); } } return o; }; for (let k = 0; k < 2; k++) a = box(box(a, 1, w, h, w), w, h, w, 1); const o = new Uint8Array(w * h); a.forEach((v, i) => o[i] = v * 255); head.dense = { o: add(o), w, h }; } head.kinds = { segs: Array.from({ length: segs.length / 4 }, (_, i) => segK[i] ?? 0).join(''), circles: Array.from({ length: circles.length / 3 }, (_, i) => cirK[i] ?? 1).join('') }; head.segs = { o: add(new Float32Array(segs)), n: segs.length / 4 }; head.circles = { o: add(new Float32Array(circles)), n: circles.length / 3 }; head.lights = { o: add(new Float32Array(lights.flat())), n: lights.length }; head.terrain = { ...NEAR, data: undefined, o: add(NEAR.data) }; head.kerb = KERB; head.monument = MON;
const hj = Buffer.from(JSON.stringify(head)), pre = Buffer.alloc(8); pre.writeUInt32LE(0x41474952, 0); const padH = (4 - hj.length % 4) % 4; pre.writeUInt32LE(hj.length + padH, 4);
const raw = Buffer.concat([pre, hj, Buffer.alloc(padH, 32), ...bufs]), zipped = await deflateParts(raw, process.env.RELEASE ? 9 : 1); writeFileSync(new URL("../public/" + PL.out, import.meta.url), zipped);
log('packed', (raw.length / 1e6).toFixed(1), 'MB raw,', (zipped.length / 1e6).toFixed(1), 'MB gzip', 'world tris', head.world.ni / 3, Object.entries(insts).map(([k, l]) => k + ':' + l.length).join(' '), Object.entries(kinds).map(([k, l]) => k + '=' + l.map(m => m.i.length / 3).join('/')).join(' '));
// top-down preview for checking
if (process.argv[2]) { const s = 2, w = FW / s, h = FH / s, px = Buffer.alloc(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * s * FW + x * s; const c = bld[i] ? [190, 150, 110] : fld[i * 4 + 2] > 0 ? [60, 110, 180] : fld[i * 4 + 0] > 0 ? [60, 60, 65] : fld[i * 4 + 1] > 0 ? [90, 140, 70] : fld[i * 4 + 3] > 0 ? [150, 130, 140] : [205, 205, 200]; px.set(c, (y * w + x) * 3); } writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), px])); }
}
