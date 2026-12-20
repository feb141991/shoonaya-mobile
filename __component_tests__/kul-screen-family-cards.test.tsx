/* eslint-disable @typescript-eslint/no-require-imports -- a jest.mock factory can only reference what it requires itself */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import KulScreen from '@/app/kul';

// 2026-11-17: since 27b0127 (2026-11-06) the Kutumb screen returned the full-screen Vansh view whenever the section was
// "family", before the hub could draw its "family" section, so Leave Kutumb, the family Yatra list and the Kuldevi/Kuldevta
// place links were in the code but never on screen, and every test passed (they read the source or rendered a piece alone).
// This renders the real screen, signed in as a guardian, and reads what a person sees and can press.
//
// Mocked: what a render on Node cannot run (the network layer, the encrypted cache, telemetry, routing, clipboard) and the SVG
// tree canvas. The screen, the hooks and every card are real. Not covered, and not claimed: how it looks on a device, Android,
// dark mode, large text, or the real API.

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: () => true };
const mockParams: { section?: string } = { section: 'home' };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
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

const mockWish = {
  id: 'w1',
  placeId: 'place-kedar',
  name: 'Kedarnath',
  tradition: 'hindu',
  deity: 'Shiva',
  address: null,
  latitude: 30.73,
  longitude: 79.06,
  status: 'wishlist' as const,
  visitedAt: null,
  notes: null,
  createdAt: '2026-02-01T00:00:00Z',
};
const mockPlace = { id: 'place-kashi', name: 'Kashi Vishwanath', tradition: 'hindu', deity: 'Shiva', address: 'Varanasi', latitude: 25.31, longitude: 83.01 };
const mockSnapshot = {
  userId: 'u1',
  today: '2026-11-17',
  role: 'guardian' as const,
  kul: {
    id: 'k1',
    name: 'Sharma Kutumb',
    avatarEmoji: '🏡',
    createdAt: '2026-01-01T00:00:00Z',
    inviteCode: 'ABC123',
    lineage: { gotra: 'Kashyapa', pravara: null, kuldeviName: 'Ambika', kuldevtaName: null, kuldeviPlaceId: 'place-ambika', kuldevtaPlaceId: null, ancestralOrigin: null, kulacharaNotes: null },
    calendarReference: { label: 'Ujjain reference', timezone: 'Asia/Kolkata', monthSystem: 'amanta' as const, latitude: 23.1765, longitude: 75.7885 },
  },
  members: [{ id: 'm1', userId: 'u1', role: 'guardian' as const, joinedAt: '2026-01-01T00:00:00Z', profile: { id: 'u1', full_name: 'Asha Sharma', username: 'asha', avatar_url: null, tradition: 'hindu', sampradaya: null } }],
  tasks: [],
  messages: [],
  familyMembers: [],
  events: [],
  tirthaWishes: [mockWish],
};

const mockSearchKulTirtha = jest.fn(async (..._args: unknown[]) => [mockPlace]);
const mockAddWish = jest.fn(async (..._args: unknown[]) => ({ ...mockWish, id: 'w2', placeId: 'place-kashi', name: 'Kashi Vishwanath' }));
const mockUpdateWish = jest.fn(async (..._args: unknown[]) => ({ ...mockWish, status: 'visited' as const, visitedAt: '2026-11-17' }));
const mockLeave = jest.fn(async (..._args: unknown[]) => undefined);
const mockSavePitruDay = jest.fn(async (..._args: unknown[]) => ({ success: true }));

