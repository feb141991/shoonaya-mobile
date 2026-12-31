import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, ClipPath, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { PanchangData } from '@sangam/panchang-engine';

import { LunarDay } from '@/components/panchang/LunarDay';
import { SolarSceneView } from '@/components/panchang/solar/SolarSceneView';
import { COLORS, FEATURE_COLORS, FONTS, OVERLAYS, RADII, themeColor } from '@/lib/constants';
import type { SkyPhase } from '@/lib/skyPhase';
import { formatClock, type SolarDay, type SolarWindowId } from '@/lib/solarDay';

const WINDOW_COLORS: Record<SolarWindowId, string> = {
  brahma: COLORS.sage,
  abhijit: COLORS.brandGold,
  rahu: COLORS.warningLight,
};

// Realistic atmospheric Rayleigh gradients matching 24h daylight physics when
// the live Three.js WebGL scene is unavailable or skipped (polar/low-end).
const P = FEATURE_COLORS.panchang;
export const SKY_GRADIENTS: Record<SkyPhase, [string, string, string]> = {
  night: [P.realSkyNightStart, P.realSkyNightMid, P.realSkyNightEnd],
  predawn: [P.realSkyPredawnStart, P.realSkyPredawnMid, P.realSkyPredawnEnd],
  dawn: [P.realSkyDawnStart, P.realSkyDawnMid, P.realSkyDawnEnd],
  morning: [P.realSkyMorningStart, P.realSkyMorningMid, P.realSkyMorningEnd],
  afternoon: [P.realSkyAfternoonStart, P.realSkyAfternoonMid, P.realSkyAfternoonEnd],
  dusk: [P.realSkyDuskStart, P.realSkyDuskMid, P.realSkyDuskEnd],
  evening: [P.realSkyEveningStart, P.realSkyEveningMid, P.realSkyEveningEnd],
};

function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);
  return reduceMotion;
}

function Stars({ count = 28 }: { count?: number }) {
  const opacity = useRef(new Animated.Value(0.4)).current;
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(0.55);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.85, duration: 2400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.3, duration: 2400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: count }, (_, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: 1 + (i % 3),
            height: 1 + (i % 3),
            borderRadius: 2,
            backgroundColor: COLORS.onMediaWhite,
            opacity: opacity.interpolate({
              inputRange: [0, 1],
              outputRange: [0.15 + (i % 4) * 0.05, 0.6 + (i % 3) * 0.12],
            }),
            left: `${(i * 37 + 7) % 97}%`,
            top: `${(i * 23 + 5) % 58}%`,
          }}
        />
      ))}
    </View>
  );
}

// Fallback photographic SVG Moon used when WebView WebGL is unsupported: renders a
// physical sphere with basaltic maria texture and clean shadow terminator — no thread orbit rings.
function MoonOrbFallback({ phase, phaseFrac, isNight }: { phase: SkyPhase; phaseFrac: number; isNight: boolean }) {
  const r = 46;
  const cx = 64;
  const cy = 64;
  const waxing = phaseFrac <= 0.5;
  const fullness = phaseFrac <= 0.5 ? phaseFrac * 2 : (1 - phaseFrac) * 2;
  const shadowShift = r * 1.9 * fullness * (waxing ? -1 : 1);
  const shadowColor = SKY_GRADIENTS[phase][0];
  const moonAlpha = isNight ? 0.96 : 0.42;

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', height: 140 }} pointerEvents="none">
      <Svg width={128} height={128} viewBox="0 0 128 128" accessible={false} opacity={moonAlpha}>
        <Defs>
          <ClipPath id="moonSphereClip">
            <Circle cx={cx} cy={cy} r={r} />
          </ClipPath>
          <RadialGradient id="moonLimb" cx="38%" cy="34%" r="68%">
            <Stop offset="0" stopColor={P.moonHighlandLight} />
            <Stop offset="0.65" stopColor={P.moonHighlandMid} />
            <Stop offset="1" stopColor={P.moonLimbShadow} />
          </RadialGradient>
          <RadialGradient id="moonAura" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={P.moonAuraHalo} stopOpacity={isNight ? 0.28 : 0.08} />
            <Stop offset="1" stopColor={P.moonAuraHalo} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={cx} cy={cy} r={62} fill="url(#moonAura)" />
        <Circle cx={cx} cy={cy} r={r} fill="url(#moonLimb)" />
        <Rect clipPath="url(#moonSphereClip)" x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill="none" />
        {/* Lunar Maria subtle relief markings */}
        <Circle clipPath="url(#moonSphereClip)" cx={cx - 12} cy={cy - 10} r={14} fill={P.moonMariaLight} opacity={0.28} />
        <Circle clipPath="url(#moonSphereClip)" cx={cx + 14} cy={cy - 16} r={11} fill={P.moonMariaMid} opacity={0.24} />
        <Circle clipPath="url(#moonSphereClip)" cx={cx - 4} cy={cy + 16} r={17} fill={P.moonMariaLight} opacity={0.22} />
        <Circle clipPath="url(#moonSphereClip)" cx={cx + 17} cy={cy + 10} r={9} fill={P.moonMariaDeep} opacity={0.26} />
        <Circle clipPath="url(#moonSphereClip)" cx={cx + shadowShift} cy={cy} r={r * 1.02} fill={shadowColor} opacity={isNight ? 0.94 : 0.72} />
      </Svg>
    </View>
  );
}

