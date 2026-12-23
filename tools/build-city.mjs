// Compiles the OpenStreetMap extract into public/city.pack: ground fields, chunked meshes, instances, colliders, lights.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { Mesh, M, area, inPoly, inset, rng, hex, mul, norm, packV } from './geom.mjs';
import * as P from './props.mjs';
import { carBody, wheelMesh } from './car.mjs'; import * as U from './furniture.mjs'; import { Face } from './face.mjs'; import { laimaClock } from './laima.mjs'; import { mcdonalds } from './mcdonalds.mjs'; import { APSARA, teaHouse, teaHouseWalls } from './apsara.mjs'; import { monument, prepareMonument } from './monument.mjs'; import { OPERA, opera, lowWall } from './opera.mjs';
import * as BR from './brivibas.mjs'; import { PLACE as PL, AREAS, areaAt, scale, toMap } from './places.mjs'; import { loadFacades } from './described.mjs'; import { carving, prepare } from './carvings.mjs';
import { loadBuildings } from './buildings.mjs';
import { placeSigns } from './signage.mjs';
import { trafficRoads } from './traffic/roads.mjs'; import { CARS } from './traffic/index.mjs'; import { Kit } from './detail.mjs'; import { isKit, kitCfg, kitModel } from './kit-models.mjs';
const HERO = { ...BR.HERO, ...mcdonalds((...a) => put(...a)) }; for (const [k, a] of Object.entries(AREAS)) Object.assign(HERO, loadFacades(k, (...q) => put(...q), toMap(a)));
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
const osm = JSON.parse(readFileSync(new URL('../data/' + PL.osm, import.meta.url))).elements;
const LAT = PL.lat, LON = PL.lon, KX = 111320 * Math.cos(LAT * Math.PI / 180), KZ = 111132;
const X0 = PL.x0, Z0 = PL.z0, WX = PL.w, WZ = PL.h; // world window in metres; x east, z south
const N = new Map(), Wy = new Map(), Rel = [];
for (const e of osm) if (e.type === 'node') { const o = N.get(e.id); N.set(e.id, { id: e.id, tags: e.tags || o?.tags || {}, p: [(e.lon - LON) * KX, -(e.lat - LAT) * KZ] }); }
for (const e of osm) if (e.type === 'way') { const o = Wy.get(e.id); Wy.set(e.id, { id: e.id, tags: e.tags || o?.tags || {}, nodes: e.nodes }); } else if (e.type === 'relation') Rel.push(e);
const pts = w => w.nodes.map(i => N.get(i)?.p).filter(Boolean), closed = w => w.nodes.length > 3 && w.nodes[0] === w.nodes.at(-1), ring = w => pts(w).slice(0, -1);
const inside = (p, m = 0) => p[0] > X0 + m && p[0] < X0 + WX - m && p[1] > Z0 + m && p[1] < Z0 + WZ - m;
function relRings(r) { // stitch multipolygon members into closed rings
  const out = { outer: [], inner: [] };
  for (const role of ['outer', 'inner']) {
    let segs = r.members.filter(m => m.type === 'way' && (m.role || 'outer') === role && Wy.has(m.ref)).map(m => [...Wy.get(m.ref).nodes]);
    while (segs.length) { let c = segs.shift(), go = true; while (c[0] !== c.at(-1) && go) { go = false; for (let k = 0; k < segs.length; k++) { const s = segs[k]; if (s[0] === c.at(-1)) c.push(...s.slice(1)); else if (s.at(-1) === c.at(-1)) c.push(...s.reverse().slice(1)); else continue; segs.splice(k, 1); go = true; break; } }
      if (c[0] === c.at(-1) && c.length > 3) out[role].push(c.slice(0, -1).map(i => N.get(i).p)); }
  }
  return out;
}
const areas = []; // {rings:[outer,...inner], tags}
for (const w of Wy.values()) if (closed(w) && pts(w).length === w.nodes.length) areas.push({ id: w.id, tags: w.tags, rings: [ring(w)] });
for (const r of Rel) { const q = relRings(r); q.outer.forEach(o => areas.push({ id: r.id, tags: r.tags || {}, rings: [o, ...q.inner.filter(h => inPoly(o, h[0][0], h[0][1]))] })); }
const roads = [...Wy.values()].filter(w => w.tags.highway && !closed(w) || (w.tags.highway && !['pedestrian', 'footway'].includes(w.tags.highway) && w.tags.area !== 'yes'));

