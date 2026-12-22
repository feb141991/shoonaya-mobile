/**
 * What the calendar API sends, turned into what a person reads. A code, a slug or the engine's log line is never drawn: each
 * value goes through here, and a value with no words shows nothing.
 *
 * The API's field names are the ones in lib/calendar-contract.ts. The wording is grounded, not invented:
 * - a calculation reason states only what its `details` record, for a condition the engine matched; the windows and how they
 *   are judged follow the engine (backend packages/dharma-rules/src/conditions/evaluator.ts, `computePeriodWindow` and the
 *   presence modes);
 * - a disclosure is the retired web app's sentence, verbatim (backend src/lib/calendar/why-today-mapper.ts,
 *   `DISCLOSURE_DICTIONARY`);
 * - calendar and tradition names are written the way that mapper wrote them.
 */
import { CANONICAL_TITHI_NAMES } from './kundali-contract';

type Fields = Record<string, unknown>;

const asFields = (value: unknown): Fields | null => (value && typeof value === 'object' ? (value as Fields) : null);
const asText = (value: unknown): string => (typeof value === 'string' ? value : '');
const own = <T>(table: Record<string, T>, key: string): T | undefined =>
  Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;

// ── Sources ─────────────────────────────────────────────────────────────────

export type SourceLine = { title: string; tier: string; citation: string | null };

/** A cited source is `{ sourceName, tier: number, pageOrSection }`. Without a name and a tier it is dropped. */
export function sourceLines(sourceRefs: readonly unknown[] | null | undefined): SourceLine[] {
  return (sourceRefs ?? []).flatMap((entry) => {
    const source = asFields(entry);
    const title = asText(source?.sourceName);
    const tier = source?.tier;
    if (!title || (typeof tier !== 'number' && typeof tier !== 'string') || !tier) return [];
    return [{ title, tier: `Tier ${tier}`, citation: asText(source?.pageOrSection) || null }];
  });
}

// ── Calculation factors ─────────────────────────────────────────────────────

export type FactorLine = { label: string; description: string };

/** The engine's windows. An instant (sunrise, moonrise) is said "at"; a span takes the presence mode's own verb. */
const PERIODS: Record<string, { name: string; instant?: boolean }> = {
  sunrise: { name: 'sunrise', instant: true },
  sunset: { name: 'sunset', instant: true },
  moonrise: { name: 'moonrise', instant: true },
  moonset: { name: 'moonset', instant: true },
  nishita: { name: 'Nishita, the midnight window' },
  pradosha: { name: 'Pradosha, the evening window after sunset' },
  purvahna: { name: 'Purvahna, the morning' },
  madhyahna: { name: 'Madhyahna, around midday' },
  aparahna: { name: 'Aparahna, the afternoon' },
  sayahna: { name: 'Sayahna, the last part of the day' },
  brahma_muhurta: { name: 'Brahma Muhurta, before sunrise' },
  midday: { name: 'Abhijit, around midday' },
  abhijit: { name: 'Abhijit, around midday' },
  arunodaya: { name: 'Arunodaya, the dawn before sunrise' },
};

const PRESENCE: Record<string, string> = {
  at: 'is present at the start of',
  prevails: 'lasts through',
  touches: 'is present for part of',
  majority: 'covers most of',
};

const PAKSHA: Record<string, { name: string; meaning: string }> = {
  shukla: { name: 'Shukla Paksha', meaning: 'the waxing fortnight' },
  krishna: { name: 'Krishna Paksha', meaning: 'the waning fortnight' },
};

const MONTH_SYSTEMS: Record<string, string> = { amanta: 'Amanta', purnimanta: 'Purnimanta' };

/**
 * "Ekadashi (Shukla Paksha)" from a rule's tithi: 1-15 within the paksha, or 16-30 counted through the month. The fifteenth
 * is Purnima or Amavasya by its paksha, and has no name without one.
 */
