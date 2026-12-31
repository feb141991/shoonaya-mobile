import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useColorScheme, useWindowDimensions, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useRouter, type Href, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BhaktiContinueLinks } from '@/components/bhakti/BhaktiContinueLinks';
import { Card } from '@/components/ui/Card';
import { MotionView } from '@/components/ui/Motion';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { Screen } from '@/components/ui/Screen';
import type { SacredIconName } from '@/components/ui/SacredIcon';
import { IconTile } from '@/components/ui/IconTile';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { FEATURE_COLORS, COLORS, LAYOUT, RADII, SHADOWS, TYPE, themeColor } from '@/lib/constants';
import { resolveHeroBackdrop } from '@/lib/heroBackdrop';
import { getHeroPick, type HeroPick } from '@/lib/heroPreference';
import { guideTarget, useScreenGuide } from '@/components/guide/useScreenGuide';
import { navScrollHandler } from '@/lib/navScrollBus';
import { NAV_BAR_CLEARANCE } from '@/lib/nav-bar';
import { supabase } from '@/lib/supabase';
import { useAppIdentity, captureAppIdentity } from '@/lib/appIdentity';
import { FocusQuery } from '@/lib/focusQuery';
import { getProfileCacheSnapshot } from '@/lib/profileCache';
import { getHomeCacheSnapshot } from '@/lib/homeCache';
import { useLanguage } from '@/lib/i18n/LanguageContext';

// Bhakti native hub mirrors the PWA structure: a tradition-tinted hero strip
// and one unified Explore grid. Content-heavy destinations fetch from canonical
// web API routes instead of duplicating the scripture/story corpus inside the
// native bundle.

const TRADITION_HERO: Record<string, { greeting: string; sub: string }> = {
  hindu:    { greeting: 'Jai Sri Ram 🙏',           sub: 'Bhakti, Kathas & Sacred Practice' },
  sikh:     { greeting: 'Waheguru Ji Ka Khalsa ☬',  sub: 'Bani, Sakhis & Naam Simran'       },
  buddhist: { greeting: 'Namo Buddhaya ☸️',          sub: 'Dhamma Stories & Sacred Chants'   },
  jain:     { greeting: 'Jai Jinendra 🙏',           sub: 'Kathas, Stotrams & Simran'        },
};

// Two icon treatments in one unified grid:
//  - 'tile': real, already-built native destinations get the premium
//    SacredIcon-driven IconTile well (brand gold) — same treatment the old
//    "Your Practice" cards used.
//  - 'feather': PWA content-library cards get a Feather glyph in a
//    per-card accent-tinted well, matching PWA's per-card `tint` — ported
//    to a solid hex + iconWellColor-style alpha suffix (`${accent}15`
///   fill, `${accent}28` border) since RN doesn't compose low-opacity CSS
//    rgba() tints the same way as PWA's raw `background: rgba(...)`.
type TileCard = {
  kind: 'tile';
  id: SacredIconName;
  fallbackGlyph: keyof typeof Feather.glyphMap;
  title: string;
  description: string;
  href: Href;
  traditions?: string[];
};

type FeatherCard = {
  kind: 'feather';
  id: string;
  icon: keyof typeof Feather.glyphMap;
  title: string;
  description: string;
  accent: string;
  href: Href;
  traditions?: string[];
};

type BhaktiCard = TileCard | FeatherCard;

const HERO_HEIGHT = 340;
const HERO_FADE_HEIGHT = 96;
// How far the soft circles sit past the column's edges, so they bleed off the screen as they do on a phone.
const GLOW_RIGHT = 86;
const GLOW_LEFT = 96;

