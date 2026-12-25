// Copies dist/ to dist-cloudflare/ for the test copy on Cloudflare, with response headers that dist/ must not have: Netlify would read them as well. The city files are gzipped already and go up as they are; the game unpacks them (openPack in src/tile-worker.ts).
import { cpSync, existsSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
const FROM = new URL('../dist/', import.meta.url), TO = new URL('../dist-cloudflare/', import.meta.url), LIMIT = 25 * 1024 * 1024 /* the largest file Cloudflare takes */;
if (!existsSync(new URL('world/base.pack', FROM))) throw new Error('No city in dist/: run `npm run cities` and `npm run build` first');
rmSync(TO, { recursive: true, force: true }); cpSync(FROM, TO, { recursive: true });
// a test copy: search engines should find only the public site
writeFileSync(new URL('_headers', TO), '/*\n  X-Robots-Tag: noindex\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n');
const files = readdirSync(TO, { recursive: true }).map(n => [n, statSync(new URL(n, TO))]).filter(([, s]) => s.isFile()).sort((a, b) => b[1].size - a[1].size), big = files.filter(([, s]) => s.size > LIMIT); if (big.length) throw new Error(`Too large for Cloudflare (25 MiB): ${big.map(([n]) => n).join(', ')}`);
console.log(`dist-cloudflare/: ${files.length} files, ${(files.reduce((n, [, s]) => n + s.size, 0) / 1e6).toFixed(1)} MB, the largest ${files[0][0]} with ${(files[0][1].size / 1e6).toFixed(1)} MB`);