// ---------- raster fields (0.25 m) ----------
const RES = 4, GW = WX * RES, GH = WZ * RES, mask = () => new Uint8Array(GW * GH);
const gx = x => (x - X0) * RES, gz = z => (z - Z0) * RES;
function fill(a, rings, v = 1) {
  let lo = 1e9, hi = -1e9; for (const p of rings[0]) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
  for (let y = Math.max(0, Math.ceil(gz(lo) - .5)); y <= Math.min(GH - 1, gz(hi)); y++) { const z = Z0 + (y + .5) / RES, xs = [];
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z)) xs.push(gx((r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]));
    xs.sort((p, q) => p - q); for (let k = 0; k + 1 < xs.length; k += 2) a.fill(v, y * GW + Math.max(0, Math.min(GW, Math.round(xs[k]))), y * GW + Math.max(0, Math.min(GW, Math.round(xs[k + 1])))); }
}
function stroke(a, line, w, v = 1, cap = true) {
  for (let i = 0; i + 1 < line.length; i++) { const [p, q] = [line[i], line[i + 1]], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / d * w / 2, nz = (q[0] - p[0]) / d * w / 2;
    fill(a, [[[p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz], [p[0] - nx, p[1] - nz]]], v); }
  const s = cap ? 0 : 1; for (let i = s; i < line.length - s; i++) { const c = line[i]; fill(a, [Array.from({ length: 20 }, (_, k) => [c[0] + Math.cos(k / 20 * 6.2832) * w / 2, c[1] + Math.sin(k / 20 * 6.2832) * w / 2])], v); }
}
const CAR = new Set(['trunk', 'trunk_link', 'primary', 'secondary', 'tertiary', 'residential', 'service', 'unclassified', 'living_street', 'busway']);
const roadW = t => { if (+t.width) return Math.min(24, +t.width); const l = +t.lanes; const h = t.highway; if (h === 'service') return l ? l * 3 : 3.6; if (h === 'living_street') return 5; if (h === 'residential') return l ? Math.max(5.5, l * 3) : 6.5; return (l || 2) * 3.15 + .7; };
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
const MON = PL.monument; for (const [x, z, r] of [[0, 0, 17], [6.1, -7.1, 17]]) fill(mFoot, [Array.from({ length: 40 }, (_, k) => [MON[0] + x + Math.cos(k / 40 * 6.283) * r, MON[1] + z + Math.sin(k / 40 * 6.283) * r])]);
for (let i = 0; i < GW * GH; i++) { if (mWater[i] && (mBridge[i] || mBld[i])) mWater[i] = 0; if (mRoad[i]) { mWater[i] = 0; if (Z0 + i / GW / RES > -460) mSett[i] = 0; /* the boulevards are asphalt */ } if (mBld[i]) mRoad[i] = 0; if (mRoad[i] || mFoot[i] || mBld[i] || mWater[i]) mGrass[i] = 0; }
log('masks');
function edt(src, inv) { // squared distance transform (Felzenszwalb)
  const INF = 1e9, f = new Float32Array(GW * GH), n = Math.max(GW, GH), v = new Int32Array(n), z = new Float32Array(n + 1), g = new Float32Array(n);
  for (let i = 0; i < f.length; i++) f[i] = (src[i] ? 1 : 0) ^ inv ? 0 : INF;
  const pass = (o, st, len) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 0; q < len; q++) g[q] = f[o + q * st];
    for (let q = 1; q < len; q++) { let s; do { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; f[o + q * st] = d * d + g[v[k]]; } };
  for (let y = 0; y < GH; y++) pass(y * GW, 1, GW); for (let x = 0; x < GW; x++) pass(x, GW, GH); return f;
}
const FW = GW / 2, FH = GH / 2; // stored fields: 0.5 m, positive inside
const CACHE = new URL('../node_modules/.cache/riga-fields/', import.meta.url); mkdirSync(CACHE, { recursive: true });
/** Distance fields take most of the build and only change with the map, so each is kept under the hash of its mask. Change the 'v1' when sdf or edt changes. */
function sdf(m) { const f = new URL(createHash('sha1').update(`v1 ${GW} ${GH} ${RES} `).update(m).digest('hex') + '.f32', CACHE); if (existsSync(f)) { const b = readFileSync(f); if (b.length === FW * FH * 4) return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }
  const r = calcSdf(m), tmp = new URL(f.href + '.' + process.pid); writeFileSync(tmp, new Uint8Array(r.buffer)); renameSync(tmp, f); return r; }
function calcSdf(m) { const o = edt(m, 0), i = edt(m, 1), full = new Float32Array(GW * GH); for (let k = 0; k < full.length; k++) full[k] = (Math.sqrt(i[k]) - Math.sqrt(o[k])) / RES;
  const out = new Float32Array(FW * FH); for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { let s = 0, w = 0; for (let j = -1; j <= 2; j++) for (let k = -1; k <= 2; k++) { const X = x * 2 + k, Y = y * 2 + j; if (X < 0 || Y < 0 || X >= GW || Y >= GH) continue; const q = (j === 0 || j === 1 ? 3 : 1) * (k === 0 || k === 1 ? 3 : 1); s += full[Y * GW + X] * q; w += q; } out[y * FW + x] = s / w; } return smooth(smooth(out)); }
function smooth(a) { const o = new Float32Array(a.length), b = new Float32Array(a.length), K = [1, 4, 6, 4, 1]; for (const [src, dst, st] of [[a, b, 1], [b, o, FW]]) for (let i = 0; i < a.length; i++) { let s = 0; for (let k = 0; k < 5; k++) s += src[Math.min(a.length - 1, Math.max(0, i + (k - 2) * st))] * K[k]; dst[i] = s / 16; } return o; } // removes raster stair-steps so kerbs run smoothly
const sRoad = sdf(mRoad), sGrass = sdf(mGrass), sWater = sdf(mWater), sSett = sdf(mSett), sBld = sdf(mBld);
const samp = (f, x, z) => { const u = Math.min(FW - 1.001, Math.max(0, (x - X0) * 2 - .5)), v = Math.min(FH - 1.001, Math.max(0, (z - Z0) * 2 - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * FW + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + FW] * (1 - a) + f[k + FW + 1] * a) * b; };
const maskAt = (m, x, z) => { const i = gx(x) | 0, j = gz(z) | 0; return i >= 0 && j >= 0 && i < GW && j < GH ? m[j * GW + i] : 0; };
const KERB = .12, HILL = PL.hill;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const smoothH = (x, z) => { const w = samp(sWater, x, z), r = samp(sRoad, x, z); const h = Math.exp(-(((x - HILL[0]) ** 2 + (z - HILL[1]) ** 2) / (HILL[2] ** 2))) * HILL[3] * (1 - ss(-3.9, -1, w)) * (1 - ss(-3.9, -1, r)); return h - ss(-2.6, .8, w) * 2.4; }; // must match groundH in src/world.ts
const groundH = (x, z) => smoothH(x, z) + (samp(sRoad, x, z) > 0 ? 0 : KERB);
log('distance fields');

// ---------- output containers ----------
const statics = []; const mesh = new Mesh(); // world geometry, later split into tiles
const insts = {}; const put = (kind, x, y, z, yaw, s = [1, 1, 1], tint = [1, 1, 1], seed = 0) => (insts[kind] ||= []).push({ x, y, z, yaw, s, tint, seed });
const segs = [], circles = [], segK = [], cirK = []; const kind = (l, k) => l === segs ? segK[segs.length / 4 - 1] = k : cirK[circles.length / 3 - 1] = k; // colliders, and what they are made of for the collision sounds: 0 stone, 1 metal, 2 wood, 3 hedge
const addSeg = (a, b) => segs.push(a[0], a[1], b[0], b[1]);