// Order mirrors PWA's CONTENT_CARDS exactly (tradition-specific kathas →
// hymns/chants → universal katha content → Japa Mala → Sattvic Mode), with
// Dharm Veer and Vrat appended at the end — native-only additions not
// present in PWA's Bhakti grid, kept per explicit product instruction
// rather than dropped for strict parity.
//
// The standalone "Mantras" card (a browsable mantra library at /mantras,
// distinct from Japa Mala's own mantra-selection step below) is paused,
// not shipped in current plans — its entry point was removed here and
// from CollapsibleBottomNav's /bhakti tab-match list. app/mantras.tsx
// itself is left in place, unlinked, in case this gets picked back up.
const CONTENT_CARDS: BhaktiCard[] = [
  { kind: 'feather', id: 'puranic-tales', icon: 'file-text', title: 'Puranic Tales', description: 'Ramayana, Mahabharata & the Puranas', accent: FEATURE_COLORS.bhakti.puranicTalesAccent, href: '/bhakti/katha?view=puranic' as Href, traditions: ['hindu'] },
  { kind: 'feather', id: 'bani-sakhis', icon: 'book-open', title: 'Bani & Sakhis', description: 'Guru stories, sakhis & kirtan wisdom', accent: FEATURE_COLORS.bhakti.baniSakhisAccent, href: '/bhakti/katha?view=bani' as Href, traditions: ['sikh'] },
  { kind: 'feather', id: 'dhamma-stories', icon: 'book-open', title: 'Dhamma Stories', description: "Buddha's parables & Jataka tales", accent: FEATURE_COLORS.bhakti.dhammaStoriesAccent, href: '/bhakti/katha?view=dhamma' as Href, traditions: ['buddhist'] },
  { kind: 'feather', id: 'jain-kathas', icon: 'book-open', title: 'Jain Kathas', description: 'Tirthankara stories & moral tales', accent: FEATURE_COLORS.bhakti.jainKathasAccent, href: '/bhakti/katha?view=jain' as Href, traditions: ['jain'] },
  { kind: 'feather', id: 'stotrams-hymns', icon: 'music', title: 'Stotrams & Hymns', description: 'Sanskrit chants, chalisa, ashtakam', accent: COLORS.brandGold, href: '/bhakti/browse?tradition=hindu' as Href, traditions: ['hindu', 'jain'] },
  { kind: 'feather', id: 'sacred-chants', icon: 'mic', title: 'Sacred Chants', description: 'Buddhist sutras, chants & mantras', accent: FEATURE_COLORS.bhakti.dhammaStoriesAccent, href: '/bhakti/browse?tradition=buddhist' as Href, traditions: ['buddhist'] },
  { kind: 'feather', id: 'panchatantra', icon: 'star', title: 'Panchatantra', description: 'Ancient animal fables & wisdom tales', accent: FEATURE_COLORS.bhakti.panchatantraAccent, href: '/bhakti/katha?view=panchatantra' as Href },
  { kind: 'feather', id: 'heroes-bharat', icon: 'shield', title: 'Heroes of Bharat', description: 'Warriors, saints & unsung legends', accent: FEATURE_COLORS.bhakti.heroesBharatAccent, href: '/bhakti/katha?view=heroes' as Href },
  { kind: 'tile', id: 'japa', fallbackGlyph: 'heart', title: 'Japa Mala', description: 'Digital mala for mantra & Naam Simran', href: '/bhakti/mala' as Href },
  { kind: 'feather', id: 'sattvic-mode', icon: 'star', title: 'Sattvic Mode', description: 'Sacred ambience for puja & meditation', accent: FEATURE_COLORS.bhakti.sattvicModeAccent, href: '/bhakti/zen' as Href },
  { kind: 'tile', id: 'dharmveer', fallbackGlyph: 'shield', title: 'Dharm Veer', description: 'Stories of dharmic courage', href: '/dharm-veer' },
  { kind: 'tile', id: 'vrat', fallbackGlyph: 'moon', title: 'Vrat', description: 'Observances & fasting days', href: '/vrat' },
];

// Splits a list into fixed-width pairs for an exact 2-column grid (each row
// is flexDirection:'row' with two flex:1 children), replacing the old
// flexWrap+width:'48%' approximation that could drift with odd counts or
// wrapping edge cases. A trailing odd item gets an invisible flex:1 spacer
// so it keeps the same column width as a paired card instead of stretching
// full-bleed.
function chunkPairs<T>(items: T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

// Accent-tinted pill matching PWA's stat chips (`background: accent+'18'`,
// text in accent). Only rendered when its count is > 0, same as PWA.
function StatPill({ icon, label, accent }: { icon: keyof typeof Feather.glyphMap; label: string; accent: string }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderRadius: 999,
        backgroundColor: `${accent}2E`,
        borderWidth: 1,
        borderColor: `${accent}4D`,
        paddingHorizontal: 12,
        paddingVertical: 7,
      }}
    >
      <Feather name={icon} size={12} color={accent} />
      <Text style={{ ...TYPE.chip, color: accent }}>{label}</Text>
    </View>
  );
}

