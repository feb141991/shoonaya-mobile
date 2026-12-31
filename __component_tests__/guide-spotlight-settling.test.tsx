import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Animated, View } from 'react-native';
import type { ComponentProps } from 'react';

import { HomeHeroGuide, type HomeGuideStep, type HomeGuideTargets } from '@/components/home/HomeHeroGuide';

// Two defects of the guide's spotlight, both found on the iPad simulator on 2026-12-31 (AGENTS.md section 67):
//
// 1. The overlay's own position was read once, when it first laid out. A screen still settling reported a position a
//    few points off (42 and 48 against the settled 32), the target's position was subtracted from it, and a control
//    near the top of the screen then looked "not fully visible": its step docked instead of lighting it. The position
//    is now read again as the screen settles and at every step.
// 2. The tip's entrance animation restarted whenever the step switched between lit and docked. A step starts with the
//    previous rectangle still in place and docks a moment later, so that restart stopped a running native-driven
//    animation and reset its value: the tip stayed at opacity 0 behind a dimmed screen that blocked every touch.
//    The entrance now runs once per step.
//
// What these tests cannot show: the native driver itself (Jest runs Animated on the JS thread here), so the stuck
// opacity is not reproduced; the test counts how often the entrance is started, which is what the fix changed. The
// invisible tip was seen and its absence after the fix was seen on the iPad simulator, not here.

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('react-native-svg', () => ({ __esModule: true, default: 'Svg', Svg: 'Svg', Defs: 'Defs', Mask: 'Mask', Rect: 'Rect' }));
jest.mock('react-native/src/private/animated/NativeAnimatedHelper', () => {
  const actual = jest.requireActual('react-native/src/private/animated/NativeAnimatedHelper') as { default?: object };
  const helper = (actual.default ?? actual) as object;
  return { __esModule: true, ...actual, default: { ...helper, shouldUseNativeDriver: () => false } };
});
jest.mock('@/components/ui/Motion', () => ({ useReducedMotion: () => false }));

const WINDOW = { width: 390, height: 844 };
const SAFE = { top: 54, bottom: 120 };
// The tip's entrance and the scrim's fade both last this long (GuideSpotlight's ENTER_MS); only their count matters.
const ENTER_MS = 240;

type Rect = { x: number; y: number; w: number; h: number };
const rects: Record<'mood' | 'greeting', Rect> = {
  mood: { x: 120, y: 80, w: 150, h: 34 },
  greeting: { x: 300, y: 200, w: 20, h: 20 },
};

function targetsFor(current: Partial<Record<HomeGuideStep, Rect>>): HomeGuideTargets {
  const keys: HomeGuideStep[] = ['mood', 'greeting', 'panchang', 'backdrop', 'sacredDays', 'dharmVeer', 'quiz', 'dharmaMitra', 'nav'];
  return Object.fromEntries(
    keys.map((key) => {
      const rect = current[key];
      return [
        key,
        {
          current: rect
            ? { measureInWindow: (done: (x: number, y: number, w: number, h: number) => void) => done(rect.x, rect.y, rect.w, rect.h) }
            : null,
        },
      ];
    }),
  ) as unknown as HomeGuideTargets;
}

type Props = ComponentProps<typeof HomeHeroGuide>;
const baseProps = (step: number, targets: HomeGuideTargets): Props => ({ lang: 'en', step, targets, safe: SAFE, onNext: jest.fn(), onSkip: jest.fn() });

// Where the overlay says it is, in window coordinates. The test renderer's host views have no screen position.
const mockOrigin = { current: { x: 0, y: 0 } };

