import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { lookupFestivalContent, FESTIVAL_CONTENT_SNAPSHOT } from '../lib/festival-content.generated';
import {
  resolveFestivalText,
  resolveFestivalList,
  isFestivalPublishable,
  resolveFestivalShareHeadline,
} from '../lib/festival-content-helpers';
import { LOCAL_HERO_ASSETS, BUNDLED_HERO_THEMES } from '../lib/heroPreference';
import approval23 from './approval-2026-12-23.json';
import approval28 from './approval-2026-12-28.json';

// Approved 2026-12-23 (backend docs/content-reviews/card-approval-2026-12-23.md): Hindi, 33 verses and 19 pages, field by
// field. The founder's approval, not a native Hindi, Sikh or Jain scholar review. The JSON is a copy of the backend's list.
const PAGES_23: Record<string, string[]> = approval23.pages;
const HINDI_23: Record<string, string[]> = approval23.hindi;
const VERSES_23 = new Set<string>([...approval23.verses, ...approval23.pageVerses]);

// Approved 2026-12-28 (backend docs/content-reviews/card-approval-2026-12-28.md): corrections to 25 Ekadashi cards after
// their stories and credits were checked against the source pages. The JSON is a copy of the backend's list.
const APPROVED_28: Record<string, string[]> = approval28.fields;
const approved28 = (key: string, field: string) => APPROVED_28[key]?.includes(field) ?? false;

const ALL_HINDU_SLUGS = [
  // Batch 1 + established
  'raksha-bandhan',
  'ganesh-chaturthi',
  'krishna-janmashtami',
  'radha-ashtami',
  'chhath-puja',
  'maha-shivaratri',
  'dhanteras',
  'naraka-chaturdashi',
  'diwali',
  'govardhan-puja',
  'bhai-dooj',
  'holi',
  'ram-navami',
  'hanuman-jayanti',
  // Batch 2
  'makar-sankranti',
  'vasant-panchami',
  'gudi-padwa',
  'ugadi',
  'akshaya-tritiya',
  'narasimha-jayanti',
  'shani-jayanti',
  'jagannath-rath-yatra',
  'nag-panchami',
  'hartalika-teej',
  'karva-chauth',
  'gita-jayanti',
  // Batch 5 Chhath & Major
  'chhath-nahay-khay',
  'chhath-kharna',
  'chhath-usha-arghya',
  'kartik-purnima',
  'vivah-panchami',
  'onam',
  // Navratris
  'chaitra-navratri-begins',
  'navratri-begins',
  'gupt-navratri-ashadha-begins',
  'gupt-navratri-magha-begins',
  // Memorial & Shrines
  'mahalaya-amavasya',
  'vat-savitri-amavasya',
  'vat-savitri-purnima',
  'chintpurni-mata-chaitra-navratri',
  'chintpurni-mata-sharad-navratri',
  // Ekadashis
  'nirjala-ekadashi',
  'vaikunta-ekadashi',
  'devshayani-ekadashi',
  'devutthana-ekadashi',
  'kamada-ekadashi',
  'amalaki-ekadashi',
  'papmochani-ekadashi',
  'apara-ekadashi',
  'kamika-ekadashi',
  'shravana-putrada-ekadashi',
  'aja-ekadashi',
  'parivartini-ekadashi',
  'rama-ekadashi',
  'utpanna-ekadashi',
  'saphala-ekadashi',
  'vijaya-ekadashi',
  'yogini-ekadashi',
  'pausha-putrada-ekadashi',
  'shattila-ekadashi',
  'jaya-ekadashi',
  'varuthini-ekadashi',
  'mohini-ekadashi',
  'indira-ekadashi',
  'papankusha-ekadashi',
  'ekadashi',
  // Periodic & Vrats
  'pradosh-vrat',
  'purnima-vrat',
  'amavasya-vrat',
  'vinayaka-chaturthi',
  'sankashti-chaturthi',
  'shravan-somvar',
  'mangala-gauri-vrat',
  // Ganeshotsav
  'ganeshotsav-day-2',
  'ganeshotsav-day-3',
  'ganeshotsav-day-4',
  'ganeshotsav-day-5',
  'ganeshotsav-day-6',
  'ganeshotsav-day-7',
  'ganeshotsav-day-8',
  'ganeshotsav-day-9',
  'ganeshotsav-day-10',
  'anant-chaturdashi-ganesh-visarjan',
];

const ALL_SIKH_SLUGS = [
  'baisakhi',
  'guru-nanak-gurpurab',
  'guru-gobind-singh-gurpurab',
  'bandhi-chhor-divas',
  'holla-mohalla',
  'lohri',
  'guru-arjan-dev-martyrdom',
  'guru-tegh-bahadur-martyrdom',
  'sahibzade-shaheedi-diwas',
  'guru-ravidas-jayanti',
  'guru-amar-das-gurpurab',
  'guru-har-krishan-gurpurab',
  'guru-ram-das-gurpurab',
];

const ALL_BUDDHIST_SLUGS = [
  'vesak-buddha-purnima',
  'asalha-puja',
  'magha-puja',
  'vassa-begins-rains-retreat',
  'pavarana-end-of-vassa',
  'kathina',
  'ullambana-ancestor-day',
  'bodhi-day',
  'parinirvana-day',
  'losar-tibetan-new-year',
  'sangha-day-loy-krathong',
];

const ALL_JAIN_SLUGS = [
  'mahavir-jayanti',
  'akshaya-tritiya-jain',
  'paryushana-parva-begins',
  'samvatsari-paryushana-ends',
  'das-lakshana-dharma-begins',
  'jain-new-year-pratipada',
  'jain-diwali-nirvana-ladnun',
  'kartik-purnima-jain',
  'paryushana-day-2',
  'paryushana-day-3',
  'paryushana-day-4',
  'paryushana-day-5',
  'paryushana-day-6',
  'paryushana-day-7',
];

