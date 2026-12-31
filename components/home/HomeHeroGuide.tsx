import { useMemo, type RefObject } from 'react';
import type { ScrollView, View } from 'react-native';

import { GuideTour, type GuideTourStep } from '@/components/guide/GuideTour';
import { guideTargetRef } from '@/lib/guideTargets';
import { guideText, type GuideStepCopy } from '@/lib/guideCopy';
import type { AppLanguage } from '@/lib/language-runtime';
import { GUIDED_TOUR_STEP_COUNT } from '@/lib/homeDiscovery';
import { HOME_EXTRA_STEPS } from '@/lib/screenGuides';

// Home attaches the guide's targets through this one import.
export { guideTarget } from '@/lib/guideTargets';

// Home's first-visit guide. Each step lights the control it is about (the rest of Home is dimmed) and the tip sits
// beside it with an arrow; see GuideTour for the measuring and scrolling, GuideSpotlight for the motion and
// lib/homeGuideLayout.ts for the placement rules. Where a target cannot be measured, or is not fully on screen, the
// tip docks to the bottom and nothing is lit.
//
// Nine steps: the four controls in the hero, then Sacred Days, Dharm Veer and the quiz further down Home (the guide
// scrolls Home to each), then Dharma Mitra's floating scroll and the bottom menu, which float above Home and need no
// scrolling. It runs once per account, session 1, before the artwork cue's own session-3+ gate -- see
// isGuidedTourEligible/isHeroArtworkCueEligible in lib/homeDiscovery.ts, which also makes sure the two never show at
// once.
//
// The lit control stays tappable (touches pass through the cut-out), so the copy's "tap here" is true; the rest of Home
// is blocked until the guide is finished or skipped. Tapping a control that opens a sheet hides the guide while the
// sheet is open (hasBlockingHomeSurface), and it returns on the same step.

export type HomeGuideStep =
  | 'mood'
  | 'greeting'
  | 'panchang'
  | 'backdrop'
  | 'sacredDays'
  | 'dharmVeer'
  | 'quiz'
  | 'dharmaMitra'
  | 'nav';
const STEP_ORDER: HomeGuideStep[] = ['mood', 'greeting', 'panchang', 'backdrop', 'sacredDays', 'dharmVeer', 'quiz', 'dharmaMitra', 'nav'];
type HeroStepKey = 'mood' | 'greeting' | 'panchang' | 'backdrop';

const HERO_ICON: Record<HeroStepKey, GuideTourStep['icon']> = {
  mood: 'smile',
  greeting: 'edit-2',
  panchang: 'calendar',
  backdrop: 'image',
};

const COPY: Record<AppLanguage, { skip: string; next: string; done: string; steps: Record<HeroStepKey, { title: string; body: string }> }> = {
  en: {
    skip: 'Skip',
    next: 'Next',
    done: 'Got it',
    steps: {
      mood: { title: 'Check in with your mood', body: 'Tap here to log how you feel and get a matched practice.' },
      greeting: { title: 'Your greeting', body: 'Tap the pencil to personalize it anytime.' },
      panchang: { title: "Today's Panchang", body: 'Tap the pills for tithi, nakshatra, and sacred days.' },
      backdrop: { title: 'Change your backdrop', body: 'Tap the icon in the corner to pick new artwork.' },
    },
  },
  hi: {
    skip: 'छोड़ें',
    next: 'आगे',
    done: 'समझ गया',
    steps: {
      mood: { title: 'अपने मूड की जाँच करें', body: 'अपनी भावना दर्ज करने और उपयुक्त अभ्यास पाने के लिए यहाँ टैप करें।' },
      greeting: { title: 'आपका अभिवादन', body: 'इसे व्यक्तिगत बनाने के लिए कभी भी पेंसिल पर टैप करें।' },
      panchang: { title: 'आज का पंचांग', body: 'तिथि, नक्षत्र और पावन दिवसों के लिए पिल्स पर टैप करें।' },
      backdrop: { title: 'अपना बैकग्राउंड बदलें', body: 'नई कलाकृति चुनने के लिए कोने में आइकन पर टैप करें।' },
    },
  },
  pa: {
    skip: 'ਛੱਡੋ',
    next: 'ਅੱਗੇ',
    done: 'ਸਮਝ ਗਏ',
    steps: {
      mood: { title: 'ਆਪਣੇ ਮੂਡ ਦੀ ਜਾਂਚ ਕਰੋ', body: 'ਆਪਣੀ ਭਾਵਨਾ ਦਰਜ ਕਰਨ ਅਤੇ ਢੁਕਵਾਂ ਅਭਿਆਸ ਪਾਉਣ ਲਈ ਇੱਥੇ ਟੈਪ ਕਰੋ।' },
      greeting: { title: 'ਤੁਹਾਡਾ ਸੁਆਗਤ ਸੰਦੇਸ਼', body: "ਇਸਨੂੰ ਨਿੱਜੀ ਬਣਾਉਣ ਲਈ ਕਦੇ ਵੀ ਪੈਨਸਿਲ 'ਤੇ ਟੈਪ ਕਰੋ।" },
      panchang: { title: 'ਅੱਜ ਦਾ ਪੰਚਾਂਗ', body: 'ਤਿਥੀ, ਨਕਸ਼ਤਰ ਅਤੇ ਪਵਿੱਤਰ ਦਿਨਾਂ ਲਈ ਪਿਲਸ \'ਤੇ ਟੈਪ ਕਰੋ।' },
      backdrop: { title: 'ਆਪਣਾ ਬੈਕਗ੍ਰਾਊਂਡ ਬਦਲੋ', body: 'ਨਵੀਂ ਕਲਾਕ੍ਰਿਤੀ ਚੁਣਨ ਲਈ ਕੋਨੇ ਵਿੱਚ ਆਈਕਨ \'ਤੇ ਟੈਪ ਕਰੋ।' },
    },
  },
};

