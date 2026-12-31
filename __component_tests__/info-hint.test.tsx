/* eslint-disable @typescript-eslint/no-require-imports -- a jest.mock factory can only reference what it requires itself */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';

import { BirthPanchangCard } from '@/components/kundali/BirthPanchangCard';
import { KulHeaderCard, type KulHeaderCardProps } from '@/components/kul/KulHeaderCard';
import { InfoButton, InfoHint } from '@/components/ui/InfoHint';
import { themeColor } from '@/lib/constants';
import { GLOSSARY } from '@/lib/glossary';

// What a person gets from the shared "i" (components/ui/InfoHint.tsx): a button they can hit (44 points, not the 20-point
// dot they see), a name a screen reader can say, and an explanation from the shared glossary that opens beside the button,
// pointing at it, or in the middle when the button's position was not read. Also the two screens that use it today: the
// Kutumb header, whose (i) was a thin pill with a 20-point-wide target, and the Kundali birth Panchang card.
//
// Mocked: what a render on Node cannot run (the colour scheme, safe areas, reduce-motion, native animation) and the screen
// position of the button, which the test hands over as `measureInWindow` would report it. Not covered, and not claimed:
// where the tip lands on a real screen, Android, dark mode or large text.

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('react-native/src/private/animated/NativeAnimatedHelper', () => {
  const actual = jest.requireActual('react-native/src/private/animated/NativeAnimatedHelper') as { default?: object };
  const helper = (actual.default ?? actual) as object;
  return { __esModule: true, ...actual, default: { ...helper, shouldUseNativeDriver: () => false } };
});
const mockReducedMotion = { current: false };
jest.mock('@/components/ui/Motion', () => ({ useReducedMotion: () => mockReducedMotion.current }));

// Where measureInWindow says the button is. null = report nothing usable (zero size). The test renderer's host views have
// no screen position, so the position is handed over as the native call would report it; the tip's own root reports (0, 0).
const mockRootOrigin = { current: { x: 0, y: 0 } };
const mockButtonRect: { current: { x: number; y: number; width: number; height: number } | null } = { current: null };

beforeEach(() => {
  mockReducedMotion.current = false;
  mockButtonRect.current = { x: 180, y: 300, width: 20, height: 20 };
  mockRootOrigin.current = { x: 0, y: 0 };
  const { View } = require('react-native');
  jest.spyOn(View.prototype, 'measureInWindow').mockImplementation(function (this: { props?: { testID?: string } }, ...args: unknown[]) {
    const done = args[0] as (x: number, y: number, w: number, h: number) => void;
    if (this.props?.testID === 'info-hint') return done(mockRootOrigin.current.x, mockRootOrigin.current.y, 390, 780);
    const rect = mockButtonRect.current;
    return rect ? done(rect.x, rect.y, rect.width, rect.height) : done(0, 0, 0, 0);
  });
});
afterEach(() => {
  jest.restoreAllMocks();
});

const hitBox = (element: { props: { style?: unknown; hitSlop?: unknown } }) => {
  const style = StyleSheet.flatten(element.props.style as never) as { width?: number; height?: number };
  const slop = element.props.hitSlop as number | { top?: number; bottom?: number; left?: number; right?: number } | undefined;
  const side = (key: 'top' | 'bottom' | 'left' | 'right') => (typeof slop === 'number' ? slop : slop?.[key] ?? 0);
  return {
    width: (style.width ?? 0) + side('left') + side('right'),
    height: (style.height ?? 0) + side('top') + side('bottom'),
  };
};

