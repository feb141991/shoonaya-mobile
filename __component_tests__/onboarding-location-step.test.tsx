/* eslint-disable @typescript-eslint/no-require-imports -- a jest.mock factory can only reference what it requires itself */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import OnboardingScreen from '@/app/(auth)/onboarding';

// The shell moves screen-reader focus to its heading with findNodeHandle, which the preset's renderer stand-in lacks.
require('react-native/Libraries/ReactNative/RendererProxy').findNodeHandle = () => null;

// 2026-12-28: on the last onboarding step the simulator gave no position. A retry showed "Finding your city…" under the
// previous failure's error box, with "Not now" disabled on an optional step, and every failure was titled "Location not
// enabled". A late answer could also move a person who had already pressed Back. This renders the real screen at that step.
//
// Mocked: the GPS capture, the saved draft, sign-in and the network. Not covered: a device, Android, dark mode, large text.

type Capture = Awaited<ReturnType<typeof import('@/lib/locationSync').captureDeviceLocation>>;

let mockFinishCapture: (result: Capture) => void = () => undefined;
const mockCapture = jest.fn(() => new Promise<Capture>((resolve) => { mockFinishCapture = resolve; }));
jest.mock('@/lib/locationSync', () => ({ captureDeviceLocation: () => mockCapture() }));

const mockDraft: Record<string, unknown> = {};
const mockSaveDraft = jest.fn(async (..._args: unknown[]) => undefined);
jest.mock('@/lib/onboardingDraft', () => ({
  readOnboardingDraft: async () => mockDraft,
  saveOnboardingDraft: (...args: unknown[]) => mockSaveDraft(...args),
  clearOnboardingDraft: async () => undefined,
}));

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.0.0' }, executionEnvironment: 'bare' }, ExecutionEnvironment: { StoreClient: 'storeClient' } }));
jest.mock('expo-updates', () => ({ isEnabled: false, isEmbeddedLaunch: true, updateId: null, channel: null }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
type Permission = { granted: boolean; canAskAgain: boolean; status: 'granted' | 'denied' | 'undetermined' };
const GRANTED: Permission = { granted: true, canAskAgain: true, status: 'granted' };
let mockPermission: () => Promise<Permission> = async () => GRANTED;
jest.mock('expo-location', () => ({ getForegroundPermissionsAsync: () => mockPermission() }));
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) } } }));
jest.mock('@/lib/api', () => ({ apiFetch: jest.fn() }));
jest.mock('@/lib/appIdentity', () => ({
  captureAppIdentity: () => ({ identity: { kind: 'authenticated', userId: 'u1' }, isCurrent: () => true }),
  getAppIdentity: () => ({ kind: 'authenticated', userId: 'u1' }),
  useAppIdentity: () => ({ kind: 'authenticated', userId: 'u1' }),
}));
jest.mock('@/lib/notifications', () => ({
  requestNotificationPermission: async () => false,
  checkNotificationPermission: async () => false,
  getNotificationPermissionDetails: async () => ({ granted: false, canAskAgain: true }),
  registerPushToken: async () => undefined,
}));
jest.mock('@/lib/notificationTapConsent', () => ({ applyNotificationTapConsent: jest.fn(), saveNotificationTapConsent: jest.fn() }));
jest.mock('@/lib/emailOnboardingConsent', () => ({ recordOnboardingEmailOptIn: jest.fn() }));
jest.mock('@/hooks/useEmailConsentWording', () => ({
  useEmailConsentWording: () => null,
  useOnboardingEmailChoice: () => [false, () => undefined],
}));
jest.mock('@/components/tour/AppTourModal', () => ({ AppTourModal: () => null }));
jest.mock('@/components/onboarding/OnboardingWelcomeScreen', () => ({
  OnboardingWelcomeScreen: ({ locationCity }: { locationCity: string | null }) => {
    const { Text } = require('react-native');
    return require('react').createElement(Text, null, `welcome-step:${locationCity ?? 'no city'}`);
  },
}));

const FOUND: Capture = { ok: true, location: { latitude: 28.6, longitude: 77.2, city: 'Delhi', country: 'India' } };

async function openLocationStep(extra: Record<string, unknown> = {}) {
  Object.assign(mockDraft, { step: 'location', tradition: 'hindu', language: 'en', religiousDataConsent: true, ...extra });
  await render(<OnboardingScreen />);
  await screen.findByText('Your location');
}

const notNow = () => screen.getByRole('button', { name: 'Not now' });
async function findCity() {
  await fireEvent.press(screen.getByRole('button', { name: 'Allow location' }));
  await screen.findByRole('button', { name: 'Finding your city…' });
  await act(async () => { mockFinishCapture(FOUND); });
}
const savedLocationChoices = () => mockSaveDraft.mock.calls.map((call) => (call[1] as { locationChoice?: string }).locationChoice);

beforeEach(() => {
  for (const key of Object.keys(mockDraft)) delete mockDraft[key];
  mockSaveDraft.mockClear();
  mockCapture.mockClear();
  mockPermission = async () => GRANTED;
});

