import { themeColor } from '../constants';

/** A widget cannot import the app's constants while it draws, so its colours travel with its text. */
export function widgetPalette(isDark: boolean) {
  const theme = themeColor(isDark);
  return { background: theme.bg, text: theme.text, dim: theme.dim, brand: isDark ? theme.brand : theme.brandStrong };
}
export type WidgetPalette = ReturnType<typeof widgetPalette>;
