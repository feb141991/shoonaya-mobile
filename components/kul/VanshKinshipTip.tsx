import { Pressable, StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';

import { AnchoredTip } from '@/components/ui/AnchoredTip';
import { FONTS, MIN_TOUCH_TARGET, RADII, themeColor } from '@/lib/constants';
import type { KinshipTier } from '@/lib/kinship';
import type { ProjectedPoint } from '@/lib/vansh3d';
import { placeKinshipTip } from '@/lib/vanshKinshipTip';

// The Kutumb Vansh kinship tip: what a generation means ("Grandparents", "Gen 2"), drawn beside the node it is about
// with an arrow, and in the middle of the canvas when that node's position cannot be trusted (lib/vanshKinshipTip.ts).
// It replaces VanshKinshipModal, a centred modal that nothing could open after the 3D rewrite removed its pill (7a62408).
// Opened from the generation chip on the member card and the bottom inspector; tapping anywhere else closes it.
// The card, arrow and motion are the shared AnchoredTip; this file holds only what a kinship tip says.

interface VanshKinshipTipProps {
  tier: KinshipTier;
  /** The node's projected point, or null when it is not on the canvas. */
  proj: Pick<ProjectedPoint, 'sx' | 'sy' | 'scale'> | null;
  isSelected: boolean;
  viewport: { width: number; height: number };
  /** Space to keep clear at the top and bottom of the canvas. */
  safe: { top: number; bottom: number };
  isDark: boolean;
  onClose: () => void;
}

export function VanshKinshipTip({ tier, proj, isSelected, viewport, safe, isDark, onClose }: VanshKinshipTipProps) {
  const theme = themeColor(isDark);

  return (
    <AnchoredTip
      place={(tipHeight) => placeKinshipTip({ proj, isSelected, viewport, safe, tipHeight })}
      isDark={isDark}
      onClose={onClose}
      testID="vansh-kinship-tip"
      backdropTestID="kinship-tip-backdrop"
      cardTestID="kinship-tip-card"
      arrowTestID="kinship-tip-arrow"
    >
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: theme.text, fontFamily: FONTS.serifBold }]}>{tier.label}</Text>
          <View style={[styles.genTag, { backgroundColor: theme.brandSoft }]}>
            <Text style={[styles.genTagText, { color: theme.brand }]}>Gen {tier.generation}</Text>
          </View>
        </View>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close kinship explanation"
          style={styles.closeButton}
        >
          <Feather name="x" size={18} color={theme.dim} />
        </Pressable>
      </View>

      <Text style={[styles.subtitle, { color: theme.brand, fontFamily: FONTS.sansSemiBold }]}>
        {tier.hindiLabel} · {tier.description}
      </Text>
      <Text style={[styles.body, { color: theme.text, fontFamily: FONTS.sans }]}>{tier.tooltip}</Text>
      <View style={[styles.divider, { borderTopColor: theme.borderSoft }]}>
        <Text style={[styles.note, { color: theme.dim, fontFamily: FONTS.sans }]}>
          In Kutumb Vansh, generations trace your sacred roots from foundational elders down to future descendants.
        </Text>
      </View>
    </AnchoredTip>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  title: { fontSize: 18, lineHeight: 24, flexShrink: 1 },
  genTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADII.pill },
  genTagText: { fontFamily: FONTS.sansSemiBold, fontSize: 11, lineHeight: 15 },
  closeButton: { width: MIN_TOUCH_TARGET, height: MIN_TOUCH_TARGET, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
  subtitle: { fontSize: 13, lineHeight: 18 },
  body: { fontSize: 13, lineHeight: 20, marginTop: 8 },
  divider: { borderTopWidth: 1, marginTop: 12, paddingTop: 10 },
  note: { fontSize: 11, lineHeight: 16 },
});
