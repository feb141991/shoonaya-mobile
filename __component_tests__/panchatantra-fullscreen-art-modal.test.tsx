import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { PanchatantraFullscreenArtModal } from '@/components/reader/PanchatantraFullscreenArtModal';

type ModalProps = ComponentProps<typeof PanchatantraFullscreenArtModal>;

function props(overrides: Partial<ModalProps> = {}): ModalProps {
  return {
    visible: true,
    onClose: jest.fn(),
    artworkSource: { uri: 'https://example.com/scene.png' },
    title: 'The Lion and the Rabbit',
    sceneIndex: 0,
    totalPages: 6,
    paragraph: 'The clever rabbit led the lion to the well.',
    moralText: 'Wit outlasts strength.',
    isFinalPage: false,
    activeLanguage: 'en',
    onPrevScene: jest.fn(),
    onNextScene: jest.fn(),
    ...overrides,
  };
}

describe('PanchatantraFullscreenArtModal', () => {
  it('renders nothing when not visible', async () => {
    await render(<PanchatantraFullscreenArtModal {...props({ visible: false })} />);
    expect(screen.queryByText('The Lion and the Rabbit')).toBeNull();
  });

  it('shows the title, the current scene label and the story text while visible', async () => {
    await render(<PanchatantraFullscreenArtModal {...props()} />);
    expect(screen.getByText('The Lion and the Rabbit')).toBeTruthy();
    expect(screen.getByText('SCENE 1 OF 6')).toBeTruthy();
    expect(screen.getByText('The clever rabbit led the lion to the well.')).toBeTruthy();
  });

  it('closes when the close button is pressed', async () => {
    const onClose = jest.fn();
    await render(<PanchatantraFullscreenArtModal {...props({ onClose })} />);
    await fireEvent.press(screen.getByLabelText('Close full screen viewer'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('rotates to landscape and back when the rotate control is pressed', async () => {
    await render(<PanchatantraFullscreenArtModal {...props()} />);
    expect(screen.getByLabelText('Rotate to horizontal widescreen')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Rotate to horizontal widescreen'));
    expect(screen.getByLabelText('Rotate to vertical')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Rotate to vertical'));
    expect(screen.getByLabelText('Rotate to horizontal widescreen')).toBeTruthy();
  });

  it('hides and shows the story text drawer from the text toggle', async () => {
    await render(<PanchatantraFullscreenArtModal {...props()} />);
    expect(screen.getByText('The clever rabbit led the lion to the well.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Hide story text'));
    expect(screen.queryByText('The clever rabbit led the lion to the well.')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Show story text'));
    expect(screen.getByText('The clever rabbit led the lion to the well.')).toBeTruthy();
  });

  it('moves to the next scene, and disables previous on the first scene', async () => {
    const onPrevScene = jest.fn();
    const onNextScene = jest.fn();
    await render(<PanchatantraFullscreenArtModal {...props({ onPrevScene, onNextScene, sceneIndex: 0 })} />);
    await fireEvent.press(screen.getByLabelText('Next scene'));
    expect(onNextScene).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByLabelText('Previous scene'));
    expect(onPrevScene).not.toHaveBeenCalled();
  });

  it('disables next on the last scene', async () => {
    const onNextScene = jest.fn();
    await render(<PanchatantraFullscreenArtModal {...props({ onNextScene, sceneIndex: 5, totalPages: 6 })} />);
    await fireEvent.press(screen.getByLabelText('Next scene'));
    expect(onNextScene).not.toHaveBeenCalled();
  });

  it('shows the wisdom moral label and quote on the final page', async () => {
    await render(<PanchatantraFullscreenArtModal {...props({ isFinalPage: true })} />);
    expect(screen.getByText('WISDOM MORAL')).toBeTruthy();
    expect(screen.getByText('“Wit outlasts strength.”')).toBeTruthy();
  });

  it('shows a placeholder when no artwork source has resolved', async () => {
    await render(<PanchatantraFullscreenArtModal {...props({ artworkSource: null })} />);
    expect(screen.getByText('🪷')).toBeTruthy();
  });
});