// ---------- ground: marching squares along kerbs, quadtree elsewhere ----------
{
  const G = M.GROUND, C = [1, 1, 1], seen = new Map(), V = (x, z, k) => { const key = Math.round((x - X0) * 512) * 1e7 + Math.round((z - Z0) * 512) * 2 + (k ? 1 : 0); let i = seen.get(key); if (i === undefined) seen.set(key, i = mesh.vert([x, smoothH(x, z) + k, z], hillN(x, z), [x, z], C, G)); return i; };
  function hillN(x, z) { const e = .4, a = smoothH(x + e, z) - smoothH(x - e, z), b = smoothH(x, z + e) - smoothH(x, z - e); return norm([-a / (2 * e), 1, -b / (2 * e)]); }
  const poly = (p, k) => { const s = p.map(q => V(q[0], q[1], k)); for (let i = 1; i + 1 < s.length; i++) mesh.tri(s[0], s[i + 1], s[i]); };
  const rough = (x, z, S) => { const c = [x + S / 2, z + S / 2], R = S * .75 + 1; return samp(sWater, ...c) > -(R + 3) || Math.hypot(c[0] - HILL[0], c[1] - HILL[1]) < HILL[2] * 2.3 + R; };
  const rec = (x, z, S) => {
    const d = samp(sRoad, x + S / 2, z + S / 2), near = Math.abs(d) < S * .75 + .3;
    if (S > 1 && (near || rough(x, z, S))) { const h = S / 2; rec(x, z, h); rec(x + h, z, h); rec(x, z + h, h); rec(x + h, z + h, h); return; }
    const c = [[x, z], [x + S, z], [x + S, z + S], [x, z + S]], f = c.map(p => samp(sRoad, ...p)), s = f.map(v => v > 0);
    if (s.every(v => v === s[0])) { if (maskAt(mBld, x + S / 2, z + S / 2) && samp(sBld, x + S / 2, z + S / 2) > S) return; poly(c, s[0] ? 0 : KERB); return; }
    const A = [], B = [], cut = []; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; (s[i] ? A : B).push(c[i]); if (s[i] !== s[j]) { const t = f[i] / (f[i] - f[j]), p = [c[i][0] + (c[j][0] - c[i][0]) * t, c[i][1] + (c[j][1] - c[i][1]) * t]; A.push(p); B.push(p); cut.push([p, s[i]]); } }
    poly(A, 0); poly(B, KERB);
    if (cut.length === 2) { let [a, b] = [cut[0][0], cut[1][0]]; if (!cut[0][1]) [a, b] = [b, a]; const h = p => smoothH(...p), n = norm([samp(sRoad, x + 1, z) - samp(sRoad, x, z), 0, samp(sRoad, x, z + 1) - samp(sRoad, x, z)]); // face looks towards the road
      const q0 = [a[0], h(a), a[1]], q1 = [b[0], h(b), b[1]], up = p => [p[0], p[1] + KERB, p[2]]; const cr = (q1[2] - q0[2]) * -n[0] + (q1[0] - q0[0]) * n[2]; cr > 0 ? mesh.quad(q0, q1, up(q1), up(q0), [[0, 0], [1, 0], [1, 1], [0, 1]], C, M.KERB, undefined, n) : mesh.quad(q1, q0, up(q0), up(q1), [[0, 0], [1, 0], [1, 1], [0, 1]], C, M.KERB, undefined, n); }
  };
  for (let z = Z0; z < Z0 + WZ; z += 8) for (let x = X0; x < X0 + WX; x += 8) rec(x, z, 8);
  for (const a of areas) if (a.tags.natural === 'water') { // water sheet, clipped by the bank itself
    let [lx, hx, lz, hz] = [1e9, -1e9, 1e9, -1e9]; a.rings[0].forEach(p => { lx = Math.min(lx, p[0]); hx = Math.max(hx, p[0]); lz = Math.min(lz, p[1]); hz = Math.max(hz, p[1]); });
    for (let z = Math.floor(lz / 4) * 4; z < hz; z += 4) for (let x = Math.floor(lx / 4) * 4; x < hx; x += 4) if (inside([x + 2, z + 2]) && samp(sWater, x + 2, z + 2) > -3.6) mesh.quad([x, -1.15, z + 4], [x + 4, -1.15, z + 4], [x + 4, -1.15, z], [x, -1.15, z], [[x, z + 4], [x + 4, z + 4], [x + 4, z], [x, z]], [.05, .07, .06], M.WATER); }
  // flat apron outside the map window so the horizon is never empty
  const E = 7000, ap = (x, z, w, d) => mesh.quad([x, .05, z + d], [x + w, .05, z + d], [x + w, .05, z], [x, .05, z], null, [.12, .12, .12], M.ROOF_FLAT); ap(X0 - E, Z0 - E, WX + 2 * E, E); ap(X0 - E, Z0 + WZ, WX + 2 * E, E); ap(X0 - E, Z0, E, WZ); ap(X0 + WX, Z0, E, WZ);
}
log('ground', mesh.n, 'verts');

// ---------- buildings ----------
const blds = areas.filter(a => a.tags.building && a.tags.building !== 'no' && a.tags.historic !== 'monument' && inside(cen(a.rings[0]), -20));
const partsAll = areas.filter(a => a.tags['building:part'] && a.tags['building:part'] !== 'no');
function cen(r) { let x = 0, z = 0; r.forEach(p => { x += p[0]; z += p[1]; }); return [x / r.length, z / r.length]; }
const clean = r => { let o = r.filter((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .15; }); return area(o) < 0 ? o.reverse() : o; };
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : undefined; };
const DETAIL = loadBuildings(); // one record per building, docs/building-format.md
/** Where signs can go. walls: every street wall at ground level; anchors: each shopfront and door. p and q run right to left as seen from the street, n points to the street. */
const walls = [], anchors = [];
const KIT = new Kit({ mesh, put, addSeg, groundH, walls, anchors, box: [X0, Z0, WX, WZ], isStreet: (x, z, nx, nz) => maskAt(mRoad, x + nx * 9, z + nz * 9) || maskAt(mFoot, x + nx * 4, z + nz * 4) || maskAt(mRoad, x + nx * 5, z + nz * 5) }); // all house building is in detail.mjs
const teaHouseAt = blds.find(b => b.id === APSARA.id), operaAt = blds.find(b => b.id === OPERA), houses = blds.filter(b => b !== teaHouseAt && b !== operaAt); // modelled by hand with their own signs
let operaLights = []; if (operaAt) { const v = mesh.v, n0 = v.length; operaLights = opera(mesh, put, KERB); for (let i = n0 + 11; i < v.length; i += 14) if (v[i] === M.STONE && v[i - 1] > .33) v[i] = M.PLASTER; /* painted mouldings have no stone joints */ for (const q of operaAt.rings.map(q => clean(q))) q.forEach((p, i) => addSeg(p, q[(i + 1) % q.length])); }
if (teaHouseAt) { const c = cen(clean(teaHouseAt.rings[0])), x = c[0] + APSARA.off[0], z = c[1] + APSARA.off[1]; put('apsara', x, groundH(x, z), z, 0); for (const [p, q] of teaHouseWalls()) { addSeg([x + p[0], z + p[1]], [x + q[0], z + q[1]]); kind(segs, 2); } }
KIT.city(houses, partsAll, { DETAIL, HERO, BR, KERB, clean }); log('buildings', KIT.n, 'verts', mesh.n);
KIT.horizon([X0, Z0, WX, WZ], blds); log('horizon', mesh.n, 'walls', walls.length, 'anchors', anchors.length);

