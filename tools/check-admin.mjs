// The admin pages without Cloudflare: part of npm run check. It tries to get in without a valid pass, and compares the numbers with players that are
// made up here.
//   node tools/check-admin.mjs --serve 5670   shows the pages with many made-up players at http://localhost:5670, to look at them
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer as http } from 'node:http';
import { fileURLToPath } from 'node:url';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { createServer } from 'vite';
import { d1 } from './check-d1.mjs';
import { assets, listed } from './cloudflare-assets.mjs';
const root = fileURLToPath(new URL('../', import.meta.url)),
  serve = process.argv.includes('--serve') ? +process.argv[process.argv.indexOf('--serve') + 1] : 0,
  need = (ok, what) => {
    if (!ok) throw new Error(what);
  },
  TEAM = 'https://riga-test.cloudflareaccess.com',
  DAY = 864e5;
const vite = await createServer({
  root,
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
});
const warn = console.warn;
if (!serve) console.warn = () => {}; // refused passes
try {
  const worker = (await vite.ssrLoadModule('/admin/index.ts')).default,
    { rigaDay } = await vite.ssrLoadModule('/worker/stats.ts'),
    { overview } = await vite.ssrLoadModule('/admin/numbers.ts'),
    DB = d1(),
    TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', pack: 'application/octet-stream' };
  for (const f of readdirSync(root + 'migrations').sort()) await DB.exec(readFileSync(root + 'migrations/' + f, 'utf8'));
  const ASSETS = {
    fetch: async q => {
      const name = new URL(q.url).pathname.slice(1) || 'index.html';
      const file = root + 'admin/page/' + name;
      if (!existsSync(file) || !statSync(file).isFile()) return new Response('Not found', { status: 404 });
      return new Response(readFileSync(file), { headers: { 'Content-Type': TYPES[name.split('.').pop()] } });
    },
  };
  const env = { DB, ASSETS, ACCESS_TEAM: 'riga-test', ACCESS_AUD: 'this-application' },
    good = await generateKeyPair('RS256'),
    other = await generateKeyPair('RS256'),
    jwk = { ...(await exportJWK(good.publicKey)), kid: 'k', alg: 'RS256', use: 'sig' };
  globalThis.fetch = async u => {
    need(String(u.url ?? u) === TEAM + '/cdn-cgi/access/certs', `Asked ${u.url ?? u}`);
    return Response.json({ keys: [jwk] });
  };
  const pass = ({ key = good, iss = TEAM, aud = 'this-application', end = '1h', who = { email: 'admin@x.test' } } = {}) =>
    new SignJWT(who).setProtectedHeader({ alg: 'RS256', kid: 'k' }).setIssuer(iss).setAudience(aud).setIssuedAt().setExpirationTime(end).sign(key.privateKey);
  const get = async (path, token, e = env, method = 'GET') =>
    worker.fetch(new Request('https://admin.test' + path, { method, headers: token ? { 'Cf-Access-Jwt-Assertion': token } : {} }), e);
  const user = (id, joined) =>
    DB.prepare('insert into "user" values (?, ?, ?, 1, null, ?, ?)').bind(id, 'Player', `${id}@x.test`, joined.toISOString(), joined.toISOString()).all();
  const played = (id, day, visits, seconds, metres) => DB.prepare('insert into "stats" values (?, ?, ?, ?, ?, 0)').bind(id, day, visits, seconds, metres).all();

  const mine = await pass();
  if (serve) {
    await assets();
    let s = 7;
    const dice = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 130; i++) {
      const id = Array.from({ length: 12 }, () => 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(dice() * 48)]).join(''),
        ago = Math.floor(dice() ** 1.5 * 100);
      await user(id, new Date(Date.now() - ago * DAY));
      for (let d = ago; d >= 0; d--)
        if (d === ago || dice() < 0.12) {
          const t = Math.round(120 + dice() ** 3 * 9000);
          await played(id, rigaDay(Date.now() - d * DAY), 1 + Math.floor(dice() * 2.4), t, Math.round(t * dice() * 14));
        }
      for (const [k, v] of [['language', ['en', 'lv']], ['sky', ['live', 'custom']], ['cars', ['0', '1']]])
        if (dice() < 0.6) await DB.prepare('insert into "settings" values (?, ?, ?)').bind(id, k, v[+(dice() < 0.5)]).all();
    }
    http(async (q, r) => {
      const a = await get(q.url, mine);
      r.writeHead(a.status, Object.fromEntries(a.headers)).end(Buffer.from(await a.arrayBuffer()));
    }).listen(serve, '127.0.0.1', () => console.log(`Made-up players at http://localhost:${serve}`));
    await new Promise(() => {});
  }

  // nobody without a pass that Access has signed for this application
  const bad = {
    'no pass': undefined,
    'a made-up pass': 'a.b.c',
    'a pass with another key': await pass({ key: other }),
    'a pass of another team': await pass({ iss: 'https://evil.cloudflareaccess.com' }),
    'a pass for another application': await pass({ aud: 'another' }),
    'an old pass': await pass({ end: Math.floor(Date.now() / 1000) - 60 }),
    'a pass without a person': await pass({ who: {} }),
  };
  for (const [what, token] of Object.entries(bad))
    for (const path of ['/', '/admin.js', '/assets/assets.json', '/assets/app.js', '/api/overview', '/api/players', '/api/email?id=a'])
      need((await get(path, token)).status === 403, `${path} opens with ${what}`);
  for (const left of ['ACCESS_TEAM', 'ACCESS_AUD']) need((await get('/', mine, { ...env, [left]: undefined })).status === 403, `Opens without ${left}`);
  const page = await get('/', mine);
  need(page.status === 200 && /default-src 'none'/.test(page.headers.get('Content-Security-Policy')), 'The page does not open, or without its protection');
  need((await get('/api/overview', mine, env, 'POST')).status === 405, 'Takes more than questions');
  need((await get('/api/overview?days=100000', mine)).status === 400 && (await get('/api/players?from=-1', mine)).status === 400, 'Takes any number');

  // the numbers, late in the evening in UTC, when it is the next day in Riga
  const now = Date.parse('2026-12-25T22:30:00Z');
  need((await overview(DB, 7, now)).days.length === 7, 'Without players there are no days');
  await user('a', new Date('2026-12-25T22:10:00Z')); // the 26th in Riga
  await user('b', new Date('2026-12-20T10:00:00Z'));
  await user('c', new Date('2026-01-01T10:00:00Z'));
  await played('a', '2026-12-26', 1, 600, 5000);
  await played('b', '2026-12-26', 2, 60, 100);
  await played('b', '2026-12-24', 1, 30, 0);
  await played('b', '2026-12-19', 9, 9, 9); // before the period
  const o = await overview(DB, 7, now),
    on = d => o.days.find(q => q.day === d);
  need(o.days[0].day === '2026-12-20' && o.days.at(-1).day === '2026-12-26', `Days from ${o.days[0].day} to ${o.days.at(-1).day}`);
  need(o.accounts === 3 && o.active === 2 && on('2026-12-26').joined === 1 && on('2026-12-20').joined === 1, `Counts wrongly: ${JSON.stringify(o)}`);
  need(on('2026-12-26').seconds === 660 && on('2026-12-26').players === 2 && on('2026-12-25').players === 0, 'Adds up wrongly');
  const list = async sort => (await (await get(`/api/players?sort=${sort}`, mine)).json()).players;
  need((await list('seconds')).map(p => p.id).join() === 'a,b,c' && (await list('joined')).at(-1).id === 'c', 'Sorts wrongly');
  need((await list('"id"; drop table "user"')).length === 3 && !JSON.stringify(await list('last')).includes('@'), 'The list shows addresses');
  need((await (await get('/api/email?id=b', mine)).json()).email === 'b@x.test' && (await get('/api/email?id=z', mine)).status === 404, 'Addresses');

  // every asset has a card, and each variation on it is made of models that exist
  const models = listed();
  let shown = 'no city, so the assets are not checked';
  if (models) {
    const { catalogue } = await vite.ssrLoadModule('/admin/assets/catalogue.ts'),
      { LOOKS, ME } = await vite.ssrLoadModule('/src/body.ts'),
      { KINDS } = await vite.ssrLoadModule('/src/bird-model.ts'),
      cards = catalogue(models),
      ids = cards.map(c => c.id),
      trees = Object.keys(models.meshes).filter(k => k.startsWith('tree')),
      group = g => cards.filter(c => c.group === g).length;
    let variations = 0;
    for (const id of ['e36', 'tram', 'player', ...models.traffic.cars.map(c => c.id), ...trees]) need(ids.includes(id), `${id} has no card among the assets`);
    need(new Set(ids).size === ids.length, 'Two assets have the same name');
    need(group('Animals') === KINDS && group('Humans') >= ME + 1 && LOOKS.length >= ME, 'Not every animal or person has a card');
    for (const c of cards)
      for (const choice of c.choices)
        for (const o of choice.options) {
          const of = key => (key === choice.key ? o : c.choices.find(q => q.key === key).options[0]).value,
            what = `${c.name}, ${choice.name}: ${o.name}`,
            s = c.scene(of);
          variations++;
          for (const p of s.parts ?? []) {
            need(models.meshes[p.mesh]?.lods[p.lod ?? 0], `${what} needs the model ${p.mesh}, which does not exist`);
            need(p.mats.length && p.mats.every(m => m.length === 16 && m.every(Number.isFinite)), `${what} has no place for ${p.mesh}`);
          }
          need(!s.person || s.person.colours.every(Number.isFinite), `${what} has a wrong colour`);
          need(!s.bird || (s.bird.row.length === 20 && s.bird.row.every(Number.isFinite)), `${what} has a wrong pose`);
          need(s.parts?.length || s.person || s.bird, `${what} shows nothing`);
        }
    shown = `${cards.length} assets with ${variations} variations`;
  }
  console.log(`nobody without a pass, the numbers are right, ${shown}`);
} catch (e) {
  console.warn = warn;
  console.error(e.message);
  process.exitCode = 1;
}
await vite.close();
process.exit();
