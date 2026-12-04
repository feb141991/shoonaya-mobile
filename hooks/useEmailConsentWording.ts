import { useEffect, useState } from 'react';
import { captureAppIdentity, useAppIdentity } from '@/lib/appIdentity';
import { fetchEmailConsentPolicy } from '@/lib/emailPreferencesApi';
import { STRICTEST_EMAIL_WORDING, type EmailWordingVersion } from '@/lib/emailConsentCopy';

/** Freeze the displayed wording once selected; a policy response may not alter consent after the tap. */
export function useEmailConsentWording(enabled: boolean) {
  const identity = useAppIdentity();
  const userId = identity.kind === 'authenticated' ? identity.userId : null;
  const [result, setResult] = useState<{ owner: string; wording: EmailWordingVersion } | null>(null);
  useEffect(() => {
    if (!enabled || !userId) return;
    const lease = captureAppIdentity();
    let cancelled = false;
    void fetchEmailConsentPolicy(userId).then((policy) => {
      if (!cancelled && lease.isCurrent()) setResult({ owner: userId, wording: policy.wordingVersion });
    }).catch(() => { /* Strictest wording remains displayed; no consent is inferred. */ });
    return () => { cancelled = true; };
  }, [enabled, userId]);
  return result?.owner === userId ? result.wording : STRICTEST_EMAIL_WORDING;
}

/** An account switch must never carry a remembered opt-in to the next person. */
export function useOnboardingEmailChoice() {
  const identity = useAppIdentity();
  const userId = identity.kind === 'authenticated' ? identity.userId : null;
  const [choice, setChoice] = useState<{ owner: string | null; value: boolean }>({ owner: null, value: false });
  const value = choice.owner === userId ? choice.value : false;
  const update = (next: boolean | ((previous: boolean) => boolean)) => {
    setChoice((current) => {
      const previous = current.owner === userId ? current.value : false;
      return { owner: userId, value: typeof next === 'function' ? next(previous) : next };
    });
  };
  return [value, update] as const;
}
