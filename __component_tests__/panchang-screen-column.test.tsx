/* eslint-disable @typescript-eslint/no-require-imports -- a jest.mock factory can only reference what it requires itself */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';

import PanchangScreen from '@/app/panchang';
import { RADII } from '@/lib/constants';

// AGENTS.md section 66: Panchang keeps to one 760-point reading column. With room beside the column its sky stage sits below
// the status bar (the screen reserves the top inset itself and hands the stage `topInset={0}`) and rounds its top corners; in
// a window no wider than the column nothing changes from the phone layout. `home-panchang-column.test.tsx` renders the stage
// alone; this renders the real, loaded screen as a guest, so the three lines of wiring in `app/panchang.tsx` that decide those
// values are read from what is drawn, not from the syntax tree.
//
// Mocked: what a render on Node cannot run (the network, identity, telemetry, the WebView and the SVG tree). The screen, the
// hero, the cards and every hook are real. Not covered, and not claimed: how it looks on a device, Android, dark mode or large
// text, the signed-in path (it reads the profile from the database first), or the real API.

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 390, height: 844, scale: 3, fontScale: 1 })),
}));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => 'light' }));
// A notch: the status bar is 47 points tall, the home indicator 34.
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  SafeAreaProvider: ({ children }: { children?: unknown }) => children,
  SafeAreaView: 'SafeAreaView',
}));
jest.mock('react-native-svg', () => {
  const real: Record<string, unknown> = { __esModule: true, default: 'Svg' };
  // Every drawing element is a host element of the same name; `then` stays undefined so the module is not mistaken for a promise.
  return new Proxy(real, { get: (target, key: string) => (key in target ? target[key] : key === 'then' ? undefined : key) });
});
jest.mock('react-native-webview', () => ({ __esModule: true, WebView: 'WebView', default: 'WebView' }));

// The router and the link parameters must be the same object on every render, as the real ones are: the screen's load effect
// depends on the router, and the setup file's `useRouter` returns a new one each call, which re-runs the load for ever.
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: () => true };
const mockParams = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  router: mockRouter,
  useLocalSearchParams: () => mockParams,
  usePathname: () => '/panchang',
  useFocusEffect: (effect: () => void) => {
    require('react').useEffect(effect, [effect]);
  },
}));

const mockIdentity = { kind: 'guest' as const };
jest.mock('@/lib/appIdentity', () => ({
  useAppIdentity: () => mockIdentity,
  captureAppIdentity: () => ({ identity: mockIdentity, isCurrent: () => true }),
  isSameAppIdentity: () => true,
}));
const mockApiFetch = jest.fn(async (..._args: unknown[]) => ({
  ok: true,
  headers: { get: () => null },
  json: async () => ({ observances: [] }),
}));
jest.mock('@/lib/api', () => ({ apiFetch: (...args: unknown[]) => mockApiFetch(...args), isFetchCancelled: () => false }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/telemetry', () => ({
  parseServerTimingHeader: () => null,
  recordRefreshFailure: jest.fn(),
  recordRouteOpen: jest.fn(),
  recordServerTiming: jest.fn(),
}));
jest.mock('@/lib/progressiveProfilingAnalytics', () => ({ trackProgressivePromptEvent: jest.fn() }));

const IPHONE = { width: 390, height: 844, scale: 3, fontScale: 1 };
const IPAD_PORTRAIT = { width: 1032, height: 1376, scale: 2, fontScale: 1 };
const IPAD_SPLIT = { width: 700, height: 1376, scale: 2, fontScale: 1 };
const setWindow = (size: typeof IPHONE) => jest.mocked(useWindowDimensions).mockReturnValue(size);

beforeEach(() => {
  setWindow(IPHONE);
  mockApiFetch.mockClear();
});

const styleOf = (instance: { props: { style?: unknown } }) => (StyleSheet.flatten(instance.props.style as never) ?? {}) as Record<string, unknown>;
const stage = () => styleOf(screen.getByTestId('panchang-stage'));

// The scroll view's `contentContainerStyle`: React Native's Jest ScrollView keeps it as a prop of the scroll host, so it is read
// from the nearest ancestor of the stage that has one with the 760 cap.
function scrollContent() {
  let node = screen.getByTestId('panchang-stage').parent;
  while (node) {
    const style = (StyleSheet.flatten(node.props.contentContainerStyle as never) ?? {}) as Record<string, unknown>;
    if (style.maxWidth === 760) return style;
    node = node.parent;
  }
  throw new Error('the stage is not inside a scroll view whose content is the 760-point column');
}

async function renderLoaded() {
  await render(<PanchangScreen />);
  // The note under the hero names the reference timings once the guest's observances have arrived (loading is over).
  await screen.findByText(/Using Ujjain reference timings\. Add or confirm your city/);
}

describe('the loaded Panchang screen keeps to one reading column', () => {
  it('on a phone: the stage runs under the status bar with square corners, and nothing is added above it', async () => {
    await renderLoaded();
    expect(mockApiFetch).toHaveBeenCalledWith(expect.stringContaining('/api/calendar/upcoming'));
    expect(stage()).toMatchObject({ borderTopLeftRadius: 0, borderTopRightRadius: 0, height: 320 + 47 });
    expect(scrollContent()).toMatchObject({ width: '100%', maxWidth: 760, paddingTop: 0, paddingBottom: 34 + 110 });
  });

  it('on an iPad: the column is centred, the screen reserves the status bar and the stage rounds its top corners', async () => {
    setWindow(IPAD_PORTRAIT);
    await renderLoaded();
    expect(stage()).toMatchObject({ borderTopLeftRadius: RADII.xl, borderTopRightRadius: RADII.xl, overflow: 'hidden', height: 320 });
    expect(scrollContent()).toMatchObject({ width: '100%', maxWidth: 760, alignSelf: 'center', paddingTop: 47 });
  });

  it('in a window no wider than the column (a split iPad): the phone layout, not a column with margins', async () => {
    setWindow(IPAD_SPLIT);
    await renderLoaded();
    expect(stage()).toMatchObject({ borderTopLeftRadius: 0, borderTopRightRadius: 0, height: 320 + 47 });
    expect(scrollContent()).toMatchObject({ maxWidth: 760, paddingTop: 0 });
  });
});
