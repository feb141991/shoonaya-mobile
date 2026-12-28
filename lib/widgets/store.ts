/**
 * The copy of the upcoming days the widgets draw from. A widget is drawn while nobody has opened the app, so there is no
 * signed-in identity to ask: exactly one owner's record may exist, and a second one means it is not known whose to show.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { createCacheStorageBarrier } from '../cacheStorageBarrier';
import type { WidgetDaysRecord } from './sacredDays';

const PREFIX = 'shoonaya_widget_days_v1:';
const storage = createCacheStorageBarrier((key) => key.startsWith(PREFIX));

function parse(value: string | null | undefined): WidgetDaysRecord | null {
  if (!value) return null;
  try {
    const record = JSON.parse(value) as WidgetDaysRecord;
    return record?.schemaVersion === 1 && Array.isArray(record.days) && record.timezone && record.coversUntil ? record : null;
  } catch {
    return null;
  }
}

export async function readWidgetDays(userId: string): Promise<WidgetDaysRecord | null> {
  return parse((await storage.read(PREFIX + userId))?.value);
}

export async function writeWidgetDays(userId: string, record: WidgetDaysRecord): Promise<void> {
  await storage.setItem(PREFIX + userId, JSON.stringify(record));
}

export async function widgetDaysOwners(): Promise<string[]> {
  return (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PREFIX)).map((key) => key.slice(PREFIX.length));
}

/** For a widget drawn in the background, where no identity is known. */
export async function readOnlyWidgetDays(): Promise<WidgetDaysRecord | null> {
  const owners = await widgetDaysOwners();
  return owners.length === 1 ? readWidgetDays(owners[0]) : null;
}

export function clearWidgetDays(): Promise<void> {
  return storage.clearAll();
}
