// Writes the finished city as separate files, so that the game loads only what is around the car:
//   public/world/base.pack    models, colours of the signs, spawn points and the blocks of the list below
//   public/world/l_I_J.json   the list of files, for a block of 16 x 16 tiles: which there are, each with its version
//   public/world/t_I_J.pack   one 256 m tile: geometry, placed models, colliders, lamps, ground, the list of its signs, and the lanes and paths that begin there
//   public/world/f_I_J.pack   simple versions of 4 x 4 tiles for the distance
//   public/world/rim.pack     invented houses around the map
// Every file: magic, length of the JSON, JSON, then plain arrays, all gzipped. Positions are metres from the tile's own corner, so a tile can be put anywhere.
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { promisify } from 'node:util'; import { gzip, gunzipSync } from 'node:zlib'; import { M } from './geom.mjs';
export const DIR = new URL('../public/world/', import.meta.url), TILE = 256, CELLS = 6, REGION = 4, /** tiles per side of a block of the list; a multiple of REGION. LIST=4 makes small blocks, to test loading them */ BLOCK = +process.env.LIST || 16;
if (BLOCK % REGION) throw new Error(`LIST must be a multiple of ${REGION}`);
const zip = promisify(gzip), level = process.env.RELEASE ? 9 : 4;
export class Pack {
  constructor() { this.bufs = []; this.off = 0; }
  add(ta) { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), at = this.off; this.bufs.push(b); this.off += b.length; const pad = (4 - this.off % 4) % 4; if (pad) { this.bufs.push(Buffer.alloc(pad)); this.off += pad; } return at; }
  /** returns the size and a short hash, which the game adds to the address so that an old copy is never used */
  async write(name, head) { const j = Buffer.from(JSON.stringify(head)), pre = Buffer.alloc(8), padH = (4 - j.length % 4) % 4; pre.writeUInt32LE(0x41474952, 0); pre.writeUInt32LE(j.length + padH, 4); const z = await zip(Buffer.concat([pre, j, Buffer.alloc(padH, 32), ...this.bufs]), { level }); writeFileSync(new URL(name, DIR), z); return { size: z.length, v: createHash('sha1').update(z).digest('hex').slice(0, 8) }; }
}
export const readPack = name => { const raw = gunzipSync(readFileSync(new URL(name, DIR))), n = raw.readUInt32LE(4); return { head: JSON.parse(raw.subarray(8, 8 + n)), data: raw.subarray(8 + n) }; };
const steps = I => { for (let k = I.length - 1; k > 2; k--) I[k] -= I[k - 3]; return I; }; // indices as differences pack better
const listName = b => `l_${b.replace(',', '_')}.json`, f1 = v => +v.toFixed(1);
/** Shelf packing into a picture W wide, returns its height; every tile keeps a border of its own colour so that small mipmaps do not mix neighbours. */
export function shelve(tiles, W = 1024, pad = 4) { let x = 0, y = 0, h = 0; for (const t of [...tiles].sort((a, b) => b.h - a.h || b.w - a.w)) { if (x + t.w + 2 * pad > W) { x = 0; y += h; h = 0; } t.x = x + pad; t.y = y + pad; x += t.w + 2 * pad; h = Math.max(h, t.h + 2 * pad); } return y + h; }
/** The signs of one tile: the designs with their places in the tile's own picture, and for each corner of the sign mesh, which starts at corner v0, the number of its design (65535: none), so that the game can move it to where it paints that design. */
function signList(P, { mesh, w, h, list }, v0) {
  const f = new Float32Array(mesh.v.buffer, mesh.v.byteOffset, mesh.nv * 8), of = new Uint16Array(mesh.nv).fill(65535); for (let k = 0; k < mesh.nv; k++) { if (mesh.v[k * 32 + 27] !== M.SIGNTEX || mesh.v[k * 32 + 28] < 128) continue; const x = f[k * 8 + 4] * 256, y = f[k * 8 + 5] * 256, n = list.findIndex(({ r }) => x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3]); if (n < 0) throw new Error('A sign has no design'); of[k] = n; }
  return { w, h, list, v0, n: mesh.nv, of: P.add(of) };
}
/** Height of the shared picture, 4096 wide: room for the designs of any 6 x 6 tiles, the most that are loaded at once, and a fifth more because space is taken and given back in pieces. */
function signRoom(tiles, NX, NZ) {
  const by = new Map(tiles.filter(t => t.signs).map(t => [t.i + ',' + t.j, t.signs.list])); let most = 0; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const l = new Map(); for (let b = 0; b < 6; b++) for (let a = 0; a < 6; a++) for (const { r, ...o } of by.get((i + a) % NX + ',' + (j + b) % NZ) || []) l.set(JSON.stringify(o), { w: r[2], h: r[3] }); most = Math.max(most, shelve([...l.values()], 4096)); }
  return Math.min(8192, Math.ceil(most * 1.2 / 256) * 256);
}

