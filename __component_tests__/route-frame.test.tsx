import { expect, jest, test } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { RouteFrame } from '@/components/ui/RouteFrame';

let mockInsets = { top: 0, bottom: 0, left: 0, right: 0 };
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => mockInsets }));
jest.mock('expo-router', () => ({ usePathname: () => '/' }));

const draw = async () => {
  await render(
    <RouteFrame>
      <Text>page</Text>
    </RouteFrame>,
  );
  return StyleSheet.flatten(screen.getByTestId('route-frame').props.style);
};

test('keeps screens clear of a status bar down the right edge', async () => {
  mockInsets = { top: 0, bottom: 0, left: 0, right: 62 };
  const style = await draw();
  expect(style.paddingRight).toBe(62);
  expect(style.paddingLeft).toBe(0);
  expect(style.backgroundColor).toBeTruthy();
  expect(screen.getByText('page')).toBeTruthy();
});

test('changes nothing where there is no side inset', async () => {
  mockInsets = { top: 59, bottom: 34, left: 0, right: 0 };
  const style = await draw();
  expect([style.paddingLeft, style.paddingRight, style.backgroundColor]).toEqual([0, 0, undefined]);
  // The top and bottom stay each screen's own business.
  expect([style.paddingTop, style.paddingBottom]).toEqual([undefined, undefined]);
});
