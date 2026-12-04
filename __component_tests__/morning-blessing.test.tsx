import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MorningBlessingPrompt, type MorningBlessingPromptProps } from '@/components/home/MorningBlessingPrompt';
import { setAppIdentity } from '@/lib/appIdentity';
import { shareCapturedShoonayaCard } from '@/lib/share-card';
import { clearAllUserScopedStorage } from '@/lib/userScopedStorage';

jest.mock('@/components/share/ShoonayaShareCard', () => ({ ShoonayaShareCard: 'ShareCard' }));
jest.mock('@/lib/share-card', () => ({ shareCapturedShoonayaCard: jest.fn(async () => true) }));

const props: MorningBlessingPromptProps = {
  ownerUserId: 'a', calendarStatus: 'ready', calendarDate: '2026-12-04', timezone: 'Asia/Kolkata',
  latitude: 22.57, longitude: 88.36, calendarProfile: 'legacy-ujjain', tradition: 'hindu', language: 'en', cityName: 'Kolkata',
  tithiName: 'Krishna Dashami', sacredText: { original: 'A sourced passage', meaning: 'Translation', source: 'Canonical source' },
};

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2026-12-04T02:30:00Z') });
  jest.clearAllMocks();
  await AsyncStorage.clear();
  setAppIdentity({ kind: 'authenticated', userId: 'a' });
});
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

async function visible() {
  const result = await render(<MorningBlessingPrompt {...props} />);
  await waitFor(() => expect(screen.getByLabelText('Share morning reflection')).toBeTruthy());
  return result;
}

describe('Morning reflection ownership and actions', () => {
  it('renders sourced content and an opaque capture surface, and shares its exact source', async () => {
    await visible();
    expect(screen.getByText('Canonical source')).toBeTruthy();
    const capture = screen.getByTestId('morning-reflection-capture', { includeHiddenElements: true });
    expect(capture.props.style.opacity).toBe(1);
    await fireEvent.press(screen.getByLabelText('Share morning reflection'));
    expect(shareCapturedShoonayaCard).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      fallbackMessage: expect.stringContaining('Canonical source'),
    }));
  });
  it('persists dismissal durably under its owner and clears with private storage cleanup', async () => {
    const rendered = await visible();
    await fireEvent.press(screen.getByLabelText('Dismiss morning reflection'));
    await waitFor(async () => expect((await AsyncStorage.getAllKeys()).some((key) => key.includes('user_a:morning_blessing'))).toBe(true));
    await rendered.unmount();
    await render(<MorningBlessingPrompt {...props} />);
    expect(screen.queryByLabelText('Share morning reflection')).toBeNull();
    await clearAllUserScopedStorage();
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });
  it('hides immediately after an account switch and rejects an old-owner payload', async () => {
    const rendered = await visible();
    await act(async () => setAppIdentity({ kind: 'authenticated', userId: 'b' }));
    expect(screen.queryByLabelText('Share morning reflection')).toBeNull();
    await rendered.rerender(<MorningBlessingPrompt {...props} />);
    expect(screen.queryByLabelText('Share morning reflection')).toBeNull();
    expect(shareCapturedShoonayaCard).not.toHaveBeenCalled();
  });
  it('withholds pending or sourceless content and hides at the end of the profile-local window', async () => {
    const rendered = await visible();
    await rendered.rerender(<MorningBlessingPrompt {...props} calendarStatus="pending" />);
    expect(screen.queryByLabelText('Share morning reflection')).toBeNull();
    await rendered.rerender(<MorningBlessingPrompt {...props} sacredText={{ ...props.sacredText, source: '' }} />);
    expect(screen.queryByLabelText('Share morning reflection')).toBeNull();
    await rendered.rerender(<MorningBlessingPrompt {...props} />);
    await act(async () => { jest.setSystemTime(new Date('2026-12-04T05:30:00Z')); await jest.advanceTimersByTimeAsync(30_000); });
    expect(screen.queryByLabelText('Share morning reflection')).toBeNull();
  });
  it('keeps dismissal local when storage rejects, without an unhandled rejection', async () => {
    await visible();
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
    await fireEvent.press(screen.getByLabelText('Dismiss morning reflection'));
    expect(screen.queryByLabelText('Share morning reflection')).toBeNull();
  });
});
