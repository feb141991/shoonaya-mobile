import { requireOptionalNativeModule } from 'expo';

import { CARD_WIDGETS, timelineFor, type WidgetExtrasRecord } from './cards';
import { widgetPalette } from './palette';
import { widgetTimeline, type WidgetDaysRecord } from './sacredDays';

/** False in a build made before widgets existed: this code can reach it as an over-the-air update, the native part cannot. */
export const widgetsAvailable = requireOptionalNativeModule('ExpoWidgets') !== null;

export async function drawWidgets(record: WidgetDaysRecord | null): Promise<void> {
  if (!widgetsAvailable) return;
  // Loaded only when the native part is there; importing expo-widgets without it throws.
  const { ComingUpWidget, NextDayWidget } = await import('@/components/widgets/IosWidgets');
  const light = widgetPalette(false);
  const dark = widgetPalette(true);
  const entries = widgetTimeline(record, new Date()).map(({ date, view }) => ({ date, props: { ...view, light, dark } }));
  NextDayWidget.updateTimeline(entries);
  ComingUpWidget.updateTimeline(entries);
}

/** One timeline per card widget, worked out here because a widget cannot run this code. */
export async function drawExtraWidgets(record: WidgetExtrasRecord | null): Promise<void> {
  if (!widgetsAvailable) return;
  const widgets = await import('@/components/widgets/IosWidgets');
  const light = widgetPalette(false);
  const dark = widgetPalette(true);
  const now = new Date();
  for (const name of CARD_WIDGETS) {
    const entries = timelineFor(name, record, now).map(({ date, card }) => ({ date, props: { ...card, light, dark } }));
    widgets[name].updateTimeline(entries);
  }
}

export function registerWidgetTask(): void {}

/** iOS has no way for an app to add its own widget; the person does it from the home screen. */
export async function askToAddWidget(_name: string): Promise<boolean> {
  return false;
}
