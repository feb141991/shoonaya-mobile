import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { KulPitruDay } from '@/components/kul/KulPitruDay';
import { apiFetch } from '@/lib/api';
import { themeColor } from '@/lib/constants';
import { saveKulPitruDay, type KulEvent, type KulPitruPakshaDay } from '@/lib/kul';

// A family's Pitru Paksha day under a remembrance date: what it says, who may change it, and what is saved.

jest.mock('@/lib/api', () => ({ apiFetch: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const api = apiFetch as unknown as jest.Mock<(...args: unknown[]) => Promise<unknown>>;

const pitru = (overrides: Partial<KulPitruPakshaDay> = {}): KulPitruPakshaDay => ({
  date: '2027-09-21', day: 6, label: 'Shashthi of Pitru Paksha', reason: 'same_tithi', book_day: 6,
  book_label: 'Shashthi of Pitru Paksha', chosen_day: null, provisional: false, ...overrides,
});

const event = (day?: KulPitruPakshaDay): KulEvent => ({
  id: 'e1', title: 'Dadaji', event_type: 'death_anniversary', event_date: '2027-04-12', resolved_civil_date: '2027-04-12',
  date_system: 'tithi', masa: 1, paksha: 'shukla', tithi: 6, month_system: 'amanta', masa_is_adhika: false,
  tithi_resolution: 'afternoon', tithi_label: 'Chaitra Shukla Shashthi', calculation_location: 'Ujjain reference',
  recurring: true, description: null, member_id: null, ...(day ? { pitru_paksha: day } : {}),
});

const onSave = jest.fn<(event: KulEvent, day: number | null) => Promise<boolean>>();
const show = (row: KulEvent, canChange = true) =>
  render(<KulPitruDay event={row} canChange={canChange} theme={themeColor(false)} isDark={false} onSave={onSave} />);

const press = async (name: string) => { await fireEvent.press(screen.getByRole('button', { name })); };
const open = () => press('Change Pitru Paksha day for Dadaji');
const sheetIsOpen = () => screen.queryByRole('header', { name: 'Pitru Paksha day' }) !== null;
const selected = (name: string) => screen.getByRole('button', { name }).props.accessibilityState?.selected;

beforeEach(() => {
  onSave.mockReset();
  onSave.mockResolvedValue(true);
  api.mockReset();
});

describe('a family Pitru Paksha day', () => {
  it('shows the date, the day, why, and that it is to be confirmed', async () => {
    await show(event(pitru()));
    expect(screen.getByText(/^Pitru Paksha: .*21.*2027 · Shashthi of Pitru Paksha$|^Pitru Paksha: .*2027.*21 · Shashthi of Pitru Paksha$/)).toBeTruthy();
    expect(screen.getByText('The same tithi as the death.')).toBeTruthy();
    expect(screen.getByText('Confirm with your tradition.')).toBeTruthy();
    expect(screen.queryByText(/Two afternoons/)).toBeNull();
  });

  it.each([
    ['amavasya', 'The death tithi was Amavasya.'],
    ['purnima', 'For a death on Purnima the book allows Amavasya or Dwadashi. The app shows Amavasya.'],
    ['chaturdashi', 'Chaturdashi is kept for deaths by weapon and the like. The book allows Amavasya or Dwadashi; the app shows Amavasya.'],
    ['annual_in_fortnight', 'The yearly shraddha falls on the death tithi in this fortnight, so the book puts the Mahalaya on another tithi. The app shows Amavasya.'],
    ['family_choice', 'Chosen by your family. The book gives Shashthi of Pitru Paksha.'],
  ])('says why for %s', async (reason, note) => {
    await show(event(pitru({ reason })));
    expect(screen.getByText(note)).toBeTruthy();
  });

  it('shows no reason it does not know, and says when two days are possible', async () => {
    await show(event(pitru({ reason: 'something_new', provisional: true })));
    expect(screen.getByText('Two afternoons hold this tithi alike this year. The book takes the earlier; families differ.')).toBeTruthy();
    expect(screen.queryByText(/The same tithi|book (gives|allows|puts)/)).toBeNull();
  });

  it('shows nothing for a date without one', async () => {
    await show(event());
    expect(screen.queryByText(/Pitru Paksha/)).toBeNull();
  });

  it('lets only a guardian change it', async () => {
    await show(event(pitru()), false);
    expect(screen.queryByRole('button', { name: 'Change Pitru Paksha day for Dadaji' })).toBeNull();
    expect(screen.getByText('Confirm with your tradition.')).toBeTruthy();
  });

  it('starts from the saved choice and lists what the book says about some deaths', async () => {
    await show(event(pitru({ chosen_day: 9, day: 9 })));
    await open();
    expect(selected('Keep it on Navami')).toBe(true);
    expect(selected('As the book gives: Shashthi of Pitru Paksha')).toBe(false);
    expect(screen.getByText('A sannyasi: Dwadashi.')).toBeTruthy();
    expect(screen.getByText('A married woman who died before her husband: Navami instead, while he is living.')).toBeTruthy();
    expect(screen.getByText('Bhadrapada Purnima: for ancestors above the great-grandfather, not for a death on Purnima.')).toBeTruthy();
    expect(screen.getByText('In the first year after a parent’s death: optional.')).toBeTruthy();
    // Fourteen tithis of the dark fortnight, Purnima and Amavasya.
    expect(screen.getAllByRole('button', { name: /^Keep it on / })).toHaveLength(16);
  });

  it.each([
    ['Keep it on Purnima', 0],
    ['Keep it on Navami', 9],
    ['Keep it on Sarva Pitru Amavasya', 15],
  ])('saves %s and closes', async (name, day) => {
    const row = event(pitru());
    await show(row);
    await open();
    await press(name);
    await press('Save day');
    expect(onSave).toHaveBeenCalledWith(row, day);
    await waitFor(() => expect(sheetIsOpen()).toBe(false));
  });

  it('goes back to the book with null, and stays open when the save fails', async () => {
    onSave.mockResolvedValue(false);
    const row = event(pitru({ chosen_day: 9, day: 9 }));
    await show(row);
    await open();
    await press('As the book gives: Shashthi of Pitru Paksha');
    await press('Save day');
    expect(onSave).toHaveBeenCalledWith(row, null);
    expect(sheetIsOpen()).toBe(true);
  });

  it('forgets an unsaved pick when it is closed', async () => {
    await show(event(pitru()));
    await open();
    await press('Keep it on Navami');
    await press('Close Pitru Paksha day');
    await open();
    expect(selected('Keep it on Navami')).toBe(false);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('sends the event and the day to the family route', async () => {
    api.mockResolvedValue({ ok: true, status: 200, headers: { get: () => null }, json: async () => ({ success: true }) });
    await saveKulPitruDay('u1', 'e1', 0);
    expect(api).toHaveBeenCalledWith('/api/native/kul/events/pitru-day', { method: 'PATCH', body: JSON.stringify({ eventId: 'e1', day: 0 }), expectedUserId: 'u1' });
  });
});
