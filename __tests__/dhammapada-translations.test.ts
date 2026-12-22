import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DHARM_VEERS } from '../lib/dharm-veer';
import { FESTIVAL_CONTENT_SNAPSHOT } from '../lib/festival-content.generated';
import { GUEST_SHLOKAS } from '../lib/guestShlokas';

/**
 * English Dhammapada wording that followed Acharya Buddharakkhita's translation ((c) 1985 Buddhist Publication
 * Society, free distribution only) was replaced on 2026-12-22 with F. Max Müller's public-domain one, Sacred Books
 * of the East vol. 10 (1881), Project Gutenberg ebook 2017. The strings below are Müller's, copied from that file.
 * Buddharakkhita's words are deliberately not reproduced here. A new verse is added from a translation whose
 * rights allow it, verbatim, never written or adjusted by hand (AGENTS.md section 3).
 */
const MULLER: Record<number, string> = {
  1: 'All that we are is the result of what we have thought: it is founded on our thoughts, it is made up of our thoughts. If a man speaks or acts with an evil thought, pain follows him, as the wheel follows the foot of the ox that draws the carriage.',
  127: 'Not in the sky, not in the midst of the sea, not if we enter into the clefts of the mountains, is there known a spot in the whole world where a man might be freed from an evil deed.',
  160: 'Self is the lord of self, who else could be the lord? With self well subdued, a man finds a lord such as few can find.',
  183: "Not to commit any sin, to do good, and to purify one's mind, that is the teaching of (all) the Awakened.",
};

const TRANSLATOR = 'F. Max Müller';
const quotesMuller = (text: string) => Object.values(MULLER).some((verse) => text.includes(verse));
const hero = (id: string) => DHARM_VEERS.find((entry) => entry.id === id);

describe('Dhammapada English', () => {
  it('the guest verse is Müller verse 1 and names the translator', () => {
    assert.equal(GUEST_SHLOKAS.buddhist.meaning, MULLER[1]);
    assert.equal(GUEST_SHLOKAS.buddhist.source, `Dhammapada (tr. ${TRANSLATOR})`);
  });

  it('the bundled Dharm Veer quotes of verses 160 and 127 are Müller and name them', () => {
    const buddha = hero('buddha')?.quote;
    assert.ok(buddha?.attribution.includes(MULLER[160]), 'buddha, verse 160');
    assert.ok(buddha?.attribution.includes(TRANSLATOR), 'buddha, translator');

    const moggallana = hero('moggallana')?.quote;
    assert.equal(moggallana?.text, MULLER[127]);
    assert.ok(moggallana?.attribution.includes(TRANSLATOR), 'moggallana, translator');
  });

  it('no other quote credited to the Dhammapada arrives without a translation checked here', () => {
    const quotes = [
      ...DHARM_VEERS.flatMap((entry) => (entry.quote ? [{ where: `dharm veer ${entry.id}`, ...entry.quote }] : [])),
      ...Object.entries(GUEST_SHLOKAS).map(([key, verse]) => ({
        where: `guest verse ${key}`,
        text: verse.meaning,
        attribution: verse.source,
      })),
    ].filter((quote) => /dhammapada/i.test(quote.attribution));

    assert.ok(quotes.length >= 3, 'the filter still finds the quotes it guards');
    const unaccounted = quotes
      .filter((quote) => !quotesMuller(`${quote.text} ${quote.attribution}`) || !quote.attribution.includes(TRANSLATOR))
      .map((quote) => quote.where);
    assert.deepEqual(unaccounted, []);
  });

  it('the Buddha source data says what the bundled roster says', async () => {
    // Plain JavaScript data file with no types.
    const { HEROES_9_TO_12 } = await import('../scripts/data/cornerstone-9-to-12.mjs' as string);
    const source = (HEROES_9_TO_12 as Array<{ id: string; quote: { attribution: string } }>).find(
      (entry) => entry.id === 'buddha',
    );
    assert.equal(source?.quote.attribution, hero('buddha')?.quote?.attribution);
  });

  it('the festival card mantra for verse 183 is Müller', () => {
    const mantras = FESTIVAL_CONTENT_SNAPSHOT.festivals.flatMap((card) =>
      card.mantra?.sanskrit.includes('सब्बपापस्स') ? [card.mantra] : [],
    );
    assert.ok(mantras.length >= 1, 'the card with verse 183 is still in the snapshot');
    for (const mantra of mantras) assert.equal(mantra.translation.value.en, MULLER[183]);
  });
});
