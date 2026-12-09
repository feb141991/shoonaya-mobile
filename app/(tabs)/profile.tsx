import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import Feather from '@expo/vector-icons/Feather';
import { useRouter, type Href } from 'expo-router';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { decode } from 'base64-arraybuffer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ShoonayaShareCard } from '@/components/share/ShoonayaShareCard';
import { shouldOfferAvatarMenu } from '@/lib/avatarPhotoAccess';
import { shareCapturedShoonayaCard } from '@/lib/share-card';
import { SADHANA_REPORT_NAME } from '@/lib/privateExportFiles';
import { removeImagePickerCopies, sharePrivateExport } from '@/lib/privateExportFilesDevice';
import { type AppLanguage } from '@/lib/language-runtime';
import { type ProfileSuggestion } from '@/lib/profile-suggestions';
import {
  recordServerTiming,
  parseServerTimingHeader,
  recordRouteOpen,
  recordRefreshFailure,
  recordLoaderShown,
  type FailureReason,
  type TelemetryIdentity,
} from '@/lib/telemetry';
import { classifyProfileLoadFailure, getProfileFailureCopy, ProfileLoadError } from '@/lib/profileLoadPolicy';

import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { Screen } from '@/components/ui/Screen';
import { SacredLoader } from '@/components/ui/SacredLoader';
import { API_BASE, COLORS, FONTS, OFFICIAL_EMAIL, RADII, SHADOWS, SOCIAL_LINKS, TYPE, themeColor } from '@/lib/constants';
import { APP_VERSION_LABEL } from '@/lib/appVersion';
import { performManualUpdateCheck } from '@/lib/updateManager';
import { getUpdateCopy } from '@/lib/updateCopy';
import { apiFetch } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { setGuestMode } from '@/lib/guestSession';
import { exitSession } from '@/lib/exitSession';
import { useAppIdentity, getAppIdentity, captureAppIdentity } from '@/lib/appIdentity';
import {
  getProfileCacheSnapshot,
  getOrReadProfileCache,
  writeProfileCache,
  clearAllProfileCaches,
  type ProfileCacheIdentity,
  type CachedProfileRenderModel,
} from '@/lib/profileCache';
import { clearAllHomeCaches } from '@/lib/homeCache';
import { clearAllOnboardingDrafts } from '@/lib/onboardingDraft';
import { requestAndSyncDeviceLocation } from '@/lib/locationSync';
import { AuthGate } from '@/components/ui/AuthGate';
import { AccountDeletionBanner } from '@/components/profile/AccountDeletionBanner';
import { accountDeletion, useAccountDeletionStatus } from '@/lib/accountDeletion';
import { accountDeletionCopy } from '@/lib/accountDeletionCopy';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { AppTourModal } from '@/components/tour/AppTourModal';
import { NAV_BAR_CLEARANCE } from '@/lib/nav-bar';
import { navScrollHandler } from '@/lib/navScrollBus';
import { describeFailure, requestErrorFromResponse } from '@/lib/user-facing-error';
import {
  getIshtaDevataLabel, getSampradayaLabel, getSampradayasForTradition, fetchTraditionsCatalog,
  ISHTA_DEVATAS_BY_TRADITION, SAMPRADAYAS_BY_TRADITION, sampradayaDateMethodNote, type TraditionKey,
} from '@/lib/traditions';

type Tradition = 'hindu' | 'sikh' | 'buddhist' | 'jain' | 'none';

type ProfileData = {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  tradition: Tradition;
  sampradaya: string;
  ishta_devata: string;
  city: string;
  country: string;
  life_stage: string;
  app_language: AppLanguage;
  active_symbol_id: string | null;
  seva_score: number;
  kul_id: string | null;
  kul_name: string | null;
};

type EditState = {
  fullName: string;
  username: string;
  sampradaya: string;
  ishtaDevata: string;
  appLanguage: AppLanguage;
};

type ProgressSummary = {
  profile: {
    id: string;
    fullName: string;
    username: string;
    avatarUrl: string | null;
    tradition: Tradition;
    sampradaya: string;
    ishtaDevata: string;
    city: string;
    country: string;
    lifeStage: string;
    appLanguage: AppLanguage;
    activeSymbolId: string | null;
    sevaScore: number;
  };
  coreProfile?: {
    isComplete: boolean;
    fullName: string;
    tradition: Tradition;
    appLanguage: AppLanguage;
  };
  completion: {
    pct: number;
    missing: string[];
    coreComplete?: boolean;
    suggestions?: ProfileSuggestion[];
  };
  progress: {
    practices: {
      completed: number;
      total: number;
    };
    streaks: {
      shloka: number;
      bestShloka: number;
      nitya: number;
      bestNitya: number;
    };
    pathshala: {
      completedLessons: number;
    };
    quiz: {
      doneToday: boolean;
    };
    highlights: {
      totalBeads: number;
      totalRounds: number;
      totalMinutes: number;
      totalSessions: number;
      topMantra: string | null;
      nityaDays: number;
      pathshalaEntriesOpened: number;
      bookmarkedVerses: number;
    };
  };
};

type KulRelation = { name: string | null } | { name: string | null }[] | null;

type ReportHeatmapDay = {
  date?: string;
  nitya?: number;
  japa?: boolean;
};

const INITIAL_EDIT: EditState = {
  fullName: '',
  username: '',
  sampradaya: '',
  ishtaDevata: '',
  appLanguage: 'en',
};

const TRADITION_META: Record<Tradition, { label: string; emoji: string; symbol: string }> = {
  hindu: { label: 'Hindu', emoji: '🪷', symbol: '🕉️' },
  sikh: { label: 'Sikh', emoji: '☬', symbol: '☬' },
  buddhist: { label: 'Buddhist', emoji: '☸️', symbol: '☸️' },
  jain: { label: 'Jain', emoji: '🤲', symbol: '🤲' },
  none: { label: 'Universal / Exploring', emoji: '✨', symbol: '✨' },
};

const LIFE_STAGE_LABELS: Record<string, string> = {
  brahmacharya: 'Brahmacharya',
  grihastha: 'Grihastha',
  vanaprastha: 'Vanaprastha',
  sannyasa: 'Sannyasa',
};

function formatMinutes(totalMinutes: number) {
  if (totalMinutes >= 60) return `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`;
  return `${totalMinutes}m`;
}

function getSpiritualLevel(sevaScore: number) {
  if (sevaScore >= 500) return { label: 'Acharya', sanskrit: 'आचार्य', current: sevaScore, next: sevaScore };
  if (sevaScore >= 100) return { label: 'Shishya', sanskrit: 'शिष्य', current: sevaScore, next: 500 };
  return { label: 'Jigyasu', sanskrit: 'जिज्ञासु', current: sevaScore, next: 100 };
}

function resolveAvatarPath(url: string | null) {
  if (!url) return null;
  const marker = '/storage/v1/object/public/avatars/';
  const index = url.indexOf(marker);
  if (index < 0) return null;
  return decodeURIComponent(url.slice(index + marker.length).split('?')[0] ?? '');
}

function getKulName(kuls: KulRelation): string | null {
  if (Array.isArray(kuls)) {
    return kuls[0]?.name ?? null;
  }
  return kuls?.name ?? null;
}


function isValidUsername(value: string) {
  return /^[a-z0-9_]{3,24}$/.test(value.trim().toLowerCase());
}

function buildProfileFromCache(cached: CachedProfileRenderModel): {
  profile: ProfileData;
  summary: ProgressSummary;
  editState: EditState;
} {
  const profile: ProfileData = {
    ...cached.profile,
  };
  const summary: ProgressSummary = {
    profile: {
      id: cached.profile.id,
      fullName: cached.profile.full_name,
      username: cached.profile.username,
      avatarUrl: cached.profile.avatar_url,
      tradition: cached.profile.tradition,
      sampradaya: cached.profile.sampradaya,
      ishtaDevata: cached.profile.ishta_devata,
      city: cached.profile.city,
      country: cached.profile.country,
      lifeStage: cached.profile.life_stage,
      appLanguage: cached.profile.app_language,
      activeSymbolId: cached.profile.active_symbol_id,
      sevaScore: cached.profile.seva_score,
    },
    completion: {
      pct: cached.summary.completion.pct,
      missing: cached.summary.completion.missing,
      coreComplete: cached.summary.completion.coreComplete,
    },
    progress: cached.summary.progress,
  };
  const editState: EditState = {
    fullName: cached.profile.full_name,
    username: cached.profile.username || cached.profile.id.replace(/-/g, '').slice(0, 10),
    sampradaya: cached.profile.sampradaya,
    ishtaDevata: cached.profile.ishta_devata,
    appLanguage: cached.profile.app_language,
  };
  return {
    profile,
    summary,
    editState,
  };
}

function profileIdentityKey(identity: ReturnType<typeof getAppIdentity>): string {
  return identity.kind === 'authenticated' ? `user:${identity.userId}` : identity.kind;
}

function isSameProfileIdentity(
  left: ReturnType<typeof getAppIdentity>,
  right: ReturnType<typeof getAppIdentity>
): boolean {
  return profileIdentityKey(left) === profileIdentityKey(right);
}

const GUEST_PROFILE_DATA: ProfileData = {
  id: 'guest',
  full_name: 'Atithi Seeker',
  username: 'atithi',
  avatar_url: null,
  tradition: 'hindu',
  sampradaya: '',
  ishta_devata: '',
  city: '',
  country: '',
  life_stage: '',
  app_language: 'en',
  active_symbol_id: null,
  seva_score: 0,
  kul_id: null,
  kul_name: null,
};

