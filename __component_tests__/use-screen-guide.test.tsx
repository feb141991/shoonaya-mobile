import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { View } from 'react-native';

import { useScreenGuide } from '@/components/guide/useScreenGuide';
import { setAppIdentity } from '@/lib/appIdentity';
import { getDiscoveryStorageKey } from '@/lib/homeDiscovery';
import { SCREEN_GUIDES, type ScreenGuideKey } from '@/lib/screenGuides';

// The first-visit guide of Japa, Pathshala, Mandali, Bhakti and Tirtha. These tests render a screen that calls the real
// hook (and the real guide and spotlight under it) and check what a person would see: when the guide appears, when it
// stays away, that finishing or skipping is remembered for that person and no other, and that a late answer for someone
// who has since signed out cannot change what the next person sees.
//
// Mocked: what a render on Node cannot run (colour scheme, react-native-svg, native-driver animation, reduce-motion), the
// screen being in front, the app language, and the in-memory AsyncStorage from jest.setup.ts is real. Which controls are
// lit is covered with the Home guide (home-hero-guide.test.tsx); here no control is attached, so the tip docks.
// Not covered, and not claimed: any real screen's own wiring of `ready`, `blocked` or its controls, a device, Android.

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('react-native-svg', () => ({ __esModule: true, default: 'Svg', Svg: 'Svg', Defs: 'Defs', Mask: 'Mask', Rect: 'Rect' }));
jest.mock('react-native/src/private/animated/NativeAnimatedHelper', () => {
  const actual = jest.requireActual('react-native/src/private/animated/NativeAnimatedHelper') as { default?: object };
  const helper = (actual.default ?? actual) as object;
  return { __esModule: true, ...actual, default: { ...helper, shouldUseNativeDriver: () => false } };
});
jest.mock('@/components/ui/Motion', () => ({ useReducedMotion: () => false }));

const mockFocused = { current: true };
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused.current }));
const mockLanguage = { current: 'en' as 'en' | 'hi' | 'pa' };
jest.mock('@/lib/i18n/LanguageContext', () => ({
  useLanguage: () => ({ language: mockLanguage.current, lang: mockLanguage.current }),
}));

type HostProps = { screen?: ScreenGuideKey; ready?: boolean; blocked?: boolean };

function Host({ screen: key = 'japa', ready = true, blocked = false }: HostProps) {
  const guide = useScreenGuide({ screen: key, ready, blocked });
  return <View testID="host">{guide}</View>;
}

const JAPA = SCREEN_GUIDES.japa;
const first = (key: ScreenGuideKey = 'japa') => SCREEN_GUIDES[key][0].copy.en.title;

// The overlay draws only once it knows its own size, which a device reports in a layout event.
async function settle() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  const overlay = screen.queryByTestId('home-guide');
  if (overlay) await fireEvent(overlay, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } } });
}

async function showHost(props: HostProps = {}) {
  const view = await render(<Host {...props} />);
  await settle();
  return view;
}

const storedFor = async (userId: string) => {
  const raw = await AsyncStorage.getItem(getDiscoveryStorageKey(`user_${userId}`));
  return raw ? (JSON.parse(raw) as { screenGuidesSeen: string[]; guidedTourFinished: boolean; sessionCount: number }) : null;
};

beforeEach(async () => {
  await AsyncStorage.clear();
  mockFocused.current = true;
  mockLanguage.current = 'en';
  setAppIdentity({ kind: 'authenticated', userId: 'a' });
  // The tip's entrance runs on timers; fake ones keep it inside act.
  jest.useFakeTimers();
});
afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  jest.useRealTimers();
  await act(async () => setAppIdentity({ kind: 'unauthenticated' }));
});

describe('screen guide: when it appears', () => {
  it('shows the first step to a signed-in person who has not seen it', async () => {
    await showHost();
    expect(screen.getByText(first())).toBeTruthy();
    expect(screen.getByLabelText('Next')).toBeTruthy();
  });

  it('shows nothing to a signed-out visitor, and stores nothing for them', async () => {
    setAppIdentity({ kind: 'unauthenticated' });
    await showHost();
    expect(screen.queryByText(first())).toBeNull();
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });

  it('waits until the screen has loaded what the steps point at', async () => {
    const { rerender } = await showHost({ ready: false });
    expect(screen.queryByText(first())).toBeNull();
    await rerender(<Host ready />);
    await settle();
    expect(screen.getByText(first())).toBeTruthy();
  });

  it('stays away while a sheet or prompt covers the screen, and returns on the same step after', async () => {
    const { rerender } = await showHost();
    await fireEvent.press(screen.getByLabelText('Next'));
    expect(screen.getByText(JAPA[1].copy.en.title)).toBeTruthy();
    await rerender(<Host blocked />);
    await settle();
    expect(screen.queryByText(JAPA[1].copy.en.title)).toBeNull();
    await rerender(<Host />);
    await settle();
    expect(screen.getByText(JAPA[1].copy.en.title)).toBeTruthy();
  });

  it('stays away while another tab is in front', async () => {
    mockFocused.current = false;
    await showHost();
    expect(screen.queryByText(first())).toBeNull();
  });
});