beforeEach(() => {
  jest.useFakeTimers();
  mockOrigin.current = { x: 0, y: 0 };
  jest.spyOn(View.prototype, 'measureInWindow').mockImplementation(function (this: { props?: { testID?: string } }, ...args: unknown[]) {
    const done = args[0] as (x: number, y: number, w: number, h: number) => void;
    if (this.props?.testID === 'home-guide') return done(mockOrigin.current.x, mockOrigin.current.y, WINDOW.width, WINDOW.height);
    return done(0, 0, 0, 0);
  });
});
afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const layout = () => fireEvent(screen.getByTestId('home-guide'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, ...WINDOW } } });

describe('the overlay position is read again as the screen settles', () => {
  it('lights a control that a stale first reading had made look too close to the top', async () => {
    // The mood control is at window y=80. The safe margin is 54. Read at 48 (a screen still moving), it is at 32: under the
    // margin, so not lit. Settled at 20, it is at 60: lit.
    mockOrigin.current = { x: 0, y: 48 };
    await render(<HomeHeroGuide {...baseProps(0, targetsFor({ mood: rects.mood }))} />);
    await layout();
    expect(screen.queryByTestId('guide-pulse')).toBeNull(); // docked: nothing lit yet

    mockOrigin.current = { x: 0, y: 20 };
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    expect(screen.getByTestId('guide-pulse')).toBeTruthy(); // anchored once the position settled
  });

  it('reads it again for the next step, not only for the first', async () => {
    mockOrigin.current = { x: 0, y: 20 };
    const view = await render(<HomeHeroGuide {...baseProps(0, targetsFor({ mood: rects.mood, greeting: rects.greeting })) } />);
    await layout();
    expect(screen.getByTestId('guide-pulse')).toBeTruthy();

    // The screen shifts while the person reads the first tip; the next step must use where it is now.
    mockOrigin.current = { x: 0, y: 200 }; // greeting (y=200) is now at local y=0: under the margin, so docked
    await view.rerender(<HomeHeroGuide {...baseProps(1, targetsFor({ mood: rects.mood, greeting: rects.greeting }))} />);
    await act(async () => {
      jest.advanceTimersByTime(1100);
    });
    expect(screen.queryByTestId('guide-pulse')).toBeNull();
  });
});

describe('the tip rises in once per step, whether the step ends up lit or docked', () => {
  const entranceStarts = (timing: jest.SpiedFunction<typeof Animated.timing>) =>
    timing.mock.calls.filter(([, config]) => (config as { duration?: number }).duration === ENTER_MS).length;

  it('does not restart the entrance when a step docks after the previous step was lit', async () => {
    mockOrigin.current = { x: 0, y: 20 };
    const timing = jest.spyOn(Animated, 'timing');
    // The scrim fades in over the same time, once. The tip's entrance is the other start.
    const view = await render(<HomeHeroGuide {...baseProps(0, targetsFor({ mood: rects.mood }))} />);
    await layout();
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    expect(screen.getByTestId('guide-pulse')).toBeTruthy();
    const afterFirstStep = entranceStarts(timing);

    // The greeting control has no size: its step starts with the mood rectangle still in place, then docks.
    await view.rerender(<HomeHeroGuide {...baseProps(1, targetsFor({ mood: rects.mood, greeting: { x: 0, y: 0, w: 0, h: 0 } }))} />);
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    expect(screen.queryByTestId('guide-pulse')).toBeNull(); // it did dock
    expect(screen.getByTestId('guide-tip')).toBeTruthy();
    // One start for the new step. Before the fix the switch from lit to docked started the entrance a second time.
    expect(entranceStarts(timing) - afterFirstStep).toBe(1);
  });

  it('starts it once for the first step even though its control is found a moment after mounting', async () => {
    mockOrigin.current = { x: 0, y: 20 };
    const timing = jest.spyOn(Animated, 'timing');
    await render(<HomeHeroGuide {...baseProps(0, targetsFor({ mood: rects.mood }))} />);
    await layout();
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    // The scrim's fade and the tip's entrance: two starts, however many times the lit state changed while mounting.
    expect(entranceStarts(timing)).toBe(2);
  });
});
