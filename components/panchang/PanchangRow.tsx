import { Pressable, Text, View } from 'react-native';
import { COLORS, FEATURE_COLORS, FONTS, OVERLAYS } from '@/lib/constants';
import { PANCHANG_INFO_TEXT as INFO_TEXT } from '@/lib/panchangInfoText';

// The card and the labelled value row of the Panchang screen.
const CREAM = COLORS.creamBg;

export function GlassCard({ children, style }: { children: React.ReactNode; style?: object }) {
  return (
    <View
      style={[
        {
          borderRadius: 20,
          borderWidth: 1,
          borderColor: OVERLAYS.white[0.1],
          backgroundColor: FEATURE_COLORS.panchang.summarySurface,
          padding: 16,
          gap: 10,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function PanchangRow({
  emoji, label, value, upto, warn, infoKey, isOpen, onToggleInfo,
}: {
  emoji: string; label: string; value: string; upto?: string; warn?: boolean;
  infoKey?: string; isOpen?: boolean; onToggleInfo?: () => void;
}) {
  return (
    <View>
      <Pressable
        onPress={onToggleInfo}
        disabled={!infoKey}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 12,
          paddingHorizontal: 14,
          borderRadius: 14,
          backgroundColor: warn ? FEATURE_COLORS.panchang.cautionSurface : OVERLAYS.white[0.06],
          borderWidth: 1,
          borderColor: warn ? FEATURE_COLORS.panchang.cautionBorder : OVERLAYS.white[0.08],
        }}
      >
        <Text style={{ fontSize: 17, width: 22, textAlign: 'center' }}>{emoji}</Text>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: OVERLAYS.white[0.4] }}>
            {label}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
            <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 14, color: warn ? FEATURE_COLORS.panchang.cautionText : CREAM }}>
              {value}
            </Text>
            {upto ? <Text style={{ fontFamily: FONTS.sans, fontSize: 10, color: OVERLAYS.white[0.4] }}>upto {upto}</Text> : null}
          </View>
        </View>
        {infoKey ? (
          <View
            style={{
              width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
              backgroundColor: OVERLAYS.white[0.1], borderWidth: 1, borderColor: OVERLAYS.white[0.2],
            }}
          >
            <Text style={{ fontFamily: FONTS.sansSemiBold, fontSize: 10, color: OVERLAYS.white[0.55] }}>i</Text>
          </View>
        ) : null}
      </Pressable>
      {infoKey && isOpen ? (
        <View
          style={{
            marginTop: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12,
            backgroundColor: FEATURE_COLORS.panchang.periodSurface, borderWidth: 1, borderColor: OVERLAYS.white[0.12],
          }}
        >
          <Text style={{ fontFamily: FONTS.sans, fontSize: 11, lineHeight: 16, color: OVERLAYS.white[0.75] }}>{INFO_TEXT[infoKey]}</Text>
        </View>
      ) : null}
    </View>
  );
}
