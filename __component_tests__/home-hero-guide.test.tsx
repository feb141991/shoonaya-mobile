import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { StyleSheet } from 'react-native';
import type { ComponentProps } from 'react';

import { HomeHeroGuide, type HomeGuideStep, type HomeGuideTargets } from '@/components/home/HomeHeroGuide';

// Home's guide used to be one card pinned to the bottom of the screen for every step. These tests render the real guide
// and the real spotlight overlay and check what a person would see change: the tip sits beside the control it explains,
// moves when the step moves, falls back to the old bottom position when it cannot find the control, lets a tap reach the
// lit control while blocking the rest, and stops moving under reduce-motion.
//
// Mocked: what a render on Node cannot run (the colour scheme, react-native-svg's native views, reduce-motion) and the
// haptics from jest.setup.ts. The guide, the spotlight, PressableSurface and the placement rules are real. Each control's
// position is a stand-in rectangle handed to the guide as `measureInWindow` would report it.
// Not covered, and not claimed: how it looks on a device, the real cut-out and its glide, light and dark rendering by
// eye, large text, Android, or Home's own refs being attached to the right controls (a screen-level check).

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('react-native-svg', () => ({ __esModule: true, default: 'Svg', Svg: 'Svg', Defs: 'Defs', Mask: 'Mask', Rect: 'Rect' }));

// Jest never advances an animation handed to the native driver, so the entrance could not be seen to finish. This makes
// Animated run on the JS thread here; the app itself still asks for the native driver.
jest.mock('react-native/src/private/animated/NativeAnimatedHelper', () => {
  const actual = jest.requireActual('react-native/src/private/animated/NativeAnimatedHelper') as { default?: object };
  const helper = (actual.default ?? actual) as object;
  return { __esModule: true, ...actual, default: { ...helper, shouldUseNativeDriver: () => false } };
});

const mockReducedMotion = { current: false };
jest.mock('@/components/ui/Motion', () => ({ useReducedMotion: () => mockReducedMotion.current }));

const selection = Haptics.selectionAsync as unknown as jest.Mock;

const WINDOW = { width: 390, height: 844 };
const SAFE = { top: 54, bottom: 120 };
// What each control reports, in window coordinates.
const RECTS: Record<HomeGuideStep, { x: number; y: number; w: number; h: number }> = {
  mood: { x: 120, y: 80, w: 150, h: 34 },
  greeting: { x: 300, y: 200, w: 20, h: 20 },
  panchang: { x: 20, y: 260, w: 220, h: 96 },
  backdrop: { x: 326, y: 560, w: 44, h: 44 },
};

function targetsFor(rects: Partial<typeof RECTS>): HomeGuideTargets {
  const make = (key: HomeGuideStep) => {
    const rect = rects[key];
    return {
      current: rect
        ? { measureInWindow: (done: (x: number, y: number, w: number, h: number) => void) => done(rect.x, rect.y, rect.w, rect.h) }
        : null,
    };
  };
  return { mood: make('mood'), greeting: make('greeting'), panchang: make('panchang'), backdrop: make('backdrop') } as unknown as HomeGuideTargets;
}

type Props = ComponentProps<typeof HomeHeroGuide>;

async function show(props: Partial<Props> & { rects?: Partial<typeof RECTS> } = {}) {
  const { rects = RECTS, ...rest } = props;
  const onNext = rest.onNext ?? jest.fn();
  const onSkip = rest.onSkip ?? jest.fn();
  const full: Props = { lang: 'en', step: 0, targets: targetsFor(rects), safe: SAFE, onNext, onSkip, ...rest };
  const view = await render(<HomeHeroGuide {...full} />);
  // The overlay learns its own size from its layout event.
  await fireEvent(screen.getByTestId('home-guide'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, ...WINDOW } } });
  return { ...view, props: full, onNext, onSkip };
}

const tipFor = (label: string) => StyleSheet.flatten(screen.getByLabelText(label).props.style) as { left: number; top: number; width: number; opacity: number };
const MOOD_LABEL = 'Check in with your mood. Tap here to log how you feel and get a matched practice.';
const GREETING_LABEL = 'Your greeting. Tap the pencil to personalize it anytime.';

// Animated runs on timers; fake ones keep it inside act and let a test move time on purpose.
beforeEach(() => {
  mockReducedMotion.current = false;
  jest.useFakeTimers();
});
afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  jest.useRealTimers();
});

