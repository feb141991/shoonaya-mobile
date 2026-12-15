import { isEditorialFieldDisplayable } from './observance-series-card-helpers';
import type { LocalizedEditorialField } from './observance-series-contract.generated';

/** Withheld/pending fields resolve to '' — never fall back to invented prose. */
export function resolveFestivalText(
  field: LocalizedEditorialField<{ en: string; hi?: string; pa?: string }> | undefined,
  lang: 'en' | 'hi' | 'pa' = 'en',
): string {
  if (!field || !isEditorialFieldDisplayable(field)) return '';
  if (lang === 'hi' && field.value.hi && field.translationStatus?.hi !== 'pending') return field.value.hi;
  if (lang === 'pa' && field.value.pa && field.translationStatus?.pa !== 'pending') return field.value.pa;
  if (field.translationStatus?.en === 'pending') return '';
  return field.value.en || '';
}

/** Withheld/pending fields resolve to [] — never fall back to invented prose. */
export function resolveFestivalList(
  field: LocalizedEditorialField<{ en: string[]; hi?: string[]; pa?: string[] }> | undefined,
  lang: 'en' | 'hi' | 'pa' = 'en',
): string[] {
  if (!field || !isEditorialFieldDisplayable(field)) return [];
  if (lang === 'hi' && field.value.hi?.length && field.translationStatus?.hi !== 'pending') return field.value.hi;
  if (lang === 'pa' && field.value.pa?.length && field.translationStatus?.pa !== 'pending') return field.value.pa;
  if (field.translationStatus?.en === 'pending') return [];
  return field.value.en || [];
}

/**
 * True when any of `lists` repeats a line the card has not cleared. A published story can carry a copy of a withheld
 * list, and the story's own approval does not clear the card's record (AGENTS.md section 49).
 */
export function repeatsWithheldList(
  field: LocalizedEditorialField<{ en: string[]; hi?: string[]; pa?: string[] }> | undefined,
  lists: (string[] | undefined)[],
): boolean {
  if (!field) return false;
  const displayable = isEditorialFieldDisplayable(field);
  const tidy = (line: string) => line.replace(/\s+/g, ' ').trim();
  const withheld = new Set(
    (['en', 'hi', 'pa'] as const)
      .filter((lang) => !displayable || field.translationStatus?.[lang] === 'pending')
      .flatMap((lang) => field.value[lang] ?? [])
      .map(tidy),
  );
  return lists.some((list) => list?.some((line) => withheld.has(tidy(line))));
}

/** Only a festival whose core narrative fields have cleared editorial review is safe to show. */
export function isFestivalPublishable(festival: {
  significance: LocalizedEditorialField<{ en: string }>;
  rituals: LocalizedEditorialField<{ en: string[] }>;
}): boolean {
  return isEditorialFieldDisplayable(festival.significance) && isEditorialFieldDisplayable(festival.rituals);
}

/**
 * A mantra verse (Sanskrit and transliteration) is shown only when its own
 * editorial field is displayable. The verse carries no status of its own; the
 * mantra's translation field is the only review record it has. Reviewing a
 * card's prose does not review its verse (AGENTS.md section 48).
 */
export function resolveFestivalMantraVerse(
  mantra:
    | {
        sanskrit: string;
        transliteration: string;
        translation: LocalizedEditorialField<{ en: string; hi?: string; pa?: string }>;
      }
    | null
    | undefined,
): { sanskrit: string; transliteration: string } {
  if (!mantra || !isEditorialFieldDisplayable(mantra.translation)) {
    return { sanskrit: '', transliteration: '' };
  }
  return { sanskrit: mantra.sanskrit, transliteration: mantra.transliteration };
}

/** Raw mantra drafts must never bypass the editorial gate through share-card rendering. */
export function resolveFestivalShareHeadline(input: {
  publishable: boolean;
  mantraText?: string;
  mantraTranslation: string;
  tagline: string;
}): string {
  if (!input.publishable) return '';
  return input.mantraText && input.mantraTranslation ? input.mantraText : input.tagline;
}
