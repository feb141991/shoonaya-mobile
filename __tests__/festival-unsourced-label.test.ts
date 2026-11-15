import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { FESTIVAL_CONTENT_SNAPSHOT } from '../lib/festival-content.generated';
import {
  festivalHasUnsourcedEditorial,
  resolveFestivalMantraVerse,
  unsourcedEditorialLabel,
} from '../lib/festival-content-helpers';

/**
 * Unsourced-but-reviewed festival text may be shown only with a visible label,
 * and a withheld mantra verse must stay hidden even after the rest of the card
 * is reviewed (AGENTS.md section 3).
 *
 * Origin: 2026-11-15. Promoting eight authority-dated cards to
 * `reviewed_editorial` (no sources) exposed that the festival screen read
 * `festival.mantra.sanskrit` and `.transliteration` raw, so promoting a card's
 * prose would also have shown its still-withheld verse.
 */

const ROOT = join(__dirname, '..');
const scope = { universal: true } as const;

function field<T>(value: T, status: string, extra: Record<string, unknown> = {}) {
  return { value, status, sourceRefs: [], applicability: scope, ...extra } as never;
}
const SOURCE = [{ sourceName: 'Padma Purana', tier: 2 }];

describe('festivalHasUnsourcedEditorial', () => {
  const reviewedUnsourced = (text: string) => field({ en: text }, 'reviewed_editorial', { reviewRef: 'docs/content-reviews/x.md' });

  it('is true for displayable reviewed text with no source', () => {
    assert.equal(festivalHasUnsourcedEditorial({ significance: reviewedUnsourced('A') }), true);
  });

  it('is true when only one visible field qualifies', () => {
    assert.equal(
      festivalHasUnsourcedEditorial({
        significance: field({ en: 'A' }, 'pending_source'),
        dos: field({ en: ['A'] }, 'reviewed_editorial', { reviewRef: 'docs/content-reviews/x.md' }),
      }),
      true,
    );
  });

  it('is false for text that cites a source', () => {
    assert.equal(
      festivalHasUnsourcedEditorial({
        significance: field({ en: 'A' }, 'reviewed_editorial', { reviewRef: 'r', sourceRefs: SOURCE }),
        rituals: field({ en: ['A'] }, 'council_reviewed_editorial', { reviewRef: 'r', sourceRefs: SOURCE }),
        name: field({ en: 'A' }, 'source_backed', { sourceRefs: SOURCE }),
      }),
      false,
    );
  });

  it('is false for withheld text and for a review claim without a reviewRef', () => {
    assert.equal(festivalHasUnsourcedEditorial({ significance: field({ en: 'A' }, 'pending_source') }), false);
    assert.equal(festivalHasUnsourcedEditorial({ significance: field({ en: 'A' }, 'withheld') }), false);
    assert.equal(festivalHasUnsourcedEditorial({ significance: field({ en: 'A' }, 'reviewed_editorial') }), false);
  });

  it('is false for no festival', () => {
    assert.equal(festivalHasUnsourcedEditorial(null), false);
    assert.equal(festivalHasUnsourcedEditorial(undefined), false);
  });

  it('is false for every festival in the current snapshot until a reviewed-unsourced card ships', () => {
    // Shrink-or-hold check: today no shipped card carries unsourced reviewed text,
    // so no label may appear. When the promoted cards arrive in the snapshot this
    // list is replaced by the explicit slugs the review record names.
    const labelled = FESTIVAL_CONTENT_SNAPSHOT.festivals
      .filter((festival) => festivalHasUnsourcedEditorial(festival))
      .map((festival) => festival.definitionKey);
    const allowed: string[] = [];
    assert.deepEqual(labelled, allowed);
  });
});

