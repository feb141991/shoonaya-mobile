import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Text, View, useColorScheme, useWindowDimensions } from 'react-native';
import Feather from '@expo/vector-icons/Feather';

import { GuideSpotlight } from '@/components/home/GuideSpotlight';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { FONTS, MIN_TOUCH_TARGET, TYPE, themeColor } from '@/lib/constants';
import type { AppLanguage } from '@/lib/language-runtime';
import { GUIDED_TOUR_STEP_COUNT } from '@/lib/homeDiscovery';
import type { Rect } from '@/lib/homeGuideLayout';

// Home's first-visit guide. Each step lights the control it is about (the rest of Home is dimmed) and the tip sits
// beside it with an arrow; see GuideSpotlight for the motion and lib/homeGuideLayout.ts for the placement rules.
// Where a target cannot be measured, or is not fully on screen, the tip docks to the bottom and nothing is lit.
//
// This replaced an earlier tip card pinned to one spot at the bottom of the screen for every step, however far that
// was from the control it described. It runs once per account, session 1, before the artwork cue's own session-3+
// gate -- see isGuidedTourEligible/isHeroArtworkCueEligible in lib/homeDiscovery.ts, which also makes sure the two
// never show at once (the last step already covers backdrop selection).
//
// The lit control stays tappable (touches pass through the cut-out), so the copy's "tap here" is true; the rest of Home
// is blocked until the guide is finished or skipped. Tapping a control that opens a sheet hides the guide while the
// sheet is open (hasBlockingHomeSurface), and it returns on the same step.

export type HomeGuideStep = 'mood' | 'greeting' | 'panchang' | 'backdrop';
type StepKey = HomeGuideStep;
const STEP_ORDER: StepKey[] = ['mood', 'greeting', 'panchang', 'backdrop'];

const STEP_ICON: Record<StepKey, keyof typeof Feather.glyphMap> = {
  mood: 'smile',
  greeting: 'edit-2',
  panchang: 'calendar',
  backdrop: 'image',
};

const COPY: Record<AppLanguage, { skip: string; next: string; done: string; steps: Record<StepKey, { title: string; body: string }> }> = {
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

/** One ref per control the guide points at. The caller attaches each to its control (with `collapsable={false}`). */
export function useHomeGuideTargets(): HomeGuideTargets {
  const mood = useRef<View>(null);
  const greeting = useRef<View>(null);
  const panchang = useRef<View>(null);
  const backdrop = useRef<View>(null);
  return useMemo(() => ({ mood, greeting, panchang, backdrop }), []);
}

// A first read can arrive before the hero has finished laying out, so the target is read again shortly afterwards.
const REMEASURE_DELAY_MS = 400;

export function HomeHeroGuide({
  lang,
  step,
  targets,
  safe,
  onNext,
  onSkip,
}: {
  lang: AppLanguage;
  step: number;
  targets: HomeGuideTargets;
  /** Space to keep clear: the status bar above, the floating tab bar and home indicator below. */
  safe: { top: number; bottom: number };
  onNext: () => void;
  onSkip: () => void;
}) {
  const isDark = useColorScheme() === 'dark';
  const theme = themeColor(isDark);
  const isHindi = lang === 'hi';
  const copy = COPY[lang];
  const key = STEP_ORDER[step] ?? STEP_ORDER[0];
  const content = copy.steps[key];
  const isLastStep = step >= GUIDED_TOUR_STEP_COUNT - 1;
  const { width, height, fontScale } = useWindowDimensions();

  // The previous step's rectangle stays until the new one is read, so the lit area glides instead of blinking out.
  const [target, setTarget] = useState<Rect | null>(null);
  useEffect(() => {
    let cancelled = false;
    const measure = () => {
      const node = targets[key].current;
      if (!node) return;
      node.measureInWindow((x, y, w, h) => {
        if (!cancelled) setTarget(w > 0 && h > 0 ? { x, y, width: w, height: h } : null);
      });
    };
    measure();
    const timer = setTimeout(measure, REMEASURE_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, targets, width, height, fontScale]);

  return (
    <GuideSpotlight
      target={target}
      stepKey={key}
      safe={safe}
      isDark={isDark}
      accessibilityLabel={`${content.title}. ${content.body}`}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Feather name={STEP_ICON[key]} size={13} color={theme.brand} />
        <Text style={{ ...TYPE.caption, flex: 1, fontFamily: isHindi ? FONTS.devanagariBold : FONTS.sansSemiBold, color: theme.text }}>
          {content.title}
        </Text>
      </View>
      <Text style={{ ...TYPE.caption, fontFamily: isHindi ? FONTS.devanagari : TYPE.caption.fontFamily, color: theme.dim }}>
        {content.body}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {STEP_ORDER.map((s, i) => (
            <View
              key={s}
              style={{
                width: i === step ? 12 : 4,
                height: 4,
                borderRadius: 99,
                backgroundColor: i === step ? theme.brand : theme.borderSoft,
              }}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {!isLastStep ? (
            <PressableSurface
              haptic="selection"
              onPress={onSkip}
              accessibilityLabel={copy.skip}
              style={{ minHeight: MIN_TOUCH_TARGET, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ ...TYPE.caption, color: theme.dim }}>{copy.skip}</Text>
            </PressableSurface>
          ) : null}
          <PressableSurface
            haptic="selection"
            onPress={onNext}
            accessibilityLabel={isLastStep ? copy.done : copy.next}
            style={{ minHeight: MIN_TOUCH_TARGET, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: theme.brandSoft }}
          >
            <Text style={{ ...TYPE.caption, fontFamily: FONTS.sansSemiBold, color: theme.brand }}>
              {isLastStep ? copy.done : copy.next}
            </Text>
          </PressableSurface>
        </View>
      </View>
    </GuideSpotlight>
  );
}
