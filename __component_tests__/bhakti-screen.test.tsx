/* eslint-disable @typescript-eslint/no-require-imports -- a jest.mock factory can only reference what it requires itself */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import BhaktiScreen from '@/app/(tabs)/bhakti';
import { LOCAL_HERO_ASSETS, resolveAutoRotatedHeroTheme, setHeroPick } from '@/lib/heroPreference';

// 2026-12-29: the founder's iPad showed Bhakti as a flat page: a plain panel for a header and nothing under the cards.
// This renders the real screen as a guest and reads what is behind the header and what can be pressed at the bottom.

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  usePathname: () => '/bhakti',
  useFocusEffect: (effect: () => void) => {
    require('react').useEffect(effect, [effect]);
  },
}));

const mockIdentity = { kind: 'guest' as const };
jest.mock('@/lib/appIdentity', () => ({
  useAppIdentity: () => mockIdentity,
  captureAppIdentity: () => ({ identity: mockIdentity, isCurrent: () => true }),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/profileCache', () => ({ getProfileCacheSnapshot: () => null }));
jest.mock('@/lib/homeCache', () => ({ getHomeCacheSnapshot: () => null }));
jest.mock('@/lib/i18n/LanguageContext', () => ({ useLanguage: () => ({ language: 'en' }) }));

const LINKS = [
  ['Today’s verse, Read it with its meaning', '/shloka'],
  ['Panchang, Tithi, timings and festivals', '/panchang'],
  ['Nitya Karma, Your daily practice', '/nitya-karma'],
  ['Live Darshan, Watch from sacred places', '/live-darshan'],
] as const;

describe('Bhakti screen', () => {
  beforeEach(async () => {
    await setHeroPick(null);
    mockRouter.push.mockClear();
  });

  it('draws the tradition’s picture of the day behind the header', async () => {
    await render(<BhaktiScreen />);
    const today = resolveAutoRotatedHeroTheme('hindu');
    expect(screen.getByTestId('bhakti-backdrop').props.source).toEqual(LOCAL_HERO_ASSETS[today!.id]);
  });

  it('draws the picture the person picked on Home instead', async () => {
    // Not today's picture, on whatever date this runs: otherwise the test passes with the pick ignored.
    const today = resolveAutoRotatedHeroTheme('hindu')!.id;
    const other = today === 'krishna-cosmic-flute' ? 'shiva-sacred-fresco' : 'krishna-cosmic-flute';
    await setHeroPick({ id: other, imageUrl: 'https://example.test/picked.webp' });
    await render(<BhaktiScreen />);
    await waitFor(() => {
      expect(screen.getByTestId('bhakti-backdrop').props.source).toEqual(LOCAL_HERO_ASSETS[other]);
    });
  });

  it('leaves no empty strip above the picture', async () => {
    await render(<BhaktiScreen />);
    // The shared Screen pads its content by 16 at the top, and paddingVertical: 0 does not undo a paddingTop.
    let node = screen.getByTestId('bhakti-backdrop').parent;
    const tops: unknown[] = [];
    while (node) {
      const top = StyleSheet.flatten(node.props.style)?.paddingTop;
      if (top !== undefined) tops.push(top);
      node = node.parent;
    }
    // The last one found is the outermost, the Screen's own; the header has padding of its own inside.
    expect(tops.at(-1)).toBe(0);
  });

  it('ends with four links, each opening its screen', async () => {
    await render(<BhaktiScreen />);
    expect(screen.getByText('Continue your practice')).toBeTruthy();
    for (const [label, route] of LINKS) {
      mockRouter.push.mockClear();
      await fireEvent.press(screen.getByLabelText(label));
      expect(mockRouter.push.mock.calls).toEqual([[route]]);
    }
  });
});
