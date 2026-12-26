// The accounts without Cloudflare and without Google: part of npm run check. It signs a player in the whole way, with stand-ins for the database
// (tools/check-d1.mjs) and for Google, and tries what must not work.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { d1 } from './check-d1.mjs';
const root = fileURLToPath(new URL('../', import.meta.url)),
  need = (ok, what) => {
    if (!ok) throw new Error(what);
  },
  SITE = 'https://riga.test';
const vite = await createServer({
  root,
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
});
const quiet = console.error,
  errors = [];
console.error = (...a) => {
  errors.push(a.map(String).join(' '));
};
try {
  const worker = (await vite.ssrLoadModule('/worker/index.ts')).default,
    DB = d1();
  for (const f of readdirSync(root + 'migrations').sort()) await DB.exec(readFileSync(root + 'migrations/' + f, 'utf8'));
  const env = { DB, SITE, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret', BETTER_AUTH_SECRET: 'only for this check, only for this check' },
    rows = async t => (await DB.prepare(`select * from "${t}"`).all()).results;
  /** a browser: it keeps its cookies */
  const browser = () => {
    const jar = new Map();
    let player = '';
    return async (method, path, body, origin = SITE, as = player) => {
      const r = await worker.fetch(
        new Request(new URL(path, SITE), {
          method,
          redirect: 'manual',
          headers: {
            Origin: origin,
            'X-Player': as,
            Cookie: [...jar].map(c => c.join('=')).join('; '),
            ...(body ? { 'Content-Type': 'application/json' } : {}),
          },
          body: body && JSON.stringify(body),
        }),
        env,
      );
      for (const c of r.headers.getSetCookie()) {
        const [, k, v] = c.match(/^([^=]+)=([^;]*)/);
        if (/max-age=0/i.test(c) || !v) jar.delete(k);
        else {
          need(/httponly/i.test(c) && /secure/i.test(c) && /samesite=lax/i.test(c), `The cookie ${k} is not protected`);
          jar.set(k, v);
        }
      }
      const text = await r.text();
      let data = null;
      try {
        data = JSON.parse(text);
      } catch {
        /* a redirect */
      }
      if (method === 'GET' && path === '/api/me') player = data.player?.id ?? '';
      return { status: r.status, data, to: r.headers.get('Location'), renewed: r.headers.getSetCookie().length > 0 };
    };
  };
  const google = (sub, email, name) => {
    const part = o => Buffer.from(JSON.stringify(o)).toString('base64url'),
      now = Math.floor(Date.now() / 1000);
    const who = { iss: 'https://accounts.google.com', aud: 'id', sub, email, email_verified: true, iat: now, exp: now + 3600 };
    Object.assign(who, { name, picture: 'https://x.test/face.jpg' }); // the picture must not be kept
    globalThis.fetch = async u => {
      need(String(u.url ?? u).startsWith('https://oauth2.googleapis.com/token'), `Asked ${u.url ?? u}`);
      return Response.json({
        access_token: 'google-key',
        token_type: 'Bearer',
        expires_in: 3600,
        scope: 'openid email profile',
        id_token: `${part({ alg: 'none' })}.${part(who)}.x`,
      });
    };
  };
  const signIn = async (b, sub, email, name = 'Real Name') => {
    google(sub, email, name);
    const r = await b('POST', '/api/auth/sign-in/social', {
        provider: 'google',
        callbackURL: '/?place=alberta',
        errorCallbackURL: '/?place=alberta&signin=failed',
      }),
      u = new URL(r.data.url);
    need(u.origin === 'https://accounts.google.com' && u.searchParams.get('redirect_uri') === `${SITE}/api/auth/callback/google`, `Goes to ${u}`);
    need(u.searchParams.get('scope').split(' ').sort().join() === 'email,openid,profile', `Asks Google for ${u.searchParams.get('scope')}`);
    return b('GET', `/api/auth/callback/google?code=x&state=${encodeURIComponent(u.searchParams.get('state'))}`);
  };

  const off = await worker.fetch(new Request(SITE + '/api/me'), { DB, SITE });
  need((await off.json()).signIn === false, 'Without secrets nobody can sign in, and the page must know');
  for (const [country, latvia] of [
    ['LV', true],
    ['EE', false],
    [undefined, false],
  ]) {
    const q = Object.assign(new Request(SITE + '/api/me'), { cf: { country } });
    need((await (await worker.fetch(q, env)).json()).latvia === latvia, `A visitor from ${country}: the page must know whether that is Latvia`);
  }
  const a = browser();
  let r = await a('GET', '/api/me');
  need(r.data.signIn && r.data.player === null, 'A guest is somebody');
  need((await a('PUT', '/api/settings', { cars: '0' })).status === 401, 'A guest can save');
  r = await signIn(a, '1', 'a@x.test');
  need(r.status === 302 && /\/\?place=alberta$/.test(r.to), `After signing in: ${r.status} ${r.to} ${errors.join('\n')}`);
  r = await a('GET', '/api/me');
  need(r.data.player?.name === 'Real Name', `The name from Google is not kept: ${r.data.player?.name}`);
  need(r.data.player?.email === 'a@x.test' && !Object.keys(r.data.player.settings).length, 'Not signed in after signing in');
  need(
    (await a('PUT', '/api/settings', { cars: '0', language: 'lv' })).status === 200 && (await a('PUT', '/api/settings', { cars: '1' })).status === 200,
    'Settings are not saved',
  );
  r = await a('GET', '/api/me');
  need(r.data.player.settings.cars === '1' && r.data.player.settings.language === 'lv', 'Settings are not kept');
  need(
    (await a('PUT', '/api/settings', { light: '1110,75,100' })).status === 200 && (await a('GET', '/api/me')).data.player.settings.light === '1110,75,100',
    'The time and weather are not kept',
  );
  const rest = { chase: '0', quality: '2', sound: '0', camera: '1', stats: '1' };
  need((await a('PUT', '/api/settings', rest)).status === 200, 'The choices of the game are not saved');
  r = (await a('GET', '/api/me')).data.player.settings;
  for (const k in rest) need(r[k] === rest[k], `The choice ${k} is not kept`);
  for (const bad of [{ chase: '2' }, { quality: '3' }, { camera: 1 }])
    need((await a('PUT', '/api/settings', bad)).status === 400, `Takes ${JSON.stringify(bad)}`);
  for (const light of ['1440,0,0', '0,101,0', '0,0', 'x', ['0,0,0']])
    need((await a('PUT', '/api/settings', { light })).status === 400, `Takes the time and weather ${JSON.stringify(light)}`);
  for (const bad of [{ cars: '2' }, { colour: 'red' }, { constructor: 'x' }, [], {}])
    need((await a('PUT', '/api/settings', bad)).status === 400, `Takes ${JSON.stringify(bad)}`);
  need(
    (await a('PUT', '/api/settings', { cars: '0' }, 'https://evil.test')).status === 403 &&
      (await a('DELETE', '/api/me', undefined, 'https://evil.test')).status === 403,
    'Another site can change things',
  );
  need((await a('GET', '/api/nothing')).status === 404, 'Answers what does not exist');
  const b = browser();
  await signIn(b, '2', 'b@x.test');
  need((await b('GET', '/api/me')).data.player.settings.cars === undefined, 'One player sees the settings of another');
  const c = browser();
  await signIn(c, '1', 'a@x.test');
  need(
    (await c('GET', '/api/me')).data.player.settings.language === 'lv' && (await rows('user')).length === 2,
    'The second computer of a player is a stranger',
  );
  // a player from before names were kept, whose address at Google is now that of another player
  await DB.prepare('update "user" set "name" = ? where "email" = ?').bind('Player', 'a@x.test').all();
  await DB.exec(readFileSync(root + 'migrations/0004_nameless.sql', 'utf8'));
  need((await a('GET', '/api/me')).data.player.name === null, 'Shows a name that nobody has');
  await signIn(c, '1', 'b@x.test', 'New Name');
  r = await c('GET', '/api/me');
  need(r.data.player?.name === 'New Name' && r.data.player.email === 'a@x.test', `Signing in again: ${JSON.stringify(r.data)} ${errors.join('\n')}`);
  await signIn(c, '1', 'a@x.test', 'Player');
  need((await c('GET', '/api/me')).data.player?.name === 'Player', 'Hides the name of somebody who is called Player');
  await signIn(c, '1', 'a@x.test', '');
  need((await c('GET', '/api/me')).data.player?.name === null, 'Shows an empty name');
  // an old tab still believes that somebody else is playing
  const bid = (await b('GET', '/api/me')).data.player.id;
  need(
    (await a('DELETE', '/api/me', undefined, SITE, bid)).status === 409 && (await a('PUT', '/api/settings', { cars: '0' }, SITE, bid)).status === 409,
    'An old tab can change another player',
  );
  need((await a('GET', '/api/me')).data.player.settings.cars === '1' && (await rows('user')).length === 2, 'An old tab has changed another player');
  need((await a('PUT', '/api/settings', { cars: '1', ' ': ' '.repeat(2000) })).status === 413, 'Reads a body of any length');
  for (const p of ['link-social', 'update-user', 'delete-user'])
    need((await a('POST', `/api/auth/${p}`, { provider: 'google' })).status === 404, `${p} is open`);
  // saving makes the sign-in last longer in the browser as well as in the database
  need(!(await a('PUT', '/api/settings', { cars: '1' })).renewed, 'Renews the sign-in each time');
  await DB.prepare('update "session" set "expiresAt" = ?')
    .bind(new Date(Date.now() + 10 * 864e5).toISOString())
    .all();
  need((await a('PUT', '/api/settings', { cars: '1' })).renewed, 'Saving renews the sign-in only in the database');
  // how much is played: time that has not passed, impossible speeds and guests do not count
  const day = async () => (await rows('stats')).map(s => [s.visits, s.seconds, s.metres].join()).join(' '),
    earlier = n => DB.prepare('update "stats" set "seen" = "seen" - ?').bind(n).all();
  need((await browser()('POST', '/api/stats', { seconds: 60, metres: 500 })).status === 401 && !(await day()), 'Counts a guest');
  for (const bad of [{}, { seconds: '60', metres: 1 }, { seconds: -5, metres: 1 }, { seconds: 60 }, []])
    need((await a('POST', '/api/stats', bad)).status === 400, `Counts ${JSON.stringify(bad)}`);
  need((await a('POST', '/api/stats', { seconds: 60, metres: 1 }, 'https://evil.test')).status === 403, 'Another site can report');
  await a('POST', '/api/stats', { seconds: 60, metres: 500 });
  need((await day()) === '1,60,500', `The first report: ${await day()}`);
  await earlier(180);
  await a('POST', '/api/stats', { seconds: 100, metres: 1e9 });
  need((await day()) === '1,160,9000', `An impossible speed: ${await day()}`);
  await a('POST', '/api/stats', { seconds: 3000, metres: 0 });
  need(+(await day()).split(',')[1] <= 180, `Time that has not passed: ${await day()}`);
  await earlier(3600);
  await a('POST', '/api/stats', { seconds: 10, metres: 0 });
  need((await day()).startsWith('2,'), 'Coming back is not a new visit');
  // each session by itself, by car and on foot, and all of them together
  await DB.exec('delete from "plays"');
  const plays = async () => (await rows('plays')).map(p => [p.seconds, p.driven, p.walked].join()).join(' '),
    past = n => DB.prepare('update "plays" set "started" = "started" - ?1, "seen" = "seen" - ?1').bind(n).all(),
    far = d => [d.session.driven, d.session.walked, d.total.driven, d.total.walked].join();
  need((await a('POST', '/api/stats', { seconds: 60, metres: 0, walked: -1 })).status === 400, 'Walks backwards');
  r = await a('POST', '/api/stats', { seconds: 100, metres: 900, walked: 50 });
  need((await plays()) === '100,900,50' && far(r.data.distances) === '900,50,900,50', `The first session: ${await plays()}`);
  await past(180);
  r = await a('POST', '/api/stats', { seconds: 100, metres: 100, walked: 1e9 });
  need((await plays()) === '200,1000,650' && far(r.data.distances) === '1000,650,1000,650', `The session goes on: ${await plays()}`);
  await past(1900);
  need(far((await a('GET', '/api/me')).data.player.distances) === '0,0,1000,650', 'An old session goes on');
  r = await a('POST', '/api/stats', { seconds: 60, metres: 500, walked: 20 });
  need((await plays()) === '200,1000,650 60,500,20' && far(r.data.distances) === '500,20,1500,670', `The second session: ${await plays()}`);
  need((await rows('plays')).every(p => p.seen - p.started >= p.seconds), 'A session is shorter than what was played in it');
  need(far((await c('GET', '/api/me')).data.player.distances) === '500,20,1500,670', 'Another computer of the player has other distances');
  need(far((await b('GET', '/api/me')).data.player.distances) === '0,0,0,0', 'One player has the distances of another');
  const { overview } = await vite.ssrLoadModule('/admin/numbers.ts'),
    seen = await overview(DB, 7);
  need(seen.accounts === 2 && seen.active === 1 && seen.days.at(-1).joined === 2, `The admin pages do not see the players: ${JSON.stringify(seen)}`);
  const kept = JSON.stringify([await rows('user'), await rows('account'), await rows('session')]);
  for (const s of ['face.jpg', 'google-key']) need(!kept.includes(s), `Keeps from Google: ${s}`);
  need(
    (await rows('session')).every(s => !s.ipAddress && !s.userAgent) && (await rows('account')).every(s => !s.idToken),
    'Keeps more than the privacy page says',
  );
  await c('POST', '/api/auth/sign-out', {});
  need((await c('GET', '/api/me')).data.player === null && (await a('GET', '/api/me')).data.player, 'Signing out');
  const d = browser();
  r = await d('GET', '/api/auth/callback/google?code=x&state=made-up');
  need(
    r.status === 302 && r.to.startsWith(SITE + '/?signin=failed') && (await d('GET', '/api/me')).data.player === null,
    'A made-up answer from Google signs in',
  );
  need((await a('DELETE', '/api/me')).status === 200 && (await a('GET', '/api/me')).data.player === null, 'Deleting');
  for (const t of ['user', 'account', 'session']) need((await rows(t)).length === 1, `Something of the deleted player is left in ${t}`);
  for (const t of ['settings', 'stats', 'plays']) need(!(await rows(t)).length, `Something of the deleted player is left in ${t}`);
  // the choices in the browser, src/settings.ts
  const store = new Map();
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  const S = await vite.ssrLoadModule('/src/settings.ts'),
    heard = [];
  S.onSetting('sky', v => heard.push(v));
  S.onSetting('language', v => heard.push(v));
  S.choose('sky', 'custom');
  S.forget();
  S.choose('sky', 'custom', true);
  S.choose('language', 'lv');
  S.forget();
  S.choose('sky', 'custom', true);
  S.receive({ sky: 'live', cars: '0' });
  need(S.setting('sky') === 'custom' && !heard.length && S.setting('cars') === null, 'The account overrules what the player has just chosen');
  need(S.unsaved().sort().join() === 'language,sky', 'What the account does not know is not sent to it');
  S.saved({ language: 'lv', sky: 'live' });
  need(S.unsaved().join() === 'sky', 'A choice made while saving is forgotten');
  S.receive({ language: 'en' });
  need(S.setting('language') === 'en' && heard.join() === 'en', 'What the account brings does not reach the game');
  // the quality 0 that old versions stored by themselves does not go to the account, one that was chosen does
  store.set('quality', '0');
  S.forget();
  S.receive({ sky: 'live', language: 'en' });
  need(!S.unsaved().includes('quality'), 'Takes the quality at the start for a choice');
  store.set('quality', '1');
  S.receive({ sky: 'live', language: 'en' });
  need(S.unsaved().includes('quality'), 'A quality chosen before it was shared is lost');
  // the counting in the browser, src/played.ts
  const { Played } = await vite.ssrLoadModule('/src/played.ts'),
    P = new Played(),
    go = (sec, moving) => {
      for (let i = 0; i < sec * 10; i++) P.step(0.1, moving ? 1 : 0, moving ? 0.1 : 0, moving);
    };
  go(100, true);
  need(!P.take(), 'Counts somebody who is not signed in');
  P.start(true);
  go(100, false);
  need(!P.take(), 'Counts before anything moves');
  go(100, true);
  go(600, false);
  const r1 = P.take();
  need(Math.abs(r1.seconds - 160) < 2 && r1.metres === 1000 && r1.walked === 100, `Counts ${JSON.stringify(r1)} for 100 s of driving and a long rest`);
  need(!P.take(), 'Sends the same twice');
  need(P.distances.total.driven === 1000, 'What is on the way is missing in the distance');
  P.back(r1);
  const late = P.take();
  need(late?.metres === 1000 && late.walked === 100, 'Forgets what did not arrive');
  P.arrived(late, { session: { driven: 1000, walked: 100 }, total: { driven: 5000, walked: 700 } });
  need(P.distances.session.driven === 1000 && P.distances.total.walked === 700, 'Counts twice what has arrived');
  need(P.so(Date.now() + 2e6).session.driven === 0 && P.so(Date.now() + 2e6).total.driven === 5000, 'An old session goes on in the game');
  const both = [0, 1].map(() => (go(10, true), P.take())),
    says = n => ({ session: { driven: n, walked: 0 }, total: { driven: n, walked: 0 } });
  P.arrived(both[1], says(5200));
  P.arrived(both[0], says(5100));
  need(P.distances.total.driven === 5200, 'A late answer takes kilometres away');
  go(10, true);
  P.arrived(P.take(), null);
  need(P.distances.total.driven === 5300, 'A report that arrived without an answer is lost or counted twice');
  go(10, true);
  const other = P.take();
  P.start(true);
  P.back(other);
  need(!P.take() && !P.distances.total.driven, 'Gives one player what another has played');
  console.log('signing in, settings, time played, signing out, deleting');
} catch (e) {
  quiet(e.message, errors.length ? '\n' + errors.join('\n') : '');
  process.exitCode = 1;
}
await vite.close();
process.exit();
