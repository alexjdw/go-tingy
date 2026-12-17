/**
 * Has something being edited changed? A text that is the same for the same content: the order of an object's keys does
 * not matter, a missing value and an empty text are alike, and a tree's links back to the parent are left out.
 */
export function fingerprint(value: unknown): string {
  return JSON.stringify(value, (key, v: unknown) => {
    if (key === 'parent' || v === '') return undefined;
    if (v && typeof v === 'object' && !Array.isArray(v))
      return Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)));
    return v;
  });
}
