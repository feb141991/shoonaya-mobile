import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { captureAppIdentity, useAppIdentity } from '@/lib/appIdentity';
import { fetchEmailPreferences, setEmailPreference } from '@/lib/emailPreferencesApi';
import type { EmailChoiceCategory, EmailPreferences } from '@/lib/emailPreferences';
import type { AppLanguage } from '@/lib/language-runtime';
import { describeFailure } from '@/lib/user-facing-error';

type State = {
  owner: string | null;
  prefs: EmailPreferences | null;
  loading: boolean;
  loadError: string | null;
  busy: EmailChoiceCategory | null;
  saveError: string | null;
};
const empty = (owner: string | null): State => ({ owner, prefs: null, loading: !!owner, loadError: null, busy: null, saveError: null });

/** No disk cache. Render ownership and leases both matter: effects run after the first account-switch render. */
export function useEmailPreferences(language: AppLanguage) {
  const identity = useAppIdentity();
  const userId = identity.kind === 'authenticated' ? identity.userId : null;
  const [state, setState] = useState<State>(() => empty(userId));
  const visible = state.owner === userId ? state : empty(userId);
  const readVersion = useRef(0);
  const saving = useRef<{ owner: string; revision: number } | null>(null);
  const mounted = useRef(false);

  const load = useCallback(async () => {
    if (!userId) return;
    const lease = captureAppIdentity();
    if (saving.current?.owner === userId && saving.current.revision === lease.revision) return;
    const version = ++readVersion.current;
    setState((current) => current.owner === userId ? { ...current, loading: !current.prefs, busy: null } : empty(userId));
    const currentRequest = () => mounted.current && lease.isCurrent() && version === readVersion.current;
    try {
      const prefs = await fetchEmailPreferences(userId);
      if (currentRequest()) setState({ ...empty(userId), prefs, loading: false });
    } catch (error) {
      if (currentRequest()) setState((current) => ({
        ...current, owner: userId, loading: false,
        loadError: current.owner === userId && current.prefs ? null
          : describeFailure(error, 'Could not load your email choices. Please try again.', language),
      }));
    }
  }, [userId, language]);

  useFocusEffect(useCallback(() => {
    mounted.current = true;
    void load();
    return () => { mounted.current = false; readVersion.current++; };
  }, [load]));

  const change = async (category: EmailChoiceCategory, granted: boolean) => {
    if (!userId || !visible.prefs) return;
    const lease = captureAppIdentity();
    if (saving.current?.owner === userId && saving.current.revision === lease.revision) return;
    const operation = { owner: userId, revision: lease.revision };
    saving.current = operation;
    readVersion.current++; // An older read must never undo a confirmed write.
    setState({ ...visible, busy: category, saveError: null });
    try {
      const result = await setEmailPreference(userId, {
        category, granted, source: 'settings', wordingVersion: visible.prefs.policy.wordingVersion,
      });
      if (mounted.current && lease.isCurrent()) setState((current) => current.owner === userId && current.prefs
        ? { ...current, prefs: { ...current.prefs, ...result }, busy: null } : current);
    } catch (error) {
      if (mounted.current && lease.isCurrent()) setState((current) => current.owner === userId ? {
        ...current, busy: null,
        saveError: describeFailure(error, 'Could not save your email choice. Please try again.', language, {
          409: 'This account is being deleted, so email choices cannot be changed.',
        }),
      } : current);
    } finally {
      if (saving.current === operation) saving.current = null;
    }
  };

  return { identityLoading: identity.kind === 'loading', userId, ...visible, load, change };
}
