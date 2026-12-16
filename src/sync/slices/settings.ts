import { DEFAULT_SETTINGS, type Settings } from '../../settings/types';
import { isObj, sortKeys, type RequiredSlice } from './slice';

export const settingsSlice: RequiredSlice<Settings> = {
  key: 'settings.v1',
  field: 'settings',
  shape: 'object',
  empty: () => ({ ...DEFAULT_SETTINGS }),
  parse: (raw) => (isObj(raw) ? (raw as unknown as Settings) : { ...DEFAULT_SETTINGS }),
  // a setting-like value: the newer snapshot wins; a device that never synced lets the cloud's win
  merge: (older, newer, { first, a, b }) => (first ? { ...a, ...b } : { ...older, ...newer }),
  canonical: (v) => sortKeys(v as unknown as Record<string, unknown>),
  // a setting added later is missing from what was saved before it
  normalize: (v) => ({ ...DEFAULT_SETTINGS, ...v }),
};
