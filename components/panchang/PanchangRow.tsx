import { Pressable, Text, View } from 'react-native';
import { COLORS, FEATURE_COLORS, FONTS, OVERLAYS, SHADOWS, themeColor } from '@/lib/constants';
import { PANCHANG_INFO_TEXT as INFO_TEXT } from '@/lib/panchangInfoText';

// The card and the labelled value row of the Panchang screen.

export function GlassCard({ children, style, isDark = true }: { children: React.ReactNode; style?: object; isDark?: boolean }) {
  const theme = themeColor(isDark);
  return (
    <View
      style={[
        {
          borderRadius: 20,
          borderWidth: 1,
          borderColor: isDark ? OVERLAYS.white[0.1] : theme.border,
          backgroundColor: isDark ? FEATURE_COLORS.panchang.summarySurface : theme.card,
          padding: 16,
          gap: 10,
          boxShadow: isDark ? SHADOWS.sm.dark : SHADOWS.sm.light,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function PanchangRow({
  emoji, label, value, upto, warn, infoKey, isOpen, onToggleInfo, isDark = true,
}: {
  emoji: string; label: string; value: string; upto?: string; warn?: boolean;
  infoKey?: string; isOpen?: boolean; onToggleInfo?: () => void; isDark?: boolean;
}) {
  const theme = themeColor(isDark);
  const labelColor = isDark ? OVERLAYS.white[0.4] : theme.dim;
  const valueColor = warn
    ? (isDark ? FEATURE_COLORS.panchang.cautionText : COLORS.warningLight)
    : theme.text;
  return (
    <View>
      <Pressable
        onPress={onToggleInfo}
        disabled={!infoKey}
        accessibilityRole={infoKey ? 'button' : undefined}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          minHeight: 48,
          paddingVertical: 11,
          paddingHorizontal: 14,
          borderRadius: 14,
          backgroundColor: warn
            ? (isDark ? FEATURE_COLORS.panchang.cautionSurface : COLORS.warningBgLight)
            : (isDark ? OVERLAYS.white[0.06] : theme.cardSoft),
          borderWidth: 1,
          borderColor: warn
            ? (isDark ? FEATURE_COLORS.panchang.cautionBorder : COLORS.warningBorderLight)
            : (isDark ? OVERLAYS.white[0.08] : theme.borderSoft),
        }}
      >
        <Text style={{ fontSize: 17, width: 22, textAlign: 'center' }}>{emoji}</Text>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 10, lineHeight: 14, letterSpacing: 1, textTransform: 'uppercase', color: labelColor }}>
            {label}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
            <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 14, lineHeight: 20, color: valueColor, flexShrink: 1 }}>
              {value}
            </Text>
            {upto ? <Text style={{ fontFamily: FONTS.sans, fontSize: 10, lineHeight: 14, color: labelColor }}>upto {upto}</Text> : null}
          </View>
        </View>
        {infoKey ? (
          <View
            style={{
              width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
              backgroundColor: isDark ? OVERLAYS.white[0.1] : theme.brandSoft,
              borderWidth: 1,
              borderColor: isDark ? OVERLAYS.white[0.2] : theme.border,
            }}
          >
            <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 11, color: isDark ? OVERLAYS.white[0.65] : theme.brandStrong }}>i</Text>
          </View>
        ) : null}
      </Pressable>
      {infoKey && isOpen ? (
        <View
          style={{
            marginTop: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12,
            backgroundColor: isDark ? FEATURE_COLORS.panchang.periodSurface : theme.cardSoft,
            borderWidth: 1,
            borderColor: isDark ? OVERLAYS.white[0.12] : theme.border,
          }}
        >
          <Text style={{ fontFamily: FONTS.sans, fontSize: 12, lineHeight: 17, color: isDark ? OVERLAYS.white[0.75] : theme.dim }}>{INFO_TEXT[infoKey]}</Text>
        </View>
      ) : null}
    </View>
  );
}
