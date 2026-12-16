/** PKCE (RFC 7636) for signing in to OGS from a page that cannot keep a client secret. Pure TS. */

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

/** A random string for the code verifier or the state: 32 random bytes, URL-safe (43 characters). */
export const randomToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

/** The challenge for a verifier: its SHA-256 hash, URL-safe base64 without padding. */
export async function challengeFor(verifier: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return b64url(new Uint8Array(hash));
}
