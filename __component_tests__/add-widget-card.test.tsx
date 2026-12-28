import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';
import { Platform } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { AddWidgetCard } from '@/components/widgets/AddWidgetCard';
import { themeColor } from '@/lib/constants';

const mockSurface = { widgetsAvailable: true, askToAddWidget: jest.fn<(name: string) => Promise<boolean>>() };
jest.mock('@/lib/widgets/surface', () => ({
  get widgetsAvailable() { return mockSurface.widgetsAvailable; },
  askToAddWidget: (name: string) => mockSurface.askToAddWidget(name),
}));

const theme = themeColor(false);
const realOS = Platform.OS;
const on = (os: 'ios' | 'android') => { Platform.OS = os; };

beforeEach(() => { mockSurface.widgetsAvailable = true; mockSurface.askToAddWidget.mockReset(); });
afterEach(() => { Platform.OS = realOS; });

it('is not shown in an installed app that has no widgets', async () => {
  mockSurface.widgetsAvailable = false;
  await render(<AddWidgetCard theme={theme} language="en" />);
  expect(screen.toJSON()).toBeNull();
});

it('explains the steps on iPhone, where an app cannot add its own widget', async () => {
  on('ios');
  await render(<AddWidgetCard theme={theme} language="en" />);
  expect(screen.getByText(/Add Widget, and search for Shoonaya/)).toBeTruthy();
  expect(screen.queryAllByRole('button')).toHaveLength(0);
});

it('asks Android to add the size that was pressed', async () => {
  on('android');
  mockSurface.askToAddWidget.mockResolvedValue(true);
  await render(<AddWidgetCard theme={theme} language="en" />);
  await fireEvent.press(screen.getByText('Coming up'));
  await waitFor(() => expect(mockSurface.askToAddWidget).toHaveBeenCalledWith('ComingUpWidget'));
  expect(screen.queryByText(/could not add it/)).toBeNull();
});

it('gives the manual steps when the phone cannot add it', async () => {
  on('android');
  mockSurface.askToAddWidget.mockResolvedValue(false);
  await render(<AddWidgetCard theme={theme} language="en" />);
  await fireEvent.press(screen.getByText('Next day'));
  expect(await screen.findByText(/could not add it/)).toBeTruthy();
});
