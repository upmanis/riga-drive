// Takes the real shape of roofs from the city's 3D model and writes data/roofs/NAME.json. usage: node tools/fetch-roofs.mjs elizabetes "Elizabetes iela"
// Source: Rīgas valstspilsētas pašvaldība (Riga City Council), "Rīgas apkaimju LOD2 modeļi", neighbourhood Centrs, scan of 2022, CC BY 4.0,
// https://data.gov.lv/dati/eng/dataset/rigas-apkaimju-lod2-modeli. Coordinates LKS-92 (EPSG:3059), heights LAS-2000.5.
// Downloads 100 MB once, to node_modules/.cache/lod2 or the folder in LOD2. How the shapes are used: tools/roof-planes.mjs.
import earcut from 'earcut';
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { loadBuildings } from './buildings.mjs';
import { area, inPoly } from './geom.mjs';
import { mergeOsm, readOsm } from './osm.mjs';
import { PLACE as PL, scale } from './places.mjs';

const [, , name, street] = process.argv;
if (!/^[a-z0-9-]+$/.test(name ?? '') || !street) {
  console.error('usage: node tools/fetch-roofs.mjs NAME "words in the label of the records"');
  process.exit(1);
}
const WEB = 'https://data.gov.lv/dati/dataset/93d4239b-a9d9-4dd9-8500-6ce15fcf5e4e/resource/f2e94f22-9625-4683-9f1b-db94e1695dba/download/centrs_lod2.zip';
const DIR = process.env.LOD2 || fileURLToPath(new URL('../node_modules/.cache/lod2', import.meta.url));
const ZIP = `${DIR}/centrs_lod2.zip`;
if (!existsSync(ZIP)) {
  mkdirSync(DIR, { recursive: true });
  console.log('downloading 100 MB');
  const r = await fetch(WEB);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  await pipeline(Readable.fromWeb(r.body), createWriteStream(ZIP + '.part'));
  renameSync(ZIP + '.part', ZIP);
}

// ---------- national grid -> metres of the map ----------
const [KX, KZ] = scale(PL);
const A = 6378137;
const F = 1 / 298.257222101;
const E2 = F * (2 - F);
const K0 = 0.9996;
function lks(x, z) { // transverse Mercator, GRS80, centre 24° E
  const p = ((PL.lat - z / KZ) * Math.PI) / 180;
  const l = ((PL.lon + x / KX - 24) * Math.PI) / 180;
  const q = E2 / (1 - E2);
  const N = A / Math.sqrt(1 - E2 * Math.sin(p) ** 2);
  const T = Math.tan(p) ** 2;
  const C = q * Math.cos(p) ** 2;
  const a = l * Math.cos(p);
  const m2 = (3 * E2) / 8 + (3 * E2 ** 2) / 32 + (45 * E2 ** 3) / 1024;
  const m4 = (15 * E2 ** 2) / 256 + (45 * E2 ** 3) / 1024;
  const m0 = 1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256;
  const m6 = (35 * E2 ** 3) / 3072;
  const M = A * (m0 * p - m2 * Math.sin(2 * p) + m4 * Math.sin(4 * p) - m6 * Math.sin(6 * p));
  const n = M + N * Math.tan(p) * (a ** 2 / 2 + ((5 - T + 9 * C + 4 * C ** 2) * a ** 4) / 24);
  return [500000 + K0 * N * (a + ((1 - T + C) * a ** 3) / 6), K0 * n - 6000000];
}
const O = lks(0, 0);
const U = lks(1000, 0).map((v, i) => (v - O[i]) / 1000);
const V = lks(0, 1000).map((v, i) => (v - O[i]) / 1000);
const DET = U[0] * V[1] - V[0] * U[1];
function back(e, n) { // three steps of Newton's method: good to less than a millimetre
  let x = 0;
  let z = 0;
  for (let i = 0; i < 3; i++) {
    const g = lks(x, z);
    x += (V[1] * (e - g[0]) - V[0] * (n - g[1])) / DET;
    z += (-U[1] * (e - g[0]) + U[0] * (n - g[1])) / DET;
  }
  return [x, z];
}