export default function BhaktiScreen() {
  const router = useRouter();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const columnMargin = Math.max(0, (windowWidth - LAYOUT.contentMaxWidth) / 2);
  const scrollRef = useRef<ScrollView>(null);
  const guide = useScreenGuide({ screen: 'bhakti', ready: true, scrollRef });
  const isDark = useColorScheme() === 'dark';
  const theme = useMemo(() => themeColor(isDark), [isDark]);
  const appIdentity = useAppIdentity();

  // Instantaneous synchronous hydration from memory snapshots
  const initialSnapshot = useMemo(() => {
    if (appIdentity.kind === 'authenticated') {
      const profileSnap = getProfileCacheSnapshot(appIdentity);
      const homeSnap = getHomeCacheSnapshot(appIdentity);
      const trad = profileSnap?.profile?.tradition || homeSnap?.payload?.profile?.tradition || 'hindu';
      const streak = profileSnap?.summary?.progress?.streaks?.shloka ?? 0;
      return { tradition: trad, streak };
    }
    return { tradition: 'hindu', streak: 0 };
  }, [appIdentity]);

  const [tradition, setTradition] = useState(initialSnapshot.tradition);
  const [japaStreak, setJapaStreak] = useState(initialSnapshot.streak);
  const [sessionCountToday, setSessionCountToday] = useState(0);
  const identityKey = appIdentity.kind === 'authenticated' ? `user:${appIdentity.userId}` : appIdentity.kind;
  const [dataIdentityKey, setDataIdentityKey] = useState(identityKey);

  const focusQueryRef = useRef(new FocusQuery<{ tradition: string; streak: number; count: number }>(30_000));
  useLayoutEffect(() => {
    focusQueryRef.current.clear();
  }, [appIdentity]);

  // State survives a tab component's lifetime. Mask it synchronously whenever
  // the owner changes so no frame from the previous account can be painted.
  const stateMatchesIdentity = dataIdentityKey === identityKey;
  const visibleTradition = stateMatchesIdentity ? tradition : initialSnapshot.tradition;
  const visibleJapaStreak = stateMatchesIdentity ? japaStreak : initialSnapshot.streak;
  const visibleSessionCountToday = stateMatchesIdentity ? sessionCountToday : 0;

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const lease = captureAppIdentity();
      async function loadData() {
        if (appIdentity.kind !== 'authenticated') {
          if (active) {
            setTradition('hindu');
            setJapaStreak(0);
            setSessionCountToday(0);
            setDataIdentityKey(identityKey);
          }
          return;
        }

        const userId = appIdentity.userId;
        try {
          const result = await focusQueryRef.current.load(userId, async () => {
            const today = new Date().toISOString().slice(0, 10);
            const [profile, sadhana, sessions] = await Promise.all([
              supabase.from('profiles').select('tradition').eq('id', userId).single(),
              supabase.from('daily_sadhana').select('streak_count').eq('user_id', userId).eq('date', today).maybeSingle(),
              supabase.from('mala_sessions').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', `${today}T00:00:00`),
            ]);
            if (profile.error || sadhana.error || sessions.error) {
              throw profile.error ?? sadhana.error ?? sessions.error;
            }
            return { tradition: profile.data?.tradition ?? 'hindu', streak: sadhana.data?.streak_count ?? 0, count: sessions.count ?? 0 };
          });
          if (active && lease.isCurrent()) {
            setTradition(result.tradition);
            setJapaStreak(result.streak);
            setSessionCountToday(result.count);
            setDataIdentityKey(identityKey);
          }
        } catch {
          // ignore
        }
      }
      void loadData();
      return () => { active = false; };
    }, [appIdentity, identityKey])
  );

  // Read again on every visit: the pick is made on Home.
  const [heroPick, setHeroPickState] = useState<HeroPick | null>(null);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void getHeroPick().then((pick) => { if (active) setHeroPickState(pick); });
      return () => { active = false; };
    }, [])
  );
  const backdrop = resolveHeroBackdrop(heroPick, visibleTradition);
  const overlayColor = isDark ? COLORS.homeHeroOverlayDark : COLORS.homeHeroOverlayLight;

  const hero = TRADITION_HERO[visibleTradition] ?? TRADITION_HERO.hindu;
  // Stotrams & Hymns / Sacred Chants route to the Phase 5 Sacred Library
  // pre-filtered by tradition, matching PWA's BhaktiClient.tsx `cards.map`
  // transform (jain gets the Hindu/Jain shared stotram set; buddhist gets
  // its own chant set).
  const activeCards = CONTENT_CARDS
    .map((c): BhaktiCard => {
      if (c.id === 'stotrams-hymns') return { ...c, href: `/bhakti/browse?tradition=${visibleTradition === 'jain' ? 'jain' : 'hindu'}` as Href };
      if (c.id === 'sacred-chants') return { ...c, href: '/bhakti/browse?tradition=buddhist' as Href };
      return c;
    })
    .filter(c => !c.traditions || c.traditions.includes(visibleTradition));

  const handleCardPress = (card: BhaktiCard) => {
    try { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
    router.push(card.href);
  };

  return (
    <Screen style={{ backgroundColor: theme.bg, paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 }}>
      {/* The soft circles behind the Japa launcher, so the page is not flat below the header. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 360, right: -GLOW_RIGHT - columnMargin, width: 220, height: 220, borderRadius: 110, backgroundColor: theme.brandSoft, opacity: 0.72 }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 620, left: -GLOW_LEFT - columnMargin, width: 240, height: 240, borderRadius: 120, backgroundColor: isDark ? COLORS.navGlowIvoryDark : COLORS.navGlowGoldLight, opacity: 0.66 }} />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ paddingBottom: insets.bottom + NAV_BAR_CLEARANCE, gap: 28 }}
        onScroll={navScrollHandler}
        scrollEventThrottle={16}
      >

        {/* Hero — the same picture Home shows (the person's pick, or the
            tradition's picture of the day) under Home's top scrim, over the
            warm golden gradient that still shows when there is no picture. */}
        <LinearGradient
          colors={isDark
            ? [COLORS.homeHeroDark, COLORS.cardBgDark, COLORS.surfaceSoftDark]
            : [COLORS.homeRaisedLight, COLORS.homeHeroLight, COLORS.cardBgLight]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            minHeight: backdrop ? HERO_HEIGHT : undefined,
            justifyContent: 'space-between',
            paddingTop: 16,
            overflow: 'hidden',
            // On a wide screen the header is a column with space each side, so its picture gets rounded top corners.
            borderTopLeftRadius: columnMargin > 0 ? RADII.xl : 0,
            borderTopRightRadius: columnMargin > 0 ? RADII.xl : 0,
          }}
        >
          {backdrop ? (
            <>
              <Image
                testID="bhakti-backdrop"
                source={backdrop.source}
                contentFit="cover"
                contentPosition={backdrop.contentPosition}
                accessibilityIgnoresInvertColors
                style={StyleSheet.absoluteFill}
              />
              <LinearGradient
                pointerEvents="none"
                colors={[
                  isDark ? COLORS.heroScrimTopDark : COLORS.heroScrimTopLight,
                  isDark ? COLORS.heroScrimMidDark : COLORS.heroScrimMidLight,
                  'transparent',
                ]}
                locations={[0, 0.4, 0.8]}
                style={StyleSheet.absoluteFill}
              />
            </>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 }}>
            <PressableSurface
              haptic="selection"
              accessibilityLabel="Go back"
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace('/(tabs)' as Href);
                }
              }}
              hitSlop={12}
              style={{
                width: 44,
                height: 44,
                minHeight: 44,
                borderRadius: 22,
                borderWidth: 1,
                borderColor: theme.premiumBorder,
                backgroundColor: backdrop ? overlayColor : theme.glass,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Feather name="chevron-left" size={20} color={theme.text} />
            </PressableSurface>
            <PressableSurface
              {...guideTarget('bhakti.insights')}
              haptic="selection"
              onPress={() => router.push('/bhakti/insights' as Href)}
              accessibilityLabel="Bhakti insights"
              style={{ borderRadius: 999, justifyContent: 'center' }}
            >
              <View style={{ borderRadius: 999, backgroundColor: backdrop ? overlayColor : theme.brandSoft, paddingHorizontal: 12, paddingVertical: 6 }}>
                <Text style={{ ...TYPE.chip, color: theme.brand }}>Insights</Text>
              </View>
            </PressableSurface>
          </View>

          {/* The picture fades out above the words, which sit on the page's own colour: readable at any text size. */}
          <View>
            {backdrop ? (
              <LinearGradient pointerEvents="none" colors={[`${theme.bg}00`, theme.bg]} style={{ height: HERO_FADE_HEIGHT }} />
            ) : null}
            <View style={{ paddingHorizontal: 20, paddingTop: backdrop ? 0 : 12, paddingBottom: 12, backgroundColor: backdrop ? theme.bg : undefined }}>
              <Text style={{ ...TYPE.chip, letterSpacing: 1.6, textTransform: 'uppercase', color: theme.brand }}>
                {hero.sub}
              </Text>
              <Text style={{ ...TYPE.hero, color: theme.text, marginTop: 2 }}>Bhakti</Text>
              <Text style={{ ...TYPE.body, color: theme.dim, marginTop: 4 }}>{hero.greeting}</Text>

              {(visibleJapaStreak > 0 || visibleSessionCountToday > 0) && (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
                  {visibleJapaStreak > 0 ? <StatPill icon="zap" label={`${visibleJapaStreak}-day streak`} accent={theme.brand} /> : null}
                  {visibleSessionCountToday > 0 ? <StatPill icon="heart" label={`${visibleSessionCountToday} today`} accent={theme.brand} /> : null}
                </View>
              )}
            </View>
          </View>
        </LinearGradient>

        <View style={{ paddingHorizontal: 20, gap: 28 }}>
          {/* Explore — single unified grid, matches PWA's one-grid
              structure (drops the old split Your Practice/Explore
              sections). */}
          <View style={{ gap: 12 }}>
            <SectionHeader label="Explore" />

            <View {...guideTarget('bhakti.explore')} style={{ gap: 12 }}>
              {chunkPairs(activeCards).map((row, rowIndex) => (
                <View key={row[0]?.id ?? rowIndex} style={{ flexDirection: 'row', gap: 12 }}>
                  {row.map((card, columnIndex) => {
                    const cardTitle = card.id === 'dharmveer'
                      ? (language === 'hi' ? 'धर्म वीर' : language === 'pa' ? 'ਧਰਮ ਵੀਰ' : card.title)
                      : card.title;
                    const cardDescription = card.id === 'dharmveer'
                      ? (language === 'hi'
                        ? 'धर्म और साहस के प्रेरक जीवन-प्रसंग'
                        : language === 'pa'
                          ? 'ਧਰਮ ਅਤੇ ਹੌਸਲੇ ਦੀਆਂ ਪ੍ਰੇਰਕ ਜੀਵਨ ਕਥਾਵਾਂ'
                          : card.description)
                      : card.description;
                    return (
                    <MotionView
                      key={card.id}
                      animationKey={`${visibleTradition}-${card.id}`}
                      delay={Math.min(rowIndex * 2 + columnIndex, 5) * 32}
                      distance={6}
                      style={{ flex: 1 }}
                    >
                      <PressableSurface
                        haptic="selection"
                        onPress={() => handleCardPress(card)}
                        accessibilityLabel={`${cardTitle}, ${cardDescription}`}
                        style={{ flex: 1 }}
                      >
                        <Card
                          tone="auto"
                          style={{
                            gap: 12,
                            backgroundColor: card.kind === 'tile' ? theme.brandSoft : `${card.accent}14`,
                            borderColor: card.kind === 'tile' ? `${theme.brand}40` : `${card.accent}40`,
                            boxShadow: isDark ? SHADOWS.sm.dark : SHADOWS.sm.light,
                          }}
                        >
                          {card.kind === 'tile' ? (
                            <IconTile name={card.id} fallbackGlyph={card.fallbackGlyph} size="md" color={theme.brand} />
                          ) : (
                            <View
                              style={{
                                width: 48,
                                height: 48,
                                borderRadius: RADII.md,
                                backgroundColor: `${card.accent}33`,
                                borderWidth: 1,
                                borderColor: `${card.accent}59`,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Feather name={card.icon} size={22} color={card.accent} />
                            </View>
                          )}
                          <View style={{ gap: 4 }}>
                            <Text style={{ ...TYPE.cardHeading, fontSize: 15, color: theme.text }}>{cardTitle}</Text>
                            <Text style={{ ...TYPE.caption, color: theme.dim }} numberOfLines={2}>
                              {cardDescription}
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: -2 }}>
                            <Text
                              style={{
                                ...TYPE.chip,
                                letterSpacing: 1.2,
                                textTransform: 'uppercase',
                                color: card.kind === 'tile' ? theme.brand : card.accent,
                              }}
                            >
                              Open
                            </Text>
                            <Feather name="chevron-right" size={11} color={card.kind === 'tile' ? theme.brand : card.accent} />
                          </View>
                        </Card>
                      </PressableSurface>
                    </MotionView>
                    );
                  })}
                  {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
                </View>
              ))}
            </View>
          </View>

          <View {...guideTarget('bhakti.continue')}>
            <BhaktiContinueLinks />
          </View>
        </View>
      </ScrollView>
      {guide}
    </Screen>
  );
}
