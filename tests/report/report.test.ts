import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { describeError, issueUrl, reportBody, reportTitle, scrub } from '../../src/domain/report/report';
import { OgsError } from '../../src/ogs/api';

const input = (error: unknown) => ({ where: 'OGS sync', error, version: '1.3.1', platform: 'android' });

describe('scrub', () => {
  it('takes out tokens, codes and keys', () => {
    assert.equal(scrub('Authorization: Bearer abc.def-123'), 'Authorization: Bearer <removed>');
    assert.equal(scrub('GET /cb?code=XYZ123&state=app.q'), 'GET /cb?code=<removed>&state=<removed>');
    assert.equal(scrub('{"access_token":"s3cret"}'), '{"access_token":"<removed>"}');
    assert.ok(!scrub(`key ${'a'.repeat(40)}`).includes('aaaa'));
  });

  it('takes out emails and the name in a file path', () => {
    assert.equal(scrub('mail me at a.b@example.com'), 'mail me at <email>');
    assert.equal(scrub('at C:\\Users\\Alex\\app\\x.js:1'), 'at C:\\Users\\<user>\\app\\x.js:1');
    assert.equal(scrub('at /home/alex/app/x.js:1'), 'at /home/<user>/app/x.js:1');
  });

  it('leaves an ordinary message alone', () => {
    assert.equal(scrub('Could not reach OGS (are you online?)'), 'Could not reach OGS (are you online?)');
  });
});

describe('describeError', () => {
  it('reads an Error, a string and anything else', () => {
    assert.equal(describeError(new TypeError('bad')).name, 'TypeError');
    assert.equal(describeError('plain').message, 'plain');
    assert.equal(describeError({ a: 1 }).message, '{"a":1}');
    assert.equal(describeError(undefined).message, 'undefined');
  });

  it('says what is underneath an error that wraps another', () => {
    const e = new OgsError('Could not reach OGS (are you online?)', undefined, new TypeError('Network request failed'));
    assert.match(describeError(e).message, /Caused by TypeError: Network request failed/);
  });
});

describe('the report', () => {
  const err = new Error('boom code=SECRET');
  it('has where, app, the error and a trace, all cleaned', () => {
    const body = reportBody(input(err));
    assert.match(body, /\*\*Where:\*\* OGS sync/);
    assert.match(body, /1\.3\.1 on android/);
    assert.match(body, /boom code=<removed>/);
    assert.ok(!body.includes('SECRET'));
  });

  it('has a short one-line title', () => {
    const t = reportTitle(input(new Error('x\n'.repeat(200))));
    assert.ok(t.length <= 100 && !t.includes('\n'));
    assert.match(t, /^OGS sync: Error: x/);
  });
});

describe('issueUrl', () => {
  it('opens a new issue in the repository with the text filled in', () => {
    const u = new URL(issueUrl('o/r', 'T', 'a b'));
    assert.equal(u.origin + u.pathname, 'https://github.com/o/r/issues/new');
    assert.equal(u.searchParams.get('title'), 'T');
    assert.equal(u.searchParams.get('body'), 'a b');
  });

  it('cuts a long trace so the address stays usable', () => {
    const u = issueUrl('o/r', 'T', 'line of a long trace\n'.repeat(2000));
    assert.ok(u.length <= 6000, String(u.length));
    assert.ok(new URL(u).searchParams.get('body')!.endsWith('…'));
  });
});
