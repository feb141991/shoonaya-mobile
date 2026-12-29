import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveHeroBackdrop } from '../lib/heroBackdrop';
import { LOCAL_HERO_ASSETS, resolveAutoRotatedHeroTheme } from '../lib/heroPreference';

const day = new Date(2026, 11, 29);
const PICK = 'krishna-sacred-pichwai';
const today = (tradition: string) => LOCAL_HERO_ASSETS[resolveAutoRotatedHeroTheme(tradition, day)!.id];

describe('the picture behind a hub header', () => {
  it('is the tradition’s picture of the day when nothing is picked', () => {
    for (const tradition of ['hindu', 'sikh', 'jain', 'buddhist']) {
      assert.deepEqual(resolveHeroBackdrop(null, tradition, day)?.source, today(tradition), tradition);
    }
  });

  it('is the person’s pick when it suits their tradition', () => {
    const picked = resolveHeroBackdrop({ id: PICK, imageUrl: 'https://example.test/a.webp' }, 'hindu', day);
    assert.notDeepEqual(LOCAL_HERO_ASSETS[PICK], today('hindu'), 'the pick must differ from the day’s picture');
    assert.deepEqual(picked?.source, LOCAL_HERO_ASSETS[PICK]);
  });

  it('drops a pick made under another tradition', () => {
    const picked = resolveHeroBackdrop({ id: PICK, imageUrl: 'https://example.test/a.webp' }, 'sikh', day);
    assert.deepEqual(picked?.source, today('sikh'));
  });

  it('loads an uploaded picture from its address', () => {
    const picked = resolveHeroBackdrop({ id: 'admin-upload-1', imageUrl: 'https://example.test/b.webp', objectPosition: '70% 20%' }, 'hindu', day);
    assert.deepEqual(picked, { source: { uri: 'https://example.test/b.webp' }, contentPosition: { left: '70%', top: '20%' } });
  });

  it('is nothing when no tradition is chosen, so the plain gradient shows', () => {
    assert.equal(resolveHeroBackdrop(null, 'neutral', day), null);
  });
});
