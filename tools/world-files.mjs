// Writes the finished city as separate files, so that the game loads only what is around the car:
//   public/world/doors.pack   cars with open doors, loaded once the game runs
//   public/world/monument.pack   the finest version of the Freedom Monument, loaded once the game runs
//   public/world/base.pack    models, colours of the signs, spawn points and the blocks of the list below
//   public/world/l_I_J.json   the list of files, for a block of 16 x 16 tiles: which there are, each with its version
//   public/world/t_I_J.pack   one 256 m tile: geometry, placed models, colliders, lamps, ground, the list of its signs, and the lanes and paths that begin there
//   public/world/f_I_J.pack   simple versions of 4 x 4 tiles for the distance
//   public/world/rim.pack     invented houses around the map
// Every file: magic, length of the JSON, JSON, then plain arrays, all gzipped; the corners of meshes lie as in planes.mjs. Positions are metres from the tile's own corner, so a tile can be put anywhere.
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { gzipSync, gunzipSync } from 'node:zlib'; import { M } from './geom.mjs'; import { isKit } from './kit-models.mjs'; import { LOW, NEAR } from './terrain.mjs'; import { TILE, WX, WZ, X0, Z0, shelve } from './shared.mjs';
import { heightOf, materialOf } from './tall.mjs';
import { LAID, PLAIN, lay, openCity, pieces } from './planes.mjs';
export const DIR = new URL('../public/world/', import.meta.url), CELLS = 6, REGION = 4, /** tiles per side of a block of the list; a multiple of REGION. LIST=4 makes small blocks, to test loading them */ BLOCK = +process.env.LIST || 16;
if (BLOCK % REGION) throw new Error(`LIST must be a multiple of ${REGION}`);
const version = file => createHash('sha1').update(file).digest('hex').slice(0, 8);
/** magic, length of the JSON, JSON, arrays. corners: where in the arrays the corners of meshes are, [first byte, how many]; they are laid out anew, see planes.mjs */
export const packed = (head, bufs, corners = []) => {
  const laid = pieces(corners),
    data = Buffer.concat(bufs); // a copy: what is in the cache stays as it is
  lay(data, laid);
  const j = Buffer.from(JSON.stringify(laid.length ? { ...head, laid } : head)),
    pre = Buffer.alloc(8),
    padH = (4 - j.length % 4) % 4;
  pre.writeUInt32LE(laid.length ? LAID : PLAIN, 0);
  pre.writeUInt32LE(j.length + padH, 4);
  return gzipSync(Buffer.concat([pre, j, Buffer.alloc(padH, 32), data]), { level: process.env.RELEASE ? 6 : 4 }); // level 9 takes almost five times as long as 6, for files 1% smaller
};
export class Pack {
  constructor() { this.bufs = []; this.off = 0; this.corners = []; }
  add(ta) { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), at = this.off; this.bufs.push(b); this.off += b.length; const pad = (4 - this.off % 4) % 4; if (pad) { this.bufs.push(Buffer.alloc(pad)); this.off += pad; } return at; }
  /** the corners of a mesh, 32 bytes each */
  addCorners(ta) { const at = this.add(ta); this.corners.push([at, ta.byteLength / 32]); return at; }
  /** the finished file, zipped */
  bytes(head) { return packed(head, this.bufs, this.corners); }
}
export const readPack = name => openCity(gunzipSync(readFileSync(new URL(name, DIR))));
const steps = I => { for (let k = I.length - 1; k > 2; k--) I[k] -= I[k - 3]; return I; }; // indices as differences pack better
const listName = b => `l_${b.replace(',', '_')}.json`, f1 = v => +v.toFixed(1);
/** The signs of one tile: the designs with their places in the tile's own picture, and for each corner of the sign mesh, which starts at corner v0, the number of its design (65535: none), so that the game can move it to where it paints that design. */
function signList(P, { mesh, w, h, list }, v0) {
  const f = new Float32Array(mesh.v.buffer, mesh.v.byteOffset, mesh.nv * 8), of = new Uint16Array(mesh.nv).fill(65535); for (let k = 0; k < mesh.nv; k++) { if (mesh.v[k * 32 + 27] !== M.SIGNTEX || mesh.v[k * 32 + 28] < 128) continue; const x = f[k * 8 + 4] * 256, y = f[k * 8 + 5] * 256, n = list.findIndex(({ r }) => x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3]); if (n < 0) throw new Error('A sign has no design'); of[k] = n; }
  return { w, h, list, v0, n: mesh.nv, of: P.add(of) };
}
/** Width of the shared picture of signs. Every graphics card with WebGPU takes 8192 in both directions; wide and low leaves room to grow. */
export const SIGNS_W = 8192;
/** by: Map of 'i,j' → its designs. Height of the shared picture, SIGNS_W wide: room for the designs of any 6 x 6 tiles, the most that are loaded at once, and a fifth more because space is taken and given back in pieces. */
export function signRoom(by, NX, NZ) {
  let most = 0; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const l = new Map(); for (let b = 0; b < 6; b++) for (let a = 0; a < 6; a++) for (const { r, ...o } of by.get((i + a) % NX + ',' + (j + b) % NZ) || []) l.set(JSON.stringify(o), { w: r[2], h: r[3] }); most = Math.max(most, shelve([...l.values()], SIGNS_W)); }
  return Math.min(8192, Math.ceil(most * 1.2 / 256) * 256);
}

