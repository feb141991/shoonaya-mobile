import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { ReaderShell } from '@/components/reader/ReaderShell';

// AGENTS.md section 66. Festival, Vrat, Mela, Dharm Veer, Stotram and Katha pages all draw their text through ReaderShell, which ran
// edge to edge: on a 13-inch iPad in portrait a paragraph was about 900 points long. The paper still reaches both edges; the text
// keeps one reading column. This renders the real shell. Not covered, and not claimed: how the page looks on a device or in landscape.

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: () => true }),
  useFocusEffect: () => undefined,
  usePathname: () => '/festival/diwali',
}));
jest.mock('@/lib/api', () => ({ apiFetch: jest.fn() }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => undefined), deactivateKeepAwake: jest.fn() }));
jest.mock('@/lib/i18n/LanguageContext', () => ({ useLanguage: () => ({ language: 'en' }) }));

// The scroll view is the one host node that carries a contentContainerStyle.
const contentContainerStyle = () => {
  const nodes = screen.container.queryAll((node) => typeof node.type === 'string' && node.props.contentContainerStyle !== undefined);
  expect(nodes).toHaveLength(1);
  return StyleSheet.flatten(nodes[0].props.contentContainerStyle);
};

describe('ReaderShell', () => {
  it('bounds the scrolling text to the reading column and keeps its own side padding', async () => {
    await render(
      <ReaderShell title="Diwali" fallbackBackUrl="/(tabs)">
        <Text>A long paragraph of text.</Text>
      </ReaderShell>,
    );
    expect(contentContainerStyle()).toMatchObject({
      width: '100%',
      maxWidth: 760,
      alignSelf: 'center',
      paddingHorizontal: 16,
    });
  });

  it('lets a page that passes its own contentContainerStyle still keep the column unless it overrides it', async () => {
    await render(
      <ReaderShell title="Katha" fallbackBackUrl="/(tabs)" contentContainerStyle={{ paddingBottom: 99 }}>
        <Text>Story.</Text>
      </ReaderShell>,
    );
    expect(contentContainerStyle()).toMatchObject({ maxWidth: 760, paddingBottom: 99 });
  });
});
