/**
 * Views opened inside a screen, without a place on the navigation stack (the position editor inside the question
 * editor). Back closes such a view first, so that what the screen holds is not lost. Pure TS.
 */
const open: { close: () => void }[] = [];

/** Say that a view is open. Returns what takes it off again, to be called when the view is gone. */
export function addBackStep(close: () => void): () => void {
  const step = { close };
  open.push(step);
  return () => {
    const at = open.indexOf(step);
    if (at >= 0) open.splice(at, 1);
  };
}

/** Back was pressed: close the view opened last. False when there is none, and Back should leave the screen. */
export function takeBackStep(): boolean {
  const step = open[open.length - 1];
  step?.close();
  return !!step;
}
