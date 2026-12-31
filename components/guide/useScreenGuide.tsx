import { useCallback, useEffect, useMemo, useState, type ReactElement, type RefObject } from 'react';
import type { ScrollView } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GuideTour, type GuideTourStep } from '@/components/guide/GuideTour';
import { captureAppIdentity, useAppIdentity } from '@/lib/appIdentity';
import { GUIDE_LABELS, guideText } from '@/lib/guideCopy';
import { guideTargetRef } from '@/lib/guideTargets';
import { getHomeDiscoveryState, isScreenGuideEligible, markScreenGuideSeen, resolveIdentityKey } from '@/lib/homeDiscovery';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { NAV_BAR_CLEARANCE } from '@/lib/nav-bar';
import { SCREEN_GUIDES, type ScreenGuideKey } from '@/lib/screenGuides';

// The first-visit guide of a screen other than Home. A screen calls this once, attaches `guideTarget(name)` to the
// controls the steps point at (lib/screenGuides.ts), and draws the returned element as the LAST child of its root, so
// the dimmed layer covers everything else:
//
//   const guide = useScreenGuide({ screen: 'japa', ready: !loading });
//   ... <Screen>{content}{guide}</Screen>
//
// It shows once per person (finished or skipped), only while the screen is in front, loaded and not covered by a sheet,
// and only for a signed-in or guest identity: nothing is remembered for a signed-out visitor, so nothing is shown.
// "Seen" lives with Home's own first-use state (lib/homeDiscovery.ts), so it is kept per identity, purged at sign-out
// and brought back by Settings' "Replay first-use tips".

export { guideTarget } from '@/lib/guideTargets';

export function useScreenGuide({
  screen,
  ready,
  blocked = false,
  scrollRef,
}: {
  screen: ScreenGuideKey;
  /** The screen has loaded the content the steps point at. */
  ready: boolean;
  /** A sheet, picker or prompt is open over the screen. */
  blocked?: boolean;
  /** The screen's ScrollView, so the guide can scroll to a control and return to the top. */
  scrollRef?: RefObject<ScrollView | null>;
}): ReactElement | null {
  const identity = useAppIdentity();
  const identityKey = resolveIdentityKey(identity);
  const { lang } = useLanguage();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const [seen, setSeen] = useState<{ identityKey: string; screens: string[] } | null>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (identityKey === 'unauthenticated') return;
    const lease = captureAppIdentity();
    void getHomeDiscoveryState(lease.identity).then((state) => {
      // A late answer for a person who has since signed out or switched is dropped (AGENTS.md section 22).
      if (!lease.isCurrent()) return;
      setSeen({ identityKey, screens: state.screenGuidesSeen });
      // A new person starts the guide from its first step, not from where the last one left off.
      setStep(0);
    });
  }, [identityKey]);

  const steps = useMemo<GuideTourStep[]>(
    () =>
      SCREEN_GUIDES[screen].map((definition) => ({
        key: definition.target,
        icon: definition.icon,
        target: guideTargetRef(definition.target),
        scrollIntoView: definition.scrollIntoView,
        floating: definition.floating,
        optional: definition.optional,
        scrollToTop: definition.scrollToTop,
        ...guideText(definition.copy, lang),
      })),
    [screen, lang],
  );

  const finish = useCallback(() => {
    setSeen((previous) =>
      previous && previous.identityKey === identityKey && !previous.screens.includes(screen)
        ? { identityKey, screens: [...previous.screens, screen] }
        : previous,
    );
    void markScreenGuideSeen(identity, screen);
  }, [identity, identityKey, screen]);

  const next = useCallback(() => {
    if (step >= steps.length - 1) finish();
    else setStep(step + 1);
  }, [finish, step, steps.length]);

  const known = seen !== null && seen.identityKey === identityKey;
  const active = known && isScreenGuideEligible({ screenGuidesSeen: seen.screens }, screen) && ready && !blocked && isFocused;
  if (!active) return null;

  return (
    <GuideTour
      steps={steps}
      step={Math.min(step, steps.length - 1)}
      lang={lang}
      labels={GUIDE_LABELS[lang]}
      // The dimmed layer starts below the status bar already, so only a small margin is kept clear at the top.
      safe={{ top: 8, bottom: insets.bottom + NAV_BAR_CLEARANCE }}
      scrollRef={scrollRef}
      onNext={next}
      onSkip={finish}
    />
  );
}
