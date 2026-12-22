import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import { WhyTodayModal, type WhyTodayObservance } from '@/components/calendar/WhyTodayModal';

// Origin 2026-12-13: the sheet drew `title` / `citation` from `sourceRefs`, names the API has never sent, so every source card
// showed a bare tier number. The source below is the shape /api/calendar/upcoming served for Gita Jayanti that day.
const observance: WhyTodayObservance = {
  date: '2026-12-20',
  slug: 'gita-jayanti',
  display_name: 'Gita Jayanti',
  emoji: '📖',
  status: 'resolved',
  sourceRefs: [{
    tier: 1,
    confidence: 'high',
    sourceName: 'Rashtriya Panchang / Margashirsha Shukla Ekadashi',
    pageOrSection: '2026 verified occurrence date',
    usagePermitted: 'public',
  }],
};

const show = (value: WhyTodayObservance) => render(<WhyTodayModal visible observance={value} onClose={jest.fn()} />);

describe('Why today sheet: sources as the API sends them', () => {
  it('shows the source name, tier and page or section', async () => {
    await show(observance);
    expect(screen.getByText('Rashtriya Panchang / Margashirsha Shukla Ekadashi')).toBeTruthy();
    expect(screen.getByText('Tier 1')).toBeTruthy();
    expect(screen.getByText('Citation: 2026 verified occurrence date')).toBeTruthy();
  });

  it('hides the section when no entry has a name and a tier', async () => {
    await show({ ...observance, sourceRefs: [{ tier: 1 }, { sourceName: 'No tier' }] as unknown as WhyTodayObservance['sourceRefs'] });
    expect(screen.queryByText('Pramana & Sourced Authorities')).toBeNull();
    expect(screen.queryByText('No tier')).toBeNull();
  });

});

// Origin 2026-12-14: the sheet printed the engine's log line and the raw diagnostic codes, both as production served them.
describe('Why today sheet: words, not codes or log lines', () => {
  const engineLine = "Tithi Ekadashi (11) presence mode 'at' during 'sunrise' [2026-12-20 07:02 to 2026-12-20 07:02]: MATCHED. (Start: Ekadashi, End: Ekadashi).";

  it('words a calculation reason from its details', async () => {
    await show({
      ...observance,
      reasons: [{ code: 'tithi_presence_check', text: engineLine, details: { targetTithi: 11, targetPaksha: 'shukla', period: 'sunrise', mode: 'at' } }],
    });
    expect(screen.getByText('Calculation Factors')).toBeTruthy();
    expect(screen.getByText('Lunar day (tithi)')).toBeTruthy();
    expect(screen.getByText('Ekadashi (Shukla Paksha) is present at sunrise.')).toBeTruthy();
    expect(screen.queryByText(/presence mode|MATCHED|Tithi presence check/)).toBeNull();
  });

  it('hides the calculation section when no reason has words', async () => {
    await show({ ...observance, reasons: [{ code: 'engine_note', text: 'MATCHED' }] });
    expect(screen.queryByText('Calculation Factors')).toBeNull();
    expect(screen.queryByText(/Engine note|MATCHED/)).toBeNull();
  });

  it('words a diagnostic code it knows and shows nothing for an internal one', async () => {
    await show({ ...observance, diagnostics: ['unspecified_tradition_default', 'legacy_seed_corrected_20260924120000'] });
    expect(screen.getByText('Calculated using standard Smarta guidelines as no specific tradition profile was selected.')).toBeTruthy();
    expect(screen.queryByText(/unspecified_tradition_default|legacy_seed/)).toBeNull();
  });

  it('hides the disclosures section when every code is internal', async () => {
    await show({ ...observance, diagnostics: ['kshaya_tithi', 'fixture_scoped_approval'] });
    expect(screen.queryByText('Diagnostics & Disclosures')).toBeNull();
    expect(screen.queryByText(/kshaya_tithi|fixture_scoped/)).toBeNull();
  });

  it('writes an alternative tradition as a name, not a slug', async () => {
    await show({ ...observance, alternatives: [{ profile: { calendar: 'legacy-ujjain', tradition: 'gaudiya_iskcon' }, civilDate: '2027-01-01' }] });
    expect(screen.getByText('Gaudiya Iskcon')).toBeTruthy();
    expect(screen.queryByText('gaudiya_iskcon')).toBeNull();
  });
});

describe('Why today sheet: the alternative dates heading', () => {
  // An alternative can be a sampradaya, a candidate still under review, or a family's own way of ending a fast. The dates here
  // are fixtures, not calendar claims.
  it('is true for a family custom, which is not a sampradaya', async () => {
    await show({
      ...observance,
      alternatives: [{
        profile: { calendar: 'legacy-ujjain', tradition: 'Family custom' },
        civilDate: '2027-01-01',
        note: 'If your family ends the fast on seeing the stars',
      }],
    });
    expect(screen.getByText('Other traditions and customs')).toBeTruthy();
    expect(screen.queryByText(/sampradaya/i)).toBeNull();
    expect(screen.getByText('Family custom')).toBeTruthy();
    expect(screen.getByText('If your family ends the fast on seeing the stars')).toBeTruthy();
  });
});
