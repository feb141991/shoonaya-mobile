/**
 * The copy of Dharm Veer, Japa and the saved place that the newer widgets draw from. Same rules as store.ts: a widget is drawn
 * while nobody has opened the app, so exactly one owner's record may exist, and a second one means it is not known whose to show.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { createCacheStorageBarrier } from '../cacheStorageBarrier';
import type { WidgetExtrasRecord } from './cards';

const PREFIX = 'shoonaya_widget_extras_v1:';
const storage = createCacheStorageBarrier((key) => key.startsWith(PREFIX));

export function parseExtras(value: string | null | undefined): WidgetExtrasRecord | null {
  if (!value) return null;
  try {
    const record = JSON.parse(value) as WidgetExtrasRecord;
    return record?.schemaVersion === 1 && typeof record.timezone === 'string' && record.timezone ? record : null;
  } catch {
    return null;
  }
}

export async function readWidgetExtras(userId: string): Promise<WidgetExtrasRecord | null> {
  return parseExtras((await storage.read(PREFIX + userId))?.value);
}

export async function writeWidgetExtras(userId: string, record: WidgetExtrasRecord): Promise<void> {
  await storage.setItem(PREFIX + userId, JSON.stringify(record));
}

export async function widgetExtrasOwners(): Promise<string[]> {
  return (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PREFIX)).map((key) => key.slice(PREFIX.length));
}

/** For a widget drawn in the background, where no identity is known. */
export async function readOnlyWidgetExtras(): Promise<WidgetExtrasRecord | null> {
  const owners = await widgetExtrasOwners();
  return owners.length === 1 ? readWidgetExtras(owners[0]) : null;
}

export function clearWidgetExtras(): Promise<void> {
  return storage.clearAll();
}
