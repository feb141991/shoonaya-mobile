// Where an anchored tip goes, given where the thing it explains is on screen. One rule for every tip in the app (the Home
// guide, the Vansh generation tip, the "i" hints): below the target if there is room, else above, never covering it, and
// when the target is not known to be fully visible (not measured, empty, off the edge, under the bars) NO arrow is aimed at
// it and the tip sits in the middle instead (AGENTS.md section 63). Pure arithmetic with no React or native code, so it
// runs under node:test (__tests__/tip-placement.test.ts).

import { computeGuideLayout, GUIDE_SIDE_MARGIN, GUIDE_TIP_MAX_WIDTH, type Rect } from './homeGuideLayout';

export type TipPlacement =
  | { mode: 'anchored'; left: number; top: number; width: number; placement: 'below' | 'above'; arrowLeft: number }
  | { mode: 'centred'; left: number; top: number; width: number };

export type TipPlacementInput = {
  /** The target in the same coordinate space as `viewport`, or null when it has not been measured. */
  target: Rect | null;
  viewport: { width: number; height: number };
  /** Space to keep clear: the status bar and any bars at the top; the tab bar and home indicator at the bottom. */
  safe: { top: number; bottom: number };
  /** The tip card's measured height (an estimate until it has laid out once). */
  tipHeight: number;
};

export function placeTip({ target, viewport, safe, tipHeight }: TipPlacementInput): TipPlacement {
  const layout = computeGuideLayout({ target, window: viewport, safe, tipHeight });
  if (layout.mode === 'anchored') {
    return { mode: 'anchored', ...layout.tip, placement: layout.placement, arrowLeft: layout.arrowLeft };
  }
  const width = Math.max(0, Math.min(GUIDE_TIP_MAX_WIDTH, viewport.width - GUIDE_SIDE_MARGIN * 2));
  const room = viewport.height - safe.top - safe.bottom;
  return {
    mode: 'centred',
    left: (viewport.width - width) / 2,
    top: safe.top + Math.max(0, (room - tipHeight) / 2),
    width,
  };
}
