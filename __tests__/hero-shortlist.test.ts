import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BUNDLED_HERO_THEMES, LOCAL_HERO_ASSETS, resolveAutoRotatedHeroTheme } from '../lib/heroPreference';
import { heroPickerThemes, isShortlistedHero } from '../lib/heroShortlist';

const picker = (tradition: string, fetched: any[] = [], selected: string | null = null) =>
  heroPickerThemes(fetched, BUNDLED_HERO_THEMES as any[], tradition, selected);
const upload = { id: 'admin-1', label: 'Upload', heroImage: 'https://example.test/storage/hero.webp', traditions: ['hindu'] };
const serverCopy = { id: 'diwali', label: 'Diwali', heroImage: '/assets/images/heroes/hindu/diwali-deepam-serenity.webp', traditions: ['hindu'] };

describe('Home backdrop shortlist', () => {
  it('offers exactly the approved number of pictures for each tradition, none twice', () => {
    for (const [tradition, count] of [['hindu', 10], ['sikh', 2], ['jain', 4], ['buddhist', 4]] as const) {
      const themes = picker(tradition);
      assert.equal(themes.length, count, tradition);
      assert.equal(new Set(themes.map((theme) => theme.heroImage)).size, count, `${tradition} repeats a picture`);
      assert.ok(themes.every((theme) => LOCAL_HERO_ASSETS[theme.id]), `${tradition} has a picture the app does not hold`);
    }
  });

  it('leaves out the server copies of our own pictures and keeps an admin upload', () => {
    const ids = picker('hindu', [serverCopy, upload]).map((theme) => theme.id);
    assert.equal(ids.length, 11);
    assert.ok(!ids.includes('diwali'));
    assert.ok(ids.includes('admin-1'));
  });

  it('offers every tradition to a person who has not chosen one', () => {
    assert.equal(heroPickerThemes([], BUNDLED_HERO_THEMES, 'neutral', null).length, 20);
  });

  it('still shows a picture somebody chose before the list was shortened', () => {
    assert.equal(picker('hindu', [], 'hanuman-bal-roop')[0].id, 'hanuman-bal-roop');
    assert.equal(picker('hindu', [serverCopy], 'diwali')[0].id, 'diwali');
    assert.equal(picker('hindu', [], 'krishna-cosmic-flute').length, 10);
    assert.ok(LOCAL_HERO_ASSETS['hanuman-bal-roop']);
  });

  it('rotates through the whole shortlist and nothing else', () => {
    for (const tradition of ['hindu', 'sikh', 'jain', 'buddhist']) {
      const seen = new Set<string>();
      for (let day = 1; day <= 40; day += 1) seen.add(resolveAutoRotatedHeroTheme(tradition, new Date(2026, 0, day, 12))!.id);
      assert.deepEqual([...seen].sort(), picker(tradition).map((theme) => theme.id).sort());
      assert.ok([...seen].every(isShortlistedHero));
    }
  });
});
