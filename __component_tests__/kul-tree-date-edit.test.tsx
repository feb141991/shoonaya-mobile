/* eslint-disable @typescript-eslint/no-require-imports -- a jest.mock factory can only reference what it requires itself */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { VanshAddPersonModal } from '@/components/kul/VanshAddPersonModal';
import { useKulRecordActions, type UseKulRecordActionsProps } from '@/hooks/useKulRecordActions';

// Correcting a birthday or anniversary in the family tree changes the saved date instead of adding a second one. The
// real edit form and the real save handler, with the network layer and the date picker replaced. Not covered: a device.

const mockSaveEvent = jest.fn(async (..._args: unknown[]) => ({ id: 'saved' }));
const mockAddMember = jest.fn(async (..._args: unknown[]) => ({ id: 'new', name: 'Dadi', spouse_id: null }));
const mockUpdateMember = jest.fn(async (..._args: unknown[]) => ({ id: 'f1', name: 'Meera', spouse_id: null }));
jest.mock('@/lib/kul', () => {
  const overrides: Record<string, unknown> = {
    __esModule: true,
    saveKulEvent: (...args: unknown[]) => mockSaveEvent(...args),
    addKulFamilyMember: (...args: unknown[]) => mockAddMember(...args),
    updateKulFamilyMember: (...args: unknown[]) => mockUpdateMember(...args),
  };
  return new Proxy(overrides, { get: (target, key: string) => (key in target ? target[key] : jest.fn()) });
});
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('@/lib/user-facing-error', () => ({ describeFailure: (_error: unknown, fallback: string) => fallback }));
jest.mock('@/components/ui/DatePickerField', () => ({
  DatePickerField: ({ value, placeholder, onChangeDate }: { value?: string | null; placeholder: string; onChangeDate: (next: string) => void }) => {
    const { Pressable, Text } = require('react-native');
    return (
      <Pressable accessibilityLabel={placeholder} onPress={() => onChangeDate('1956-03-05')}>
        <Text>{`${placeholder}: ${value ?? 'empty'}`}</Text>
      </Pressable>
    );
  },
}));

const meera = { id: 'f1', name: 'Meera', role: null, generation: 1, parent_id: null, spouse_id: null, is_alive: true, linked_user_id: null };
const entry = (id: string, eventType: 'birthday' | 'anniversary', date: string) => ({
  id, event_type: eventType, member_id: 'f1', event_date: date, date_system: 'gregorian' as const, recurring: true,
  title: eventType === 'birthday' ? "Meera's Birthday" : "Meera's Anniversary", description: null,
  resolved_civil_date: null, masa: null, paksha: null, tithi: null, month_system: null, masa_is_adhika: false,
  tithi_resolution: 'sunrise' as const, tithi_label: null, calculation_location: null,
});
const events = [entry('b1', 'birthday', '1956-03-04'), entry('a1', 'anniversary', '1980-05-06')];

const form = {
  name: 'Meera', relationship: '', generation: 1, parentId: null, spouseId: null, isAlive: true,
  dateOfBirth: '1956-03-04', anniversaryDate: '1980-05-06',
};

async function saveHandler(editingFamilyMemberId: string | null) {
  const props = new Proxy(
    {
      editingFamilyMemberId,
      snapshot: { familyMembers: [meera], events },
      runMutation: async (operation: (userId: string) => Promise<unknown>) => {
        await operation('u1');
        return true;
      },
    } as Record<string, unknown>,
    { get: (target, key: string) => (key in target ? target[key] : jest.fn()) },
  ) as unknown as UseKulRecordActionsProps;
  const { result } = await renderHook(() => useKulRecordActions(props));
  return result.current.handleSaveFamilyMemberFromModal;
}

describe('correcting a date in the family tree', () => {
  beforeEach(() => {
    mockSaveEvent.mockClear();
    mockAddMember.mockClear();
  });

  it('opens the person with the dates already saved', async () => {
    const onSave = jest.fn(async (_data: unknown) => true);
    await render(
      <VanshAddPersonModal visible onClose={jest.fn()} onSave={onSave} editingMember={meera} existingMembers={[meera]} events={events} isDark={false} />,
    );
    expect(screen.getByText('Choose Date of Birth: 1956-03-04')).toBeTruthy();
    expect(screen.getByText('Choose Anniversary Date: 1980-05-06')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Choose Date of Birth'));
    await fireEvent.press(screen.getByLabelText('Save family member'));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0]).toMatchObject({ dateOfBirth: '1956-03-05', anniversaryDate: '1980-05-06' });
  });

  it('updates that one saved date', async () => {
    const save = await saveHandler('f1');
    await save({ ...form, dateOfBirth: '1956-03-05' });
    expect(mockSaveEvent.mock.calls).toEqual([
      ['u1', expect.objectContaining({ eventDate: '1956-03-05', memberId: 'f1' }), 'b1'],
    ]);
  });

  it('writes no date when neither was changed', async () => {
    const save = await saveHandler('f1');
    await save(form);
    expect(mockSaveEvent).not.toHaveBeenCalled();
  });

  it('says so when a date could not be saved', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockSaveEvent.mockRejectedValueOnce(new Error('offline'));
    const save = await saveHandler('f1');
    await save({ ...form, dateOfBirth: '1956-03-05' });
    expect(alert).toHaveBeenCalledWith('The birthday was not saved', 'The person was saved. Open them again and choose the date.');
  });

  it('adds a new person as passed away, with their partner', async () => {
    const save = await saveHandler(null);
    await save({ ...form, name: 'Dadi', isAlive: false, spouseId: 'f1', dateOfBirth: null, anniversaryDate: null });
    expect(mockAddMember.mock.calls[0][1]).toMatchObject({ name: 'Dadi', isAlive: false, spouseId: 'f1' });
  });
});
