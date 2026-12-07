/**
 * An explanation the app shows before a system permission request (a "primer").
 *
 * App Store guideline 5.1.1(iv): after such a message the person must always go on to the
 * system's own request, where they can allow or refuse. The message itself may not offer a way
 * out ("Not now", "Cancel", tapping outside), because that lets the app delay or avoid the
 * system request. So a primer has exactly one button, it leads to the request, and it cannot be
 * dismissed any other way. Origin: the 2026-12-06 rejection named a photo-library message with
 * "Cancel"; the post-sign-in notification message had "Not now" and was changed the same day.
 */
export type PrimerButton = { text: string; onPress: () => void };

export type PermissionPrimer = {
  title: string;
  message: string;
  buttons: [PrimerButton];
  options: { cancelable: false };
};

export function buildPermissionPrimer(
  title: string,
  message: string,
  requestPermission: () => void,
): PermissionPrimer {
  return {
    title,
    message,
    buttons: [{ text: 'Continue', onPress: requestPermission }],
    options: { cancelable: false },
  };
}

export const NOTIFICATION_PRIMER_TITLE = 'Stay connected to your practice';
export const NOTIFICATION_PRIMER_MESSAGE =
  'Shoonaya will now ask to send the festival, vrat and practice reminders you choose. You can change each reminder in Settings.';
