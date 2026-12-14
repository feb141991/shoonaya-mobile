import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { disclosureLines, factorLines, profileLabel, profileName } from '../lib/calendarWords';

// Reason shapes are the ones production stored on 2026-12-14; the engine's `text` is its own log line. Dates are fixtures.
const presence = (details: Record<string, unknown>, verdict = 'MATCHED') => ({
  code: 'tithi_presence_check',
  text: `Tithi Trayodashi (13) presence mode 'prevails' during 'pradosha' [2031-02-19 18:24 to 2031-02-19 19:36]: ${verdict}. (Start: Trayodashi, End: Trayodashi).`,
  details: { targetTithi: 13, targetPaksha: 'krishna', period: 'pradosha', mode: 'prevails', ...details },
});
const said = (...reasons: unknown[]) => factorLines(reasons).map((line) => line.description);

describe('calculation factors', () => {
  it('says what the engine matched, naming the tithi, the paksha, the window and how it was judged', () => {
    assert.deepEqual(factorLines([presence({})]), [{
      label: 'Lunar day (tithi)',
      description: 'Trayodashi (Krishna Paksha) lasts through Pradosha, the evening window after sunset.',
    }]);
    assert.deepEqual(said(presence({ targetTithi: 11, targetPaksha: 'shukla', period: 'sunrise', mode: 'at' })), ['Ekadashi (Shukla Paksha) is present at sunrise.']);
    assert.deepEqual(said(presence({ targetTithi: 8, period: 'nishita', mode: 'touches' })), ['Ashtami (Krishna Paksha) is present for part of Nishita, the midnight window.']);
    assert.deepEqual(said(presence({ targetPaksha: undefined, period: 'madhyahna', mode: 'majority' })), ['Trayodashi covers most of Madhyahna, around midday.']);
    assert.deepEqual(said(presence({ period: 'arunodaya', mode: 'at' })), ['Trayodashi (Krishna Paksha) is present at the start of Arunodaya, the dawn before sunrise.']);
  });

  it('calls the fifteenth tithi Purnima or Amavasya by its paksha, and says nothing when it cannot tell', () => {
    const at = (targetTithi: number, targetPaksha?: string) => said(presence({ targetTithi, targetPaksha, period: 'sunrise' }));
    assert.deepEqual(at(15, 'shukla'), ['Purnima is present at sunrise.']);
    assert.deepEqual(at(15, 'krishna'), ['Amavasya is present at sunrise.']);
    assert.deepEqual(at(30), ['Amavasya is present at sunrise.']);
    assert.deepEqual(at(15), []);
    assert.deepEqual(at(31, 'shukla'), []);
  });

  it('explains a moonrise that falls after midnight', () => {
    assert.deepEqual(factorLines([{ ...presence({ targetTithi: 4, period: 'moonrise', mode: 'at', isExtendedMoonrise: true }), code: 'extended_moonrise_check' }]), [{
      label: 'Moonrise',
      description: 'There is no moonrise on this date itself, so the next one before sunrise is used. Chaturthi (Krishna Paksha) is present then.',
    }]);
  });

  it('never claims a condition the engine did not match', () => {
    assert.deepEqual(said(presence({}, 'DID NOT MATCH')), []);
    assert.deepEqual(said({ code: 'paksha_check', text: 'x', details: { actualPaksha: 'shukla', targetPaksha: 'krishna' } }), []);
    assert.deepEqual(said({ code: 'lunar_month_check', text: 'x', details: { actualMasa: 'Magha', targetMasa: 'Phalguna', system: 'amanta' } }), []);
    assert.deepEqual(said({ code: 'tithi_check', text: 'x', details: { actualTithi: 7, targetTithi: 8, targetPaksha: 'shukla' } }), []);
  });

  it('words the paksha, month, skipped, doubled and nakshatra checks', () => {
    assert.deepEqual(said({ code: 'paksha_check', text: 'x', details: { actualPaksha: 'krishna', targetPaksha: 'krishna' } }), ['It is Krishna Paksha, the waning fortnight, at sunrise.']);
    assert.deepEqual(said({ code: 'lunar_month_check', text: 'x', details: { actualMasa: 'Shravana', targetMasa: 'shravana', system: 'amanta' } }), ['The lunar month at sunrise is Shravana (Amanta calendar).']);
    assert.deepEqual(said({ code: 'tithi_check', text: 'x', details: { actualTithi: 23, targetTithi: 8, targetPaksha: 'krishna' } }), ['Ashtami (Krishna Paksha) is present at sunrise.']);
    assert.deepEqual(said({ code: 'kshaya_tithi_detected', text: 'x', details: { targetTithi: 11 } }), ['Ekadashi does not touch a sunrise this time, so the date follows the rule for a skipped tithi.']);
    assert.deepEqual(said({ code: 'kshaya_tithi_skipped_at_sunrise', text: 'Council-approved Tier-1 fixture decision.', details: { caseId: 'c' } }), ['The tithi does not touch a sunrise this time, so the date follows the rule for a skipped tithi.']);
    assert.deepEqual(said({ code: 'vrddhi_tithi_second_day_preferred', text: 'Council-approved Tier-1 fixture decision.' }), ['The tithi is present at two sunrises, and the second day is kept.']);
    assert.deepEqual(said({ code: 'vrddhi_tithi_detected', text: '[S] Scholar review pending', details: { targetTithi: 11, targetPaksha: 'shukla' } }), ['Ekadashi (Shukla Paksha) is present at two sunrises, so the choice of day depends on the tradition’s rule.']);
    assert.deepEqual(said({ code: 'nakshatra_check', text: 'x', details: { actualNakshatra: 'Rohini', targetNakshatra: 'rohini' } }), ['The Moon is in Rohini nakshatra at sunrise.']);
  });

  it('never shows an internal review note: a date under review gets one plain sentence', () => {
    assert.deepEqual(factorLines([{ code: 'disputed_ratification', text: 'DISPUTED, and our own astronomy supports NEITHER prior answer.' }]), [{
      label: 'Under review',
      description: 'Sources give different dates for this observance, so it is still under review.',
    }]);
  });

  it('shows nothing for internal tags, unknown codes and missing details, and says each thing once', () => {
    assert.deepEqual(said('series:pitru-paksha', 'sequence:4', null, { code: 'paryushana_2026_series_child' }), []);
    assert.deepEqual(said({ code: 'raksha_bandhan_check', text: "Raksha Bandhan resolves to 2029-08-23 via 'after_bhadra'" }), []);
    assert.deepEqual(said({ code: 'tithi_presence_check', text: 'presence: MATCHED.' }), []);
    assert.equal(said(presence({}), presence({})).length, 1);
    assert.deepEqual(factorLines(undefined), []);
  });
});

