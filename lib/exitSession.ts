import { setGuestMode } from './guestSession';
import { setAppIdentity } from './appIdentity';
import { signOutWithPushCleanup } from './notifications';

/** Cache clearing remains the caller's responsibility, before ending its session. */
export async function exitSession(isGuest: boolean, onGuestExit: () => void): Promise<void> {
  await setGuestMode(false);
  if (isGuest) {
    setAppIdentity({ kind: 'unauthenticated' });
    onGuestExit();
  } else {
    await signOutWithPushCleanup();
  }
}
