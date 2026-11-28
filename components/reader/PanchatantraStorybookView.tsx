import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  AccessibilityInfo,
  Alert,
  Animated,
  GestureResponderEvent,
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
  ScrollView,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useReaderAppearance } from "@/lib/useReaderAppearance";
import { readerCopy } from "@/lib/readerCopy";
import { PagedResumeBanner, usePagedResume } from "@/components/reader/usePagedResume";
import { useNitiTreasuryItem } from "@/components/reader/useNitiTreasury";
import { readerControlsPalette, withAlpha } from "@/lib/readerAppearance";
import { createReaderChromeController, isPageTap } from "@/lib/readerChrome";
import Feather from "@expo/vector-icons/Feather";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";

import { PressableSurface } from "@/components/ui/PressableSurface";
import {
  COLORS, FEATURE_COLORS, OVERLAYS,
  FONTS,
  SHADOWS,
  TYPE,
  KATHA_VIEW_ACCENT,
} from "@/lib/constants";
import {
  getPanchatantraSceneArtwork,
  getPanchatantraArtworkSource,
  hasDedicatedSceneArtwork,
} from "@/lib/panchatantraArtwork";
import { PanchatantraFullscreenArtModal } from "./PanchatantraFullscreenArtModal";
import { panchatantraStorybookStyles as styles } from "./panchatantraStorybookStyles";


export interface StorybookKathaData {
  id: string;
  title: string;
  titleHi?: string;
  titlePa?: string;
  preview?: string;
  body: string[];
  bodyHi?: string[];
  bodyPa?: string[];
  phal: string;
  phalHi?: string;
  phalPa?: string;
  durationMin: number;
  tags?: string[];
  portrait?: string;
  occasion?: string;
}

interface PanchatantraStorybookViewProps {
  katha: StorybookKathaData;
  activeLanguage: "en" | "hi" | "pa";
  onLanguageChange: (lang: "en" | "hi" | "pa") => void;
  onBack?: () => void;
  fontSize?: { fontSize: number; lineHeight: number };
  onTTS?: (sceneText?: string) => void;
  isSpeaking?: boolean;
  isTTSGenerating?: boolean;
  onComplete?: () => void;
}

export interface StorybookFontScale {
  label: string;
  fontSize: number;
  lineHeight: number;
  dropCapSize: number;
  dropCapFont: number;
}

export const STORYBOOK_FONT_SCALES: StorybookFontScale[] = [
  { label: "sm", fontSize: 14, lineHeight: 24, dropCapSize: 40, dropCapFont: 24 },
  { label: "md", fontSize: 16.5, lineHeight: 28, dropCapSize: 46, dropCapFont: 27 },
  { label: "lg", fontSize: 19.5, lineHeight: 32, dropCapSize: 52, dropCapFont: 31 },
  { label: "xl", fontSize: 23, lineHeight: 37, dropCapSize: 58, dropCapFont: 35 },
];

/**
 * Scene-by-scene cinematic camera perspectives for single-masterwork stories.
 * Creates dynamic pan/zoom framing across the 6 dramatic narrative phases.
 */
const MASTERWORK_SCENE_FRAMING = [
  // Scene 1: Wide panoramic establishing framing
  { scale: 1.05, translateX: 0, translateY: 0 },
  // Scene 2: Tension / inciting dilemma — camera pushes in towards left action
  { scale: 1.18, translateX: -16, translateY: -8 },
  // Scene 3: Scheme / conflict — camera swings towards right opposing action
  { scale: 1.20, translateX: 16, translateY: 8 },
  // Scene 4: Climax / confrontation — dramatic tight center zoom
  { scale: 1.28, translateX: 0, translateY: -6 },
  // Scene 5: Consequence / resolution — pulling back
  { scale: 1.12, translateX: 0, translateY: 6 },
  // Scene 6: Wisdom fruit — radiant balanced view with golden aura
  { scale: 1.04, translateX: 0, translateY: 0 },
];

/**
 * Classical Sanskrit narrative stages for the 6 scenes of each Panchatantra tale.
 */
const SCENE_STAGE_LABELS = [
  { hi: "आरम्भ · कथा सूत्र", pa: "ਆਰੰਭ · ਕਥਾ ਸੂਤਰ", en: "THE ENCOUNTER", icon: "🌿" },
  { hi: "द्वन्द्व · परिस्थिति", pa: "ਦੁਵਿਧਾ · ਸਥਿਤੀ", en: "THE CONFLICT", icon: "⚡" },
  { hi: "युक्ति · चातुर्य", pa: "ਜੁਗਤ · ਸਿਆਣਪ", en: "THE CLEVER PLAN", icon: "💡" },
  { hi: "मोड़ · निर्णायक क्षण", pa: "ਮੋੜ · ਨਿਰਣਾਇਕ ਪਲ", en: "THE TURNING POINT", icon: "🎯" },
  { hi: "परिणाम · सत्य प्रगट", pa: "ਨਤੀਜਾ · ਸੱਚ ਦਾ ਪ੍ਰਗਟਾਵਾ", en: "THE RESOLUTION", icon: "🌅" },
  { hi: "नीति फल · शाश्वत बोध", pa: "ਨੀਤੀ ਫਲ · ਸਦੀਵੀ ਬੋਧ", en: "THE ETERNAL WISDOM", icon: "🪷" },
];

function localizedLabel(language: 'en' | 'hi' | 'pa', english: string, hindi: string, punjabi: string) {
  return language === 'pa' ? punjabi : language === 'hi' ? hindi : english;
}

