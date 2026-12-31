/* eslint-disable @typescript-eslint/no-require-imports -- a jest.mock factory can only reference what it requires itself */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';

import HomeScreen from '@/app/(tabs)/index';
import { RADII } from '@/lib/constants';

// AGENTS.md section 66: Home keeps to one 760-point reading column, and with room beside it the hero picture rounds its top
// corners, as Bhakti's does. `home-panchang-column.test.tsx` renders the loading placeholder, which must have the same shape;
// this renders the real, loaded Home as a guest (the coordinator builds a guest's page locally and never fetches), so the two
// places in `app/(tabs)/index.tsx` that decide the column and the corners are read from what is drawn.
//
// Mocked: what a render on Node cannot run (the network, identity, telemetry, widgets, routing, native modules). The screen, its
// coordinator, the cache and every card are real. Not covered, and not claimed: how it looks on a device, Android, dark mode or
// large text, the signed-in path, or the real API.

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
  return new Proxy(real, { get: (target, key: string) => (key in target ? target[key] : key === 'then' ? undefined : key) });
});
jest.mock('react-native-webview', () => ({ __esModule: true, WebView: 'WebView', default: 'WebView' }));
// The setup file stubs Feather the same way; Home also draws Ionicons.
jest.mock('@expo/vector-icons/Ionicons', () => ({ __esModule: true, default: 'Ionicons' }));
// Sharing a card as a picture reaches the file system and the share sheet (native modules); nothing here presses it.
jest.mock('@/lib/share-card', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('@/lib/backdropWallpaperDevice', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-file-system', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-sharing', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
// Further native modules that Home's cards and sheets import and that nothing here uses.
jest.mock('expo-clipboard', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-notifications', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-location', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-media-library', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-image-picker', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-audio', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-secure-store', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-web-browser', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-updates', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-linking', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-widgets', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('react-native-maps', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('react-native-gesture-handler', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('react-native-view-shot', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: {} }, executionEnvironment: 'standalone' } }));
jest.mock('expo-crypto', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-apple-authentication', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('@react-native-google-signin/google-signin', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('@react-native-firebase/app', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-observe', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-asset', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-status-bar', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-system-ui', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('expo-splash-screen', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('react-native-youtube-iframe', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('react-native-qrcode-svg', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('react-native-reanimated', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('react-native-screens', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('@shopify/flash-list', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));

// The router and the link parameters are the same objects on every render, as the real ones are.
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: () => true };
const mockParams = {};
const mockNavigation = { addListener: () => () => undefined, isFocused: () => true };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useNavigation: () => mockNavigation,
  router: mockRouter,
  useLocalSearchParams: () => mockParams,
  usePathname: () => '/',
  useFocusEffect: (effect: () => void) => {
    require('react').useEffect(effect, [effect]);
  },
}));