describe('onboarding location step', () => {
  it('while searching again: hides the old failure, keeps Not now usable and says what it is doing', async () => {
    await openLocationStep();
    await fireEvent.press(screen.getByRole('button', { name: 'Allow location' }));
    await screen.findByRole('button', { name: 'Finding your city…' });
    await act(async () => { mockFinishCapture({ ok: false, code: 'failed', reason: 'x' }); });
    await screen.findByText('Location could not be set up');

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    await screen.findByRole('button', { name: 'Finding your city…' });
    expect(screen.queryByText('Location could not be set up')).toBeNull();
    expect(notNow().props.accessibilityState).toEqual({ disabled: false });
  });

  it('Not now during a search moves on, and a late answer changes nothing', async () => {
    await openLocationStep();
    await fireEvent.press(screen.getByRole('button', { name: 'Allow location' }));
    await screen.findByRole('button', { name: 'Finding your city…' });

    await fireEvent.press(notNow());
    await screen.findByText(/^welcome-step/);
    await act(async () => { mockFinishCapture(FOUND); });

    expect(screen.getByText(/^welcome-step/)).toBeTruthy();
    expect(savedLocationChoices()).not.toContain('enabled');
  });

  it('Back during a search stays back when the answer arrives', async () => {
    await openLocationStep();
    await fireEvent.press(screen.getByRole('button', { name: 'Allow location' }));
    await screen.findByRole('button', { name: 'Finding your city…' });

    await fireEvent.press(screen.getByRole('button', { name: 'Go back to previous onboarding step' }));
    await waitFor(() => expect(screen.queryByText('Your location')).toBeNull());
    await act(async () => { mockFinishCapture(FOUND); });

    expect(screen.queryByText(/^welcome-step/)).toBeNull();
    expect(screen.queryByText('Your location')).toBeNull();
    expect(savedLocationChoices()).not.toContain('enabled');
  });

  // 2026-12-28: a found city moved straight to the next screen, so the person saw no sign that anything had happened.
  it('says which city it found and moves on only when the person chooses Continue', async () => {
    await openLocationStep();
    await findCity();

    expect(screen.getByText('Found: Delhi, India')).toBeTruthy();
    expect(screen.queryByText(/^welcome-step/)).toBeNull();
    expect(savedLocationChoices()).toContain('enabled');

    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('welcome-step:Delhi')).toBeTruthy();
  });

  it('coming back from the next screen still shows the city that was found', async () => {
    await openLocationStep();
    await findCity();
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByText('welcome-step:Delhi');

    await fireEvent.press(screen.getByRole('button', { name: 'Go back to previous onboarding step' }));

    expect(await screen.findByText('Found: Delhi, India')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Allow location' })).toBeNull();
  });

  it('Not now after a city was found drops the city, so finishing does not save it', async () => {
    await openLocationStep();
    await findCity();

    await fireEvent.press(notNow());

    expect(await screen.findByText('welcome-step:no city')).toBeTruthy();
  });

  // A simulator has no position until one is chosen, which looks exactly like a broken step (seen twice on 2026-12-28).
  it.each([
    { build: 'a development build', dev: true, shown: 1 },
    { build: 'a released build', dev: false, shown: 0 },
  ])('in $build the "no position" card explains simulators $shown time(s)', async ({ dev, shown }) => {
    const flags = globalThis as unknown as { __DEV__: boolean };
    const before = flags.__DEV__;
    flags.__DEV__ = dev;
    try {
      await openLocationStep();
      await fireEvent.press(screen.getByRole('button', { name: 'Allow location' }));
      await act(async () => { mockFinishCapture({ ok: false, code: 'no_position', reason: 'x' }); });

      await screen.findByText('We could not find your location');
      expect(screen.queryAllByText(/Testing in a simulator/)).toHaveLength(shown);
    } finally {
      flags.__DEV__ = before;
    }
  });

  // A saved "it failed" flag redrew a red error after a restart, before anything had been tried.
  it.each([
    { case: 'permission is fine', permission: async () => GRANTED, title: null, button: 'Allow location' },
    { case: 'permission was never answered', permission: async (): Promise<Permission> => ({ granted: false, canAskAgain: true, status: 'undetermined' }), title: null, button: 'Allow location' },
    { case: 'permission cannot be read', permission: async (): Promise<Permission> => { throw new Error('unavailable'); }, title: null, button: 'Allow location' },
    { case: 'permission was refused but can be asked again', permission: async (): Promise<Permission> => ({ granted: false, canAskAgain: true, status: 'denied' }), title: 'Location not enabled', button: 'Try again' },
    { case: 'permission is blocked', permission: async (): Promise<Permission> => ({ granted: false, canAskAgain: false, status: 'denied' }), title: 'Location not enabled', button: 'Open Settings' },
  ])('after a restart, when $case', async ({ permission, title, button }) => {
    mockPermission = permission;
    await openLocationStep({ deniedLocationPromptShown: true });

    expect(await screen.findByRole('button', { name: button })).toBeTruthy();
    for (const other of ['Location not enabled', 'Location could not be set up', 'We could not find your location']) {
      expect(screen.queryAllByText(other)).toHaveLength(other === title ? 1 : 0);
    }
  });

  const TITLES = [
    { code: 'no_position', title: 'We could not find your location' },
    { code: 'no_city', title: 'We could not find your city' },
    { code: 'permission', title: 'Location not enabled' },
    { code: 'failed', title: 'Location could not be set up' },
  ] as const;

  it.each(TITLES)('a $code failure is titled for what happened', async ({ code, title }) => {
    await openLocationStep();
    await fireEvent.press(screen.getByRole('button', { name: 'Allow location' }));
    await screen.findByRole('button', { name: 'Finding your city…' });

    await act(async () => { mockFinishCapture({ ok: false, code, reason: 'x' }); });

    expect(await screen.findByText(title)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(notNow().props.accessibilityState).toEqual({ disabled: false });
  });
});
