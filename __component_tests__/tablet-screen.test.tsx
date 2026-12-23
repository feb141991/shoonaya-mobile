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

  it('leaves fullscreen canvases unconstrained', async () => {
    await render(<Screen entrance="none" fullscreen testID="content"><Text>Canvas</Text></Screen>);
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
