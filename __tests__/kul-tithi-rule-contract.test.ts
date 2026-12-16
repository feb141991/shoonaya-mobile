import assert from 'node:assert/strict';
import test from 'node:test';

import { isKulSnapshot } from '../lib/kulSnapshotContract';

// The backend dates a death anniversary by the afternoon (aparahna) rule and labels it `afternoon`; other tithi dates stay
// `sunrise`. A build that rejects a value here rejects the whole Kutumb snapshot, so both must pass, and nothing else.
function snapshotWith(tithiResolution: unknown) {
  return {
    userId: 'u1',
    today: '2026-12-16',
    role: 'guardian',
    kul: {
      id: 'k1',
      name: 'Sharma Kutumb',
      avatarEmoji: '🏡',
      createdAt: '2026-01-01T00:00:00Z',
      inviteCode: null,
      lineage: {
        gotra: null, pravara: null, kuldeviName: null, kuldevtaName: null,
        kuldeviPlaceId: null, kuldevtaPlaceId: null, ancestralOrigin: null, kulacharaNotes: null,
      },
      calendarReference: { label: 'Ujjain reference', timezone: 'Asia/Kolkata', monthSystem: 'amanta', latitude: 23.1765, longitude: 75.7885 },
    },
    members: [{ id: 'm1', userId: 'u1', role: 'guardian', joinedAt: '2026-01-01T00:00:00Z', profile: null }],
    tasks: [],
    messages: [],
    familyMembers: [],
    events: [{
      id: 'e1', title: 'Remembrance', event_type: 'death_anniversary', event_date: '2027-10-12',
      resolved_civil_date: '2027-10-12', date_system: 'tithi', masa: 7, paksha: 'krishna', tithi: 6,
      month_system: 'purnimanta', masa_is_adhika: false, tithi_resolution: tithiResolution,
      tithi_label: 'Ashwin Krishna Shashthi', calculation_location: 'Ujjain reference',
      recurring: true, description: null, member_id: 'f1',
    }],
    tirthaWishes: [],
  };
}

test('a family date found by the afternoon rule or at sunrise is accepted', () => {
  assert.equal(isKulSnapshot(snapshotWith('afternoon')), true);
  assert.equal(isKulSnapshot(snapshotWith('sunrise')), true);
});

test('any other rule value, or none, is still refused', () => {
  for (const value of ['noon', 'midday', 'Afternoon', '', null, undefined, 1]) {
    assert.equal(isKulSnapshot(snapshotWith(value)), false, `accepted ${JSON.stringify(value)}`);
  }
});