export function PanchatantraStorybookView({
  katha,
  activeLanguage,
  onLanguageChange,
  onBack,
  fontSize,
  onTTS,
  isSpeaking = false,
  isTTSGenerating = false,
  onComplete,
}: PanchatantraStorybookViewProps) {
  // Reader paper theme (Phase 2, docs/READER_EXPERIENCE_GRAND_PLAN.md).
  const { isDark, theme, paper } = useReaderAppearance();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const accent = KATHA_VIEW_ACCENT.panchatantra; // warm terracotta #C87850
  const palette = useMemo(() => readerControlsPalette(paper, accent), [paper, accent]);

  // Controls visibility & auto-hide controller (Full screen after 3.5s)
  const [controlsVisible, setControlsVisible] = useState(true);
  const [pinned, setPinned] = useState(false);
  const [screenReader, setScreenReader] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [fullscreenModalVisible, setFullscreenModalVisible] = useState(false);
  const [fullscreenSceneIndex, setFullscreenSceneIndex] = useState(0);
  const [isSpreadMode, setIsSpreadMode] = useState(false);
  const controlsProgress = useRef(new Animated.Value(1)).current;

  const handleOpenFullscreen = (index: number) => {
    chrome.interact();
    if (Platform.OS !== "web") void Haptics.selectionAsync();
    setFullscreenSceneIndex(index);
    setFullscreenModalVisible(true);
  };

  const chromeRef = useRef<ReturnType<typeof createReaderChromeController> | null>(null);
  if (!chromeRef.current) {
    chromeRef.current = createReaderChromeController({
      onChange: (state) => setControlsVisible(state.visible),
    });
  }
  const chrome = chromeRef.current;

  useEffect(() => {
    chrome.start();
    return () => chrome.dispose();
  }, [chrome]);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (mounted) {
        setScreenReader(on);
        chrome.setScreenReader(on);
      }
    }).catch(() => {});
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      if (mounted) setReduceMotion(on);
    }).catch(() => {});
    const sr = AccessibilityInfo.addEventListener("screenReaderChanged", (on) => {
      setScreenReader(on);
      chrome.setScreenReader(on);
    });
    const rm = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => {
      mounted = false;
      sr.remove();
      rm.remove();
    };
  }, [chrome]);

  useEffect(() => {
    if (isTTSGenerating) chrome.hold("tts-loading");
    else chrome.release("tts-loading");
  }, [chrome, isTTSGenerating]);

  useEffect(() => {
    Animated.timing(controlsProgress, {
      toValue: controlsVisible ? 1 : 0,
      duration: reduceMotion ? 120 : 260,
      useNativeDriver: true,
    }).start();
  }, [controlsVisible, controlsProgress, reduceMotion]);

  const togglePin = () => {
    const next = !pinned;
    setPinned(next);
    chrome.setPinned(next);
  };

  const touchStart = useRef<{ x: number; y: number; t: number } | null>(null);
  const onScreenTouchStart = (event: GestureResponderEvent) => {
    touchStart.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, t: Date.now() };
  };
  const onScreenTouchEnd = (event: GestureResponderEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const end = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, t: Date.now() };
    if (isPageTap(start, end)) {
      chrome.pageTap(false);
    }
  };

  const scrollRef = useRef<ScrollView>(null);
  const [currentPage, setCurrentPage] = useState(0);

  // Dedicated font size scale state: allows instant stepping through -- and ++ while reading
  const [fontScaleIndex, setFontScaleIndex] = useState(1);

  const handleDecreaseFontSize = () => {
    chrome.interact();
    if (fontScaleIndex > 0) {
      if (Platform.OS !== "web") void Haptics.selectionAsync();
      setFontScaleIndex((prev) => prev - 1);
    }
  };

  const handleIncreaseFontSize = () => {
    chrome.interact();
    if (fontScaleIndex < STORYBOOK_FONT_SCALES.length - 1) {
      if (Platform.OS !== "web") void Haptics.selectionAsync();
      setFontScaleIndex((prev) => prev + 1);
    }
  };

  const currentScale = STORYBOOK_FONT_SCALES[fontScaleIndex];
  const fontStyle = {
    fontSize: currentScale.fontSize,
    lineHeight: currentScale.lineHeight,
  };

  const hasHindi = Boolean(katha.titleHi && katha.bodyHi?.length && katha.phalHi);
  const hasPunjabi = Boolean(katha.titlePa && katha.bodyPa?.length && katha.phalPa);
  const title = activeLanguage === "hi" && katha.titleHi
    ? katha.titleHi
    : activeLanguage === "pa" && katha.titlePa
      ? katha.titlePa
      : katha.title;
  const bodyParagraphs = activeLanguage === "hi" && katha.bodyHi?.length
    ? katha.bodyHi
    : activeLanguage === "pa" && katha.bodyPa?.length
      ? katha.bodyPa
      : katha.body;
  const moralText = activeLanguage === "hi" && katha.phalHi
    ? katha.phalHi
    : activeLanguage === "pa" && katha.phalPa
      ? katha.phalPa
      : katha.phal;

  const totalPages = bodyParagraphs.length;
  const safePage = Math.min(currentPage, Math.max(0, totalPages - 1));

  // Niti Treasury: a real save, kept on this device for the signed-in person or guest and cleared at
  // sign-out (lib/nitiTreasury.ts). Moral sharing stays withheld until the story carries a verified,
  // edition-level source for the exact wording shown.
  const treasury = useNitiTreasuryItem({ kind: "panchatantra", id: katha.id });

  const handleSaveNitiTreasury = async () => {
    const result = await treasury.toggle();
    if (!result.ok) {
      // Nothing was written, so the button keeps showing the true state; say so instead of pretending.
      if (Platform.OS !== "web") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        localizedLabel(activeLanguage, "Couldn't save", "सहेजा नहीं जा सका", "ਸੰਭਾਲਿਆ ਨਹੀਂ ਜਾ ਸਕਿਆ"),
        localizedLabel(activeLanguage, "Please try again.", "कृपया फिर से प्रयास करें।", "ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।"),
      );
      return;
    }
    if (Platform.OS === "web") return;
    if (result.saved) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else void Haptics.selectionAsync();
  };

  // Keep page alignment if language changes
  useEffect(() => {
    scrollRef.current?.scrollTo({
      x: safePage * screenWidth,
      animated: false,
    });
  }, [activeLanguage, screenWidth]);

  // Resume where you left off + keep the screen awake (Phase 5).
  const storyCopy = readerCopy(activeLanguage);
  const resume = usePagedResume({
    progressId: `story:${katha.id}`,
    version: activeLanguage,
    page: safePage,
    total: totalPages,
    goTo: (page) => {
      setCurrentPage(page);
      scrollRef.current?.scrollTo({ x: page * screenWidth, animated: false });
    },
    label: (page) => storyCopy.sceneLabel(page + 1),
    resumedText: storyCopy.resumed,
  });

  // Navigate to specific page with smooth scroll & haptics
  const goToPage = (nextIndex: number, animated = true) => {
    if (nextIndex < 0 || nextIndex >= totalPages) return;
    chrome.interact();
    if (Platform.OS !== "web") {
      void Haptics.selectionAsync();
    }
    setCurrentPage(nextIndex);
    scrollRef.current?.scrollTo({
      x: nextIndex * screenWidth,
      animated,
    });
  };

  const textFontFamily = activeLanguage === "hi"
    ? FONTS.devanagari
    : activeLanguage === "pa"
      ? Platform.OS === 'ios' ? 'System' : 'sans-serif'
      : FONTS.serif;
  const headingFontFamily = activeLanguage === "hi"
    ? FONTS.devanagariBold
    : activeLanguage === "pa"
      ? Platform.OS === 'ios' ? 'System' : 'sans-serif'
      : FONTS.serifBold;

  // Parchment palette
  // Page surfaces come from the reader paper tokens (were hard-coded
  // #0A0806/#14100C dark and #FAF6EE light). Overlays drawn on the artwork
  // (white text on dark scrims) stay as they are.
  const screenBg = theme.bg;
  const parchmentBg = isDark ? theme.card : theme.bg;
  const parchmentBorder = theme.border;
  const artHeight = Math.round(screenHeight * 0.45);

  return (
    <View
      style={[styles.screen, { backgroundColor: screenBg }]}
      onTouchStart={onScreenTouchStart}
      onTouchEnd={onScreenTouchEnd}
    >
      {/* ── 1. Floating Semi-Transparent Top Bar with 3.5s Full-Screen Fade ── */}
      <Animated.View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top + 6, 12),
            opacity: controlsProgress,
            transform: [
              {
                translateY: controlsProgress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-80, 0],
                }),
              },
            ],
          },
        ]}
        pointerEvents={controlsVisible ? "auto" : "none"}
      >
        <LinearGradient
          colors={[
            OVERLAYS.black[0.85],
            OVERLAYS.black[0.5],
            "transparent",
          ]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />

        {/* Left: Back Button - Styled like Dharm Veer ReaderTopBar */}
        <PressableSurface
          haptic="selection"
          onPress={() => {
            chrome.interact();
            onBack?.();
          }}
          style={styles.dharmBtnSmall}
          accessibilityRole="button"
          accessibilityLabel="Back to tales"
        >
          <View
            style={[
              styles.dharmBtnSmallInner,
              {
                backgroundColor: palette.well,
                borderColor: palette.border,
              },
            ]}
          >
            <Feather name="chevron-left" size={19} color={palette.accent} />
          </View>
        </PressableSurface>

        {/* Center: Story Title + Scene Pill */}
        <View style={styles.topCenterInfo}>
          <Text
            numberOfLines={1}
            style={[styles.topStoryTitle, { color: COLORS.onMediaWhite, fontFamily: headingFontFamily }]}
          >
            {title}
          </Text>
          <View style={styles.scenePill}>
            <View style={[styles.sceneDot, { backgroundColor: COLORS.brandGold }]} />
            <Text style={[styles.scenePillText, { color: COLORS.brandGold, fontFamily: FONTS.sansSemiBold }]}>
              {safePage === totalPages - 1
                ? localizedLabel(activeLanguage, 'Final Moral', 'कथा बोध', 'ਅੰਤਿਮ ਸਿੱਖਿਆ')
                : localizedLabel(activeLanguage, `Scene ${safePage + 1} of ${totalPages}`, `दृश्य ${safePage + 1} / ${totalPages}`, `ਦ੍ਰਿਸ਼ ${safePage + 1} / ${totalPages}`)}
            </Text>
          </View>
        </View>

        {/* Right: Language Track + Audio Button + Pin/Fullscreen Button */}
        <View style={styles.topRightControls}>
          {hasHindi || hasPunjabi ? (
            <View
              style={[
                styles.langTrack,
                {
                  backgroundColor: palette.well,
                  borderColor: palette.border,
                },
              ]}
            >
              <PressableSurface
                haptic="selection"
                onPress={() => {
                  chrome.interact();
                  onLanguageChange("en");
                }}
                style={[
                  styles.langSegment,
                  activeLanguage === "en" && [styles.langSegmentActive, { backgroundColor: palette.accent }],
                ]}
              >
                <Text
                  style={[
                    styles.langSegmentText,
                    {
                      color: activeLanguage === "en" ? palette.onAccent : palette.dim,
                      fontFamily: FONTS.sansSemiBold,
                    },
                  ]}
                >
                  EN
                </Text>
              </PressableSurface>

              {hasHindi ? (
                <PressableSurface
                  haptic="selection"
                  onPress={() => {
                    chrome.interact();
                    onLanguageChange("hi");
                  }}
                  style={[
                    styles.langSegment,
                    activeLanguage === "hi" && [styles.langSegmentActive, { backgroundColor: palette.accent }],
                  ]}
                >
                  <Text
                    style={[
                      styles.langSegmentText,
                      {
                        color: activeLanguage === "hi" ? palette.onAccent : palette.dim,
                        fontFamily: FONTS.devanagariBold,
                      },
                    ]}
                  >
                    हिं
                  </Text>
                </PressableSurface>
              ) : null}
              {hasPunjabi ? (
                <PressableSurface
                  haptic="selection"
                  onPress={() => {
                    chrome.interact();
                    onLanguageChange("pa");
                  }}
                  style={[
                    styles.langSegment,
                    activeLanguage === "pa" && [styles.langSegmentActive, { backgroundColor: palette.accent }],
                  ]}
                >
                  <Text
                    style={[
                      styles.langSegmentText,
                      {
                        color: activeLanguage === "pa" ? palette.onAccent : palette.dim,
                        fontFamily: FONTS.sansSemiBold,
                      },
                    ]}
                  >
                    ਪੰ
                  </Text>
                </PressableSurface>
              ) : null}
            </View>
          ) : null}

          {onTTS ? (
            <PressableSurface
              haptic="selection"
              onPress={() => {
                chrome.interact();
                const isFinal = safePage === totalPages - 1;
                const currentSceneText = isFinal
                  ? `${localizedLabel(activeLanguage, 'Moral of the story:', 'कथा का बोध:', 'ਕਥਾ की ਸਿੱਖਿਆ:')} ${moralText}. ${bodyParagraphs[safePage] ?? ''}`
                  : safePage === 0
                  ? `${title}. ${bodyParagraphs[0] ?? ''}`
                  : (bodyParagraphs[safePage] ?? '');
                onTTS(currentSceneText);
              }}
              disabled={isTTSGenerating}
              style={styles.dharmBtnSmall}
              accessibilityRole="button"
              accessibilityLabel={isSpeaking ? "Pause story narration" : "Listen to story"}
            >
              <View
                style={[
                  styles.dharmBtnSmallInner,
                  {
                    backgroundColor: isSpeaking ? palette.accent : palette.well,
                    borderColor: isSpeaking ? palette.accent : palette.border,
                  },
                ]}
              >
                <Feather
                  name={isSpeaking ? "square" : "volume-2"}
                  size={16}
                  color={isSpeaking ? palette.onAccent : palette.accent}
                />
              </View>
            </PressableSurface>
          ) : null}

          {/* Dharm Veer Pin / Fullscreen Toggle Button */}
          <PressableSurface
            haptic="selection"
            onPress={() => {
              chrome.interact();
              togglePin();
            }}
            accessibilityRole="switch"
            accessibilityLabel={pinned ? "Unpin controls" : "Pin controls"}
            accessibilityState={{ checked: pinned }}
            style={styles.dharmBtnSmall}
          >
            <View
              style={[
                styles.dharmBtnSmallInner,
                {
                  backgroundColor: pinned ? palette.accent : palette.well,
                  borderColor: palette.border,
                },
              ]}
            >
              <Feather
                name={pinned ? "minimize-2" : "maximize-2"}
                size={16}
                color={pinned ? palette.onAccent : palette.accent}
              />
            </View>
          </PressableSurface>

          {/* Two-Page Illustrated Spread Toggle */}
          <PressableSurface
            haptic="selection"
            onPress={() => {
              chrome.interact();
              setIsSpreadMode((prev) => !prev);
            }}
            style={styles.dharmBtnSmall}
            accessibilityRole="button"
            accessibilityLabel={isSpreadMode ? "Switch to vertical scroll" : "Switch to two-page illustrated spread"}
          >
            <View
              style={[
                styles.dharmBtnSmallInner,
                {
                  backgroundColor: isSpreadMode ? palette.accent : palette.well,
                  borderColor: isSpreadMode ? palette.accent : palette.border,
                },
              ]}
            >
              <Feather
                name={isSpreadMode ? "layout" : "columns"}
                size={16}
                color={isSpreadMode ? palette.onAccent : palette.accent}
              />
            </View>
          </PressableSurface>
        </View>
      </Animated.View>

      {/* ── 2. Full-Screen Horizontal Paging Carousel (Edge-to-Edge) ── */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(event) => {
          chrome.interact();
          const newIndex = Math.round(event.nativeEvent.contentOffset.x / screenWidth);
          if (newIndex !== safePage && newIndex >= 0 && newIndex < totalPages) {
            setCurrentPage(newIndex);
            if (Platform.OS !== "web") {
              void Haptics.selectionAsync();
            }
          }
        }}
        style={styles.pagerScrollView}
      >
        {bodyParagraphs.map((paragraph, pageIndex) => {
          const sceneArt = getPanchatantraSceneArtwork(katha.id, pageIndex);
          const isMultiScene = hasDedicatedSceneArtwork(katha.id);
          const isFinalPage = pageIndex === totalPages - 1;
          const framing = MASTERWORK_SCENE_FRAMING[Math.min(pageIndex, MASTERWORK_SCENE_FRAMING.length - 1)];
          const stageInfo = SCENE_STAGE_LABELS[Math.min(pageIndex, SCENE_STAGE_LABELS.length - 1)];

          // Extract drop cap letter for scene 0 or intermediate scenes
          const trimmed = paragraph.trim();
          let dropCap = "";
          let remainderText = trimmed;
          if (trimmed.length > 0) {
            if (trimmed.startsWith('"') || trimmed.startsWith("“")) {
              dropCap = trimmed.slice(0, 2);
              remainderText = trimmed.slice(2);
            } else {
              dropCap = trimmed.charAt(0);
              remainderText = trimmed.slice(1);
            }
          }

          const isLandscapeLayout = isSpreadMode || screenWidth > screenHeight;
          const slideStyle = isSpreadMode && screenWidth < screenHeight
            ? [
                styles.pageSlide,
                {
                  width: screenHeight,
                  height: screenWidth,
                  position: 'absolute' as const,
                  top: (screenHeight - screenWidth) / 2,
                  left: (screenWidth - screenHeight) / 2,
                  transform: [{ rotate: '90deg' as const }],
                  flexDirection: 'row' as const,
                },
              ]
            : [
                styles.pageSlide,
                {
                  width: screenWidth,
                  height: screenHeight,
                  flexDirection: isLandscapeLayout ? ('row' as const) : ('column' as const),
                },
              ];

          return (
            <View key={pageIndex} style={slideStyle}>
              {/* Top (or Left in Spread): Grand Scene Illustration */}
              <View
                style={[
                  styles.illustrationStage,
                  isLandscapeLayout
                    ? { width: '50%', height: '100%' }
                    : { height: artHeight, width: screenWidth },
                ]}
              >
                {sceneArt ? (
                  <PressableSurface
                    haptic="selection"
                    onPress={() => handleOpenFullscreen(pageIndex)}
                    accessibilityRole="button"
                    accessibilityLabel={`Expand scene ${pageIndex + 1} artwork full screen`}
                    style={StyleSheet.absoluteFill}
                  >
                    <Image
                      source={sceneArt}
                      style={[
                        StyleSheet.absoluteFill,
                        !isMultiScene && {
                          transform: [
                            { scale: framing.scale },
                            { translateX: framing.translateX },
                            { translateY: framing.translateY },
                          ],
                        },
                      ]}
                      contentFit="cover"
                      contentPosition="center"
                      priority="high"
                      cachePolicy="memory-disk"
                      transition={250}
                      accessibilityLabel={`${title} scene ${pageIndex + 1}`}
                    />

                    {/* Ornate Gold Filigree Corners */}
                    <View style={[styles.cornerFiligree, styles.cornerTL]}>
                      <Text style={styles.filigreeSymbol}>❦</Text>
                    </View>
                    <View style={[styles.cornerFiligree, styles.cornerTR]}>
                      <Text style={styles.filigreeSymbol}>❦</Text>
                    </View>

                    {/* Scene Badge On Image */}
                    <View style={styles.imageSceneBadge}>
                      <Text style={styles.imageSceneBadgeText}>
                        {isFinalPage
                          ? localizedLabel(activeLanguage, 'WISDOM MORAL', 'कथा बोध', 'ਅੰਤਿਮ ਸਿੱਖਿਆ')
                          : localizedLabel(activeLanguage, `SCENE ${pageIndex + 1} OF ${totalPages}`, `दृश्य ${pageIndex + 1} / ${totalPages}`, `ਦ੍ਰਿਸ਼ ${pageIndex + 1} / ${totalPages}`)}
                      </Text>
                    </View>

                    {/* Tap to Expand Hint Badge */}
                    <View style={styles.imageExpandHintPill}>
                      <Feather name="maximize-2" size={10} color={COLORS.onMediaWhite} />
                      <Text style={styles.imageExpandHintText}>
                        {localizedLabel(activeLanguage, "Expand", "बड़ा करें", "ਵੱਡਾ ਕਰੋ")}
                      </Text>
                    </View>

                    {/* Subtle Golden Aura overlay on single-masterwork wisdom finale */}
                    {!isMultiScene && isFinalPage ? (
                      <LinearGradient
                        colors={[
                          OVERLAYS.metallicGold[0.06],
                          OVERLAYS.metallicGold[0.18],
                          "transparent",
                        ]}
                        style={StyleSheet.absoluteFill}
                        pointerEvents="none"
                      />
                    ) : null}

                    {/* Bottom Vignette Gradients blending into parchment below */}
                    {!isLandscapeLayout ? (
                      <LinearGradient
                        colors={[
                          "transparent",
                          withAlpha(parchmentBg, 0.4),
                          parchmentBg,
                        ]}
                        style={styles.imageBottomVignette}
                        pointerEvents="none"
                      />
                    ) : null}
                  </PressableSurface>
                ) : (
                  /* Authentic Indian Manuscript Folio Bookplate for unillustrated tales */
                  <View
                    style={[
                      styles.folioBookplate,
                      {
                        backgroundColor: isDark ? FEATURE_COLORS.panchatantraStorybookView.surfaceDark : FEATURE_COLORS.panchatantraStorybookView.surfaceLight,
                      },
                    ]}
                  >
                    <View style={styles.folioInnerBorder}>
                      {/* Ornate Corner Filigree on Folio */}
                      <View style={[styles.cornerFiligree, styles.folioCornerTL]}>
                        <Text style={[styles.filigreeSymbol, { color: OVERLAYS.amber[0.55] }]}>❦</Text>
                      </View>
                      <View style={[styles.cornerFiligree, styles.folioCornerTR]}>
                        <Text style={[styles.filigreeSymbol, { color: OVERLAYS.amber[0.55] }]}>❦</Text>
                      </View>
                      <View style={[styles.cornerFiligree, styles.folioCornerBL]}>
                        <Text style={[styles.filigreeSymbol, { color: OVERLAYS.amber[0.55] }]}>❦</Text>
                      </View>
                      <View style={[styles.cornerFiligree, styles.folioCornerBR]}>
                        <Text style={[styles.filigreeSymbol, { color: OVERLAYS.amber[0.55] }]}>❦</Text>
                      </View>

                      <View style={styles.folioHeader}>
                        <Text style={styles.folioHeaderSymbol}>✦</Text>
                        <Text style={[styles.folioHeaderText, { fontFamily: headingFontFamily }]}>
                          {activeLanguage === "hi"
                            ? `पञ्चतन्त्र · ${stageInfo.hi}`
                            : activeLanguage === "pa"
                              ? `ਪੰਚਤੰਤਰ · ${stageInfo.pa}`
                              : `PANCHATANTRA · ${stageInfo.en}`}
                        </Text>
                        <Text style={styles.folioHeaderSymbol}>✦</Text>
                      </View>

                      <View style={styles.folioMedallion}>
                        <Text style={styles.folioMedallionEmoji}>
                          {isFinalPage ? "🪷" : katha.portrait ?? stageInfo.icon}
                        </Text>
                      </View>

                      <Text numberOfLines={2} style={[styles.folioTitle, { fontFamily: headingFontFamily }]}>
                        {title}
                      </Text>

                      <View style={styles.folioBottomBanner}>
                        <Text style={[styles.folioSubtext, { fontFamily: FONTS.sansSemiBold }]}>
                          {stageInfo.icon} {localizedLabel(activeLanguage, `SCENE ${pageIndex + 1} OF ${totalPages} · ANCIENT WISDOM`, `दृश्य ${pageIndex + 1} / ${totalPages} · प्राचीन ज्ञान`, `ਦ੍ਰਿਸ਼ ${pageIndex + 1} / ${totalPages} · ਪ੍ਰਾਚੀਨ ਗਿਆਨ`)}
                        </Text>
                      </View>
                    </View>
                  </View>
                )}
              </View>

              {/* Bottom (or Right in Spread): Parchment Story Card */}
              <View
                style={[
                  styles.parchmentPage,
                  isLandscapeLayout
                    ? {
                        width: '50%',
                        height: '100%',
                        borderTopWidth: 0,
                        borderLeftWidth: 1,
                        borderLeftColor: parchmentBorder,
                      }
                    : {
                        borderTopColor: parchmentBorder,
                      },
                  { backgroundColor: parchmentBg },
                ]}
              >
                {/* Parchment Subheader with Scene Tag and [-- A ++] Font Controls */}
                <View style={styles.parchmentHeaderBar}>
                  <Text style={[styles.parchmentSceneTag, { color: accent, fontFamily: FONTS.sansSemiBold }]}>
                    {isFinalPage
                      ? localizedLabel(activeLanguage, 'WISDOM FRUIT', 'कथा का फल (बोध)', 'ਕਥਾ ਦਾ ਸਿੱਖਿਆ-ਫਲ')
                      : localizedLabel(activeLanguage, `SCENE ${pageIndex + 1}`, `दृश्य ${pageIndex + 1}`, `ਦ੍ਰਿਸ਼ ${pageIndex + 1}`)}
                  </Text>

                  <View
                    style={[
                      styles.fontScalerPill,
                      {
                        backgroundColor: isDark ? OVERLAYS.white[0.08] : OVERLAYS.black[0.05],
                        borderColor: isDark ? OVERLAYS.gold[0.3] : FEATURE_COLORS.panchatantraStorybookView.borderLight,
                      },
                    ]}
                  >
                    <PressableSurface
                      haptic="selection"
                      onPress={handleDecreaseFontSize}
                      disabled={fontScaleIndex === 0}
                      accessibilityLabel="Decrease text size (--)"
                      style={[styles.fontScaleBtn, fontScaleIndex === 0 && { opacity: 0.28 }]}
                    >
                      <Text style={[styles.fontScaleSign, { color: theme.text, fontFamily: FONTS.sansSemiBold }]}>
                        --
                      </Text>
                    </PressableSurface>

                    <View
                      style={[
                        styles.fontScaleDivider,
                        { backgroundColor: isDark ? OVERLAYS.white[0.15] : OVERLAYS.black[0.12] },
                      ]}
                    />

                    <View style={styles.fontScaleCenterBadge}>
                      <Text style={[styles.fontScaleBadgeText, { color: accent, fontFamily: FONTS.serifBold }]}>
                        A
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.fontScaleDivider,
                        { backgroundColor: isDark ? OVERLAYS.white[0.15] : OVERLAYS.black[0.12] },
                      ]}
                    />

                    <PressableSurface
                      haptic="selection"
                      onPress={handleIncreaseFontSize}
                      disabled={fontScaleIndex === STORYBOOK_FONT_SCALES.length - 1}
                      accessibilityLabel="Increase text size (++)"
                      style={[styles.fontScaleBtn, fontScaleIndex === STORYBOOK_FONT_SCALES.length - 1 && { opacity: 0.28 }]}
                    >
                      <Text style={[styles.fontScaleSign, { color: theme.text, fontFamily: FONTS.sansSemiBold }]}>
                        ++
                      </Text>
                    </PressableSurface>
                  </View>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={[
                    styles.parchmentScrollContent,
                    { paddingBottom: insets.bottom + 70 },
                  ]}
                  bounces={false}
                >
                  {isFinalPage ? (
                    /* Final Moral Celebration Screen */
                    <View style={styles.moralCelebrationContainer}>
                      <View style={[styles.moralSealBadge, { backgroundColor: `${accent}18`, borderColor: `${accent}45` }]}>
                        <View style={[styles.moralSealInner, { backgroundColor: `${accent}25` }]}>
                          <Feather name="award" size={24} color={accent} />
                        </View>
                        <Text style={[styles.moralSealTag, { color: accent, fontFamily: FONTS.sansSemiBold }]}>
                          {localizedLabel(activeLanguage, 'THE WISDOM FRUIT', 'कथा का फल (बोध)', 'ਕਥਾ ਦਾ ਸਿੱਖਿਆ-ਫਲ')}
                        </Text>
                      </View>

                      <Text
                        style={[
                          styles.moralParagraph,
                          {
                            color: theme.text,
                            fontFamily: headingFontFamily,
                            fontSize: fontStyle.fontSize + 2,
                            lineHeight: fontStyle.lineHeight + 4,
                          },
                        ]}
                      >
                        “{moralText}”
                      </Text>

                      <Text
                        style={[
                          styles.moralClosingBody,
                          {
                            color: theme.dim,
                            fontFamily: textFontFamily,
                            fontSize: fontStyle.fontSize - 1,
                            lineHeight: fontStyle.lineHeight - 1,
                          },
                        ]}
                      >
                        {paragraph}
                      </Text>

                      {/* Meaningful Wisdom Actions: Niti Treasury and Finish Reading */}
                      <View style={styles.wisdomActionsContainer}>
                        <View style={styles.wisdomActionsRow}>
                          <PressableSurface
                            // The haptic follows the result (a save, an un-save or a failure), not the touch.
                            haptic="none"
                            disabled={!treasury.ready}
                            onPress={() => { void handleSaveNitiTreasury(); }}
                            accessibilityRole="button"
                            accessibilityLabel={treasury.saved
                              ? localizedLabel(activeLanguage, 'Saved to Treasury. Tap to remove.', 'कोश में सहेजा गया। हटाने के लिए टैप करें।', 'ਕੋਸ਼ ਵਿੱਚ ਸੰਭਾਲਿਆ। ਹਟਾਉਣ ਲਈ ਟੈਪ ਕਰੋ।')
                              : localizedLabel(activeLanguage, 'Save to Treasury', 'नीति कोश में सहेजें', 'ਨੀਤੀ ਕੋਸ਼ ਵਿੱਚ ਸੰਭਾਲੋ')}
                            accessibilityState={{ selected: treasury.saved, disabled: !treasury.ready }}
                            style={styles.wisdomActionSecondaryBtnWrap}
                          >
                            <View
                              style={[
                                styles.wisdomActionSecondaryBtn,
                                {
                                  // Reader paper tokens (the same ones the rest of this page uses), so the
                                  // buttons follow Bhojpatra, Sandhya and Temple Night, not a fixed light or dark.
                                  borderColor: treasury.saved ? accent : theme.border,
                                  backgroundColor: treasury.saved ? withAlpha(accent, 0.12) : theme.cardSoft,
                                },
                              ]}
                            >
                              <Feather name="bookmark" size={15} color={treasury.saved ? accent : theme.text} />
                              <Text
                                style={[
                                  styles.wisdomActionSecondaryText,
                                  { color: treasury.saved ? accent : theme.text, fontFamily: FONTS.sansSemiBold },
                                ]}
                              >
                                {treasury.saved
                                  ? localizedLabel(activeLanguage, 'Saved to Treasury', 'कोश में सहेजा गया', 'ਕੋਸ਼ ਵਿੱਚ ਸੰਭਾਲਿਆ')
                                  : localizedLabel(activeLanguage, 'Save to Treasury', 'नीति कोश में सहेजें', 'ਨੀਤੀ ਕੋਸ਼ ਵਿੱਚ ਸੰਭਾਲੋ')}
                              </Text>
                            </View>
                          </PressableSurface>

                          {onComplete ? (
                            <PressableSurface
                              haptic="selection"
                              onPress={onComplete}
                              style={styles.wisdomActionSecondaryBtnWrap}
                            >
                              <View
                                style={[
                                  styles.wisdomActionSecondaryBtn,
                                  { borderColor: theme.border, backgroundColor: theme.cardSoft },
                                ]}
                              >
                                <Feather name="check" size={15} color={theme.text} />
                                <Text style={[styles.wisdomActionSecondaryText, { color: theme.text, fontFamily: FONTS.sansSemiBold }]}>
                                  {localizedLabel(activeLanguage, 'Finish Reading', 'पठन पूर्ण करें', 'ਪੜ੍ਹਨਾ ਪੂਰਾ ਕਰੋ')}
                                </Text>
                              </View>
                            </PressableSurface>
                          ) : null}
                        </View>
                      </View>
                    </View>
                  ) : (
                    /* Standard Story Scene with Drop Cap */
                    <View style={styles.sceneBodyWrapper}>
                      {pageIndex === 0 && dropCap ? (
                        <View style={styles.dropCapRow}>
                          <View
                            style={[
                              styles.dropCapBox,
                              {
                                width: currentScale.dropCapSize,
                                height: currentScale.dropCapSize,
                                backgroundColor: `${accent}16`,
                                borderColor: `${accent}40`,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.dropCapLetter,
                                {
                                  fontSize: currentScale.dropCapFont,
                                  lineHeight: currentScale.dropCapSize - 8,
                                  color: accent,
                                  fontFamily: headingFontFamily,
                                },
                              ]}
                            >
                              {dropCap}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.bodyText,
                              {
                                color: theme.text,
                                fontFamily: textFontFamily,
                                fontSize: fontStyle.fontSize,
                                lineHeight: fontStyle.lineHeight,
                              },
                            ]}
                          >
                            {remainderText}
                          </Text>
                        </View>
                      ) : (
                        <Text
                          style={[
                            styles.bodyText,
                            {
                              color: theme.text,
                              fontFamily: textFontFamily,
                              fontSize: fontStyle.fontSize,
                              lineHeight: fontStyle.lineHeight,
                            },
                          ]}
                        >
                          {paragraph}
                        </Text>
                      )}
                    </View>
                  )}
                </ScrollView>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* ── 3. Floating Bottom Navigation Bar (Prev / Next & Scene Beads) with 3.5s Full-Screen Fade ── */}
      <Animated.View
        style={[
          styles.bottomBar,
          {
            paddingBottom: Math.max(insets.bottom + 8, 22),
            opacity: controlsProgress,
            transform: [
              {
                translateY: controlsProgress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [80, 0],
                }),
              },
            ],
          },
        ]}
        pointerEvents={controlsVisible ? "auto" : "none"}
      >
        <View
          style={[
            styles.capsuleBar,
            {
              backgroundColor: palette.capsule,
              borderColor: palette.glassBorder,
              boxShadow: palette.floatingShadow,
            },
          ]}
        >
          {/* Left: Prev Scene Button */}
          <PressableSurface
            haptic="selection"
            onPress={() => {
              chrome.interact();
              goToPage(safePage - 1);
            }}
            disabled={safePage === 0}
            style={{ opacity: safePage === 0 ? 0.3 : 1 }}
            accessibilityRole="button"
            accessibilityLabel="Previous scene"
          >
            <View
              style={[
                styles.capsuleBtn,
                {
                  backgroundColor: palette.well,
                  borderColor: palette.border,
                },
              ]}
            >
              <Feather name="chevron-left" size={16} color={palette.accent} />
              <Text style={[styles.capsuleBtnText, { color: palette.text, fontFamily: FONTS.sansSemiBold }]}>
                Prev
              </Text>
            </View>
          </PressableSurface>

          {/* Center: 6 Illuminated Scene Beads */}
          <View style={styles.beadsRow}>
            {Array.from({ length: totalPages }).map((_, i) => (
              <PressableSurface
                key={i}
                onPress={() => {
                  chrome.interact();
                  goToPage(i);
                }}
                style={styles.beadTouch}
                accessibilityRole="button"
                accessibilityLabel={`Go to page ${i + 1}`}
              >
                <View
                  style={[
                    styles.beadDot,
                    {
                      backgroundColor: i === safePage ? palette.accent : `${palette.dim}45`,
                      width: i === safePage ? 20 : 6,
                    },
                  ]}
                />
              </PressableSurface>
            ))}
          </View>

          {/* Right: Next Scene / Complete */}
          {safePage < totalPages - 1 ? (
            <PressableSurface
              haptic="selection"
              onPress={() => {
                chrome.interact();
                goToPage(safePage + 1);
              }}
              accessibilityRole="button"
              accessibilityLabel="Next scene"
            >
              <View
                style={[
                  styles.capsuleBtn,
                  {
                    backgroundColor: palette.accent,
                    borderColor: palette.accent,
                  },
                ]}
              >
                <Text style={[styles.capsuleBtnText, { color: palette.onAccent, fontFamily: FONTS.sansSemiBold }]}>
                  Next
                </Text>
                <Feather name="chevron-right" size={16} color={palette.onAccent} />
              </View>
            </PressableSurface>
          ) : (
            <PressableSurface
              haptic="impact"
              onPress={() => {
                chrome.interact();
                onComplete?.();
              }}
              accessibilityRole="button"
              accessibilityLabel="Finish story"
            >
              <View
                style={[
                  styles.capsuleBtn,
                  {
                    backgroundColor: palette.accent,
                    borderColor: palette.accent,
                  },
                ]}
              >
                <Feather name="check" size={15} color={palette.onAccent} />
                <Text style={[styles.capsuleBtnText, { color: palette.onAccent, fontFamily: FONTS.sansSemiBold }]}>
                  {localizedLabel(activeLanguage, "Done", "पूर्ण", "ਸਮਾਪਤ")}
                </Text>
              </View>
            </PressableSurface>
          )}
        </View>
      </Animated.View>

      {/* Resume (Phase 5): "Resumed where you left off · Scene 4 · Start over" */}
      {resume.banner ? (
        <View pointerEvents="box-none" style={{ position: "absolute", left: 16, right: 16, bottom: insets.bottom + 96 }}>
          <PagedResumeBanner
            text={resume.banner}
            startOverLabel={storyCopy.startOver}
            onStartOver={resume.startOver}
            theme={theme}
            accent={accent}
          />
        </View>
      ) : null}

      {/* Fullscreen Artwork Viewer Modal (Option A) */}
      <PanchatantraFullscreenArtModal
        visible={fullscreenModalVisible}
        onClose={() => setFullscreenModalVisible(false)}
        artworkSource={getPanchatantraSceneArtwork(katha.id, fullscreenSceneIndex)}
        title={title}
        sceneIndex={fullscreenSceneIndex}
        totalPages={totalPages}
        paragraph={bodyParagraphs[fullscreenSceneIndex] ?? ''}
        moralText={moralText}
        isFinalPage={fullscreenSceneIndex === totalPages - 1}
        activeLanguage={activeLanguage}
        onPrevScene={fullscreenSceneIndex > 0 ? () => setFullscreenSceneIndex((p) => p - 1) : undefined}
        onNextScene={fullscreenSceneIndex < totalPages - 1 ? () => setFullscreenSceneIndex((p) => p + 1) : undefined}
      />
    </View>
  );
}

