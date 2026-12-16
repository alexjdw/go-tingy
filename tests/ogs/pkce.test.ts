import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { challengeFor, randomToken } from '../../src/ogs/pkce';

describe('PKCE', () => {
  it('makes the challenge the RFC 7636 way (its own example)', async () => {
    assert.equal(
      await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });
  it('makes long, URL-safe, different tokens', () => {
    const a = randomToken();
    assert.match(a, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(a, randomToken());
  });
});
