import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import FestivalDetailScreen from '@/app/festival/[slug]';
import { FESTIVAL_CONTENT_SNAPSHOT, type FestivalContent } from '@/lib/festival-content.generated';
import { resolveFestivalText } from '@/lib/festival-content-helpers';
import { isEditorialFieldDisplayable } from '@/lib/observance-series-card-helpers';
import { getNavratriConduct, getNavratriMantra, getNavratriPujaItems } from '@/lib/navratri-content';
import { getSeriesChildContent, resolveLocalizedList } from '@/lib/observance-series-content';

// AGENTS.md sections 3 and 48. The festival screen used to show a field's raw draft whenever the page counted as publishable, even
// when that field was itself withheld (status pending_source), so a card whose summary and rituals were reviewed also showed its
// unreviewed Do's, Don'ts and puja items, and a multi-day series page showed every unreviewed list its card held. The helper's own
// tests could not see it: the fallback lived in the screen. This renders the real screen.
//
// Mocked: what a render on Node cannot run (network, route params, the reader chrome, sharing). The screen, its list logic and
// the card data are real; a few fixtures override the data for one slug each. Not covered, and not claimed: how any of it looks on
// a device, a live story from the server (it has its own text), and Android.

const mockParams: { slug: string } = { slug: '' };
let mockLanguage: 'en' | 'hi' | 'pa' = 'en';
const mockFixtures: Record<string, FestivalContent> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: () => true }),
  useFocusEffect: () => undefined,
  usePathname: () => '/festival',
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => undefined) }));
jest.mock('@/lib/api', () => ({ apiFetch: jest.fn() }));
jest.mock('@/lib/festivalOccurrence', () => ({
  fetchFestivalOccurrence: jest.fn(async () => {
    throw new Error('offline');
  }),
}));
jest.mock('@/lib/supabase', () => {
  const chain: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'order', 'limit']) chain[method] = () => chain;
  chain.maybeSingle = async () => ({ data: null, error: null });
  return { supabase: { from: () => chain } };
});
jest.mock('@/lib/i18n/LanguageContext', () => ({ useLanguage: () => ({ language: mockLanguage }) }));
jest.mock('@/lib/useReaderAppearance', () => ({
  useReaderAppearance: () => ({ paper: 'bhojpatra', ...jest.requireActual<typeof import('@/lib/readerAppearance')>('@/lib/readerAppearance').readerTheme('bhojpatra') }),
}));
jest.mock('@/components/reader/ReaderShell', () => ({ ReaderShell: ({ children }: { children?: unknown }) => children }));
jest.mock('@/components/share/ShoonayaShareCard', () => ({ ShoonayaShareCard: () => null }));
jest.mock('@/components/festivals/FestivalEmblem', () => ({ FestivalEmblem: () => null }));
jest.mock('@/lib/share-card', () => ({ shareCapturedShoonayaCard: jest.fn(async () => undefined) }));
jest.mock('@/lib/festival-content.generated', () => {
  const actual = jest.requireActual<typeof import('@/lib/festival-content.generated')>('@/lib/festival-content.generated');
  return { ...actual, lookupFestivalContent: (slug: string) => mockFixtures[slug] ?? actual.lookupFestivalContent(slug) };
});

type Field = FestivalContent['rituals'];
const SOURCE = [{ sourceName: 'A source', textName: 'A text', tier: 2, copyrightStatus: 'public_domain', usagePermitted: 'academic_citation', url: 'https://example.org' }];

function reviewedText(en: string, hi?: string) {
  return {
    value: hi ? { en, hi } : { en },
    status: 'council_reviewed_editorial',
    sourceRefs: SOURCE,
    applicability: { universal: true },
    reviewRef: 'docs/content-reviews/fixture.md',
    translationStatus: { en: 'source', hi: hi ? 'reviewed' : 'pending' },
  } as unknown as FestivalContent['significance'];
}
function reviewed(en: string[], hi?: string[]) {
  return { ...reviewedText('x'), value: hi ? { en, hi } : { en } } as unknown as Field;
}
function withheld(en: string[], hi?: string[]) {
  return {
    value: hi ? { en, hi } : { en },
    status: 'pending_source',
    sourceRefs: [],
    applicability: { universal: true },
  } as unknown as Field;
}
function card(overrides: Partial<FestivalContent>): FestivalContent {
  return {
    definitionKey: 'fixture-card',
    emoji: '🪔',
    tradition: 'hindu',
    name: reviewedText('Fixture Festival'),
    tagline: reviewedText('A fixture tagline'),
    significance: reviewedText('Reviewed significance text'),
    rituals: reviewed(['Reviewed ritual one']),
    ...overrides,
  };
}

