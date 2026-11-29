import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { exitSession } from '@/lib/exitSession';
import { setGuestMode } from '@/lib/guestSession';
import { setAppIdentity } from '@/lib/appIdentity';
import { signOutWithPushCleanup } from '@/lib/notifications';

jest.mock('@/lib/guestSession', () => ({ setGuestMode: jest.fn(async () => {}) }));
jest.mock('@/lib/appIdentity', () => ({ setAppIdentity: jest.fn() }));
jest.mock('@/lib/notifications', () => ({ signOutWithPushCleanup: jest.fn(async () => {}) }));
beforeEach(() => { jest.clearAllMocks(); });

describe('session exit', () => {
  it('clears guest state and returns a guest to login without signed-in push cleanup', async () => {
    const navigate = jest.fn();
    await exitSession(true, navigate);
    expect(setGuestMode).toHaveBeenCalledWith(false);
    expect(setAppIdentity).toHaveBeenCalledWith({ kind: 'unauthenticated' });
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(signOutWithPushCleanup).not.toHaveBeenCalled();
  });
  it('retains push cleanup for authenticated sign-out', async () => {
    const navigate = jest.fn();
    await exitSession(false, navigate);
    expect(setGuestMode).toHaveBeenCalledWith(false);
    expect(signOutWithPushCleanup).toHaveBeenCalledTimes(1);
    expect(setAppIdentity).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
  it('does not navigate if persisting the guest-mode change fails', async () => {
    jest.mocked(setGuestMode).mockRejectedValueOnce(new Error('storage failed'));
    const navigate = jest.fn();
    await expect(exitSession(true, navigate)).rejects.toThrow('storage failed');
    expect(navigate).not.toHaveBeenCalled();
    expect(setAppIdentity).not.toHaveBeenCalled();
  });
});
