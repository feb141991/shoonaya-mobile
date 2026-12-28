import type { ObservanceSeries } from '@/lib/observance-series-contract.generated';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { calculatePanchang } from '@sangam/panchang-engine';
import { findMoodConfig } from '@/lib/mood-registry';
import { DYUTA_COPY } from '@/lib/dyuta/copy';

import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { SacredIcon, type SacredIconName } from '@/components/ui/SacredIcon';
import { IconTile } from '@/components/ui/IconTile';
import { MoodGlyph } from '@/components/mood/MoodGlyph';
import { HomeSkeleton } from '@/components/home/HomeSkeleton';
import { ShimmerBlock } from '@/components/ui/SkeletonLoader';
import { QuizSparkCard } from '@/components/home/QuizSparkCard';
import { FestivalQuizBanner } from '@/components/home/FestivalQuizBanner';
import { MorningBlessingPrompt } from '@/components/home/MorningBlessingPrompt';
import { BrahmaMuhurtaPrompt } from '@/components/home/BrahmaMuhurtaPrompt';
import { FirstWeekGuide } from '@/components/home/FirstWeekGuide';
import { SacredDaysCarousel } from '@/components/home/SacredDaysCarousel';
import { fetchHomeCalendarFallback, type HomeCalendarFallback } from '@/lib/homeCalendarFallback';
import { ContextualReminderPrompt } from '@/components/notifications/ContextualReminderPrompt';
import { resolveObservanceReminderPreference } from '@/lib/contextualNotificationPrompt';
import { FestivalStoryStack } from '@/components/home/FestivalStoryStack';
import type { HomeObservanceStoryCard } from '@/lib/observance-story-contract.generated';
import { getHomeMoodPillStyle, HOME_MOOD_PILL_TEXT_STYLE } from '@/lib/homeHeroPills';
import { SankalpaCard } from '@/components/home/SankalpaCard';
import { MoodPulseSheet } from '@/components/home/MoodPulseSheet';
import { DharmaMitraChatSheet } from '@/components/home/DharmaMitraChatSheet';
import { FloatingDharmaScroll } from '@/components/home/FloatingDharmaScroll';
import { GreetingPicker } from '@/components/home/GreetingPicker';
import { getHeroContentPosition, resolveHeroContentLayout, type HeroContentPosition, parseObjectPosition } from '@/lib/heroContentLayout';
import { HeroBackdropPicker } from '@/components/home/HeroBackdropPicker';
import { HomeHeroGuide } from '@/components/home/HomeHeroGuide';
import { useReducedMotion } from '@/components/ui/Motion';
import { apiFetch } from '@/lib/api';
import { FEATURE_COLORS, OVERLAYS, API_BASE, COLORS, FONTS, MIN_TOUCH_TARGET, RADII, SHADOWS, SPACING, TRADITION_ACCENT, TYPE } from '@/lib/constants';
import { recordLoaderShown, type TelemetryIdentity } from '@/lib/telemetry';
import { getGreetingPick } from '@/lib/greetingPreference';
import { resolveHomeGreeting } from '@/lib/greetings';
import { getMyUnreadNotificationCount, subscribeToMyNotifications } from '@/lib/notificationsData';
import { readNotificationsCache, deriveUnreadCount } from '@/lib/notificationsCache';
import { HERO_MIN_HEIGHT, NAV_BAR_CLEARANCE } from '@/lib/nav-bar';
import { navScrollHandler } from '@/lib/navScrollBus';
import { resolveSeriesChildHref } from '@/lib/observance-series-content';
import { resolveNativeRoute } from '@/lib/routes';
import { useScrollToTop } from '@/lib/useScrollToTop';
import { clearHomeCache, readHomeCache, writeHomeCache, getHomeCacheSnapshot, getOrReadHomeCache, type CachedHomeRenderModel, type CacheIdentity } from '@/lib/homeCache';
import { getStartupPreferences } from '@/lib/startup-scenes/preferences';
import {
  HomeSummaryCoordinator,
  PanchangRetryController,
  getIdentityKey,
  type HomeAuthIdentity,
} from '@/lib/homeCoordinator';
import { safeTimezone, spiritualDate } from '@/lib/spiritualDate';
import { buildCalendarIdentityKey } from '@/lib/calendarIdentityKey';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { lookupVratData } from '@/lib/vrat-data';
import { getHeroPick, setHeroPick, getHeroSize, HERO_SIZE_CONFIG, LOCAL_HERO_ASSETS, BUNDLED_HERO_THEMES, resolveAutoRotatedHeroTheme, type HeroPick, type HeroSize } from '@/lib/heroPreference';
import { getMoodPulseDismissedDate, getMoodSpiritualDate, getMoodTimeZone } from '@/lib/moodPulsePreference';
import { readMoodStatusCache } from '@/lib/moodStatusCache';
import { isMoodStatusOwnedBy, shouldShowMoodPulse } from '@/lib/moodPulsePolicy';
import { isRashiphalNudgeDismissed, setRashiphalNudgeDismissed } from '@/lib/rashiphalPreference';
import { AuthGate } from '@/components/ui/AuthGate';
import { useWidgetSync } from '@/hooks/useWidgetSync';
import { getAppIdentity, useAppIdentity } from '@/lib/appIdentity';
import { getDharmVeerCardCopy } from '@/lib/dharm-veer';
import {
  recordHomeFocusSession,
  isHeroArtworkCueEligible,
  dismissHeroArtworkCue,
  markHeroArtworkPickerOpened,
  isGuidedTourEligible,
  advanceGuidedTour,
  finishGuidedTour,
  createInitialDiscoveryState,
  resolveIdentityKey,
  type HomeDiscoveryState,
} from '@/lib/homeDiscovery';

type PracticeId = 'japa' | 'nitya' | 'pathshala' | 'quiz' | 'dharmveer';

// /api/native/home-summary currently sends Nitya Karma and Pathshala with
// the same success green, so the two rows read as indistinguishable in
// "View all practices" — PWA's own NextPracticeCard ITEM_PALETTE (the
// source of truth this list should match) gives every practice a distinct
// colour. Overriding client-side here rather than in the API route, since
// this is the one place in the app that renders per-practice colour.
const PRACTICE_COLOR: Record<PracticeId, string> = {
  japa: COLORS.brandGoldLight,
  nitya: COLORS.tileGold,
  pathshala: COLORS.tileGreen,
  quiz: COLORS.tilePurple,
  dharmveer: COLORS.tileCoral,
};

// "View all practices" row glyphs — plain emoji on a white/cream well,
// matching the reference screenshot (no colour-tinted icon background).
const PRACTICE_EMOJI: Record<PracticeId, string> = {
  japa: '📿',
  nitya: '🌅',
  pathshala: '📖',
  quiz: '🧠',
  dharmveer: '⚔️',
};

type PracticeRow = {
  id: PracticeId;
  icon: keyof typeof Feather.glyphMap;
  label: string;
  detail: string;
  href: string;
  done: boolean;
  progress: number;
  color: string;
  streak?: number;
};

type ObservanceEntry = {
  name: string;
  // Hindi/Punjabi renderings of name/description -- see
  // pickSacredDayLocalizedText in lib/sacred-days-deck.ts.
  nameLocal?: string | null;
  namePa?: string | null;
  emoji: string | null;
  daysLeft: number;
  routeKind: string;
  routeSlug: string;
  href: string;
  label: string;
  monthLabel?: string | null;
  description?: string | null;
  descriptionLocal?: string | null;
  descriptionPa?: string | null;
  // Absolute ISO spiritual date (YYYY-MM-DD) this entry is for. Optional so
  // an old cached/network payload predating this field still parses --
  // homeCache.ts's rollover promotion simply skips entries without it.
  date?: string;
};

type HomeMenuTileItem = {
  label: string;
  href: string;
  sacredId: SacredIconName | null;
  fallbackGlyph: keyof typeof Feather.glyphMap;
  accent: string;
};

type HomeMenuTheme = {
  glass: string;
  premiumBorder: string;
  text: string;
};

