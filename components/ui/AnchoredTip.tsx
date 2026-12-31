import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { useReducedMotion } from '@/components/ui/Motion';
import { RADII, themeColor } from '@/lib/constants';
import { GUIDE_ARROW_SIZE } from '@/lib/homeGuideLayout';
import type { TipPlacement } from '@/lib/tipPlacement';

// The one drawn tip of the app: a card that rises in beside the thing it explains, with an arrow pointing at it, or in
// the middle with no arrow when that thing's position cannot be trusted (lib/tipPlacement.ts, AGENTS.md section 63).
// Used by the Kutumb Vansh generation tip and by `InfoHint`. It draws a full-size backdrop, so a tap anywhere outside the
// card closes it. The caller supplies the contents and a function that turns the card's measured height into a placement,
// because where a tip goes depends on how tall it is.
// Motion is one 180 ms rise and fade on the native driver, nothing looping, and none under reduce-motion (section 8).

/** Height used until the card has laid out once. */
export const TIP_HEIGHT_ESTIMATE = 170;

type AnchoredTipProps = {
  /** Where the card goes for a given card height. Called on every render with the latest measured height. */
  place: (tipHeight: number) => TipPlacement;
  isDark: boolean;
  onClose: () => void;
  children: ReactNode;
  testID?: string;
  backdropTestID?: string;
  cardTestID?: string;
  arrowTestID?: string;
};

export function AnchoredTip({ place, isDark, onClose, children, testID, backdropTestID, cardTestID, arrowTestID }: AnchoredTipProps) {
  const theme = themeColor(isDark);
  const reduced = useReducedMotion();
  const [tipHeight, setTipHeight] = useState(TIP_HEIGHT_ESTIMATE);
  const [appear] = useState(() => new Animated.Value(reduced ? 1 : 0));

  useEffect(() => {
    if (reduced) return; // Already fully visible: the starting value above is 1 under reduce-motion.
    const animation = Animated.timing(appear, { toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [appear, reduced]);

  const placement = place(tipHeight);
  const onLayout = (event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height;
    setTipHeight((previous) => (Math.abs(previous - height) < 0.5 ? previous : height));
  };

  return (
    <View style={styles.root} accessibilityViewIsModal testID={testID}>
      <Pressable testID={backdropTestID} accessible={false} onPress={onClose} style={styles.backdrop} />
      <Animated.View
        testID={cardTestID}
        onLayout={onLayout}
        style={[
          styles.card,
          {
            left: placement.left,
            top: placement.top,
            width: placement.width,
            backgroundColor: theme.card,
            borderColor: theme.border,
            opacity: appear,
            transform: [{ translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
          },
        ]}
      >
        {placement.mode === 'anchored' ? (
          <View
            pointerEvents="none"
            testID={arrowTestID}
            style={{
              position: 'absolute',
              left: placement.arrowLeft,
              width: GUIDE_ARROW_SIZE,
              height: GUIDE_ARROW_SIZE,
              backgroundColor: theme.card,
              borderColor: theme.border,
              transform: [{ rotate: '45deg' }],
              ...(placement.placement === 'below'
                ? { top: -GUIDE_ARROW_SIZE / 2 - 1, borderTopWidth: 1, borderLeftWidth: 1 }
                : { bottom: -GUIDE_ARROW_SIZE / 2 - 1, borderBottomWidth: 1, borderRightWidth: 1 }),
            }}
          />
        ) : null}
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Above the Vansh legend (95) and bottom inspector (90) so a tip is never hidden behind them.
  root: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 120, elevation: 30 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  card: {
    position: 'absolute',
    borderRadius: RADII.xl,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 14,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 6,
  },
});
