/**
 * The check mark and x mark of a choice's "is it correct" switch: path data plus colors made for each theme (a green
 * and a red that read on that theme's card, taken from its own light or dark side). Pure TS.
 */
import { type ThemeId, THEME_IDS } from './palettes';

export type MarkKind = 'check' | 'cross';

/** Both marks are drawn in a 24 x 24 box with round caps. */
export const MARK_PATHS: Record<MarkKind, string> = {
  check: 'M5 12.5 L10 17.5 L19 7',
  cross: 'M6.5 6.5 L17.5 17.5 M17.5 6.5 L6.5 17.5',
};

export interface MarkColors {
  /** the mark and the ring around it */
  ink: string;
  /** the disc behind a chosen mark */
  fill: string;
  /** the mark on that disc */
  onFill: string;
}

/** Hand-picked per theme: each ink has at least 3:1 against the theme's card (tests/ui/markIcons.test.ts). */
export const MARK_COLORS: Record<ThemeId, Record<MarkKind, MarkColors>> = {
  dojo: {
    check: { ink: '#3dd68c', fill: '#3dd68c', onFill: '#0b1f15' },
    cross: { ink: '#ff7b80', fill: '#ff7b80', onFill: '#2a0b0d' },
  },
  paper: {
    check: { ink: '#2f6b3a', fill: '#2f6b3a', onFill: '#fdf8ee' },
    cross: { ink: '#a3322a', fill: '#a3322a', onFill: '#fdf8ee' },
  },
  focus: {
    check: { ink: '#4fd69a', fill: '#4fd69a', onFill: '#0b0d11' },
    cross: { ink: '#ff8a8f', fill: '#ff8a8f', onFill: '#0b0d11' },
  },
  path: {
    check: { ink: '#1a7a3e', fill: '#1a7a3e', onFill: '#f7fcf8' },
    cross: { ink: '#b3342f', fill: '#b3342f', onFill: '#f7fcf8' },
  },
};

export const markColors = (id: ThemeId, kind: MarkKind): MarkColors => MARK_COLORS[id][kind];

/** One standalone SVG file per theme and mark, for use outside the app. */
export function markSvg(id: ThemeId, kind: MarkKind, chosen: boolean): string {
  const c = markColors(id, kind);
  const disc = chosen
    ? `<circle cx="12" cy="12" r="11" fill="${c.fill}"/>`
    : `<circle cx="12" cy="12" r="10.25" fill="none" stroke="${c.ink}" stroke-width="1.5"/>`;
  const stroke = chosen ? c.onFill : c.ink;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${disc}<path d="${MARK_PATHS[kind]}" fill="none" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export const ALL_MARK_THEMES = THEME_IDS;
