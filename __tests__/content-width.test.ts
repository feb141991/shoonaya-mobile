import assert from 'node:assert/strict';
import test from 'node:test';

import { LAYOUT, columnStyle, maxWidthFor } from '../lib/constants';

// AGENTS.md section 66. Three named widths decide how far a screen's content may grow on a tablet or a landscape phone. The
// numbers are checked here so a change to one is a decision, not a drive-by: 760 is the column every `Screen` has had since the
// first iPad pass (tablet-screen.test.tsx pins it on the real component) and 1100 is the bound Solar Day already used.

test('reading is the 760-point column every Screen already had, wide is 1100 and full has no bound', () => {
  assert.equal(maxWidthFor('reading'), 760);
  assert.equal(maxWidthFor('wide'), 1100);
  assert.equal(maxWidthFor('full'), undefined);
  assert.equal(LAYOUT.contentMaxWidth, 760, 'the old name still means the reading width: Bhakti and the panel keyboard read it');
  assert.ok(LAYOUT.wideMaxWidth > LAYOUT.contentMaxWidth);
});

test('a column fills a narrow window, is bounded and centred on a wide one, and adds nothing for full', () => {
  assert.deepEqual(columnStyle('reading'), { width: '100%', maxWidth: 760, alignSelf: 'center' });
  assert.deepEqual(columnStyle('wide'), { width: '100%', maxWidth: 1100, alignSelf: 'center' });
  assert.deepEqual(columnStyle('full'), {});
});

test('a column is always a fresh object, so one screen cannot change another screen\'s style by mutating it', () => {
  assert.notEqual(columnStyle('reading'), columnStyle('reading'));
});
