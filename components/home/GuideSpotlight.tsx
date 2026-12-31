import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Defs, Mask, Rect as SvgRect } from 'react-native-svg';

import { useReducedMotion } from '@/components/ui/Motion';
import { COLORS, FEATURE_COLORS, themeColor } from '@/lib/constants';
import {
  computeGuideLayout,
  GUIDE_ARROW_SIZE,
  guideTouchBlockers,
  type GuideSpotlight as Spotlight,
  type Rect,
} from '@/lib/homeGuideLayout';

// A guide tip that points at the thing it explains: the rest of the screen is dimmed, the target stays lit inside a
// rounded cut-out, and the tip card sits beside it with an arrow. Between steps the cut-out glides from one target
// to the next; the tip rises in and a single ring pulses on the target (never a loop). With reduce-motion on, none of
// that moves: the cut-out and tip simply appear in place.
//
// Where everything goes is decided by lib/homeGuideLayout.ts (pure, unit-tested). When the target is unknown or not
// fully on screen the tip docks to the bottom and nothing is lit, the same place the earlier fixed guide used.
//
// Touches outside the lit cut-out are swallowed, so the rest of Home cannot be scrolled or tapped until the guide is
// done; touches inside the cut-out reach the control (guideTouchBlockers, unit-tested), so "tap here" is true.
// React Native's own Animated is used (as everywhere in the app), and react-native-svg draws the dimmed layer; no new
// dependency. The hole's size changes layout-level values, so that part runs on the JS thread by design: five numbers
// for 320 ms, once per step.

const AnimatedSvgRect = Animated.createAnimatedComponent(SvgRect);

const MASK_ID = 'shoonaya-guide-hole';
const MORPH_MS = 320;
const ENTER_MS = 240;
const PULSE_MS = 700;
const ESTIMATED_TIP_HEIGHT = 132;
const RING_WIDTH = 2;

type Props = {
  /** The target as `measureInWindow` reports it (window coordinates), or null when it could not be measured. */
  target: Rect | null;
  /** Changes with each step: the tip re-enters and the ring pulses again. */
  stepKey: string;
  /** Space the tip keeps clear of: status bar above, floating tab bar and home indicator below. */
  safe: { top: number; bottom: number };
  isDark: boolean;
  accessibilityLabel: string;
  children: ReactNode;
};

