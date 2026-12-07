import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { PanchatantraStorybookView } from '@/components/reader/PanchatantraStorybookView';

jest.mock('@/lib/useReaderAppearance', () => ({
  useReaderAppearance: () => ({ paper: 'bhojpatra', ...jest.requireActual<typeof import('@/lib/readerAppearance')>('@/lib/readerAppearance').readerTheme('bhojpatra') }),
}));
jest.mock('@/components/reader/usePagedResume', () => ({
  usePagedResume: () => ({ banner: null, startOver: jest.fn() }), PagedResumeBanner: 'PagedResumeBanner',
}));
jest.mock('@/components/reader/useNitiTreasury', () => ({
  useNitiTreasuryItem: () => ({ ready: true, saved: false, toggle: jest.fn(async () => ({ ok: true, saved: true })) }),
}));
jest.mock('@/lib/panchatantraArtwork', () => ({
  getPanchatantraSceneArtwork: (_id: string, page: number) => ({ uri: `https://example.com/scene-${page}.webp` }),
  getPanchatantraArtworkSource: () => ({ uri: 'https://example.com/story.webp' }),
  hasDedicatedSceneArtwork: () => true,
}));

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});
const story = { id: 'fixture', title: 'The Clever Rabbit', body: ['The rabbit had a plan.', 'The lion learned a lesson.'], phal: 'Think before acting.', durationMin: 2 };

describe('split Panchatantra reader retains fullscreen and spread controls', () => {
  it('opens the selected scene in the real fullscreen viewer and closes it', async () => {
    await render(<PanchatantraStorybookView katha={story} activeLanguage="en" onLanguageChange={jest.fn()} />);
    await fireEvent.press(screen.getByLabelText('Expand scene 2 artwork full screen'));
    expect(screen.getByLabelText('The Clever Rabbit scene 2 full screen')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Close full screen viewer'));
    expect(screen.queryByLabelText('The Clever Rabbit scene 2 full screen')).toBeNull();
  });
  it('keeps every scene in a distinct paging slot when the spread toggle changes', async () => {
    await render(<PanchatantraStorybookView katha={story} activeLanguage="en" onLanguageChange={jest.fn()} />);
    await fireEvent.press(screen.getByLabelText('Switch to two-page illustrated spread'));
    expect(screen.getByLabelText('Switch to vertical scroll')).toBeTruthy();
    for (const index of [0, 1]) {
      const style = StyleSheet.flatten(screen.getByTestId(`storybook-page-${index}`).props.style);
      expect(style.position).not.toBe('absolute');
      expect(style.width).toBeGreaterThan(0);
      expect(style.height).toBeGreaterThan(0);
    }
    await fireEvent.press(screen.getByLabelText('Switch to vertical scroll'));
    expect(screen.getByLabelText('Switch to two-page illustrated spread')).toBeTruthy();
  });
});
