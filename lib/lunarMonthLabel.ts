import { getLunarMonth } from '@sangam/panchang-engine';

/**
 * The lunar month name shown to a person: "Margashirsha", "Kartika (Amanta) / Margashirsha (Purnimanta)" or
 * "Adhika Jyeshtha". Same rule as the website (backend `src/lib/calendar/lunar-month-label.ts`); keep the two equal.
 * Null when the month cannot be solved: show nothing rather than a wrong name.
 *
 * `PanchangData.masaName` is the Sun's month (it says Kartika on a Margashirsha day) and is never shown
 * (AGENTS.md section 51).
 */
export function lunarMonthLabel(instant: Date): string | null {
  if (Number.isNaN(instant.getTime())) return null;
  const amanta = getLunarMonth(instant, 'amanta');
  const purnimanta = getLunarMonth(instant, 'purnimanta');
  if (!amanta.ok || !purnimanta.ok) return null;
  if (amanta.monthName === purnimanta.monthName) return amanta.monthName;
  // The engine names the second half of a leap month after the next month in the purnimanta system. That name is
  // not verified, so only the amanta one is shown.
  if (amanta.isAdhika) return `${amanta.monthName} (Amanta)`;
  return `${amanta.monthName} (Amanta) / ${purnimanta.monthName} (Purnimanta)`;
}
