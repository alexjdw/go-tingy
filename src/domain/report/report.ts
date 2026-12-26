/**
 * Error reports: what the app writes about an error, with anything personal taken out, and the address of a GitHub issue
 * that has it filled in. The player sees the text and opens the issue themselves; nothing is sent by the app.
 */

/** What an error says about itself, however it was thrown. */
export interface ErrorInfo {
  name: string;
  message: string;
  stack: string;
}

export function describeError(e: unknown): ErrorInfo {
  if (e instanceof Error) {
    // an error that wraps another (a network failure) also says what is underneath
    const under = e.cause === undefined ? null : describeError(e.cause);
    const why = under ? `\nCaused by ${under.name}: ${under.message}` : '';
    return { name: e.name, message: e.message + why, stack: e.stack ?? '' };
  }
  if (typeof e === 'string') return { name: 'Error', message: e, stack: '' };
  try {
    return { name: 'Error', message: JSON.stringify(e) ?? String(e), stack: '' };
  } catch {
    return { name: 'Error', message: String(e), stack: '' };
  }
}

/**
 * Take out what must not leave the device: sign-in tokens and codes, the secret-looking parts of addresses, email
 * addresses, long keys, and the player's name in a file path.
 */
export function scrub(text: string): string {
  return text
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, '$1 <removed>')
    .replace(
      /\b(access_token|refresh_token|id_token|token|code|code_verifier|client_secret|state|password|key)(["']?\s*[:=]\s*["']?)[^\s"'&,}]+/gi,
      '$1$2<removed>',
    )
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<email>')
    .replace(/([A-Za-z]:[\\/]+Users[\\/]+)[^\\/\s]+/gi, '$1<user>')
    .replace(/(\/(?:Users|home)\/)[^/\s]+/g, '$1<user>')
    .replace(/[A-Za-z0-9_-]{32,}/g, '<removed>');
}

export interface ReportInput {
  /** where it happened: "screen", "OGS sync", … */
  where: string;
  error: unknown;
  version: string;
  platform: string;
}

/** The title of the issue. */
export function reportTitle(i: ReportInput): string {
  const { name, message } = describeError(i.error);
  return scrub(`${i.where}: ${name}: ${message}`.replace(/\s+/g, ' ')).slice(0, 100);
}

/** The text of the report, as the player sees it before opening the issue. */
export function reportBody(i: ReportInput): string {
  const { name, message, stack } = describeError(i.error);
  const lines = [
    `**Where:** ${i.where}`,
    `**App:** ${i.version} on ${i.platform}`,
    '',
    '**Error:**',
    '```',
    scrub(`${name}: ${message}`),
    '```',
  ];
  if (stack) lines.push('', '**Trace:**', '```', scrub(stack), '```');
  return lines.join('\n');
}

/** Most characters an address may have; browsers and GitHub refuse much longer ones. */
const MAX_URL = 6000;

/** The address of a new issue in `repo` with the report filled in; a long trace is cut to fit. */
export function issueUrl(repo: string, title: string, body: string): string {
  const make = (b: string) =>
    `https://github.com/${repo}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(b)}`;
  let text = body;
  while (make(text).length > MAX_URL && text.length > 200) text = `${text.slice(0, Math.floor(text.length * 0.8))}\n…`;
  return make(text);
}
