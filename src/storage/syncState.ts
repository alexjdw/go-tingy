import AsyncStorage from '@react-native-async-storage/async-storage';
import { type SyncMeta, emptyMeta } from '../domain/sync/run';

const META = 'sync.v1';

export interface SyncSettings {
  /** the player connected Google Drive on this device */
  connected: boolean;
  meta: SyncMeta;
}

export async function loadSyncSettings(): Promise<SyncSettings> {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(META)) ?? '{}') as Partial<SyncSettings>;
    return { connected: v.connected === true, meta: { ...emptyMeta(), ...(v.meta ?? {}) } };
  } catch {
    return { connected: false, meta: emptyMeta() };
  }
}
export const saveSyncSettings = (s: SyncSettings) => AsyncStorage.setItem(META, JSON.stringify(s));
