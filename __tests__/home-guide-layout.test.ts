import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  computeGuideLayout,
  guideTouchBlockers,
  isUsableTarget,
  GUIDE_ARROW_EDGE,
  GUIDE_ARROW_SIZE,
  GUIDE_DOCK_GAP,
  GUIDE_SIDE_MARGIN,
  GUIDE_SPOTLIGHT_PAD,
  GUIDE_TIP_GAP,
  GUIDE_TIP_MAX_WIDTH,
  type GuideLayout,
  type Rect,
} from '@/lib/homeGuideLayout';

// An iPhone-sized overlay with a status bar of 54 and a floating tab bar plus home indicator taking the bottom 120.
const WINDOW = { width: 390, height: 844 };
const SAFE = { top: 54, bottom: 120 };
const TIP = 128;

const layout = (target: Rect | null, overrides: Partial<{ tipHeight: number; window: typeof WINDOW }> = {}) =>
  computeGuideLayout({ target, window: overrides.window ?? WINDOW, safe: SAFE, tipHeight: overrides.tipHeight ?? TIP });

function anchored(result: GuideLayout) {
  assert.equal(result.mode, 'anchored', 'expected the tip to be anchored to its target');
  if (result.mode !== 'anchored') throw new Error('unreachable');
  return result;
}

const MOOD: Rect = { x: 120, y: 80, width: 150, height: 34 };
const PENCIL: Rect = { x: 300, y: 200, width: 20, height: 20 };
const BACKDROP: Rect = { x: 326, y: 560, width: 44, height: 44 };

describe('computeGuideLayout: anchoring', () => {
  it('1. puts the tip below a target near the top and lights the target with padding', () => {
    const result = anchored(layout(MOOD));
    assert.equal(result.placement, 'below');
    assert.equal(result.spotlight.x, MOOD.x - GUIDE_SPOTLIGHT_PAD);
    assert.equal(result.spotlight.y, MOOD.y - GUIDE_SPOTLIGHT_PAD);
    assert.equal(result.spotlight.width, MOOD.width + GUIDE_SPOTLIGHT_PAD * 2);
    assert.equal(result.spotlight.height, MOOD.height + GUIDE_SPOTLIGHT_PAD * 2);
    assert.equal(result.tip.top, result.spotlight.y + result.spotlight.height + GUIDE_TIP_GAP);
  });

  it('2. puts the tip above a target with no room below it', () => {
    // 844 - 120 = 724 is the lowest the tip may reach; this target's lit area ends at 724 - 20.
    const low: Rect = { x: 150, y: 700 - 60, width: 90, height: 40 };
    const result = anchored(layout(low));
    assert.equal(result.placement, 'above');
    assert.equal(result.tip.top + TIP + GUIDE_TIP_GAP, result.spotlight.y);
  });

  it('3. never lets the tip cover the lit area', () => {
    for (const target of [MOOD, PENCIL, BACKDROP, { x: 20, y: 300, width: 200, height: 90 }]) {
      const result = anchored(layout(target));
      const tipBottom = result.tip.top + TIP;
      const spotBottom = result.spotlight.y + result.spotlight.height;
      const clear = result.placement === 'below' ? result.tip.top >= spotBottom : tipBottom <= result.spotlight.y;
      assert.ok(clear, `tip overlaps the lit area for target at y=${target.y}`);
    }
  });

  it('4. keeps the tip inside the side margins and the arrow inside the tip', () => {
    const edgeTargets: Rect[] = [
      { x: 0, y: 200, width: 30, height: 30 },
      { x: 360, y: 200, width: 30, height: 30 },
      { x: 195, y: 200, width: 1, height: 30 },
    ];
    for (const target of edgeTargets) {
      const result = anchored(layout(target));
      assert.ok(result.tip.left >= GUIDE_SIDE_MARGIN, 'left margin');
      assert.ok(result.tip.left + result.tip.width <= WINDOW.width - GUIDE_SIDE_MARGIN, 'right margin');
      assert.ok(result.arrowLeft >= GUIDE_ARROW_EDGE, 'arrow clear of the left corner');
      assert.ok(result.arrowLeft + GUIDE_ARROW_SIZE <= result.tip.width - GUIDE_ARROW_EDGE, 'arrow clear of the right corner');
    }
  });

  it('5. points the arrow at the middle of the target when the tip can centre on it', () => {
    const target: Rect = { x: 175, y: 200, width: 40, height: 30 };
    const result = anchored(layout(target));
    const arrowCentre = result.tip.left + result.arrowLeft + GUIDE_ARROW_SIZE / 2;
    assert.equal(arrowCentre, target.x + target.width / 2);
  });

  it('6. a target at the far right moves the arrow, not the tip off screen', () => {
    const target: Rect = { x: 340, y: 200, width: 40, height: 30 };
    const result = anchored(layout(target));
    const arrowCentre = result.tip.left + result.arrowLeft + GUIDE_ARROW_SIZE / 2;
    assert.ok(Math.abs(arrowCentre - (target.x + target.width / 2)) <= GUIDE_ARROW_EDGE, 'arrow stays near the target');
    assert.ok(arrowCentre > WINDOW.width / 2, 'arrow sits right of centre');
  });

  it('7. caps the tip width on a wide screen and fills the margins on a narrow one', () => {
    assert.equal(anchored(layout(MOOD, { window: { width: 820, height: 1180 } })).tip.width, GUIDE_TIP_MAX_WIDTH);
    assert.equal(anchored(layout(MOOD, { window: { width: 320, height: 640 } })).tip.width, 320 - GUIDE_SIDE_MARGIN * 2);
  });

  it('8. a small circular target gets a circular lit area, a wide one a rounded rectangle', () => {
    const pencil = anchored(layout(PENCIL)).spotlight;
    assert.equal(pencil.radius, pencil.width / 2, 'the 20-point pencil is lit as a full circle');
    const wide = anchored(layout({ x: 20, y: 300, width: 300, height: 120 })).spotlight;
    assert.ok(wide.radius <= 18, 'a large target does not get a huge radius');
  });
});

