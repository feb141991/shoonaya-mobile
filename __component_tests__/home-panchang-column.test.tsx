import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';
import { calculatePanchang } from '@sangam/panchang-engine';

import { HomeSkeleton } from '@/components/home/HomeSkeleton';
import { PanchangHero } from '@/components/panchang/PanchangHero';
import { useColumn } from '@/hooks/useColumn';
import { RADII } from '@/lib/constants';

// Home and Panchang kept to the window's full width on an iPad while every other screen sat in a 760-point column
// (AGENTS.md section 66). They now use the same column, and a header picture with room beside it rounds its top corners,
// as Bhakti's does. These tests render the pieces that draw that: the hook that says where the column is, the loading
// placeholder that must have the same shape as the loaded Home, and Panchang's sky stage.
//
// Not covered here, and not claimed: the loaded Home screen and the Panchang screen themselves (neither renders on Node:
// Home is 2,900 lines of providers and queries). That their scroll content takes `columnStyle('reading')` is read from
// the syntax tree by `__tests__/screen-widths.test.ts`; the rounded hero picture on the loaded Home is not render-tested.

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({ width: 390, height: 844, scale: 3, fontScale: 1 })),
}));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  Svg: 'Svg',
  Circle: 'Circle',
  ClipPath: 'ClipPath',
  Defs: 'Defs',
  RadialGradient: 'RadialGradient',
  Rect: 'Rect',
  Stop: 'Stop',
}));
jest.mock('@/components/ui/Motion', () => ({ useReducedMotion: () => false }));
// A native module. The stage is rendered without a solar day, so no scene is drawn; the import only has to load.
jest.mock('react-native-webview', () => ({ __esModule: true, WebView: 'WebView', default: 'WebView' }));

const IPHONE = { width: 390, height: 844, scale: 3, fontScale: 1 };
const IPAD_PORTRAIT = { width: 1032, height: 1376, scale: 2, fontScale: 1 };
const IPAD_SPLIT = { width: 700, height: 1376, scale: 2, fontScale: 1 };
const setWindow = (size: typeof IPHONE) => jest.mocked(useWindowDimensions).mockReturnValue(size);

beforeEach(() => {
  setWindow(IPHONE);
});
afterEach(() => {
  setWindow(IPHONE);
});

function Probe() {
  const column = useColumn('reading');
  return <Text testID="probe">{`${column.margin}/${column.width}`}</Text>;
}

describe('useColumn: where the column sits in the live window', () => {
  it('is the whole window on a phone: no margin, nothing to round', async () => {
    await render(<Probe />);
    expect(screen.getByTestId('probe').props.children).toBe('0/390');
  });

  it('leaves equal space each side of a 760-point column on an iPad', async () => {
    setWindow(IPAD_PORTRAIT);
    await render(<Probe />);
    expect(screen.getByTestId('probe').props.children).toBe('136/760');
  });

  it('has no margin in a window narrower than the column (a split iPad)', async () => {
    setWindow(IPAD_SPLIT);
    await render(<Probe />);
    expect(screen.getByTestId('probe').props.children).toBe('0/700');
  });

  it('follows the window when it changes, not the size read at the first render', async () => {
    const view = await render(<Probe />);
    expect(screen.getByTestId('probe').props.children).toBe('0/390');
    setWindow(IPAD_PORTRAIT);
    await view.rerender(<Probe />);
    expect(screen.getByTestId('probe').props.children).toBe('136/760');
  });
});

// The placeholder hides its content from screen readers on purpose (it announces one "Loading Home"); the test still reads it.
const HIDDEN = { includeHiddenElements: true } as const;
const hero = () => StyleSheet.flatten(screen.getByTestId('home-skeleton-hero', HIDDEN).props.style) as Record<string, unknown>;
const column = () => StyleSheet.flatten(screen.getByTestId('home-skeleton-column', HIDDEN).props.style) as Record<string, unknown>;

describe('Home loading placeholder has the shape of the loaded Home', () => {
  it('on a phone: fills the window and keeps square corners', async () => {
    await render(<HomeSkeleton />);
    expect(column()).toMatchObject({ width: '100%', maxWidth: 760 });
    expect(hero().borderTopLeftRadius).toBeUndefined();
    expect(hero().borderTopRightRadius).toBeUndefined();
  });

  it('on an iPad: one reading column with rounded top corners on the hero', async () => {
    setWindow(IPAD_PORTRAIT);
    await render(<HomeSkeleton />);
    expect(column()).toMatchObject({ width: '100%', maxWidth: 760, alignSelf: 'center' });
    expect(hero()).toMatchObject({ borderTopLeftRadius: RADII.xl, borderTopRightRadius: RADII.xl, overflow: 'hidden' });
  });

  it('keeps square corners in a window narrower than the column', async () => {
    setWindow(IPAD_SPLIT);
    await render(<HomeSkeleton />);
    expect(hero().borderTopLeftRadius).toBeUndefined();
  });
});

const when = new Date('2026-12-21T06:30:00Z');
const day = calculatePanchang(when, 28.61, 77.2, 'Asia/Kolkata');

function renderStage(extra: { roundedTop?: boolean; topInset?: number }) {
  return render(
    <PanchangHero
      phase="afternoon"
      isNight={false}
      isDark={false}
      topInset={extra.topInset ?? 47}
      roundedTop={extra.roundedTop}
      day={day}
      date={when}
      tradition="hindu"
      badgeLabel="Hindu"
      badgeAccent="#c8860a"
      locationLabel="Delhi"
      timezoneLabel="Asia/Kolkata"
      solarDay={null}
      minutes={720}
      moonPhaseFrac={0.1}
      moonPeek={false}
      playing={false}
      motion={false}
      description="Sky"
      onScrubDelta={jest.fn()}
      onTogglePlay={jest.fn()}
      onToggleMoonPeek={jest.fn()}
      onBack={jest.fn()}
      onShare={jest.fn()}
    />,
  );
}
const stage = () => StyleSheet.flatten(screen.getByTestId('panchang-stage').props.style) as Record<string, unknown>;

describe('Panchang sky stage', () => {
  it('bleeds to the top edge with square corners by default (a phone)', async () => {
    await renderStage({});
    expect(stage().borderTopLeftRadius).toBe(0);
    expect(stage().borderTopRightRadius).toBe(0);
    expect(stage().height).toBe(320 + 47);
  });

  it('rounds its top corners when it sits in a column, below the status bar the screen reserved', async () => {
    await renderStage({ roundedTop: true, topInset: 0 });
    expect(stage()).toMatchObject({ borderTopLeftRadius: RADII.xl, borderTopRightRadius: RADII.xl, overflow: 'hidden', height: 320 });
  });
});
