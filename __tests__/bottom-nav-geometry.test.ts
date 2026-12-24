import test from 'node:test';
import assert from 'node:assert/strict';

import { bottomNavGeometry } from '../lib/bottomNavGeometry';

test('with no side insets the bar is where it always was', () => {
  for (const window of [320, 390, 430, 1024]) {
    const width = Math.min(window - 30, 430);
    assert.deepEqual(bottomNavGeometry(window, { left: 0, right: 0 }), { width, left: (window - width) / 2, collapsedLeft: 16 });
  }
});

test('a status bar down the right edge is left clear', () => {
  for (const window of [390, 450, 700, 980]) {
    const { left, width } = bottomNavGeometry(window, { left: 0, right: 62 });
    assert.ok(left + width <= window - 62, `bar reaches ${left + width} of ${window - 62} at ${window}`);
    // Centred in what is left, not in the whole window.
    assert.equal(left, (window - 62 - width) / 2);
  }
});

test('a left inset moves both forms of the bar past it', () => {
  const { left, collapsedLeft } = bottomNavGeometry(700, { left: 62, right: 0 });
  assert.ok(left >= 62);
  assert.equal(collapsedLeft, 62);
});