describe('computeGuideLayout: docking when the target cannot be trusted', () => {
  const dockedTipTop = WINDOW.height - SAFE.bottom - TIP - GUIDE_DOCK_GAP;

  it('9. docks to the bottom, full width, when the target was never measured', () => {
    const result = layout(null);
    assert.equal(result.mode, 'docked');
    assert.deepEqual(result.tip, { left: GUIDE_SIDE_MARGIN, top: dockedTipTop, width: WINDOW.width - GUIDE_SIDE_MARGIN * 2 });
  });

  it('10. docks for a zero-size or non-finite rectangle (a view that has not laid out)', () => {
    for (const target of [
      { x: 0, y: 0, width: 0, height: 0 },
      { x: 100, y: 100, width: 50, height: 0 },
      { x: 100, y: 100, width: -4, height: 20 },
      { x: Number.NaN, y: 100, width: 50, height: 20 },
      { x: 100, y: Number.POSITIVE_INFINITY, width: 50, height: 20 },
    ]) {
      assert.equal(layout(target).mode, 'docked', JSON.stringify(target));
    }
  });

  it('11. docks for a target that is only partly visible or hidden behind the tab bar', () => {
    const partial: Rect[] = [
      { x: 100, y: SAFE.top - 5, width: 80, height: 30 }, // under the status bar
      { x: 100, y: WINDOW.height - SAFE.bottom - 10, width: 80, height: 30 }, // under the tab bar
      { x: -4, y: 200, width: 80, height: 30 }, // off the left edge
      { x: WINDOW.width - 40, y: 200, width: 80, height: 30 }, // off the right edge
      { x: 100, y: 5000, width: 80, height: 30 }, // scrolled far away
    ];
    for (const target of partial) assert.equal(layout(target).mode, 'docked', JSON.stringify(target));
  });

  it('12. docks, rather than cover the target, when the tip fits neither above nor below', () => {
    // A tall target leaves less than the tip's height on either side.
    const tall: Rect = { x: 40, y: 100, width: 300, height: 540 };
    assert.equal(layout(tall).mode, 'docked');
  });

  it('13. a taller tip moves the docked tip up so it still ends above the bottom clearance', () => {
    const result = layout(null, { tipHeight: 200 });
    assert.equal(result.mode, 'docked');
    assert.equal(result.tip.top + 200 + GUIDE_DOCK_GAP, WINDOW.height - SAFE.bottom);
  });
});

describe('isUsableTarget', () => {
  it('14. accepts a rectangle exactly on the visible edges and rejects one pixel beyond', () => {
    const top = SAFE.top;
    const bottomEdge = WINDOW.height - SAFE.bottom;
    assert.equal(isUsableTarget({ x: 0, y: top, width: WINDOW.width, height: bottomEdge - top }, WINDOW, SAFE), true);
    assert.equal(isUsableTarget({ x: 0, y: top, width: WINDOW.width + 1, height: 10 }, WINDOW, SAFE), false);
    assert.equal(isUsableTarget({ x: 0, y: top - 1, width: 10, height: 10 }, WINDOW, SAFE), false);
    assert.equal(isUsableTarget(null, WINDOW, SAFE), false);
  });
});

describe('guideTouchBlockers: what the overlay swallows', () => {
  const inside = (rect: Rect, x: number, y: number) =>
    x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;

  it('15. blocks everything outside the lit cut-out, leaves the cut-out open, with no gap and no overlap', () => {
    for (const target of [MOOD, PENCIL, BACKDROP, { x: 20, y: 300, width: 200, height: 90 }]) {
      const result = anchored(layout(target));
      const strips = guideTouchBlockers(result, WINDOW);
      const hole = result.spotlight;
      for (let x = 0; x < WINDOW.width; x += 5) {
        for (let y = 0; y < WINDOW.height; y += 5) {
          const hits = strips.filter((strip) => inside(strip, x, y)).length;
          const inHole = inside(hole, x, y);
          assert.equal(hits, inHole ? 0 : 1, `point ${x},${y} for target y=${target.y}: ${hits} blockers, inHole=${inHole}`);
        }
      }
    }
  });

  it('16. a docked tip lights nothing, so the whole overlay is blocked', () => {
    assert.deepEqual(guideTouchBlockers(layout(null), WINDOW), [{ x: 0, y: 0, width: WINDOW.width, height: WINDOW.height }]);
  });

  it('17. a cut-out that reaches the screen edge drops the empty strip instead of a negative one', () => {
    const edge = anchored(layout({ x: 8, y: 300, width: 40, height: 30 }));
    const strips = guideTouchBlockers(edge, WINDOW);
    assert.ok(strips.every((strip) => strip.width > 0 && strip.height > 0));
  });
});