// ---------- which houses ----------
const records = loadBuildings();
const { areas } = readOsm(mergeOsm(JSON.parse(readFileSync(new URL('../data/osm.json', import.meta.url))).elements));
const want = areas.filter(a => a.tags.building && records[a.id]?.label?.includes(street));
const boxOf = r => [0, 1].flatMap(k => [Math.min(...r.map(p => p[k])), Math.max(...r.map(p => p[k]))]);
const [x0, x1, z0, z1] = boxOf(want.flatMap(a => a.rings[0]));
const why = [];
const todo = want.filter(a => {
  const r = records[a.id];
  const no = r.detail ? 'has a detailed model' : r.parts ? 'has parts' : r.eave_m === undefined ? 'has no measured height' : r.roof_m === 0 ? 'flat' : '';
  if (no) why.push(`${r.label}: ${no}`);
  return !no;
});

// ---------- the model: one closed body of triangles per building ----------
/** Cuts a flat face into triangles that turn the same way. */
function split(p) {
  if (p.length < 4) return p.length === 3 ? [p] : [];
  const n = [0, 0, 0]; // Newell's normal
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    for (let k = 0; k < 3; k++) n[k] += (a[(k + 1) % 3] - b[(k + 1) % 3]) * (a[(k + 2) % 3] + b[(k + 2) % 3]);
  });
  const k = [0, 1, 2].sort((a, b) => Math.abs(n[b]) - Math.abs(n[a]))[0];
  const i = earcut(p.flatMap(q => [q[(k + 1) % 3], q[(k + 2) % 3]]));
  const o = [];
  for (let j = 0; j < i.length; j += 3) {
    const t = [p[i[j]], p[i[j + 1]], p[i[j + 2]]];
    const [a, b, c] = t.map(q => [q[(k + 1) % 3], q[(k + 2) % 3]]);
    const turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    o.push(turn * n[k] < 0 ? [t[0], t[2], t[1]] : t);
  }
  return o;
}
const bodies = [];
let body = null;
let far = false;
const unzip = spawn('unzip', ['-p', ZIP], { stdio: ['ignore', 'pipe', 'inherit'] });
for await (const line of createInterface({ input: unzip.stdout })) {
  if (line.startsWith('<gen:GenericCityObject')) {
    body = [];
    far = false;
  } else if (line.startsWith('</gen:GenericCityObject')) {
    if (body.length) bodies.push(body);
  } else if (!far && line === '<gml:interior>') {
    throw new Error('a face with a hole: not foreseen');
  } else if (!far && line.startsWith('<gml:posList>')) {
    const v = line.slice(13, line.indexOf('</')).split(' ').map(Number);
    const p = [];
    for (let i = 0; i < v.length - 3; i += 3) {
      const [x, z] = back(v[i + 1], v[i]);
      p.push([x, v[i + 2], z]);
    }
    if (!body.length && (p[0][0] < x0 - 60 || p[0][0] > x1 + 60 || p[0][2] < z0 - 60 || p[0][2] > z1 + 60)) far = true;
    else body.push(...split(p));
  }
}

