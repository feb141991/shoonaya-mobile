// Where the Kutumb Vansh kinship tip goes, given where its node is on the 3D canvas.
//
// Pure arithmetic with no React or native code, so it runs under node:test (__tests__/vansh-kinship-tip.test.ts).
// It uses the app's one tip placement (lib/tipPlacement.ts): below the node if there is room, else above, and a node that
// is not fully inside the visible area (an orb swung to the edge of the orbit, or under the top and bottom controls) is NOT
// pointed at (AGENTS.md section 63). The tip then sits in the middle of the canvas with no arrow.

import type { Rect } from './homeGuideLayout';
import { placeTip, type TipPlacement } from './tipPlacement';
import type { ProjectedPoint } from './vansh3d';

/**
 * The canvas draws every node in a touch area `2 * VANSH_NODE_HALF_WIDTH * scale` wide whose top edge is
 * `VANSH_NODE_TOP_OFFSET * scale` above the projected point (components/kul/VanshGraphCanvas.tsx). The canvas imports these
 * two numbers, so the footprint below cannot drift from the node it describes.
 */
export const VANSH_NODE_HALF_WIDTH = 60;
export const VANSH_NODE_TOP_OFFSET = 30;

const NODE_MIN_SCALE = 0.65;
const NODE_MAX_SCALE = 1.25;
/** Orb radius before scaling; a selected node is drawn larger. */
const ORB_RADIUS = 10;
const ORB_RADIUS_SELECTED = 14;
/** Half the width of the orb and its name, which is narrower than the touch area. */
const FOOTPRINT_HALF_WIDTH = 40;
/** Name (10pt) and relationship (8pt) lines under the orb, before scaling, plus the 4pt gap above them. */
const LABEL_HEIGHT = 24;
const LABEL_GAP = 4;

export function vanshNodeScale(proj: Pick<ProjectedPoint, 'scale'>): number {
  return Math.max(NODE_MIN_SCALE, Math.min(NODE_MAX_SCALE, proj.scale));
}

/** The part of a node a person sees (orb and name), in the canvas's coordinates. The glow around it is not included. */
export function vanshNodeFootprint(proj: Pick<ProjectedPoint, 'sx' | 'sy' | 'scale'>, isSelected: boolean): Rect {
  const scale = vanshNodeScale(proj);
  const orbDiameter = (isSelected ? ORB_RADIUS_SELECTED : ORB_RADIUS) * 2 * scale;
  return {
    x: proj.sx - FOOTPRINT_HALF_WIDTH * scale,
    y: proj.sy - VANSH_NODE_TOP_OFFSET * scale,
    width: FOOTPRINT_HALF_WIDTH * 2 * scale,
    height: orbDiameter + (LABEL_GAP + LABEL_HEIGHT) * scale,
  };
}

/**
 * What opens the tip: the member it is about and the generation the person was shown for them. The generation travels with
 * the request because the canvas draws a sample lineage for small families, where a real member has no node of their own to
 * look it up from; the tip must still say the right thing, and then sits in the middle with no arrow.
 */
export type KinshipTipRequest = { memberId: string; generation: number };

export type KinshipTipPlacement = TipPlacement;

export type KinshipTipInput = {
  /** The node's projected point, or null when it could not be found. */
  proj: Pick<ProjectedPoint, 'sx' | 'sy' | 'scale'> | null;
  isSelected: boolean;
  viewport: { width: number; height: number };
  /** Space to keep clear: the mode bar and legend at the top, the zoom dock and member card at the bottom. */
  safe: { top: number; bottom: number };
  /** The tip card's measured height (an estimate until it has laid out once). */
  tipHeight: number;
};

export function placeKinshipTip({ proj, isSelected, viewport, safe, tipHeight }: KinshipTipInput): KinshipTipPlacement {
  return placeTip({ target: proj ? vanshNodeFootprint(proj, isSelected) : null, viewport, safe, tipHeight });
}
