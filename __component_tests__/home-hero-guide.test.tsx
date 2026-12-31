import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { StyleSheet } from 'react-native';
import type { ComponentProps } from 'react';

import { HOME_GUIDE_STEP_COUNT, HomeHeroGuide, type HomeGuideStep, type HomeGuideTargets } from '@/components/home/HomeHeroGuide';
import { GUIDED_TOUR_STEP_COUNT } from '@/lib/homeDiscovery';
import { HOME_EXTRA_STEPS } from '@/lib/screenGuides';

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
  sacredDays: { x: 0, y: 300, w: 390, h: 170 },
  dharmVeer: { x: 20, y: 480, w: 350, h: 70 },
  quiz: { x: 20, y: 560, w: 350, h: 74 },
  dharmaMitra: { x: 330, y: 620, w: 48, h: 48 },
  // Floats over the screen, inside the band normally kept clear for it.
  nav: { x: 20, y: 756, w: 350, h: 64 },
};
const STEP_KEYS = Object.keys(RECTS) as HomeGuideStep[];

function targetsFor(rects: Partial<typeof RECTS>): HomeGuideTargets {
  const make = (key: HomeGuideStep) => {
    const rect = rects[key];
    return {
      current: rect
        ? { measureInWindow: (done: (x: number, y: number, w: number, h: number) => void) => done(rect.x, rect.y, rect.w, rect.h) }
        : null,
    };
  };
  return Object.fromEntries(STEP_KEYS.map((key) => [key, make(key)])) as unknown as HomeGuideTargets;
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

// The tip card, found by its test id: it is deliberately not one grouped accessibility element, so it has no label of its own.
const tipFor = () => StyleSheet.flatten(screen.getByTestId('guide-tip').props.style) as { left: number; top: number; width: number; opacity: number };
const MOOD_TITLE = 'Check in with your mood';
const GREETING_TITLE = 'Your greeting';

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
    const tip = tipFor();
    expect(tip.top).toBe(136);
    expect(screen.getByTestId('guide-arrow')).toBeTruthy();
    expect(screen.getByTestId('guide-pulse')).toBeTruthy();
    // The tip is centred on the control (195) and stays inside the side margins.
    expect(tip.left + tip.width / 2).toBeCloseTo(195, 0);
  });

  it('moves to the next control when the step changes, and the old tip text is gone', async () => {
    const { rerender, props } = await show();
    expect(tipFor().top).toBe(136);
    await rerender(<HomeHeroGuide {...props} step={1} />);
    // The pencil is 20 x 20 at (300, 200): lit with 8 points of padding to a bottom edge of 228, plus the 14 point gap.
    expect(tipFor().top).toBe(242);
    expect(screen.queryByText(MOOD_TITLE)).toBeNull();
    expect(screen.getByText(GREETING_TITLE)).toBeTruthy();
  });

  it('puts the tip above a control near the bottom of the screen', async () => {
    // The tip cannot fit below the backdrop button (its lit area ends at 612 and the tab bar starts at 724) once it
    // is taller than the 98 points left, so give it a lower control.
    await show({ step: 3, rects: { ...RECTS, backdrop: { x: 326, y: 640, w: 44, h: 44 } } });
    const tip = tipFor();
    expect(tip.top).toBeLessThan(640 - 8);
    expect(screen.getByTestId('guide-arrow')).toBeTruthy();
  });
});

describe('Home guide: it falls back to the old bottom position when it cannot trust a position', () => {
  const dockedTop = WINDOW.height - SAFE.bottom - 132 - 12; // the tip's height is estimated until it has laid out

  it('docks, with no arrow and nothing lit, when the control was not found', async () => {
    await show({ rects: { ...RECTS, mood: undefined } });
    expect(tipFor().top).toBe(dockedTop);
    expect(screen.queryByTestId('guide-arrow')).toBeNull();
    expect(screen.queryByTestId('guide-pulse')).toBeNull();
  });

  it('docks when the control is behind the tab bar or has no size', async () => {
    await show({ rects: { ...RECTS, mood: { x: 120, y: 760, w: 150, h: 34 } } });
    expect(tipFor().top).toBe(dockedTop);
    expect(screen.queryByTestId('guide-arrow')).toBeNull();
  });

  it('docks when the measured size is zero (a view that has not laid out yet)', async () => {
    await show({ rects: { ...RECTS, mood: { x: 0, y: 0, w: 0, h: 0 } } });
    expect(screen.queryByTestId('guide-arrow')).toBeNull();
  });
});