const DRAFT = {
  dos: ['DRAFT do one', 'DRAFT do two'],
  donts: ['DRAFT dont one', 'DRAFT dont two'],
  puja: ['DRAFT puja item one', 'DRAFT puja item two'],
};

// A plain boolean, not the type guard: the guard narrows the withheld branch to `never`.
const isShown = (field: Field): boolean => isEditorialFieldDisplayable(field);

function textOf(node: unknown): string[] {
  if (node == null) return [];
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(textOf);
  return textOf((node as { children?: unknown }).children);
}
const shown = () => textOf(screen.toJSON()).join('\n');

async function open(slug: string, language: 'en' | 'hi' | 'pa' = 'en') {
  mockParams.slug = slug;
  mockLanguage = language;
  await render(<FestivalDetailScreen />);
}

beforeEach(() => {
  for (const key of Object.keys(mockFixtures)) delete mockFixtures[key];
  mockLanguage = 'en';
});

describe('a withheld list never reaches the page, even when the card is published', () => {
  it('a published card shows its reviewed summary and rituals and none of its withheld Do\'s, Don\'ts or puja items', async () => {
    mockFixtures['fixture-card'] = card({
      dos: withheld(DRAFT.dos),
      donts: withheld(DRAFT.donts),
      pujaItems: withheld(DRAFT.puja),
    });
    await open('fixture-card');
    const text = shown();
    expect(text).toContain('Reviewed significance text');
    expect(text).toContain('Reviewed ritual one');
    for (const item of [...DRAFT.dos, ...DRAFT.donts, ...DRAFT.puja]) expect(text).not.toContain(item);
    expect(screen.queryByText('Conduct')).toBeNull();
    expect(screen.queryByText('Samagri')).toBeNull();
  });

  it('a list that was reviewed still shows, next to a withheld one', async () => {
    mockFixtures['fixture-card'] = card({
      dos: reviewed(['Reviewed do one']),
      donts: withheld(DRAFT.donts),
      pujaItems: reviewed(['Reviewed puja item one']),
    });
    await open('fixture-card');
    const text = shown();
    expect(text).toContain('Reviewed do one');
    expect(text).toContain('Reviewed puja item one');
    for (const item of DRAFT.donts) expect(text).not.toContain(item);
  });

  it('the Hindi draft of a withheld list is withheld too', async () => {
    mockFixtures['fixture-card'] = card({
      dos: withheld(DRAFT.dos, ['DRAFT hindi do one']),
      donts: withheld(DRAFT.donts, ['DRAFT hindi dont one']),
      pujaItems: withheld(DRAFT.puja, ['DRAFT hindi puja one']),
    });
    await open('fixture-card', 'hi');
    const text = shown();
    for (const item of ['DRAFT hindi do one', 'DRAFT hindi dont one', 'DRAFT hindi puja one', ...DRAFT.dos]) expect(text).not.toContain(item);
  });

  it('a multi-day series page does not show the withheld rituals and lists its card holds', async () => {
    // dhanteras is a series child: its page counts as published whatever its card says.
    mockFixtures['dhanteras'] = card({
      definitionKey: 'dhanteras',
      significance: withheld(['x']) as unknown as FestivalContent['significance'],
      rituals: withheld(['DRAFT ritual one', 'DRAFT ritual two']),
      dos: withheld(DRAFT.dos),
      donts: withheld(DRAFT.donts),
      pujaItems: withheld(DRAFT.puja),
    });
    await open('dhanteras');
    const text = shown();
    for (const item of ['DRAFT ritual one', 'DRAFT ritual two', ...DRAFT.dos, ...DRAFT.donts, ...DRAFT.puja]) expect(text).not.toContain(item);
  });

  it('a series page whose card rituals are withheld shows the series day\'s own reviewed rituals instead', async () => {
    mockFixtures['dhanteras'] = card({ definitionKey: 'dhanteras', rituals: withheld(['DRAFT ritual one', 'DRAFT ritual two']) });
    const own = resolveLocalizedList(getSeriesChildContent('dhanteras')?.rituals, 'en', { tradition: 'hindu', calendarProfile: 'legacy-ujjain' });
    expect(own.length).toBeGreaterThan(0); // the series day has reviewed rituals of its own, so this test is not vacuous
    await open('dhanteras');
    const text = shown();
    for (const item of own) expect(text).toContain(item);
    expect(text).not.toContain('DRAFT ritual one');
    expect(text).not.toContain('Reviewed ritual one');
  });
});

