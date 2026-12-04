import { setEmailPreference } from './emailPreferencesApi';
import type { EmailWordingVersion } from './emailConsentCopy';

/** API-only consent: failures must never be bypassed with a direct profile write. */
export async function recordOnboardingEmailOptIn(userId: string, wordingVersion: EmailWordingVersion): Promise<boolean> {
  try {
    await setEmailPreference(userId, { category: 'newsletter', granted: true, source: 'onboarding', wordingVersion });
    return true;
  } catch {
    return false;
  }
}