const ALL_SHARED_SLUGS = [
  'guru-purnima',
];

// Festivals whose mantra is deliberately withheld (AGENTS.md section 3: unsupported or
// initiation-only content stays withheld). Ashadha Gupt Navratri's Navarna (Chamunda)
// mantra is traditionally received from one's own teacher, so the content now says
// to chant "the mantra given by one's own teacher" instead of publishing one.
// Lohri's two lines were withdrawn on 2026-12-22: they are not in Gurbani as written.
// A listed slug may have no mantra; if it has one, it is checked like any other.
const MANTRA_WITHHELD_SLUGS = new Set(['gupt-navratri-ashadha-begins', 'lohri']);

const ALL_AUTHORED_SLUGS = [
  ...ALL_HINDU_SLUGS,
  ...ALL_SIKH_SLUGS,
  ...ALL_BUDDHIST_SLUGS,
  ...ALL_JAIN_SLUGS,
  ...ALL_SHARED_SLUGS,
];

// Approved 2026-12-11 (backend docs/content-reviews/jain-festivals-2026-12-pilot.md). Only these fields
// are published; every other field of these festivals stays withheld.
const JAIN_PILOT_REVIEW_REF = 'docs/content-reviews/jain-festivals-2026-12-pilot.md';
const JAIN_PILOT_REVIEWED_FIELDS: Record<string, string[]> = {
  'samvatsari-paryushana-ends': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'paryushana-parva-begins': ['name', 'tagline', 'significance', 'rituals'],
  'kartik-purnima-jain': ['name', 'tagline', 'significance', 'rituals'],
};

// Approved 2026-12-11 (backend docs/content-reviews/sikh-gurpurabs-2026-12.md). Same rule as the Jain pilot.
const SIKH_GURPURAB_REVIEW_REF = 'docs/content-reviews/sikh-gurpurabs-2026-12.md';
const SIKH_GURPURAB_REVIEWED_FIELDS: Record<string, string[]> = {
  'guru-gobind-singh-gurpurab': ['name', 'tagline', 'significance', 'rituals'],
  'guru-ram-das-gurpurab': ['name', 'tagline', 'significance', 'rituals'],
};

// Approved 2026-12-11 (backend docs/content-reviews/non-hindu-festivals-2026-12-batch2.md).
const NON_HINDU_BATCH2_REVIEW_REF = 'docs/content-reviews/non-hindu-festivals-2026-12-batch2.md';
const NON_HINDU_BATCH2_REVIEWED_FIELDS: Record<string, string[]> = {
  'vesak-buddha-purnima': ['name', 'tagline', 'significance', 'rituals'],
  'asalha-puja': ['name', 'tagline', 'significance', 'rituals'],
  baisakhi: ['name', 'tagline', 'significance', 'rituals'],
  'guru-nanak-gurpurab': ['name', 'tagline', 'significance', 'rituals'],
  'mahavir-jayanti': ['name', 'tagline', 'significance', 'rituals'],
};

// Approved 2026-12-13 (backend docs/content-reviews/ahoi-ashtami-2026-12.md). The reviewer approved these four fields only.
const AHOI_REVIEW_REF = 'docs/content-reviews/ahoi-ashtami-2026-12.md';
const AHOI_REVIEWED_FIELDS: Record<string, string[]> = {
  'ahoi-ashtami': ['name', 'tagline', 'significance', 'rituals'],
};

