import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

interface KeyEvt {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  target?: { tagName?: string } | null;
  preventDefault?: () => void;
}
interface KeyTarget {
  addEventListener(type: 'keydown', fn: (e: KeyEvt) => void): void;
  removeEventListener(type: 'keydown', fn: (e: KeyEvt) => void): void;
}

export interface ArrowKeys {
  onLeft: () => void;
  onRight: () => void;
}

/**
 * The left and right arrow keys, on the web (a phone has no keys). Pass null to turn them off. Typing in a text field
 * is left alone. The handlers should be stable (`useCallback`), or the listener is replaced on every render.
 */
export function useArrowKeys(keys: ArrowKeys | null) {
  const onLeft = keys?.onLeft;
  const onRight = keys?.onRight;
  useEffect(() => {
    if (Platform.OS !== 'web' || !onLeft || !onRight) return;
    const doc = (globalThis as unknown as { document?: KeyTarget }).document;
    if (!doc) return;
    const onKey = (e: KeyEvt) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') onLeft();
      else if (e.key === 'ArrowRight') onRight();
      else return;
      e.preventDefault?.(); // the page must not scroll sideways as well
    };
    doc.addEventListener('keydown', onKey);
    return () => doc.removeEventListener('keydown', onKey);
  }, [onLeft, onRight]);
}

/**
 * Ctrl+E (Cmd+E on a Mac) on the web, to edit the puzzle on screen. While `on`, the browser does not get the key (it
 * would jump to its search box), also when there is nothing to `run`.
 */
export function useEditKey(on: boolean, run: (() => void) | undefined) {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    if (Platform.OS !== 'web' || !on) return;
    const doc = (globalThis as unknown as { document?: KeyTarget }).document;
    if (!doc) return;
    const onKey = (e: KeyEvt) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'e') return;
      e.preventDefault?.();
      latest.current?.();
    };
    doc.addEventListener('keydown', onKey);
    return () => doc.removeEventListener('keydown', onKey);
  }, [on]);
}

/**
 * Ctrl+Z (Cmd+Z on a Mac) on the web, to undo the last edit. In a text field the key keeps undoing the typing there.
 */
export function useUndoKey(run: () => void) {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const doc = (globalThis as unknown as { document?: KeyTarget }).document;
    if (!doc) return;
    const onKey = (e: KeyEvt) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      e.preventDefault?.();
      latest.current();
    };
    doc.addEventListener('keydown', onKey);
    return () => doc.removeEventListener('keydown', onKey);
  }, []);
}
