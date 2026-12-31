import { useWindowDimensions } from 'react-native';

import { columnMarginFor, type ContentWidth } from '@/lib/constants';

/**
 * Where a screen's column sits in the window (AGENTS.md section 66). `margin` is the space on each side (0 on a phone) and
 * `width` is what is left for the content. Size comes from the live window, never a value read once: an iPad changes size
 * when it rotates or is split, and a folding iPhone while the app runs (section 57).
 */
export function useColumn(width: ContentWidth = 'reading'): { margin: number; width: number } {
  const { width: windowWidth } = useWindowDimensions();
  const margin = columnMarginFor(windowWidth, width);
  return { margin, width: windowWidth - 2 * margin };
}
