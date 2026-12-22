import test from 'node:test';
import assert from 'node:assert/strict';

import { withDateReading } from '../lib/calendarWords';
import { lookupVratData, resolveVratSlug } from '../lib/vrat-data';
import { FESTIVAL_CONTENT_BY_SLUG } from '../lib/festival-content.generated';
import { resolveFestivalList, resolveFestivalText } from '../lib/festival-content-helpers';

// AGENTS.md section 49: typed text never fills a page that has a card. Until 2026-12-22 the Vrat pages showed typed
// entries for 38 of them, so a shraddha day and both Chaturthi fasts appeared as "Sankashti Chaturthi".
test('every card is what its own Vrat page shows', () => {
  const wrong: string[] = [];
  for (const [key, card] of Object.entries(FESTIVAL_CONTENT_BY_SLUG)) {
    const page = lookupVratData(key);
    const same =
      page?.name === (resolveFestivalText(card.name, 'en') || card.name.value.en) &&
      page?.significance === resolveFestivalText(card.significance, 'en') &&
      JSON.stringify(page?.dos ?? []) === JSON.stringify(resolveFestivalList(card.dos, 'en'));
    if (!same) wrong.push(key);
  }
  assert.deepEqual(wrong, []);
});

test('two different Chaturthi days and the Chaturthi shraddha keep three names and three list entries', () => {
  const slugs = ['sankashti-chaturthi', 'vinayaka-chaturthi', 'chaturthi-shraddha'];
  assert.equal(new Set(slugs.map((slug) => lookupVratData(slug)?.name)).size, 3);
  assert.equal(new Set(slugs.map((slug) => resolveVratSlug(slug))).size, 3);
});

test('a typed entry for the same observance still lends its fasting notes, story link and history id', () => {
  const karva = lookupVratData('karva-chauth');
  assert.equal(karva?.fastingType, 'nirjala');
  assert.equal(karva?.breakFastTime, 'After moonrise and arghya');
  const pradosh = lookupVratData('pradosh-vrat');
  assert.equal(pradosh?.id, 'pradosh');
  assert.equal(pradosh?.kathaId, 'katha-pradosh-vrat');
  assert.equal(lookupVratData('ekadashi')?.kathaId, 'katha-ekadashi-margashirsha-shukla');
  assert.equal(lookupVratData('vinayaka-chaturthi')?.kathaId, undefined);
});

test('a name with spaces finds the card too, and Mokshada no longer borrows Vaikunta’s page', () => {
  assert.equal(lookupVratData('Karwa Chauth')?.significance, lookupVratData('karva-chauth')?.significance);
  assert.equal(lookupVratData('mokshada-ekadashi')?.id, 'mokshada-ekadashi');
});

test('the two days of a split Ekadashi keep their reading on the Vrat list', () => {
  const name = lookupVratData('nirjala-ekadashi')!.name;
  assert.equal(withDateReading(name, 'Nirjala Ekadashi (Vaishnava)'), `${name} (Vaishnava)`);
  assert.equal(withDateReading(name, 'Nirjala Ekadashi (Smarta)'), `${name} (Smarta)`);
  assert.equal(withDateReading('निर्जला एकादशी', 'Nirjala Ekadashi (Vaishnava)', true), 'निर्जला एकादशी (वैष्णव)');
  assert.equal(withDateReading(name, 'Nirjala Ekadashi'), name);
});
