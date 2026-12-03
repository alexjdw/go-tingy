/**
 * `npm run test:web`: builds the web app once and runs the browser tests against that build, a few files at once.
 * `npm run test:web -- collections layout` runs only those files.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findChrome } from './lib/chrome';
import { buildWeb } from './lib/web';
import { pickWebFiles } from './lib/webFiles';

const FILES_AT_ONCE = 4;

const files = pickWebFiles(fs.readdirSync('tests/web'), process.argv.slice(2));
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'go-web-'));
let status = 1;
try {
  const start = Date.now();
  // without Chrome every test is skipped, so there is nothing to build
  if (findChrome()) {
    buildWeb(outDir);
    console.log(`Built the web app in ${((Date.now() - start) / 1000).toFixed(1)}s`);
  }
  const run = spawnSync(
    process.execPath,
    [
      '--import',
      'tsx',
      '--test',
      `--test-concurrency=${FILES_AT_ONCE}`,
      '--test-timeout=300000',
      ...files.map((f) => `tests/web/${f}`),
    ],
    { stdio: 'inherit', env: { ...process.env, ...(findChrome() ? { WEB_BUILD: outDir } : {}) } },
  );
  status = run.status ?? 1;
  console.log(`Browser tests took ${((Date.now() - start) / 1000).toFixed(0)}s in all`);
} finally {
  fs.rmSync(outDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
process.exitCode = status;
