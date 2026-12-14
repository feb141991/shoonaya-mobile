import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import VratDetailScreen from '@/app/vrat/[slug]';

// Origin 2026-12-13: the Vrat screen headed every alternative date "Alternative Traditions / Dates". The backend also lists a
// family's own way of ending a fast there ("Family custom"), so the heading has to be true for both, in each language the screen
// has. It also printed raw diagnostic codes and internal calendar names (2026-12-14). This renders the real screen with a
// canonical occurrence; the date below is a fixture, not a calendar claim.
//
// Mocked: network, identity, language, native share/capture and the three child cards that have nothing to do with the heading.

const mockOccurrenceId = '11111111-1111-4111-8111-111111111111';
const mockLanguage = { current: 'en' as 'en' | 'hi' | 'pa' };

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: () => true }),
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: () => true },
  useFocusEffect: () => undefined,
  usePathname: () => '/vrat',
  useLocalSearchParams: () => ({ slug: 'ekadashi', occurrence_id: mockOccurrenceId }),
}));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('@/lib/i18n/LanguageContext', () => ({
  useLanguage: () => ({ language: mockLanguage.current, setLanguage: jest.fn() }),
}));
jest.mock('@/lib/appIdentity', () => ({
  useAppIdentity: () => ({ kind: 'guest' }),
  getAppIdentity: () => ({ kind: 'guest' }),
  isSameAppIdentity: () => true,
}));
jest.mock('@/lib/guestSession', () => ({ isGuestMode: async () => true }));
jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
jest.mock('@/lib/share-card', () => ({ shareCapturedShoonayaCard: jest.fn() }));
jest.mock('@/components/share/ShoonayaShareCard', () => ({ ShoonayaShareCard: () => null }));
jest.mock('@/components/vrat/VratFastingCard', () => ({ VratFastingCard: () => null }));
jest.mock('@/hooks/useLinkedKatha', () => ({ useLinkedKatha: () => null }));
jest.mock('@/components/reader/ReaderShell', () => ({ ReaderShell: ({ children }: { children?: unknown }) => children }));
jest.mock('@/lib/api', () => ({
  apiFetch: jest.fn(async (url: string) => {
    if (!url.startsWith('/api/vrat/occurrence')) return { ok: false, json: async () => null };
    return {
      ok: true,
      json: async () => ({
        occurrence: {
          id: mockOccurrenceId,
          date: '2027-01-01',
          civilDate: '2027-01-01',
          status: 'resolved',
          profile: { calendar: 'legacy-ujjain', tradition: 'standard' },
          diagnostics: ['kshaya_tithi', 'unspecified_tradition_default', 'legacy_seed_corrected_20260924120000'],
          alternatives: [{
            profile: { calendar: 'legacy-ujjain', tradition: 'Family custom' },
            civilDate: '2027-01-02',
            note: 'If your family ends the fast on seeing the stars',
          }],
        },
      }),
    };
  }),
}));

describe('the Vrat screen: a true heading in each language, and names and words instead of codes', () => {
  const headings: Array<['en' | 'hi' | 'pa', string]> = [
    ['en', 'Other traditions and customs:'],
    ['hi', 'अन्य परंपराएं और रीति-रिवाज:'],
    ['pa', 'ਹੋਰ ਪਰੰਪਰਾਵਾਂ ਅਤੇ ਰੀਤੀ-ਰਿਵਾਜ:'],
  ];
  it.each(headings)('%s', async (language, heading) => {
    mockLanguage.current = language;
    await render(<VratDetailScreen />);
    expect(await screen.findByText(heading)).toBeTruthy();
    expect(screen.getByText(/Legacy Ujjain · Family custom: 2027-01-02 — If your family ends the fast on seeing the stars/)).toBeTruthy();
    expect(screen.getByText('Legacy Ujjain · Standard')).toBeTruthy();
    expect(screen.getByText(/standard Smarta guidelines/)).toBeTruthy();
    expect(screen.queryByText(/legacy-ujjain|kshaya_tithi|unspecified_tradition|legacy_seed|Profile:/)).toBeNull();
    expect(screen.queryByText(/Alternative Traditions/i)).toBeNull();
  });
});
