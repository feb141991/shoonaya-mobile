import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { shouldOfferAvatarMenu } from '../lib/avatarPhotoAccess';

// App Store guideline 5.1.1(iv), rejection of 2026-12-06: a message the person could cancel
// ("Profile picture ... Cancel") appeared before the system's photo-library permission request.
describe('profile picture: nothing of ours before the system photo-access request', () => {
  it('goes straight to the system request when photo access has never been asked', () => {
    assert.equal(shouldOfferAvatarMenu(true, 'undetermined'), false);
    assert.equal(shouldOfferAvatarMenu(false, 'undetermined'), false);
  });

  it('treats an unreadable permission state as not yet asked', () => {
    assert.equal(shouldOfferAvatarMenu(true, null), false);
    assert.equal(shouldOfferAvatarMenu(true, 'something-new'), false);
  });

  it('has nothing to offer but the picker when there is no photo to remove', () => {
    assert.equal(shouldOfferAvatarMenu(false, 'granted'), false);
    assert.equal(shouldOfferAvatarMenu(false, 'denied'), false);
  });

  it('offers Choose, Remove and Cancel only after the system has asked and a photo exists', () => {
    assert.equal(shouldOfferAvatarMenu(true, 'granted'), true);
    // Denied: the system will not ask again, so the menu precedes no request, and Remove must stay reachable.
    assert.equal(shouldOfferAvatarMenu(true, 'denied'), true);
  });
});
