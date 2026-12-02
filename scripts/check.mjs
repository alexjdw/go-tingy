/**
 * `npm run check`: typecheck, lint, format check and tests, all at once, reusing caches in node_modules/.cache so a
 * repeat run only redoes what changed. `--full` ignores the caches (use it before a release: with type-aware rules, the
 * lint cache can miss an error that a change in another file causes).
 */
import { spawn } from 'node:child_process';
import path from 'node:path';

const full = process.argv.includes('--full');
const cache = 'node_modules/.cache';
const bin = (pkg, file) => path.join('node_modules', pkg, file);
const cached = (args) => (full ? [] : args);

const steps = {
  typecheck: [
    bin('typescript', 'bin/tsc'),
    '--noEmit',
    ...cached(['--incremental', '--tsBuildInfoFile', `${cache}/tsc.tsbuildinfo`]),
  ],
  lint: [
    bin('eslint', 'bin/eslint.js'),
    '.',
    ...cached(['--cache', '--cache-strategy', 'content', '--cache-location', `${cache}/eslint/`]),
  ],
  format: [bin('prettier', 'bin/prettier.cjs'), '--check', '.', ...cached(['--cache', '--cache-strategy', 'content'])],
  tests: ['--import', 'tsx', '--test', 'tests/**/*.test.ts'],
};

const seconds = (since) => `${((Date.now() - since) / 1000).toFixed(1)}s`;

function run(name, args) {
  const start = Date.now();
  return new Promise((done) => {
    const child = spawn(process.execPath, args, { env: { ...process.env, FORCE_COLOR: '0' } });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('close', (code) => {
      const ok = code === 0;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} (${seconds(start)})`);
      done({ name, ok, output });
    });
  });
}

const start = Date.now();
const results = await Promise.all(Object.entries(steps).map(([name, args]) => run(name, args)));
const failed = results.filter((r) => !r.ok);
// only failures are printed, one step after another so their output does not interleave
for (const f of failed) console.log(`\n===== ${f.name} =====\n${f.output}`);
console.log(`${failed.length ? `${failed.length} failed` : 'all passed'} in ${seconds(start)}`);
process.exitCode = failed.length ? 1 : 0;
