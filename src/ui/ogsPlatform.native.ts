import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { OGS_APP_LINK } from '../ogs/oauth';
import { b64url, tokenFromBytes } from '../ogs/pkce';

/** What differs between the web app and the Android app when signing in to OGS: this file is the app's (`ogsPlatform.ts` is the web's). */

/** The OGS client id, set when the app is built (`EXPO_PUBLIC_OGS_CLIENT_ID`); without it signing in is not offered. */
export const OGS_CLIENT_ID = process.env.EXPO_PUBLIC_OGS_CLIENT_ID ?? '';

/**
 * OGS cannot send the player back to the app (it takes only https addresses), so the app uses the web app's page,
 * `https://<owner>.github.io/<repo>/ogs-callback`, set when the app is built (`EXPO_PUBLIC_OGS_REDIRECT_URI`); that page opens
 * the app again (see `appLinkFor`).
 */
export const ogsRedirectUri = () => process.env.EXPO_PUBLIC_OGS_REDIRECT_URI ?? '';

export const OGS_SIGN_IN_READY = OGS_CLIENT_ID !== '' && ogsRedirectUri() !== '';

const SESSION = 'ogs.session.v1';

/** There is no `crypto` global in the app: the random bytes and the SHA-256 come from expo-crypto. */
export const randomToken = () => tokenFromBytes(Crypto.getRandomBytes(32));
export async function challengeFor(verifier: string): Promise<string> {
  const hash = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, new TextEncoder().encode(verifier));
  return b64url(new Uint8Array(hash));
}

// The session is read from the keystore once, then kept here: it is asked for on every render.
let memo: { raw: string | null } | null = null;

export function loadSession(): string | null {
  if (!memo) {
    try {
      memo = { raw: SecureStore.getItem(SESSION) };
    } catch {
      return null;
    }
  }
  return memo.raw;
}
export function saveSession(raw: string): void {
  SecureStore.setItem(SESSION, raw);
  memo = { raw };
}
export function clearSession(): void {
  memo = { raw: null };
  void SecureStore.deleteItemAsync(SESSION).catch(() => {});
}

/** Open OGS's sign-in in the browser; resolves with the app link it ends at, or null when the player closed it. */
export async function openLogin(url: string): Promise<string | null> {
  const r = await WebBrowser.openAuthSessionAsync(url, OGS_APP_LINK);
  return r.type === 'success' ? r.url : null;
}
