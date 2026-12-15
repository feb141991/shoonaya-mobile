/* eslint-disable @typescript-eslint/no-require-imports -- a jest.mock factory can only reference what it requires itself */
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import FestivalDetailScreen from '@/app/festival/[slug]';
import { FESTIVAL_CONTENT_SNAPSHOT, type FestivalContent } from '@/lib/festival-content.generated';
import { OBSERVANCE_SERIES_CHILD_CONTENT_BY_SLUG, OBSERVANCE_SERIES_CONTENT_SNAPSHOT } from '@/lib/observance-series-content.generated';

// The festival screen must never show a list, or card text, that the content files mark as withheld or pending a source
// (AGENTS.md sections 3, 48 and 49). This renders the real screen for every festival page and reads everything on it,
// including the share card, rather than testing a helper: the defect was the screen reading `field.value` around the helper.
//
// A card's mantra verse (Sanskrit and transliteration) is covered by the same sweep: it is gated on its own translation field (section 48).
//
// Mocked: the reader chrome, the story read, the occurrence call and the other native pieces. The screen, its content
// gates and the generated content are real. Not covered, and not claimed: how any of it looks on a device.

const mockParams: { slug: string } = { slug: 'nirjala-ekadashi' };
/** The published story the screen's one read returns; none unless a test sets it. */
const mockStory: { row: unknown } = { row: null };
const mockReader: { language: 'en' | 'hi' | 'pa' } = { language: 'en' };

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/components/reader/ReaderShell', () => ({
  ReaderShell: ({ title, subtitle, children }: { title: string; subtitle?: string; children?: unknown }) => {
    const React = require('react');
    const { Text, View } = require('react-native');
    return React.createElement(View, null, React.createElement(Text, null, title), subtitle ? React.createElement(Text, null, subtitle) : null, children);
  },
}));
jest.mock('@/components/share/ShoonayaShareCard', () => ({
  ShoonayaShareCard: ({ data }: { data: Record<string, unknown> }) => {
    const React = require('react');
    const { Text, View } = require('react-native');
    return React.createElement(View, null, ...['headlineValue', 'title', 'subtitle', 'caption'].map((key) => React.createElement(Text, { key }, data[key] ?? '')));
  },
}));
jest.mock('@/components/festivals/FestivalEmblem', () => ({ FestivalEmblem: () => null }));
jest.mock('@/lib/useReaderAppearance', () => ({
  useReaderAppearance: () => ({ isDark: false, theme: require('@/lib/constants').themeColor(false) }),
}));
jest.mock('@/lib/i18n/LanguageContext', () => ({ useLanguage: () => ({ language: mockReader.language }) }));
jest.mock('@/lib/share-card', () => ({ shareCapturedShoonayaCard: jest.fn(async () => undefined) }));
jest.mock('@/lib/festivalOccurrence', () => ({
  fetchFestivalOccurrence: jest.fn(async () => ({ occurrence: null, candidates: [], selection: 'unavailable' })),
}));
jest.mock('@/lib/supabase', () => {
  const chain: Record<string, unknown> = {};
  for (const method of ['from', 'select', 'eq', 'order', 'limit']) chain[method] = () => chain;
  chain.maybeSingle = async () => ({ data: mockStory.row, error: null });
  return { supabase: chain };
});
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => undefined) }));

const CARD_FIELDS = ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'] as const;
const LANGUAGES = ['en', 'hi', 'pa'] as const;

type Field = { status: string; value: Record<string, string | string[] | undefined>; translationStatus?: Record<string, string> };

function strings(value: string | string[] | undefined): string[] {
  return value === undefined ? [] : Array.isArray(value) ? value : [value];
}

// Read the status from the data itself rather than through the app's gate, so a broken gate cannot vouch for itself.
function isWithheld(field: Field) {
  return field.status === 'pending_source' || field.status === 'withheld';
}

