/**
 * Where the floating bottom navigation sits. It is centred in the width left after the side
 * safe areas: on iPhone Duo the status bar and camera run down the right edge. With no side
 * insets (every other iPhone and iPad in portrait) this is the whole window.
 */
export function bottomNavGeometry(windowWidth: number, insets: { left: number; right: number }) {
  const room = windowWidth - insets.left - insets.right;
  const width = Math.min(room - 30, 430);
  return { width, left: insets.left + (room - width) / 2, collapsedLeft: Math.max(16, insets.left) };
}
