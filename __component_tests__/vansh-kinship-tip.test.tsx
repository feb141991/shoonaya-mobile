/* eslint-disable @typescript-eslint/no-require-imports -- a jest.mock factory can only reference what it requires itself */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState, type ComponentProps } from 'react';
import { StyleSheet } from 'react-native';

import { KulFloatingMemberCard } from '@/components/kul/KulFloatingMemberCard';
import { KulVanshView } from '@/components/kul/KulVanshView';
import { VanshBottomHud } from '@/components/kul/VanshBottomHud';
import { VanshKinshipTip } from '@/components/kul/VanshKinshipTip';
import { themeColor } from '@/lib/constants';
import { getKinshipTier } from '@/lib/kinship';
import type { KulFamilyMember } from '@/lib/kul';

// Since 7a62408 (2026-11-13) the Kutumb Vansh generation tip could not be opened: the 3D rewrite deleted the pill that
// opened it, the modal stayed in the code, and every test passed because none rendered a way to open it. These tests
// render the pieces a person uses (the member card's generation chip, the bottom inspector, the tip) and the real Vansh
// view that joins them, and press what a person would press.
//
// Mocked: what a render on Node cannot run (the colour scheme, the encrypted cache and network behind the Kutumb screen,
// reduce-motion) and the 3D canvas, replaced by a stand-in that reports the two props the view hands it and calls back
// as the real canvas would. Not covered, and not claimed: where the real canvas puts the tip while the orbit turns (the
// placement rules are in __tests__/vansh-kinship-tip.test.ts), how it looks on a device, Android, dark mode or large text.

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('react-native/src/private/animated/NativeAnimatedHelper', () => {
  const actual = jest.requireActual('react-native/src/private/animated/NativeAnimatedHelper') as { default?: object };
  const helper = (actual.default ?? actual) as object;
  return { __esModule: true, ...actual, default: { ...helper, shouldUseNativeDriver: () => false } };
});
const mockReducedMotion = { current: false };
jest.mock('@/components/ui/Motion', () => ({ useReducedMotion: () => mockReducedMotion.current }));

jest.mock('@/components/kul/VanshGraphCanvas', () => {
  const React = require('react');
  const { Pressable, Text, View } = require('react-native');
  const members = [
    { id: 'm-grand', name: 'Savitri', role: 'Grandmother', generation: 2, parent_id: null, spouse_id: null, is_alive: false, linked_user_id: null },
    { id: 'm-father', name: 'Raman', role: 'Father', generation: 3, parent_id: 'm-grand', spouse_id: null, is_alive: true, linked_user_id: null },
  ];
  return {
    VanshGraphCanvas: (props: {
      kinshipTip?: { memberId: string; generation: number } | null;
      onKinshipTipChange?: (tip: { memberId: string; generation: number } | null) => void;
      onSelectMember?: (member: unknown) => void;
    }) =>
      React.createElement(
        View,
        null,
        React.createElement(Text, null, `canvas tip: ${props.kinshipTip ? `${props.kinshipTip.memberId} gen ${props.kinshipTip.generation}` : 'none'}`),
        React.createElement(Pressable, { accessibilityLabel: 'pick Savitri', onPress: () => props.onSelectMember?.(members[0]) }),
        React.createElement(Pressable, { accessibilityLabel: 'pick Raman', onPress: () => props.onSelectMember?.(members[1]) }),
        React.createElement(Pressable, { accessibilityLabel: 'canvas closes the tip', onPress: () => props.onKinshipTipChange?.(null) }),
      ),
  };
});
jest.mock('@/components/kul/VanshAddPersonModal', () => ({ VanshAddPersonModal: () => null }));
jest.mock('@/components/kul/KulLineageModal', () => ({ KulLineageModal: () => null }));

const theme = themeColor(false);
const GRANDMOTHER: KulFamilyMember = { id: 'm-grand', name: 'Savitri', role: 'Grandmother', generation: 2, parent_id: null, spouse_id: null, is_alive: false, linked_user_id: null };
const FATHER: KulFamilyMember = { id: 'm-father', name: 'Raman', role: 'Father', generation: 3, parent_id: 'm-grand', spouse_id: null, is_alive: true, linked_user_id: null };
const FAMILY = [GRANDMOTHER, FATHER];

const VIEWPORT = { width: 390, height: 780 };
const SAFE = { top: 84, bottom: 92 };

beforeEach(() => {
  mockReducedMotion.current = false;
  jest.useFakeTimers();
});
afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  jest.useRealTimers();
});

