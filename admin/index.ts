import type { Database } from '../worker/auth';
import { admin, type Access } from './access';
import { RANGES, email, overview, players } from './numbers';
// The admin pages, a Worker of its own at an address of its own, see "Player stats" in README.md. It only reads the database of the game.
interface Env extends Access {
  DB: Database;
  ASSETS: { fetch(q: Request): Promise<Response> };
}
const SAFE = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex',
};
const json = (body: unknown, status = 200) => Response.json(body, { status });

async function answer(q: Request, env: Env): Promise<Response> {
  const who = await admin(q, env); // before anything else, the page itself too
  if (!who) return new Response('No entry', { status: 403 });
  if (q.method !== 'GET') return json({ error: 'Only for reading' }, 405);
  const { pathname: path, searchParams: asks } = new URL(q.url);
  if (path === '/api/overview') {
    const days = +(asks.get('days') ?? 30);
    return RANGES.includes(days) ? json({ who, ...(await overview(env.DB, days)) }) : json({ error: 'No such range' }, 400);
  }
  if (path === '/api/players') {
    const from = +(asks.get('from') ?? 0);
    return Number.isSafeInteger(from) && from >= 0 ? json(await players(env.DB, asks.get('sort') ?? '', from)) : json({ error: 'No such place' }, 400);
  }
  if (path === '/api/email') {
    const r = await email(env.DB, asks.get('id') ?? '');
    return r ? json(r) : json({ error: 'No such player' }, 404);
  }
  return path.startsWith('/api/') ? json({ error: 'Not found' }, 404) : env.ASSETS.fetch(q);
}

export default {
  async fetch(q: Request, env: Env) {
    let r: Response;
    try {
      r = await answer(q, env);
    } catch (e) {
      console.error(e);
      r = json({ error: 'Something went wrong' }, 500);
    }
    r = new Response(r.body, r);
    for (const [k, v] of Object.entries(SAFE)) r.headers.set(k, v);
    return r;
  },
};
