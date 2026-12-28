import { captureAppIdentity, getAppIdentity, subscribeAppIdentity } from '../appIdentity';
import { addDays, parseWidgetDays, WIDGET_RANGE_DAYS, type WidgetDaysRecord, type WidgetLanguage } from './sacredDays';
import { clearWidgetExtras, widgetExtrasOwners } from './extrasStore';
import type { WidgetExtrasRecord } from './cards';
import { clearWidgetDays, readWidgetDays, widgetDaysOwners, writeWidgetDays } from './store';

/** Once a day is enough for dates that change once a day, and keeps the widget from adding load to the server. */
export const WIDGET_REFRESH_MS = 20 * 60 * 60 * 1000;

export type WidgetSyncInput = {
  contextKey: string;
  timezone: string;
  language: WidgetLanguage;
  fetchDays: (query: string, userId: string) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;
  draw: (record: WidgetDaysRecord | null) => void | Promise<void>;
  now?: Date;
};

/** Draws the saved days, then fetches new ones when they are a day old or were for other settings. */
export async function syncWidgets(input: WidgetSyncInput): Promise<void> {
  const lease = captureAppIdentity();
  if (lease.identity.kind !== 'authenticated') return;
  const { userId } = lease.identity;
  const now = input.now ?? new Date();
  const contextKey = `${input.contextKey}|${input.timezone}|${input.language}`;

  const saved = await readWidgetDays(userId);
  if (!lease.isCurrent()) return;
  const usable = saved?.contextKey === contextKey ? saved : null;
  if (usable) {
    await input.draw(usable);
    const age = now.getTime() - Date.parse(usable.savedAt);
    if (age >= 0 && age < WIDGET_REFRESH_MS) return;
  }

  // The server reads tradition and calendar from the signed-in profile, so the widget and Home cannot disagree.
  const query = new URLSearchParams({ days: String(WIDGET_RANGE_DAYS), reviewed: '1', tz: input.timezone, lang: input.language });
  const response = await input.fetchDays(query.toString(), userId);
  // A failed read is not an empty calendar: the saved days stay (AGENTS.md section 18).
  if (!response.ok) return;
  const parsed = parseWidgetDays(await response.json(), input.language);
  if (!parsed || !lease.isCurrent()) return;
  const record: WidgetDaysRecord = {
    schemaVersion: 1, savedAt: now.toISOString(), timezone: input.timezone, language: input.language, contextKey,
    coversUntil: addDays(parsed.from, WIDGET_RANGE_DAYS), days: parsed.days,
  };
  await writeWidgetDays(userId, record);
  if (lease.isCurrent()) await input.draw(record);
}

/** Empties the widgets when the person they were drawn for signs out or somebody else signs in. */
export function clearWidgetsOnIdentityChange(
  draw: (record: null) => void | Promise<void>,
  drawExtras: (record: WidgetExtrasRecord | null) => void | Promise<void> = () => {},
): () => void {
  return subscribeAppIdentity(() => {
    const identity = getAppIdentity();
    if (identity.kind === 'loading') return;
    void (async () => {
      // Signed out: always clear. Looking for saved days first would miss a save that is still being written.
      if (identity.kind === 'authenticated') {
        const owners = [...(await widgetDaysOwners()), ...(await widgetExtrasOwners())];
        if (owners.every((owner) => owner === identity.userId)) return;
      }
      await Promise.all([clearWidgetDays(), clearWidgetExtras()]);
      await draw(null);
      await drawExtras(null);
    })().catch(() => {});
  });
}
