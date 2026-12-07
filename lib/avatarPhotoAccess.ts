/**
 * App Store guideline 5.1.1(iv): nothing the app shows may come before the system's photo-library
 * permission request and let the person dismiss it. The profile picture's menu (Choose, Remove,
 * Cancel) is a message that can be cancelled, so it is offered only once the system has already
 * asked (access is granted or denied) and only when there is a photo to remove. Otherwise tapping
 * the camera goes straight to the picker, which makes the system ask first.
 *
 * `status` is expo-image-picker's PermissionStatus; null means it could not be read, which is
 * treated as "not yet asked" so the system request still comes first.
 */
export function shouldOfferAvatarMenu(hasPhoto: boolean, status: string | null): boolean {
  return hasPhoto && (status === 'granted' || status === 'denied');
}
