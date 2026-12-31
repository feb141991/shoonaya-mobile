import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  AppState,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { calculatePanchang, computeAstronomy, type PanchangData } from '@sangam/panchang-engine';

import { PanchaAngaBento } from '@/components/panchang/PanchaAngaBento';
import { PanchangCardsSection, type PanchangFestivalItem } from '@/components/panchang/PanchangCardsSection';
import { PanchangHero } from '@/components/panchang/PanchangHero';
import { GlassCard, PanchangRow } from '@/components/panchang/PanchangRow';
import { SolarHorizonArc } from '@/components/panchang/SolarHorizonArc';
import { DayGuidance } from '@/components/panchang/DayGuidance';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { useFallbackBackHandler } from '@/components/ui/BackButton';
import { WhyTodayModal } from '@/components/calendar/WhyTodayModal';
import { CalendarDatePicker } from '@/components/ui/CalendarDatePicker';
import { useReducedMotion } from '@/components/ui/Motion';
import { SacredLoader } from '@/components/ui/SacredLoader';
import { apiFetch } from '@/lib/api';
import { captureAppIdentity, isSameAppIdentity, useAppIdentity } from '@/lib/appIdentity';
import { useColumn } from '@/hooks/useColumn';
import { COLORS, FONTS, columnStyle, themeColor } from '@/lib/constants';
import { formatLocalDateOnly, parseDateOnly } from '@/lib/dateOnly';
import { notificationDate } from '@/lib/notificationDestination';
import { getPanchangScreenSnapshot, writePanchangScreenSnapshot } from '@/lib/panchangScreenCache';
import { shouldBlockPanchangScreen } from '@/lib/panchang-screen-policy';
import {
  claimPromptForSession,
  getPromptDismissedAt,
  isPromptEligible,
  recordPromptDismissal,
} from '@/lib/progressiveProfiling';
import { trackProgressivePromptEvent } from '@/lib/progressiveProfilingAnalytics';
import { skyPhaseAt, type SkyPhase } from '@/lib/skyPhase';
import { buildSolarDay, localNoonInstant, minutesNowIn } from '@/lib/solarDay';
import { describeSolarMoment } from '@/lib/solarDayText';
import { wrapMinutes } from '@/lib/solarGeometry';
import { supabase } from '@/lib/supabase';
import {
  parseServerTimingHeader,
  recordRefreshFailure,
  recordRouteOpen,
  recordServerTiming,
  type TelemetryIdentity,
} from '@/lib/telemetry';
import { describeFailure, requestErrorFromResponse } from '@/lib/user-facing-error';

type Tradition = 'hindu' | 'sikh' | 'buddhist' | 'jain' | 'all';
type UpcomingFestival = PanchangFestivalItem;

type PanchangState = {
  lat: number;
  lon: number;
  timezone: string;
  tradition: Tradition;
  rashi: string | null;
  city: string;
};

const INITIAL_STATE: PanchangState = {
  lat: 23.1765,
  lon: 75.7885,
  timezone: 'Asia/Kolkata',
  tradition: 'hindu',
  rashi: null,
  city: '',
};

const TRADITION_META: Record<string, { badge: string; accent: string }> = {
  hindu: { badge: 'Vedic', accent: COLORS.brandPrimaryStrongLight },
  sikh: { badge: 'Nanakshahi', accent: COLORS.navy },
  buddhist: { badge: 'Buddhist', accent: COLORS.brandEarthLight },
  jain: { badge: 'Jain', accent: COLORS.sage },
};

const PHASE_LABELS: Record<SkyPhase, string> = {
  night: 'Night', predawn: 'Pre-dawn', dawn: 'Dawn',
  morning: 'Morning', afternoon: 'Afternoon', dusk: 'Dusk', evening: 'Evening',
};

const PLAY_MINUTES_PER_SECOND = 48;
const PLAY_TICK_MS = 66;

function isRealToday(date: Date) {
  return date.toDateString() === new Date().toDateString();
}

function buildDateRange(selectedDate: Date) {
  return Array.from({ length: 9 }, (_, index) => {
    const date = new Date(selectedDate);
    date.setDate(selectedDate.getDate() + index - 4);
    return date;
  });
}