describe('the generation tip', () => {
  const GRANDPARENTS = getKinshipTier(2);
  type TipProps = ComponentProps<typeof VanshKinshipTip>;
  const renderTip = async (overrides: Partial<TipProps> = {}) => {
    const onClose = jest.fn();
    await render(
      <VanshKinshipTip
        tier={GRANDPARENTS}
        proj={{ sx: 195, sy: 380, scale: 1 }}
        isSelected={false}
        viewport={VIEWPORT}
        safe={SAFE}
        isDark={false}
        onClose={onClose}
        {...overrides}
      />,
    );
    return { onClose };
  };
  const cardStyle = () => StyleSheet.flatten(screen.getByTestId('kinship-tip-card').props.style) as { opacity: number; top: number };

  it('says what the generation is: its name, number, Hindi name, description and explanation', async () => {
    await renderTip();
    expect(screen.getByText('Grandparents')).toBeTruthy();
    expect(screen.getByText('Gen 2')).toBeTruthy();
    expect(screen.getByText(`${GRANDPARENTS.hindiLabel} · ${GRANDPARENTS.description}`)).toBeTruthy();
    expect(screen.getByText(GRANDPARENTS.tooltip)).toBeTruthy();
  });

  it('sits below the node with an arrow when there is room', async () => {
    await renderTip();
    expect(screen.getByTestId('kinship-tip-arrow')).toBeTruthy();
  });

  it('is centred with no arrow when the node is out of the visible area, so it never aims at a guess', async () => {
    await renderTip({ proj: { sx: 389, sy: 380, scale: 1 } });
    expect(screen.queryByTestId('kinship-tip-arrow')).toBeNull();
    expect(screen.getByText('Grandparents')).toBeTruthy();
  });

  it('is centred with no arrow when the node cannot be found', async () => {
    await renderTip({ proj: null });
    expect(screen.queryByTestId('kinship-tip-arrow')).toBeNull();
  });

  it('closes from the close button and from a tap anywhere else', async () => {
    const { onClose } = await renderTip();
    await fireEvent.press(screen.getByLabelText('Close kinship explanation'));
    expect(onClose).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('kinship-tip-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('keeps its close button at least 44 points square', async () => {
    await renderTip();
    const button = StyleSheet.flatten(screen.getByLabelText('Close kinship explanation').props.style);
    expect(button.width).toBeGreaterThanOrEqual(44);
    expect(button.height).toBeGreaterThanOrEqual(44);
  });

  it('rises in over a moment', async () => {
    await renderTip();
    expect(cardStyle().opacity).toBeLessThan(1);
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(cardStyle().opacity).toBe(1);
  });

  it('is fully visible at once under reduce-motion', async () => {
    mockReducedMotion.current = true;
    await renderTip();
    expect(cardStyle().opacity).toBe(1);
  });
});

describe('the bottom inspector', () => {
  const node = {
    data: GRANDMOTHER,
    generation: 2,
    branchType: 'pitri',
    isRemembered: true,
  } as unknown as ComponentProps<typeof VanshBottomHud>['selectedNode'];

  it('opens the generation tip when its name and generation line is pressed', async () => {
    const onShowKinship = jest.fn();
    await render(<VanshBottomHud selectedNode={node} theme={theme} onShowKinship={onShowKinship} />);
    await fireEvent.press(screen.getByLabelText('About Grandparents, generation 2'));
    expect(onShowKinship).toHaveBeenCalledTimes(1);
  });

  it('shows the same line as plain text when nothing can open the tip', async () => {
    await render(<VanshBottomHud selectedNode={node} theme={theme} />);
    expect(screen.queryByLabelText('About Grandparents, generation 2')).toBeNull();
    expect(screen.getByText('Grandmother • Gen 2')).toBeTruthy();
  });
});

describe('the selected member card', () => {
  const snapshot = { role: 'guardian', familyMembers: FAMILY, events: [] } as never;
  const renderCard = async (onShowKinshipTip?: (tip: { memberId: string; generation: number }) => void) =>
    await render(
      <KulFloatingMemberCard
        isDark={false}
        theme={theme}
        snapshot={snapshot}
        setSelectedFamilyMemberId={jest.fn()}
        selectedFamilyMember={GRANDMOTHER}
        selectedTreeNode={null}
        beginEditFamilyMember={jest.fn()}
        removeFamilyRecord={jest.fn()}
        selectedHeritageLabel={null}
        onShowKinshipTip={onShowKinshipTip}
      />,
    );

  it('opens the tip for that member when the generation chip is pressed', async () => {
    const onShowKinshipTip = jest.fn();
    await renderCard(onShowKinshipTip);
    await fireEvent.press(screen.getByLabelText('About Grandparents, generation 2'));
    expect(onShowKinshipTip).toHaveBeenCalledWith({ memberId: 'm-grand', generation: 2 });
  });

  it('gives the chip a touch area of at least 44 points tall', async () => {
    await renderCard(jest.fn());
    const chip = screen.getByLabelText('About Grandparents, generation 2');
    const slop = chip.props.hitSlop as { top: number; bottom: number };
    expect(slop.top + slop.bottom + 18).toBeGreaterThanOrEqual(44);
  });

  it('leaves the chip as a label when nothing can open the tip', async () => {
    await renderCard();
    expect(screen.queryByLabelText('About Grandparents, generation 2')).toBeNull();
    expect(screen.getByText('Grandparents')).toBeTruthy();
  });
});

describe('the Vansh view, which joins the card and the canvas', () => {
  function Harness({ startInList = false }: { startInList?: boolean }) {
    const [selectedId, setSelectedId] = useState<string | null>('m-grand');
    const [mode, setMode] = useState<'canvas' | 'list'>(startInList ? 'list' : 'canvas');
    const selected = FAMILY.find((member) => member.id === selectedId) ?? null;
    const nodes = FAMILY.map((member) => ({ data: member, generation: member.generation ?? 1, resolvedParentId: member.parent_id }));
    return (
      <KulVanshView
        isDark={false}
        theme={theme}
        snapshot={{ role: 'guardian', familyMembers: FAMILY, events: [], kul: { lineage: null } } as never}
        setActiveSection={jest.fn()}
        working={false}
        setShowFamilyForm={jest.fn()}
        showFamilyForm={false}
        setEditingFamilyMemberId={jest.fn()}
        editingFamilyMemberId={null}
        vanshViewMode={mode}
        setVanshViewMode={setMode as never}
        selectedFamilyMemberId={selectedId}
        setSelectedFamilyMemberId={setSelectedId as never}
        setShowLineageForm={jest.fn()}
        showLineageForm={false}
        lineageDraft={null}
        setLineageDraft={jest.fn()}
        calendarLabel=""
        setCalendarLabel={jest.fn()}
        calendarTimezone=""
        setCalendarTimezone={jest.fn()}
        calendarMonthSystem={'amanta' as never}
        setCalendarMonthSystem={jest.fn()}
        kul={{ lineage: null } as never}
        familyMemberById={new Map(FAMILY.map((member) => [member.id, member]))}
        familyTreeLayout={{ nodes, edges: [], crest: null, canvasWidth: 0, canvasHeight: 0 } as never}
        selectedFamilyMember={selected}
        selectedTreeNode={selected ? ({ generation: selected.generation ?? 1 } as never) : null}
        handleSaveFamilyMemberFromModal={jest.fn() as never}
        beginEditFamilyMember={jest.fn()}
        beginEditLineage={jest.fn()}
        saveLineage={jest.fn(async () => undefined)}
        copyLineageForSankalpa={jest.fn(async () => undefined)}
        removeFamilyRecord={jest.fn()}
      />
    );
  }

  it('starts with no tip open', async () => {
    await render(<Harness />);
    expect(screen.getByText('canvas tip: none')).toBeTruthy();
  });

  it('hands the canvas the member whose generation chip was pressed', async () => {
    await render(<Harness />);
    await fireEvent.press(screen.getByLabelText('About Grandparents, generation 2'));
    expect(screen.getByText('canvas tip: m-grand gen 2')).toBeTruthy();
  });

  it('closes the tip when the canvas asks to', async () => {
    await render(<Harness />);
    await fireEvent.press(screen.getByLabelText('About Grandparents, generation 2'));
    await fireEvent.press(screen.getByLabelText('canvas closes the tip'));
    expect(screen.getByText('canvas tip: none')).toBeTruthy();
  });

  it('closes the tip when another member is chosen, so it never explains the wrong person', async () => {
    await render(<Harness />);
    await fireEvent.press(screen.getByLabelText('About Grandparents, generation 2'));
    await fireEvent.press(screen.getByLabelText('pick Raman'));
    expect(screen.getByText('canvas tip: none')).toBeTruthy();
  });

  it('still selects the member the canvas reports, and a second tap on the same member clears the selection', async () => {
    await render(<Harness />);
    expect(screen.getByText('Savitri')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('pick Raman'));
    expect(screen.getByText('Raman')).toBeTruthy();
    expect(screen.queryByText('Savitri')).toBeNull();
    await fireEvent.press(screen.getByLabelText('pick Raman'));
    expect(screen.queryByText('Raman')).toBeNull();
  });

  it('closes the tip when the person switches to the list, so it cannot come back with the canvas', async () => {
    await render(<Harness />);
    await fireEvent.press(screen.getByLabelText('About Grandparents, generation 2'));
    await fireEvent.press(screen.getByText('List'));
    await fireEvent.press(screen.getByText('Tree Canvas'));
    expect(screen.getByText('canvas tip: none')).toBeTruthy();
  });
});
