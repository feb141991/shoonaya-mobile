import assert from 'node:assert/strict';
import test from 'node:test';

import {
  placeKinshipTip,
  vanshNodeFootprint,
  vanshNodeScale,
  VANSH_NODE_TOP_OFFSET,
} from '../lib/vanshKinshipTip';

// Where the Kutumb Vansh generation tip goes (lib/vanshKinshipTip.ts). The node moves on a 3D orbit, so the only
// guarantees worth testing are the ones that stay true wherever it is: below when there is room, above when there is not,
// never covering the node, and no arrow aimed at a position that was not checked.

const viewport = { width: 390, height: 780 };
const safe = { top: 84, bottom: 92 };
const tipHeight = 170;
const centreNode = { sx: 195, sy: 380, scale: 1 };

test('a node in the middle of the canvas gets the tip below it, with an arrow pointing at the node', () => {
  const placed = placeKinshipTip({ proj: centreNode, isSelected: false, viewport, safe, tipHeight });
  assert.equal(placed.mode, 'anchored');
  if (placed.mode !== 'anchored') return;
  const footprint = vanshNodeFootprint(centreNode, false);
  assert.equal(placed.placement, 'below');
  assert.ok(placed.top >= footprint.y + footprint.height, 'the tip starts below the node and its name');
  // The arrow's centre is over the node's centre.
  const arrowCentre = placed.left + placed.arrowLeft + 7;
  assert.ok(Math.abs(arrowCentre - 195) <= 1, `arrow at ${arrowCentre}, node at 195`);
});

test('a node low on the canvas gets the tip above it, and the tip never covers the node', () => {
  const low = { sx: 195, sy: 600, scale: 1 };
  const placed = placeKinshipTip({ proj: low, isSelected: false, viewport, safe, tipHeight });
  assert.equal(placed.mode, 'anchored');
  if (placed.mode !== 'anchored') return;
  const footprint = vanshNodeFootprint(low, false);
  assert.equal(placed.placement, 'above');
  assert.ok(placed.top + tipHeight <= footprint.y, 'the tip ends above the node');
});

test('a node near the side keeps the tip inside the canvas and the arrow on the card', () => {
  const edge = { sx: 60, sy: 380, scale: 1 };
  const placed = placeKinshipTip({ proj: edge, isSelected: false, viewport, safe, tipHeight });
  assert.equal(placed.mode, 'anchored');
  if (placed.mode !== 'anchored') return;
  assert.ok(placed.left >= 20, 'inside the left margin');
  assert.ok(placed.left + placed.width <= viewport.width - 20, 'inside the right margin');
  assert.ok(placed.arrowLeft >= 20 && placed.arrowLeft <= placed.width - 20 - 14, 'arrow stays off the rounded corners');
});

test('a node swung out of the visible area is not pointed at: the tip is centred with no arrow', () => {
  const cases: Array<[string, { sx: number; sy: number; scale: number } | null]> = [
    ['past the right edge', { sx: 380, sy: 380, scale: 1 }],
    ['past the left edge', { sx: 10, sy: 380, scale: 1 }],
    ['under the mode bar', { sx: 195, sy: 90, scale: 1 }],
    ['behind the zoom dock', { sx: 195, sy: 740, scale: 1 }],
    ['not on the canvas at all', null],
    ['a position that is not a number', { sx: Number.NaN, sy: 380, scale: 1 }],
  ];
  for (const [name, proj] of cases) {
    const placed = placeKinshipTip({ proj, isSelected: false, viewport, safe, tipHeight });
    assert.equal(placed.mode, 'centred', name);
    assert.ok(placed.left >= 0 && placed.left + placed.width <= viewport.width, `${name}: horizontally inside`);
    assert.ok(placed.top >= safe.top && placed.top + tipHeight <= viewport.height - safe.bottom, `${name}: between the bars`);
  }
});

test('a tip too tall for either side of the node is centred instead of covering it', () => {
  const placed = placeKinshipTip({ proj: centreNode, isSelected: false, viewport: { width: 390, height: 360 }, safe, tipHeight: 300 });
  assert.equal(placed.mode, 'centred');
});

test('a selected node is drawn larger, so its footprint is taller', () => {
  const plain = vanshNodeFootprint(centreNode, false);
  const selected = vanshNodeFootprint(centreNode, true);
  assert.ok(selected.height > plain.height);
  assert.equal(selected.y, plain.y, 'both start at the top of the orb');
});

test('the footprint scales with the projection, clamped to the same range the canvas draws', () => {
  assert.equal(vanshNodeScale({ scale: 0.1 }), 0.65);
  assert.equal(vanshNodeScale({ scale: 9 }), 1.25);
  assert.equal(vanshNodeScale({ scale: 1 }), 1);
  const far = vanshNodeFootprint({ sx: 100, sy: 200, scale: 0.1 }, false);
  assert.equal(far.y, 200 - VANSH_NODE_TOP_OFFSET * 0.65);
});

test('a centred tip is horizontally centred and keeps the card inside the margins on a narrow phone', () => {
  const narrow = { width: 320, height: 640 };
  const placed = placeKinshipTip({ proj: null, isSelected: false, viewport: narrow, safe, tipHeight });
  assert.equal(placed.mode, 'centred');
  assert.equal(placed.left, (narrow.width - placed.width) / 2);
  assert.ok(placed.width <= narrow.width - 40);
});