export default function PanchangScreen() {
  const router = useRouter();
  const isDark = useColorScheme() === 'dark';
  const theme = themeColor(isDark);
  const insets = useSafeAreaInsets();
  const column = useColumn('reading');
  const reduceMotion = useReducedMotion();
  const { date: linkedDate } = useLocalSearchParams<{ date?: string | string[] }>();
  const appIdentity = useAppIdentity();
  const handleBack = useFallbackBackHandler('/(tabs)', true);

  const cacheIdentity = appIdentity.kind === 'authenticated'
    ? `user:${appIdentity.userId}`
    : appIdentity.kind === 'guest'
      ? 'guest'
      : appIdentity.kind === 'loading'
        ? null
        : 'unauthenticated';
  const initialSnapshot = cacheIdentity
    ? getPanchangScreenSnapshot<UpcomingFestival, Tradition>(cacheIdentity)
    : null;

  const [profileState, setProfileState] = useState<PanchangState>(initialSnapshot?.profile ?? INITIAL_STATE);
  const [selectedDate, setSelectedDate] = useState(() => notificationDate(linkedDate) ?? new Date());
  const [festivals, setFestivals] = useState<UpcomingFestival[]>(initialSnapshot?.festivals ?? []);
  const [panchangOwner, setPanchangOwner] = useState<string | null>(cacheIdentity);
  const [whyTodayFestival, setWhyTodayFestival] = useState<UpcomingFestival | null>(null);
  const [loading, setLoading] = useState(!initialSnapshot);
  const [viewedToday, setViewedToday] = useState(false);
  const [markingViewed, setMarkingViewed] = useState(false);
  const [markError, setMarkError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [showRashiPicker, setShowRashiPicker] = useState(false);
  const [rashiPromptDismissed, setRashiPromptDismissed] = useState(false);
  const [savingRashi, setSavingRashi] = useState(false);
  const [openInfo, setOpenInfo] = useState<string | null>(null);
  const [displayTz, setDisplayTz] = useState<'local' | 'ist'>('local');
  const [showCalendarModal, setShowCalendarModal] = useState(false);

  const effectiveTimezone = displayTz === 'ist' ? 'Asia/Kolkata' : profileState.timezone;
  const civilDate = useMemo(() => formatLocalDateOnly(selectedDate), [selectedDate]);
  const [minutes, setMinutes] = useState(() => minutesNowIn(effectiveTimezone));
  const [playing, setPlaying] = useState(false);
  const [moonPeek, setMoonPeek] = useState(false);
  const [focused, setFocused] = useState(true);

  const previousLinkedDate = useRef(linkedDate);
  useEffect(() => {
    const previous = previousLinkedDate.current;
    previousLinkedDate.current = linkedDate;
    if (linkedDate === undefined) {
      if (previous !== undefined) setSelectedDate(new Date());
      return;
    }
    const date = notificationDate(linkedDate);
    if (date) setSelectedDate(date);
    else Alert.alert('Date unavailable', 'This link does not contain a valid calendar date. Choose a day in Panchang.');
  }, [linkedDate]);

  const handleSelectCalendarDate = useCallback((dateStr: string) => {
    const date = parseDateOnly(dateStr);
    if (date) setSelectedDate(date);
  }, []);

  useEffect(() => {
    if (!userId || profileState.rashi || profileState.tradition !== 'hindu') {
      setRashiPromptDismissed(true);
      return;
    }
    let cancelled = false;
    getPromptDismissedAt(userId, 'panchang_rashi').then((dismissedAt) => {
      if (cancelled) return;
      const eligible = isPromptEligible({
        promptKey: 'panchang_rashi',
        tradition: profileState.tradition,
        profile: profileState,
        dismissedAtMs: dismissedAt,
      });
      const claimed = eligible && claimPromptForSession(userId, 'panchang_rashi');
      setRashiPromptDismissed(!claimed);
      if (claimed) trackProgressivePromptEvent('panchang_rashi', 'shown');
    }).catch(() => setRashiPromptDismissed(true));

    return () => {
      cancelled = true;
    };
  }, [profileState.rashi, profileState.tradition, userId]);

  const loadPanchangContext = useCallback(async (): Promise<
    { outcome: 'ready' | 'failed'; identity: TelemetryIdentity } | { outcome: 'redirected'; identity: null }
  > => {
    const lease = captureAppIdentity();
    if (!isSameAppIdentity(lease.identity, appIdentity) || appIdentity.kind === 'loading') {
      return { outcome: 'redirected', identity: null };
    }
    const activeCacheIdentity = appIdentity.kind === 'authenticated'
      ? `user:${appIdentity.userId}`
      : appIdentity.kind === 'guest'
        ? 'guest'
        : null;
    const cachedSnapshot = activeCacheIdentity
      ? getPanchangScreenSnapshot<UpcomingFestival, Tradition>(activeCacheIdentity)
      : null;
    if (cachedSnapshot && activeCacheIdentity) {
      setProfileState(cachedSnapshot.profile);
      setFestivals(cachedSnapshot.festivals);
      setPanchangOwner(activeCacheIdentity);
      setLoading(false);
    }
    const guest = appIdentity.kind === 'guest';
    let identity: TelemetryIdentity = { kind: 'guest' };

    try {
      if (guest) {
        setIsGuest(true);
        const festivalsResponse = await apiFetch(
          `/api/calendar/upcoming?days=14&tradition=${INITIAL_STATE.tradition}&tz=${encodeURIComponent(INITIAL_STATE.timezone)}`,
        );
        if (!lease.isCurrent()) return { outcome: 'redirected', identity: null };
        const serverTiming = parseServerTimingHeader(festivalsResponse.headers.get('Server-Timing'));
        if (serverTiming) recordServerTiming(identity, 'panchang', serverTiming);
        if (!festivalsResponse.ok) return { outcome: 'failed', identity };
        const payload = (await festivalsResponse.json()) as { observances?: UpcomingFestival[] };
        if (!lease.isCurrent()) return { outcome: 'redirected', identity: null };
        const nextFestivals = payload.observances ?? [];
        setFestivals(nextFestivals);
        setProfileState(INITIAL_STATE);
        setPanchangOwner('guest');
        writePanchangScreenSnapshot('guest', INITIAL_STATE, nextFestivals);
        return { outcome: 'ready', identity };
      }

      if (appIdentity.kind !== 'authenticated') {
        router.replace('/(auth)/login');
        return { outcome: 'redirected', identity: null };
      }
      identity = { kind: 'authenticated', userId: appIdentity.userId };

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('latitude, longitude, timezone, tradition, rashi, city, neighbourhood')
        .eq('id', appIdentity.userId)
        .single();
      if (!lease.isCurrent()) return { outcome: 'redirected', identity: null };
      if (profileError) return { outcome: 'failed', identity };

      const nextState: PanchangState = {
        lat: profile?.latitude ?? INITIAL_STATE.lat,
        lon: profile?.longitude ?? INITIAL_STATE.lon,
        timezone: profile?.timezone ?? INITIAL_STATE.timezone,
        tradition: (profile?.tradition ?? 'hindu') as Tradition,
        rashi: profile?.rashi ?? null,
        city: profile?.neighbourhood ?? profile?.city ?? '',
      };
      setProfileState(nextState);
      setPanchangOwner(`user:${appIdentity.userId}`);
      setUserId(appIdentity.userId);

      const [festivalsResponse, viewedResponse] = await Promise.all([
        apiFetch(
          `/api/calendar/upcoming?days=14&tradition=${nextState.tradition}&tz=${encodeURIComponent(nextState.timezone)}`,
        ),
        apiFetch('/api/native/panchang-viewed', { expectedUserId: appIdentity.userId }).catch(() => null),
      ]);
      if (!lease.isCurrent()) return { outcome: 'redirected', identity: null };

      const serverTiming = parseServerTimingHeader(festivalsResponse.headers.get('Server-Timing'));
      if (serverTiming) recordServerTiming(identity, 'panchang', serverTiming);
      if (!festivalsResponse.ok) return { outcome: 'failed', identity };
      const payload = (await festivalsResponse.json()) as { observances?: UpcomingFestival[] };
      if (!lease.isCurrent()) return { outcome: 'redirected', identity: null };
      const nextFestivals = payload.observances ?? [];
      setFestivals(nextFestivals);
      writePanchangScreenSnapshot(`user:${appIdentity.userId}`, nextState, nextFestivals);

      if (viewedResponse?.ok) {
        const viewedPayload = (await viewedResponse.json()) as { viewedToday?: boolean };
        if (!lease.isCurrent()) return { outcome: 'redirected', identity: null };
        setViewedToday(Boolean(viewedPayload.viewedToday));
      }
      return { outcome: 'ready', identity };
    } catch {
      return { outcome: 'failed', identity };
    }
  }, [router, appIdentity]);

  useEffect(() => {
    if (appIdentity.kind === 'loading') return;
    const lease = captureAppIdentity();
    if (!isSameAppIdentity(lease.identity, appIdentity)) return;
    const snapshot = cacheIdentity
      ? getPanchangScreenSnapshot<UpcomingFestival, Tradition>(cacheIdentity)
      : null;
    setUserId(appIdentity.kind === 'authenticated' ? appIdentity.userId : null);
    setIsGuest(appIdentity.kind === 'guest');
    setViewedToday(false);
    if (snapshot && cacheIdentity) {
      setProfileState(snapshot.profile);
      setFestivals(snapshot.festivals);
      setPanchangOwner(cacheIdentity);
      setLoading(false);
    } else {
      setPanchangOwner(cacheIdentity);
      setLoading(true);
    }
    const startedAt = Date.now();
    void loadPanchangContext()
      .then(({ outcome, identity }) => {
        if (!lease.isCurrent() || outcome === 'redirected') return;
        if (outcome === 'ready') {
          recordRouteOpen(identity, 'panchang', { cacheHit: false, durationMs: Date.now() - startedAt });
        } else {
          recordRefreshFailure(identity, 'panchang');
        }
      })
      .finally(() => { if (lease.isCurrent()) setLoading(false); });
  }, [loadPanchangContext, appIdentity.kind, cacheIdentity]);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => {
        setFocused(false);
        setPlaying(false);
      };
    }, []),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') setPlaying(false);
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(
      () => setMinutes((m) => wrapMinutes(m + (PLAY_MINUTES_PER_SECOND * PLAY_TICK_MS) / 1000)),
      PLAY_TICK_MS,
    );
    return () => clearInterval(id);
  }, [playing]);

  const saveRashi = async (rashi: string) => {
    if (!userId || savingRashi) return;
    setSavingRashi(true);
    try {
      const response = await apiFetch('/api/native/profile', {
        method: 'PATCH',
        body: JSON.stringify({ rashi }),
      });
      if (!response.ok) throw new Error('Failed to update rashi');
      setProfileState((prev) => ({ ...prev, rashi }));
      setShowRashiPicker(false);
      trackProgressivePromptEvent('panchang_rashi', 'completed');
    } catch (e) {
      console.warn('[Panchang] saveRashi failed', e);
    } finally {
      setSavingRashi(false);
    }
  };

  const markObserved = useCallback(async () => {
    if (viewedToday || markingViewed) return;
    if (isGuest) {
      setMarkError('Sign in to track your Panchang observances.');
      return;
    }
    setMarkingViewed(true);
    setMarkError(null);
    try {
      const response = await apiFetch('/api/native/panchang-viewed', { method: 'POST' });
      if (!response.ok) {
        const failure = await requestErrorFromResponse(response);
        console.warn('[Panchang] markObserved failed:', failure.status, failure.apiCode);
        throw failure;
      }
      setViewedToday(true);
    } catch (e: unknown) {
      setMarkError(describeFailure(e, 'Could not save. Please try again.'));
    } finally {
      setMarkingViewed(false);
    }
  }, [viewedToday, markingViewed, isGuest]);

  const panchang = useMemo<PanchangData>(
    () => calculatePanchang(selectedDate, profileState.lat, profileState.lon, effectiveTimezone),
    [profileState.lat, profileState.lon, effectiveTimezone, selectedDate],
  );
  const solarResult = useMemo(
    () => buildSolarDay({ civilDate, lat: profileState.lat, lon: profileState.lon, timezone: effectiveTimezone }),
    [civilDate, profileState.lat, profileState.lon, effectiveTimezone],
  );
  const solarDay = solarResult.ok ? solarResult.day : null;
  const moonPhaseFrac = useMemo(
    () => computeAstronomy(localNoonInstant(civilDate, effectiveTimezone)).elongation / 360,
    [civilDate, effectiveTimezone],
  );

  const dayKey = `${civilDate}|${effectiveTimezone}`;
  const prevDayKey = useRef(dayKey);
  useEffect(() => {
    if (prevDayKey.current === dayKey) return;
    prevDayKey.current = dayKey;
    setPlaying(false);
    setMinutes(isRealToday(selectedDate) ? minutesNowIn(effectiveTimezone) : (solarDay?.noonMinutes ?? 720));
  }, [dayKey, selectedDate, effectiveTimezone, solarDay]);

  const moveMinutes = useCallback((delta: number) => {
    setPlaying(false);
    setMinutes((m) => wrapMinutes(m + delta));
  }, []);
  const setClockMinutes = useCallback((nextMin: number) => {
    setPlaying(false);
    setMinutes(wrapMinutes(nextMin));
  }, []);
  const resetNow = useCallback(() => {
    setPlaying(false);
    setMinutes(isRealToday(selectedDate) ? minutesNowIn(effectiveTimezone) : (solarDay?.noonMinutes ?? 720));
  }, [selectedDate, effectiveTimezone, solarDay]);

  const dateStrip = useMemo(() => buildDateRange(selectedDate), [selectedDate]);
  const skyPhase = useMemo(
    () => skyPhaseAt(minutes, panchang.sunrise, panchang.sunset),
    [minutes, panchang.sunrise, panchang.sunset],
  );
  const isNight = skyPhase === 'night' || skyPhase === 'predawn' || skyPhase === 'evening';
  const tradMeta = TRADITION_META[profileState.tradition] ?? TRADITION_META.hindu;
  const dateLabel = selectedDate.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const momentText = useMemo(() => (solarDay ? describeSolarMoment(minutes, solarDay) : null), [minutes, solarDay]);

  const share = useCallback(async () => {
    const text = `🪔 Panchang — ${dateLabel}\n\n` +
      `📅 Tithi: ${panchang.tithi} (${panchang.paksha} Paksha)\n` +
      `⭐ Nakshatra: ${panchang.nakshatra}\n🕉️ Yoga: ${panchang.yoga}\n📆 Vara: ${panchang.vara}\n` +
      `🌅 Sunrise: ${panchang.sunrise}  🌆 Sunset: ${panchang.sunset}\n` +
      `⚠️ Rahu Kaal: ${panchang.rahuKaal}\n✨ Abhijit Muhurat: ${panchang.abhijitMuhurat}\n\n— Shoonaya`;
    try {
      await Share.share({ message: text });
    } catch {
      // cancelled
    }
  }, [dateLabel, panchang]);

  if (shouldBlockPanchangScreen({ panchangOwner, cacheIdentity, identityKind: appIdentity.kind })) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top }}>
        <SacredLoader
          icon="panchang"
          title="Calculating Sacred Panchang"
          subtitle="Aligning with celestial positions and cosmic rhythms..."
          showBack={true}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {/* One reading column. With room beside it the hero sits below the status bar with rounded top corners, as Bhakti's does. */}
      <ScrollView
        contentContainerStyle={[columnStyle('reading'), { paddingTop: column.margin > 0 ? insets.top : 0, paddingBottom: insets.bottom + 110 }]}
        showsVerticalScrollIndicator={false}
      >
        <PanchangHero
          phase={skyPhase}
          isNight={isNight}
          isDark={isDark}
          topInset={column.margin > 0 ? 0 : insets.top}
          roundedTop={column.margin > 0}
          day={panchang}
          date={selectedDate}
          tradition={profileState.tradition}
          badgeLabel={tradMeta.badge}
          badgeAccent={tradMeta.accent}
          locationLabel={profileState.city || PHASE_LABELS[skyPhase]}
          timezoneLabel={effectiveTimezone}
          solarDay={solarDay}
          minutes={minutes}
          moonPhaseFrac={moonPhaseFrac}
          moonPeek={moonPeek}
          playing={playing}
          motion={!reduceMotion && focused}
          description={momentText?.spoken ?? dateLabel}
          onScrubDelta={moveMinutes}
          onTogglePlay={() => setPlaying((p) => !p)}
          onToggleMoonPeek={() => setMoonPeek((m) => !m)}
          onBack={handleBack}
          onShare={share}
        />

        <View style={{ paddingHorizontal: 16, paddingTop: 4, gap: 14 }}>
          {profileState.lat === INITIAL_STATE.lat && profileState.lon === INITIAL_STATE.lon && !profileState.city ? (
            <Text accessibilityRole="text" style={{ color: theme.dim, fontFamily: FONTS.sans, fontSize: 12, lineHeight: 17 }}>
              Using Ujjain reference timings{loading ? ' while your profile and upcoming observances load.' : '. Add or confirm your city in Profile for local timings.'}
            </Text>
          ) : null}

          {profileState.timezone && profileState.timezone !== 'Asia/Kolkata' ? (
            <Pressable
              onPress={() => setDisplayTz((t) => (t === 'local' ? 'ist' : 'local'))}
              style={{
                alignSelf: 'flex-start',
                minHeight: 44,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 6,
                backgroundColor: theme.cardSoft,
                borderWidth: 1,
                borderColor: theme.border,
              }}
            >
              <Text style={{ fontSize: 11, fontFamily: FONTS.sansSemiBold, color: displayTz === 'local' ? theme.brandStrong : theme.dim }}>Your time</Text>
              <Text style={{ fontSize: 11, color: theme.dim }}>↔</Text>
              <Text style={{ fontSize: 11, fontFamily: FONTS.sansSemiBold, color: displayTz === 'ist' ? theme.brandStrong : theme.dim }}>IST</Text>
            </Pressable>
          ) : null}

          {/* Date strip with Calendar Pick Button */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <PressableSurface
              haptic="selection"
              accessibilityRole="button"
              accessibilityLabel="Pick date from calendar"
              accessibilityHint="Opens the calendar to choose any date"
              onPress={() => setShowCalendarModal(true)}
              style={{
                height: 48,
                paddingHorizontal: 12,
                borderRadius: 16,
                backgroundColor: theme.brandSoft,
                borderWidth: 1,
                borderColor: theme.brand,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Feather name="calendar" size={16} color={theme.brandStrong} />
              <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 11, color: theme.brandStrong }}>Pick</Text>
            </PressableSurface>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
              {dateStrip.map((date) => {
                const active = date.toDateString() === selectedDate.toDateString();
                return (
                  <Pressable
                    key={date.toISOString()}
                    onPress={() => setSelectedDate(date)}
                    style={{
                      minWidth: 56,
                      borderRadius: 16,
                      paddingVertical: 8,
                      paddingHorizontal: 12,
                      alignItems: 'center',
                      gap: 2,
                      minHeight: 44,
                      backgroundColor: active ? theme.brand : theme.card,
                      borderWidth: 1,
                      borderColor: active ? theme.brand : theme.border,
                    }}
                  >
                    <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 10, color: active ? theme.textOnBrand : theme.dim }}>
                      {date.toLocaleDateString('en-GB', { weekday: 'short' })}
                    </Text>
                    <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 15, color: active ? theme.textOnBrand : theme.text }}>
                      {date.getDate()}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {isRealToday(selectedDate) ? (
            viewedToday ? (
              <View
                accessible
                accessibilityLabel="Today's Panchang marked as observed"
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  paddingVertical: 10,
                  paddingHorizontal: 14,
                  borderRadius: 14,
                  backgroundColor: theme.brandSoft,
                  borderWidth: 1,
                  borderColor: theme.premiumBorder,
                  alignSelf: 'flex-start',
                }}
              >
                <Feather name="check-circle" size={16} color={theme.brandStrong} />
                <Text style={{ color: theme.brandStrong, fontFamily: FONTS.sansSemiBold, fontSize: 13 }}>Observed today</Text>
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                <PressableSurface
                  accessibilityLabel="Mark today's Panchang as observed"
                  onPress={markObserved}
                  disabled={markingViewed}
                  style={{
                    minHeight: 48,
                    borderRadius: 14,
                    paddingHorizontal: 16,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    backgroundColor: theme.brand,
                  }}
                >
                  {markingViewed ? (
                    <ActivityIndicator color={theme.textOnBrand} />
                  ) : (
                    <>
                      <Feather name="check" size={16} color={theme.textOnBrand} />
                      <Text style={{ color: theme.textOnBrand, fontFamily: FONTS.sansSemiBold, fontSize: 14 }}>
                        Mark today&apos;s Panchang as observed
                      </Text>
                    </>
                  )}
                </PressableSurface>
                {markError ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={{ color: theme.dim, fontFamily: FONTS.sans, fontSize: 12, flex: 1 }}>{markError}</Text>
                    <Pressable onPress={markObserved} hitSlop={8}>
                      <Text style={{ color: theme.brandStrong, fontFamily: FONTS.sansSemiBold, fontSize: 12 }}>Retry</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            )
          ) : null}

          {/* 24h Interactive Solar Horizon ARC */}
          {solarDay ? (
            <SolarHorizonArc
              day={solarDay}
              panchang={panchang}
              minutes={minutes}
              isDark={isDark}
              isToday={isRealToday(selectedDate)}
              timezoneLabel={effectiveTimezone}
              onChangeMinutes={setClockMinutes}
              onResetNow={resetNow}
              onOpenSolarDay={() => router.push('/solar-day')}
            />
          ) : (
            <GlassCard isDark={isDark}>
              <Text style={{ fontSize: 10, fontFamily: FONTS.sansSemiBold, textTransform: 'uppercase', letterSpacing: 1, color: theme.dim }}>
                Daily Timings
              </Text>
              <PanchangRow isDark={isDark} emoji="🌅" label="Sunrise" value={panchang.sunrise} infoKey="Sunrise" isOpen={openInfo === 'Sunrise'} onToggleInfo={() => setOpenInfo((k) => (k === 'Sunrise' ? null : 'Sunrise'))} />
              <PanchangRow isDark={isDark} emoji="🌆" label="Sunset" value={panchang.sunset} infoKey="Sunset" isOpen={openInfo === 'Sunset'} onToggleInfo={() => setOpenInfo((k) => (k === 'Sunset' ? null : 'Sunset'))} />
              <PanchangRow isDark={isDark} emoji="✨" label="Brahma Muhurta (Sacred)" value={panchang.brahmaMuhurta} infoKey="Brahma Muhurta" isOpen={openInfo === 'Brahma Muhurta'} onToggleInfo={() => setOpenInfo((k) => (k === 'Brahma Muhurta' ? null : 'Brahma Muhurta'))} />
              <PanchangRow isDark={isDark} emoji="☀️" label="Abhijit Muhurat (Auspicious)" value={panchang.abhijitMuhurat} infoKey="Abhijit Muhurat" isOpen={openInfo === 'Abhijit Muhurat'} onToggleInfo={() => setOpenInfo((k) => (k === 'Abhijit Muhurat' ? null : 'Abhijit Muhurat'))} />
              <PanchangRow isDark={isDark} emoji="⚠️" label="Rahu Kaal (Avoid Starts)" value={panchang.rahuKaal} warn infoKey="Rahu Kaal" isOpen={openInfo === 'Rahu Kaal'} onToggleInfo={() => setOpenInfo((k) => (k === 'Rahu Kaal' ? null : 'Rahu Kaal'))} />
            </GlassCard>
          )}

          {/* Always-visible 5-Limb Pancha-Anga Bento */}
          <PanchaAngaBento panchang={panchang} isDark={isDark} />

          <DayGuidance isToday={isRealToday(selectedDate)} paksha={panchang.paksha} isDark={isDark} />

          <PanchangCardsSection
            isDark={isDark}
            rashi={profileState.rashi}
            showRashiPicker={showRashiPicker}
            rashiPromptEligible={!rashiPromptDismissed}
            savingRashi={savingRashi}
            loadingFestivals={loading}
            timezone={profileState.timezone}
            festivals={festivals}
            onOpenRashiphala={() => router.push('/rashiphala')}
            onOpenKundali={() => router.push('/kundali')}
            onShowRashiPicker={() => setShowRashiPicker(true)}
            onHideRashiPicker={() => setShowRashiPicker(false)}
            onDismissRashiPrompt={async () => {
              setRashiPromptDismissed(true);
              if (userId) {
                await recordPromptDismissal(userId, 'panchang_rashi');
                trackProgressivePromptEvent('panchang_rashi', 'dismissed');
              }
            }}
            onSaveRashi={saveRashi}
            onSelectFestival={setWhyTodayFestival}
          />

          <WhyTodayModal
            visible={!!whyTodayFestival}
            observance={whyTodayFestival}
            onClose={() => setWhyTodayFestival(null)}
            timeZone={profileState.timezone}
          />

          <CalendarDatePicker
            visible={showCalendarModal}
            onClose={() => setShowCalendarModal(false)}
            onSelectDate={handleSelectCalendarDate}
            initialDate={formatLocalDateOnly(selectedDate)}
            title="Select Panchang Date"
          />
        </View>
      </ScrollView>
    </View>
  );
}
