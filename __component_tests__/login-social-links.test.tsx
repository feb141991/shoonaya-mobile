import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';
import { LoginSocialLinks } from '@/components/auth/LoginSocialLinks';
import { COLORS, SOCIAL_LINKS } from '@/lib/constants';

jest.mock('@expo/vector-icons/FontAwesome', () => ({ __esModule: true, default: 'FontAwesome' }));

beforeEach(() => { jest.restoreAllMocks(); });

describe('login social links', () => {
  it('opens the official YouTube and Pinterest destinations', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<LoginSocialLinks color={COLORS.brandGoldLight} />);
    await fireEvent.press(screen.getByLabelText('Shoonaya on YouTube'));
    expect(open).toHaveBeenLastCalledWith(SOCIAL_LINKS.youtube);
    await fireEvent.press(screen.getByLabelText('Shoonaya on Pinterest'));
    expect(open).toHaveBeenLastCalledWith(SOCIAL_LINKS.pinterest);
  });
  it('handles an unavailable link without an unhandled rejection', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No handler'));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await render(<LoginSocialLinks color={COLORS.brandGoldLight} />);
    await fireEvent.press(screen.getByLabelText('Shoonaya on YouTube'));
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Could not open link', expect.any(String)));
  });
});
