import type { PropsWithChildren } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RouteTransition } from '@/components/ui/Motion';
import { useSchemeOrReaderAppearance } from '@/lib/readerAppearanceContext';

/**
 * Keeps every screen clear of the side safe areas. `Screen` reserves only the top edge, and on
 * iPhone Duo the status bar and camera run down the right one. A Modal is drawn outside this
 * frame and has to look after its own sides.
 */
export function RouteFrame({ children }: PropsWithChildren) {
  const { left, right } = useSafeAreaInsets();
  const { theme } = useSchemeOrReaderAppearance();
  return (
    <View
      testID="route-frame"
      style={{
        flex: 1,
        paddingLeft: left,
        paddingRight: right,
        // Painted only when there is a strip to paint, so other devices look as they did.
        backgroundColor: left || right ? theme.bg : undefined,
      }}
    >
      <RouteTransition>{children}</RouteTransition>
    </View>
  );
}
