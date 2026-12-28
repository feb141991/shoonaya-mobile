import { captureAppIdentity } from '../appIdentity';
import type { DharmVeerWidgetState, JapaWidgetState, SkyPlace, WidgetExtrasRecord } from './cards';
import type { WidgetLanguage } from './sacredDays';
import { readWidgetExtras, writeWidgetExtras } from './extrasStore';
import { WIDGET_REFRESH_MS } from './sync';

export type WidgetExtrasInput = {
  timezone: string;
  language: WidgetLanguage;
  dharmVeer: DharmVeerWidgetState | null;
  japa: JapaWidgetState | null;
  /** Reads the profile's saved place (or the labelled Ujjain reference). Throws when the read fails. */
  loadPlace: (userId: string) => Promise<SkyPlace>;
  draw: (record: WidgetExtrasRecord | null) => void | Promise<void>;
  now?: Date;
};

/**
 * Saves what Home knows today (hero of the day, whether the mala is done) and the place the sky is worked out for, then redraws.
 * A failed place read keeps the saved place (AGENTS.md section 18). A value Home does not have yet keeps its saved one, and the
 * cards compare each value's own date with today, so a saved value from another day is never shown as today's.
 */
export async function syncWidgetExtras(input: WidgetExtrasInput): Promise<void> {
  const lease = captureAppIdentity();
  if (lease.identity.kind !== 'authenticated') return;
  const { userId } = lease.identity;
  const now = input.now ?? new Date();
  const saved = await readWidgetExtras(userId);
  if (!lease.isCurrent()) return;

  let sky = saved?.sky ?? null;
  const placeAge = sky ? now.getTime() - Date.parse(sky.savedAt) : Infinity;
  if (!sky || !(placeAge >= 0 && placeAge < WIDGET_REFRESH_MS)) {
    try {
      const place = await input.loadPlace(userId);
      if (!lease.isCurrent()) return;
      sky = { ...place, savedAt: now.toISOString() };
    } catch {
      // Keep the saved place; with none, the sky widgets ask the person to open the app.
    }
  }

  const record: WidgetExtrasRecord = {
    schemaVersion: 1, savedAt: now.toISOString(), timezone: input.timezone, language: input.language,
    dharmVeer: input.dharmVeer ?? saved?.dharmVeer ?? null,
    japa: input.japa ?? saved?.japa ?? null,
    sky,
  };
  await writeWidgetExtras(userId, record);
  if (lease.isCurrent()) await input.draw(record);
}
