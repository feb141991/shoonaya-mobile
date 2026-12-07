import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useLayoutEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useEmailPreferences } from '@/hooks/useEmailPreferences';
import { useEmailConsentWording, useOnboardingEmailChoice } from '@/hooks/useEmailConsentWording';
import { setAppIdentity } from '@/lib/appIdentity';
import { fetchEmailPreferences, fetchEmailConsentPolicy, setEmailPreference } from '@/lib/emailPreferencesApi';
import { recordOnboardingEmailOptIn } from '@/lib/emailOnboardingConsent';
import { EmailOptInCard } from '@/components/onboarding/EmailOptInCard';
import { themeColor } from '@/lib/constants';
import type { EmailPreferences } from '@/lib/emailPreferences';

jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void | (() => void)) => {
    const React = jest.requireActual<typeof import('react')>('react');
    React.useEffect(callback, [callback]);
  },
}));
jest.mock('@/lib/emailPreferencesApi', () => ({
  fetchEmailPreferences: jest.fn(), fetchEmailConsentPolicy: jest.fn(), setEmailPreference: jest.fn(),
}));
const prefs = (newsletter: boolean): EmailPreferences => ({
  newsletter, festivals: false, lastChangedAt: null,
  policy: { region: 'IN', regionSource: 'device_region', wordingVersion: 'global-v1' },
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}
const committedChoices: { userId: string | null; value: boolean | null }[] = [];
function Harness() {
  const state = useEmailPreferences('en');
  useLayoutEffect(() => { committedChoices.push({ userId: state.userId, value: state.prefs?.newsletter ?? null }); });
  return <View>
    <Text testID="choice">{state.prefs ? String(state.prefs.newsletter) : 'empty'}</Text>
    <Pressable accessibilityLabel="Refresh" onPress={() => { void state.load(); }} />
    <Pressable accessibilityLabel="Subscribe" onPress={() => { void state.change('newsletter', true); }} />
  </View>;
}
function PolicyHarness({ enabled }: { enabled: boolean }) {
  return <Text testID="policy">{useEmailConsentWording(enabled)}</Text>;
}
function OptInHarness({ hindi = false }: { hindi?: boolean }) {
  const [value, setValue] = useOnboardingEmailChoice();
  const theme = themeColor(false);
  return <EmailOptInCard value={value} onChange={setValue} wording="eu-uk-v1" isHindi={hindi}
    text={theme.text} dim={theme.dim} border={theme.border} cardBg={theme.card} brand={theme.brand} />;
}
beforeEach(() => {
  jest.resetAllMocks();
  committedChoices.length = 0;
  setAppIdentity({ kind: 'authenticated', userId: 'A' });
});

describe('email preference identity and operation isolation', () => {
  it('hides the previous account immediately and ignores a late response for it', async () => {
    const oldRead = deferred<EmailPreferences>();
    const newRead = deferred<EmailPreferences>();
    jest.mocked(fetchEmailPreferences).mockResolvedValueOnce(prefs(true)).mockReturnValueOnce(oldRead.promise).mockReturnValueOnce(newRead.promise);
    await render(<Harness />);
    await waitFor(() => expect(screen.getByTestId('choice').props.children).toBe('true'));
    await fireEvent.press(screen.getByLabelText('Refresh'));
    await act(() => setAppIdentity({ kind: 'authenticated', userId: 'B' }));
    expect(screen.getByTestId('choice').props.children).toBe('empty');
    expect(committedChoices.filter((choice) => choice.userId === 'B').every((choice) => choice.value !== true)).toBe(true);
    await act(() => oldRead.resolve(prefs(true)));
    expect(screen.getByTestId('choice').props.children).toBe('empty');
    await act(() => newRead.resolve(prefs(false)));
    expect(screen.getByTestId('choice').props.children).toBe('false');
  });

  it('does not let an older read undo a confirmed write', async () => {
    const oldRead = deferred<EmailPreferences>();
    jest.mocked(fetchEmailPreferences).mockResolvedValueOnce(prefs(false)).mockReturnValueOnce(oldRead.promise);
    jest.mocked(setEmailPreference).mockResolvedValue({ newsletter: true, festivals: false, lastChangedAt: null });
    await render(<Harness />);
    await waitFor(() => expect(screen.getByTestId('choice').props.children).toBe('false'));
    await fireEvent.press(screen.getByLabelText('Refresh'));
    await fireEvent.press(screen.getByLabelText('Subscribe'));
    await waitFor(() => expect(screen.getByTestId('choice').props.children).toBe('true'));
    await act(() => oldRead.resolve(prefs(false)));
    expect(screen.getByTestId('choice').props.children).toBe('true');
  });

  it('serializes double taps and ignores a write completed after an account switch', async () => {
    const write = deferred<{ newsletter: boolean; festivals: boolean; lastChangedAt: null }>();
    const readB = deferred<EmailPreferences>();
    jest.mocked(fetchEmailPreferences).mockResolvedValueOnce(prefs(false)).mockReturnValueOnce(readB.promise);
    jest.mocked(setEmailPreference).mockReturnValue(write.promise);
    await render(<Harness />);
    await waitFor(() => expect(screen.getByTestId('choice').props.children).toBe('false'));
    await fireEvent.press(screen.getByLabelText('Subscribe'));
    await fireEvent.press(screen.getByLabelText('Subscribe'));
    expect(setEmailPreference).toHaveBeenCalledTimes(1);
    await act(() => setAppIdentity({ kind: 'authenticated', userId: 'B' }));
    await act(() => write.resolve({ newsletter: true, festivals: false, lastChangedAt: null }));
    expect(screen.getByTestId('choice').props.children).toBe('empty');
    await act(() => readB.resolve(prefs(false)));
    expect(screen.getByTestId('choice').props.children).toBe('false');
  });

  it('freezes strict wording when the person opts in before the policy response', async () => {
    const policy = deferred<EmailPreferences['policy']>();
    jest.mocked(fetchEmailConsentPolicy).mockReturnValue(policy.promise);
    const view = await render(<PolicyHarness enabled />);
    expect(screen.getByTestId('policy').props.children).toBe('eu-uk-v1');
    await view.rerender(<PolicyHarness enabled={false} />);
    await act(() => policy.resolve(prefs(false).policy));
    expect(screen.getByTestId('policy').props.children).toBe('eu-uk-v1');
  });

  it('records onboarding consent through the API only and reports a refusal as unsaved', async () => {
    jest.mocked(setEmailPreference).mockRejectedValueOnce(new Error('server unavailable'));
    expect(await recordOnboardingEmailOptIn('A', 'eu-uk-v1')).toBe(false);
    expect(setEmailPreference).toHaveBeenCalledWith('A', {
      category: 'newsletter', granted: true, source: 'onboarding', wordingVersion: 'eu-uk-v1',
    });
    jest.mocked(setEmailPreference).mockResolvedValueOnce({ newsletter: true, festivals: false, lastChangedAt: null });
    expect(await recordOnboardingEmailOptIn('A', 'global-v1')).toBe(true);
  });
  it('starts off, exposes optional accessible consent, and discards another account’s selection', async () => {
    await render(<OptInHarness />);
    const choice = () => screen.getByRole('switch', { name: 'Occasional email from Shoonaya' });
    expect(choice().props.accessibilityState.checked).toBe(false);
    await fireEvent.press(choice());
    expect(choice().props.accessibilityState.checked).toBe(true);
    await act(() => setAppIdentity({ kind: 'authenticated', userId: 'B' }));
    expect(choice().props.accessibilityState.checked).toBe(false);
    expect(screen.getByText(/Optional: we email you only if you turn this on/)).toBeTruthy();
  });

  it('retains reviewed English consent explanations alongside a Hindi title', async () => {
    await render(<OptInHarness hindi />);
    expect(screen.getByRole('switch', { name: 'Shoonaya से कभी-कभार ईमेल' }).props.accessibilityHint).toBe('वैकल्पिक। आप चालू न करें तो बंद रहेगा।');
    expect(screen.getByText(/Optional: we email you only if you turn this on/)).toBeTruthy();
  });

});
