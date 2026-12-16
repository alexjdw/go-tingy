import { Platform } from 'react-native';
import { OGS_URL, whoAmI } from '../ogs/api';
import { challengeFor, randomToken } from '../ogs/pkce';
import { ogsFetch } from './ogsFetch';

/**
 * Signing in to OGS (online-go.com) from the web build: OAuth2 authorization code with PKCE, which needs only a public
 * client id (no secret; register the app at https://online-go.com/oauth2/applications/ as a public client, with the redirect
 * address `<the app's address>/ogs-callback`). The id is set when the app is built (`EXPO_PUBLIC_OGS_CLIENT_ID`); without it
 * Importing from OGS still works (reading puzzles needs no account) but Send to OGS is hidden.
 *
 * The player signs in with the OGS account they already have: OGS shows its own sign-in page (and skips it when they are already
 * signed in to OGS in this browser), so the app never sees an OGS password. The access token lasts 30 days. It is kept in this
 * browser's local storage until it runs out or the player signs out, so they are not sent to OGS again for every visit; it is only
 * ever sent to online-go.com in an Authorization header, and signing out revokes it.
 */
export const OGS_CLIENT_ID = process.env.EXPO_PUBLIC_OGS_CLIENT_ID ?? '';
export const ogsAvailable = Platform.OS === 'web' && OGS_CLIENT_ID !== '';

const BASE = (process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '');
const PENDING = 'ogs.pkce';
const SESSION = 'ogs.session.v1';

/** The address OGS sends the player back to; it has to be registered exactly like this. */
export const ogsRedirectUri = () => `${window.location.origin}${BASE}/ogs-callback`;

export interface OgsSession {
  token: string;
  username: string;
  /** when the token runs out (ms) */
  expiresAt: number;
}

export function ogsSession(): OgsSession | null {
  if (Platform.OS !== 'web') return null;
  try {
    const v = JSON.parse(localStorage.getItem(SESSION) ?? 'null') as Partial<OgsSession> | null;
    const ok = v && typeof v.token === 'string' && typeof v.username === 'string' && typeof v.expiresAt === 'number';
    // a minute early, so that a token is never used just as it runs out
    return ok && v.expiresAt! - 60_000 > Date.now() ? (v as OgsSession) : null;
  } catch {
    return null;
  }
}

/** Go to OGS to sign in; the player comes back to `/ogs-callback`. */
export async function startOgsLogin(): Promise<void> {
  const verifier = randomToken();
  const state = randomToken();
  sessionStorage.setItem(PENDING, JSON.stringify({ verifier, state }));
  const q = new URLSearchParams({
    client_id: OGS_CLIENT_ID,
    response_type: 'code',
    redirect_uri: ogsRedirectUri(),
    scope: 'read write',
    state,
    code_challenge: await challengeFor(verifier),
    code_challenge_method: 'S256',
  });
  window.location.assign(`${OGS_URL}/oauth2/authorize/?${q}`);
}

/** The player came back from OGS (`search` is the address's query): check it, trade the code for a token and keep it. */
export async function finishOgsLogin(search: string): Promise<OgsSession> {
  const q = new URLSearchParams(search);
  const saved = (() => {
    try {
      return JSON.parse(sessionStorage.getItem(PENDING) ?? 'null') as { verifier: string; state: string } | null;
    } catch {
      return null;
    }
  })();
  sessionStorage.removeItem(PENDING);
  if (q.get('error')) throw new Error(q.get('error_description') || 'OGS sign-in was cancelled');
  const code = q.get('code');
  if (!saved || !code || q.get('state') !== saved.state) throw new Error('The OGS sign-in did not match. Try again');
  const res = await fetch(`${OGS_URL}/oauth2/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: ogsRedirectUri(),
      client_id: OGS_CLIENT_ID,
      code_verifier: saved.verifier,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: unknown; expires_in?: unknown };
  if (!res.ok || typeof body.access_token !== 'string') throw new Error('OGS did not give a sign-in. Try again');
  const username = await whoAmI(ogsFetch, body.access_token);
  const lasts = typeof body.expires_in === 'number' && body.expires_in > 0 ? body.expires_in : 86_400;
  const session = { token: body.access_token, username, expiresAt: Date.now() + lasts * 1000 };
  localStorage.setItem(SESSION, JSON.stringify(session));
  return session;
}

/** Forget the sign-in, and ask OGS to end it too (if that fails the token still runs out by itself). */
export async function signOutOgs(): Promise<void> {
  const s = ogsSession();
  localStorage.removeItem(SESSION);
  if (!s) return;
  try {
    await ogsFetch(`${OGS_URL}/oauth2/revoke_token/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: s.token, client_id: OGS_CLIENT_ID }),
    });
  } catch {
    // offline: nothing more to do
  }
}
