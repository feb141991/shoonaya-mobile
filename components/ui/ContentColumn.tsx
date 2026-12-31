import type { PropsWithChildren } from 'react';
import { View, type ViewProps } from 'react-native';

import { columnStyle, type ContentWidth } from '@/lib/constants';

type ContentColumnProps = PropsWithChildren<ViewProps> & { width?: ContentWidth };

/**
 * A screen that does not use `Screen` gives its content a column with this. The outer view takes
 * `style` (the background, the top inset) and stays as wide as the window, so the colour reaches
 * both edges; the column is the inner view. Text, forms and lists want `reading` (the default).
 * AGENTS.md section 66.
 */
export function ContentColumn({ width = 'reading', style, children, ...props }: ContentColumnProps) {
  return (
    <View {...props} style={[{ flex: 1 }, style]}>
      <View testID={props.testID ? `${props.testID}-column` : undefined} style={[{ flex: 1 }, columnStyle(width)]}>
        {children}
      </View>
    </View>
  );
}
