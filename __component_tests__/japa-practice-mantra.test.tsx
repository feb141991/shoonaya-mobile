import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { Animated, StyleSheet } from 'react-native';
import type { ComponentProps } from 'react';

import { JapaPracticeMantra, PRACTICE_MANTRA_MAX_WIDTH, PRACTICE_MANTRA_TOP } from '@/components/japa/JapaPracticeMantra';
import { JapaPracticeScreen } from '@/components/japa/JapaPracticeScreen';
import { themeColor, FEATURE_COLORS, FONTS } from '@/lib/constants';
import { getJapaSoundById } from '@/lib/japa-audio';
import { getMalaSkin } from '@/lib/mala-skins';
import { JAPA_MANTRAS } from '@/lib/traditions';

// The mantra catalogue lives beside a network loader; only the catalogue is needed here.
jest.mock('@/lib/api', () => ({ apiFetch: jest.fn() }));
// The scene artwork and its motion are not under test; they pull in images and animation loops.
jest.mock('@/components/japa/JapaSceneMotion', () => ({ SceneBackdrop: 'SceneBackdrop', StaticSceneBackdrop: 'StaticSceneBackdrop' }));
jest.mock('@/components/japa/JapaSceneSurfaces', () => ({ SceneImagePlate: 'SceneImagePlate', SceneReadabilityWash: 'SceneReadabilityWash' }));

// Counts every Text element in the rendered tree, including an empty one that getByText would never match.
function countTextNodes(node: unknown): number {
  if (!node) return 0;
  if (Array.isArray(node)) return node.reduce<number>((total, child) => total + countTextNodes(child), 0);
  const element = node as { type?: string; children?: unknown };
  return (element.type === 'Text' ? 1 : 0) + countTextNodes(element.children ?? null);
}

const mantraByKey = (key: string) => {
  const found = JAPA_MANTRAS.find((item) => item.key === key);
  if (!found) throw new Error(`no mantra ${key}`);
  return found;
};

const viewProps = (overrides: Partial<ComponentProps<typeof JapaPracticeMantra>> = {}): ComponentProps<typeof JapaPracticeMantra> => ({
  mantra: mantraByKey('om_namah_shivaya'),
  isDark: false,
  brandColor: '#d98a1d',
  textColor: '#111',
  mutedColor: '#666',
  ringCenterOffset: 12,
  ringScale: 1,
  ...overrides,
});

describe('JapaPracticeMantra', () => {
  it('shows the mantra as written and its transliteration', async () => {
    await render(<JapaPracticeMantra {...viewProps()} />);
    expect(screen.getByText('ॐ नमः शिवाय')).toBeTruthy();
    expect(screen.getByText('Om Namaḥ Śivāya')).toBeTruthy();
  });

  it('shows no blank transliteration line for a personal mantra, which has none', async () => {
    const custom = { key: 'custom', label: 'Sri Ram', devanagari: 'श्री राम', transliteration: '', meaning: 'x', tradition: 'all' as const };
    await render(<JapaPracticeMantra {...viewProps({ mantra: custom })} />);
    expect(screen.getByText('श्री राम')).toBeTruthy();
    // the script is the only Text drawn: no second, empty line under it
    expect(countTextNodes(screen.toJSON())).toBe(1);
  });

  it('renders nothing for a mantra with no text, rather than an empty box', async () => {
    await render(<JapaPracticeMantra {...viewProps({ mantra: { devanagari: '  ', transliteration: '', label: 'x' } })} />);
    expect(screen.toJSON()).toBeNull();
  });

  it('uses the Devanagari face for Devanagari and the serif face for Gurmukhi', async () => {
    await render(<JapaPracticeMantra {...viewProps()} />);
    const devanagari = StyleSheet.flatten(screen.getByText('ॐ नमः शिवाय').props.style) as { fontFamily: string };
    expect(devanagari.fontFamily).toBe(FONTS.devanagariBold);
    await render(<JapaPracticeMantra {...viewProps({ mantra: mantraByKey('waheguru') })} />);
    const gurmukhi = StyleSheet.flatten(screen.getAllByText('ਵਾਹਿਗੁਰੂ')[0].props.style) as { fontFamily: string };
    expect(gurmukhi.fontFamily).toBe(FONTS.serifBold);
  });

  it('never intercepts the tap that counts a bead, and keeps long text to two lines', async () => {
    await render(<JapaPracticeMantra {...viewProps()} />);
    const group = screen.getByLabelText('Mantra: Om Namah Shivaya');
    expect(group.props.pointerEvents).toBe('none');
    expect(screen.getByText('ॐ नमः शिवाय').props.numberOfLines).toBe(2);
    expect(screen.getByText('Om Namaḥ Śivāya').props.numberOfLines).toBe(2);
  });

  it('sits a fixed distance under the ring centre and moves with it on every screen height', async () => {
    await render(<JapaPracticeMantra {...viewProps({ ringCenterOffset: 37, ringScale: 1 })} />);
    const full = StyleSheet.flatten(screen.getByLabelText('Mantra: Om Namah Shivaya').props.style) as { marginTop: number; top: string; transform: Array<{ translateY: number }> };
    expect(full.top).toBe('50%');
    expect(full.marginTop).toBe(PRACTICE_MANTRA_TOP);
    expect(full.transform[0].translateY).toBe(37);
  });

  it('stays inside a smaller ring on a small phone, and never grows past its full size on a big one', async () => {
    await render(<JapaPracticeMantra {...viewProps({ ringScale: 0.8 })} />);
    const small = StyleSheet.flatten(screen.getByLabelText('Mantra: Om Namah Shivaya').props.style) as { marginTop: number };
    const smallCard = StyleSheet.flatten(screen.getByTestId('japa-practice-mantra-card').props.style) as { maxWidth: number };
    expect(small.marginTop).toBeCloseTo(PRACTICE_MANTRA_TOP * 0.8);
    expect(smallCard.maxWidth).toBeCloseTo(PRACTICE_MANTRA_MAX_WIDTH * 0.8);
    await render(<JapaPracticeMantra {...viewProps({ ringScale: 1.4 })} />);
    const big = StyleSheet.flatten(screen.getAllByLabelText('Mantra: Om Namah Shivaya').at(-1)?.props.style) as { marginTop: number };
    expect(big.marginTop).toBe(PRACTICE_MANTRA_TOP);
  });
});

