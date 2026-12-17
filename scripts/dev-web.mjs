/**
 * `npm run web`: the web dev server behind a local https proxy, opened at https://localhost:8443 (OGS sign-in needs https).
 * One-time certificate setup is in okf/puzzles/ogs.md. Without the certificates it falls back to plain `expo start --web`.
 * `npm run web:http` always uses plain http.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const HTTP_PORT = 8081;
const HTTPS_PORT = 8443;
const cert = '.certs/localhost.pem';
const key = '.certs/localhost-key.pem';
const shell = process.platform === 'win32';
// faster start (see scripts/expo.mjs); the web has no use for the network at start-up
const env = { EXPO_NO_TELEMETRY: '1', EXPO_NO_DEPENDENCY_VALIDATION: '1', EXPO_OFFLINE: '1', ...process.env };

// The OGS client id for local testing lives in a git-ignored knowledge-base file (it is public, but kept out of git).
if (!process.env.EXPO_PUBLIC_OGS_CLIENT_ID && existsSync('okf/puzzles/ogs-client.local.md')) {
  const id = /^client_id:\s*(\S+)\s*$/m.exec(readFileSync('okf/puzzles/ogs-client.local.md', 'utf8'))?.[1];
  if (id && id !== 'PASTE_CLIENT_ID_HERE') process.env.EXPO_PUBLIC_OGS_CLIENT_ID = id;
}

if (!existsSync(cert) || !existsSync(key)) {
  console.log('No certificates in .certs/ (see okf/puzzles/ogs.md); starting plain http instead.');
  spawn('npx', ['expo', 'start', '--web', '--port', String(HTTP_PORT)], { stdio: 'inherit', shell, env });
} else {
  // No --web: that flag opens the http address; the https one is opened below.
  const metro = spawn('npx', ['expo', 'start', '--port', String(HTTP_PORT)], { stdio: 'inherit', shell, env });
  const children = [metro];
  // `kill` alone leaves the grandchildren (Metro) running on Windows, so end the whole tree.
  const stop = () =>
    children.forEach((c) =>
      shell && c.pid ? spawnSync('taskkill', ['/pid', String(c.pid), '/t', '/f'], { stdio: 'ignore' }) : c.kill(),
    );
  process.on('SIGINT', stop);
  process.on('exit', stop);
  metro.on('exit', () => process.exit());

  // Metro takes a minute to start cold. Start the proxy only once it answers, so nothing reaches a dead port.
  let ready = false;
  for (let i = 0; i < 300 && !ready; i++) {
    ready = await fetch(`http://localhost:${HTTP_PORT}`).then(
      (r) => r.ok,
      () => false,
    );
    if (!ready) await new Promise((r) => setTimeout(r, 1000));
  }
  if (!ready) {
    console.log('Metro did not start within 5 minutes; see the messages above.');
    process.exit(1);
  }
  const proxy = spawn(
    'npx',
    [
      '--yes',
      'local-ssl-proxy',
      ...['--source', String(HTTPS_PORT), '--target', String(HTTP_PORT)],
      ...['--cert', cert, '--key', key],
    ],
    { stdio: 'inherit', shell },
  );
  children.push(proxy);
  proxy.on('exit', () => process.exit());

  const url = `https://localhost:${HTTPS_PORT}`;
  console.log(`\nOpening ${url}`);
  const opener =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', url]]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
  spawn(opener[0], opener[1], { stdio: 'ignore', detached: true }).unref();
}
