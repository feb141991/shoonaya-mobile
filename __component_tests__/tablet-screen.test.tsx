import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';
import { Screen } from '@/components/ui/Screen';
import { ContextualStartupScene } from '@/components/startup/ContextualStartupScene';
import { NEUTRAL_STARTUP_SCENE } from '@/lib/startup-scenes/catalog';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true, default: jest.fn(() => ({ width: 820, height: 1180, scale: 2, fontScale: 1 })),
}));

// Assert the real screen's constraints, not only a width calculator. Native layout is smoke-tested separately.
describe('tablet screen', () => {
  it('bounds ordinary content and its header to the same readable width, and keeps Back usable', async () => {
    const back = jest.fn();
    await render(<Screen entrance="none" testID="content" header={{ title: 'Profile', onBack: back }}><Text>Body</Text></Screen>);
    const content = StyleSheet.flatten(screen.getByTestId('content').props.style);
    expect(content).toMatchObject({ width: '100%', maxWidth: 760, alignSelf: 'center' });
    const title = screen.getByText('Profile');
    expect(StyleSheet.flatten(title.props.style)).toMatchObject({ flex: 1, lineHeight: 26 });
    const header = title.parent?.parent;
    expect(StyleSheet.flatten(header?.props.style)).toMatchObject({ width: '100%', maxWidth: 760, alignSelf: 'center' });
    const button = screen.getByLabelText('Go back');
    expect(StyleSheet.flatten(button.props.style)).toMatchObject({ width: 44, height: 44 });
    fireEvent.press(button);
    expect(back).toHaveBeenCalledTimes(1);
  });

  // The back button and the first card start at the same edge: the header and the content take one inset.
  it('gives the header and the content the same side inset', async () => {
    await render(<Screen entrance="none" testID="content" header={{ title: 'Profile', onBack: jest.fn() }}><Text>Body</Text></Screen>);
    const content = StyleSheet.flatten(screen.getByTestId('content').props.style);
    const header = StyleSheet.flatten(screen.getByText('Profile').parent?.parent?.props.style);
    expect(content.paddingHorizontal).toBe(20);
    expect(header.paddingHorizontal).toBe(content.paddingHorizontal);
  });

  it('leaves fullscreen canvases unconstrained', async () => {
    await render(<Screen entrance="none" fullscreen testID="content"><Text>Canvas</Text></Screen>);
    expect(StyleSheet.flatten(screen.getByTestId('content').props.style)?.maxWidth).toBeUndefined();
  });

  // AGENTS.md section 66: three named widths.
  it('draws a wide screen and its header in the same 1100-point column', async () => {
    await render(<Screen entrance="none" width="wide" testID="content" header={{ title: 'Solar Day', onBack: jest.fn() }}><Text>Sky</Text></Screen>);
    expect(StyleSheet.flatten(screen.getByTestId('content').props.style)).toMatchObject({ width: '100%', maxWidth: 1100, alignSelf: 'center' });
    const header = screen.getByText('Solar Day').parent?.parent;
    expect(StyleSheet.flatten(header?.props.style)).toMatchObject({ width: '100%', maxWidth: 1100, alignSelf: 'center' });
  });

  it('keeps the reading column when no width is given, and draws no bound for width="full"', async () => {
    await render(<Screen entrance="none" testID="plain"><Text>Body</Text></Screen>);
    expect(StyleSheet.flatten(screen.getByTestId('plain').props.style)?.maxWidth).toBe(760);
    await render(<Screen entrance="none" width="full" testID="open" header={{ title: 'Open', onBack: jest.fn() }}><Text>Body</Text></Screen>);
    expect(StyleSheet.flatten(screen.getByTestId('open').props.style)?.maxWidth).toBeUndefined();
    expect(StyleSheet.flatten(screen.getByText('Open').parent?.parent?.props.style)?.maxWidth).toBeUndefined();
  });

  it('lets fullscreen win over a width, because fullscreen also removes the safe-area top', async () => {
    await render(<Screen entrance="none" fullscreen width="reading" testID="content"><Text>Canvas</Text></Screen>);
    expect(StyleSheet.flatten(screen.getByTestId('content').props.style)?.maxWidth).toBeUndefined();
  });
});


describe('iPad startup resizing', () => {
  it('updates artwork dimensions after rotation without remounting', async () => {
    const view = await render(<ContextualStartupScene scene={NEUTRAL_STARTUP_SCENE} />);
    const artwork = () => screen.container.queryAll(node => node.type === 'Image').find(node => node.props.resizeMode === 'cover');
    expect(StyleSheet.flatten(artwork()?.props.style)).toMatchObject({ width: 820, height: 1180 });
    jest.mocked(useWindowDimensions).mockReturnValue({ width: 1180, height: 820, scale: 2, fontScale: 1 });
    await view.rerender(<ContextualStartupScene scene={NEUTRAL_STARTUP_SCENE} />);
    expect(StyleSheet.flatten(artwork()?.props.style)).toMatchObject({ width: 1180, height: 820 });
  });
});
