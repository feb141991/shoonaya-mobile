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
 * translation field is the gate, exactly as the backend content test treats it
 * ("mantra must remain withheld"). Reading `mantra.sanskrit` directly, as the
 * festival screen once did, shows an unsourced verse the moment the rest of the
 * card is promoted (AGENTS.md section 3).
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

const LABELLED_FESTIVAL_FIELDS = ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'] as const;

type EditorialFieldLike = LocalizedEditorialField<unknown> | null | undefined;

/**
 * True when the person is being shown text that a named reviewer approved but
 * that cites no source. That text is allowed on screen only with a visible
 * label (AGENTS.md section 3: "explicitly labelled"). Sourced and
 * council-reviewed fields never trigger it, and neither does withheld text.
 */
export function festivalHasUnsourcedEditorial(
  festival: Partial<Record<(typeof LABELLED_FESTIVAL_FIELDS)[number], EditorialFieldLike>> | null | undefined,
): boolean {
  if (!festival) return false;
  return LABELLED_FESTIVAL_FIELDS.some((key) => {
    const field = festival[key];
    return Boolean(field)
      && isEditorialFieldDisplayable(field)
      && field!.status === 'reviewed_editorial'
      && field!.sourceRefs.length === 0;
  });
}

/** The visible label shown with unsourced reviewed text. English is the fallback for Punjabi (these cards are not offered in Punjabi). */
export function unsourcedEditorialLabel(lang: 'en' | 'hi' | 'pa'): string {
  return lang === 'hi'
    ? 'संपादकीय पाठ: समीक्षित है, पर अभी किसी शास्त्रीय स्रोत से जुड़ा नहीं है।'
    : 'Editorial text: reviewed, but not yet linked to a classical source.';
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