/** g: everything joinCity has put together. meshes: finished pieces of geometry of one tile, from packWorld. */
export async function writeWorld({ head, base, tiles, rim, insts, names, isKit, segs, circles, segK, cirK, lights, streets, dense, land, FW, FH }) {
  mkdirSync(DIR, { recursive: true }); const [X0, Z0] = head.origin, NX = Math.ceil(head.size[0] / TILE), NZ = Math.ceil(head.size[1] / TILE), S = TILE / CELLS, max = { inst: 0, cells: 0, segs: 0, circles: 0, lights: 0, rim: 0 };
  const bucket = () => ({ insts: [], segs: [], circles: [], segK: [], cirK: [] }), B = new Map(), of = (x, z) => { const i = Math.floor((x - X0) / TILE), j = Math.floor((z - Z0) / TILE), k = i < 0 || j < 0 || i >= NX || j >= NZ ? 'rim' : i + ',' + j; let b = B.get(k); if (!b) B.set(k, b = bucket()); return b; };
  names.forEach((k, n) => { for (const q of insts[k] || []) of(q.x, q.z).insts.push({ q, n, kit: isKit(k) }); });
  for (let i = 0; i < segs.length / 4; i++) { const [a, b, c, d] = segs.slice(i * 4, i * 4 + 4), t = of(Math.min(X0 + head.size[0] - 1, Math.max(X0, (a + c) / 2)), Math.min(Z0 + head.size[1] - 1, Math.max(Z0, (b + d) / 2))); t.segs.push(a, b, c, d); t.segK.push(segK[i] ?? 0); }
  for (let i = 0; i < circles.length / 3; i++) { const [x, z, r] = circles.slice(i * 3, i * 3 + 3), t = of(Math.min(X0 + head.size[0] - 1, Math.max(X0, x)), Math.min(Z0 + head.size[1] - 1, Math.max(Z0, z))); t.circles.push(x, z, r); t.cirK.push(cirK[i] ?? 1); }
  /** geometry and models of one tile, sorted into cells of S metres */
  const cut = (P, meshes, list, ox, oz, S) => {
    const cells = new Map(), cell = k => { let c = cells.get(k); if (!c) cells.set(k, c = { m: [], i: [] }); return c; }; let nv = 0, ni = 0; for (const w of meshes) { for (const c of w.cells) cell(c.key).m.push({ ...c, w, base: nv }); nv += w.nv; ni += w.i.length; }
    for (const e of list) cell(Math.floor((e.q.x - ox) / S) + ',' + Math.floor((e.q.z - oz) / S)).i.push(e);
    const V = new Uint8Array(nv * 32), I = new Uint32Array(ni), F = new Float32Array(list.length * 7), C = new Uint8Array(list.length * 4), out = []; let at = 0, o = 0, n = 0; for (const w of meshes) { V.set(w.v, at); at += w.v.length; }
    for (const { m, i } of cells.values()) {
      const o0 = o, mn = [0, 1, 2].map(j => Math.min(...m.map(c => c.mn[j]))), mx = [0, 1, 2].map(j => Math.max(...m.map(c => c.mx[j]))), runs = []; for (const c of m) for (let k = 0; k < c.n; k++) I[o++] = c.w.i[c.o + k] + c.base;
      i.sort((a, b) => a.n - b.n); for (const { q, n: kind, kit } of i) { if (runs.at(-3) !== kind) runs.push(kind, n, 0); runs[runs.length - 1]++; const v = [q.x - ox, q.y, q.z - oz, q.yaw, ...q.s]; F.set(kit ? v.map((v, j) => j === 3 ? Math.round(v * 2048) / 2048 : Math.round(v * 256) / 256) : v, n * 7); C.set([...q.tint.map(v => Math.round(Math.min(1, v) * 255)), Math.floor(q.seed * 255)], n * 4); n++; } // rounded numbers pack better
      out.push({ ...(m.length ? { m: [o0, o - o0, ...mn.map(f1), ...mx.map(f1)] } : {}), r: runs });
    }
    return { nv, v: P.add(V), ni, i: P.add(steps(I)), n, f: P.add(F), c: P.add(C), cells: out };
  };
  const jobs = [], sizes = {}, files = { tiles: {}, far: {} }, put = (group, key, name, P, h) => jobs.push(P.write(name, h).then(r => { sizes[group] = (sizes[group] || 0) + r.size; if (key === null) head[group] = r.v; else files[group][key] = r.v; }));
  { const P = new Pack(), g = cut(P, rim, B.get('rim')?.insts || [], X0, Z0, 1024); max.rim = g.cells.length; max.inst = g.n; put('rim', null, 'rim.pack', P, g); }
  const R = new Map();
  if (head.signs) head.signs.h = signRoom(tiles, NX, NZ);
  for (const { i, j, meshes, signs, far, fields, w, h } of tiles) {
    const P = new Pack(), ox = X0 + i * TILE, oz = Z0 + j * TILE, b = B.get(i + ',' + j) || bucket(), g = cut(P, meshes, b.insts, ox, oz, S);
    const G = new Int8Array(TILE * TILE * 16), D = new Uint8Array(TILE * TILE / 4); for (let y = 0, o = 0; y < TILE * 2; y++) for (let x = 0; x < TILE * 2; x++, o += 4) { const s = (Math.min(y, h * 2 - 1) * w * 2 + Math.min(x, w * 2 - 1)) * 5; for (let k = 0; k < 4; k++) G[o + k] = fields[s + k]; } // the last tiles of the map are narrower: their edge is repeated
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) D[y * 128 + x] = dense[Math.min(FH / 4 - 1, j * 128 + y) * (FW / 4) + Math.min(FW / 4 - 1, i * 128 + x)];
    const H = new Int16Array(TILE * TILE), hAt = (x, y) => land.data[Math.min(land.h - 1, oz - land.z + y) * land.w + Math.min(land.w - 1, ox - land.x + x)]; for (let y = 0, o = 0; y < TILE; y++) for (let x = 0; x < TILE; x++, o++) H[o] = hAt(x, y) - (x && y ? hAt(x - 1, y) + hAt(x, y - 1) - hAt(x - 1, y - 1) : x ? hAt(x - 1, y) : y ? hAt(x, y - 1) : 0); // one height per metre, as the difference to what the neighbours before suggest
    // the up to 8 strongest lamps of each 8 m square, also those standing in the next tile
    const ids = new Map(), L = [], grid = new Uint16Array(32 * 32 * 8), close = lights.filter(([x, , z]) => x > ox - 32 && x < ox + TILE + 32 && z > oz - 32 && z < oz + TILE + 32); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) close.map(l => { const r = l[3] > .7 ? 26 : 15, q = Math.hypot(ox + x * 8 + 4 - l[0], oz + y * 8 + 4 - l[2]); return [q + (r < 20 ? 5 : 0), l, q < r + 5]; }).filter(e => e[2]).sort((a, b) => a[0] - b[0]).slice(0, 8).forEach(([, l], k) => { let id = ids.get(l); if (!id) { ids.set(l, id = ids.size + 1); L.push(l[0] - ox, l[1], l[2] - oz, l[3]); } grid[(y * 32 + x) * 8 + k] = id; });
    const local = (l, n) => new Float32Array(l.map((v, k) => k % n === 2 && n === 3 ? v : v - (k % n % 2 ? oz : ox))), t = { ...g, fields: P.add(G), land: P.add(H), dense: P.add(D), grid: P.add(grid), lights: P.add(new Float32Array(L)), nl: ids.size, segs: P.add(local(b.segs, 4)), ns: b.segs.length / 4, segK: b.segK.join(''), circles: P.add(local(b.circles, 3)), nc: b.circles.length / 3, cirK: b.cirK.join(''), ...(signs ? { signs: signList(P, signs, meshes[0].nv) } : {}), ...streets.get(i + ',' + j) };
    for (const [k, v] of [['inst', g.n], ['cells', g.cells.length], ['segs', t.ns], ['circles', t.nc], ['lights', t.nl]]) max[k] = Math.max(max[k], v); put('tiles', i + ',' + j, `t_${i}_${j}.pack`, P, t);
    const k = Math.floor(i / REGION) + ',' + Math.floor(j / REGION); let r = R.get(k); if (!r) R.set(k, r = []); r.push({ i, j, far });
  }
  for (const [k, l] of R) { const P = new Pack(), nv = l.reduce((s, t) => s + t.far.nv, 0), V = new Uint8Array(nv * 32), I = new Uint32Array(l.reduce((s, t) => s + t.far.i.length, 0)), tiles = {}; let v0 = 0, o = 0; for (const { i, j, far } of l) { V.set(far.v, v0 * 32); const o0 = o; for (const q of far.i) I[o++] = q + v0; v0 += far.nv; const c = far.cells; tiles[i + ',' + j] = [o0, o - o0, ...[0, 1, 2].map(a => f1(Math.min(...c.map(q => q.mn[a])))), ...[0, 1, 2].map(a => f1(Math.max(...c.map(q => q.mx[a]))))]; } put('far', k, `f_${k.replace(',', '_')}.pack`, P, { nv, v: P.add(V), ni: I.length, i: P.add(steps(I)), tiles }); }
  await Promise.all(jobs); head.max = max; head.block = BLOCK; head.blocks = {};
  const lists = {}; for (const [group, side] of [['tiles', BLOCK], ['far', BLOCK / REGION]]) for (const k of Object.keys(files[group]).sort()) { const b = k.split(',').map(v => Math.floor(v / side)).join(); (lists[b] ||= { tiles: {}, far: {} })[group][k] = files[group][k]; } // sorted, so that the same city gives the same version
  for (const [b, l] of Object.entries(lists)) { const s = JSON.stringify(l); writeFileSync(new URL(listName(b), DIR), s); head.blocks[b] = createHash('sha1').update(s).digest('hex').slice(0, 8); sizes.list = (sizes.list || 0) + s.length; }
  const b = await base.write('base.pack', head); sizes.base = b.size;
  const keep = new Set(['base.pack', 'rim.pack', ...Object.keys(head.blocks).map(listName), ...Object.keys(files.tiles).map(k => `t_${k.replace(',', '_')}.pack`), ...Object.keys(files.far).map(k => `f_${k.replace(',', '_')}.pack`)]); for (const n of readdirSync(DIR)) if (/^([tf]_\d+_\d+\.pack|l_\d+_\d+\.json)$/.test(n) && !keep.has(n)) unlinkSync(new URL(n, DIR));
  return { max, sizes };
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
