/**
 * Whose festival dates a sampradaya choice sees, for the line under the choices
 * in Profile (decision 2026-12-08: a choice must not imply a calendar of its own
 * when it has none).
 *
 * The method comes from the server (/api/traditions works it out from
 * tradition_profiles with the same lookup the calendar uses). The app keeps no
 * copy of the mapping (AGENTS.md section 1); when the server did not say
 * (offline, an older server), nothing is shown rather than a guess.
 *
 * Kept free of React Native imports so it can be tested directly.
 */

/** The method whose festival dates a choice sees where traditions keep different dates. */
export type SampradayaDateMethod = 'smarta' | 'vaishnava';

/** A sampradaya as /api/traditions sends it. */
export interface SampradayaSubcategory {
  key: string;
  label_en: string;
  date_method?: SampradayaDateMethod | null;
  date_method_is_fallback?: boolean;
}

export interface SampradayaOption {
  value: string;
  label: string;
  dateMethod?: SampradayaDateMethod | null;
  dateMethodIsFallback?: boolean;
}

export function toSampradayaOption(s: SampradayaSubcategory): SampradayaOption {
  const dateMethod = s.date_method === 'smarta' || s.date_method === 'vaishnava' ? s.date_method : null;
  return {
    value: s.key,
    label: s.label_en || s.key,
    dateMethod,
    dateMethodIsFallback: dateMethod !== null && s.date_method_is_fallback === true,
  };
}

export function sampradayaDateMethodNote(option: SampradayaOption | null | undefined): string | null {
  if (!option?.dateMethod) return null;
  const method = option.dateMethod === 'vaishnava' ? 'Vaishnava' : 'Smarta';
  const base = `Where traditions keep different festival dates, such as Janmashtami, you’ll see the ${method} date.`;
  return option.dateMethodIsFallback ? `${base} Your tradition’s own calendar may differ.` : base;
}
