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
    return async (method, path, body, origin = SITE) => {
      const r = await worker.fetch(
        new Request(new URL(path, SITE), {
          method,
          redirect: 'manual',
          headers: { Origin: origin, Cookie: [...jar].map(c => c.join('=')).join('; '), ...(body ? { 'Content-Type': 'application/json' } : {}) },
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
      return { status: r.status, data, to: r.headers.get('Location') };
    };
  };
  const google = (sub, email) => {
    const part = o => Buffer.from(JSON.stringify(o)).toString('base64url'),
      now = Math.floor(Date.now() / 1000);
    const who = { iss: 'https://accounts.google.com', aud: 'id', sub, email, email_verified: true, iat: now, exp: now + 3600 };
    Object.assign(who, { name: 'Real Name', picture: 'https://x.test/face.jpg' }); // must not be kept
    globalThis.fetch = async u => {
      need(String(u.url ?? u).startsWith('https://oauth2.googleapis.com/token'), `Asked ${u.url ?? u}`);
      return Response.json({
        access_token: 'google-key',
        token_type: 'Bearer',
        expires_in: 3600,
        scope: 'openid email',
        id_token: `${part({ alg: 'none' })}.${part(who)}.x`,
      });
    };
  };
  const signIn = async (b, sub, email) => {
    google(sub, email);
    const r = await b('POST', '/api/auth/sign-in/social', {
        provider: 'google',
        callbackURL: '/?place=alberta',
        errorCallbackURL: '/?place=alberta&signin=failed',
      }),
      u = new URL(r.data.url);
    need(u.origin === 'https://accounts.google.com' && u.searchParams.get('redirect_uri') === `${SITE}/api/auth/callback/google`, `Goes to ${u}`);
    need(u.searchParams.get('scope').split(' ').sort().join() === 'email,openid', `Asks Google for ${u.searchParams.get('scope')}`);
    return b('GET', `/api/auth/callback/google?code=x&state=${encodeURIComponent(u.searchParams.get('state'))}`);
  };

  const off = await worker.fetch(new Request(SITE + '/api/me'), { DB, SITE });
  need((await off.json()).signIn === false, 'Without secrets nobody can sign in, and the page must know');
  const a = browser();
  let r = await a('GET', '/api/me');
  need(r.data.signIn && r.data.player === null, 'A guest is somebody');
  need((await a('PUT', '/api/settings', { cars: '0' })).status === 401, 'A guest can save');
  r = await signIn(a, '1', 'a@x.test');
  need(r.status === 302 && /\/\?place=alberta$/.test(r.to), `After signing in: ${r.status} ${r.to} ${errors.join('\n')}`);
  r = await a('GET', '/api/me');
  need(r.data.player?.email === 'a@x.test' && !Object.keys(r.data.player.settings).length, 'Not signed in after signing in');
  need(
    (await a('PUT', '/api/settings', { cars: '0', language: 'lv' })).status === 200 && (await a('PUT', '/api/settings', { cars: '1' })).status === 200,
    'Settings are not saved',
  );
  r = await a('GET', '/api/me');
  need(r.data.player.settings.cars === '1' && r.data.player.settings.language === 'lv', 'Settings are not kept');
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
  const kept = JSON.stringify([await rows('user'), await rows('account'), await rows('session')]);
  for (const s of ['Real Name', 'face.jpg', 'google-key']) need(!kept.includes(s), `Keeps from Google: ${s}`);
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
  need(!(await rows('settings')).length, 'Settings of the deleted player are left');
  console.log('signing in, settings, signing out, deleting');
} catch (e) {
  quiet(e.message, errors.length ? '\n' + errors.join('\n') : '');
  process.exitCode = 1;
}
await vite.close();
process.exit();