// ---------- road markings, rails, wires ----------
const flatY = (x, z, o) => groundH(x, z) + o;
function strip(a, b, w, col, mat, o = .012) { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < .02) return; const px = -dz / L * w / 2, pz = dx / L * w / 2; const n = Math.max(1, Math.ceil(L / 3)); for (let k = 0; k < n; k++) { const A = [a[0] + dx * k / n, a[1] + dz * k / n], B = [a[0] + dx * (k + 1) / n, a[1] + dz * (k + 1) / n], ya = flatY(...A, o), yb = flatY(...B, o); mesh.quad([A[0] + px, ya, A[1] + pz], [B[0] + px, yb, B[1] + pz], [B[0] - px, yb, B[1] - pz], [A[0] - px, ya, A[1] - pz], [[0, 0], [L / n, 0], [L / n, w], [0, w]], col, mat, undefined, [0, 1, 0]); } }
const use = new Map(); for (const w of roads) if (CAR.has(w.tags.highway) && w.tags.highway !== 'service') w.nodes.forEach((n, i) => use.set(n, (use.get(n) || 0) + (i && i < w.nodes.length - 1 ? 2 : 1)));
const junctions = [...use].filter(([, c]) => c > 2).map(([n]) => N.get(n).p), WHITE = [.8, .8, .78];
let zebras = 0; const crossP = [];
for (const w of roads) if (CAR.has(w.tags.highway) && !['service', 'living_street'].includes(w.tags.highway)) { const l = pts(w); w.nodes.forEach((id, i) => { const n = N.get(id); if (!n || n.tags.highway !== 'crossing' || n.done || !inside(n.p, 4)) return; const mk = n.tags['crossing:markings'] || n.tags.crossing; if (mk === 'no' || mk === 'unmarked') return; n.done = 1; const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], v = [-u[1], u[0]]; crossP.push(n.p); zebras++;
  for (let s = -14; s <= 14; s++) { const o = s * 1.0, c = [n.p[0] + v[0] * o, n.p[1] + v[1] * o]; if (Math.abs(o) > roadW(w.tags) / 2 + .2 || samp(sRoad, ...c) < .3) continue; strip([c[0] - u[0] * 1.9, c[1] - u[1] * 1.9], [c[0] + u[0] * 1.9, c[1] + u[1] * 1.9], .5, WHITE, M.MARKING); } }); }
for (const w of roads) { const t = w.tags, lanes = +t.lanes || (t.highway === 'residential' ? 1 : 2); if (!CAR.has(t.highway) || ['service', 'living_street', 'residential'].includes(t.highway) || lanes < 2) continue; const l = pts(w), W = roadW(t) - .7;
  for (let k = 1; k < lanes; k++) { const off = -W / 2 + W * k / lanes, centre = t.oneway !== 'yes' && k === Math.round(lanes / 2); let acc = 0; for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; const st = centre ? 1.5 : 6, dash = centre ? 1.5 : 2; for (let s = -(acc % st); s < L; s += st) { const s0 = Math.max(0, s), s1 = Math.min(L, s + dash); if (s1 - s0 < .1) continue; const m = (s0 + s1) / 2, c = [a[0] + u[0] * m - u[1] * off, a[1] + u[1] * m + u[0] * off]; if (samp(sRoad, ...c) < .8 || junctions.some(j => (j[0] - c[0]) ** 2 + (j[1] - c[1]) ** 2 < 90) || crossP.some(j => (j[0] - c[0]) ** 2 + (j[1] - c[1]) ** 2 < 14)) continue; strip([a[0] + u[0] * s0 - u[1] * off, a[1] + u[1] * s0 + u[0] * off], [a[0] + u[0] * s1 - u[1] * off, a[1] + u[1] * s1 + u[0] * off], .12, WHITE, M.MARKING); } acc += L; } } }
const wire = (a, b) => mesh.tube(a, b, .012, .012, 3, [.03, .03, .03], M.METAL);
for (const w of Wy.values()) if (w.tags.railway === 'tram') { const l = pts(w); for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1]; if (!inside(a) || !inside(b)) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, v = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; for (const s of [-.762, .762]) strip([a[0] + v[0] * s, a[1] + v[1] * s], [b[0] + v[0] * s, b[1] + v[1] * s], .075, [.5, .5, .52], M.RAIL, .014); wire([a[0], 5.7, a[1]], [b[0], 5.7, b[1]]); } }
log('markings', zebras, 'zebra crossings');