function tithiName(tithi: unknown, paksha: unknown): string | null {
  if (typeof tithi !== 'number' || !Number.isInteger(tithi) || tithi < 1 || tithi > 30) return null;
  const within = tithi > 15 ? tithi - 15 : tithi;
  const half = tithi > 15 ? 'krishna' : asText(paksha);
  if (within === 15) {
    if (half === 'shukla') return CANONICAL_TITHI_NAMES[14];
    return half === 'krishna' ? CANONICAL_TITHI_NAMES[15] : null;
  }
  const pakshaName = own(PAKSHA, half)?.name;
  return pakshaName ? `${CANONICAL_TITHI_NAMES[within - 1]} (${pakshaName})` : CANONICAL_TITHI_NAMES[within - 1];
}

const LUNAR_DAY = 'Lunar day (tithi)';
const SKIPPED = 'Skipped tithi';
const DOUBLED = 'Tithi over two sunrises';
const UNDER_REVIEW = 'Under review';

/** A tithi present in (or through) one of the engine's windows. The engine's verdict is only in its log line. */
function presenceLine(details: Fields | null, verdict: string): FactorLine | null {
  const name = tithiName(details?.targetTithi, details?.targetPaksha);
  const period = own(PERIODS, asText(details?.period));
  const presence = own(PRESENCE, asText(details?.mode));
  if (!name || !period || !presence || !/: MATCHED\b/.test(verdict)) return null;
  if (details?.isExtendedMoonrise === true) {
    return {
      label: 'Moonrise',
      description: `There is no moonrise on this date itself, so the next one before sunrise is used. ${name} is present then.`,
    };
  }
  return {
    label: LUNAR_DAY,
    description: period.instant ? `${name} is present at ${period.name}.` : `${name} ${presence} ${period.name}.`,
  };
}

function skippedLine(name: string | null): FactorLine {
  return { label: SKIPPED, description: `${name ?? 'The tithi'} does not touch a sunrise this time, so the date follows the rule for a skipped tithi.` };
}

const underReview = (): FactorLine => ({
  label: UNDER_REVIEW,
  description: 'Sources give different dates for this observance, so it is still under review.',
});

const FACTORS: Record<string, (details: Fields | null, text: string) => FactorLine | null> = {
  tithi_presence_check: presenceLine,
  extended_moonrise_check: presenceLine,
  tithi_check: (details) => {
    const name = tithiName(details?.targetTithi, details?.targetPaksha);
    const actual = tithiName(details?.actualTithi, Number(details?.actualTithi) <= 15 ? 'shukla' : 'krishna');
    const matched = name && actual && (actual === name || actual.startsWith(`${name} (`));
    return matched ? { label: LUNAR_DAY, description: `${actual} is present at sunrise.` } : null;
  },
  paksha_check: (details) => {
    const paksha = own(PAKSHA, asText(details?.actualPaksha));
    if (!paksha || details?.actualPaksha !== details?.targetPaksha) return null;
    return { label: 'Lunar fortnight (paksha)', description: `It is ${paksha.name}, ${paksha.meaning}, at sunrise.` };
  },
  lunar_month_check: (details) => {
    const month = asText(details?.actualMasa);
    const system = own(MONTH_SYSTEMS, asText(details?.system));
    if (!month || !system || month.toLowerCase() !== asText(details?.targetMasa).toLowerCase()) return null;
    return { label: 'Lunar month', description: `The lunar month at sunrise is ${month} (${system} calendar).` };
  },
  nakshatra_check: (details) => {
    const star = asText(details?.actualNakshatra);
    if (!star || star.toLowerCase() !== asText(details?.targetNakshatra).toLowerCase()) return null;
    return { label: 'Nakshatra', description: `The Moon is in ${star} nakshatra at sunrise.` };
  },
  kshaya_tithi_detected: (details) => skippedLine(tithiName(details?.targetTithi, details?.targetPaksha)),
  // Reviewed decisions carry only a case id, so their sentence says what the code itself records.
  kshaya_tithi_skipped_at_sunrise: () => skippedLine(null),
  kshaya_tithi_prevails_before_sunrise: () => skippedLine(null),
  vrddhi_tithi_second_day_preferred: () => ({ label: DOUBLED, description: 'The tithi is present at two sunrises, and the second day is kept.' }),
  vrddhi_tithi_detected: (details) => {
    const name = tithiName(details?.targetTithi, details?.targetPaksha);
    return name ? { label: DOUBLED, description: `${name} is present at two sunrises, so the choice of day depends on the tradition’s rule.` } : null;
  },
  // A date under review carries an internal note as its text; the person gets one sentence.
  disputed_ratification: underReview,
  disputed_year: underReview,
  engine_error: () => ({ label: UNDER_REVIEW, description: 'The calculation could not settle this date, so it is still under review.' }),
};

