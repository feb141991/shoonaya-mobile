import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import NotificationsScreen from '@/app/notifications';

// AGENTS.md section 66. The inbox ran edge to edge: on a 13-inch iPad in portrait one notification card was about 914 points wide.
// The list keeps scrolling across the whole window; its content keeps one reading column. This renders the real screen in its
// first state (signed out, nothing loaded), which still draws the list and its header. Not covered, and not claimed: how the
// rows look on a device, or in landscape.

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => undefined,
  usePathname: () => '/notifications',
}));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn() }));
jest.mock('@/lib/api', () => ({ apiFetch: jest.fn(async () => { throw new Error('offline'); }) }));
jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { getUser: jest.fn(async () => ({ data: { user: null }, error: null })), getSession: jest.fn(async () => ({ data: { session: null }, error: null })) } },
}));
jest.mock('@/lib/notificationsData', () => ({
  clearNotifications: jest.fn(), fetchNotifications: jest.fn(async () => []), fetchNotificationReceipt: jest.fn(),
  markAllNotificationsRead: jest.fn(), markNotificationRead: jest.fn(), subscribeToNotifications: jest.fn(() => () => undefined),
}));
jest.mock('@/lib/notificationsCache', () => ({
  readNotificationsCache: jest.fn(async () => null), writeNotificationsCache: jest.fn(async () => undefined),
  patchNotificationsCache: jest.fn(async () => undefined), writePendingNotificationOperations: jest.fn(async () => undefined),
}));
jest.mock('@/lib/telemetry', () => ({ recordRouteOpen: jest.fn(), recordRefreshFailure: jest.fn(), recordMutationRetryOutcome: jest.fn() }));
jest.mock('@/components/notifications/TapConsentCard', () => ({ TapConsentCard: () => null }));

describe('Notifications screen', () => {
  it('bounds the list content to the reading column and keeps its own padding', async () => {
    await render(<NotificationsScreen />);
    const lists = screen.container.queryAll((node) => typeof node.type === 'string' && node.props.contentContainerStyle !== undefined);
    expect(lists).toHaveLength(1);
    expect(StyleSheet.flatten(lists[0].props.contentContainerStyle)).toMatchObject({
      width: '100%',
      maxWidth: 760,
      alignSelf: 'center',
      paddingHorizontal: 20,
    });
  });
});
