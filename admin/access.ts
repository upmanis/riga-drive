import { createRemoteJWKSet, jwtVerify } from 'jose';
// Who may see the admin pages is decided by Cloudflare Access, which asks for a login before anything reaches this Worker. Here its signed pass is
// checked once more: should Access ever be switched off or left out for an address, nobody gets in.
export interface Access {
  /** the team, as in https://TEAM.cloudflareaccess.com */ ACCESS_TEAM?: string;
  /** "Application Audience (AUD) Tag" of the application in Access */ ACCESS_AUD?: string;
}
let keys: { site: string; get: ReturnType<typeof createRemoteJWKSet> } | null = null;

/** The address of whoever is asking, or null if they may not see anything. */
export async function admin(q: Request, env: Access): Promise<string | null> {
  const pass = q.headers.get('Cf-Access-Jwt-Assertion');
  if (!pass || !env.ACCESS_AUD || !/^[a-z0-9-]+$/.test(env.ACCESS_TEAM ?? '')) return null;
  const site = `https://${env.ACCESS_TEAM}.cloudflareaccess.com`;
  if (keys?.site !== site) keys = { site, get: createRemoteJWKSet(new URL(`${site}/cdn-cgi/access/certs`)) };
  try {
    const { payload } = await jwtVerify(pass, keys.get, { issuer: site, audience: env.ACCESS_AUD, algorithms: ['RS256'], requiredClaims: ['exp'] });
    return typeof payload.email === 'string' && payload.email ? payload.email : null; // machines with a service token have none
  } catch (e) {
    console.warn('Pass refused:', (e as Error).message);
    return null;
  }
}