const iconBtnStyle = {
  width: 44,
  height: 44,
  borderRadius: 22,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  backgroundColor: OVERLAYS.black[0.4],
  borderWidth: 1,
  borderColor: OVERLAYS.white[0.2],
};

function moonPhaseName(frac: number): string {
  const f = ((frac % 1) + 1) % 1;
  if (f < 0.03 || f > 0.97) return 'Amavasya · New Moon';
  if (f < 0.22) return 'Waxing Crescent';
  if (f < 0.28) return 'First Quarter';
  if (f < 0.47) return 'Waxing Gibbous';
  if (f < 0.53) return 'Purnima · Full Moon';
  if (f < 0.72) return 'Waning Gibbous';
  if (f < 0.78) return 'Last Quarter';
  return 'Waning Crescent';
}

type Props = {
  phase: SkyPhase;
  isNight: boolean;
  isDark: boolean;
  topInset: number;
  /** True when the window is wider than the column: the stage then sits below the status bar with rounded top corners (AGENTS.md section 66). */
  roundedTop?: boolean;
  day: PanchangData;
  date: Date;
  tradition: string;
  badgeLabel: string;
  badgeAccent: string;
  locationLabel: string;
  timezoneLabel: string;
  solarDay: SolarDay | null;
  minutes: number;
  moonPhaseFrac: number;
  moonPeek: boolean;
  playing: boolean;
  motion: boolean;
  description: string;
  onScrubDelta: (deltaMinutes: number) => void;
  onTogglePlay: () => void;
  onToggleMoonPeek: () => void;
  onBack: () => void;
  onShare: () => void;
};

/**
 * Top-bleed interactive 3D sky + Tithi Moon hero for the Panchang screen.
 * Embeds the real Three.js Nagara temple, clouds, and tidally-locked Moon
 * when supported, dissolving seamlessly at the horizon into themeColor(isDark).bg.
 */
