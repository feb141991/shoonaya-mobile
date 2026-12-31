import assert from 'node:assert/strict';
import test from 'node:test';

import { LAYOUT, columnMarginFor, maxWidthFor } from '../lib/constants';

// The space either side of a screen's column (AGENTS.md section 66). Home, Panchang and Bhakti round their header
// picture's top corners exactly when this is above zero, so a window the size of an iPhone must give zero.
test('a phone has no margin: the column is the window', () => {
  assert.equal(columnMarginFor(390, 'reading'), 0);
  assert.equal(columnMarginFor(430, 'reading'), 0);
});

test('a window exactly as wide as the column, or narrower, has no margin', () => {
  assert.equal(columnMarginFor(LAYOUT.contentMaxWidth, 'reading'), 0);
  assert.equal(columnMarginFor(700, 'reading'), 0);
  assert.equal(columnMarginFor(0, 'reading'), 0);
});

test('an iPad leaves equal space on both sides', () => {
  assert.equal(columnMarginFor(1032, 'reading'), 136);
  assert.equal(columnMarginFor(1376, 'reading'), 308);
  assert.equal(columnMarginFor(1032, 'wide'), 0);
  assert.equal(columnMarginFor(1500, 'wide'), 200);
});

test('a full-width screen has no column, so no margin', () => {
  assert.equal(maxWidthFor('full'), undefined);
  assert.equal(columnMarginFor(1376, 'full'), 0);
});

test('the margin and the column add up to the window', () => {
  for (const window of [320, 390, 760, 761, 820, 1032, 1376]) {
    const margin = columnMarginFor(window, 'reading');
    assert.equal(window - 2 * margin, Math.min(window, LAYOUT.contentMaxWidth));
  }
});
