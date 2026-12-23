/** The pure parts of signing in to OGS (OAuth2 authorization code with PKCE), the same for the web and the Android app. */

/** The scheme of the Android app (`app.json` > `expo.scheme`). */
export const OGS_APP_SCHEME = 'weiqioverstudy';

/** Where the app is opened when the web page hands a sign-in back to it. */
export const OGS_APP_LINK = `${OGS_APP_SCHEME}://ogs-callback`;

/**
 * OGS only sends the player back to an https address (a custom scheme cannot be registered with it), so the Android app signs in
 * with the same address as the web app, `<the web app>/ogs-callback`. Its page sees that the sign-in was started by the app, by
 * the `state` starting with this, and hands the answer to the app (`appLinkFor`).
 */
export const APP_STATE_PREFIX = 'app.';

/**
 * Where the web page at `/ogs-callback` sends the player on: the app's link with OGS's answer (only `code`, `state`, `error`
 * and `error_description`), when the sign-in was started by the app. Null for a sign-in started on the web.
 */
export function appLinkFor(search: string): string | null {
  const q = new URLSearchParams(queryOf(search));
  if (!q.get('state')?.startsWith(APP_STATE_PREFIX)) return null;
  const keep = new URLSearchParams();
  for (const k of ['code', 'state', 'error', 'error_description']) {
    const v = q.get(k);
    if (v !== null) keep.set(k, v);
  }
  return `${OGS_APP_LINK}?${keep}`;
}

/** The address that asks the player to sign in at OGS and come back to `redirectUri`. */
export function authorizeUrl(o: {
  base: string;
  clientId: string;
  redirectUri: string;
  state: string;
  challenge: string;
}): string {
  const q = new URLSearchParams({
    client_id: o.clientId,
    response_type: 'code',
    redirect_uri: o.redirectUri,
    scope: 'read write',
    state: o.state,
    code_challenge: o.challenge,
    code_challenge_method: 'S256',
  });
  return `${o.base}/oauth2/authorize/?${q}`;
}

/** The query of an address or of a page's `location.search`, without the `?` or a `#` part. */
export function queryOf(address: string): string {
  const q = address.includes('?')
    ? address.slice(address.indexOf('?') + 1)
    : address.startsWith('?')
      ? address.slice(1)
      : '';
  const hash = q.indexOf('#');
  return hash < 0 ? q : q.slice(0, hash);
}

/**
 * The code OGS sent back, after checking that the player was really sent by this sign-in: the `state` has to be the one that
 * was asked for. Throws a message for the player when OGS reported an error or the answer does not match.
 */
export function codeFromRedirect(address: string, state: string | undefined): string {
  const q = new URLSearchParams(queryOf(address));
  if (q.get('error')) throw new Error(q.get('error_description') || 'OGS sign-in was cancelled');
  const code = q.get('code');
  if (!state || !code || q.get('state') !== state) throw new Error('The OGS sign-in did not match. Try again');
  return code;
}

/** The body that trades the code for a token. */
export const tokenForm = (o: { code: string; redirectUri: string; clientId: string; verifier: string }) =>
  new URLSearchParams({
    grant_type: 'authorization_code',
    code: o.code,
    redirect_uri: o.redirectUri,
    client_id: o.clientId,
    code_verifier: o.verifier,
  });

/** A token OGS gave and the account it belongs to, as kept on the device. */
export interface OgsSession {
  token: string;
  username: string;
  /** when the token runs out (ms) */
  expiresAt: number;
}

/** What OGS answered to the token request, as a session. Throws when it gave no token. */
export function sessionFromToken(
  body: { access_token?: unknown; expires_in?: unknown },
  username: string,
  now: number,
): OgsSession {
  if (typeof body.access_token !== 'string') throw new Error('OGS did not give a sign-in. Try again');
  const lasts = typeof body.expires_in === 'number' && body.expires_in > 0 ? body.expires_in : 86_400;
  return { token: body.access_token, username, expiresAt: now + lasts * 1000 };
}

/** Read a kept session: null when it is missing, damaged, or runs out within a minute (so a token is never used as it expires). */
export function parseSession(raw: string | null, now: number): OgsSession | null {
  try {
    const v = JSON.parse(raw ?? 'null') as Partial<OgsSession> | null;
    const ok = v && typeof v.token === 'string' && typeof v.username === 'string' && typeof v.expiresAt === 'number';
    return ok && v.expiresAt! - 60_000 > now ? (v as OgsSession) : null;
  } catch {
    return null;
  }
}
