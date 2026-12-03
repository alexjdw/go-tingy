/** Which browser test files `npm run test:web` runs, and in what order. */

/** The slowest file starts first, so that the others run beside it instead of waiting for it at the end. */
const FIRST = ['layout.web.ts'];

/**
 * The `*.web.ts` files to run out of `all`. With `names` (each a file name, with or without `.web.ts`, or a path to
 * it) only those; a name that matches nothing is an error, so that a typo does not pass by running nothing.
 */
export function pickWebFiles(all: string[], names: string[] = []): string[] {
  const files = all.filter((f) => f.endsWith('.web.ts'));
  const wanted = names.map((n) => {
    const file = `${n
      .split(/[\\/]/)
      .pop()!
      .replace(/(\.web)?(\.ts)?$/, '')}.web.ts`;
    if (!files.includes(file)) throw new Error(`No browser test called "${n}"`);
    return file;
  });
  const chosen = wanted.length ? [...new Set(wanted)] : [...files].sort();
  const rank = (f: string) => (FIRST.includes(f) ? 0 : 1);
  return chosen.sort((a, b) => rank(a) - rank(b));
}