// Approved 2026-12-15 in chat by the founder, on condition that the text is backed by the books
// (docs/content-reviews/card-approval-2026-12-15.md): 70 texts for 78 cards. Only these fields are published; every other
// field of these cards stays withheld, as in the pilots above. A field is listed only where the approved text has that
// line: a card whose draft had no ritual line keeps its ritual field withheld, so it is not shown. Mantras are not part of
// this approval. The name is the English name the card already had (the website titles a published guide from it); it is
// marked reviewed because the guide needs a title, and its Hindi and Gurmukhi forms stay marked pending. The founder
// approved the texts under their headings, not these names. Mirrors the backend packages/dharma-rules festival-content.test.ts; the record lives in the backend repository.
const CARD_APPROVAL_REVIEW_REF = 'docs/content-reviews/card-approval-2026-12-15.md';
const CARD_APPROVAL_REVIEWED_FIELDS: Record<string, string[]> = {
  'akshaya-tritiya': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'akshaya-tritiya-jain': ['name', 'tagline', 'significance', 'rituals'],
  'amavasya-vrat': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'anant-chaturdashi-ganesh-visarjan': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'bandhi-chhor-divas': ['name', 'tagline', 'significance', 'rituals'],
  'bhai-dooj': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'bodhi-day': ['name', 'tagline', 'significance', 'rituals'],
  'chaitra-navratri-begins': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'chhath-kharna': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'chhath-nahay-khay': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'chhath-puja': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'chhath-usha-arghya': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'chintpurni-mata-chaitra-navratri': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'chintpurni-mata-sharad-navratri': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'das-lakshana-dharma-begins': ['name', 'tagline', 'significance'],
  dhanteras: ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  diwali: ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'ganesh-chaturthi': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'govardhan-puja': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'gudi-padwa': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'gupt-navratri-ashadha-begins': ['name', 'tagline', 'significance', 'rituals'],
  'gupt-navratri-magha-begins': ['name', 'tagline', 'significance', 'rituals'],
  'guru-amar-das-gurpurab': ['name', 'tagline', 'significance', 'rituals'],
  'guru-arjan-dev-martyrdom': ['name', 'tagline', 'significance', 'rituals'],
  'guru-har-krishan-gurpurab': ['name', 'tagline', 'significance', 'rituals'],
  'guru-purnima': ['name', 'tagline', 'significance', 'rituals', 'dos'],
  'guru-ravidas-jayanti': ['name', 'tagline', 'significance'],
  'guru-tegh-bahadur-martyrdom': ['name', 'tagline', 'significance', 'rituals'],
  'hanuman-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'hartalika-teej': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  holi: ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'holla-mohalla': ['name', 'tagline', 'significance', 'rituals'],
  'jagannath-rath-yatra': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'jain-diwali-nirvana-ladnun': ['name', 'tagline', 'significance', 'rituals'],
  'jain-new-year-pratipada': ['name', 'tagline', 'significance'],
  'kartik-purnima': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'karva-chauth': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  kathina: ['name', 'tagline', 'significance', 'rituals'],
  'krishna-janmashtami': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  lohri: ['name', 'tagline', 'significance', 'rituals'],
  'losar-tibetan-new-year': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'magha-puja': ['name', 'tagline', 'significance', 'rituals'],
  'maha-shivaratri': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'mahalaya-amavasya': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'makar-sankranti': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'mangala-gauri-vrat': ['name', 'tagline', 'significance', 'rituals'],
  'mokshada-ekadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'nag-panchami': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'naraka-chaturdashi': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'narasimha-jayanti': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'navratri-begins': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'parinirvana-day': ['name', 'tagline', 'significance', 'rituals'],
  'paryushana-day-2': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'paryushana-day-3': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'paryushana-day-4': ['name', 'tagline', 'significance', 'rituals'],
  'paryushana-day-5': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'paryushana-day-6': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'paryushana-day-7': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts'],
  'pavarana-end-of-vassa': ['name', 'tagline', 'significance', 'rituals'],
  'pradosh-vrat': ['name', 'tagline', 'significance', 'rituals'],
  'purnima-vrat': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'radha-ashtami': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'raksha-bandhan': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'ram-navami': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'rangwali-holi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'sahibzade-elder-shaheedi-diwas': ['name', 'tagline', 'significance', 'rituals'],
  'sahibzade-shaheedi-diwas': ['name', 'tagline', 'significance', 'rituals'],
  'sahibzade-younger-shaheedi-diwas': ['name', 'tagline', 'significance', 'rituals'],
  'sangha-day-loy-krathong': ['name', 'tagline', 'significance', 'rituals'],
  'sankashti-chaturthi': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'shravan-somvar': ['name', 'tagline', 'significance', 'rituals'],
  ugadi: ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'ullambana-ancestor-day': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'vasant-panchami': ['name', 'tagline', 'significance', 'rituals'],
  'vassa-begins-rains-retreat': ['name', 'tagline', 'significance', 'rituals'],
  'vat-savitri-amavasya': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'vat-savitri-purnima': ['name', 'tagline', 'significance', 'rituals', 'dos', 'pujaItems'],
  'vinayaka-chaturthi': ['name', 'tagline', 'significance', 'rituals', 'dos'],
  'vivah-panchami': ['name', 'tagline', 'significance', 'rituals', 'dos'],
};

// Approved 2026-12-21 in chat by the founder, group by group, with the Hindi approved on 2026-12-22 (record:
// docs/content-reviews/card-approval-2026-12-21.md in the backend repository): a card for each observance that had a date
// rule and no text. Only these fields are published, in English and Hindi; a field not listed stays withheld. No mantra.
// Mirrors the backend packages/dharma-rules festival-content.test.ts.
const DATED_CARDS_REVIEW_REF = 'docs/content-reviews/card-approval-2026-12-21.md';
const DATED_CARDS_REVIEWED_FIELDS: Record<string, string[]> = {
  'amla-navami': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'ananga-trayodashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'ashtaka-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'ashtami-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'bhishma-panchaka': ['name', 'tagline', 'significance', 'rituals'],
  'bhishmashtami': ['name', 'tagline', 'significance', 'rituals'],
  'buddha-avatar-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'champa-shashthi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'chandra-grahan': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'chaturdashi-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'chaturmasya-ends': ['name', 'tagline', 'significance', 'rituals'],
  'chaturthi-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'damanotsava': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'dashami-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'datta-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'dauhitra-shraddha': ['name', 'tagline', 'significance', 'rituals'],
  'dhanu-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'dvadashi-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'dvitiya-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'ekadashi-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'ganesh-jayanti': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'ganga-dashahara': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'govatsa-dvadashi': ['name', 'tagline', 'significance', 'rituals', 'donts', 'pujaItems'],
  'jaya-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'jayanti-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'kalashtami': ['name', 'tagline', 'significance', 'rituals'],
  'kalki-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'kanya-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'kapila-shashthi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'karka-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'kumbha-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'kurma-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'lalita-panchami': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'matsya-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'meena-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'mesha-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'mithuna-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'navami-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'pakshavardhini-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'panchami-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'papanashini-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'parashurama-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'patrika-puja': ['name', 'tagline', 'significance', 'rituals'],
  'pratipada-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'rambha-tritiya': ['name', 'tagline', 'significance', 'rituals'],
  'ratha-saptami': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'rishi-panchami': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'saptami-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'saraswati-avahan': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'saraswati-balidan': ['name', 'tagline', 'significance', 'rituals'],
  'saraswati-puja': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'saraswati-visarjan': ['name', 'tagline', 'significance', 'rituals'],
  'sharad-purnima': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'shashthi-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'shiva-pavitraropana': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'shravana-dvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'simha-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'surya-grahan': ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'],
  'surya-shashthi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'trayodashi-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'trisprisha-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'tritiya-shraddha': ['name', 'tagline', 'significance', 'rituals', 'donts'],
  'tula-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'unmilani-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'upakarma-rigveda': ['name', 'tagline', 'significance', 'rituals'],
  'upakarma-yajurveda': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'vaikuntha-chaturdashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'vamana-jayanti': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'vanjuli-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'varaha-jayanti': ['name', 'tagline', 'significance', 'rituals'],
  'vijaya-mahadvadashi': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'vishnu-pavitraropana': ['name', 'tagline', 'significance', 'rituals', 'pujaItems'],
  'vrishabha-sankranti': ['name', 'tagline', 'significance', 'rituals'],
  'vrishchika-sankranti': ['name', 'tagline', 'significance', 'rituals'],
};