describe('disclosures', () => {
  it('words the codes the web app had words for, once each', () => {
    assert.deepEqual(disclosureLines(['incomplete_profile_materialisation', 'unspecified_tradition_default', 'unspecified_tradition_default']), [
      'Showing Ujjain reference calendar while complete regional materialization is underway.',
      'Calculated using standard Smarta guidelines as no specific tradition profile was selected.',
    ]);
    assert.equal(disclosureLines(['latitude_proxy', 'compressed_night', 'vrddhi_tithi', 'extended_moonrise']).length, 4);
  });

  it('shows nothing for internal audit tags or codes with no words', () => {
    assert.deepEqual(disclosureLines(['kshaya_tithi', 'fixture_scoped_approval', 'legacy_seed_corrected_20260924120000', 'raksha_bandhan_after_bhadra', 'toString', 7]), []);
    assert.deepEqual(disclosureLines(null), []);
  });
});

describe('calendar and tradition names', () => {
  it('turns slugs into names and leaves words alone', () => {
    assert.equal(profileName('gaudiya_iskcon'), 'Gaudiya Iskcon');
    assert.equal(profileName('legacy-ujjain'), 'Legacy Ujjain');
    assert.equal(profileName('Family custom'), 'Family custom');
    assert.equal(profileName(''), '');
  });

  it('writes a calendar and tradition the way the web app did', () => {
    assert.equal(profileLabel('legacy-ujjain', 'standard'), 'Legacy Ujjain · Standard');
    assert.equal(profileLabel('north_indian_purnimanta', 'smarta'), 'North Indian (Purnimanta) · Smarta');
    assert.equal(profileLabel('legacy-ujjain', 'Family custom'), 'Legacy Ujjain · Family custom');
    assert.equal(profileLabel(undefined, 'smarta'), 'Smarta');
    assert.equal(profileLabel(undefined, undefined), '');
  });
});
