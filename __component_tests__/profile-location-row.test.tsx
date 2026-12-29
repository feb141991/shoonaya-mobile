/* eslint-disable @typescript-eslint/no-require-imports -- a jest.mock factory can only reference what it requires itself */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ProfileLocationRow } from '@/components/profile/ProfileLocationRow';

// 2026-12-28: pressing a "use my location" control could end with nothing new on screen (the same city found again),
// which reads as a dead button. The row says how every tap ended.
//
// Mocked: the location save and the signed-in account. Not covered: the Profile screen around the row, or a device.

type Result = Awaited<ReturnType<typeof import('@/lib/locationSync').requestAndSyncDeviceLocation>>;

let mockFinish: (result: Result) => void = () => undefined;
const mockSync = jest.fn((_userId: string) => new Promise<Result>((resolve) => { mockFinish = resolve; }));
jest.mock('@/lib/locationSync', () => ({ requestAndSyncDeviceLocation: (userId: string) => mockSync(userId) }));

let mockSameAccount = true;
jest.mock('@/lib/appIdentity', () => ({
  captureAppIdentity: () => ({ identity: { kind: 'authenticated', userId: 'u1' }, isCurrent: () => mockSameAccount }),
}));
jest.mock('@/components/ui/PressableSurface', () => ({
  PressableSurface: ({ children, onPress, accessibilityLabel }: { children: unknown; onPress: () => void; accessibilityLabel: string }) => {
    const { Pressable } = require('react-native');
    return require('react').createElement(Pressable, { onPress, accessibilityLabel, accessibilityRole: 'button' }, children);
  },
}));

const onUpdated = jest.fn();
const tap = () => fireEvent.press(screen.getByRole('button', { name: 'Location: Delhi. Tap to update.' }));
const finish = (result: Result) => act(async () => { mockFinish(result); });

beforeEach(() => {
  mockSameAccount = true;
  mockSync.mockClear();
  onUpdated.mockClear();
});

async function renderRow() {
  await render(<ProfileLocationRow profileId="u1" city="Delhi" isDark={false} onUpdated={onUpdated} />);
}

describe('profile location row', () => {
  it('says it was updated even when the city is the same as before', async () => {
    await renderRow();
    await tap();
    await finish({ ok: true, city: 'Delhi' });

    expect(screen.getByText('Updated: Delhi')).toBeTruthy();
    expect(onUpdated).toHaveBeenCalledTimes(1);
  });

  it('shows a failure in full, and clears it as soon as the next try starts', async () => {
    await renderRow();
    await tap();
    await finish({ ok: false, reason: 'Could not determine your city from that location.' });

    const failure = screen.getByText('Could not determine your city from that location.');
    expect(failure.props.numberOfLines).toBeUndefined();

    await tap();
    expect(screen.queryByText('Could not determine your city from that location.')).toBeNull();
    expect(mockSync).toHaveBeenCalledTimes(2);
  });

  it('keeps an answer for an account that has since changed to itself', async () => {
    await renderRow();
    await tap();
    mockSameAccount = false;
    await finish({ ok: true, city: 'Mumbai' });

    expect(onUpdated).not.toHaveBeenCalled();
    expect(screen.queryByText('Updated: Mumbai')).toBeNull();
  });
});
