// One ordinary gzip file, compressed in pieces on several threads. Each piece starts from the 32 KB before it, so the size hardly changes.
import { deflateRaw, crc32 } from 'node:zlib'; import { promisify } from 'node:util';
const deflate = promisify(deflateRaw), PIECE = 1 << 22;
export async function deflateParts(raw, level) {
  const n = Math.max(1, Math.ceil(raw.length / PIECE)), parts = await Promise.all(Array.from({ length: n }, (_, k) => { const at = k * PIECE; return deflate(raw.subarray(at, at + PIECE), { level, chunkSize: 1 << 18, ...(k ? { dictionary: raw.subarray(at - 32768, at) } : {}), finishFlush: k === n - 1 ? 4 /* Z_FINISH */ : 2 /* Z_SYNC_FLUSH */ }); }));
  const end = Buffer.alloc(8); end.writeUInt32LE(crc32(raw), 0); end.writeUInt32LE(raw.length % 2 ** 32, 4);
  return Buffer.concat([Buffer.from([31, 139, 8, 0, 0, 0, 0, 0, 0, 255]), ...parts, end]);
}
