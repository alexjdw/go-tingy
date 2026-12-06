import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

interface KeyEvt {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  target?: { tagName?: string } | null;
  preventDefault?: () => void;
}
interface KeyTarget {
  addEventListener(type: 'keydown', fn: (e: KeyEvt) => void): void;
  removeEventListener(type: 'keydown', fn: (e: KeyEvt) => void): void;
}

/**
 * Single-key commands on the web (a phone has no keys): `keys` maps a key ("1", "x") to what it does. Pass null to turn
 * them off. Typing in a text field and shortcuts with Ctrl, Alt or Cmd are left alone. `before` runs first on every
 * handled key (Create Lessons uses it to finish an animation). The map may change on every render.
 */
export function useKeyCommands(keys: Record<string, () => void> | null, before?: () => void) {
  const latest = useRef({ keys, before });
  useEffect(() => {
    latest.current = { keys, before };
  });
  const on = !!keys;
  useEffect(() => {
    if (Platform.OS !== 'web' || !on) return;
    const doc = (globalThis as unknown as { document?: KeyTarget }).document;
    if (!doc) return;
    const onKey = (e: KeyEvt) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const run = latest.current.keys?.[e.key.toLowerCase()];
      if (!run) return;
      latest.current.before?.();
      run();
      e.preventDefault?.();
    };
    doc.addEventListener('keydown', onKey);
    return () => doc.removeEventListener('keydown', onKey);
  }, [on]);
}