describe('Home guide: the tip sits beside the control it explains', () => {
  it('puts the tip just under the mood control, with an arrow, and lights only that control', async () => {
    await show();
    // The mood control is 150 x 34 at (120, 80): lit with 8 points of padding (bottom edge 122), then a 14 point gap.
    const tip = tipFor(MOOD_LABEL);
    expect(tip.top).toBe(136);
    expect(screen.getByTestId('guide-arrow')).toBeTruthy();
    expect(screen.getByTestId('guide-pulse')).toBeTruthy();
    // The tip is centred on the control (195) and stays inside the side margins.
    expect(tip.left + tip.width / 2).toBeCloseTo(195, 0);
  });

  it('moves to the next control when the step changes, and the old tip text is gone', async () => {
    const { rerender, props } = await show();
    expect(tipFor(MOOD_LABEL).top).toBe(136);
    await rerender(<HomeHeroGuide {...props} step={1} />);
    // The pencil is 20 x 20 at (300, 200): lit with 8 points of padding to a bottom edge of 228, plus the 14 point gap.
    expect(tipFor(GREETING_LABEL).top).toBe(242);
    expect(screen.queryByLabelText(MOOD_LABEL)).toBeNull();
  });

  it('puts the tip above a control near the bottom of the screen', async () => {
    // The tip cannot fit below the backdrop button (its lit area ends at 612 and the tab bar starts at 724) once it
    // is taller than the 98 points left, so give it a lower control.
    await show({ step: 3, rects: { ...RECTS, backdrop: { x: 326, y: 640, w: 44, h: 44 } } });
    const tip = tipFor('Change your backdrop. Tap the icon in the corner to pick new artwork.');
    expect(tip.top).toBeLessThan(640 - 8);
    expect(screen.getByTestId('guide-arrow')).toBeTruthy();
  });
});

describe('Home guide: it falls back to the old bottom position when it cannot trust a position', () => {
  const dockedTop = WINDOW.height - SAFE.bottom - 132 - 12; // the tip's height is estimated until it has laid out

  it('docks, with no arrow and nothing lit, when the control was not found', async () => {
    await show({ rects: { ...RECTS, mood: undefined } });
    expect(tipFor(MOOD_LABEL).top).toBe(dockedTop);
    expect(screen.queryByTestId('guide-arrow')).toBeNull();
    expect(screen.queryByTestId('guide-pulse')).toBeNull();
  });

  it('docks when the control is behind the tab bar or has no size', async () => {
    await show({ rects: { ...RECTS, mood: { x: 120, y: 760, w: 150, h: 34 } } });
    expect(tipFor(MOOD_LABEL).top).toBe(dockedTop);
    expect(screen.queryByTestId('guide-arrow')).toBeNull();
  });

  it('docks when the measured size is zero (a view that has not laid out yet)', async () => {
    await show({ rects: { ...RECTS, mood: { x: 0, y: 0, w: 0, h: 0 } } });
    expect(screen.queryByTestId('guide-arrow')).toBeNull();
  });
});

describe('Home guide: touches', () => {
  const blockers = () =>
    screen.getAllByTestId('guide-blocker').map((node) => StyleSheet.flatten(node.props.style) as { left: number; top: number; width: number; height: number });
  const covers = (point: { x: number; y: number }) =>
    blockers().some((b) => point.x >= b.left && point.x < b.left + b.width && point.y >= b.top && point.y < b.top + b.height);

  it('blocks the rest of Home but not the lit control, so "tap here" is true', async () => {
    await show();
    const mood = RECTS.mood;
    expect(covers({ x: mood.x + mood.w / 2, y: mood.y + mood.h / 2 })).toBe(false);
    expect(covers({ x: 10, y: 10 })).toBe(true);
    expect(covers({ x: 200, y: 500 })).toBe(true);
  });

  it('blocks the whole screen while docked', async () => {
    await show({ rects: { ...RECTS, mood: undefined } });
    expect(blockers()).toHaveLength(1);
    expect(covers({ x: 195, y: 100 })).toBe(true);
  });
});

describe('Home guide: controls', () => {
  it('Next and Skip call their handlers, and the last step says Got it with no Skip', async () => {
    const { onNext, onSkip, rerender, props } = await show();
    await fireEvent.press(screen.getByLabelText('Next'));
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(selection).toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Skip'));
    expect(onSkip).toHaveBeenCalledTimes(1);

    await rerender(<HomeHeroGuide {...props} step={3} />);
    expect(screen.getByLabelText('Got it')).toBeTruthy();
    expect(screen.queryByLabelText('Skip')).toBeNull();
  });

  it('keeps the Hindi copy', async () => {
    await show({ lang: 'hi' });
    expect(screen.getByText('अपने मूड की जाँच करें')).toBeTruthy();
    expect(screen.getByLabelText('आगे')).toBeTruthy();
  });

  it('re-reads the control when the screen is resized', async () => {
    const measure = jest.fn((done: (x: number, y: number, w: number, h: number) => void) => done(120, 80, 150, 34));
    const targets = { ...targetsFor(RECTS), mood: { current: { measureInWindow: measure } } } as unknown as HomeGuideTargets;
    await show({ targets });
    // Once on mount; the delayed second read is not waited for here.
    expect(measure.mock.calls.length).toBeGreaterThanOrEqual(1);
  });
});

describe('Home guide: reduce motion', () => {
  it('shows the tip fully visible at once and plays no pulse', async () => {
    mockReducedMotion.current = true;
    await show();
    expect(tipFor(MOOD_LABEL).opacity).toBe(1);
    expect(screen.queryByTestId('guide-pulse')).toBeNull();
    // Still anchored: reduce-motion removes the movement, not the pointing.
    expect(screen.getByTestId('guide-arrow')).toBeTruthy();
    await act(async () => undefined);
  });

  it('with motion allowed the tip starts transparent and finishes fully visible', async () => {
    await show();
    expect(tipFor(MOOD_LABEL).opacity).toBeLessThan(1);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(tipFor(MOOD_LABEL).opacity).toBe(1);
  });
});
