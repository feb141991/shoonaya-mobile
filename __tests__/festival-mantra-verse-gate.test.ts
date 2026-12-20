import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { FESTIVAL_CONTENT_SNAPSHOT } from '../lib/festival-content.generated';
import { isFestivalPublishable, resolveFestivalMantraVerse } from '../lib/festival-content-helpers';
import { isEditorialFieldDisplayable } from '../lib/observance-series-card-helpers';
import { lookupVratData } from '../lib/vrat-data';

// AGENTS.md section 48: a mantra's Sanskrit and transliteration are gated on the mantra's own translation field.
// Reviewing a card's prose does not review its verse. These tests run the logic; they do not read source text.

const SOURCE = [
  {
    sourceName: 'A source',
    textName: 'A text',
    tier: 2,
    copyrightStatus: 'public_domain',
    usagePermitted: 'academic_citation',
    url: 'https://example.org',
  },
];

function translation(status: string, extra: Record<string, unknown> = {}) {
  return {
    value: { en: 'x' },
    status,
    sourceRefs: [] as unknown[],
    applicability: { universal: true },
    translationStatus: { en: 'source' },
    ...extra,
  } as never;
}

describe('resolveFestivalMantraVerse', () => {
  const verse = { sanskrit: 'ॐ नमः', transliteration: 'oṃ namaḥ' };

  it('hides the verse while the translation is withheld', () => {
    assert.deepEqual(resolveFestivalMantraVerse({ ...verse, translation: translation('pending_source') }), {
      sanskrit: '',
      transliteration: '',
    });
  });

  it('hides the verse for a review claim with no reviewRef', () => {
    assert.deepEqual(resolveFestivalMantraVerse({ ...verse, translation: translation('council_reviewed_editorial') }), {
      sanskrit: '',
      transliteration: '',
    });
  });

  it('shows the verse once the translation is displayable', () => {
    assert.deepEqual(
      resolveFestivalMantraVerse({
        ...verse,
        translation: translation('council_reviewed_editorial', { reviewRef: 'docs/content-reviews/x.md', sourceRefs: SOURCE }),
      }),
      verse,
    );
  });

  it('returns nothing when there is no mantra', () => {
    assert.deepEqual(resolveFestivalMantraVerse(undefined), { sanskrit: '', transliteration: '' });
    assert.deepEqual(resolveFestivalMantraVerse(null), { sanskrit: '', transliteration: '' });
  });

  it('hides the verse of every festival in the snapshot whose translation is not displayable', () => {
    let hidden = 0;
    let shown = 0;
    for (const festival of FESTIVAL_CONTENT_SNAPSHOT.festivals) {
      if (!festival.mantra) continue;
      const resolved = resolveFestivalMantraVerse(festival.mantra);
      if (isEditorialFieldDisplayable(festival.mantra.translation)) {
        assert.equal(resolved.sanskrit, festival.mantra.sanskrit, `${festival.definitionKey} reviewed verse is missing`);
        shown += 1;
      } else {
        assert.equal(resolved.sanskrit, '', `${festival.definitionKey} verse leaked while withheld`);
        assert.equal(resolved.transliteration, '', `${festival.definitionKey} transliteration leaked while withheld`);
        hidden += 1;
      }
    }
    assert.ok(hidden > 0, 'expected at least one withheld mantra in the snapshot');
    assert.ok(shown > 0, 'expected at least one reviewed mantra in the snapshot');
  });
});

describe('the vrat detail builder never carries a withheld verse', () => {
  it('shows no snapshot verse on any published card unless that verse\'s own translation is reviewed', () => {
    let published = 0;
    let builderServed = 0;
    for (const festival of FESTIVAL_CONTENT_SNAPSHOT.festivals) {
      if (!isFestivalPublishable(festival)) continue;
      published += 1;
      const data = lookupVratData(festival.definitionKey);
      if (!data || !festival.mantra) continue;
      // A hand-written catalogue entry (for example Radha Ashtami's) is served ahead of the builder and is its own
      // content; only a card the builder produced says whether it is under review.
      if (typeof data.underReview !== 'boolean') continue;
      builderServed += 1;
      if (isEditorialFieldDisplayable(festival.mantra.translation)) continue;
      assert.ok(
        !data.mantra.includes(festival.mantra.sanskrit),
        `${festival.definitionKey}: a published card shows its withheld verse`,
      );
      assert.ok(
        !(data.mantraLocal ?? '').includes(festival.mantra.sanskrit),
        `${festival.definitionKey}: a published card shows its withheld verse in the local-language field`,
      );
    }
    assert.ok(published > 30, `expected the published cards to be checked, got ${published}`);
    assert.ok(builderServed > 20, `expected most published cards to come from the builder, got ${builderServed}`);
  });
});
