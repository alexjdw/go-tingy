import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CHECK_EVERY_MS, checkForUpdate, isNewer, parseCache, releaseApk } from '../../src/update/check';

const REPO = 'me/app';
const apk = (v: string) => `https://github.com/${REPO}/releases/download/v${v}/app-${v}.apk`;
const release = (v: string, url = apk(v)) => ({
  tag_name: `v${v}`,
  assets: [
    { name: 'setup.exe', browser_download_url: `https://github.com/${REPO}/releases/download/v${v}/setup.exe` },
    { name: `app-${v}.apk`, browser_download_url: url },
  ],
});
const answering = (json: unknown, ok = true) => {
  const asked: string[] = [];
  const fetch = async (url: string) => {
    asked.push(url);
    return { ok, json: async () => json };
  };
  return { asked, fetch };
};

describe('app update check', () => {
  it('compares versions by number, not by text', () => {
    assert.equal(isNewer('1.10.0', '1.9.9'), true);
    assert.equal(isNewer('v2.0.0', '1.99.99'), true);
    assert.equal(isNewer('1.1.0', '1.1.0'), false);
    assert.equal(isNewer('1.0.9', '1.1.0'), false);
    assert.equal(isNewer('1.2.0-beta', '1.1.0'), false);
    assert.equal(isNewer('1.2.0', ''), false);
  });

  it("takes only an APK from the repository's own releases", () => {
    assert.deepEqual(releaseApk(release('1.2.0'), REPO), { version: '1.2.0', url: apk('1.2.0') });
    assert.equal(releaseApk(release('1.2.0', 'https://evil.example/app.apk'), REPO), null);
    assert.equal(releaseApk({ tag_name: 'v1.2.0', assets: [] }, REPO), null);
    assert.equal(releaseApk({ message: 'Not Found' }, REPO), null);
    assert.equal(releaseApk(null, REPO), null);
  });

  it('offers a newer release and remembers it', async () => {
    const g = answering(release('1.2.0'));
    const r = await checkForUpdate({ repo: REPO, current: '1.1.0', cache: null, now: 5, fetch: g.fetch });
    assert.equal(r.update?.version, '1.2.0');
    assert.deepEqual(g.asked, ['https://api.github.com/repos/me/app/releases/latest']);
    assert.deepEqual(parseCache(JSON.stringify(r.cache)), r.cache);
  });

  it('asks at most once a day, and stops offering a version once it is installed', async () => {
    const cache = { at: 1000, latest: { version: '1.2.0', url: apk('1.2.0') } };
    const g = answering(release('1.3.0'));
    const soon = { repo: REPO, cache, now: 1000 + CHECK_EVERY_MS - 1, fetch: g.fetch };
    assert.equal((await checkForUpdate({ ...soon, current: '1.1.0' })).update?.version, '1.2.0');
    assert.equal((await checkForUpdate({ ...soon, current: '1.2.0' })).update, null);
    assert.equal(g.asked.length, 0);
    const later = await checkForUpdate({ ...soon, current: '1.2.0', now: 1000 + CHECK_EVERY_MS });
    assert.equal(later.update?.version, '1.3.0');
  });

  it('keeps what it knew when GitHub cannot be reached', async () => {
    const cache = { at: 0, latest: { version: '1.2.0', url: apk('1.2.0') } };
    const base = { repo: REPO, current: '1.1.0', cache, now: CHECK_EVERY_MS * 3 };
    const offline = await checkForUpdate({ ...base, fetch: () => Promise.reject(new Error('offline')) });
    assert.equal(offline.update?.version, '1.2.0');
    assert.equal(offline.cache, cache);
    const limited = await checkForUpdate({ ...base, fetch: answering({}, false).fetch });
    assert.equal(limited.cache, cache);
  });

  it('ignores a damaged cache', () => {
    assert.equal(parseCache('{'), null);
    assert.equal(parseCache('{"latest":null}'), null);
    assert.deepEqual(parseCache('{"at":1,"latest":{"version":2}}'), { at: 1, latest: null });
  });
});
