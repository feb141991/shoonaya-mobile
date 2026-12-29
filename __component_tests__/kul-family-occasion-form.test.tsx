/* eslint-disable @typescript-eslint/no-require-imports -- a jest.mock factory can only reference what it requires itself */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import KulScreen from '@/app/kul';

// The "Add date" form for birthdays and anniversaries, on the real Kutumb screen: who the date is for is optional,
// these dates repeat yearly unless changed, and each person is pointed to Settings for the reminder. The network layer,
// cache, telemetry, routing and the SVG canvas are stand-ins. Not covered: a device, Android, dark mode or large text.

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ section: 'home' }),
  usePathname: () => '/kul',
  useFocusEffect: (effect: () => void) => {
    require('react').useEffect(effect, [effect]);
  },
}));

const mockIdentity = { kind: 'authenticated' as const, userId: 'u1' };
jest.mock('@/lib/appIdentity', () => ({
  useAppIdentity: () => mockIdentity,
  captureAppIdentity: () => ({ identity: mockIdentity, isCurrent: () => true }),
}));

const mockPerson = (id: string, name: string, alive: boolean) => ({
  id, name, role: null, is_alive: alive, generation: 1, parent_id: null, spouse_id: null, linked_user_id: null,
});
const mockSnapshot = {
  userId: 'u1',
  today: '2026-11-17',
  role: 'guardian' as const,
  kul: {
    id: 'k1', name: 'Sharma Kutumb', avatarEmoji: '🏡', createdAt: '2026-01-01T00:00:00Z', inviteCode: 'ABC123',
    lineage: { gotra: null, pravara: null, kuldeviName: null, kuldevtaName: null, kuldeviPlaceId: null, kuldevtaPlaceId: null, ancestralOrigin: null, kulacharaNotes: null },
    calendarReference: { label: 'Ujjain reference', timezone: 'Asia/Kolkata', monthSystem: 'amanta' as const, latitude: 23.1765, longitude: 75.7885 },
  },
  members: [],
  tasks: [],
  messages: [],
  familyMembers: [mockPerson('f1', 'Meera', true), mockPerson('f2', 'Dadaji', false)],
  events: [],
  tirthaWishes: [],
};