describe('the "i" button', () => {
  it('is named for what it explains and is at least 44 points to hit in both directions', async () => {
    await render(<InfoHint term="rahuKaal" isDark={false} />);
    const button = screen.getByLabelText('What is Rahu Kaal?');
    const box = hitBox(button);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  });

  it('InfoButton calls what it was given and says what it is for', async () => {
    const onPress = jest.fn();
    await render(<InfoButton isDark={false} onPress={onPress} accessibilityLabel="About Kutumb" accessibilityHint="Learn about Kutumb" />);
    await fireEvent.press(screen.getByLabelText('About Kutumb'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('About Kutumb').props.accessibilityHint).toBe('Learn about Kutumb');
  });
});

describe('the explanation', () => {
  it('shows nothing until asked, then the glossary text for that term', async () => {
    await render(<InfoHint term="rahuKaal" isDark={false} />);
    expect(screen.queryByText(GLOSSARY.rahuKaal.text)).toBeNull();
    await fireEvent.press(screen.getByLabelText('What is Rahu Kaal?'));
    expect(screen.getByText(GLOSSARY.rahuKaal.text)).toBeTruthy();
    expect(screen.getByText('Rahu Kaal')).toBeTruthy();
  });

  it('closes from the close button and from a tap anywhere else, and opens again from the start', async () => {
    await render(<InfoHint term="tithi" isDark={false} />);
    await fireEvent.press(screen.getByLabelText('What is Tithi?'));
    await fireEvent.press(screen.getByLabelText('Close explanation of Tithi'));
    expect(screen.queryByText(GLOSSARY.tithi.text)).toBeNull();

    await fireEvent.press(screen.getByLabelText('What is Tithi?'));
    expect(screen.getByText(GLOSSARY.tithi.text)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('info-hint-backdrop'));
    expect(screen.queryByText(GLOSSARY.tithi.text)).toBeNull();
  });

  it('has a close button that is at least 44 points', async () => {
    await render(<InfoHint term="tithi" isDark={false} />);
    await fireEvent.press(screen.getByLabelText('What is Tithi?'));
    const box = hitBox(screen.getByLabelText('Close explanation of Tithi'));
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  });

  it('is fully visible at once under reduce-motion, and rises in otherwise', async () => {
    await render(<InfoHint term="tithi" isDark={false} />);
    await fireEvent.press(screen.getByLabelText('What is Tithi?'));
    const opacity = () => (StyleSheet.flatten(screen.getByTestId('info-hint-card').props.style) as { opacity: number }).opacity;
    expect(opacity()).toBe(0);
    await fireEvent.press(screen.getByLabelText('Close explanation of Tithi'));

    mockReducedMotion.current = true;
    await fireEvent.press(screen.getByLabelText('What is Tithi?'));
    expect(opacity()).toBe(1);
  });

  it('points an arrow at the button when its position was read', async () => {
    await render(<InfoHint term="tithi" isDark={false} />);
    await fireEvent.press(screen.getByLabelText('What is Tithi?'));
    expect(screen.getByTestId('info-hint-arrow')).toBeTruthy();
  });

  it('takes the tip window’s own origin off the button’s reading, so the tip lands beside the button', async () => {
    // The button was read in the screen's window; the tip is drawn in a window of its own that starts 30 points further right.
    mockButtonRect.current = { x: 300, y: 300, width: 20, height: 20 };
    mockRootOrigin.current = { x: 30, y: 0 };
    await render(<InfoHint term="tithi" isDark={false} />);
    await fireEvent.press(screen.getByLabelText('What is Tithi?'));
    // The tip reads its own origin when it is laid out, as the device reports it.
    await fireEvent(screen.getByTestId('info-hint'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 780 } } });
    const card = StyleSheet.flatten(screen.getByTestId('info-hint-card').props.style) as { left: number; width: number };
    // Centred on the button: (300 - 30) + 10 - width / 2.
    expect(card.left + card.width / 2).toBeCloseTo(280, 0);
  });

  it('points no arrow when the position could not be read, and the tip still opens', async () => {
    mockButtonRect.current = null;
    await render(<InfoHint term="tithi" isDark={false} />);
    await fireEvent.press(screen.getByLabelText('What is Tithi?'));
    expect(screen.getByText(GLOSSARY.tithi.text)).toBeTruthy();
    expect(screen.queryByTestId('info-hint-arrow')).toBeNull();
  });

  it('points no arrow when the button is under the status bar or the tab bar', async () => {
    const windowHeight = Dimensions.get('window').height;
    for (const y of [0, windowHeight - 10]) {
      mockButtonRect.current = { x: 180, y, width: 20, height: 20 };
      const view = await render(<InfoHint term="tithi" isDark={false} />);
      await fireEvent.press(screen.getByLabelText('What is Tithi?'));
      expect(screen.getByText(GLOSSARY.tithi.text)).toBeTruthy();
      expect(screen.queryByTestId('info-hint-arrow')).toBeNull();
      await view.unmount();
    }
  });
});

