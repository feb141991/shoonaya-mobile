/**
 * What the four newer widgets say: Dharm Veer, Panchang, sunrise countdown and Japa (AGENTS.md section 60).
 * Pure: no storage, no network, no React. Every card is one shape, so the iPhone and Android widgets draw all of them
 * with the same code, and the iPhone gets a timeline of cards worked out here, in the app, because a widget cannot
 * run this code.
 */
import { calculatePanchang } from '@sangam/panchang-engine';

import { buildSolarDay, formatClock, formatDuration, localNoonInstant, minutesNowIn, type SolarDay } from '../solarDay';
import { addDays, civilDateIn, startOfCivilDay, type WidgetLanguage } from './sacredDays';

export type WidgetCard = {
  heading: string;
  title: string;
  subtitle: string;
  detail: string;
  /** A row of ten segments (filled and empty) for a fraction of something, or null when there is no fraction to show. */
  bar: string | null;
  url: string;
};

/** Which widget a card belongs to. The names are the ones registered in app.json. */
export type CardWidgetName = 'DharmVeerWidget' | 'PanchangWidget' | 'SunWidget' | 'JapaWidget';
export const CARD_WIDGETS: CardWidgetName[] = ['DharmVeerWidget', 'PanchangWidget', 'SunWidget', 'JapaWidget'];

/** Hero of the day exactly as Home received it from the server, for the civil date Home was loaded for. */
export type DharmVeerWidgetState = { date: string; name: string; tagline: string };
/** Whether today's mala is done and the streak, as Home received them. Never a count of rounds: no source for one is reliable. */
export type JapaWidgetState = { date: string; done: boolean; streak: number };
export type SkyPlace = { lat: number; lon: number; timezone: string; city: string | null; source: 'saved' | 'reference' };

export type WidgetExtrasRecord = {
  schemaVersion: 1;
  savedAt: string;
  /** Time zone Home's date was counted in; "today" for the Dharm Veer and Japa cards is read in it. */
  timezone: string;
  language: WidgetLanguage;
  dharmVeer: DharmVeerWidgetState | null;
  japa: JapaWidgetState | null;
  sky: (SkyPlace & { savedAt: string }) | null;
};

const COPY = {
  en: {
    open: 'Open Shoonaya', veer: 'Dharm Veer', veerOpen: 'to meet today’s Dharm Veer', japa: 'Japa', done: 'Mala done today', begin: 'Begin today’s mala',
    streak: (n: number) => `${n}-day streak`, japaOpen: 'to see today’s mala', sunrise: 'Sunrise', sunset: 'Sunset', sunriseIn: (d: string) => `Sunrise in ${d}`,
    sunsetIn: (d: string) => `Sunset in ${d}`, noSun: 'No sunrise or sunset today', panchang: 'Panchang', nakshatra: 'Nakshatra', rahu: 'Rahu Kaal',
    reference: 'Ujjain reference', yourPlace: 'Your place', refresh: 'to refresh',
  },
  hi: {
    open: 'Shoonaya खोलें', veer: 'धर्म वीर', veerOpen: 'आज के धर्म वीर से मिलने के लिए', japa: 'जप', done: 'आज की माला पूरी हुई', begin: 'आज की माला शुरू करें',
    streak: (n: number) => `${n} दिन लगातार`, japaOpen: 'आज की माला देखने के लिए', sunrise: 'सूर्योदय', sunset: 'सूर्यास्त', sunriseIn: (d: string) => `सूर्योदय में ${d}`,
    sunsetIn: (d: string) => `सूर्यास्त में ${d}`, noSun: 'आज सूर्योदय या सूर्यास्त नहीं', panchang: 'पंचांग', nakshatra: 'नक्षत्र', rahu: 'राहु काल',
    reference: 'उज्जैन संदर्भ', yourPlace: 'आपका स्थान', refresh: 'ताज़ा करने के लिए',
  },
} as const;
const copyFor = (language: WidgetLanguage) => (language === 'hi' ? COPY.hi : COPY.en);

const link = (path: string) => `shoonaya:/${path}`;
const SEGMENTS = 10;

export function progressBar(fraction: number | null): string | null {
  if (fraction === null || !Number.isFinite(fraction)) return null;
  const filled = Math.round(Math.min(1, Math.max(0, fraction)) * SEGMENTS);
  return '▰'.repeat(filled) + '▱'.repeat(SEGMENTS - filled);
}

