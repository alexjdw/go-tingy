/**
 * Is there a newer APK on the project's GitHub Releases page? For sideloaded Android installs only (pure TS; the
 * fetching, storage and UI are passed in or live in `src/ui`).
 */

export interface Update {
  version: string;
  /** download link of the release's APK */
  url: string;
}

/** What is remembered between launches: when GitHub was last asked, and the newest APK it had. */
export interface UpdateCache {
  at: number;
  latest: Update | null;
}

export const CHECK_EVERY_MS = 86_400_000;

/** "v1.2.3" or "1.2.3" -> [1, 2, 3]; anything else (including pre-releases) -> null. */
export function parseVersion(s: string): [number, number, number] | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(s.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

export function isNewer(candidate: string, current: string): boolean {
  const a = parseVersion(candidate);
  const b = parseVersion(current);
  if (!a || !b) return false;
  const i = a.findIndex((n, k) => n !== b[k]);
  return i >= 0 && a[i] > b[i];
}

/** The APK of a GitHub "latest release" answer, or null. Only a download from `repo`'s own releases is accepted. */
export function releaseApk(json: unknown, repo: string): Update | null {
  const r = json as { tag_name?: unknown; assets?: unknown } | null;
  if (!r || typeof r.tag_name !== 'string' || !Array.isArray(r.assets) || !parseVersion(r.tag_name)) return null;
  const prefix = `https://github.com/${repo}/releases/download/`;
  for (const asset of r.assets as { name?: unknown; browser_download_url?: unknown }[]) {
    const name = asset?.name;
    const url = asset?.browser_download_url;
    if (typeof name === 'string' && name.endsWith('.apk') && typeof url === 'string' && url.startsWith(prefix))
      return { version: r.tag_name.replace(/^v/, ''), url };
  }
  return null;
}

export function parseCache(text: string | null): UpdateCache | null {
  try {
    const v = JSON.parse(text ?? 'null') as UpdateCache | null;
    if (!v || typeof v.at !== 'number') return null;
    const l = v.latest;
    return { at: v.at, latest: l && typeof l.version === 'string' && typeof l.url === 'string' ? l : null };
  } catch {
    return null;
  }
}

export interface CheckOptions {
  repo: string;
  current: string;
  cache: UpdateCache | null;
  now: number;
  fetch: (url: string) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;
}

/**
 * The update to offer, if any, and the cache to save. GitHub is asked at most once a day; a failed request (offline,
 * rate limit) keeps what was known and is tried again next time.
 */
export async function checkForUpdate(o: CheckOptions): Promise<{ update: Update | null; cache: UpdateCache | null }> {
  let cache = o.cache;
  const fresh = cache !== null && o.now >= cache.at && o.now - cache.at < CHECK_EVERY_MS;
  if (!fresh) {
    try {
      const res = await o.fetch(`https://api.github.com/repos/${o.repo}/releases/latest`);
      if (res.ok) cache = { at: o.now, latest: releaseApk(await res.json(), o.repo) };
    } catch {
      // offline: try again next time
    }
  }
  const latest = cache?.latest ?? null;
  return { update: latest && isNewer(latest.version, o.current) ? latest : null, cache };
}
