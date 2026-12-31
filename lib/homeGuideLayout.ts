// Where a Home guide tip goes, given where the thing it explains is on screen.
//
// Pure arithmetic with no React or native code, so it runs under node:test (__tests__/home-guide-layout.test.ts).
// All rectangles are in ONE coordinate space (the overlay's own): the caller subtracts the overlay's window origin from
// a `measureInWindow` result before calling this.
//
// The rule that matters (AGENTS.md section 18, applied to layout): a target that was not measured, is empty, or is not
// fully inside the area the person can see is NOT lit and the tip is NOT pointed at it. The tip docks to the bottom
// instead, exactly as the earlier fixed-position guide did. Pointing an arrow at the wrong place is worse than not
// pointing at all.

export type Rect = { x: number; y: number; width: number; height: number };

export type GuideLayoutInput = {
  /** The target in the overlay's coordinates, or null when it has not been measured. */
  target: Rect | null;
  /** The overlay's own size. */
  window: { width: number; height: number };
  /** Space the tip must keep clear of: the status bar at the top; the floating tab bar and home indicator at the bottom. */
  safe: { top: number; bottom: number };
  /** The tip card's measured height (an estimate until it has laid out once). */
  tipHeight: number;
};

export type GuideSpotlight = Rect & { radius: number };

export type GuideLayout =
  | { mode: 'docked'; tip: { left: number; top: number; width: number } }
  | {
      mode: 'anchored';
      spotlight: GuideSpotlight;
      tip: { left: number; top: number; width: number };
      /** Which side of the target the tip sits on. */
      placement: 'below' | 'above';
      /** Left edge of the arrow inside the tip card, so it points at the middle of the target. */
      arrowLeft: number;
    };

/** Side margin; the same 20 the earlier fixed guide used. */
export const GUIDE_SIDE_MARGIN = 20;
export const GUIDE_TIP_MAX_WIDTH = 340;
/** How far the lit area extends past the target on every side. */
export const GUIDE_SPOTLIGHT_PAD = 8;
export const GUIDE_SPOTLIGHT_MAX_RADIUS = 18;
/** Edge length of the arrow's rotated square. Half of its diagonal pokes out of the card. */
export const GUIDE_ARROW_SIZE = 14;
/** Clear space between the lit area and the tip card (leaves room for the arrow). */
export const GUIDE_TIP_GAP = 14;
/** Gap between a docked tip and the bottom clearance. */
export const GUIDE_DOCK_GAP = 12;
/** Keeps the arrow off the card's rounded corners. */
export const GUIDE_ARROW_EDGE = 20;

const finite = (n: number) => Number.isFinite(n);

/** True when the rectangle has a real size and lies fully inside the visible area. */
export function isUsableTarget(
  target: Rect | null,
  window: GuideLayoutInput['window'],
  safe: GuideLayoutInput['safe'],
): target is Rect {
  if (!target) return false;
  const { x, y, width, height } = target;
  if (![x, y, width, height].every(finite)) return false;
  if (width <= 0 || height <= 0) return false;
  return x >= 0 && x + width <= window.width && y >= safe.top && y + height <= window.height - safe.bottom;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

export function computeGuideLayout({ target, window, safe, tipHeight }: GuideLayoutInput): GuideLayout {
  const margin = GUIDE_SIDE_MARGIN;
  const dockedWidth = Math.max(0, window.width - margin * 2);
  const docked: GuideLayout = {
    mode: 'docked',
    tip: { left: margin, top: window.height - safe.bottom - tipHeight - GUIDE_DOCK_GAP, width: dockedWidth },
  };

  if (!isUsableTarget(target, window, safe)) return docked;

  const spotlight: GuideSpotlight = {
    x: target.x - GUIDE_SPOTLIGHT_PAD,
    y: target.y - GUIDE_SPOTLIGHT_PAD,
    width: target.width + GUIDE_SPOTLIGHT_PAD * 2,
    height: target.height + GUIDE_SPOTLIGHT_PAD * 2,
    radius: Math.min(GUIDE_SPOTLIGHT_MAX_RADIUS, Math.min(target.width, target.height) / 2 + GUIDE_SPOTLIGHT_PAD),
  };

  const spaceBelow = window.height - safe.bottom - (spotlight.y + spotlight.height) - GUIDE_TIP_GAP;
  const spaceAbove = spotlight.y - safe.top - GUIDE_TIP_GAP;

  let placement: 'below' | 'above';
  if (tipHeight <= spaceBelow) placement = 'below';
  else if (tipHeight <= spaceAbove) placement = 'above';
  else return docked; // The tip would cover what it explains.

  const tipWidth = Math.min(GUIDE_TIP_MAX_WIDTH, dockedWidth);
  const centreX = target.x + target.width / 2;
  const tipLeft = clamp(centreX - tipWidth / 2, margin, window.width - margin - tipWidth);
  const tipTop =
    placement === 'below'
      ? spotlight.y + spotlight.height + GUIDE_TIP_GAP
      : spotlight.y - GUIDE_TIP_GAP - tipHeight;
  const arrowLeft = clamp(
    centreX - tipLeft - GUIDE_ARROW_SIZE / 2,
    GUIDE_ARROW_EDGE,
    tipWidth - GUIDE_ARROW_EDGE - GUIDE_ARROW_SIZE,
  );

  return { mode: 'anchored', spotlight, tip: { left: tipLeft, top: tipTop, width: tipWidth }, placement, arrowLeft };
}

/**
 * The regions of the overlay that swallow touches. Everything outside the lit cut-out is blocked, so the rest of Home
 * cannot be scrolled or tapped until the guide is done; the cut-out itself lets touches through, so the control the tip
 * says "tap here" about really can be tapped. A docked tip lights nothing, so the whole overlay is blocked.
 * The strips do not overlap and leave no gap.
 */
export function guideTouchBlockers(layout: GuideLayout, window: { width: number; height: number }): Rect[] {
  const whole: Rect = { x: 0, y: 0, width: window.width, height: window.height };
  if (layout.mode !== 'anchored') return [whole];

  const left = Math.max(0, layout.spotlight.x);
  const top = Math.max(0, layout.spotlight.y);
  const right = Math.min(window.width, layout.spotlight.x + layout.spotlight.width);
  const bottom = Math.min(window.height, layout.spotlight.y + layout.spotlight.height);

  return [
    { x: 0, y: 0, width: window.width, height: top },
    { x: 0, y: bottom, width: window.width, height: window.height - bottom },
    { x: 0, y: top, width: left, height: bottom - top },
    { x: right, y: top, width: window.width - right, height: bottom - top },
  ].filter((strip) => strip.width > 0 && strip.height > 0);
}
