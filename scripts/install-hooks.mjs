/** `npm install` points git at the versioned hooks in `.githooks/` (the pre-commit hook runs `npm run check`). Quietly does nothing outside a git checkout. */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (existsSync('.git')) {
  try {
    execFileSync('git', ['config', 'core.hooksPath', '.githooks']);
  } catch {
    // git is not installed: no hooks, nothing to report
  }
}