// ---------- street furniture and trees ----------
const lights = [...operaLights], lampP = [], R = rng(99), free = (x, z, m = .5) => inside([x, z], 3) && samp(sBld, x, z) < -m && samp(sWater, x, z) < -1 && samp(sRoad, x, z) < -.3;
const roadDir = (x, z) => { const e = 1; return Math.atan2(samp(sRoad, x + e, z) - samp(sRoad, x - e, z), samp(sRoad, x, z + e) - samp(sRoad, x, z - e)); };
function lamp(x, z) { if (!free(x, z, .4) || Math.hypot(x - MON[0], z - MON[1]) < 15 || lampP.some(p => Math.hypot(p[0] - x, p[1] - z) < 14)) return; lampP.push([x, z]); const near = samp(sRoad, x, z) > -4, y = groundH(x, z), yaw = roadDir(x, z); put(near ? 'lampMast' : 'lampHeritage', x, y, z, yaw); circles.push(x, z, near ? .13 : .16); lights.push(near ? [x + Math.sin(yaw) * 1.95, y + 8.4, z + Math.cos(yaw) * 1.95, 1] : [x, y + 3.75, z, .4]); }
for (const n of N.values()) if (n.tags.highway === 'street_lamp') lamp(...n.p);
for (const w of roads) if (CAR.has(w.tags.highway) && w.tags.highway !== 'service') { const l = pts(w), off = roadW(w.tags) / 2 + .8; for (let i = 0, acc = 0, side = 1; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; for (let s = 13 - acc; s < L; s += 26) if (s > 0) { side = -side; lamp(a[0] + (b[0] - a[0]) * s / L - (b[1] - a[1]) / L * off * side, a[1] + (b[1] - a[1]) * s / L + (b[0] - a[0]) / L * off * side); } acc = (acc + L) % 26; } }
for (const w of roads) if (w.tags.highway === 'footway') { const l = pts(w); for (let i = 0; i + 1 < l.length; i += 2) if (samp(sGrass, l[i][0] + 2, l[i][1]) > -4) lamp(l[i][0] + 1.8, l[i][1] + .6); }
const onBlvd = (x, z, w = 21) => { const a = [22, -38], u = [.655, -.755], t = (x - a[0]) * u[0] + (z - a[1]) * u[1], d = (x - a[0]) * u[1] - (z - a[1]) * u[0]; return t > -8 && t < 390 && Math.abs(d + 8) < w; };
let trees = 0; const tree = (x, z) => { if (!free(x, z, 1.6) || Math.hypot(x - MON[0], z - MON[1]) < 15) return; const lime = onBlvd(x, z), s = (lime ? .92 + R() * .16 : .75 + R() * .5) * (areaAt(x, z)?.treeScale || 1); put(lime ? 'treeLime' + ((R() * 3) | 0) : 'tree' + ((R() * 4) | 0), x, groundH(x, z), z, R() * 6.28, [s, s * (lime ? 1 : .9 + R() * .25), s]); circles.push(x, z, .26 * s); kind(circles, 2); trees++; };
for (const n of N.values()) if (n.tags.natural === 'tree') tree(...n.p);
for (const w of Wy.values()) if (w.tags.natural === 'tree_row') { const l = pts(w); for (let i = 0; i + 1 < l.length; i++) { const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]); for (let s = 0; s < L; s += 7) tree(l[i][0] + (l[i + 1][0] - l[i][0]) * s / L, l[i][1] + (l[i + 1][1] - l[i][1]) * s / L); } }
for (const n of N.values()) if (n.tags.amenity === 'bench' && inside(n.p, 3) && samp(sRoad, ...n.p) < -.4 && samp(sBld, ...n.p) < -.3) { const d = num(n.tags.direction); put('bench', n.p[0], groundH(...n.p), n.p[1], d !== undefined ? Math.PI - d * Math.PI / 180 : R() * 6.28); circles.push(n.p[0], n.p[1], .5); kind(circles, 2); }
for (const w of Wy.values()) if (['hedge', 'fence', 'wall', 'city_wall'].includes(w.tags.barrier)) { const l = pts(w); for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1]; if (!inside(a) || !inside(b)) continue; const Lw = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Lw < .2) continue; addSeg(a, b); kind(segs, w.tags.barrier === 'fence' ? 1 : w.tags.barrier === 'hedge' ? 3 : 0); if (samp(sWater, ...a) > -2.4 && samp(sWater, ...b) > -2.4 && Lw > 6) continue; const nsub = Math.ceil(Lw / 2.5); for (let q = 0; q < nsub; q++) wallPiece(w, [a[0] + (b[0] - a[0]) * q / nsub, a[1] + (b[1] - a[1]) * q / nsub], [a[0] + (b[0] - a[0]) * (q + 1) / nsub, a[1] + (b[1] - a[1]) * (q + 1) / nsub]); } }
function wallPiece(w, a, b) { { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const hedge = w.tags.barrier === 'hedge', fence = w.tags.barrier === 'fence'; const th = hedge ? .35 : .12, H = num(w.tags.height) || (lowWall(a) ? .85 : hedge ? 1 : fence ? 1.1 : 2), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], v = [-u[1] * th, u[0] * th];
  const wallQ = (y0, y1, m, c, tt) => { const vv = [-u[1] * tt, u[0] * tt], ya = groundH(...a), yb = groundH(...b); const P4 = (p, s, y, g) => [p[0] + vv[0] * s, g + y, p[1] + vv[1] * s]; mesh.quad(P4(a, 1, y0, ya), P4(b, 1, y0, yb), P4(b, 1, y1, yb), P4(a, 1, y1, ya), [[0, y0], [L, y0], [L, y1], [0, y1]], c, m); mesh.quad(P4(b, -1, y0, yb), P4(a, -1, y0, ya), P4(a, -1, y1, ya), P4(b, -1, y1, yb), [[0, y0], [L, y0], [L, y1], [0, y1]], c, m); mesh.quad(P4(a, 1, y1, ya), P4(b, 1, y1, yb), P4(b, -1, y1, yb), P4(a, -1, y1, ya), [[0, 0], [L, 0], [L, tt], [0, tt]], c, m); };
  if (fence) { wallQ(H - .06, H, M.METAL, [.04, .045, .045], .025); wallQ(.15, .2, M.METAL, [.04, .045, .045], .02); for (let s = 0; s < L; s += .28) { const x = a[0] + u[0] * s, z = a[1] + u[1] * s, y = groundH(x, z); mesh.box([x - .012, y, z - .012], [.024, H, .024], [.04, .045, .045], M.METAL, undefined, 'xXzZ'); } } else wallQ(0, H, hedge ? M.HEDGE : M.STONE, hedge ? [.13, .16, .07] : [.5, .47, .42], th); } }
{ // bridge parapets: follow the water edge wherever a bridge deck meets it
  let n = 0; for (const a of areas) if (a.tags.man_made === 'bridge') { const r = a.rings[0]; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let s = 0; s < L; s += 1) { const x = p[0] + (q[0] - p[0]) * s / L, z = p[1] + (q[1] - p[1]) * s / L, w = samp(sWater, x, z); if (w > -2.5 && samp(sRoad, x, z) < -.4 && !maskAt(mRoad, x, z)) { const yaw = Math.atan2(q[0] - p[0], q[1] - p[1]) + Math.PI / 2; put('rail', x, KERB, z, yaw); circles.push(x, z, .5); n++; } } } } log('bridge railing pieces', n); }
{ // signals, signs, planters and trolleybus wires around Brīvības bulvāris
  const grad = (x, z) => norm([samp(sRoad, x + .7, z) - samp(sRoad, x - .7, z), 0, samp(sRoad, x, z + .7) - samp(sRoad, x, z - .7)]);
  const kerbside = (x, z, side) => { for (let k = 0; k < 60; k++) { const s = samp(sRoad, x, z); if (s < -.45 && s > -1.3) return samp(sBld, x, z) < -.4 ? [x, z] : null; if (s > 1.2 || s === 4) { x += side[0] * .5; z += side[1] * .5; } else { const g = grad(x, z), w = s > -.45 ? -.2 : .2; x += g[0] * w; z += g[2] * w; } } return null; };
  const stand = (kind, p, yaw) => { if (!p || !inside(p, 3)) return; put(kind, p[0], groundH(...p), p[1], yaw); circles.push(p[0], p[1], .12); };
  let ns = 0; for (const w of roads) if (CAR.has(w.tags.highway)) { const l = pts(w); w.nodes.forEach((id, i) => { const n = N.get(id); if (!n || n.tags.highway !== 'traffic_signals' || !inside(n.p, 5)) return; const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = n.tags['traffic_signals:direction'] === 'backward' ? -1 : 1, d = [(b[0] - a[0]) / L * q, (b[1] - a[1]) / L * q], kind = Math.abs(d[0] * .655 - d[1] * .755) > .7 ? 'signalG' : 'signalR', yaw = Math.atan2(-d[0], -d[1]); if (n.sig) return; n.sig = 1; for (const side of [[-d[1], d[0]], ...(w.tags.oneway === 'yes' ? [[d[1], -d[0]]] : [])]) stand(kind, kerbside(n.p[0], n.p[1], side), yaw); ns++; }); }
  for (const c of crossP) if (Math.hypot(c[0] - 90, c[1] + 90) < 190) { let b = null; for (const w of roads) { if (b || !CAR.has(w.tags.highway)) continue; const l = pts(w); for (let i = 0; i + 1 < l.length; i++) if (Math.hypot(l[i][0] - c[0], l[i][1] - c[1]) < .1) { const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) || 1; b = [(l[i + 1][0] - l[i][0]) / L, (l[i + 1][1] - l[i][1]) / L]; break; } } if (b) stand('sgCross', kerbside(c[0] - b[0] * 2.6, c[1] - b[1] * 2.6, [-b[1], b[0]]), Math.atan2(-b[0], -b[1])); }
  { const D = [.655, -.755], up = Math.atan2(D[0], D[1]), dn = up + Math.PI; // up = away from the monument
  stand('sgNoEntry', kerbside(101, -99, [-.755, -.655]), up); stand('sgNoEntry', kerbside(30, -50, [.755, .655]), dn); stand('sgNoStop', kerbside(94, -134, [-.755, -.655]), up); stand('sgOneway', kerbside(124, -113, [.755, .655]), dn); }
  for (const n of N.values()) if (n.tags.highway === 'bus_stop' && inside(n.p, 6)) { const p = kerbside(...n.p, [0, 1]); if (p) { const g = grad(...p); const name = n.tags.name, ok = U.hasBusStop(name); if (!ok) log('no name plate in signs.json for bus stop', name, n.id); stand(ok ? 'sgBus:' + name : 'sgBus', p, Math.atan2(g[2], -g[0])); } }
  for (let k = -2; k <= 2; k++) { const p = [94 + k * 2.4 * .755, -107 + k * 2.4 * .655]; if (samp(sRoad, ...p) < -1) { put('planter', p[0], groundH(...p), p[1], k, [1, 1, 1]); circles.push(p[0], p[1], .68); kind(circles, 0); } }
  const seg = (a, b, y, r = .013) => mesh.tube([a[0], y, a[1]], [b[0], y, b[1]], r, r, 4, [.035, .035, .037], M.METAL); let run = 0;
  for (const w of roads) if (w.tags.name === 'Brīvības bulvāris') { const l = pts(w); for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], v = [-u[1], u[0]]; for (const o of [1.6, 2.2, -1.8, -1.2]) seg([a[0] + v[0] * o, a[1] + v[1] * o], [b[0] + v[0] * o, b[1] + v[1] * o], 5.75);
    for (let s = 25 - run; s < L; s += 25) if (s > 0) { const c = [a[0] + u[0] * s, a[1] + u[1] * s], p = [c[0] + v[0] * 9, c[1] + v[1] * 9], q = [c[0] - v[0] * 9, c[1] - v[1] * 9]; seg(p, q, 6.15, .009); for (const o of [1.6, 2.2, -1.8, -1.2]) mesh.tube([c[0] + v[0] * o, 5.75, c[1] + v[1] * o], [c[0] + v[0] * o, 6.15, c[1] + v[1] * o], .02, .02, 4, [.05, .05, .05], M.METAL); for (const e of [p, q]) if (samp(sBld, ...e) < -.4 && samp(sRoad, ...e) < -.3) { mesh.lathe([e[0], groundH(...e), e[1]], [[.17, 0], [.17, .7], [.115, .8], [.085, 7.6]], 10, [.33, .34, .35], M.METAL); circles.push(e[0], e[1], .17); } } run = (run + L) % 25; } }
  { const f = new Face(mesh, [103.5, -92.5], [108.2, -88.4]); f.sign(f.L / 2 - 1.35, 6.35, f.L / 2 + 1.35, 6.35 + 2.7 * 200 / 480, 0, [0, 1240, 480, 200], .05, .05, [.3, .31, .32]); for (const u of [f.L / 2 - 1.1, f.L / 2 + 1.1]) mesh.tube(f.P(u, 7.4, .02), f.P(u, 8.1, .02), .012, .012, 4, [.05, .05, .05], M.METAL); mesh.tube(f.P(-6, 8.2, .02), f.P(f.L + 6, 8.2, .02), .01, .01, 4, [.04, .04, .04], M.METAL); }
  log('signal nodes', ns);
}
const clock = [...N.values()].find(n => n.tags.name === 'Laimas pulkstenis'); if (clock) { put('laima', clock.p[0], groundH(...clock.p), clock.p[1], .75); circles.push(clock.p[0], clock.p[1], .65); }
{ // the monument looks south-west, towards the Old Town; colliders follow its terrace: round behind, square in front (see tools/monument.mjs)
  const yaw = -.711, C = Math.cos(yaw), Q = Math.sin(yaw), W = (x, z) => [MON[0] + C * x + Q * z, MON[1] - Q * x + C * z]; put('monument', MON[0], KERB, MON[1], yaw); circles.push(...W(0, -9.4), 14.4); kind(circles, 0);
  for (const [a, b] of [[W(-7.5, 2.6), W(-7.5, 10.4)], [W(-7.5, 10.4), W(7.5, 10.4)], [W(7.5, 10.4), W(7.5, 2.6)]]) { addSeg(a, b); kind(segs, 0); } }
