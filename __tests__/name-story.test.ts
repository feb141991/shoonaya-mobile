import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { nameStoryTradition, normalizeFirstName } from '../lib/nameStory';

describe('what a name story is asked for', () => {
  it('uses the first name only, whatever spaces were typed', () => {
    assert.equal(normalizeFirstName('  Asha   Rani '), 'Asha');
    assert.equal(normalizeFirstName('   '), '');
  });

  it('keeps a known tradition and asks for the general story otherwise', () => {
    assert.deepEqual(['hindu', 'sikh', 'buddhist', 'jain', 'none', ''].map(nameStoryTradition),
      ['hindu', 'sikh', 'buddhist', 'jain', 'all', 'all']);
  });
});
