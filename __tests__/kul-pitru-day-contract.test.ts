import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { isKulSnapshot } from '../lib/kulSnapshotContract';

// The family snapshot may carry a Pitru Paksha day on a lunar death anniversary. An older server sends none, a newer one may
// send a reason this app does not know, and a malformed one is refused like any other malformed field.

const event = {
  id: 'e1', title: 'Dadaji', event_type: 'death_anniversary', event_date: '2027-04-12', resolved_civil_date: '2027-04-12',
  date_system: 'tithi', masa: 1, paksha: 'shukla', tithi: 6, month_system: 'amanta', masa_is_adhika: false,
  tithi_resolution: 'afternoon', tithi_label: 'Chaitra Shukla Shashthi', calculation_location: 'Ujjain reference',
  recurring: true, description: null, member_id: null,
};

const day = {
  date: '2027-09-21', day: 6, label: 'Shashthi of Pitru Paksha', reason: 'same_tithi', book_day: 6,
  book_label: 'Shashthi of Pitru Paksha', chosen_day: null, provisional: false,
};

const snapshot = (row: Record<string, unknown>) => ({
  userId: 'u1', today: '2027-09-01', role: 'guardian',
  kul: {
    id: 'k1', name: 'Sharma Kutumb', avatarEmoji: '🏡', createdAt: '2026-01-01T00:00:00Z', inviteCode: null,
    lineage: { gotra: null, pravara: null, kuldeviName: null, kuldevtaName: null, kuldeviPlaceId: null, kuldevtaPlaceId: null, ancestralOrigin: null, kulacharaNotes: null },
    calendarReference: { label: 'Ujjain reference', timezone: 'Asia/Kolkata', monthSystem: 'amanta', latitude: 23.1765, longitude: 75.7885 },
  },
  members: [{ id: 'm1', userId: 'u1', role: 'guardian', joinedAt: '2026-01-01T00:00:00Z', profile: null }],
  tasks: [], messages: [], familyMembers: [], tirthaWishes: [], events: [row],
});

describe('the Pitru Paksha day in a family snapshot', () => {
  it('is accepted when absent, when present and when its reason is new', () => {
    assert.equal(isKulSnapshot(snapshot(event)), true);
    assert.equal(isKulSnapshot(snapshot({ ...event, pitru_paksha: day })), true);
    assert.equal(isKulSnapshot(snapshot({ ...event, pitru_paksha: { ...day, reason: 'something_new', chosen_day: 0 } })), true);
  });

  it('is refused when malformed', () => {
    for (const bad of [
      null, 'soon', { ...day, date: '2027-13-40' }, { ...day, day: 16 }, { ...day, day: '6' }, { ...day, label: null },
      { ...day, reason: 3 }, { ...day, book_day: -1 }, { ...day, chosen_day: 2.5 }, { ...day, chosen_day: undefined },
      { ...day, provisional: 'no' },
    ]) {
      assert.equal(isKulSnapshot(snapshot({ ...event, pitru_paksha: bad })), false, JSON.stringify(bad));
    }
  });
});