describe('JapaPracticeMantra surface', () => {
  const card = () => StyleSheet.flatten(screen.getByTestId('japa-practice-mantra-card').props.style) as { backgroundColor: string; borderColor: string; borderRadius: number };

  it('sits on the light surface in light mode so it reads on any scene', async () => {
    await render(<JapaPracticeMantra {...viewProps({ isDark: false })} />);
    expect(card().backgroundColor).toBe(FEATURE_COLORS.japa.surfaceLight3);
    expect(card().borderColor).toBe('#d98a1d35');
  });

  it('sits on the dark surface in dark mode', async () => {
    await render(<JapaPracticeMantra {...viewProps({ isDark: true })} />);
    expect(card().backgroundColor).toBe(FEATURE_COLORS.japa.surfaceDark2);
  });
});

describe('JapaPracticeScreen shows the selected mantra', () => {
  const value = (n: number) => new Animated.Value(n).interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const screenProps = (mantra: ComponentProps<typeof JapaPracticeScreen>['mantra']): ComponentProps<typeof JapaPracticeScreen> => ({
    isDark: false,
    theme: themeColor(false),
    scene: { id: 'himalayan-dawn', name: 'Dawn', icon: 'sun', colors: ['#000', '#111', '#222'], lightColors: ['#fff', '#eee', '#ddd'] },
    reduceMotion: true,
    insets: { top: 59, bottom: 34, left: 0, right: 0 },
    ringLayout: { scale: 1, offsetY: 0, ringCenterOffset: 0 },
    count: 0,
    completedRounds: 0,
    targetRounds: 1,
    practiceTextColor: '#111',
    practiceMutedColor: '#666',
    malaSkin: getMalaSkin('default'),
    mantra,
    bloomIndex: null,
    pulseRadius: value(0),
    pulseOpacity: value(0),
    bloomRadius: value(0),
    bloomOpacity: value(0),
    tapScale: value(0),
    tapCountScale: value(0),
    tapCountTranslate: value(0),
    tapGlowOpacity: value(0),
    swayRotate: new Animated.Value(0).interpolate({ inputRange: [-1, 1], outputRange: ['-5deg', '5deg'] }),
    roundCelebrateVisible: false,
    roundOpacity: value(0),
    roundTranslate: value(0),
    activeSound: getJapaSoundById('off'),
    selectedSoundId: 'off',
    chantingMode: 'manual',
    isPaused: false,
    handsFreePace: 4,
    onIncrement: jest.fn(),
    onStopSession: jest.fn(),
    onOpenSettings: jest.fn(),
    onOpenSound: jest.fn(),
    onToggleChantingMode: jest.fn(),
    onTogglePause: jest.fn(),
    onCyclePace: jest.fn(),
  });

  it('shows the chosen mantra on the full-screen mala, with the count and no extra tap target', async () => {
    await render(<JapaPracticeScreen {...screenProps(mantraByKey('om_mani_padme_hum'))} />);
    expect(screen.getByText('ॐ मणि पद्मे हूँ')).toBeTruthy();
    expect(screen.getByText('tap anywhere to begin')).toBeTruthy();
    expect(screen.getByLabelText('Mantra: Om Mani Padme Hum').props.pointerEvents).toBe('none');
  });

  it('follows the selection: a different mantra shows a different text', async () => {
    await render(<JapaPracticeScreen {...screenProps(mantraByKey('namokar'))} />);
    expect(screen.getByText('णमोकार मंत्र')).toBeTruthy();
    expect(screen.queryByText('ॐ मणि पद्मे हूँ')).toBeNull();
  });
});
