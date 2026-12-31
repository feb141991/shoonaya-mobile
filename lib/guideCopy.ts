import type { AppLanguage } from '@/lib/language-runtime';

// The words of a first-visit guide (components/guide/GuideTour.tsx). A step is a title and one short sentence, and it
// says only what the control on screen does: no scripture, ritual rule or date is stated in a tip (AGENTS.md section 3).
//
// English and Hindi are written for every step. Punjabi is optional: a step without it shows English, because no
// native speaker has reviewed new Punjabi interface copy (section 27). The first four Home steps keep the Punjabi they
// already had.

export type GuideText = { title: string; body: string };
export type GuideStepCopy = { en: GuideText; hi: GuideText; pa?: GuideText };

export function guideText(copy: GuideStepCopy, lang: AppLanguage): GuideText {
  return copy[lang] ?? copy.en;
}

export type GuideLabels = { skip: string; next: string; done: string };

export const GUIDE_LABELS: Record<AppLanguage, GuideLabels> = {
  en: { skip: 'Skip', next: 'Next', done: 'Got it' },
  hi: { skip: 'छोड़ें', next: 'आगे', done: 'समझ गया' },
  pa: { skip: 'ਛੱਡੋ', next: 'ਅੱਗੇ', done: 'ਸਮਝ ਗਏ' },
};