export function GuideSpotlight({ target, stepKey, safe, isDark, accessibilityLabel, children }: Props) {
  const theme = themeColor(isDark);
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<View>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [tipHeight, setTipHeight] = useState(ESTIMATED_TIP_HEIGHT);

  const onRootLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((previous) => (previous && previous.width === width && previous.height === height ? previous : { width, height }));
    // The target is measured in window coordinates; this overlay may not start at the window's top-left.
    rootRef.current?.measureInWindow((x, y) => setOrigin((previous) => (previous.x === x && previous.y === y ? previous : { x, y })));
  };

  const targetX = target?.x;
  const targetY = target?.y;
  const targetWidth = target?.width;
  const targetHeight = target?.height;
  const layout = useMemo(() => {
    if (!size) return null;
    const local =
      targetX === undefined || targetY === undefined || targetWidth === undefined || targetHeight === undefined
        ? null
        : { x: targetX - origin.x, y: targetY - origin.y, width: targetWidth, height: targetHeight };
    return computeGuideLayout({ target: local, window: size, safe: { top: safe.top, bottom: safe.bottom }, tipHeight });
  }, [size, origin.x, origin.y, targetX, targetY, targetWidth, targetHeight, safe.top, safe.bottom, tipHeight]);

  const spotlight: Spotlight | null = layout?.mode === 'anchored' ? layout.spotlight : null;
  const anchored = spotlight !== null;

  // --- the cut-out: five numbers that glide to the next target ------------------------------------------------
  const [hole] = useState(() => ({
    x: new Animated.Value(0),
    y: new Animated.Value(0),
    width: new Animated.Value(0),
    height: new Animated.Value(0),
    radius: new Animated.Value(0),
  }));
  const lastCentre = useRef<{ x: number; y: number } | null>(null);
  const placed = useRef(false);

  useEffect(() => {
    if (!size) return undefined;
    let next: Spotlight;
    if (spotlight) {
      lastCentre.current = { x: spotlight.x + spotlight.width / 2, y: spotlight.y + spotlight.height / 2 };
      next = spotlight;
    } else {
      // Nothing to light: the hole closes where it last was (or at the middle on the very first frame).
      const centre = lastCentre.current ?? { x: size.width / 2, y: size.height / 2 };
      next = { x: centre.x, y: centre.y, width: 0, height: 0, radius: 0 };
    }
    const goals: Array<[Animated.Value, number]> = [
      [hole.x, next.x],
      [hole.y, next.y],
      [hole.width, next.width],
      [hole.height, next.height],
      [hole.radius, next.radius],
    ];
    if (reducedMotion || !placed.current) {
      goals.forEach(([value, goal]) => value.setValue(goal));
      placed.current = true;
      return undefined;
    }
    const run = Animated.parallel(
      goals.map(([value, goal]) =>
        Animated.timing(value, { toValue: goal, duration: MORPH_MS, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      ),
    );
    run.start();
    return () => run.stop();
  }, [size, spotlight, hole, reducedMotion]);

  // --- the scrim fades in once; the tip rises in and the ring pulses once per step --------------------------------
  const [scrimOpacity] = useState(() => new Animated.Value(0));
  const [enter] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reducedMotion) {
      scrimOpacity.setValue(1);
      return undefined;
    }
    const run = Animated.timing(scrimOpacity, { toValue: 1, duration: ENTER_MS, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [reducedMotion, scrimOpacity]);

  useEffect(() => {
    if (reducedMotion) {
      enter.setValue(1);
      pulse.setValue(1);
      return undefined;
    }
    enter.setValue(0);
    pulse.setValue(0);
    const run = Animated.parallel([
      Animated.timing(enter, { toValue: 1, duration: ENTER_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: PULSE_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]);
    run.start();
    return () => run.stop();
    // `anchored` is here so the ring plays when the target is found shortly after the step starts.
  }, [stepKey, anchored, reducedMotion, enter, pulse]);

  const placement = layout?.mode === 'anchored' ? layout.placement : null;
  const riseFrom = placement === 'above' ? 8 : placement === 'below' ? -8 : 8;
  const tipStyle = layout
    ? {
        position: 'absolute' as const,
        left: layout.tip.left,
        top: layout.tip.top,
        width: layout.tip.width,
        opacity: enter,
        transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [riseFrom, 0] }) }],
      }
    : null;

  return (
    <View
      ref={rootRef}
      testID="home-guide"
      collapsable={false}
      pointerEvents="box-none"
      style={StyleSheet.absoluteFill}
      onLayout={onRootLayout}
      accessibilityViewIsModal
    >
      {size && layout
        ? guideTouchBlockers(layout, size).map((strip) => (
            <View
              key={`${strip.x}:${strip.y}`}
              testID="guide-blocker"
              style={{ position: 'absolute', left: strip.x, top: strip.y, width: strip.width, height: strip.height }}
            />
          ))
        : null}

      {size ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: scrimOpacity }]}>
          <Svg width={size.width} height={size.height}>
            <Defs>
              <Mask id={MASK_ID} x={0} y={0} width={size.width} height={size.height} maskUnits="userSpaceOnUse">
                <SvgRect x={0} y={0} width={size.width} height={size.height} fill="white" />
                <AnimatedSvgRect
                  x={hole.x}
                  y={hole.y}
                  width={hole.width}
                  height={hole.height}
                  rx={hole.radius}
                  ry={hole.radius}
                  fill="black"
                />
              </Mask>
            </Defs>
            <SvgRect x={0} y={0} width={size.width} height={size.height} fill={COLORS.deepModalScrim} mask={`url(#${MASK_ID})`} />
            <AnimatedSvgRect
              x={hole.x}
              y={hole.y}
              width={hole.width}
              height={hole.height}
              rx={hole.radius}
              ry={hole.radius}
              fill="none"
              stroke={theme.brand}
              strokeWidth={RING_WIDTH}
            />
          </Svg>
        </Animated.View>
      ) : null}

      {spotlight && !reducedMotion ? (
        <Animated.View
          pointerEvents="none"
          testID="guide-pulse"
          style={{
            position: 'absolute',
            left: spotlight.x,
            top: spotlight.y,
            width: spotlight.width,
            height: spotlight.height,
            borderRadius: spotlight.radius,
            borderWidth: RING_WIDTH,
            borderColor: theme.brand,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] }) }],
          }}
        />
      ) : null}

      {tipStyle ? (
        <Animated.View
          accessible
          accessibilityLabel={accessibilityLabel}
          onLayout={(event) => {
            const height = event.nativeEvent.layout.height;
            setTipHeight((previous) => (Math.abs(previous - height) < 0.5 ? previous : height));
          }}
          style={[
            tipStyle,
            {
              backgroundColor: theme.card,
              borderColor: theme.premiumBorder,
              borderWidth: 1,
              borderRadius: 14,
              paddingHorizontal: 12,
              paddingVertical: 10,
              gap: 6,
              shadowColor: isDark ? COLORS.black : FEATURE_COLORS.homeHeroGuide.shadowColorLight,
              shadowOpacity: isDark ? 0.3 : 0.1,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 4 },
              elevation: 4,
            },
          ]}
        >
          {layout?.mode === 'anchored' ? (
            <View
              pointerEvents="none"
              testID="guide-arrow"
              style={{
                position: 'absolute',
                left: layout.arrowLeft,
                width: GUIDE_ARROW_SIZE,
                height: GUIDE_ARROW_SIZE,
                backgroundColor: theme.card,
                borderColor: theme.premiumBorder,
                transform: [{ rotate: '45deg' }],
                ...(layout.placement === 'below'
                  ? { top: -GUIDE_ARROW_SIZE / 2 - 1, borderTopWidth: 1, borderLeftWidth: 1 }
                  : { bottom: -GUIDE_ARROW_SIZE / 2 - 1, borderBottomWidth: 1, borderRightWidth: 1 }),
              }}
            />
          ) : null}
          {children}
        </Animated.View>
      ) : null}
    </View>
  );
}
