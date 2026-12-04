/** Home's canonical, sourced text; this module never calculates a tithi or observance. */
export interface MorningBlessingInput {
  ownerUserId: string | null;
  activeUserId: string | null;
  calendarStatus: string | undefined;
  calendarDate: string;
  timezone: string;
  latitude: number;
  longitude: number;
  calendarProfile?: string;
  sampradaya?: string | null;
  tradition: string;
  language: 'en' | 'hi' | 'pa';
  tithiName: string;
  cityName: string;
  sacredText: { original: string; meaning: string; source: string };
}

export interface MorningBlessingContent {
  contextKey: string;
  date: string;
  tradition: string;
  title: string;
  caption: string;
  source: string;
  cityName: string;
}

export function profileCivilTime(timezone: string, now: Date): { date: string; minutes: number } | null {
  if (!timezone || !Number.isFinite(now.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now);
    const part = (type: string) => parts.find((entry) => entry.type === type)?.value;
    return {
      date: `${part('year')}-${part('month')}-${part('day')}`,
      minutes: Number(part('hour')) * 60 + Number(part('minute')),
    };
  } catch {
    // An invalid profile timezone must not quietly become the device timezone.
    return null;
  }
}

export function resolveMorningBlessing(input: MorningBlessingInput, now = new Date()): MorningBlessingContent | null {
  if (!input.ownerUserId || input.ownerUserId !== input.activeUserId || input.calendarStatus !== 'ready') return null;
  if (typeof input.calendarProfile !== 'string' || !input.calendarProfile.trim() || !Number.isFinite(input.latitude) || !Number.isFinite(input.longitude)
    || Math.abs(input.latitude) > 90 || Math.abs(input.longitude) > 180) return null;
  const local = profileCivilTime(input.timezone, now);
  if (!local || local.minutes < 390 || local.minutes >= 660 || local.date !== input.calendarDate) return null;
  const source = typeof input.sacredText?.source === 'string' ? input.sacredText.source.trim() : '';
  const original = typeof input.sacredText?.original === 'string' ? input.sacredText.original.trim() : '';
  const caption = original || (typeof input.sacredText?.meaning === 'string' ? input.sacredText.meaning.trim() : '');
  const tithi = typeof input.tithiName === 'string' ? input.tithiName.trim() : '';
  if (!source || !caption || !tithi || typeof input.cityName !== 'string' || !input.cityName.trim()) return null;
  return {
    contextKey: JSON.stringify([1, input.ownerUserId, input.tradition, input.timezone, input.latitude,
      input.longitude, input.calendarProfile, input.sampradaya ?? null, input.language, source]),
    date: local.date,
    tradition: input.tradition,
    title: tithi,
    caption,
    source,
    cityName: input.cityName,
  };
}

export function buildMorningBlessingMessage(content: MorningBlessingContent): string {
  return `${content.title} · ${content.cityName} · ${content.date}\n\n${content.caption}\n\n${content.source}\n\nShared from Shoonaya: https://www.shoonaya.com/get`;
}
