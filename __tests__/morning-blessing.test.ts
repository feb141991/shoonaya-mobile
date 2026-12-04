import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMorningBlessingMessage, profileCivilTime, resolveMorningBlessing, type MorningBlessingInput } from '../lib/morningBlessing';

const now = new Date('2026-12-04T02:30:00Z'); // 08:00 in Kolkata
const input: MorningBlessingInput = {
  ownerUserId: 'a', activeUserId: 'a', calendarStatus: 'ready', calendarDate: '2026-12-04',
  timezone: 'Asia/Kolkata', latitude: 22.57, longitude: 88.36, calendarProfile: 'legacy-ujjain',
  tradition: 'hindu', language: 'en', tithiName: 'Krishna Dashami', cityName: 'Kolkata',
  sacredText: { original: 'A sourced passage', meaning: 'A translation', source: 'Canonical passage source' },
};

describe('profile-qualified morning reflection', () => {
  it('uses profile timezone rather than the device clock', () => {
    assert.equal(profileCivilTime('Asia/Kolkata', now)?.minutes, 480);
    assert.equal(profileCivilTime('America/New_York', now)?.date, '2026-12-03');
    assert.ok(resolveMorningBlessing(input, now));
    assert.equal(resolveMorningBlessing({ ...input, timezone: 'America/New_York' }, now), null);
    assert.equal(profileCivilTime('invalid-zone', now), null);
  });
  it('keeps the local morning window bounded at 06:30 and 11:00', () => {
    assert.equal(resolveMorningBlessing(input, new Date('2026-12-04T00:59:00Z')), null);
    assert.ok(resolveMorningBlessing(input, new Date('2026-12-04T01:00:00Z')));
    assert.ok(resolveMorningBlessing(input, new Date('2026-12-04T05:29:00Z')));
    assert.equal(resolveMorningBlessing(input, new Date('2026-12-04T05:30:00Z')), null);
  });
  it('withholds stale, unresolved, guest and unowned contexts', () => {
    for (const status of [undefined, 'pending', 'unavailable', 'empty', 'stale', 'degraded']) {
      assert.equal(resolveMorningBlessing({ ...input, calendarStatus: status }, now), null);
    }
    assert.equal(resolveMorningBlessing({ ...input, calendarDate: '2026-12-03' }, now), null);
    assert.equal(resolveMorningBlessing({ ...input, activeUserId: 'b' }, now), null);
    assert.equal(resolveMorningBlessing({ ...input, ownerUserId: null }, now), null);
    assert.equal(resolveMorningBlessing({ ...input, latitude: NaN }, now), null);
    assert.equal(resolveMorningBlessing({ ...input, calendarProfile: undefined }, now), null);
  });
  it('requires sourced text and preserves its source in the share message', () => {
    assert.equal(resolveMorningBlessing({ ...input, sacredText: { ...input.sacredText, source: '' } }, now), null);
    const content = resolveMorningBlessing(input, now)!;
    const message = buildMorningBlessingMessage(content);
    assert.ok(message.includes(content.caption));
    assert.ok(message.includes(content.source));
    assert.ok(message.includes('2026-12-04'));
  });
  it('keeps profile, location, school and tradition dismissal contexts distinct', () => {
    const original = resolveMorningBlessing(input, now)!;
    for (const change of [{ latitude: 22.58 }, { sampradaya: 'smarta' }, { calendarProfile: 'different' }, { tradition: 'sikh' }]) {
      const content = resolveMorningBlessing({ ...input, ...change }, now)!;
      assert.notEqual(content.contextKey, original.contextKey);
    }
    const sikh = resolveMorningBlessing({ ...input, tradition: 'sikh' }, now)!;
    assert.ok(!buildMorningBlessingMessage(sikh).includes('Shubh'));
    assert.ok(!buildMorningBlessingMessage(sikh).includes('Pratah'));
  });
});