export type HomeGuideTargets = Record<HomeGuideStep, RefObject<View | null>>;

/** One ref per control the guide points at, by name (lib/guideTargets.ts). The control attaches it; the guide reads it. */
export function useHomeGuideTargets(): HomeGuideTargets {
  return useMemo(
    () =>
      Object.fromEntries(
        STEP_ORDER.map((key) => [key, guideTargetRef(key === 'nav' ? 'nav' : `home.${key}`)]),
      ) as HomeGuideTargets,
    [],
  );
}

// Keeps GUIDED_TOUR_STEP_COUNT (what the stored state counts to) and this list from drifting apart.
export const HOME_GUIDE_STEP_COUNT = STEP_ORDER.length;
if (HOME_GUIDE_STEP_COUNT !== GUIDED_TOUR_STEP_COUNT) {
  throw new Error('HomeHeroGuide steps and GUIDED_TOUR_STEP_COUNT disagree.');
}

function buildSteps(lang: AppLanguage, targets: HomeGuideTargets): GuideTourStep[] {
  const hero = (['mood', 'greeting', 'panchang', 'backdrop'] as const).map((key): GuideTourStep => {
    const copy: GuideStepCopy = { en: COPY.en.steps[key], hi: COPY.hi.steps[key], pa: COPY.pa.steps[key] };
    return { key, icon: HERO_ICON[key], target: targets[key], ...guideText(copy, lang) };
  });
  const extra = HOME_EXTRA_STEPS.map((definition): GuideTourStep => {
    const key = (definition.target === 'nav' ? 'nav' : definition.target.replace('home.', '')) as HomeGuideStep;
    return {
      key,
      icon: definition.icon,
      target: targets[key],
      scrollIntoView: definition.scrollIntoView,
      floating: definition.floating,
      optional: definition.optional,
      scrollToTop: definition.scrollToTop,
      ...guideText(definition.copy, lang),
    };
  });
  return [...hero, ...extra];
}

export function HomeHeroGuide({
  lang,
  step,
  targets,
  safe,
  scrollRef,
  onNext,
  onSkip,
}: {
  lang: AppLanguage;
  step: number;
  targets: HomeGuideTargets;
  /** Space to keep clear: the status bar above, the floating tab bar and home indicator below. */
  safe: { top: number; bottom: number };
  /** Home's ScrollView, so the guide can scroll to the cards further down and return to the top. */
  scrollRef?: RefObject<ScrollView | null>;
  onNext: () => void;
  onSkip: () => void;
}) {
  const steps = useMemo(() => buildSteps(lang, targets), [lang, targets]);
  const labels = COPY[lang];
  return (
    <GuideTour
      steps={steps}
      step={step}
      lang={lang}
      labels={{ skip: labels.skip, next: labels.next, done: labels.done }}
      safe={safe}
      scrollRef={scrollRef}
      onNext={onNext}
      onSkip={onSkip}
    />
  );
}
