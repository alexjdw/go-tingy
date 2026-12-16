import AsyncStorage from '@react-native-async-storage/async-storage';
import { ADDED_ORDERS, type AddedOrder } from '../data/added';

// What this device keeps for itself and never syncs. The synced data is saved by `createSliceStorage` (see `sliceStore.ts`).

const DEVICE = 'device.v1';

/**
 * This install's id, made once and kept: it breaks ties between two devices' changes to collection links (see
 * `LinkMark`). Never synced, so each device keeps its own.
 */
export async function loadDeviceId(): Promise<string> {
  try {
    const have = await AsyncStorage.getItem(DEVICE);
    if (have) return have;
  } catch {
    // fall through to a new one
  }
  const id = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 8).padEnd(6, '0')).join('');
  try {
    await AsyncStorage.setItem(DEVICE, id);
  } catch {
    // an id that is not kept still works for this run
  }
  return id;
}

const SEEN = 'seen.v1';

/** Names of the one-time tutorials the player has finished or dismissed. */
export async function loadSeen(): Promise<string[]> {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(SEEN)) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const saveSeen = (names: string[]) => AsyncStorage.setItem(SEEN, JSON.stringify(names));

const ORDER = 'browse-order.v1';

/** How Browse sorts puzzles by date added; kept on this device between sessions. */
export async function loadBrowseOrder(): Promise<AddedOrder> {
  try {
    const v = await AsyncStorage.getItem(ORDER);
    return (ADDED_ORDERS as readonly string[]).includes(v ?? '') ? (v as AddedOrder) : 'library';
  } catch {
    return 'library';
  }
}

export const saveBrowseOrder = (o: AddedOrder) => AsyncStorage.setItem(ORDER, o);