export function factorLines(reasons: readonly unknown[] | null | undefined): FactorLine[] {
  const lines = (reasons ?? []).flatMap((entry) => {
    const reason = asFields(entry);
    const line = own(FACTORS, asText(reason?.code))?.(asFields(reason?.details), asText(reason?.text));
    return line ? [line] : [];
  });
  return lines.filter((line, index) => lines.findIndex((other) => other.description === line.description) === index);
}

// ── Disclosures ─────────────────────────────────────────────────────────────

/** Any other diagnostic is an internal flag or audit tag (`legacy_seed_corrected_…`, `kshaya_tithi`) and shows nothing. */
const DISCLOSURES: Record<string, string> = {
  latitude_proxy: 'High latitude prevents standard solar sunrise; astronomical proxy coordinates were used to determine daily timings.',
  compressed_night: 'Night duration is exceptionally short at this location; night ritual windows have been proportionally scaled.',
  vrddhi_tithi: 'This lunar tithi touches two consecutive sunrises.',
  extended_moonrise: 'Moonrise occurs late in the evening or past midnight local time.',
  // The founder chose the web sentence on 2026-12-14, told that the reference calendar is not used in every such case.
  incomplete_profile_materialisation: 'Showing Ujjain reference calendar while complete regional materialization is underway.',
  unspecified_tradition_default: 'Calculated using standard Smarta guidelines as no specific tradition profile was selected.',
};

export function disclosureLines(diagnostics: readonly unknown[] | null | undefined): string[] {
  const lines = (diagnostics ?? []).flatMap((code) => own(DISCLOSURES, asText(code)) ?? []);
  return [...new Set(lines)];
}

// ── Calendar and tradition names ────────────────────────────────────────────

/** "gaudiya_iskcon" → "Gaudiya Iskcon". A value that is already words ("Family custom") is left as it is. */
export function profileName(value: string | null | undefined): string {
  if (!value) return '';
  if (/[\sA-Z]/.test(value)) return value;
  return value.replace(/[-_]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** "north_indian_purnimanta" + "smarta" → "North Indian (Purnimanta) · Smarta". */
export function profileLabel(calendar: string | null | undefined, tradition: string | null | undefined): string {
  const parts = calendar?.match(/^(.*)_(amanta|purnimanta|solar)$/);
  const calendarName = parts ? `${profileName(parts[1])} (${profileName(parts[2])})` : profileName(calendar);
  return [calendarName, profileName(tradition)].filter(Boolean).join(' · ');
}

/**
 * The server ends a name with "(Smarta)" or "(Vaishnava)" when the two readings keep an Ekadashi on different days.
 * A screen that shows its own name for the observance keeps that ending, or both days read the same.
 */
export function withDateReading(name: string, observanceName: string | null | undefined, hindi = false): string {
  const reading = observanceName?.match(/\((Smarta|Vaishnava)\)$/)?.[1];
  if (!reading || name.includes(`(${reading})`)) return name;
  return `${name} (${hindi ? (reading === 'Smarta' ? 'स्मार्त' : 'वैष्णव') : reading})`;
}
