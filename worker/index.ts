import { auth, ready, type Env } from './auth';
import { readSettings, writeSettings } from './settings';
// The part of the site that runs on the server, see "Accounts" in README.md. Cloudflare sends only /api/ here, and addresses for which there is no
// file; the game itself is files.
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** What the game asks once per visit: whether one can sign in here, who is playing, and that player's settings. */
async function me(q: Request, env: Env) {
  if (!ready(env)) return json({ signIn: false, player: null });
  const s = await auth(env).api.getSession({ headers: q.headers, returnHeaders: true }),
    who = s.response?.user,
    r = json({ signIn: true, player: who ? { email: who.email, settings: await readSettings(env.DB, who.id) } : null });
  for (const c of s.headers.getSetCookie()) r.headers.append('Set-Cookie', c);
  return r; // the visit makes the sign-in last longer
}

async function answer(q: Request, env: Env): Promise<Response> {
  const { pathname: path } = new URL(q.url),
    what = `${q.method} ${path}`;
  if (what === 'GET /api/me') return me(q, env);
  if (!path.startsWith('/api/') || !ready(env)) return json({ error: 'Not found' }, 404);
  if (path.startsWith('/api/auth/')) return auth(env).handler(q);
  if (what !== 'PUT /api/settings' && what !== 'DELETE /api/me') return json({ error: 'Not found' }, 404);
  // another site must not change anything in the player's name
  if (q.headers.get('Origin') !== new URL(env.SITE).origin) return json({ error: 'Wrong origin' }, 403);
  const s = await auth(env).api.getSession({ headers: q.headers });
  if (!s) return json({ error: 'Not signed in' }, 401);
  const id = s.user.id;
  if (what === 'DELETE /api/me') {
    // everything that is known about the player
    await env.DB.batch([
      ...['settings', 'session', 'account'].map(t => env.DB.prepare(`delete from "${t}" where "userId" = ?`).bind(id)),
      env.DB.prepare('delete from "user" where "id" = ?').bind(id),
    ]);
    return json({ ok: true });
  }
  if (+(q.headers.get('Content-Length') ?? 0) > 1000) return json({ error: 'Too long' }, 413);
  const wrong = await writeSettings(env.DB, id, await q.json().catch(() => null));
  return wrong ? json({ error: wrong }, 400) : json({ ok: true });
}

export default {
  async fetch(q: Request, env: Env) {
    try {
      return await answer(q, env);
    } catch (e) {
      console.error(e);
      return json({ error: 'Something went wrong' }, 500);
    }
  },
};
