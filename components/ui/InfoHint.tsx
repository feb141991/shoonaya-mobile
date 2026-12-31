import { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnchoredTip } from '@/components/ui/AnchoredTip';
import { FONTS, MIN_TOUCH_TARGET, themeColor } from '@/lib/constants';
import { GLOSSARY, type GlossaryId } from '@/lib/glossary';
import type { Rect } from '@/lib/homeGuideLayout';
import { placeTip } from '@/lib/tipPlacement';

// A small "i" beside a term that explains it. Two pieces:
//  - InfoButton: the circle and its 44-point touch target, which any screen can put a handler on (Kutumb's header uses it
//    to open its own sheet).
//  - InfoHint: InfoButton plus a tip that opens beside it with the term's glossary text (lib/glossary.ts).
// The visible circle is small so it sits next to a label without growing the row; the touch area is padded out to 44 points
// with hitSlop (AGENTS.md section 8). The tip never covers its own button, never aims at a button that was not measured, and
// is drawn in a Modal so it is above every bar of the screen (rules in lib/tipPlacement.ts).

const DOT = 20;
const HIT_SLOP = (MIN_TOUCH_TARGET - DOT) / 2;

export type InfoButtonProps = {
  isDark: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
  testID?: string;
};

export const InfoButton = ({ isDark, onPress, accessibilityLabel, accessibilityHint, testID }: InfoButtonProps) => {
  const theme = themeColor(isDark);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      testID={testID}
      style={[styles.dot, { backgroundColor: theme.brandSoft }]}
    >
      <Feather name="info" size={11} color={theme.brand} />
    </Pressable>
  );
};

export type InfoHintProps = {
  term: GlossaryId;
  isDark: boolean;
};

export function InfoHint({ term, isDark }: InfoHintProps) {
  const entry = GLOSSARY[term];
  const buttonRef = useRef<View>(null);
  const [anchor, setAnchor] = useState<Rect | null>(null);
  const [open, setOpen] = useState(false);

  const show = () => {
    // Open at once, so the tap always does something, and read where the button is at the same moment: a scrolled or
    // rotated screen is never aimed at from an old reading. The reading arrives within a frame, while the card is still
    // fading in from nothing, so it is placed before it can be seen. Until it arrives (or if it never does) the tip is
    // centred with no arrow, never aimed at a place that was not read.
    setAnchor(null);
    setOpen(true);
    // A reading with no size is refused by the placement itself (lib/tipPlacement.ts), which then centres the tip.
    buttonRef.current?.measureInWindow?.((x, y, width, height) => setAnchor({ x, y, width, height }));
  };

  return (
    <>
      <View ref={buttonRef} collapsable={false}>
        <InfoButton
          isDark={isDark}
          onPress={show}
          accessibilityLabel={`What is ${entry.term}?`}
          accessibilityHint="Opens a short explanation"
        />
      </View>
      {/* The Modal renders nothing while hidden, so everything the tip holds starts fresh on each opening (section 43). */}
      <Modal transparent visible={open} animationType="none" statusBarTranslucent onRequestClose={() => setOpen(false)}>
        <InfoHintContent term={term} anchor={anchor} isDark={isDark} onClose={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function InfoHintContent({ term, anchor, isDark, onClose }: { term: GlossaryId; anchor: Rect | null; isDark: boolean; onClose: () => void }) {
  const entry = GLOSSARY[term];
  const theme = themeColor(isDark);
  const viewport = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const rootRef = useRef<View>(null);
  // The Modal is a window of its own: the anchor was measured in the screen's window, so the Modal's own origin is read and
  // taken off. Until it reports, (0, 0) is right for the full-screen transparent Modal on both platforms.
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const readOrigin = () => {
    rootRef.current?.measureInWindow((x, y) => setOrigin((previous) => (previous.x === x && previous.y === y ? previous : { x, y })));
  };
  const target = anchor ? { x: anchor.x - origin.x, y: anchor.y - origin.y, width: anchor.width, height: anchor.height } : null;
  const safe = { top: insets.top + 8, bottom: insets.bottom + 8 };

  return (
    <View ref={rootRef} collapsable={false} onLayout={readOrigin} style={StyleSheet.absoluteFill} testID="info-hint">
      <AnchoredTip
        place={(tipHeight) => placeTip({ target, viewport, safe, tipHeight })}
        isDark={isDark}
        onClose={onClose}
        backdropTestID="info-hint-backdrop"
        cardTestID="info-hint-card"
        arrowTestID="info-hint-arrow"
      >
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: theme.text, fontFamily: FONTS.serifBold }]}>{entry.term}</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={`Close explanation of ${entry.term}`} style={styles.closeButton}>
            <Feather name="x" size={18} color={theme.dim} />
          </Pressable>
        </View>
        <Text style={[styles.body, { color: theme.text, fontFamily: FONTS.sans }]}>{entry.text}</Text>
      </AnchoredTip>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 17, lineHeight: 24, flex: 1 },
  closeButton: { width: MIN_TOUCH_TARGET, height: MIN_TOUCH_TARGET, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
  body: { fontSize: 13, lineHeight: 20, marginTop: 2 },
});
