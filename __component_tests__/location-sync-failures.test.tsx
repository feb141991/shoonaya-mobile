import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { captureDeviceLocation, requireDevicePosition } from '@/lib/locationSync';

// A position request has no time limit of its own, so these pin that ours ends it, and that each failure is named.
// 2026-12-28: the simulator returned no position and the screen could only say "Location not enabled".

const mockPermission = jest.fn<() => Promise<{ status: string }>>();
const mockCurrent = jest.fn<() => Promise<unknown>>();
const mockLastKnown = jest.fn<() => Promise<unknown>>();
const mockReverse = jest.fn<() => Promise<{ city: string; country: string } | null>>();

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: () => mockPermission(),
  getCurrentPositionAsync: () => mockCurrent(),
  getLastKnownPositionAsync: () => mockLastKnown(),
}));
jest.mock('@/lib/mandali', () => ({ reverseGeocode: () => mockReverse() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const POSITION = { coords: { latitude: 28.6, longitude: 77.2 } };

beforeEach(() => {
  jest.useFakeTimers();
  mockPermission.mockReset().mockResolvedValue({ status: 'granted' });
  mockCurrent.mockReset().mockResolvedValue(POSITION);
  mockLastKnown.mockReset().mockResolvedValue(null);
  mockReverse.mockReset().mockResolvedValue({ city: 'Delhi', country: 'India' });
});
afterEach(() => { jest.useRealTimers(); });

describe('reading the device position', () => {
  it('gives up on a request that never answers, instead of waiting for ever', async () => {
    mockCurrent.mockReturnValue(new Promise(() => undefined));
    const outcome = requireDevicePosition().then(() => 'position', () => 'gave up');

    await jest.advanceTimersByTimeAsync(8000);

    await expect(outcome).resolves.toBe('gave up');
  });

  it('uses a recent saved position when the fresh request never answers', async () => {
    mockCurrent.mockReturnValue(new Promise(() => undefined));
    mockLastKnown.mockResolvedValue(POSITION);
    const outcome = requireDevicePosition();

    await jest.advanceTimersByTimeAsync(8000);

    await expect(outcome).resolves.toBe(POSITION);
  });

  it('names each failure', async () => {
    mockPermission.mockResolvedValueOnce({ status: 'denied' });
    await expect(captureDeviceLocation()).resolves.toMatchObject({ ok: false, code: 'permission' });

    mockCurrent.mockRejectedValueOnce(new Error('unavailable'));
    await expect(captureDeviceLocation()).resolves.toMatchObject({ ok: false, code: 'no_position' });

    mockReverse.mockResolvedValueOnce(null);
    await expect(captureDeviceLocation()).resolves.toMatchObject({ ok: false, code: 'no_city' });

    mockPermission.mockRejectedValueOnce(new Error('broken'));
    await expect(captureDeviceLocation()).resolves.toMatchObject({ ok: false, code: 'failed' });

    await expect(captureDeviceLocation()).resolves.toMatchObject({ ok: true, location: { city: 'Delhi' } });
  });
});
