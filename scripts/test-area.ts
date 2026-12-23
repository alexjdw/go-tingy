/**
 * `npm run test:area -- study ogs`: the unit tests and browser tests of those feature areas only (see
 * scripts/lib/testAreas.ts). `--unit` skips the browser tests. With no area it lists them.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { AREAS, pickAreas } from './lib/testAreas';

const args = process.argv.slice(2);
const unitOnly = args.includes('--unit');
const names = args.filter((a) => !a.startsWith('--'));

if (!names.length) {
  for (const [name, a] of Object.entries(AREAS)) console.log(`${name.padEnd(9)} ${a.about}`);
  console.log('\nnpm run test:area -- <area...> [--unit]');
} else {
  const chosen = pickAreas(names).map(([, a]) => a);
  const units = [...new Set(chosen.flatMap((a) => a.unit))].flatMap((d) =>
    fs
      .readdirSync(`tests/${d}`)
      .filter((f) => f.endsWith('.test.ts'))
      .map((f) => `tests/${d}/${f}`),
  );
  const web = [...new Set(chosen.flatMap((a) => a.web))];
  let status = 0;
  if (units.length) {
    status = spawnSync(process.execPath, ['--import', 'tsx', '--test', ...units], { stdio: 'inherit' }).status ?? 1;
  }
  if (!unitOnly && web.length && status === 0) {
    const tsx = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/test-web.ts', ...web], { stdio: 'inherit' });
    status = tsx.status ?? 1;
  }
  process.exitCode = status;
}