/** Shown when a widget has nothing it may say: nobody signed in, nothing saved, or the saved day is not today. */
export function openCard(heading: string, reason: string, language: WidgetLanguage, path = '/home'): WidgetCard {
  return { heading, title: copyFor(language).open, subtitle: reason, detail: '', bar: null, url: link(path) };
}

export function dharmVeerCard(record: WidgetExtrasRecord | null, today: string): WidgetCard {
  const language = record?.language ?? 'en';
  const copy = copyFor(language);
  const veer = record?.dharmVeer;
  // The hero is the server's choice for one day. On any other day it is not known, so none is named (AGENTS.md section 2).
  if (!veer || veer.date !== today || !veer.name) return openCard(copy.veer, copy.veerOpen, language, '/dharm-veer');
  return { heading: copy.veer, title: veer.name, subtitle: veer.tagline, detail: '', bar: null, url: link('/dharm-veer') };
}

export function japaCard(record: WidgetExtrasRecord | null, today: string): WidgetCard {
  const language = record?.language ?? 'en';
  const copy = copyFor(language);
  const japa = record?.japa;
  if (!japa || japa.date !== today) return openCard(copy.japa, copy.japaOpen, language, '/bhakti/mala');
  return {
    heading: copy.japa, title: japa.done ? copy.done : copy.begin, subtitle: japa.streak > 0 ? copy.streak(japa.streak) : '', detail: '',
    bar: progressBar(japa.done ? 1 : 0), url: link('/bhakti/mala'),
  };
}

/** The engine writes "07:06 AM"; the screen and these widgets write "7:06 AM". */
const trimZeros = (text: string) => text.replace(/\b0(\d:\d\d)/g, '$1');
const placeLabel = (sky: SkyPlace, language: WidgetLanguage) => (sky.source === 'reference' ? copyFor(language).reference : sky.city || copyFor(language).yourPlace);

/** The Panchang for the place's civil day, from the same call the Panchang screen makes (anchored at local noon). */
export function panchangCard(sky: SkyPlace | null, now: Date, language: WidgetLanguage = 'en'): WidgetCard {
  const copy = copyFor(language);
  if (!sky) return openCard(copy.panchang, copy.refresh, language, '/panchang');
  const date = civilDateIn(sky.timezone, now);
  const p = calculatePanchang(localNoonInstant(date, sky.timezone), sky.lat, sky.lon, sky.timezone);
  return {
    heading: `${copy.panchang} · ${placeLabel(sky, language)}`,
    title: `${p.paksha} ${p.tithi}`,
    subtitle: `${copy.nakshatra} ${p.nakshatra}`,
    detail: trimZeros(`${copy.sunrise} ${p.sunrise} · ${copy.sunset} ${p.sunset} · ${copy.rahu} ${p.rahuKaal}`),
    bar: null,
    url: link('/panchang'),
  };
}

type DayMemo = Map<string, SolarDay | null>;
function solarDayOn(sky: SkyPlace, date: string, memo: DayMemo): SolarDay | null {
  if (!memo.has(date)) {
    const result = buildSolarDay({ civilDate: date, lat: sky.lat, lon: sky.lon, timezone: sky.timezone });
    memo.set(date, result.ok ? result.day : null);
  }
  return memo.get(date) ?? null;
}

/** Counts down to the next sunrise or sunset at the place, and fills a bar with how much of the daylight has passed. */
export function sunCard(sky: SkyPlace | null, now: Date, language: WidgetLanguage = 'en', memo: DayMemo = new Map()): WidgetCard {
  const copy = copyFor(language);
  if (!sky) return openCard(copy.sunrise, copy.refresh, language, '/solar-day');
  const heading = `${copy.sunrise} · ${placeLabel(sky, language)}`;
  const date = civilDateIn(sky.timezone, now);
  const day = solarDayOn(sky, date, memo);
  if (!day) return { heading, title: copy.noSun, subtitle: '', detail: '', bar: null, url: link('/solar-day') };
  const minutes = minutesNowIn(sky.timezone, now);
  const times = `${copy.sunrise} ${formatClock(day.sunrise)} · ${copy.sunset} ${formatClock(day.sunset)}`;
  if (minutes < day.sunrise) {
    return { heading, title: copy.sunriseIn(formatDuration(day.sunrise - minutes)), subtitle: times, detail: '', bar: progressBar(0), url: link('/solar-day') };
  }
  if (minutes < day.sunset) {
    const fraction = (minutes - day.sunrise) / (day.sunset - day.sunrise);
    return { heading, title: copy.sunsetIn(formatDuration(day.sunset - minutes)), subtitle: times, detail: '', bar: progressBar(fraction), url: link('/solar-day') };
  }
  // After sunset: the next sunrise is tomorrow's, counted from this evening's clock.
  const tomorrow = solarDayOn(sky, addDays(date, 1), memo);
  if (!tomorrow) return { heading, title: copy.noSun, subtitle: '', detail: '', bar: null, url: link('/solar-day') };
  const untilSunrise = 24 * 60 - minutes + tomorrow.sunrise;
  return { heading, title: copy.sunriseIn(formatDuration(untilSunrise)), subtitle: `${copy.sunrise} ${formatClock(tomorrow.sunrise)}`, detail: '', bar: progressBar(1), url: link('/solar-day') };
}

