import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';

import { BackButton } from '@/components/ui/BackButton';
import { AddWidgetCard } from '@/components/widgets/AddWidgetCard';
import { Card } from '@/components/ui/Card';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { Screen } from '@/components/ui/Screen';
import { apiFetch } from '@/lib/api';
import { FEATURE_COLORS, COLORS, FONTS, TYPE, RADII, themeColor } from '@/lib/constants';
import { withDateReading } from '@/lib/calendarWords';
import { VRAT_DATABASE, lookupVratData, resolveVratSlug, type VratData } from '@/lib/vrat-data';
import type { ClientObservanceResult } from '@/lib/calendar-contract';
import { supabase } from '@/lib/supabase';
import {
  claimPromptForSession,
  getPromptDismissedAt,
  isPromptEligible,
  recordPromptDismissal,
} from '@/lib/progressiveProfiling';
import { trackProgressivePromptEvent } from '@/lib/progressiveProfilingAnalytics';
import { isConfirmedVratOccurrence } from '@/lib/vrat-observation';
import { captureAppIdentity, useAppIdentity } from '@/lib/appIdentity';
import { readVratGeoCache, writeVratGeoCache, type VratCacheIdentity, type VratGeoState } from '@/lib/vratCache';
import {
  parseServerTimingHeader,
  recordRefreshFailure,
  recordRouteOpen,
  recordServerTiming,
} from '@/lib/telemetry';
import { useLanguage } from '@/lib/i18n/LanguageContext';

type Tradition = 'all' | 'hindu' | 'sikh' | 'buddhist' | 'jain';

const TRADITION_FILTERS: Tradition[] = ['all', 'hindu', 'sikh', 'buddhist', 'jain'];

const VRAT_LIST_COPY = {
  en: {
    title: 'Vrat & Fasting',
    traditions: {
      all: 'All',
      hindu: 'Hindu',
      sikh: 'Sikh',
      buddhist: 'Buddhist',
      jain: 'Jain',
    },
    alignFastingDates: 'Align Fasting Dates',
    calendarPromptDesc: 'Set your sampradaya or regional calendar profile for exact observance and parana calculation.',
    setCalendarProfile: 'Set Calendar Profile',
    notNow: 'Not now',
    todaysObservance: "Today's Observance",
    canonicalToday: 'Canonical Today',
    noActiveVratToday: 'No Active Vrat Today',
    noActiveVratDesc: 'Today follows the standard nitya rhythm. View upcoming fasting days below.',
    upcoming60Days: 'Upcoming in Next 60 Days',
    upcomingError: 'Could not load upcoming observances.',
    noUpcomingVrats: 'No upcoming vrats found in the selected tradition.',
    vratLibrary: 'Vrat Library & Guidelines',
  },
  hi: {
    title: 'व्रत एवं उपवास',
    traditions: {
      all: 'सभी',
      hindu: 'सनातन',
      sikh: 'सिख',
      buddhist: 'बौद्ध',
      jain: 'जैन',
    },
    alignFastingDates: 'सटीक व्रत तिथियां चुनें',
    calendarPromptDesc: 'सटीक व्रत तिथि व पारण समय के लिए अपना संप्रदाय या क्षेत्रीय कैलेंडर चुनें।',
    setCalendarProfile: 'कैलेंडर प्रोफाइल चुनें',
    notNow: 'बाद में',
    todaysObservance: 'आज का पावन व्रत',
    canonicalToday: 'आज मान्य',
    noActiveVratToday: 'आज कोई मुख्य व्रत नहीं',
    noActiveVratDesc: 'आज नित्य नियम अनुसार दिनचर्या रखें। आगामी व्रत तिथियां नीचे देखें।',
    upcoming60Days: 'अगले 60 दिनों में आगामी व्रत',
    upcomingError: 'आगामी व्रत लोड नहीं किए जा सके।',
    noUpcomingVrats: 'चयनित परंपरा में कोई आगामी व्रत नहीं मिला।',
    vratLibrary: 'व्रत संग्रह व विधि-विधान',
  },
  pa: {
    title: 'ਵਰਤ ਅਤੇ ਉਪਵਾਸ',
    traditions: {
      all: 'ਸਾਰੇ',
      hindu: 'ਸਨਾਤਨ',
      sikh: 'ਸਿੱਖ',
      buddhist: 'ਬੋਧੀ',
      jain: 'ਜੈਨ',
    },
    alignFastingDates: 'ਸਹੀ ਵਰਤ ਮਿਤੀਆਂ ਚੁਣੋ',
    calendarPromptDesc: 'ਸਹੀ ਵਰਤ ਮਿਤੀ ਅਤੇ ਪਾਰਣਾ ਸਮੇਂ ਲਈ ਆਪਣਾ ਕੈਲੰਡਰ ਪ੍ਰੋਫਾਈਲ ਚੁਣੋ।',
    setCalendarProfile: 'ਕੈਲੰਡਰ ਪ੍ਰੋਫਾਈਲ ਚੁਣੋ',
    notNow: 'ਬਾਅਦ ਵਿੱਚ',
    todaysObservance: 'ਅੱਜ ਦਾ ਪਾਵਨ ਵਰਤ',
    canonicalToday: 'ਅੱਜ ਮਾਨਤਾ ਪ੍ਰਾਪਤ',
    noActiveVratToday: 'ਅੱਜ ਕੋਈ ਮੁੱਖ ਵਰਤ ਨਹੀਂ',
    noActiveVratDesc: 'ਅੱਜ ਨਿੱਤ ਨੇਮ ਅਨੁਸਾਰ ਦਿਨਚਰਿਆ ਰੱਖੋ। ਆਉਣ ਵਾਲੇ ਵਰਤ ਹੇਠਾਂ ਵੇਖੋ।',
    upcoming60Days: 'ਅਗਲੇ 60 ਦਿਨਾਂ ਵਿੱਚ ਆਉਣ ਵਾਲੇ ਵਰਤ',
    upcomingError: 'ਆਉਣ ਵਾਲੇ ਵਰਤ ਲੋਡ ਨਹੀਂ ਕੀਤੇ ਜਾ ਸਕੇ।',
    noUpcomingVrats: 'ਚੁਣੀ ਗਈ ਪਰੰਪਰਾ ਵਿੱਚ ਕੋਈ ਆਉਣ ਵਾਲਾ ਵਰਤ ਨਹੀਂ ਮਿਲਿਆ।',
    vratLibrary: 'ਵਰਤ ਸੰਗ੍ਰਹਿ ਅਤੇ ਨਿਯਮ',
  },
} as const;

