import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { apiFetch } from '@/lib/api';
import { fetchEmailPreferences, fetchEmailConsentPolicy, setEmailPreference } from '@/lib/emailPreferencesApi';

jest.mock('@/lib/api', () => ({ apiFetch: jest.fn() }));
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const policy = { region: 'IN', regionSource: 'device_region', wordingVersion: 'global-v1' };
beforeEach(() => { jest.resetAllMocks(); });

describe('email preferences native/backend contract', () => {
  it('reads the signed-in account with no caller-provided user ID in the URL', async () => {
    jest.mocked(apiFetch).mockResolvedValue(response({ newsletter: true, festivals: false, lastChangedAt: null, policy }));
    expect((await fetchEmailPreferences('account-A')).newsletter).toBe(true);
    expect(apiFetch).toHaveBeenCalledWith(expect.stringMatching(/^\/api\/native\/email-preferences(?:\?|$)/), { expectedUserId: 'account-A' });
    expect(jest.mocked(apiFetch).mock.calls[0][0]).not.toContain('account-A');
  });
  it('uses the policy-only path before a profile exists and defaults unknown wording to strict', async () => {
    jest.mocked(apiFetch).mockResolvedValue(response({ policy: { ...policy, wordingVersion: 'future-version' } }));
    expect((await fetchEmailConsentPolicy('account-A')).wordingVersion).toBe('eu-uk-v1');
    expect(jest.mocked(apiFetch).mock.calls[0][0]).toContain('policyOnly=1');
  });
  it('writes the wording and source through the API, without trusting a request-body user ID', async () => {
    jest.mocked(apiFetch).mockResolvedValue(response({ ok: true, newsletter: false, festivals: true, lastChangedAt: null }));
    await setEmailPreference('account-A', { category: 'festivals', granted: true, source: 'settings', wordingVersion: 'global-v1' });
    const init = jest.mocked(apiFetch).mock.calls[0][1];
    expect(init?.expectedUserId).toBe('account-A');
    expect(init?.method).toBe('POST');
    const body = JSON.parse(String(init?.body));
    expect(body).toMatchObject({ category: 'festivals', granted: true, source: 'settings', wordingVersion: 'global-v1' });
    expect(body.userId).toBeUndefined();
  });
  it('rejects dependency errors and malformed preferences rather than inventing off switches', async () => {
    jest.mocked(apiFetch).mockResolvedValueOnce(response({ error: 'Unavailable', code: 'EMAIL_PREFERENCES_UNAVAILABLE' }, 503));
    await expect(fetchEmailPreferences('account-A')).rejects.toMatchObject({ status: 503 });
    jest.mocked(apiFetch).mockResolvedValueOnce(response({ newsletter: 'true', festivals: false, lastChangedAt: null, policy }));
    await expect(fetchEmailPreferences('account-A')).rejects.toMatchObject({ status: 502 });
  });
});
