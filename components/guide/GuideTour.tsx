import { useEffect, useRef, useState, type RefObject } from 'react';
import { Text, View, useColorScheme, useWindowDimensions, type ScrollView } from 'react-native';
import Feather from '@expo/vector-icons/Feather';

import { GuideSpotlight } from '@/components/home/GuideSpotlight';
import { useReducedMotion } from '@/components/ui/Motion';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { FONTS, MIN_TOUCH_TARGET, TYPE, themeColor } from '@/lib/constants';
import type { GuideLabels } from '@/lib/guideCopy';
import type { AppLanguage } from '@/lib/language-runtime';
import { isUsableTarget, type Rect } from '@/lib/homeGuideLayout';

// One first-visit guide, whichever screen it is on (Home, Japa, Pathshala, Mandali, Bhakti, Tirtha). A step lights the
// control it is about, dims the rest, and puts a tip beside it with an arrow; GuideSpotlight draws that and
// lib/homeGuideLayout.ts decides where things go. A control that cannot be measured, or is not fully on screen, is not
// lit and the tip docks to the bottom instead (AGENTS.md section 63).
//
// A step on a scrolling screen can say `scrollIntoView`: if its control is off screen the guide scrolls the screen's
// ScrollView to it first (read from the ScrollView's own inner view, so no scroll offset has to be tracked), then
// reads the control again once the scroll has settled. Until then the tip is docked, which is the safe fallback.

export type GuideTourStep = {
  key: string;
  icon: keyof typeof Feather.glyphMap;
  target: RefObject<View | null>;
  title: string;
  body: string;
  /** Scroll the screen to this control when it is not fully visible. */
  scrollIntoView?: boolean;
  /**
   * The control floats above the screen (the bottom menu, Dharma Mitra's scroll). The band normally kept clear for
   * that menu does not apply to it, and the tip goes above it.
   */
  floating?: boolean;
  /**
   * The control is not always on screen (a card that is still loading, or hidden for this person). If it never appears
   * the guide moves on, because a tip about something that is not there would be wrong.
   */
  optional?: boolean;
  /**
   * Scroll the screen back to the top when this step starts. The bottom menu folds into one button as Home scrolls
   * down and unfolds at the top, so its step asks for the top (CollapsibleBottomNav).
   */
  scrollToTop?: boolean;
};

// A first read can arrive before the screen has finished laying out, so the control is read again shortly afterwards.
const REMEASURE_DELAYS_MS = [400];
// After a scroll the control keeps moving until the animation ends; read it again as it settles.
const SCROLL_REMEASURE_DELAYS_MS = [450, 900, 1400];
// How long an optional step waits for its control before the guide gives up on it.
const OPTIONAL_GIVE_UP_MS = 1800;
// How far below the kept-clear top a scrolled-to control is placed.
const SCROLL_TOP_MARGIN = 16;

type ScrollTarget = { measureLayout: (relativeTo: never, onSuccess: (x: number, y: number) => void, onFail: () => void) => void };

