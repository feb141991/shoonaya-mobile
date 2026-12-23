import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { DharmaMitraChatSheet } from '@/components/home/DharmaMitraChatSheet';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('@/hooks/useAiChat', () => ({
  DAILY_AI_MESSAGE_LIMIT: 10,
  useAiChat: () => ({ messages: [], input: '', setInput: jest.fn(), streaming: false, usageLabel: null,
    profile: null, loadingProfile: false, language: 'en', setLanguage: jest.fn(), sendMessage: jest.fn(), clearMessages: jest.fn() }),
}));
jest.mock('@/lib/ai-safety', () => ({ reportAiChatResponse: jest.fn() }));
jest.mock('@/lib/i18n/LanguageContext', () => ({ useLanguage: () => ({ language: 'en' }) }));
jest.mock('@/components/home/ScrollUnrollPanel', () => ({ ScrollUnrollPanel: 'ScrollUnrollPanel' }));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true, default: jest.fn(() => ({ width: 820, height: 1180, scale: 2, fontScale: 1 })),
}));

describe('Dharma Mitra tablet controls', () => {
  it('keeps language and composer controls at least 44 points, and bounds the title beside its badge', async () => {
    await render(<DharmaMitraChatSheet visible origin={{ x: 20, y: 100 }} onClose={jest.fn()} tradition="hindu" />);
    for (const label of ['Close Dharma Mitra', 'Send message', 'Reply language EN', 'Reply language HI', 'Reply language PA']) {
      // The sheet backdrop is mocked, so only the real header close button is selected.
      const control = screen.getByLabelText(label);
      // PressableSurface's absolute-fill hit area inherits its parent's dimensions.
      const style = StyleSheet.flatten(label === 'Close Dharma Mitra' ? control.parent?.props.style : control.props.style);
      expect(style.width ?? style.minWidth).toBeGreaterThanOrEqual(44);
      expect(style.height ?? style.minHeight).toBeGreaterThanOrEqual(44);
    }
    expect(StyleSheet.flatten(screen.getByText('Dharma Mitra').props.style)).toMatchObject({ flex: 1, lineHeight: 30 });
  });

  it('uses one untruncated prompt per row at large text sizes', async () => {
    jest.mocked(useWindowDimensions).mockReturnValue({ width: 820, height: 1180, scale: 2, fontScale: 1.5 });
    await render(<DharmaMitraChatSheet visible origin={{ x: 20, y: 100 }} onClose={jest.fn()} tradition="hindu" />);
    const cards = screen.container.queryAll(node => node.type === 'View' && StyleSheet.flatten(node.props.style)?.minHeight === 78);
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) expect(StyleSheet.flatten(card.props.style)?.width).toBe('100%');
  });
});
