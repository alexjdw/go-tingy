import { useRef, useState, useEffect } from 'react';
import { addBackStep } from '../domain/nav/backSteps';

/**
 * Leaving an editor with unsaved changes asks first. `cancel` is for the editor's own Cancel button; while there are
 * changes, Back (Android, the browser) asks too, and Back again closes the question. Call `release` before handing
 * over what was saved, so that the way back after saving is not taken for leaving.
 */
export function useDiscardGuard(dirty: boolean, onCancel: () => void) {
  const [asking, setAsking] = useState(false);
  const step = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!dirty) return;
    const remove = addBackStep(() => setAsking((a) => !a));
    step.current = remove;
    return remove;
  }, [dirty]);
  const release = () => step.current?.();
  return {
    cancel: () => (dirty ? setAsking(true) : onCancel()),
    release,
    prompt: {
      visible: asking,
      onKeep: () => setAsking(false),
      onDiscard: () => {
        release();
        setAsking(false);
        onCancel();
      },
    },
  };
}
