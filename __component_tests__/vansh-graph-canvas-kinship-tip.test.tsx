/* eslint-disable @typescript-eslint/no-require-imports -- a jest.mock factory can only reference what it requires itself */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { VanshGraphCanvas } from '@/components/kul/VanshGraphCanvas';
import type { VanshLayoutResult } from '@/lib/vanshLayout';

// The canvas decides when the generation tip is drawn and what the bottom inspector hands it. These render the real
// canvas (the 3D layout, projection and every piece it draws are real) with only the gesture and animation libraries
// replaced by stand-ins that do nothing, since a render on Node cannot run them. A layout with one member makes the
// canvas draw its sample lineage (lib/vanshSampleData.ts), which is also what a small family sees.
// Not covered, and not claimed: how the tip looks beside a moving orb on a device, the orbit pausing while it is open
// (a requestAnimationFrame loop), Android, dark mode or large text.

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('react-native/src/private/animated/NativeAnimatedHelper', () => {
  const actual = jest.requireActual('react-native/src/private/animated/NativeAnimatedHelper') as { default?: object };
  const helper = (actual.default ?? actual) as object;
  return { __esModule: true, ...actual, default: { ...helper, shouldUseNativeDriver: () => false } };
});
jest.mock('@/components/ui/Motion', () => ({ useReducedMotion: () => false }));
jest.mock('expo-router', () => ({ useIsFocused: () => true }));
jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  // Every gesture builder method returns the same builder, so `Gesture.Pan().onBegin(...).onUpdate(...)` just works.
  const chain: unknown = new Proxy(() => chain, { get: () => chain, apply: () => chain });
  return { Gesture: chain, GestureDetector: ({ children }: { children: unknown }) => React.createElement(React.Fragment, null, children) };
});
jest.mock('react-native-reanimated', () => ({
  useSharedValue: (value: unknown) => ({ value }),
  useReducedMotion: () => false,
  runOnJS: (fn: unknown) => fn,
}));

const LAYOUT: VanshLayoutResult = {
  nodes: [
    {
      data: { id: 'real-1', name: 'Asha', role: 'Self', generation: 3, parent_id: null, spouse_id: null, is_alive: true, linked_user_id: 'u1' },
      resolvedParentId: null,
      x: 0,
      y: 0,
      width: 140,
      height: 110,
      generation: 3,
      columnIndex: 0,
      isRemembered: false,
    },
  ],
  edges: [],
  crest: null,
  canvasWidth: 400,
  canvasHeight: 400,
} as never;

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  jest.useRealTimers();
});

describe('the Vansh canvas and the generation tip', () => {
  it('draws no tip until one is asked for', async () => {
    await render(<VanshGraphCanvas layout={LAYOUT} />);
    expect(screen.queryByTestId('vansh-kinship-tip')).toBeNull();
  });

  it('draws the tip for the generation it was asked about, even for a member the canvas has no node for', async () => {
    await render(<VanshGraphCanvas layout={LAYOUT} kinshipTip={{ memberId: 'real-1', generation: 2 }} onKinshipTipChange={jest.fn()} />);
    expect(screen.getByTestId('vansh-kinship-tip')).toBeTruthy();
    expect(screen.getByText('Grandparents')).toBeTruthy();
    expect(screen.getByText('Gen 2')).toBeTruthy();
    // 'real-1' is not a node on the sample lineage, so there is nothing to point at: centred, no arrow.
    expect(screen.queryByTestId('kinship-tip-arrow')).toBeNull();
  });

  it('draws the tip beside the node when the member is a node on the canvas', async () => {
    await render(<VanshGraphCanvas layout={LAYOUT} kinshipTip={{ memberId: 'self', generation: 3 }} onKinshipTipChange={jest.fn()} />);
    expect(screen.getByText("Parents' Gen")).toBeTruthy();
    // Whether the arrow shows depends on where the orbit has put the node; either way the tip is drawn and closable.
    expect(screen.getByLabelText('Close kinship explanation')).toBeTruthy();
  });

  it('asks to close when the tip is dismissed', async () => {
    const onKinshipTipChange = jest.fn();
    await render(<VanshGraphCanvas layout={LAYOUT} kinshipTip={{ memberId: 'real-1', generation: 2 }} onKinshipTipChange={onKinshipTipChange} />);
    await fireEvent.press(screen.getByTestId('kinship-tip-backdrop'));
    expect(onKinshipTipChange).toHaveBeenCalledWith(null);
  });

  it('hands the screen the node and generation shown in the bottom inspector when its line is pressed', async () => {
    const onKinshipTipChange = jest.fn();
    await render(<VanshGraphCanvas layout={LAYOUT} onKinshipTipChange={onKinshipTipChange} />);
    // With nothing selected the inspector shows the "self" node of the sample lineage, generation 3.
    await fireEvent.press(screen.getByLabelText("About Parents' Gen, generation 3"));
    expect(onKinshipTipChange).toHaveBeenCalledWith({ memberId: 'self', generation: 3 });
  });

  it('opens nothing by itself when the screen gave it nowhere to report a tip', async () => {
    await render(<VanshGraphCanvas layout={LAYOUT} />);
    await fireEvent.press(screen.getByLabelText("About Parents' Gen, generation 3"));
    expect(screen.queryByTestId('vansh-kinship-tip')).toBeNull();
  });
});
