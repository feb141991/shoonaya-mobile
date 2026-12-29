import { useEffect, useMemo } from 'react';

import { apiFetch } from '@/lib/api';
import { useAppIdentity } from '@/lib/appIdentity';
import { loadSolarDayLocation } from '@/lib/solarDayLocationLoader';
import type { DharmVeerWidgetState, JapaWidgetState } from '@/lib/widgets/cards';
import { syncWidgetExtras } from '@/lib/widgets/extrasSync';
import type { WidgetLanguage } from '@/lib/widgets/sacredDays';
import { drawExtraWidgets, drawWidgets, widgetsAvailable } from '@/lib/widgets/surface';
import { syncWidgets } from '@/lib/widgets/sync';

/** Keeps the home screen widgets in step with Home. Starts once Home is on screen, so it never competes with it. */
export function useWidgetSync(ready: boolean, contextKey: string, timezone: string, language: WidgetLanguage, date: string,
  hero: { name?: string | null; tagline?: string | null } | null, practices: { id: string; done?: boolean; streak?: number }[]) {
  const identity = useAppIdentity();
  const userId = identity.kind === 'authenticated' ? identity.userId : null;
  useEffect(() => {
    if (!widgetsAvailable || !ready || !userId || !timezone) return;
    void syncWidgets({
      contextKey, timezone, language, draw: drawWidgets,
      fetchDays: (query, expectedUserId) => apiFetch(`/api/calendar/upcoming?${query}`, { expectedUserId }),
    }).catch((error: unknown) => console.warn('[widgets] update failed:', error instanceof Error ? error.message : 'unknown'));
  }, [ready, contextKey, timezone, language, userId]);

  const heroName = hero?.name ?? '';
  const heroTagline = hero?.tagline ?? '';
  const dharmVeer = useMemo<DharmVeerWidgetState | null>(() => (heroName ? { date, name: heroName, tagline: heroTagline } : null), [date, heroName, heroTagline]);
  const mala = practices.find((row) => row.id === 'japa');
  const malaDone = mala?.done ?? false;
  const malaStreak = mala?.streak ?? 0;
  const japa = useMemo<JapaWidgetState | null>(() => (ready ? { date, done: malaDone, streak: malaStreak } : null), [ready, date, malaDone, malaStreak]);
  useEffect(() => {
    if (!widgetsAvailable || !ready || !userId || !timezone) return;
    void syncWidgetExtras({ timezone, language, dharmVeer, japa, loadPlace: loadSolarDayLocation, draw: drawExtraWidgets })
      .catch((error: unknown) => console.warn('[widgets] extras update failed:', error instanceof Error ? error.message : 'unknown'));
  }, [ready, timezone, language, userId, dharmVeer, japa]);
}
