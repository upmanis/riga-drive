import { auth, ready, type Env } from './auth';
import { readSettings, writeSettings } from './settings';
import { addStats, readDistances } from './stats';
// The part of the site that runs on the server, see "Accounts" in README.md. Cloudflare sends only /api/ here, and addresses for which there is no
// file; the game itself is files.
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** Cloudflare knows the country from the internet address. Only this yes or no goes to the game, for its first language; nothing is kept. */
const fromLatvia = (q: Request) => (q as Request & { cf?: { country?: string } }).cf?.country === 'LV';

/**
 * What the game asks once per visit: whether one can sign in here, whether the visitor is in Latvia, who is playing, that player's settings and
 * how far they have come.
 */
async function me(q: Request, env: Env) {
  const latvia = fromLatvia(q);
  if (!ready(env)) return json({ signIn: false, latvia, player: null });
  const s = await auth(env).api.getSession({ headers: q.headers, returnHeaders: true }),
    who = s.response?.user,
    name = who?.name || null, // empty for who has not signed in since names are kept
    [settings, distances] = who ? await Promise.all([readSettings(env.DB, who.id), readDistances(env.DB, who.id)]) : [],
    r = json({ signIn: true, latvia, player: who ? { id: who.id, name, email: who.email, settings, distances } : null });
  for (const c of s.headers.getSetCookie()) r.headers.append('Set-Cookie', c);
  return r; // the visit makes the sign-in last longer
}

/** what Better Auth offers and the game uses; the rest stays shut, such as linking accounts, which would keep keys from Google */
const SIGN = ['POST /api/auth/sign-in/social', 'GET /api/auth/callback/google', 'POST /api/auth/sign-out'];

/** The body, or null if it is longer than that many bytes. */
async function short(q: Request, most: number): Promise<string | null> {
  if (+(q.headers.get('Content-Length') ?? 0) > most) return null;
  const from = q.body?.getReader(),
    text = new TextDecoder();
  let n = 0,
    all = '';
  for (;;) {
    const part = await from?.read();
    if (!part || part.done) return all;
    n += part.value.length;
    if (n > most) {
      await from!.cancel();
      return null;
    }
    all += text.decode(part.value, { stream: true });
  }
}

async function answer(q: Request, env: Env): Promise<Response> {
  const { pathname: path } = new URL(q.url),
    what = `${q.method} ${path}`;
  if (what === 'GET /api/me') return me(q, env);
  if (!path.startsWith('/api/') || !ready(env)) return json({ error: 'Not found' }, 404);
  if (SIGN.includes(what)) return auth(env).handler(q);
  if (!['PUT /api/settings', 'POST /api/stats', 'DELETE /api/me'].includes(what)) return json({ error: 'Not found' }, 404);
  // another site must not change anything in the player's name
  if (q.headers.get('Origin') !== new URL(env.SITE).origin) return json({ error: 'Wrong origin' }, 403);
  const s = await auth(env).api.getSession({ headers: q.headers, returnHeaders: true }),
    id = s.response?.user.id;
  if (!id) return json({ error: 'Not signed in' }, 401);
  // a tab that was open before somebody else signed in must not change or delete that player
  if (q.headers.get('X-Player') !== id) return json({ error: 'Somebody else is signed in' }, 409);
  if (what === 'DELETE /api/me') {
    // everything that is known about the player
    await env.DB.batch([
      ...['plays', 'stats', 'settings', 'session', 'account'].map(t => env.DB.prepare(`delete from "${t}" where "userId" = ?`).bind(id)),
      env.DB.prepare('delete from "user" where "id" = ?').bind(id),
    ]);
    return json({ ok: true });
  }
  const body = await short(q, 1000);
  if (body === null) return json({ error: 'Too long' }, 413);
  let given: unknown = null;
  try {
    given = JSON.parse(body);
  } catch {
    /* the next lines say so */
  }
  const stats = what === 'POST /api/stats',
    wrong = await (stats ? addStats : writeSettings)(env.DB, id, given),
    // the report is stored by now: an error here must not make the game send it again
    distances = stats && !wrong ? await readDistances(env.DB, id).catch(e => (console.error(e), null)) : undefined,
    r = wrong ? json({ error: wrong }, 400) : json({ ok: true, distances });
  for (const c of s.headers.getSetCookie()) r.headers.append('Set-Cookie', c); // as in me()
  return r;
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