/** Every string some approved field holds: the card's own, plus any series text. */
const APPROVED = new Set<string>();
function approve(field: Field | undefined) {
  if (!field || isWithheld(field)) return;
  for (const lang of LANGUAGES) if (field.translationStatus?.[lang] !== 'pending') strings(field.value[lang]).forEach((text) => APPROVED.add(text));
}
for (const festival of FESTIVAL_CONTENT_SNAPSHOT.festivals) {
  for (const key of CARD_FIELDS) approve(festival[key] as Field | undefined);
}
for (const series of OBSERVANCE_SERIES_CONTENT_SNAPSHOT.series) {
  approve(series.name as unknown as Field);
  for (const child of series.children) {
    for (const key of ['canonicalTitle', 'deityOrTheme', 'rituals', 'significance'] as const) approve(child[key] as unknown as Field | undefined);
  }
}

/** What the card holds but has not cleared: withheld fields and pending translations. */
function withheldStrings(festival: FestivalContent): string[] {
  const out: string[] = [];
  for (const key of CARD_FIELDS) {
    const field = festival[key] as Field | undefined;
    if (!field || key === 'name') continue; // the name is a title; its fallbacks are listed in AGENTS.md section 49
    for (const lang of LANGUAGES) {
      if (isWithheld(field) || field.translationStatus?.[lang] === 'pending') out.push(...strings(field.value[lang]));
    }
  }
  const mantra = festival.mantra as unknown as { sanskrit: string; transliteration: string; translation: Field } | undefined;
  if (mantra && isWithheld(mantra.translation)) out.push(mantra.sanskrit, mantra.transliteration);
  return out.filter((text) => text && !APPROVED.has(text));
}

type Node = string | { children?: Node[] | null } | null;
function collect(node: Node | Node[], into: Set<string>) {
  if (node === null) return into;
  if (typeof node === 'string') return into.add(node);
  for (const child of Array.isArray(node) ? node : node.children ?? []) collect(child, into);
  return into;
}

async function open(slug: string, language: 'en' | 'hi' | 'pa' = 'en') {
  mockParams.slug = slug;
  mockReader.language = language;
  const view = await render(<FestivalDetailScreen />);
  return { text: collect(screen.toJSON() as Node, new Set<string>()), unmount: view.unmount };
}

const LIST_HEADINGS = ["Do's", "Don'ts", 'Puja Samagri & Offerings'];
const RITUALS_HEADING = 'Sacred Rituals & Vidhi';

/**
 * A page whose card withholds its rituals (in Hindi too) and whose series day has approved rituals of its own. Found from the
 * data, so approving one card moves the tests to the next, rather than leaving a test about a page that no longer applies.
 */
const WITHHELD_MANTRA_SLUG = FESTIVAL_CONTENT_SNAPSHOT.festivals
  .filter((f) => {
    const mantra = f.mantra as unknown as { sanskrit?: string; transliteration?: string; translation: Field } | undefined;
    return Boolean(mantra?.sanskrit && mantra.transliteration && isWithheld(mantra.translation) && !APPROVED.has(mantra.sanskrit) && !APPROVED.has(mantra.transliteration));
  })
  .map((f) => f.definitionKey)[0];

const WITHHELD_SERIES_SLUG = FESTIVAL_CONTENT_SNAPSHOT.festivals
  .filter((f) => (f.rituals as unknown as Field).status === 'pending_source' && f.rituals.value.hi?.length && OBSERVANCE_SERIES_CHILD_CONTENT_BY_SLUG[f.definitionKey]?.rituals)
  .map((f) => f.definitionKey)[0];

function seriesRituals(slug: string, lang: 'en' | 'hi' = 'en'): string[] {
  return OBSERVANCE_SERIES_CHILD_CONTENT_BY_SLUG[slug].rituals!.value[lang]!;
}

function card(slug: string): FestivalContent {
  return FESTIVAL_CONTENT_SNAPSHOT.festivals.find((f) => f.definitionKey === slug)!;
}