const mockIdentity = { kind: 'guest' as const };
jest.mock('@/lib/appIdentity', () => ({
  useAppIdentity: () => mockIdentity,
  getAppIdentity: () => mockIdentity,
  captureAppIdentity: () => ({ identity: mockIdentity, isCurrent: () => true }),
  isSameAppIdentity: () => true,
}));
// A guest's page is built locally; anything that does reach the network waits for ever, so the loaded page is never replaced.
jest.mock('@/lib/api', () => ({ apiFetch: jest.fn(() => new Promise(() => undefined)), isFetchCancelled: () => false, API_BASE: '' }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/telemetry', () => new Proxy({ __esModule: true }, { get: (target, key: string) => (key in target ? (target as Record<string, unknown>)[key] : key === 'then' ? undefined : jest.fn()) }));
jest.mock('@/hooks/useWidgetSync', () => ({ useWidgetSync: () => undefined }));

const IPHONE = { width: 390, height: 844, scale: 3, fontScale: 1 };
const IPAD_PORTRAIT = { width: 1032, height: 1376, scale: 2, fontScale: 1 };
const IPAD_SPLIT = { width: 700, height: 1376, scale: 2, fontScale: 1 };
const setWindow = (size: typeof IPHONE) => jest.mocked(useWindowDimensions).mockReturnValue(size);

beforeEach(() => {
  setWindow(IPHONE);
});

// A new guest is shown the first-visit guide, which hides the page behind it from screen readers; the test reads the page itself.
const HIDDEN = { includeHiddenElements: true } as const;
const flat = (style: unknown) => (StyleSheet.flatten(style as never) ?? {}) as Record<string, unknown>;
const hero = () => flat(screen.getByTestId('home-hero', HIDDEN).props.style);

// The scroll view's `contentContainerStyle`: React Native's Jest ScrollView keeps it as a prop of the scroll host, so it is read
// from the nearest ancestor of the hero that has one with the 760 cap.
function scrollContent() {
  let node = screen.getByTestId('home-hero', HIDDEN).parent;
  while (node) {
    const style = flat(node.props.contentContainerStyle);
    if (style.maxWidth === 760) return style;
    node = node.parent;
  }
  throw new Error('the hero is not inside a scroll view whose content is the 760-point column');
}

async function renderLoaded() {
  await render(<HomeScreen />);
  await screen.findByTestId('home-hero', HIDDEN);
}

describe('the loaded Home keeps to one reading column', () => {
  it('on a phone: the hero fills the window with square corners', async () => {
    await renderLoaded();
    expect(scrollContent()).toMatchObject({ width: '100%', maxWidth: 760, paddingBottom: expect.any(Number) });
    expect(hero().borderTopLeftRadius).toBeUndefined();
    expect(hero().borderTopRightRadius).toBeUndefined();
  });

  it('on an iPad: the column is centred and the hero rounds its top corners', async () => {
    setWindow(IPAD_PORTRAIT);
    await renderLoaded();
    expect(scrollContent()).toMatchObject({ width: '100%', maxWidth: 760, alignSelf: 'center' });
    expect(hero()).toMatchObject({ borderTopLeftRadius: RADII.xl, borderTopRightRadius: RADII.xl, overflow: 'hidden' });
  });

  it('in a window no wider than the column (a split iPad): square corners, as on a phone', async () => {
    setWindow(IPAD_SPLIT);
    await renderLoaded();
    expect(scrollContent()).toMatchObject({ maxWidth: 760 });
    expect(hero().borderTopLeftRadius).toBeUndefined();
  });
});

// Seen on an Android phone on 2026-12-31 (AGENTS.md section 67): the floating Dharma Mitra scroll (zIndex 99) stayed bright and
// pressable through the guide's dim layer and covered part of a tip. A guide that something can sit over can lose its Skip and
// Next, so the overlay is drawn above the scroll; the step that points at the scroll still reaches it through the cut-out.
describe('the first-visit guide is drawn above the floating Dharma Mitra scroll', () => {
  const layerOf = (node: { props: { style?: unknown }; parent: unknown } | null): { zIndex: number; elevation: number } | null => {
    let current = node as { props: { style?: unknown }; parent: unknown } | null;
    while (current) {
      const style = flat(current.props.style);
      if (typeof style.zIndex === 'number') return { zIndex: style.zIndex, elevation: Number(style.elevation ?? 0) };
      current = current.parent as typeof current;
    }
    return null;
  };

  it('puts the dim layer above the scroll, in z-order and in elevation', async () => {
    await renderLoaded();
    const guide = layerOf(screen.getByTestId('home-guide', HIDDEN));
    const scroll = layerOf(screen.getByLabelText('Open Dharma Mitra', HIDDEN));
    expect(guide).not.toBeNull();
    expect(scroll).not.toBeNull();
    expect(guide!.zIndex).toBeGreaterThan(scroll!.zIndex);
    expect(guide!.elevation).toBeGreaterThan(scroll!.elevation);
  });
});
