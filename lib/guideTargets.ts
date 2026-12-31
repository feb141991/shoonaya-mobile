import { createRef, type RefObject } from 'react';
import type { View } from 'react-native';

// A first-visit guide points at real controls. The control and the guide live in different places (the floating menu is
// drawn by the root layout, Home's cards by Home), so each control is given a name and both sides ask for the same
// ref by that name. There is nothing to register and nothing to clean up: a ref whose control is not on screen simply
// holds null, and the guide docks its tip instead of pointing at nothing (lib/homeGuideLayout.ts).
//
// Names are "<screen>.<control>", for example "home.quiz" or "japa.begin".

const refs = new Map<string, RefObject<View | null>>();

export function guideTargetRef(key: string): RefObject<View | null> {
  let ref = refs.get(key);
  if (!ref) {
    ref = createRef<View>();
    refs.set(key, ref);
  }
  return ref;
}

/**
 * Props for the control a guide step points at: `<View {...guideTarget('japa.begin')}>`.
 * `collapsable={false}` stops Android from flattening the view away, which would leave nothing to measure.
 */
export function guideTarget(key: string) {
  return { ref: guideTargetRef(key), collapsable: false as const };
}
