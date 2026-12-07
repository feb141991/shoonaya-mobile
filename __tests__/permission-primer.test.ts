import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { NOTIFICATION_PRIMER_MESSAGE, NOTIFICATION_PRIMER_TITLE, buildPermissionPrimer } from '../lib/permissionPrimer';

// App Store guideline 5.1.1(iv): a message before a system permission request must always lead
// to that request. Rejection of 2026-12-06 named a message the person could cancel.
describe('permission primer', () => {
  it('has exactly one button, and it leads to the system request', () => {
    let requested = 0;
    const primer = buildPermissionPrimer(NOTIFICATION_PRIMER_TITLE, NOTIFICATION_PRIMER_MESSAGE, () => { requested += 1; });
    assert.equal(primer.buttons.length, 1);
    primer.buttons[0].onPress();
    assert.equal(requested, 1);
  });

  it('offers no way to skip the request', () => {
    const primer = buildPermissionPrimer('t', 'm', () => {});
    assert.equal(primer.options.cancelable, false);
    for (const button of primer.buttons) {
      assert.ok(!/^(not now|cancel|later|skip|no thanks)$/i.test(button.text), button.text);
      assert.ok(!('style' in button) || (button as { style?: string }).style !== 'cancel');
    }
  });

  it('says that the system will ask next, rather than promising it is optional', () => {
    assert.match(NOTIFICATION_PRIMER_MESSAGE, /will now ask/);
  });
});
