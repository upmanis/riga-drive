// The admin pages on Cloudflare, see "Player stats" in README.md. Release the game first: its release makes the tables.
//   node tools/cloudflare-admin.mjs test
//   node tools/cloudflare-admin.mjs live   only from a clean checkout of the newest main
import { execFileSync } from 'node:child_process';
import { assets } from './cloudflare-assets.mjs';
const SITES = { test: 'https://riga-drive-admin-test.riga-block.workers.dev/', live: 'https://admin.rigadrive.com/' },
  WRANGLER = '4.177.0',
  to = process.argv[2],
  root = new URL('../', import.meta.url),
  git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();
if (!SITES[to]) throw new Error('Release to what? test or live');
const commit = git('rev-parse', '--short', 'HEAD'),
  changed = git('status', '--porcelain');
if (to === 'live') {
  git('fetch', 'origin', 'main');
  if (changed) throw new Error('There are changes that are not committed: the live copy is made from main only');
  if (git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')) throw new Error('This is not the newest main: the live copy is made from that only');
}
await assets();
const copy = ['-c', 'admin/wrangler.jsonc', '--env', to === 'live' ? 'live' : ''],
  wrangler = ['-y', '-p', 'node@22', '-p', `wrangler@${WRANGLER}`, 'wrangler'];
execFileSync('npx', [...wrangler, 'deploy', ...copy, '--message', commit + (changed ? ' with changes' : '')], { cwd: root, stdio: 'inherit' });

// it must be there, and shut for anybody who has not logged in: 403 from the Worker, or a redirect to the login of Access
const end = Date.now() + 180000 /* a new address needs a minute for its certificate */;
for (;;) {
  const r = await fetch(SITES[to] + 'api/overview', { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (r?.ok) throw new Error(`${SITES[to]} IS OPEN TO EVERYBODY. Take it down: "wrangler delete" with ${JSON.stringify(copy)}`);
  const login = r?.status === 302 && new URL(r.headers.get('Location')).host.endsWith('.cloudflareaccess.com');
  if (login || r?.status === 403) {
    console.log(`${SITES[to]} has ${commit}. ${login ? 'Cloudflare Access asks for a login' : 'Nobody gets in yet: Access is not set up ("Player stats" in README.md)'}`);
    break;
  }
  if (Date.now() > end) throw new Error(`${SITES[to]} does not answer as it should: ${r?.status ?? 'nothing'}`);
  await new Promise(f => setTimeout(f, 5000));
}