describe('hand-written Navratri and Pitru Paksha text never stands in for what a card withholds (AGENTS.md section 49)', () => {
  it('a Navratri page whose card withholds its lists shows none of the hand-written ones', async () => {
    const conduct = getNavratriConduct('navratri-begins', 'en');
    const items = getNavratriPujaItems('navratri-begins', 'en');
    const mantra = getNavratriMantra('navratri-begins', 'en');
    expect(conduct.dos.length + conduct.donts.length + items.length).toBeGreaterThan(0); // there is hand-written text to keep out
    mockFixtures['navratri-begins'] = card({
      definitionKey: 'navratri-begins',
      dos: withheld(DRAFT.dos),
      donts: withheld(DRAFT.donts),
      pujaItems: withheld(DRAFT.puja),
    });
    await open('navratri-begins');
    const text = shown();
    expect(text).toContain('Reviewed significance text');
    for (const line of [...conduct.dos, ...conduct.donts, ...items, ...(mantra ? [mantra.sanskrit] : [])]) expect(text).not.toContain(line);
  });

  it('a Pitru Paksha page that has a card shows none of the hand-written lists or mantra', async () => {
    mockFixtures['mahalaya-amavasya'] = card({ definitionKey: 'mahalaya-amavasya', dos: withheld(DRAFT.dos), donts: withheld(DRAFT.donts), pujaItems: withheld(DRAFT.puja) });
    await open('mahalaya-amavasya');
    const text = shown();
    expect(text).toContain('Reviewed significance text');
    for (const line of [
      'Perform Tarpan in the afternoon during Kutup or Rohina Muhurta facing South',
      'Do not perform Pitru Shraddha rites during dawn, dusk, or nighttime',
      'Pure Water (Ganga Jal or well water)',
      'ॐ देवताभ्यः पितृभ्यश्च महायोगिभ्य एव च। नमः स्वाहायै स्वधायै नित्यमेव नमो नमः॥',
    ]) expect(text).not.toContain(line);
  });
});

describe('every card in the snapshot', () => {
  const withDrafts = FESTIVAL_CONTENT_SNAPSHOT.festivals.filter((f) =>
    (['rituals', 'dos', 'donts', 'pujaItems'] as const).some((key) => f[key] && !isShown(f[key] as Field) && f[key].value.en.length > 0),
  );

  it('there are cards with a withheld list, so the sweep below is not empty', () => {
    expect(withDrafts.length).toBeGreaterThan(30);
  });

  // One render per test: React's act() bookkeeping breaks when one test renders and unmounts many screens in a loop, and the later
  // renders then show nothing, which would let this sweep pass without looking.
  const cases = withDrafts.flatMap((f) => (['en', 'hi'] as const).map((language) => [f.definitionKey, language] as const));

  it.each(cases)('%s (%s) shows none of its withheld lists and every reviewed list in full', async (slug, language) => {
    const festival = FESTIVAL_CONTENT_SNAPSHOT.festivals.find((f) => f.definitionKey === slug) as FestivalContent;
    const lists = (['rituals', 'dos', 'donts', 'pujaItems'] as const).map((key) => [key, festival[key]] as const);
    const reviewedStrings = new Set<string>();
    for (const [, field] of lists) {
      if (field && isShown(field)) for (const item of [...field.value.en, ...(field.value.hi ?? [])]) reviewedStrings.add(item);
    }
    await open(slug, language);
    const text = shown();
    // The card rendered, so an empty page cannot pass for a clean one.
    expect(text.length).toBeGreaterThan(50);
    expect(text).toContain(resolveFestivalText(festival.significance, language));
    const leaks: string[] = [];
    const missing: string[] = [];
    for (const [key, field] of lists) {
      if (!field) continue;
      if (!isShown(field)) {
        for (const item of [...field.value.en, ...(field.value.hi ?? [])]) {
          if (!reviewedStrings.has(item) && text.includes(item)) leaks.push(`${key}: ${item}`);
        }
      } else if (language === 'en') {
        for (const item of field.value.en) if (!text.includes(item)) missing.push(`${key}: ${item}`);
      }
    }
    expect(leaks).toEqual([]);
    expect(missing).toEqual([]);
  });
});
