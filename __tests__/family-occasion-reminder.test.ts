import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readFamilyOccasionSettings, turnOnFamilyOccasionReminder } from '../lib/familyOccasionReminder';

type Failure = { code: string; message: string };
type Client = Parameters<typeof readFamilyOccasionSettings>[0];

/** A stand-in for the profiles table: records what was asked and written. */
function client(result: { data?: unknown; error?: Failure | null }) {
  const calls: { table?: string; columns?: string; update?: unknown; id?: string } = {};
  const eq = (_column: string, id: string) => {
    calls.id = id;
    const answer = { data: result.data ?? null, error: result.error ?? null };
    return { single: async () => answer, then: (resolve: (value: typeof answer) => unknown) => resolve(answer) };
  };
  const stub = {
    from: (table: string) => {
      calls.table = table;
      return {
        select: (columns: string) => { calls.columns = columns; return { eq }; },
        update: (update: unknown) => { calls.update = update; return { eq }; },
      };
    },
  };
  return { client: stub as unknown as Client, calls };
}

describe('the family birthdays & anniversaries switch', () => {
  it('reads the saved choice and time for that account', async () => {
    const { client: stub, calls } = client({ data: { wants_family_occasion_reminders: true, family_occasion_time: '08:30' } });
    assert.deepEqual(await readFamilyOccasionSettings(stub, 'user-1'), { ready: true, wants: true, time: '08:30' });
    assert.equal(calls.table, 'profiles');
    assert.equal(calls.columns, 'wants_family_occasion_reminders, family_occasion_time');
    assert.equal(calls.id, 'user-1');
  });

  it('reads anything but a real true as off', async () => {
    for (const wants of [false, null, undefined, 'true']) {
      const { client: stub } = client({ data: { wants_family_occasion_reminders: wants } });
      assert.deepEqual(await readFamilyOccasionSettings(stub, 'user-1'), { ready: true, wants: false, time: null });
    }
  });

  it('is unavailable while the column does not exist, and never reads a failure as off', async () => {
    const missing = client({ error: { code: '42703', message: 'column does not exist' } });
    assert.deepEqual(await readFamilyOccasionSettings(missing.client, 'user-1'), { ready: false });

    const failure = { code: '57014', message: 'statement timeout' };
    await assert.rejects(readFamilyOccasionSettings(client({ error: failure }).client, 'user-1'), (thrown) => thrown === failure);
  });

  it('turns the reminder on for that account only, and says when it could not', async () => {
    const saved = client({});
    assert.equal(await turnOnFamilyOccasionReminder(saved.client, 'user-1'), true);
    assert.deepEqual(saved.calls.update, { wants_family_occasion_reminders: true });
    assert.equal(saved.calls.id, 'user-1');

    const failed = client({ error: { code: 'PGRST204', message: 'column not found' } });
    assert.equal(await turnOnFamilyOccasionReminder(failed.client, 'user-1'), false);
    const thrown = { from: () => { throw new TypeError('offline'); } } as unknown as Client;
    assert.equal(await turnOnFamilyOccasionReminder(thrown, 'user-1'), false);
  });
});