describe('no withheld festival text reaches the screen', () => {
  for (const language of ['en', 'hi'] as const) {
    it(`every festival page, in ${language}`, async () => {
      const leaks: string[] = [];
      let checked = 0;
      for (const festival of FESTIVAL_CONTENT_SNAPSHOT.festivals) {
        const forbidden = withheldStrings(festival);
        const page = await open(festival.definitionKey, language);
        for (const text of forbidden) if (page.text.has(text)) leaks.push(`${festival.definitionKey}: ${text.slice(0, 60)}`);
        checked += forbidden.length;
        await page.unmount();
      }
      expect(leaks).toEqual([]);
      expect(checked).toBeGreaterThan(1000); // the check looked for something
    }, 60_000);
  }
});

const LIST_KEYS = { dos: "Do's", donts: "Don'ts", pujaItems: 'Puja Samagri & Offerings' } as const;

describe('what an affected page shows instead', () => {
  // Read from the data, not fixed per slug: approving a card's lists changes what its page should show.
  for (const slug of ['paryushana-day-2', 'ganeshotsav-day-2', 'diwali', 'samvatsari-paryushana-ends']) {
    it(`${slug}: a withheld list is absent with its heading, an approved one is shown in full`, async () => {
      const festival = card(slug);
      const page = await open(slug);
      for (const [key, heading] of Object.entries(LIST_KEYS)) {
        const field = festival[key as keyof typeof LIST_KEYS] as unknown as (Field & { value: { en: string[] } }) | undefined;
        if (field && !isWithheld(field)) {
          for (const item of field.value.en) expect(page.text).toContain(item);
          expect(page.text).toContain(heading);
        } else {
          expect(page.text).not.toContain(heading);
        }
      }
    });
  }

  // The held Ganeshotsav days keep a withheld card and have approved rituals of their own, in both languages.
  it('a page whose card withholds its rituals shows the approved series rituals instead', async () => {
    for (const language of ['en', 'hi'] as const) {
      const page = await open(WITHHELD_SERIES_SLUG, language);
      for (const ritual of seriesRituals(WITHHELD_SERIES_SLUG, language)) expect(page.text).toContain(ritual);
      if (language === 'en') expect(page.text).toContain(RITUALS_HEADING);
      await page.unmount();
    }
  });

  it('samvatsari keeps the card\'s own approved rituals, Do\'s and Don\'ts, and drops its unapproved samagri', async () => {
    const page = await open('samvatsari-paryushana-ends');
    const festival = card('samvatsari-paryushana-ends');
    for (const item of [...festival.rituals.value.en, ...festival.dos!.value.en, ...festival.donts!.value.en]) {
      expect(page.text).toContain(item);
    }
    expect(page.text).not.toContain('Puja Samagri & Offerings');
  });

  it('an approved page still shows every list and its mantra', async () => {
    const page = await open('nirjala-ekadashi');
    const festival = card('nirjala-ekadashi');
    for (const item of [...festival.rituals.value.en, ...festival.dos!.value.en, ...festival.pujaItems!.value.en]) expect(page.text).toContain(item);
    for (const heading of LIST_HEADINGS) expect(page.text).toContain(heading);
    expect(page.text).toContain(festival.mantra!.sanskrit);
    expect(page.text).toContain(festival.mantra!.transliteration);
  });

});

