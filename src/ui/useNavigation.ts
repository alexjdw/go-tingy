import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform } from 'react-native';
import type { Problem } from '../core/sgf/problem';
import { takeBackStep } from '../domain/nav/backSteps';
import { depthOf, toDepth } from '../domain/nav/history';
import { canGoBack, current, pop, push, replace, reset, type Stack } from '../domain/nav/stack';
import { type Screen, parseRoute, resolveRoute, stripBase, titleFor, urlFor } from '../domain/nav/routes';

/** Where the web app is hosted (`/repo` on GitHub Pages, nothing at a domain's root); see experiments.baseUrl. */
export const BASE = process.env.EXPO_BASE_URL ?? '';
/** The screen the page's address names (read once, when the page loads); null for Home or an address that names none. */
export const addressRoute = () =>
  Platform.OS === 'web' ? parseRoute(stripBase(window.location.pathname, BASE), window.location.search) : null;

/**
 * The navigation stack and, on the web, the browser's history and address bar kept in step with it: one history entry
 * per screen, Back and Forward move along the stack, and a linked address opens its screen on top of Home.
 *  - `problems`: what an address's puzzle ids are looked up in (once `ready`)
 *  - `onLeaveSkillbuilder`: the browser's Back left a Skillbuilder run (its scores are backed up)
 */
export function useNavigation(o: { ready: boolean; problems: readonly Problem[]; onLeaveSkillbuilder: () => void }) {
  const [stack, setStack] = useState<Stack<Screen>>(() => reset<Screen>({ name: 'home' }));
  const stackRef = useRef(stack);
  useEffect(() => {
    stackRef.current = stack;
  }, [stack]);
  const latest = useRef(o);
  useEffect(() => {
    latest.current = o;
  });

  const go = useCallback((s: Screen) => setStack((st) => push(st, s)), []);
  // On the web the browser's history mirrors the stack, so Back is the browser's Back.
  const back = useCallback(() => {
    if (Platform.OS === 'web' && canGoBack(stackRef.current)) window.history.back();
    else setStack((st) => pop(st));
  }, []);
  /** Swap the current screen for another (used by the session end screen, so Back then returns home). */
  const swap = useCallback((s: Screen) => setStack((st) => replace(st, s)), []);

  // The Android back button goes back one screen; from the first screen it leaves the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (takeBackStep()) return true;
      if (!canGoBack(stackRef.current)) return false;
      setStack((st) => pop(st));
      return true;
    });
    return () => sub.remove();
  }, []);

  // Web: one history entry per screen; the browser's Back and Forward buttons move along the stack.
  const forwardRef = useRef<Screen[]>([]);
  const histDepth = useRef(1);
  /** the route the page was opened on, until the library has loaded and it can be turned into a screen */
  const landing = useRef(addressRoute());
  /** the address follows the screen only after a linked address has been opened (or found to name nothing) */
  const [addressed, setAddressed] = useState(Platform.OS !== 'web');
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    window.history.replaceState({ depth: 1 }, '');
    const onPop = (e: PopStateEvent) => {
      const before = stackRef.current;
      // a view open inside the screen is closed instead: return to the screen's history entry
      const gone = before.length - depthOf(e.state);
      if (gone > 0 && takeBackStep()) return window.history.go(gone);
      const next = toDepth({ stack: before, forward: forwardRef.current }, depthOf(e.state));
      forwardRef.current = [...next.forward];
      stackRef.current = next.stack;
      histDepth.current = next.stack.length;
      if (depthOf(e.state) !== next.stack.length) window.history.replaceState({ depth: next.stack.length }, '');
      const left = current(before);
      if (next.stack.length < before.length && left.name === 'skillbuilder') latest.current.onLeaveSkillbuilder();
      setStack(next.stack);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  // the address and the tab's title follow the screen: a new screen is a new history entry
  useEffect(() => {
    if (Platform.OS !== 'web' || !addressed) return;
    const url = urlFor(current(stack), BASE);
    if (stack.length > histDepth.current) {
      forwardRef.current = []; // opening something new drops the screens ahead
      window.history.pushState({ depth: stack.length }, '', url);
    } else if (url !== window.location.pathname + window.location.search) {
      window.history.replaceState(window.history.state, '', url);
    }
    histDepth.current = stack.length;
    document.title = titleFor(current(stack));
  }, [stack, addressed]);
  // the manifest and icon are found from the app's base path, since the page may be at any depth under it
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    for (const [rel, file] of [
      ['manifest', 'manifest.json'],
      ['apple-touch-icon', 'apple-touch-icon.png'],
    ]) {
      const link = document.createElement('link');
      link.rel = rel;
      link.href = `${BASE}/${file}`;
      document.head.appendChild(link);
    }
  }, []);

  // A linked address opens its screen on top of Home, so that Back goes somewhere (an address naming nothing, or a
  // puzzle that is gone, shows Home).
  useEffect(() => {
    if (!o.ready || addressed) return;
    const route = landing.current;
    landing.current = null;
    const target = route && route.name !== 'home' ? resolveRoute(route, o.problems) : null;
    if (target) {
      window.history.replaceState({ depth: 1 }, '', urlFor({ name: 'home' }, BASE));
      stackRef.current = [{ name: 'home' }, target];
      setStack(stackRef.current);
    }
    setAddressed(true);
  }, [o.ready, addressed, o.problems]);

  return { screen: current(stack), go, back, swap };
}
