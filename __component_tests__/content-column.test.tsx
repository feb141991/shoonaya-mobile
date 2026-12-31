import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { ContentColumn } from '@/components/ui/ContentColumn';

// AGENTS.md section 66. A screen that does not use `Screen` gets its column from ContentColumn. The outer view keeps the window's
// full width and takes the screen's background, so the colour reaches both edges of an iPad; the inner view is the column.

const style = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);

describe('ContentColumn', () => {
  it('keeps the background on a view as wide as the window and bounds the content inside it to the reading column', async () => {
    await render(
      <ContentColumn testID="frame" style={{ backgroundColor: '#123456', paddingTop: 20 }}>
        <Text>Inside</Text>
      </ContentColumn>,
    );
    expect(style('frame')).toMatchObject({ flex: 1, backgroundColor: '#123456', paddingTop: 20 });
    expect(style('frame').maxWidth).toBeUndefined();
    expect(style('frame-column')).toMatchObject({ flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center' });
    expect(screen.getByText('Inside').parent?.props.testID).toBe('frame-column');
  });

  it('bounds the column to 1100 for wide and not at all for full', async () => {
    await render(<ContentColumn testID="wide" width="wide"><Text>A</Text></ContentColumn>);
    expect(style('wide-column')).toMatchObject({ maxWidth: 1100, alignSelf: 'center' });
    await render(<ContentColumn testID="open" width="full"><Text>B</Text></ContentColumn>);
    expect(style('open-column').maxWidth).toBeUndefined();
  });

  it('passes other view props, such as an accessibility label, to the outer view', async () => {
    await render(<ContentColumn testID="labelled" accessibilityLabel="Milestones"><Text>C</Text></ContentColumn>);
    expect(screen.getByLabelText('Milestones').props.testID).toBe('labelled');
  });
});