const DEFAULT_GEO: VratGeoState = {
  lat: 23.1765,
  lon: 75.7885,
  timezone: 'Asia/Kolkata',
  tradition: 'hindu',
  appLanguage: 'en',
  meaningLanguage: 'en',
  calendarProfile: null,
  calendarScope: null,
};

type UpcomingVrat = {
  date: string;
  slug: string;
  vratData: VratData;
  observance: ClientObservanceResult;
};

function vratMatchesTradition(vrat: VratData, tradition: Tradition) {
  if (tradition === 'all') {
    return true;
  }

  const source = `${vrat.significance} ${vrat.practice} ${vrat.mantra}`.toLowerCase();
  if (tradition === 'hindu') return true;
  if (tradition === 'sikh') return source.includes('gurbani') || source.includes('waheguru');
  if (tradition === 'buddhist') return source.includes('buddha') || source.includes('metta');
  if (tradition === 'jain') return source.includes('jain') || source.includes('tirthankara') || source.includes('paryushana');
  return false;
}

export default function VratScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = themeColor(isDark);
  const { language } = useLanguage();
  const copy = VRAT_LIST_COPY[language] ?? VRAT_LIST_COPY.en;
  const isLocal = language === 'hi';

  const [loading, setLoading] = useState(true);
  const [geo, setGeo] = useState<VratGeoState>(DEFAULT_GEO);
  const [userId, setUserId] = useState<string | null>(null);
  const [selectedTradition, setSelectedTradition] = useState<Tradition>('all');
  const [upcomingVrats, setUpcomingVrats] = useState<UpcomingVrat[]>([]);
  const [upcomingError, setUpcomingError] = useState(false);
  const [todayVratOccurrence, setTodayVratOccurrence] = useState<UpcomingVrat | null>(null);
  const [showCalendarPrompt, setShowCalendarPrompt] = useState(false);
  const appIdentity = useAppIdentity();
  const routeOpenStartedAtRef = useRef(Date.now());
  const routeOpenRecordedRef = useRef(false);

  // ── Load User Profile ───────────────────────────────────────────────────
  // Auth-waterfall fix (reliability plan item 5) + cache-first paint
  // (reliability plan item 6), done together since both touch this exact
  // load: appIdentity replaces the independent guest-flag and session
  // re-verification round trip, and a cache hit clears `loading`
  // immediately so the full-screen ActivityIndicator is reserved for a
  // genuine first-ever load with nothing cached yet.
  const loadProfile = useCallback(async () => {
    if (appIdentity.kind === 'loading') return;
    const { isCurrent } = captureAppIdentity();
    if (!isCurrent()) return;

    if (appIdentity.kind !== 'authenticated') {
      // Guest browses Vrat with DEFAULT_GEO's fallback location -- no
      // network call needed, so no first-load blocking state applies.
      setLoading(false);
      return;
    }

    const userId = appIdentity.userId;
    setUserId(userId);
    const identity: VratCacheIdentity = { kind: 'authenticated', userId };

    const cached = await readVratGeoCache(identity);
    if (!isCurrent()) return;
    if (cached) {
      setGeo(cached);
      if (cached.tradition && ['hindu', 'sikh', 'buddhist', 'jain'].includes(cached.tradition)) {
        setSelectedTradition(cached.tradition as Tradition);
      }
      setLoading(false);
    }

    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('latitude, longitude, timezone, tradition, app_language, meaning_language, calendar_profile, calendar_scope')
        .eq('id', userId)
        .maybeSingle();
      if (!isCurrent()) return;
      if (error) throw error;

      if (profile) {
        const nextGeo: VratGeoState = {
          lat: profile.latitude ?? DEFAULT_GEO.lat,
          lon: profile.longitude ?? DEFAULT_GEO.lon,
          timezone: profile.timezone ?? DEFAULT_GEO.timezone,
          tradition: profile.tradition ?? DEFAULT_GEO.tradition,
          appLanguage: profile.app_language ?? DEFAULT_GEO.appLanguage,
          meaningLanguage: profile.meaning_language ?? DEFAULT_GEO.meaningLanguage,
          calendarProfile: profile.calendar_profile ?? null,
          calendarScope: profile.calendar_scope ?? null,
        };
        setGeo(nextGeo);
        if (nextGeo.tradition && ['hindu', 'sikh', 'buddhist', 'jain'].includes(nextGeo.tradition)) {
          setSelectedTradition(nextGeo.tradition as Tradition);
        }
        void writeVratGeoCache(identity, nextGeo);
      }
    } catch (err) {
      console.error('[Vrat] Profile load error:', err);
    }
  }, [appIdentity]);

  useEffect(() => {
    if (appIdentity.kind === 'loading') return;
    const { isCurrent } = captureAppIdentity();
    loadProfile().finally(() => {
      if (isCurrent()) setLoading(false);
    });
  }, [appIdentity.kind, loadProfile]);

  // ── Progressive Profiling Prompt Evaluation ─────────────────────────────
  useEffect(() => {
    if (!userId || loading) return;

    let cancelled = false;

    async function checkPrompt() {
      if (!userId) return;
      const dismissedAt = await getPromptDismissedAt(userId, 'calendar_setup');
      const isEligible = isPromptEligible({
        promptKey: 'calendar_setup',
        tradition: geo.tradition,
        profile: {
          calendar_profile: geo.calendarProfile,
          tradition: geo.tradition,
        },
        dismissedAtMs: dismissedAt,
      });

      if (!isEligible || cancelled) return;

      const claimed = claimPromptForSession(userId, 'calendar_setup');
      if (claimed && !cancelled) {
        setShowCalendarPrompt(true);
        trackProgressivePromptEvent('calendar_setup', 'shown');
      }
    }

    checkPrompt();

    return () => {
      cancelled = true;
    };
  }, [userId, loading, geo.calendarProfile, geo.tradition]);

  // ── Load Canonical Upcoming & Today Vrats from Server ─────────────────────
  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    setUpcomingError(false);

    const timezone = geo.timezone || 'Asia/Kolkata';
    const params = new URLSearchParams({
      days: '60',
      tz: timezone,
    });
    if (selectedTradition !== 'all') {
      params.set('tradition', selectedTradition);
    }
    if (geo.calendarProfile) {
      params.set('calendar_profile', geo.calendarProfile);
    }

    apiFetch(`/api/calendar/upcoming?${params.toString()}`)
      .then(async (res) => {
        const identity = appIdentity.kind === 'authenticated'
          ? { kind: 'authenticated' as const, userId: appIdentity.userId }
          : appIdentity.kind === 'guest'
            ? { kind: 'guest' as const }
            : null;
        const serverTiming = parseServerTimingHeader(res.headers.get('Server-Timing'));
        if (identity && serverTiming) recordServerTiming(identity, 'vrat', serverTiming);
        if (!res.ok) throw new Error(`Upcoming calendar failed with ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        if (!data || !Array.isArray(data.observances)) {
          setUpcomingVrats([]);
          setTodayVratOccurrence(null);
          setUpcomingError(true);
          return;
        }

        const identity = appIdentity.kind === 'authenticated'
          ? { kind: 'authenticated' as const, userId: appIdentity.userId }
          : appIdentity.kind === 'guest'
            ? { kind: 'guest' as const }
            : null;
        if (identity && !routeOpenRecordedRef.current) {
          routeOpenRecordedRef.current = true;
          recordRouteOpen(identity, 'vrat', { cacheHit: false, durationMs: Date.now() - routeOpenStartedAtRef.current });
        }

        const canonicalToday = data.from; // Server-derived local spiritual date

        const rawObservances: ClientObservanceResult[] = data.observances;
        const vratObservances = rawObservances.filter((o) => o.kind === 'vrat');

        const resolvedUpcoming: UpcomingVrat[] = vratObservances
          .filter(isConfirmedVratOccurrence)
          .map((observance) => {
            const vratData = lookupVratData(observance.slug);
            return vratData
              ? {
                  date: (observance.civilDate ?? observance.date)!,
                  slug: observance.slug,
                  vratData,
                  observance,
                }
              : null;
          })
          .filter((item): item is UpcomingVrat => item !== null);

        // Two independent duplicate sources confirmed live, both handled by
        // one dedup pass keyed on the *resolved canonical slug* + date:
        //
        // 1. The calendar API can legitimately return the same observance as
        //    more than one isPrimary row -- recurring, non-cited slugs like
        //    ekadashi/purnima-vrat can land in separate server-side grouping
        //    buckets when legacy rows carry slightly different computed
        //    location metadata (confirmed: 3 raw rows, same slug+date,
        //    different ids/profiles, for one real occurrence).
        // 2. lib/vrat-data.ts's alias resolver matches by substring
        //    (`value.includes(alias)`), so a specifically-named Ekadashi
        //    slug like "aja-ekadashi" silently resolves to the generic
        //    "ekadashi" VratData entry -- confirmed live: slugs "ekadashi"
        //    and "aja-ekadashi" landed on the same date, both displaying the
        //    identical generic name "Ekadashi" with identical content, i.e.
        //    indistinguishable to the user even though they're technically
        //    different source slugs. There's no verified, sourced content
        //    for "Aja Ekadashi" specifically to give it its own card, so
        //    collapsing to the one generic entry is the honest fix here,
        //    not fabricating a distinct description.
        //
        // Dedupe on resolveVratSlug(item.slug)+date, not raw slug+date: not
        // on id (differs per duplicate row), not on canonical-slug alone
        // (would wrongly collapse different future dates of the same
        // recurring vrat), and not on date alone (would wrongly collapse
        // genuinely distinct festivals sharing a date, e.g. Diwali + Naraka
        // Chaturdashi -- those have different canonical slugs and are
        // unaffected). List is already server-sorted ascending by date, so
        // keeping the first-seen item is correct and stable.
        const seenVrats = new Set<string>();
        const dedupedUpcoming = resolvedUpcoming.filter((item) => {
          const canonicalSlug = resolveVratSlug(item.slug) ?? item.slug;
          const key = `${canonicalSlug}|${item.date}`;
          if (seenVrats.has(key)) return false;
          seenVrats.add(key);
          return true;
        });

        setUpcomingVrats(dedupedUpcoming);

        // Find canonical Today observance: resolved, primary, kind=vrat, matching canonicalToday
        const todayMatch = dedupedUpcoming.find(
          (u) =>
            u.observance.isPrimary === true &&
            u.observance.status === 'resolved' &&
            (u.observance.civilDate === canonicalToday || u.observance.date === canonicalToday)
        );

        setTodayVratOccurrence(todayMatch ?? null);
        setUpcomingError(false);
      })
      .catch(() => {
        if (!cancelled) {
          if (appIdentity.kind === 'authenticated' || appIdentity.kind === 'guest') {
            recordRefreshFailure(appIdentity, 'vrat');
          }
          setUpcomingError(true);
          setTodayVratOccurrence(null);
          setUpcomingVrats([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [appIdentity, loading, selectedTradition, geo.timezone, geo.calendarProfile]);

  const vrats = useMemo(
    () => Object.values(VRAT_DATABASE).filter((vrat) => vratMatchesTradition(vrat, selectedTradition)),
    [selectedTradition]
  );

  const handleDismissPrompt = async () => {
    setShowCalendarPrompt(false);
    if (userId) {
      await recordPromptDismissal(userId, 'calendar_setup');
      trackProgressivePromptEvent('calendar_setup', 'dismissed');
    }
  };

  const handleActionPrompt = () => {
    setShowCalendarPrompt(false);
    if (userId) {
      trackProgressivePromptEvent('calendar_setup', 'completed');
    }
    router.push('/(auth)/onboarding');
  };

  const openVratDetail = (vrat: VratData, occurrence?: ClientObservanceResult | null) => {
    if (occurrence?.id) {
      router.push({
        pathname: '/vrat/[slug]',
        params: {
          slug: occurrence.slug || vrat.id,
          occurrence_id: occurrence.id,
          date: occurrence.civilDate ?? occurrence.date,
        },
      });
    } else {
      router.push({
        pathname: '/vrat/[slug]',
        params: {
          slug: vrat.id,
        },
      });
    }
  };

  if (loading) {
    return (
      <Screen style={{ backgroundColor: theme.bg, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={theme.brand} />
      </Screen>
    );
  }

  return (
    <Screen style={{ backgroundColor: theme.bg }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 90, right: -86, width: 220, height: 220, borderRadius: 110, backgroundColor: theme.brandSoft, opacity: 0.72 }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 420, left: -96, width: 240, height: 240, borderRadius: 120, backgroundColor: isDark ? COLORS.navGlowIvoryDark : COLORS.navGlowGoldLight, opacity: 0.66 }} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
          <BackButton fallbackHref="/(tabs)/bhakti" handleHardwareBack />
          <Text style={{ ...TYPE.title, color: theme.text, marginLeft: 12 }}>{copy.title}</Text>
        </View>

        {/* Tradition filter chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {TRADITION_FILTERS.map((t) => {
              const active = selectedTradition === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setSelectedTradition(t)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: RADII.pill,
                    backgroundColor: active ? theme.brand : theme.card,
                    borderWidth: 1,
                    borderColor: active ? theme.brand : theme.border,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: active ? FONTS.sansSemiBold : FONTS.sans,
                      fontSize: 13,
                      color: active ? theme.textOnBrand : theme.text,
                    }}
                  >
                    {copy.traditions[t] ?? t}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        {/* Progressive profiling calendar prompt */}
        {showCalendarPrompt ? (
          <Card
            style={{
              padding: 16,
              marginBottom: 16,
              backgroundColor: theme.brandSoft,
              borderColor: theme.brand,
              borderWidth: 1,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={{ ...TYPE.section, color: theme.brand, marginBottom: 4 }}>{copy.alignFastingDates}</Text>
                <Text style={{ ...TYPE.caption, color: theme.text, lineHeight: 18 }}>
                  {copy.calendarPromptDesc}
                </Text>
              </View>
              <Pressable onPress={handleDismissPrompt} hitSlop={13} accessibilityRole="button" accessibilityLabel="Dismiss this reminder">
                <Feather name="x" size={18} color={theme.dim} />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <PressableSurface
                onPress={handleActionPrompt}
                style={{
                  flex: 1,
                  paddingVertical: 8,
                  backgroundColor: theme.brand,
                  borderRadius: RADII.sm,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 13, color: COLORS.goldButtonInk }}>{copy.setCalendarProfile}</Text>
              </PressableSurface>
              <Pressable
                onPress={handleDismissPrompt}
                style={{
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontFamily: FONTS.sans, fontSize: 13, color: theme.dim }}>{copy.notNow}</Text>
              </Pressable>
            </View>
          </Card>
        ) : null}

        {/* Section: Today's Vrat (Determined Exclusively from Canonical Calendar) */}
        <Text style={{ ...TYPE.section, color: theme.brand, marginBottom: 8 }}>{copy.todaysObservance}</Text>
        {todayVratOccurrence ? (
          <PressableSurface
            onPress={() => openVratDetail(todayVratOccurrence.vratData, todayVratOccurrence.observance)}
            style={{
              padding: 16,
              borderRadius: RADII.md,
              backgroundColor: theme.card,
              borderWidth: 1,
              borderColor: theme.border,
              marginBottom: 20,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text style={{ fontSize: 32 }}>{todayVratOccurrence.vratData.emoji}</Text>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ ...TYPE.section, color: theme.text }}>
                    {withDateReading(isLocal ? (todayVratOccurrence.vratData.nameLocal || todayVratOccurrence.vratData.name) : todayVratOccurrence.vratData.name, todayVratOccurrence.observance.display_name, Boolean(isLocal && todayVratOccurrence.vratData.nameLocal))}
                  </Text>
                  <View style={{ backgroundColor: FEATURE_COLORS.vrat.surface, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                    <Text style={{ fontSize: 10, color: COLORS.success, fontFamily: FONTS.sansSemiBold }}>{copy.canonicalToday}</Text>
                  </View>
                </View>
                <Text style={{ ...TYPE.caption, color: theme.dim, marginTop: 2 }}>
                  {isLocal
                    ? (todayVratOccurrence.vratData.taglineLocal || todayVratOccurrence.vratData.tagline)
                    : todayVratOccurrence.vratData.tagline}
                </Text>
              </View>
              <Feather name="chevron-right" size={20} color={theme.dim} />
            </View>
          </PressableSurface>
        ) : (
          <Card style={{ padding: 16, marginBottom: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ fontSize: 24 }}>🌿</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ ...TYPE.section, color: theme.text }}>{copy.noActiveVratToday}</Text>
                <Text style={{ ...TYPE.caption, color: theme.dim, marginTop: 2 }}>
                  {copy.noActiveVratDesc}
                </Text>
              </View>
            </View>
          </Card>
        )}

        {/* Section: Upcoming Vrats (Canonical Calendar Feed) */}
        <Text style={{ ...TYPE.section, color: theme.brand, marginBottom: 8 }}>{copy.upcoming60Days}</Text>
        {upcomingError ? (
          <Card style={{ padding: 16, marginBottom: 20 }}>
            <Text style={{ ...TYPE.body, color: theme.dim }}>{copy.upcomingError}</Text>
          </Card>
        ) : upcomingVrats.length > 0 ? (
          <View style={{ gap: 8, marginBottom: 24 }}>
            {upcomingVrats.map((upcoming) => (
              <PressableSurface
                key={upcoming.observance.id ?? `${upcoming.slug}-${upcoming.date}`}
                onPress={() => openVratDetail(upcoming.vratData, upcoming.observance)}
                style={{
                  padding: 14,
                  borderRadius: RADII.md,
                  backgroundColor: theme.card,
                  borderWidth: 1,
                  borderColor: theme.border,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <Text style={{ fontSize: 24 }}>{upcoming.vratData.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...TYPE.section, fontSize: 14, color: theme.text }}>
                    {withDateReading(isLocal ? (upcoming.vratData.nameLocal || upcoming.vratData.name) : upcoming.vratData.name, upcoming.observance.display_name, Boolean(isLocal && upcoming.vratData.nameLocal))}
                  </Text>
                  <Text style={{ ...TYPE.caption, color: theme.dim }}>{upcoming.date}</Text>
                </View>
                <Feather name="chevron-right" size={18} color={theme.dim} />
              </PressableSurface>
            ))}
          </View>
        ) : (
          <Card style={{ padding: 16, marginBottom: 24 }}>
            <Text style={{ ...TYPE.body, color: theme.dim }}>{copy.noUpcomingVrats}</Text>
          </Card>
        )}

        <View style={{ marginBottom: 24 }}><AddWidgetCard theme={theme} language={isLocal ? 'hi' : 'en'} /></View>

        {/* Section: Complete Vrat Library (Catalogue Overview) */}
        <Text style={{ ...TYPE.section, color: theme.brand, marginBottom: 8 }}>{copy.vratLibrary}</Text>
        <View style={{ gap: 10 }}>
          {vrats.map((vrat) => (
            <PressableSurface
              key={vrat.id}
              onPress={() => openVratDetail(vrat, null)}
              style={{
                padding: 14,
                borderRadius: RADII.md,
                backgroundColor: theme.card,
                borderWidth: 1,
                borderColor: theme.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <Text style={{ fontSize: 24 }}>{vrat.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ ...TYPE.section, fontSize: 14, color: theme.text }}>
                  {isLocal ? (vrat.nameLocal || vrat.name) : vrat.name}
                </Text>
                <Text style={{ ...TYPE.caption, color: theme.dim }} numberOfLines={1}>
                  {isLocal ? (vrat.taglineLocal || vrat.tagline) : vrat.tagline}
                </Text>
              </View>
              <Feather name="chevron-right" size={18} color={theme.dim} />
            </PressableSurface>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}