// No card, no per-icon well background — every tile is just the icon art
// and label, sized identically (see the single `size={35}` below) regardless
// of whether the icon is a full-art clay render or a plain Feather glyph.
// Every row is a single non-wrapping line of equal-width (`flex: 1`) tiles —
// tight gap, compact padding — so 3 or 4 icons per row sit close together
// instead of being stretched across a 2-column grid with dead space.
function HomeMenuTile({
  item,
  theme,
  onPress,
}: {
  item: HomeMenuTileItem;
  theme: HomeMenuTheme;
  onPress: () => void;
}) {
  return (
    <PressableSurface
      accessibilityLabel={item.label}
      onPress={onPress}
      pressedStyle={{ transform: [{ scale: 0.96 }] }}
      style={{
        flex: 1,
        minHeight: 96,
        paddingVertical: 8,
        paddingHorizontal: 2,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{ width: 70, height: 70, marginBottom: 8, alignItems: 'center', justifyContent: 'center' }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {item.sacredId ? (
          <SacredIcon name={item.sacredId} fallbackGlyph={item.fallbackGlyph} size={35} color={item.accent} />
        ) : (
          <Feather name={item.fallbackGlyph} size={35} color={item.accent} />
        )}
      </View>
      <Text
        style={{ ...TYPE.caption, fontFamily: FONTS.sansSemiBold, color: theme.text, textAlign: 'center' }}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {item.label}
      </Text>
    </PressableSurface>
  );
}

type HomeSummary = {
  profile: {
    name: string;
    firstName: string;
    tradition: string;
    appLanguage: 'en' | 'hi' | 'pa';
    city: string;
    country: string;
    karmaPoints: number;
    relicImageUrl: string | null;
    avatarUrl: string | null;
    wantsFestivalReminders?: boolean | null;
    wantsVratReminders?: boolean | null;
    wantsTithiReminders?: boolean | null;
  };
  hero: {
    imageUrl: string;
    alt: string;
    objectPosition: string;
    label: string;
  };
  date: {
    iso: string;
    timezone: string;
    latitude: number;
    longitude: number;
  };
  sacredText: {
    label: string;
    icon: string;
    original: string;
    transliteration: string;
    meaning: string;
    source: string;
    accentColour: string;
    accentLight: string;
  };
  panchang: {
    href: string;
    tithiLabel: string;
    festivalLabel: string | null;
    vratLabel: string | null;
    viewedToday: boolean;
    observance: ObservanceEntry | null;
    // Remaining upcoming observances (next Ekadashi, next Amavasya, next
    // festival...) from the same fetch window as `observance`, so the hero
    // pill can rotate through genuinely different items instead of just
    // re-labeling the same nearest one.
    upcomingObservances: ObservanceEntry[];
    series?: ObservanceSeries[];
    storyCards?: HomeObservanceStoryCard[];
    // 'ready': reflects actual materialized state (may legitimately be
    // empty). 'pending': the backend knows materialization for this
    // profile/location is incomplete -- show a neutral loading pill, never
    // a confirmed-empty state. 'unavailable': a real error, not a timeout --
    // don't imply an imminent retry will help. 'empty': guest mode only --
    // no calendar fetch was ever attempted (guest issues zero authenticated
    // network requests by design, see buildGuestPayload below), so this is
    // neither "checked and found nothing" (ready) nor "checked and failed"
    // (unavailable); renders guest-specific sign-in copy instead of either.
    // Absent entirely on an old cached payload predating this field;
    // defaulted to 'ready' below so a pre-existing cache never regresses
    // into a permanent skeleton.
    calendarStatus?: 'ready' | 'pending' | 'unavailable' | 'empty' | 'stale' | 'degraded';
    // The resolved calendar_profile ('legacy-ujjain' when unset) and
    // sampradaya actually used to compute this response's observance data.
    // Absent on an old cached payload predating this field. Included in
    // calendarIdentityKey below so a backend-side calendar-profile or
    // sampradaya change is detected directly, not just inferred through
    // the coarser `tradition` field.
    calendarProfile?: string;
    sampradaya?: string | null;
  };
  nextPractice: {
    id: PracticeId;
    contextLabel: string;
    title: string;
    suggestion: string;
    nudge: string;
    actionLabel: string;
    actionHref: string;
    progress: number;
  };
  practices: PracticeRow[];
  sankalpa: {
    id: string;
    text: string;
    startDate: string;
    endDate: string;
    targetDays: number;
    day: number;
    progress: number;
    tradition: string;
    relatedPractice: string | null;
  } | null;
  dharmVeer: {
    id: string;
    name: string;
    nameLocal?: string | null;
    namePa?: string | null;
    tagline: string;
    taglineLocal?: string | null;
    taglinePa?: string | null;
    href: string;
  };
  // New user signal for FirstWeekGuide — mirrors the PWA's own
  // showFirstTimeGuidance formula (no shloka streak, no last-shloka-read
  // date, no guided-path progress), added to /api/native/home-summary
  // rather than re-derived from a second, native-only heuristic.
  firstWeek: boolean;
};

// The subset of lib/mood.ts's MoodStatus that Home's own "Feeling X" pill
// actually reads (hasLoggedMoodToday/lastMood) -- Home never needed the
// full check-in shape (openSession, hasDismissedToday, ...), only mood.tsx
// does, so this stays local rather than importing the wider type.
type HomeLiveMoodStatus = {
  hasLoggedMoodToday: boolean;
  lastMood: string | null;
  hasDismissedToday: boolean;
  spiritualDate: string;
};

type HomeLiveResponse = {
  unreadNotifications?: number;
  moodStatus?: HomeLiveMoodStatus;
};

// Batches the bell badge count and mood check-in status into one round
// trip via /api/native/home-live instead of two independent fetches (one
// hitting Supabase directly for the count, one hitting /api/mood/checkin) --
// both get polled on every Home focus and after pull-to-refresh.
// When mood check-in is already settled for today (logged or dismissed),
// fields excludes 'moodStatus' to prevent redundant cold-start database queries.
async function fetchHomeLive(options?: { includeMood?: boolean }): Promise<HomeLiveResponse> {
  try {
    const includeMood = options?.includeMood ?? true;
    const fields = includeMood ? 'unreadNotifications,moodStatus' : 'unreadNotifications';
    const params = new URLSearchParams({
      fields,
      timezone: getMoodTimeZone(),
    });
    const response = await apiFetch(`/api/native/home-live?${params.toString()}`);
    if (!response.ok) return {};
    return (await response.json()) as HomeLiveResponse;
  } catch {
    return {};
  }
}

// Delay automatic mood check-in popup by 2 minutes (120,000 ms) so the device
// is calmed and the seeker can absorb the sacred greeting, hero darshan, and
// daily panchang without abrupt interruption.
const MOOD_PULSE_AUTO_POPUP_DELAY_MS = 120_000;

const INITIAL_STATE: HomeSummary = {
  profile: {
    name: 'Seeker',
    firstName: 'Seeker',
    tradition: 'neutral',
    appLanguage: 'en',
    city: '',
    country: '',
    karmaPoints: 0,
    relicImageUrl: null,
    avatarUrl: null,
    wantsFestivalReminders: null,
    wantsVratReminders: null,
    wantsTithiReminders: null,
  },
  hero: {
    imageUrl: '/assets/images/heroes/all/default.webp',
    alt: 'Shoonaya devotional artwork',
    objectPosition: 'center 25%',
    label: 'Global default',
  },
  date: {
    iso: new Date().toISOString().slice(0, 10),
    timezone: 'Asia/Kolkata',
    latitude: 23.1765,
    longitude: 75.7885,
  },
  sacredText: {
    label: "Today's Verse",
    icon: '📖',
    original: 'वसुधैव कुटुम्बकम्',
    transliteration: 'Vasudhaiva Kutumbakam',
    meaning: 'The whole world is one family, a reminder to act with kinship and dignity.',
    source: 'Maha Upanishad',
    accentColour: COLORS.brandGoldLight,
    accentLight: COLORS.authGoldWellBg,
  },
  panchang: {
    href: '/panchang',
    tithiLabel: 'Today’s Panchang',
    festivalLabel: null,
    vratLabel: null,
    viewedToday: false,
    observance: null,
    upcomingObservances: [],
    series: [],
    calendarStatus: 'pending',
  },
  nextPractice: {
    id: 'pathshala',
    contextLabel: 'Next Practice',
    title: 'Pathshala',
    suggestion: 'Continue your practice to quiet the mind.',
    nudge: 'Consistency builds the strongest foundation.',
    actionLabel: 'Go to Pathshala',
    actionHref: '/pathshala',
    progress: 0,
  },
  practices: [],
  sankalpa: null,
  dharmVeer: {
    id: '',
    name: 'Dharm Veer',
    tagline: 'Remember a life of courage',
    href: '/dharm-veer',
  },
  firstWeek: false,
};


export function buildHomeStateFromPayload(payload: HomeSummary | CachedHomeRenderModel): HomeSummary {
  return {
    ...INITIAL_STATE,
    ...payload,
    profile: { ...INITIAL_STATE.profile, ...payload.profile },
    hero: { ...INITIAL_STATE.hero, ...payload.hero },
    date: { ...INITIAL_STATE.date, ...payload.date },
    sacredText: { ...INITIAL_STATE.sacredText, ...payload.sacredText },
    panchang: { ...INITIAL_STATE.panchang, ...payload.panchang },
    nextPractice: { ...INITIAL_STATE.nextPractice, ...payload.nextPractice },
    practices: (payload.practices as HomeSummary['practices']) ?? [],
    dharmVeer: { ...INITIAL_STATE.dharmVeer, ...payload.dharmVeer },
    sankalpa: (payload as HomeSummary).sankalpa ?? null,
  };
}

function resolveAssetUrl(url: string | null | undefined) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE}${url.startsWith('/') ? url : `/${url}`}`;
}

// "View all practices" status badge — a filled colour disc with a white
// checkmark when done, or a hollow ring in the practice's own colour when
// not, matching the reference screenshot exactly (not a progress arc).
function PracticeStatusBadge({ done, color, size = 28 }: { done: boolean; color: string; size?: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: done ? color : 'transparent',
        borderWidth: done ? 0 : 1.5,
        borderColor: color,
      }}
    >
      {done ? <Feather name="check" size={13} color={COLORS.cardBgLight} /> : null}
    </View>
  );
}

function PanchangPill({
  panchang,
  summary,
  theme,
  kind = 'panchang',
  onSurface = false,
  onRetryUnavailable,
}: {
  panchang: { tithi: string; paksha: string; nakshatra: string; yoga: string; samvatYear: number };
  summary: HomeSummary['panchang'];
  theme: { heroOverlay: string; borderSoft: string; text: string; brand: string };
  kind?: 'panchang' | 'observance';
  onSurface?: boolean;
  // Present only for the observance pill -- lets the compact 'unavailable'
  // state (below) re-arm PanchangRetryController rather than the pill
  // staying silently hidden, indistinguishable from a genuine "nothing
  // today" result, for the rest of the mount.
  onRetryUnavailable?: () => void;
}) {
  const { language } = useLanguage();
  const pillText = onSurface ? theme.text : COLORS.homePwaPillText;
  const observanceText = onSurface ? theme.text : COLORS.homePwaObservanceText;
  const dotActive = onSurface ? theme.brand : COLORS.homePwaPillDotActive;
  const dotInactive = onSurface ? theme.borderSoft : COLORS.homePwaPillDotInactive;
  const [idx, setIdx] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => sub.remove();
  }, []);

  const router = useRouter();

  const slides = useMemo(() => {
    const seen = new Set<string>();
    const rows: { key: string; icon: string; label: string; monthLabel?: string | null; href?: string | null }[] = [];
    const normalizeObservanceKey = (label: string) => label
      .replace(/^[^\p{L}\p{N}]+/u, '')
      .replace(/^(today is|tomorrow is)\s+/i, '')
      .replace(/\s+in\s+\d+\s+days$/i, '')
      .replace(/\s+today$/i, '')
      .trim()
      .toLowerCase();
    const add = (row: { key: string; icon: string; label: string; dedupeKey?: string; monthLabel?: string | null; href?: string | null } | null) => {
      if (!row?.label) return;
      const normalized = (row.dedupeKey ?? normalizeObservanceKey(row.label));
      if (!normalized || seen.has(normalized)) return;
      seen.add(normalized);
      rows.push({ key: row.key, icon: row.icon, label: row.label, monthLabel: row.monthLabel, href: row.href });
    };

    const formatObservancePillLabel = (
      label: string,
      name?: string | null,
      daysLeft?: number,
      nameLocal?: string | null,
      namePa?: string | null,
      slug?: string | null,
    ) => {
      const fallbackLocal = language === 'hi'
        ? (nameLocal || (slug ? lookupVratData(slug)?.nameLocal : null) || (name ? lookupVratData(name)?.nameLocal : null))
        : (language === 'pa' ? namePa : null);

      const selectedName = fallbackLocal || name;

      if (selectedName) {
        if (daysLeft === 0) return selectedName;
        if (daysLeft === 1) {
          if (language === 'hi') return `${selectedName} · कल`;
          if (language === 'pa') return `${selectedName} · ਭਲਕੇ`;
          return `${selectedName} · Tomorrow`;
        }
        if (typeof daysLeft === 'number' && daysLeft > 1) {
          if (language === 'hi') return `${selectedName} · ${daysLeft} दिन में`;
          if (language === 'pa') return `${selectedName} · ${daysLeft} ਦਿਨਾਂ ਵਿੱਚ`;
          return `${selectedName} · in ${daysLeft}d`;
        }
      }
      if (language === 'hi') {
        return label
          .replace(/^(today is|tomorrow is)\s+/i, '')
          .replace(/\s+today$/i, '')
          .replace(/\s+tomorrow$/i, ' · कल')
          .replace(/\s+in\s+(\d+)\s+days$/i, ' · $1 दिन में');
      }
      if (language === 'pa') {
        return label
          .replace(/^(today is|tomorrow is)\s+/i, '')
          .replace(/\s+today$/i, '')
          .replace(/\s+tomorrow$/i, ' · ਭਲਕੇ')
          .replace(/\s+in\s+(\d+)\s+days$/i, ' · $1 ਦਿਨਾਂ ਵਿੱਚ');
      }
      return label
        .replace(/^(today is|tomorrow is)\s+/i, '')
        .replace(/\s+today$/i, '')
        .replace(/\s+in\s+(\d+)\s+days$/i, ' · in $1d');
    };

    if (kind === 'observance') {
      const resolvedObservanceHref = summary.observance
        ? resolveSeriesChildHref({
            href: summary.observance.href,
            routeSlug: summary.observance.routeSlug,
            name: summary.observance.name,
            date: summary.observance.date,
            seriesList: summary.series,
          }) || summary.observance.href
        : null;

      add(summary.observance ? {
        key: 'observance',
        icon: summary.observance.emoji ?? '🪔',
        label: formatObservancePillLabel(
          summary.observance.label,
          summary.observance.name,
          summary.observance.daysLeft,
          summary.observance.nameLocal,
          summary.observance.namePa,
          summary.observance.routeSlug,
        ),
        dedupeKey: summary.observance.name ? summary.observance.name.trim().toLowerCase() : undefined,
        monthLabel: summary.observance.monthLabel,
        href: resolvedObservanceHref,
      } : null);
      // Genuinely different upcoming observances (next Ekadashi, next
      // Amavasya, next festival...) from the same DB-backed window, rather
      // than re-labeling summary.observance via vratLabel/festivalLabel —
      // those are derived from the exact same source as summary.observance
      // and were previously deduped away as near-duplicates anyway.
      (summary.upcomingObservances ?? []).forEach((entry, i) => {
        const resolvedEntryHref = resolveSeriesChildHref({
          href: entry.href,
          routeSlug: entry.routeSlug,
          name: entry.name,
          date: entry.date,
          seriesList: summary.series,
        }) || entry.href;

        add({
          key: `upcoming-${i}`,
          icon: entry.emoji ?? '🪔',
          label: formatObservancePillLabel(
            entry.label,
            entry.name,
            entry.daysLeft,
            entry.nameLocal,
            entry.namePa,
            entry.routeSlug,
          ),
          dedupeKey: entry.name ? entry.name.trim().toLowerCase() : undefined,
          monthLabel: entry.monthLabel,
          href: resolvedEntryHref,
        });
      });
      if (rows.length === 0 && (summary.vratLabel || summary.festivalLabel)) {
        const fallbackLabel = summary.vratLabel || summary.festivalLabel!;
        add({
          key: 'fallback-observance',
          icon: '🪔',
          label: formatObservancePillLabel(fallbackLabel),
          dedupeKey: fallbackLabel.trim().toLowerCase(),
          href: '/panchang',
        });
      }
      return rows;
    }

    // Panchang (tithi/nakshatra) slides have no per-item destination of
    // their own -- tapping either always opens the full Panchang screen
    // (see the pill's onPress below), so href is intentionally omitted here.
    add({ key: 'tithi', icon: '🌙', label: `${panchang.tithi} · VS ${panchang.samvatYear}` });
    add({ key: 'nakshatra', icon: '✨', label: `${panchang.nakshatra} · ${panchang.yoga}` });

    return rows;
  }, [kind, language, panchang.nakshatra, panchang.samvatYear, panchang.tithi, panchang.yoga, summary.festivalLabel, summary.observance, summary.upcomingObservances, summary.vratLabel]);
  const total = slides.length;

  useEffect(() => {
    setIdx((current) => (total > 0 ? current % total : 0));
  }, [total]);

  useEffect(() => {
    // Reduced motion means calm, not just "no fade" — auto-cycling on a
    // fixed timer is itself motion the user asked to avoid. Respect that by
    // not auto-advancing at all when reduced motion is on; the pill stays on
    // whichever slide it's currently showing (tapping now navigates, it no
    // longer manually advances the cycle).
    if (reducedMotion || total <= 1) {
      return;
    }
    const t = setInterval(() => {
      Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => {
        setIdx((i) => (i + 1) % total);
        Animated.timing(fadeAnim, { toValue: 1, duration: 150, useNativeDriver: true }).start();
      });
    }, 3500);
    return () => clearInterval(t);
  }, [fadeAnim, reducedMotion, total]);

  const calendarStatus = summary.calendarStatus ?? 'ready';

  // 'ready' (nothing today, genuinely checked) and 'empty' (guest mode --
  // never checked at all) fall through to `return null`. 'pending' shows a
  // shimmer. 'unavailable', 'stale' and 'degraded' remain visible/retryable when there
  // is no verified item to show; when an item exists, preserve and display
  // the item rather than replacing it with an error chip.
  if (kind === 'observance' && slides.length === 0) {
    if (calendarStatus === 'pending') {
      return (
        <View
          accessibilityLabel="Loading today's observance"
          accessibilityState={{ busy: true }}
          style={{
            borderRadius: RADII.pill,
            paddingHorizontal: 12,
            paddingVertical: 4,
            alignSelf: 'flex-start',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            backgroundColor: COLORS.homePwaPillBg,
            minHeight: 32,
            maxWidth: 264,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <ShimmerBlock style={{ width: 12, height: 12, borderRadius: 3 }} />
            <ShimmerBlock style={{ width: 96, height: 10, borderRadius: 4 }} />
          </View>
        </View>
      );
    }
    if (calendarStatus === 'unavailable' || calendarStatus === 'stale' || calendarStatus === 'degraded') {
      const statusLabel = calendarStatus === 'stale'
        ? (language === 'hi' ? 'सुरक्षित तिथि · रीफ़्रेश करें' : language === 'pa' ? 'ਸੰਭਾਲੀ ਮਿਤੀ · ਤਾਜ਼ਾ ਕਰੋ' : 'Saved date · Refresh')
        : calendarStatus === 'degraded'
          ? (language === 'hi' ? 'सत्यापित तिथियाँ · जांचें' : language === 'pa' ? 'ਪ੍ਰਮਾਣਿਤ ਮਿਤੀਆਂ · ਜਾਂਚ ਕਰੋ' : 'Verified dates · Check coverage')
          : (language === 'hi' ? 'जांच नहीं हो सकी · पुनः प्रयास' : language === 'pa' ? 'ਜਾਂਚ ਨਹੀਂ ਹੋ ਸਕੀ · ਮੁੜ ਕੋਸ਼ਿਸ਼' : 'Couldn’t check · Retry');

      return (
        <PressableSurface
          haptic="selection"
          accessibilityLabel={calendarStatus === 'stale' ? 'Refresh saved observance dates' : calendarStatus === 'degraded' ? 'Refresh calendar coverage' : "Could not check today's observance. Tap to retry"}
          onPress={onRetryUnavailable}
          style={{
            borderRadius: RADII.pill,
            paddingHorizontal: 12,
            paddingVertical: 4,
            alignSelf: 'flex-start',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            backgroundColor: COLORS.homePwaPillBg,
            minHeight: 32,
            maxWidth: 264,
          }}
        >
          <Feather name={calendarStatus === 'unavailable' ? 'cloud-off' : 'refresh-cw'} size={12} color={COLORS.homePwaPillText} />
          <Text style={{ ...TYPE.chip, fontSize: 12, lineHeight: 15, color: COLORS.homePwaPillText }} numberOfLines={1}>
            {statusLabel}
          </Text>
        </PressableSurface>
      );
    }
    return null;
  }

  const currentSlide = slides[idx] ?? slides[0] ?? { key: 'tithi', icon: '🌙', label: `${panchang.tithi} · VS ${panchang.samvatYear}`, href: null as string | null };
  const isObservance = kind === 'observance';
  // Slides already auto-cycle on their own timer (the interval effect
  // above) -- tapping the pill used to just manually advance that same
  // cycle, which is why it looked "unclickable": nothing visibly
  // navigated. Tapping now takes you to the actual destination: the
  // specific observance's own page for the observance pill (its `href`,
  // server-computed as /vrat or /panchang per routeKind), or the full
  // Panchang screen for the tithi/nakshatra pill, which has no
  // per-item destination of its own.
  const handleOpen = () => {
    const dest = isObservance ? currentSlide.href : '/panchang';
    if (!dest) return;
    router.push(resolveNativeRoute(dest) as Href);
  };

  return (
    <View style={{ width: 260, alignItems: 'flex-start' }}>
      <PressableSurface
        haptic="selection"
        accessibilityLabel={`${isObservance ? 'Sacred observance' : 'Panchang info'}: ${currentSlide.label}. Tap to open`}
        onPress={handleOpen}
        hitSlop={4}
        style={{
          borderRadius: RADII.pill,
          paddingHorizontal: 12,
          paddingVertical: 4,
          alignSelf: 'flex-start',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 2,
          backgroundColor: isObservance ? COLORS.homePwaObservanceBg : COLORS.homePwaPillBg,
          borderWidth: isObservance ? 1 : 0,
          borderColor: isObservance ? COLORS.homePwaObservanceBorder : 'transparent',
          minHeight: 28,
          maxHeight: 34,
          overflow: 'hidden',
        }}
      >
        <Animated.View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, opacity: fadeAnim }}>
          <Text style={{ fontSize: 12, lineHeight: 15 }}>{currentSlide.icon}</Text>
          <Text
            numberOfLines={1}
            style={{ ...TYPE.chip, fontSize: 12, lineHeight: 15, color: isObservance ? observanceText : pillText }}
          >
            {currentSlide.label}
          </Text>
        </Animated.View>

        {/* Dot indicators — PWA's PanchangPill (HeroSection.tsx) shows these
            so the pill visibly reads as "showing 1 of N things, auto-rotating"
            instead of just looking like a static label. Colors are the warm
            cream PWA uses verbatim (rgba(255,240,200,*)) rather than
            theme-flipped — the pill always sits over the hero's darkened
            image area in both light and dark mode, same as in PWA. */}
        {slides.length > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, alignSelf: 'center' }}>
          {slides.slice(0, 5).map((s, i) => (
            <View
              key={s.key}
              style={{
                width: i === (idx % Math.min(slides.length, 5)) ? 10 : 4,
                height: 4,
                borderRadius: 99,
                backgroundColor: i === (idx % Math.min(slides.length, 5))
                  ? (isObservance ? observanceText : dotActive)
                  : (isObservance ? COLORS.homePwaObservanceBorder : dotInactive),
              }}
            />
          ))}
        </View>
        ) : null}
      </PressableSurface>
    </View>
  );
}

function HomeContent() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const appIdentity = useAppIdentity();
  const { language } = useLanguage();
  const moodPulseUserId = appIdentity.kind === 'authenticated' ? appIdentity.userId : null;
  const initialSnapshot = useMemo(() => {
    if (appIdentity.kind === 'authenticated' || appIdentity.kind === 'guest') {
      return getHomeCacheSnapshot(appIdentity);
    }
    return null;
  }, []);

  const [loading, setLoading] = useState(() => !initialSnapshot);
  const [refreshing, setRefreshing] = useState(false);
  const [state, setState] = useState<HomeSummary>(() =>
    initialSnapshot ? buildHomeStateFromPayload(initialSnapshot.payload) : INITIAL_STATE
  );
  const [blessingOwnerUserId, setBlessingOwnerUserId] = useState<string | null>(() => initialSnapshot && appIdentity.kind === 'authenticated' ? appIdentity.userId : null);
  const homeStateRef = useRef(state);
  homeStateRef.current = state;
  const [loadError, setLoadError] = useState(false);
  // True right after a stale-spiritual-date cache hit is applied -- Panchang/
  // vrat and practice-completion status in `state` have been reset to a
  // neutral pending state (see withDateSensitiveFieldsPending) and should
  // not be read as confirmed "nothing today" until the network response
  // that follows clears this flag.
  const [sectionsPending, setSectionsPending] = useState(
    () => initialSnapshot?.payload.panchang?.calendarStatus === 'pending'
  );
  const [practicesOpen, setPracticesOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [moodStatus, setMoodStatus] = useState<HomeLiveMoodStatus | null>(null);
  const [moodStatusOwnerId, setMoodStatusOwnerId] = useState<string | null>(null);
  const [moodStatusVerified, setMoodStatusVerified] = useState(false);
  const [moodPulseVisible, setMoodPulseVisible] = useState(false);
  const [isGuest, setIsGuest] = useState(false);
  const [authGateVisible, setAuthGateVisible] = useState(false);
  const [aiAuthGateVisible, setAiAuthGateVisible] = useState(false);
  const [sacredDaysAuthGateVisible, setSacredDaysAuthGateVisible] = useState(false);
  const [chatSheetVisible, setChatSheetVisible] = useState(false);
  const [chatOrigin, setChatOrigin] = useState({ x: 0, y: 0 });
  const moodStatusForCurrentUser = isMoodStatusOwnedBy(moodStatusOwnerId, moodPulseUserId) &&
    moodStatus?.spiritualDate === getMoodSpiritualDate()
    ? moodStatus
    : null;
  // Stable identity: DharmaMitraChatSheet stays mounted (to preserve chat
  // state across close/reopen) and feeds this into useAiChat's effect deps,
  // so a fresh closure here would retrigger that effect on every unrelated
  // Home render, not just on an actual close.
  const handleCloseChatSheet = useCallback(() => setChatSheetVisible(false), []);
  const [heroPickerVisible, setHeroPickerVisible] = useState(false);
  const [heroOverride, setHeroOverride] = useState<HeroPick | null>(null);
  const { width: heroViewportWidth, fontScale: heroFontScale } = useWindowDimensions();
  const [heroContentPosition, setHeroContentPositionState] = useState<HeroContentPosition>('auto');
  const [heroSize, setHeroSizeState] = useState<HeroSize>('standard');
  const [greetingPickerVisible, setGreetingPickerVisible] = useState(false);
  const [greetingOverride, setGreetingOverride] = useState<string | null>(null);
  const [showRashiphalNudge, setShowRashiphalNudge] = useState(false);
  const [discoveryState, setDiscoveryState] = useState<HomeDiscoveryState>(() =>
    createInitialDiscoveryState(resolveIdentityKey(appIdentity))
  );

  useEffect(() => {
    let active = true;
    void getStartupPreferences(appIdentity.kind === 'authenticated' ? appIdentity.userId : null).then((prefs) => {
      if (!active || !prefs || prefs.tradition === 'neutral') return;
      setState((prev) => {
        if (prev.profile.tradition !== 'neutral') return prev;
        return {
          ...prev,
          profile: {
            ...prev.profile,
            tradition: prefs.tradition,
            appLanguage: prefs.language,
          },
        };
      });
    });
    return () => {
      active = false;
    };
  }, [appIdentity]);

  // Stage 0 baseline measurement: records how long the full-screen skeleton
  // (the `if (loading) return <HomeSkeleton/>` gate below) was actually shown,
  // and -- the thing this exists to prove or disprove -- whether `state`
  // already held usable content (profile.firstName) at that moment. A true
  // hadUsableData would mean the loader is hiding content that is already
  // usable, which the Stage 7 invariant forbids.
  const loaderShownAtRef = useRef<number | null>(null);
  const loaderHadUsableDataRef = useRef(false);
  useEffect(() => {
    if (loading) {
      loaderShownAtRef.current = Date.now();
      loaderHadUsableDataRef.current = Boolean(state.profile.firstName);
      return;
    }
    const shownAt = loaderShownAtRef.current;
    if (shownAt === null) return;
    loaderShownAtRef.current = null;
    const telemetryIdentity: TelemetryIdentity =
      appIdentity.kind === 'authenticated' ? { kind: 'authenticated', userId: appIdentity.userId } : { kind: 'guest' };
    recordLoaderShown(telemetryIdentity, 'home', {
      hadUsableData: loaderHadUsableDataRef.current,
      durationMs: Date.now() - shownAt,
    });
  }, [loading, appIdentity, state.profile.firstName]);

  const isContentRendered = !loading && !loadError && Boolean(state.profile.firstName);

  const hasBlockingHomeSurface =
    moodPulseVisible ||
    chatSheetVisible ||
    heroPickerVisible ||
    greetingPickerVisible ||
    authGateVisible ||
    aiAuthGateVisible ||
    sacredDaysAuthGateVisible;

  const showHeroArtworkCue = isHeroArtworkCueEligible(discoveryState, {
    hasRenderedContent: isContentRendered,
    isFirstWeek: Boolean(state.firstWeek),
    hasBlockingHomeSurface,
  });

  const showHomeHeroGuide = isGuidedTourEligible(discoveryState, {
    hasRenderedContent: isContentRendered,
    isFirstWeek: Boolean(state.firstWeek),
    hasBlockingHomeSurface,
  });
  const advanceHomeHeroGuide = () => { void advanceGuidedTour(appIdentity).then(setDiscoveryState); };
  const skipHomeHeroGuide = () => { void finishGuidedTour(appIdentity).then(setDiscoveryState); };

  useFocusEffect(useCallback(() => {
    let active = true;
    if (isContentRendered && appIdentity.kind !== 'loading') {
      void recordHomeFocusSession(appIdentity, true).then((next) => {
        if (active) setDiscoveryState(next);
      });
    }
    return () => { active = false; };
  }, [isContentRendered, appIdentity]));

  useEffect(() => {
    getHeroPick().then(setHeroOverride).catch(() => {});
    getHeroSize().then(setHeroSizeState).catch(() => {});
    getHeroContentPosition().then(setHeroContentPositionState).catch(() => {});
    getGreetingPick().then(setGreetingOverride).catch(() => {});
    isRashiphalNudgeDismissed().then((dismissed) => {
      if (!dismissed) {
        setShowRashiphalNudge(true);
      }
    }).catch(() => {});
  }, [appIdentity]);

  const scrollRef = useScrollToTop();

  const theme = useMemo(
    () => ({
      background: isDark ? COLORS.darkBg : COLORS.creamBg,
      hero: isDark ? COLORS.homeHeroDark : COLORS.homeHeroLight,
      heroOverlay: isDark ? COLORS.homeHeroOverlayDark : COLORS.homeHeroOverlayLight,
      card: isDark ? COLORS.cardBgDark : COLORS.cardBgLight,
      raised: isDark ? COLORS.homeRaisedDark : COLORS.homeRaisedLight,
      soft: isDark ? COLORS.homeSoftDark : COLORS.homeSoftLight,
      glass: isDark ? COLORS.premiumGlassDark : COLORS.premiumGlassLight,
      border: isDark ? COLORS.borderDark : COLORS.borderLight,
      borderSoft: isDark ? COLORS.homeBorderSoftDark : COLORS.homeBorderSoftLight,
      premiumBorder: isDark ? COLORS.premiumBorderDark : COLORS.premiumBorderLight,
      text: isDark ? COLORS.creamBg : COLORS.ink,
      dim: isDark ? COLORS.textDimDark : COLORS.textDimLight,
      shadow: isDark ? SHADOWS.heroCard.dark : SHADOWS.heroCard.light,
      ringTrack: isDark ? COLORS.homeRingTrackDark : COLORS.homeRingTrackLight,
      // PWA's brand-primary is theme-aware, not one static value: light mode
      // uses a deeper terracotta while dark mode keeps the softer gold.
      brand: isDark ? COLORS.brandGoldDark : COLORS.brandGoldLight,
      // Additive, not a replacement for `brand` above -- `brand` stays
      // light/dark-contrast-tuned for text/border legibility everywhere.
      // This is only for the tradition greeting chip and hero identity
      // badge, so a Sikh/Buddhist/Jain user sees their own path's color
      // there without every other branded surface in the app shifting too.
      traditionAccent: TRADITION_ACCENT[state.profile.tradition as keyof typeof TRADITION_ACCENT] ?? TRADITION_ACCENT.all,
    }),
    [isDark, state.profile.tradition]
  );

  const sacredDayObservances = useMemo(
    () => [state.panchang.observance, ...state.panchang.upcomingObservances].filter(
      (entry): entry is NonNullable<typeof entry> => Boolean(entry),
    ),
    [state.panchang.observance, state.panchang.upcomingObservances],
  );

  // A device-local backdrop pick (lib/heroPreference.ts) overrides the
  // server-resolved tradition/festival hero. When "Auto Rotate" is active
  // (heroOverride === null), deterministically auto-rotate across the tradition's
  // sacred artworks daily.
  const isTraditionMismatch = useMemo(() => {
    if (!heroOverride?.id || !state.profile.tradition || state.profile.tradition === 'neutral' || state.profile.tradition === 'all') {
      return false;
    }
    const matched = BUNDLED_HERO_THEMES.find((t) => t.id === heroOverride.id);
    return Boolean(matched?.traditions?.length && !matched.traditions.includes(state.profile.tradition));
  }, [heroOverride, state.profile.tradition]);

  useEffect(() => {
    if (isTraditionMismatch) {
      void setHeroPick(null);
      setHeroOverride(null);
    }
  }, [isTraditionMismatch]);

  const effectiveHeroOverride = isTraditionMismatch ? null : heroOverride;

  const autoRotatedTheme = useMemo(
    () => (effectiveHeroOverride ? null : resolveAutoRotatedHeroTheme(state.profile.tradition)),
    [effectiveHeroOverride, state.profile.tradition]
  );

  const heroImageUrl = effectiveHeroOverride?.imageUrl ?? (autoRotatedTheme ? resolveAssetUrl(autoRotatedTheme.heroImage) : resolveAssetUrl(state.hero.imageUrl));
  const heroImageSource = useMemo(() => {
    // 1. Explicit user pick
    if (effectiveHeroOverride?.id && LOCAL_HERO_ASSETS[effectiveHeroOverride.id]) {
      return LOCAL_HERO_ASSETS[effectiveHeroOverride.id];
    }
    if (effectiveHeroOverride?.imageUrl) {
      return { uri: effectiveHeroOverride.imageUrl };
    }

    // 2. Auto Default (Auto Rotate active): deterministically rotate based on tradition & day
    if (autoRotatedTheme?.id && LOCAL_HERO_ASSETS[autoRotatedTheme.id]) {
      return LOCAL_HERO_ASSETS[autoRotatedTheme.id];
    }

    // 3. Fallback to state.hero.imageUrl
    return heroImageUrl ? { uri: heroImageUrl } : null;
  }, [effectiveHeroOverride, autoRotatedTheme, heroImageUrl]);

  const currentHeroConfig = HERO_SIZE_CONFIG[heroSize] ?? HERO_SIZE_CONFIG.standard;
  const heroLayout = resolveHeroContentLayout(heroContentPosition, effectiveHeroOverride?.id ?? autoRotatedTheme?.id, heroViewportWidth, heroFontScale);
  const heroDetailsBelow = heroLayout.position === 'below';
  const heroHeight = currentHeroConfig.height;
  const heroReadabilityHeight = currentHeroConfig.readabilityHeight;

  // Pre-existing gap found in review: `objectPosition` (e.g. "58% 25%",
  // tuned per hero image so a face/detail stays in frame) was fetched from
  // the backend but never actually applied to the <Image> below — fixed
  // here for the local override, auto-rotated theme, and server default.
  const heroObjectPosition = parseObjectPosition(BUNDLED_HERO_THEMES.find((t) => t.id === effectiveHeroOverride?.id)?.objectPosition ?? effectiveHeroOverride?.objectPosition ?? autoRotatedTheme?.objectPosition ?? state.hero.objectPosition);
  const avatarImageUrl = resolveAssetUrl(state.profile.avatarUrl);
  const relicImageUrl = resolveAssetUrl(state.profile.relicImageUrl);

  const panchang = useMemo(
    () => calculatePanchang(
      new Date(`${state.date.iso}T12:00:00`),
      state.date.latitude,
      state.date.longitude,
      state.date.timezone
    ),
    [state.date.iso, state.date.latitude, state.date.longitude, state.date.timezone]
  );

  const completedCount = state.practices.filter((row) => row.done).length;
  const actionRoute = resolveNativeRoute(state.nextPractice.actionHref);

  // A device-local greeting pick (lib/greetingPreference.ts) fully replaces
  // the greeting line, time-word included -- GREETING_POOLS entries
  // (lib/greetings.ts) are complete, standalone traditional greetings
  // ("Waheguru Ji Ka Khalsa", "Jai Shri Ram"), not modifier words meant to
  // follow one. Previously this concatenated the time-word in front of the
  // pick, and the render below still appends ", {firstName}" on top of
  // that -- three greeting-shaped fragments stacked in one line (e.g.
  // "Shubh Sandhya, Waheguru Ji Ka Khalsa, Prince"), which read as
  // accumulating rather than a single greeting.
  const greeting = useMemo(() => resolveHomeGreeting({
    override: greetingOverride,
    tradition: state.profile.tradition,
    spiritualDate: state.date.iso,
  }), [state.profile.tradition, state.date.iso, greetingOverride]);

  const nextPracticeRow = state.practices.find((row) => row.id === state.nextPractice.id);
  const nextPracticeIcon = nextPracticeRow?.icon ?? 'compass';
  const nextPracticeColor = nextPracticeRow ? PRACTICE_COLOR[nextPracticeRow.id] : theme.brand;

  // Copy mirrors PWA's getDailySadhanaCta() (HeroSection.tsx) exactly — same
  // three states (begin / continue / complete), same "Next: X · detail" and
  // "Start with X · N practices today" phrasing — so the two apps read the
  // same sentence, not just the same layout.
  const sadhanaComplete = state.nextPractice.progress >= 1;
  const traditionLabel = state.profile.tradition
    ? state.profile.tradition.charAt(0).toUpperCase() + state.profile.tradition.slice(1)
    : 'Dharma';
  const sadhanaTitle = sadhanaComplete
    ? "Today's Sadhana Complete"
    : completedCount === 0
      ? "Begin Today's Sadhana"
      : "Continue Today's Sadhana";
  const sadhanaSubtitle = sadhanaComplete
    ? (state.nextPractice.suggestion || `Your ${traditionLabel} rhythm is steady today · +seva earned`)
    : completedCount === 0
      ? (state.nextPractice.suggestion
          ? `Start with ${state.nextPractice.title} · ${state.nextPractice.suggestion}`
          : `Start with ${state.nextPractice.title} · ${state.practices.length - completedCount} practices today`)
      : `Next: ${state.nextPractice.title} · ${state.nextPractice.suggestion}`;
  const sadhanaButtonLabel = sadhanaComplete ? "Today's Recap" : completedCount === 0 ? 'Begin' : 'Continue';
  const sadhanaCtaGradient: readonly [string, string] = isDark
    ? [FEATURE_COLORS.home.sadhanaCtaGradientDarkStart, FEATURE_COLORS.home.sadhanaCtaGradientDarkEnd]
    : [FEATURE_COLORS.home.sadhanaCtaGradientLightStart, FEATURE_COLORS.home.sadhanaCtaGradientLightEnd];
  const sadhanaCtaText = isDark ? FEATURE_COLORS.home.sadhanaCtaTextDark : FEATURE_COLORS.home.sadhanaCtaTextLight;
  const sadhanaCtaSubtext = isDark ? FEATURE_COLORS.home.sadhanaCtaSubtextDark : FEATURE_COLORS.home.sadhanaCtaSubtextLight;
  const sadhanaCtaMeta = isDark ? FEATURE_COLORS.home.sadhanaCtaMetaDark : FEATURE_COLORS.home.sadhanaCtaMetaLight;
  const sadhanaCtaIconBg = isDark ? COLORS.brandSoftDark : FEATURE_COLORS.home.sadhanaCtaIconBgLight;

  const dharmVeerRow = state.practices.find((row) => row.id === 'dharmveer');
  const dharmVeerDone = dharmVeerRow?.done ?? false;
  const dharmVeerCardCopy = getDharmVeerCardCopy(state.dharmVeer, language);
  const dharmVeerIcon = dharmVeerRow?.icon ?? 'shield';
  const dharmVeerColor = PRACTICE_COLOR.dharmveer;

  const requestGenRef = useRef(0);
  const hasValidStateRef = useRef(Boolean(initialSnapshot));
  const lastLoadedAtRef = useRef(0);
  const lastIdentityKeyRef = useRef<string | null>(null);

  const reducedMotion = useReducedMotion();

  const applyPayload = useCallback((payload: HomeSummary | CachedHomeRenderModel) => {
    const owner = getAppIdentity(); setBlessingOwnerUserId(owner.kind === 'authenticated' ? owner.userId : null);
    setState(buildHomeStateFromPayload(payload));
    hasValidStateRef.current = true;
  }, []);

  const applyCalendarFallback = useCallback((fallback: HomeCalendarFallback) => {
    setState((prev) => ({
      ...prev,
      panchang: { ...prev.panchang, ...fallback },
    }));
  }, []);

  const buildGuestPayload = useCallback((): HomeSummary => ({
    ...INITIAL_STATE,
    // Guest mode never fetches real calendar data (HomeSummaryCoordinator's
    // guest branch applies this template and returns without a network
    // call) -- without this override, panchang would silently inherit
    // INITIAL_STATE.panchang.calendarStatus: 'pending' and never resolve,
    // leaving the Observance pill and Sacred Days stuck in their loading
    // skeleton forever. 'empty' is the correct terminal state: distinct
    // from 'ready' (checked, nothing today) and 'unavailable' (checked,
    // failed) -- nothing was ever checked for a guest.
    panchang: {
      ...INITIAL_STATE.panchang,
      calendarStatus: 'empty',
    },
    profile: {
      name: 'Atithi',
      firstName: 'Atithi',
      tradition: 'neutral',
      appLanguage: 'en',
      city: '',
      country: '',
      karmaPoints: 0,
      relicImageUrl: null,
      avatarUrl: null,
    },
    practices: [
      {
        id: 'japa',
        icon: 'circle',
        label: 'Japa Mala',
        detail: 'Begin your daily mala',
        href: '/bhakti/mala',
        done: false,
        progress: 0,
        color: PRACTICE_COLOR.japa,
      },
      {
        id: 'nitya',
        icon: 'check-circle',
        label: 'Nitya Karma',
        detail: 'Open your daily sequence',
        href: '/nitya-karma',
        done: false,
        progress: 0,
        color: PRACTICE_COLOR.nitya,
      },
      {
        id: 'pathshala',
        icon: 'book-open',
        label: 'Pathshala',
        detail: 'Study scripture',
        href: '/pathshala',
        done: false,
        progress: 0,
        color: PRACTICE_COLOR.pathshala,
      },
      {
        id: 'quiz',
        icon: 'help-circle',
        label: 'Daily Quiz',
        detail: 'Test your dharmic memory',
        href: '/quiz',
        done: false,
        progress: 0,
        color: PRACTICE_COLOR.quiz,
      },
      {
        id: 'dharmveer',
        icon: 'shield',
        label: 'Dharm Veer',
        detail: 'Remember a life of courage',
        href: '/dharm-veer',
        done: false,
        progress: 0,
        color: PRACTICE_COLOR.dharmveer,
      },
    ],
    nextPractice: {
      id: 'pathshala',
      contextLabel: 'Next Practice',
      title: 'Pathshala',
      suggestion: 'Study scripture to quiet the mind.',
      nudge: 'Consistency builds the strongest foundation.',
      actionLabel: 'Go to Pathshala',
      actionHref: '/pathshala',
      progress: 0,
    },
    dharmVeer: {
      id: 'sri-krishna',
      name: 'Sri Krishna',
      tagline: 'Ancient wisdom. Daily practice.',
      href: '/dharm-veer/sri-krishna',
    },
  }), []);

  const [currentIdentity, setCurrentIdentity] = useState<HomeAuthIdentity>({ kind: 'unauthenticated' });
  const heroImageUrlRef = useRef<string | null>(null);
  heroImageUrlRef.current = heroImageUrl;
  // The panchang retry controller below is constructed once (see the
  // `if (!panchangRetryRef.current)` guard) and its callbacks close over
  // whatever's in scope at that first construction -- a plain closure over
  // `currentIdentity` would go stale on every later identity change. Ref
  // mirror avoids that without recreating the controller.
  const currentIdentityRef = useRef<HomeAuthIdentity>(currentIdentity);
  currentIdentityRef.current = currentIdentity;

  const coordinatorRef = useRef<HomeSummaryCoordinator | null>(null);
  if (!coordinatorRef.current) {
    coordinatorRef.current = new HomeSummaryCoordinator(
      {
        fetchApi: apiFetch,
        onApplyPayload: (payload) => applyPayload(payload),
        onApplyCalendarFallback: applyCalendarFallback,
        onSetLoading: (loading) => setLoading(loading),
        onSetError: (error) => setLoadError(error),
        onSetSectionsPending: (pending) => setSectionsPending(pending),
        onRedirectToLogin: () => router.replace('/(auth)/login'),
        onPrefetchHeroImage: (url) => {
          const assetUrl = resolveAssetUrl(url);
          if (assetUrl) {
            void Image.prefetch(assetUrl).catch(() => {});
          }
        },
        buildGuestPayload,
      },
      initialSnapshot
        ? {
            hasValidState: true,
            lastLoadedAt: initialSnapshot.savedAt,
            lastCalendarLoadedAt: initialSnapshot.dateSensitiveStale ||
              initialSnapshot.payload.panchang.calendarStatus === 'stale' ||
              initialSnapshot.payload.panchang.calendarStatus === 'degraded'
              ? 0
              : initialSnapshot.calendarSavedAt,
            lastIdentityKey: getIdentityKey(
              appIdentity.kind === 'authenticated'
                ? { kind: 'authenticated', userId: appIdentity.userId }
                : { kind: 'guest' }
            ),
          }
        : undefined
    );
  }

  // Root owns Supabase session restoration and auth events. Home consumes its
  // identity snapshot instead of creating a second auth listener and repeating
  // AsyncStorage/session reads on every focus.
  useEffect(() => {
    if (appIdentity.kind === 'loading') return;

    const nextIdentity: HomeAuthIdentity = appIdentity.kind === 'authenticated'
      ? { kind: 'authenticated', userId: appIdentity.userId }
      : { kind: appIdentity.kind };
    const nextKey = getIdentityKey(nextIdentity);
    const identityChanged = coordinatorRef.current?.state.lastIdentityKey !== nextKey;

    setCurrentIdentity(nextIdentity);
    setIsGuest(nextIdentity.kind === 'guest');

    if (!identityChanged) return;

    const matchingSnapshot =
      nextIdentity.kind === 'authenticated' || nextIdentity.kind === 'guest'
        ? getHomeCacheSnapshot(nextIdentity)
        : null;

    if (matchingSnapshot) {
      coordinatorRef.current?.setHydratedFromSnapshot(
        nextKey,
        matchingSnapshot.savedAt,
        matchingSnapshot.dateSensitiveStale ? 0 : matchingSnapshot.calendarSavedAt
      );
      applyPayload(matchingSnapshot.payload);
      setLoading(false);
      setSectionsPending(matchingSnapshot.payload.panchang?.calendarStatus === 'pending');
    } else {
      coordinatorRef.current?.invalidateMemoryState(nextKey);
      setState(INITIAL_STATE);
      setLoading(true);
    }

    if (nextIdentity.kind === 'unauthenticated') {
      router.replace('/(auth)/login');
    } else {
      void coordinatorRef.current?.loadHome(nextIdentity);
    }
  }, [appIdentity, applyPayload, router]);

  // Focus effect: Resolves identity FIRST on every focus before evaluating freshness or reloading
  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function handleFocus() {
        if (appIdentity.kind === 'loading') return;
        const resolved: HomeAuthIdentity = appIdentity.kind === 'authenticated'
          ? { kind: 'authenticated', userId: appIdentity.userId }
          : { kind: appIdentity.kind };
        if (!active) return;
        setCurrentIdentity(resolved);
        setIsGuest(resolved.kind === 'guest');

        // Re-read device-local hero & greeting preferences on focus with active guard
        getHeroPick().then((pick) => { if (active) setHeroOverride(pick); }).catch(() => {});
        getHeroSize().then((size) => { if (active) setHeroSizeState(size); }).catch(() => {});
        getHeroContentPosition().then((position) => { if (active) setHeroContentPositionState(position); }).catch(() => {});
        getGreetingPick().then((pick) => { if (active) setGreetingOverride(pick); }).catch(() => {});
        if (coordinatorRef.current) {
          coordinatorRef.current.setHeroUrl(heroImageUrlRef.current);
          await coordinatorRef.current.onFocus(resolved);
        }
      }

      void handleFocus();

      return () => {
        active = false;
      };
    }, [appIdentity])
  );

  // Keeps the bell badge honest without a full app restart. Two parts:
  // 1. Refetch on every focus — covers returning to Home after marking
  //    everything read in the inbox (app/notifications.tsx), where Home's
  //    own state was never told the count changed.
  // 2. A live INSERT subscription, but only while Home is the focused
  //    screen — covers a new notification arriving while Home is actually
  //    on screen. Scoped to focus (not mount) so it disconnects the moment
  //    Home is blurred (e.g. navigating into Notifications), rather than
  //    running a second long-lived channel alongside that screen's own
  //    subscription (lib/notificationsData.ts's subscribeToNotifications).
  // Both paths are best-effort — a failed unread count fetch should never
  // flip Home into its error state, it just means the bell shows no badge.
  useFocusEffect(
    useCallback(() => {
      let unsubscribe: (() => void) | undefined;
      let active = true;

      if (appIdentity.kind === 'loading') {
        return () => {
          active = false;
        };
      }

      if (appIdentity.kind !== 'authenticated') {
        if (active) {
          setUnreadNotifications(0);
          setMoodStatus(null);
          setMoodStatusOwnerId(null);
          setMoodStatusVerified(false);
        }
      } else {
        const userId = appIdentity.userId;
        setMoodStatusVerified(false);
        // Instant badge paint from the shared inbox cache (also read/
        // written by app/notifications.tsx) before the network call below
        // resolves -- "badge reuse": Home doesn't own a separate source of
        // truth for unread count, it reads the same cache the inbox
        // screen reconciles on mark-read/mark-all-read/clear.
        void readNotificationsCache(userId).then((cached) => {
          if (active && cached) setUnreadNotifications(deriveUnreadCount(cached.notifications));
        });

        // Instant mood cache paint & selective polling:
        // Paint cached mood instantly if available today. If mood is already settled
        // (logged, dismissed, or locally dismissed today), omit 'moodStatus' from
        // the cold-start / focus fetch to avoid redundant backend DB queries.
        void Promise.all([
          readMoodStatusCache({ kind: 'authenticated', userId }),
          getMoodPulseDismissedDate(userId),
        ]).then(([cachedMood, locallyDismissedDate]) => {
          if (!active) return;
          const today = getMoodSpiritualDate();
          if (cachedMood) {
            setMoodStatus(cachedMood);
            setMoodStatusOwnerId(userId);
            setMoodStatusVerified(true);
          }
          const isSettled = Boolean(
            cachedMood?.hasLoggedMoodToday ||
            cachedMood?.hasDismissedToday ||
            locallyDismissedDate === today
          );

          void fetchHomeLive({ includeMood: !isSettled }).then((live) => {
            if (!active) return;
            if (live.unreadNotifications !== undefined) setUnreadNotifications(live.unreadNotifications);
            if (live.moodStatus) {
              setMoodStatus(live.moodStatus);
              setMoodStatusOwnerId(userId);
              setMoodStatusVerified(true);
            }
          });
        });

        unsubscribe = subscribeToMyNotifications(() => {
          if (!active) return;
          void getMyUnreadNotificationCount().then((count) => {
            if (active) setUnreadNotifications(count);
          });
        });
      }

      return () => {
        active = false;
        if (unsubscribe) unsubscribe();
      };
    }, [appIdentity])
  );

  const moodPulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isHomeFocusedRef = useRef(true);

  useFocusEffect(
    useCallback(() => {
      isHomeFocusedRef.current = true;
      return () => {
        isHomeFocusedRef.current = false;
        if (moodPulseTimerRef.current) {
          clearTimeout(moodPulseTimerRef.current);
          moodPulseTimerRef.current = null;
        }
      };
    }, [])
  );

  // Native port of the PWA's auto-popping mood check-in (MoodPulse.tsx):
  // once per spiritual day, after Home has a fresh authoritative mood status,
  // pop the sheet open unprompted rather than waiting for a tap on
  // the passive MoodCheckin card below. Delayed by 4.5s so the seeker can
  // first absorb the sacred greeting, hero artwork, and daily panchang
  // without an immediate popup intrusion. Re-checks the AsyncStorage
  // account-scoped local dismissal on every fire. The server's logged and
  // dismissed flags are the primary gate; local storage covers offline X taps.
  useEffect(() => {
    if (!moodPulseUserId || isGuest || !isMoodStatusOwnedBy(moodStatusOwnerId, moodPulseUserId)) {
      setMoodPulseVisible(false);
      if (moodPulseTimerRef.current) {
        clearTimeout(moodPulseTimerRef.current);
        moodPulseTimerRef.current = null;
      }
      return;
    }
    if (!moodStatusVerified || !moodStatusForCurrentUser) return;
    const today = getMoodSpiritualDate();
    if (!shouldShowMoodPulse(moodStatusForCurrentUser, today, null)) {
      setMoodPulseVisible(false);
      if (moodPulseTimerRef.current) {
        clearTimeout(moodPulseTimerRef.current);
        moodPulseTimerRef.current = null;
      }
      return;
    }
    let cancelled = false;
    getMoodPulseDismissedDate(moodPulseUserId).then((dismissedOn) => {
      if (!cancelled && shouldShowMoodPulse(moodStatusForCurrentUser, today, dismissedOn)) {
        if (moodPulseTimerRef.current) {
          clearTimeout(moodPulseTimerRef.current);
        }
        moodPulseTimerRef.current = setTimeout(() => {
          if (!cancelled && isHomeFocusedRef.current) {
            setMoodPulseVisible(true);
          }
        }, MOOD_PULSE_AUTO_POPUP_DELAY_MS);
      }
    });
    return () => {
      cancelled = true;
      if (moodPulseTimerRef.current) {
        clearTimeout(moodPulseTimerRef.current);
        moodPulseTimerRef.current = null;
      }
    };
  }, [moodPulseUserId, moodStatusForCurrentUser, moodStatusOwnerId, moodStatusVerified, isGuest]);

  const loadHome = useCallback(async (isManualRefresh = false) => {
    if (appIdentity.kind === 'loading') return;
    const resolved: HomeAuthIdentity = appIdentity.kind === 'authenticated'
      ? { kind: 'authenticated', userId: appIdentity.userId }
      : { kind: appIdentity.kind };
    if (coordinatorRef.current) {
      coordinatorRef.current.setHeroUrl(heroImageUrlRef.current);
      await coordinatorRef.current.loadHome(resolved, isManualRefresh);
    }
  }, [appIdentity]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadHome(true);
    } finally {
      setRefreshing(false);
    }
    if (appIdentity.kind === 'authenticated') {
      const userId = appIdentity.userId;
      void Promise.all([
        readMoodStatusCache({ kind: 'authenticated', userId }),
        getMoodPulseDismissedDate(userId),
      ]).then(([cachedMood, locallyDismissedDate]) => {
        const today = getMoodSpiritualDate();
        const isSettled = Boolean(
          cachedMood?.hasLoggedMoodToday ||
          cachedMood?.hasDismissedToday ||
          locallyDismissedDate === today
        );
        void fetchHomeLive({ includeMood: !isSettled }).then((live) => {
          if (live.unreadNotifications !== undefined) setUnreadNotifications(live.unreadNotifications);
          if (live.moodStatus) {
            setMoodStatus(live.moodStatus);
            setMoodStatusOwnerId(userId);
            setMoodStatusVerified(true);
          } else if (!isSettled) {
            setMoodStatusVerified(false);
          }
        });
      });
    } else {
      setUnreadNotifications(0);
      setMoodStatus(null);
      setMoodStatusOwnerId(null);
      setMoodStatusVerified(false);
    }
  }, [appIdentity.kind, loadHome]);

  // Short silent retry while the observance pill's backend materialization
  // is still catching up (calendarStatus: 'pending') -- without this, the
  // skeleton would sit until the coordinator's own 5-minute freshness
  // window naturally refetches, far longer than the backend's `after()`
  // materialization actually takes. Silent by design: never touches
  // `loading`/`refreshing`/`loadError`, and merges only the `panchang` key
  // (see PanchangRetryController's doc comment for why a wholesale state
  // replace here would be unsafe).
  const panchangRetryRef = useRef<PanchangRetryController | null>(null);
  if (!panchangRetryRef.current) {
    panchangRetryRef.current = new PanchangRetryController({
      fetchApi: apiFetch,
      fetchCalendarFallback: async () => {
        const identity = currentIdentityRef.current;
        if (identity.kind !== 'authenticated') return null;
        const current = homeStateRef.current;
        const tradition = current.profile.tradition === 'neutral' ? undefined : current.profile.tradition;
        const calendarProfile = current.panchang.calendarProfile;
        return fetchHomeCalendarFallback({
          fetchApi: apiFetch,
          expectedUserId: identity.userId,
          tradition,
          calendarProfile,
          timezone: safeTimezone(current.date.timezone),
          spiritualDate: current.date.iso,
          language: current.profile.appLanguage === 'hi' || current.profile.appLanguage === 'pa'
            ? current.profile.appLanguage
            : 'en',
        });
      },
      onMergePanchang: (panchang) => {
        if (panchang.calendarStatus === 'degraded') {
          coordinatorRef.current?.markCalendarNeedsRefresh();
        }
        setState((prev) => {
          const incomingStatus = panchang.calendarStatus;
          const hasCurrentCalendar = Boolean(
            prev.panchang.observance ||
            prev.panchang.upcomingObservances.length > 0 ||
            (prev.panchang.series ?? []).length > 0
          );
          const hasIncomingCalendar = Boolean(
            panchang.observance ||
            (Array.isArray(panchang.upcomingObservances) && panchang.upcomingObservances.length > 0) ||
            (Array.isArray(panchang.series) && panchang.series.length > 0)
          );
          const keepCurrentVerifiedCalendar = hasCurrentCalendar && !hasIncomingCalendar &&
            (incomingStatus === 'pending' || incomingStatus === 'unavailable');
          const nextPanchang = { ...prev.panchang, ...panchang };
          if (keepCurrentVerifiedCalendar) {
            nextPanchang.observance = prev.panchang.observance;
            nextPanchang.upcomingObservances = prev.panchang.upcomingObservances;
            nextPanchang.series = prev.panchang.series;
            nextPanchang.storyCards = prev.panchang.storyCards;
            nextPanchang.calendarStatus = prev.panchang.calendarStatus === 'degraded' ? 'degraded' : 'stale';
          }
          const next = { ...prev, panchang: nextPanchang };
          // Persist the resolved panchang into the on-disk cache too, not
          // just React state -- otherwise a successful in-session retry
          // still leaves the cached payload saying `pending`, and the next
          // cold start reads that stale cache and briefly shows the
          // skeleton again even though the backend is already caught up.
          const identity = currentIdentityRef.current;
          if (identity.kind === 'authenticated' || identity.kind === 'guest') {
            const cacheIdentity: CacheIdentity = identity.kind === 'guest'
              ? { kind: 'guest' }
              : { kind: 'authenticated', userId: identity.userId };
            const canonicalTimezone = safeTimezone(next.date.timezone);
            const calendarSavedAt = next.panchang.calendarStatus === 'degraded' || next.panchang.calendarStatus === 'stale'
              ? 0
              : undefined;
            void writeHomeCache(cacheIdentity, next, canonicalTimezone, spiritualDate(canonicalTimezone), calendarSavedAt);
          }
          return next;
        });
      },
      onExhausted: () => {
        // Deliberately NOT written to cache -- this is a per-session
        // judgment call ("this mount's 3 attempts didn't catch it"), not an
        // authoritative server verdict. A fresh cold start should still get
        // its own honest attempt rather than inheriting this session's
        // exhaustion.
        //
        // Home/calendar state audit fix (reviewed 2026-09-22, reliability
        // plan item 4): the no-content branch used to `return prev`
        // unchanged, silently leaving calendarStatus stuck at 'pending'
        // forever -- directly contradicting this class's own doc comment
        // (the caller should stop the skeleton rather than leave it
        // indefinitely). Every
        // attempt in the bounded retry sequence had already failed or come
        // back still-pending by the time this fires, so there is nothing
        // left to silently wait for; 'unavailable' is what actually
        // renders the PanchangPill/SacredDaysCarousel's real
        // retryable state instead of an indefinite skeleton. If any
        // previously verified events remain, retain them and disclose that
        // their completeness is being refreshed.
        setState((prev) => {
          if (prev.panchang.calendarStatus !== 'pending') return prev;
          const hasCalendarContent = Boolean(
            prev.panchang.observance ||
            prev.panchang.upcomingObservances.length > 0 ||
            (prev.panchang.series ?? []).length > 0
          );
          return {
            ...prev,
            panchang: {
              ...prev.panchang,
              calendarStatus: hasCalendarContent ? 'stale' : 'unavailable',
            },
          };
        });
      },
    });
  }

  const isPanchangPending = state.panchang.calendarStatus === 'pending';
  // Identifies which (account, calendar-profile, sampradaya, location,
  // timezone, spiritual-date) the current pending episode belongs to. A
  // switch on any of these while already pending doesn't necessarily flip
  // the `isPanchangPending` boolean itself -- e.g. the new bucket can
  // coincidentally also be pending -- so relying on that boolean alone
  // could let a stale retry episode (targeting the OLD identity) keep
  // ticking under a new one. Including this key forces cancel+restart on
  // any identity change regardless of whether the boolean flipped.
  //
  // The authenticated user id is included explicitly, not inferred from
  // state resetting to INITIAL_STATE on an identity change: two different
  // accounts sharing the exact same tradition/location/timezone/date (a
  // real, if narrow, case -- e.g. two test accounts, or two people in the
  // same city on the same calendar profile) would otherwise produce an
  // IDENTICAL key across the switch, letting a stale response from the
  // old account merge into the new one's state. calendarProfile/sampradaya
  // are included too -- a backend-side change to either can alter which
  // observance rows apply without `tradition` (a much coarser category)
  // ever changing.
  const calendarIdentityKey = buildCalendarIdentityKey({
    accountKey: appIdentity.kind === 'authenticated' ? appIdentity.userId : appIdentity.kind,
    tradition: state.profile.tradition,
    calendarProfile: state.panchang.calendarProfile,
    sampradaya: state.panchang.sampradaya,
    latitude: state.date.latitude,
    longitude: state.date.longitude,
    timezone: state.date.timezone,
    spiritualDateIso: state.date.iso,
  });
  // What the Dharm Veer and Japa widgets say is what this screen was given for state.date.iso, never worked out again.
  useWidgetSync(isContentRendered, `${state.profile.tradition}|${state.panchang.calendarProfile ?? ''}|${state.panchang.sampradaya ?? ''}`, state.date.timezone, state.profile.appLanguage, state.date.iso, state.dharmVeer.id ? dharmVeerCardCopy : null, state.practices);
  useEffect(() => {
    if (!isPanchangPending || appIdentity.kind !== 'authenticated') {
      panchangRetryRef.current?.cancel();
      return;
    }
    panchangRetryRef.current?.start();
    return () => panchangRetryRef.current?.cancel();
  }, [isPanchangPending, appIdentity.kind, calendarIdentityKey]);

  // Explicit user-initiated re-arm from the compact "couldn't check, tap
  // to retry" pill state (PanchangPill, calendarStatus === 'unavailable').
  // Flips calendarStatus back to 'pending', which the effect above reacts
  // to by calling panchangRetryRef.current.start() again -- a fresh
  // bounded 2s/5s/10s episode, not a different retry mechanism.
  const retryPanchang = useCallback(() => {
    setState((prev) =>
      prev.panchang.calendarStatus === 'unavailable' || prev.panchang.calendarStatus === 'stale' || prev.panchang.calendarStatus === 'degraded'
        ? { ...prev, panchang: { ...prev.panchang, calendarStatus: 'pending' } }
        : prev
    );
  }, []);

  // Match the PWA Home hero: show only the first verse line in the
  // transitional Home block, with the full text available on /shloka.
  const sacredTextLine = state.sacredText.original.split('\n')[0] || state.sacredText.original;
  const dyutaHomeCopy = DYUTA_COPY[state.profile.appLanguage] ?? DYUTA_COPY.en;

  const navigate = useCallback(
    (href: Href) => {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {}
      router.push(href);
    },
    [router]
  );

  if (loading) {
    return <HomeSkeleton tradition={state.profile.tradition} heroHeight={heroHeight} />;
  }

  if (loadError) {
    const recoveredObservances = [
      ...(state.panchang.observance ? [state.panchang.observance] : []),
      ...(state.panchang.upcomingObservances ?? []),
    ];
    const hasRecoveredCalendar = state.panchang.calendarStatus === 'degraded' && recoveredObservances.length > 0;
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingVertical: 24 }}>
          <View style={{ minHeight: 280, justifyContent: 'center' }}>
            <EmptyState
              icon="wifi-off"
              title="Could not load home"
              subtitle={hasRecoveredCalendar
                ? 'Your verified sacred dates are available below. Check your connection to reload the rest of Home.'
                : 'Check your connection and try again.'}
              ctaLabel="Retry"
              onCta={() => {
                void onRefresh();
              }}
            />
          </View>
          {hasRecoveredCalendar ? (
            <View style={{ gap: 14, paddingBottom: 24 }}>
              <PanchangPill
                panchang={panchang}
                summary={state.panchang}
                theme={theme}
                kind="observance"
                onRetryUnavailable={retryPanchang}
              />
              <SacredDaysCarousel
                observances={recoveredObservances}
                series={state.panchang.series ?? []}
                calendarStatus="degraded"
                theme={theme}
                isDark={isDark}
                lang={state.profile.appLanguage === 'hi' || state.profile.appLanguage === 'pa' ? state.profile.appLanguage : 'en'}
                spiritualDate={state.date.iso} tradition={state.profile.tradition}
                onRetryUnavailable={retryPanchang}
              />
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    );
  }

  const heroDetails = (
          <View style={{
      ...(heroDetailsBelow ? { marginHorizontal: 20, marginBottom: 24 } : { position: 'absolute' as const, zIndex: 2, top: 78, ...(heroLayout.position === 'right' ? { right: 0 } : { left: 0 }), width: heroLayout.columnWidth }),
      padding: 16, borderRadius: RADII.xl,
      // Below the artwork this is its own card on flat theme.background and
      // needs a real surface. Over the artwork (top/left/right) it goes back
      // to the original transparent treatment -- floating text relying on
      // the hero's own gradient scrim for legibility, not a boxed panel --
      // since that scrim already covers the full image width, not just
      // where the panel historically sat.
      backgroundColor: heroDetailsBelow ? theme.card : 'transparent',
      borderWidth: heroDetailsBelow ? 1 : 0, borderColor: theme.borderSoft,
      boxShadow: heroDetailsBelow ? theme.shadow : undefined,
      alignItems: 'flex-start', gap: 8,
    }}>
            {state.profile.city ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                {/* Tradition-accent touch (not theme.brand, which stays
                    contrast-tuned for hero legibility) -- a Sikh/Buddhist/
                    Jain user sees their own path's color here. */}
                <Feather name="map-pin" size={12} color={theme.traditionAccent} />
                <Text style={{ ...TYPE.homeHeroLocation, flexShrink: 1, letterSpacing: 1.1, textTransform: 'uppercase', color: heroDetailsBelow ? theme.dim : COLORS.homePwaPillText }}>
                  {state.profile.city}
                </Text>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' }}>
              <Text
                style={{
                  ...TYPE.homeHeroGreeting,
                  // 50% larger than the prior +2pt Home-only size (22 -> 33),
                  // then a further explicit 30% bump (33 -> ~43) -- per
                  // explicit request -- nitya-karma.tsx uses the same shared
                  // TYPE.homeHeroGreeting token and keeps its original size,
                  // so this is a local override, not a change to the token
                  // itself.
                  fontSize: (TYPE.homeHeroGreeting.fontSize + 2) * 1.5 * 1.3,
                  lineHeight: (TYPE.homeHeroGreeting.lineHeight + 2) * 1.5 * 1.3,
                  color: heroDetailsBelow ? theme.text : COLORS.homePwaPillText,
                  flexShrink: 1,
                }}
                numberOfLines={1}
                ellipsizeMode="tail"
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {greeting}, {state.profile.firstName}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change greeting"
                accessibilityHint="Opens the greeting picker to choose your preferred greeting"
                onPress={() => {
                  void Haptics.selectionAsync().catch(() => {});
                  setGreetingPickerVisible(true);
                }}
                hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
                style={({ pressed }) => ({
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: pressed ? COLORS.homeGoldPillBorder : COLORS.homePwaPillBg,
                })}
              >
                <Feather name="edit-2" size={10} color={heroDetailsBelow ? theme.text : COLORS.homePwaPillText} />
              </Pressable>
            </View>

            <View style={{ marginTop: 6, alignItems: 'flex-start', gap: 6 }}>
              <PanchangPill panchang={panchang} summary={state.panchang} theme={theme} onSurface={heroDetailsBelow} />
              <PanchangPill panchang={panchang} summary={state.panchang} theme={theme} onSurface={heroDetailsBelow} kind="observance" onRetryUnavailable={retryPanchang} />
              <PressableSurface
                haptic="selection"
                accessibilityLabel="See your Rashiphal. Tap to open"
                onPress={() => {
                  navigate('/rashiphala');
                }}
                hitSlop={8}
                style={{
                  borderRadius: RADII.pill,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  minHeight: MIN_TOUCH_TARGET,
                  maxWidth: '100%',
                  alignSelf: 'flex-start',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'row',
                  gap: 5,
                  backgroundColor: COLORS.homePwaRashiphalBg,
                }}
              >
                <Text style={{ fontSize: 11, lineHeight: 13 }}>🔮</Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                  style={{
                    ...TYPE.chip,
                    flexShrink: 1,
                    fontSize: 11,
                    fontFamily: FONTS.sansSemiBold,
                    lineHeight: 14,
                    color: heroDetailsBelow ? theme.text : COLORS.homePwaRashiphalText,
                  }}
                >
                  See your Rashiphal
                </Text>
                <Text style={{ fontSize: 10, lineHeight: 13, color: heroDetailsBelow ? theme.dim : COLORS.homePwaRashiphalArrow }}>→</Text>
              </PressableSurface>
            </View>
          </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }} edges={['top']}>
      {/* Ambient backdrop glow — matches japa.tsx's launcher pattern. The
          hero above has its own image background, but everything below fold
          (practice cards, Jyotish & Panchang / Sadhana / Community tile
          rows) sat on flat theme.background with no atmosphere. Fixed here
          (siblings before ScrollView, not scrolling with content) so the
          glow reads behind whichever cards are on screen at any scroll
          position, same as japa's launcher screen. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 90, right: -86, width: 220, height: 220, borderRadius: 110, backgroundColor: theme.soft, opacity: 0.72 }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 420, left: -96, width: 240, height: 240, borderRadius: 120, backgroundColor: isDark ? COLORS.navGlowIvoryDark : COLORS.navGlowGoldLight, opacity: 0.66 }} />
      <ScrollView
        ref={scrollRef}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: insets.bottom + NAV_BAR_CLEARANCE }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.brand} />}
        showsVerticalScrollIndicator={false}
        onScroll={navScrollHandler}
        scrollEventThrottle={16}
      >
        <View
          style={{
            height: heroHeight,
            width: '100%',
            paddingHorizontal: 20,
            paddingTop: 18,
            paddingBottom: 34,
            backgroundColor: theme.hero,
            overflow: 'hidden',
            justifyContent: 'flex-start',
          }}
        >
          {heroImageSource ? (
            <Image
              source={heroImageSource}
              accessibilityIgnoresInvertColors
              style={[StyleSheet.absoluteFill, { zIndex: 0 }]}
              contentFit="cover"
              contentPosition={heroObjectPosition}
              transition={reducedMotion ? 0 : 180}
            />
          ) : null}

          {/* Two-layer gradient, ported from PWA's .divine-hero-overlay +
              .divine-hero-readability (src/app/globals.css) — replaces the
              old flat image-opacity + solid-color wash, which crushed the
              whole image to one uniform dullness instead of only darkening
              where text needs to sit. Layer 1 (top scrim) keeps the bell/
              avatar/greeting legible without touching the rest of the
              image. Layer 2 (bottom readability) fades to the exact same
              solid `theme.background` the shloka panel below now uses, so
              image → gradient → panel is one continuous blend with no
              visible seam — the fix for the "separated white line". */}
          <LinearGradient
            pointerEvents="none"
            colors={[
              isDark ? COLORS.heroScrimTopDark : COLORS.heroScrimTopLight,
              isDark ? COLORS.heroScrimMidDark : COLORS.heroScrimMidLight,
              'transparent',
            ]}
            locations={[0, 0.4, 0.8]}
            style={[StyleSheet.absoluteFill, { zIndex: 1 }, heroDetailsBelow ? { bottom: undefined, height: 100 } : null]}
          />
          <LinearGradient
            pointerEvents="none"
            colors={[
              'transparent',
              isDark ? COLORS.heroReadabilitySoftDark : COLORS.heroReadabilitySoftLight,
              isDark ? COLORS.heroReadabilityDark : COLORS.heroReadabilityLight,
              theme.background,
            ]}
            locations={[0, 0.35, 0.75, 1]}
            style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: heroReadabilityHeight, zIndex: 1 }}
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={unreadNotifications > 0 ? `Notifications, ${unreadNotifications} unread` : 'Notifications'}
            onPress={() => {
              void Haptics.selectionAsync().catch(() => {});
              navigate('/notifications');
            }}
            style={{
              position: 'absolute',
              zIndex: 3,
              top: 18,
              left: 20,
              width: 48,
              height: 48,
              borderRadius: 24,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.heroOverlay,
              borderWidth: 1,
              borderColor: theme.borderSoft,
            }}
          >
            <Feather name="bell" size={18} color={theme.text} />
            {unreadNotifications > 0 ? (
              <View
                style={{
                  position: 'absolute',
                  top: 8,
                  right: 8,
                  width: 9,
                  height: 9,
                  borderRadius: 5,
                  backgroundColor: theme.brand,
                  borderWidth: 1.5,
                  borderColor: theme.heroOverlay,
                }}
              />
            ) : null}
          </Pressable>

          <View
            pointerEvents="box-none"
            style={{
              position: 'absolute',
              zIndex: 3,
              top: 20,
              left: 76,
              right: 76,
              alignItems: 'center',
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Check in with your mood"
              onPress={() => {
                void Haptics.selectionAsync().catch(() => {});
                if (isGuest) {
                  setAuthGateVisible(true);
                  return;
                }
                navigate('/mood');
              }}
              hitSlop={8}
              style={({ pressed }) => getHomeMoodPillStyle(pressed, isDark)}
            >
              {moodStatusForCurrentUser?.hasLoggedMoodToday && moodStatusForCurrentUser.lastMood ? (
                <>
                  <MoodGlyph
                    mood={moodStatusForCurrentUser.lastMood}
                    color={COLORS.homePwaPillText}
                    size={14}
                  />
                  <Text
                    numberOfLines={1}
                    style={HOME_MOOD_PILL_TEXT_STYLE}
                  >
                    Feeling {findMoodConfig(isDark, moodStatusForCurrentUser.lastMood)?.label || 'Good'}
                  </Text>
                </>
              ) : (
                <>
                  <Text style={{ fontSize: 11, lineHeight: 13 }}>✨</Text>
                  <Text
                    numberOfLines={1}
                    style={HOME_MOOD_PILL_TEXT_STYLE}
                  >
                    How are you feeling?
                  </Text>
                </>
              )}
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            onPress={() => {
              void Haptics.selectionAsync().catch(() => {});
              navigate('/(tabs)/profile');
            }}
            style={{
              position: 'absolute',
              zIndex: 4,
              top: 18,
              right: 20,
              width: 48,
              height: 48,
              borderRadius: 24,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.heroOverlay,
              borderWidth: 1.5,
              // Tradition-accent identity ring around the avatar -- the
              // one "hero identity badge" touch, kept narrow (border only,
              // not the avatar image itself) so it reads as a subtle
              // per-tradition signature rather than a re-theme.
              borderColor: theme.traditionAccent,
              overflow: 'hidden',
            }}
          >
            {isGuest ? (
              <View
                style={{
                  width: '100%',
                  height: '100%',
                  backgroundColor: COLORS.brandGold,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Feather name="user" size={20} color={COLORS.ink} />
              </View>
            ) : avatarImageUrl ? (
              <Image source={{ uri: avatarImageUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
            ) : relicImageUrl ? (
              <Image source={{ uri: relicImageUrl }} style={{ width: 34, height: 34 }} contentFit="contain" />
            ) : (
              <Text style={{ fontFamily: FONTS.serif, fontSize: 20, lineHeight: 24, fontWeight: '700', color: theme.text }}>
                {state.profile.firstName.charAt(0)}
              </Text>
            )}
          </Pressable>

          {!heroDetailsBelow ? heroDetails : null}

          {/* Matches PWA's "Choose Sanctuary Backdrop" entry point — same
              bottom-right corner of the hero image with contextual discovery cue. */}
          {showHeroArtworkCue ? (
            <View
              style={{
                position: 'absolute',
                zIndex: 4,
                bottom: 68,
                right: 16,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                backgroundColor: theme.card,
                borderColor: theme.premiumBorder,
                borderWidth: 1,
                borderRadius: 14,
                paddingHorizontal: 10,
                paddingVertical: 6,
                shadowColor: isDark ? COLORS.black : FEATURE_COLORS.home.shadowColorLight,
                shadowOpacity: isDark ? 0.3 : 0.1,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 4 },
                elevation: 4,
              }}
            >
              <Pressable
                onPress={() => {
                  void markHeroArtworkPickerOpened(appIdentity).then(setDiscoveryState);
                  setHeroPickerVisible(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Customize sanctuary artwork"
                accessibilityHint="Opens the backdrop picker"
                style={{ minHeight: MIN_TOUCH_TARGET, paddingHorizontal: 2, flexDirection: 'row', alignItems: 'center', gap: 5 }}
              >
                <Feather name="image" size={12} color={theme.brand} />
                <Text style={{ ...TYPE.caption, color: theme.text, fontFamily: FONTS.sansSemiBold }}>
                  Change artwork
                </Text>
              </Pressable>
              <Pressable
                onPress={() => void dismissHeroArtworkCue(appIdentity).then(setDiscoveryState)}
                accessibilityLabel="Dismiss artwork hint"
                accessibilityRole="button"
                style={{ width: MIN_TOUCH_TARGET, height: MIN_TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' }}
              >
                <Feather name="x" size={13} color={theme.dim} />
              </Pressable>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change sanctuary backdrop"
            accessibilityHint="Opens the backdrop picker to choose deity artwork and banner height"
            onPress={() => {
              void Haptics.selectionAsync().catch(() => {});
              void markHeroArtworkPickerOpened(appIdentity).then(setDiscoveryState);
              setHeroPickerVisible(true);
            }}
            hitSlop={8}
            style={{
              position: 'absolute',
              zIndex: 3,
              bottom: 16,
              right: 20,
              minWidth: MIN_TOUCH_TARGET,
              minHeight: MIN_TOUCH_TARGET,
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.heroOverlay,
              borderWidth: showHeroArtworkCue ? 2 : 1,
              borderColor: showHeroArtworkCue ? theme.brand : theme.borderSoft,
            }}
          >
            <Feather name="image" size={18} color={theme.text} />
          </Pressable>
        </View>

        {heroDetailsBelow ? heroDetails : null}

        <View style={{ marginTop: -18, marginBottom: 8, paddingHorizontal: 16 }}>
          <PressableSurface
            haptic="selection"
            accessibilityLabel={`${state.sacredText.label}: ${state.sacredText.original}. ${state.sacredText.meaning}. Tap to open, mark as read, and earn seva points`}
            onPress={() => navigate('/shloka')}
            style={{
              paddingHorizontal: 18,
              paddingTop: 14,
              paddingBottom: 18,
              alignItems: 'center',
              backgroundColor: isDark ? COLORS.homeShlokaGlassDark : COLORS.homeShlokaGlassLight,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              borderBottomLeftRadius: 10,
              borderBottomRightRadius: 10,
              borderWidth: 1,
              borderColor: isDark ? COLORS.homeShlokaGlassBorderDark : COLORS.homeShlokaGlassBorderLight,
            }}
          >
            <Text style={{ ...TYPE.chip, letterSpacing: 2.1, textTransform: 'uppercase', color: theme.brand, textAlign: 'center', alignSelf: 'center' }}>
              {state.sacredText.label}
            </Text>
            <Text
              style={{
                marginTop: 8,
                ...TYPE.shloka,
                fontSize: 17,
                lineHeight: 27,
                color: theme.text,
                textAlign: 'center',
              }}
              numberOfLines={2}
            >
              “{sacredTextLine}”
            </Text>
            <Text style={{ marginTop: 6, ...TYPE.homeHeroMeaning, color: theme.dim, opacity: 0.72, textAlign: 'center' }} numberOfLines={1}>
              {state.sacredText.meaning}
            </Text>
          </PressableSurface>
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 0, gap: 12 }}>
          <MorningBlessingPrompt ownerUserId={blessingOwnerUserId} calendarStatus={state.panchang.calendarStatus}
            calendarDate={state.date.iso} timezone={state.date.timezone} latitude={state.date.latitude} longitude={state.date.longitude} calendarProfile={state.panchang.calendarProfile} sampradaya={state.panchang.sampradaya}
            tradition={state.profile.tradition} language={state.profile.appLanguage} tithiName={state.panchang.tithiLabel} cityName={state.profile.city} sacredText={state.sacredText} />
          {panchang.brahmaMuhurta && panchang.sunrise ? (
            <BrahmaMuhurtaPrompt
              brahmaMuhurta={panchang.brahmaMuhurta}
              sunrise={panchang.sunrise}
              japaAlreadyDoneToday={state.practices.find((row) => row.id === 'japa')?.done ?? false}
            />
          ) : null}

          {state.firstWeek ? (
            <FirstWeekGuide tradition={state.profile.tradition} userName={state.profile.firstName} />
          ) : null}

          <SacredDaysCarousel
            observances={sacredDayObservances}
            series={state.panchang.series ?? []}
            calendarStatus={state.panchang.calendarStatus ?? 'ready'}
            theme={theme}
            isDark={isDark}
            lang={state.profile.appLanguage}
            spiritualDate={state.date.iso} tradition={state.profile.tradition}
            onRetryUnavailable={retryPanchang}
            onSignInPress={() => setSacredDaysAuthGateVisible(true)}
          />

          {appIdentity.kind === 'authenticated' && state.panchang.calendarStatus === 'ready' ? (() => {
            const eligibleEntries = sacredDayObservances.filter((item) => item.routeKind === 'festival' || item.routeKind === 'vrat');
            const entry = eligibleEntries.find((item) => resolveObservanceReminderPreference(item.routeKind, {
              vrat: state.profile.wantsVratReminders ?? null,
              festival: state.profile.wantsFestivalReminders ?? null,
            }) === false) ?? eligibleEntries[0];
            if (!entry) return null;
            const reminderEnabled = resolveObservanceReminderPreference(entry.routeKind, {
              vrat: state.profile.wantsVratReminders ?? null,
              festival: state.profile.wantsFestivalReminders ?? null,
            });
            return (
              <ContextualReminderPrompt
                userId={appIdentity.userId}
                feature="observance"
                reminderEnabled={reminderEnabled}
                title={`Remember ${entry.name}`}
                body="Choose the sacred-day reminders you want, with timing that follows your local day."
                settingsTitle="Manage sacred-day reminders"
              />
            );
          })() : null}

          <FestivalStoryStack cards={state.panchang.storyCards} theme={theme} isDark={isDark} />

          {/* Smart daily Sadhana CTA — mirrors PWA's HeroSection.tsx card
              exactly (same 26px radius, cream/gold gradient, 54px icon well,
              gold-gradient pill button with sparkle + chevron). PWA renders
              this identically in light and dark mode — no isDark branch on
              the source — so this card intentionally doesn't theme-switch
              either; it's a fixed "premium accent" treatment, not a themed
              surface. */}
          <PressableSurface
            haptic="selection"
            accessibilityLabel={`${sadhanaTitle}. ${sadhanaSubtitle}. ${sadhanaButtonLabel}`}
            onPress={() => {
              if (sadhanaComplete) {
                navigate('/my-progress');
                return;
              }
              navigate(actionRoute);
            }}
            style={{
              borderRadius: 22,
              paddingHorizontal: 14,
              paddingVertical: 11,
              borderWidth: 1,
              borderColor: isDark ? OVERLAYS.gold[0.22] : FEATURE_COLORS.home.pressableSurfaceBorderLight,
              boxShadow: isDark
                ? FEATURE_COLORS.home.pressableSurfaceShadowDark
                : FEATURE_COLORS.home.pressableSurfaceShadowLight,
              gap: 9,
              overflow: 'hidden',
            }}
          >
            <LinearGradient
              colors={sadhanaCtaGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 14,
                  backgroundColor: sadhanaCtaIconBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <SacredIcon
                  name={nextPracticeRow?.id ?? 'japa'}
                  fallbackGlyph={sadhanaComplete ? 'star' : nextPracticeIcon}
                  size={20}
                  color={FEATURE_COLORS.home.sacredIconText}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ ...TYPE.cardHeading, color: sadhanaCtaText }} numberOfLines={1}>
                  {sadhanaTitle}
                </Text>
                <Text style={{ marginTop: 2, ...TYPE.caption, color: sadhanaCtaSubtext }} numberOfLines={2}>
                  {sadhanaSubtitle}
                </Text>
                {state.nextPractice.nudge ? (
                  <Text style={{ marginTop: 2, fontStyle: 'italic', fontSize: 11, lineHeight: 14, color: sadhanaCtaMeta }} numberOfLines={1}>
                    ✨ {state.nextPractice.nudge}
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ ...TYPE.chip, letterSpacing: 1.1, textTransform: 'uppercase', color: sadhanaCtaMeta }} numberOfLines={1}>
                {sectionsPending ? 'Updating today’s practices…' : `${completedCount} of ${state.practices.length} practices`}
              </Text>
              <View
                style={{
                  minHeight: 33,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  flexShrink: 0,
                  borderRadius: 999,
                  paddingLeft: 13,
                  paddingRight: 10,
                  paddingVertical: 7,
                  backgroundColor: FEATURE_COLORS.home.sadhanaCtaButtonSurface,
                  boxShadow: FEATURE_COLORS.home.sadhanaCtaButtonShadow,
                }}
              >
                <Ionicons name="sparkles" size={12.5} color={FEATURE_COLORS.home.sadhanaCtaButtonText} />
                <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 12.5, lineHeight: 16, color: FEATURE_COLORS.home.sadhanaCtaButtonText }}>
                  {sadhanaButtonLabel}
                </Text>
                <Feather name="chevron-right" size={12.5} color={FEATURE_COLORS.home.sadhanaCtaButtonText} style={{ opacity: 0.72, marginLeft: -2 }} />
              </View>
            </View>
          </PressableSurface>

          <View
            style={{
              borderRadius: 22,
              backgroundColor: theme.card,
              borderWidth: 1,
              borderColor: theme.premiumBorder,
              boxShadow: isDark ? SHADOWS.sm.dark : SHADOWS.sm.light,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: practicesOpen }}
              accessibilityLabel={practicesOpen ? 'Hide all practices' : 'View all practices'}
              onPress={() => setPracticesOpen((value) => !value)}
              style={{
                minHeight: 44,
                paddingHorizontal: 16,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <Text style={{ fontFamily: FONTS.sans, fontSize: 13, lineHeight: 17, flex: 1, color: theme.dim }} numberOfLines={1}>
                {practicesOpen ? 'Hide all practices' : 'View all practices'}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 12, lineHeight: 16, color: theme.dim }}>
                  {sectionsPending ? '…' : `${completedCount} / ${state.practices.length}`}
                </Text>
                <Feather name={practicesOpen ? 'chevron-up' : 'chevron-down'} size={15} color={theme.dim} />
              </View>
            </Pressable>
          </View>

          {practicesOpen ? (
            // Match PWA NextPracticeCard: compact 44dp rows with the status
            // text and ring locked to the right edge, not below the label.
            <View style={{ gap: 6, paddingTop: 8 }}>
              {state.practices.map((row) => (
                <PressableSurface
                  key={row.id}
                  accessibilityLabel={`${row.label}, ${row.done ? 'done' : 'start'}`}
                  onPress={() => navigate(resolveNativeRoute(row.href))}
                  style={{
                    minHeight: 44,
                    borderRadius: 14,
                    paddingVertical: 8,
                    paddingHorizontal: 12,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    backgroundColor: theme.card,
                    borderWidth: 1,
                    borderColor: theme.premiumBorder,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                    <Text style={{ width: 22, fontSize: 18, lineHeight: 22, textAlign: 'center' }}>{PRACTICE_EMOJI[row.id]}</Text>
                    <Text
                      style={{ fontFamily: FONTS.sansSemiBold, fontSize: 13, lineHeight: 17, color: theme.text, flex: 1 }}
                      numberOfLines={1}
                    >
                      {row.label}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <Text
                      style={{
                        fontFamily: FONTS.sansSemiBold,
                        fontSize: 12,
                        lineHeight: 16,
                        color: row.done ? PRACTICE_COLOR[row.id] : theme.dim,
                      }}
                      numberOfLines={1}
                    >
                      {row.done ? 'Done' : row.progress > 0 ? `${Math.round(row.progress * 100)}%` : 'Start'}
                    </Text>
                    <PracticeStatusBadge done={row.done} color={PRACTICE_COLOR[row.id]} />
                  </View>
                </PressableSurface>
              ))}
            </View>
          ) : null}

          {/* Self-contained: fetches its own active Sankalpa + today's
              check-in status via /api/sankalpa* (not home-summary's static
              `state.sankalpa` snapshot), and refetches on every screen focus
              so a check-in made on the full /sankalpa screen shows up here
              without an app restart. See components/home/SankalpaCard.tsx. */}
          <SankalpaCard
            identity={currentIdentity}
            isGuest={isGuest}
            timezone={state.date?.timezone}
            initialSankalpa={
              state.sankalpa === undefined
                ? undefined
                : state.sankalpa === null
                ? null
                : {
                    id: state.sankalpa.id,
                    user_id: currentIdentity.kind === 'authenticated' ? currentIdentity.userId : '',
                    sankalpa_text: state.sankalpa.text,
                    target_count: state.sankalpa.targetDays ?? 40,
                    completed_count: 0,
                    current_streak: 0,
                    best_streak: 0,
                    start_date: state.sankalpa.startDate ?? '',
                    end_date: null,
                    status: 'active',
                    created_at: '',
                    updated_at: '',
                  }
            }
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${dharmVeerCardCopy.name}, ${dharmVeerDone ? 'seva given today' : (dharmVeerCardCopy.tagline || state.dharmVeer.tagline)}`}
            onPress={() => navigate(resolveNativeRoute(state.dharmVeer.href))}
            style={{
              minHeight: 70,
              borderRadius: 22,
              paddingHorizontal: 16,
              paddingVertical: 11,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: dharmVeerDone ? theme.soft : theme.card,
              borderWidth: 1,
              borderColor: theme.premiumBorder,
              boxShadow: isDark ? SHADOWS.sm.dark : SHADOWS.sm.light,
              opacity: dharmVeerDone ? 0.72 : 1,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1, minWidth: 0 }}>
              <IconTile name="dharmveer" fallbackGlyph={dharmVeerIcon} size="md" color={dharmVeerColor} accent={dharmVeerColor} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ ...TYPE.chip, letterSpacing: 1.25, textTransform: 'uppercase', color: theme.brand, lineHeight: 16 }}>
                  {language === 'hi' ? 'धर्म वीर' : language === 'pa' ? 'ਧਰਮ ਵੀਰ' : 'Dharm Veer'}
                </Text>
                <Text style={{ marginTop: 3, ...TYPE.cardHeading, color: theme.text, lineHeight: 24 }} numberOfLines={1}>
                  {dharmVeerCardCopy.name}
                </Text>
                <Text style={{ marginTop: 2, ...TYPE.caption, color: theme.dim, lineHeight: 17 }} numberOfLines={1}>
                  {dharmVeerDone
                    ? (language === 'hi' ? 'आज सेवा पूर्ण' : language === 'pa' ? 'ਅੱਜ ਦੀ ਸੇਵਾ ਪੂਰੀ' : 'Seva given today')
                    : (dharmVeerCardCopy.tagline || state.dharmVeer.tagline)}
                </Text>
              </View>
            </View>
            {dharmVeerDone ? (
              <Feather name="check-circle" size={20} color={dharmVeerColor} />
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                <View
                  style={{
                    borderRadius: 999,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    backgroundColor: theme.soft,
                    borderWidth: 1,
                    borderColor: theme.borderSoft,
                  }}
                >
                  <Text style={{ ...TYPE.micro, fontFamily: FONTS.sansSemiBold, color: theme.brand }}>+5 seva</Text>
                </View>
                <Feather name="chevron-right" size={18} color={theme.brand} />
              </View>
            )}
          </Pressable>

          <QuizSparkCard
            tradition={state.profile?.tradition}
            quizDone={state.practices?.find((p) => p.id === 'quiz')?.done}
            quizStreak={0}
            timezone={state.date?.timezone}
          />

          <FestivalQuizBanner />

          {state.profile.tradition === 'hindu' ? <PressableSurface
            accessibilityLabel={`${dyutaHomeCopy.playTitle}. ${dyutaHomeCopy.featuredDescription}`}
            haptic="selection"
            onPress={() => navigate('/play' as Href)}
            style={{
              minHeight: MIN_TOUCH_TARGET,
              padding: SPACING.md,
              borderRadius: RADII.lg,
              borderWidth: 1,
              borderColor: theme.premiumBorder,
              backgroundColor: theme.card,
              flexDirection: 'row',
              alignItems: 'center',
              gap: SPACING.md,
            }}
          >
            <View style={{ width: 44, height: 44, borderRadius: RADII.md, backgroundColor: theme.soft, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="play-circle" size={23} color={theme.brand} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ ...TYPE.label, color: theme.text }}>{dyutaHomeCopy.playTitle}</Text>
              <Text style={{ ...TYPE.caption, color: theme.dim }} numberOfLines={2}>
                {dyutaHomeCopy.featuredGame} · {dyutaHomeCopy.featuredDescription}
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={theme.brand} />
          </PressableSurface> : null}

          {/* Jyotish & Panchang — compact quick-access tiles. Keep this as
              contextual Home access rather than adding a sixth bottom tab. */}
          <View style={{ marginTop: 12 }}>
            <Text style={{ ...TYPE.section, color: theme.brand, marginBottom: 12 }}>
              Jyotish & Panchang
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {([
                {
                  label: 'Panchang',
                  href: '/panchang',
                  sacredId: 'panchang' as SacredIconName,
                  fallbackGlyph: 'calendar' as const,
                  accent: COLORS.tileGold,
                },
                {
                  label: 'Rashiphal',
                  href: '/rashiphala',
                  sacredId: 'rashiphala' as SacredIconName,
                  fallbackGlyph: 'moon' as const,
                  accent: COLORS.tilePurple,
                },
                {
                  label: 'Kundali',
                  href: '/kundali',
                  sacredId: 'kundali' as SacredIconName,
                  fallbackGlyph: 'aperture' as const,
                  accent: COLORS.tileBlue,
                },
              ] satisfies HomeMenuTileItem[]).map((item) => (
                <HomeMenuTile
                  key={item.label}
                  item={item}
                  theme={theme}
                  onPress={() => navigate(item.href as Href)}
                />
              ))}
            </View>
          </View>

          {/* Quick Actions Row */}
          <View style={{ marginTop: 12 }}>
            <Text style={{ ...TYPE.section, color: theme.brand, marginBottom: 12 }}>Sadhana</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {([
                { label: 'Nitya',    href: '/nitya-karma', sacredId: 'nitya' as SacredIconName,    fallbackGlyph: 'sunrise' as const,     accent: COLORS.tileGold },
                { label: 'Quiz',     href: '/quiz',        sacredId: 'quiz' as SacredIconName,     fallbackGlyph: 'help-circle' as const, accent: COLORS.tilePurple },
                { label: 'AI Guide', href: '/ai-chat',     sacredId: 'ai-guide' as SacredIconName, fallbackGlyph: 'message-circle' as const, accent: COLORS.tileViolet },
                { label: 'Progress', href: '/my-progress', sacredId: 'progress' as SacredIconName, fallbackGlyph: 'trending-up' as const, accent: COLORS.tileGreen },
              ] satisfies HomeMenuTileItem[]).map((item) => (
                <HomeMenuTile
                  key={item.label}
                  item={item}
                  theme={theme}
                  onPress={() => {
                    if (item.href === '/ai-chat' && isGuest) {
                      setAiAuthGateVisible(true);
                      return;
                    }
                    navigate(item.href as Href);
                  }}
                />
              ))}
            </View>
          </View>

          {/* Community Row */}
          <View style={{ marginTop: 12, marginBottom: 12 }}>
            <Text style={{ ...TYPE.section, color: theme.brand, marginBottom: 12 }}>Community</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {([
                { label: 'Live Darshan', href: '/live-darshan',    sacredId: 'live-darshan' as SacredIconName, fallbackGlyph: 'radio' as const, accent: COLORS.tileBlue },
                // Bhakti left the bottom bar when KUL took its centre slot; this
                // tile is now its entry point. It takes the Mandali tile's place
                // because Mandali is still a bottom-nav tab, and a fifth 70pt
                // tile does not fit a 375pt-wide row.
                { label: 'Bhakti',       href: '/(tabs)/bhakti',   sacredId: 'bhakti' as SacredIconName,       fallbackGlyph: 'star' as const,  accent: COLORS.tileGold },
                // Tirtha (app/(tabs)/tirtha.tsx) is a real, complete screen —
                // nearby-temple map, save/check-in, passport — that was a
                // hidden tab (href: null in _layout.tsx) with no entry point
                // anywhere in the app. This card is the fix; the tab stays hidden.
                { label: 'Tirtha',      href: '/(tabs)/tirtha',    sacredId: 'tirtha' as SacredIconName,        fallbackGlyph: 'map-pin' as const, accent: COLORS.tileCoral },
                { label: 'Seva',        href: '/seva',             sacredId: 'seva' as SacredIconName,          fallbackGlyph: 'heart' as const,   accent: COLORS.tileGreen },
              ] satisfies HomeMenuTileItem[]).map((item) => (
                <HomeMenuTile
                  key={item.label}
                  item={item}
                  theme={theme}
                  onPress={() => navigate(item.href as Href)}
                />
              ))}
            </View>
          </View>

          <PressableSurface
            accessibilityLabel="Open Kutumb family sanctuary"
            onPress={() => navigate('/kul' as Href)}
            haptic="selection"
            style={{
              minHeight: 82,
              marginTop: 4,
              marginBottom: 8,
              paddingHorizontal: 16,
              paddingVertical: 13,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: theme.premiumBorder,
              backgroundColor: theme.card,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: theme.soft, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="home" size={22} color={theme.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...TYPE.cardHeading, color: theme.text }}>Kutumb (कुटुम्ब)</Text>
              <Text style={{ ...TYPE.caption, color: theme.dim }}>Family sanctuary, sacred lineage, and practice</Text>
            </View>
            <Feather name="chevron-right" size={20} color={theme.dim} />
          </PressableSurface>

          {/* Closing footer — same line profile.tsx already uses, so the
              scroll ends on a deliberate stop instead of trailing into
              empty space above the nav-bar clearance padding. */}
          <View style={{ marginTop: 20, alignItems: 'center' }}>
            <Text style={{ ...TYPE.caption, color: theme.dim }}>Shoonaya · Find your infinity</Text>
          </View>
        </View>
      </ScrollView>

      {showHomeHeroGuide ? (
        // Fixed overlay, not part of the scrollable content -- the tour is
        // meant to be visible the instant Home loads, and a card embedded
        // in the scroll flow can land exactly where the floating tab bar
        // covers it depending on how tall the hero renders. Same
        // NAV_BAR_CLEARANCE already used for the ScrollView's own bottom
        // padding, so it never fights the tab bar for space.
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + NAV_BAR_CLEARANCE + 12 }}>
          <HomeHeroGuide
            lang={state.profile.appLanguage}
            step={discoveryState.guidedTourStep}
            onNext={advanceHomeHeroGuide}
            onSkip={skipHomeHeroGuide}
          />
        </View>
      ) : null}

      <AuthGate
        visible={authGateVisible}
        onClose={() => setAuthGateVisible(false)}
        title="Check in with your mood"
        message="Sign in to save your sadhana and track your mood patterns."
      />
      <AuthGate
        visible={aiAuthGateVisible}
        onClose={() => setAiAuthGateVisible(false)}
        title="Talk to your AI Guide"
        message="Sign in to chat with Dharma Mitra and get personalized guidance."
      />
      <AuthGate
        visible={sacredDaysAuthGateVisible}
        onClose={() => setSacredDaysAuthGateVisible(false)}
        title="See your Sacred Days"
        message="Sign in to personalize your sacred days, festivals and vrats."
      />
      <MoodPulseSheet
        key={`mood-pulse-${moodPulseUserId ?? 'guest'}`}
        visible={moodPulseVisible && isMoodStatusOwnedBy(moodStatusOwnerId, moodPulseUserId)}
        firstName={state.profile.firstName}
        userId={moodPulseUserId ?? ''}
        spiritualDate={moodStatusForCurrentUser?.spiritualDate ?? getMoodSpiritualDate()}
        onClose={() => setMoodPulseVisible(false)}
        onLogged={(mood) => {
          const spiritualDate = getMoodSpiritualDate();
          if (moodPulseUserId) setMoodStatusOwnerId(moodPulseUserId);
          setMoodStatus({ hasLoggedMoodToday: true, lastMood: mood, hasDismissedToday: false, spiritualDate });
          setMoodStatusVerified(true);
        }}
        onDismissed={() => {
          const spiritualDate = getMoodSpiritualDate();
          if (moodPulseUserId) setMoodStatusOwnerId(moodPulseUserId);
          setMoodStatus((current) => ({
            hasLoggedMoodToday: current?.hasLoggedMoodToday ?? false,
            lastMood: current?.lastMood ?? null,
            hasDismissedToday: true,
            spiritualDate,
          }));
          setMoodStatusVerified(true);
        }}
      />
      <FloatingDharmaScroll
        heroHeight={heroHeight}
        onOpenChat={(origin) => {
          setChatOrigin(origin);
          setChatSheetVisible(true);
        }}
      />
      <DharmaMitraChatSheet
        key={`dharma-chat-${appIdentity.kind === 'authenticated' ? appIdentity.userId : appIdentity.kind}`}
        visible={chatSheetVisible}
        origin={chatOrigin}
        onClose={handleCloseChatSheet}
        tradition={state.profile.tradition}
      />
      <HeroBackdropPicker
        visible={heroPickerVisible}
        onClose={() => setHeroPickerVisible(false)}
        tradition={state.profile.tradition}
        onPickChange={setHeroOverride}
        currentContentPosition={heroContentPosition}
        onContentPositionChange={setHeroContentPositionState}
        currentSize={heroSize}
        onSizeChange={setHeroSizeState}
      />
      <GreetingPicker
        visible={greetingPickerVisible}
        onClose={() => setGreetingPickerVisible(false)}
        tradition={state.profile.tradition}
        onPickChange={setGreetingOverride}
      />
    </SafeAreaView>
  );
}

export default function HomeScreen() {
  return (
    <ErrorBoundary>
      <HomeContent />
    </ErrorBoundary>
  );
}