log('trees', trees, 'lamps', lampP.length, 'colliders', segs.length / 4, circles.length / 3);

// ---------- spawn: Brīvības bulvāris / Raiņa bulvāris, facing the monument ----------
let spawn = null; for (const w of roads) if (w.tags.name === 'Raiņa bulvāris' || w.tags.name === 'Brīvības bulvāris') { const l = pts(w); for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 8) continue; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = Math.hypot(m[0] - MON[0], m[1] - MON[1]), to = ((MON[0] - m[0]) * (b[0] - a[0]) + (MON[1] - m[1]) * (b[1] - a[1])) / L / d; const sc = Math.abs(d - 130) - to * 60; if (samp(sRoad, ...m) > 2 && (!spawn || sc < spawn.sc)) spawn = { sc, x: m[0], z: m[1], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), street: w.tags.name }; } }
const spawns = {}; for (const [k, A] of Object.entries(AREAS)) { const w = roads.filter(w => w.tags.name === A.street).sort((a, b) => b.nodes.length - a.nodes.length)[0], l = pts(w).filter(p => areaAt(...p) === A), a = l[0], b = l.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = 26 / L; spawns[k] = { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), street: A.street }; }
log('spawn', spawn, spawns);

// ---------- pack ----------
const bufs = []; let off = 0; const add = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), at = off; bufs.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { bufs.push(Buffer.alloc(pad)); off += pad; } return at; };
const head = { origin: [X0, Z0], size: [WX, WZ], field: [FW, FH], spawn, spawns, meshes: {}, instances: {} };
const rails = [...Wy.values()].filter(w => w.tags.railway === 'tram').flatMap(w => { const l = pts(w); return l.slice(1).map((p, i) => [l[i], p]); });
head.signs = placeSigns({ areas, mesh, insts, walls, anchors, blds: houses, roads, N, pts, clean, samp, sRoad, sBld, sWater, maskAt, mBld, groundH, inside, HERO, rails, circles, place: PL, scale, log, addSeg: (a, b) => { addSeg(a, b); kind(segs, 1); }, addCircle: (...c) => { circles.push(...c); kind(circles, 1); } });
{ // tile the world mesh: group triangles by 88 m cell
  const T = 44, tiles = new Map(), v = mesh.v; for (let k = 0; k < mesh.i.length; k += 3) { const a = mesh.i[k] * 14, b = mesh.i[k + 1] * 14, c = mesh.i[k + 2] * 14; const x = (v[a] + v[b] + v[c]) / 3, z = (v[a + 2] + v[b + 2] + v[c + 2]) / 3, key = Math.floor(x / T) + ',' + Math.floor(z / T); let t = tiles.get(key); if (!t) tiles.set(key, t = []); t.push(mesh.i[k], mesh.i[k + 1], mesh.i[k + 2]); }
  const idx = new Uint32Array(mesh.i.length), out = []; let o = 0; for (const [key, t] of tiles) { let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const i of t) for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], v[i * 14 + j]); mx[j] = Math.max(mx[j], v[i * 14 + j]); } idx.set(t, o); out.push([o, t.length, ...mn.map(q => +q.toFixed(1)), ...mx.map(q => +q.toFixed(1)), ...key.split(',').map(Number)]); o += t.length; }
  // positions to a millimetre and indices as differences: much smaller once packed
  const r = mesh.v; for (let k = 0; k < r.length; k += 14) { for (let j = 0; j < 3; j++) r[k + j] = Math.round(r[k + j] * 1024) / 1024; const q = r[k + 11] === M.SIGNTEX ? 4096 : 256; for (const j of [6, 7]) r[k + j] = Math.round(r[k + j] * q) / q; }
  head.world = { v: add(packV(mesh)), nv: mesh.n, i: add(idx.map((q, k) => q - (k > 2 ? idx[k - 3] : 0))), ni: idx.length, d: 1, tiles: out }; }