// Several published stories hold a word-for-word copy of the card's withheld ritual list, under their own approval note
// (found on the simulator, 2026-12-14). A story takes priority on screen, so it has to be checked too.
describe('a published story cannot bring back a list the card withholds', () => {
  afterEach(() => {
    mockStory.row = null;
  });

  const MARKER = 'Story significance marker';
  const PUNJABI_SLOT = 'Story line in the Punjabi slot';

  function publishStory(slug: string, rituals: Record<'en' | 'hi' | 'pa', string[]>, verse?: { original: string; translation: string }) {
    mockStory.row = {
      id: 'story-version',
      version: 1,
      published_at: '2026-10-14T00:00:00Z',
      observance_definitions: { id: 'definition', slug, display_name: 'Story title', tradition: card(slug).tradition },
      observance_story_translations: LANGUAGES.map((language) => ({ language, significance: MARKER, rituals: rituals[language], verse })),
    };
  }

  for (const language of LANGUAGES) {
    it(`${WITHHELD_SERIES_SLUG} in ${language}: the copy is refused and the approved series rituals show`, async () => {
      const withheld = card(WITHHELD_SERIES_SLUG).rituals.value;
      publishStory(WITHHELD_SERIES_SLUG, { en: withheld.en, hi: withheld.hi!, pa: [PUNJABI_SLOT] });
      const page = await open(WITHHELD_SERIES_SLUG, language);
      expect(page.text).toContain(MARKER); // the story did load
      for (const line of [...withheld.en, ...withheld.hi!, PUNJABI_SLOT]) expect(page.text).not.toContain(line);
      const approved = OBSERVANCE_SERIES_CHILD_CONTENT_BY_SLUG[WITHHELD_SERIES_SLUG].rituals!.value;
      for (const ritual of (language === 'en' ? approved.en : approved[language] ?? approved.en)!) expect(page.text).toContain(ritual);
    });
  }

  it('one copied line is enough to refuse the list', async () => {
    const copied = card(WITHHELD_SERIES_SLUG).rituals.value.en[0];
    // Every language has lines of its own, so only the one copied line can be what refuses the list.
    publishStory(WITHHELD_SERIES_SLUG, { en: ['A line only the story has', `  ${copied}  `], hi: ['Another line of its own'], pa: [PUNJABI_SLOT] });
    const page = await open(WITHHELD_SERIES_SLUG);
    expect(page.text).toContain(MARKER);
    expect(page.text).not.toContain('A line only the story has');
    expect(page.text).not.toContain(`  ${copied}  `);
  });

  it('a copy in another language refuses the list in this one', async () => {
    // The reader is on English; only the Hindi slot repeats the card's withheld Hindi line. The English lines are the story's own.
    const copiedHindi = card(WITHHELD_SERIES_SLUG).rituals.value.hi![0];
    publishStory(WITHHELD_SERIES_SLUG, { en: ['A line only the story has'], hi: [copiedHindi], pa: [PUNJABI_SLOT] });
    const page = await open(WITHHELD_SERIES_SLUG, 'en');
    expect(page.text).toContain(MARKER);
    expect(page.text).not.toContain('A line only the story has');
  });

  it('a story with its own verse does not bring back the card\'s withheld mantra verse (section 48)', async () => {
    // The story's verse opens the mantra section, which also prints the card's Sanskrit and transliteration when the card allows them.
    const slug = WITHHELD_MANTRA_SLUG;
    const mantra = card(slug).mantra as unknown as { sanskrit: string; transliteration: string };
    publishStory(slug, { en: [], hi: [], pa: [] }, { original: 'Story verse original', translation: 'Story verse translation' });
    const page = await open(slug);
    expect(page.text).toContain('Story verse original'); // the story's verse loaded and the mantra section is on screen
    expect(page.text).not.toContain(mantra.transliteration);
    expect(page.text).not.toContain(mantra.sanskrit);
  });

  it('a story with its own ritual lines is still shown, on a withheld card and on an approved one', async () => {
    for (const slug of [WITHHELD_SERIES_SLUG, 'nirjala-ekadashi']) {
      publishStory(slug, { en: ['A line only the story has'], hi: [], pa: [] });
      const page = await open(slug);
      expect(page.text).toContain('A line only the story has');
      await page.unmount();
    }
  });

  it('a story that repeats an approved card list is shown', async () => {
    const approved = card('nirjala-ekadashi').rituals.value.en;
    publishStory('nirjala-ekadashi', { en: approved, hi: [], pa: [] });
    const page = await open('nirjala-ekadashi');
    expect(page.text).toContain(MARKER);
    for (const line of approved) expect(page.text).toContain(line);
  });
});