// Not part of the 15 December approval, whatever a later edit does: these texts rest on custom with no book.
const CARD_APPROVAL_HELD = [
  'shani-jayanti',
  'onam',
  'gita-jayanti',
  'vaikunta-ekadashi-dhanurmasa',
  'padmini-ekadashi',
  'parama-ekadashi',
  ...Array.from({ length: 9 }, (_, i) => `ganeshotsav-day-${i + 2}`),
];

const reviewRefFor = (slug: string): string =>
  DATED_CARDS_REVIEWED_FIELDS[slug]
    ? DATED_CARDS_REVIEW_REF
    : AHOI_REVIEWED_FIELDS[slug]
    ? AHOI_REVIEW_REF
    : JAIN_PILOT_REVIEWED_FIELDS[slug]
      ? JAIN_PILOT_REVIEW_REF
      : SIKH_GURPURAB_REVIEWED_FIELDS[slug]
        ? SIKH_GURPURAB_REVIEW_REF
        : CARD_APPROVAL_REVIEWED_FIELDS[slug]
          ? CARD_APPROVAL_REVIEW_REF
          : NON_HINDU_BATCH2_REVIEW_REF;

describe('Batch 1, 2, 3, 4 & 5 Festival Content & Hero Integration Suite', () => {
  it('contains all 203 authored festival entries in snapshot', () => {
    assert.equal(FESTIVAL_CONTENT_SNAPSHOT.festivals.length, 203);
    for (const slug of ALL_HINDU_SLUGS) {
      const festival = lookupFestivalContent(slug);
      assert.ok(festival, `Expected festival content for "${slug}"`);
      assert.equal(festival.definitionKey, slug);
      assert.equal(festival.tradition, 'hindu');
      assert.ok(festival.emoji.length > 0);
    }
    for (const slug of ALL_SIKH_SLUGS) {
      const festival = lookupFestivalContent(slug);
      assert.ok(festival, `Expected festival content for "${slug}"`);
      assert.equal(festival.definitionKey, slug);
      assert.equal(festival.tradition, 'sikh');
      assert.ok(festival.emoji.length > 0);
      assert.ok(festival.name.value.pa && festival.name.value.pa.length > 0, `Missing Gurmukhi draft name for ${slug}`);
    }
    for (const slug of ALL_BUDDHIST_SLUGS) {
      const festival = lookupFestivalContent(slug);
      assert.ok(festival, `Expected festival content for "${slug}"`);
      assert.equal(festival.definitionKey, slug);
      assert.equal(festival.tradition, 'buddhist');
      assert.ok(festival.emoji.length > 0);
    }
    for (const slug of ALL_JAIN_SLUGS) {
      const festival = lookupFestivalContent(slug);
      assert.ok(festival, `Expected festival content for "${slug}"`);
      assert.equal(festival.definitionKey, slug);
      assert.equal(festival.tradition, 'jain');
      assert.ok(festival.emoji.length > 0);
    }
    for (const slug of ALL_SHARED_SLUGS) {
      const festival = lookupFestivalContent(slug);
      assert.ok(festival, `Expected festival content for "${slug}"`);
      assert.equal(festival.definitionKey, slug);
      assert.equal(festival.tradition, 'all');
      assert.ok(festival.emoji.length > 0);
    }
  });

  it('retains bilingual drafts, verifying council-reviewed Ekadashis for app display while withholding pending drafts', () => {
    for (const slug of ALL_AUTHORED_SLUGS) {
      const festival = lookupFestivalContent(slug)!;
      assert.ok(festival.name.value.en.length > 0, `Missing EN draft name for ${slug}`);
      const jainReviewed =
        JAIN_PILOT_REVIEWED_FIELDS[slug] ??
        SIKH_GURPURAB_REVIEWED_FIELDS[slug] ??
        NON_HINDU_BATCH2_REVIEWED_FIELDS[slug] ??
        CARD_APPROVAL_REVIEWED_FIELDS[slug];
      const rewritten = PAGES_23[slug] ?? [];
      if (!jainReviewed && !rewritten.includes('name')) {
        assert.ok(festival.name.value.hi && festival.name.value.hi.length > 0, `Missing HI draft name for ${slug}`);
      }
      assert.ok(festival.significance.value.en.length > 20, `Significance EN draft too short for ${slug}`);
      // A reviewed ritual list is the approved text, however many lines it has; a withheld draft is checked as before.
      assert.ok(
        festival.rituals.value.en.length >= (jainReviewed?.includes('rituals') || rewritten.includes('rituals') ? 1 : 3),
        `Expected EN rituals for ${slug}`,
      );

      const isEkadashi = slug.includes('ekadashi') && !PAGES_23[slug];

      for (const [fieldName, field] of Object.entries({
        name: festival.name,
        tagline: festival.tagline,
        significance: festival.significance,
        rituals: festival.rituals,
        dos: festival.dos,
        donts: festival.donts,
        pujaItems: festival.pujaItems,
      })) {
        assert.ok(field, `Missing ${fieldName} draft for ${slug}`);
        if (rewritten.includes(fieldName)) continue; // approved 23 December: its own test below
        if (isEkadashi) {
          assert.equal(field.status, 'council_reviewed_editorial', `${slug}.${fieldName} should be council reviewed`);
          // The do's, don'ts and puja items are household custom: the Padma Purana chapter once credited on them does
          // not give those lists. The Vaikuntha card's name and rituals credited a chapter that has neither. Those
          // carry no credit, and a Padma Purana credit must not come back to them without the page being read.
          // 2026-12-28: the Devutthana list holds the Tulsi wedding, which the credited chapter does not give.
          const uncredited = ['dos', 'donts', 'pujaItems'].includes(fieldName)
            || (slug === 'vaikunta-ekadashi' && (fieldName === 'name' || fieldName === 'rituals'))
            || (slug === 'devutthana-ekadashi' && fieldName === 'rituals');
          if (uncredited) {
            assert.deepEqual(field.sourceRefs, [], `${slug}.${fieldName} carries a credit for a list nobody checked`);
          } else {
            assert.ok(field.sourceRefs.length > 0, `${slug}.${fieldName} missing source metadata`);
          }
          const record = approved28(slug, fieldName) ? approval28.record : 'docs/content-reviews/ekadashi-series-2026-v1.md';
          assert.equal(field.reviewRef, record, `${slug}.${fieldName} missing reviewRef`);
        } else if (jainReviewed?.includes(fieldName)) {
          assert.equal(field.status, 'council_reviewed_editorial', `${slug}.${fieldName} should be council reviewed`);
          assert.ok(field.sourceRefs.length > 0, `${slug}.${fieldName} missing source metadata`);
          assert.equal(field.reviewRef, reviewRefFor(slug), `${slug}.${fieldName} missing reviewRef`);
          const hindi = HINDI_23[slug]?.includes(fieldName) ? 'reviewed_translation' : 'pending';
          assert.equal(field.translationStatus?.hi, hindi, `${slug}.${fieldName} must not show an unreviewed Hindi translation`);
          if ((field.value as { pa?: unknown }).pa) {
            assert.equal(field.translationStatus?.pa, 'pending', `${slug}.${fieldName} must not show an unchecked Gurmukhi name`);
          }
        } else {
          assert.equal(field.status, 'pending_source', `${slug}.${fieldName} must remain withheld`);
          assert.deepEqual(field.sourceRefs, [], `${slug}.${fieldName} carries unverified source metadata`);
          assert.equal(field.reviewRef, undefined, `${slug}.${fieldName} carries an unsupported review claim`);
        }
      }

      // A card is shown only when its significance and its rituals are both reviewed. A card approved without a
      // ritual line (three of the 15 December cards) keeps its reviewed name, tagline and significance but is not shown.
      const reviewedField = (fieldName: string) =>
        isEkadashi || Boolean(jainReviewed?.includes(fieldName)) || rewritten.includes(fieldName);
      const published = reviewedField('significance') && reviewedField('rituals');

      assert.equal(resolveFestivalText(festival.name, 'en').length > 0, reviewedField('name'), `${slug} name visibility`);
      assert.equal(resolveFestivalText(festival.significance, 'hi').length > 0, reviewedField('significance'), `${slug} significance visibility`);
      assert.equal(resolveFestivalList(festival.rituals, 'en').length > 0, reviewedField('rituals'), `${slug} rituals visibility`);
      assert.equal(isFestivalPublishable(festival), published, `Festival ${slug} publishable state`);
      if (published) {
        assert.ok(resolveFestivalList(festival.rituals, 'en').length >= 1, `${slug} failed to resolve rituals`);
      } else {
        assert.equal(resolveFestivalShareHeadline({
          publishable: isFestivalPublishable(festival),
          mantraText: festival.mantra?.sanskrit,
          mantraTranslation: festival.mantra ? resolveFestivalText(festival.mantra.translation, 'en') : '',
          tagline: resolveFestivalText(festival.tagline, 'en'),
        }), '', `${slug} leaked pending content into a share card`);
      }
    }
  });

  it('retains structurally complete mantra drafts, verified for Ekadashis and gated for others', () => {
    for (const slug of ALL_AUTHORED_SLUGS) {
      const festival = lookupFestivalContent(slug)!;
      if (!festival.mantra && MANTRA_WITHHELD_SLUGS.has(slug)) continue;
      assert.ok(festival.mantra, `Expected mantra for ${slug}`);
      assert.ok(festival.mantra.sanskrit.length > 5, `Mantra text too short for ${slug}`);
      assert.ok(festival.mantra.transliteration.length > 5, `Transliteration too short for ${slug}`);

      const transEn = resolveFestivalText(festival.mantra.translation, 'en');
      const transHi = resolveFestivalText(festival.mantra.translation, 'hi');
      const isEkadashi = slug.includes('ekadashi');

      if (VERSES_23.has(slug)) {
        const translation = festival.mantra.translation as typeof festival.mantra.translation & { replacesStory?: boolean };
        assert.equal(translation.status, 'council_reviewed_editorial', `${slug} mantra`);
        assert.equal(translation.reviewRef, approval23.record, `${slug} mantra reviewRef`);
        assert.equal(translation.replacesStory, true, `${slug}: a story's verse must not take this one's place`);
        assert.ok(transEn.length > 0, `${slug} missing EN mantra translation`);
        assert.ok(transHi.length > 0, `${slug} missing HI mantra translation`);
      } else if (isEkadashi) {
        assert.equal(festival.mantra.translation.status, 'council_reviewed_editorial', `${slug} mantra should be council reviewed`);
        // A verse carries a book credit only when it was read there (card-verse check, 2026-12-22):
        // none of the 25 shown verses was in the chapter it had been credited to.
        const credited = slug === 'devshayani-ekadashi' ? ['Adhyaya 64, verse 15'] : [];
        assert.deepEqual(
          festival.mantra.translation.sourceRefs.map((ref) => ref.pageOrSection),
          credited,
          `${slug} mantra credit`,
        );
        assert.equal(festival.mantra.translation.reviewRef, 'docs/content-reviews/ekadashi-series-2026-v1.md', `${slug} mantra missing reviewRef`);
        assert.ok(transEn.length > 0, `Ekadashi ${slug} missing EN mantra translation`);
        assert.ok(transHi.length > 0, `Ekadashi ${slug} missing HI mantra translation`);
      } else {
        assert.equal(festival.mantra.translation.status, 'pending_source', `${slug} mantra must remain withheld`);
        assert.deepEqual(festival.mantra.translation.sourceRefs, [], `${slug} mantra carries unverified source metadata`);
        assert.equal(festival.mantra.translation.reviewRef, undefined, `${slug} mantra carries an unsupported review claim`);
        assert.equal(transEn, '', `Unreviewed EN mantra leaked for ${slug}`);
        assert.equal(transHi, '', `Unreviewed HI mantra leaked for ${slug}`);
      }
    }
  });

  it('the 15 December card approval covers exactly its cards and fields, and nothing held', () => {
    const keys = Object.keys(CARD_APPROVAL_REVIEWED_FIELDS);
    assert.equal(keys.length, 79);

    // No card is claimed by two batches (two review refs on one card).
    const others = [JAIN_PILOT_REVIEWED_FIELDS, SIKH_GURPURAB_REVIEWED_FIELDS, NON_HINDU_BATCH2_REVIEWED_FIELDS, AHOI_REVIEWED_FIELDS, DATED_CARDS_REVIEWED_FIELDS];
    for (const key of keys) {
      assert.ok(!others.some((o) => key in o), `${key} is in two review batches`);
      assert.ok(lookupFestivalContent(key), `${key} has no card`);
    }

    // Held texts are not in the batch and carry no reviewed field.
    // Six texts rest on custom with no book, plus Ganeshotsav days 2 to 10; the list may not quietly shrink.
    assert.equal(CARD_APPROVAL_HELD.length, 15);
    for (const key of CARD_APPROVAL_HELD) {
      assert.ok(!(key in CARD_APPROVAL_REVIEWED_FIELDS), `${key} must stay out of the approved batch`);
      const card = lookupFestivalContent(key);
      if (!card) continue;
      for (const fieldName of ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'] as const) {
        if (PAGES_23[key]?.includes(fieldName)) continue; // written again from sources and approved 23 December
        assert.equal(card[fieldName]?.status, 'pending_source', `${key}.${fieldName} is held`);
      }
    }

    // Every approved field is council reviewed with this record, shows English only, and says where it came from.
    for (const key of keys) {
      const card = lookupFestivalContent(key)!;
      const fields = CARD_APPROVAL_REVIEWED_FIELDS[key];
      for (const required of ['name', 'tagline', 'significance']) {
        assert.ok(fields.includes(required), `${key} lists no ${required}`);
      }
      for (const fieldName of fields as ('name' | 'tagline' | 'significance' | 'rituals' | 'dos' | 'donts' | 'pujaItems')[]) {
        const field = card[fieldName]!;
        if (PAGES_23[key]?.includes(fieldName)) continue; // replaced on 23 December
        const hindi23 = HINDI_23[key]?.includes(fieldName) ?? false;
        assert.equal(field.status, 'council_reviewed_editorial', `${key}.${fieldName}`);
        assert.equal(field.reviewRef, CARD_APPROVAL_REVIEW_REF, `${key}.${fieldName} reviewRef`);
        assert.deepEqual(field.applicability, { universal: true }, `${key}.${fieldName} applicability`);
        const value = field.value as { en?: unknown; hi?: unknown; pa?: unknown };
        if (fieldName === 'name') {
          // The card's own name: English, with any Hindi or Gurmukhi form it already had, both pending.
          assert.ok(typeof value.en === 'string' && value.en.trim().length > 2, `${key}.name English`);
          assert.ok(Object.keys(value).every((k) => ['en', 'hi', 'pa'].includes(k)), `${key}.name has an unknown language`);
          if (value.pa) assert.equal(field.translationStatus?.pa, 'pending', `${key}.name Gurmukhi`);
        } else {
          // Hindi added on 22 December is stored but not shown (translationStatus below) until it is approved.
          assert.deepEqual(Object.keys(value).filter((k) => k !== 'hi'), ['en'], `${key}.${fieldName} languages`);
          if (Array.isArray(value.en) && value.hi) {
            assert.equal((value.hi as string[]).length, value.en.length, `${key}.${fieldName} Hindi list length`);
          }
        }
        assert.equal(field.translationStatus?.hi, hindi23 ? 'reviewed_translation' : 'pending', `${key}.${fieldName} Hindi`);
        assert.ok(field.sourceRefs.length > 0, `${key}.${fieldName} sources`);
        for (const source of field.sourceRefs as { sourceName?: string; tier?: number; url?: string; copyrightStatus?: string; usagePermitted?: string }[]) {
          assert.ok(source.sourceName, `${key}.${fieldName} source name`);
          assert.match(source.url ?? '', /^https:\/\//, `${key}.${fieldName} source link`);
          assert.ok([1, 2, 3, 4, 5].includes(source.tier as number), `${key}.${fieldName} source tier`);
          assert.ok(source.copyrightStatus, `${key}.${fieldName} rights status`);
          assert.ok(source.usagePermitted, `${key}.${fieldName} usage`);
        }
        // A list is a list, a line is a line, and neither is empty.
        if (Array.isArray(value.en)) {
          assert.ok(value.en.length > 0, `${key}.${fieldName} is empty`);
          for (const line of value.en as string[]) assert.ok(line.trim().length > 0, `${key}.${fieldName} has an empty line`);
        } else {
          assert.ok(typeof value.en === 'string' && value.en.trim().length > 2, `${key}.${fieldName} is empty`);
        }
      }
      // Mantras are not part of this approval: the verse and its translation stay withheld.
      if (card.mantra && !VERSES_23.has(key)) assert.equal(card.mantra.translation.status, 'pending_source', `${key} mantra`);
    }

    // Exactly these three approved cards have no ritual line, so they are not shown (the screen needs both).
    const hidden = keys.filter((k) => !isFestivalPublishable(lookupFestivalContent(k)!)).sort();
    assert.deepEqual(hidden, ['das-lakshana-dharma-begins', 'guru-ravidas-jayanti', 'jain-new-year-pratipada']);
  });

  it('the 74 dated cards show exactly their approved fields, in English and in the approved Hindi', () => {
    const keys = Object.keys(DATED_CARDS_REVIEWED_FIELDS);
    assert.equal(keys.length, 74);

    for (const key of keys) {
      const card = lookupFestivalContent(key)!;
      assert.ok(card, `${key} has no card`);
      const fields = DATED_CARDS_REVIEWED_FIELDS[key];
      for (const fieldName of ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'] as const) {
        const field = card[fieldName];
        const isList = fieldName === 'rituals' || fieldName === 'dos' || fieldName === 'donts' || fieldName === 'pujaItems';
        const shown = (lang: 'en' | 'hi') =>
          isList
            ? resolveFestivalList(field as typeof card.rituals, lang)
            : [resolveFestivalText(field as typeof card.name, lang)].filter(Boolean);
        if (!fields.includes(fieldName)) {
          assert.deepEqual(shown('en'), [], `${key}.${fieldName} is not approved`);
          assert.deepEqual(shown('hi'), [], `${key}.${fieldName} is not approved (Hindi)`);
          continue;
        }
        assert.equal(field!.status, 'council_reviewed_editorial', `${key}.${fieldName}`);
        assert.equal(field!.reviewRef, DATED_CARDS_REVIEW_REF, `${key}.${fieldName} reviewRef`);
        assert.ok(field!.sourceRefs.length > 0, `${key}.${fieldName} sources`);
        assert.equal(field!.translationStatus?.hi, 'reviewed_translation', `${key}.${fieldName} Hindi`);
        const english = shown('en');
        const hindi = shown('hi');
        assert.ok(english.length > 0, `${key}.${fieldName} shows no English`);
        assert.equal(hindi.length, english.length, `${key}.${fieldName} Hindi has a different number of lines`);
        for (const line of hindi) assert.match(line, /[\u0900-\u097F]/, `${key}.${fieldName} Hindi is not in Devanagari`);
      }
      assert.equal(card.mantra, undefined, `${key} has no approved mantra`);
      assert.equal(isFestivalPublishable(card), true, `${key} would not be shown`);
    }
  });

  it('Ahoi Ashtami shows only the four fields its reviewer approved', () => {
    const card = lookupFestivalContent('ahoi-ashtami')!;
    assert.ok(card, 'ahoi-ashtami card is missing from the snapshot');
    for (const fieldName of AHOI_REVIEWED_FIELDS['ahoi-ashtami'] as ('name' | 'tagline' | 'significance' | 'rituals')[]) {
      assert.equal(card[fieldName].status, 'council_reviewed_editorial', `ahoi-ashtami.${fieldName}`);
      assert.equal(card[fieldName].reviewRef, AHOI_REVIEW_REF, `ahoi-ashtami.${fieldName} reviewRef`);
      assert.ok(card[fieldName].sourceRefs.length > 0, `ahoi-ashtami.${fieldName} sources`);
      const hindi = HINDI_23['ahoi-ashtami']?.includes(fieldName) ? 'reviewed_translation' : 'pending';
      assert.equal(card[fieldName].translationStatus?.hi, hindi, `ahoi-ashtami.${fieldName} Hindi`);
    }
    for (const fieldName of ['dos', 'donts', 'pujaItems'] as const) {
      assert.equal(card[fieldName]?.status, 'pending_source', `ahoi-ashtami.${fieldName} must stay withheld`);
    }
    assert.equal(isFestivalPublishable(card), true);
  });

  it('the 23 December approval covers exactly its pages, verses and Hindi', () => {
    assert.equal(Object.keys(PAGES_23).length, 19);
    assert.equal(Object.keys(HINDI_23).length, 90);
    assert.equal(approval23.verses.length, 51);
    type Field = {
      status: string; reviewRef?: string; replacesStory?: boolean; sourceRefs: unknown[];
      value: { en: string | string[]; hi?: string | string[] }; translationStatus?: { en?: string; hi?: string };
    };
    const fieldOf = (key: string, name: string) => (lookupFestivalContent(key) as unknown as Record<string, Field>)[name];

    for (const [key, fields] of Object.entries(PAGES_23)) {
      assert.ok(fields.includes('significance'), `${key} has no description`);
      for (const name of fields) {
        const field = fieldOf(key, name);
        assert.equal(field.status, 'council_reviewed_editorial', `${key}.${name}`);
        assert.equal(field.reviewRef, approved28(key, name) ? approval28.record : approval23.record, `${key}.${name}`);
        assert.equal(field.translationStatus?.hi, 'pending', `${key}.${name} Hindi`);
        assert.deepEqual(Object.keys(field.value), ['en'], `${key}.${name}: old Hindi must not stay under new English`);
        assert.ok(field.sourceRefs.length > 0, `${key}.${name} sources`);
      }
      assert.equal(fieldOf(key, 'significance').replacesStory, true, `${key}: a story must not take this text's place`);
    }
    for (const [key, fields] of Object.entries(HINDI_23)) {
      for (const name of fields) {
        const field = fieldOf(key, name);
        assert.equal(field.translationStatus?.hi, 'reviewed_translation', `${key}.${name}`);
        const lines = ([] as string[]).concat(field.value.hi ?? []);
        assert.equal(lines.length, ([] as string[]).concat(field.value.en).length, `${key}.${name} line count`);
        for (const line of lines) assert.match(line, /[\u0900-\u097F]/, `${key}.${name} is not in Devanagari`);
      }
    }
    for (const item of approval23.hindiHeld) {
      const [key, name] = item.split('.');
      assert.equal(fieldOf(key, name).translationStatus?.hi, 'pending', item);
    }
    // Nothing outside the list claims this approval.
    for (const card of FESTIVAL_CONTENT_SNAPSHOT.festivals) {
      for (const [name, value] of Object.entries(card)) {
        if ((value as { reviewRef?: string } | null)?.reviewRef !== approval23.record) continue;
        assert.ok(PAGES_23[card.definitionKey]?.includes(name), `${card.definitionKey}.${name} claims the 23 December approval`);
      }
      const verse = card.mantra?.translation as { reviewRef?: string } | undefined;
      if (verse?.reviewRef === approval23.record) assert.ok(VERSES_23.has(card.definitionKey), `${card.definitionKey} verse`);
    }
  });

  it('the 28 December corrections cover exactly their fields, and no published story takes them over', () => {
    assert.equal(Object.keys(APPROVED_28).length, 25);
    assert.equal(Object.values(APPROVED_28).flat().length, 33);
    type Field = { status: string; reviewRef?: string; replacesStory?: boolean };
    const fieldOf = (key: string, name: string) => (lookupFestivalContent(key) as unknown as Record<string, Field>)[name];

    for (const [key, fields] of Object.entries(APPROVED_28)) {
      for (const name of fields) {
        assert.equal(fieldOf(key, name).status, 'council_reviewed_editorial', `${key}.${name}`);
        assert.equal(fieldOf(key, name).reviewRef, approval28.record, `${key}.${name}`);
      }
    }
    // The stories published earlier still say what these fields were corrected from, among it a health claim.
    assert.equal(approval28.replacesStory.length, 4);
    for (const item of approval28.replacesStory) {
      const [key, name] = item.split('.');
      assert.equal(fieldOf(key, name).replacesStory, true, `${item}: a story must not take this text's place`);
    }
    for (const card of FESTIVAL_CONTENT_SNAPSHOT.festivals) {
      for (const [name, value] of Object.entries(card)) {
        if ((value as { reviewRef?: string } | null)?.reviewRef !== approval28.record) continue;
        assert.ok(APPROVED_28[card.definitionKey]?.includes(name), `${card.definitionKey}.${name} claims the 28 December approval`);
      }
    }
  });

  it('verifies all registered hero assets exist in LOCAL_HERO_ASSETS and BUNDLED_HERO_THEMES', () => {
    const requiredHeroIds = [
      // Batch 1
      'ganesha-divine-dhyana',
      'dhanteras-deepam-kuber',
      'naraka-chaturdashi-dawn-deepam',
      'diwali-deepam-serenity',
      'govardhan-annakut-darshan',
      'bhai-dooj-sacred-aarti',
      'holi-gulal-vrindavan',
      'sri-rama-darbar-serene',
      'krishna-cosmic-flute',
      'shiva-moonlit-kedar',
      'hanuman-sita-ram-darshan',
      // Batch 2
      'makar-sankranti-uttarayan-dawn',
      'vasant-panchami-saraswati-amber',
      'gudi-padwa-chaitra-sunrise',
      'ugadi-pachadi-mango-dawn',
      'akshaya-tritiya-udaka-kumbha',
      'narasimha-twilight-protection',
      'jagannath-puri-rath-yatra',
      'nag-panchami-shesha-dhyana',
      'hartalika-teej-forest-tapasya',
      'karva-chauth-moonrise-serenity',
      'gita-jayanti-kurukshetra-darshan',
      // Batch 3
      'sikh-baisakhi-khalsa-saajna',
      'sikh-guru-nanak-gurpurab',
      'sikh-guru-gobind-singh-ji',
      'sikh-bandhi-chhor-divas',
      'sikh-hola-mohalla',
      'sikh-lohri-bonfire',
      'sikh-guru-arjan-dev-shaheedi',
      'sikh-chaar-sahibzade-shaheedi',
      // Batch 4 (Buddhist & Jain)
      'buddhist-vesak-buddha-purnima',
      'buddhist-asalha-puja-dharmachakra',
      'buddhist-magha-puja-sangha',
      'buddhist-vassa-monsoon-retreat',
      'buddhist-pavarana-kathina',
      'buddhist-bodhi-day-awakening',
      'buddhist-parinirvana-day',
      'buddhist-losar-tibetan-new-year',
      'buddhist-sangha-day',
      'jain-mahavir-jayanti-darshan',
      'jain-akshaya-tritiya-adinatha',
      'jain-paryushana-parva-samavasarana',
      'jain-samvatsari-universal-forgiveness',
      'jain-das-lakshana-dharma',
      'jain-new-year-gautama-kevala',
      'jain-diwali-nirvana-deepotsav',
      'jain-kartik-purnima-shatrunjaya',
    ];

    for (const heroId of requiredHeroIds) {
      assert.ok(LOCAL_HERO_ASSETS[heroId], `Missing LOCAL_HERO_ASSETS entry for ${heroId}`);
      assert.ok(
        BUNDLED_HERO_THEMES.some((t) => t.id === heroId),
        `Missing BUNDLED_HERO_THEMES entry for ${heroId}`
      );
    }
  });
});