const rail = new Mesh(); { const D = [.05, .055, .055]; rail.box([-.5, .95, -.04], [1, .07, .08], D, M.METAL); rail.box([-.5, .12, -.03], [1, .05, .06], D, M.METAL); for (let k = 0; k < 6; k++) rail.box([-.46 + k / 6, .12, -.012], [.025, .85, .025], D, M.METAL); }
await prepareMonument(); const kinds = { winPlain: [P.windowMesh('plain'), P.windowMesh('plain', 1)], winPediment: [P.windowMesh('pediment'), P.windowMesh('plain', 1)], winLintel: [P.windowMesh('lintel'), P.windowMesh('plain', 1)], winModern: [P.windowMesh('modern'), P.windowMesh('modern', 1)], shop: [P.shopMesh(), P.shopMesh(1)], door: [P.doorMesh()], lampMast: [P.lampMesh('mast')], lampHeritage: [P.lampMesh('heritage')], bench: [P.benchMesh()], rail: [rail], laima: [laimaClock(), laimaClock(1)], apsara: [teaHouse(), teaHouse(1)], monument: [0, 1, 2].map(monument), carBody: [carBody()], wheel: [wheelMesh()], signalG: [U.signalMesh('g')], signalR: [U.signalMesh('r')], sgNoEntry: [U.signMesh([['rs_noentry', true]])], sgNoStop: [U.signMesh([['rs_nostop', true]])], sgOneway: [U.signMesh([['rs_oneway', false], ['rs_nostop', true]])], sgCross: [U.signMesh([['rs_crossing', false]])], planter: [U.planterMesh()] }; for (const c of CARS) { kinds['tr_' + c.SPEC.id] = [c.body()]; kinds['trw_' + c.SPEC.id] = [c.wheel()]; }
for (const k of Object.keys(insts)) if (k.startsWith('sgBus')) kinds[k] = [U.busStopMesh(k.slice(6))];
for (let k = 0; k < 3; k++) kinds['treeLime' + k] = [U.limeMesh(k), U.limeMesh(k, 1)];
for (let k = 0; k < 4; k++) kinds['tree' + k] = [P.treeMesh(k), P.treeMesh(k, 1)];
for (const k of Object.keys(insts)) if (isKit(k)) { kinds[k] = kitModel(k); (head.cfg ||= {})[k] = kitCfg(k); } else if (k.startsWith('sc_')) (head.cfg ||= {})[k] = { max: 240 }; // a carving further away is a pixel or two
{ const n = Object.keys(insts).filter(k => k.startsWith('sc_')).sort(); await prepare(n.map(k => k.slice(3))); for (const k of n) kinds[k] = carving(k.slice(3)); }
// carvings (sc_) store indices as differences, which pack far better
for (const [k, l] of Object.entries(kinds)) { const sc = k.startsWith('sc_'), df = sc || k === 'monument', step = a => a.map((v, i) => v - (i > 2 ? a[i - 3] : 0)); head.meshes[k] = l.map(m => ({ v: add(packV(sc ? { n: m.n, v: m.v.map((v, i) => i % 14 === 6 || i % 14 === 7 ? 0 : v) } : m)), nv: m.n, i: add(df ? new Int32Array(step(m.i)) : new Uint32Array(m.i)), ni: m.i.length, ...(df ? { d: 1 } : {}) })); }
for (const [k, l] of Object.entries(insts)) { const T = 88; /* neighbours together pack better */ l.forEach(q => q.key = Math.floor(q.x / T) * 1000 + Math.floor(q.z / T)); l.sort((a, b) => a.key - b.key); const f = new Float32Array(l.length * 7), c = new Uint8Array(l.length * 4); l.forEach((q, i) => { f.set(isKit(k) ? [q.x, q.y, q.z, q.yaw * 8, ...q.s].map((v, j) => Math.round(v * 256) / 256 / (j === 3 ? 8 : 1)) : [q.x, q.y, q.z, q.yaw, ...q.s], i * 7); /* rounded numbers pack better */ c.set([...q.tint.map(v => Math.round(Math.min(1, v) * 255)), Math.floor(q.seed * 255)], i * 4); }); head.instances[k] = { f: add(f), c: add(c), n: l.length }; }
const fld = new Int8Array(FW * FH * 4), q8 = v => Math.max(-127, Math.min(127, Math.round(v * 127 / 4))); for (let i = 0; i < FW * FH; i++) { fld[i * 4] = q8(sRoad[i]); fld[i * 4 + 1] = q8(sGrass[i]); fld[i * 4 + 2] = q8(sWater[i]); fld[i * 4 + 3] = q8(sSett[i]); }
head.fields = add(fld);
{ const w = FW / 4, h = FH / 4; let a = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = sBld[(y * 4 + 2) * FW + x * 4 + 2] > 0 ? 1 : 0; const box = (src, st, n, m, sm) => { const o = new Float32Array(src.length), r = 5; for (let j = 0; j < m; j++) { let s = 0; const at = i => src[j * sm + Math.min(n - 1, Math.max(0, i)) * st]; for (let i = -r; i <= r; i++) s += at(i); for (let i = 0; i < n; i++) { o[j * sm + i * st] = s / (2 * r + 1); s += at(i + r + 1) - at(i - r); } } return o; }; for (let k = 0; k < 2; k++) a = box(box(a, 1, w, h, w), w, h, w, 1); const o = new Uint8Array(w * h); a.forEach((v, i) => o[i] = v * 255); head.dense = { o: add(o), w, h }; } head.kinds = { segs: Array.from({ length: segs.length / 4 }, (_, i) => segK[i] ?? 0).join(''), circles: Array.from({ length: circles.length / 3 }, (_, i) => cirK[i] ?? 1).join('') }; head.segs = { o: add(new Float32Array(segs)), n: segs.length / 4 }; head.circles = { o: add(new Float32Array(circles)), n: circles.length / 3 }; head.lights = { o: add(new Float32Array(lights.flat())), n: lights.length }; head.hill = HILL; head.kerb = KERB; head.monument = MON;
{ // lanes for the other cars: 1.2 m clear of every wall and post
  const near = new Map(), put = (x0, z0, x1, z1, f) => { for (let a = Math.floor((Math.min(x0, x1) - 1.5) / 8); a <= (Math.max(x0, x1) + 1.5) / 8; a++) for (let b = Math.floor((Math.min(z0, z1) - 1.5) / 8); b <= (Math.max(z0, z1) + 1.5) / 8; b++) { const k = a * 4096 + b; (near.get(k) ?? near.set(k, []).get(k)).push(f); } };
  for (let i = 0; i < segs.length; i += 4) { const [a, b, c, d] = segs.slice(i, i + 4), dx = c - a, dz = d - b, l = dx * dx + dz * dz || 1; put(a, b, c, d, (x, z) => { const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / l)); return Math.hypot(x - a - dx * t, z - b - dz * t); }); } for (let i = 0; i < circles.length; i += 3) { const [a, b, r] = circles.slice(i, i + 3); put(a - r, b - r, a + r, b + r, (x, z) => Math.hypot(x - a, z - b) - r); }
  head.traffic = { cars: CARS.map(c => c.SPEC), lanes: trafficRoads({ roads, N, roadW, inside, log, free: (x, z) => samp(sRoad, x, z) > .7 && !near.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8))?.some(f => f(x, z) < 1.2) }) }; }
