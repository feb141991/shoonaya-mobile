import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import './helpers/memoryLocalStorage';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { setAppIdentity } from '../lib/appIdentity';
import { resolveNativeRoute } from '../lib/routes';
import { civilDateIn, parseWidgetDays, startOfCivilDay, widgetTimeline, widgetViewOn, type WidgetDaysRecord } from '../lib/widgets/sacredDays';
import { readOnlyWidgetDays, readWidgetDays, writeWidgetDays } from '../lib/widgets/store';
import { clearWidgetsOnIdentityChange, syncWidgets } from '../lib/widgets/sync';

const item = (civilDate: string, display_name: string, extra = {}) => ({ civilDate, display_name, slug: display_name.toLowerCase(), route_slug: null, route_kind: 'vrat', status: 'resolved', ...extra });
const body = {
  from: '2027-01-01',
  displayObservances: [
    item('2027-01-05', 'Pradosh'),
    item('2027-01-03', 'Ekadashi', { display_name_local: 'एकादशी' }),
    item('2027-01-04', 'Unsettled', { status: 'under_review' }),
    item('2027-01-14', 'Sankranti', { route_kind: 'festival' }),
    item('2027-02-01', 'Purnima', { route_kind: null }),
  ],
};
const record: WidgetDaysRecord = {
  schemaVersion: 1, savedAt: '2027-01-01T06:00:00Z', timezone: 'Asia/Kolkata', language: 'en', contextKey: 'k',
  coversUntil: '2027-03-02', days: parseWidgetDays(body, 'en')!.days,
};
const flush = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('widget days', () => {
  it('keeps confirmed days only, in date order, with a link each', () => {
    assert.deepEqual(record.days.map((day) => [day.date, day.name, day.path]), [
      ['2027-01-03', 'Ekadashi', '/vrat/ekadashi'],
      ['2027-01-05', 'Pradosh', '/vrat/pradosh'],
      ['2027-01-14', 'Sankranti', '/festival/sankranti'],
      ['2027-02-01', 'Purnima', '/panchang?date=2027-02-01'],
    ]);
    assert.equal(parseWidgetDays(body, 'hi')!.days[0].name, 'एकादशी');
  });

  it('opens a real page for every kind of day, the one for that day', () => {
    assert.deepEqual(record.days.map((day) => resolveNativeRoute(day.path)), [
      '/vrat/ekadashi', '/vrat/pradosh', '/festival/sankranti', '/panchang?date=2027-02-01',
    ]);
  });

  it('tells somebody with no saved days to sign in, because a guest has none', () => {
    assert.match(widgetViewOn(null, '').note, /sign in/);
    assert.doesNotMatch(widgetViewOn(record, '2030-01-01').note, /sign in/);
  });

  it('tells an unusable answer apart from a calendar with no days', () => {
    assert.equal(parseWidgetDays({ error: 'x' }, 'en'), null);
    assert.equal(parseWidgetDays(null, 'en'), null);
    assert.deepEqual(parseWidgetDays({ from: '2027-01-01', displayObservances: [] }, 'en')!.days, []);
  });

  it('says today, tomorrow and in N days, and drops a day once it has passed', () => {
    assert.deepEqual(widgetViewOn(record, '2027-01-02').items.map((i) => i.when), ['Tomorrow', 'In 3 days', 'In 12 days']);
    assert.equal(widgetViewOn(record, '2027-01-03').items[0].when, 'Today');
    assert.equal(widgetViewOn(record, '2027-01-04').items[0].name, 'Pradosh');
    assert.equal(widgetViewOn(record, '2027-01-06').heading, 'Next festival');
    assert.equal(widgetViewOn(record, '2027-01-06').listHeading, 'Coming up');
    assert.equal(widgetViewOn(record, '2027-01-03').url, 'shoonaya://vrat/ekadashi');
  });

  it('marks an old copy, and shows no day at all past the range it was fetched for', () => {
    assert.equal(widgetViewOn(record, '2027-01-15').note, '');
    assert.notEqual(widgetViewOn(record, '2027-01-16').note, '');
    assert.deepEqual(widgetViewOn(record, '2027-03-03').items, []);
    assert.deepEqual(widgetViewOn(null, '').items, []);
  });

  it('changes at midnight where the person lives, also across a clock change', () => {
    assert.equal(startOfCivilDay('2027-01-03', 'Asia/Kolkata').toISOString(), '2027-01-02T18:30:00.000Z');
    assert.equal(startOfCivilDay('2027-03-14', 'America/New_York').toISOString(), '2027-03-14T05:00:00.000Z');
    assert.equal(startOfCivilDay('2027-03-15', 'America/New_York').toISOString(), '2027-03-15T04:00:00.000Z');
    assert.equal(civilDateIn('Asia/Kolkata', new Date('2027-01-02T18:29:59Z')), '2027-01-02');
    const entries = widgetTimeline(record, new Date('2027-01-02T10:00:00Z'));
    assert.equal(entries.length, 61);
    assert.equal(entries[1].view.items[0].when, 'Today');
    assert.deepEqual(entries.at(-1)!.view.items, []);
    assert.ok(entries.every((entry, index) => index === 0 || entry.date > entries[index - 1].date));
  });
});

