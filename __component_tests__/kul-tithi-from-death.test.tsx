import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';

import { KulHomeSection, type KulHomeSectionProps } from '@/components/kul/KulHomeSection';
import { apiFetch } from '@/lib/api';
import { searchCities } from '@/lib/citySearch';
import { themeColor } from '@/lib/constants';
import type { KulEventType, KulMonthSystem, KulPaksha, KulSnapshot } from '@/lib/kul';

// "Don't know the tithi? Work it out": the answer is only a suggestion until the family confirms it, nothing typed is
// kept once the sheet closes or the account changes, and only the date, time, time zone and month system are sent.

jest.mock('@/lib/api', () => ({ apiFetch: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/citySearch', () => {
  const nashik = { city: 'Nashik', label: 'Nashik, India', country: 'India', lat: 19.99, lng: 73.79, timezone: 'Asia/Kolkata' };
  return {
    searchLocalCitySuggestions: (query: string) => (query.toLowerCase().startsWith('nas') ? [nashik] : []),
    searchCities: jest.fn(async (query: string) => (query.toLowerCase().startsWith('nas') ? [nashik] : [])),
  };
});

const api = apiFetch as unknown as jest.Mock<(...args: unknown[]) => Promise<unknown>>;

const EKADASHI = { masa: 5, paksha: 'shukla', tithi: 11, monthSystem: 'amanta', masaIsAdhika: false, label: 'Shravana Shukla Ekadashi', startsAt: '2025-08-04 11:42', endsAt: '2025-08-05 13:13', atRecordedTime: true };
const DWADASHI = { ...EKADASHI, tithi: 12, label: 'Shravana Shukla Dwadashi', startsAt: '2025-08-05 13:13', endsAt: '2025-08-06 14:09', atRecordedTime: false };

const reply = (status: number, body: unknown) => ({ ok: status < 300, status, headers: { get: () => null }, json: async () => body });
const answer = (...candidates: unknown[]) => api.mockResolvedValue(reply(200, { candidates }));
const sent = (call = 0) => JSON.parse((api.mock.calls[call][1] as { body: string }).body) as Record<string, unknown>;

const kul: NonNullable<KulSnapshot['kul']> = {
  id: 'k1', name: 'Sharma Kutumb', avatarEmoji: '🏡', createdAt: '2026-01-01T00:00:00Z', inviteCode: null,
  lineage: { gotra: null, pravara: null, kuldeviName: null, kuldevtaName: null, kuldeviPlaceId: null, kuldevtaPlaceId: null, ancestralOrigin: null, kulacharaNotes: null },
  calendarReference: { label: 'Ujjain reference', timezone: 'Asia/Kolkata', monthSystem: 'purnimanta', latitude: 23.1765, longitude: 75.7885 },
};

/** The real form section with real form state, so confirming a tithi shows up in the form. */
const recurringSet = jest.fn();
function Harness({ userId, dateSystem = 'gregorian' }: { userId: string; dateSystem?: 'gregorian' | 'tithi' }) {
  const [eventDateSystem, setEventDateSystem] = useState<'gregorian' | 'tithi'>(dateSystem);
  const [eventMasa, setEventMasa] = useState(1);
  const [eventPaksha, setEventPaksha] = useState<KulPaksha>('krishna');
  const [eventTithi, setEventTithi] = useState(1);
  const [eventMonthSystem, setEventMonthSystem] = useState<KulMonthSystem>('amanta');
  const [eventMasaIsAdhika, setEventMasaIsAdhika] = useState(false);
  const noop = jest.fn();
  const snapshot: KulSnapshot = { userId, today: '2026-12-16', kul, role: 'guardian', members: [], tasks: [], messages: [], familyMembers: [], events: [], tirthaWishes: [] };
  const props: KulHomeSectionProps = {
    isDark: false, theme: themeColor(false), router: { push: noop } as unknown as KulHomeSectionProps['router'],
    snapshot, kul, setActiveSection: noop, working: false,
    showEventForm: true, setShowEventForm: noop, eventTitle: '', setEventTitle: noop, eventDate: '', setEventDate: noop,
    eventType: 'death_anniversary' as KulEventType, setEventType: noop, eventDescription: '', setEventDescription: noop,
    eventMember: '', setEventMember: noop, eventRecurring: false, setEventRecurring: recurringSet, eventDateSystem, setEventDateSystem,
    eventMasa, setEventMasa, eventPaksha, setEventPaksha, eventTithi, setEventTithi,
    eventMonthSystem, setEventMonthSystem, eventMasaIsAdhika, setEventMasaIsAdhika,
    editingEventId: null, setEditingEventId: noop, currentUserId: userId, memberNameById: new Map(),
    deceasedFamilyMembers: [], familyMemberById: new Map(), upcomingEvents: [], pendingTasks: [],
    handleAddEvent: async () => {}, beginEditEvent: noop, removeFamilyEvent: noop, savePitruDay: async () => true, manageKulMember: noop,
  };
  return <KulHomeSection {...props} />;
}

const press = async (name: string | RegExp) => { await fireEvent.press(screen.getByRole('button', { name })); };
const openSheet = () => press("Don't know the tithi? Work it out");
const sheetIsOpen = () => screen.queryByRole('header', { name: 'Find the tithi' }) !== null;
const selected = (label: string) => screen.getByRole('button', { name: label }).props.accessibilityState?.selected;

const month = new Intl.DateTimeFormat('en-IN', { month: 'long' }).format(new Date());
async function chooseDate(year: number) {
  await press(/^Select date of death:/);
  await press('Choose year');
  await press(String(year));
  await press(`1 ${month} ${year}`);
  await press(/^Confirm/);
}
async function choosePlace() {
  await fireEvent.changeText(screen.getByLabelText('Town or city of death'), 'Nas');
  await press('Choose Nashik, India');
}
const workItOut = () => press('Work it out');

async function fillAndAsk(year = 2025) {
  await openSheet();
  await chooseDate(year);
  await choosePlace();
  await workItOut();
}

beforeEach(() => { api.mockReset(); recurringSet.mockReset(); });
afterEach(() => { jest.useRealTimers(); });

describe('working out the death tithi', () => {
  it('asks with the date, time, time zone and month system only, and no name or city', async () => {
    answer(EKADASHI);
    await render(<Harness userId="u1" />);
    await fillAndAsk();
    expect(api).toHaveBeenCalledTimes(1);
    expect(api.mock.calls[0][0]).toBe('/api/native/kul/death-tithi');
    expect(api.mock.calls[0][1]).toMatchObject({ method: 'POST', expectedUserId: 'u1' });
    // A civil-date form takes the family's month system, which saving a lunar date would use.
    expect(sent()).toEqual({ date: `2025-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`, time: 'unknown', timeZone: 'Asia/Kolkata', monthSystem: 'purnimanta' });
    expect(JSON.stringify(sent())).not.toMatch(/Nashik/);
  });

  it('fills the form only when the family confirms, and switches it to the lunar tithi', async () => {
    answer({ ...EKADASHI, masaIsAdhika: true, monthSystem: 'purnimanta' });
    await render(<Harness userId="u1" />);
    await fillAndAsk();
    expect(screen.getByText('We worked out Adhika Shravana, Shukla (bright) fortnight, Ekadashi. Is that what your family follows?')).toBeTruthy();
    expect(screen.getByText('It ran from 4 Aug 2025, 11:42 to 5 Aug 2025, 13:13, local time there.')).toBeTruthy();
    expect(screen.getByText(/A tithi your family or priest already follows wins over it/)).toBeTruthy();
    // Nothing reaches the form until the family confirms.
    expect(screen.queryByText('Lunar month')).toBeNull();
    expect(recurringSet).not.toHaveBeenCalled();

    await press('Yes, use this tithi');
    expect(sheetIsOpen()).toBe(false);
    expect(recurringSet).toHaveBeenLastCalledWith(true);
    expect(selected('Lunar tithi')).toBe(true);
    for (const label of ['Shravana', 'Shukla', 'Ekadashi · 11', 'Purnimanta', 'Adhika month']) expect(selected(label)).toBe(true);
  });

  it('offers both when two tithis were running, and saves the one the family picks', async () => {
    answer(EKADASHI, DWADASHI);
    await render(<Harness userId="u1" dateSystem="tithi" />);
    await fillAndAsk();
    expect(sent().monthSystem).toBe('amanta');
    expect(screen.getByText('More than one tithi was running then. Which one does your family follow?')).toBeTruthy();
    expect(screen.getAllByText('Running at the time you gave')).toHaveLength(1);
    await press('Use Shravana Dwadashi');
    expect(selected('Dwadashi · 12')).toBe(true);
    expect(selected('Shravana')).toBe(true);
  });

  it('sends a part of the day, or an exact time after reading it', async () => {
    answer(EKADASHI);
    await render(<Harness userId="u1" />);
    await openSheet();
    await chooseDate(2025);
    await choosePlace();
    await press('Afternoon · 12 to 6 pm');
    await workItOut();
    expect(sent(0).time).toBe('afternoon');

    await press('Exact time');
    await fireEvent.changeText(screen.getByLabelText('Time of death'), '2.5');
    await workItOut();
    expect(screen.getByText('Enter the time in 24-hour HH:MM form, for example 06:30.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Time of death'), '25:00');
    await workItOut();
    expect(screen.getByText('Time must be between 00:00 and 23:59.')).toBeTruthy();
    expect(api).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(screen.getByLabelText('Time of death'), '0910');
    await workItOut();
    expect(sent(1).time).toBe('09:10');
  });

  it('asks for the date and a place from the list before sending anything', async () => {
    answer(EKADASHI);
    await render(<Harness userId="u1" />);
    await openSheet();
    await workItOut();
    expect(screen.getByText('Choose the date of death.')).toBeTruthy();
    await chooseDate(2025);
    await fireEvent.changeText(screen.getByLabelText('Town or city of death'), 'Nas');
    await workItOut();
    expect(screen.getByText('Choose the town or city from the list, so its time zone is known.')).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('reaches back to 1800 in the date picker and no further', async () => {
    await render(<Harness userId="u1" />);
    await openSheet();
    await press(/^Select date of death:/);
    await press('Choose year');
    expect(screen.getByRole('button', { name: '1800' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '1799' })).toBeNull();
    expect(screen.queryByRole('button', { name: String(new Date().getFullYear() + 1) })).toBeNull();
  });

  it('forgets an answer as soon as anything it was worked out from changes', async () => {
    answer(EKADASHI);
    await render(<Harness userId="u1" />);
    await fillAndAsk();
    expect(screen.getByRole('button', { name: 'Yes, use this tithi' })).toBeTruthy();
    await press('Night · 6 pm to 12');
    expect(screen.queryByRole('button', { name: 'Yes, use this tithi' })).toBeNull();
    await workItOut();
    await choosePlace();
    expect(screen.queryByRole('button', { name: 'Yes, use this tithi' })).toBeNull();
  });

  it('drops an answer that arrives after the inputs changed', async () => {
    let finish: (value: unknown) => void = () => {};
    api.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    await render(<Harness userId="u1" />);
    await fillAndAsk();
    expect(screen.getByRole('button', { name: 'Working it out…' })).toBeTruthy();
    await press('Night · 6 pm to 12');
    await act(async () => { finish(reply(200, { candidates: [EKADASHI] })); });
    expect(screen.queryByRole('button', { name: 'Yes, use this tithi' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Work it out' })).toBeTruthy();
  });

  it('starts over after closing, and closes itself when the account changes', async () => {
    answer(EKADASHI);
    const view = await render(<Harness userId="u1" />);
    await openSheet();
    await chooseDate(2025);
    await choosePlace();
    await press('Exact time');
    await fireEvent.changeText(screen.getByLabelText('Time of death'), '14:30');
    await press('Close find the tithi');
    expect(sheetIsOpen()).toBe(false);

    await openSheet();
    expect(screen.getByLabelText('Town or city of death').props.value).toBe('');
    expect(screen.queryByText('Time zone: Asia/Kolkata')).toBeNull();
    expect(screen.queryByLabelText('Time of death')).toBeNull();
    expect(selected("I don't know")).toBe(true);

    await fireEvent.changeText(screen.getByLabelText('Town or city of death'), 'Nas');
    await view.rerender(<Harness userId="u2" />);
    expect(sheetIsOpen()).toBe(false);
    await openSheet();
    expect(screen.getByLabelText('Town or city of death').props.value).toBe('');
  });

  it('says plainly when the server cannot do it yet, and passes on the reason it gives', async () => {
    api.mockResolvedValueOnce({ ok: false, status: 404, headers: { get: () => null }, json: async () => { throw new SyntaxError('<html>'); } });
    await render(<Harness userId="u1" />);
    await fillAndAsk();
    expect(screen.getByText('Working out the tithi is not available yet. Enter the tithi your family follows.')).toBeTruthy();

    api.mockResolvedValueOnce(reply(403, { error: 'Only a family guardian can manage family dates.' }));
    await workItOut();
    expect(screen.getByText('Only a family guardian can manage family dates.')).toBeTruthy();

    api.mockRejectedValueOnce(new TypeError('Network request failed'));
    await workItOut();
    expect(screen.queryByText(/Network request failed/)).toBeNull();
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('refuses a reply it cannot read rather than filling the form with it', async () => {
    api.mockResolvedValue(reply(200, { candidates: [{ ...EKADASHI, tithi: 30 }] }));
    await render(<Harness userId="u1" />);
    await fillAndAsk();
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Yes, use this tithi' })).toBeNull();
  });

  it('looks a place up again only after the typing stops', async () => {
    jest.useFakeTimers();
    const lookup = searchCities as unknown as jest.Mock;
    lookup.mockClear();
    await render(<Harness userId="u1" />);
    await openSheet();
    await fireEvent.changeText(screen.getByLabelText('Town or city of death'), 'Na');
    await act(async () => { jest.advanceTimersByTime(100); });
    expect(lookup).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Town or city of death'), 'Nas');
    await act(async () => { jest.advanceTimersByTime(500); });
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledWith('Nas', 5);
  });
});
