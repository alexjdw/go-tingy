import { limitFetch } from '../ogs/limiter';

const KEY = 'ogs.requests.v1';

/**
 * Every request to OGS goes through this one fetch, so the limits in `src/ogs/limiter.ts` hold for the whole app. The count of
 * the last hour is kept in local storage, so reloading the page does not start it again.
 */
export const ogsFetch = limitFetch((u, i) => fetch(u, i), {
  load: () => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { calls?: unknown; blockedUntil?: unknown } | null;
      return v && Array.isArray(v.calls) && typeof v.blockedUntil === 'number'
        ? { calls: v.calls.filter((n): n is number => typeof n === 'number'), blockedUntil: v.blockedUntil }
        : null;
    } catch {
      return null;
    }
  },
  save: (s) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      // storage full or not available: the limits still hold for this page
    }
  },
});
