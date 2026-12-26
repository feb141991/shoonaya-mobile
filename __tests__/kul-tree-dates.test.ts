import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { KulEvent, KulFamilyMember } from '../lib/kul';
import { planTreeDateWrites, savedTreeDates } from '../lib/kulTreeDates';

const person = (id: string, name: string, spouse_id: string | null = null): KulFamilyMember => ({
  id, name, spouse_id, role: null, generation: 1, parent_id: null, is_alive: true, linked_user_id: null,
});

const entry = (id: string, event_type: 'birthday' | 'anniversary', member_id: string, event_date: string, extra: Partial<KulEvent> = {}): KulEvent => ({
  id, event_type, member_id, event_date,
  title: event_type === 'birthday' ? "Meera's Birthday" : "Meera's Anniversary",
  description: event_type === 'birthday' ? "Meera's Date of Birth" : "Meera's Wedding Anniversary",
  recurring: true, date_system: 'gregorian', resolved_civil_date: null, masa: null, paksha: null, tithi: null,
  month_system: null, masa_is_adhika: false, tithi_resolution: 'sunrise', tithi_label: null, calculation_location: null,
  ...extra,
});

const meera = person('meera', 'Meera', 'arun');
const arun = person('arun', 'Arun', 'meera');
const birthday = entry('b1', 'birthday', 'meera', '1956-03-04');
const anniversary = entry('a1', 'anniversary', 'meera', '1980-05-06');

const plan = (overrides: Partial<Parameters<typeof planTreeDateWrites>[0]>) =>
  planTreeDateWrites({
    events: [birthday, anniversary], members: [meera, arun], before: meera, memberId: 'meera', name: 'Meera',
    spouseId: 'arun', dateOfBirth: '1956-03-04', anniversaryDate: '1980-05-06', ...overrides,
  });

describe('family tree dates', () => {
  it('writes nothing when the saved dates are unchanged', () => {
    assert.deepEqual(plan({}), []);
  });

  it('changes the saved entry when a date is corrected, and adds no second one', () => {
    const writes = plan({ dateOfBirth: '1956-03-05' });
    assert.equal(writes.length, 1);
    assert.equal(writes[0].eventId, 'b1');
    assert.deepEqual(writes[0].input, {
      title: "Meera's Birthday", eventType: 'birthday', description: "Meera's Date of Birth", memberId: 'meera',
      dateSystem: 'gregorian', eventDate: '1956-03-05', recurring: true,
    });
  });

  it('adds an entry only for a date that has none', () => {
    const writes = plan({ events: [], before: null });
    assert.deepEqual(writes.map((write) => [write.kind, write.eventId]), [['birthday', undefined], ['anniversary', undefined]]);
  });

  it('never reads or changes a date kept by lunar tithi', () => {
    const lunar = entry('t1', 'birthday', 'meera', '2027-04-15', { date_system: 'tithi' });
    assert.equal(savedTreeDates([lunar], meera, [meera]).birthday, null);
    assert.deepEqual(plan({ events: [lunar], anniversaryDate: null }).map((write) => write.eventId), [undefined]);
  });

  it('treats a couple’s anniversary as one entry, whichever of the two holds the link', () => {
    const arunOnly = entry('a2', 'anniversary', 'arun', '1980-05-06', { title: "Arun's Anniversary" });
    for (const [viewed, members] of [[meera, [meera, arun]], [person('meera', 'Meera'), [arun]]] as const) {
      assert.equal(savedTreeDates([arunOnly], viewed, [...members]).anniversary?.id, 'a2');
    }
    const writes = plan({ events: [arunOnly], dateOfBirth: null, anniversaryDate: '1980-05-07' });
    assert.equal(writes.length, 1);
    assert.equal(writes[0].eventId, 'a2');
    assert.equal(writes[0].input.memberId, 'arun');
    assert.equal(writes[0].input.title, "Arun's Anniversary");
  });

  it('does not add the anniversary a second time when the partner already has that day', () => {
    const arunOnly = entry('a2', 'anniversary', 'arun', '1980-05-06');
    const added = { events: [arunOnly], before: null, memberId: 'new', dateOfBirth: null };
    assert.deepEqual(plan(added), []);
    // A different day is a new entry: the partner's was never on screen, so it is not overwritten.
    assert.deepEqual(plan({ ...added, anniversaryDate: '2001-01-02' }).map((write) => write.eventId), [undefined]);
  });

  it("leaves a former partner's entry alone when the partner changes", () => {
    const former = entry('a2', 'anniversary', 'arun', '1980-05-06');
    assert.deepEqual(plan({ events: [former], spouseId: 'vik', dateOfBirth: null }), []);
    const writes = plan({ events: [former], spouseId: 'vik', dateOfBirth: null, anniversaryDate: '2001-01-02' });
    assert.deepEqual(writes.map((write) => [write.eventId, write.input.memberId]), [[undefined, 'meera']]);
  });

  it('renames the entry with the person, unless someone wrote their own title', () => {
    const renamed = plan({ name: 'Meera Devi', anniversaryDate: null });
    assert.deepEqual(renamed.map((write) => [write.eventId, write.input.title, write.input.description]),
      [['b1', "Meera Devi's Birthday", "Meera Devi's Date of Birth"]]);
    const own = entry('b1', 'birthday', 'meera', '1956-03-04', { title: 'Dadi ka janamdin', recurring: false });
    assert.deepEqual(plan({ events: [own], name: 'Meera Devi', anniversaryDate: null }), []);
    const moved = plan({ events: [own], anniversaryDate: null, dateOfBirth: '1956-03-05' });
    assert.equal(moved[0].input.title, 'Dadi ka janamdin');
  });

  it('writes nothing for a missing or impossible date', () => {
    for (const bad of [null, undefined, '', '  ', '1956-02-30', '04-03-1956', '18081991']) {
      assert.deepEqual(plan({ events: [], before: null, dateOfBirth: bad, anniversaryDate: bad }), [], String(bad));
    }
  });
});
