/**
 * Used by release.yml before `expo prebuild`: gives the APK a versionCode that grows with the version (Android will
 * not install a lower one over a higher one), and stops a tag build whose tag is not the app's version, which would
 * make installed apps offer an "update" forever.
 *
 *   npx tsx scripts/android-version.ts [tag]
 */
import fs from 'node:fs';
import { parseVersion } from '../src/update/check';

/** 1.2.3 -> 10203. Minor and patch must stay below 100. */
export function versionCode(version: string): number {
  const v = parseVersion(version);
  if (!v || v[1] > 99 || v[2] > 99) throw new Error(`Not a usable version: ${version}`);
  return v[0] * 10_000 + v[1] * 100 + v[2];
}

export function checkTag(tag: string, version: string) {
  if (tag !== `v${version}`) throw new Error(`Tag ${tag} does not match the version in app.json (${version})`);
}

function main() {
  const tag = process.argv[2];
  const config = JSON.parse(fs.readFileSync('app.json', 'utf8'));
  const { version } = config.expo;
  if (tag) checkTag(tag, version);
  config.expo.android.versionCode = versionCode(version);
  fs.writeFileSync('app.json', `${JSON.stringify(config, null, 2)}\n`);
  console.log(`Android ${version}, versionCode ${config.expo.android.versionCode}`);
}

if (/scripts[\\/]android-version\.ts$/.test(process.argv[1] ?? '')) main();
