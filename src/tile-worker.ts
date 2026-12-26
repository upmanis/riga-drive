// Fetches and unpacks tiles away from the main thread, so that driving never waits for them. Also paints the signs of each tile. Answers with arrays that only have to be copied to the graphics card.
import { paintCitySigns, type Design, type Look } from './citysigns';
import { LAID, PLAIN, restore } from './planes';
import { sortByMaterial, type Group } from './render/sorted';
export interface Cell { a: number[]; b: number[]; runs: number[][]; mesh?: number[]; /** its mesh by material */ groups?: Group[] }
/** the lanes and paths that begin in a tile, see tools/streets.mjs */
export interface StreetFile { lanes?: { v: number; u?: number; p: number[]; stop?: [number, number]; next: { to: [number, number, number]; turn: number; p: number[] }[] }[]; walk?: { p: number[]; e: number[] } }
export interface TileFile extends StreetFile { nv: number; v: number; ni: number; i: number; n: number; f: number; c: number; cells: { m?: number[]; r: number[] }[]; fields: number; /** heights above sea level */ land: number; dense: number; grid: number; lights: number; nl: number; segs: number; ns: number; segK: string; /** how high walls and posts are, see tools/tall.mjs */ segH?: string; cirH?: string; circles: number; nc: number; cirK: string; tiles?: Record<string, number[]>; /** under bridges, see tools/bridges.mjs: height of the ground, metres inside a road; walls and posts of one level only: [number, 1 on the deck or 2 under it, height of the deck] */ low?: number; lowRoad?: number; segL?: [number, number, number][]; cirL?: [number, number, number][]; /** the designs on its signs, and from corner v0 on the number of the design at each of n corners (65535: none) */ signs?: { w: number; h: number; list: Design[]; v0: number; n: number; of: number } }
export interface Unpacked { head: TileFile; buf: ArrayBuffer; base: number; placed: Float32Array; spots: Float32Array; cells: Cell[]; water: number[][]; /** its painted signs */ art?: ImageBitmap }
/** some hosts gunzip for us, some do not. breathe: see restore in planes.ts */
export async function openPack(buf: ArrayBuffer, breathe = false): Promise<{ head: unknown; buf: ArrayBuffer; base: number }> {
  if (new Uint8Array(buf, 0, 2).join() === '31,139') buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const d = new DataView(buf),
    magic = d.getUint32(0, true),
    n = d.getUint32(4, true),
    base = 8 + n;
  if (magic !== PLAIN && magic !== LAID) throw new Error('City file is not valid');
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)));
  if (head.laid) await restore(new Uint8Array(buf, base), head.laid, breathe);
  return { head, buf, base };
}
/** per kind of model: half width, lowest, highest, half depth, and whether it lies flat on a wall */
let reach: number[][] = [], look: Look | undefined;
const same = (n: number) => { const o = []; for (let k = 0; k < n; k++) o.push(k); return o; };
/** A parked car on sloping ground has a height of 0, and its rise per metre forwards and to its left instead of the other two sizes, see tools/street-objects.mjs. */
function leaning(f: Float32Array, s: number) {
  const p = f[s + 4], r = f[s + 6], C = Math.cos(f[s + 3]), D = Math.sin(f[s + 3]);
  f[s + 4] = f[s + 5] = f[s + 6] = 1;
  return (F: Float32Array, o: number) => {
    F[o + 1] = -C * r - D * p;
    F[o + 4] = r;
    F[o + 6] = p;
    F[o + 9] = D * r - C * p;
  };
}
async function unpack(url: string, ox: number, oz: number): Promise<Unpacked> {
  const r = await fetch(url); if (!r.ok) throw new Error(`Could not load the city (${r.status})`); const p = await openPack(await r.arrayBuffer()), head = p.head as TileFile, { buf, base } = p;
  const I = new Uint32Array(buf, base + head.i, head.ni); for (let k = 3; k < I.length; k++) I[k] += I[k - 3]; // indices are stored as differences
  const n = head.n ?? 0, F = new Float32Array(n * 16), U = new Uint8Array(F.buffer), P = new Float32Array(n * 6), cells: Cell[] = [], water: number[][] = [];
  if (head.cells) { const f = new Float32Array(buf, base + head.f, n * 7), c = new Uint8Array(buf, base + head.c, n * 4);
    for (const q of head.cells) { const cell: Cell = { a: [1e9, 1e9, 1e9], b: [-1e9, -1e9, -1e9], runs: [], mesh: q.m && q.m.map((v, k) => k === 2 || k === 5 ? v + ox : k === 4 || k === 7 ? v + oz : v) }; cells.push(cell);
      for (let e = 0; e < q.r.length; e += 3) { const [kind, first, count] = q.r.slice(e, e + 3), R = reach[kind]; cell.runs.push([kind, first, count]);
        for (let i = first; i < first + count; i++) {
          const lean = f[i * 7 + 5] === 0 ? leaning(f, i * 7) : null;
          const o = i * 16, s = i * 7, lx = f[s], y = f[s + 1], lz = f[s + 2], x = lx + ox, z = lz + oz, C = Math.cos(f[s + 3]), D = Math.sin(f[s + 3]); F.set([C * f[s + 4], 0, D * f[s + 6], x, 0, f[s + 5], 0, y, -D * f[s + 4], 0, C * f[s + 6], z], o);
          if (lean) lean(F, o);
          U.set(c.subarray(i * 4, i * 4 + 3), o * 4 + 48); U[o * 4 + 51] = 255; F[o + 13] = (Math.sin(lx * 12.9898 + y * 37.7 + lz * 78.233) * 43758.5453 % 1 + 1) % 1;
          const cy = y + (R[1] + R[2]) / 2 * f[s + 5], rad = Math.hypot(R[0] * f[s + 4], (R[2] - R[1]) / 2 * f[s + 5], R[3] * f[s + 6]) + .1; P.set([x, cy, z, rad, R[4] ? D : 0, R[4] ? C : 0], i * 6); [x, cy, z].forEach((v, j) => { cell.a[j] = Math.min(cell.a[j], v - rad); cell.b[j] = Math.max(cell.b[j], v + rad); }); } } } }
  const corners = new Uint8Array(buf, base + head.v, head.nv * 32);
  for (const c of cells) if (c.mesh) c.groups = sortByMaterial(corners, I, c.mesh[0], c.mesh[1]);
  if (head.fields !== undefined) { const G = new Int8Array(buf, base + head.fields, 512 * 512 * 4), S = same(64), H = new Int16Array(buf, base + head.land, 256 * 256); for (let k = 1; k < H.length; k++) H[k] += k < 256 ? H[k - 1] : k % 256 ? H[k - 1] + H[k - 256] - H[k - 257] : H[k - 256]; // heights are stored as differences
    // the level of the water, told by its own surface (material 16, see tools/tile-ground.mjs), in squares of 32 m
    const V = new Float32Array(buf, base + head.v, head.nv * 8), kind = new Uint8Array(buf, base + head.v, head.nv * 32), level = new Map<number, number>();
    for (let k = 0; k < head.nv; k++) if (kind[k * 32 + 27] === 16) level.set(Math.floor(V[k * 8 + 2] / 32) * 8 + Math.floor(V[k * 8] / 32), V[k * 8 + 1]);
    // boxes around open water, 32 m wide
    for (let z = 0; z < 512; z += 64) for (let x = 0; x < 512; x += 64) if (S.some(j => S.some(i => G[((z + j) * 512 + x + i) * 4 + 2] > 0))) { let lo = 1e9, hi = -1e9; for (const j of S) for (const i of S) { const v = H[(z + j >> 1) * 256 + (x + i >> 1)] / 256; lo = Math.min(lo, v); hi = Math.max(hi, v); } water.push([ox + x / 2, lo, oz + z / 2, ox + x / 2 + 32, hi, oz + z / 2 + 32, level.get(z / 8 + x / 64) ?? hi]); } }
  const s = head.signs, art = s && look ? paintCitySigns(look, s.w, s.h, s.list).transferToImageBitmap() : undefined;
  return { head, buf, base, placed: F, spots: P, cells, water, art };
}
if (typeof document === 'undefined') self.onmessage = async (e: MessageEvent) => { const m = e.data; if (m.reach) { reach = m.reach; look = m.look; return; } try { const u = await unpack(m.url, m.ox, m.oz); (self as unknown as Worker).postMessage({ id: m.id, u }, [u.buf, u.placed.buffer as ArrayBuffer, u.spots.buffer as ArrayBuffer, ...(u.art ? [u.art] : [])]); } catch (q) { (self as unknown as Worker).postMessage({ id: m.id, error: q instanceof Error ? q.message : String(q) }); } };
