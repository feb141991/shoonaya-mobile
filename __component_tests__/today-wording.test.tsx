import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import { WhyTodayModal, type WhyTodayObservance } from '@/components/calendar/WhyTodayModal';
import { DayGuidance } from '@/components/panchang/DayGuidance';

// Origin 2026-12-22: on 22 December the sheet for the Ekadashi of 3 January asked "Why Ekadashi Today?", and the Panchang
// screen called the guidance of any chosen date "Today's guidance". 20:00 UTC is already the 23rd in India.
const ekadashi = (date: string): WhyTodayObservance => ({ date, slug: 'ekadashi', display_name: 'Ekadashi', emoji: '🌙', status: 'resolved' });

const show = (date: string, timeZone = 'Asia/Kolkata') =>
  render(<WhyTodayModal visible observance={ekadashi(date)} onClose={jest.fn()} timeZone={timeZone} />);

describe('a day is called today only when it is today', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-22T20:00:00Z') });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('names the day for a coming observance', async () => {
    await show('2027-01-03');
    expect(screen.getByText('Why Ekadashi on 3 January?')).toBeTruthy();
    expect(screen.getByText(/^Sunday,? 3 January,? 2027$/)).toBeTruthy();
    expect(screen.queryByText(/Today|2027-01-03/)).toBeNull();
  });

  it('says Today on the day itself, by the person’s own time zone', async () => {
    await show('2026-12-23', 'Asia/Kolkata');
    expect(screen.getByText('Why Ekadashi Today?')).toBeTruthy();
  });

  it('does not say Today where it is still the day before', async () => {
    await show('2026-12-23', 'America/New_York');
    expect(screen.getByText('Why Ekadashi on 23 December?')).toBeTruthy();
  });

  it('heads the Panchang guidance by whether the chosen date is today', async () => {
    const view = await render(<DayGuidance isToday paksha="Shukla" />);
    expect(screen.getByText(/Today’s guidance:/)).toBeTruthy();
    await view.rerender(<DayGuidance isToday={false} paksha="Krishna" />);
    expect(screen.getByText(/Guidance for this day:/)).toBeTruthy();
    expect(screen.queryByText(/Today/)).toBeNull();
    expect(screen.getByText(/Krishna Paksha — quiet reflection/)).toBeTruthy();
  });
});
