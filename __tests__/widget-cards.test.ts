import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculatePanchang } from '@sangam/panchang-engine';
import {
  cardFor, dharmVeerCard, japaCard, panchangCard, panchangTimeline, progressBar, SUN_STEP_MINUTES, sunCard, sunTimeline, timelineFor,
  type SkyPlace, type WidgetExtrasRecord,
} from '../lib/widgets/cards';
import { localNoonInstant } from '../lib/solarDay';
import { pluginOptions } from './helpers/appConfig';

const UJJAIN: SkyPlace = { lat: 23.1765, lon: 75.7885, timezone: 'Asia/Kolkata', city: null, source: 'reference' };
const DELHI: SkyPlace = { lat: 28.61, lon: 77.21, timezone: 'Asia/Kolkata', city: 'Delhi', source: 'saved' };
const OSLO: SkyPlace = { lat: 69.65, lon: 18.96, timezone: 'Europe/Oslo', city: 'Tromsø', source: 'saved' };

function record(overrides: Partial<WidgetExtrasRecord> = {}): WidgetExtrasRecord {
  return {
    schemaVersion: 1, savedAt: '2026-12-28T04:00:00.000Z', timezone: 'Asia/Kolkata', language: 'en',
    dharmVeer: { date: '2026-12-28', name: 'Guru Tegh Bahadur', tagline: 'The shield of Hind' },
    japa: { date: '2026-12-28', done: true, streak: 12 }, sky: { ...DELHI, savedAt: '2026-12-28T04:00:00.000Z' }, ...overrides,
  };
}
// 09:30 in India on 28 December 2026: after sunrise (about 07:06), before sunset (about 17:49).
const MORNING = new Date('2026-12-28T04:00:00Z');

describe('Dharm Veer widget', () => {
  it('names the hero Home was given for today', () => {
    const card = dharmVeerCard(record(), '2026-12-28');
    assert.equal(card.title, 'Guru Tegh Bahadur');
    assert.equal(card.subtitle, 'The shield of Hind');
  });
  it('names nobody on any other day, because the server picks one hero per day', () => {
    for (const today of ['2026-12-27', '2026-12-29', '']) {
      const card = dharmVeerCard(record(), today);
      assert.equal(card.title, 'Open Shoonaya', today);
      assert.doesNotMatch(JSON.stringify(card), /Tegh/);
    }
  });
  it('asks to open the app with no record or no hero', () => {
    assert.equal(dharmVeerCard(null, '2026-12-28').title, 'Open Shoonaya');
    assert.equal(dharmVeerCard(record({ dharmVeer: null }), '2026-12-28').title, 'Open Shoonaya');
    assert.equal(dharmVeerCard(record({ dharmVeer: { date: '2026-12-28', name: '', tagline: 'x' } }), '2026-12-28').title, 'Open Shoonaya');
  });
  it('turns to a day with no hero named at the next midnight', () => {
    const entries = timelineFor('DharmVeerWidget', record(), MORNING);
    assert.equal(entries[0].card.title, 'Guru Tegh Bahadur');
    assert.equal(entries[1].card.title, 'Open Shoonaya');
    assert.equal(entries[1].date.toISOString(), '2026-12-28T18:30:00.000Z');
  });
});

describe('Japa widget', () => {
  it('says whether today’s mala is done and the streak, and shows no count of rounds', () => {
    const done = japaCard(record(), '2026-12-28');
    assert.equal(done.title, 'Mala done today');
    assert.equal(done.subtitle, '12-day streak');
    assert.equal(done.bar, '▰▰▰▰▰▰▰▰▰▰');
    const notYet = japaCard(record({ japa: { date: '2026-12-28', done: false, streak: 0 } }), '2026-12-28');
    assert.equal(notYet.title, 'Begin today’s mala');
    assert.equal(notYet.subtitle, '');
    assert.equal(notYet.bar, '▱▱▱▱▱▱▱▱▱▱');
    assert.doesNotMatch(JSON.stringify(done), /round/i);
  });
  it('does not call a saved day today’s', () => {
    assert.equal(japaCard(record(), '2026-12-29').title, 'Open Shoonaya');
    assert.equal(japaCard(null, '2026-12-28').title, 'Open Shoonaya');
  });
  it('is a home screen widget only: it is not registered for any lock screen family', () => {
    const plugin = pluginOptions('expo-widgets');
    const japa = plugin.widgets.find((w: { name: string }) => w.name === 'JapaWidget');
    assert.deepEqual(japa.ios.supportedFamilies, ['systemSmall']);
  });
});