/** insts: { kind: [things] }, names: every kind there is; the files only carry their numbers */
const numbered = (insts, names) => { const n = new Map(names.map((k, i) => [k, i])); return Object.entries(insts).flatMap(([k, l]) => l.map(q => ({ q, n: n.get(k), kit: isKit(k) }))); };
/** geometry and models of one tile, sorted into cells of S metres */
function cut(P, meshes, list, ox, oz, S) {
  const cells = new Map(), cell = k => { let c = cells.get(k); if (!c) cells.set(k, c = { m: [], i: [] }); return c; }; let nv = 0, ni = 0; for (const w of meshes) { for (const c of w.cells) cell(c.key).m.push({ ...c, w, base: nv }); nv += w.nv; ni += w.i.length; }
  for (const e of list) cell(Math.floor((e.q.x - ox) / S) + ',' + Math.floor((e.q.z - oz) / S)).i.push(e);
  const V = new Uint8Array(nv * 32), I = new Uint32Array(ni), F = new Float32Array(list.length * 7), C = new Uint8Array(list.length * 4), out = []; let at = 0, o = 0, n = 0; for (const w of meshes) { V.set(w.v, at); at += w.v.length; }
  for (const { m, i } of cells.values()) {
    const o0 = o, mn = [0, 1, 2].map(j => Math.min(...m.map(c => c.mn[j]))), mx = [0, 1, 2].map(j => Math.max(...m.map(c => c.mx[j]))), runs = []; for (const c of m) for (let k = 0; k < c.n; k++) I[o++] = c.w.i[c.o + k] + c.base;
    i.sort((a, b) => a.n - b.n); for (const { q, n: kind, kit } of i) { if (runs.at(-3) !== kind) runs.push(kind, n, 0); runs[runs.length - 1]++; const v = [q.x - ox, q.y, q.z - oz, q.yaw, ...q.s]; F.set(kit ? v.map((v, j) => j === 3 ? Math.round(v * 2048) / 2048 : Math.round(v * 256) / 256) : v, n * 7); C.set([...q.tint.map(v => Math.round(Math.min(1, v) * 255)), Math.floor(q.seed * 255)], n * 4); n++; } // rounded numbers pack better
    out.push({ ...(m.length ? { m: [o0, o - o0, ...mn.map(f1), ...mx.map(f1)] } : {}), r: runs });
  }
  return { nv, v: P.addCorners(V), ni, i: P.add(steps(I)), n, f: P.add(F), c: P.add(C), cells: out };
}
/** One tile. meshes, signs, fields: from its own results; insts, segs, circles and what they are made of: what stands in it; lights: also those of the tiles around; built: is there a building in this half-metre cell of the map; streets: its lanes and paths. */
export function packTile({ i, j, meshes, signs, fields, lowRoad, w, h, insts, names, segs, segK, circles, cirK, segL = [], cirL = [], lights, built, streets }) {
  const P = new Pack(), ox = X0 + i * TILE, oz = Z0 + j * TILE, g = cut(P, meshes, numbered(insts, names), ox, oz, TILE / CELLS);
  const G = new Int8Array(TILE * TILE * 16); for (let y = 0, o = 0; y < TILE * 2; y++) for (let x = 0; x < TILE * 2; x++, o += 4) { const s = (Math.min(y, h * 2 - 1) * w * 2 + Math.min(x, w * 2 - 1)) * 5; for (let k = 0; k < 4; k++) G[o + k] = fields[s + k]; } // the last tiles of the map are narrower: their edge is repeated
  const H = new Int16Array(TILE * TILE), hAt = (x, y) => NEAR.data[Math.min(NEAR.h - 1, oz - NEAR.z + y) * NEAR.w + Math.min(NEAR.w - 1, ox - NEAR.x + x)]; for (let y = 0, o = 0; y < TILE; y++) for (let x = 0; x < TILE; x++, o++) H[o] = hAt(x, y) - (x && y ? hAt(x - 1, y) + hAt(x, y - 1) - hAt(x - 1, y - 1) : x ? hAt(x - 1, y) : y ? hAt(x, y - 1) : 0); // one height per metre, as the difference to what the neighbours before suggest
  // under bridges: the height of the ground, NONE where the deck is less than a metre above it, and metres inside a road in 4 m steps
  let under = {}; { const L = new Int16Array(TILE * TILE).fill(LOW.NONE); let any = false; for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) { const k = Math.min(NEAR.h - 1, oz - NEAR.z + y) * NEAR.w + Math.min(NEAR.w - 1, ox - NEAR.x + x), v = LOW.data[k]; if (v !== LOW.NONE && NEAR.data[k] - v > LOW.unit) { L[y * TILE + x] = v; any = true; } }
    if (any) { const R = new Int8Array(TILE * TILE * 4).fill(-127); if (lowRoad) for (let y = 0; y < h * 2; y++) for (let x = 0; x < w * 2; x++) R[y * TILE * 2 + x] = Math.max(-127, Math.min(127, Math.round(lowRoad[y * w * 2 + x] * 127 / 4))); under = { low: P.add(L), lowRoad: P.add(R) }; } }
  const D = density(i, j, built);
  // the up to 8 strongest lamps of each 8 m square, also those standing in the next tile
  const ids = new Map(), L = [], grid = new Uint16Array(32 * 32 * 8), close = lights.filter(([x, , z]) => x > ox - 32 && x < ox + TILE + 32 && z > oz - 32 && z < oz + TILE + 32); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) close.map(l => { const r = l[3] > .7 ? 26 : 15, q = Math.hypot(ox + x * 8 + 4 - l[0], oz + y * 8 + 4 - l[2]); return [q + (r < 20 ? 5 : 0), l, q < r + 5]; }).filter(e => e[2]).sort((a, b) => a[0] - b[0]).slice(0, 8).forEach(([, l], k) => { let id = ids.get(l); if (!id) { ids.set(l, id = ids.size + 1); L.push(l[0] - ox, l[1], l[2] - oz, l[3]); } grid[(y * 32 + x) * 8 + k] = id; });
  const local = (l, n) => new Float32Array(l.map((v, k) => k % n === 2 && n === 3 ? v : v - (k % n % 2 ? oz : ox))), t = { ...g, fields: P.add(G), land: P.add(H), dense: P.add(D), grid: P.add(grid), lights: P.add(new Float32Array(L)), nl: ids.size, segs: P.add(local(segs, 4)), ns: segs.length / 4, segK: segK.map(materialOf).join(''), segH: segK.map(heightOf).join(''), circles: P.add(local(circles, 3)), nc: circles.length / 3, cirK: cirK.map(materialOf).join(''), cirH: cirK.map(heightOf).join(''), ...under, ...(segL.length ? { segL } : {}), ...(cirL.length ? { cirL } : {}), ...(signs ? { signs: signList(P, signs, meshes[0].nv) } : {}), ...streets };
  return { file: P.bytes(t), max: { inst: g.n, cells: g.cells.length, segs: t.ns, circles: t.nc, lights: t.nl } };
}
/** how densely built the surroundings are, in 2 m steps: buildings, smeared twice over 22 m */
function density(i, j, built) {
  const R = 5, E = 2 * R, n = 128 + 2 * E, W = WX / 2, H = WZ / 2, at = (v, lo, size) => Math.min(size - 1, Math.max(0, lo + v)); let a = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a[y * n + x] = built(at(x - E, i * 128, W) * 4 + 2, at(y - E, j * 128, H) * 4 + 2);
  // beyond the edge of the map the last value goes on, also after the first round
  const blur = (src, st, sm, lo, size) => { const o = new Float32Array(n * n); for (let q = 0; q < n; q++) for (let k = 0; k < n; k++) { let s = 0; for (let d = -R; d <= R; d++) { const c = at(k - E + d, lo, size) - lo + E; s += c >= 0 && c < n ? src[q * sm + c * st] : 0; } o[q * sm + k * st] = s / (2 * R + 1); } return o; };
  for (let k = 0; k < 2; k++) a = blur(blur(a, 1, n, i * 128, W), n, 1, j * 128, H); const D = new Uint8Array(TILE * TILE / 4); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) D[y * 128 + x] = a[(at(y, j * 128, H) - j * 128 + E) * n + at(x, i * 128, W) - i * 128 + E] * 255; return D;
}
/** The invented houses around the map, and models that stand just outside it. */
export function packRim({ mesh, insts, names }) { const P = new Pack(), g = cut(P, [mesh], numbered(insts, names), X0, Z0, 1024); return { file: P.bytes(g), max: { rim: g.cells.length, inst: g.n } }; }
/** Simple versions of up to 4 x 4 tiles. l: [{ i, j, far }] */
export function packFar(l) { const P = new Pack(), nv = l.reduce((s, t) => s + t.far.nv, 0), V = new Uint8Array(nv * 32), I = new Uint32Array(l.reduce((s, t) => s + t.far.i.length, 0)), tiles = {}; let v0 = 0, o = 0; for (const { i, j, far } of l) { V.set(far.v, v0 * 32); const o0 = o; for (const q of far.i) I[o++] = q + v0; v0 += far.nv; const c = far.cells; tiles[i + ',' + j] = [o0, o - o0, ...[0, 1, 2].map(a => f1(Math.min(...c.map(q => q.mn[a])))), ...[0, 1, 2].map(a => f1(Math.max(...c.map(q => q.mx[a]))))]; } return P.bytes({ nv, v: P.addCorners(V), ni: I.length, i: P.add(steps(I)), tiles }); }
/** Puts finished files into public/world/, if they are not there already, and the lists of them. The version is a short hash, which the game adds to the address so that an old copy is never used. */
export class World {
  constructor() { mkdirSync(DIR, { recursive: true }); this.sizes = {}; this.files = { tiles: {}, far: {} }; this.keep = new Set(); }
  put(group, name, file) { const v = version(file), to = new URL(name, DIR); this.keep.add(name); this.sizes[group] = (this.sizes[group] || 0) + file.length; if (!existsSync(to) || version(readFileSync(to)) !== v) writeFileSync(to, file); return v; }
  tile(i, j, file) { this.files.tiles[i + ',' + j] = this.put('tiles', `t_${i}_${j}.pack`, file); }
  far(i, j, file) { this.files.far[i + ',' + j] = this.put('far', `f_${i}_${j}.pack`, file); }
  /** Returns how large the blocks of the list are, and their versions. */
  lists() { const lists = {}, blocks = {}; for (const [group, side] of [['tiles', BLOCK], ['far', BLOCK / REGION]]) for (const k of Object.keys(this.files[group]).sort()) { const b = k.split(',').map(v => Math.floor(v / side)).join(); (lists[b] ||= { tiles: {}, far: {} })[group][k] = this.files[group][k]; } // sorted, so that the same city gives the same version
    for (const [b, l] of Object.entries(lists)) blocks[b] = this.put('list', listName(b), Buffer.from(JSON.stringify(l))); return { block: BLOCK, blocks }; }
  /** Takes away what an earlier, larger city has left. */
  tidy() { for (const n of readdirSync(DIR)) if (/^([tf]_\d+_\d+\.pack|l_\d+_\d+\.json)$/.test(n) && !this.keep.has(n)) unlinkSync(new URL(n, DIR)); }
}
/** For checks: the names of all tiles, I,J. */
export const tileNames = () => Object.keys(readPack('base.pack').head.blocks).flatMap(b => Object.keys(JSON.parse(readFileSync(new URL(listName(b), DIR))).tiles));
/** For checks: the whole ground and all colliders again, in the coordinates of the map. */
export function readWorld() {
  const { head } = readPack('base.pack'), [X0, Z0] = head.origin, tiles = new Map(tileNames().map(k => { const p = readPack(`t_${k.replace(',', '_')}.pack`), [i, j] = k.split(',').map(Number); return [k, { ...p, ox: X0 + i * TILE, oz: Z0 + j * TILE }]; })), all = (at, n, w) => [...tiles.values()].flatMap(t => Array.from({ length: t.head[n] }, (_, k) => Array.from({ length: w }, (_, q) => t.data.readFloatLE(t.head[at] + (k * w + q) * 4) + (w === 3 && q === 2 ? 0 : q % 2 ? t.oz : t.ox))));
  const lands = new Map(), landOf = (k, t) => { let H = lands.get(k); if (!H) { lands.set(k, H = new Int16Array(TILE * TILE)); for (let n = 0; n < H.length; n++) H[n] = t.data.readInt16LE(t.head.land + n * 2) + (n % TILE && n >= TILE ? H[n - 1] + H[n - TILE] - H[n - TILE - 1] : n % TILE ? H[n - 1] : n ? H[n - TILE] : 0); } return H; }; // as in src/tile-worker.ts
  const cell = (x, z) => { const i = Math.floor((x - X0) / TILE), j = Math.floor((z - Z0) / TILE), k = i + ',' + j, t = tiles.get(k); return t ? landOf(k, t)[(z - t.oz) * TILE + x - t.ox] / head.unit : NaN; }, land = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j; return (cell(i, j) * (1 - a) + cell(i + 1, j) * a) * (1 - b) + (cell(i, j + 1) * (1 - a) + cell(i + 1, j + 1) * a) * b; };
  return { head, land, segs: all('segs', 'ns', 4), circles: all('circles', 'nc', 3), field: (c, x, z) => { const t = tiles.get(Math.floor((x - X0) / TILE) + ',' + Math.floor((z - Z0) / TILE)); return t ? t.data.readInt8(t.head.fields + (Math.floor((z - t.oz) * 2) * 512 + Math.floor((x - t.ox) * 2)) * 4 + c) * 4 / 127 : -4; } };
}
/** For checks: the list of signs of one tile, and which of its designs the mesh really shows. */
export function signsIn(k) { const { head: h, data } = readPack(`t_${k.replace(',', '_')}.pack`), s = h.signs; return s && { ...s, seen: new Set(Array.from({ length: s.n }, (_, i) => data.readUInt16LE(s.of + i * 2))) }; }