// ---------- fitting them to the houses ----------
/** Height of the top of a body over a point, or undefined beside it. */
function heightAt(tris, x, z) {
  let top;
  for (const [a, b, c] of tris) {
    const ar = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
    if (Math.abs(ar) < 1e-6) continue;
    const s = ((x - a[0]) * (c[2] - a[2]) - (z - a[2]) * (c[0] - a[0])) / ar;
    const t = ((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0])) / ar;
    if (s < 0 || t < 0 || s + t > 1) continue;
    const y = a[1] + s * (b[1] - a[1]) + t * (c[1] - a[1]);
    if (top === undefined || y > top) top = y;
  }
  return top;
}
/** Keeps the part of a triangle above height y. */
function above(tri, y) {
  const o = [];
  tri.forEach((p, i) => {
    const q = tri[(i + 1) % 3];
    if (p[1] >= y) o.push(p);
    if (p[1] >= y !== q[1] >= y) {
      const t = (y - p[1]) / (q[1] - p[1]);
      o.push([p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t]);
    }
  });
  return o;
}
const inside = (a, x, z) => inPoly(a.rings[0], x, z) && a.rings.slice(1).every(h => !inPoly(h, x, z));
const boxes = bodies.map(b => boxOf(b.flat().map(p => [p[0], p[2]])));
const out = {};
for (const a of todo) {
  const { label } = records[a.id];
  const [ax, aX, az, aZ] = boxOf(a.rings[0]);
  const pts = [];
  for (let x = ax + 0.5; x < aX; x++) for (let z = az + 0.5; z < aZ; z++) if (inside(a, x, z)) pts.push([x, z]);
  let best = null;
  bodies.forEach((b, i) => {
    const [bx, bX, bz, bZ] = boxes[i];
    if (bx > aX || bX < ax || bz > aZ || bZ < az) return;
    const up = b.filter(t => (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) > 1e-6);
    const n = pts.filter(p => heightAt(up, ...p) !== undefined).length / pts.length;
    if (n > (best?.n ?? 0)) best = { n, b, up };
  });
  if (!best || best.n < 0.75) {
    why.push(`${label}: the model covers ${Math.round((best?.n ?? 0) * 100)} %`);
    continue;
  }
  const size = best.up.reduce((s, [p, q, r]) => s + ((q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2])) / 2, 0);
  const own = a.rings.reduce((s, r, i) => s + (i ? -1 : 1) * Math.abs(area(r)), 0);
  if (size > own * 1.25) {
    why.push(`${label}: its body in the model has ${Math.round(size)} m², the house ${Math.round(own)}`);
    continue;
  }
  // the roof edge: what a quarter of the points just inside the outline stay below; the record puts it at eave_m above the street
  const rim = [];
  a.rings[0].forEach((p, i) => {
    const q = a.rings[0][(i + 1) % a.rings[0].length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let t = 0.25; t < l; t += 0.5) for (const s of [-1, 1]) {
      const x = p[0] + ((q[0] - p[0]) * t) / l + (s * (q[1] - p[1]) * 0.5) / l;
      const z = p[1] + ((q[1] - p[1]) * t) / l - (s * (q[0] - p[0]) * 0.5) / l;
      const y = inside(a, x, z) ? heightAt(best.up, x, z) : undefined;
      if (y !== undefined) rim.push(y);
    }
  });
  rim.sort((p, q) => p - q);
  const edge = rim[rim.length >> 2];
  if (rim[rim.length >> 1] > edge + 3) {
    why.push(`${label}: its edge has two heights, so it needs parts`);
    continue;
  }
  const low = pts.filter(p => (heightAt(best.up, ...p) ?? 1e9) < edge - 1.5).length / pts.length;
  if (low > 0.2) {
    why.push(`${label}: ${Math.round(low * 100)} % of it is lower than its edge, so it needs parts`);
    continue;
  }
  const at = new Map();
  const v = [];
  const t = [];
  const corner = p => {
    const c = [p[0], p[1] - edge, p[2]].map(n => Math.round(n * 50) / 50); // 2 cm
    const k = c.join();
    if (!at.has(k)) at.set(k, v.push(c) - 1);
    return at.get(k);
  };
  for (const tri of best.b) {
    const o = above(tri, edge).map(corner);
    for (let i = 1; i + 1 < o.length; i++) if (o[0] !== o[i] && o[i] !== o[i + 1] && o[i + 1] !== o[0]) t.push([o[0], o[i], o[i + 1]]);
  }
  out[a.id] = { v, t };
  console.log(`${label}: ${t.length} triangles, ${Math.max(...v.map(p => p[1])).toFixed(1)} m above its edge, the record says ${records[a.id].roof_m}`);
}
mkdirSync(new URL('../data/roofs/', import.meta.url), { recursive: true });
const lines = Object.entries(out).map(([id, r]) => `"${id}": ${JSON.stringify(r)}`);
writeFileSync(new URL(`../data/roofs/${name}.json`, import.meta.url), `{\n${lines.join(',\n')}\n}\n`);
console.log(`${lines.length} roofs. Left out:\n  ${why.join('\n  ')}`);