describe('Panchang widget', () => {
  it('shows what the Panchang call returns for the place’s day, with the place named', () => {
    const p = calculatePanchang(localNoonInstant('2026-12-28', DELHI.timezone), DELHI.lat, DELHI.lon, DELHI.timezone);
    const card = panchangCard(DELHI, MORNING);
    assert.equal(card.title, `${p.paksha} ${p.tithi}`);
    assert.equal(card.subtitle, `Nakshatra ${p.nakshatra}`);
    assert.equal(card.heading, 'Panchang · Delhi');
    assert.match(card.detail, /^Sunrise \d{1,2}:\d{2} [AP]M · Sunset \d{1,2}:\d{2} [AP]M · Rahu Kaal \d{1,2}:\d{2} [AP]M – \d{1,2}:\d{2} [AP]M$/);
  });
  it('labels the reference place as a reference, never as the person’s own', () => {
    assert.equal(panchangCard(UJJAIN, MORNING).heading, 'Panchang · Ujjain reference');
  });
  it('never prints the Sun’s month or the year name (section 51)', () => {
    assert.doesNotMatch(JSON.stringify(panchangCard(DELHI, MORNING)), /Margashirsha|Kartika|Saumya|samvat/i);
  });
  it('asks to open the app when no place is saved, and after its three days run out', () => {
    assert.equal(panchangCard(null, MORNING).title, 'Open Shoonaya');
    const entries = panchangTimeline(DELHI, MORNING);
    assert.equal(entries.length, 4);
    assert.equal(entries[3].card.title, 'Open Shoonaya');
  });
});

describe('sunrise countdown widget', () => {
  it('counts down to sunset in the daytime and fills the bar with how much of the daylight has passed', () => {
    const card = sunCard(UJJAIN, MORNING);
    assert.match(card.title, /^Sunset in \d+ h( \d+ min)?$/);
    assert.match(card.subtitle, /^Sunrise \d{1,2}:\d{2} AM · Sunset \d{1,2}:\d{2} PM$/);
    assert.equal(card.bar, progressBar((9.5 * 60 - 7 * 60 - 6) / (17 * 60 + 49 - 7 * 60 - 6)));
  });
  it('counts down to the next sunrise before dawn and after dusk', () => {
    const before = sunCard(UJJAIN, new Date('2026-12-27T22:30:00Z')); // 04:00 in India
    assert.match(before.title, /^Sunrise in 3 h( \d+ min)?$/);
    const after = sunCard(UJJAIN, new Date('2026-12-28T14:30:00Z')); // 20:00 in India
    assert.match(after.title, /^Sunrise in 1[0-1] h( \d+ min)?$/);
    assert.equal(after.bar, '▰▰▰▰▰▰▰▰▰▰');
  });
  it('draws no false sunrise where the Sun does not rise or set', () => {
    const card = sunCard(OSLO, new Date('2026-06-21T10:00:00Z'));
    assert.equal(card.title, 'No sunrise or sunset today');
    assert.equal(card.bar, null);
  });
  it('asks to open the app with no place', () => {
    assert.equal(sunCard(null, MORNING).title, 'Open Shoonaya');
  });
  it('is a timeline of half hours for 36 hours that ends by asking to open the app, never running on past its data', () => {
    const entries = sunTimeline(UJJAIN, MORNING);
    assert.equal(entries[0].date.getTime(), MORNING.getTime());
    assert.equal(entries.length, 1 + (36 * 60) / SUN_STEP_MINUTES + 1);
    for (let i = 2; i < entries.length - 1; i += 1) assert.equal(entries[i].date.getTime() - entries[i - 1].date.getTime(), SUN_STEP_MINUTES * 60_000);
    assert.equal(entries[entries.length - 1].card.title, 'Open Shoonaya');
    assert.ok(entries.slice(0, -1).every((e) => /^(Sunrise|Sunset) in /.test(e.card.title)));
  });
  it('gives the same card now as Android computes on its own 30-minute wake', () => {
    assert.deepEqual(cardFor('SunWidget', record({ sky: { ...UJJAIN, savedAt: 'x' } }), MORNING), sunCard(UJJAIN, MORNING));
  });
});
