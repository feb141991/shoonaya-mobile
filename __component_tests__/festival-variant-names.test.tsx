import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import FestivalDetailScreen from '@/app/festival/[slug]';

// Origin 2026-12-14: the date chips under a festival printed the calendar's variant key ("gaudiya_iskcon: 2027-01-02").
// This renders the real screen with two dated candidates; the dates are fixtures, not calendar claims.
//
// Mocked: the occurrence and story reads, language, native share/clipboard and the reader chrome.

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: () => true }),
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: () => true },
  useFocusEffect: () => undefined,
  usePathname: () => '/festival',
  useLocalSearchParams: () => ({ slug: 'krishna-janmashtami' }),
}));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('@/lib/i18n/LanguageContext', () => ({ useLanguage: () => ({ language: 'en', setLanguage: jest.fn() }) }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('@/lib/api', () => ({ apiFetch: jest.fn() }));
jest.mock('@/lib/supabase', () => {
  const query: Record<string, unknown> = {};
  for (const name of ['select', 'eq', 'order', 'limit']) query[name] = () => query;
  query.maybeSingle = async () => ({ data: null, error: null });
  return { supabase: { from: () => query } };
});
jest.mock('@/lib/share-card', () => ({ shareCapturedShoonayaCard: jest.fn() }));
jest.mock('@/components/share/ShoonayaShareCard', () => ({ ShoonayaShareCard: () => null }));
jest.mock('@/components/festivals/FestivalEmblem', () => ({ FestivalEmblem: () => null }));
jest.mock('@/components/reader/ReaderShell', () => ({ ReaderShell: ({ children }: { children?: unknown }) => children }));
jest.mock('@/lib/festivalOccurrence', () => {
  const dated = (id: string, variantKey: string, civilDate: string, isPrimary: boolean) => ({
    id, variantKey, civilDate, date: civilDate, isPrimary, slug: 'krishna-janmashtami', status: 'resolved',
    profile: { calendar: 'legacy-ujjain', tradition: variantKey }, diagnostics: [], reasons: [], alternatives: [],
  });
  const candidates = [dated('a', 'smarta', '2027-01-01', true), dated('b', 'gaudiya_iskcon', '2027-01-02', false)];
  return { fetchFestivalOccurrence: jest.fn(async () => ({ occurrence: candidates[0], candidates, selection: 'multiple' })) };
});

describe('the Festival screen writes its date chips with names', () => {
  it('shows a tradition name, never the variant key', async () => {
    await render(<FestivalDetailScreen />);
    expect(await screen.findByText(/Gaudiya Iskcon: 2027-01-02/)).toBeTruthy();
    expect(screen.getByText(/Smarta: 2027-01-01/)).toBeTruthy();
    expect(screen.queryByText(/gaudiya_iskcon/)).toBeNull();
  });
});