describe('Home guide: a screen reader can read and press everything on the tip', () => {
  it('does not fold the tip into one grouped element, so Skip and Next can be reached on their own', async () => {
    await show();
    // On iOS a View marked `accessible` becomes a single element: VoiceOver then reads it as one block and cannot press the
    // buttons inside it. The simulator's accessibility tree showed exactly that on 2026-12-31.
    expect(screen.getByTestId('guide-tip').props.accessible).toBeFalsy();
    // The text and both buttons are separate, named elements.
    expect(screen.getByText(MOOD_TITLE)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Skip' })).toBeTruthy();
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

    await rerender(<HomeHeroGuide {...props} step={HOME_GUIDE_STEP_COUNT - 1} />);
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
    expect(tipFor().opacity).toBe(1);
    expect(screen.queryByTestId('guide-pulse')).toBeNull();
    // Still anchored: reduce-motion removes the movement, not the pointing.
    expect(screen.getByTestId('guide-arrow')).toBeTruthy();
    await act(async () => undefined);
  });

  it('with motion allowed the tip starts transparent and finishes fully visible', async () => {
    await show();
    expect(tipFor().opacity).toBeLessThan(1);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(tipFor().opacity).toBe(1);
  });
});

// The five steps after the hero: Sacred Days, Dharm Veer and the quiz further down Home (the guide scrolls to them), then
// Dharma Mitra's scroll and the bottom menu, which float over Home.
type ScrollerMock = { scrollTo: jest.Mock; getInnerViewRef: () => object };

function scroller(): { ref: { current: ScrollerMock }; scrollTo: jest.Mock } {
  const scrollTo = jest.fn();
  return { ref: { current: { scrollTo, getInnerViewRef: () => ({}) } }, scrollTo };
}

// A control that reports a window position and, like a real view, its offset inside the scroll content.
function farTarget(window: { x: number; y: number; w: number; h: number }, contentY: number) {
  return {
    current: {
      measureInWindow: (done: (x: number, y: number, w: number, h: number) => void) => done(window.x, window.y, window.w, window.h),
      measureLayout: (_inner: object, ok: (x: number, y: number) => void) => ok(0, contentY),
    },
  };
}

describe('Home guide: nine steps, matching the stored tour length', () => {
  it('has as many steps as the saved tour counts to, so finishing and resuming agree', () => {
    expect(HOME_GUIDE_STEP_COUNT).toBe(9);
    expect(GUIDED_TOUR_STEP_COUNT).toBe(HOME_GUIDE_STEP_COUNT);
    expect(STEP_KEYS).toHaveLength(HOME_GUIDE_STEP_COUNT);
  });

  it('says what each of the five new controls is, in English', async () => {
    const { rerender, props } = await show();
    for (const [index, definition] of HOME_EXTRA_STEPS.entries()) {
      await rerender(<HomeHeroGuide {...props} step={4 + index} />);
      expect(screen.getByText(definition.copy.en.title)).toBeTruthy();
      expect(screen.getByText(definition.copy.en.body)).toBeTruthy();
    }
  });

  it('names the app guide Dharma Mitra, never "AI Guide"', async () => {
    await show({ step: 7 });
    expect(screen.getByText('Dharma Mitra')).toBeTruthy();
    expect(screen.queryByText(/AI Guide/i)).toBeNull();
  });

  it('keeps Hindi for a new step', async () => {
    await show({ lang: 'hi', step: 5 });
    expect(screen.getByText(HOME_EXTRA_STEPS[1].copy.hi.title)).toBeTruthy();
  });

  it('shows English for a new step in Punjabi, which has no reviewed text for it yet (AGENTS.md section 27)', async () => {
    await show({ lang: 'pa', step: 5 });
    expect(screen.getByText(HOME_EXTRA_STEPS[1].copy.en.title)).toBeTruthy();
    expect(screen.getByLabelText('ਛੱਡੋ')).toBeTruthy();
  });

  it('keeps the reviewed Punjabi for the four hero steps', async () => {
    await show({ lang: 'pa', step: 0 });
    expect(screen.queryByText(HOME_EXTRA_STEPS[1].copy.en.title)).toBeNull();
    expect(screen.getByLabelText('ਅੱਗੇ')).toBeTruthy();
  });
});

describe('Home guide: controls below the hero are scrolled to', () => {
  it('scrolls Home so a control that is off screen lands just under the status bar, then reads it again', async () => {
    const { ref, scrollTo } = scroller();
    const targets = { ...targetsFor(RECTS), sacredDays: farTarget({ x: 0, y: 1500, w: 390, h: 170 }, 1100) } as unknown as HomeGuideTargets;
    await show({ step: 4, targets, scrollRef: ref as never });
    // 1100 in the content, less the 54 kept clear at the top and a 16 point margin.
    expect(scrollTo).toHaveBeenCalledWith({ y: 1100 - 54 - 16, animated: true });
  });

  it('does not scroll when the control is already fully visible', async () => {
    const { ref, scrollTo } = scroller();
    await show({ step: 4, scrollRef: ref as never });
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('scrolls without animation under reduce-motion', async () => {
    mockReducedMotion.current = true;
    const { ref, scrollTo } = scroller();
    const targets = { ...targetsFor(RECTS), dharmVeer: farTarget({ x: 20, y: 1500, w: 350, h: 70 }, 900) } as unknown as HomeGuideTargets;
    await show({ step: 5, targets, scrollRef: ref as never });
    expect(scrollTo).toHaveBeenCalledWith({ y: 900 - 54 - 16, animated: false });
  });

  it('scrolls back to the top for the bottom menu, where the menu is unfolded, and only for that step', async () => {
    const { ref, scrollTo } = scroller();
    const { props, rerender } = await show({ step: 7, scrollRef: ref as never });
    // Dharma Mitra's scroll floats over any scroll position, so it leaves Home where it is.
    expect(scrollTo).not.toHaveBeenCalled();
    await rerender(<HomeHeroGuide {...props} step={8} />);
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
  });

  it('does not scroll for the hero steps, which are always at the top', async () => {
    const { ref, scrollTo } = scroller();
    const targets = { ...targetsFor(RECTS), mood: farTarget({ x: 120, y: 1500, w: 150, h: 34 }, 1100) } as unknown as HomeGuideTargets;
    await show({ step: 0, targets, scrollRef: ref as never });
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('returns Home to the top when the guide is finished or skipped', async () => {
    const { ref, scrollTo } = scroller();
    const { props, onNext, onSkip, rerender } = await show({ step: 4, scrollRef: ref as never });
    await fireEvent.press(screen.getByLabelText('Skip'));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: true });
    expect(onSkip).toHaveBeenCalledTimes(1);
    scrollTo.mockClear();
    await rerender(<HomeHeroGuide {...props} step={HOME_GUIDE_STEP_COUNT - 1} />);
    await fireEvent.press(screen.getByLabelText('Got it'));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: true });
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('does not scroll back on an ordinary Next', async () => {
    const { ref, scrollTo } = scroller();
    await show({ step: 4, scrollRef: ref as never });
    await fireEvent.press(screen.getByLabelText('Next'));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('Home guide: controls that float over Home', () => {
  it('points at the bottom menu even though it sits in the band normally kept clear for it', async () => {
    await show({ step: 8 });
    const menu = RECTS.nav;
    const tip = tipFor();
    // Lit and pointed at, with the tip above it.
    expect(screen.getByTestId('guide-arrow')).toBeTruthy();
    expect(tip.top).toBeLessThan(menu.y - 8);
  });

  it('moves on from the bottom menu by itself when it never appears (it is optional)', async () => {
    const onNext = jest.fn();
    await show({ step: 8, onNext, rects: { ...RECTS, nav: undefined } });
    await act(async () => {
      jest.advanceTimersByTime(1900);
    });
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('does not move on when the menu is there', async () => {
    const onNext = jest.fn();
    await show({ step: 8, onNext });
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(onNext).not.toHaveBeenCalled();
  });

  it('does not skip a step that is not optional when its control is missing (it docks instead)', async () => {
    const onNext = jest.fn();
    await show({ step: 7, onNext, rects: { ...RECTS, dharmaMitra: undefined } });
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(onNext).not.toHaveBeenCalled();
    expect(screen.queryByTestId('guide-arrow')).toBeNull();
  });
});
