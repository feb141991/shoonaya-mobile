import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
  Platform,
  ScrollView,
  StatusBar,
  ImageSourcePropType,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Feather from '@expo/vector-icons/Feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { PressableSurface } from '@/components/ui/PressableSurface';
import { COLORS, OVERLAYS, FONTS, RADII, KATHA_VIEW_ACCENT, FULLSCREEN_VIEWER, READER_PAPER } from '@/lib/constants';

export interface PanchatantraFullscreenArtModalProps {
  visible: boolean;
  onClose: () => void;
  artworkSource: ImageSourcePropType | null;
  title: string;
  sceneIndex: number;
  totalPages: number;
  paragraph: string;
  moralText: string;
  isFinalPage: boolean;
  activeLanguage: 'en' | 'hi' | 'pa';
  onPrevScene?: () => void;
  onNextScene?: () => void;
}

function localizedSceneLabel(lang: 'en' | 'hi' | 'pa', enText: string, hiText: string, paText: string): string {
  if (lang === 'hi') return hiText;
  if (lang === 'pa') return paText;
  return enText;
}

export function PanchatantraFullscreenArtModal({
  visible,
  onClose,
  artworkSource,
  title,
  sceneIndex,
  totalPages,
  paragraph,
  moralText,
  isFinalPage,
  activeLanguage,
  onPrevScene,
  onNextScene,
}: PanchatantraFullscreenArtModalProps) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [isRotated, setIsRotated] = useState(false);
  const [showTextDrawer, setShowTextDrawer] = useState(true);
  const accent = KATHA_VIEW_ACCENT.panchatantra;

  if (!visible) return null;

  // Every path that closes this modal (the X button and the hardware back/gesture via
  // onRequestClose) goes through this handler, so rotation/drawer state resets here rather
  // than in an effect keyed on `visible` — the next open then starts fresh with no extra render.
  const handleClose = () => {
    setIsRotated(false);
    setShowTextDrawer(true);
    onClose();
  };

  const handleToggleRotate = () => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    setIsRotated((prev) => !prev);
  };

  const handleToggleText = () => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    setShowTextDrawer((prev) => !prev);
  };

  // Dimensions when rotated 90 degrees to landscape
  const landscapeWidth = screenHeight;
  const landscapeHeight = screenWidth;
  const rotateTranslateX = (screenWidth - screenHeight) / 2;
  const rotateTranslateY = (screenHeight - screenWidth) / 2;

  const fontDevanagari = activeLanguage === 'hi';
  const textFontFamily = fontDevanagari
    ? FONTS.devanagari
    : activeLanguage === 'pa'
      ? Platform.OS === 'ios' ? 'System' : 'sans-serif'
      : FONTS.serif;
  const headingFontFamily = fontDevanagari
    ? FONTS.devanagariBold
    : activeLanguage === 'pa'
      ? Platform.OS === 'ios' ? 'System' : 'sans-serif'
      : FONTS.serifBold;

  const sceneLabel = isFinalPage
    ? localizedSceneLabel(activeLanguage, 'WISDOM MORAL', 'कथा बोध', 'ਅੰਤਿਮ ਸਿੱਖਿਆ')
    : localizedSceneLabel(activeLanguage, `SCENE ${sceneIndex + 1} OF ${totalPages}`, `दृश्य ${sceneIndex + 1} / ${totalPages}`, `ਦ੍ਰਿਸ਼ ${sceneIndex + 1} / ${totalPages}`);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <StatusBar hidden={isRotated} barStyle="light-content" />
      <View style={styles.backdrop}>
        {/* Main Canvas View (Rotatable 90° for Landscape Reading) */}
        <View
          style={[
            styles.canvasContainer,
            isRotated
              ? {
                  width: landscapeWidth,
                  height: landscapeHeight,
                  position: 'absolute',
                  top: rotateTranslateY,
                  left: rotateTranslateX,
                  transform: [{ rotate: '90deg' }],
                }
              : { width: screenWidth, height: screenHeight },
          ]}
        >
          {/* Edge-to-Edge Artwork */}
          {artworkSource ? (
            <Image
              source={artworkSource}
              style={StyleSheet.absoluteFill}
              contentFit={isRotated ? 'cover' : 'contain'}
              contentPosition="center"
              priority="high"
              cachePolicy="memory-disk"
              transition={200}
              accessibilityLabel={`${title} scene ${sceneIndex + 1} full screen`}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.emptyArtworkFallback]}>
              <Text style={styles.fallbackEmoji}>🪷</Text>
            </View>
          )}

          {/* Top Control Bar with Glass Gradient */}
          <LinearGradient
            colors={[OVERLAYS.black[0.85], OVERLAYS.black[0.4], 'transparent']}
            style={[
              styles.topControlBar,
              { paddingTop: isRotated ? 14 : Math.max(insets.top + 6, 16) },
            ]}
          >
            {/* Close Button */}
            <PressableSurface
              haptic="selection"
              onPress={handleClose}
              style={styles.iconCircleBtn}
              accessibilityRole="button"
              accessibilityLabel="Close full screen viewer"
            >
              <Feather name="x" size={20} color={COLORS.onMediaWhite} />
            </PressableSurface>

            {/* Scene Info */}
            <View style={styles.centerBadgeWrap}>
              <Text numberOfLines={1} style={[styles.storyTitleText, { fontFamily: headingFontFamily }]}>
                {title}
              </Text>
              <View style={styles.scenePill}>
                <View style={[styles.sceneDot, { backgroundColor: COLORS.brandGold }]} />
                <Text style={styles.scenePillText}>{sceneLabel}</Text>
              </View>
            </View>

            {/* Right Actions: Rotate Toggle & Subtitle Text Toggle */}
            <View style={styles.rightActionsRow}>
              {/* Text Toggle */}
              <PressableSurface
                haptic="selection"
                onPress={handleToggleText}
                style={[
                  styles.iconCircleBtn,
                  showTextDrawer && { backgroundColor: `${accent}40`, borderColor: accent },
                ]}
                accessibilityRole="button"
                accessibilityLabel={showTextDrawer ? 'Hide story text' : 'Show story text'}
              >
                <Feather
                  name="book-open"
                  size={17}
                  color={showTextDrawer ? accent : COLORS.onMediaWhite}
                />
              </PressableSurface>

              {/* Rotate to Horizontal / Vertical */}
              <PressableSurface
                haptic="selection"
                onPress={handleToggleRotate}
                style={[
                  styles.iconCircleBtn,
                  isRotated && { backgroundColor: `${accent}40`, borderColor: accent },
                ]}
                accessibilityRole="button"
                accessibilityLabel={isRotated ? 'Rotate to vertical' : 'Rotate to horizontal widescreen'}
              >
                <Feather
                  name="rotate-cw"
                  size={17}
                  color={isRotated ? accent : COLORS.onMediaWhite}
                />
              </PressableSurface>
            </View>
          </LinearGradient>

          {/* Bottom Story Text Subtitle Drawer (Toggleable) */}
          {showTextDrawer ? (
            <View
              style={[
                styles.bottomDrawerWrapper,
                { paddingBottom: isRotated ? 12 : Math.max(insets.bottom + 8, 16) },
              ]}
            >
              <LinearGradient
                colors={['transparent', OVERLAYS.black[0.75], OVERLAYS.black[0.85]]}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />

              <View style={styles.drawerCard}>
                {/* Scene Subheader with Navigation */}
                <View style={styles.drawerHeaderRow}>
                  <Text style={[styles.drawerSceneTag, { color: accent, fontFamily: FONTS.sansSemiBold }]}>
                    {isFinalPage
                      ? localizedSceneLabel(activeLanguage, 'WISDOM FRUIT', 'कथा का फल (बोध)', 'ਕਥਾ ਦਾ ਸਿੱਖਿਆ-ਫਲ')
                      : localizedSceneLabel(activeLanguage, `SCENE ${sceneIndex + 1}`, `दृश्य ${sceneIndex + 1}`, `ਦ੍ਰਿਸ਼ ${sceneIndex + 1}`)}
                  </Text>

                  {/* Prev/Next Mini Controls */}
                  <View style={styles.drawerNavRow}>
                    {onPrevScene ? (
                      <PressableSurface
                        haptic="selection"
                        onPress={onPrevScene}
                        disabled={sceneIndex === 0}
                        style={[styles.drawerNavBtn, sceneIndex === 0 && { opacity: 0.3 }]}
                        accessibilityRole="button"
                        accessibilityLabel="Previous scene"
                      >
                        <Feather name="chevron-left" size={15} color={COLORS.onMediaWhite} />
                      </PressableSurface>
                    ) : null}

                    {onNextScene ? (
                      <PressableSurface
                        haptic="selection"
                        onPress={onNextScene}
                        disabled={sceneIndex === totalPages - 1}
                        style={[styles.drawerNavBtn, sceneIndex === totalPages - 1 && { opacity: 0.3 }]}
                        accessibilityRole="button"
                        accessibilityLabel="Next scene"
                      >
                        <Feather name="chevron-right" size={15} color={COLORS.onMediaWhite} />
                      </PressableSurface>
                    ) : null}
                  </View>
                </View>

                {/* Text Scroll */}
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  style={styles.drawerScroll}
                  contentContainerStyle={styles.drawerScrollContent}
                  nestedScrollEnabled
                >
                  {isFinalPage && moralText ? (
                    <Text style={[styles.drawerMoralQuote, { color: COLORS.brandGold, fontFamily: headingFontFamily }]}>
                      “{moralText}”
                    </Text>
                  ) : null}
                  <Text style={[styles.drawerBodyText, { color: READER_PAPER.templeNight.text, fontFamily: textFontFamily }]}>
                    {paragraph}
                  </Text>
                </ScrollView>
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: FULLSCREEN_VIEWER.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvasContainer: {
    position: 'relative',
    backgroundColor: FULLSCREEN_VIEWER.bg,
    overflow: 'hidden',
  },
  emptyArtworkFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FULLSCREEN_VIEWER.fallbackBg,
  },
  fallbackEmoji: {
    fontSize: 52,
  },
  topControlBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  iconCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.pill,
    backgroundColor: OVERLAYS.black[0.6],
    borderWidth: 1,
    borderColor: OVERLAYS.white[0.2],
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBadgeWrap: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  storyTitleText: {
    color: COLORS.onMediaWhite,
    fontSize: 14,
    textAlign: 'center',
  },
  scenePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  sceneDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  scenePillText: {
    color: COLORS.brandGold,
    fontSize: 10.5,
    fontFamily: FONTS.sansSemiBold,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  rightActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bottomDrawerWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 25,
    paddingHorizontal: 16,
    paddingTop: 24,
  },
  drawerCard: {
    backgroundColor: FULLSCREEN_VIEWER.drawerBg,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: OVERLAYS.gold[0.3],
    padding: 14,
    maxHeight: 160,
  },
  drawerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  drawerSceneTag: {
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  drawerNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  drawerNavBtn: {
    width: 26,
    height: 26,
    borderRadius: RADII.pill,
    backgroundColor: OVERLAYS.white[0.12],
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerScroll: {
    maxHeight: 110,
  },
  drawerScrollContent: {
    paddingBottom: 4,
  },
  drawerMoralQuote: {
    fontSize: 13.5,
    lineHeight: 19,
    fontStyle: 'italic',
    marginBottom: 4,
  },
  drawerBodyText: {
    fontSize: 13,
    lineHeight: 19.5,
  },
});
