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
