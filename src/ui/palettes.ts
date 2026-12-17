import type { SurfaceId } from '../core/go/look';
import type { ThemeId } from '../domain/settings/types';

/** The color schemes the player can choose in Settings. Pure data. */

export interface Palette {
  bg: string;
  card: string;
  text: string;
  muted: string;
  accent: string;
  /** text on the accent color (solid buttons) */
  onAccent: string;
  /** hairlines and empty bar tracks */
  line: string;
  /** something waiting for the player, such as puzzles due */
  highlight: string;
  warn: string;
}

export type { ThemeId };

export interface Theme {
  name: string;
  /** a light background needs dark status bar text */
  light: boolean;
  /** the board used when the board setting is "match theme" */
  surface: SurfaceId;
  colors: Palette;
}

export const THEMES: Record<ThemeId, Theme> = {
  dojo: {
    name: 'Dojo Dark',
    light: false,
    surface: 'kaya',
    colors: {
      bg: '#14161a',
      card: '#1f2228',
      text: '#f2f3f5',
      muted: '#9aa0aa',
      accent: '#4c8dff',
      onAccent: '#ffffff',
      line: '#2c3038',
      highlight: '#f5c518',
      warn: '#e5a03d',
    },
  },
  paper: {
    name: 'Paper Dojo',
    light: true,
    surface: 'straight',
    colors: {
      bg: '#f1eadb',
      card: '#fffcf5',
      text: '#24201a',
      muted: '#655c4d',
      accent: '#9e3426',
      onAccent: '#fdf8ee',
      line: '#d5c8ae',
      highlight: '#855600',
      warn: '#8a4b00',
    },
  },
  focus: {
    name: 'Focus',
    light: false,
    surface: 'walnut',
    colors: {
      bg: '#0b0d11',
      card: '#181c23',
      text: '#f1f3f6',
      muted: '#a7afbc',
      accent: '#5b9bff',
      onAccent: '#0b0d11',
      line: '#272d38',
      highlight: '#f2c14e',
      warn: '#e5a03d',
    },
  },
  path: {
    name: 'The Path',
    light: true,
    surface: 'kaya',
    colors: {
      bg: '#e9f6ee',
      card: '#fffffb',
      text: '#163326',
      muted: '#47695a',
      accent: '#1f7a4d',
      onAccent: '#f7fcf8',
      line: '#bfddcb',
      highlight: '#855600',
      warn: '#8a4b00',
    },
  },
};

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

/** The theme for a saved setting; an unknown or missing one (older or newer app) is the default. */
export const themeFor = (id: string | undefined): Theme => THEMES[id as ThemeId] ?? THEMES.dojo;
