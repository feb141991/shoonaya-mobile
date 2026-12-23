/* eslint-disable @typescript-eslint/no-require-imports -- a jest.mock factory can only reference what it requires itself */
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import FestivalDetailScreen from '@/app/festival/[slug]';
import { FESTIVAL_CONTENT_SNAPSHOT, type FestivalContent } from '@/lib/festival-content.generated';
import { getNavratriConduct, getNavratriMantra, getNavratriPujaItems } from '@/lib/navratri-content';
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
  ReaderShell: ({ title, subtitle, languages, children }: { title: string; subtitle?: string; languages?: { code: string; label: string }[]; children?: unknown }) => {
    const React = require('react');
    const { Text, View } = require('react-native');
    // The language toggle is a prop of the real shell; draw its labels so a test can see which languages the screen offers.
    const toggle = (languages ?? []).map((language) => React.createElement(Text, { key: language.code }, language.label));
    return React.createElement(View, null, React.createElement(Text, null, title), subtitle ? React.createElement(Text, null, subtitle) : null, ...toggle, children);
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

const WITHHELD_TEXT_SLUG = FESTIVAL_CONTENT_SNAPSHOT.festivals
  .filter((f) => isWithheld(f.significance as unknown as Field) && isWithheld(f.tagline as unknown as Field) && strings((f.significance.value as Field['value']).en)[0] && strings((f.tagline.value as Field['value']).en)[0] && strings((f.significance.value as Field['value']).hi)[0] && strings((f.tagline.value as Field['value']).hi)[0])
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

// Hand-written Navratri and Pitru Paksha lists and mantras have no review record, so no page shows them (AGENTS.md section 49).
describe('hand-written text is withheld on pages that have no card', () => {
  const NAVRATRI_PAGE = 'navratri-day-1-shailaputri';
  const PITRU_PAGE = 'pitru-paksha-day-1';

  it('the pages have no card, which is why they reached the hand-written text', () => {
    expect(FESTIVAL_CONTENT_SNAPSHOT.festivals.some((f) => f.definitionKey === NAVRATRI_PAGE || f.definitionKey === PITRU_PAGE)).toBe(false);
  });

  it('a Navratri day page shows none of the hand-written conduct, samagri or dhyana verse, and keeps its series rituals', async () => {
    const conduct = getNavratriConduct(NAVRATRI_PAGE, 'en');
    const mantra = getNavratriMantra(NAVRATRI_PAGE, 'en');
    expect(conduct.dos.length).toBeGreaterThan(0); // there is hand-written text to keep out
    const page = await open(NAVRATRI_PAGE);
    for (const line of [...conduct.dos, ...conduct.donts, ...getNavratriPujaItems(NAVRATRI_PAGE, 'en'), ...(mantra ? [mantra.sanskrit, mantra.translation] : [])]) {
      expect(page.text).not.toContain(line);
    }
    for (const heading of LIST_HEADINGS) expect(page.text).not.toContain(heading);
    for (const ritual of seriesRituals(NAVRATRI_PAGE)) expect(page.text).toContain(ritual);
  });

  it('a Pitru Paksha day page shows none of the hand-written lists or mantra, and keeps its series rituals', async () => {
    const page = await open(PITRU_PAGE);
    for (const line of [
      'Perform Tarpan in the afternoon during Kutup or Rohina Muhurta facing South',
      'Do not perform Pitru Shraddha rites during dawn, dusk, or nighttime',
      'Pure Water (Ganga Jal or well water)',
      'ॐ देवताभ्यः पितृभ्यश्च महायोगिभ्य एव च। नमः स्वाहायै स्वधायै नित्यमेव नमो नमः॥',
    ]) expect(page.text).not.toContain(line);
    for (const heading of LIST_HEADINGS) expect(page.text).not.toContain(heading);
    for (const ritual of seriesRituals(PITRU_PAGE)) expect(page.text).toContain(ritual);
  });

  it('a Navratri group page with no Hindi or Punjabi text of its own no longer offers those toggles', async () => {
    // sharad-navratri has neither language in its reviewed content; the toggle used to appear because of the hand-written text.
    const page = await open('sharad-navratri');
    expect(page.text.size).toBeGreaterThan(5); // the page rendered; with one language left the screen draws no toggle at all
    expect(page.text.has('HI')).toBe(false);
    expect(page.text.has('PA')).toBe(false);
    const conduct = getNavratriConduct('sharad-navratri', 'en');
    for (const line of [...conduct.dos, ...conduct.donts]) expect(page.text).not.toContain(line);
  });
});

// Several published stories hold a word-for-word copy of the card's withheld ritual list, under their own approval note
// (found on the simulator, 2026-12-14). A story takes priority on screen, so it has to be checked too.
describe('a published story cannot bring back a list the card withholds', () => {
  afterEach(() => {
    mockStory.row = null;
  });

  const MARKER = 'Story significance marker';
  /** The story's tagline, shown unless a test sets its own: proof the story loaded where its description is not used. */
  const LOADED = 'Story tagline marker';
  const PUNJABI_SLOT = 'Story line in the Punjabi slot';

  type PerLanguage = string | Partial<Record<'en' | 'hi' | 'pa', string>>;
  type StoryExtras = { verse?: { original?: string; translation?: string }; significance?: PerLanguage; teaser?: PerLanguage };
  const forLanguage = (value: PerLanguage | undefined, language: 'en' | 'hi' | 'pa') => (typeof value === 'object' ? value[language] : value);
  function publishStory(slug: string, rituals: Record<'en' | 'hi' | 'pa', string[]>, extras: StoryExtras = {}) {
    mockStory.row = {
      id: 'story-version',
      version: 1,
      published_at: '2026-10-14T00:00:00Z',
      observance_definitions: { id: 'definition', slug, display_name: 'Story title', tradition: card(slug).tradition },
      observance_story_translations: LANGUAGES.map((language) => ({
        language,
        significance: forLanguage(extras.significance, language) ?? MARKER,
        teaser: forLanguage(extras.teaser, language) ?? LOADED,
        rituals: rituals[language],
        verse: extras.verse,
      })),
    };
  }

  for (const language of LANGUAGES) {
    it(`${WITHHELD_SERIES_SLUG} in ${language}: the copy is refused and the approved series rituals show`, async () => {
      const withheld = card(WITHHELD_SERIES_SLUG).rituals.value;
      publishStory(WITHHELD_SERIES_SLUG, { en: withheld.en, hi: withheld.hi!, pa: [PUNJABI_SLOT] });
      const page = await open(WITHHELD_SERIES_SLUG, language);
      expect(page.text).toContain(LOADED); // the story did load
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
    expect(page.text).toContain(LOADED);
    expect(page.text).not.toContain('A line only the story has');
    expect(page.text).not.toContain(`  ${copied}  `);
  });

  it('a copy in another language refuses the list in this one', async () => {
    // The reader is on English; only the Hindi slot repeats the card's withheld Hindi line. The English lines are the story's own.
    const copiedHindi = card(WITHHELD_SERIES_SLUG).rituals.value.hi![0];
    publishStory(WITHHELD_SERIES_SLUG, { en: ['A line only the story has'], hi: [copiedHindi], pa: [PUNJABI_SLOT] });
    const page = await open(WITHHELD_SERIES_SLUG, 'en');
    expect(page.text).toContain(LOADED);
    expect(page.text).not.toContain('A line only the story has');
  });

  it('a story with its own verse does not bring back the card\'s withheld mantra verse (section 48)', async () => {
    // The story's verse opens the mantra section, which also prints the card's Sanskrit and transliteration when the card allows them.
    const slug = WITHHELD_MANTRA_SLUG;
    const mantra = card(slug).mantra as unknown as { sanskrit: string; transliteration: string };
    publishStory(slug, { en: [], hi: [], pa: [] }, { verse: { original: 'Story verse original', translation: 'Story verse translation' } });
    const page = await open(slug);
    expect(page.text).toContain('Story verse original'); // the story's verse loaded and the mantra section is on screen
    expect(page.text).not.toContain(mantra.transliteration);
    expect(page.text).not.toContain(mantra.sanskrit);
  });

  it('a story that copies the card\'s withheld significance and tagline, in any one language, is not used for them', async () => {
    const festival = card(WITHHELD_TEXT_SLUG);
    const significanceHi = strings((festival.significance.value as Field['value']).hi)[0];
    const taglineHi = strings((festival.tagline.value as Field['value']).hi)[0];
    // The reader is on English and the story's English text is its own; only the Hindi slot repeats the card's withheld Hindi.
    publishStory(WITHHELD_TEXT_SLUG, { en: [], hi: [], pa: [] }, {
      significance: { en: 'A significance only the story has', hi: significanceHi },
      teaser: { en: 'A tagline only the story has', hi: taglineHi },
    });
    const page = await open(WITHHELD_TEXT_SLUG, 'en');
    expect(page.text).not.toContain('A significance only the story has');
    expect(page.text).not.toContain('A tagline only the story has');
    expect(page.text).not.toContain(significanceHi);
    expect(page.text).not.toContain(taglineHi);
  });

  it('a story with its own significance and tagline is shown on a card that withholds them', async () => {
    publishStory(WITHHELD_TEXT_SLUG, { en: [], hi: [], pa: [] }, { significance: 'A significance only the story has', teaser: 'A tagline only the story has' });
    const page = await open(WITHHELD_TEXT_SLUG);
    expect(page.text).toContain('A significance only the story has');
    expect(page.text).toContain('A tagline only the story has');
  });

  it('a story that copies the card\'s withheld verse is not used for it, and its own verse is', async () => {
    const mantra = card(WITHHELD_MANTRA_SLUG).mantra as unknown as { sanskrit: string; transliteration: string };
    publishStory(WITHHELD_MANTRA_SLUG, { en: [], hi: [], pa: [] }, { verse: { original: mantra.sanskrit, translation: 'Translation beside the copy' } });
    const copied = await open(WITHHELD_MANTRA_SLUG);
    expect(copied.text).toContain(MARKER);
    expect(copied.text).not.toContain(mantra.sanskrit);
    expect(copied.text).not.toContain('Translation beside the copy');
    await copied.unmount();
    publishStory(WITHHELD_MANTRA_SLUG, { en: [], hi: [], pa: [] }, { verse: { original: 'Verse only the story has', translation: 'Translation only the story has' } });
    const own = await open(WITHHELD_MANTRA_SLUG);
    expect(own.text).toContain('Verse only the story has');
    expect(own.text).toContain('Translation only the story has');
  });

  it('a story with its own ritual lines is still shown, on a withheld card and on an approved one', async () => {
    for (const slug of [WITHHELD_SERIES_SLUG, 'nirjala-ekadashi']) {
      publishStory(slug, { en: ['A line only the story has'], hi: [], pa: [] });
      const page = await open(slug);
      expect(page.text).toContain('A line only the story has');
      await page.unmount();
    }
  });

  // Card text approved on 2026-12-23 is marked `replacesStory`: an older story, approved on its own, must not take its
  // place. Found from the data, like the other slugs here.
  it('a story\'s own description does not take the place of card text approved over it', async () => {
    const festival = FESTIVAL_CONTENT_SNAPSHOT.festivals.find(
      (f) => (f.significance as { replacesStory?: boolean }).replacesStory && !isWithheld(f.significance as unknown as Field),
    )!;
    publishStory(festival.definitionKey, { en: [], hi: [], pa: [] }, { significance: 'A significance only the story has' });
    const page = await open(festival.definitionKey);
    expect(page.text).toContain(LOADED); // the story did load
    expect(page.text).toContain(festival.significance.value.en);
    expect(page.text).not.toContain('A significance only the story has');
  });

  it('a story\'s own verse does not take the place of a card verse approved over it', async () => {
    const festival = FESTIVAL_CONTENT_SNAPSHOT.festivals.find(
      (f) => (f.mantra?.translation as { replacesStory?: boolean } | undefined)?.replacesStory,
    )!;
    const mantra = festival.mantra as unknown as { sanskrit: string };
    publishStory(festival.definitionKey, { en: [], hi: [], pa: [] }, { verse: { original: 'Verse only the story has', translation: 'Translation only the story has' } });
    const page = await open(festival.definitionKey);
    expect(page.text).toContain(LOADED);
    expect(page.text).toContain(mantra.sanskrit);
    expect(page.text).not.toContain('Verse only the story has');
    expect(page.text).not.toContain('Translation only the story has');
  });

  it('a story that repeats an approved card list is shown', async () => {
    const approved = card('nirjala-ekadashi').rituals.value.en;
    publishStory('nirjala-ekadashi', { en: approved, hi: [], pa: [] });
    const page = await open('nirjala-ekadashi');
    expect(page.text).toContain(MARKER);
    for (const line of approved) expect(page.text).toContain(line);
  });
});
