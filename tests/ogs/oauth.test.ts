import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  APP_STATE_PREFIX,
  OGS_APP_LINK,
  OGS_APP_SCHEME,
  appLinkFor,
  authorizeUrl,
  codeFromRedirect,
  parseSession,
  queryOf,
  sessionFromToken,
  tokenForm,
} from '../../src/ogs/oauth';

test('the app link uses the scheme in app.json', () => {
  const app = JSON.parse(readFileSync('app.json', 'utf8')) as { expo: { scheme?: string } };
  assert.equal(app.expo.scheme, OGS_APP_SCHEME);
  assert.equal(OGS_APP_LINK, 'weiqioverstudy://ogs-callback');
});

test('the web page hands an answer to the app only for a sign-in the app started', () => {
  const back = appLinkFor(`?code=K&state=${APP_STATE_PREFIX}xyz&junk=1`);
  assert.equal(back, 'weiqioverstudy://ogs-callback?code=K&state=app.xyz');
  assert.equal(appLinkFor('?code=K&state=webstate'), null);
  assert.equal(appLinkFor(''), null);
  // an error is handed over too, with its words, and nothing else of the page's address
  const err = new URL(appLinkFor('?error=access_denied&error_description=No+thanks&state=app.x&evil=//a')!);
  assert.equal(err.searchParams.get('error_description'), 'No thanks');
  assert.equal(err.searchParams.get('evil'), null);
});

test('the authorize address carries the client, the redirect, the state and the PKCE challenge', () => {
  const u = new URL(
    authorizeUrl({
      base: 'https://online-go.com',
      clientId: 'abc',
      redirectUri: 'https://x.github.io/r/ogs-callback',
      state: 's1',
      challenge: 'c1',
    }),
  );
  assert.equal(u.origin + u.pathname, 'https://online-go.com/oauth2/authorize/');
  assert.equal(u.searchParams.get('client_id'), 'abc');
  assert.equal(u.searchParams.get('redirect_uri'), 'https://x.github.io/r/ogs-callback');
  assert.equal(u.searchParams.get('response_type'), 'code');
  assert.equal(u.searchParams.get('state'), 's1');
  assert.equal(u.searchParams.get('code_challenge'), 'c1');
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
});

test('queryOf reads the query of an address, of a location.search, and ignores a hash', () => {
  assert.equal(queryOf('weiqioverstudy://ogs-callback?code=a&state=b'), 'code=a&state=b');
  assert.equal(queryOf('?code=a'), 'code=a');
  assert.equal(queryOf('weiqioverstudy://ogs-callback?code=a#x'), 'code=a');
  assert.equal(queryOf('weiqioverstudy://ogs-callback'), '');
});

test('the code is taken only when the state matches', () => {
  assert.equal(codeFromRedirect('weiqioverstudy://ogs-callback?code=K&state=s1', 's1'), 'K');
  assert.equal(codeFromRedirect('?code=K&state=s1', 's1'), 'K');
  assert.throws(() => codeFromRedirect('weiqioverstudy://ogs-callback?code=K&state=other', 's1'), /did not match/);
  assert.throws(() => codeFromRedirect('weiqioverstudy://ogs-callback?code=K', 's1'), /did not match/);
  assert.throws(() => codeFromRedirect('weiqioverstudy://ogs-callback?state=s1', 's1'), /did not match/);
  assert.throws(() => codeFromRedirect('?code=K&state=s1', undefined), /did not match/);
});

test('an error from OGS is passed on in its own words, or as cancelled', () => {
  assert.throws(
    () => codeFromRedirect('x://y?error=access_denied&error_description=No+thanks&state=s', 's'),
    /No thanks/,
  );
  assert.throws(() => codeFromRedirect('x://y?error=access_denied&state=s', 's'), /cancelled/);
});

test('the token request has no secret, and carries the verifier', () => {
  const f = tokenForm({ code: 'K', redirectUri: 'https://x.github.io/r/ogs-callback', clientId: 'abc', verifier: 'v' });
  assert.equal(f.get('grant_type'), 'authorization_code');
  assert.equal(f.get('code_verifier'), 'v');
  assert.equal(f.get('client_id'), 'abc');
  assert.equal(f.get('redirect_uri'), 'https://x.github.io/r/ogs-callback');
  assert.equal(f.get('client_secret'), null);
});

test('a session lasts as long as OGS said, a day if it said nothing, and needs a token', () => {
  assert.deepEqual(sessionFromToken({ access_token: 't', expires_in: 100 }, 'ann', 1000), {
    token: 't',
    username: 'ann',
    expiresAt: 101_000,
  });
  assert.equal(sessionFromToken({ access_token: 't' }, 'ann', 0).expiresAt, 86_400_000);
  assert.throws(() => sessionFromToken({}, 'ann', 0), /did not give/);
});

test('a kept session is used until a minute before it runs out; damaged ones are ignored', () => {
  const s = JSON.stringify({ token: 't', username: 'ann', expiresAt: 200_000 });
  assert.equal(parseSession(s, 100_000)?.username, 'ann');
  assert.equal(parseSession(s, 140_001), null);
  assert.equal(parseSession(null, 0), null);
  assert.equal(parseSession('{oops', 0), null);
  assert.equal(parseSession(JSON.stringify({ token: 't' }), 0), null);
});
