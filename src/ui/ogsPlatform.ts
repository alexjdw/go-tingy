import { challengeFor, randomToken } from '../ogs/pkce';

/** What differs between the web app and the Android app when signing in to OGS: this file is the web one (`ogsPlatform.native.ts`). */

/** The OGS client id, set when the app is built (`EXPO_PUBLIC_OGS_CLIENT_ID`); without it signing in is not offered. */
export const OGS_CLIENT_ID = process.env.EXPO_PUBLIC_OGS_CLIENT_ID ?? '';

const BASE = (process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '');
const SESSION = 'ogs.session.v1';

/** The address OGS sends the player back to; it has to be registered with OGS exactly like this. */
export const ogsRedirectUri = () => `${window.location.origin}${BASE}/ogs-callback`;

/** Signing in is offered when the build has what it needs. */
export const OGS_SIGN_IN_READY = OGS_CLIENT_ID !== '';

export { challengeFor, randomToken };

/** The kept session as written by `saveSession`, or null. */
export function loadSession(): string | null {
  try {
    return localStorage.getItem(SESSION);
  } catch {
    return null;
  }
}
export function saveSession(raw: string): void {
  localStorage.setItem(SESSION, raw);
}
export function clearSession(): void {
  localStorage.removeItem(SESSION);
}

/** The web goes to OGS in the same tab and is sent back to its own page, so this is only for the app. */
export async function openLogin(_url: string): Promise<string | null> {
  throw new Error('Signing in opens a page on the web');
}