export function PanchangHero({
  phase,
  isNight,
  isDark,
  topInset,
  roundedTop = false,
  day,
  date,
  tradition,
  badgeLabel,
  badgeAccent,
  locationLabel,
  timezoneLabel,
  solarDay,
  minutes,
  moonPhaseFrac,
  moonPeek,
  playing,
  motion,
  description,
  onScrubDelta,
  onTogglePlay,
  onToggleMoonPeek,
  onBack,
  onShare,
}: Props) {
  const theme = themeColor(isDark);
  const [sceneUnsupported, setSceneUnsupported] = useState(false);
  const showWebGl = Boolean(solarDay) && !sceneUnsupported;
  const stageHeight = 320 + topInset;
  const moonName = useMemo(() => moonPhaseName(moonPhaseFrac), [moonPhaseFrac]);

  return (
    <View style={{ width: '100%', backgroundColor: theme.bg }}>
      {/* Upper interactive 3D Sky Stage (top-bleed to status bar) */}
      <View
        testID="panchang-stage"
        style={{
          width: '100%',
          height: stageHeight,
          overflow: 'hidden',
          justifyContent: 'space-between',
          borderTopLeftRadius: roundedTop ? RADII.xl : 0,
          borderTopRightRadius: roundedTop ? RADII.xl : 0,
        }}
      >
        {showWebGl && solarDay ? (
          <SolarSceneView
            day={solarDay}
            minutes={minutes}
            moonPhaseFrac={moonPhaseFrac}
            moonPeek={moonPeek}
            motion={motion}
            variant="panchang"
            windowColors={WINDOW_COLORS}
            description={description}
            onDragMinutes={onScrubDelta}
            onStep={onScrubDelta}
            onUnsupported={() => setSceneUnsupported(true)}
            containerStyle={StyleSheet.absoluteFill}
          />
        ) : (
          <View style={StyleSheet.absoluteFill}>
            <LinearGradient colors={SKY_GRADIENTS[phase]} style={StyleSheet.absoluteFill} />
            {isNight ? <Stars /> : null}
            <View style={{ flex: 1, justifyContent: 'center', paddingTop: topInset + 36 }}>
              <MoonOrbFallback phase={phase} phaseFrac={moonPhaseFrac} isNight={isNight} />
            </View>
          </View>
        )}

        {/* Top scrim for status bar and back/share legibility over bright daylight sky */}
        <LinearGradient
          pointerEvents="none"
          colors={[COLORS.heroScrimTopDark, COLORS.heroScrimMidDark, 'transparent']}
          locations={[0, 0.55, 1]}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, height: topInset + 105 }}
        />

        {/* Bottom atmospheric scrim dissolving directly into the page ground */}
        <LinearGradient
          pointerEvents="none"
          colors={['transparent', isDark ? P.scrimDissolveDark : P.scrimDissolveLight, theme.bg]}
          locations={[0, 0.58, 1]}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 118 }}
        />

        {/* Header Row */}
        <View style={{ paddingTop: topInset + 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable accessibilityLabel="Back" onPress={onBack} hitSlop={8} style={iconBtnStyle}>
            <Feather name="chevron-left" size={20} color={COLORS.onMediaWhite} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontFamily: FONTS.serifBold, fontSize: 23, lineHeight: 28, color: COLORS.onMediaWhite }}>
                Panchang
              </Text>
              <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: badgeAccent }}>
                <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 10, lineHeight: 14, color: COLORS.onMediaWhite }}>
                  {badgeLabel}
                </Text>
              </View>
            </View>
            <Text
              numberOfLines={1}
              style={{ fontFamily: FONTS.sans, fontSize: 12.5, lineHeight: 18, color: P.heroSubtitleWhite, marginTop: 1 }}
            >
              {locationLabel} · {timezoneLabel}
            </Text>
          </View>
          <Pressable accessibilityLabel="Share this Panchang" onPress={onShare} hitSlop={8} style={iconBtnStyle}>
            <Feather name="share-2" size={17} color={COLORS.onMediaWhite} />
          </Pressable>
        </View>

        {/* Bottom Horizon Control Pill Strip (allows uninterrupted swipe above) */}
        <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <View
              style={{
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: isDark ? OVERLAYS.black[0.5] : OVERLAYS.white[0.75],
                borderWidth: 1,
                borderColor: isDark ? OVERLAYS.white[0.15] : theme.border,
              }}
            >
              <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 11, lineHeight: 15, color: theme.text }}>
                {formatClock(minutes)} · {moonName}
              </Text>
            </View>

            {showWebGl ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Pressable
                  onPress={onTogglePlay}
                  accessibilityRole="button"
                  accessibilityLabel={playing ? 'Pause sky simulation' : 'Play 24-hour sky'}
                  style={{
                    minHeight: 36,
                    paddingHorizontal: 12,
                    borderRadius: 999,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    backgroundColor: playing ? theme.brand : (isDark ? OVERLAYS.black[0.5] : theme.card),
                    borderWidth: 1,
                    borderColor: playing ? theme.brand : (isDark ? OVERLAYS.white[0.2] : theme.border),
                  }}
                >
                  <Feather name={playing ? 'pause' : 'play'} size={12} color={playing ? theme.textOnBrand : theme.text} />
                  <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 11, color: playing ? theme.textOnBrand : theme.text }}>
                    {playing ? 'Pause' : 'Play Day'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={onToggleMoonPeek}
                  accessibilityRole="button"
                  accessibilityState={{ selected: moonPeek }}
                  accessibilityLabel="Focus Moon in 3D sky"
                  style={{
                    minHeight: 36,
                    paddingHorizontal: 11,
                    borderRadius: 999,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    backgroundColor: moonPeek ? theme.brand : (isDark ? OVERLAYS.black[0.5] : theme.card),
                    borderWidth: 1,
                    borderColor: moonPeek ? theme.brand : (isDark ? OVERLAYS.white[0.2] : theme.border),
                  }}
                >
                  <Feather name="moon" size={12} color={moonPeek ? theme.textOnBrand : theme.brandStrong} />
                  <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 11, color: moonPeek ? theme.textOnBrand : theme.text }}>
                    Moon
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      {/* Seamless Typographic Focal Card over theme.bg */}
      <View style={{ paddingHorizontal: 16, paddingBottom: 14 }}>
        <LunarDay day={day} date={date} tradition={tradition} isDark={isDark} />
      </View>
    </View>
  );
}
