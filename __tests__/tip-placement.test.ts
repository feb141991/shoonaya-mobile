import assert from 'node:assert/strict';
import test from 'node:test';

import { placeTip } from '../lib/tipPlacement';

// The one placement rule for every anchored tip (lib/tipPlacement.ts): below the target if there is room, else above, never
// covering it, and no arrow at a target that was not checked.

const viewport = { width: 390, height: 780 };
const safe = { top: 60, bottom: 40 };
const tipHeight = 120;
const target = { x: 175, y: 300, width: 40, height: 20 };

test('below the target when there is room, with the arrow over the target', () => {
  const placed = placeTip({ target, viewport, safe, tipHeight });
  assert.equal(placed.mode, 'anchored');
  if (placed.mode !== 'anchored') return;
  assert.equal(placed.placement, 'below');
  assert.ok(placed.top >= target.y + target.height);
  assert.ok(Math.abs(placed.left + placed.arrowLeft + 7 - (target.x + target.width / 2)) <= 1);
});

test('above the target when it is too low for the tip to fit below, and never over the target', () => {
  const low = { x: 175, y: 690, width: 40, height: 20 };
  const placed = placeTip({ target: low, viewport, safe, tipHeight });
  assert.equal(placed.mode, 'anchored');
  if (placed.mode !== 'anchored') return;
  assert.equal(placed.placement, 'above');
  assert.ok(placed.top + tipHeight <= low.y);
});

test('stays inside the sides of the screen for a target at either edge', () => {
  for (const x of [0, 350]) {
    const placed = placeTip({ target: { x, y: 300, width: 40, height: 20 }, viewport, safe, tipHeight });
    assert.ok(placed.left >= 0 && placed.left + placed.width <= viewport.width, `tip at x ${x} left the screen`);
  }
});

test('a target that was not measured, is empty, or is not inside the visible area is not pointed at', () => {
  const unusable = [
    null,
    { x: 100, y: 300, width: 0, height: 0 },
    { x: Number.NaN, y: 300, width: 40, height: 20 },
    { x: 100, y: -30, width: 40, height: 20 }, // under the status bar
    { x: 100, y: 770, width: 40, height: 20 }, // under the bottom bar
    { x: 380, y: 300, width: 40, height: 20 }, // off the right edge
  ];
  for (const bad of unusable) {
    const placed = placeTip({ target: bad, viewport, safe, tipHeight });
    assert.equal(placed.mode, 'centred', JSON.stringify(bad));
    assert.ok(placed.top >= safe.top && placed.top + tipHeight <= viewport.height - safe.bottom);
    assert.ok(Math.abs(placed.left + placed.width / 2 - viewport.width / 2) <= 1, 'centred sideways');
  }
});

test('a tip too tall for the room above and below is centred instead of pointed', () => {
  const placed = placeTip({ target, viewport, safe, tipHeight: 800 });
  assert.equal(placed.mode, 'centred');
});

test('a narrow phone keeps a margin on both sides', () => {
  const placed = placeTip({ target: { x: 140, y: 300, width: 40, height: 20 }, viewport: { width: 320, height: 640 }, safe, tipHeight });
  assert.ok(placed.left >= 20 - 0.5 && placed.left + placed.width <= 320 - 20 + 0.5);
});
