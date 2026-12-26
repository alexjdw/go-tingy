import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/** An error the app caught, kept so that the player can read it and report it. */
export interface Caught {
  where: string;
  error: unknown;
}

let current: Caught | null = null;
const listeners = new Set<() => void>();

/** Note an error: the banner (`ErrorBanner`) shows it. Only the newest is kept. */
export function noteError(where: string, error: unknown) {
  current = { where, error };
  listeners.forEach((l) => l());
}

export function clearError() {
  current = null;
  listeners.forEach((l) => l());
}

/** The error the banner shows, or null. */
export function useCaughtError(): Caught | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

let installed = false;

/**
 * Catch what nothing else does: an error thrown in an event or a timer, a promise nobody waited for. Without this
 * the app just closes (the Android app) or does nothing visible (the web). Called once, when the app starts.
 */
export function installErrorHandlers() {
  if (installed) return;
  installed = true;
  if (Platform.OS === 'web') {
    window.addEventListener('error', (e) => noteError('the app', e.error ?? e.message));
    window.addEventListener('unhandledrejection', (e) => noteError('the app', e.reason));
    return;
  }
  const utils = (globalThis as { ErrorUtils?: { setGlobalHandler: (h: (e: unknown) => void) => void } }).ErrorUtils;
  // the app carries on: the banner offers to report it
  utils?.setGlobalHandler((e) => noteError('the app', e));
}