export function GuideTour({
  steps,
  step,
  lang,
  labels,
  safe,
  scrollRef,
  onNext,
  onSkip,
}: {
  steps: GuideTourStep[];
  step: number;
  lang: AppLanguage;
  labels: GuideLabels;
  /** Space to keep clear: the status bar above, the floating menu and home indicator below. */
  safe: { top: number; bottom: number };
  /** The screen's ScrollView, for steps that scroll to their control. */
  scrollRef?: RefObject<ScrollView | null>;
  onNext: () => void;
  onSkip: () => void;
}) {
  const isDark = useColorScheme() === 'dark';
  const theme = themeColor(isDark);
  const isHindi = lang === 'hi';
  const reducedMotion = useReducedMotion();
  const current = steps[step] ?? steps[0];
  const isLastStep = step >= steps.length - 1;
  const { width, height, fontScale } = useWindowDimensions();
  const stepSafe = current.floating ? { top: safe.top, bottom: 0 } : safe;

  // The previous step's rectangle stays until the new one is read, so the lit area glides instead of blinking out.
  const [target, setTarget] = useState<Rect | null>(null);
  const safeTop = stepSafe.top;
  const safeBottom = stepSafe.bottom;
  useEffect(() => {
    let cancelled = false;
    let scrolled = false;
    if (current.scrollToTop) scrollRef?.current?.scrollTo({ y: 0, animated: !reducedMotion });
    const scrollToControl = (node: unknown) => {
      const scroller = scrollRef?.current;
      // Present on a ScrollView at run time (Libraries/Components/ScrollView/ScrollView.js) but missing from its typings.
      const inner = (scroller as unknown as { getInnerViewRef?: () => unknown } | null | undefined)?.getInnerViewRef?.();
      if (!scroller || !inner) return;
      (node as ScrollTarget).measureLayout(
        inner as never,
        (_x, y) => scroller.scrollTo({ y: Math.max(0, y - safeTop - SCROLL_TOP_MARGIN), animated: !reducedMotion }),
        () => {},
      );
    };
    const measure = () => {
      const node = current.target.current;
      if (!node) return;
      node.measureInWindow((x, y, w, h) => {
        if (cancelled) return;
        const rect = w > 0 && h > 0 ? { x, y, width: w, height: h } : null;
        setTarget(rect);
        if (current.scrollIntoView && !scrolled && !isUsableTarget(rect, { width, height }, { top: safeTop, bottom: safeBottom })) {
          scrolled = true;
          scrollToControl(node);
        }
      });
    };
    measure();
    const delays = current.scrollIntoView || current.scrollToTop ? [...REMEASURE_DELAYS_MS, ...SCROLL_REMEASURE_DELAYS_MS] : REMEASURE_DELAYS_MS;
    const timers = delays.map((delay) => setTimeout(measure, delay));
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [current, scrollRef, reducedMotion, width, height, fontScale, safeTop, safeBottom]);

  // Whoever ends the guide leaves the screen where it began.
  const scrollHome = () => scrollRef?.current?.scrollTo({ y: 0, animated: !reducedMotion });
  const finish = (handler: () => void) => () => {
    scrollHome();
    handler();
  };

  // What the timer below calls, kept current after every render so it never acts on an old step.
  const giveUpRef = useRef<() => void>(() => {});
  useEffect(() => {
    giveUpRef.current = isLastStep ? finish(onNext) : onNext;
  });
  useEffect(() => {
    if (!current.optional) return;
    const timer = setTimeout(() => {
      if (!current.target.current) giveUpRef.current();
    }, OPTIONAL_GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [current]);

  return (
    <GuideSpotlight
      target={target}
      stepKey={current.key}
      safe={stepSafe}
      isDark={isDark}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Feather name={current.icon} size={13} color={theme.brand} />
        <Text style={{ ...TYPE.caption, flex: 1, fontFamily: isHindi ? FONTS.devanagariBold : FONTS.sansSemiBold, color: theme.text }}>
          {current.title}
        </Text>
      </View>
      <Text style={{ ...TYPE.caption, fontFamily: isHindi ? FONTS.devanagari : TYPE.caption.fontFamily, color: theme.dim }}>
        {current.body}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {steps.map((s, i) => (
            <View
              key={s.key}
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
              onPress={finish(onSkip)}
              accessibilityLabel={labels.skip}
              style={{ minHeight: MIN_TOUCH_TARGET, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ ...TYPE.caption, color: theme.dim }}>{labels.skip}</Text>
            </PressableSurface>
          ) : null}
          <PressableSurface
            haptic="selection"
            onPress={isLastStep ? finish(onNext) : onNext}
            accessibilityLabel={isLastStep ? labels.done : labels.next}
            style={{ minHeight: MIN_TOUCH_TARGET, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: theme.brandSoft }}
          >
            <Text style={{ ...TYPE.caption, fontFamily: FONTS.sansSemiBold, color: theme.brand }}>
              {isLastStep ? labels.done : labels.next}
            </Text>
          </PressableSurface>
        </View>
      </View>
    </GuideSpotlight>
  );
}
