/**
 * What the home screen widgets show, worked out from the server's confirmed days only (AGENTS.md section 2).
 * Pure: no storage, no network, no React. The iPhone gets one entry per midnight; Android asks again every 30 minutes.
 */
import { getNativeSeriesCardCopy } from '../observance-series-card-helpers';

export type WidgetLanguage = 'en' | 'hi' | 'pa';
export type WidgetDay = { date: string; name: string; kind: 'vrat' | 'festival' | 'other'; path: string };
export type WidgetDaysRecord = {
  schemaVersion: 1;
  savedAt: string;
  timezone: string;
  language: WidgetLanguage;
  /** Tradition, calendar and language the days were fetched for; a different key fetches again. */
  contextKey: string;
  /** Last civil date the fetched range covers. After it the widget knows nothing and says so. */
  coversUntil: string;
  days: WidgetDay[];
};
export type WidgetView = {
  heading: string;
  /** Heading of the widget that lists several days. */
  listHeading: string;
  items: { name: string; when: string }[];
  /** Shown instead of days when there are none to show, or under them when the saved copy is getting old. */
  note: string;
  url: string;
};

export const WIDGET_RANGE_DAYS = 60;
export const WIDGET_STALE_AFTER_DAYS = 14;
const DAY_MS = 86_400_000;

const COPY = {
  en: { vrat: 'Next vrat', festival: 'Next festival', other: 'Next sacred day', list: 'Coming up', open: 'Open Shoonaya to see your upcoming days', saved: 'Open Shoonaya to refresh' },
  hi: { vrat: 'अगला व्रत', festival: 'अगला पर्व', other: 'अगला पावन दिन', list: 'आने वाले दिन', open: 'आने वाले दिन देखने के लिए ऐप खोलें', saved: 'ताज़ा करने के लिए ऐप खोलें' },
} as const;
const copyFor = (language: WidgetLanguage) => (language === 'hi' ? COPY.hi : COPY.en);

const isIsoDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.trim() : null);
const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);
export const addDays = (iso: string, days: number) => new Date((dayNumber(iso) + days) * DAY_MS).toISOString().slice(0, 10);

function civilParts(instant: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(instant);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: read('year'), month: read('month'), day: read('day'), hour: read('hour') % 24, minute: read('minute'), second: read('second') };
}

export function civilDateIn(timezone: string, instant: Date): string {
  const { year, month, day } = civilParts(instant, timezone);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** The instant a civil day begins in a time zone. Asked twice so a clock change that night does not shift it. */
export function startOfCivilDay(iso: string, timezone: string): Date {
  const wanted = Date.parse(`${iso}T00:00:00Z`);
  let instant = wanted;
  for (let pass = 0; pass < 2; pass += 1) {
    const p = civilParts(new Date(instant), timezone);
    instant += wanted - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  }
  return new Date(instant);
}

/** Reads `/api/calendar/upcoming`. `null` means the answer cannot be used, which is not the same as "no days". */
export function parseWidgetDays(body: unknown, language: WidgetLanguage): { from: string; days: WidgetDay[] } | null {
  const record = body as { from?: unknown; displayObservances?: unknown } | null;
  if (!record || !isIsoDate(record.from) || !Array.isArray(record.displayObservances)) return null;
  const days: WidgetDay[] = [];
  for (const item of record.displayObservances as Record<string, unknown>[]) {
    if (!item || item.status !== 'resolved' || !isIsoDate(item.civilDate)) continue;
    const local = language === 'hi' ? text(item.display_name_local) : language === 'pa' ? text(item.display_name_pa) : null;
    const name = local ?? text(item.display_name);
    const slug = text(item.route_slug) ?? text(item.slug);
    if (!name || !slug) continue;
    const kind = item.route_kind === 'vrat' ? 'vrat' : item.route_kind === 'festival' ? 'festival' : 'other';
    const path = kind === 'other' ? `/panchang?date=${item.civilDate}` : `/${kind}/${encodeURIComponent(slug)}`;
    if (!days.some((day) => day.date === item.civilDate && day.name === name)) days.push({ date: item.civilDate, name, kind, path });
  }
  return { from: record.from, days: days.sort((a, b) => a.date.localeCompare(b.date)) };
}

const linkTo = (path: string) => `shoonaya:/${path}`;

export function emptyWidgetView(language: WidgetLanguage = 'en'): WidgetView {
  return { heading: 'Shoonaya', listHeading: 'Shoonaya', items: [], note: copyFor(language).open, url: linkTo('/vrat') };
}

export function widgetViewOn(record: WidgetDaysRecord | null, today: string): WidgetView {
  // Nobody signed in, or nothing fetched yet. A guest gets no days, so opening the app alone would not help them.
  if (!record) return { ...emptyWidgetView(), note: 'Open Shoonaya and sign in to see your upcoming days' };
  const upcoming = record.days.filter((day) => day.date >= today).slice(0, 3);
  if (today > record.coversUntil || upcoming.length === 0) return emptyWidgetView(record.language);
  const when = getNativeSeriesCardCopy(record.language);
  const copy = copyFor(record.language);
  const age = dayNumber(today) - dayNumber(civilDateIn(record.timezone, new Date(record.savedAt)));
  return {
    heading: copy[upcoming[0].kind],
    listHeading: copy.list,
    items: upcoming.map((day) => {
      const left = dayNumber(day.date) - dayNumber(today);
      return { name: day.name, when: left === 0 ? when.today : left === 1 ? when.tomorrow : when.inDays(left).replace(/^in /, 'In ') };
    }),
    note: age > WIDGET_STALE_AFTER_DAYS ? copy.saved : '',
    url: linkTo(upcoming[0].path),
  };
}

/** Now, then every midnight until the saved days run out, then the "open the app" view. */
export function widgetTimeline(record: WidgetDaysRecord | null, now: Date): { date: Date; view: WidgetView }[] {
  if (!record) return [{ date: now, view: emptyWidgetView() }];
  const today = civilDateIn(record.timezone, now);
  const entries = [{ date: now, view: widgetViewOn(record, today) }];
  for (let day = addDays(today, 1); day <= addDays(record.coversUntil, 1); day = addDays(day, 1)) {
    entries.push({ date: startOfCivilDay(day, record.timezone), view: widgetViewOn(record, day) });
  }
  return entries;
}