jest.mock('@/lib/kul', () => {
  const overrides: Record<string, unknown> = {
    __esModule: true,
    fetchKulSnapshot: async () => mockSnapshot,
    searchKulTirtha: (...args: unknown[]) => mockSearchKulTirtha(...args),
    addExistingKulTirthaWish: (...args: unknown[]) => mockAddWish(...args),
    updateKulTirthaWish: (...args: unknown[]) => mockUpdateWish(...args),
    leaveOrRemoveKulMember: (...args: unknown[]) => mockLeave(...args),
    saveKulPitruDay: (...args: unknown[]) => mockSavePitruDay(...args),
  };
  // Every other export the screen imports is a function it never reaches here.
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

describe('the Kutumb screen, signed in as a guardian', () => {
  beforeEach(() => {
    mockParams.section = 'home';
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });

  it('saves a changed Pitru Paksha day for the signed-in guardian', async () => {
    const events = mockSnapshot.events as unknown[];
    events.push({
      id: 'e1', title: 'Dadaji', event_type: 'death_anniversary', event_date: '2027-04-12', resolved_civil_date: '2027-04-12',
      date_system: 'tithi', masa: 1, paksha: 'shukla', tithi: 6, month_system: 'amanta', masa_is_adhika: false,
      tithi_resolution: 'afternoon', tithi_label: 'Chaitra Shukla Shashthi', calculation_location: 'Ujjain reference',
      recurring: true, description: null, member_id: null,
      pitru_paksha: { date: '2027-09-21', day: 6, label: 'Shashthi of Pitru Paksha', reason: 'same_tithi', book_day: 6, book_label: 'Shashthi of Pitru Paksha', chosen_day: null, provisional: false },
    });
    try {
      await render(<KulScreen />);
      await fireEvent.press(await screen.findByLabelText('Change Pitru Paksha day for Dadaji'));
      await fireEvent.press(screen.getByLabelText('Keep it on Navami'));
      await fireEvent.press(screen.getByLabelText('Save day'));
      await waitFor(() => expect(mockSavePitruDay).toHaveBeenCalledWith('u1', 'e1', 9));
      await waitFor(() => expect(screen.queryByLabelText('Save day')).toBeNull());
    } finally {
      events.length = 0;
    }
  });

  it('shows Leave Kutumb in the Home section and asks before leaving', async () => {
    await render(<KulScreen />);
    await fireEvent.press(await screen.findByLabelText('Leave Kutumb'));
    expect(Alert.alert).toHaveBeenCalledWith('Leave this family circle?', expect.stringContaining('last member'), expect.any(Array));
    expect(mockLeave).not.toHaveBeenCalled();
  });

  it('lists the family Yatra places and marks one visited', async () => {
    await render(<KulScreen />);
    expect(await screen.findByText('Kedarnath')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Mark Kedarnath visited'));
    await waitFor(() => expect(mockUpdateWish).toHaveBeenCalledWith('u1', { placeId: 'place-kedar', status: 'visited' }));
  });

  it('searches the Tirtha catalog from Home and adds a result to the family Yatra', async () => {
    await render(<KulScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Search Tirtha catalog'), 'kashi');
    await waitFor(() => expect(mockSearchKulTirtha).toHaveBeenCalledWith('u1', 'kashi'));
    await fireEvent.press(await screen.findByLabelText('Add Kashi Vishwanath to family Yatra'));
    await waitFor(() => expect(mockAddWish).toHaveBeenCalledWith('u1', 'place-kashi'));
  });

  it('opens the linked Kuldevi temple in Tirtha', async () => {
    await render(<KulScreen />);
    await fireEvent.press(await screen.findByText('View Kuldevi temple in Tirtha'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/(tabs)/tirtha', params: { kulPlaceId: 'place-ambika' } });
  });

  it('edits the lineage with the calendar location and links a searched place as Kuldevta', async () => {
    await render(<KulScreen />);
    await fireEvent.press(await screen.findByText('Edit lineage'));
    expect(screen.getByLabelText('Calendar latitude').props.value).toBe('23.1765');
    expect(screen.getByLabelText('Calendar longitude').props.value).toBe('75.7885');
    await fireEvent.changeText(screen.getByLabelText('Search sacred Tirtha places'), 'kashi');
    await fireEvent.press(await screen.findByLabelText('Link Kashi Vishwanath as Kuldevta temple'));
    await waitFor(() => expect(screen.getByLabelText('Kuldevta').props.value).toBe('Kashi Vishwanath'));
  });

  it('still opens the full-screen Vansh view from the Vansh tab', async () => {
    await render(<KulScreen />);
    await fireEvent.press(await screen.findByText('Vansh'));
    expect(await screen.findByText('Kutumb Vansh')).toBeTruthy();
  });
});
