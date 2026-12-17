/**
 * Runs `expo <args>` with the settings that make the dev server start faster (all can be overridden from the environment):
 * no telemetry, no dependency version check at startup (`npx expo-doctor` and `npx expo install --check` still do it), and,
 * for the web, no network requests (`--offline` is the same as EXPO_OFFLINE). Used by `npm start`, `npm run android` and the like.
 */
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
const env = { ...process.env };
env.EXPO_NO_TELEMETRY ??= '1';
env.EXPO_NO_DEPENDENCY_VALIDATION ??= '1';
if (args.includes('--web')) env.EXPO_OFFLINE ??= '1';

const child = spawn('npx', ['expo', ...args], { stdio: 'inherit', shell: process.platform === 'win32', env });
child.on('exit', (code) => process.exit(code ?? 0));
