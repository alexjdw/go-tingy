import AsyncStorage from '@react-native-async-storage/async-storage';
import { ADDED_ORDERS, type AddedOrder } from '../data/added';
import type { Problem } from '../data/samples';
import type { ProgressMap } from '../progress/skill';
import { type QuizCategory, parseCategories } from '../quiz/categories';

const LIB = 'library.v1';
const PROG = 'progress.v1';

export async function loadLibrary(): Promise<Problem[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(LIB)) ?? '[]');
  } catch {
    return [];
  }
}

export const saveLibrary = (items: Problem[]) => AsyncStorage.setItem(LIB, JSON.stringify(items));

export async function loadProgress(): Promise<ProgressMap> {
  try {
    return JSON.parse((await AsyncStorage.getItem(PROG)) ?? '{}');
  } catch {
    return {};
  }
}

export const saveProgress = (p: ProgressMap) => AsyncStorage.setItem(PROG, JSON.stringify(p));

const JOSEKI = 'joseki.v1';

/** Ids of the puzzles the player marked as joseki (played from both sides). */
export async function loadJoseki(): Promise<string[]> {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(JOSEKI)) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const saveJoseki = (ids: string[]) => AsyncStorage.setItem(JOSEKI, JSON.stringify(ids));

const COLLECTIONS = 'collections.v1';

/** Names of the collections the player made; they exist even with no puzzles in them. */
export async function loadCollections(): Promise<string[]> {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(COLLECTIONS)) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const saveCollections = (names: string[]) => AsyncStorage.setItem(COLLECTIONS, JSON.stringify(names));

const CATEGORIES = 'categories.v1';

export async function loadCategories(): Promise<QuizCategory[]> {
  try {
    return parseCategories(JSON.parse((await AsyncStorage.getItem(CATEGORIES)) ?? '[]'));
  } catch {
    return [];
  }
}

export const saveCategories = (list: QuizCategory[]) => AsyncStorage.setItem(CATEGORIES, JSON.stringify(list));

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
