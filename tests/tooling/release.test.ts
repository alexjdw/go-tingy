import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { checkTag, versionCode } from '../../scripts/android-version';
import { parseAsset, parseRepo } from '../../scripts/release';

describe('release script helpers', () => {
  it('finds owner/repo in a GitHub remote', () => {
    assert.equal(parseRepo('https://github.com/alexjdw/go-tingy.git\n'), 'alexjdw/go-tingy');
    assert.equal(parseRepo('git@github.com:alexjdw/go-tingy.git'), 'alexjdw/go-tingy');
    assert.equal(parseRepo('https://example.com/x/y.git'), null);
  });

  it('reads name=source assets', () => {
    assert.deepEqual(parseAsset('a.apk=https://x/y.apk'), { name: 'a.apk', source: 'https://x/y.apk' });
    assert.deepEqual(parseAsset('a.apk=C:\\out\\a.apk'), { name: 'a.apk', source: 'C:\\out\\a.apk' });
    assert.equal(parseAsset('noequals'), null);
    assert.equal(parseAsset('dir/a.apk=x'), null);
    assert.equal(parseAsset('a.apk='), null);
  });
});

describe('release workflow', () => {
  it('releases the APK on a tag without signing secrets or the other platforms', () => {
    const yml = fs.readFileSync('.github/workflows/release.yml', 'utf8');
    assert.doesNotMatch(yml, /exit 1\r?\n\s+else\r?\n\s+echo "::warning::No signing secrets/);
    assert.equal(yml.match(/if: inputs\.all/g)?.length, 2);
    // every tag push builds: nothing waits for a manual run
    assert.doesNotMatch(yml, /gate|inputs\.force/);
    assert.match(yml, /!cancelled\(\).*needs\.android\.result == 'success'/);
  });

  // `expo prebuild --no-install` makes no .xcworkspace: CocoaPods does
  it('installs the pods before building for iOS', () => {
    const yml = fs.readFileSync('.github/workflows/release.yml', 'utf8');
    const pods = yml.indexOf('pod install --project-directory=ios');
    assert.ok(pods > yml.indexOf('expo prebuild --platform ios --no-install'));
    assert.ok(pods < yml.indexOf('xcodebuild -workspace'));
  });
});

describe('APK version', () => {
  it('has a versionCode that grows with the version', () => {
    assert.equal(versionCode('1.2.3'), 10203);
    assert.ok(versionCode('1.10.0') > versionCode('1.9.99'));
    assert.ok(versionCode('2.0.0') > versionCode('1.99.99'));
    assert.throws(() => versionCode('1.100.0'));
    assert.throws(() => versionCode('1.2'));
  });

  it('refuses a tag that is not the app version', () => {
    checkTag('v1.2.0', '1.2.0');
    assert.throws(() => checkTag('v1.2.0', '1.1.0'));
  });
});
