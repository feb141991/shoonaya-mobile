import assert from 'node:assert/strict';
import test from 'node:test';

import { GLOSSARY, glossaryTextForTerm, type GlossaryId } from '../lib/glossary';

// The one list of term explanations (lib/glossary.ts). The ten Panchang explanations were moved into it word for word on
// 2026-12-31; the Panchang rows, the Solar Day cards and the Kundali birth card look them up by the name each screen draws,
// so a renamed or missing term silently loses its explanation on one screen. These tests pin the names the screens use.

// The names the screens ask for: app/panchang.tsx (infoKey), PanchaAngaBento (limb keys), SOLAR_EVENT_NAMES (lib/solarDayText.ts).
const NAMES_SCREENS_ASK_FOR = [
  'Tithi', 'Nakshatra', 'Yoga', 'Karana', 'Vara', 'Sunrise', 'Sunset', 'Brahma Muhurta', 'Rahu Kaal', 'Abhijit Muhurat',
];

test('every term a Panchang or Solar Day screen asks for has an explanation', () => {
  for (const name of NAMES_SCREENS_ASK_FOR) {
    const text = glossaryTextForTerm(name);
    assert.ok(text && text.trim().length > 20, `no explanation for "${name}"`);
  }
  assert.equal(Object.keys(GLOSSARY).length, NAMES_SCREENS_ASK_FOR.length, 'an entry was added or removed: update this list and the screens that read it');
});

test('a term with no entry has no explanation, never a generic sentence', () => {
  assert.equal(glossaryTextForTerm('Lagna'), null); // waiting for reviewed text (see the header of lib/glossary.ts)
  assert.equal(glossaryTextForTerm('Gotra'), null);
  assert.equal(glossaryTextForTerm(''), null);
  assert.equal(glossaryTextForTerm('tithi'), null); // the name a screen draws, not the id
});

test('entries are well formed: a unique visible name, one or two sentences, English text', () => {
  const names = new Set<string>();
  for (const id of Object.keys(GLOSSARY) as GlossaryId[]) {
    const { term, text } = GLOSSARY[id];
    assert.ok(term.trim() === term && term.length > 0, `${id}: empty or padded name`);
    assert.ok(!names.has(term), `${id}: duplicate name ${term}`);
    names.add(term);
    assert.ok(text.length >= 40 && text.length <= 200, `${id}: ${text.length} characters, a hint is a line or two`);
    assert.ok(/[.]$/.test(text), `${id}: should end like a sentence`);
    assert.ok(!/[\u0900-\u097F\u0A00-\u0A7F]/.test(text), `${id}: Hindi or Punjabi text needs a native reviewer first (AGENTS.md section 27)`);
  }
});