describe('the Kutumb header', () => {
  const props = (over: Partial<KulHeaderCardProps> = {}): KulHeaderCardProps =>
    ({
      theme: themeColor(false),
      snapshot: { kul: { id: 'k1', name: 'Sharma', avatarEmoji: '🪔' }, members: [], role: 'guardian' },
      setShowInviteModal: jest.fn(),
      working: false,
      isEditingKulName: false,
      setIsEditingKulName: jest.fn(),
      editedKulName: '',
      setEditedKulName: jest.fn(),
      setShowKutumbInfo: jest.fn(),
      kul: { id: 'k1', name: 'Sharma', avatarEmoji: '🪔' },
      handleSaveKulName: jest.fn(async () => undefined),
      ...over,
    }) as unknown as KulHeaderCardProps;

  it('opens the Kutumb explanation from a 44-point target, not the 20-point dot', async () => {
    const setShowKutumbInfo = jest.fn();
    await render(<KulHeaderCard {...props({ setShowKutumbInfo })} />);
    const button = screen.getByLabelText('About Kutumb');
    const box = hitBox(button);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await fireEvent.press(button);
    expect(setShowKutumbInfo).toHaveBeenCalledWith(true);
  });
});

describe('the Kundali birth Panchang card', () => {
  const snapshot = {
    instantUtc: '1991-02-14T01:00:00.000Z',
    localDate: '1991-02-14',
    localTime: '06:30',
    timezone: 'Asia/Kolkata',
    vara: { index: 4, name: 'Guruvara' },
    tithi: { index: 30, name: 'Amavasya', paksha: 'Krishna' as const, endsAtUtc: '1991-02-14T10:00:00.000Z' },
    nakshatra: { index: 22, name: 'Dhanishtha', pada: 2, endsAtUtc: '1991-02-14T12:00:00.000Z' },
    yoga: { index: 14, name: 'Vajra', endsAtUtc: '1991-02-14T14:00:00.000Z' },
    karana: { index: 60, name: 'Nagava', endsAtUtc: '1991-02-14T08:00:00.000Z' },
    calculation: { engineVersion: '0.2.4', ayanamsa: 'lahiri' as const, precision: 'high' as const, diagnostics: [] },
  };

  it('explains each of the five limbs with the Panchang screen’s own words', async () => {
    await render(<BirthPanchangCard snapshot={snapshot as never} isDark={false} language="en" />);
    for (const [label, id] of [['Tithi', 'tithi'], ['Vara', 'vara'], ['Nakshatra', 'nakshatra'], ['Yoga', 'yoga'], ['Karana', 'karana']] as const) {
      await fireEvent.press(screen.getByLabelText(`What is ${label}?`));
      expect(screen.getByText(GLOSSARY[id].text)).toBeTruthy();
      await fireEvent.press(screen.getByLabelText(`Close explanation of ${label}`));
      expect(screen.queryByText(GLOSSARY[id].text)).toBeNull();
    }
  });

  it('offers no explanation when the card has no chart to explain', async () => {
    await render(<BirthPanchangCard snapshot={null} isDark={false} language="en" />);
    expect(screen.queryByLabelText(/^What is /)).toBeNull();
  });
});
