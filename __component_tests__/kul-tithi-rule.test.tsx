import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import { KulHomeSection, type KulHomeSectionProps } from '@/components/kul/KulHomeSection';
import { themeColor } from '@/lib/constants';
import type { KulEvent, KulSnapshot, KulTithiRule } from '@/lib/kul';

// A saved lunar date says which rule found it (afternoon for a death anniversary, sunrise otherwise), and the form never
// promises a rule: the app update reaches phones before the server starts using the afternoon rule.

jest.mock('@/lib/kul', () => ({ getKulTaskHref: () => '/pathshala' }));
jest.mock('@/lib/api', () => ({ apiFetch: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const kul: NonNullable<KulSnapshot['kul']> = {
  id: 'k1',
  name: 'Sharma Kutumb',
  avatarEmoji: '🏡',
  createdAt: '2026-01-01T00:00:00Z',
  inviteCode: null,
  lineage: {
    gotra: null, pravara: null, kuldeviName: null, kuldevtaName: null,
    kuldeviPlaceId: null, kuldevtaPlaceId: null, ancestralOrigin: null, kulacharaNotes: null,
  },
  calendarReference: { label: 'Ujjain reference', timezone: 'Asia/Kolkata', monthSystem: 'amanta', latitude: 23.1765, longitude: 75.7885 },
};

function tithiEvent(id: string, title: string, rule: KulTithiRule, date: string | null): KulEvent {
  return {
    id, title, event_type: 'death_anniversary', event_date: '2027-10-12', resolved_civil_date: date,
    date_system: 'tithi', masa: 7, paksha: 'krishna', tithi: 6, month_system: 'purnimanta', masa_is_adhika: false,
    tithi_resolution: rule, tithi_label: 'Ashwin Krishna Shashthi', calculation_location: 'Ujjain reference',
    recurring: true, description: null, member_id: null,
  };
}

function props(overrides: Partial<KulHomeSectionProps>): KulHomeSectionProps {
  const snapshot: KulSnapshot = {
    userId: 'u1', today: '2026-12-16', kul, role: 'guardian', members: [], tasks: [], messages: [],
    familyMembers: [], events: [], tirthaWishes: [],
  };
  const noop = jest.fn();
  return {
    isDark: false,
    theme: themeColor(false),
    router: { push: noop } as unknown as KulHomeSectionProps['router'],
    snapshot,
    kul,
    setActiveSection: noop,
    working: false,
    showEventForm: false,
    setShowEventForm: noop,
    eventTitle: '',
    setEventTitle: noop,
    eventDate: '',
    setEventDate: noop,
    eventType: 'custom',
    setEventType: noop,
    eventDescription: '',
    setEventDescription: noop,
    eventMember: '',
    setEventMember: noop,
    setEventRecurring: noop,
    eventRecurring: true,
    eventDateSystem: 'gregorian',
    setEventDateSystem: noop,
    eventMasa: 7,
    setEventMasa: noop,
    eventPaksha: 'krishna',
    setEventPaksha: noop,
    eventTithi: 6,
    setEventTithi: noop,
    setEventMonthSystem: noop,
    eventMonthSystem: 'amanta',
    eventMasaIsAdhika: false,
    setEventMasaIsAdhika: noop,
    editingEventId: null,
    setEditingEventId: noop,
    currentUserId: 'u1',
    memberNameById: new Map(),
    deceasedFamilyMembers: [],
    familyMemberById: new Map(),
    upcomingEvents: [],
    pendingTasks: [],
    handleAddEvent: async () => undefined,
    beginEditEvent: noop,
    removeFamilyEvent: noop,
    savePitruDay: async () => true,
    manageKulMember: noop,
    ...overrides,
  };
}

const AFTERNOON = 'Date set by the afternoon (aparahna) tithi rule';
const SUNRISE = 'Date set by the tithi at sunrise';

describe('family dates on the Kutumb home section', () => {
  it('says afternoon for a date found by the afternoon rule, and only that', async () => {
    const event = tithiEvent('e1', 'Father', 'afternoon', '2027-10-12');
    await render(<KulHomeSection {...props({ upcomingEvents: [{ event, date: event.resolved_civil_date }] })} />);
    expect(screen.getByText(AFTERNOON)).toBeTruthy();
    expect(screen.queryByText(SUNRISE)).toBeNull();
  });

  it('says sunrise for a date found at sunrise, and only that', async () => {
    const event = tithiEvent('e2', 'Mother', 'sunrise', '2027-10-12');
    await render(<KulHomeSection {...props({ upcomingEvents: [{ event, date: event.resolved_civil_date }] })} />);
    expect(screen.getByText(SUNRISE)).toBeTruthy();
    expect(screen.queryByText(AFTERNOON)).toBeNull();
  });

  it('claims no rule for a date that could not be found', async () => {
    const event = tithiEvent('e3', 'Uncle', 'afternoon', null);
    await render(<KulHomeSection {...props({ upcomingEvents: [{ event, date: null }] })} />);
    expect(screen.queryByText(AFTERNOON)).toBeNull();
    expect(screen.queryByText(SUNRISE)).toBeNull();
  });

  it.each(['death_anniversary', 'puja'] as const)('the %s lunar form promises no particular rule', async (eventType) => {
    await render(<KulHomeSection {...props({ showEventForm: true, eventDateSystem: 'tithi', eventType })} />);
    expect(screen.getByText(/works out the/i)).toBeTruthy();
    expect(screen.queryByText(/at sunrise|at midday|in the afternoon|afternoon \(aparahna\)|madhyahna/i)).toBeNull();
  });
});