const mockSaveEvent = jest.fn(async (..._args: unknown[]) => ({ id: 'e9' }));
jest.mock('@/lib/kul', () => {
  const overrides: Record<string, unknown> = {
    __esModule: true,
    fetchKulSnapshot: async () => mockSnapshot,
    saveKulEvent: (...args: unknown[]) => mockSaveEvent(...args),
  };
  return new Proxy(overrides, { get: (target, key: string) => (key in target ? target[key] : jest.fn()) });
});
jest.mock('@/lib/kulSnapshotCache', () => ({ readKulSnapshotCache: async () => null, writeKulSnapshotCache: async () => undefined }));
jest.mock('@/lib/telemetry', () => ({ recordInteractionTiming: jest.fn(), recordRefreshFailure: jest.fn(), recordRouteOpen: jest.fn() }));
jest.mock('@/lib/api', () => ({ apiFetch: jest.fn(), isFetchCancelled: () => false }));
jest.mock('@/lib/user-facing-error', () => ({ describeFailure: () => 'Could not complete that.' }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('@/components/kul/VanshGraphCanvas', () => ({ VanshGraphCanvas: () => null }));
jest.mock('@/components/kul/KulInviteModal', () => ({ KulInviteModal: () => null }));
jest.mock('@/components/ui/AuthGate', () => ({ AuthGate: () => null }));
jest.mock('@/components/ui/DatePickerField', () => ({
  DatePickerField: ({ onChangeDate }: { onChangeDate: (value: string) => void }) => {
    const { Pressable, Text } = require('react-native');
    return (
      <Pressable accessibilityLabel="Pick the test date" onPress={() => onChangeDate('2027-03-04')}>
        <Text>date</Text>
      </Pressable>
    );
  },
}));

async function openForm() {
  await render(<KulScreen />);
  await fireEvent.press(await screen.findByText('Add date'));
}
const selected = (label: string) => screen.getByLabelText(label).props.accessibilityState?.selected;

describe('adding a birthday or anniversary to the Kutumb', () => {
  beforeEach(() => {
    mockSaveEvent.mockClear();
  });

  it('asks who it is for, preselects yearly, and saves the chosen person', async () => {
    await openForm();
    expect(screen.queryByText('Who is it for? (optional)')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Birthday'));
    expect(screen.getByText('Who is it for? (optional)')).toBeTruthy();
    expect(selected('Repeats yearly')).toBe(true);
    // Only people who are living can be chosen.
    expect(screen.queryByLabelText('Dadaji')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Meera'));
    await fireEvent.changeText(screen.getByLabelText('Family event name'), 'Meera turns ten');
    await fireEvent.press(screen.getByLabelText('Pick the test date'));
    await fireEvent.press(screen.getByLabelText('Save family date'));
    await waitFor(() => expect(mockSaveEvent).toHaveBeenCalled());
    expect(mockSaveEvent.mock.calls[0][1]).toMatchObject({
      eventType: 'birthday', memberId: 'f1', recurring: true, dateSystem: 'gregorian', eventDate: '2027-03-04',
    });
  });

  it('lets the person be left out, and never carries them to another kind of date', async () => {
    await openForm();
    await fireEvent.press(screen.getByLabelText('Anniversary'));
    expect(selected('Repeats yearly')).toBe(true);
    await fireEvent.press(screen.getByLabelText('Meera'));
    await fireEvent.press(screen.getByLabelText('Meera'));
    expect(selected('Meera')).toBe(false);

    await fireEvent.press(screen.getByLabelText('Meera'));
    await fireEvent.press(screen.getByLabelText('Puja'));
    expect(screen.queryByText('Who is it for? (optional)')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Family event name'), 'Ghar puja');
    await fireEvent.press(screen.getByLabelText('Pick the test date'));
    await fireEvent.press(screen.getByLabelText('Save family date'));
    await waitFor(() => expect(mockSaveEvent).toHaveBeenCalled());
    expect((mockSaveEvent.mock.calls[0][1] as { memberId?: string }).memberId).toBeUndefined();
  });

  it('keeps "One time" when the person chose it and taps the same kind again', async () => {
    await openForm();
    await fireEvent.press(screen.getByLabelText('Birthday'));
    await fireEvent.press(screen.getByLabelText('One time'));
    await fireEvent.press(screen.getByLabelText('Birthday'));
    expect(selected('One time')).toBe(true);
  });

  it('does not carry a closed edit into the next "Add date"', async () => {
    const events = mockSnapshot.events as unknown[];
    events.push({
      id: 'e1', title: "Meera's Birthday", event_type: 'birthday', event_date: '1956-03-04', date_system: 'gregorian',
      recurring: true, member_id: 'f1', description: null, resolved_civil_date: '2027-03-04', tithi_label: null,
    });
    try {
      await render(<KulScreen />);
      await fireEvent.press(await screen.findByLabelText("Edit Meera's Birthday"));
      expect(screen.getByLabelText('Family event name').props.value).toBe("Meera's Birthday");
      await fireEvent.press(screen.getByText('Close'));
      await fireEvent.press(screen.getByText('Add date'));
      expect(screen.getByLabelText('Family event name').props.value).toBe('');
      expect(selected('Birthday')).toBe(false);
    } finally {
      events.length = 0;
    }
  });

  it('points each person to Settings for the reminder', async () => {
    await render(<KulScreen />);
    await fireEvent.press(await screen.findByLabelText('Birthday and anniversary reminders, open notification settings'));
    expect(mockRouter.push).toHaveBeenCalledWith('/settings/notifications');
  });
});