const GUEST_SUMMARY_DATA: ProgressSummary = {
  profile: {
    id: 'guest',
    fullName: 'Atithi Seeker',
    username: 'atithi',
    avatarUrl: null,
    tradition: 'hindu',
    sampradaya: '',
    ishtaDevata: '',
    city: '',
    country: '',
    lifeStage: '',
    appLanguage: 'en',
    activeSymbolId: null,
    sevaScore: 0,
  },
  completion: {
    pct: 0,
    missing: [],
  },
  progress: {
    practices: { completed: 0, total: 5 },
    streaks: { shloka: 0, bestShloka: 0, nitya: 0, bestNitya: 0 },
    pathshala: { completedLessons: 0 },
    quiz: { doneToday: false },
    highlights: {
      totalBeads: 0,
      totalRounds: 0,
      totalMinutes: 0,
      totalSessions: 0,
      topMantra: null,
      nityaDays: 0,
      pathshalaEntriesOpened: 0,
      bookmarkedVerses: 0,
    },
  },
};

const GUEST_EDIT_STATE: EditState = {
  fullName: 'Atithi Seeker',
  username: 'atithi',
  sampradaya: '',
  ishtaDevata: '',
  appLanguage: 'en',
};

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const appIdentity = useAppIdentity();

  const initialCache = useMemo(() => {
    if (appIdentity.kind === 'guest') {
      return {
        profile: GUEST_PROFILE_DATA,
        summary: GUEST_SUMMARY_DATA,
        editState: GUEST_EDIT_STATE,
      };
    }
    if (appIdentity.kind === 'authenticated') {
      const snapshot = getProfileCacheSnapshot(appIdentity);
      if (snapshot) return buildProfileFromCache(snapshot);
    }
    return null;
  }, [appIdentity]);

  const [loading, setLoading] = useState(!initialCache);
  const [loadError, setLoadError] = useState<FailureReason | null>(null);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [editVisible, setEditVisible] = useState(false);
  const [profile, setProfile] = useState<ProfileData | null>(initialCache?.profile ?? null);
  const [reportLoading, setReportLoading] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [summary, setSummary] = useState<ProgressSummary | null>(initialCache?.summary ?? null);
  const [editState, setEditState] = useState<EditState>(initialCache?.editState ?? INITIAL_EDIT);
  const [email, setEmail] = useState(appIdentity.kind === 'authenticated' ? appIdentity.email ?? '' : '');
  const [isGuest, setIsGuest] = useState(appIdentity.kind === 'guest');
  const [authGateVisible, setAuthGateVisible] = useState(false);
  const [locationSyncing, setLocationSyncing] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<any[] | null>(null);
  const [tourVisible, setTourVisible] = useState(false);
  const deletionStatus = useAccountDeletionStatus();
  const { language: deletionLanguage, setLanguage } = useLanguage();
  const updateCopy = getUpdateCopy(deletionLanguage);

  const theme = useMemo(() => themeColor(isDark), [isDark]);

  const profileShareCardRef = useRef<View>(null);
  const profileLoadGenerationRef = useRef(0);
  // F05 (docs/PERFORMANCE_RESEARCH_AND_EXECUTION_PLAN.md): Profile recorded
  // server-timing but never a route-open, so it never appeared in the
  // routes table (opens, cache-hit rate, avg/p95 duration) at all. Tracks
  // the identity key an open was already recorded for, so a background
  // refresh (post-save reload, manual retry) doesn't get double-counted
  // as a second "open" -- only the first successful load per identity is.
  const profileRouteOpenRecordedForRef = useRef<string | null>(null);

  const previousIdentityRef = useRef<string>(profileIdentityKey(appIdentity));

  useLayoutEffect(() => {
    const currentKey = profileIdentityKey(appIdentity);
    if (previousIdentityRef.current !== currentKey) {
      previousIdentityRef.current = currentKey;
      setIsGuest(appIdentity.kind === 'guest');
      setLoadError(null);
      setAvatarUploading(false);
      setSaving(false);
      setLocationSyncing(false);
      setEditVisible(false);
      if (appIdentity.kind === 'guest') {
        setProfile(GUEST_PROFILE_DATA);
        setSummary(GUEST_SUMMARY_DATA);
        setEditState(GUEST_EDIT_STATE);
        setEmail('');
        setLoading(false);
      } else if (appIdentity.kind === 'authenticated') {
        const snapshot = getProfileCacheSnapshot(appIdentity);
        if (snapshot) {
          const hydrated = buildProfileFromCache(snapshot);
          setProfile(hydrated.profile);
          setSummary(hydrated.summary);
          setEditState(hydrated.editState);
          setEmail(appIdentity.email ?? '');
          setLoading(false);
        } else {
          setProfile(null);
          setSummary(null);
          setEditState(INITIAL_EDIT);
          setEmail(appIdentity.email ?? '');
          setLoading(true);
        }
      } else {
        setProfile(null);
        setSummary(null);
        setEditState(INITIAL_EDIT);
        setEmail('');
        setLoading(true);
      }
    }
  }, [appIdentity]);

  const loadProfile = useCallback(async () => {
    const identity = appIdentity;
    const loadStartedAt = Date.now();
    const loadGeneration = ++profileLoadGenerationRef.current;
    const isCurrentLoad = () =>
      profileLoadGenerationRef.current === loadGeneration &&
      isSameProfileIdentity(getAppIdentity(), identity);
    const guest = identity.kind === 'guest';
    setIsGuest(guest);

    if (guest) {
      setEmail('');
      setProfile(GUEST_PROFILE_DATA);
      setSummary(GUEST_SUMMARY_DATA);
      setAvatarFailed(false);
      setEditState(GUEST_EDIT_STATE);
      setLoading(false);
      return;
    }

    if (identity.kind !== 'authenticated') {
      return;
    }

    const cacheIdentity: ProfileCacheIdentity = {
      kind: 'authenticated',
      userId: identity.userId,
    };

    const identityKey = `authenticated:${identity.userId}`;

    // Fast-path: If profile state is not yet hydrated, check disk cache
    const cached = getProfileCacheSnapshot(cacheIdentity) ?? (await getOrReadProfileCache(cacheIdentity));
    if (!isCurrentLoad()) return;
    if (cached) {
      const hydrated = buildProfileFromCache(cached);
      setProfile((cur) => cur ?? hydrated.profile);
      setSummary((cur) => cur ?? hydrated.summary);
      setEditState((cur) => (cur === INITIAL_EDIT ? hydrated.editState : cur));
      setEmail(identity.email ?? '');
      setLoading(false);
      if (profileRouteOpenRecordedForRef.current !== identityKey) {
        profileRouteOpenRecordedForRef.current = identityKey;
        recordRouteOpen(cacheIdentity, 'profile', { cacheHit: true, durationMs: Date.now() - loadStartedAt });
      }
    }

    // Network revalidation
    const response = await apiFetch('/api/native/progress-summary', {
      expectedUserId: identity.userId,
    });
    if (!isCurrentLoad()) return;

    const profileServerTiming = parseServerTimingHeader(response.headers.get('Server-Timing'));
    if (profileServerTiming) {
      recordServerTiming(cacheIdentity, 'profile', profileServerTiming);
    }

    if (response.status === 401) {
      // apiFetch has already performed its one shared session refresh and
      // safe replay. A second 401 is a confirmed auth failure, not a network
      // error and must not be shown as a generic profile retry screen.
      throw new ProfileLoadError('unauthorized', 'Profile session is no longer valid');
    }

    if (!response.ok) {
      throw new Error('Could not load progress summary');
    }

    const payload = (await response.json()) as ProgressSummary;
    if (!isCurrentLoad()) return;
    if (payload.profile.id !== identity.userId) {
      throw new Error('Profile response owner did not match the active account');
    }
    setSummary(payload);
    const userEmail = identity.email ?? '';
    setEmail(userEmail);

    // F10 (docs/PERFORMANCE_RESEARCH_AND_EXECUTION_PLAN.md): paint the main
    // profile as soon as the progress-summary response is in hand, instead
    // of blocking every load on a second network round-trip that exists
    // purely to fetch one relational display field (kul_id/kul_name).
    // Preserves any previously-known kul fields across this early paint
    // (e.g. a background revalidation of an already-rendered screen)
    // rather than blanking them while the lookup below is in flight; a
    // genuinely first-ever load has no prior profile and correctly shows
    // kul fields as null until the lookup resolves a few lines down.
    setProfile((cur) => ({
      id: payload.profile.id,
      full_name: payload.profile.fullName,
      username: payload.profile.username,
      avatar_url: payload.profile.avatarUrl,
      tradition: payload.profile.tradition,
      sampradaya: payload.profile.sampradaya,
      ishta_devata: payload.profile.ishtaDevata,
      city: payload.profile.city,
      country: payload.profile.country,
      life_stage: payload.profile.lifeStage,
      app_language: payload.profile.appLanguage,
      active_symbol_id: payload.profile.activeSymbolId,
      seva_score: payload.profile.sevaScore,
      kul_id: cur && cur.id === payload.profile.id ? cur.kul_id : null,
      kul_name: cur && cur.id === payload.profile.id ? cur.kul_name : null,
    }));
    setAvatarFailed(false);
    setEditState({
      fullName: payload.profile.fullName,
      username: payload.profile.username || payload.profile.id.replace(/-/g, '').slice(0, 10),
      sampradaya: payload.profile.sampradaya,
      ishtaDevata: payload.profile.ishtaDevata,
      appLanguage: payload.profile.appLanguage,
    });
    // The core progress-summary is now visible and usable. Kul enrichment
    // below is optional display metadata and must not keep a cold-load user
    // behind the full-screen loader.
    setLoading(false);
    if (profileRouteOpenRecordedForRef.current !== identityKey) {
      profileRouteOpenRecordedForRef.current = identityKey;
      recordRouteOpen(cacheIdentity, 'profile', { cacheHit: false, durationMs: Date.now() - loadStartedAt });
    }

    const { data: profileRow, error: kulError } = await supabase
      .from('profiles')
      .select('kul_id, kuls!profiles_kul_id_fkey(name)')
      .eq('id', payload.profile.id)
      .single();
    if (!isCurrentLoad()) return;

    // A failed lookup is not proof the KUL link was removed -- it would
    // otherwise silently flip an already-shown KUL to "none" (see the
    // early-paint preservation above for the identical concern while the
    // lookup is still in flight).
    if (kulError) {
      console.warn('[profile] KUL lookup unavailable', kulError);
    }
    const kulName = kulError ? undefined : getKulName((profileRow?.kuls ?? null) as KulRelation);

    const nextProfile: ProfileData = {
      id: payload.profile.id,
      full_name: payload.profile.fullName,
      username: payload.profile.username,
      avatar_url: payload.profile.avatarUrl,
      tradition: payload.profile.tradition,
      sampradaya: payload.profile.sampradaya,
      ishta_devata: payload.profile.ishtaDevata,
      city: payload.profile.city,
      country: payload.profile.country,
      life_stage: payload.profile.lifeStage,
      app_language: payload.profile.appLanguage,
      active_symbol_id: payload.profile.activeSymbolId,
      seva_score: payload.profile.sevaScore,
      kul_id: null,
      kul_name: null,
    };

    // On a failed KUL lookup, carry over whatever this same profile was
    // already showing instead of committing the "null" placeholder above --
    // same preservation the early paint above already does while the
    // lookup is in flight.
    setProfile((cur) => {
      const preserved = kulError && cur && cur.id === nextProfile.id;
      nextProfile.kul_id = preserved ? cur!.kul_id : (profileRow?.kul_id ?? null);
      nextProfile.kul_name = preserved ? cur!.kul_name : kulName ?? null;
      return nextProfile;
    });
    setAvatarFailed(false);

    if (nextProfile) {
      setEditState({
        fullName: nextProfile.full_name,
        username: nextProfile.username || nextProfile.id.replace(/-/g, '').slice(0, 10),
        sampradaya: nextProfile.sampradaya,
        ishtaDevata: nextProfile.ishta_devata,
        appLanguage: nextProfile.app_language,
      });
    }

    // Persist safe render model to cache
    void writeProfileCache(cacheIdentity, {
      profile: {
        id: nextProfile.id,
        full_name: nextProfile.full_name,
        username: nextProfile.username,
        avatar_url: nextProfile.avatar_url,
        tradition: nextProfile.tradition,
        sampradaya: nextProfile.sampradaya,
        ishta_devata: nextProfile.ishta_devata,
        city: nextProfile.city,
        country: nextProfile.country,
        life_stage: nextProfile.life_stage,
        app_language: nextProfile.app_language,
        active_symbol_id: nextProfile.active_symbol_id,
        seva_score: nextProfile.seva_score,
        kul_id: nextProfile.kul_id,
        kul_name: nextProfile.kul_name,
      },
      summary: {
        completion: {
          pct: payload.completion.pct,
          missing: payload.completion.missing,
          coreComplete: payload.completion.coreComplete,
        },
        progress: payload.progress,
      },
    });
    // Deletion cool-off state is shared with Settings and the startup prompt.
    if (appIdentity.kind === 'authenticated') void accountDeletion.refresh(appIdentity.userId);
  }, [appIdentity, router]);

  const handleCancelDeletion = useCallback(async () => {
    if (appIdentity.kind !== 'authenticated') return;
    try {
      await accountDeletion.cancel(appIdentity.userId);
      Alert.alert(accountDeletionCopy(deletionLanguage).cancelledTitle, accountDeletionCopy(deletionLanguage).cancelledBody);
    } catch (err) {
      const copy = accountDeletionCopy(deletionLanguage);
      Alert.alert(copy.cancelFailedTitle, describeFailure(err, copy.cancelFailed, deletionLanguage));
      throw err;
    }
  }, [appIdentity, deletionLanguage]);

  useEffect(() => {
    const effectIdentityKey = profileIdentityKey(appIdentity);
    const isCurrentEffect = () => profileIdentityKey(getAppIdentity()) === effectIdentityKey;
    setLoadError(null);
    fetchTraditionsCatalog().then(setCatalog).catch(() => {});
    loadProfile()
      .catch((err) => {
        if (!isCurrentEffect()) return;
        console.warn('[profile] loadProfile error', err);
        const telemetryIdentity: TelemetryIdentity =
          appIdentity.kind === 'authenticated' ? { kind: 'authenticated', userId: appIdentity.userId } : { kind: 'guest' };
        const reason = classifyProfileLoadFailure(err);
        recordRefreshFailure(telemetryIdentity, 'profile', { reason, hadCachedData: Boolean(profile) });
        if (reason === 'unauthorized') {
          router.replace('/(auth)/login');
          return;
        }
        setLoadError(reason);
      })
      .finally(() => {
        if (isCurrentEffect()) setLoading(false);
      });
    return () => {
      profileLoadGenerationRef.current += 1;
    };
  }, [appIdentity, loadProfile]);

  const streak = summary?.progress?.streaks?.shloka ?? 0;
  const progressData = summary?.progress;
  const profileCompletion = summary?.completion;
  const sampradayaLabel = profile ? getSampradayaLabel(profile.tradition) : 'Sampradaya';
  const ishtaDevataLabel = profile ? getIshtaDevataLabel(profile.tradition) : 'Ishta Devata';
  const sampradayaOptions = profile ? getSampradayasForTradition(profile.tradition, catalog) : [];
  const sampradayaMethodNote = sampradayaDateMethodNote(sampradayaOptions.find((o) => o.value === editState.sampradaya));
  const ishtaDevataOptions = profile ? ISHTA_DEVATAS_BY_TRADITION[profile.tradition] : [];

  const handleSave = async () => {
    if (!profile) return;
    const { identity, isCurrent } = captureAppIdentity();
    if (identity.kind !== 'authenticated' || identity.userId !== profile.id) return;
    const nextUsername = editState.username.trim().toLowerCase();
    if (!isValidUsername(nextUsername)) {
      Alert.alert('Check username', 'Use 3-24 lowercase letters, numbers, or underscores.');
      return;
    }
    setSaving(true);
    try {
      // tradition is locked at signup — never include it in updates, matching
      // web's ProfileClient.tsx saveProfile() (`const { tradition: _locked,
      // ... } = form`). Editing it post-onboarding would silently desync
      // tradition-dependent personalization (sacred text selection, Nitya
      // Karma step content, hero theme, festival/observance filtering)
      // across the app without re-running any of the onboarding logic that
      // normally sets those up.
      const response = await apiFetch('/api/native/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: editState.fullName.trim(),
          username: nextUsername,
          sampradaya: editState.sampradaya || null,
          ishta_devata: editState.ishtaDevata || null,
          app_language: editState.appLanguage,
        }),
        expectedUserId: profile.id,
      });

      if (!isCurrent()) return;
      if (!response.ok) throw await requestErrorFromResponse(response);

      // The profile API has already persisted this value; update shared app
      // state without issuing a duplicate profile write.
      await setLanguage(editState.appLanguage, { syncProfile: false });
      if (!isCurrent()) return;
      await loadProfile();
      if (isCurrent()) setEditVisible(false);
    } catch (error) {
      if (!isCurrent()) return;
      Alert.alert('Could not save profile', describeFailure(error, 'Could not save your profile. Please try again.', 'en', { 409: 'That username is already taken. Please choose another.' }));
    } finally {
      if (isCurrent()) setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await clearAllHomeCaches();
      await clearAllProfileCaches();
      await clearAllOnboardingDrafts();
      await exitSession(isGuest, () => router.replace('/(auth)/login'));
    } finally {
      setSigningOut(false);
    }
  };

  const updateAvatarUrl = async (avatarUrl: string | null, ownerId: string, isCurrent: () => boolean) => {
    if (!isCurrent()) return;

    const response = await apiFetch('/api/native/profile', {
      method: 'PATCH',
      body: JSON.stringify({ avatar_url: avatarUrl }),
      expectedUserId: ownerId,
    });

    if (!isCurrent() || response.ok) return;

    const apiError = await requestErrorFromResponse(response);
    if (!isCurrent()) return;
    console.warn('[profile] avatar API save failed; falling back to RLS profile update', apiError.status, apiError.apiCode);

    // The PWA still writes avatar_url directly under the user's own-row RLS
    // policy. Keep this fallback so installed native builds do not break when
    // the production API route has not deployed yet.
    const { error } = await supabase
      .from('profiles')
      .update({ avatar_url: avatarUrl })
      .eq('id', ownerId);

    if (error) {
      // Both paths failed. The codes go to the log; the person is told only that the picture could not be saved.
      console.warn('[profile] direct avatar save failed', apiError.status, error.code);
      throw new Error('avatar save failed');
    }
  };

  const pickAvatar = async () => {
    if (!profile || avatarUploading) return;
    const { identity, isCurrent } = captureAppIdentity();
    if (identity.kind !== 'authenticated' || identity.userId !== profile.id) return;
    const ownerId = identity.userId;
    setAvatarUploading(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!isCurrent()) return;
      if (!permission.granted) {
        Alert.alert('Photo access is off', 'To choose a profile picture, allow photo access for Shoonaya in Settings.', [{ text: 'Not now', style: 'cancel' }, { text: 'Open Settings', onPress: () => { void Linking.openSettings(); } }]);
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.86,
        base64: true,
      });

      if (!isCurrent()) return;
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset?.base64) throw new Error('Could not read selected image');
      if (asset.fileSize && asset.fileSize > 2 * 1024 * 1024) {
        throw new Error('Photo must be under 2 MB');
      }

      const contentType = asset.mimeType ?? 'image/jpeg';
      if (!contentType.startsWith('image/')) throw new Error('Please select an image file');
      const extension = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
      const path = `${ownerId}/avatar.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, decode(asset.base64), { contentType, upsert: true, cacheControl: '3600' });
      if (!isCurrent()) return;
      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      const publicUrl = data.publicUrl;
      await updateAvatarUrl(publicUrl, ownerId, isCurrent);
      if (!isCurrent()) return;
      const displayUrl = `${publicUrl}?t=${Date.now()}`;
      setProfile((current) => current?.id === ownerId ? { ...current, avatar_url: displayUrl } : current);
      if (identity.kind === 'authenticated') {
        const snap = getProfileCacheSnapshot(identity);
        if (snap) {
          void writeProfileCache(identity, {
            ...snap,
            profile: { ...snap.profile, avatar_url: displayUrl },
          });
        }
      }
    } catch (err) {
      if (!isCurrent()) return;
      Alert.alert('Photo update failed', describeFailure(err, 'Could not update your profile picture. Please try again.'));
    } finally {
      // The upload reads the picker's base64, never its file, so the cropped copy in the cache is finished with (AGENTS 25).
      // It is removed even when the pick was abandoned, and again at sign-out.
      removeImagePickerCopies();
      if (isCurrent()) setAvatarUploading(false);
    }
  };

  const removeAvatar = async () => {
    if (!profile || avatarUploading) return;
    const { identity, isCurrent } = captureAppIdentity();
    if (identity.kind !== 'authenticated' || identity.userId !== profile.id) return;
    const ownerId = identity.userId;
    setAvatarUploading(true);
    try {
      const path = resolveAvatarPath(profile.avatar_url);
      await updateAvatarUrl(null, ownerId, isCurrent);
      if (!isCurrent()) return;
      if (path) {
        await supabase.storage.from('avatars').remove([path]);
      }
      if (!isCurrent()) return;
      setProfile((current) => current?.id === ownerId ? { ...current, avatar_url: null } : current);
      if (identity.kind === 'authenticated') {
        const snap = getProfileCacheSnapshot(identity);
        if (snap) {
          void writeProfileCache(identity, {
            ...snap,
            profile: { ...snap.profile, avatar_url: null },
          });
        }
      }
    } catch (err) {
      if (!isCurrent()) return;
      Alert.alert('Photo removal failed', describeFailure(err, 'Could not remove your profile picture. Please try again.'));
    } finally {
      if (isCurrent()) setAvatarUploading(false);
    }
  };

  const openAvatarActions = async () => {
    if (!profile || avatarUploading) return;
    const access = await ImagePicker.getMediaLibraryPermissionsAsync().catch(() => null);
    if (!shouldOfferAvatarMenu(Boolean(profile.avatar_url), access?.status ?? null)) { void pickAvatar(); return; }
    Alert.alert('Profile picture', 'Choose how your public profile photo should appear.', [
      { text: 'Choose photo', onPress: () => { void pickAvatar(); } },
      { text: 'Remove photo', style: 'destructive', onPress: () => { void removeAvatar(); } },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const inviteCode = useMemo(() => profile ? profile.id.replace(/-/g, '').slice(0, 8).toUpperCase() : '', [profile]);
  const inviteLink = profile ? `${API_BASE}/invite/${inviteCode.toLowerCase()}` : API_BASE;
  const pathLabel = profile ? `${TRADITION_META[profile.tradition].label.toUpperCase()} PATH` : 'SHOONAYA PATH';

  const copyInvite = async () => {
    await Clipboard.setStringAsync(inviteLink);
    Alert.alert('Copied', 'Your invite link is copied to clipboard.');
  };

  const shareInviteLink = async () => {
    try {
      await Sharing.shareAsync(API_BASE, { dialogTitle: 'Share Shoonaya' });
    } catch {
      Alert.alert('Error', 'Could not open the share sheet.');
    }
  };

  const updateLocation = async () => {
    if (!profile || locationSyncing) return;
    const { identity, isCurrent } = captureAppIdentity();
    if (identity.kind !== 'authenticated' || identity.userId !== profile.id) return;
    setLocationSyncing(true);
    setLocationError(null);
    const result = await requestAndSyncDeviceLocation(profile.id);
    if (!isCurrent()) return;
    if (result.ok) {
      setProfile((current) => (current?.id === identity.userId ? { ...current, city: result.city } : current));
      const snapshot = getProfileCacheSnapshot(identity);
      if (snapshot) void writeProfileCache(identity, { ...snapshot, profile: { ...snapshot.profile, city: result.city } });
    } else {
      setLocationError(result.reason);
    }
    setLocationSyncing(false);
  };

  const shareProfileCard = async () => {
    if (!profile || shareLoading) return;
    setShareLoading(true);
    try {
      const firstName = profile.full_name.trim().split(' ')[0] || 'Seeker';
      const parts: string[] = [];
      if (streak > 0) parts.push(`${streak}-day streak`);
      if (profile.seva_score > 0) parts.push(`${profile.seva_score} Seva`);
      const metricsStr = parts.length > 0 ? ` I have ${parts.join(' and ')}.` : '';
      const fallbackMessage = `${firstName} is on a spiritual journey on Shoonaya.${metricsStr} Join me.`;

      await shareCapturedShoonayaCard(profileShareCardRef, {
        fileName: 'shoonaya-journey-card.png',
        dialogTitle: 'Share your practice',
        fallbackMessage,
      });
    } finally {
      setShareLoading(false);
    }
  };

  const downloadReport = async () => {
    if (reportLoading) return;
    setReportLoading(true);
    try {
      const res = await apiFetch('/api/user/report');
      if (!res.ok) throw new Error('Could not generate report');
      const data = await res.json();
      
      const tradition = data.profile?.tradition ?? 'hindu';
      const tEmoji = TRADITION_META[tradition as Tradition]?.emoji ?? '🙏';

      const formatMins = (m: number) => m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
      const heatmap = Array.isArray(data.heatmap) ? (data.heatmap as ReportHeatmapDay[]) : [];
      const heatmapHtml = heatmap.map((day) => {
        const nityaCount = day.nitya ?? 0;
        const level = nityaCount >= 7 ? COLORS.brandGoldLight : nityaCount > 0 ? COLORS.brandSoftLight : day.japa ? COLORS.dangerBg : COLORS.borderLight;
        return `<div title="${day.date ?? ''}" style="width:18px;height:18px;border-radius:4px;background:${level}"></div>`;
      }).join('');
      const mantrasHtml = (data.japa?.top_mantras ?? []).map(([name, count]: [string, number]) =>
        `<li>${name} — <strong>${count}</strong> session${count !== 1 ? 's' : ''}</li>`
      ).join('');

      const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>Sadhana Report – ${data.profile?.name}</title>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: ${COLORS.creamBg}; color: ${COLORS.ink}; padding: 24px; max-width: 720px; margin: 0 auto; }
  h1 { font-size: 24px; font-weight: 700; color: ${COLORS.heroBgDark}; }
  h2 { font-size: 15px; font-weight: 700; color: ${COLORS.brandPrimaryStrongLight}; margin-bottom: 10px; text-transform: uppercase; letter-spacing: 0.06em; }
  .card { background: ${COLORS.cardBgLight}; border-radius: 16px; padding: 18px; margin-bottom: 16px; border: 1px solid ${COLORS.borderSoftLight}; box-shadow: 0 1px 4px ${COLORS.borderSoftLight}; }
  .meta { font-size: 13px; color: ${COLORS.textDimLight}; margin-top: 4px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  .stat { text-align: center; padding: 12px; background: ${COLORS.homeRaisedLight}; border-radius: 12px; border: 1px solid ${COLORS.homeBorderSoftLight}; }
  .stat .num { font-size: 28px; font-weight: 800; color: ${COLORS.brandPrimaryStrongLight}; }
  .stat .label { font-size: 11px; color: ${COLORS.textDimLight}; margin-top: 3px; }
  .heatmap { display: flex; flex-wrap: wrap; gap: 3px; }
  ul { padding-left: 18px; font-size: 14px; line-height: 2; }
  .badge { display: inline-block; background: ${COLORS.brandSoftLight}; color: ${COLORS.brandPrimaryStrongLight}; border-radius: 999px; padding: 2px 10px; font-size: 12px; font-weight: 600; margin-left: 8px; }
  .footer { text-align: center; font-size: 11px; color: ${COLORS.textDimLight}; margin-top: 24px; }
</style>
</head>
<body>
<div style="margin-bottom:20px">
  <h1>${tEmoji} Sadhana Report</h1>
  <p class="meta">${data.profile?.name} · ${data.period?.from} to ${data.period?.to}</p>
</div>

<div class="card">
  <h2>Japa</h2>
  <div class="grid">
    <div class="stat"><div class="num">${data.japa?.sessions ?? 0}</div><div class="label">Sessions</div></div>
    <div class="stat"><div class="num">${data.japa?.total_malas ?? 0}</div><div class="label">Malas (108 beads)</div></div>
    <div class="stat"><div class="num">${formatMins(data.japa?.duration_minutes ?? 0)}</div><div class="label">Time in Japa</div></div>
  </div>
  ${mantrasHtml ? '<ul style="margin-top:12px">' + mantrasHtml + '</ul>' : ''}
</div>

<div class="card">
  <h2>Nitya Karma</h2>
  <div class="grid">
    <div class="stat"><div class="num">${data.nitya?.active_days ?? 0}</div><div class="label">Active days</div></div>
    <div class="stat"><div class="num">${data.nitya?.full_days ?? 0}</div><div class="label">Full sequences</div></div>
    <div class="stat"><div class="num">${data.nitya?.current_streak ?? 0}</div><div class="label">Current streak</div></div>
  </div>
  <p style="font-size:13px;color:${COLORS.textDimLight};margin-top:10px">Longest streak in period: <strong>${data.nitya?.longest_streak ?? 0} days</strong></p>
</div>

<div class="card">
  <h2>30-Day Heatmap</h2>
  <div class="heatmap">${heatmapHtml}</div>
  <div style="display:flex;gap:16px;margin-top:10px;font-size:11px;color:${COLORS.textDimLight}">
    <span><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${COLORS.brandGoldLight};margin-right:4px;vertical-align:middle"></span>Full Nitya</span>
    <span><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${COLORS.brandSoftLight};margin-right:4px;vertical-align:middle"></span>Partial Nitya</span>
    <span><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${COLORS.dangerBg};margin-right:4px;vertical-align:middle"></span>Japa only</span>
  </div>
</div>

<div class="card">
  <h2>Community</h2>
  <div class="grid">
    <div class="stat"><div class="num">${data.community?.posts ?? 0}</div><div class="label">Posts</div></div>
    <div class="stat"><div class="num">${data.community?.threads ?? 0}</div><div class="label">Discussions started</div></div>
  </div>
</div>

<div class="footer">Generated by Shoonaya</div>
</body>
</html>`;

      // The report is a personal practice record. It goes through the private-export helper so the copy lives in one cache
      // directory and is removed at sign-out and on an account switch (AGENTS 25). Nothing is written when sharing is unavailable.
      if (!(await sharePrivateExport(SADHANA_REPORT_NAME, html))) {
        Alert.alert('Sharing not available', 'Your device does not support saving or sharing this file.');
      }
    } catch {
      Alert.alert('Error', 'Could not generate report.');
    } finally {
      setReportLoading(false);
    }
  };

  // Stage 0 baseline measurement: this blocking gate is `loading || !profile`,
  // so hadUsableData only becomes true in the one case worth measuring --
  // loading flips back to true while a previously-loaded `profile` is still
  // in state, which would mean this screen is re-hiding content it already
  // has. Code reading says that should never happen (setLoading(true) is
  // always paired with setProfile(null) at every call site in this file);
  // this records the real rate instead of trusting that reading.
  const isProfileBlockingScreenShown = loading || !profile;
  const profileFailureCopy = loadError ? getProfileFailureCopy(loadError) : null;
  const profileLoaderShownAtRef = useRef<number | null>(null);
  const profileLoaderHadUsableDataRef = useRef(false);
  useEffect(() => {
    if (isProfileBlockingScreenShown) {
      if (profileLoaderShownAtRef.current === null) {
        profileLoaderShownAtRef.current = Date.now();
        profileLoaderHadUsableDataRef.current = loading && Boolean(profile);
      }
      return;
    }
    const shownAt = profileLoaderShownAtRef.current;
    if (shownAt === null) return;
    profileLoaderShownAtRef.current = null;
    const telemetryIdentity: TelemetryIdentity =
      appIdentity.kind === 'authenticated' ? { kind: 'authenticated', userId: appIdentity.userId } : { kind: 'guest' };
    recordLoaderShown(telemetryIdentity, 'profile', {
      hadUsableData: profileLoaderHadUsableDataRef.current,
      durationMs: Date.now() - shownAt,
    });
  }, [isProfileBlockingScreenShown, loading, profile, appIdentity]);

  if (loading || !profile) {
    return (
      <Screen style={{ backgroundColor: theme.bg }}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          {loadError ? (
            <EmptyState
              icon="wifi-off"
              title={profileFailureCopy?.title ?? 'Could not load profile'}
              subtitle={profileFailureCopy?.subtitle ?? 'Check your connection, then try again.'}
              ctaLabel={profileFailureCopy?.ctaLabel ?? 'Retry'}
              onCta={() => {
                setLoading(true);
                setLoadError(null);
                loadProfile()
                  .catch((error) => {
                    const reason = classifyProfileLoadFailure(error);
                    if (reason === 'unauthorized') {
                      router.replace('/(auth)/login');
                      return;
                    }
                    const retryIdentity = getAppIdentity();
                    const telemetryIdentity: TelemetryIdentity =
                      retryIdentity.kind === 'authenticated'
                        ? { kind: 'authenticated', userId: retryIdentity.userId }
                        : { kind: 'guest' };
                    recordRefreshFailure(telemetryIdentity, 'profile', {
                      reason,
                      hadCachedData: Boolean(profile),
                    });
                    setLoadError(reason);
                  })
                  .finally(() => setLoading(false));
              }}
            />
          ) : (
            <SacredLoader
              icon="profile"
              title="Reflecting Sacred Profile"
              subtitle="Retrieving your spiritual milestones and sadhana..."
            />
          )}
        </View>
      </Screen>
    );
  }

  const traditionMeta = TRADITION_META[profile.tradition];
  const initials = profile.full_name.trim().slice(0, 1).toUpperCase() || 'S';
  const username = profile.username || profile.id.replace(/-/g, '').slice(0, 10);
  const spiritualLevel = getSpiritualLevel(profile.seva_score);
  const levelPct = spiritualLevel.next > spiritualLevel.current
    ? Math.max(0.08, Math.min(1, spiritualLevel.current / spiritualLevel.next))
    : 1;
  const nextLevelLabel = spiritualLevel.next > spiritualLevel.current ? spiritualLevel.next : spiritualLevel.current;
  const lifeStageLabel = profile.life_stage ? (LIFE_STAGE_LABELS[profile.life_stage] ?? profile.life_stage) : 'Ashrama';
  const highlights = progressData?.highlights;
  const avatarSource = profile.avatar_url
    ? { uri: profile.avatar_url.startsWith('http') ? profile.avatar_url : `${API_BASE}${profile.avatar_url}` }
    : null;
  const displayAvatarSource = avatarFailed ? null : avatarSource;

  return (
    <Screen style={{ backgroundColor: theme.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 0, paddingBottom: insets.bottom + NAV_BAR_CLEARANCE, gap: 12 }}
        onScroll={navScrollHandler}
        scrollEventThrottle={16}
      >
        <LinearGradient
          colors={isDark
            ? [COLORS.homeHeroDark, COLORS.cardBgDark, theme.bg]
            : [COLORS.homeHeroLight, COLORS.cardBgLight, theme.bg]}
          start={{ x: 0.08, y: 0 }}
          end={{ x: 0.95, y: 1 }}
          style={{
            marginHorizontal: -18,
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 22,
            alignItems: 'center',
            gap: 10,
          }}
        >
          <PressableSurface
            haptic="selection"
            accessibilityLabel="Open settings"
            onPress={() => router.push('/settings')}
            style={{
              position: 'absolute',
              top: 16,
              right: 18,
              width: 48,
              height: 48,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: theme.premiumBorder,
              backgroundColor: theme.glass,
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: isDark ? SHADOWS.sm.dark : SHADOWS.sm.light,
              zIndex: 2,
            }}
          >
            <Feather name="settings" size={20} color={theme.text} />
          </PressableSurface>

          <View style={{ width: 108, height: 108, alignItems: 'center', justifyContent: 'center' }}>
            <LinearGradient
              colors={[theme.brand, theme.premiumBorder, theme.brand]}
              start={{ x: 0.05, y: 0.1 }}
              end={{ x: 1, y: 1 }}
              style={{
                position: 'absolute',
                width: 106,
                height: 106,
                borderRadius: 53,
                opacity: isDark ? 0.88 : 1,
              }}
            />
            <View
              style={{
                width: 94,
                height: 94,
                borderRadius: 47,
                backgroundColor: theme.card,
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                borderWidth: 2,
                borderColor: theme.accent,
              }}
            >
              {displayAvatarSource ? (
                <Image
                  source={displayAvatarSource}
                  style={{ width: 94, height: 94 }}
                  contentFit="cover"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <Text style={{ color: theme.brand, fontFamily: FONTS.serifBold, fontSize: 38 }}>{initials}</Text>
              )}
            </View>
            <PressableSurface
              haptic="selection"
              accessibilityLabel="Change profile picture"
              onPress={() => {
                if (isGuest) {
                  setAuthGateVisible(true);
                  return;
                }
                void openAvatarActions();
              }}
              disabled={avatarUploading}
              style={{
                position: 'absolute',
                right: -2,
                bottom: 0,
                width: 42,
                height: 42,
                borderRadius: 15,
                backgroundColor: theme.brand,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 2,
                borderColor: theme.bg,
                boxShadow: isDark ? SHADOWS.md.dark : SHADOWS.md.light,
              }}
            >
              {avatarUploading ? (
                <ActivityIndicator color={COLORS.ink} size="small" />
              ) : (
                <Feather name="camera" size={20} color={COLORS.ink} />
              )}
            </PressableSurface>
          </View>

          {/* Tradition Identifier Pill */}
          <View
            accessibilityLabel={`Spiritual tradition: ${traditionMeta.label}`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 12,
              paddingVertical: 5,
              borderRadius: RADII.pill,
              backgroundColor: theme.accent,
              borderWidth: 1,
              borderColor: theme.premiumBorder,
              marginTop: -6,
            }}
          >
            <Text style={{ fontSize: 13 }}>{traditionMeta.symbol}</Text>
            <Text style={{ ...TYPE.chip, color: theme.brand }}>
              {traditionMeta.label}
            </Text>
          </View>

          <View style={{ alignItems: 'center', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text
                numberOfLines={2}
                style={{ ...TYPE.display, fontSize: 30, lineHeight: 36, color: theme.text, textAlign: 'center', maxWidth: 270 }}
              >
                {profile.full_name}
              </Text>
              <PressableSurface
                haptic="selection"
                accessibilityLabel="Edit profile"
                onPress={() => {
                  if (isGuest) {
                    setAuthGateVisible(true);
                    return;
                  }
                  setEditVisible(true);
                }}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 15,
                  borderWidth: 1,
                  borderColor: theme.premiumBorder,
                  backgroundColor: theme.glass,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Feather name="edit-3" size={18} color={theme.brand} />
              </PressableSurface>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
              <PressableSurface
                haptic="selection"
                accessibilityLabel="Edit username"
                onPress={() => {
                  if (isGuest) {
                    setAuthGateVisible(true);
                    return;
                  }
                  setEditVisible(true);
                }}
                style={{ minHeight: 44, justifyContent: 'center' }}
              >
                <Text style={{ ...TYPE.label, color: theme.brand, textTransform: 'uppercase', letterSpacing: 1.2 }}>@{username}</Text>
              </PressableSurface>
            </View>
            <View
              style={{
                borderRadius: 999,
                borderWidth: 1,
                borderColor: theme.premiumBorder,
                backgroundColor: theme.accent,
                paddingHorizontal: 18,
                paddingVertical: 8,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Text style={{ fontSize: 18 }}>{traditionMeta.emoji}</Text>
              <Text style={{ ...TYPE.label, color: theme.brand }}>
                {spiritualLevel.label} · {spiritualLevel.sanskrit}
              </Text>
            </View>
            <View style={{ width: 250, gap: 5, alignItems: 'center' }}>
              <View style={{ width: '100%', height: 3, borderRadius: 999, backgroundColor: theme.borderSoft, overflow: 'hidden' }}>
                <View style={{ width: `${levelPct * 100}%`, height: 3, borderRadius: 999, backgroundColor: theme.brand }} />
              </View>
              <Text style={{ ...TYPE.caption, color: theme.brand }}>
                {profile.seva_score} / {nextLevelLabel} Seva to {spiritualLevel.next > spiritualLevel.current ? spiritualLevel.label === 'Jigyasu' ? 'Shishya' : 'Acharya' : spiritualLevel.label}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {deletionStatus?.isDeleting && (
          <AccountDeletionBanner
            purgeAfter={deletionStatus.purgeAfter}
            daysRemaining={deletionStatus.daysRemaining}
            onCancelDeletion={handleCancelDeletion}
          />
        )}

        {isGuest ? (
          <Card
            elevated
            tone="auto"
            style={{
              backgroundColor: theme.card,
              borderColor: COLORS.brandGoldLight,
              borderWidth: 1,
              padding: 20,
              gap: 12,
              borderRadius: 24,
              boxShadow: isDark ? SHADOWS.md.dark : SHADOWS.md.light,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Feather name="shield" size={24} color={COLORS.brandGold} />
              <Text style={{ fontFamily: FONTS.serifBold, fontSize: 18, color: theme.text }}>
                Join Shoonaya
              </Text>
            </View>
            <Text style={{ fontFamily: FONTS.sans, fontSize: 14, color: theme.dim, lineHeight: 20 }}>
              Sign in to save your sadhana, join Mandali, and earn Seva awards.
            </Text>
            <PressableSurface
              haptic="selection"
              onPress={async () => {
                await setGuestMode(false);
                router.replace('/(auth)/login');
              }}
              style={{
                borderRadius: 16,
                backgroundColor: theme.brand,
                paddingVertical: 12,
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 6,
              }}
            >
              <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 14.5, color: COLORS.ink }}>
                Sign In / Sign Up
              </Text>
            </PressableSurface>
          </Card>
        ) : null}

        <PressableSurface
          accessibilityLabel={profile.kul_id ? `Open ${profile.kul_name || 'Kutumb'}` : 'Create or join your Kutumb'}
          onPress={() => router.push('/kul' as Href)}
          haptic="selection"
          style={{
            minHeight: 82,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: theme.premiumBorder,
            backgroundColor: theme.card,
            paddingHorizontal: 16,
            paddingVertical: 13,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: theme.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="home" size={22} color={theme.brand} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ ...TYPE.cardHeading, color: theme.text }}>{profile.kul_name || 'Kutumb (कुटुम्ब)'}</Text>
            <Text style={{ ...TYPE.caption, color: theme.dim }}>{profile.kul_id ? 'Open your private family circle' : 'Create or join a family circle'}</Text>
          </View>
          <Feather name="chevron-right" size={20} color={theme.dim} />
        </PressableSurface>

        <View style={{ gap: 10, paddingHorizontal: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <Text style={{ ...TYPE.section, color: theme.text }}>Practice</Text>
            <PressableSurface haptic="selection" onPress={() => router.push('/my-progress')} accessibilityLabel="View all progress" style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ ...TYPE.label, color: theme.brand }}>View progress</Text>
            </PressableSurface>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[
              { label: 'Beads', value: String(highlights?.totalBeads ?? 0) },
              { label: 'Rounds', value: String(highlights?.totalRounds ?? 0) },
              { label: 'Streak', value: `${streak} days` },
            ].map((item) => (
              <PressableSurface
                key={item.label}
                haptic="selection"
                accessibilityLabel={`${item.label}: ${item.value}`}
                onPress={() => isGuest ? setAuthGateVisible(true) : router.push('/my-progress')}
                style={{
                  flex: 1,
                  minWidth: 0,
                  minHeight: 72,
                  borderRadius: 14,
                  backgroundColor: theme.brandSoft,
                  paddingHorizontal: 10,
                  paddingVertical: 10,
                  justifyContent: 'center',
                  gap: 3,
                }}
              >
                <Text numberOfLines={1} style={{ color: theme.text, fontFamily: FONTS.sansSemiBold, fontSize: 18 }}>{item.value}</Text>
                <Text numberOfLines={1} style={{ ...TYPE.caption, color: theme.dim }}>{item.label}</Text>
              </PressableSurface>
            ))}
          </View>
          <Text style={{ ...TYPE.caption, color: theme.dim }}>
            {progressData?.practices.completed ?? 0}/{progressData?.practices.total ?? 0} practices today · {formatMinutes(highlights?.totalMinutes ?? 0)} in practice
          </Text>
        </View>

        {profileCompletion?.suggestions && profileCompletion.suggestions.length > 0 ? (
          <PressableSurface
            haptic="selection"
            accessibilityLabel="Complete personalisation in Settings"
            onPress={() => router.push('/settings/personalisation')}
            style={{
              minHeight: 68,
              borderRadius: 16,
              backgroundColor: theme.brandSoft,
              paddingHorizontal: 16,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <Feather name="sliders" size={19} color={theme.brand} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ ...TYPE.label, color: theme.text }}>Complete your profile</Text>
              <Text style={{ ...TYPE.caption, color: theme.dim }}>{profileCompletion.suggestions.length} optional details remaining</Text>
            </View>
            <Feather name="chevron-right" size={20} color={theme.brand} />
          </PressableSurface>
        ) : null}

        <PressableSurface
          haptic="selection"
          accessibilityLabel="Dharmic Name Story"
          onPress={() => router.push('/name-story' as any)}
          style={{
            minHeight: 68,
            borderRadius: 16,
            backgroundColor: theme.glass,
            borderWidth: 1,
            borderColor: theme.borderSoft,
            paddingHorizontal: 14,
            paddingVertical: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: theme.brandSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Feather name="book-open" size={20} color={theme.brand} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ ...TYPE.label, color: theme.text }}>
              {profile.full_name ? `${profile.full_name}'s Name Story` : 'Dharmic Name Story'}
            </Text>
            <Text style={{ ...TYPE.caption, color: theme.dim }}>
              Sacred meaning, root sound & custom name mantra
            </Text>
          </View>
          <Feather name="chevron-right" size={20} color={theme.dim} />
        </PressableSurface>

        <PressableSurface
          haptic="selection"
          accessibilityLabel={deletionLanguage === 'hi' ? 'शून्या की झलक देखें' : 'Tour Shoonaya'}
          onPress={() => setTourVisible(true)}
          style={{
            minHeight: 68,
            borderRadius: 16,
            backgroundColor: theme.glass,
            borderWidth: 1,
            borderColor: theme.borderSoft,
            paddingHorizontal: 14,
            paddingVertical: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: theme.brandSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Feather name="compass" size={20} color={theme.brand} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ ...TYPE.label, color: theme.text, lineHeight: 20 }}>
              {deletionLanguage === 'hi' ? 'शून्या की झलक देखें' : 'Tour Shoonaya'}
            </Text>
            <Text style={{ ...TYPE.caption, color: theme.dim, lineHeight: 16 }}>
              {deletionLanguage === 'hi'
                ? 'पंचांग, जप, भक्ति और कुटुम्ब का दृश्य परिचय'
                : 'Visual tour of Panchang, Japa, Bhakti & Kutumb'}
            </Text>
          </View>
          <Feather name="chevron-right" size={20} color={theme.dim} />
        </PressableSurface>

        <PressableSurface
          haptic="selection"
          accessibilityLabel={profile.city ? `Location: ${profile.city}. Tap to update.` : 'Set your location'}
          onPress={() => { void updateLocation(); }}
          style={{
            minHeight: 68,
            borderRadius: 16,
            backgroundColor: theme.glass,
            paddingHorizontal: 14,
            paddingVertical: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: theme.brandSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Feather name="map-pin" size={20} color={theme.dim} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ ...TYPE.caption, color: theme.dim }}>Location</Text>
            <Text style={{ ...TYPE.label, color: theme.text }}>
              {profile.city || 'Not set'}
            </Text>
            <Text numberOfLines={1} style={{ ...TYPE.caption, color: locationError ? COLORS.danger : theme.dim }}>
              {locationError ?? 'Used for accurate Panchang & sunrise times'}
            </Text>
          </View>
          {locationSyncing ? (
            <ActivityIndicator color={theme.brand} />
          ) : (
            <Feather name="crosshair" size={22} color={theme.text} />
          )}
        </PressableSurface>

        <Card tone="auto" style={{ backgroundColor: theme.card, borderColor: theme.border, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 16,
                backgroundColor: theme.brandSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Feather name="user-plus" size={19} color={theme.brand} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ ...TYPE.label, color: theme.text }}>Bring someone to the path</Text>
              <Text style={{ ...TYPE.caption, color: theme.dim }}>Share Shoonaya with friends or family</Text>
            </View>
            <PressableSurface
              haptic="selection"
              accessibilityLabel="Invite someone to Shoonaya"
              onPress={() => { void shareInviteLink(); }}
              style={{
                minHeight: 40,
                borderRadius: 14,
                backgroundColor: theme.brand,
                paddingHorizontal: 16,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Feather name="share-2" size={16} color={isDark ? COLORS.darkBg : COLORS.ink} />
              <Text style={{ ...TYPE.label, color: isDark ? COLORS.darkBg : COLORS.ink }}>Invite</Text>
            </PressableSurface>
          </View>
          <View style={{ height: 1, backgroundColor: theme.borderSoft }} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <PressableSurface
              haptic="selection"
              accessibilityLabel="Share journey card"
              onPress={() => { void shareProfileCard(); }}
              disabled={shareLoading}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: theme.borderSoft,
                backgroundColor: theme.glass,
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 7,
              }}
            >
              <Feather name="share-2" size={16} color={theme.text} />
              <Text style={{ ...TYPE.label, color: theme.text }}>Share card</Text>
            </PressableSurface>
            <PressableSurface
              haptic="selection"
              accessibilityLabel="Copy profile invite link"
              onPress={() => { void copyInvite(); }}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: theme.premiumBorder,
                backgroundColor: theme.brandSoft,
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 7,
              }}
            >
              <Feather name="link" size={16} color={theme.brand} />
              <Text style={{ ...TYPE.label, color: theme.brand }}>Copy link</Text>
            </PressableSurface>
          </View>
        </Card>

        <Card tone="auto" style={{ backgroundColor: theme.card, borderColor: theme.border, gap: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={{ ...TYPE.body, color: theme.dim }}>{isGuest ? 'Session mode' : 'Connected email'}</Text>
              <Text numberOfLines={2} style={{ ...TYPE.cardHeading, color: theme.text }}>
                {isGuest ? 'Atithi (Guest)' : (email || 'Email unavailable')}
              </Text>
            </View>
            <PressableSurface
              haptic="selection"
              accessibilityLabel={isGuest ? 'Exit Atithi mode' : 'Sign out'}
              onPress={() => { void handleSignOut(); }}
              disabled={signingOut}
              style={{
                width: 54,
                height: 54,
                borderRadius: 20,
                borderWidth: 1,
                borderColor: COLORS.dangerBorder,
                backgroundColor: COLORS.dangerBg,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {signingOut ? <ActivityIndicator color={COLORS.danger} /> : <Feather name="log-out" size={22} color={COLORS.danger} />}
            </PressableSurface>
          </View>
          <View style={{ height: 1, backgroundColor: theme.borderSoft }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ ...TYPE.body, color: theme.dim }}>Official communication</Text>
              <Text numberOfLines={1} style={{ ...TYPE.cardHeading, color: theme.brand }}>
                {OFFICIAL_EMAIL}
              </Text>
            </View>
            <PressableSurface
              haptic="selection"
              accessibilityLabel="Contact official support"
              onPress={() => { void Linking.openURL(SOCIAL_LINKS.email); }}
              style={{
                minHeight: 44,
                paddingHorizontal: 16,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: theme.borderSoft,
                backgroundColor: theme.brandSoft,
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 6,
              }}
            >
              <Feather name="mail" size={16} color={theme.brand} />
              <Text style={{ ...TYPE.label, color: theme.brand }}>Contact</Text>
            </PressableSurface>
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <PressableSurface
              haptic="selection"
              accessibilityLabel="Download Sadhana report"
              onPress={() => { void downloadReport(); }}
              disabled={reportLoading}
              style={{
                flex: 1,
                minHeight: 56,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: theme.borderSoft,
                backgroundColor: theme.glass,
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 9,
              }}
            >
              {reportLoading ? <ActivityIndicator color={theme.brand} /> : <Feather name="download" size={18} color={theme.brand} />}
              <Text style={{ ...TYPE.label, color: theme.text }}>Report</Text>
            </PressableSurface>
          </View>
        </Card>

        <View style={{ marginTop: 24, alignItems: 'center', gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <PressableSurface haptic="selection" style={{ minHeight: 0 }} onPress={async () => {
              const url = `${API_BASE}/terms`;
              try {
                const canOpen = await Linking.canOpenURL(url);
                if (!canOpen) throw new Error('Cannot open URL');
                await Linking.openURL(url);
              } catch {
                Alert.alert('Error', 'Could not open Terms of Service.');
              }
            }}>
              <Text style={{ ...TYPE.chip, color: theme.dim, textTransform: 'uppercase', letterSpacing: 1 }}>Terms</Text>
            </PressableSurface>
            <PressableSurface haptic="selection" style={{ minHeight: 0 }} onPress={async () => {
              const url = `${API_BASE}/privacy`;
              try {
                const canOpen = await Linking.canOpenURL(url);
                if (!canOpen) throw new Error('Cannot open URL');
                await Linking.openURL(url);
              } catch {
                Alert.alert('Error', 'Could not open Privacy Policy.');
              }
            }}>
              <Text style={{ ...TYPE.chip, color: theme.dim, textTransform: 'uppercase', letterSpacing: 1 }}>Privacy</Text>
            </PressableSurface>
            <PressableSurface haptic="selection" style={{ minHeight: 0 }} onPress={async () => {
              try {
                const canOpen = await Linking.canOpenURL(SOCIAL_LINKS.email);
                if (canOpen) {
                  await Linking.openURL(SOCIAL_LINKS.email);
                  return;
                }
              } catch {
                // fallback to web contact page
              }
              try {
                await Linking.openURL(`${API_BASE}/contact`);
              } catch {
                Alert.alert('Contact', `You can reach the Shoonaya team at ${OFFICIAL_EMAIL}`);
              }
            }}>
              <Text style={{ ...TYPE.chip, color: theme.dim, textTransform: 'uppercase', letterSpacing: 1 }}>Contact</Text>
            </PressableSurface>
          </View>
          <Text style={{ ...TYPE.caption, color: theme.dim }}>Shoonaya · Find your infinity</Text>
          <Text style={{ ...TYPE.caption, fontSize: 11, color: theme.dim, opacity: 0.65 }}>{APP_VERSION_LABEL}</Text>
          <PressableSurface
            accessibilityLabel={updateCopy.checkAction}
            accessibilityRole="button"
            accessibilityState={{ disabled: checkingUpdates, busy: checkingUpdates }}
            disabled={checkingUpdates}
            onPress={async () => {
              if (checkingUpdates) return;
              setCheckingUpdates(true);
              try {
                await performManualUpdateCheck();
              } finally {
                setCheckingUpdates(false);
              }
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingVertical: 6,
              paddingHorizontal: 12,
              borderRadius: RADII.pill,
              backgroundColor: theme.cardSoft,
              borderWidth: 1,
              borderColor: theme.borderSoft,
              marginTop: 4,
            }}
          >
            {checkingUpdates
              ? <ActivityIndicator size="small" color={theme.brand} />
              : <Feather name="refresh-cw" size={11} color={theme.brand} />}
            <Text style={{ ...TYPE.caption, fontSize: 11, color: theme.brand, fontWeight: '600' }}>
              {checkingUpdates ? updateCopy.checkingAction : updateCopy.checkAction}
            </Text>
          </PressableSurface>
        </View>
      </ScrollView>

      <Modal visible={editVisible} transparent animationType="slide" onRequestClose={() => setEditVisible(false)}>
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: COLORS.celebrationScrim, justifyContent: 'flex-end', paddingTop: insets.top }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{ flexGrow: 0 }}
            contentContainerStyle={{
              backgroundColor: theme.card,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: 20,
              paddingBottom: Math.max(insets.bottom, 20),
              gap: 14,
            }}
          >
            <Text style={{ color: theme.text, fontFamily: FONTS.serifBold, fontSize: 26 }}>Edit profile</Text>

            <TextInput
              value={editState.fullName}
              onChangeText={(fullName) => setEditState((current) => ({ ...current, fullName }))}
              placeholder="Name"
              placeholderTextColor={theme.dim}
              style={{
                borderRadius: 16,
                borderWidth: 1,
                borderColor: theme.border,
                backgroundColor: theme.bg,
                paddingHorizontal: 14,
                paddingVertical: 12,
                color: theme.text,
                fontFamily: FONTS.sans,
              }}
            />

            <View style={{ gap: 6 }}>
              <TextInput
                value={editState.username}
                onChangeText={(value) => setEditState((current) => ({
                  ...current,
                  username: value.trim().toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9_]/g, ''),
                }))}
                placeholder="Username"
                placeholderTextColor={theme.dim}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={24}
                style={{
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: theme.border,
                  backgroundColor: theme.bg,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  color: theme.text,
                  fontFamily: FONTS.sans,
                }}
              />
              <Text style={{ ...TYPE.caption, color: theme.dim }}>
                3-24 letters, numbers, or underscores. Shown as @{editState.username || 'username'}.
              </Text>
            </View>

            {/* Tradition — locked. Matches web's ProfileClient.tsx: chosen once
                at onboarding, never editable afterward (drives sacred text
                selection, Nitya Karma content, hero theme, and festival
                filtering app-wide, so silently changing it post-onboarding
                would desync personalization the rest of the app assumes is
                stable). Read-only display, not a Pressable — no tap target
                to avoid implying it can be changed here. */}
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ color: theme.dim, fontFamily: FONTS.sansMedium, fontSize: 12 }}>Spiritual tradition</Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: theme.border,
                    backgroundColor: theme.bg,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                  }}
                >
                  <Feather name="lock" size={10} color={theme.brand} />
                  <Text style={{ color: theme.brand, fontFamily: FONTS.sansSemiBold, fontSize: 11 }}>Secured</Text>
                </View>
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: theme.border,
                  backgroundColor: theme.bg,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                }}
                accessible
                accessibilityLabel={`Spiritual tradition: ${TRADITION_META[profile.tradition].label}. Locked after onboarding.`}
              >
                <Text style={{ fontSize: 22 }}>{TRADITION_META[profile.tradition].emoji}</Text>
                <Text style={{ color: theme.text, fontFamily: FONTS.sansSemiBold, fontSize: 14 }}>
                  {TRADITION_META[profile.tradition].label}
                </Text>
              </View>
            </View>

            <View style={{ gap: 14 }}>
              <Text style={{ color: theme.brand, fontFamily: FONTS.sansSemiBold, fontSize: 13 }}>
                Lineage and path
              </Text>

              <View style={{ gap: 8 }}>
                <Text style={{ color: theme.dim, fontFamily: FONTS.sansMedium, fontSize: 12 }}>{sampradayaLabel}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {sampradayaOptions.map((option) => {
                    const active = editState.sampradaya === option.value;
                    return (
                      <PressableSurface
                        key={option.value}
                        haptic="selection"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`${sampradayaLabel}: ${option.label}`}
                        onPress={() => setEditState((current) => ({ ...current, sampradaya: option.value }))}
                        hitSlop={6}
                        style={{
                          minHeight: 40,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: active ? theme.brand : theme.border,
                          backgroundColor: active ? theme.brandSoft : theme.bg,
                          paddingHorizontal: 12,
                          paddingVertical: 9,
                          justifyContent: 'center',
                        }}
                      >
                        <Text style={{ color: active ? theme.brand : theme.dim, fontFamily: FONTS.sansSemiBold, fontSize: 12 }}>
                          {option.label}
                        </Text>
                      </PressableSurface>
                    );
                  })}
                </View>
                {sampradayaMethodNote ? <Text style={{ ...TYPE.caption, color: theme.dim }}>{sampradayaMethodNote}</Text> : null}
              </View>

              <View style={{ gap: 8 }}>
                <Text style={{ color: theme.dim, fontFamily: FONTS.sansMedium, fontSize: 12 }}>{ishtaDevataLabel}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {ishtaDevataOptions.map((option) => {
                    const active = editState.ishtaDevata === option.value;
                    return (
                      <PressableSurface
                        key={option.value}
                        haptic="selection"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`${ishtaDevataLabel}: ${option.label}`}
                        onPress={() => setEditState((current) => ({ ...current, ishtaDevata: option.value }))}
                        hitSlop={6}
                        style={{
                          minHeight: 40,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: active ? theme.brand : theme.border,
                          backgroundColor: active ? theme.brandSoft : theme.bg,
                          paddingHorizontal: 12,
                          paddingVertical: 9,
                          justifyContent: 'center',
                        }}
                      >
                        <Text style={{ color: active ? theme.brand : theme.dim, fontFamily: FONTS.sansSemiBold, fontSize: 12 }}>
                          {option.emoji} {option.label}
                        </Text>
                      </PressableSurface>
                    );
                  })}
                </View>
              </View>
            </View>

            <Text accessibilityRole="header" style={{ color: theme.dim, fontFamily: FONTS.sansMedium, fontSize: 12 }}>Language</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {(['en', 'hi', 'pa'] as AppLanguage[]).map((language) => {
                const active = editState.appLanguage === language;
                return (
                  <PressableSurface
                    key={language}
                    accessibilityLabel={{ en: 'English', hi: 'Hindi', pa: 'Punjabi' }[language]}
                    accessibilityState={{ selected: active }}
                    haptic="selection"
                    onPress={() => setEditState((current) => ({ ...current, appLanguage: language }))}
                    style={{
                      flex: 1,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: active ? theme.brand : theme.border,
                      backgroundColor: active ? theme.brand : theme.bg,
                      paddingVertical: 12,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ color: active ? COLORS.ink : theme.dim, fontFamily: FONTS.sansSemiBold, fontSize: 13 }}>
                      {language.toUpperCase()}
                    </Text>
                  </PressableSurface>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <PressableSurface
                haptic="selection"
                onPress={() => setEditVisible(false)}
                style={{
                  flex: 1,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: theme.border,
                  paddingVertical: 14,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: theme.text, fontFamily: FONTS.sansSemiBold, fontSize: 14 }}>Cancel</Text>
              </PressableSurface>
              <PressableSurface
                onPress={() => {
                  void handleSave();
                }}
                disabled={saving}
                style={{
                  flex: 1,
                  borderRadius: 16,
                  backgroundColor: theme.brand,
                  paddingVertical: 14,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: COLORS.ink, fontFamily: FONTS.sansSemiBold, fontSize: 14 }}>
                  {saving ? 'Saving...' : 'Save'}
                </Text>
              </PressableSurface>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {profile ? (
        <View
          pointerEvents="none"
          collapsable={false}
          style={{
            position: 'absolute',
            left: -420,
            top: 0,
            opacity: 0.01,
          }}
        >
          <ShoonayaShareCard
            ref={profileShareCardRef}
            data={{
              tradition: profile.tradition,
              headlineValue: streak > 0 ? streak : (profile.seva_score > 0 ? profile.seva_score : undefined),
              title: streak > 0
                ? (profile.tradition === 'sikh' ? 'Days of Simran' : profile.tradition === 'jain' ? 'Days of Ahimsa' : 'Days of Sadhana')
                : (profile.seva_score > 0
                  ? 'Seva Score'
                  : (profile.tradition === 'sikh' ? 'Days of Simran' : profile.tradition === 'jain' ? 'Days of Ahimsa' : 'Days of Sadhana')),
              caption: (() => {
                const firstName = profile.full_name.trim().split(' ')[0] || 'Seeker';
                const parts: string[] = [];
                if (streak > 0) parts.push(`${streak}-day streak`);
                if (profile.seva_score > 0) parts.push(`${profile.seva_score} Seva`);
                const metricsStr = parts.length > 0 ? ` (${parts.join(' · ')})` : '';
                return `${firstName} is on a spiritual journey with Shoonaya.${metricsStr}`;
              })(),
              userName: profile.full_name.trim().split(' ')[0] || 'Seeker',
              date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
              footer: 'Shared from Shoonaya',
            }}
          />
        </View>
      ) : null}

      <AuthGate
        visible={authGateVisible}
        onClose={() => setAuthGateVisible(false)}
        title="Join Shoonaya"
        message="Sign in to save your sadhana."
      />

      <AppTourModal
        visible={tourVisible}
        onClose={() => setTourVisible(false)}
        isHindi={deletionLanguage === 'hi'}
      />
    </Screen>
  );
}
