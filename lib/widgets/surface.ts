import type { CardWidgetName, WidgetExtrasRecord } from './cards';
import type { WidgetDaysRecord } from './sacredDays';

export type AnyWidgetName = 'NextDayWidget' | 'ComingUpWidget' | CardWidgetName;

/** Platforms with no widgets (and tests). The real ones are surface.ios.ts and surface.android.ts: the same ending as
 * this file, or Metro loads this one on the phone. */
export const widgetsAvailable = false;
export async function drawWidgets(_record: WidgetDaysRecord | null): Promise<void> {}
export async function drawExtraWidgets(_record: WidgetExtrasRecord | null): Promise<void> {}
export function registerWidgetTask(): void {}
export async function askToAddWidget(_name: AnyWidgetName): Promise<boolean> {
  return false;
}
