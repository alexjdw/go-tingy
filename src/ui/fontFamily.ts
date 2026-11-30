/**
 * Which of the app's font families a text weight uses. Plain TypeScript (no font files), so it can be tested.
 * The font is Nunito: see `fonts.ts`.
 */

export const FONT_REGULAR = 'Nunito_500Medium';
export const FONT_HEAVY = 'Nunito_800ExtraBold';

/** The family for a `fontWeight` ('600', 'bold', undefined, ...): normal text is Medium, a little thicker than Regular. */
export function familyFor(weight: string | number | undefined): string {
  if (weight === 'bold') return 'Nunito_700Bold';
  const w = typeof weight === 'number' ? weight : parseInt(String(weight ?? ''), 10);
  if (!Number.isFinite(w) || w < 600) return FONT_REGULAR;
  if (w < 700) return 'Nunito_600SemiBold';
  if (w < 800) return 'Nunito_700Bold';
  return FONT_HEAVY;
}
