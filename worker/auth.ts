import { betterAuth } from 'better-auth';
/** the little of Cloudflare's D1 that is used here */
export interface Statement {
  bind(...v: unknown[]): Statement;
  all<T>(): Promise<{ results: T[] }>;
}
export interface Database {
  prepare(sql: string): Statement;
  batch(s: Statement[]): Promise<unknown>;
}
/** SITE is in wrangler.jsonc; the three others are set once per copy, see "Accounts" in README.md */
export interface Env {
  DB: Database;
  SITE: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  BETTER_AUTH_SECRET?: string;
}
const DAY = 86400;

/** Without its secrets a copy of the site works as before, only nobody can sign in. */
export const ready = (e: Env) => !!(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET && (e.BETTER_AUTH_SECRET?.length ?? 0) >= 32);

const make = (env: Env) =>
  betterAuth({
    baseURL: env.SITE,
    secret: env.BETTER_AUTH_SECRET,
    database: env.DB as never,
    telemetry: { enabled: false },
    // Google is asked for the address only, and of what it sends no more than needed is kept: no name, picture or keys to the Google account, and
    // not from where somebody plays
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID!,
        clientSecret: env.GOOGLE_CLIENT_SECRET!,
        disableDefaultScope: true,
        scope: ['openid', 'email'],
        prompt: 'select_account',
        mapProfileToUser: () => ({ name: 'Player', image: undefined }),
      },
    },
    onAPIError: { errorURL: `${env.SITE}/?signin=failed` }, // back to the game, also when the sign-in was left open too long
    account: { updateAccountOnSignIn: false },
    session: { expiresIn: 60 * DAY, updateAge: 7 * DAY },
    databaseHooks: {
      account: { create: { before: async a => ({ data: { ...a, accessToken: null, refreshToken: null, idToken: null } }) } },
      session: { create: { before: async s => ({ data: { ...s, ipAddress: null, userAgent: null } }) } },
    },
  });
let made: { env: Env; auth: ReturnType<typeof make> } | null = null;
export const auth = (env: Env) => (made?.env === env ? made : (made = { env, auth: make(env) })).auth;