describe('widget storage and sign-out', () => {
  beforeEach(async () => {
    setAppIdentity({ kind: 'loading' });
    await AsyncStorage.clear();
    setAppIdentity({ kind: 'authenticated', userId: 'a' });
  });
  const sync = (over = {}) => {
    const drawn: (WidgetDaysRecord | null)[] = [];
    let calls = 0;
    const run = () => syncWidgets({
      contextKey: 'hindu', timezone: 'Asia/Kolkata', language: 'en', now: new Date('2027-01-01T06:00:00Z'),
      draw: (r) => { drawn.push(r); }, fetchDays: async () => { calls += 1; return { ok: true, json: async () => body }; }, ...over,
    });
    return { run, drawn, calls: () => calls };
  };

  it('fetches once a day and again when the settings change', async () => {
    const first = sync(); await first.run(); await first.run();
    assert.equal(first.calls(), 1);
    const nextDay = sync({ now: new Date('2027-01-02T06:00:00Z') }); await nextDay.run();
    assert.equal(nextDay.calls(), 1);
    const changed = sync({ contextKey: 'sikh', now: new Date('2027-01-02T06:00:00Z') }); await changed.run();
    assert.equal(changed.calls(), 1);
    assert.equal(changed.drawn.length, 1);
  });

  it('keeps the saved days when a refresh fails', async () => {
    await sync().run();
    await sync({ now: new Date('2027-01-03T06:00:00Z'), fetchDays: async () => ({ ok: false, json: async () => ({}) }) }).run();
    assert.equal((await readWidgetDays('a'))!.days.length, 4);
  });

  it('drops an answer that arrives after the person signed out', async () => {
    const late = sync({ fetchDays: async () => { setAppIdentity({ kind: 'unauthenticated' }); return { ok: true, json: async () => body }; } });
    await late.run();
    assert.deepEqual(late.drawn, []);
    assert.equal(await readWidgetDays('a'), null);
  });

  it('empties the widgets at sign-out and when somebody else signs in, not on a restart', async () => {
    const drawn: null[] = [];
    const stop = clearWidgetsOnIdentityChange((r) => { drawn.push(r); });
    await sync().run();
    setAppIdentity({ kind: 'loading' }); setAppIdentity({ kind: 'authenticated', userId: 'a' }); await flush();
    assert.ok(await readWidgetDays('a'));
    setAppIdentity({ kind: 'loading' }); setAppIdentity({ kind: 'authenticated', userId: 'b' }); await flush();
    assert.equal(await readWidgetDays('a'), null);
    await writeWidgetDays('b', record);
    setAppIdentity({ kind: 'unauthenticated' }); await flush();
    assert.equal(await readWidgetDays('b'), null);
    assert.equal(drawn.length, 2);
    stop();
  });

  it('removes days that were still being saved at the moment of signing out', async () => {
    const stop = clearWidgetsOnIdentityChange(() => {});
    void writeWidgetDays('a', record);
    setAppIdentity({ kind: 'unauthenticated' }); await flush();
    assert.equal(await readWidgetDays('a'), null);
    stop();
  });

  it('draws nothing in the background when two owners are stored', async () => {
    await writeWidgetDays('a', record);
    assert.ok(await readOnlyWidgetDays());
    await writeWidgetDays('b', record);
    assert.equal(await readOnlyWidgetDays(), null);
  });
});
