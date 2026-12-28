import { TurboModuleRegistry } from 'react-native';
import { registerWidgetTaskHandler, requestPinWidget, requestWidgetUpdate } from 'react-native-android-widget';

import { CardWidget, SacredDaysWidget } from '@/components/widgets/AndroidWidgets';

import { CARD_WIDGETS, cardFor, type CardWidgetName, type WidgetExtrasRecord } from './cards';
import { readOnlyWidgetExtras } from './extrasStore';

import { civilDateIn, widgetViewOn, type WidgetDaysRecord } from './sacredDays';
import { widgetPalette } from './palette';
import { readOnlyWidgetDays } from './store';

const WIDGETS = ['NextDayWidget', 'ComingUpWidget'] as const;
const isCardWidget = (name: string): name is CardWidgetName => (CARD_WIDGETS as string[]).includes(name);

/** False in a build made before widgets existed: this code can reach it as an over-the-air update, the native part cannot.
 * Importing the library there is harmless; calling it throws, so every call below checks this first. */
export const widgetsAvailable = TurboModuleRegistry.get('AndroidWidget') !== null;

/** Narrower than this, in dp, a list would cut its dates off, so the widget shows the next day alone. */
const LIST_MIN_WIDTH = 220;

type Pictures = { days: WidgetDaysRecord | null; extras: WidgetExtrasRecord | null };

function picture({ widgetName, width }: { widgetName: string; width: number }, { days: record, extras }: Pictures) {
  if (isCardWidget(widgetName)) {
    const card = cardFor(widgetName, extras, new Date());
    return { light: CardWidget({ card, colors: widgetPalette(false) }), dark: CardWidget({ card, colors: widgetPalette(true) }) };
  }
  const view = widgetViewOn(record, record ? civilDateIn(record.timezone, new Date()) : '');
  const wide = widgetName === 'ComingUpWidget' && width >= LIST_MIN_WIDTH;
  return {
    light: SacredDaysWidget({ view, wide, colors: widgetPalette(false) }),
    dark: SacredDaysWidget({ view, wide, colors: widgetPalette(true) }),
  };
}

export async function drawWidgets(record: WidgetDaysRecord | null): Promise<void> {
  if (!widgetsAvailable) return;
  const extras = await readOnlyWidgetExtras();
  await Promise.all(WIDGETS.map((widgetName) => requestWidgetUpdate({ widgetName, renderWidget: (info) => picture(info, { days: record, extras }) })));
}

export async function drawExtraWidgets(extras: WidgetExtrasRecord | null): Promise<void> {
  if (!widgetsAvailable) return;
  const days = await readOnlyWidgetDays();
  await Promise.all(CARD_WIDGETS.map((widgetName) => requestWidgetUpdate({ widgetName, renderWidget: (info) => picture(info, { days, extras }) })));
}

/** Android wakes this every 30 minutes, also when the app is closed, which is how "Tomorrow" becomes "Today". */
export function registerWidgetTask(): void {
  if (!widgetsAvailable) return;
  registerWidgetTaskHandler(async ({ widgetInfo, widgetAction, renderWidget }) => {
    if (widgetAction === 'WIDGET_DELETED') return;
    renderWidget(picture(widgetInfo, { days: await readOnlyWidgetDays(), extras: await readOnlyWidgetExtras() }));
  });
}

export async function askToAddWidget(name: (typeof WIDGETS)[number] | CardWidgetName): Promise<boolean> {
  return widgetsAvailable ? requestPinWidget({ widgetName: name }) : false;
}