const hj = Buffer.from(JSON.stringify(head)), pre = Buffer.alloc(8); pre.writeUInt32LE(0x41474952, 0); const padH = (4 - hj.length % 4) % 4; pre.writeUInt32LE(hj.length + padH, 4);
const raw = Buffer.concat([pre, hj, Buffer.alloc(padH, 32), ...bufs]), zipped = gzipSync(raw, { level: process.env.RELEASE ? 9 : 1 }); writeFileSync(new URL("../public/" + PL.out, import.meta.url), zipped);
log('packed', (raw.length / 1e6).toFixed(1), 'MB raw,', (zipped.length / 1e6).toFixed(1), 'MB gzip', 'world tris', mesh.i.length / 3, Object.entries(insts).map(([k, l]) => k + ':' + l.length).join(' '), Object.entries(kinds).map(([k, l]) => k + '=' + l.map(m => m.i.length / 3).join('/')).join(' '));
// top-down preview for checking
if (process.argv[2]) { const s = 2, w = FW / s, h = FH / s, px = Buffer.alloc(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * s * FW + x * s; const c = sBld[i] > 0 ? [190, 150, 110] : sWater[i] > 0 ? [60, 110, 180] : sRoad[i] > 0 ? [60, 60, 65] : sGrass[i] > 0 ? [90, 140, 70] : sSett[i] > 0 ? [150, 130, 140] : [205, 205, 200]; px.set(c, (y * w + x) * 3); } writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), px])); }