export const SUN_STEP_MINUTES = 30;
const SUN_HOURS_AHEAD = 36;

/** One card now, then every half hour for 36 hours, then an "open the app" card: a countdown must never run on past its data. */
export function sunTimeline(sky: SkyPlace | null, now: Date, language: WidgetLanguage = 'en'): { date: Date; card: WidgetCard }[] {
  if (!sky) return [{ date: now, card: sunCard(null, now, language) }];
  const memo: DayMemo = new Map();
  const entries = [{ date: now, card: sunCard(sky, now, language, memo) }];
  const step = SUN_STEP_MINUTES * 60_000;
  const first = Math.ceil(now.getTime() / step) * step;
  let at = first === now.getTime() ? first + step : first;
  const last = now.getTime() + SUN_HOURS_AHEAD * 3_600_000;
  for (; at <= last; at += step) entries.push({ date: new Date(at), card: sunCard(sky, new Date(at), language, memo) });
  entries.push({ date: new Date(last + step), card: sunCard(null, now, language) });
  return entries;
}

/** The Panchang for today, then for each of the next two days at their first moment, then "open the app". */
export function panchangTimeline(sky: SkyPlace | null, now: Date, language: WidgetLanguage = 'en'): { date: Date; card: WidgetCard }[] {
  if (!sky) return [{ date: now, card: panchangCard(null, now, language) }];
  const today = civilDateIn(sky.timezone, now);
  const entries = [{ date: now, card: panchangCard(sky, now, language) }];
  for (let offset = 1; offset <= 2; offset += 1) {
    const start = startOfCivilDay(addDays(today, offset), sky.timezone);
    entries.push({ date: start, card: panchangCard(sky, start, language) });
  }
  entries.push({ date: startOfCivilDay(addDays(today, 3), sky.timezone), card: panchangCard(null, now, language) });
  return entries;
}

/** Now, then each midnight for a week, then "open the app", for a card that changes with the civil day. */
export function dayTimeline(
  record: WidgetExtrasRecord | null, now: Date, build: (record: WidgetExtrasRecord | null, today: string) => WidgetCard,
): { date: Date; card: WidgetCard }[] {
  if (!record) return [{ date: now, card: build(null, '') }];
  const today = civilDateIn(record.timezone, now);
  const entries = [{ date: now, card: build(record, today) }];
  for (let offset = 1; offset <= 7; offset += 1) {
    const day = addDays(today, offset);
    entries.push({ date: startOfCivilDay(day, record.timezone), card: build(record, day) });
  }
  return entries;
}

/** The card a widget shows at an instant. Android calls this every 30 minutes; the iPhone reads it from a timeline. */
export function cardFor(name: CardWidgetName, record: WidgetExtrasRecord | null, now: Date): WidgetCard {
  const language = record?.language ?? 'en';
  switch (name) {
    case 'DharmVeerWidget': return dharmVeerCard(record, record ? civilDateIn(record.timezone, now) : '');
    case 'JapaWidget': return japaCard(record, record ? civilDateIn(record.timezone, now) : '');
    case 'PanchangWidget': return panchangCard(record?.sky ?? null, now, language);
    case 'SunWidget': return sunCard(record?.sky ?? null, now, language);
  }
}

export function timelineFor(name: CardWidgetName, record: WidgetExtrasRecord | null, now: Date): { date: Date; card: WidgetCard }[] {
  const language = record?.language ?? 'en';
  switch (name) {
    case 'DharmVeerWidget': return dayTimeline(record, now, dharmVeerCard);
    case 'JapaWidget': return dayTimeline(record, now, japaCard);
    case 'PanchangWidget': return panchangTimeline(record?.sky ?? null, now, language);
    case 'SunWidget': return sunTimeline(record?.sky ?? null, now, language);
  }
}