describe('screen guide: finishing is remembered for that person and that screen only', () => {
  it('walks every step, then says Got it and is gone and saved', async () => {
    await showHost();
    for (let i = 0; i < JAPA.length - 1; i += 1) {
      expect(screen.getByText(JAPA[i].copy.en.title)).toBeTruthy();
      await fireEvent.press(screen.getByLabelText('Next'));
    }
    expect(screen.getByText(JAPA[JAPA.length - 1].copy.en.title)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Got it'));
    await settle();
    expect(screen.queryByTestId('home-guide')).toBeNull();
    expect((await storedFor('a'))?.screenGuidesSeen).toEqual(['japa']);
  });

  it('Skip also counts as seen', async () => {
    await showHost();
    await fireEvent.press(screen.getByLabelText('Skip'));
    await settle();
    expect(screen.queryByText(first())).toBeNull();
    expect((await storedFor('a'))?.screenGuidesSeen).toEqual(['japa']);
  });

  it('does not show again on the next visit', async () => {
    const view = await showHost();
    await fireEvent.press(screen.getByLabelText('Skip'));
    await settle();
    await view.unmount();
    await showHost();
    expect(screen.queryByText(first())).toBeNull();
  });

  it('leaves the other screens guides alone', async () => {
    const view = await showHost({ screen: 'japa' });
    await fireEvent.press(screen.getByLabelText('Skip'));
    await settle();
    await view.unmount();
    await showHost({ screen: 'pathshala' });
    expect(screen.getByText(first('pathshala'))).toBeTruthy();
  });

  it('keeps what Home already recorded for that person', async () => {
    await AsyncStorage.setItem(
      getDiscoveryStorageKey('user_a'),
      JSON.stringify({ version: 1, identityKey: 'user_a', sessionCount: 4, lastCountedSessionId: 's', heroArtworkCueDismissed: true, guidedTourStep: 9, guidedTourFinished: true, updatedAt: 1 }),
    );
    await showHost();
    await fireEvent.press(screen.getByLabelText('Skip'));
    await settle();
    const stored = await storedFor('a');
    expect(stored?.sessionCount).toBe(4);
    expect(stored?.guidedTourFinished).toBe(true);
    expect(stored?.screenGuidesSeen).toEqual(['japa']);
  });

  it('is remembered per person: another account on the same phone still sees it', async () => {
    const view = await showHost();
    await fireEvent.press(screen.getByLabelText('Skip'));
    await settle();
    await view.unmount();
    await act(async () => setAppIdentity({ kind: 'authenticated', userId: 'b' }));
    await showHost();
    expect(screen.getByText(first())).toBeTruthy();
    expect(await storedFor('b')).toBeNull();
  });

  it('starts a new person from the first step, not where the last one stopped', async () => {
    await showHost();
    await fireEvent.press(screen.getByLabelText('Next'));
    expect(screen.getByText(JAPA[1].copy.en.title)).toBeTruthy();
    await act(async () => setAppIdentity({ kind: 'authenticated', userId: 'b' }));
    await settle();
    expect(screen.getByText(first())).toBeTruthy();
  });
});

describe('screen guide: a late answer for the previous person is dropped', () => {
  it('does not let a slow read for account A hide the guide for account B', async () => {
    const real = AsyncStorage.getItem.bind(AsyncStorage);
    const pending: Array<() => void> = [];
    const spy = jest.spyOn(AsyncStorage, 'getItem').mockImplementation((key: string) => {
      if (key === getDiscoveryStorageKey('user_a')) {
        // A's read is slow and, when it arrives, says A has seen the guide.
        return new Promise((resolve) => {
          pending.push(() =>
            resolve(JSON.stringify({ version: 1, identityKey: 'user_a', sessionCount: 0, lastCountedSessionId: null, heroArtworkCueDismissed: false, guidedTourStep: 0, guidedTourFinished: false, screenGuidesSeen: ['japa'], updatedAt: 1 })),
          );
        });
      }
      return real(key);
    });
    await showHost();
    await act(async () => setAppIdentity({ kind: 'authenticated', userId: 'b' }));
    await settle();
    expect(screen.getByText(first())).toBeTruthy();
    await act(async () => {
      pending.forEach((resolve) => resolve());
    });
    await settle();
    expect(screen.getByText(first())).toBeTruthy();
    spy.mockRestore();
  });
});

describe('screen guide: another person is never shown the last one\'s state', () => {
  it('does not flash the guide at a person who has already seen it while their record is being read', async () => {
    const real = AsyncStorage.getItem.bind(AsyncStorage);
    let release: () => void = () => undefined;
    const spy = jest.spyOn(AsyncStorage, 'getItem').mockImplementation((key: string) => {
      if (key === getDiscoveryStorageKey('user_b')) {
        return new Promise((resolve) => {
          release = () =>
            resolve(JSON.stringify({ version: 1, identityKey: 'user_b', sessionCount: 0, lastCountedSessionId: null, heroArtworkCueDismissed: false, guidedTourStep: 0, guidedTourFinished: false, screenGuidesSeen: ['japa'], updatedAt: 1 }));
        });
      }
      return real(key);
    });
    await showHost();
    expect(screen.getByText(first())).toBeTruthy();
    // B signs in on the same screen. A's record said "not seen"; B's is still being read and says "seen".
    await act(async () => setAppIdentity({ kind: 'authenticated', userId: 'b' }));
    await settle();
    expect(screen.queryByText(first())).toBeNull();
    await act(async () => release());
    await settle();
    expect(screen.queryByText(first())).toBeNull();
    spy.mockRestore();
  });
});

describe('screen guide: language', () => {
  it('keeps the Hindi copy', async () => {
    mockLanguage.current = 'hi';
    await showHost();
    expect(screen.getByText(JAPA[0].copy.hi.title)).toBeTruthy();
    expect(screen.getByLabelText('आगे')).toBeTruthy();
  });

  it('shows English in Punjabi for steps with no reviewed Punjabi, with Punjabi buttons', async () => {
    mockLanguage.current = 'pa';
    await showHost();
    expect(screen.getByText(first())).toBeTruthy();
    expect(screen.getByLabelText('ਅੱਗੇ')).toBeTruthy();
  });
});
