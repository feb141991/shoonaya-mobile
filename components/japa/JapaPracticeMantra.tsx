import { Text, View } from 'react-native';

import { FEATURE_COLORS, FONTS, SHADOWS, TYPE } from '@/lib/constants';
import { getMantraScriptFont } from '@/lib/japaPresentation';
import type { JapaMantra } from '@/lib/traditions';

// The mantra being counted, shown inside the mala under the bead count, so the person
// can see what they are chanting without leaving the full-screen practice.
//
// Geometry (units are points on a 440-wide phone; the ring is drawn at `ringScale`):
// the bead count is centred on the ring's centre and, with the "tap anywhere to begin"
// hint, reaches about 45 points below it. The mantra starts 64 points below the centre,
// clear of that hint, and its width stays inside the ring's lower interior.
//
// It sits on a surface, not on the scene: the readability disc behind the count is only
// 258 points across, so a line this far down would otherwise land on the artwork and, on a
// dark scene in light mode, nearly vanish. The surface pair is the one the round-complete
// banner uses, with the border and shadow the Sound pill uses (both in JapaPracticeScreen).
export const PRACTICE_MANTRA_TOP = 64;
export const PRACTICE_MANTRA_MAX_WIDTH = 250;

type Props = {
  mantra: Pick<JapaMantra, 'devanagari' | 'transliteration' | 'label'>;
  isDark: boolean;
  brandColor: string;
  textColor: string;
  mutedColor: string;
  /** Same vertical shift the bead count gets, so the two stay together on every screen height. */
  ringCenterOffset: number;
  ringScale: number;
};

export function JapaPracticeMantra({ mantra, isDark, brandColor, textColor, mutedColor, ringCenterOffset, ringScale }: Props) {
  const script = mantra.devanagari.trim();
  const romanised = mantra.transliteration.trim();
  // Nothing to show is not an empty box: a mantra with no text renders nothing at all.
  if (!script && !romanised) return null;
  // A smaller ring on a small phone gets a smaller reach; a bigger one never grows past the phone-sized design.
  const reach = Math.min(1, ringScale);

  return (
    <View
      pointerEvents="none"
      accessible
      accessibilityLabel={`Mantra: ${mantra.label}`}
      style={{
        position: 'absolute',
        top: '50%',
        left: 0,
        right: 0,
        marginTop: PRACTICE_MANTRA_TOP * reach,
        alignItems: 'center',
        transform: [{ translateY: ringCenterOffset }],
      }}
    >
      <View
        testID="japa-practice-mantra-card"
        style={{
          maxWidth: PRACTICE_MANTRA_MAX_WIDTH * reach,
          alignItems: 'center',
          paddingHorizontal: 18,
          paddingVertical: 4,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: `${brandColor}35`,
          backgroundColor: isDark ? FEATURE_COLORS.japa.surfaceDark2 : FEATURE_COLORS.japa.surfaceLight3,
          boxShadow: isDark ? SHADOWS.sm.dark : SHADOWS.sm.light,
        }}
      >
        {script ? (
          <Text
            numberOfLines={2}
            maxFontSizeMultiplier={1.3}
            style={{
              fontFamily: getMantraScriptFont(script, FONTS),
              fontSize: 24,
              lineHeight: 36,
              paddingTop: 6,
              textAlign: 'center',
              color: textColor,
            }}
          >
            {script}
          </Text>
        ) : null}
        {romanised ? (
          <Text
            numberOfLines={2}
            maxFontSizeMultiplier={1.3}
            style={{ ...TYPE.body, fontStyle: 'italic', textAlign: 'center', color: mutedColor, marginTop: 2 }}
          >
            {romanised}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
