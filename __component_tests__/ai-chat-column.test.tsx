import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import AiChatScreen from '@/app/ai-chat';

// AGENTS.md section 66. The full-screen Dharma Mitra chat ran edge to edge: on a 13-inch iPad in portrait a reply bubble (88% of the
// width) was about 900 points long, and the composer stretched with it. The header, the messages and the composer share one
// reading column inside the window. This renders the real screen with the chat hook stubbed. Not covered, and not claimed: how it
// looks on a device, with the keyboard open, or in landscape.

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => undefined,
  usePathname: () => '/ai-chat',
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn() }));
jest.mock('@/hooks/useAiChat', () => ({
  DAILY_AI_MESSAGE_LIMIT: 10,
  useAiChat: () => ({ messages: [], input: '', setInput: jest.fn(), streaming: false, usageLabel: null,
    profile: null, loadingProfile: false, language: 'en', setLanguage: jest.fn(), sendMessage: jest.fn(), clearMessages: jest.fn() }),
}));
jest.mock('@/lib/ai-safety', () => ({ reportAiChatResponse: jest.fn() }));
jest.mock('@/lib/i18n/LanguageContext', () => ({ useLanguage: () => ({ language: 'en' }) }));

// The nearest ancestor that carries the reading column.
type Host = NonNullable<ReturnType<typeof screen.getByText>['parent']>;
const columnAbove = (element: Host): Host | undefined => {
  let node: Host | null | undefined = element;
  while (node && StyleSheet.flatten(node.props?.style)?.maxWidth !== 760) node = node.parent;
  return node ?? undefined;
};

describe('Dharma Mitra chat screen', () => {
  it('keeps its header and its composer in one reading column', async () => {
    await render(<AiChatScreen />);
    const header = columnAbove(screen.getAllByText('Dharma Mitra')[0]);
    const composer = columnAbove(screen.getByLabelText('Send message'));
    expect(header).toBeDefined();
    expect(header).toBe(composer);
    expect(StyleSheet.flatten(header?.props.style)).toMatchObject({ flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 16 });
  });
});
