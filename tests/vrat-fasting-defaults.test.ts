import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getVratData } from '../lib/vrat-data';

describe('tradition-scoped fasting defaults', () => {
  it('keeps general Ekadashi fruit-based and preserves the specifically named Nirjala fast', () => {
    for (const slug of ['ekadashi', 'vaikunta-ekadashi', 'jaya-ekadashi']) {
      const vrat = getVratData(slug);
      assert.equal(vrat?.fastingType, 'phalahar', slug);
      assert.equal(vrat?.fastingGuidance?.tradition, 'hindu');
      assert.ok(vrat?.fastingGuidance?.sourceUrl.startsWith('https://'));
    }
    assert.equal(getVratData('nirjala-ekadashi')?.fastingType, 'nirjala');
  });
  it('does not prescribe a Gurpurab fast', () => {
    for (const slug of ['gurpurab', 'puranmashi']) {
      const vrat = getVratData(slug);
      assert.equal(vrat?.fastingType, 'none');
      assert.equal(vrat?.fastingGuidance?.tradition, 'sikh');
    }
  });
  it('keeps Uposatha distinct from the Hindu single-meal category', () => {
    const vrat = getVratData('uposatha');
    assert.equal(vrat?.fastingType, 'partial');
    assert.equal(vrat?.fastingGuidance?.tradition, 'buddhist');
    assert.ok(vrat?.practice.includes('noon until the following dawn'));
    assert.ok(vrat?.practice.includes('not a requirement to eat only one meal'));
    assert.ok(vrat?.practiceLocal?.includes('अगली भोर'));
  });
});
