// Keeps the results of the build steps in .cache/tiles of the main checkout, for all worktrees (tools/shared-cache.mjs). A result has one or more parts. Each part is a file named after what is in it, so two steps with the same
// result share it, and a step whose inputs come out the same as last time is not run again. NAME.json: the parts of one result, under the hash of everything that went into it.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { deflateRawSync, inflateRawSync } from 'node:zlib'; import { threadId } from 'node:worker_threads'; import { holds } from './drawn.mjs'; import { SHARED } from './shared-cache.mjs';
const DIR = SHARED + '/tiles/', KEEP = 12e9; /** raise it when the parts are written differently */ 
export const FORMAT = '3'; mkdirSync(DIR, { recursive: true });
export const sha = (...a) => { const h = createHash('sha1'); a.forEach(q => h.update(q).update('\0')); return h.digest('hex'); };
const write = (name, data) => { const tmp = `${DIR}${name}.${process.pid}.${threadId}`; writeFileSync(tmp, data); renameSync(tmp, DIR + name); };
/** A part as bytes: length of the JSON, JSON, then the plain arrays. The same content always gives the same bytes; with node:v8 it does not, as that writes a number in more than one way. */
function serialize(part) {
  const arrays = []; let at = 0; const json = Buffer.from(JSON.stringify(part, (_, v) => { if (!ArrayBuffer.isView(v)) return v; const a = { $: [v.constructor.name, at, v.length] }; arrays.push([v, at]); at = Math.ceil((at + v.byteLength) / 8) * 8; return a; })), from = Math.ceil((json.length + 8) / 8) * 8, out = Buffer.alloc(from + at);
  out.writeUInt32LE(json.length); json.copy(out, 8); for (const [v, o] of arrays) out.set(new Uint8Array(v.buffer, v.byteOffset, v.byteLength), from + o); return out;
}
const KINDS = { Uint8Array, Int8Array, Uint16Array, Uint32Array, Int32Array, Float32Array, Float64Array };
function deserialize(b) { if (b.byteOffset % 8) b = Buffer.from(new Uint8Array(b).buffer); const n = b.readUInt32LE(), from = Math.ceil((n + 8) / 8) * 8; return JSON.parse(b.toString('utf8', 8, 8 + n), (_, v) => v?.$ ? new KINDS[v.$[0]](b.buffer, b.byteOffset + from + v.$[1], v.$[2]) : v); }
/** The length comes first, so that unpacking takes one piece of memory of the right size. In small pieces, as zlib does it by itself, the process ends up twice as large as what it holds. */
function pack(b) { const n = Buffer.alloc(4); n.writeUInt32LE(b.length); return Buffer.concat([n, deflateRawSync(b, { level: 1, chunkSize: 1 << 20 })]); }
const unpack = b => inflateRawSync(b.subarray(4), { chunkSize: b.readUInt32LE() + 64 });
/** Stores one part and returns its name. Buffers (finished files) are kept as they are. */
export function put(part) { const raw = Buffer.isBuffer(part), b = raw ? part : serialize(part), name = raw ? sha(b) + '.raw' : sha(b, FORMAT) + '.bin' /* never the name of a part from before the format changed */; if (!existsSync(DIR + name)) write(name, raw ? b : pack(b)); return name; }
const recent = new Map(), ROOM = 48e6; let full = 0; // parts are shared by neighbours: keep the last ones, but only a few, as every thread has its own
export function get(name) {
  let r = recent.get(name); if (r) { recent.delete(name); recent.set(name, r); return r.part; }
  const b = readFileSync(DIR + name), raw = name.endsWith('.raw') ? b : unpack(b); r = { part: raw === b ? b : deserialize(raw), size: raw.length + (raw === b ? 0 : raw.readUInt32LE() * 2) /* objects take more room than their text */ }; recent.set(name, r); full += r.size;
  for (const [n, q] of recent) { if (full <= ROOM || q === r) break; recent.delete(n); full -= q.size; } return r.part;
}
const used = new Set();
const read = key => { try { return JSON.parse(readFileSync(DIR + key + '.json', 'utf8')); } catch { /* never made, or cut short */ } };
/** Are all parts of a result still there? */ export const complete = r => Object.values(r.parts).every(p => existsSync(DIR + p));
/** → { parts: { name: file }, meta, signs } or nothing if it has to be made. signs: what it asked about src/signs.json, with the answers; others: results of the same work with other answers. */
export function find(key) { const r = read(key); return r && [r, ...r.others ?? []].find(q => holds(q.signs ?? {}) && complete(q)); }
export function save(key, r) { const { others = [], ...last } = read(key) ?? {}, old = last.parts ? [last, ...others].filter(q => JSON.stringify(q.signs ?? {}) !== JSON.stringify(r.signs ?? {})).slice(0, 5) : []; write(key + '.json', JSON.stringify(old.length ? { ...r, others: old } : r)); }
/** kept: false if the result is only for this build, without a key of its own */
export function use(key, { parts }, kept = true) { for (const f of [...(kept && key ? [key + '.json'] : []), ...Object.values(parts)]) used.add(f); }
/** Throws out the files that were not used for longest, over 12 GB, but nothing this build has used. Only one build runs at a time, so no other one can miss them. */
export function prune() { const now = new Date(); for (const f of used) utimesSync(DIR + f, now, now); let sum = 0; for (const { n, s } of readdirSync(DIR).map(n => ({ n, s: statSync(DIR + n) })).sort((a, b) => b.s.mtimeMs - a.s.mtimeMs)) if ((sum += s.size) > KEEP && !used.has(n)) unlinkSync(DIR + n); }
