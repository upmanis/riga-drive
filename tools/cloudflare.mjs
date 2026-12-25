// The site on Cloudflare, see "Cloudflare" in README.md.
//   node tools/cloudflare.mjs         copies dist/ to dist-cloudflare/ as the test copy, to look at it locally
//   node tools/cloudflare.mjs test    builds everything, uploads it to the test copy and checks what arrived
//   node tools/cloudflare.mjs live    the same for production, https://rigadrive.com: only from a clean checkout of the newest main
import { execFileSync } from 'node:child_process'; import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { checkRelease, publish } from './changelog.mjs';
import { makeVersion } from './next-version.mjs';
const WORKERS = { test: 'riga-drive-test', live: 'riga-drive' }, HOST = 'riga-block.workers.dev', DOMAIN = 'rigadrive.com' /* of the live copy */, WRANGLER = '4.177.0', to = process.argv[2], root = new URL('../', import.meta.url);
const FROM = new URL('dist/', root), OUT = new URL('dist-cloudflare/', root), LIMIT = 25 * 1024 * 1024 /* the largest file Cloudflare takes */;
if (to && !WORKERS[to]) throw new Error(`Release to what? test or live, not ${to}`);
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: root, stdio: 'inherit' }), git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim(), changed = git('status', '--porcelain');
if (to === 'live') { git('fetch', 'origin', 'main'); if (changed) throw new Error('There are changes that are not committed: the live copy is made from main only'); if (git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')) throw new Error('This is not the newest main: the live copy is made from that only'); }
// every release has its own version, and GitHub must be ready to take it: better to stop here than after the upload
if (to === 'live') {
  run('gh', 'auth', 'status');
  await makeVersion(process.argv.slice(3));
  console.log(`Version ${checkRelease(git('rev-parse', 'HEAD'))}`);
}
const commit = git('rev-parse', '--short', 'HEAD');
if (to) { run('npm', 'run', 'cities'); run('npm', 'run', 'build'); }

if (!existsSync(new URL('world/base.pack', FROM))) throw new Error('No city in dist/: run `npm run cities` and `npm run build` first');
rmSync(OUT, { recursive: true, force: true }); cpSync(FROM, OUT, { recursive: true });
// These headers are not in dist/, because Netlify would read them as well. Search engines should not find the test copy. The city files are gzipped already; the game unpacks them (openPack in src/tile-worker.ts).
writeFileSync(new URL('_headers', OUT), `${to === 'live' ? '' : '/*\n  X-Robots-Tag: noindex\n'}/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n`);
const files = readdirSync(OUT, { recursive: true }).map(n => [n, statSync(new URL(n, OUT))]).filter(([, s]) => s.isFile()).sort((a, b) => b[1].size - a[1].size), big = files.filter(([, s]) => s.size > LIMIT); if (big.length) throw new Error(`Too large for Cloudflare (25 MiB): ${big.map(([n]) => n).join(', ')}`);
console.log(`dist-cloudflare/: ${files.length} files, ${(files.reduce((n, [, s]) => n + s.size, 0) / 1e6).toFixed(1)} MB, the largest ${files[0][0]} with ${(files[0][1].size / 1e6).toFixed(1)} MB`);

if (to) {
  // Wrangler needs a newer Node than some have, so it brings its own. Name, address and database of each copy are in wrangler.jsonc. The database first: the new code may need what the migrations add
  const wrangler = (...args) => run('npx', '-y', '-p', 'node@22', '-p', `wrangler@${WRANGLER}`, 'wrangler', ...args, '--env', to === 'live' ? 'live' : '');
  wrangler('d1', 'migrations', 'apply', 'DB', '--remote'); wrangler('deploy', '--message', commit + (changed ? ' with changes' : ''));
  // what players get must be what was built: the page, its scripts, the lists and the first city files
  const site = `https://${to === 'live' ? DOMAIN : `${WORKERS[to]}.${HOST}`}/`, look = files.map(([n]) => n).filter(n => /^(index\.html|assets\/.*|world\/(base|rim|doors|monument)\.pack|world\/l_.*\.json)$/.test(n)), end = Date.now() + 180000 /* a new address needs a minute for its certificate, and a release some seconds to be everywhere */;
  const same = async n => { try { const r = await fetch(site + (n === 'index.html' ? '' : n), { cache: 'no-store' }); return r.ok && (r.headers.get('x-robots-tag') === 'noindex') === (to === 'test') && Buffer.from(await r.arrayBuffer()).equals(readFileSync(new URL(n, OUT))); } catch { return false; } };
  let left = look; for (;;) { const ok = await Promise.all(left.map(same)); left = left.filter((_, i) => !ok[i]); if (!left.length) break; if (Date.now() > end) throw new Error(`${site} does not serve what was built: ${left.join(', ')}`); await new Promise(f => setTimeout(f, 5000)); }
  const api = await fetch(site + 'api/me', { cache: 'no-store' }).then(r => r.json()).catch(() => null); if (typeof api?.signIn !== 'boolean') throw new Error(`${site}api/me does not answer`);
  console.log(`${site} serves ${commit}: ${look.length} files checked, ${api.signIn ? 'players can sign in' : 'EVERYBODY CAN PLAY WITHOUT SIGNING IN, because its secrets are missing ("Accounts" in README.md)'}`);
  if (to === 'live') publish(git('rev-parse', 'HEAD'));
}
