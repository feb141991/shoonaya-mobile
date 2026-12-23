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

type CardField = LocalizedEditorialField<{ en: string | string[]; hi?: string | string[]; pa?: string | string[] }>;

const tidy = (line: string) => line.replace(/\s+/g, ' ').trim();

/** Every line, in every language, of a card field the card has not cleared (withheld, or a translation still pending). */
function withheldLines(field: CardField | undefined): Set<string> {
  if (!field) return new Set();
  const displayable = isEditorialFieldDisplayable(field);
  return new Set(
    (['en', 'hi', 'pa'] as const)
      .filter((lang) => !displayable || field.translationStatus?.[lang] === 'pending')
      .flatMap((lang) => field.value[lang] ?? [])
      .map(tidy),
  );
}

/**
 * True when any of `lists` repeats a line the card has not cleared. A published story can carry a copy of a withheld
 * list, and the story's own approval does not clear the card's record (AGENTS.md section 49).
 */
export function repeatsWithheldList(
  field: LocalizedEditorialField<{ en: string[]; hi?: string[]; pa?: string[] }> | undefined,
  lists: (string[] | undefined)[],
): boolean {
  const withheld = withheldLines(field);
  return lists.some((list) => list?.some((line) => withheld.has(tidy(line))));
}

/**
 * The same check for a single text (significance, tagline, a translation): true when any `texts` entry, from any
 * language of the story, repeats the card's text word for word while the card has not cleared it. Also true for a
 * cleared field marked `replacesStory`: the approved text is the page's text, so no story text takes its place.
 */
export function repeatsWithheldText(
  field: (LocalizedEditorialField<{ en: string; hi?: string; pa?: string }> & { replacesStory?: boolean }) | undefined,
  texts: (string | undefined)[],
): boolean {
  if (field?.replacesStory && isEditorialFieldDisplayable(field)) return true;
  const withheld = withheldLines(field);
  return texts.some((text) => Boolean(text) && withheld.has(tidy(text as string)));
}

/**
 * The same check for a story's verse: true when the card's mantra is withheld (its translation has not cleared)
 * and any language of the story repeats its Sanskrit, transliteration or translation.
 */
export function repeatsWithheldVerse(
  mantra:
    | {
        sanskrit: string;
        transliteration: string;
        translation: LocalizedEditorialField<{ en: string; hi?: string; pa?: string }> & { replacesStory?: boolean };
      }
    | null
    | undefined,
  verses: ({ original?: string; transliteration?: string; translation?: string } | null | undefined)[],
): boolean {
  if (!mantra) return false;
  const withheld = withheldLines(mantra.translation);
  if (isEditorialFieldDisplayable(mantra.translation)) {
    // Approved as this page's verse: no story verse takes its place, in any language.
    if (mantra.translation.replacesStory) return true;
    // A cleared translation clears the verse too (resolveFestivalMantraVerse); only a pending language can still be copied.
    return verses.some((v) => v?.translation && withheld.has(tidy(v.translation)));
  }
  withheld.add(tidy(mantra.sanskrit));
  withheld.add(tidy(mantra.transliteration));
  return verses.some((v) => [v?.original, v?.transliteration, v?.translation].some((t) => Boolean(t) && withheld.has(tidy(t as string))));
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