describe('resolveFestivalMantraVerse', () => {
  const verse = { sanskrit: 'ॐ नमः', transliteration: 'oṃ namaḥ' };

  it('hides the verse while the translation is withheld', () => {
    assert.deepEqual(
      resolveFestivalMantraVerse({ ...verse, translation: field({ en: 'x' }, 'pending_source') }),
      { sanskrit: '', transliteration: '' },
    );
  });

  it('hides the verse for a review claim with no reviewRef', () => {
    assert.deepEqual(
      resolveFestivalMantraVerse({ ...verse, translation: field({ en: 'x' }, 'reviewed_editorial') }),
      { sanskrit: '', transliteration: '' },
    );
  });

  it('shows the verse once the translation is displayable', () => {
    assert.deepEqual(
      resolveFestivalMantraVerse({
        ...verse,
        translation: field({ en: 'x' }, 'council_reviewed_editorial', { reviewRef: 'r', sourceRefs: SOURCE }),
      }),
      verse,
    );
  });

  it('returns nothing when there is no mantra', () => {
    assert.deepEqual(resolveFestivalMantraVerse(undefined), { sanskrit: '', transliteration: '' });
    assert.deepEqual(resolveFestivalMantraVerse(null), { sanskrit: '', transliteration: '' });
  });

  it('hides the verse for every festival whose translation is not displayable (whole snapshot)', () => {
    let hidden = 0;
    for (const festival of FESTIVAL_CONTENT_SNAPSHOT.festivals) {
      if (!festival.mantra) continue;
      const resolved = resolveFestivalMantraVerse(festival.mantra);
      const displayable = festival.mantra.translation.status === 'council_reviewed_editorial'
        || festival.mantra.translation.status === 'reviewed_editorial'
        || festival.mantra.translation.status === 'source_backed';
      if (!displayable) {
        assert.equal(resolved.sanskrit, '', `${festival.definitionKey} verse leaked while withheld`);
        assert.equal(resolved.transliteration, '', `${festival.definitionKey} transliteration leaked while withheld`);
        hidden += 1;
      }
    }
    assert.ok(hidden > 0, 'expected at least one withheld mantra in the snapshot');
  });
});

describe('the label text', () => {
  it('says the text is reviewed but has no source, in English and Hindi, without claiming a council', () => {
    const en = unsourcedEditorialLabel('en');
    const hi = unsourcedEditorialLabel('hi');
    assert.match(en, /not yet linked to a classical source/);
    assert.match(hi, /स्रोत/);
    assert.doesNotMatch(en, /council|verified|authentic/i);
    assert.equal(unsourcedEditorialLabel('pa'), en);
  });
});

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.') || name === '__tests__') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

describe('source guards', () => {
  const screen = readFileSync(join(ROOT, 'app/festival/[slug].tsx'), 'utf8');

  it('the festival screen renders the label only through the helper', () => {
    assert.match(screen, /festivalHasUnsourcedEditorial\(festival\)/);
    assert.match(screen, /\{showUnsourcedLabel \? \(/);
    assert.match(screen, /unsourcedEditorialLabel\(/);
  });

  it('the festival screen reads the mantra verse only through the gate', () => {
    assert.match(screen, /resolveFestivalMantraVerse\(festival\?\.mantra\)/);
    assert.doesNotMatch(screen, /festival\??\.mantra\??\.(sanskrit|transliteration)/);
  });

  it('the vrat data builder gates the verse on the mantra status too', () => {
    const vrat = readFileSync(join(ROOT, 'lib/vrat-data.ts'), 'utf8');
    assert.match(vrat, /resolveFestivalMantraVerse\(festival\.mantra\)/);
    assert.doesNotMatch(vrat, /festival\??\.mantra\??\.(sanskrit|transliteration)/);
  });

  it('no other file reads a festival mantra verse raw (shrink-only list is empty)', () => {
    const offenders: string[] = [];
    for (const dir of ['app', 'components', 'lib', 'hooks']) {
      let files: string[] = [];
      try { files = walk(join(ROOT, dir)); } catch { continue; }
      for (const file of files) {
        const rel = relative(ROOT, file);
        if (rel === 'lib/festival-content.generated.ts' || rel === 'lib/festival-content-helpers.ts') continue;
        if (/\bfestival\w*\??\.mantra\??\.(sanskrit|transliteration)\b/.test(readFileSync(file, 'utf8'))) offenders.push(rel);
      }
    }
    assert.deepEqual(offenders, []);
  });
});
